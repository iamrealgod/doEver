import type { AgentStreamEvent } from "@/types";

export async function readAgentStream(
  body: ReadableStream<Uint8Array>,
  native: boolean,
  emit: (chunk: AgentStreamEvent) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let tail = "",
    answer = "",
    finished = false;
  function accept(line: string) {
    if (!line.trim()) return;
    const data = JSON.parse(line);
    if (data.error || (!native && data.code !== 0))
      throw Error(native ? "本机模型暂不可用" : data.message || "模型调用失败");
    if (native) {
      if (data.message?.thinking && !answer)
        emit({ phase: "thinking", text: "" });
      if (data.message?.content) {
        answer += data.message.content;
        emit({ phase: "answer", text: data.message.content });
      }
      finished = !!data.done;
    } else {
      const chunk: AgentStreamEvent = data.data;
      if (chunk.phase === "answer") answer += chunk.text;
      if (chunk.phase === "done") finished = true;
      else emit(chunk);
    }
  }
  try {
    while (!finished) {
      const { done, value } = await reader.read();
      if (done) {
        accept(tail + decoder.decode());
        break;
      }
      const lines = (tail + decoder.decode(value, { stream: true })).split(
        "\n",
      );
      tail = lines.pop() ?? "";
      for (const line of lines) {
        accept(line);
        if (finished) break;
      }
    }
    if (!finished || !answer.trim()) throw Error("回答中断，请重试");
    emit({ phase: "done", text: "" });
    return answer;
  } finally {
    await reader.cancel().catch(() => {});
  }
}
