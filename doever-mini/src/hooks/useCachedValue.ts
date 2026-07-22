import { useDidShow } from "@tarojs/taro";
import { useState } from "react";
import { cache } from "../utils/cache";

export function useCachedValue<T>(key: string) {
  const [value, setValue] = useState<T>();
  useDidShow(() => setValue(cache.get<T>(key)));
  return value;
}
