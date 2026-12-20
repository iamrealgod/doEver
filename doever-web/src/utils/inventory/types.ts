export type Place = { room: string; spot: string };
export type StoredItem = Place & {
  photo?: string;
  name: string;
  quantity: number;
  note: string;
};
export type Shelf = Place & { items: StoredItem[] };
export type InventoryDraft = Place & {
  photo?: string;
  name: string;
  quantity: string;
  note: string;
  edit?: StoredItem;
  move?: Shelf;
};

export type InventoryStore = {
  read: () => string | undefined;
  write: (data: string) => void;
};
