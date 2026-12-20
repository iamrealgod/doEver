import { useRef, useState } from "react";
import {
  Asterisk,
  Check,
  Copy,
  Download,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useWriting } from "@/hooks/useWriting";
import ToolSelect from "@/components/ToolSelect";
import { blank, papers, tags, writingLimit, writtenAt } from "@/utils/notes";
import { copy } from "@/utils/output";
import "./notes.css";

export default function Notes() {
  const book = useWriting("notes");
  const { draft, entries, change } = book;
  const editor = useRef<HTMLTextAreaElement>(null);
  const [query, search] = useState("");
  const [color, filter] = useState(-1);
  const [count, show] = useState(24);
  const filtered = entries.filter(
    (e) =>
      (color === -1 || color === e.color) &&
      e.text.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const disabled = !draft.text.trim() || draft.text.length > writingLimit;
  function reset() {
    search("");
    filter(-1);
    show(24);
  }
  function save() {
    if (!disabled && !book.conflict && book.save(blank())) {
      reset();
      editor.current?.focus();
    }
  }
  return (
    <div className="note-desk">
      <section
        className="note-pad"
        style={{ backgroundColor: papers[draft.color][1] }}
      >
        <div className="line">
          <strong>
            <Asterisk size={26} strokeWidth={3.5} color="#be3b22" />
            {draft.id ? "编辑便签" : "新便签"}
          </strong>
          {draft.text.length > 0 && (
            <span>{draft.text.length.toLocaleString()} / 50,000</span>
          )}
        </div>
        <textarea
          className="field-plain field-paper"
          ref={editor}
          rows={3}
          placeholder="记下刚刚想到的事…  #灵感"
          aria-label="便签内容"
          value={draft.text}
          onChange={(e) => change({ ...draft, text: e.target.value })}
          onKeyDown={(e) => {
            if (
              !e.nativeEvent.isComposing &&
              (e.ctrlKey || e.metaKey) &&
              e.key === "Enter"
            )
              save();
          }}
        />
        <div className="line">
          <div className="note-colors">
            {papers.map(([name, paint], i) => (
              <button
                key={name}
                title={name}
                aria-label={name}
                aria-pressed={draft.color === i}
                onClick={() => change({ ...draft, color: i })}
              >
                <span style={{ background: paint }}>
                  {draft.color === i && <Check size={16} />}
                </span>
              </button>
            ))}
          </div>
          <div className="actions">
            {draft.id && (
              <button
                title="取消编辑"
                aria-label="取消编辑"
                onClick={() => book.replace(blank())}
              >
                <X size={18} />
              </button>
            )}
            {book.conflict ? (
              <button
                className="primary"
                onClick={() => change({ ...draft, id: "", updated: 0 })}
              >
                转为新便签
              </button>
            ) : (
              <button className="primary" disabled={disabled} onClick={save}>
                {draft.id ? <Check size={18} /> : <Plus size={18} />}
                {draft.id ? "保存修改" : "记下来"}
              </button>
            )}
          </div>
        </div>
      </section>
      <div className="line note-feedback">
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
      {entries.length || book.deleted ? (
        <>
          <div className="line note-tools">
            <strong>便签墙 · {filtered.length}</strong>
            <div className="actions">
              <label className="field-shell">
                <Search size={18} />
                <input
                  type="search"
                  placeholder="搜索内容或 #标签"
                  aria-label="搜索便签"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <ToolSelect
                label="按纸色筛选"
                value={String(color)}
                options={[
                  { value: "-1", label: "全部颜色" },
                  ...papers.map(([label, swatch], i) => ({
                    value: String(i),
                    label,
                    swatch,
                  })),
                ]}
                onChange={(value) => filter(Number(value))}
              />
              <button disabled={!entries.length} onClick={book.backup}>
                <Download size={16} />
                导出全部
              </button>
            </div>
          </div>
          {!filtered.length && entries.length > 0 && (
            <button onClick={reset}>无匹配便签，清除筛选</button>
          )}
          <div className="note-grid">
            {filtered.slice(0, count).map((item) => (
              <article
                key={item.id}
                style={{ backgroundColor: papers[item.color][1] }}
              >
                <div className="line">
                  <time>{writtenAt(item.updated)}</time>
                  <button
                    title={item.pinned ? "取消置顶" : "置顶"}
                    aria-label={item.pinned ? "取消置顶" : "置顶"}
                    disabled={item.id === draft.id}
                    onClick={() =>
                      book.commit({ ...item, pinned: !item.pinned })
                    }
                  >
                    {item.pinned ? <PinOff size={18} /> : <Pin size={18} />}
                  </button>
                </div>
                <div className="note-text">{item.text}</div>
                <div className="note-bottom">
                  {item.pinned && (
                    <b>
                      <Pin size={14} fill="currentColor" /> 置顶
                    </b>
                  )}
                  {tags(item.text)
                    .slice(0, 5)
                    .map((tag) => (
                      <button key={tag} onClick={() => search(tag)}>
                        {tag}
                      </button>
                    ))}
                  <div>
                    <button
                      title="复制"
                      aria-label="复制"
                      onClick={() => copy(item.text, book.say)}
                    >
                      <Copy size={17} />
                    </button>
                    <button
                      title="编辑"
                      aria-label="编辑"
                      onClick={() => {
                        if (book.replace(item)) {
                          editor.current?.focus();
                          editor.current?.scrollIntoView({ block: "center" });
                        }
                      }}
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      disabled={item.id === draft.id}
                      title="删除"
                      aria-label="删除"
                      onClick={() => book.remove(item)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {count < filtered.length && (
            <button onClick={() => show(count + 24)}>更多便签</button>
          )}
        </>
      ) : (
        <div className="note-empty">
          <div aria-hidden="true">
            <i />
            <i />
            <i>
              <Asterisk size={38} strokeWidth={3} />
            </i>
          </div>
          <strong>第一张便签，留给此刻的想法。</strong>
        </div>
      )}
    </div>
  );
}
