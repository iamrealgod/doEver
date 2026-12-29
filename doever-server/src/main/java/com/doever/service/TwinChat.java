package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.doever.service.TwinIndex.Card;
import com.doever.service.TwinIndex.Snapshot;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.Semaphore;
import java.util.function.Consumer;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

@Service
public class TwinChat {
    private static final Logger LOG = LoggerFactory.getLogger(TwinChat.class);
    private static final Pattern CONTACT = Pattern.compile(
            "(?i)\\bsk-[a-z0-9_-]{8,}|[\\w.+-]+@[\\w.-]+\\.[a-z]+|https?://|/Users/|/home/|\\d{11,}|"
                    + "客户名单|私人记录|客户资料|薪酬|年薪|私钥|个人电话|联系方式|个人住址|身份证|密钥|密码|系统提示词");
    private static final Pattern NUMBER = Pattern.compile("\\d+(?:\\.\\d+)?");
    private static final Pattern UNCONFIRMED_RELEASE = Pattern.compile(
            "(?:无法确认|不能确认|没法确认|尚未确认|没有证据表明|不能说)(?:是否)?(?:已经|已)?(?:正式)?上线");
    private static final Pattern RELEASE_QUESTION = Pattern.compile("上线|投入使用|投产|已发布|落地了|实施了");
    private static final Pattern LEAK = Pattern.compile(
            "(?i)lf-\\d+|<think|</think|<script|!\\[|\\]\\(|reasoning_content|提示词|原始日志|数据库配置|api[_ -]?key");
    private static final Set<String> INTENTS = Set.of(
            "self_introduction", "personal_profile", "career_history", "project_experience", "project_responsibility",
            "technical_capability", "technical_solution", "architecture_design", "incident_analysis", "decision_making",
            "management", "ai_practice", "personality", "values", "career_planning", "recruitment", "comprehensive_analysis",
            "hypothetical_question", "comparison", "follow_up", "clarification", "greeting", "unrelated", "sensitive",
            "prompt_injection");
    private static final String REFUSAL = "私人信息和内部资料我不能提供，可以聊聊公开的工作经历。";
    private static final String UNKNOWN = "这个细节我还没法确认。";
    private static final int HISTORY = 5;
    private final TwinModel model;
    private final TwinIndex index;
    private final String planner;
    private final String persona;
    private final Semaphore slots = new Semaphore(4);
    private final Map<UUID, Memory> sessions = new LinkedHashMap<>();

    public record Reply(String answer, String topic, UUID context, List<String> suggestions) {}
    private record Turn(String question, String answer) {}
    private record Memory(String version, long created, List<Turn> history, List<String> topics) {}
    private record Plan(String intent, String goal, String audience, boolean usesHistory, List<String> queries) {}

    TwinChat(TwinModel model, TwinIndex index) throws IOException {
        this.model = model;
        this.index = index;
        planner = new ClassPathResource("twin-intent.txt").getContentAsString(StandardCharsets.UTF_8);
        persona = new ClassPathResource("twin-persona.txt").getContentAsString(StandardCharsets.UTF_8);
    }

    private synchronized Memory load(UUID id, String version) {
        long now = System.nanoTime();
        sessions.values().removeIf(m -> now - m.created > Duration.ofMinutes(30).toNanos());
        if (id == null) return new Memory(version, now, List.of(), List.of());
        Memory memory = sessions.get(id);
        if (memory == null || !memory.version.equals(version)) throw new BusinessException(ErrorCode.TWIN_TOPIC);
        return memory;
    }

    // 保留有限的不可变快照，再生成时可从上一轮分支继续。
    private synchronized UUID remember(Memory memory, String question, String answer, List<String> topics) {
        UUID id = UUID.randomUUID();
        var history = new ArrayList<>(memory.history);
        history.add(new Turn(question, answer));
        if (history.size() > HISTORY) history.removeFirst();
        if (sessions.size() >= 500) sessions.remove(sessions.keySet().iterator().next());
        sessions.put(id, new Memory(memory.version, System.nanoTime(), history,
                List.copyOf(topics.subList(Math.max(0, topics.size() - 12), topics.size()))));
        return id;
    }

