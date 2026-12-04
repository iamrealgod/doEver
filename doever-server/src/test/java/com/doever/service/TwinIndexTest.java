package com.doever.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class TwinIndexTest {
    private final ObjectMapper json = new ObjectMapper();
    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final String first = """
            {"id":"lf-001","visibility":"public","title":"迭代负责人","content":"我负责带人。","keywords":["管理"]}
            """.strip();
    private final String second = """
            {"id":"lf-002","visibility":"public","title":"接口测试","content":"上线要核对接口结果。"}
            """.strip();

    private static String sha(String text) throws Exception {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }

    private Path write(Path dir, String a, String b) throws Exception {
        Path path = dir.resolve("index.json");
        var data = json.writeValueAsString(Map.of("lines", List.of(a, b), "model", "local",
                "vectors", List.of("AACAPwAAAAA=", "AAAAAAAAgD8=")));
        Files.writeString(path, data);
        Files.writeString(Path.of(path + ".sha256"), sha(data));
        return path;
    }

    @Test
    void checksVersionsOnEveryRead(@TempDir Path dir) throws Exception {
        var grants = dir.resolve("allow.tsv");
        var path = write(dir, first, second);
        var index = new TwinIndex(builder.build(), json, path.toString(), grants.toString(), "");
        assertTrue(index.snapshot().cards().isEmpty());
        String current = "lf-001\t" + sha(first);
        Files.writeString(grants, current + "\nlf-002\tstale");
        var before = index.snapshot();
        assertEquals(List.of("lf-001"), List.copyOf(before.cards().keySet()));
        assertTrue(index.search(before, List.of("接口测试"), 5).isEmpty());
        Files.writeString(grants, current + "\nlf-002\t" + sha(second));
        assertNotEquals(before.version(), index.snapshot().version());
        assertEquals(2, index.snapshot().cards().size());
        write(dir, first.replace("带人", "招人"), second);
        assertEquals(List.of("lf-002"), List.copyOf(index.snapshot().cards().keySet()));
        Files.delete(grants);
        assertTrue(index.snapshot().cards().isEmpty());
    }

    @Test
    void rejectsDamagedOrMixedBundles(@TempDir Path dir) throws Exception {
        var path = write(dir, first, second);
        var index = new TwinIndex(builder.build(), json, path.toString(), "", "");
        assertEquals(2, index.snapshot().cards().size());
        Files.writeString(path, Files.readString(path).replace("接口", "其他"));
        assertTrue(index.snapshot().cards().isEmpty());
        write(dir, first, second.replace("public", "internal"));
        assertTrue(index.snapshot().cards().isEmpty());
        write(dir, first, first);
        assertTrue(index.snapshot().cards().isEmpty());
    }

    @Test
    void mergesSubqueriesAndAvoidsRemoteAlias(@TempDir Path dir) throws Exception {
        var path = write(dir, first, second);
        var index = new TwinIndex(builder.build(), json, path.toString(), "", "local");
        server.expect(requestTo("http://127.0.0.1:11434/api/show"))
                .andRespond(withSuccess("{\"remote_model\":\"other\"}", MediaType.APPLICATION_JSON));
        var hits = index.search(index.snapshot(), List.of("聊聊管理", "接口结果"), 2);
        assertEquals(List.of("lf-001", "lf-002"), hits.stream().map(TwinIndex.Card::id).toList());
        server.verify();
    }

    @Test
    void retrievesWithoutSharedWords(@TempDir Path dir) throws Exception {
        var path = write(dir, first, second);
        var index = new TwinIndex(builder.build(), json, path.toString(), "", "local");
        server.expect(requestTo("http://127.0.0.1:11434/api/show"))
                .andRespond(withSuccess("{\"details\":{\"format\":\"gguf\"}}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("http://127.0.0.1:11434/api/embed"))
                .andRespond(withSuccess("{\"embeddings\":[[0,1]]}", MediaType.APPLICATION_JSON));
        var hits = index.search(index.snapshot(), List.of("如何验收"), 2);
        assertEquals(List.of("lf-002"), hits.stream().map(TwinIndex.Card::id).toList());
        server.verify();
    }

    // 单目标口语探针，不调用云模型。TWIN_RECALL=true mvn -Dtest=TwinIndexTest test
    @Test
    @EnabledIfEnvironmentVariable(named = "TWIN_RECALL", matches = "true")
    void publicRecall() throws Exception {
        var questions = """
                006 你现在哪座城市工作？
                008 最近一个东家是做什么的？
                003 你平时闲下来有什么爱好
                007 你是啥时候入的行
                009 你在西瓜创客具体干啥了
                011 几件商品一块儿付钱后要退其中一件，这类场景你做过吗
                012 遇到对账差异会先核什么
                014 易药云领域模型是你一个人定的吗
                017 能不能说说亲自处理的那次灰度登录异常
                018 为什么不自己搭视频转码服务
                019 图片重复有没有不光靠哈希的办法
                020 会议直播选型和后来交付都是你带头的吗
                021 你是怎么参与数据库性能排障的？
                022 多租户数据搬完了你会怎么验收
                023 中交兴路除了管人你自己还写了什么模块
                025 在货车帮做的担保交易具体管啥
                027 跟 Codex 合作的时候你习惯先说什么
                029 新项目一开始你一般怎么做技术决策
                034 你有过预留太多反而拖累首版的教训吗
                039 货车帮整个消息系统都是你独立开发的？
                040 消息堆着来不及消费怎么办
                041 客户付过钱却没拿到课，你先看哪
                042 支付和订单模块各自应该管哪些事
                051 易药云的同事怎么练到能自己跟迭代
                058 推送没有回执立刻切到另一个渠道可以吗
                060 报告里有图表要能改数据你们咋做的
                067 微视频比赛里生成任务卡住是个问题吗
                073 为什么想做个数字人来代表自己
                076 跟编程助手聊偏以后怎么挽救
                082 让排障智能体写业务库合适吗
                093 库存弃审直接删记录有什么后果
                109 你那个诊断 Agent 已经投产了吧
                113 货车帮的千万级访问说的是整个系统还是个人
                114 你手下最多带过多少人
                119 带团队时你觉得自己哪里还不够好
                121 纯技术和做领导你更偏向哪个
                124 用过微服务之后还考虑单体吗
                129 小公司刚起步，你能帮我们解决啥
                130 你是不是除了写 Java 啥也不会
                132 你这作品集的英文名怎么来的
                """.lines().toList();
        var home = Path.of("../twin/.local");
        var results = new java.util.ArrayList<Map<String, Object>>();
        for (String model : List.of("", "bge-m3")) {
            var calls = new AtomicInteger();
            var http = RestClient.builder().requestInterceptor((request, body, chain) -> {
                var response = chain.execute(request, body);
                if (request.getURI().getPath().equals("/api/embed") && response.getStatusCode().is2xxSuccessful()) {
                    calls.incrementAndGet();
                }
                return response;
            }).build();
            var index = new TwinIndex(http, json, home.resolve("public-index.json").toString(), "", model);
            var snapshot = index.snapshot();
            int hit1 = 0, hit5 = 0, hit10 = 0;
            double mrr = 0;
            for (String row : questions) {
                String id = "lf-" + row.substring(0, 3);
                assertTrue(snapshot.cards().containsKey(id), "样本授权已变化，请核对题目");
                var hits = index.search(snapshot, List.of(row.substring(4)), 10).stream().map(TwinIndex.Card::id).toList();
                int rank = hits.indexOf(id) + 1;
                if (rank == 1) hit1++;
                if (rank > 0 && rank <= 5) hit5++;
                if (rank > 0) {
                    hit10++;
                    mrr += 1.0 / rank;
                }
                results.add(Map.of("target", id, "model", model, "hits", hits));
            }
            assertEquals(model.isEmpty() ? 0 : questions.size(), calls.get(), "向量模型未完整执行");
            System.out.printf("model=%s n=%d hit1=%d hit5=%d hit10=%d mrr=%.4f%n",
                    model.isEmpty() ? "bm25" : model, questions.size(), hit1, hit5, hit10, mrr / questions.size());
        }
        json.writeValue(home.resolve("public-recall.json").toFile(), results);
    }
}
