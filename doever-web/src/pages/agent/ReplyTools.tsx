import { lazy, Suspense, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, NotebookPen } from "lucide-react";
import { Copy } from "@/components/Copy";
import { saveAgentNote } from "@/utils/notes";
import { validateArticle } from "@/utils/reading";

const LightReader = lazy(() => import("@/pages/tools/reader"));

export function ReplyTools({ text }: { text: string }) {
  const [reading, setReading] = useState(false);
  const [info, setInfo] = useState("");
  function save() {
    if (
      !confirm(
        "将这条回复保存为本机便签？使用此浏览器的人都能在灵感便签中看到它。",
      )
    )
      return;
    try {
      saveAgentNote(text);
      setInfo("已保存到本机");
    } catch (e) {
      setInfo((e as Error).message);
    }
  }
  return (
    <div className="reply-tools">
      <Copy text={text} />
      <button
        className="copy-answer"
        onClick={() => {
          const error = validateArticle(text);
          setInfo(error);
          if (!error) setReading(true);
        }}
      >
        <BookOpen size={15} />
        轻阅读
      </button>
      <button className="copy-answer" onClick={save}>
        <NotebookPen size={15} />
        存便签
      </button>
      {info && (
        <span role="status">
          {info}{" "}
          {info === "已保存到本机" && (
            <a href="/notes/" target="_blank" rel="noreferrer">
              查看便签 ↗
            </a>
          )}
        </span>
      )}
      {reading &&
        createPortal(
          <dialog
            ref={(el) => {
              if (el && !el.open) el.showModal();
            }}
            className="studio reply-reader"
            aria-label="轻阅读"
            onClose={() => setReading(false)}
          >
            <Suspense
              fallback={<button onClick={() => setReading(false)}>关闭</button>}
            >
              <LightReader answer={text} onClose={() => setReading(false)} />
            </Suspense>
          </dialog>,
          document.body,
        )}
    </div>
  );
}
