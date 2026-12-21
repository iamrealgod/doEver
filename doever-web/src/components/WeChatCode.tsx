import { Download, Maximize2, QrCode, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { profile } from "@/profile";

export default function WeChatCode({
  personal = false,
}: {
  personal?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState(false);
  const src = personal ? profile.wechatCode : "/portfolio/mini-program.jpg";
  const title = personal ? profile.name + "的微信" : "DoEver 小程序";

  useEffect(() => {
    if (!preview) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") setPreview(false);
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [preview]);

  return (
    <>
      <button
        className={personal ? "wechat-contact" : "wechat-mini"}
        aria-haspopup="dialog"
        onPointerEnter={(event) => {
          if (!personal && event.pointerType === "mouse") setPreview(true);
        }}
        onPointerLeave={() => setPreview(false)}
        onClick={() => {
          setPreview(false);
          dialog.current?.showModal();
        }}
      >
        {personal ? (
          <>
            <img src={src} alt="" loading="lazy" width={100} height={100} />
            加我微信
            <Maximize2 size={14} aria-hidden />
          </>
        ) : (
          <>
            <QrCode size={16} aria-hidden />
            小程序
            {preview && (
              <span className="wechat-preview" aria-hidden>
                <img src={src} alt="" width={152} height={152} />
                DoEver 小程序
              </span>
            )}
          </>
        )}
      </button>
      <dialog
        ref={dialog}
        className="wechat-dialog"
        aria-label={title}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <button
            aria-label="关闭"
            title="关闭"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
          <strong>{title}</strong>
          <img src={src} alt={title + "二维码"} loading="lazy" />
          <a href={src} download>
            <Download size={16} aria-hidden />
            保存图片
          </a>
        </div>
      </dialog>
    </>
  );
}
