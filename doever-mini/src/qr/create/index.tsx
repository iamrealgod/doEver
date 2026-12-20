import { ToolInput, ToolTextarea } from "../../components/ToolField";
import { useState, useMemo, useRef, useEffect } from "react";
import Taro, { useReady } from "@tarojs/taro";
import { View, Canvas, Button } from "@tarojs/components";
import { styles, modes, encode, paint } from "../../utils/qr";
import { useToolShare } from "../../hooks/useToolShare";
export default function QR() {
  useToolShare("qr");
  const [mode, select] = useState(0),
    [value, edit] = useState("DoEver · 天上地下，无所不能。"),
    [password, secret] = useState(""),
    [theme, pick] = useState(0),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const qr = useMemo(
    () => encode(mode, value, password),
    [mode, value, password],
  );
  const canvas = useRef<Taro.Canvas | null>(null);
  const [ready, setReady] = useState(false);
  function init() {
    Taro.createSelectorQuery()
      .select("#matrix")
      .node((res) => {
        if (!res?.node) return warn("画布加载失败，请重试");
        const c = res.node as Taro.Canvas;
        c.width = c.height = 1200;
        canvas.current = c;
        setReady(true);
        warn("");
      })
      .exec();
  }
  useReady(init);
  useEffect(() => {
    if (ready && canvas.current && qr.dots)
      paint(
        canvas.current.getContext("2d") as unknown as CanvasRenderingContext2D,
        qr,
        styles[theme][1],
      );
  }, [qr, ready, theme]);
  async function save() {
    if (!canvas.current || !qr.dots) return;
    wait(true);
    warn("");
    try {
      const res = await Taro.canvasToTempFilePath({
        canvas: canvas.current,
        destWidth: 1200,
        destHeight: 1200,
      });
      await Taro.saveImageToPhotosAlbum({ filePath: res.tempFilePath });
      void Taro.showToast({ title: "已保存" });
    } catch {
      warn("保存失败，请检查相册权限和可用空间后重试");
    } finally {
      wait(false);
    }
  }
  return (
    <View>
      <View className="choices inline">
        {modes.map((m, i) => (
          <View
            key={m}
            className={mode === i ? "strong" : "hint"}
            style={{ padding: "14px 8px" }}
            onClick={() => {
              if (i !== mode) {
                select(i);
                edit("");
                secret("");
              }
            }}
          >
            {m}
          </View>
        ))}
      </View>
      <View className="panel pad">
        <ToolTextarea
          style={{ width: "100%", height: "112px", marginBottom: "8px" }}
          ariaLabel={["文字或网址", "WiFi 名称", "电话号码"][mode]}
          value={value}
          maxlength={2000}
          placeholder={["文字或完整网址", "WiFi 名称", "电话号码"][mode]}
          onInput={(e) => edit(e.detail.value)}
        />
        {mode === 1 && (
          <ToolInput
            className="field"
            password
            maxlength={256}
            placeholder="WPA 密码，开放网络留空"
            value={password}
            onInput={(e) => secret(e.detail.value)}
          />
        )}
        <View className="hint">仅本机生成 · 扫码可读全部内容</View>
      </View>
      <View
        style={{
          background: styles[theme][2],
          marginTop: "16px",
          padding: "24px",
          borderRadius: "16px",
        }}
      >
        <Canvas
          type="2d"
          id="matrix"
          canvasId="matrix"
          style={{
            width: "58vw",
            height: "58vw",
            margin: "auto",
            display: qr.dots ? "block" : "none",
          }}
        />
        {qr.error}
      </View>
      <View className="row">
        {styles.map(([name, color], i) => (
          <View
            key={name}
            style={{
              color,
              lineHeight: "52px",
              fontWeight: i === theme ? "bold" : "normal",
            }}
            onClick={() => pick(i)}
          >
            {i === theme ? "✓ " : ""}
            {name}
          </View>
        ))}
      </View>
      {error && (
        <View onClick={() => (ready ? void Taro.openSetting() : init())}>
          {error} ›
        </View>
      )}
      <Button
        className="primary"
        disabled={!ready || !qr.dots || busy}
        loading={busy}
        onClick={save}
      >
        保存到相册
      </Button>
    </View>
  );
}
