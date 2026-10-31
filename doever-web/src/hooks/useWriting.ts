import { useEffect, useState } from "react";
import type { WritingEntry } from "@/types";
import {
  blank,
  parseEntry,
  readEntries,
  writeEntry,
  writingKey,
  writingText,
} from "@/utils/notes";
import { download } from "@/utils/output";

export function useWriting(kind: "notes" | "random", initial = blank) {
  const key = writingKey(kind);
  const [records, setRecords] = useState(() => readEntries(key));
  const [draft, setDraft] = useState(() => {
    try {
      return parseEntry(sessionStorage.getItem(key)) ?? initial();
    } catch {
      return initial();
    }
  });
  const [deleted, setDeleted] = useState<WritingEntry | null>(null);
  const [message, say] = useState("");
  const [draftError, warn] = useState("");
  useEffect(() => {
    function update(event: StorageEvent) {
      if (!event.key || event.key.startsWith(key)) setRecords(readEntries(key));
    }
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [key]);

  function change(value: WritingEntry) {
    setDraft(value);
    say("");
    try {
      if (value.text || value.question || value.id)
        sessionStorage.setItem(key, JSON.stringify(value));
      else sessionStorage.removeItem(key);
      warn("");
    } catch {
      warn("此标签页无法暂存草稿，请及时保存。");
    }
  }

  function commit(item: WritingEntry, remove = false) {
    try {
      const id = writeEntry(key, item, remove);
      setRecords(readEntries(key));
      if (!id) say("其他标签页已修改这条记录，请核对后另存。");
      return id;
    } catch (error) {
      say((error as Error).message);
      return null;
    }
  }

  function save(next: WritingEntry) {
    if (!commit(draft)) return false;
    change(next);
    say("已保存到本机");
    return true;
  }

  function remove(item: WritingEntry) {
    if (!commit(item, true)) return;
    setDeleted(item);
    say("已删除");
  }

  function undo() {
    if (deleted && commit({ ...deleted, id: "" })) {
      setDeleted(null);
      say("已恢复");
    }
  }

  function backup() {
    try {
      download(
        new Blob([writingText(records.entries)], {
          type: "text/plain;charset=utf-8",
        }),
        kind + ".txt",
      );
    } catch {
      say("下载失败，请检查浏览器权限。");
    }
  }

  function replace(next: WritingEntry) {
    if (draft.text && !window.confirm("放弃当前草稿？")) return false;
    change(next);
    return true;
  }
  const conflict =
    draft.id &&
    !records.entries.some(
      (e) => e.id === draft.id && e.updated === draft.updated,
    );
  return {
    draft,
    change,
    replace,
    save,
    commit,
    remove,
    deleted,
    undo,
    backup,
    conflict,
    entries: records.entries,
    message: [records.warning, draftError, message].filter(Boolean).join(" "),
    say,
  };
}
