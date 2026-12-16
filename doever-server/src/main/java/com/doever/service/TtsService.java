package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import jakarta.annotation.PreDestroy;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.nio.file.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.*;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;

@Service
public class TtsService {
    public record Voice(String id, String name, String description, String previewUrl) {}
    public record Chapter(String title, double start, String text) {}
    public record State(String id, String status, int progress, boolean fallback, String audioUrl, String error,
                        String title, String text, String voiceId, boolean semanticEnabled, double duration,
                        double position, boolean bookmarked, List<Integer> waveform, List<Chapter> chapters, String sourceUrl) {
        State withAudio(String url) {
            return new State(id, status, progress, fallback, url, error, title, text, voiceId, semanticEnabled,
                    duration, position, bookmarked, waveform, chapters, sourceUrl);
        }
    }

    private final ObjectMapper json;
    private final SpeechRepository repository;
    private final AudioStore storage;
    private record Clip(Path file, Instant expiry, String key) {}
    private final Map<String, Clip> clips = new ConcurrentHashMap<>();
    private final ThreadPoolExecutor worker = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(5), Thread.ofPlatform().daemon().name("tts").factory());
    private final ScheduledExecutorService cleaner = Executors.newSingleThreadScheduledExecutor(
            Thread.ofPlatform().daemon().name("tts-cleanup").factory());
    private final ArticleReader reader;
    private final SpeechAnalysis analysis;
    private final Path directory;
    private final Path audioDirectory;
    private final DashScopeClient cloud;
    private final List<Voice> presets;

    public TtsService(ArticleReader reader, SpeechAnalysis analysis, SpeechRepository repository, AudioStore storage,
                      ObjectMapper json, DashScopeClient cloud, @Value("${tts.local-dir:}") String localDir) throws IOException {
        this.cloud = cloud;
        this.reader = reader;
        this.repository = repository;
        this.json = json;
        this.storage = storage;
        this.analysis = analysis;
        directory = Files.createTempDirectory("doever-tts-");
        audioDirectory = storage.local() && !localDir.isBlank()
                ? Files.createDirectories(Path.of(localDir)) : directory;
        presets = List.of(
                preset("female_clear", "芊悦", "亲切女声 · 日常分享", "Cherry"),
                preset("male_calm", "晨煦", "温暖男声 · 活力口播", "Ethan"),
                preset("female_soft", "苏瑶", "温柔女声 · 睡前故事", "Serena"),
                preset("male_news", "阿闻", "沉稳男声 · 新闻播报", "Neil"),
                preset("female_teacher", "墨讲师", "清晰女声 · 知识讲解", "Elias"),
                preset("male_young", "晓东", "京味男声 · 趣味对白", "Dylan"));
        cleaner.scheduleWithFixedDelay(this::cleanup, 1, 1, TimeUnit.MINUTES);
    }

    private final Map<String, String> voiceNames = new HashMap<>();

    private Voice preset(String id, String name, String description, String voice) {
        voiceNames.put(id, voice);
        return new Voice(id, name, description, publish(directory.resolve(id + ".wav"), Instant.MAX, voice));
    }

    private synchronized String publish(Path file, Instant expiry, String key) {
        for (var existing : clips.entrySet()) {
            Clip clip = existing.getValue();
            if (clip.file().equals(file) && clip.expiry().isAfter(Instant.now().plusSeconds(3600))) {
                return "/tts/audio/" + existing.getKey();
            }
        }
        String token = UUID.randomUUID() + (expiry == Instant.MAX ? ".wav" : ".mp3");
        clips.put(token, new Clip(file, expiry, key));
        return "/tts/audio/" + token;
    }

    public List<Voice> voices() {
        return presets;
    }

    private String fingerprint(String text, String voice, Map<String, String> terms) {
        try {
            byte[] settings = json.writeValueAsBytes(List.of("v3", DashScopeClient.TTS_MODEL, voice, text,
                    new TreeMap<>(terms)));
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(settings));
        } catch (IOException | NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private String checkedVoice(String voiceId) {
        String voice = voiceNames.get(voiceId);
        if (voice == null) throw new BusinessException(ErrorCode.INVALID_INPUT);
        return voice;
    }

    public synchronized State submitWeb(String owner, String url, String voiceId, Map<String, String> terms) {
        ArticleReader.validate(url);
        String voice = checkedVoice(voiceId);
        storage.check();
        repository.budget(owner, true);
        String id = UUID.randomUUID().toString();
        repository.create(owner, id, "网页朗读", "", voiceId, null, url);
        return enqueue(owner, id, "", url, voice, terms);
    }

    public synchronized State submit(String owner, String text, String voiceId, Map<String, String> terms) {
        String voice = checkedVoice(voiceId);
        String id = UUID.randomUUID().toString();
        storage.check();
        String key = fingerprint(text, voice, terms);
        var match = repository.reusable(owner, key);
        if (match.isPresent()) {
            State cached = find(owner, match.get());
            boolean complete = "COMPLETED".equals(cached.status());
            if (!complete || storage.exists(audioDirectory.resolve(cached.id() + ".mp3"),
                    repository.audioKey(cached.id()))) {
                repository.touch(cached.id());
                LoggerFactory.getLogger(TtsService.class).info("TTS reuse id={} status={}", cached.id(), cached.status());
                return status(owner, cached.id());
            }
        }
        repository.budget(owner, true);
        String title = text.strip().split("[。！？!?\n]", 2)[0].replaceAll("[#*`]", "").strip();
        title = title.substring(0, title.offsetByCodePoints(0, Math.min(32, title.codePointCount(0, title.length()))));
        repository.create(owner, id, title.isBlank() ? "朗读原文" : title, text, voiceId, key, null);
        return enqueue(owner, id, text, null, voice, terms);
    }

    private State enqueue(String owner, String id, String text, String url, String voice, Map<String, String> terms) {
        String trace = MDC.get("traceId");
        long queued = System.nanoTime();
        State initial = status(owner, id);
        try {
            worker.execute(() -> {
                try (var ignored = MDC.putCloseable("traceId", trace)) {
                    run(owner, id, text, voice, terms, queued, url);
                }
            });
        } catch (RejectedExecutionException ex) {
            repository.progress(id, "FAILED", 0, false, ErrorCode.TTS_BUSY.message);
            throw new BusinessException(ErrorCode.TTS_BUSY);
        }
        return initial;
    }

    private State find(String owner, String id) {
        return repository.query(owner, id, 0, false).stream().findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.TTS_MISSING));
    }

    public synchronized void remove(String owner, String id) {
        State state = find(owner, id);
        if (!"COMPLETED".equals(state.status()) && !"FAILED".equals(state.status())) {
            throw new BusinessException(ErrorCode.TTS_ACTIVE);
        }
        Path file = audioDirectory.resolve(id + ".mp3");
        if ("COMPLETED".equals(state.status())) storage.remove(repository.audioKey(id));
        repository.remove(id);
        clips.values().removeIf(clip -> clip.file().equals(file));
        delete(file);
    }

    public synchronized State status(String owner, String id) {
        State state = find(owner, id);
        if (!"COMPLETED".equals(state.status())) return state;
        return state.withAudio(publish(audioDirectory.resolve(id + ".mp3"), Instant.now().plus(24, ChronoUnit.HOURS),
                repository.audioKey(id)));
    }

    public List<State> history(String owner, int offset, boolean resume) {
        return repository.query(owner, null, offset, resume);
    }

    public void playback(String owner, String id, double position, boolean bookmarked) {
        repository.playback(owner, id, position, bookmarked);
    }

    public synchronized Resource audio(String token) {
        Clip clip = clips.get(token);
        if (clip == null || !clip.expiry().isAfter(Instant.now())) {
            throw new BusinessException(ErrorCode.TTS_MISSING);
        }
        if (token.endsWith(".mp3")) storage.fetch(clip.file(), clip.key());
        else if (!Files.isRegularFile(clip.file())) {
            try {
                Files.write(clip.file(), cloud.wav("你好，欢迎来到今天的学习时间。", clip.key()));
            } catch (IOException ex) {
                throw new BusinessException(ErrorCode.CLOUD_SPEECH);
            }
        }
        if (!Files.isRegularFile(clip.file())) throw new BusinessException(ErrorCode.TTS_MISSING);
        return new FileSystemResource(clip.file());
    }

    static List<String> split(String text) {
        List<String> parts = new ArrayList<>();
        int start = 0;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            int length = i + 1 - start;
            if (Character.isHighSurrogate(c)) continue;
            // Keep short phrases together for punctuation-heavy inputs.
            boolean sentenceEnd = "。！？!?\n".indexOf(c) >= 0
                    && (length >= 20 || parts.size() < 20)
                    && (i + 1 == text.length() || "。！？!?\n".indexOf(text.charAt(i + 1)) < 0);
            if (length >= 180 || (length >= 100 && "，,；、 ".indexOf(c) >= 0)
                    || sentenceEnd) {
                String part = text.substring(start, i + 1);
                if (!part.isBlank()) parts.add(part);
                start = i + 1;
            }
        }
        if (!text.substring(start).isBlank()) parts.add(text.substring(start));
        return parts;
    }

    static List<String> splitForProvider(String text) {
        var chunks = new ArrayList<String>();
        for (int start = 0; start < text.length();) {
            int end = Math.min(start + 600, text.length());
            if (end < text.length() && Character.isHighSurrogate(text.charAt(end - 1))) end--;
            String chunk = text.substring(start, end);
            if (!chunk.isBlank()) chunks.add(chunk);
            start = end;
        }
        return chunks;
    }

    private static boolean question(String text) {
        String line = text.stripTrailing();
        return line.endsWith("？") || line.endsWith("?");
    }

    static List<String> merge(List<String> parts) {
        List<String> result = new ArrayList<>();
        boolean joinable = false;
        for (String text : parts) {
            String line = text.strip();
            boolean plain = !question(line) && !line.startsWith("#")
                    && !line.matches("(?:[*]{2})?[0-9]+[.、）].*");
            if (plain && joinable && result.getLast().length() + text.length() <= 120) {
                text = result.removeLast() + text;
            }
            result.add(text);
            joinable = plain && !text.endsWith("\n");
        }
        return result;
    }

    private void run(String owner, String id, String text, String voice, Map<String, String> terms,
                     long queued, String url) {
        long start = System.nanoTime();
        var timing = new org.springframework.util.StopWatch();
        timing.setKeepTaskList(true);
        boolean completed = false;
        Path pcm = directory.resolve(id + ".pcm");
        Path mp3 = audioDirectory.resolve(id + ".mp3");
        String uploaded = null;
        String failure = "语音合成失败，请检查语音服务";
        try {
            var budget = repository.budget(owner, false);
            if (url != null) {
                timing.start("fetch");
                failure = ErrorCode.WEB_FETCH.message;
                repository.progress(id, "FETCHING", 0, false, null);
                var article = reader.read(url);
                timing.stop();
                timing.start("script");
                failure = ErrorCode.WEB_SCRIPT.message;
                repository.progress(id, "READING", 0, false, null);
                text = analysis.script(article, () -> repository.progress(id, "WRITING", 0, false, null));
                repository.script(id, article.title(), text);
                timing.stop();
                failure = "语音合成失败，请检查语音服务";
            }
            var segments = merge(split(text));
            var spoken = segments.stream().map(s -> pronounce(s, terms)).toList();
            if (spoken.stream().mapToInt(String::length).sum() > 2000) {
                throw new BusinessException(ErrorCode.TTS_TEXT_LENGTH);
            }
            List<Chapter> chapters = new ArrayList<>();
            try (var out = Files.newOutputStream(pcm)) {
                for (int i = 0; i < segments.size(); i++) {
                    if (Thread.interrupted()) throw new InterruptedException();
                    repository.progress(id, "SYNTHESIZING", 95 * i / segments.size(), false, null);
                    String original = segments.get(i);
                    if (spoken.get(i).isBlank()) continue;
                    chapters.add(new Chapter(original.strip().replaceAll("[#*~]", "").strip(),
                            Files.size(pcm) / 48000.0, original));
                    timing.start("dashscope");
                    // Terms can expand a short sentence beyond the provider's 600 character limit.
                    for (String chunk : splitForProvider(spoken.get(i))) {
                        byte[] wav = cloud.wav(chunk, voice);
                        budget.check((Files.size(pcm) + wav.length - 44) / 2);
                        out.write(wav, 44, wav.length - 44);
                    }
                    timing.stop();
                    if (i + 1 < segments.size()) out.write(new byte[question(original) ? 24000 : 9600]);
                    budget.check(Files.size(pcm) / 2);
                }
            }
            if (chapters.isEmpty()) throw new BusinessException(ErrorCode.INVALID_INPUT);
            failure = "音频转换失败，请检查 FFmpeg";
            timing.start("encode");
            encode(pcm, mp3);
            timing.stop();
            failure = ErrorCode.TTS_STORAGE.message;
            timing.start("upload");
            String key = repository.audioKey(id);
            storage.upload(mp3, key);
            if (!storage.local()) uploaded = key;
            timing.stop();
            if (!storage.local()) delete(mp3);
            failure = ErrorCode.TTS_DATABASE.message;
            timing.start("persist");
            repository.complete(owner, id, groupChapters(chapters), Files.size(pcm) / 2, waveform(pcm));
            completed = true;
        } catch (Exception ex) {
            if (ex instanceof BusinessException business) failure = business.error.message;
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            LoggerFactory.getLogger(TtsService.class).warn("TTS failed: {}", ex.getClass().getSimpleName());
            delete(mp3);
            if (uploaded != null) {
                try {
                    storage.remove(uploaded);
                } catch (BusinessException ignored) {
                    LoggerFactory.getLogger(TtsService.class).warn("TTS cleanup failed id={}", id);
                }
            }
            repository.progress(id, "FAILED", 0, false, failure);
        } finally {
            if (timing.isRunning()) timing.stop();
            Map<String, Long> stages = new LinkedHashMap<>();
            for (var task : timing.getTaskInfo()) stages.merge(task.getTaskName(), task.getTimeNanos(), Long::sum);
            stages.replaceAll((name, nanos) -> nanos / 1_000_000);
            LoggerFactory.getLogger(TtsService.class).info("TTS id={} completed={} queueMs={} stagesMs={} totalMs={}",
                    id, completed, (start - queued) / 1_000_000, stages, (System.nanoTime() - queued) / 1_000_000);
            delete(pcm);
        }
    }

    static String pronounce(String original, Map<String, String> terms) {
        String text = original.replaceAll("(?m)^#{1,6} +", "").replace("**", "").replace("`", "");
        if (terms.isEmpty()) return text;
        String regex = terms.keySet().stream().sorted(Comparator.comparingInt(String::length).reversed())
                .map(java.util.regex.Pattern::quote).collect(java.util.stream.Collectors.joining("|"));
        return java.util.regex.Pattern.compile(regex).matcher(text).replaceAll(match ->
                java.util.regex.Matcher.quoteReplacement(terms.get(match.group())));
    }

    static List<Chapter> groupChapters(List<Chapter> segments) {
        boolean structured = segments.stream().anyMatch(c -> c.text().strip().startsWith("#"));
        if (!structured) return segments;
        List<Chapter> result = new ArrayList<>();
        for (Chapter segment : segments) {
            String line = segment.text().strip();
            boolean heading = line.startsWith("#") || line.matches("(?:[*]{2})?[0-9]+[.、）].*");
            if (result.isEmpty() || heading) {
                if (!segment.title().equals("常见追问")) result.add(segment);
            } else {
                Chapter last = result.removeLast();
                result.add(new Chapter(last.title(), last.start(), last.text() + segment.text()));
            }
        }
        return result.isEmpty() ? segments : result;
    }

    private List<Integer> waveform(Path pcm) throws IOException {
        long count = Files.size(pcm) / 2;
        int[] peaks = new int[72];
        int max = 1;
        try (var in = new java.io.BufferedInputStream(Files.newInputStream(pcm))) {
            for (long i = 0; i < count; i++) {
                int amplitude = Math.abs((int) (short) (in.read() | (in.read() << 8)));
                int bin = (int) (i * peaks.length / count);
                peaks[bin] = Math.max(peaks[bin], amplitude);
                max = Math.max(max, amplitude);
            }
        }
        int scale = max;
        return Arrays.stream(peaks).map(v -> 8 + 88 * v / scale).boxed().toList();
    }

    private void encode(Path pcm, Path mp3) throws IOException, InterruptedException {
        Process process = new ProcessBuilder("ffmpeg", "-nostdin", "-v", "error", "-f", "s16le",
                "-ar", "24000", "-ac", "1", "-i", pcm.toString(), "-b:a", "96k", mp3.toString())
                .redirectError(ProcessBuilder.Redirect.DISCARD).start();
        try {
            if (!process.waitFor(2, TimeUnit.MINUTES) || process.exitValue() != 0 || Files.size(mp3) == 0) {
                throw new IOException("MP3 encoding failed");
            }
        } finally {
            process.destroyForcibly();
        }
    }

    private synchronized void cleanup() {
        Instant now = Instant.now();
        clips.values().removeIf(clip -> !clip.expiry().isAfter(now) && (storage.local() || delete(clip.file())));
    }

    private boolean delete(Path file) {
        try {
            Files.deleteIfExists(file);
            return true;
        } catch (IOException ex) {
            LoggerFactory.getLogger(TtsService.class).warn("TTS cleanup failed");
            return false;
        }
    }

    @PreDestroy
    void close() throws IOException {
        cleaner.shutdownNow();
        worker.shutdownNow();
        try (var files = Files.list(directory)) {
            files.forEach(this::delete);
        }
        delete(directory);
    }
}
