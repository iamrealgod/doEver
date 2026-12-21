import { useMemo, useState } from "react";
import {
  Bike,
  BookOpen,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  CircleEllipsis,
  Download,
  Gamepad2,
  HeartPulse,
  House,
  KeyRound,
  Keyboard,
  LockKeyhole,
  Mic,
  PencilLine,
  Plus,
  ReceiptText,
  Search,
  Send,
  ShoppingBag,
  SoapDispenserDroplet,
  Square,
  Undo2,
  Utensils,
  X,
} from "lucide-react";
import { AccessDialog } from "@/components/AccessDialog";
import { EntryDialog } from "@/components/LedgerDialog";
import { useLedgerSpeech } from "@/hooks/useLedgerSpeech";
import { usePersonalAccess, setPersonalCode } from "@/hooks/usePersonalAccess";
import {
  applyActions,
  editEntry,
  ledgerKey,
  monthEntries,
  readBook,
  shiftMonth,
  today,
  totals,
  type Entry,
} from "@/utils/ledger";
import { download } from "@/utils/output";
import "./ledger.css";

const marks = {
  餐饮: Utensils,
  交通: Bike,
  购物: ShoppingBag,
  日用: SoapDispenserDroplet,
  住房: House,
  娱乐: Gamepad2,
  医疗: HeartPulse,
  学习: BookOpen,
  工资: BriefcaseBusiness,
  其他: CircleEllipsis,
};
const monthOf = (date: string) => date.slice(0, 7);

function initial() {
  try {
    const raw = localStorage.getItem(ledgerKey);
    return { raw, entries: readBook(raw), error: "" };
  } catch {
    return {
      raw: null,
      entries: [],
      error: "无法读取本机账本。请检查设备日期和存储权限，原数据已保留。",
    };
  }
}

