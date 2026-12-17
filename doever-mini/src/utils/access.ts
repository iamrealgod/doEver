import { cache } from "./cache";

const key = "personalAccess";
const listeners = new Set<(message: string) => void>();

export function code() {
  return cache.get<string>(key) || "";
}

export function onAccessChange(listener: (message: string) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setAccess(value: string, message = "") {
  if (value === code()) return;
  if (value) cache.set(key, value);
  else {
    cache.remove(key);
    cache.remove("voiceNames");
    cache.remove("draft");
  }
  listeners.forEach((fn) => fn(message));
}
