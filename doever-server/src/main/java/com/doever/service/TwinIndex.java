package com.doever.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class TwinIndex {
    public record Card(String id, String title, String content, List<String> keywords, String kind) {}
    private record Bundle(String model, List<String> lines, List<byte[]> vectors) {}
    private record Row(Card card, Map<String, Integer> terms, Set<String> heading, int length, float[] vector) {}
    private record Match(Card card, double score) {}
    private record Embeddings(float[][] embeddings) {}

    private static final Logger LOG = LoggerFactory.getLogger(TwinIndex.class);
    private static final String OLLAMA = "http://127.0.0.1:11434/api/";
    private static final Pattern TERM = Pattern.compile("(?=(\\p{IsHan}{2}))|[a-z0-9]+");
    private static final Snapshot CLOSED = new Snapshot("", Map.of());
    private final RestClient client;
    private final ObjectMapper json;
    private final Path index;
    private final Path approvals;
    private final String embedding;
    private Snapshot cached = CLOSED;

    public TwinIndex(RestClient client, ObjectMapper json,
                     @Value("${twin.public-index:}") String index,
                     @Value("${twin.approvals:}") String approvals,
                     @Value("${twin.embedding:}") String embedding) {
        this.client = client;
        this.json = json;
        this.index = index.isBlank() ? null : Path.of(index);
        this.approvals = approvals.isBlank() ? null : Path.of(approvals);
        this.embedding = embedding;
    }

    public static final class Snapshot {
        private final String version;
        private final Map<String, Card> cards;
        private final List<Row> rows = new ArrayList<>();
        private final Map<String, Integer> df = new HashMap<>();
        private final double averageLength;

        public Snapshot(String version, Map<String, Card> cards) {
            this(version, cards, Map.of());
        }

        private Snapshot(String version, Map<String, Card> cards, Map<String, float[]> vectors) {
            this.version = version;
            this.cards = Map.copyOf(cards);
            int total = 0;
            for (Card card : cards.values()) {
                String heading = card.title + " " + String.join(" ", card.keywords);
                var counts = terms(heading + " " + card.content);
                int length = counts.values().stream().mapToInt(Integer::intValue).sum();
                counts.keySet().forEach(term -> df.merge(term, 1, Integer::sum));
                rows.add(new Row(card, counts, terms(heading).keySet(), length, vectors.get(card.id)));
                total += length;
            }
            averageLength = Math.max(1, total) / (double) Math.max(1, rows.size());
        }

        public String version() {
            return version;
        }

        public Map<String, Card> cards() {
            return cards;
        }
    }

    // 每次复验文件和可选授权版本，撤回后不读取旧快照或私有索引。
    public synchronized Snapshot snapshot() {
        if (index == null) return CLOSED;
        try {
            Path checksum = Path.of(index + ".sha256");
            if (Files.size(index) > 16 * 1024 * 1024 || Files.size(checksum) > 128
                    || (approvals != null && Files.size(approvals) > 256 * 1024)) {
                return cached = CLOSED;
            }
            byte[] data = Files.readAllBytes(index);
            String digest = sha(data);
            if (!digest.equals(Files.readString(checksum).strip())) return cached = CLOSED;
            String allow = approvals == null ? "" : Files.readString(approvals);
            String version = digest + (approvals == null ? "" : sha(allow.getBytes(StandardCharsets.UTF_8)));
            if (version.equals(cached.version)) return cached;
            return cached = load(data, version, new HashSet<>(allow.lines().toList()));
        } catch (IOException | RuntimeException unavailable) {
            return cached = CLOSED;
        }
    }

    private Snapshot load(byte[] data, String version, Set<String> grants) throws IOException {
        Bundle bundle = json.readValue(data, Bundle.class);
        boolean dense = !embedding.isBlank() && embedding.equals(bundle.model);
        if (dense && bundle.lines.size() != bundle.vectors.size()) return CLOSED;
        Map<String, Card> cards = new LinkedHashMap<>();
        Map<String, float[]> vectors = new HashMap<>();
        for (int i = 0; i < bundle.lines.size(); i++) {
            String line = bundle.lines.get(i);
            JsonNode item = json.readTree(line);
            String id = item.path("id").asText("");
            String title = item.path("title").asText("");
            String content = item.path("content").asText("");
            if (!"public".equals(item.path("visibility").asText()) || !id.matches("lf-[0-9]{3,6}")
                    || title.isBlank() || content.isBlank() || cards.containsKey(id)) return CLOSED;
            if (approvals != null && !grants.contains(id + "\t" + sha(line.getBytes(StandardCharsets.UTF_8)))) {
                continue;
            }
            List<String> keywords = new ArrayList<>();
            for (JsonNode keyword : item.path("keywords")) keywords.add(keyword.asText());
            cards.put(id, new Card(id, title, content, List.copyOf(keywords), item.path("kind").asText("")));
            if (dense) {
                var bytes = ByteBuffer.wrap(bundle.vectors.get(i)).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();
                float[] vector = new float[bytes.remaining()];
                bytes.get(vector);
                vectors.put(id, vector);
            }
        }
        return cards.isEmpty() ? CLOSED : new Snapshot(version, cards, vectors);
    }

    private static String sha(byte[] data) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String normalize(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
    }

    // 中文用重叠双字，英文和数字保留完整词。
    private static Map<String, Integer> terms(String text) {
        var result = new HashMap<String, Integer>();
        var matcher = TERM.matcher(normalize(text));
        while (matcher.find()) {
            result.merge(matcher.group(1) == null ? matcher.group() : matcher.group(1), 1, Integer::sum);
        }
        return result;
    }

    public List<Card> search(Snapshot snapshot, List<String> queries, int limit) {
        var inputs = queries.stream().filter(q -> !q.isBlank()).distinct().limit(8).toList();
        if (snapshot.cards.isEmpty() || inputs.isEmpty() || limit <= 0) return List.of();
        float[][] vectors = snapshot.rows.getFirst().vector == null ? null : embed(inputs);
        List<List<Match>> rankings = new ArrayList<>();
        for (int i = 0; i < inputs.size(); i++) {
            String text = normalize(inputs.get(i));
            var words = terms(text).keySet();
            float[] query = vectors == null ? null : vectors[i];
            var matches = snapshot.rows.stream()
                    .map(row -> rank(snapshot, row, text, words, query)).filter(m -> m.score > 0)
                    .sorted(Comparator.comparingDouble(Match::score).reversed()).limit(limit).toList();
            rankings.add(matches);
        }
        // 按名次交错取各子问题的证据，避免单个高频主题挤掉其他项目。
        var result = new LinkedHashSet<Card>();
        for (int rank = 0; rank < Math.min(limit, snapshot.rows.size()); rank++) {
            for (var list : rankings) {
                if (rank < list.size()) result.add(list.get(rank).card);
                if (result.size() >= limit) return List.copyOf(result);
            }
        }
        return List.copyOf(result);
    }

    private Match rank(Snapshot snapshot, Row row, String text, Set<String> terms, float[] query) {
        double bm25 = 0;
        double k = 1.2 * (0.25 + 0.75 * row.length / snapshot.averageLength);
        for (String term : terms) {
            int count = row.terms.getOrDefault(term, 0);
            if (count == 0) continue;
            double idf = Math.log((snapshot.rows.size() + 1.0) / (snapshot.df.get(term) + 0.5));
            bm25 += idf * count * 2.2 / (count + k) * (row.heading.contains(term) ? 1.5 : 1);
        }
        double lexical = bm25 / (bm25 + 10);
        double score = lexical;
        if (query != null && query.length == row.vector.length) {
            double dot = 0;
            for (int j = 0; j < query.length; j++) dot += query[j] * row.vector[j];
            score = 0.35 * lexical + 0.65 * Math.max(0, (dot - 0.47) / 0.53);
        }
        if (text.contains(normalize(row.card.title))) score += 0.16;
        if (row.card.keywords.stream().anyMatch(word -> text.contains(normalize(word)))) score += 0.06;
        return new Match(row.card, score);
    }

    private float[][] embed(List<String> inputs) {
        if (embedding.toLowerCase(Locale.ROOT).contains("cloud")) return null;
        try {
            var info = client.post().uri(OLLAMA + "show").body(Map.of("model", embedding))
                    .retrieve().body(JsonNode.class);
            if (info == null || info.hasNonNull("remote_model") || info.hasNonNull("remote_host")
                    || info.at("/details/format").asText("").isBlank()) {
                LOG.warn("无法确认本机向量模型，仅检索关键词");
                return null;
            }
            var response = client.post().uri(OLLAMA + "embed")
                    .body(Map.of("model", embedding, "input", inputs, "truncate", false))
                    .retrieve().body(Embeddings.class);
            if (response != null && response.embeddings.length == inputs.size()) return response.embeddings;
        } catch (RuntimeException unavailable) {
            // HTTP 异常可能携带问题原文。
        }
        LOG.warn("本机向量服务不可用，仅检索关键词");
        return null;
    }
}
