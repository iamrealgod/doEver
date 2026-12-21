import { useState } from "react";
import { AudioLines, Copy, Users } from "lucide-react";
import { Link } from "react-router-dom";
import type { AgentAccount, AgentAdmin, AgentCustom, AgentKind } from "@/types";
import { agentRequest as api } from "@/utils/request";
import { kinds } from "./data";
import SpeechAdmin from "./SpeechAdmin";
import "./agent.css";
import "./motion.css";
import "./admin.css";

const blank: AgentAccount = {
  id: "",
  name: "",
  enabled: true,
  expires: null,
  models: [],
  chat: 20,
  image: 2,
  video: 0,
};
const custom: AgentCustom = {
  id: "",
  name: "",
  model: "",
  url: "",
  secret: "",
  enabled: true,
};
export default function Admin() {
  const [token, setToken] = useState(""),
    [data, setData] = useState<AgentAdmin>(),
    [account, setAccount] = useState(blank),
    [model, setModel] = useState(custom),
    [speech, setSpeech] = useState(false),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false),
    [code, setCode] = useState("");
  async function run(path: string, body: unknown) {
    setBusy(true);
    setMsg("");
    try {
      const result = await api<string>("/admin/" + path, token, body);
      if (path === "logout") {
        location.reload();
        return;
      }
      const key = path === "login" ? result : token;
      if (path === "account") {
        setCode(result);
        setAccount(blank);
      }
      if (path === "model") setModel(custom);
      if (path === "guest") {
        setData(
          (current) =>
            current && { ...current, guestEnabled: !current.guestEnabled },
        );
      } else {
        setToken(key);
        setData(await api<AgentAdmin>("/admin", key));
      }
      if (path !== "login") setMsg("已保存");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="agent management">
      <header>
        <Link to="/agent/">← 创作助手</Link>
        <strong>DoEver. / 管理</strong>
        {data && <button onClick={() => run("logout", {})}>退出</button>}
      </header>
      {data && (
        <nav className="admin-tabs" aria-label="管理范围">
          <button
            aria-pressed={!speech}
            onClick={() => setSpeech(false)}
            disabled={busy}
          >
            <Users size={18} /> 个人码与模型
          </button>
          <button
            aria-pressed={speech}
            disabled={busy}
            onClick={() => {
              setSpeech(true);
              setMsg("");
            }}
          >
            <AudioLines size={18} /> 语音额度
          </button>
        </nav>
      )}
      {msg && <p role="alert">{msg}</p>}
      {code && (
        <div className="receipt">
          个人码仅显示一次，请妥善保存 <code>{code}</code>{" "}
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code);
                setMsg("已复制个人码");
              } catch {
                setMsg("复制失败，请手动复制个人码。");
              }
            }}
          >
            <Copy size={16} /> 复制
          </button>
          <button onClick={() => setCode("")}>关闭</button>
        </div>
      )}
      {!data ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run("login", {
              password: new FormData(e.currentTarget).get("password"),
            });
          }}
        >
          <h1>管理员登录</h1>
          <input
            type="password"
            name="password"
            placeholder="独立管理员密码"
            required
          />
          <button className="solid" disabled={busy}>
            登录
          </button>
        </form>
      ) : speech ? (
        <SpeechAdmin token={token} />
      ) : (
        <>
          <h1>个人码与今日用量</h1>
          <p>
            创作助手、文字转语音和记账本共用个人码。启用状态和有效期对三者同时生效。
          </p>
          <section className="admin-guest">
            <div>
              <b>每日游客码</b>
              <small>全部模型 · 每日共享 20 次对话、5 次图片、0 次视频</small>
              <small>云端朗读共 5 次、10 分钟，单次最多 1 分钟</small>
              <small>转写、识图、智能记账各 20 次，分别计数</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="展示每日游客码"
              aria-checked={!!data.guestEnabled}
              aria-describedby="guest-conditions"
              disabled={busy}
              onClick={() => run("guest", { enabled: !data.guestEnabled })}
            >
              {data.guestEnabled ? "已展示" : "已关闭"}
              <span />
            </button>
            <small id="guest-conditions">
              开启后立即生成并展示，北京时间每日零点换码。关闭即停用，当天重新开启不重置额度。
            </small>
          </section>
          <section>
            {data.accounts.map((a) => (
              <button
                key={a.id}
                className="account-line"
                onClick={() => setAccount(a)}
              >
                <span>
                  <b>{a.name}</b>
                  <small>{a.id}</small>
                </span>
                <span>
                  {a.enabled ? (a.expires ?? "长期有效") : "已停用"} ·{" "}
                  {Object.entries(kinds)
                    .map(
                      ([k, n]) =>
                        n +
                        " " +
                        (a.usage?.[k] ?? 0) +
                        "/" +
                        (a.unlimited ? "∞" : a[k as AgentKind]),
                    )
                    .join(" ")}
                </span>
                编辑
              </button>
            ))}
            {!data.accounts.length && "尚未发放个人码"}
          </section>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("account", account);
            }}
          >
            <h2>{account.id ? "编辑个人码" : "发放个人码"}</h2>
            {account.id && <p>账号 ID {account.id}</p>}
            <label>
              备注
              <input
                required
                maxLength={60}
                value={account.name}
                onChange={(e) =>
                  setAccount({ ...account, name: e.target.value })
                }
              />
            </label>
            <label>
              有效期至
              <input
                type="date"
                value={account.expires ?? ""}
                onChange={(e) =>
                  setAccount({ ...account, expires: e.target.value || null })
                }
              />
            </label>
            {Object.entries(kinds).map(([k, n]) => (
              <label key={k}>
                每日{n}
                <input
                  required
                  min="0"
                  type="number"
                  value={account[k as AgentKind]}
                  onChange={(e) =>
                    setAccount({ ...account, [k]: Number(e.target.value) })
                  }
                />
              </label>
            ))}
            <fieldset>
              <legend>创作助手授权模型（选填）</legend>
              {data.models.map((m) => (
                <label key={m.id}>
                  <input
                    type="checkbox"
                    checked={account.models.includes(m.id)}
                    onChange={(e) =>
                      setAccount({
                        ...account,
                        models: e.target.checked
                          ? [...account.models, m.id]
                          : account.models.filter((x) => x !== m.id),
                      })
                    }
                  />
                  {m.name} · {kinds[m.kind]}
                  {!m.ready && "（未启用）"}
                </label>
              ))}
            </fieldset>
            <label>
              <input
                type="checkbox"
                checked={account.enabled}
                onChange={(e) =>
                  setAccount({ ...account, enabled: e.target.checked })
                }
              />
              启用个人码
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!account.unlimited}
                onChange={(e) =>
                  setAccount({ ...account, unlimited: e.target.checked })
                }
              />
              创作助手不限额（仅一个站主）
            </label>
            <button className="solid" disabled={busy || !!code}>
              {account.id ? "保存修改" : "生成个人码"}
            </button>
            <button type="button" onClick={() => setAccount(blank)}>
              重置
            </button>
          </form>
          <h2>自定义对话模型</h2>
          {data.custom.map((m) => (
            <button key={m.id} onClick={() => setModel({ ...m, secret: "" })}>
              {m.name} · {m.enabled ? "启用" : "停用"} 编辑
            </button>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("model", model);
            }}
          >
            <p>
              仅支持已加入服务端允许列表的 HTTPS 地址，接口需兼容 Chat
              Completions。
            </p>
            {(["name", "url", "model", "secret"] as const).map((k, i) => (
              <label key={k}>
                {["显示名称", "接口根地址（含 /v1）", "模型标识", "API Key"][i]}
                <input
                  type={
                    k === "secret" ? "password" : k === "url" ? "url" : "text"
                  }
                  required={k !== "secret" || !model.id}
                  placeholder={
                    k === "secret" && model.id ? "留空保留原密钥" : ""
                  }
                  value={model[k]}
                  onChange={(e) => setModel({ ...model, [k]: e.target.value })}
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={model.enabled}
                onChange={(e) =>
                  setModel({ ...model, enabled: e.target.checked })
                }
              />
              启用
            </label>
            <button className="solid" disabled={busy}>
              保存模型
            </button>
            <button type="button" onClick={() => setModel(custom)}>
              重置
            </button>
          </form>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("retention", data.retention);
            }}
          >
            <h2>作品保留天数</h2>
            {(["image", "video"] as const).map((k) => (
              <label key={k}>
                {kinds[k]}
                <input
                  required
                  type="number"
                  min="1"
                  max="3650"
                  value={data.retention[k]}
                  onChange={(e) =>
                    setData({
                      ...data,
                      retention: {
                        ...data.retention,
                        [k]: Number(e.target.value),
                      },
                    })
                  }
                />
              </label>
            ))}
            <button className="solid" disabled={busy}>
              保存期限
            </button>
            <p>调整会作用于全部已有作品，缩短期限可能触发永久清理。</p>
          </form>
        </>
      )}
    </main>
  );
}
