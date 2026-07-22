import { Brand } from "../../components/Brand";
import { useState } from "react";
import { Button, Text } from "@tarojs/components";
import { request, RequestError } from "../../utils/request";
import { cache } from "../../utils/cache";
import type { TestResult } from "../../types";
export default function Test() {
  const [output, setOutput] = useState("选择请求场景，查看响应。");
  async function run(mode: string) {
    try {
      const body = await request<TestResult>({ url: "/test", data: { mode } });
      setOutput(JSON.stringify(body, null, 2));
      if (body.data) cache.set("lastSuccess", body.data.time);
    } catch (error) {
      if (error instanceof RequestError)
        setOutput(
          error.response
            ? JSON.stringify(error.response, null, 2)
            : error.message,
        );
      else throw error;
    }
  }
  return (
    <>
      <Brand />
      <Text className="title">GET /api/test</Text>
      {Object.entries({
        success: "正常请求",
        error: "业务异常",
        invalid: "参数校验",
      }).map(([mode, label]) => (
        <Button
          key={mode}
          className={mode === "success" ? "primary" : ""}
          onClick={() => run(mode)}
        >
          {label}
        </Button>
      ))}
      <Text selectable className="result">
        {output}
      </Text>
    </>
  );
}
