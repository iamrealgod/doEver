export async function copy(text: string, report: (s: string) => void) {
  try {
    await navigator.clipboard.writeText(text);
    report("已复制");
  } catch {
    report("复制失败，请允许剪贴板权限");
  }
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
