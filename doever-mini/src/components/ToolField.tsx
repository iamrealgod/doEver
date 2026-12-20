import { Input, Textarea } from "@tarojs/components";
import { useState, type ComponentProps } from "react";
import "./ToolField.css";

function useField(className = "", disabled = false) {
  const [focused, setFocused] = useState(false);
  return {
    className: [
      "tool-field",
      className,
      disabled ? "is-disabled" : focused ? "de-focus" : "",
    ].join(" "),
    placeholderClass: "tool-placeholder",
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  };
}

export function ToolInput(props: ComponentProps<typeof Input>) {
  const field = useField(props.className, props.disabled);
  return <Input {...props} {...field} />;
}

export function ToolTextarea(props: ComponentProps<typeof Textarea>) {
  const field = useField(props.className, props.disabled);
  return <Textarea {...props} {...field} />;
}
