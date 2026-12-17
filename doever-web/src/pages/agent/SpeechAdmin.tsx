import { useEffect, useRef, useState } from "react";
import { Link2, Pencil, RefreshCw } from "lucide-react";
import type { TtsAdmin, TtsAdminAccount } from "@/types";
import { agentRequest as api } from "@/utils/request";

const fields = [
  ["maxUses", "累计次数"],
  ["maxMinutes", "累计分钟"],
  ["maxMinutesPerTask", "单次最多分钟"],
] as const;
const path = "/admin/tts";

function Identity({ account }: { account: TtsAdminAccount }) {
  return (
    <span className="account-id">
      <b>{account.name}</b>
      <small>{account.id}</small>
    </span>
  );
}

export default function SpeechAdmin({ token }: { token: string }) {
  const [data, setData] = useState<TtsAdmin>(),
    [editing, setEditing] = useState<TtsAdminAccount>(),
    [source, setSource] = useState<TtsAdminAccount>(),
    [target, setTarget] = useState<TtsAdminAccount>(),
    [busy, setBusy] = useState(true),
    [message, setMessage] = useState(""),
    [failure, setFailure] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const available = data?.accounts.filter((a) => a.canLink) ?? [];

  useEffect(() => {
    let active = true;
    api<TtsAdmin>(path, token)
      .then((items) => active && setData(items))
      .catch((error: Error) => active && setMessage(error.message))
      .finally(() => active && setBusy(false));
    return () => {
      active = false;
    };
  }, [token]);

  async function refresh(saved = "") {
    setBusy(true);
    setEditing(undefined);
    try {
      setData(await api<TtsAdmin>(path, token));
      setMessage(saved);
    } catch (error) {
      setData(undefined);
      setMessage(saved + " 更新失败，请刷新。" + (error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save(form: HTMLFormElement) {
    const values = new FormData(form);
    setBusy(true);
    setFailure("");
    try {
      if (source && target) {
        await api<null>(path + "/link", token, {
          id: target.id,
          legacyId: source.id,
        });
        dialog.current?.close();
        await refresh("已关联旧语音记录和用量。");
      } else if (editing) {
        await api<null>(path, token, {
          id: editing.id,
          ...Object.fromEntries(
            fields.map(([key]) => [key, Number(values.get(key))]),
          ),
        });
        await refresh("额度已保存。");
      }
    } catch (error) {
      setFailure((error as Error).message);
      setBusy(false);
    }
  }

  function usage(item: TtsAdminAccount, legacy: boolean) {
    const q = item.quota;
    const exhausted =
      q.usedUses >= q.maxUses || q.usedSeconds >= q.maxMinutes * 60;
    return (
      <div className="speech-usage" key={item.id}>
        <div>
          <Identity account={item} />
          {!legacy && exhausted && <small>已用完</small>}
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
          disabled={busy || (legacy && !available.length)}
          aria-label={(legacy ? "关联 " : "编辑 ") + item.name + " " + item.id}
          onClick={() => {
            setMessage("");
            setFailure("");
            if (legacy) {
              setEditing(undefined);
              setSource(item);
              setTarget(undefined);
              dialog.current?.showModal();
            } else {
              setEditing(item);
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLInputElement>(
                    ".speech-admin [name=maxUses]",
                  )
                  ?.focus(),
              );
            }
          }}
        >
          {legacy ? (
            <>
              <Link2 size={16} />
              关联
            </>
          ) : (
            <>
              <Pencil size={16} />
              编辑
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="speech-admin">
      <div className="row">
        <h1>朗读额度</h1>
        <button disabled={busy} onClick={() => void refresh()}>
          <RefreshCw size={16} />
          刷新用量
        </button>
      </div>
      {editing && (
        <form
          key={editing.id}
          onSubmit={(event) => {
            event.preventDefault();
            void save(event.currentTarget);
          }}
        >
          <h2>
            修改额度 · <Identity account={editing} />
          </h2>
          {fields.map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                name={key}
                type="number"
                required
                min={1}
                max={2147483647}
                step={1}
                defaultValue={editing.quota[key]}
              />
            </label>
          ))}
          {failure && <p role="alert">{failure}</p>}
          <div className="speech-actions">
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing(undefined)}
            >
              取消
            </button>
            <button className="solid" disabled={busy}>
              保存额度
            </button>
          </div>
        </form>
      )}
      {message && <p role="status">{message}</p>}
      {busy && !data && <p role="status">正在加载…</p>}
      {data && (
        <>
          {!data.accounts.length && <p>尚未发放个人码</p>}
          {data.accounts.map((item) => usage(item, false))}
          {data.legacy.length > 0 && (
            <>
              <h2>待关联的旧语音账号</h2>
              <p>
                旧语音码已失效。关联后，个人账号将获得该账号的历史记录、额度和已用量。
              </p>
              {!available.length && (
                <p role="status">
                  暂时没有可关联的个人账号。目标账号须未关联、无历史记录和用量，且额度为默认值。
                </p>
              )}
              {data.legacy.map((item) => usage(item, true))}
            </>
          )}
        </>
      )}
      <dialog
        ref={dialog}
        aria-label="关联旧语音账号"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          setSource(undefined);
          setTarget(undefined);
        }}
      >
        {source && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (target) void save(e.currentTarget);
            }}
          >
            <header>
              <h2>关联旧语音账号</h2>
              <button
                type="button"
                autoFocus
                disabled={busy}
                onClick={() => dialog.current?.close()}
              >
                取消
              </button>
            </header>
            <div>
              旧语音账号 <Identity account={source} />
            </div>
            <fieldset disabled={busy}>
              <legend>接收记录的个人账号</legend>
              {available.map((account) => (
                <label key={account.id}>
                  <input
                    type="radio"
                    name="target"
                    value={account.id}
                    checked={target?.id === account.id}
                    onChange={() => {
                      setTarget(account);
                      setFailure("");
                    }}
                  />
                  <Identity account={account} />
                </label>
              ))}
            </fieldset>
            {target && (
              <div key={target.id}>
                <p>
                  以下账号将获得旧账号的全部语音历史、额度和已用量。此操作不可撤销。
                </p>
                <Identity account={target} />
                <label>
                  <input type="checkbox" required disabled={busy} />
                  我已核对双方账号 ID，确认属于同一人
                </label>
              </div>
            )}
            {failure && <p role="alert">{failure}</p>}
            <button className="solid" disabled={!target || busy}>
              {busy ? "关联中…" : "确认关联"}
            </button>
          </form>
        )}
      </dialog>
    </div>
  );
}
