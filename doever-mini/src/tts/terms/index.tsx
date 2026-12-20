import { ToolInput } from "../../components/ToolField";
import Taro from "@tarojs/taro";
import { View, Button } from "@tarojs/components";
import { useState } from "react";
import { cache } from "../../utils/cache";
import { toast } from "../../utils/speech";
export default function Terms() {
  const [rows, setRows] = useState<string[][]>(() =>
    Object.entries(cache.get<Record<string, string>>("terms") || {}),
  );
  function save() {
    const terms: Record<string, string> = Object.create(null);
    for (const [from, to] of rows) {
      if (!from.trim() && !to.trim()) continue;
      if (
        !from.trim() ||
        !to.trim() ||
        terms[from.trim()] ||
        from.trim() === "__proto__"
      )
        return toast("请补全读音，并检查重复词条");
      terms[from.trim()] = to.trim();
    }
    cache.set("terms", terms);
    void Taro.navigateBack();
  }
  return (
    <View>
      <View className="note">
        只改变朗读发音，保留原文。例如将 FutureTask 读作 Future
        Task。词典保存在本机，最多 40 条。
      </View>
      {rows.map((row, i) => (
        <View className="row" key={i}>
          {row.map((v, j) => (
            <ToolInput
              className="field grow"
              key={j}
              maxlength={j ? 80 : 60}
              placeholder={j ? "读作" : "原词"}
              value={v}
              onInput={(e) => {
                const value = e.detail.value;
                setRows((old) =>
                  old.map((r, k) =>
                    k === i ? r.map((s, l) => (l === j ? value : s)) : r,
                  ),
                );
              }}
            />
          ))}
          <View
            className="hit"
            onClick={() => setRows(rows.filter((_, k) => k !== i))}
          >
            ×
          </View>
        </View>
      ))}
      <Button
        disabled={rows.length >= 40}
        onClick={() => setRows([...rows, ["", ""]])}
      >
        ＋ 添加词条
      </Button>
      <Button className="primary" onClick={save}>
        保存
      </Button>
    </View>
  );
}
