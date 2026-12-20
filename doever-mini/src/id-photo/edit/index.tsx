import { ToolInput } from "../../components/ToolField";
import { useEffect, useMemo, useRef, useState } from "react";
import Taro, { useReady } from "@tarojs/taro";
import { Button, Canvas, Slider, Text, View } from "@tarojs/components";
import { useToolShare } from "../../hooks/useToolShare";
import ToolSelect from "../../components/ToolSelect";
import {
  choosePhotos,
  encodeJpeg,
  getCanvas,
  loadPhoto,
  removeTemp,
  savePhoto,
} from "../../utils/image";
import { fitQuality, formatBytes } from "../../utils/compress";
import {
  customPhotoSize,
  defaultTolerance,
  fitPose,
  initialPose,
  paintPortrait,
  paintSheet,
  photoColors,
  photoLayout,
  photoSizes,
  sheetSize,
  type PhotoPose,
  type PhotoSize,
} from "../../utils/portrait";
import "./index.css";

const sizes = [
  ...photoSizes.map((s, value) => ({
    value,
    label: s.name,
    description: s.width + " × " + s.height + " px",
  })),
  { value: photoSizes.length, label: "自定义像素" },
];
type Source = CanvasImageSource & PhotoSize;
type Point = { x: number; y: number };

