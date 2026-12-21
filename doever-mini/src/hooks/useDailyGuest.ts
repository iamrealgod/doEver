import { useDidHide, useDidShow } from "@tarojs/taro";
import { useEffect, useState } from "react";
import type { DailyGuest } from "../types";
import { request } from "../utils/request";

export function useDailyGuest(enabled: boolean) {
  const [visible, setVisible] = useState(true);
  const [guest, setGuest] = useState("");
  useDidShow(() => setVisible(true));
  useDidHide(() => setVisible(false));

  useEffect(() => {
    if (!visible || !enabled) {
      setGuest("");
      return;
    }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const { data } = await request<DailyGuest>({
          url: "/agent/guest",
          silent: true,
        });
        if (stopped) return;
        // expiresAt 指向当日最后一秒，按服务端时区在下一秒刷新。
        const delay = data ? Date.parse(data.expiresAt) + 1000 - Date.now() : 0;
        setGuest(data && delay > 0 ? data.code : "");
        timer = setTimeout(refresh, delay > 0 ? Math.min(delay, 60000) : 60000);
      } catch {
        if (stopped) return;
        setGuest("");
        timer = setTimeout(refresh, 60000);
      }
    }
    void refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [enabled, visible]);

  return guest;
}
