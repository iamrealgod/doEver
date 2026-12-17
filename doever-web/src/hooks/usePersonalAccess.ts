import { useSyncExternalStore } from "react";

// 同一标签页内切换工具可以复用个人码，刷新即失效。
let session = { code: "", revision: 0 };
const subscribers = new Set<() => void>();

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

export function currentAccess() {
  return session;
}

export function usePersonalAccess() {
  return useSyncExternalStore(subscribe, currentAccess);
}

export function setPersonalCode(value: string) {
  const code = value.trim();
  if (session.code === code) return;
  session = { code, revision: session.revision + (session.code ? 1 : 0) };
  subscribers.forEach((notify) => notify());
}

export function invalidateAccess(sent: unknown) {
  if (sent && sent === session.code) setPersonalCode("");
}
