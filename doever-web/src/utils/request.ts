import axios from "axios";
import { API_URL } from "@/constants";
import { feedback } from "@/hooks/useFeedback";
import type { ApiResponse } from "@/types";

export class RequestError extends Error {
  constructor(
    message: string,
    readonly response?: ApiResponse<unknown>,
  ) {
    super(message);
  }
}
const client = axios.create({ baseURL: API_URL, timeout: 10000 });
client.interceptors.request.use((config) => {
  if (!config.silent) feedback(1);
  return config;
});
declare module "axios" {
  interface AxiosRequestConfig {
    silent?: boolean;
  }
}
function fail(
  silent: boolean | undefined,
  message: string,
  body?: ApiResponse<unknown>,
): never {
  if (!silent) feedback(-1, message);
  throw new RequestError(message, body);
}
client.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (typeof body?.code !== "number")
      fail(response.config.silent, "接口响应格式异常");
    if (body.code !== 0) fail(response.config.silent, body.message, body);
    if (!response.config.silent) feedback(-1, body.message);
    return response;
  },
  (error) => {
    const body = error.response?.data;
    if (typeof body?.code === "number")
      fail(error.config?.silent, body.message, body);
    fail(
      error.config?.silent,
      error.code === "ECONNABORTED"
        ? "请求超时"
        : error.response
          ? "服务请求失败"
          : "网络连接失败，请检查服务地址",
    );
  },
);
export async function request<T>(config: import("axios").AxiosRequestConfig) {
  return (await client.request<ApiResponse<T>>(config)).data;
}
