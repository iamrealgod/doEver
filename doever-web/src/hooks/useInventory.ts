import { useMemo, useState } from "react";
import {
  blankDraft,
  findItems,
  InventoryError,
  readInventory,
  roomIdeas,
  saveItems,
} from "../utils/inventory";
import type {
  InventoryDraft,
  InventoryStore,
  StoredItem,
} from "../utils/inventory/types";

function load(store: InventoryStore) {
  try {
    const data = store.read();
    return { data, items: readInventory(data), failed: false };
  } catch {
    return { data: undefined, items: [], failed: true };
  }
}

export function useInventory(store: InventoryStore) {
  const [snapshot, setSnapshot] = useState(() => load(store));
  const { items, failed } = snapshot;
  const [draft, setDraft] = useState<InventoryDraft | null>(() =>
    items.length || failed ? null : blankDraft(),
  );
  const [before, remember] = useState<StoredItem[]>();
  const [error, warn] = useState<InventoryError>();
  const [stale, setStale] = useState(false);
  const [message, say] = useState("");
  const [room, filter] = useState("");
  const [query, search] = useState("");
  const [shown, setShown] = useState(36);
  const [expanded, expand] = useState(false);
  const all = useMemo(() => findItems(items), [items]);
  const matches = useMemo(
    () => (query || room ? findItems(items, query, room) : all),
    [query, room, items, all],
  );
  const rooms = items.length
    ? all.rooms
    : roomIdeas.map((name) => ({ name, count: 0 }));
  const visible = [];
  let remaining = shown;
  for (const shelf of matches.shelves) {
    if (remaining <= 0) break;
    visible.push({ shelf, rows: shelf.items.slice(0, remaining) });
    remaining -= shelf.items.length;
  }

  function edit(next: InventoryDraft | null) {
    setDraft(next);
    warn(undefined);
    say("");
  }
  function change(patch: Partial<InventoryDraft>) {
    if (draft) edit({ ...draft, ...patch });
  }
  function browse(value = "", inRoom = "") {
    setShown(36);
    search(value);
    filter(inRoom);
    say("");
  }
  function select(name: string) {
    if (draft) change({ room: name });
    else browse("", name === room ? "" : name);
  }

  function commit(next: StoredItem[], success: string, undo = false) {
    try {
      // 校验读取时的快照，防止旧标签页的修改或撤销覆盖新数据。
      if (store.read() !== snapshot.data) {
        setStale(true);
        return false;
      }
      const data = JSON.stringify(next);
      store.write(data);
      remember(undo ? undefined : items);
      setSnapshot({ data, items: next, failed: false });
      edit(null);
      browse();
      say(success);
      return true;
    } catch {
      warn(new InventoryError("保存失败，请检查本机存储空间和权限后重试"));
      return false;
    }
  }

  function save() {
    if (!draft) return false;
    try {
      const next = saveItems(items, draft);
      return commit(
        next,
        draft.move
          ? "已搬动 " + draft.move.items.length + " 种物品"
          : draft.edit
            ? "已更新物品"
            : "已收纳 " + (next.length - items.length) + " 种物品",
      );
    } catch (e) {
      warn(
        e instanceof InventoryError
          ? e
          : new InventoryError("保存失败，请检查输入后重试"),
      );
      return false;
    }
  }

  function reload() {
    const next = load(store);
    setSnapshot(next);
    setStale(false);
    remember(undefined);
    browse();
    edit(next.items.length || next.failed ? null : blankDraft());
  }

  const active = draft ? draft.room : room;
  return {
    before,
    items,
    all,
    draft,
    edit,
    change,
    save,
    reload,
    query,
    room,
    browse,
    select,
    message,
    say,
    error,
    matches,
    visible,
    hasMore: remaining < 0 || visible.length < matches.shelves.length,
    more: () => setShown(shown + 36),
    rooms: expanded ? rooms : rooms.slice(0, 6),
    active,
    expandable: rooms.length > 6,
    expanded,
    expand,
    blocked: failed
      ? "读取本机清单失败，原记录已保留"
      : stale
        ? "清单已在别处更新，请重新载入后再操作"
        : "",
    remove: () =>
      draft?.edit &&
      commit(
        items.filter((item) => item !== draft.edit),
        "已删除物品",
      ),
    undo: before ? () => commit(before, "已撤销", true) : undefined,
  };
}
