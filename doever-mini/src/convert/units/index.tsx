import { ToolInput } from "../../components/ToolField";
import { useState } from "react";
import Taro from "@tarojs/taro";
import { View, Text } from "@tarojs/components";
import ToolSelect from "../../components/ToolSelect";
import { convert, examples, groups, units } from "../../utils/units";
import { useToolShare } from "../../hooks/useToolShare";
export default function Convert() {
  useToolShare("convert");
  const [raw, edit] = useState("180"),
    [base, choose] = useState("cm");
  const { rows, error, group, id } = convert(raw, base);
  const options = units
    .filter((u) => u.group === group)
    .map((u) => ({ value: u.id, label: u.id, description: u.name }));
  function change(v: string, b: string) {
    choose(b);
    edit(v);
  }
  return (
    <View>
      <View style={{ display: "flex", flexWrap: "wrap" }}>
        {groups.map((g) => (
          <Text
            key={g}
            style={{
              padding: "14px 12px",
              color: g === group ? "#ad3900" : "#101010",
              fontWeight: g === group ? "bold" : "normal",
            }}
            onClick={() => change("1", units.find((u) => u.group === g)!.id)}
          >
            {g}
          </Text>
        ))}
      </View>
      <View className="row panel pad" style={{ background: "#dfeddf" }}>
        <ToolInput
          className={"grow lead mint" + (error ? " de-invalid" : "")}
          style={{ fontSize: "24px", height: "56px" }}
          ariaLabel="换算数值"
          value={raw}
          maxlength={80}
          placeholder="输入数值"
          onInput={(e) => change(e.detail.value, id)}
        />
        <ToolSelect
          label={group + "单位"}
          tone="mint"
          options={options}
          value={id}
          onChange={(unit) =>
            change(
              raw
                .trim()
                .match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i)?.[0] ||
                "",
              unit,
            )
          }
        />
      </View>
      <View className="note">{error || "点结果切换基准 · 试试带单位输入"}</View>
      <View style={{ display: "flex", flexWrap: "wrap" }}>
        {examples.map((x) => (
          <Text
            key={x}
            className="link"
            style={{ padding: "16px 8px" }}
            onClick={() => {
              const r = convert(x, base);
              change(r.rows.find((u) => u.id === r.id)!.result, r.id);
            }}
          >
            {x}
          </Text>
        ))}
      </View>
      {rows
        .filter((u) => u.id !== id)
        .map((u) => (
          <View key={u.id} className="row task">
            <View className="grow" onClick={() => change(u.result, u.id)}>
              <View className="hint">
                {u.name}　{u.id}
              </View>
              <View className="strong" style={{ wordBreak: "break-all" }}>
                {u.result}
              </View>
            </View>
            <Text
              className="link"
              style={{ padding: "16px 8px" }}
              onClick={() =>
                void Taro.setClipboardData({
                  data: u.result,
                  fail: () =>
                    void Taro.showToast({ title: "复制失败", icon: "none" }),
                })
              }
            >
              复制
            </Text>
          </View>
        ))}
    </View>
  );
}
