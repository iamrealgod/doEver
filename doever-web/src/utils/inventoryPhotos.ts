import { readInventory } from "@/utils/inventory";

export const inventoryKey = "doever:inventory";
export type Picture = { id: string; image: Blob; thumb: Blob };

async function photos<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("doever-inventory", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("pictures");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("pictures", mode);
      const req = action(tx.objectStore("pictures"));
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => resolve(req.result);
    });
  } finally {
    db.close();
  }
}

export const readPicture = (key: string): Promise<Blob | undefined> =>
  photos("readonly", (store) => store.get(key));

export function writePicture(pic: Picture) {
  return photos("readwrite", (store) => {
    store.add(pic.thumb, pic.id + ":thumb");
    return store.add(pic.image, pic.id);
  });
}

// 只清理本页操作丢弃的图片，重新检查其他标签页已保存的引用。
export async function discardPictures(ids: string[]) {
  if (!ids.length) return;
  await photos("readwrite", (store) => {
    const current = readInventory(
      localStorage.getItem(inventoryKey) ?? undefined,
    );
    const keep = new Set(current.map((row) => row.photo));
    for (const id of ids) {
      if (!keep.has(id)) {
        store.delete(id);
        store.delete(id + ":thumb");
      }
    }
    return store.count();
  });
}

function jpeg(bitmap: ImageBitmap, edge: number) {
  const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("浏览器无法处理照片");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(Error("压缩失败，请换一张照片")),
      "image/jpeg",
      0.85,
    ),
  );
}

export async function preparePicture(file: File): Promise<Picture> {
  if (
    !/^image\/(?:jpeg|png|webp)$/.test(file.type) ||
    !file.size ||
    file.size > 20 * 1024 ** 2
  )
    throw Error("请选择 20 MB 以内的 JPG、PNG 或 WebP 照片");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error("无法打开照片，请换一张");
  });
  try {
    if (bitmap.width * bitmap.height > 64000000)
      throw Error("照片分辨率太高，请先缩小");
    const image = await jpeg(bitmap, 1600);
    const thumb = await jpeg(bitmap, 200);
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
      n.toString(36),
    ).join("-");
    return { id, image, thumb };
  } finally {
    bitmap.close();
  }
}
