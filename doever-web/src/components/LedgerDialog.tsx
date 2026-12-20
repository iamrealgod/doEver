import { useState } from "react";
import { Trash2, CopyPlus, Check } from "lucide-react";
import ToolSelect from "@/components/ToolSelect";
import {
  categories,
  today,
  type Entry,
  type Draft,
  type Category,
} from "@/utils/ledger";
import { Dialog } from "@/components/AccessDialog";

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
