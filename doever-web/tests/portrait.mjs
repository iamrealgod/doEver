import assert from "node:assert/strict";
import test from "node:test";
import {
  customPhotoSize,
  fitPose,
  initialPose,
  photoLayout,
  photoSizes,
  replaceBackdrop,
  sheetSize,
} from "../src/utils/portrait.ts";

test("自定义证件照只允许合理的整像素数和宽高比", () => {
  for (const v of ["", "100.1", "1e3", "-55", "1201", "0099", " 700"]) {
    assert.equal(customPhotoSize(v, "800"), null);
  }
  assert.equal(customPhotoSize("110", "221"), null);
  assert.equal(customPhotoSize("221", "110"), null);
  assert.deepEqual(customPhotoSize("100", "200"), { width: 100, height: 200 });
  assert.deepEqual(customPhotoSize("1200", "600"), {
    width: 1200,
    height: 600,
  });
});

test("旋转和缩放后框内始终铺满原图", () => {
  const source = { width: 300, height: 600 };
  const size = { width: 150, height: 150 };
  const move = { ...initialPose, x: 9, y: -9 };
  assert.deepEqual(fitPose(source, size, move), { ...initialPose, y: -0.5 });
  assert.deepEqual(fitPose(source, size, { ...move, turn: -1, zoom: 0.5 }), {
    ...initialPose,
    turn: 3,
    x: 0.5,
  });
  assert.deepEqual(fitPose(source, size, { ...move, turn: 6, zoom: 5 }), {
    turn: 2,
    zoom: 4,
    x: 1.5,
    y: -3.5,
  });
});

test("换底保留不连通的眼白和衣物，近阈值边缘部分混色", () => {
  const width = 9,
    height = 8;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const pixel = (x, y) =>
    data.subarray((width * y + x) * 4, (width * y + x + 1) * 4);
  for (let y = 2; y < height; y++) {
    for (let x = 2; x < 7; x++) pixel(x, y).set([50, 38, 34]);
  }
  pixel(3, 4).set([255, 255, 255]);
  pixel(5, 4).set([255, 255, 255]);
  pixel(4, 7).set([255, 255, 255]);
  pixel(1, 2).set([192, 192, 192]);
  const ratio = replaceBackdrop({ data, width, height }, "#003c98", 40);
  assert.equal(ratio, 42 / 72);
  for (const [x, y] of [
    [0, 0],
    [0, 7],
    [8, 7],
    [4, 1],
  ])
    assert.deepEqual([...pixel(x, y)], [0, 60, 152, 255]);
  for (const [x, y] of [
    [3, 4],
    [5, 4],
    [4, 7],
  ])
    assert.deepEqual([...pixel(x, y)], [255, 255, 255, 255]);
  assert.deepEqual([...pixel(1, 2)], [101, 130, 173, 255]);
  assert.deepEqual([...pixel(2, 2)], [50, 38, 34, 255]);
});

test("纯色背景的渐变阴影可换底，同色织物内部保留纹理", () => {
  const width = 60,
    height = 90;
  const data = new Uint8ClampedArray(width * height * 4);
  const pixel = (x, y) =>
    data.subarray((y * width + x) * 4, (y * width + x + 1) * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const light =
        y < 65 ? Math.round(146 - y * 0.7) : 110 + ((x + y) % 2) * 16;
      pixel(x, y).set([light, light + 20, light + 40, 255]);
    }
  }
  replaceBackdrop({ data, width, height }, "#438edb", 38);
  assert.deepEqual([...pixel(50, 60)], [67, 142, 219, 255]);
  assert.deepEqual([...pixel(30, 70)], [110, 130, 150, 255]);
  assert.deepEqual([...pixel(31, 70)], [126, 146, 166, 255]);
});

test("整版在 6 寸画幅内保留单张像素与裁切间距", () => {
  assert.equal(photoLayout(photoSizes[0]).length, 12);
  assert.equal(photoLayout(photoSizes[1]).length, 8);
  for (const size of [
    ...photoSizes,
    ...[100, 1199, 1200].map((n) => ({ width: n, height: n })),
  ]) {
    const tiles = photoLayout(size);
    assert.ok(tiles.length > 0);
    const w = tiles[0].rotated ? size.height : size.width;
    const h = tiles[0].rotated ? size.width : size.height;
    for (const [i, { x, y }] of tiles.entries()) {
      assert.ok(x >= 0 && y >= 0);
      assert.ok(x + w <= sheetSize.width && y + h <= sheetSize.height);
      for (const other of tiles.slice(0, i))
        assert.ok(
          Math.abs(x - other.x) >= w + 16 || Math.abs(y - other.y) >= h + 16,
        );
    }
  }
});
