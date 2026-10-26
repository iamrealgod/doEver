import { memo, useState, useRef, useCallback, useLayoutEffect } from "react";
import type { Tokens } from "marked";
import {
  Bookmark,
  BookOpen,
  Check,
  Clipboard,
  Download,
  FileUp,
  List,
  Minus,
  Plus,
  X,
  Moon,
  Sun,
  Leaf,
  Trash2,
} from "lucide-react";
import { renderBlock } from "@/components/Answer";
import { download } from "@/utils/output";
import { excerpts, readArticle, sampleArticle } from "@/utils/reading";
import "./reader.css";

const themes = [
  ["白纸", Sun],
  ["松绿", Leaf],
  ["夜间", Moon],
] as const;

const ReadingBlock = memo(function ReadingBlock({
  block,
  index,
  marked,
  toggle,
}: {
  block: Tokens.Generic;
  index: number;
  marked: boolean;
  toggle: (index: number) => void;
}) {
  const label = (marked ? "取消摘录" : "摘录") + "第 " + (index + 1) + " 段";
  return (
    <div className="leaf-block" data-marked={marked}>
      <div>{renderBlock(block)}</div>
      <button
        title={label}
        aria-label={label}
        aria-pressed={marked}
        onClick={() => toggle(index)}
      >
        <Bookmark fill={marked ? "currentColor" : "none"} />
      </button>
    </div>
  );
});

const ReadingText = memo(function ReadingText({
  blocks,
  saved,
  toggle,
}: {
  blocks: Tokens.Generic[];
  saved: number[];
  toggle: (index: number) => void;
}) {
  const marked = new Set(saved);
  return blocks.map((block, index) => (
    <ReadingBlock
      key={index}
      block={block}
      index={index}
      marked={marked.has(index)}
      toggle={toggle}
    />
  ));
});

