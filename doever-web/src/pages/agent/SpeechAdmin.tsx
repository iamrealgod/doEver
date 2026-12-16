import { useEffect, useRef, useState } from "react";
import { Check, Copy, Pencil, RefreshCw } from "lucide-react";
import type { TtsAdminAccount } from "@/types";
import { agentRequest as api } from "@/utils/request";

const fields = [
  ["maxUses", "累计次数", 20],
  ["maxMinutes", "累计分钟", 60],
  ["maxMinutesPerTask", "单次最多分钟", 10],
] as const;
const path = "/admin/tts";

export default function SpeechAdmin({ token }: { token: string }) {
  const [accounts, setAccounts] = useState<TtsAdminAccount[]>(),
    [editing, setEditing] = useState<TtsAdminAccount>(),
    [busy, setBusy] = useState(true),
    [code, setCode] = useState(""),
    [message, setMessage] = useState(""),
    [copied, setCopied] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    api<TtsAdminAccount[]>(path, token)
      .then((items) => active && setAccounts(items))
      .catch((error: Error) => active && setMessage(error.message))
      .finally(() => active && setBusy(false));
    return () => {
      active = false;
    };
  }, [token]);

  async function refresh(saved = "") {
    setBusy(true);
    try {
      setAccounts(await api<TtsAdminAccount[]>(path, token));
      setMessage(saved);
    } catch (error) {
      setMessage(saved + " 访问码列表更新失败，" + (error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function save(form: HTMLFormElement) {
    const data = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      const issued = await api<string | null>(path, token, {
        id: editing?.id ?? "",
        name: data.get("name"),
        enabled: data.has("enabled"),
        ...Object.fromEntries(
          fields.map(([key]) => [key, Number(data.get(key))]),
        ),
      });
      setCode(issued ?? "");
      if (issued) requestAnimationFrame(() => copyButton.current?.focus());
      setCopied(false);
      setEditing(undefined);
      form.reset();
      await refresh(issued ? "" : "修改已保存。");
    } catch (error) {
      setMessage((error as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="speech-admin">
      <div className="row">
        <h1>语音访问码</h1>
        <button disabled={busy} onClick={() => void refresh()}>
          <RefreshCw size={16} /> 刷新用量
        </button>
      </div>
      <form
        key={editing?.id ?? ""}
        onSubmit={(event) => {
          event.preventDefault();
          void save(event.currentTarget);
        }}
      >
        <h2>{editing ? "编辑语音码" : "发放语音码"}</h2>
        <label>
          备注
          <input
            name="name"
            ref={nameField}
            required
            maxLength={60}
            pattern=".*\S.*"
            placeholder="例如，课程配音"
            defaultValue={editing?.name}
          />
        </label>
        {fields.map(([key, label, initial]) => (
          <label key={key}>
            {label}
            <input
              name={key}
              type="number"
              min={1}
              max={2147483647}
              step={1}
              required
              defaultValue={editing?.quota[key] ?? initial}
            />
          </label>
        ))}
        <div className="speech-actions">
          <label>
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={editing?.enabled ?? true}
            />
            启用语音码
          </label>
          {editing && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing(undefined)}
            >
              取消
            </button>
          )}
          <button className="solid" disabled={busy || !!code}>
            {editing ? "保存修改" : "生成语音码"}
          </button>
        </div>
      </form>
      {code && (
        <div className="receipt" role="status">
          <strong>语音码仅显示一次，请妥善保存</strong>
          <code>{code}</code>
          <button
            ref={copyButton}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code);
                setCopied(true);
              } catch {
                setMessage("复制失败，请手动复制语音码。");
              }
            }}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? "已复制" : "复制语音码"}
          </button>
          <button onClick={() => setCode("")}>关闭</button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      <h2>累计用量</h2>
      {busy && !accounts && <p role="status">正在加载…</p>}
      {accounts?.length === 0 && <p>尚未发放语音码</p>}
      {accounts?.map((item) => {
        const q = item.quota;
        const exhausted =
          q.usedUses >= q.maxUses || q.usedSeconds >= q.maxMinutes * 60;
        return (
          <div className="speech-usage" key={item.id}>
            <div>
              <b>{item.name}</b>
              <small>
                {item.id === "legacy" && "配置码 · "}
                {!item.enabled ? "已停用" : exhausted ? "已用完" : "使用中"}
              </small>
            </div>
            <div>
              <small>累计次数</small>
              {q.usedUses} / {q.maxUses}
            </div>
            <div>
              <small>累计分钟</small>
              {Number((q.usedSeconds / 60).toFixed(2))} / {q.maxMinutes}
            </div>
            <div>
              <small>单次最多</small>
              {q.maxMinutesPerTask} 分钟
            </div>
            <button
              disabled={busy || !!code}
              aria-label={"编辑 " + item.name}
              onClick={() => {
                setEditing(item);
                setMessage("");
                requestAnimationFrame(() => nameField.current?.focus());
              }}
            >
              <Pencil size={16} /> 编辑
            </button>
          </div>
        );
      })}
    </div>
  );
}
