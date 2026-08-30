import { useMemo, useState } from "react";
import { styles, modes, encode, paint } from "@/utils/qr";
import { download } from "@/utils/output";
export default function QR() {
  const [mode, select] = useState(0),
    [value, edit] = useState("DoEver · 天上地下，无所不能。"),
    [password, secret] = useState(""),
    [theme, pick] = useState(0),
    [error, warn] = useState("");
  const qr = useMemo(
    () => encode(mode, value, password),
    [mode, value, password],
  );
  const svg = qr.dots
    ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      qr.size +
      " " +
      qr.size +
      '" width="1200" height="1200" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="' +
      styles[theme][1] +
      '" d="' +
      qr.dots.map(([x, y]) => "M" + x + " " + y + "h1v1h-1z").join("") +
      '"/></svg>'
    : "";
  function png() {
    const c = document.createElement("canvas");
    c.width = c.height = 1200;
    const ctx = c.getContext("2d");
    if (!ctx) return warn("无法创建画布，请下载 SVG");
    paint(ctx, qr, styles[theme][1]);
    c.toBlob((b) =>
      b ? download(b, "DoEver.png") : warn("导出失败，请下载 SVG"),
    );
  }
  return (
    <div className="split">
      <div className="stack">
        <div className="actions">
          {modes.map((m, i) => (
            <button
              key={m}
              aria-pressed={i === mode}
              onClick={() => {
                if (mode !== i) {
                  select(i);
                  edit("");
                  secret("");
                }
              }}
            >
              {m}
            </button>
          ))}
        </div>
        <label>
          {["扫码内容", "网络名称", "电话号码"][mode]}
          <textarea
            rows={mode ? 2 : 5}
            value={value}
            maxLength={2000}
            placeholder={["输入文字或完整网址", "SSID", "含区号"][mode]}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        {mode === 1 && (
          <label>
            WPA / WPA2 密码（开放网络留空）
            <input
              type="password"
              maxLength={256}
              autoComplete="off"
              value={password}
              onChange={(e) => secret(e.target.value)}
            />
          </label>
        )}
        <div className="line">
          <p>仅在本机生成，扫码者可读取全部内容。</p>
          <button
            onClick={() => {
              edit("");
              secret("");
            }}
          >
            清空
          </button>
        </div>
        <div className="actions">
          {styles.map(([name, color], i) => (
            <button
              key={name}
              aria-pressed={theme === i}
              style={{
                borderBottom: "5px solid " + color,
                background: theme === i ? color : undefined,
              }}
              onClick={() => pick(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="actions">
          <button disabled={!svg} className="primary" onClick={png}>
            下载 PNG ↓
          </button>
          <button
            disabled={!svg}
            onClick={() =>
              download(new Blob([svg], { type: "image/svg+xml" }), "DoEver.svg")
            }
          >
            下载 SVG ↓
          </button>
        </div>
        <p role="status">{error || qr.error}</p>
      </div>
      <div
        style={{
          background: styles[theme][2],
          borderRadius: 24,
          padding: "8%",
          display: "grid",
          gap: 28,
        }}
      >
        <div className="line">
          <strong>DoEver.</strong>
          <small>QR / 0{theme + 1}</small>
        </div>
        {svg ? (
          <img
            alt="二维码预览"
            style={{ width: "78%", margin: "auto" }}
            src={"data:image/svg+xml," + encodeURIComponent(svg)}
          />
        ) : (
          <div style={{ paddingBlock: "20%", textAlign: "center" }}>
            {qr.error}
          </div>
        )}
        <small>1200 × 1200 / Q / {qr.bytes || 0} B</small>
      </div>
    </div>
  );
}