function exportMonth(rows: Entry[], month: string) {
  const lines = rows.map(({ date, title, category, kind, amount }) => {
    const safe = title
      .replace(/^[=+\-@\t＝＋－＠]/, "'$&")
      .replaceAll('"', '""');
    return [
      date,
      '"' + safe + '"',
      category,
      kind === "income" ? "收入" : "支出",
      amount,
    ].join(",");
  });
  download(
    new Blob(
      ["\ufeff日期,名称,分类,收支,金额（元）\r\n" + lines.join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
    month + "-记账本.csv",
  );
}

function Lines({
  rows,
  busy,
  edit,
}: {
  rows: Entry[];
  busy: boolean;
  edit: (entry: Entry) => void;
}) {
  const [limit, setLimit] = useState(60);
  const groups = new Map<string, Entry[]>();
  for (const row of rows.slice(0, limit)) {
    if (!groups.has(row.date)) groups.set(row.date, []);
    groups.get(row.date)!.push(row);
  }
  return (
    <>
      {Array.from(groups, ([date, items]) => (
        <section key={date}>
          <h3>
            {date === today() ? "今天 · " : ""}
            {date.slice(5).replace("-", " 月 ")} 日
          </h3>
          {items.map((item) => {
            const Mark = marks[item.category];
            const income = item.kind === "income";
            return (
              <button
                className="lb-row"
                key={item.id}
                disabled={busy}
                onClick={() => edit(item)}
              >
                <span className={income ? "lb-credit" : ""}>
                  <Mark size={19} />
                </span>
                <span>
                  {item.title}
                  <small>{item.category}</small>
                </span>
                <strong className={income ? "lb-credit" : ""}>
                  {income ? "+" : "−"}
                  {item.amount}
                </strong>
                <PencilLine size={16} />
              </button>
            );
          })}
        </section>
      ))}
      {limit < rows.length && (
        <button onClick={() => setLimit(limit + 60)}>更多记录</button>
      )}
    </>
  );
}

export default function Ledger() {
  const [book, setBook] = useState(initial);
  const { entries } = book;
  const current = monthOf(today());
  const [month, setMonth] = useState(current);
  const [query, setQuery] = useState("");
  const { code } = usePersonalAccess();
  const [mode, setMode] = useState<"voice" | "text">("voice");
  const [dialog, setDialog] = useState<"access" | "new" | Entry>();
  const [notice, setNotice] = useState("");
  const [undo, setUndo] = useState<{ rows: Entry[]; month: string }>();
  const all = useMemo(() => monthEntries(entries, month), [entries, month]);
  const rows = useMemo(
    () => (query.trim() ? monthEntries(all, month, query) : all),
    [all, query, month],
  );
  const summary = useMemo(() => totals(all), [all]);
  const speech = useLedgerSpeech(code, (actions) => {
    const result = applyActions(entries, actions);
    const added = result.length - entries.length;
    const label = added
      ? "已记 " + added + " 笔" + (actions.length > added ? " · 已改价" : "")
      : result[0].title + " · 已改为 ¥" + result[0].amount;
    commit(result, label, monthOf(result[0].date));
  });
  const busy = !!speech.status;
  const recording = speech.status === "录音中";
  const close = () => setDialog(undefined);

  function commit(
    next: Entry[],
    message: string,
    target = month,
    revert = false,
  ) {
    const raw = JSON.stringify(next);
    try {
      if (localStorage.getItem(ledgerKey) !== book.raw) {
        throw Error("其他页面已修改账本，请刷新核对后重试");
      }
      localStorage.setItem(ledgerKey, raw);
    } catch (e) {
      if (e instanceof DOMException)
        throw Error("未能写入，请检查存储权限或剩余空间");
      throw e;
    }
    setUndo(revert ? undefined : { rows: entries, month });
    setBook({ raw, entries: next, error: "" });
    setQuery("");
    setMonth(target);
    setNotice(message);
  }

  if (book.error)
    return (
      <p role="alert">
        {book.error}
        <button onClick={() => setBook(initial())}>重试</button>
      </p>
    );
  return (
    <div className="ledger">
      <div className="lb-ticket">
        <div className="lb-total">
          <header>
            <button
              disabled={month === "1900-01"}
              aria-label="上个月"
              onClick={() => setMonth(shiftMonth(month, -1))}
            >
              <ChevronLeft />
            </button>
            <input
              type="month"
              aria-label="账单月份"
              min="1900-01"
              max={current}
              value={month}
              onChange={(e) => {
                if (
                  e.target.validity.valid &&
                  /^\d{4}-\d\d$/.test(e.target.value)
                )
                  setMonth(e.target.value);
              }}
            />
            <button
              disabled={month >= current}
              aria-label="下个月"
              onClick={() => setMonth(shiftMonth(month, 1))}
            >
              <ChevronRight />
            </button>
          </header>
          <div>月支出</div>
          <strong className={summary.expense.length > 10 ? "lb-long" : ""}>
            <span>¥</span>
            {summary.expense}
          </strong>
          <div
            className={
              summary.income.length >= 10 || summary.balance.length >= 11
                ? "lb-summary lb-wide"
                : "lb-summary"
            }
          >
            <div>
              收入<b>+{summary.income}</b>
            </div>
            <div>
              结余<b>{summary.balance}</b>
            </div>
          </div>
        </div>
        <div className="lb-input">
          {mode === "voice" ? (
            <>
              <div className={"lb-sound" + (recording ? " live" : "")}>
                <Wave />
                <button
                  className="lb-mic"
                  aria-label={recording ? "完成记账" : "开始语音记账"}
                  disabled={busy && !recording}
                  onClick={() => {
                    if (recording) return speech.finish();
                    if (!code) return setDialog("access");
                    void speech.run();
                  }}
                >
                  {recording ? (
                    <Square fill="currentColor" />
                  ) : (
                    <Mic size={30} />
                  )}
                </button>
                <Wave />
              </div>
              <strong aria-live="polite">
                {recording
                  ? "完成记账 · " + speech.seconds + " / 60 秒"
                  : speech.status || "说一笔"}
              </strong>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!code) return setDialog("access");
                void speech.run(speech.text);
              }}
            >
              <label>
                一句话记账
                <textarea
                  autoFocus
                  rows={2}
                  maxLength={500}
                  value={speech.text}
                  onChange={(e) => speech.setText(e.target.value)}
                  disabled={busy}
                  placeholder="早餐十块，牙膏六块，咖啡九块九"
                />
              </label>
              <button
                className="primary"
                disabled={busy || !speech.text.trim()}
              >
                <Send size={18} />
                {speech.status || "智能入账"}
              </button>
            </form>
          )}
          {busy ? (
            <button onClick={speech.cancel}>
              <X size={18} />
              取消
            </button>
          ) : (
            <div className="lb-modes">
              <button
                onClick={() => {
                  speech.cancel();
                  setMode(mode === "voice" ? "text" : "voice");
                }}
              >
                {mode === "voice" ? (
                  <>
                    <Keyboard size={19} />
                    文字记账
                  </>
                ) : (
                  <>
                    <Mic size={19} />
                    语音记账
                  </>
                )}
              </button>
              <button
                onClick={() => {
                  speech.cancel();
                  setDialog("new");
                }}
              >
                <Plus size={19} />
                手动记账
              </button>
            </div>
          )}
          {speech.error && <p role="alert">{speech.error}</p>}
          {speech.retry && (
            <div className="lb-modes">
              <button onClick={() => void speech.run(speech.retry)}>
                重试录音
              </button>
              <button onClick={speech.cancel}>丢弃录音</button>
            </div>
          )}
          {!busy && (
            <button
              className="lb-access"
              onClick={() => {
                if (!code) return setDialog("access");
                speech.cancel();
                setPersonalCode("");
              }}
            >
              <KeyRound size={15} />
              {code.startsWith("G-")
                ? "退出游客码"
                : code
                  ? "退出个人码"
                  : "连接访问码"}
            </button>
          )}
        </div>
      </div>
      <div className="lb-list">
        <header>
          <h2>
            收支明细 <small>{rows.length} 笔</small>
          </h2>
          {month !== current && (
            <button onClick={() => setMonth(current)}>本月</button>
          )}
          <button
            disabled={!all.length}
            onClick={() => exportMonth(all, month)}
            aria-label="导出整月 CSV"
            title="导出整月 CSV"
          >
            <Download size={19} />
          </button>
        </header>
        <div className="lb-search field-shell">
          <Search size={18} />
          <input
            type="search"
            placeholder="搜索名称、分类或金额"
            aria-label="搜索本月记录"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {notice && (
          <div role="status" className="lb-notice">
            {notice}
            {undo && (
              <button
                disabled={busy}
                onClick={() => {
                  try {
                    commit(undo.rows, "已撤销", undo.month, true);
                  } catch (e) {
                    setNotice((e as Error).message);
                  }
                }}
              >
                <Undo2 size={17} />
                撤销
              </button>
            )}
          </div>
        )}
        {rows.length ? (
          <Lines key={month + query} rows={rows} edit={setDialog} busy={busy} />
        ) : (
          <div className="lb-empty">
            <ReceiptText size={42} strokeWidth={1.5} />
            <h2>{query ? "没有匹配的记录" : "这个月还没有记录"}</h2>
            {query ? (
              <button onClick={() => setQuery("")}>清空搜索</button>
            ) : (
              <button
                disabled={busy}
                onClick={() => {
                  speech.cancel();
                  setDialog("new");
                }}
              >
                <Plus size={18} />
                记一笔
              </button>
            )}
          </div>
        )}
        <p className="lb-local">
          <LockKeyhole size={15} />
          账本仅保存在当前浏览器
        </p>
      </div>
      {dialog === "access" ? (
        <AccessDialog
          close={close}
          connect={(key) => {
            setPersonalCode(key);
            close();
          }}
        />
      ) : (
        dialog && (
          <EntryDialog
            close={close}
            entry={dialog === "new" ? undefined : dialog}
            save={(draft, id) => {
              commit(
                id
                  ? editEntry(entries, id, draft)
                  : applyActions(entries, [{ ...draft, op: "add" }]),
                id ? "已修改" : "已记 1 笔",
                monthOf(draft.date),
              );
            }}
            remove={(entry) =>
              commit(
                entries.filter((e) => e.id !== entry.id),
                "已删除 · " + entry.title,
              )
            }
          />
        )
      )}
    </div>
  );
}

function Wave() {
  return (
    <div className="lb-wave" aria-hidden="true">
      {[6, 12, 7, 22, 36, 14, 28, 48, 24, 16, 30, 10, 18].map((height, i) => (
        <i key={i} style={{ height, animationDelay: -i * 0.13 + "s" }} />
      ))}
    </div>
  );
}
