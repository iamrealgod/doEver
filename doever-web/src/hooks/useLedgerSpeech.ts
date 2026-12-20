import { useDictation } from "@/hooks/useDictation";
import { request } from "@/utils/request";
import { today, type Action, type LedgerReply } from "@/utils/ledger";

export function useLedgerSpeech(
  code: string,
  save: (actions: Action[]) => void,
) {
  return useDictation(code, async (words, signal, setStatus) => {
    if (words.length > 500) throw Error("请用 1 至 500 个字说清项目和金额");
    setStatus("正在分笔");
    const { data } = await request<LedgerReply>({
      method: "POST",
      headers: { "X-TTS-Code": code },
      signal,
      timeout: 150000,
      silent: true,
      url: "/ledger/parse",
      data: { text: words, today: today() },
    });
    if (signal.aborted) return;
    if (!data?.actions) throw Error("未解析到收支，请重新输入");
    save(data.actions);
  });
}
