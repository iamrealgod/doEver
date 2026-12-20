import { useEffect, useState } from "react";
import { clocks, matches, restore, plan } from "@/utils/world";
import { copy } from "@/utils/output";
import "./time.css";
function load() {
  try {
    return restore(JSON.parse(localStorage.getItem("doever:cities") || "null"));
  } catch {
    return restore(null);
  }
}
export default function Time() {
  const [names, set] = useState(load),
    [now, tick] = useState(Date.now),
    [offset, move] = useState(0),
    [q, query] = useState(""),
    [message, say] = useState("");
  useEffect(() => {
    let timer: number;
    function refresh() {
      clearInterval(timer);
      if (!document.hidden) {
        tick(Date.now());
        timer = window.setInterval(() => tick(Date.now()), 10000);
      }
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  function change(next: string[]) {
    set(next);
    query("");
    say("");
    try {
      localStorage.setItem("doever:cities", JSON.stringify(next));
    } catch {
      say("无法保存城市，当前页面仍可使用");
    }
  }
  const rows = clocks(names, now + offset * 60000),
    options = matches(names, q);
  return (
    <div className="stack">
      <div className="line">
        <strong>
          {offset ? (offset > 0 ? "+" : "") + offset / 60 + " 小时" : "现在"} ·{" "}
          {rows.every((c) => c.work) ? "都在办公时段" : "未全部处于办公时段"}
        </strong>
        <div className="actions">
          <button
            onClick={() => {
              move(0);
              tick(Date.now());
              say("");
            }}
          >
            回到现在
          </button>
          <button className="primary" onClick={() => copy(plan(rows), say)}>
            复制时间方案
          </button>
        </div>
      </div>
      <div>
        <input
          type="range"
          aria-label="偏移分钟"
          min="-720"
          max="1440"
          step="15"
          value={offset}
          onChange={(e) => {
            move(+e.target.value);
            say("");
          }}
        />
        <div className="line">
          <small>−12 h</small>
          <p>办公时段为周一至五 09–18 时</p>
          <small>+24 h</small>
        </div>
      </div>
      <div className="world">
        {rows.map((c, i) => (
          <article
            key={c.name}
            style={{ background: c.sky, color: c.night ? "white" : "#101010" }}
          >
            <div className="line">
              <strong>{c.name}</strong>
              <small>{i ? c.diff : "基准"}</small>
            </div>
            <div className="clockface">{c.time}</div>
            <div>
              {c.date} · {c.utc}
            </div>
            <div className="daytrack">
              <div
                style={{
                  left: c.position + "%",
                  background: c.night ? "white" : "#ff5c00",
                }}
              />
            </div>
            <div className="line">
              <small>{c.zone.replace(/_/g, " ")}</small>
              {rows.length > 1 && (
                <button
                  aria-label={"移除" + c.name}
                  onClick={() => change(names.filter((n) => n !== c.name))}
                >
                  移除
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      <div className="actions">
        {names.length < 8 ? (
          <>
            <input
              className="city-search"
              type="search"
              placeholder="添加城市 · 中英文搜索"
              aria-label="搜索城市"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            {options.map((c) => (
              <button key={c.name} onClick={() => change([...names, c.name])}>
                + {c.name}
              </button>
            ))}
            {!options.length && "没有可添加的匹配城市"}
          </>
        ) : (
          "最多对照 8 座城市，请先移除一座。"
        )}
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
