import { useEffect, useRef, useState, type ReactNode } from "react";
import { Trash2, X, CopyPlus, Check } from "lucide-react";
import ToolSelect from "@/components/ToolSelect";
import {
  categories,
  today,
  type Entry,
  type Draft,
  type Category,
} from "@/utils/ledger";
import { request } from "@/utils/request";

function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>("input")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="lb-dialog" ref={ref} aria-label={title} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label="关闭" onClick={close}>
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function AccessDialog({
  connect,
  close,
}: {
  connect: (code: string) => void;
  close: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const submit = async () => {
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    try {
      await request({
        url: "/tts/quota",
        signal: task.signal,
        headers: { "X-TTS-Code": code.trim() },
        silent: true,
      });
      if (!task.signal.aborted) connect(code.trim());
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog title="智能记账" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label>
          个人访问码
          <input
            type="password"
            autoComplete="off"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={busy}
          />
        </label>
        <p>
          与创作助手、云端朗读共用个人码，刷新后需重新输入。本次录音和智能输入会发往云端，请勿提供敏感信息。
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={!code.trim() || busy}>
          {busy ? "连接中…" : "连接"}
        </button>
      </form>
    </Dialog>
  );
}

export function EntryDialog({
  entry,
  close,
  save,
  remove,
}: {
  entry?: Entry;
  close: () => void;
  save: (draft: Draft, id?: string) => void;
  remove: (entry: Entry) => void;
}) {
  const [draft, setDraft] = useState<Draft>(
    entry ?? {
      title: "",
      amount: "",
      date: today(),
      category: "餐饮",
      kind: "expense",
    },
  );
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [copy, setCopy] = useState(false);
  const editing = entry && !copy;
  const change = (patch: Partial<Draft>) => {
    setError("");
    setDraft({ ...draft, ...patch });
  };
  function apply() {
    try {
      if (deleting && entry) remove(entry);
      else save(draft, editing ? entry.id : undefined);
      close();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Dialog
      title={deleting ? "删除这笔记录？" : editing ? "编辑记录" : "记一笔"}
      close={close}
    >
      {deleting && entry ? (
        <>
          <p>
            {entry.date} · {entry.title} · ¥{entry.amount}
          </p>
          <footer>
            <button onClick={() => setDeleting(false)}>取消</button>
            <button className="lb-danger" onClick={apply}>
              确认删除
            </button>
          </footer>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            apply();
          }}
        >
          <div className="lb-kind">
            {(["expense", "income"] as const).map((kind) => (
              <button
                key={kind}
                aria-pressed={draft.kind === kind}
                type="button"
                onClick={() => {
                  if (draft.kind !== kind)
                    change({
                      kind,
                      category: kind === "income" ? "工资" : "餐饮",
                    });
                }}
              >
                {kind === "income" ? "收入" : "支出"}
              </button>
            ))}
          </div>
          <label>
            名称
            <input
              value={draft.title}
              required
              maxLength={16}
              placeholder="如 早餐"
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <div className="lb-fields">
            <label>
              金额（元）
              <input
                inputMode="decimal"
                required
                placeholder="0.00"
                value={draft.amount}
                onChange={(e) => change({ amount: e.target.value })}
              />
            </label>
            <div>
              分类
              <ToolSelect
                label="分类"
                value={draft.category}
                options={categories.map((value) => ({ value, label: value }))}
                onChange={(category) =>
                  change({ category: category as Category })
                }
              />
            </div>
          </div>
          <label>
            日期
            <input
              type="date"
              required
              value={draft.date}
              min="1900-01-01"
              max={today()}
              onChange={(e) => change({ date: e.target.value })}
            />
          </label>
          <footer>
            {editing && (
              <>
                <button
                  className="lb-danger"
                  type="button"
                  title="删除"
                  aria-label="删除"
                  onClick={() => {
                    setError("");
                    setDeleting(true);
                  }}
                >
                  <Trash2 size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCopy(true);
                    change({ date: today() });
                    setError("");
                  }}
                >
                  <CopyPlus size={18} />
                  再记一笔
                </button>
              </>
            )}
            <button className="primary">
              <Check size={18} />
              保存
            </button>
          </footer>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </Dialog>
  );
}
