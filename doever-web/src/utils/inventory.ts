import type {
  InventoryDraft,
  Place,
  Shelf,
  StoredItem,
} from "./inventory/types";

export const roomIdeas = ["客厅", "卧室", "书房", "厨房", "玄关", "卫生间"];
export const limits = { name: 40, room: 20, spot: 60, note: 80, batch: 800 };
const delimiters = /[、,，;\n；]/;
const limit = 1000;

export class InventoryError extends Error {
  field?: keyof InventoryDraft;
  constructor(message: string, field?: keyof InventoryDraft) {
    super(message);
    this.field = field;
  }
}

function fold(value: string) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

export function placeKey(place: Place) {
  return JSON.stringify([fold(place.room), fold(place.spot)]);
}

export function itemKey(item: StoredItem) {
  return JSON.stringify([placeKey(item), fold(item.name)]);
}

function check(items: StoredItem[]) {
  if (!Array.isArray(items) || items.length > limit)
    throw new InventoryError("最多保存 1000 条，请先整理现有清单");
  const seen = new Set<string>();
  for (const item of items) {
    if (
      item.photo !== undefined &&
      (typeof item.photo !== "string" || !item.photo || item.photo.length > 512)
    )
      throw new InventoryError("照片记录异常，请检查本机存储");
    for (const field of ["name", "room", "spot", "note"] as const) {
      const text = item[field];
      if (
        typeof text !== "string" ||
        (!text && field !== "note") ||
        text !== text.trim() ||
        text.length > limits[field] ||
        /[\r\n]/.test(text)
      )
        throw new InventoryError("请核对物品和位置", field);
    }
    if (delimiters.test(item.name))
      throw new InventoryError("每条只保留一种物品", "name");
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 9999
    )
      throw new InventoryError("数量请填 1 到 9999 的整数", "quantity");
    const key = itemKey(item);
    if (seen.has(key))
      throw new InventoryError(
        "同一位置有重复的「" + item.name + "」，请修改名称、位置或原有数量",
        "name",
      );
    seen.add(key);
  }
  return items;
}

export function readInventory(data?: string): StoredItem[] {
  return data === undefined ? [] : check(JSON.parse(data));
}

export function blankDraft(place?: Place): InventoryDraft {
  return {
    room: place?.room ?? "",
    spot: place?.spot ?? "",
    name: "",
    note: "",
    quantity: "1",
  };
}

export function saveItems(items: StoredItem[], draft: InventoryDraft) {
  const { edit, move } = draft;
  const place = {
    room: draft.room.trim() || "未分房间",
    spot: draft.spot.trim(),
  };
  if (!move && !draft.name.trim())
    throw new InventoryError("请填写物品名称", "name");
  if (!place.spot)
    throw new InventoryError("请写下具体位置，例如电视柜左边第二格", "spot");
  if (move) {
    if (placeKey(move) === placeKey(place))
      throw new InventoryError("请换一个房间或位置", "spot");
    const previous = placeKey(move);
    const staying = items.filter((item) => placeKey(item) !== previous);
    const moved = items
      .filter((item) => placeKey(item) === previous)
      .map((item) => ({ ...item, ...place }));
    try {
      return check([...moved, ...staying]);
    } catch (error) {
      if (error instanceof InventoryError && error.field === "name")
        error.field = "spot";
      throw error;
    }
  }
  const names = draft.name
    .split(delimiters)
    .map((n) => n.trim())
    .filter(Boolean);
  if (!names.length) throw new InventoryError("请填写物品名称", "name");
  if (names.some((n) => n.length > limits.name))
    throw new InventoryError("每个名称最多 40 个字符", "name");
  if (edit && names.length !== 1)
    throw new InventoryError("编辑时请保留一个物品名", "name");
  if (!/^\d{1,4}$/.test(draft.quantity))
    throw new InventoryError("数量请填 1 到 9999 的整数", "quantity");
  const added = names.map((name) => ({
    ...place,
    ...(draft.photo ? { photo: draft.photo } : {}),
    name,
    quantity: Number(draft.quantity),
    note: draft.note.trim(),
  }));
  return check([...added, ...items.filter((item) => item !== edit)]);
}

export function findItems(items: StoredItem[], query = "", room = "") {
  const rooms = new Map<string, { name: string; count: number }>();
  const shelves = new Map<string, Shelf>();
  const terms = fold(query).split(" ");
  let count = 0;
  for (const item of items) {
    const key = fold(item.room);
    const drawer = rooms.get(key) ?? { name: item.room, count: 0 };
    drawer.count += item.quantity;
    rooms.set(key, drawer);
    if (room && fold(room) !== key) continue;
    const text = fold([item.name, item.note, item.room, item.spot].join(" "));
    if (!terms.every((term) => text.includes(term))) continue;
    count += item.quantity;
    const address = placeKey(item);
    const shelf = shelves.get(address) ?? {
      room: item.room,
      spot: item.spot,
      items: [],
    };
    shelf.items.push(item);
    shelves.set(address, shelf);
  }
  return { rooms: [...rooms.values()], shelves: [...shelves.values()], count };
}

export function locationText(item: StoredItem) {
  return (
    item.name + " × " + item.quantity + "　" + item.room + " → " + item.spot
  );
}