export default function LightReader({
  answer,
  onClose,
}: {
  answer?: string;
  onClose?: () => void;
}) {
  const [article, setArticle] = useState(() => {
    if (!answer) return readArticle(sampleArticle, true);
    try {
      return readArticle(answer, true);
    } catch {
      return readArticle(answer, false);
    }
  });
  const { blocks, outline, size } = article;
  const [origin, setOrigin] = useState(answer ? "助手回复" : "试读");
  const [text, setText] = useState("");
  const [markdown, setMarkdown] = useState(false);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState(0);
  const [font, setFont] = useState(19);
  const [serif, setSerif] = useState(true);
  const [saved, setSaved] = useState<number[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [progress, setProgress] = useState(0);
  const sheet = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const toggle = useCallback((index: number) => {
    setSaved((previous) =>
      previous.includes(index)
        ? previous.filter((x) => x !== index)
        : [...previous, index].sort((a, b) => a - b),
    );
  }, []);

  useLayoutEffect(() => {
    const el = viewport.current!;
    const measure = () => {
      const range = el.scrollHeight - el.clientHeight;
      setProgress(
        range > 0
          ? Math.min(100, Math.max(0, Math.round((el.scrollTop * 100) / range)))
          : 100,
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    el.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, []);

  function replace(value: string, md: boolean, name: string) {
    try {
      const next = readArticle(value, md);
      if (saved.length && !confirm("换文后会清空当前摘录，确认继续？")) return;
      setArticle(next);
      setOrigin(name);
      viewport.current!.scrollTop = 0;
      setSaved([]);
      setDrawer(false);
      setShowSaved(false);
      setError("");
      setText("");
      sheet.current?.close();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function load(input: HTMLInputElement) {
    const doc = input.files?.[0];
    input.value = "";
    if (!doc) return;
    if (!/\.(txt|md|markdown)$/i.test(doc.name) || doc.size > 400000) {
      setError("请选择不超过 400 KB 的 TXT 或 Markdown 文件");
      return;
    }
    try {
      const source = new TextDecoder("utf-8", { fatal: true }).decode(
        await doc.arrayBuffer(),
      );
      replace(source, !/\.txt$/i.test(doc.name), doc.name);
    } catch {
      setError("读取失败，请将文件另存为 UTF-8 文本后重试");
    }
  }
  function jump(index: number) {
    setDrawer(false);
    const body = viewport.current!;
    const el = body.firstElementChild!.children[index] as HTMLElement;
    body.scrollTop = index === 0 ? 0 : el.offsetTop - 24;
    body.focus({ preventScroll: true });
  }

  return (
    <section
      className={"leaf-reader paper-" + theme + (drawer ? " open-index" : "")}
      aria-label="轻阅读"
    >
      <header>
        {onClose ? (
          <button className="leaf-import" onClick={onClose}>
            <X /> 返回对话
          </button>
        ) : (
          <>
            <button
              className="leaf-import"
              onClick={() => {
                setError("");
                sheet.current?.showModal();
              }}
            >
              <Clipboard /> 粘贴文章
            </button>
            <button onClick={() => file.current?.click()}>
              <FileUp /> 导入文件
            </button>
            <input
              type="file"
              hidden
              accept=".txt,.md,.markdown"
              ref={file}
              onChange={(e) => void load(e.currentTarget)}
            />
          </>
        )}
        <button
          className="leaf-menu"
          aria-expanded={drawer}
          onClick={() => setDrawer(!drawer)}
        >
          <List /> 目录
        </button>
        <div className="leaf-type">
          <button
            onClick={() => setSerif(!serif)}
            title="切换字体"
            aria-label="切换字体"
          >
            {serif ? "宋体" : "黑体"}
          </button>
          <button
            onClick={() => setFont(font - 1)}
            disabled={font <= 15}
            title="缩小字号"
            aria-label="缩小字号"
          >
            <Minus />
          </button>
          <output>{font}</output>
          <button
            onClick={() => setFont(font + 1)}
            disabled={font >= 30}
            title="放大字号"
            aria-label="放大字号"
          >
            <Plus />
          </button>
          <span />
          {themes.map(([name, Icon], i) => (
            <button
              key={name}
              title={name}
              aria-label={name}
              aria-pressed={theme === i}
              onClick={() => setTheme(i)}
            >
              <Icon />
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
      </header>

      <aside>
        <div className="leaf-count">
          <BookOpen /> {size} 字 · 约 {Math.ceil(size / 400)} 分钟
        </div>
        <div className="leaf-tabs">
          <button aria-pressed={!showSaved} onClick={() => setShowSaved(false)}>
            目录
          </button>
          <button aria-pressed={showSaved} onClick={() => setShowSaved(true)}>
            摘录 {saved.length}
          </button>
        </div>
        <div className="leaf-index">
          {showSaved && !saved.length && <p>还没有摘录</p>}
          {(showSaved
            ? saved.map((index) => ({ index, label: blocks[index].raw }))
            : outline
          ).map(({ label, index }, i) => (
            <button key={index} onClick={() => jump(index)}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <b>{label}</b>
            </button>
          ))}
        </div>
        {showSaved && saved.length > 0 && (
          <button
            className="leaf-save"
            onClick={() =>
              download(
                new Blob([excerpts(blocks, saved)], {
                  type: "text/plain;charset=utf-8",
                }),
                "轻阅读摘录.txt",
              )
            }
          >
            <Download /> 导出摘录
          </button>
        )}
        <div className="leaf-progress">
          <span title={origin}>{origin}</span>
          {progress}%
        </div>
        <progress max="100" value={progress} aria-label="阅读进度" />
      </aside>
      <div
        className="leaf-scroll"
        ref={viewport}
        tabIndex={0}
        aria-label="文章内容"
        role="region"
      >
        <article
          style={{
            fontSize: font,
            fontFamily: serif
              ? "Songti SC, STSong, SimSun, serif"
              : "var(--de-font-sans)",
          }}
        >
          <ReadingText blocks={blocks} saved={saved} toggle={toggle} />
        </article>
      </div>
      <dialog ref={sheet} aria-label="粘贴文章" onClose={() => setError("")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            replace(text, markdown, "粘贴文字");
          }}
        >
          <div className="leaf-row">
            <strong>粘贴文章</strong>
            <button
              type="button"
              aria-label="关闭"
              title="关闭"
              onClick={() => sheet.current?.close()}
            >
              <X />
            </button>
          </div>
          <textarea
            autoFocus
            placeholder="粘贴正文，最多 10 万字符"
            aria-label="正文"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError("");
            }}
          />
          {error && <p role="alert">{error}</p>}
          <div className="leaf-row">
            <label>
              <input
                type="checkbox"
                checked={markdown}
                onChange={(e) => setMarkdown(e.target.checked)}
              />
              Markdown
            </label>
            <button
              type="button"
              aria-label="清空"
              title="清空"
              onClick={() => {
                setText("");
                setError("");
              }}
            >
              <Trash2 />
            </button>
            <button className="leaf-import" type="submit">
              <Check />
              开始阅读
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
