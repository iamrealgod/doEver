import type {
  AgentStreamEvent,
  ApiResponse,
  TwinReply,
  TwinStreamEvent,
} from "@/types";

async function readLines(
  body: ReadableStream<Uint8Array>,
  accept: (line: string) => boolean,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let tail = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      const lines = (tail + decoder.decode(value, { stream: !done })).split(
        "\n",
      );
      tail = done ? "" : (lines.pop() ?? "");
      for (const line of lines) {
        if (line.trim() && accept(line)) return;
      }
      if (done) throw Error("回答中断，请重试");
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function readTwinStream(
  body: ReadableStream<Uint8Array>,
  emit: (chunk: TwinStreamEvent) => void,
) {
  let reply: TwinReply | undefined;
  await readLines(body, (line) => {
    const frame: ApiResponse<
      TwinStreamEvent | { phase: "done"; reply: TwinReply }
    > = JSON.parse(line);
    if (frame.code !== 0 || !frame.data)
      throw Error(
        frame.code === 14001
          ? "话题已更新，请开始新对话。"
          : "分身暂时无法回答，请重试。",
      );
    const chunk = frame.data;
    switch (chunk.phase) {
      case "done":
        reply = chunk.reply;
        return true;
      case "answer":
        if (typeof chunk.text !== "string") throw Error("回答中断，请重试");
        emit({ phase: "answer", text: chunk.text });
        break;
      case "intent":
      case "search":
      case "compose":
        emit({ phase: chunk.phase });
        break;
    }
    return false;
  });
  if (
    typeof reply?.answer !== "string" ||
    !reply.answer.trim() ||
    typeof reply.topic !== "string"
  )
    throw Error("回答中断，请重试");
  return reply;
}

export async function readAgentStream(
  body: ReadableStream<Uint8Array>,
  native: boolean,
  emit: (chunk: AgentStreamEvent) => void,
) {
  let answer = "",
    finished = false;
  await readLines(body, (line) => {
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
    return finished;
  });
  if (!answer.trim()) throw Error("回答中断，请重试");
  emit({ phase: "done", text: "" });
  return answer;
}
