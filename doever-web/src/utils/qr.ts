import qrcode from "qrcode-generator";
export const styles = [
  ["墨黑", "#101010", "#ffcf54"],
  ["松林", "#104437", "#b9debe"],
  ["朱砂", "#832411", "#ffc2a6"],
  ["深海", "#12315a", "#bfdef5"],
];
export const modes = ["文本 / 网址", "WiFi", "电话"];
export function encode(mode: number, value: string, password: string) {
  if (!value.trim()) return { error: "请先输入内容" };
  if (mode === 2 && !/^\+?\d[\d -]{2,23}$/.test(value))
    return { error: "请输入正确的电话号码" };
  const escape = (s: string) => s.replace(/[\\;,:"]/g, "\\$&");
  const content =
    mode === 1
      ? "WIFI:T:" +
        (password ? "WPA" : "nopass") +
        ";S:" +
        escape(value) +
        ";P:" +
        escape(password) +
        ";;"
      : mode === 2
        ? "tel:" + value.replace(/[ -]/g, "")
        : value;
  try {
    const bytes = encodeURIComponent(content).replace(
      /%([0-9A-F]{2})/g,
      (_, s) => String.fromCharCode(parseInt(s, 16)),
    );
    if (bytes.length > 600) return { error: "超过 600 字节，请缩短内容" };
    const qr = qrcode(0, "Q");
    qr.addData(bytes);
    qr.make();
    const n = qr.getModuleCount();
    const dots: number[][] = [];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        if (qr.isDark(y, x)) dots.push([x + 4, y + 4]);
    return { dots, size: n + 8, bytes: bytes.length };
  } catch {
    return { error: "编码失败，请检查特殊字符" };
  }
}
export function paint(
  ctx: Pick<CanvasRenderingContext2D, "fillRect" | "fillStyle">,
  qr: ReturnType<typeof encode>,
  color: string,
) {
  if (!qr.dots) return;
  const unit = Math.floor(1200 / qr.size),
    margin = Math.floor((1200 - unit * qr.size) / 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 1200, 1200);
  ctx.fillStyle = color;
  for (const [x, y] of qr.dots)
    ctx.fillRect(margin + x * unit, margin + y * unit, unit, unit);
}
