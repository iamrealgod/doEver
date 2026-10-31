import type { WritingEntry } from "@/types";

export const papers = [
  ["杏黄", "#fff0b0"],
  ["薄荷", "#caeedc"],
  ["海盐", "#d3e8ff"],
  ["樱粉", "#ffdbdf"],
  ["丁香", "#e6defb"],
];
export const writingLimit = 50000;

export function blank(question = ""): WritingEntry {
  return { id: "", text: "", updated: 0, color: 0, pinned: false, question };
}

export function parseEntry(raw: string | null): WritingEntry | null {
  if (!raw) return null;
  try {
    const e = JSON.parse(raw);
    if (
      typeof e.id === "string" &&
      typeof e.text === "string" &&
      typeof e.question === "string" &&
      Number.isInteger(e.color) &&
      papers[e.color] &&
      typeof e.pinned === "boolean" &&
      Number.isSafeInteger(e.updated) &&
      e.updated >= 0 &&
      e.updated < 8.64e15
    )
      return e;
  } catch {
    return null;
  }
  return null;
}

export function tags(text: string) {
  return Array.from(
    new Set(
      Array.from(
        text.matchAll(/(?:^|\s)(#[\p{L}\p{N}_-]{1,24})(?![\p{L}\p{N}_-])/gu),
        (m) => m[1],
      ),
    ),
  );
}

export function writingKey(kind: "notes" | "random") {
  return "doever:" + kind + ":";
}

export function readEntries(prefix: string) {
  const entries: WritingEntry[] = [];
  let warning = "";
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      const item = parseEntry(localStorage.getItem(key));
      if (item?.id && prefix + item.id === key) entries.push(item);
      else warning = "部分记录无法读取，已保留原始数据。";
    }
  } catch {
    warning = "无法读取本机记录，请检查浏览器存储权限。";
  }
  entries.sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated,
  );
  return { entries, warning };
}

export function writeEntry(
  prefix: string,
  draft: WritingEntry,
  remove = false,
) {
  if (!draft.text.trim()) throw Error("请先写点内容。");
  if (draft.text.length > writingLimit)
    throw Error("每条最多保存 5 万字符，请分段记录。");
  try {
    const updated = Math.max(Date.now(), draft.updated + 1);
    const id =
      draft.id ||
      updated.toString(36) + "-" + Math.random().toString(36).slice(2);
    const key = prefix + id;
    const current = localStorage.getItem(key);
    if (
      draft.id
        ? parseEntry(current)?.updated !== draft.updated
        : current !== null
    )
      return null;
    if (remove) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ ...draft, id, updated }));
    return id;
  } catch {
    throw Error("未能写入本机，请检查存储权限和剩余空间。");
  }
}

export function saveAgentNote(text: string) {
  const id = writeEntry(writingKey("notes"), { ...blank(), text, color: 2 });
  if (!id) throw Error("保存失败，请重试。");
  return id;
}

export function writtenAt(date: number) {
  return new Date(date).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function writingText(entries: WritingEntry[]) {
  return entries
    .map((e) =>
      [
        writtenAt(e.updated) +
          (e.question ? "" : " · " + papers[e.color][0]) +
          (e.pinned ? " · 置顶" : ""),
        e.question,
        e.text,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n──────\n\n");
}
