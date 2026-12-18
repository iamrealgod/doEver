import { useEffect, useRef, useState, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import {
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  GripVertical,
  RotateCcw,
} from "lucide-react";
import { projects } from "@/projects";
import { moveProject } from "@/utils/projectOrder";

function indexAt(list: HTMLOListElement, y: number) {
  const hit = Array.from(list.children).findIndex(
    (row) => row.getBoundingClientRect().bottom > y,
  );
  return hit < 0 ? list.children.length - 1 : hit;
}

export default function ProjectOrderDialog({
  order,
  save,
  close,
}: {
  order: typeof projects;
  save: (next: typeof projects) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [draft, setDraft] = useState(order);
  const [error, setError] = useState(false);
  const [message, setMessage] = useState("");
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const pointerY = useRef(0);
  const rows = drag ? moveProject(draft, drag.from, drag.to) : draft;

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  function move(from: number, to: number, button?: HTMLButtonElement) {
    flushSync(() => {
      setDrag(null);
      setDraft(moveProject(draft, from, to));
      setMessage(`${draft[from].title}，第 ${to + 1} 位`);
    });
    const row = list.current!.children[to];
    row.scrollIntoView({ block: "nearest" });
    if (button) {
      const target = button.disabled
        ? Array.from(
            row.querySelectorAll<HTMLButtonElement>("button:enabled"),
          ).at(-1)
        : button;
      target?.focus({ preventScroll: true });
    }
  }

  function startDrag(e: PointerEvent, from: number) {
    if (e.button !== 0 || !e.isPrimary || drag) return;
    list.current!.setPointerCapture(e.pointerId);
    pointerY.current = e.clientY;
    setDrag({ from, to: from });
  }

  // 仅预览拖动顺序，指针被系统取消时直接回到本次拖动前的草稿。
  const dragging = !!drag;
  useEffect(() => {
    if (!dragging) return;
    const el = list.current!;
    let frame: number;
    function track() {
      const { top, bottom } = el.getBoundingClientRect();
      const y = pointerY.current;
      if (y < top + 28) el.scrollTop -= 6;
      else if (y > bottom - 28) el.scrollTop += 6;
      const to = indexAt(el, y);
      setDrag((d) => (d && d.to !== to ? { ...d, to } : d));
      frame = requestAnimationFrame(track);
    }
    frame = requestAnimationFrame(track);
    return () => cancelAnimationFrame(frame);
  }, [dragging]);

  function apply() {
    try {
      save(draft);
      dialog.current?.close();
    } catch {
      setError(true);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="project-order"
      aria-labelledby="order-title"
      onClose={close}
    >
      <div className="order-heading">
        <h2 id="order-title">自定义排序</h2>
        <p>全部 {draft.length} 项 · 仅当前浏览器</p>
      </div>
      <ol
        ref={list}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            pointerY.current = e.clientY;
        }}
        onPointerUp={(e) => {
          if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const to = indexAt(e.currentTarget, e.clientY);
          if (drag.from !== to) move(drag.from, to);
          else setDrag(null);
        }}
        onLostPointerCapture={() => setDrag(null)}
      >
        {rows.map((p, i) => (
          <li key={p.slug} className={drag?.to === i ? "dragging" : ""}>
            <div
              className="order-grip"
              title="拖动排序"
              onPointerDown={(e) => startDrag(e, i)}
            >
              <GripVertical size={18} />
              <img
                src={"/portfolio/" + p.cover + ".svg"}
                draggable={false}
                alt=""
              />
            </div>
            <strong>{p.title}</strong>
            <button
              title="移到最前"
              aria-label={`将${p.title}移到最前`}
              disabled={i === 0}
              onClick={(e) => move(i, 0, e.currentTarget)}
            >
              <ArrowUpToLine size={18} />
            </button>
            <button
              title="上移"
              aria-label={`上移${p.title}`}
              disabled={i === 0}
              onClick={(e) => move(i, i - 1, e.currentTarget)}
            >
              <ChevronUp size={20} />
            </button>
            <button
              title="下移"
              aria-label={`下移${p.title}`}
              disabled={i === rows.length - 1}
              onClick={(e) => move(i, i + 1, e.currentTarget)}
            >
              <ChevronDown size={20} />
            </button>
          </li>
        ))}
      </ol>
      <div aria-live="polite" className="order-announcement">
        {message}
      </div>
      {error && <p role="alert">保存失败，请允许浏览器存储数据后重试。</p>}
      <div className="order-actions">
        <button
          disabled={draft.every((p, i) => p === projects[i])}
          onClick={() => {
            setDraft(projects);
            setMessage("已恢复默认顺序");
            list.current!.scrollTop = 0;
          }}
        >
          <RotateCcw size={16} /> 恢复默认
        </button>
        <button onClick={() => dialog.current?.close()}>取消</button>
        <button className="order-save" onClick={apply}>
          保存
        </button>
      </div>
    </dialog>
  );
}
