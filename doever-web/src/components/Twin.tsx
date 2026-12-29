import {
  forwardRef,
  lazy,
  Suspense,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Icon } from "@/components/Icon";
import { Copy } from "@/components/Copy";
import { streamTwin } from "@/utils/request";
import type { TwinHandle, TwinTurn } from "@/types";
import "./Twin.css";

const Answer = lazy(() =>
  import("@/components/Answer").then(({ Answer }) => ({ default: Answer })),
);
const starters = ["你做过哪些项目？", "你怎么用 Codex？", "为什么做 DoEver？"];
const stages = {
  connecting: "正在连接分身",
  intent: "正在理解问题",
  search: "正在查找相关经历",
  compose: "正在整理回答",
  answer: "正在回答",
};

// 单段长文只在完整句子和加粗标记之外分段，保留复制的原文。
function readable(text: string) {
  if (text.length < 120 || /[\n`<>[\]_|#]/.test(text)) return text;
  const paragraphs: string[] = [];
  let start = 0;
  for (const end of text.matchAll(/[。！？](?:\*\*)?(?!\*)/gu)) {
    const next = end.index + end[0].length;
    const part = text.slice(start, next);
    if (
      part.length < 44 ||
      text.length - next < 24 ||
      part.split("**").length % 2 === 0
    )
      continue;
    paragraphs.push(part);
    start = next;
  }
  return [...paragraphs, text.slice(start)].join("\n\n");
}

export default forwardRef<TwinHandle>(function Twin(_, ref) {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<TwinTurn[]>([]);
  const [archive, setArchive] = useState<TwinTurn[][]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [draft, setDraft] = useState("");
  const inflight = useRef<AbortController | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const lastTurn = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const latest = turns.at(-1);
  const busy = !!latest?.phase;
  const suggestions = latest
    ? (latest.reply?.suggestions ?? [])
        .filter((q) => !turns.some((turn) => turn.question === q))
        .slice(0, 3)
    : starters;
  useEffect(() => {
    const viewport = window.visualViewport;
    const el = root.current;
    if (!open || !viewport || !el) return;
    function fit() {
      if (!viewport || !el) return;
      el.style.setProperty("--fei-height", viewport.height + "px");
      el.style.setProperty(
        "--fei-inset",
        Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) +
          "px",
      );
    }
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
      el.style.removeProperty("--fei-height");
      el.style.removeProperty("--fei-inset");
    };
  }, [open]);
  useImperativeHandle(
    ref,
    () => ({
      openTwin(trigger) {
        opener.current = trigger;
        setShowHistory(false);
        setOpen(true);
        input.current?.focus({ preventScroll: true });
      },
    }),
    [],
  );
  useEffect(() => {
    if (open && !showHistory) input.current?.focus({ preventScroll: true });
  }, [open, showHistory]);
  useEffect(() => {
    if (log.current && lastTurn.current && follow.current)
      log.current.scrollTop = lastTurn.current.offsetTop - 14;
  }, [turns, open, showHistory]);

  function close() {
    setOpen(false);
    const target = opener.current?.isConnected
      ? opener.current
      : launcher.current;
    target?.focus({ preventScroll: true });
    opener.current = null;
  }
  function switchThread(next?: TwinTurn[], clear = false) {
    const saved = turns.map((turn) =>
      turn.phase ? { ...turn, phase: undefined, error: "已停止生成" } : turn,
    );
    inflight.current?.abort();
    inflight.current = null;
    const others = archive.filter((thread) => thread !== next);
    setArchive(clear ? [] : saved.length ? [saved, ...others] : others);
    setTurns(next ?? []);
    setShowHistory(false);
    setDraft("");
    follow.current = true;
    input.current?.focus();
  }
  async function ask(raw: string, retry = false) {
    const question = raw.trim();
    if (!question || inflight.current) return;
    const controller = new AbortController();
    inflight.current = controller;
    const history = retry ? turns.slice(0, -1) : turns;
    const replies = history.flatMap((turn) => turn.reply ?? []);
    const trail = replies
      .map((reply) => reply.topic)
      .filter((id, index, all) => id && id !== all[index - 1])
      .slice(-12);
    if (!retry && draft.trim() === question) setDraft("");
    let answer = "";
    follow.current = true;
    input.current?.focus();
    setTurns([...history, { question, answer, phase: "connecting" }]);
    try {
      const reply = await streamTwin({
        question,
        topic: trail.at(-1) ?? "",
        trail,
        context: replies.at(-1)?.context,
        signal: controller.signal,
        onChunk(chunk) {
          if (controller.signal.aborted) return;
          if (chunk.phase === "answer") answer += chunk.text;
          setTurns([...history, { question, answer, phase: chunk.phase }]);
        },
      });
      if (inflight.current === controller)
        setTurns([...history, { question, answer: reply.answer, reply }]);
    } catch (error) {
      if (inflight.current !== controller) return;
      setTurns([
        ...history,
        {
          question,
          answer,
          error: error instanceof Error ? error.message : "暂时连不上分身。",
        },
      ]);
    } finally {
      if (inflight.current === controller) inflight.current = null;
    }
  }
  return (
    <div
      ref={root}
      className="fei-chat"
      onKeyDown={(e) => {
        if (open && e.key === "Escape" && !e.nativeEvent.isComposing) {
          e.stopPropagation();
          if (showHistory) setShowHistory(false);
          else close();
        }
      }}
    >
      <button
        className="fei-launch"
        ref={launcher}
        aria-expanded={open}
        aria-controls={open ? "fei-dialog" : undefined}
        aria-haspopup="dialog"
        aria-label={open ? "收起对话" : "与刘飞的 AI 分身聊天"}
        title={open ? "收起对话" : "与刘飞的 AI 分身聊天"}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {open ? (
          <Icon name="down" />
        ) : (
          <>
            <img src="/twin.svg" width="40" height="28" alt="" />
            分身
          </>
        )}
      </button>
      {open && (
        <section id="fei-dialog" role="dialog" aria-label="刘飞的 AI 分身">
          <div className="fei-head">
            <img src="/twin.svg" width="32" height="24" alt="" />
            <strong>{showHistory ? "历史会话" : "刘飞的 AI 分身"}</strong>
            <button
              onClick={() => setShowHistory(!showHistory)}
              disabled={!turns.length && !archive.length}
              aria-label={showHistory ? "返回对话" : "历史会话"}
              title={showHistory ? "返回对话" : "历史会话"}
            >
              {showHistory ? "返回" : <Icon name="box" />}
            </button>
            <button
              disabled={!turns.length && !draft && !showHistory}
              onClick={() => switchThread()}
            >
              新对话
            </button>
            <button aria-label="关闭聊天" onClick={close}>
              <Icon name="close" />
            </button>
          </div>
          {showHistory ? (
            <div className="fei-history">
              {turns.length > 0 && (
                <button
                  onClick={() => setShowHistory(false)}
                  aria-current="true"
                >
                  <span>{turns[0].question}</span>当前
                </button>
              )}
              {archive.map((thread, index) => (
                <button key={index} onClick={() => switchThread(thread)}>
                  <span>{thread[0].question}</span>
                  <Icon name="right" />
                </button>
              ))}
              <button
                onClick={() => {
                  if (window.confirm("清空当前页面的全部分身对话？"))
                    switchThread(undefined, true);
                }}
              >
                清空全部对话
              </button>
              <small>对话仅保留在当前页面，刷新后清空</small>
            </div>
          ) : (
            <>
              <div
                className="fei-log"
                ref={log}
                role="log"
                onScroll={({ currentTarget: el }) => {
                  follow.current =
                    el.scrollHeight - el.scrollTop - el.clientHeight < 36;
                }}
              >
                <p className="fei-welcome">
                  你好，我是刘飞的 AI
                  分身。我会根据公开资料回答。想聊聊我的工作经历，还是我怎么用
                  AI 做产品？
                </p>
                {turns.map(({ question, answer, phase, error }, i) => (
                  <div
                    key={i}
                    className="fei-turn"
                    ref={i === turns.length - 1 ? lastTurn : undefined}
                  >
                    <p className="fei-me">{question}</p>
                    {answer && (
                      <Suspense fallback={<div>{answer}</div>}>
                        <Answer text={phase ? answer : readable(answer)} />
                      </Suspense>
                    )}
                    {phase && !answer && (
                      <span className="fei-thinking">{stages[phase]}</span>
                    )}
                    {error && <div className="fei-error">{error}</div>}
                    {!phase && (
                      <div className="fei-actions">
                        {answer && <Copy text={answer} />}
                        {i === turns.length - 1 && (
                          <button onClick={() => ask(question, true)}>
                            {error ? "重试" : "重新生成"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {suggestions.length > 0 && (
                  <div className="fei-topics">
                    {suggestions.map((q) => (
                      <button key={q} onClick={() => ask(q)}>
                        {q} <span aria-hidden="true">↗</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void ask(draft);
                }}
              >
                <input
                  ref={input}
                  aria-label="向分身提问"
                  placeholder="问问刘飞…"
                  autoComplete="off"
                  enterKeyHint="send"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={500}
                />
                {busy ? (
                  <button
                    key="stop"
                    type="button"
                    onClick={() => inflight.current?.abort()}
                    aria-label="停止生成"
                    title="停止生成"
                  >
                    <Icon name="stop" />
                  </button>
                ) : (
                  <button key="send" disabled={!draft.trim()} aria-label="发送">
                    <Icon name="send" />
                  </button>
                )}
              </form>
              <small>对话可能发往阿里云百炼千问，请勿输入隐私信息</small>
            </>
          )}
        </section>
      )}
    </div>
  );
});
