package com.doever;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.doever.service.AiService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ActiveProfiles("test")
@Import({TestDatabase.class, TestAccounts.class})
@SpringBootTest
@AutoConfigureMockMvc
class LedgerTest {
    private static final String TODAY = "2026-03-01";
    private static final String COFFEE = """
            {"op":"add","title":"咖啡","amount":"9.9","category":"餐饮","kind":"expense","date":"2026-03-01"}""";
    private static final String UPDATE = """
            {"op":"updateLast","amount":"20"}""";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockitoBean AiService ai;

    private ResultActions request(String code, String text, String date, int expected) throws Exception {
        var result = mvc.perform(post("/api/ledger/parse").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Trace-Id", "ledger-test").header("X-TTS-Code", code)
                        .content(json.writeValueAsBytes(Map.of("text", text, "today", date))))
                .andExpect(status().is(expected == 40000 ? 400 : 200))
                .andExpect(header().string("X-Trace-Id", "ledger-test"))
                .andExpect(jsonPath("$.traceId").value("ledger-test"))
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.code").value(expected));
        if (expected != 0) result.andExpect(jsonPath("$.data").value((Object) null));
        return result;
    }

    private ResultActions parse(String text, int expected, String... actions) throws Exception {
        when(ai.chat(anyString(), eq(text))).thenReturn("{\"actions\":[" + String.join(",", actions) + "]}");
        return request("test-code", text, TODAY, expected);
    }

    @Test
    void multiEntryWithCorrection() throws Exception {
        String text = "昨天发了工资一万二，今天一杯咖啡九块九，早饭十块钱，最近的一条记录价格改为20";
        parse(text, 0, """
                {"op":"add","title":"工资","amount":12000,"kind":"income","category":"工资","date":"2026-02-28"}
                """, COFFEE, COFFEE.replace("咖啡", "早餐").replace("9.9", "10"), UPDATE)
                .andExpect(jsonPath("$.data.actions.length()").value(4))
                .andExpect(jsonPath("$.data.actions[0].kind").value("income"))
                .andExpect(jsonPath("$.data.actions[0].amount").value("12000.00"))
                .andExpect(jsonPath("$.data.actions[0].date").value("2026-02-28"))
                .andExpect(jsonPath("$.data.actions[1].title").value("咖啡"))
                .andExpect(jsonPath("$.data.actions[1].amount").value("9.90"))
                .andExpect(jsonPath("$.data.actions[2].amount").value("10.00"))
                .andExpect(jsonPath("$.data.actions[3].op").value("updateLast"))
                .andExpect(jsonPath("$.data.actions[3].amount").value("20.00"))
                .andExpect(jsonPath("$.data.actions[3].title").doesNotHaveJsonPath());
        verify(ai).chat(contains("2026-02-28"), eq(text));
    }

    @Test
    void weekdaysUseLocalCalendar() throws Exception {
        request("test-code", "上周咖啡9.9", TODAY, 15001);
        verifyNoInteractions(ai);
        when(ai.chat(contains("2026-01-01"), eq("2025-12-26 咖啡9.9")))
                .thenReturn("{\"actions\":[" + COFFEE.replace(TODAY, "2025-12-26") + "]}");
        request("test-code", "上周五咖啡9.9", "2026-01-01", 0)
                .andExpect(jsonPath("$.data.actions[0].date").value("2025-12-26"));
    }

    @Test
    void rejectBeforeCallingModel() throws Exception {
        request("", "咖啡9.9", TODAY, 12001);
        request("wrong", "咖啡9.9", TODAY, 12001);
        for (String date : List.of("", "1899-12-31", "2026-02-29", "2026-1-1", "2026-03-01 12:00")) {
            request("test-code", "咖啡9.9", date, 40000);
        }
        for (String text : List.of("", "   ", "字".repeat(501))) request("test-code", text, TODAY, 40000);
        verifyNoInteractions(ai);
    }

    @Test
    void noUntrustedUpdatesOrPartialResults() throws Exception {
        parse("我喝了咖啡", 15001);
        parse("一杯咖啡", 15001, COFFEE.replace("9.9", "1"));
        parse("一杯咖啡19.9", 15001, COFFEE);
        parse("咖啡9.9", 15001, COFFEE, COFFEE);
        parse("牙膏六块钱，咖啡9.9", 15001, COFFEE);
        parse("咖啡9.9，牙膏6元", 15001, COFFEE);
        parse("咖啡原价十二元，优惠后实付9.9", 0, COFFEE);
        parse("咖啡9.9，明天还要9.9", 15001, COFFEE, COFFEE.replace(TODAY, "2026-03-02"));
        parse("咖啡9.9", 15001, Collections.nCopies(21, COFFEE).toArray(String[]::new));
        parse("一杯咖啡20", 15002, UPDATE);
        parse("把上一笔金额改成9.9", 15001, COFFEE);
        parse("修改最后一笔为20", 0, UPDATE);
        parse("上一条改成20", 15002, UPDATE.replace("updateLast", "delete"));
        for (String amount : List.of("0", "-99", "0.005", "100000000", "1e7")) {
            parse("咖啡" + amount, 15001, COFFEE.replace("9.9", amount));
        }
    }

    @Test
    void invalidResponses() throws Exception {
        for (String action : List.of(COFFEE.replace("咖啡", "我刚买了一杯咖啡"), COFFEE.replace("expense", "refund"),
                COFFEE.replace(TODAY, "2026-02-29"), COFFEE.replace("餐饮", "饮食"),
                COFFEE.replace("咖啡", "长".repeat(17)), COFFEE.replace("\"op\"", "\"extra\":1,\"op\""),
                COFFEE.replace("\"op\"", "\"op\":\"add\",\"op\""), "not-json")) {
            parse("咖啡9.9", 15002, action);
        }
        when(ai.chat(anyString(), anyString())).thenThrow(new BusinessException(ErrorCode.AI_TIMEOUT));
        request("test-code", "咖啡9.9", TODAY, 11002);
    }
}
