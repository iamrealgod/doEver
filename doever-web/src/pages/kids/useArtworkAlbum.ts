import { useEffect, useState } from "react";

// 两个画板沿用各自的存档格式和校验。其他标签页改动作品册时，取消旧的删除确认。
export function useArtworkAlbum<T>(
  key: string,
  read: () => T[],
  limit: number,
) {
  const [items, setItems] = useState(read);
  const [remove, setRemove] = useState<number>();
  useEffect(() => {
    const refresh = () => {
      setItems(read());
      setRemove(undefined);
    };
    function changed(e: StorageEvent) {
      if (e.key === key || e.key === null) refresh();
    }
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", refresh);
    };
  }, [key, read]);

  async function write(change: (current: T[]) => T[] | string) {
    const commit = () => {
      const current = read();
      const result = change(current);
      setRemove(undefined);
      if (typeof result === "string") {
        setItems(current);
        return result;
      }
      localStorage.setItem(key, JSON.stringify(result));
      setItems(result);
      return "";
    };
    try {
      return navigator.locks
        ? await navigator.locks.request(key, commit)
        : commit();
    } catch {
      return "本机没能保存，请下载图片";
    }
  }
  function add(item: T, same?: (a: T, b: T) => boolean) {
    return write((current) => {
      if (same && current.some((a) => same(a, item)))
        return "这幅作品已经收藏啦";
      if (current.length >= limit) return "收藏满啦，先移走一幅作品";
      return [item, ...current];
    });
  }
  function erase(i: number) {
    return write((current) => {
      if (
        !current[i] ||
        JSON.stringify(current[i]) !== JSON.stringify(items[i])
      )
        return "收藏有变化，重新选一幅吧";
      return current.filter((_, j) => j !== i);
    });
  }
  return { items, remove, setRemove, add, erase };
}
