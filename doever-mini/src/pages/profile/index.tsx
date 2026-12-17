import Taro from "@tarojs/taro";
import { View } from "@tarojs/components";
import { Tabs, Top } from "../../components/Ui";
import PersonalAccess from "../../components/PersonalAccess";
import { usePersonalAccess } from "../../hooks/usePersonalAccess";
import { allTasks } from "../../utils/speech";
export default function Profile() {
  const access = usePersonalAccess();
  return (
    <View className="root">
      <Top />
      <View className="heading">我的</View>
      <View className="panel">
        <PersonalAccess access={access} onExit={access.disconnect} />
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
        朗读原文、音频和进度按个人访问码保存。退出后，本机账本与储物清单仍保留。
      </View>
      <Tabs current="profile" />
    </View>
  );
}
