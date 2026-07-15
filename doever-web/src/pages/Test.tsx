import { useState } from "react";
import { API_URL, modes } from "@/constants";
import { useFeedback } from "@/hooks/useFeedback";
import { request, RequestError } from "@/utils/request";
import type { ApiResponse, TestResult } from "@/types";
export default function Test() {
  const [result, setResult] = useState<ApiResponse<unknown>>();
  const { pending } = useFeedback();
  async function run(mode: string) {
    setResult(undefined);
    try {
      setResult(await request<TestResult>({ url: "/test", params: { mode } }));
    } catch (error) {
      if (error instanceof RequestError) setResult(error.response);
      else throw error;
    }
  }
  return (
    <>
      <h1>接口联调</h1>
      <section>
        <code>
          <b>GET</b> {API_URL}/test
        </code>
        <nav>
          {Object.entries(modes).map(([key, label]) => (
            <button disabled={pending > 0} key={key} onClick={() => run(key)}>
              {label}
            </button>
          ))}
        </nav>
        <h2>响应内容</h2>
        <pre>
          {result
            ? JSON.stringify(result, null, 2)
            : pending
              ? "等待响应…"
              : "选择上方的请求场景，查看服务端返回的 JSON。"}
        </pre>
      </section>
    </>
  );
}
