import Taro from "@tarojs/taro";
import type { StoredItem } from "./inventory/types";
import { readInventory } from "./inventory";
import { cache } from "./cache";

const folder = () => Taro.env.USER_DATA_PATH + "/doever-inventory";

export async function choosePhoto() {
  const { tempFiles } = await Taro.chooseMedia({
    count: 1,
    mediaType: ["image"],
    sourceType: ["camera", "album"],
    sizeType: ["compressed"],
  });
  const file = tempFiles[0];
  if (!file) return;
  const info = await Taro.getImageInfo({ src: file.tempFilePath });
  const { tempFilePath } = await Taro.compressImage({
    src: file.tempFilePath,
    compressedWidth: Math.max(
      1,
      Math.round(
        info.width * Math.min(1, 1280 / Math.max(info.width, info.height)),
      ),
    ),
    quality: 78,
  });
  const fs = Taro.getFileSystemManager();
  const dir = folder();
  const path =
    dir + "/" + Date.now() + "-" + Math.random().toString(36).slice(2) + ".jpg";
  try {
    fs.mkdirSync(dir, true);
    fs.copyFileSync(tempFilePath, path);
    return path;
  } catch {
    throw new Error("照片未保存，请检查可用空间或换张图");
  }
}

export function isLocalPhoto(path: string) {
  const dir = folder() + "/";
  return (
    path.startsWith(dir) && /^\d+-[a-z0-9]+\.jpg$/.test(path.slice(dir.length))
  );
}

// 同一张照片可能属于批量录入的多个物品。只回收专用目录下没有引用的文件。
export function clearPhotos(before?: StoredItem[], draftPhoto?: string) {
  try {
    const items = readInventory(cache.get<string>("inventory"));
    const keep = new Set(
      [...items, ...(before ?? [])].map((item) => item.photo),
    );
    keep.add(draftPhoto);
    const fs = Taro.getFileSystemManager();
    const dir = folder();
    for (const name of fs.readdirSync(dir)) {
      const path = dir + "/" + name;
      if (isLocalPhoto(path) && !keep.has(path)) fs.unlinkSync(path);
    }
  } catch {
    // 初次使用时目录尚未创建。清单读取失败也应保留照片，等待下次清理。
  }
}
