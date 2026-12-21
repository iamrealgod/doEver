import { ToolInput } from "./ToolField";
import { Button, Text, View } from "@tarojs/components";
import { useState } from "react";
import { useDailyGuest } from "../hooks/useDailyGuest";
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
  const [input, setInput] = useState<string | null>("");
  const linked = code();
  const isGuest = linked.startsWith("G-");
  const guest = useDailyGuest(!linked);
  const value = input ?? guest;
  const uses = quota ? Math.max(0, quota.maxUses - quota.usedUses) : 0;
  const seconds = quota
    ? Math.max(0, quota.maxMinutes * 60 - quota.usedSeconds)
    : 0;
  return (
    <View className="speech-access">
      <View className="row">
        <View className="strong">
          {isGuest
            ? "游客码已连接"
            : linked
              ? "个人访问码已连接"
              : "个人访问码"}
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
          <View className="hint">
            {isGuest ? "今日游客共享朗读额度" : "云端朗读额度"}
          </View>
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
            {isGuest && "退出或零点换码后，无法再查看本次朗读记录。"}
          </View>
        </>
      )}
      {!linked && (
        <>
          <View className="hint">验证后存于本机，小程序各工具共用。</View>
          <View className="row">
            <ToolInput
              className="field grow"
              password
              maxlength={-1}
              value={value}
              disabled={checking}
              placeholder="输入个人访问码"
              onInput={(e) => setInput(e.detail.value)}
            />
            <Button
              className="primary"
              disabled={checking || !value.trim()}
              loading={checking}
              onClick={async () => {
                await connect(value);
                if (code()) setInput("");
              }}
            >
              {checking ? "验证中" : "验证"}
            </Button>
          </View>
          {guest && (
            <>
              <Button
                className="daily-guest"
                hoverClass="de-pressed"
                disabled={checking}
                onClick={() => setInput(null)}
              >
                <Text>
                  每日游客码：<Text className="guest-code">{guest}</Text>
                </Text>
                <Text className="guest-fill">
                  {value.trim().toUpperCase() === guest ? "已填入" : "一键填入"}
                </Text>
              </Button>
              <View className="hint">游客共享当日额度，北京时间零点更新。</View>
            </>
          )}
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
