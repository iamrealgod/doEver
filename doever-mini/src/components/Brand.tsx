import { Image } from "@tarojs/components";
import logo from "../logo.png";

export function Brand() {
  return <Image className="logo" mode="widthFix" src={logo} />;
}
