import { ToolInput } from "../../components/ToolField";
import { View, Button } from "@tarojs/components";
import { useState } from "react";
import { TaskRow } from "../../components/Ui";
import { active } from "../../utils/speech";
import { useTasks } from "../../hooks/useTasks";
export default function History() {
  const { items, error, more, refresh } = useTasks();
  const [keyword, setKeyword] = useState("");
  const [saved, setSaved] = useState(false);
  const rows = items.filter(
    (t) =>
      (!saved || t.bookmarked) &&
      t.text.toLowerCase().includes(keyword.toLowerCase()),
  );
  return (
    <View>
      <ToolInput
        className="field"
        placeholder="搜索已加载的原文"
        onInput={(e) => setKeyword(e.detail.value.trim())}
      />
      <View className="switches">
        <View
          className={!saved ? "selected" : ""}
          onClick={() => setSaved(false)}
        >
          全部任务
        </View>
        <View
          className={saved ? "selected" : ""}
          onClick={() => setSaved(true)}
        >
          我的收藏
        </View>
      </View>
      {items.some(active) && (
        <View className="note">
          正在后台生成，可以离开此页。完成后点任务播放。
        </View>
      )}
      <View className="panel">
        {rows.map((t) => (
          <TaskRow onDeleted={() => void refresh()} task={t} key={t.id} />
        ))}
        {!rows.length && (
          <View className="empty">{error || "暂无匹配记录"}</View>
        )}
      </View>
      {(more || error) && (
        <Button onClick={() => refresh(error ? 0 : items.length)}>
          {error ? "重新加载" : "加载更多"}
        </Button>
      )}
    </View>
  );
}
