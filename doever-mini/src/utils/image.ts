import Taro from "@tarojs/taro";
import type { LocalPhoto } from "../types";

export async function choosePhotos(count = 1): Promise<LocalPhoto[]> {
  try {
    const { tempFiles } = await Taro.chooseMedia({
      count,
      mediaType: ["image"],
      sourceType: ["album", "camera"],
      sizeType: ["original"],
    });
    return tempFiles.map(({ tempFilePath, size }) => ({
      path: tempFilePath,
      size,
    }));
  } catch (error) {
    if (/cancel/i.test(String((error as { errMsg?: string })?.errMsg)))
      return [];
    throw new Error("选图失败，请检查相册或相机权限后重试");
  }
}

export function getCanvas(id: string): Promise<Taro.Canvas> {
  return new Promise((resolve, reject) => {
    Taro.createSelectorQuery()
      .select("#" + id)
      .node((res) => {
        if (res?.node) resolve(res.node as Taro.Canvas);
        else reject(new Error("加载画布失败，请重试或更新微信"));
      })
      .exec();
  });
}

async function checkPhoto(file: LocalPhoto) {
  if (!file.path || !file.size) throw new Error("未读到图片，请重新选择");
  if (file.size > 20 * 1024 * 1024) throw new Error("请换用 20 MiB 以内的图片");
  const info = await Taro.getImageInfo({ src: file.path }).catch(() => {
    throw new Error("无法识别图片，请重新选择");
  });
  if (!/^(jpe?g|png|webp)$/i.test(info.type))
    throw new Error("请选择 JPG、PNG 或 WebP 图片");
  if (info.width * info.height > 24_000_000)
    throw new Error("超过 2400 万像素，请先裁剪");

  return file.path;
}

export async function loadPhoto(
  canvas: Taro.Canvas,
  file: LocalPhoto | string,
) {
  // 字符串仅用于分包内置样图，选取的照片需先检查尺寸再解码。
  const path = typeof file === "string" ? file : await checkPhoto(file);
  const image = canvas.createImage();
  await new Promise<void>((resolve, reject) => {
    const fail = () => reject(new Error("图片解码失败，请换一张图"));
    image.onload = () => (image.width && image.height ? resolve() : fail());
    image.onerror = fail;
    image.src = path;
  });
  return {
    image: image as unknown as CanvasImageSource,
    width: image.width,
    height: image.height,
  };
}

// 仅清理本页生成的副本。部分微信版本限制删除临时文件，由微信回收。
export function removeTemp(path: string) {
  Taro.getFileSystemManager().unlink({ filePath: path, fail: () => {} });
}

export async function encodeJpeg(
  canvas: Taro.Canvas,
  quality = 94,
): Promise<LocalPhoto> {
  const { width, height } = canvas;
  const { tempFilePath: path } = await Taro.canvasToTempFilePath({
    canvas,
    width,
    height,
    destWidth: width,
    destHeight: height,
    fileType: "jpg",
    quality: quality / 100,
  }).catch(() => {
    throw new Error("编码失败，请缩小尺寸或释放空间后重试");
  });
  return new Promise((resolve, reject) => {
    const fail = () => {
      removeTemp(path);
      reject(new Error("未读到输出文件，请重试"));
    };
    Taro.getFileSystemManager().getFileInfo({
      filePath: path,
      success: ({ size }) => (size > 0 ? resolve({ path, size }) : fail()),
      fail,
    });
  });
}

export async function savePhoto(path: string) {
  try {
    await Taro.saveImageToPhotosAlbum({ filePath: path });
  } catch {
    throw new Error("保存失败，请检查相册权限和可用空间后重试");
  }
}
