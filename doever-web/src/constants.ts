export const API_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:18080/api" : "/api");
export const modes = {
  success: "正常请求",
  error: "业务异常",
  invalid: "参数校验",
} as const;
