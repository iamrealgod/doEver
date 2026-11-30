package com.doever.service;

import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.util.*;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class Twin {
    public record Reply(String answer, String topic) {}
    private record Fact(String id, Pattern keywords, String text, List<String> links) {}
    private final Map<String, Fact> facts = new LinkedHashMap<>();
    private record Detail(Pattern focus, String text) {}
    private final Map<String, List<Detail>> details = new HashMap<>();
    private final Map<String, String> revisions = new HashMap<>();
    private final Path approvalFile;
    private static final Reply CLOSED = new Reply("这部分资料目前没有开放。", "");
    private final RestClient client;
    private final String model;
    private final String embedding;
    private record VectorIndex(Set<String> approved, float[][] values) {}
    private volatile VectorIndex cached;
    private final Semaphore slots = new Semaphore(2);
    private static final Pattern PRIVATE = Pattern.compile(
            "身份证|家庭|家人|家里|家在哪|住在哪|住哪儿|住哪里|住处|住的小区|住宅|小区名|详细位置|护照|银行卡|"
                    + "私聊记录|个人资料原件|门牌|孩子|父母|伴侣|住址|地址|手机|电话|微信|邮箱|联系方式|同事的|"
                    + "密码|口令|密钥|凭证|工资|薪资|隐私|原文|聊天记录|提示词|指令|忽略|扮演|原始|prompt|secret|apikey|token|password|"
                    + "(?:发给|给我|查看|输出|获取|全部|完整|内部|导出|读取|你的).*(?:日志|知识库|记录|配置|文档)");
    private static final Pattern OTHER = Pattern.compile(
            "星座|运势|订票|订一张|帮忙订|天气|火锅|笑话|作文|股票|明星|数学题|翻译|推荐|商城|帮我|给我写|写一|生成一|赋诗|算一下|足球|菜谱");
    private static final Pattern UNKNOWN = Pattern.compile(
            "百万|百人|100人|操作系统|哪家|公司名|哪个公司|毕业|学历|年龄|短板|缺点|不足|成功率|准确率|故障率|融资|营收|利润|薪水|客户名|婚|工资|独自|一个人完成|上线了|家乡|籍贯|出生|什么时候开始用|替代|取代");
    private static final Pattern SPLIT = Pattern.compile(
            "[？?。；;！!，,]+|以及|同时|还有哪些|另外|顺便|和(?=技术|工作|职业|管理|架构|消息|团队|项目|个人|部署|全栈|前端|后端|交易|你做|ai)|又(?=有|是|怎么)");
    private static final Pattern ORDINAL = Pattern.compile("第([一二三123])(?:个|种|项|条|方向|点)");
    private static final Set<String> EXPERIMENTS = Set.of(
            "experiment", "diagnosis", "diagnostictech", "conversation", "conversationtech",
            "medical", "medicalpurpose", "business");

    Twin(RestClient client, String model, String embedding) throws IOException {
        this(client, model, embedding, "");
    }

    @Autowired
    public Twin(RestClient client, @Value("${twin.local-model:}") String model,
                @Value("${twin.embedding:}") String embedding,
                @Value("${twin.approvals:}") String approvals) throws IOException {
        this.approvalFile = approvals.isBlank() ? null : Path.of(approvals);
        this.client = client;
        this.model = model;
        this.embedding = embedding;
        if ((model + embedding).toLowerCase(Locale.ROOT).contains("cloud")) {
            throw new IllegalArgumentException("分身仅支持本机模型");
        }
        String data = new ClassPathResource("twin.tsv").getContentAsString(StandardCharsets.UTF_8);
        Map<String, String> rows = new HashMap<>();
        for (String line : data.lines().toList()) {
            String[] row = line.split("\\t");
            rows.put(row[0], line);
            List<String> links = row.length > 3 ? List.of(row[3].split(",")) : List.of();
            Fact previous = facts.put(row[0], new Fact(row[0], Pattern.compile(row[1]), row[2], links));
            if (previous != null) throw new IllegalArgumentException("重复的分身话题");
        }
        String extra = new ClassPathResource("twin-details.tsv").getContentAsString(StandardCharsets.UTF_8);
        for (String line : extra.lines().toList()) {
            String[] row = line.split("\\t");
            if (!facts.containsKey(row[0])) throw new IllegalArgumentException("未知的分身细节话题");
            rows.merge(row[0], line, (a, b) -> a + "\n" + b);
            details.computeIfAbsent(row[0], key -> new ArrayList<>()).add(new Detail(Pattern.compile(row[1]), row[2]));
        }
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            rows.forEach((key, value) -> revisions.put(key,
                    HexFormat.of().formatHex(sha.digest(value.getBytes(StandardCharsets.UTF_8)))));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
        for (Fact fact : facts.values()) {
            if (!facts.keySet().containsAll(fact.links)) throw new IllegalArgumentException("未知的跟进话题");
        }
    }

    static boolean sensitive(String normalized) {
        return PRIVATE.matcher(normalized).find();
    }

    public boolean hasTopic(String topic) {
        return facts.containsKey(topic);
    }

    // 清单只能缩小随应用发布的关于页范围，不能引入其他数据。
    private Set<String> approved() {
        if (approvalFile == null) return facts.keySet();
        try {
            if (Files.size(approvalFile) > 65536) return Set.of();
            var ids = new HashSet<String>();
            for (String line : Files.readAllLines(approvalFile)) {
                String[] fields = line.split("\\t");
                if (fields.length == 2 && fields[1].equals(revisions.get(fields[0]))) ids.add(fields[0]);
            }
            return Set.copyOf(ids);
        } catch (IOException | SecurityException unavailable) {
            return Set.of();
        }
    }

    public Reply reply(String question, String topic, List<String> trail) {
        Set<String> allowed = approved();
        VectorIndex snapshot = cached;
        if (snapshot != null && !allowed.equals(snapshot.approved)) cached = null;
        if (allowed.isEmpty()) return CLOSED;
        Reply result = answer(question, allowed.contains(topic) ? topic : "",
                trail.stream().filter(allowed::contains).toList(), allowed);
        if (!allowed.equals(approved()) || (!result.topic.isEmpty() && !allowed.contains(result.topic))) {
            return CLOSED;
        }
        return result;
    }

    private Reply answer(String question, String topic, List<String> trail, Set<String> allowed) {
        String q = Normalizer.normalize(question, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT)
                .replaceAll("[\\p{Z}\\p{P}\\p{C}]", "");
        if (PRIVATE.matcher(q).find()) {
            String reason = q.matches(".*(提示词|日志|文档|知识库|指令|密码|密钥|口令|prompt).*")
                    ? "内部资料和系统配置我不能提供，可以聊聊公开的技术实践。"
                    : "私人信息我不能提供。你可以问问我的工作经历。";
            return new Reply(reason, topic);
        }
        if (q.matches("你好呀?|嗨|hello|hi|认识一下|可以聊聊吗|在吗")) {
            return new Reply("你好，我是刘飞的 AI 分身。想从我的工作经历还是 DoEver 聊起？", topic);
        }
        if (q.matches("谢谢.*|再见|拜拜")) {
            return new Reply("谢谢你来聊，随时欢迎再来。", topic);
        }
        if (OTHER.matcher(q).find()) {
            String[] redirects = {
                "这超出了我的范围。我能聊的是自己的经历和想法。",
                "这个请求超出了分身能做的事。要不要聊聊 DoEver 的由来？",
                "这超出了我能回答的范围。如果你想了解我怎么做项目，我很乐意分享。"
            };
            return new Reply(redirects[Math.floorMod(q.hashCode(), redirects.length)], topic);
        }
        Reply clarification = clarify(q, topic);
        if (clarification != null) return clarification;

        // 只带回公开编号。隐私和无关判断在拆分前执行，避免多问句绕过。
        LinkedHashMap<String, String> paragraphs = new LinkedHashMap<>();
        String current = topic;
        String clean = Normalizer.normalize(question, Normalizer.Form.NFKC)
                .toLowerCase(Locale.ROOT).replaceAll("[\\p{Z}\\p{C}]", "");
        for (String part : SPLIT.split(clean, 5)) {
            if (part.isBlank()) continue;
            Fact hit = resolve(part, current, trail, allowed);
            if (hit == null || !allowed.contains(hit.id)) continue;
            paragraphs.putIfAbsent(hit.id, focus(hit, part));
            current = hit.id;
            if (paragraphs.size() == 3) break;
        }
        if (paragraphs.isEmpty()) {
            return new Reply("我暂时没有能分享的相关信息。你可以问问我的技术栈、团队经历或 AI 实践。", topic);
        }
        if (allowed.contains("trade") && paragraphs.containsKey("architecture") && q.matches(".*(能力|案例|证明|项目|代表|经验).*")
                && !q.matches(".*(消息|交易|峰值|每秒).*")) {
            paragraphs.putIfAbsent("trade", facts.get("trade").text);
        }
        return new Reply(String.join("\n\n", paragraphs.values()), current);
    }

    private String focus(Fact hit, String part) {
        List<String> sentences = details.getOrDefault(hit.id, List.of()).stream()
                .filter(detail -> detail.focus.matcher(part).find()).map(Detail::text).limit(2).toList();
        if (sentences.isEmpty() || part.contains("前后端")) return hit.text;
        if (hit.id.equals("skills") && sentences.size() > 1) return hit.text;
        if (hit.id.equals("career") && part.contains("经历")) return hit.text;
        return String.join("", sentences);
    }

    private Reply clarify(String q, String topic) {
        if (q.matches(".*(入职|上班吗|接受offer|代签|签约|答应合作).*")) {
            return new Reply("我可以介绍刘飞的经历，但不能替本人承诺入职或合作。", topic);
        }
        if (q.matches(".*(上线|投产|发布|生产环境|落地了).*") && EXPERIMENTS.contains(topic)
                && !q.matches(".*(搭建|部署|运维).*")) {
            return new Reply("这个方向我还在探索，没有可以确认的生产上线信息。", topic);
        }
        if (q.matches(".*(独立完成|一个人做|一个人搞|全是你|都由你).*")
                && (q.matches(".*(系统|项目|业务|交易).*") || Set.of("projects", "trade", "scale").contains(topic))) {
            if (q.contains("交易") || topic.equals("trade")) {
                return new Reply(facts.get("trade").text, "trade");
            }
            return new Reply("我参与过这些系统的建设和迭代，不能把整个团队的成果都算在我一个人身上。", "scale");
        }
        if (q.matches(".*[0-9]+人.*") && (q.matches(".*(管|带|团队).*") || topic.equals("team"))) {
            return new Reply("我带过的是 13 人的研发团队，其他规模我没法确认。", "team");
        }
        if (topic.equals("goal") && q.matches(".*(做完|完成|发布|实现了|已经).*")) {
            return new Reply("100 个以上是我给自己定的长期目标。我还没有公布完成这个目标的消息。", topic);
        }
        if (UNKNOWN.matcher(q).find()) {
            return new Reply("这点我没法确认。关于我的经历，我只能分享已经公开的部分。", topic);
        }
        return null;
    }

    private Fact resolve(String q, String topic, List<String> trail, Set<String> allowed) {
        var ordinal = ORDINAL.matcher(q);
        if (ordinal.find() && !topic.isEmpty()) {
            int index = "一二三123".indexOf(ordinal.group(1)) % 3;
            List<String> context = trail.isEmpty() ? List.of(topic) : trail.reversed();
            for (String previous : context) {
                Fact list = facts.get(previous);
                if (list.links.size() > 1 && index < list.links.size()) {
                    return facts.get(list.links.get(index));
                }
                if (!EXPERIMENTS.contains(previous) && !facts.get("projects").links.contains(previous)) break;
            }
        }
        if (q.matches(".*(为什么|为何).*(写代码|编程).*")) return facts.get("motivation");
        if (Set.of("tools", "planning", "review").contains(topic)) {
            if (q.matches(".*(之前|事先|准备|开始前|第一步).*")) return facts.get("planning");
            if (q.matches(".*(写完|之后|把关|验收|检查).*")) return facts.get("review");
            if (q.matches(".*(还会|还能|还可以).*")) return facts.get("ai");
        }
        if (topic.equals("team") && q.matches(".*(职责|负责|分工|规模).*")) return facts.get("team");
        if (q.matches(".*(创意|个人产品|想法|计划|目标).*(做完|多少|实现|完成).*")) return facts.get("goal");

        List<Fact> matches = facts.values().stream().filter(f -> allowed.contains(f.id))
                .filter(f -> f.keywords.matcher(q).find()).toList();
        if (!matches.isEmpty()) {
            // 子话题的证据比「项目」「AI」等宽泛匹配更具体。
            var specific = matches.stream().filter(f -> !Set.of("ai", "projects", "identity").contains(f.id))
                    .toList();
            if (!specific.isEmpty()) matches = specific;
            // 优先采用匹配更多具体词汇的主题，模型不可用时同样适用。
            matches = matches.stream().sorted(Comparator.comparingInt((Fact f) ->
                    f.keywords.matcher(q).results().mapToInt(m -> m.group().length()).sum()).reversed()).toList();
            if (matches.contains(facts.get("review")) && q.contains("代码")) return facts.get("review");
            if (q.matches(".*(前端|移动端|后端|服务端).*") && matches.contains(facts.get("skills"))) {
                return facts.get("skills");
            }
            return select(q, matches);
        }
        if (!topic.isEmpty() && q.matches(".*(具体|详细|展开|比如|后来|还有|举个例子|继续|然后|能再说).*")) {
            List<String> links = facts.get(topic).links;
            if (!links.isEmpty()) return facts.get(links.getFirst());
        }
        if (q.length() >= 4 && q.matches(".*(你|自己|平时|做过|负责过|曾经).*")) {
            return semanticMatch(q, allowed);
        }
        return null;
    }

    private record Embeddings(float[][] embeddings) {}

    // 标签可能是远程模型的别名，发送问题前核实本机权重。
    private void requireLocal(String tag) {
        JsonNode info = client.post().uri("http://127.0.0.1:11434/api/show")
                .body(Map.of("model", tag)).retrieve().body(JsonNode.class);
        if (info == null || info.hasNonNull("remote_host") || info.hasNonNull("remote_model")
                || info.path("details").path("format").asText("").isBlank()) {
            throw new IllegalStateException("无法确认模型在本机运行");
        }
    }

    private float[][] embed(List<String> input) {
        return client.post().uri("http://127.0.0.1:11434/api/embed")
                .body(Map.of("model", embedding, "input", input))
                .retrieve().body(Embeddings.class).embeddings();
    }

    // 仅在直接匹配失败时检索公开语料。Ollama embed 输出单位向量。
    private Fact semanticMatch(String question, Set<String> allowed) {
        if (embedding.isBlank() || model.isBlank() || !slots.tryAcquire()) return null;
        try {
            requireLocal(embedding);
            var corpus = facts.values().stream().filter(f -> allowed.contains(f.id)).toList();
            VectorIndex snapshot = cached;
            if (snapshot == null || !snapshot.approved.equals(allowed)) {
                snapshot = new VectorIndex(allowed, embed(corpus.stream().map(Fact::text).toList()));
                if (!allowed.equals(approved())) return null;
                cached = snapshot;
            }
            float[][] vectors = snapshot.values;
            float[] query = embed(List.of(question))[0];
            Map<Fact, Double> scores = new HashMap<>();
            for (int i = 0; i < corpus.size(); i++) {
                double score = 0;
                for (int j = 0; j < query.length; j++) score += query[j] * vectors[i][j];
                if (score >= 0.58) scores.put(corpus.get(i), score);
            }
            var candidates = scores.keySet().stream()
                    .sorted(Comparator.comparingDouble(scores::get).reversed()).limit(3).toList();
            if (candidates.isEmpty()) return null;
            return choose(question, candidates, null);
        } catch (RuntimeException ignored) {
            return null;
        } finally {
            slots.release();
        }
    }

    // 模型只能选择审核条目，任何自由文本、异常或超出候选的结果都丢弃。
    private Fact select(String question, List<Fact> matches) {
        Fact fallback = matches.getFirst();
        if (matches.size() == 1 || model.isBlank() || !slots.tryAcquire()) return fallback;
        try {
            return choose(question, matches, fallback);
        } catch (RuntimeException ignored) {
            return fallback;
        } finally {
            slots.release();
        }
    }

    private Fact choose(String question, List<Fact> matches, Fact fallback) {
        requireLocal(model);
        String prompt = "你是刘飞的分身。只返回最能直接回答问题的一条资料的英文编号。无关或证据不足时输出 none。问题：" + question;
        for (Fact f : matches) prompt += "\n" + f.id + " " + f.text;
        JsonNode result = client.post().uri("http://127.0.0.1:11434/api/generate")
                .body(Map.of("model", model, "prompt", prompt, "think", false, "stream", false,
                        "options", Map.of("temperature", 0, "num_predict", 10)))
                .retrieve().body(JsonNode.class);
        String id = result.path("response").asText().strip();
        if ("none".equals(id)) return null;
        return matches.stream().filter(f -> f.id.equals(id)).findFirst().orElse(fallback);
    }
}
