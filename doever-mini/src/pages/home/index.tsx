import { View, Text } from "@tarojs/components";
import { Tabs, Top } from "../../components/Ui";
export default function Home() {
  return (
    <View className="root">
      <Top />
      <View className="row heading">
        <Text>工作台</Text>
      </View>
      <Tabs current="home" />
    </View>
  );
}
