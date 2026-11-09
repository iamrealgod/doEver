export const imageAccept = "image/jpeg,image/png,image/webp";

export async function decodeImage(file: Blob): Promise<HTMLImageElement> {
  if (file.size > 25 * 1024 * 1024) throw Error("单张图片不能超过 25 MiB");
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...header);
  if (
    !signature.startsWith("\xff\xd8\xff") &&
    !signature.startsWith("\x89PNG\r\n\x1a\n") &&
    !(signature.startsWith("RIFF") && signature.slice(8) === "WEBP")
  )
    throw Error("请选择 JPG、PNG 或 WebP 图片");

  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
  } catch {
    throw Error("图片读取失败，请检查文件是否损坏");
  } finally {
    URL.revokeObjectURL(url);
  }
  if (image.naturalWidth * image.naturalHeight > 40_000_000)
    throw Error("图片超过 4000 万像素，请先缩小尺寸");
  return image;
}

export function canvasBlob(
  canvas: HTMLCanvasElement,
  type = "image/jpeg",
  quality = 0.95,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob?.size && blob.type === type) resolve(blob);
        else reject(Error("编码失败，请缩小图片或更换浏览器"));
      },
      type,
      quality,
    );
  });
}
