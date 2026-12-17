import { useEffect, useMemo, useRef, useState } from "react";
import Taro, { useDidHide, useDidShow } from "@tarojs/taro";
import {
  Button,
  Image,
  Input,
  Picker,
  Text,
  Textarea,
  View,
} from "@tarojs/components";
import ToolSelect from "../../components/ToolSelect";
import PersonalAccess from "../../components/PersonalAccess";
import { useRecording } from "../../hooks/useRecording";
import { usePersonalAccess } from "../../hooks/usePersonalAccess";
import { useToolShare } from "../../hooks/useToolShare";
import arrow from "../../icons/chevron-right.png";
import search from "../../icons/search.png";
import {
  applyActions,
  categories,
  editEntry,
  ledgerKey,
  monthEntries,
  readBook,
  shiftMonth,
  today,
  totals,
  type Draft,
  type Entry,
  type LedgerReply,
} from "../../utils/ledger";
import { request, RequestError } from "../../utils/request";
import { clock } from "../../utils/speech";
import { code } from "../../utils/access";
import "./index.css";

const options = categories.map((value) => ({ label: value, value }));
const wave = [5, 13, 9, 22, 14, 24, 9, 15, 6];

function Receipt({
  month,
  entries,
  choose,
}: {
  month: string;
  entries: Entry[];
  choose: (value: string) => void;
}) {
  const { expense, income, balance } = useMemo(
    () => totals(entries),
    [entries],
  );
  const current = today().slice(0, 7);
  return (
    <View className="slip">
      <View className="row slip-month">
        <Button
          className="book-btn"
          hoverClass="de-pressed"
          ariaLabel="上个月"
          disabled={month <= "1900-01"}
          onClick={() => choose(shiftMonth(month, -1))}
        >
          <Image className="slip-arrow back" src={arrow} />
        </Button>
        <Picker
          mode="date"
          fields="month"
          value={month}
          start="1900-01"
          end={current}
          onChange={(e) => choose(e.detail.value)}
        >
          <View className="slip-label">{month.replace("-", " 年 ")} 月</View>
        </Picker>
        <Button
          className="book-btn"
          hoverClass="de-pressed"
          ariaLabel="下个月"
          disabled={month >= current}
          onClick={() => choose(shiftMonth(month, 1))}
        >
          <Image className="slip-arrow" src={arrow} />
        </Button>
      </View>
      <View className="row">
        <Text>月支出（元）</Text>
        <Text>{entries.length} 笔</Text>
      </View>
      <View className={"slip-total" + (expense.length > 10 ? " compact" : "")}>
        {expense}
      </View>
      <View className="slip-split">
        <View>
          收入<Text className="slip-income">{income}</Text>
        </View>
        <View>
          结余<Text>{balance}</Text>
        </View>
      </View>
    </View>
  );
}

