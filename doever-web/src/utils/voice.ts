import type { TtsQuota } from "@/types";

export function speechTerms(text: string) {
  const terms: Record<string, string> = Object.create(null);
  let termsError = "";
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [source, spoken, extra] = line.split(/[=＝]/).map((v) => v.trim());
    if (!source || !spoken || extra !== undefined)
      termsError = "请按「原词=读音」填写，每行一组。";
    else if (source.length > 60 || spoken.length > 80)
      termsError = "原词最多 60 字，读音最多 80 字。";
    else if (terms[source]) termsError = "原词重复，请只保留一种读音。";
    else if (Object.keys(terms).length >= 40)
      termsError = "最多可自定义 40 组读音。";
    if (termsError) break;
    terms[source] = spoken;
  }
  return { terms, termsError };
}

export function chineseVoices(voices: SpeechSynthesisVoice[]) {
  return voices
    .filter((v) =>
      /^(zh|cmn|yue|wuu|hak|nan|gan|hsn|cdo)([-_]|$)/i.test(v.lang),
    )
    .sort(
      (a, b) =>
        Number(b.localService) - Number(a.localService) ||
        Number(b.default) - Number(a.default),
    );
}

export function speechLines(text: string) {
  return (text.match(/[^。！？!?；\r\n]+[。！？!?；]*[”’」』）]*/gu) ?? [])
    .flatMap((s) => s.trim().match(/.{1,120}/gu) ?? [])
    .filter((s) => s.trim());
}

export function speechBalance(quota: TtsQuota) {
  const uses = Math.max(0, quota.maxUses - quota.usedUses);
  const seconds = Math.max(0, quota.maxMinutes * 60 - quota.usedSeconds);
  return {
    uses,
    time:
      seconds > 0 && seconds < 1
        ? "不足 1 秒"
        : Math.floor(seconds / 60) + " 分 " + Math.floor(seconds % 60) + " 秒",
    exhausted: !uses || !seconds,
  };
}
