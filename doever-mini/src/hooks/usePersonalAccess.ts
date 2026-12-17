import { useDidShow } from "@tarojs/taro";
import { useEffect, useRef, useState } from "react";
import type { SpeechQuota, Voice } from "../types";
import { code, onAccessChange, setAccess } from "../utils/access";
import { speech } from "../utils/speech";
import { cache } from "../utils/cache";

export function usePersonalAccess(
  mode: "profile" | "reader" | "manual" = "profile",
  local = false,
) {
  const [quota, setQuota] = useState<SpeechQuota>();
  const [voices, setVoices] = useState<Voice[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const version = useRef(0);

  useEffect(() => {
    const unsubscribe = onAccessChange((message) => {
      version.current++;
      setVoices([]);
      setQuota(undefined);
      setChecking(false);
      setError(message);
    });
    return () => {
      version.current++;
      unsubscribe();
    };
  }, []);
  async function connect(value = code()) {
    const access = value.trim();
    if (!access) return;
    let ticket = ++version.current;
    setChecking(true);
    setError("");
    try {
      const usage = await speech<SpeechQuota>("quota", undefined, access);
      if (ticket !== version.current) return;
      if (!usage) throw Error("未取得个人额度，请重试");
      setAccess(access);
      ticket = version.current;
      setQuota(usage);
      if (mode !== "reader") return;
      setChecking(true);
      const roles = await speech<Voice[]>("voices", undefined, access);
      if (ticket !== version.current) return;
      if (!roles?.length) throw Error("暂无可用角色，请稍后重试");
      cache.set(
        "voiceNames",
        Object.fromEntries(roles.map((v) => [v.id, v.name])),
      );
      setVoices(roles);
    } catch (e) {
      if (ticket === version.current) setError((e as Error).message);
    } finally {
      if (ticket === version.current) setChecking(false);
    }
  }
  useDidShow(() => {
    if (mode !== "manual" && !local) void connect();
  });
  return {
    quota,
    voices,
    checking,
    error,
    connect,
    disconnect: () => setAccess(""),
  };
}