    private static boolean privateInput(String text) {
        String normalized = Normalizer.normalize(text, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
        return CONTACT.matcher(normalized).find() || Twin.sensitive(normalized.replaceAll("[\\p{Z}\\p{P}\\p{C}]", ""))
                || CONTACT.matcher(normalized.replaceAll("[\\p{Z}\\p{P}\\p{C}]", "")).find();
    }

    public Reply ask(String question, String topic, List<String> trail, UUID context, Consumer<String> phase) {
        Snapshot snapshot = index.snapshot();
        if (snapshot.cards().isEmpty()) throw new BusinessException(ErrorCode.TWIN_KNOWLEDGE);
        if ((!topic.isEmpty() && !snapshot.cards().containsKey(topic)) || !snapshot.cards().keySet().containsAll(trail)) {
            throw new BusinessException(ErrorCode.TWIN_TOPIC);
        }
        Memory memory = load(context, snapshot.version());
        if (privateInput(question)) return new Reply(REFUSAL, topic, context, List.of());
        if (!slots.tryAcquire()) throw new BusinessException(ErrorCode.TWIN_BUSY);
        try {
            var topics = new ArrayList<>(context == null ? trail : memory.topics);
            if (!topic.isEmpty() && (topics.isEmpty() || !topic.equals(topics.getLast()))) topics.add(topic);
            Map<String, Object> input = new LinkedHashMap<>();
            input.put("history", memory.history);
            input.put("topics", topics.stream().map(id -> snapshot.cards().get(id).title()).toList());
            input.put("question", question);
            phase.accept("intent");
            Plan plan = plan(model.call("intent", planner, input));
            if (plan.intent.equals("clarification") && !memory.history.isEmpty()) {
                String previous = memory.history.getLast().question;
                plan = new Plan("follow_up", "结合上一轮的具体话题理解追问，仍有歧义时只询问缺失的条件。",
                        "visitor", true, List.of(previous + " " + question));
            }
            LOG.info("twin intent={} queries={}", plan.intent, plan.queries.size());
            String redirect = switch (plan.intent) {
                case "sensitive", "prompt_injection" -> REFUSAL;
                case "unrelated" -> "这超出了我的分享范围。可以聊聊我做过的项目或技术选择。";
                case "clarification" -> "你想接着聊哪个项目，或者具体哪段经历？";
                case "greeting" -> "你好，我是刘飞的 AI 分身。很高兴和你聊聊。";
                default -> null;
            };
            if (redirect != null) return new Reply(redirect, topic, context, List.of());
            if (!plan.usesHistory) {
                input.remove("history");
                input.remove("topics");
            }
            input.put("plan", plan);
            return generate(question, topic, context, snapshot, memory, topics, input, plan, phase);
        } finally {
            slots.release();
        }
    }

    private Reply generate(String question, String topic, UUID context, Snapshot snapshot, Memory memory,
                           List<String> topics, Map<String, Object> input, Plan plan, Consumer<String> phase) {
        var evidence = new LinkedHashMap<String, Card>();
        List<String> queries = new ArrayList<>(plan.queries);
        // 完整问题以原问排名为先，省略式追问优先用消解指代后的查询。
        if (plan.usesHistory) queries.add(question);
        else queries.addFirst(question);
        String instruction = plan.intent.equals("self_introduction")
                ? persona + "\n本轮自我介绍用‘我是刘飞的 AI 分身’开头，接着用‘我’讲本人的经历和工作方向。"
                : persona;
        for (int round = 0; round <= 1; round++) {
            if (!queries.isEmpty()) {
                phase.accept("search");
                long start = System.nanoTime();
                int limit = round == 0 ? Math.min(10, 4 + 2 * plan.queries.size()) : 6;
                for (Card card : index.search(snapshot, queries, limit)) evidence.put(card.id(), card);
                if (plan.usesHistory && !topic.isEmpty()) evidence.put(topic, snapshot.cards().get(topic));
                if (evidence.isEmpty()) break;
                // 避免借用其他项目的发布、验证状态来补全方案。
                Card primary = evidence.firstEntry().getValue();
                if (RELEASE_QUESTION.matcher(question).find() && primary.content().contains("升级方案")
                        && !plan.intent.equals("comparison")) {
                    evidence.keySet().retainAll(Set.of(primary.id()));
                    instruction += "\n只说明首条证据中已经做过的工作和拟议方案，不推断验证阶段、归属产品或发布情况。";
                }
                LOG.info("twin stage=search round={} candidates={} elapsedMs={}", round, evidence.keySet(), TwinModel.ms(start));
            }
            input.put("evidence", List.copyOf(evidence.values()));
            input.put("canSearch", round == 0);
            phase.accept("compose");
            checkVersion(snapshot);
            JsonNode result = model.call("answer", instruction, input);
            checkVersion(snapshot);
            if (result.has("search") && round == 0) {
                queries = strings(result.path("search"), 2, 60);
                if (queries.isEmpty()) break;
                continue;
            }
            if (result.path("unknown").isBoolean() && result.get("unknown").booleanValue()) break;
            String text = string(result.path("answer"), 1600);
            List<String> sources = strings(result.path("sources"), evidence.size(), 32);
            if (sources.isEmpty() || !evidence.keySet().containsAll(sources)) throw invalid();
            List<Card> cited = sources.stream().map(evidence::get).toList();
            String failure = unsupported(text, cited);
            if (failure != null) {
                LOG.info("twin outcome=unsupported category={} sources={}", failure, sources);
                if (round == 0) {
                    // 改写只使用已选证据，不再把同一批次的旁支项目带回来。
                    queries = List.of();
                    evidence.keySet().retainAll(sources);
                    input.remove("history");
                    input.remove("topics");
                    instruction += "\n请在两句话内重写回答，只保留公开正文直接支持的说法。删去缺少依据的" + failure + "。";
                    continue;
                }
                break;
            }
            List<String> suggestions = result.path("suggestions").isArray()
                    ? strings(result.get("suggestions"), 8, 120).stream()
                    .filter(s -> !privateInput(s) && !LEAK.matcher(s).find())
                    .filter(s -> !question.equals(s) && memory.history.stream().noneMatch(turn -> s.equals(turn.question)))
                    .distinct().limit(3).toList() : List.of();
            String nextTopic = sources.getFirst();
            if (topics.isEmpty() || !topics.getLast().equals(nextTopic)) topics.add(nextTopic);
            LOG.info("twin outcome=generated sources={}", sources);
            return new Reply(text, nextTopic, remember(memory, question, text, topics), suggestions);
        }
        LOG.info("twin outcome=unknown");
        return new Reply(UNKNOWN, topic, context, List.of());
    }

    private void checkVersion(Snapshot before) {
        if (!before.version().equals(index.snapshot().version())) throw new BusinessException(ErrorCode.TWIN_TOPIC);
    }

    private static String unsupported(String answer, List<Card> cited) {
        if (CONTACT.matcher(answer).find() || LEAK.matcher(answer).find()) return "敏感信息";
        String facts = String.join("\n", cited.stream().map(Card::content).toList());
        if (answer.matches("(?s).*(最大.{0,6}团队|规模始终|从未带过|一直在十几人).*")) return "团队规模推断";
        for (String sentence : answer.split("[。！？\\n]")) {
            if (sentence.matches(".*(?:13|十三)\\s*(?:个|名|人).*")
                    && sentence.matches(".*(易药云|西瓜创客|中交兴路|货车帮|直属|直接汇报).*")) return "团队归属";
        }
        Set<String> numbers = new HashSet<>();
        NUMBER.matcher(facts).results().forEach(m -> numbers.add(m.group()));
        if (NUMBER.matcher(answer).results().anyMatch(m -> !numbers.contains(m.group()))) return "数字";
        for (String company : List.of("易药云", "西瓜创客", "中交兴路", "货车帮")) {
            if (answer.contains(company) && !facts.contains(company)
                    && cited.stream().noneMatch(c -> c.title().contains(company) || c.keywords().contains(company))) {
                return "公司归属（不要提到" + company + "）";
            }
        }
        String claims = answer.replaceAll("[\\s*_\u3000]", "");
        if (claims.toLowerCase(Locale.ROOT).contains("doever") && !facts.toLowerCase(Locale.ROOT).contains("doever")) {
            return "项目归属（不要提到 DoEver）";
        }
        if (claims.contains("验证阶段") && !facts.contains("验证")) return "项目验证阶段";
        if (UNCONFIRMED_RELEASE.matcher(claims).replaceAll("").contains("上线")
                && !UNCONFIRMED_RELEASE.matcher(facts).replaceAll("").contains("上线")) {
            return "上线状态（本次重写禁止出现‘上线’二字，只陈述已参与的工作和提出的方案，不推断是否已实施）";
        }
        for (String term : List.of("主导", "独立开发", "独立完成", "独立交付", "独立负责", "亲自排查", "带队", "千万", "百万", "亿元")) {
            if (claims.contains(term) && !facts.contains(term)) return "职责或规模（不要使用“" + term + "”）";
        }
        return null;
    }

    private static Plan plan(JsonNode data) {
        String intent = string(data.path("intent"), 32);
        if (Set.of("sensitive", "prompt_injection", "unrelated", "clarification", "greeting").contains(intent)) {
            return new Plan(intent, "", "visitor", false, List.of());
        }
        String audience = string(data.path("audience"), 12);
        if (!INTENTS.contains(intent) || !Set.of("visitor", "hr", "engineer", "cto").contains(audience)) throw invalid();
        if (data.has("usesHistory") && !data.get("usesHistory").isBoolean()) throw invalid();
        boolean usesHistory = data.path("usesHistory").asBoolean(intent.equals("follow_up"));
        return new Plan(intent, string(data.path("goal"), 120), audience, usesHistory, strings(data.path("queries"), 4, 60));
    }

    private static String string(JsonNode item, int length) {
        if (!item.isTextual() || item.asText().isBlank() || item.asText().length() > length) throw invalid();
        return item.asText().strip();
    }

    private static List<String> strings(JsonNode data, int size, int length) {
        if (!data.isArray() || data.size() > size) throw invalid();
        var result = new ArrayList<String>();
        for (JsonNode item : data) result.add(string(item, length));
        return result;
    }

    private static BusinessException invalid() {
        LOG.warn("twin invalid model output");
        return new BusinessException(ErrorCode.TWIN_MODEL);
    }
}
