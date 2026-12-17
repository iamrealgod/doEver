import type { PropsWithChildren } from "react";
import { useLaunch } from "@tarojs/taro";
import { cache } from "./utils/cache";
import "./app.css";
export default function App({ children }: PropsWithChildren) {
  useLaunch(() => {
    // 旧凭证不再有效，避免本机留存。
    cache.remove("access");
  });
  return children;
}
