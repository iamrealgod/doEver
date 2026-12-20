import { useState } from "react";
import ToolSelect from "@/components/ToolSelect";
import { convert, examples, groups, units } from "@/utils/units";
import { copy } from "@/utils/output";
import "./convert.css";
export default function Convert() {
  const [raw, edit] = useState("180"),
    [base, choose] = useState("cm"),
    [message, say] = useState("");
  const { rows, error, group, id } = convert(raw, base);
  function change(v: string, b = base) {
    choose(b);
    edit(v);
    say("");
  }
  return (
    <div className="stack">
      <div className="actions">
        {groups.map((g) => (
          <button
            key={g}
            aria-pressed={g === group}
            onClick={() => change("1", units.find((u) => u.group === g)!.id)}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="split measure">
        <div className="stack">
          <div className="ruler">
            <small>INPUT / {group}</small>
            <div className="reading field-shell">
              <input
                aria-label="数值或带单位的表达式"
                value={raw}
                maxLength={80}
                onChange={(e) => change(e.target.value, id)}
              />
              <ToolSelect
                label="输入单位"
                value={id}
                options={units
                  .filter((u) => u.group === group)
                  .map((u) => ({
                    value: u.id,
                    label: u.id,
                    description: u.name,
                  }))}
                onChange={(unit) =>
                  change(
                    raw
                      .trim()
                      .match(
                        /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i,
                      )?.[0] || "",
                    unit,
                  )
                }
              />
            </div>
          </div>
          <p role="status">
            {error ||
              message ||
              "可直接输入带单位的数值，或点击结果作为新基准。"}
          </p>
          <div className="actions">
            {examples.map((x) => (
              <button
                key={x}
                onClick={() => {
                  const r = convert(x, base);
                  change(r.rows.find((u) => u.id === r.id)!.result, r.id);
                }}
              >
                {x}
              </button>
            ))}
          </div>
        </div>
        <div>
          {rows
            .filter((u) => u.id !== id)
            .map((u) => (
              <div className="line result" key={u.id}>
                <button onClick={() => change(u.result, u.id)}>
                  <p>
                    {u.name} {u.id}
                  </p>
                  <strong>{u.result}</strong>
                </button>
                <button onClick={() => copy(u.result, say)}>复制</button>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
