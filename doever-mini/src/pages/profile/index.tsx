import Taro from "@tarojs/taro";
import { View, Input, Button } from "@tarojs/components";
import { useState } from "react";
import { Tabs, Top } from "../../components/Ui";
import { code, speech, toast, allTasks } from "../../utils/speech";
import { cache } from "../../utils/cache";
export default function Profile() {
  const [linked, setLinked] = useState(!!code());
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  async function connect() {
    setBusy(true);
    try {
      await speech("voices", undefined, value);
      cache.set("access", value);
      setLinked(true);
      setValue("");
      toast("已连接");
    } catch (e) {
      toast(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View className="root">
      <Top />
      <View className="heading">我的</View>
      <View className="panel pad">
        <View className="strong">个人访问码</View>
        <View className="note">
          {linked
            ? "已连接 · 访问码保存在本机，可随时退出"
            : "首次使用请填写服务端配置的个人访问码"}
        </View>
        {linked ? (
          <Button
            onClick={() => {
              Taro.getBackgroundAudioManager().stop();
              cache.remove("access");
              cache.remove("draft");
              setLinked(false);
            }}
          >
            退出连接
          </Button>
        ) : (
          <>
            <Input
              className="field"
              password
              value={value}
              placeholder="填写访问码"
              onInput={(e) => setValue(e.detail.value)}
            />
            <Button
              className="primary"
              loading={busy}
              disabled={busy || !value}
              onClick={connect}
            >
              验证并保存
            </Button>
          </>
        )}
      </View>
      <View className="section">我的内容</View>
      <View className="panel">
        <View className="row task" onClick={allTasks}>
          历史任务与收藏 <View>›</View>
        </View>
        <View
          className="row task"
          onClick={() => Taro.navigateTo({ url: "/tts/terms/index" })}
        >
          术语读音 <View>›</View>
        </View>
      </View>
      <View className="note">
        原文与播放进度保存在服务端，生成的音频保存在阿里云
        OSS。请勿输入敏感资料。
      </View>
      <Tabs current="profile" />
    </View>
  );
}
