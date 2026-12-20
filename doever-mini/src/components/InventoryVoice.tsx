import { Button, View } from "@tarojs/components";
import { useDidHide } from "@tarojs/taro";
import { useEffect, useRef, useState } from "react";
import { useRecording } from "../hooks/useRecording";
import { usePersonalAccess } from "../hooks/usePersonalAccess";
import { code } from "../utils/access";
import { clock, transcribe } from "../utils/speech";
import PersonalAccess from "./PersonalAccess";

export default function InventoryVoice({
  search,
  onResult,
}: {
  search?: boolean;
  onResult: (text: string) => void;
}) {
  const recorder = useRecording(60000, false);
  const access = usePersonalAccess("manual");
  const [login, ask] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const revision = useRef(0);
  const intent = useRef<"submit" | "discard" | "hold">("hold");
  const result = useRef(onResult);
  result.current = onResult;
  const active = recorder.state !== "idle";
  const canStop = recorder.state === "recording" || recorder.state === "paused";
  useDidHide(() => {
    intent.current = "discard";
    revision.current++;
    wait(false);
  });
  useEffect(
    () => () => {
      revision.current++;
    },
    [],
  );
  async function submit(path: string) {
    if (!code()) {
      ask(true);
      return;
    }
    const ticket = ++revision.current;
    wait(true);
    warn("");
    try {
      const text = await transcribe(
        path,
        code(),
        () => ticket === revision.current,
      );
      if (ticket !== revision.current) return;
      recorder.clear();
      result.current(text);
    } catch (e) {
      if (ticket !== revision.current) return;
      if (!code()) ask(true);
      else warn((e as Error).message);
    } finally {
      if (ticket === revision.current) wait(false);
    }
  }
  useEffect(() => {
    if (active || !recorder.file) return;
    const action = intent.current;
    intent.current = "hold";
    if (action === "discard") recorder.clear();
    if (action === "submit") void submit(recorder.file.path);
  }, [active, recorder.file]);
  return (
    <View>
      {active || busy || recorder.file ? (
        <>
          <View className="row">
            <Button
              className="grow inv-talk"
              disabled={busy || (active && !canStop)}
              hoverClass="de-pressed"
              onClick={() => {
                if (recorder.file) void submit(recorder.file.path);
                else {
                  intent.current = "submit";
                  recorder.stop();
                }
              }}
            >
              {busy
                ? "正在转写…"
                : recorder.file
                  ? "转写录音"
                  : canStop
                    ? clock(recorder.seconds) + " 完成"
                    : "准备中"}
            </Button>
            <Button
              hoverClass="de-pressed"
              disabled={active && !canStop}
              onClick={() => {
                revision.current++;
                intent.current = "discard";
                wait(false);
                warn("");
                if (active) recorder.stop();
                else recorder.clear();
              }}
            >
              取消
            </Button>
          </View>
          {active && (
            <View className="hint">最长 60 秒，点完成后上传云端转写</View>
          )}
        </>
      ) : (
        <Button
          className="inv-talk"
          hoverClass="de-pressed"
          onClick={() => {
            if (!code()) {
              ask(true);
              return;
            }
            ask(false);
            warn("");
            intent.current = "hold";
            void recorder.start();
          }}
        >
          <View className="mic" />
          {search ? "语音查找" : "语音填表"}
        </Button>
      )}
      {error && <View className="inv-error">{error}</View>}
      {login && !code() && (
        <PersonalAccess access={access} onExit={access.disconnect} />
      )}
    </View>
  );
}
