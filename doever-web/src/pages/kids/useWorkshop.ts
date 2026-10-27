import { useState } from "react";
export function useWorkshop<T>(
  key: string,
  initial: T,
  valid: (value: unknown) => value is T,
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      if (valid(saved)) return saved;
    } catch {
      /* Storage may be unavailable. */
    }
    return initial;
  });
  const [past, setPast] = useState<T[]>([]),
    [future, setFuture] = useState<T[]>([]);
  const [unsaved, warn] = useState(false);
  function persist(next: T) {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  function edit(next: T) {
    setPast([...past.slice(-47), value]);
    setFuture([]);
    persist(next);
  }
  function undo() {
    if (!past.length) return;
    setPast(past.slice(0, -1));
    setFuture([value, ...future]);
    persist(past[past.length - 1]);
  }
  function redo() {
    if (!future.length) return;
    setPast([...past, value]);
    persist(future[0]);
    setFuture(future.slice(1));
  }
  return {
    value,
    edit,
    unsaved,
    undo: past.length ? undo : undefined,
    redo: future.length ? redo : undefined,
  };
}
export function loadAlbum<T>(
  key: string,
  valid: (value: unknown) => value is T,
) {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(list)) return list.filter(valid);
  } catch {
    /* Use an empty collection until saving is available. */
  }
  return [];
}
