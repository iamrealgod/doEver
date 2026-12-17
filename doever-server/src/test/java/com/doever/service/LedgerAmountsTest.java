package com.doever.service;

import com.doever.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.*;

class LedgerAmountsTest {
    @ParameterizedTest
    @CsvSource({
            "一包烟十六, 16.00", "退了五毛, 0.50", "红利六分, 0.06", "九块九, 9.90", "两块零五分, 2.05",
            "九元九角五分, 9.95", "三十六元五角八分, 36.58", "一百零二点五, 102.50", "工资一万二, 12000.00",
            "工资1.25万, 12500.00", "奖金３０００, 3000.00", "'到账99,999,999.99', 99999999.99"
    })
    void spokenPrices(String text, String expected) {
        assertEquals(expected, new LedgerAmounts(text).verify(expected));
    }

    @Test
    void consecutiveAmounts() {
        var joined = new LedgerAmounts("早餐十块一杯咖啡九块九");
        assertEquals("10.00", joined.verify("10"));
        assertEquals("9.90", joined.verify("9.9"));
        joined.finish();
        var amounts = new LedgerAmounts("三月一号早上吃了个早饭10块钱买了个牙膏六块一杯咖啡9.9买了包烟16");
        for (String amount : new String[]{"10.00", "6.00", "9.90", "16.00"}) {
            assertEquals(amount, amounts.verify(amount));
        }
        assertThrows(BusinessException.class, () -> amounts.verify("16.00"));
    }

    @Test
    void doNotGuessFromDatesOrFractions() {
        for (String text : new String[]{"一杯咖啡", "1号", "1月", "1.9元", "11块", "一毛钱", "一块九"}) {
            assertThrows(BusinessException.class, () -> new LedgerAmounts(text).verify("1"));
        }
    }
}
