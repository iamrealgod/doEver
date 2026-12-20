import { useState, useRef, useEffect } from "react";
import {
  Mic,
  Square,
  X,
  ArrowRight,
  Camera,
  ImagePlus,
  TriangleAlert,
} from "lucide-react";
import { AccessDialog, Dialog } from "@/components/AccessDialog";
import { usePersonalAccess, setPersonalCode } from "@/hooks/usePersonalAccess";
import { useDictation } from "@/hooks/useDictation";
import { parseLocation } from "@/utils/location";
import type { InventoryDraft } from "@/utils/inventory/types";
import { readPicture, type Picture } from "@/utils/inventoryPhotos";

export function InventoryCapture({
  draft,
  change,
  onBusy,
  disabled,
}: {
  draft: InventoryDraft;
  change: (fields: Partial<InventoryDraft>) => void;
  onBusy: (busy: boolean) => void;
  disabled: boolean;
}) {
  const { code } = usePersonalAccess();
  const [ask, setAsk] = useState(false);
  const [line, write] = useState("");
  const [error, warn] = useState("");
  const [applied, setApplied] = useState(false);
  function fill(value: string) {
    try {
      const parsed = parseLocation(value);
      if (draft.edit && parsed.name.includes("、"))
        throw Error("编辑一件物品时请只说一个名称");
      change({ ...parsed, room: parsed.room || draft.room });
      warn("");
      setApplied(true);
    } catch (e) {
      setApplied(false);
      warn((e as Error).message);
    }
  }
  const speech = useDictation(code, async (value) => {
    write(value);
    fill(value);
  });
  const busy = !!speech.status;
  useEffect(() => {
    onBusy(busy);
  }, [busy, onBusy]);
  const recording = speech.status === "录音中";
  const close = () => setAsk(false);
  return (
    <div className="inv-capture">
      <div className="inv-sentence">
        <button
          type="button"
          disabled={disabled || (busy && !recording)}
          className="inv-say"
          onClick={() => {
            if (recording) return speech.finish();
            if (!code) return setAsk(true);
            warn("");
            setApplied(false);
            void speech.run();
          }}
        >
          {recording ? (
            <Square size={16} fill="currentColor" />
          ) : (
            <Mic size={18} />
          )}
          {recording
            ? "完成 " + speech.seconds + "s"
            : speech.status || "说一句"}
        </button>
        {busy ? (
          <button type="button" className="plain" onClick={speech.cancel}>
            <X size={16} />
            取消
          </button>
        ) : (
          <div className="field-shell">
            <input
              aria-label="一句话收纳"
              disabled={disabled}
              value={line}
              maxLength={800}
              placeholder="主卧的抽屉里放了钥匙"
              onChange={(e) => {
                write(e.target.value);
                warn("");
                setApplied(false);
                speech.cancel();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  fill(line);
                }
              }}
            />
            <button
              type="button"
              className="plain"
              disabled={disabled || !line.trim()}
              onClick={() => fill(line)}
            >
              填入
              <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
      {ask && (
        <AccessDialog
          title="语音填单"
          close={close}
          connect={(value) => {
            setPersonalCode(value);
            close();
          }}
        />
      )}
      {recording && <p role="status">最长 60 秒，完成后上传录音转写</p>}
      {(speech.error || error) && <p role="alert">{speech.error || error}</p>}
      {speech.retry && (
        <button
          type="button"
          className="plain"
          disabled={disabled}
          onClick={() => void speech.run(speech.retry)}
        >
          重试转写
        </button>
      )}
      {applied && <p role="status">已填入，请核对物品和位置</p>}
    </div>
  );
}

function Photo({
  id,
  alt,
  source,
  large = false,
}: {
  id: string;
  alt: string;
  source?: Picture;
  large?: boolean;
}) {
  const [url, show] = useState("");
  useEffect(() => {
    let stopped = false,
      src = "";
    const content =
      source?.id === id
        ? Promise.resolve(source.image)
        : readPicture(id + (large ? "" : ":thumb"));
    content
      .then((blob) => {
        if (stopped) return;
        if (!blob) throw Error();
        src = URL.createObjectURL(blob);
        show(src);
      })
      .catch(() => {
        if (!stopped) show("missing");
      });
    return () => {
      stopped = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [id, source, large]);
  if (url === "missing")
    return (
      <span title="照片已失效">
        <TriangleAlert size={18} />
        {large && "本机照片已失效"}
      </span>
    );
  if (!url) return null;
  return <img src={url} alt={alt} />;
}

export function PhotoButton({
  id,
  name,
  source,
}: {
  id: string;
  name: string;
  source?: Picture;
}) {
  const [open, preview] = useState(false);
  return (
    <>
      <button
        type="button"
        className="inv-thumb"
        aria-label={"查看照片 " + name}
        onClick={() => preview(true)}
      >
        <Photo key={id} source={source} id={id} alt={name} />
      </button>
      {open && (
        <Dialog title={name || "收纳照片"} close={() => preview(false)}>
          <Photo id={id} alt={name} source={source} large />
        </Dialog>
      )}
    </>
  );
}

export function PhotoField({
  id,
  source,
  choose,
  clear,
}: {
  id?: string;
  source?: Picture;
  choose: (file: File) => void;
  clear: () => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  function pick() {
    file.current?.click();
  }
  return (
    <div
      className="inv-photo"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const image = e.dataTransfer.files[0];
        if (image) choose(image);
      }}
    >
      <input
        hidden
        type="file"
        aria-label="选择收纳照片"
        accept="image/png,image/jpeg,image/webp"
        ref={file}
        onChange={(e) => {
          const image = e.target.files?.[0];
          e.target.value = "";
          if (image) choose(image);
        }}
      />
      {id ? (
        <>
          <PhotoButton id={id} name="收纳照片" source={source} />
          <div className="inv-photo-actions">
            <button
              type="button"
              title="更换照片"
              aria-label="更换照片"
              onClick={pick}
            >
              <ImagePlus size={17} />
            </button>
            <button
              type="button"
              title="移除照片"
              aria-label="移除照片"
              onClick={clear}
            >
              <X size={17} />
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="inv-add-photo" onClick={pick}>
          <Camera size={30} strokeWidth={1.6} />
          添加照片
        </button>
      )}
    </div>
  );
}
