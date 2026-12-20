import { ToolInput } from "../../components/ToolField";
import { useEffect, useRef, useState } from "react";
import Taro from "@tarojs/taro";
import { Button, Canvas, Image, Slider, Text, View } from "@tarojs/components";
import { useToolShare } from "../../hooks/useToolShare";
import type { CompressionItem, LocalPhoto } from "../../types";
import { compress, formatBytes, saving } from "../../utils/compress";
import {
  choosePhotos,
  encodeJpeg,
  getCanvas,
  loadPhoto,
  removeTemp,
  savePhoto,
} from "../../utils/image";
import "./index.css";

const edges = [1080, 1600, 2048, 4096];

async function processPhoto(
  canvas: Taro.Canvas,
  file: LocalPhoto,
  options: Parameters<typeof compress>[1],
  stopped: () => boolean,
) {
  const source = await loadPhoto(canvas, file);
  const trials = new Set<string>();
  let drawn = false;
  try {
    const result = await compress(
      { width: source.width, height: source.height, size: file.size },
      options,
      async (width, height, quality) => {
        if (stopped()) throw new Error("已停止");
        // 同尺寸试压只编码一次绘制的像素，缩放一律从原图开始。
        if (!drawn || width !== canvas.width || height !== canvas.height) {
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext(
            "2d",
          ) as unknown as CanvasRenderingContext2D;
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(source.image, 0, 0, width, height);
          drawn = true;
        }
        const encoded = await encodeJpeg(canvas, quality);
        trials.add(encoded.path);
        return encoded;
      },
    );
    if (stopped()) throw new Error("已停止");
    trials.delete(result.file.path);
    return result;
  } finally {
    trials.forEach(removeTemp);
    canvas.width = canvas.height = 1;
  }
}

