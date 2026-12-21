import axios from "axios";
import { API_URL } from "@/constants";
import { feedback } from "@/hooks/useFeedback";
import { invalidateAccess } from "@/hooks/usePersonalAccess";
import type {
  AgentStreamOptions,
  ApiResponse,
  TwinStreamOptions,
} from "@/types";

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
    if (body?.code === 12001)
      invalidateAccess(response.config.headers.get("X-TTS-Code"));
    if (body?.code === 13001)
      invalidateAccess(response.config.headers.get("X-Agent"));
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

// 公开短码只用于换取本次登录的凭证，各工具复用同一份凭证。
export async function resolveAccessCode(input: string, signal?: AbortSignal) {
  const code = input.trim();
  if (!/^G-[A-Z0-9]{6}$/i.test(code)) return code;
  const { data } = await request<string>({
    url: "/agent/guest/session",
    method: "POST",
    data: { code: code.toUpperCase() },
    silent: true,
    signal,
  });
  if (!data) throw Error("游客码暂不可用，请稍后重试");
  return data;
}

export async function readSpeechAudio(path: string) {
  const { data } = await axios.get<Blob>(API_URL + path, {
    responseType: "blob",
    timeout: 60000,
  });
  if (data.type !== "audio/mpeg" || !data.size) throw Error("音频不可用");
  return data;
}

export async function agentRequest<T>(
  path: string,
  token: string,
  data?: unknown,
  method?: string,
) {
  return (
    await request<T>({
      url: "/agent" + path,
      headers: { [path.startsWith("/admin") ? "X-Admin" : "X-Agent"]: token },
      method: method ?? (data === undefined ? "GET" : "POST"),
      data,
      timeout: 195000,
      silent: true,
    })
  ).data as T;
}

// 签名地址由服务端按作品授权。直接读取图片，避免携带站点凭证。
export async function readWorkImage(url: string, signal: AbortSignal) {
  let blob: Blob;
  try {
    const source = new URL(url);
    if (source.protocol !== "https:" || source.username || source.password)
      throw Error();
    const res = await fetch(source, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    });
    if (!res.ok) throw Error();
    blob = await res.blob();
    if (!blob.size) throw Error();
  } catch {
    throw Error(
      "原图读取失败，可能是网络或跨域限制。请先在作品卡下载原图，再到图片压缩中选图。",
    );
  }
  return new File([blob], "DoEver.png", { type: blob.type });
}

export async function ollamaRequest<T>(
  address: string,
  path: "/api/tags" | "/api/chat" | "/api/show",
  body?: unknown,
) {
  const url = localURL(address);
  try {
    const res = await fetch(url.origin + path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(body ? 180000 : 5000),
    });
    if (!res.ok) throw Error();
    return (await res.json()) as T;
  } catch {
    throw Error(
      "本机 Ollama 暂不可用，请检查服务、浏览器权限和 OLLAMA_ORIGINS",
    );
  }
}

function localURL(address: string) {
  const url = new URL(address);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw Error("请使用本机回环地址");
  return url;
}

import { readAgentStream, readTwinStream } from "@/utils/agentStream";

export async function streamTwin({
  signal,
  onChunk,
  ...body
}: TwinStreamOptions) {
  const abort = AbortSignal.any([signal, AbortSignal.timeout(120000)]);
  try {
    const response = await fetch(
      API_URL.replace(/\/$/, "") + "/twin/chat/stream",
      {
        method: "POST",
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
        signal: abort,
        redirect: "error",
        credentials: "omit",
      },
    );
    if (!response.body) throw Error("分身暂时无法回答，请重试。");
    return await readTwinStream(response.body, onChunk);
  } catch (error) {
    if (signal.aborted) throw Error("已停止生成");
    if (abort.aborted) throw Error("回答超时，请重试。");
    if (error instanceof TypeError || error instanceof SyntaxError)
      throw Error("分身连接中断，请重试。");
    throw error;
  }
}
export async function streamAgent({
  tools,
  code,
  model,
  messages,
  thinking,
  signal,
  local,
  onChunk,
}: AgentStreamOptions) {
  const abort = AbortSignal.any([signal, AbortSignal.timeout(190000)]);
  const url = local
    ? localURL(local.address).origin + "/api/chat"
    : API_URL.replace(/\/$/, "") + "/agent/chat/stream";
  const payload = local
    ? {
        messages,
        model: local.tag,
        stream: true,
        think: !local.supports
          ? undefined
          : local.tag.startsWith("gpt-oss")
            ? thinking
              ? "high"
              : "low"
            : thinking,
      }
    : { model, messages, thinking, tools };
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (!local) headers["X-Agent"] = code;
  try {
    const res = await fetch(url, {
      method: "POST",
      body: JSON.stringify(payload),
      headers,
      signal: abort,
      redirect: "error",
      credentials: "omit",
    });
    if (!res.ok || !res.body) throw Error("服务暂不可用，请稍后重试");
    return await readAgentStream(res.body, !!local, onChunk);
  } catch (e) {
    if (signal.aborted) throw Error("已停止生成");
    if (abort.aborted) throw Error("模型响应超时");
    if (local) throw Error("本机 Ollama 暂不可用，请检查模型和连接");
    if (e instanceof TypeError) throw Error("连接中断，请检查网络后重试");
    throw e;
  }
}
