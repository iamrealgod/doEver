package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// 按口述顺序核对金额。每处数字只允许使用一次，避免模型凭空补价或重复记账。
final class LedgerAmounts {
    private static final String COUNTERS = "年月日号时点个杯包盒瓶袋箱本份件只张支次笔条斤公折套串趟根双块%";
    private static final Pattern ADJUSTMENT = Pattern.compile(
            "改|错|不对|更正|其实|一共|合计|总计|共计|总共|共花|优惠|折|原价|实付|实际|单价|每[个件杯份]|找零|满减|券");
    private static final Pattern TOKEN = Pattern.compile(
            "[-负]?[0-9十百千万]+(?:[.点][0-9]+万?)?"
            + "(?:[元块](?:0[0-9]分|[0-9](?![" + COUNTERS + "])(?:[毛角][0-9]?分?|分)?)?|[毛角](?:[0-9]分?)?|分)?");
    private final String text;
    private final Matcher tokens;
    private final boolean checkOmissions;

    LedgerAmounts(String source) {
        String normalized = Normalizer.normalize(source, Normalizer.Form.NFKC)
                .replaceAll("(?<=\\d),(?=\\d{3}(?!\\d))", "")
                .replace('两', '二').replace('〇', '零');
        for (int i = 0; i <= 9; i++) {
            normalized = normalized.replace("零一二三四五六七八九".charAt(i), (char) ('0' + i));
        }
        text = normalized;
        tokens = TOKEN.matcher(text);
        checkOmissions = !ADJUSTMENT.matcher(source).find();
    }

    String verify(String amount) {
        if (!amount.matches("(?:0|[1-9][0-9]{0,7})(?:\\.[0-9]{1,2})?")) throw unclear();
        var price = new BigDecimal(amount).setScale(2);
        if (price.signum() <= 0) throw unclear();
        while (tokens.find()) {
            String token = tokens.group();
            if (token.length() > 24 || token.startsWith("-") || token.startsWith("负")) continue;
            if (tokens.end() < text.length() && COUNTERS.indexOf(text.charAt(tokens.end())) >= 0) continue;
            try {
                if (price.compareTo(parse(token)) == 0) return price.toPlainString();
                checkSkipped();
            } catch (NumberFormatException | ArithmeticException ignored) {
                // 跳过日期、数量及无法可靠换算的读法。
            }
        }
        throw unclear();
    }

    void finish() {
        while (tokens.find()) checkSkipped();
    }

    // 模型可能漏掉首笔或末笔。只检查明确独立的价款，不能把数量或复述的合计当作新的一笔。
    private void checkSkipped() {
        if (!checkOmissions || !tokens.group().matches(".*[元块角毛].*")) return;
        int end = tokens.end();
        if (end == text.length() || "钱,、。;!? \n".indexOf(text.charAt(end)) >= 0) throw unclear();
    }

    private static BigDecimal parse(String token) {
        String[] parts = token.replace('点', '.').split("[元块]", -1);
        if (parts.length == 1 && token.matches("[0-9][毛角分].*")) return fraction(token);
        String whole = parts[0];
        boolean tensOfThousands = whole.endsWith("万");
        if (tensOfThousands) whole = whole.substring(0, whole.length() - 1);
        String[] decimal = whole.split("\\.");
        BigDecimal value = BigDecimal.valueOf(chinese(decimal[0]));
        if (decimal.length == 2) value = value.add(new BigDecimal("0." + decimal[1]));
        if (tensOfThousands) value = value.movePointRight(4);
        if (parts.length == 2 && !parts[1].isEmpty()) value = value.add(fraction(parts[1]));
        return value;
    }

    private static BigDecimal fraction(String token) {
        if (token.matches("[0-9]分")) return new BigDecimal(token.substring(0, 1)).movePointLeft(2);
        String digits = token.replaceAll("[毛角分]", "");
        return new BigDecimal(digits).movePointLeft(digits.length());
    }

    private static int chinese(String token) {
        if (token.contains("万")) {
            String[] parts = token.split("万", -1);
            if (parts.length != 2 || parts[0].isEmpty()) throw new NumberFormatException();
            int lower = parts[1].matches("[1-9]") ? Integer.parseInt(parts[1]) * 1000 : chinese(parts[1]);
            return Math.addExact(Math.multiplyExact(chinese(parts[0]), 10000), lower);
        }
        int total = 0, previous = 10000, start = 0;
        for (int i = 0; i < token.length(); i++) {
            int unit = switch (token.charAt(i)) {
                case '千' -> 1000;
                case '百' -> 100;
                case '十' -> 10;
                default -> 0;
            };
            if (unit == 0) continue;
            if (unit >= previous) throw new NumberFormatException();
            int factor = i == 0 && unit == 10 ? 1 : Integer.parseInt(token.substring(start, i));
            total = Math.addExact(total, Math.multiplyExact(factor, unit));
            previous = unit;
            start = i + 1;
        }
        if (start == token.length()) return total;
        String rest = token.substring(start);
        // 一百二、一千五为口语省略，一百零二的零不可省略。
        int scale = start > 0 && rest.length() == 1 ? previous / 10 : 1;
        return Math.addExact(total, Math.multiplyExact(Integer.parseInt(rest), scale));
    }

    private static BusinessException unclear() {
        return new BusinessException(ErrorCode.LEDGER_UNCLEAR);
    }
}