function Editor({
  draft,
  onSave,
  onCancel,
  onDelete,
}: {
  draft: Draft | Entry;
  onSave: (value: Draft, id?: string) => void;
  onCancel: () => void;
  onDelete: (id: string) => void;
}) {
  const [value, set] = useState<Draft>(draft);
  const [id, select] = useState("id" in draft ? draft.id : undefined);
  const [error, warn] = useState("");
  const [field, focus] = useState("");
  const update = (change: Partial<Draft>) => {
    set({ ...value, ...change });
    warn("");
    focus("");
  };
  function save() {
    try {
      onSave(value, id);
    } catch (e) {
      focus(!value.title.trim() ? "title" : "amount");
      warn((e as Error).message);
    }
  }
  async function remove() {
    if (!id) return;
    const res = await Taro.showModal({
      title: "删除这笔记录？",
      content: draft.title + " · " + draft.amount + " 元，将从本机账本移除。",
      confirmText: "删除",
      confirmColor: "#b4232a",
    });
    if (res.confirm) {
      try {
        onDelete(id);
      } catch (e) {
        warn((e as Error).message);
      }
    }
  }
  return (
    <View className="book-editor">
      <View className="row">
        <View className="strong">{id ? "编辑记录" : "手动记一笔"}</View>
        <Button className="book-btn" hoverClass="de-pressed" onClick={onCancel}>
          取消
        </Button>
      </View>
      <View className="grid">
        {(["expense", "income"] as const).map((kind) => (
          <Button
            key={kind}
            className={"book-btn" + (kind === value.kind ? " chosen" : "")}
            hoverClass="de-pressed"
            onClick={() => {
              if (kind !== value.kind)
                update({ kind, category: kind === "income" ? "工资" : "餐饮" });
            }}
          >
            {kind === "income" ? "收入" : "支出"}
          </Button>
        ))}
      </View>
      <View className="book-label">名称</View>
      <Input
        className="book-input"
        focus={field === "title"}
        value={value.title}
        maxlength={16}
        placeholder="如 早餐"
        onInput={(e) => update({ title: e.detail.value })}
      />
      <View className="book-label">金额（元）</View>
      <Input
        className="book-input"
        focus={field === "amount"}
        type="digit"
        value={value.amount}
        maxlength={16}
        placeholder="0.00"
        onInput={(e) => update({ amount: e.detail.value })}
      />
      <View className="book-fields">
        <View>
          <View className="book-label">分类</View>
          <ToolSelect
            label="收支分类"
            value={value.category}
            options={options}
            onChange={(category) => update({ category })}
          />
        </View>
        <View>
          <View className="book-label">日期</View>
          <Picker
            mode="date"
            value={value.date}
            start="1900-01-01"
            end={today()}
            onChange={(e) => update({ date: e.detail.value })}
          >
            <View className="book-input">{value.date}</View>
          </Picker>
        </View>
      </View>
      {error && <View className="book-error">{error}</View>}
      <Button className="book-btn dark" hoverClass="de-pressed" onClick={save}>
        {id ? "保存修改" : "保存记录"}
      </Button>
      {id && (
        <View className="row">
          <Button
            className="book-btn"
            hoverClass="de-pressed"
            onClick={() => {
              select(undefined);
              update({ date: today() });
            }}
          >
            再记一笔
          </Button>
          <Button
            className="book-btn danger"
            hoverClass="de-pressed"
            onClick={remove}
          >
            删除记录
          </Button>
        </View>
      )}
    </View>
  );
}

function readAudio(filePath: string) {
  return new Promise<string>((resolve, reject) =>
    Taro.getFileSystemManager().readFile({
      filePath,
      encoding: "base64",
      success: ({ data }) => resolve(String(data)),
      fail: () => reject(Error("录音已失效，请重新录制")),
    }),
  );
}

function loadBook() {
  return readBook(Taro.getStorageSync(ledgerKey) || null);
}

