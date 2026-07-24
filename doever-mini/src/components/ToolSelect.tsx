import { useState, type ReactNode } from "react";
import {
  Button,
  Icon,
  Image,
  PageContainer,
  RootPortal,
  ScrollView,
  Text,
  View,
} from "@tarojs/components";
import chevron from "../icons/chevron-right.png";
import "./ToolSelect.css";

type ToolSelectProps<T> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string; description?: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
  tone?: "brand" | "mint" | "blue";
  className?: string;
  children?: ReactNode;
};

export default function ToolSelect<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  tone = "brand",
  className = "",
  children,
}: ToolSelectProps<T>) {
  // 微信每个页面只能挂载一个 page-container，收起动画结束后再卸载。
  const [phase, setPhase] = useState<"closed" | "open" | "closing">("closed");
  const selected = options.findIndex((item) => item.value === value);
  const current = options[selected]?.label ?? "请选择";
  const theme = "tool-select-" + tone;
  const inactive = disabled || !options.length;
  const close = () => setPhase("closing");
  return (
    <>
      <Button
        className={`tool-select-trigger ${theme} ${className}`}
        hoverClass="de-pressed"
        ariaLabel={label + "，" + current}
        disabled={inactive}
        onClick={() => !inactive && setPhase("open")}
      >
        {children ?? <Text className="truncate">{current}</Text>}
        <Image className="tool-select-arrow" src={chevron} />
      </Button>
      {phase !== "closed" && (
        <RootPortal>
          <PageContainer
            show={phase === "open"}
            duration={200}
            overlayStyle="background:rgba(0,0,0,.4)"
            customStyle="border-radius:24px 24px 0 0;overflow:hidden"
            onClickOverlay={close}
            onAfterLeave={() => setPhase("closed")}
          >
            <View className={"tool-select-sheet " + theme}>
              <View className="row tool-select-head">
                <Text className="grow">{label}</Text>
                <Button hoverClass="de-pressed" onClick={close}>
                  取消
                </Button>
              </View>
              <ScrollView
                scrollY
                style={{
                  height: options.length * 56 + "px",
                  maxHeight: "56vh",
                }}
                scrollIntoView={"choice-" + Math.max(0, selected - 2)}
              >
                {options.map((item, index) => (
                  <Button
                    key={item.value}
                    id={"choice-" + index}
                    className={index === selected ? "is-current" : ""}
                    hoverClass="de-pressed"
                    ariaLabel={[
                      item.label,
                      item.description,
                      index === selected && "已选中",
                    ]
                      .filter(Boolean)
                      .join("，")}
                    disabled={inactive}
                    onClick={() => {
                      if (inactive || phase !== "open") return;
                      close();
                      onChange(item.value);
                    }}
                  >
                    <Text>{item.label}</Text>
                    {item.description && (
                      <Text className="tool-select-detail">
                        {item.description}
                      </Text>
                    )}
                    {index === selected && (
                      <Icon
                        type="success_no_circle"
                        size={17}
                        color="currentColor"
                      />
                    )}
                  </Button>
                ))}
              </ScrollView>
            </View>
          </PageContainer>
        </RootPortal>
      )}
    </>
  );
}
