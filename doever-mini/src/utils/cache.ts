import Taro from "@tarojs/taro";
export const cache = {
  get<T>(key: string): T | undefined {
    const value = Taro.getStorageSync("doever:" + key);
    return value === "" ? undefined : value;
  },
  set<T>(key: string, value: T) {
    Taro.setStorageSync("doever:" + key, value);
  },
  remove(key: string) {
    Taro.removeStorageSync("doever:" + key);
  },
};
