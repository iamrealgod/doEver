import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { agentRequest, readWorkImage } from "@/utils/request";
import "./compress-work.css";

const Compress = lazy(() => import("@/pages/tools/compress"));

export function CompressWork({
  id,
  code,
  disabled,
}: {
  id: string;
  code: string;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const request = useRef<AbortController>();
  useEffect(() => () => request.current?.abort(), []);

  async function start() {
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setOpen(true);
    setError("");
    try {
      const url = await agentRequest<string>(
        "/works/" + id + "?download=false",
        code,
      );
      if (signal.aborted) return;
      const image = await readWorkImage(url, signal);
      if (!signal.aborted) setFile(image);
    } catch (e) {
      if (!signal.aborted) setError((e as Error).message);
    }
  }
  function close() {
    request.current?.abort();
    setOpen(false);
    setFile(undefined);
  }
  return (
    <>
      <button disabled={disabled} onClick={start}>
        压缩
      </button>
      {open &&
        createPortal(
          <dialog
            ref={(el) => {
              if (el && !el.open) el.showModal();
            }}
            className="studio compress-work"
            aria-label="图片压缩"
            onClose={close}
          >
            <div className="line">
              <strong>图片压缩</strong>
              <button onClick={close} aria-label="关闭图片压缩">
                <X size={18} />
              </button>
            </div>
            {error ? (
              <>
                <p role="alert">{error}</p>
                <div className="actions">
                  <button onClick={start}>重试</button>
                  <a href="/compress/" target="_blank" rel="noreferrer">
                    打开图片压缩 ↗
                  </a>
                </div>
              </>
            ) : file ? (
              <Suspense fallback={<p role="status">正在加载压缩工具…</p>}>
                <Compress initialFile={file} />
              </Suspense>
            ) : (
              <p role="status">正在读取原图…</p>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
