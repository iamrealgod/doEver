import { useDidShow } from "@tarojs/taro";
import { useEffect, useRef, useState } from "react";
import type { SpeechQuota, Voice } from "../types";
import { code, speech } from "../utils/speech";
import { cache } from "../utils/cache";
import { RequestError } from "../utils/request";
import { snapshot, stopDeleted } from "../utils/playback";

export function useSpeechAccess(local = false) {
  const [quota, setQuota] = useState<SpeechQuota>();
  const [voices, setVoices] = useState<Voice[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const version = useRef(0);

  function disconnect(message = "") {
    version.current++;
    const current = snapshot().id;
    if (current) stopDeleted(current);
    cache.remove("access");
    setVoices([]);
    setQuota(undefined);
    setChecking(false);
    setError(message);
  }
  async function connect(value = code()) {
    const access = value.trim();
    if (!access) return;
    const ticket = ++version.current;
    setChecking(true);
    setError("");
    try {
      const [usage, roles] = await Promise.all([
        speech<SpeechQuota>("quota", undefined, access),
        speech<Voice[]>("voices", undefined, access),
      ]);
      if (ticket !== version.current) return;
      if (!roles.length) throw Error("暂无可用角色，请稍后重试");
      cache.set(
        "voiceNames",
        Object.fromEntries(roles.map((v) => [v.id, v.name])),
      );
      cache.set("access", access);
      setQuota(usage);
      setVoices(roles);
    } catch (e) {
      if (ticket !== version.current) return;
      if (e instanceof RequestError && e.response?.code === 12001)
        disconnect(e.message);
      else setError((e as Error).message);
    } finally {
      if (ticket === version.current) setChecking(false);
    }
  }
  useDidShow(() => {
    if (!local) void connect();
  });
  useEffect(
    () => () => {
      version.current++;
    },
    [],
  );
  return { quota, voices, checking, error, connect, disconnect };
}
