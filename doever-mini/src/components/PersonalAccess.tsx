import { ToolInput } from "./ToolField";
import { Button, Text, View } from "@tarojs/components";
import { useState } from "react";
import type { usePersonalAccess } from "../hooks/usePersonalAccess";
import { clock } from "../utils/speech";
import { code } from "../utils/access";
import "./PersonalAccess.css";

export default function PersonalAccess({
  access,
  onExit,
  disabled,
}: {
  access: ReturnType<typeof usePersonalAccess>;
  onExit: () => void;
  disabled?: boolean;
}) {
  const { quota, error, checking, connect } = access;
  const [value, setValue] = useState("");
  const linked = !!code();
  const uses = quota ? Math.max(0, quota.maxUses - quota.usedUses) : 0;
  const seconds = quota
    ? Math.max(0, quota.maxMinutes * 60 - quota.usedSeconds)
    : 0;
  return (
    <View className="speech-access">
      <View className="row">
        <View className="strong">
          {linked ? "个人访问码已连接" : "个人访问码"}
        </View>
        {linked && (
          <Button
            className="exit"
            disabled={disabled || checking}
            onClick={onExit}
          >
            退出登录
          </Button>
        )}
      </View>
      {quota && (
        <>
          <View className="hint">云端朗读额度</View>
          <View className="grid meters">
            <View>
              剩余 <Text>{uses}</Text> / {quota.maxUses} 次
              <View className="track">
                <View style={{ width: (100 * uses) / quota.maxUses + "%" }} />
              </View>
            </View>
            <View>
              剩余 <Text>{clock(Math.ceil(seconds))}</Text> / {quota.maxMinutes}{" "}
              分钟
              <View className="track">
                <View
                  style={{
                    width: (100 * seconds) / (quota.maxMinutes * 60) + "%",
                  }}
                />
              </View>
            </View>
          </View>
          <View className="hint">
            {uses && seconds
              ? "单次最多 " +
                quota.maxMinutesPerTask +
                " 分钟，复用已有音频不扣额度。"
              : "额度已用完，可复用已有音频，或更换访问码。"}
          </View>
        </>
      )}
      {!linked && (
        <>
          <View className="hint">
            使用 AI 创作助手签发的个人访问码。验证后存于本机，小程序各工具共用。
          </View>
          <View className="row">
            <ToolInput
              className="field grow"
              password
              maxlength={-1}
              value={value}
              disabled={checking}
              placeholder="输入个人访问码"
              onInput={(e) => setValue(e.detail.value)}
            />
            <Button
              className="primary"
              disabled={checking || !value.trim()}
              loading={checking}
              onClick={async () => {
                await connect(value);
                if (code()) setValue("");
              }}
            >
              {checking ? "验证中" : "验证"}
            </Button>
          </View>
        </>
      )}
      {error && (
        <View className="row issue">
          <Text>{error}</Text>
          {linked && (
            <Button
              className="exit"
              disabled={checking || disabled}
              onClick={() => void connect()}
            >
              重试
            </Button>
          )}
        </View>
      )}
      {checking && linked && <View className="hint">正在刷新额度…</View>}
    </View>
  );
}
