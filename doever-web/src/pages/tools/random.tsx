import { useState, useRef } from "react";
import ToolSelect from "@/components/ToolSelect";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Download,
  Pencil,
  RefreshCcw,
  Shuffle,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type { WritingEntry } from "@/types";
import { useWriting } from "@/hooks/useWriting";
import { blank, writingLimit, writtenAt } from "@/utils/notes";
import { draw, questions, themes } from "@/utils/random";
import { copy } from "@/utils/output";
import "./random.css";

export default function Random() {
  const book = useWriting("random", () => blank(draw(themes[0], []).question));
  const { draft, entries, change, replace } = book;
  const { question } = draft;
  const [theme, select] = useState(themes[0]);
  const [seen, mark] = useState([question]);
  const [past, remember] = useState<string[]>([]);
  const [query, search] = useState("");
  const [limit, more] = useState(10);
  const input = useRef<HTMLTextAreaElement>(null);
  const index = questions.findIndex((q) => q.question === question);
  const last = entries.find(
    (e) => e.question === question && e.id !== draft.id,
  );
  const disabled = !draft.text.trim() || draft.text.length > writingLimit;
  const filtered = entries.filter((e) =>
    (e.question + " " + e.text)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function next(topic: string) {
    const visited = topic === theme ? seen.filter((q) => q !== question) : [];
    const result = draw(topic, [...visited, question]);
    if (!replace(blank(result.question))) return;
    select(topic);
    mark(result.seen);
    remember(topic === theme ? [...past.slice(-39), question] : []);
  }
  function open(entry: WritingEntry) {
    if (!replace(entry)) return;
    select(themes[0]);
    mark([entry.question]);
    remember([]);
    input.current?.focus();
    input.current?.scrollIntoView({ block: "center" });
  }
  function save() {
    if (!disabled && !book.conflict && book.save(blank(question))) search("");
  }
  return (
    <div className="journal">
      <div className="journal-desk">
        <section className="journal-card">
          <div className="line">
            <ToolSelect
              value={theme}
              onChange={(value) => next(value)}
              label="问题主题"
              options={themes.map((value) => ({ value, label: value }))}
            />
            <small>
              {questions[index]?.theme} / {String(index + 1).padStart(2, "0")}
            </small>
          </div>
          <h2 key={question} aria-live="polite">
            {question}
          </h2>
          <div className="line">
            <button
              title="上一题"
              aria-label="上一题"
              disabled={!past.length}
              onClick={() => {
                if (replace(blank(past.at(-1)))) remember(past.slice(0, -1));
              }}
            >
              <ArrowLeft size={20} />
            </button>
            <button className="shuffle" onClick={() => next(theme)}>
              <Shuffle size={18} />
              换一题
            </button>
          </div>
        </section>
        <section className="journal-entry">
          <div className="line">
            <strong>
              <Pencil size={18} />
              {draft.id ? "编辑答案" : "我的答案"}
            </strong>
            {draft.id && (
              <button
                title="取消编辑"
                aria-label="取消编辑"
                onClick={() => replace(blank(question))}
              >
                <X size={18} />
              </button>
            )}
          </div>
          <textarea
            className="field-plain field-paper"
            ref={input}
            placeholder="写下此刻的答案…"
            rows={5}
            value={draft.text}
            aria-label="答案"
            onChange={(e) => change({ ...draft, text: e.target.value })}
            onKeyDown={(e) => {
              if (
                !e.nativeEvent.isComposing &&
                (e.metaKey || e.ctrlKey) &&
                e.key === "Enter"
              )
                save();
            }}
          />
          <div className="line">
            <p>{draft.text.length.toLocaleString()} / 50,000</p>
            {book.conflict ? (
              <button
                className="primary"
                onClick={() => change({ ...draft, id: "", updated: 0 })}
              >
                转为新答案
              </button>
            ) : (
              <button disabled={disabled} className="primary" onClick={save}>
                <Check size={18} />
                {draft.id ? "保存修改" : "保存答案"}
              </button>
            )}
          </div>
        </section>
      </div>
      <div className="line journal-status">
        <p role="status">
          {book.conflict
            ? "原记录有变动，草稿可另存。"
            : draft.text.length > writingLimit
              ? "每条最多 5 万字符，请分段记录。"
              : book.message || "仅保存在当前浏览器"}
        </p>
        {book.deleted && (
          <button onClick={book.undo}>
            <Undo2 size={16} />
            撤销删除
          </button>
        )}
      </div>
      {last && (
        <details key={question} className="journal-compare">
          <summary>上次的答案 · {writtenAt(last.updated)}</summary>
          <div>{last.text}</div>
        </details>
      )}
      {entries.length > 0 && (
        <section className="journal-log">
          <div className="line">
            <strong>
              <BookOpen size={20} />
              答案簿 · {filtered.length}
            </strong>
            <div className="actions">
              <input
                aria-label="搜索答案簿"
                type="search"
                value={query}
                placeholder="搜索问题或答案"
                onChange={(e) => search(e.target.value)}
              />
              <button
                title="导出全部"
                aria-label="导出全部"
                onClick={book.backup}
              >
                <Download size={18} />
              </button>
            </div>
          </div>
          {!filtered.length && (
            <button onClick={() => search("")}>无匹配答案，清除搜索</button>
          )}
          {filtered.slice(0, limit).map((entry) => (
            <article key={entry.id}>
              <time>{writtenAt(entry.updated)}</time>
              <div>
                <strong>{entry.question}</strong>
                <div className="journal-saved">{entry.text}</div>
              </div>
              <div className="actions">
                <button onClick={() => open(blank(entry.question))}>
                  <RefreshCcw size={16} />
                  再答
                </button>
                <button
                  title="复制问答"
                  aria-label="复制问答"
                  onClick={() =>
                    copy(entry.question + "\n" + entry.text, book.say)
                  }
                >
                  <Copy size={16} />
                </button>
                <button
                  title="编辑"
                  aria-label="编辑"
                  onClick={() => open(entry)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  title="删除"
                  aria-label="删除"
                  disabled={entry.id === draft.id}
                  onClick={() => book.remove(entry)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
          {filtered.length > limit && (
            <button onClick={() => more(limit + 10)}>更多答案</button>
          )}
        </section>
      )}
    </div>
  );
}
