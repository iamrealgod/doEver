package com.doever.service;

import com.doever.TestAccounts;
import com.doever.TestDatabase;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Base64;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// 显式运行时调用付费合成、转写及对话模型。使用固定短句，不读取用户录音或历史。
@ActiveProfiles("dev")
@Import({TestDatabase.class, TestAccounts.class})
@SpringBootTest(properties = {"tts.local-dir=", "oss.local=true",
        "dashscope.enabled=true", "ai.provider=deepseek"})
@AutoConfigureMockMvc
class CloudLedgerIT {
    @Test
    void spokenPricesAndDates(@Autowired MockMvc mvc, @Autowired ObjectMapper json) throws Exception {
        String text = "上周五工资一万二，昨天早餐十块一杯咖啡九块九，今天牙膏九元九角五分";
        mvc.perform(post("/api/ledger/parse").header("X-TTS-Code", "test-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsBytes(Map.of("text", text, "today", "2026-03-01"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.actions.length()").value(4))
                .andExpect(jsonPath("$.data.actions[0].kind").value("income"))
                .andExpect(jsonPath("$.data.actions[0].date").value("2026-02-20"))
                .andExpect(jsonPath("$.data.actions[0].amount").value("12000.00"))
                .andExpect(jsonPath("$.data.actions[1].date").value("2026-02-28"))
                .andExpect(jsonPath("$.data.actions[1].amount").value("10.00"))
                .andExpect(jsonPath("$.data.actions[2].date").value("2026-02-28"))
                .andExpect(jsonPath("$.data.actions[2].amount").value("9.90"))
                .andExpect(jsonPath("$.data.actions[3].amount").value("9.95"));
    }

    @Test
    void recordFromAudio(@Autowired DashScopeClient cloud, @Autowired MockMvc mvc,
                         @Autowired ObjectMapper json) throws Exception {
        byte[] wav = cloud.wav("早上吃了个早饭十块钱，买了牙膏六块钱，一杯咖啡九块九。", "Cherry");
        byte[] response = mvc.perform(post("/api/tts/transcribe").header("X-TTS-Code", "test-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsBytes(Map.of("audio", Base64.getEncoder().encodeToString(wav)))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0))
                .andReturn().getResponse().getContentAsByteArray();
        String text = json.readTree(response).get("data").asText();
        mvc.perform(post("/api/ledger/parse").header("X-TTS-Code", "test-code")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsBytes(Map.of("text", text, "today", "2026-04-12"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.actions.length()").value(3))
                .andExpect(jsonPath("$.data.actions[0].amount").value("10.00"))
                .andExpect(jsonPath("$.data.actions[1].amount").value("6.00"))
                .andExpect(jsonPath("$.data.actions[2].amount").value("9.90"));
    }
}
