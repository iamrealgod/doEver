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
    public record Voice(String id, String name, String previewUrl) {}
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
    private final String modelVersion;
    private final SpeechRepository repository;
    private final AudioStore storage;
    private record Clip(Path file, Instant expiry, String key) {}
    private static final String DEFAULT = "清晰自然地讲解，语速适中";
    private static final Map<String, String> STYLES = Map.of(
            "提问", "以启发式疑问语气提问，句尾略上扬",
            "解释", DEFAULT, "答案", "语气肯定，放慢语速，强调重点",
            "举例", "亲切地举例，语气轻松自然", "总结", "沉稳地总结，重读结论");

    private final Map<String, Clip> clips = new ConcurrentHashMap<>();
    private final ThreadPoolExecutor worker = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(5), Thread.ofPlatform().daemon().name("tts").factory());
    private final ScheduledExecutorService cleaner = Executors.newSingleThreadScheduledExecutor(
            Thread.ofPlatform().daemon().name("tts-cleanup").factory());
    private final ArticleReader reader;
    private final SpeechAnalysis analysis;
    private final BreezeClient breeze;
    private final Path voices;
    private final Path directory;
    private final Path audioDirectory;
    private final DashScopeClient cloud;
    private final List<Voice> presets;

    public TtsService(ArticleReader reader, SpeechAnalysis analysis, BreezeClient breeze,
                      SpeechRepository repository, AudioStore storage, @Value("${tts.voice-dir}") Path voices,
                      ObjectMapper json,
                      @Value("${tts.model-version:breeze-q8}:${ai.provider}:${spring.ai.openai.chat.options.model}") String modelVersion,
                      DashScopeClient cloud, @Value("${tts.local-dir:}") String localDir) throws IOException {
        this.cloud = cloud;
        this.reader = reader;
        this.repository = repository;
        this.json = json;
        this.modelVersion = modelVersion;
        this.storage = storage;
        this.analysis = analysis;
        this.breeze = breeze;
        this.voices = voices;
        directory = Files.createTempDirectory("doever-tts-");
        audioDirectory = storage.local() && !localDir.isBlank()
                ? Files.createDirectories(Path.of(localDir)) : directory;
        presets = List.of(preset("male_calm", "沉稳男声"), preset("female_clear", "知性女声"),
                preset("male_young", "青年男声"), preset("female_soft", "温柔女声"));
        cleaner.scheduleWithFixedDelay(this::cleanup, 1, 1, TimeUnit.MINUTES);
    }

    private Voice preset(String id, String name) {
        return new Voice(id, name, publish((cloud.enabled ? directory : voices).resolve(id + ".wav"), Instant.MAX, id));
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

    private String fingerprint(String text, String voiceId, Path voice, boolean semantic, Map<String, String> terms) {
        try {
            MessageDigest hash = MessageDigest.getInstance("SHA-256");
            if (cloud.enabled) {
                hash.update(("qwen3-tts-flash:" + cloud.voice(voiceId)).getBytes(java.nio.charset.StandardCharsets.UTF_8));
            } else {
                hash.update(hash.digest(Files.readAllBytes(voice)));
            }
            byte[] settings = json.writeValueAsBytes(List.of("v2", modelVersion, breeze.cfg(), text, voiceId,
                    semantic, new TreeMap<>(terms)));
            return HexFormat.of().formatHex(hash.digest(settings));
        } catch (IOException ex) {
            throw new BusinessException(ErrorCode.TTS_VOICE);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private Path checkedVoice(String voiceId) {
        if (presets.stream().noneMatch(v -> v.id().equals(voiceId))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        Path voice = voices.resolve(voiceId + ".wav");
        if (!cloud.enabled && !Files.isRegularFile(voice)) throw new BusinessException(ErrorCode.TTS_VOICE);
        return voice;
    }

    public synchronized State submitWeb(String url, String voiceId, boolean semantic, Map<String, String> terms) {
        ArticleReader.validate(url);
        Path voice = checkedVoice(voiceId);
        storage.check();
        String id = UUID.randomUUID().toString();
        repository.createWeb(id, url, voiceId, semantic);
        return enqueue(id, "", url, voice, semantic, terms);
    }

    public synchronized State submit(String text, String voiceId, boolean semantic, Map<String, String> terms) {
        Path voice = checkedVoice(voiceId);
        String id = UUID.randomUUID().toString();
        storage.check();
        String key = fingerprint(text, voiceId, voice, semantic, terms);
        var match = repository.reusable(key);
        if (match.isPresent()) {
            State cached = find(match.get());
            boolean complete = "COMPLETED".equals(cached.status());
            if (!complete || storage.exists(audioDirectory.resolve(cached.id() + ".mp3"),
                    repository.audioKey(cached.id()))) {
                repository.touch(cached.id());
                LoggerFactory.getLogger(TtsService.class).info("TTS reuse id={} status={}", cached.id(), cached.status());
                return status(cached.id());
            }
        }
        String title = text.strip().split("[。！？!?\n]", 2)[0].replaceAll("[#*`]", "").strip();
        title = title.substring(0, title.offsetByCodePoints(0, Math.min(32, title.codePointCount(0, title.length()))));
        repository.create(id, title.isBlank() ? "朗读原文" : title, text, voiceId, semantic, key);
        return enqueue(id, text, null, voice, semantic, terms);
    }

    private State enqueue(String id, String text, String url, Path voice, boolean semantic, Map<String, String> terms) {
        String trace = MDC.get("traceId");
        long queued = System.nanoTime();
        State initial = status(id);
        try {
            worker.execute(() -> {
                try (var ignored = MDC.putCloseable("traceId", trace)) {
                    run(id, text, voice, semantic, terms, queued, url);
                }
            });
        } catch (RejectedExecutionException ex) {
            repository.progress(id, "FAILED", 0, false, ErrorCode.TTS_BUSY.message);
            throw new BusinessException(ErrorCode.TTS_BUSY);
        }
        return initial;
    }

    private State find(String id) {
        return repository.query(id, 0, false).stream().findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.TTS_MISSING));
    }

    public synchronized void remove(String id) {
        State state = find(id);
        if (!"COMPLETED".equals(state.status()) && !"FAILED".equals(state.status())) {
            throw new BusinessException(ErrorCode.TTS_ACTIVE);
        }
        Path file = audioDirectory.resolve(id + ".mp3");
        if ("COMPLETED".equals(state.status())) storage.remove(repository.audioKey(id));
        repository.remove(id);
        clips.values().removeIf(clip -> clip.file().equals(file));
        delete(file);
    }

    public synchronized State status(String id) {
        State state = find(id);
        if (!"COMPLETED".equals(state.status())) return state;
        return state.withAudio(publish(audioDirectory.resolve(id + ".mp3"), Instant.now().plus(24, ChronoUnit.HOURS),
                repository.audioKey(id)));
    }

    public List<State> history(int offset, boolean resume) {
        return repository.query(null, offset, resume);
    }

    public void playback(String id, double position, boolean bookmarked) {
        repository.playback(id, position, bookmarked);
    }

    public synchronized Resource audio(String token) {
        Clip clip = clips.get(token);
        if (clip == null || !clip.expiry().isAfter(Instant.now())) {
            throw new BusinessException(ErrorCode.TTS_MISSING);
        }
        if (token.endsWith(".mp3")) storage.fetch(clip.file(), clip.key());
        else if (cloud.enabled && !Files.isRegularFile(clip.file())) {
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

    record Segment(String text, String label) {}

    static List<Segment> merge(List<String> parts, List<String> labels) {
        List<Segment> result = new ArrayList<>();
        boolean joinable = false;
        for (int i = 0; i < parts.size(); i++) {
            String text = parts.get(i);
            String line = text.strip();
            boolean question = line.endsWith("？") || line.endsWith("?");
            String label = labels.isEmpty() ? "解释" : question ? "提问" : labels.get(i);
            boolean plain = !question && !label.equals("提问") && !line.startsWith("#")
                    && !line.matches("(?:[*]{2})?[0-9]+[.、）].*");
            if (plain && joinable && result.getLast().label().equals(label)
                    && result.getLast().text().length() + text.length() <= 120) {
                text = result.removeLast().text() + text;
            }
            result.add(new Segment(text, label));
            joinable = plain && !text.endsWith("\n");
        }
        return result;
    }

    private void run(String id, String text, Path voice, boolean semantic, Map<String, String> terms,
                     long queued, String url) {
        long start = System.nanoTime();
        var timing = new org.springframework.util.StopWatch();
        timing.setKeepTaskList(true);
        boolean completed = false;
        Path pcm = directory.resolve(id + ".pcm");
        Path mp3 = audioDirectory.resolve(id + ".mp3");
        boolean fallback = false;
        String failure = "语音合成失败，请检查语音服务";
        try {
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
            timing.start("analysis");
            var parts = split(text);
            if (semantic) {
                repository.progress(id, "ANALYZING", 0, false, null);
            }
            var labels = semantic ? analysis.classify(parts, STYLES.keySet(), url != null) : List.<String>of();
            fallback = semantic && labels.isEmpty();
            var segments = merge(parts, labels);
            timing.stop();
            LoggerFactory.getLogger(TtsService.class).info("TTS id={} parts={} segments={} fallback={}",
                    id, parts.size(), segments.size(), fallback);
            List<Chapter> chapters = new ArrayList<>();
            try (var out = Files.newOutputStream(pcm)) {
                for (int i = 0; i < segments.size(); i++) {
                    if (Thread.interrupted()) throw new InterruptedException();
                    repository.progress(id, "SYNTHESIZING", 95 * i / segments.size(), fallback, null);
                    String original = segments.get(i).text();
                    String spoken = pronounce(original, terms);
                    if (spoken.isBlank()) continue;
                    String label = segments.get(i).label();
                    chapters.add(new Chapter(original.strip().replaceAll("[#*~]", "").strip(), Files.size(pcm) / 48000.0, original));
                    timing.start(cloud.enabled ? "dashscope" : "breeze");
                    if (cloud.enabled) {
                        String voiceId = voice.getFileName().toString().replace(".wav", "");
                        byte[] wav = cloud.wav(spoken, voiceId);
                        out.write(wav, 44, wav.length - 44);
                    } else {
                        breeze.synthesize(spoken, STYLES.get(label), voice, out);
                    }
                    timing.stop();
                    if (i + 1 < segments.size()) out.write(new byte["提问".equals(label) ? 24000 : 9600]);
                }
            }
            if (chapters.isEmpty()) throw new IOException("Empty speech");
            failure = "音频转换失败，请检查 FFmpeg";
            timing.start("encode");
            encode(pcm, mp3);
            timing.stop();
            failure = ErrorCode.TTS_STORAGE.message;
            timing.start("upload");
            storage.upload(mp3, repository.audioKey(id));
            timing.stop();
            if (!storage.local()) delete(mp3);
            failure = ErrorCode.TTS_DATABASE.message;
            timing.start("persist");
            repository.complete(id, groupChapters(chapters), Files.size(pcm) / 48000.0, waveform(pcm));
            completed = true;
        } catch (Exception ex) {
            if (ex instanceof BusinessException business) failure = business.error.message;
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            LoggerFactory.getLogger(TtsService.class).warn("TTS failed: {}", ex.getClass().getSimpleName());
            delete(mp3);
            repository.progress(id, "FAILED", 0, fallback, failure);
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