export default function Ledger() {
  useToolShare("ledger");
  const recording = useRecording(60000);
  const access = usePersonalAccess("manual");
  const [needsCode, askCode] = useState(false);
  const [month, choose] = useState(today().slice(0, 7));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [unavailable, block] = useState(false);
  const [undo, setUndo] = useState<{
    before: Entry[];
    month: string;
    label: string;
  }>();
  const [limit, show] = useState(50);
  const [query, find] = useState("");
  const [editing, edit] = useState<Draft | Entry>();
  const [typing, type] = useState(false);
  const [text, write] = useState("");
  const [error, warn] = useState("");
  const [busy, progress] = useState("");
  const revision = useRef(0);
  const intent = useRef<"submit" | "discard" | "hold">("hold");
  const active = recording.state !== "idle";
  const locked = !!busy || active;
  const rows = useMemo(() => monthEntries(entries, month), [entries, month]);
  const visible = useMemo(
    () => (query.trim() ? monthEntries(rows, month, query) : rows),
    [rows, month, query],
  );

  function refresh() {
    try {
      const stored = loadBook();
      if (JSON.stringify(stored) !== JSON.stringify(entries)) {
        setEntries(stored);
        setUndo(undefined);
      }
      block(false);
    } catch {
      block(true);
    }
  }
  useDidShow(refresh);
  useDidHide(() => {
    if (active) intent.current = "discard";
    revision.current++;
    progress("");
  });
  useEffect(
    () => () => {
      revision.current++;
    },
    [],
  );

  function save(next: Entry[], label: string, date?: string) {
    try {
      Taro.setStorageSync(ledgerKey, JSON.stringify(next));
    } catch {
      throw Error("本机存储空间不足，未保存。请清理空间后重试");
    }
    setUndo(label ? { label, before: entries, month } : undefined);
    setEntries(next);
    if (date) choose(date.slice(0, 7));
    edit(undefined);
    show(50);
    find("");
    warn("");
    void Taro.pageScrollTo({ scrollTop: 0, duration: 0 });
  }
  function open(value: Draft | Entry) {
    edit(value);
    warn("");
    askCode(false);
    void Taro.pageScrollTo({ scrollTop: 0, duration: 0 });
  }
  function authorized() {
    if (code()) return true;
    askCode(true);
    return false;
  }
  async function parse(filePath?: string) {
    if (locked || !authorized()) return;
    warn("");
    const ticket = ++revision.current;
    const header = { "X-TTS-Code": code() };
    progress(filePath ? "正在转写" : "正在识别收支");
    try {
      let input = text.trim();
      if (filePath) {
        const audio = await readAudio(filePath);
        if (ticket !== revision.current) return;
        const response = await request<string>({
          url: "/tts/transcribe",
          method: "POST",
          header,
          data: { audio },
          silent: true,
          timeout: 150000,
        });
        if (ticket !== revision.current) return;
        input = response.data?.trim() || "";
        if (!input) throw Error("没听清，请重新录制");
        if (input.length > 500) throw Error("录音内容过长，请分开录制");
        progress("正在识别收支");
      }
      const { data } = await request<LedgerReply>({
        url: "/ledger/parse",
        method: "POST",
        header,
        data: { text: input, today: today() },
        silent: true,
        timeout: 90000,
      });
      if (ticket !== revision.current) return;
      const actions = data?.actions ?? [];
      const next = applyActions(entries, actions);
      const count = next.length - entries.length;
      save(
        next,
        count ? "已入账 " + count + " 笔" : "已修改上一笔",
        next[0].date,
      );
      if (filePath) recording.clear();
      else {
        type(false);
        write("");
      }
    } catch (e) {
      if (ticket !== revision.current) return;
      if (e instanceof RequestError && e.response?.code === 12001) {
        askCode(true);
        warn("");
        return;
      }
      warn((e as Error).message);
    } finally {
      if (ticket === revision.current) progress("");
    }
  }

  // 微信切后台、录音到时也会触发 onStop，仅主动完成的录音可自动上传。
  useEffect(() => {
    if (active || !recording.file) return;
    const action = intent.current;
    intent.current = "hold";
    if (action === "discard") recording.clear();
    if (action === "submit") void parse(recording.file.path);
  }, [recording.file, active]);
  if (unavailable)
    return (
      <View className="book">
        <View className="book-error">
          暂时无法读取账本。原数据已保留，请检查本机日期和可用空间。
        </View>
        <Button
          className="book-btn dark"
          hoverClass="de-pressed"
          onClick={refresh}
        >
          重新读取
        </Button>
      </View>
    );
  if (editing)
    return (
      <View className="book">
        <Editor
          draft={editing}
          onCancel={() => edit(undefined)}
          onSave={(draft, id) =>
            save(
              id
                ? editEntry(entries, id, draft)
                : applyActions(entries, [{ ...draft, op: "add" }]),
              id ? "已保存修改" : "已入账 1 笔",
              draft.date,
            )
          }
          onDelete={(id) =>
            save(
              entries.filter((e) => e.id !== id),
              "已删除 1 笔",
            )
          }
        />
      </View>
    );
  const held = recording.file;
  const canStop =
    recording.state === "recording" || recording.state === "paused";
  return (
    <View className="book">
      <Receipt
        entries={rows}
        month={month}
        choose={(next) => {
          choose(next);
          show(50);
        }}
      />
      <View className="book-compose">
        {busy ? (
          <View className="row">
            <Button className="book-btn dark grow" loading disabled>
              {busy}…
            </Button>
            <Button
              className="book-btn"
              hoverClass="de-pressed"
              onClick={() => {
                revision.current++;
                progress("");
              }}
            >
              取消
            </Button>
          </View>
        ) : active || held ? (
          <View className="row">
            <Button
              className="book-btn dark grow"
              hoverClass="de-pressed"
              disabled={active && !canStop}
              onClick={() => {
                if (held) void parse(held.path);
                else {
                  intent.current = "submit";
                  recording.stop();
                }
              }}
            >
              {active ? <View className="book-stop" /> : null}
              {clock(active ? recording.seconds : held?.seconds || 0)}
              {held ? " 录音入账" : canStop ? " 完成记账" : " 准备中"}
            </Button>
            <Button
              className="book-btn"
              hoverClass="de-pressed"
              disabled={active && !canStop}
              onClick={() => {
                intent.current = "discard";
                if (active) recording.stop();
                else recording.clear();
                warn("");
              }}
            >
              取消
            </Button>
          </View>
        ) : typing ? (
          <View>
            <View className="book-label">说法或收支明细</View>
            <Textarea
              className="book-input book-text"
              placeholder="早餐 10，牙膏 6，咖啡 9.9"
              maxlength={500}
              value={text}
              onInput={(e) => write(e.detail.value)}
            />
            <View className="row">
              <Button
                className="book-btn dark grow"
                hoverClass="de-pressed"
                disabled={!text.trim()}
                onClick={() => void parse()}
              >
                识别并记账
              </Button>
              <Button
                className="book-btn"
                hoverClass="de-pressed"
                onClick={() => {
                  type(false);
                  warn("");
                  askCode(false);
                }}
              >
                取消
              </Button>
            </View>
          </View>
        ) : (
          <>
            <Button
              className="book-btn dark talk"
              hoverClass="de-pressed"
              onClick={() => {
                if (!authorized()) return;
                warn("");
                askCode(false);
                intent.current = "hold";
                void recording.start();
              }}
            >
              <View className="book-wave">
                {wave.map((height, i) => (
                  <View key={i} style={{ height: height + "px" }} />
                ))}
              </View>
              语音记账
            </Button>
            <View className="grid">
              <Button
                className="book-btn"
                hoverClass="de-pressed"
                onClick={() => {
                  warn("");
                  type(true);
                }}
              >
                文字记账
              </Button>
              <Button
                className="book-btn"
                hoverClass="de-pressed"
                onClick={() =>
                  open({
                    title: "",
                    amount: "",
                    kind: "expense",
                    category: "餐饮",
                    date: today(),
                  })
                }
              >
                手动记账
              </Button>
            </View>
          </>
        )}
        {error && <View className="book-error">{error}</View>}
        {needsCode && !code() && (
          <PersonalAccess access={access} onExit={access.disconnect} />
        )}
        <View className="book-privacy">
          {active
            ? "最长 60 秒，完成后上传识别并自动记账"
            : "语音和文字交由云端识别，手记与账本仅存本机"}
        </View>
      </View>
      {undo && (
        <View className="row book-saved">
          <Text>{undo.label}</Text>
          <Button
            className="book-btn"
            disabled={locked}
            hoverClass="de-pressed"
            onClick={() => {
              try {
                save(undo.before, "", undo.month);
              } catch (e) {
                warn((e as Error).message);
              }
            }}
          >
            撤销
          </Button>
        </View>
      )}
      <View className="row book-search">
        <Image src={search} />
        <Input
          className="grow"
          ariaLabel="搜索当月流水"
          value={query}
          maxlength={32}
          placeholder="搜本月名称、分类或金额"
          onInput={(e) => {
            find(e.detail.value);
            show(50);
          }}
        />
        {query && (
          <Button
            className="book-btn"
            hoverClass="de-pressed"
            onClick={() => find("")}
          >
            清空
          </Button>
        )}
      </View>
      {!visible.length && (
        <View className="book-empty">
          {query.trim()
            ? "没找到相关记录"
            : month === today().slice(0, 7)
              ? "本月还没有流水"
              : "这个月还没有流水"}
          {month !== today().slice(0, 7) && (
            <Button
              className="book-btn"
              hoverClass="de-pressed"
              onClick={() => {
                choose(today().slice(0, 7));
                find("");
              }}
            >
              回到本月
            </Button>
          )}
        </View>
      )}
      {visible.slice(0, limit).map((entry, index) => (
        <View key={entry.id}>
          {visible[index - 1]?.date !== entry.date && (
            <View className="book-day">
              {entry.date === today()
                ? "今天"
                : entry.date.slice(5).replace("-", " 月 ") + " 日"}
            </View>
          )}
          <Button
            hoverClass="de-pressed"
            className="book-btn book-line"
            disabled={locked}
            onClick={() => open(entry)}
          >
            <Text className="book-cat">{entry.category}</Text>
            <Text className="grow">{entry.title}</Text>
            <Text className={entry.kind === "income" ? "slip-income" : ""}>
              {entry.kind === "income" ? "+" : "−"}
              {entry.amount}
            </Text>
            <Image src={arrow} />
          </Button>
        </View>
      ))}
      {visible.length > limit && (
        <Button
          className="book-btn"
          hoverClass="de-pressed"
          onClick={() => show(limit + 50)}
        >
          查看更多
        </Button>
      )}
    </View>
  );
}