// 单指平移，双指以触点中间的位置缩放。
function gesture(touches: ArrayLike<Point>) {
  const a = touches[0],
    b = touches[1] ?? a;
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    span: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

function context(canvas: Taro.Canvas, size: PhotoSize) {
  if (canvas.width !== size.width || canvas.height !== size.height) {
    canvas.width = size.width;
    canvas.height = size.height;
  }
  return canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
}

export default function IdPhoto() {
  useToolShare("id-photo");
  const [preset, setPreset] = useState(0);
  const [width, setWidth] = useState("295");
  const [height, setHeight] = useState("413");
  const [color, setColor] = useState("");
  const [tolerance, setTolerance] = useState(defaultTolerance);
  const [pose, setPose] = useState(initialPose);
  const [guide, setGuide] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [limit, setLimit] = useState("");
  const [source, setSource] = useState<Source>();
  const [sample, setSample] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [renderError, setRenderError] = useState("");
  const [ratio, setRatio] = useState(0);
  const [moving, setMoving] = useState(false);
  const drag = useRef<{
    x: number;
    y: number;
    span: number;
    pose: PhotoPose;
  }>();
  const single = useRef<Taro.Canvas>();
  const print = useRef<Taro.Canvas>();
  const size = useMemo(
    () => photoSizes[preset] ?? customPhotoSize(width, height),
    [preset, width, height],
  );
  const count = useMemo(() => (size ? photoLayout(size).length : 0), [size]);
  const [screen] = useState(() => Taro.getWindowInfo().windowWidth);
  const frame = size || photoSizes[0];
  const scale = Math.min(276 / frame.height, (screen - 84) / frame.width);
  const cardWidth = frame.width * scale,
    cardHeight = frame.height * scale;
  const invalidKB =
    !sheet && !!limit && (!/^\d+$/.test(limit) || +limit < 10 || +limit > 500);

  async function select(example = false) {
    if (busy) return;
    setBusy("读取中");
    setError("");
    try {
      const canvas = (single.current ??= await getCanvas("portrait"));
      print.current ??= await getCanvas("photoPaper");
      const file = example
        ? (require("../sample.jpg") as string)
        : (await choosePhotos())[0];
      if (!file) return;
      const { image } = await loadPhoto(canvas, file);
      setPose(example ? { ...initialPose, y: 0.035 } : initialPose);
      setSheet(false);
      setSample(example);
      setSource(image as Source);
    } catch (e) {
      setError(
        example
          ? "示例载入失败，请选择照片"
          : e instanceof Error
            ? e.message
            : "选图失败，请重试",
      );
    } finally {
      setBusy("");
    }
  }
  useReady(() => void select(true));

  useEffect(() => {
    if (!size || !source || !single.current || !print.current) return;
    try {
      const result = paintPortrait(
        context(single.current, size),
        source,
        size,
        pose,
        moving ? "" : color,
        tolerance,
      );
      if (sheet)
        paintSheet(
          context(print.current, sheetSize),
          single.current as unknown as Source,
        );
      setRatio(result);
      setRenderError("");
    } catch {
      setRenderError(
        sheet
          ? "排版失败，请切回单张或更换照片"
          : "处理失败，请试试原底或更换照片",
      );
    }
  }, [source, size, pose, color, tolerance, moving, sheet]);
  function adjust(next: PhotoPose) {
    if (size && source && !busy) setPose(fitPose(source, size, next));
  }
  function release() {
    setMoving(false);
    drag.current = undefined;
  }

  async function save() {
    const canvas = sheet ? print.current : single.current;
    if (
      !canvas ||
      !size ||
      moving ||
      !source ||
      renderError ||
      busy ||
      invalidKB
    )
      return;
    setBusy("保存中");
    setError("");
    const paths: string[] = [];
    try {
      const encode = async (q: number) => {
        const file = await encodeJpeg(canvas, q);
        paths.push(file.path);
        return file;
      };
      const file =
        !sheet && limit
          ? (await fitQuality(+limit, encode)).file
          : await encode(95);
      await savePhoto(file.path);
      void Taro.showToast({
        title: "已保存 · " + formatBytes(file.size),
        icon: "none",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败，请重试");
    } finally {
      paths.forEach(removeTemp);
      setBusy("");
    }
  }

  return (
    <View className="photo-lab">
      <View className="row photo-head">
        <View>
          <View className="strong">{sample ? "示例照片" : "我的照片"}</View>
          <View className="hint">照片仅在本机处理</View>
        </View>
        <Button
          className={sample ? "primary" : ""}
          hoverClass="de-pressed"
          disabled={!!busy}
          onClick={() => void select()}
        >
          {sample ? "拍照或选图" : "更换照片"}
        </Button>
      </View>
      <View className="photo-stage">
        <View
          className={sheet || !size ? "photo-hidden" : "photo-frame"}
          style={{ width: cardWidth + "px", height: cardHeight + "px" }}
        >
          <Canvas
            type="2d"
            canvasId="portrait"
            id="portrait"
            disableScroll
            onTouchStart={(e) => {
              if (!busy && e.touches[0]) {
                drag.current = { ...gesture(e.touches), pose };
              }
            }}
            onTouchMove={(e) => {
              const start = drag.current;
              if (!start || !e.touches.length || busy) return;
              const point = gesture(e.touches);
              const zoom = start.span
                ? Math.min(
                    4,
                    Math.max(1, (start.pose.zoom * point.span) / start.span),
                  )
                : start.pose.zoom;
              const change = zoom / start.pose.zoom;
              setMoving(true);
              adjust({
                ...start.pose,
                zoom,
                x:
                  (start.pose.x + 0.5 - start.x / cardWidth) * change +
                  point.x / cardWidth -
                  0.5,
                y:
                  (start.pose.y + 0.5 - start.y / cardHeight) * change +
                  point.y / cardHeight -
                  0.5,
              });
            }}
            onTouchEnd={release}
            onTouchCancel={release}
          />
          {guide && source && (
            <View className="photo-guides">
              <View style={{ top: "6%" }}>
                <Text>头顶</Text>
              </View>
              <View style={{ top: "36%" }}>
                <Text>眼线</Text>
              </View>
            </View>
          )}
        </View>
        <View
          className={sheet && size ? "photo-frame" : "photo-hidden"}
          style={{
            width: screen - 80 + "px",
            height: ((screen - 80) * 2) / 3 + "px",
          }}
        >
          <Canvas type="2d" canvasId="photoPaper" id="photoPaper" />
        </View>
        {!size && (
          <View
            style={{
              lineHeight: (sheet ? ((screen - 80) * 2) / 3 : cardHeight) + "px",
            }}
          >
            请填写有效的宽高
          </View>
        )}
        {size && (
          <View className="photo-stamp">
            {sheet
              ? "6 寸　1800 × 1200 px"
              : size.width + " × " + size.height + " px"}
          </View>
        )}
      </View>
      <View className="photo-tabs">
        <Button
          disabled={!!busy}
          hoverClass="de-pressed"
          className={!sheet ? "active" : ""}
          onClick={() => setSheet(false)}
        >
          单张取景
        </Button>
        <Button
          disabled={!!busy || !size}
          hoverClass="de-pressed"
          className={sheet ? "active" : ""}
          onClick={() => setSheet(true)}
        >
          6 寸排版{size && " · " + count + " 枚"}
        </Button>
      </View>
      {!sheet && (
        <>
          <View className="row">
            <Text>缩放 {Math.round(pose.zoom * 100)}%</Text>
            <Slider
              className="grow"
              min={100}
              max={400}
              value={Math.round(pose.zoom * 100)}
              blockSize={20}
              activeColor="#101010"
              disabled={!!busy}
              onChanging={(e) => {
                setMoving(true);
                adjust({ ...pose, zoom: e.detail.value / 100 });
              }}
              onChange={(e) => {
                release();
                adjust({ ...pose, zoom: e.detail.value / 100 });
              }}
            />
          </View>
          <View className="photo-actions">
            <Button
              disabled={!!busy}
              hoverClass="de-pressed"
              onClick={() => setGuide(!guide)}
            >
              {guide ? "隐藏" : "显示"}辅助线
            </Button>
            <Button
              disabled={!!busy}
              hoverClass="de-pressed"
              onClick={() => adjust({ ...initialPose, turn: pose.turn + 1 })}
            >
              ↻ 90°
            </Button>
            <Button
              disabled={!!busy}
              hoverClass="de-pressed"
              onClick={() => adjust(initialPose)}
            >
              重置构图
            </Button>
          </View>
        </>
      )}
      {sheet && (
        <View className="note">
          按 6 寸相纸原比例冲印，关闭自动裁边。裁切线在照片外。
        </View>
      )}
      <View className="row photo-size">
        <Text className="strong">规格</Text>
        <ToolSelect
          label="证件照规格"
          tone="blue"
          options={sizes}
          value={preset}
          disabled={!!busy}
          onChange={setPreset}
        >
          <Text>
            {photoSizes[preset]
              ? photoSizes[preset].name + "　" + photoSizes[preset].mm + " mm"
              : "自定义像素"}
          </Text>
        </ToolSelect>
      </View>
      {!photoSizes[preset] && (
        <View className="row">
          <Text>宽</Text>
          <ToolInput
            className="field grow lead blue"
            disabled={!!busy}
            type="number"
            maxlength={4}
            value={width}
            onInput={(e) => setWidth(e.detail.value)}
          />
          <Text>高</Text>
          <ToolInput
            className="field grow lead blue"
            disabled={!!busy}
            type="number"
            maxlength={4}
            value={height}
            onInput={(e) => setHeight(e.detail.value)}
          />
          <Text>px</Text>
        </View>
      )}
      {!size && (
        <View className="photo-error">
          宽高须为 100–1200 整数，比例在 1:2 至 2:1 之间
        </View>
      )}
      <View className="photo-swatches">
        {photoColors.map((swatch) => (
          <Button
            key={swatch.name}
            hoverClass="de-pressed"
            className={color === swatch.color ? "chosen" : ""}
            disabled={!!busy}
            onClick={() => setColor(swatch.color)}
          >
            <View style={{ backgroundColor: swatch.color || "#e9e9e8" }}>
              {color === swatch.color && "✓"}
            </View>
            {swatch.name}
          </Button>
        ))}
      </View>
      {color && (
        <>
          <View className="row">
            <Text>换底范围 {tolerance}</Text>
            <Slider
              className="grow"
              value={tolerance}
              min={5}
              max={100}
              disabled={!!busy}
              blockSize={20}
              activeColor="#101010"
              onChange={(e) => setTolerance(e.detail.value)}
            />
          </View>
          <View className="note">
            {!moving && (ratio < 0.03 || ratio > 0.85)
              ? "换底范围异常，请调整或改用原底。"
              : "适合纯色背景，请检查发丝和衣领边缘。"}
          </View>
        </>
      )}
      {!sheet && (
        <View className="row photo-limit">
          <Text className="strong">体积上限</Text>
          <ToolInput
            className="field grow lead blue"
            disabled={!!busy}
            type="number"
            maxlength={3}
            placeholder="不限"
            value={limit}
            onInput={(e) => setLimit(e.detail.value)}
          />
          <Text>KB</Text>
        </View>
      )}
      {invalidKB && (
        <View className="photo-error">请输入 10–500 之间的整数，留空不限</View>
      )}
      <View className="dock">
        {(error || renderError) && (
          <View className="photo-error">
            {error || renderError}
            {error.includes("权限") && (
              <Button onClick={() => void Taro.openSetting()}>打开设置</Button>
            )}
          </View>
        )}
        <Button
          className="primary"
          disabled={
            !size || !source || !!busy || invalidKB || moving || !!renderError
          }
          loading={!!busy}
          hoverClass="de-pressed"
          onClick={save}
        >
          {busy ||
            "保存" +
              (sample ? "示例" : "") +
              (sheet ? "整版" : "单张") +
              "到相册"}
        </Button>
      </View>
    </View>
  );
}
