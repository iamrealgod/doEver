import Taro from "@tarojs/taro";
import { View } from "@tarojs/components";
import { Tabs, Top } from "../../components/Ui";
import SpeechAccess from "../../components/SpeechAccess";
import { useSpeechAccess } from "../../hooks/useSpeechAccess";
import { allTasks } from "../../utils/speech";
import { cache } from "../../utils/cache";
export default function Profile() {
  const access = useSpeechAccess();
  return (
    <View className="root">
      <Top />
      <View className="heading">我的</View>
      <View className="panel">
        <SpeechAccess
          access={access}
          onExit={() => {
            access.disconnect();
            cache.remove("draft");
          }}
        />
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
        云端原文、音频与播放进度按语音访问码保存。请勿输入敏感资料。
      </View>
      <Tabs current="profile" />
    </View>
  );
}
