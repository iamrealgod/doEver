import { useSyncExternalStore } from "react";
let state = { pending: 0, message: "" };
const listeners = new Set<() => void>();
export function feedback(delta: number, message = "") {
  state = { pending: state.pending + delta, message };
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function useFeedback() {
  return useSyncExternalStore(subscribe, () => state);
}
