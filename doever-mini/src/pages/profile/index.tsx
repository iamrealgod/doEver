import { View } from "@tarojs/components";
import { Tabs, Top } from "../../components/Ui";
export default function Profile() {
  return (
    <View className="root">
      <Top />
      <View className="heading">我的</View>
      <Tabs current="profile" />
    </View>
  );
}
