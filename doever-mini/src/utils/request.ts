import Taro from "@tarojs/taro";
import type { ApiResponse } from "../types";
import { code, setAccess } from "./access";
let pending = 0;
export class RequestError extends Error {
  constructor(
    message: string,
    readonly response?: ApiResponse<unknown>,
  ) {
    super(message);
  }
}
export async function request<T>(
  options: Pick<Taro.request.Option, "method" | "data" | "header"> & {
    url: string;
    silent?: boolean;
    timeout?: number;
  },
) {
  const { silent, ...config } = options;
  if (!silent && ++pending === 1)
    void Taro.showLoading({ title: "请求中", mask: true });
  let message = "";
  try {
    const { data, statusCode } = await Taro.request<ApiResponse<T>>({
      ...config,
      url: API_BASE_URL + options.url,
      timeout: options.timeout ?? 10000,
    });
    if (typeof data?.code !== "number")
      throw new RequestError("接口响应格式异常");
    const sent = config.header?.["X-TTS-Code"];
    if (sent && options.url !== "/tts/quota" && sent !== code())
      throw new RequestError("个人访问码已变更，请重新操作");
    if (data.code === 12001 && sent && sent === code())
      setAccess("", data.message);
    if (statusCode < 200 || statusCode >= 300 || data.code !== 0)
      throw new RequestError(data.message, data);
    message = data.message;
    return data;
  } catch (error) {
    const failure =
      error instanceof RequestError
        ? error
        : new RequestError(
            /timeout/i.test((error as { errMsg?: string }).errMsg || "")
              ? "请求超时"
              : "网络连接失败",
          );
    message = failure.message;
    throw failure;
  } finally {
    if (!silent && --pending === 0) {
      await Taro.hideLoading();
      void Taro.showToast({ title: message, icon: "none" });
    }
  }
}
