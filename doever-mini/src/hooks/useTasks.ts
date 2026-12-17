import { useDidShow, useDidHide } from "@tarojs/taro";
import { useState, useRef, useEffect } from "react";
import type { SpeechTask } from "../types";
import { history, active, speech } from "../utils/speech";
import { code, onAccessChange } from "../utils/access";
export function useTasks(resume = false) {
  const [items, setItems] = useState<SpeechTask[]>([]);
  const [last, setLast] = useState<SpeechTask>();
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const loaded = useRef<SpeechTask[]>([]);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  function stop() {
    seq.current++;
    clearTimeout(timer.current);
  }
  useEffect(
    () =>
      onAccessChange((message) => {
        stop();
        loaded.current = [];
        setItems([]);
        setMore(false);
        setLast(undefined);
        setError(message);
      }),
    [],
  );
  async function refresh(offset = 0, polling = false) {
    stop();
    const ticket = seq.current;
    if (!code()) {
      loaded.current = [];
      setItems([]);
      setLast(undefined);
      setError("请先在“我的”中填写个人访问码");
      return;
    }
    try {
      const [rows, recent] = await Promise.all([
        history(offset),
        resume
          ? speech<SpeechTask[]>("tasks?resume=true")
          : Promise.resolve([]),
      ]);
      if (ticket !== seq.current) return;
      setError("");
      if (!polling || loaded.current.length <= 30) setMore(rows.length === 30);
      const previous = loaded.current;
      const next = offset
        ? [
            ...previous,
            ...rows.filter((x) => !previous.some((y) => x.id === y.id)),
          ]
        : polling && rows.length === 30
          ? [
              ...rows,
              ...previous
                .slice(30)
                .filter((x) => !rows.some((y) => x.id === y.id)),
            ]
          : rows;
      loaded.current = next;
      setItems(next);
      setLast(recent[0] || next.find((t) => t.status === "COMPLETED"));
      if (next.some(active))
        timer.current = setTimeout(() => void refresh(0, true), 3000);
    } catch (e) {
      if (ticket === seq.current) setError((e as Error).message);
    }
  }
  useDidShow(() => {
    void refresh();
  });
  useDidHide(stop);
  useEffect(() => stop, []);
  return { items, last, error, refresh, more };
}