export default function Compress() {
  useToolShare("compress");
  const [fixed, setFixed] = useState(false);
  const [limit, setLimit] = useState("200");
  const [quality, setQuality] = useState(82);
  const [maxEdge, setEdge] = useState(4096);
  const [items, setItems] = useState<CompressionItem[]>([]);
  const [active, select] = useState(0);
  const [original, setOriginal] = useState(false);
  const [applied, setApplied] = useState("");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const busy = !!progress;
  const running = useRef(false);
  const stop = useRef(false);
  const outputs = useRef(new Set<string>());
  useEffect(() => {
    const files = outputs.current;
    return () => {
      stop.current = true;
      files.forEach(removeTemp);
    };
  }, []);

  const options = fixed
    ? { quality, maxEdge }
    : { limitKB: Number(limit), maxEdge };
  const invalid =
    !fixed &&
    (!/^\d+$/.test(limit) || Number(limit) < 1 || Number(limit) > 20480);
  const key = JSON.stringify(options);
  const changed = key !== applied;
  const current = items[active];
  const result = current?.result;
  const done = items.filter((item) => item.result);
  const pending = done.filter((item) => !item.saved);
  const retry = items.length !== done.length;

  async function run(replace: boolean) {
    if (running.current || invalid) return;
    running.current = true;
    stop.current = false;
    setError("");
    setProgress("准备图片");
    try {
      const files = replace
        ? await choosePhotos(9)
        : items.map((item) => item.source);
      if (!files.length || stop.current) return;
      const canvas = await getCanvas("encoder");
      if (stop.current) return;
      const keep = !replace && !changed;
      if (!keep) {
        outputs.current.forEach(removeTemp);
        outputs.current.clear();
      }
      const next: CompressionItem[] = keep
        ? [...items]
        : files.map((source) => ({ source }));
      select(0);
      setItems([...next]);
      setApplied(key);
      for (const [i, file] of files.entries()) {
        if (next[i].result) continue;
        setProgress(`压缩中 · ${i + 1}/${files.length}`);
        try {
          const result = await processPhoto(
            canvas,
            file,
            options,
            () => stop.current,
          );
          outputs.current.add(result.file.path);
          next[i] = { source: file, result };
        } catch (e) {
          if (stop.current) break;
          next[i] = {
            source: file,
            error: e instanceof Error ? e.message : "处理失败，请更换图片",
          };
        }
        setItems([...next]);
      }
      const first = next.findIndex((item) => item.result);
      select(Math.max(0, first));
    } catch (e) {
      setError(e instanceof Error ? e.message : "无法处理，请重试");
    } finally {
      running.current = false;
      setProgress("");
    }
  }

  async function save(batch: CompressionItem[]) {
    if (running.current) return;
    running.current = true;
    setError("");
    const next = [...items];
    try {
      for (const [i, item] of batch.entries()) {
        if (stop.current || !item.result) return;
        setProgress(`保存中 · ${i + 1}/${batch.length}`);
        await savePhoto(item.result.file.path);
        next[items.indexOf(item)] = { ...item, saved: true };
        setItems([...next]);
      }
      void Taro.showToast({ title: `已保存 ${batch.length} 张` });
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败，请重试");
    } finally {
      running.current = false;
      setProgress("");
    }
  }

  function preview() {
    if (!result) return;
    void Taro.previewImage({
      current: result.file.path,
      urls: [current.source.path, result.file.path],
    });
  }

  return (
    <View className="compress">
      <Canvas
        type="2d"
        id="encoder"
        canvasId="encoder"
        className="compress-canvas"
      />
      {current && (
        <View className="compress-output">
          <View className="row">
            <Text className="strong">
              已完成 {done.length} / {items.length}
            </Text>
            <Button disabled={busy || invalid} onClick={() => run(true)}>
              重新选图
            </Button>
          </View>
          {items.length > 1 && (
            <View className="compress-strip">
              {items.map((item, i) => (
                <Button
                  key={i}
                  className={i === active ? "chosen" : ""}
                  aria-label={`第 ${i + 1} 张${item.error ? "失败" : item.saved ? "已保存" : ""}`}
                  onClick={() => select(i)}
                >
                  {item.result ? (
                    <Image src={item.result.file.path} mode="aspectFill" />
                  ) : (
                    i + 1
                  )}
                  {item.error ? (
                    <Text className="failed">!</Text>
                  ) : (
                    item.saved && <Text>✓</Text>
                  )}
                </Button>
              ))}
            </View>
          )}
          {result ? (
            <>
              <View className="compress-compare">
                <Image
                  src={result.file.path}
                  mode="aspectFit"
                  onClick={preview}
                />
                <Image
                  src={current.source.path}
                  mode="aspectFit"
                  className={"compress-before" + (original ? " visible" : "")}
                  onClick={preview}
                />
                <View className="row">
                  <Button
                    onTouchStart={() => setOriginal(true)}
                    onTouchEnd={() => setOriginal(false)}
                    onTouchCancel={() => setOriginal(false)}
                  >
                    {original ? "原图" : "按住看原图"}
                  </Button>
                  <Button onClick={preview}>放大对比 ↗</Button>
                </View>
              </View>
              <View className="row compress-metrics">
                <Text>
                  {formatBytes(current.source.size)} →{" "}
                  {formatBytes(result.file.size)}
                </Text>
                <Text
                  className={
                    result.file.size > current.source.size ? "grew" : ""
                  }
                >
                  {saving(current.source.size, result.file.size)}
                </Text>
              </View>
              <View className="hint">
                {result.width} × {result.height} · 画质 {result.quality} ·{" "}
                {result.file.size} 字节
              </View>
            </>
          ) : (
            <View className={current.error ? "compress-warning" : "hint"}>
              {current.error || (busy ? "等待压缩" : "未处理")}
            </View>
          )}
        </View>
      )}
      <View className="compress-dial">
        <View className="compress-tabs">
          <Button
            disabled={busy}
            className={!fixed ? "chosen" : ""}
            onClick={() => setFixed(false)}
          >
            体积上限
          </Button>
          <Button
            disabled={busy}
            className={fixed ? "chosen" : ""}
            onClick={() => setFixed(true)}
          >
            固定画质
          </Button>
        </View>
        {fixed ? (
          <>
            <View className="compress-readout">
              {quality}
              <Text>%</Text>
            </View>
            <Slider
              min={1}
              max={100}
              value={quality}
              disabled={busy}
              activeColor="#c9ff59"
              backgroundColor="#496159"
              blockColor="#c9ff59"
              blockSize={22}
              onChanging={(e) => setQuality(e.detail.value)}
              onChange={(e) => setQuality(e.detail.value)}
            />
          </>
        ) : (
          <>
            <View className={"compress-readout" + (invalid ? " invalid" : "")}>
              <ToolInput
                className={"night" + (invalid ? " de-invalid" : "")}
                ariaLabel="体积上限 KB"
                type="number"
                maxlength={5}
                value={limit}
                disabled={busy}
                onInput={(e) => setLimit(e.detail.value)}
              />
              <Text>KB</Text>
            </View>
            <View className="compress-scale" />
            <View className="compress-options">
              {[50, 100, 200, 500].map((k) => (
                <Button
                  key={k}
                  disabled={busy}
                  className={Number(limit) === k ? "chosen" : ""}
                  onClick={() => setLimit(String(k))}
                >
                  {k}
                </Button>
              ))}
            </View>
          </>
        )}
        <View className={invalid ? "invalid" : "compress-caption"}>
          {fixed
            ? "保持画质，按长边上限等比缩小"
            : invalid
              ? "请输入 1–20480 之间的整数 KB"
              : "每张独立试压，必要时等比缩小 · 1 KB = 1024 B"}
        </View>
      </View>
      <View className="section">
        长边上限 <Text className="hint">px</Text>
      </View>
      <View className="compress-options">
        {edges.map((edge) => (
          <Button
            key={edge}
            disabled={busy}
            className={edge === maxEdge ? "chosen" : ""}
            onClick={() => setEdge(edge)}
          >
            {edge}
          </Button>
        ))}
      </View>
      <View className="note">
        本机处理 · JPG、PNG、WebP，最多 9 张，每张 20 MiB、2400 万像素以内。导出
        JPG，透明区域填白。
      </View>
      <View className="dock">
        {error && (
          <View className="row compress-warning">
            <Text className="grow">{error}</Text>
            <Button openType="openSetting">权限设置</Button>
          </View>
        )}
        {busy ? (
          <Button className="primary" disabled loading>
            {progress}
          </Button>
        ) : !current ? (
          <Button
            className="primary"
            disabled={invalid}
            onClick={() => run(true)}
          >
            拍照或选图压缩
          </Button>
        ) : changed || !done.length ? (
          <Button
            className="primary"
            disabled={invalid}
            onClick={() => run(false)}
          >
            重新压缩 {items.length} 张
          </Button>
        ) : (
          <View className="row">
            {retry && <Button onClick={() => run(false)}>重试失败项</Button>}
            {items.length > 1 &&
              result &&
              !current.saved &&
              pending.length > 1 && (
                <Button onClick={() => save([current])}>保存本张</Button>
              )}
            <Button
              className="primary grow"
              disabled={!pending.length}
              onClick={() => save(pending)}
            >
              {pending.length ? `保存到相册 · ${pending.length} 张` : "已保存"}
            </Button>
          </View>
        )}
      </View>
    </View>
  );
}
