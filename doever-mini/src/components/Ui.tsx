import Taro from "@tarojs/taro";
import { Image, View, Text } from "@tarojs/components";
import { Brand } from "./Brand";
import home from "../icons/home.png";
import user from "../icons/user.png";
import search from "../icons/search.png";
import bookmark from "../icons/bookmark.png";
import clock from "../icons/clock.png";
import download from "../icons/download.png";
import copy from "../icons/copy.png";
import right from "../icons/chevron-right.png";
const icons = { home, user, search, bookmark, clock, download, copy, right };
export function Icon({ name }: { name: keyof typeof icons }) {
  return <Image className="icon" src={icons[name]} />;
}
export function Top() {
  const rect = Taro.getMenuButtonBoundingClientRect();
  return (
    <View
      className="brand-bar"
      style={{
        paddingTop: (rect.top || 48) + "px",
        height: (rect.height || 32) + "px",
      }}
    >
      <Brand />
    </View>
  );
}
export function Tabs({ current }: { current: string }) {
  return (
    <View className="tabs">
      {["home", "profile"].map((key, i) => (
        <View
          key={key}
          className={current === key ? "tab on" : "tab"}
          onClick={() => {
            if (key !== current)
              void Taro.reLaunch({ url: "/pages/" + key + "/index" });
          }}
        >
          <Icon name={i === 0 ? "home" : "user"} />{" "}
          <Text>{["首页", "我的"][i]}</Text>
        </View>
      ))}
    </View>
  );
}
