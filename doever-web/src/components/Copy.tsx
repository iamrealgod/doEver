import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

export function Copy({ text }: { text: string }) {
  const [label, setLabel] = useState("复制");
  useEffect(() => {
    if (label === "复制") return;
    const t = setTimeout(() => setLabel("复制"), 1600);
    return () => clearTimeout(t);
  }, [label]);
  return (
    <button
      className="copy-answer"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setLabel("已复制");
        } catch {
          setLabel("复制失败");
        }
      }}
    >
      <Icon name={label === "已复制" ? "check" : "copy"} />
      {label}
    </button>
  );
}
