import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import "./dialog.css";
export function StudioDialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="workshop-dialog"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <header>
          <strong>{title}</strong>
          <button onClick={close} aria-label="关闭" title="关闭">
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
