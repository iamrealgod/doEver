import { Button, Image, Input, Text, Textarea, View } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { useState } from "react";
import { useToolShare } from "../../hooks/useToolShare";
import { useInventory } from "../../hooks/useInventory";
import {
  blankDraft,
  itemKey,
  limits,
  locationText,
  placeKey,
} from "../../utils/inventory";
import type {
  InventoryDraft,
  InventoryStore,
} from "../../utils/inventory/types";
import { cache } from "../../utils/cache";
import copy from "../../icons/copy.png";
import search from "../../icons/search.png";
import "./index.css";

const store: InventoryStore = {
  read: () => cache.get<string>("inventory"),
  write: (data) => cache.set("inventory", data),
};

export default function Inventory() {
  useToolShare("inventory");
  const book = useInventory(store);
  const {
    draft,
    change,
    all,
    matches,
    error,
    blocked,
    room,
    query,
    browse,
    edit,
  } = book;
  const [focus, setFocus] = useState("");

  function top() {
    void Taro.pageScrollTo({ scrollTop: 0, duration: 150 });
  }
  function open(next: InventoryDraft) {
    edit(next);
    top();
  }
  async function remove() {
    const res = await Taro.showModal({
      title: "删除这条记录？",
      content: draft?.name + " · " + draft?.room + " → " + draft?.spot,
      confirmText: "删除",
      confirmColor: "#b4232a",
    });
    if (res.confirm && book.remove()) top();
  }
  function field(
    name: "name" | "quantity" | "room" | "spot" | "note",
    label: string,
    placeholder: string,
  ) {
    const attrs = {
      className:
        "inv-input" +
        (error?.field === name
          ? " de-invalid"
          : focus === name
            ? " de-focus"
            : ""),
      value: draft?.[name] ?? "",
      maxlength:
        name === "quantity"
          ? 4
          : name === "name" && !draft?.edit
            ? limits.batch
            : limits[name],
      placeholder,
      ariaLabel: label,
      onInput: (e: { detail: { value: string } }) =>
        change({ [name]: e.detail.value }),
      onFocus: () => setFocus(name),
      onBlur: () => setFocus(""),
    };
    return (
      <View className="inv-field">
        <View>{label}</View>
        {name === "name" && !draft?.edit ? (
          <Textarea {...attrs} autoHeight />
        ) : (
          <Input {...attrs} type={name === "quantity" ? "number" : "text"} />
        )}
        {error?.field === name && (
          <View className="inv-error">{error.message}</View>
        )}
      </View>
    );
  }
  return (
    <View className="inv-home">
      <View className="inv-house">
        <View className="row">
          <Text className="strong">{draft ? "选择房间" : "我的家"}</Text>
          {all.count > 0 && (
            <Text>
              {all.shelves.length} 处 · {all.count} 件
            </Text>
          )}
          {book.expandable && (
            <Button
              hoverClass="de-pressed"
              onClick={() => book.expand(!book.expanded)}
            >
              {book.expanded ? "收起" : "展开"}
            </Button>
          )}
        </View>
        <View className="inv-drawers">
          {book.rooms.map(({ name, count }) => (
            <Button
              hoverClass="de-pressed"
              key={name}
              className={book.active === name ? "inv-on" : ""}
              ariaLabel={name + (book.active === name ? "，已选中" : "")}
              onClick={() => book.select(name)}
            >
              <Text>{name}</Text>
              {count > 0 && <Text className="inv-count">{count} 件</Text>}
            </Button>
          ))}
        </View>
      </View>
      {blocked && (
        <View className="inv-error">
          {blocked}
          <Button hoverClass="de-pressed" onClick={book.reload}>
            {draft ? "放弃草稿，重新载入" : "重新载入"}
          </Button>
        </View>
      )}
      {draft ? (
        <>
          <View className="row">
            <Text className="strong">
              {draft.move ? "整处搬动" : draft.edit ? "编辑物品" : "收纳物品"}
            </Text>
            {(book.items.length > 0 || book.undo) && (
              <Button hoverClass="de-pressed" onClick={() => edit(null)}>
                取消
              </Button>
            )}
          </View>
          {draft.move ? (
            <View className="inv-address">
              {draft.move.room} → {draft.move.spot}
              <View>
                {draft.move.items.map((item) => item.name).join("、")}
              </View>
            </View>
          ) : (
            <>
              {field(
                "name",
                draft.edit ? "物品名称" : "物品名称 · 多种用顿号隔开",
                "护照、户口本、出生证明",
              )}
              <View className="inv-pair">
                {field("quantity", "每种数量", "1")}
                {field("note", "别名或备注（选填）", "例如：重要证件")}
              </View>
            </>
          )}
          {field("room", draft.move ? "新房间" : "房间", "例如：书房")}
          {field(
            "spot",
            draft.move ? "新位置" : "具体位置",
            "文件柜第二层 · 蓝色收纳盒",
          )}
          {error && !error.field && (
            <View className="inv-error">{error.message}</View>
          )}
          <View className="row">
            {draft.edit && (
              <Button
                hoverClass="de-pressed"
                className="inv-error"
                onClick={remove}
              >
                删除
              </Button>
            )}
            <Button
              hoverClass="de-pressed"
              className="primary grow"
              disabled={!!blocked}
              onClick={() => {
                if (book.save()) top();
              }}
            >
              {draft.move
                ? "搬动 " + draft.move.items.length + " 种物品"
                : draft.edit
                  ? "保存修改"
                  : "放入清单"}
            </Button>
          </View>
        </>
      ) : (
        !blocked && (
          <>
            <View className="row">
              <View className="grow inv-input row">
                <Image className="icon" src={search} />
                <Input
                  className="grow"
                  placeholder="物品、别名、位置"
                  ariaLabel="查找物品"
                  value={query}
                  onInput={(e) => browse(e.detail.value)}
                />
              </View>
              <Button
                hoverClass="de-pressed"
                className="primary"
                onClick={() => open(blankDraft({ room, spot: "" }))}
              >
                ＋ 收纳
              </Button>
            </View>
            <View className="row inv-status">
              <Text className="grow">
                {book.message ||
                  (query.trim()
                    ? "找到 " + matches.count + " 件"
                    : room || "全部物品")}
              </Text>
              {query || room ? (
                <Button hoverClass="de-pressed" onClick={() => browse()}>
                  清除筛选
                </Button>
              ) : (
                book.undo && (
                  <Button hoverClass="de-pressed" onClick={book.undo}>
                    撤销
                  </Button>
                )
              )}
            </View>
            {error && <View className="inv-error">{error.message}</View>}
            {book.visible.map(({ shelf, rows }) => (
              <View className="inv-shelf" key={placeKey(shelf)}>
                <View className="inv-address">
                  <View className="strong">
                    {shelf.room} → {shelf.spot}
                  </View>
                  <View className="inv-actions">
                    {!query.trim() && (
                      <Button
                        hoverClass="de-pressed"
                        onClick={() =>
                          open({ ...blankDraft(shelf), move: shelf })
                        }
                      >
                        整处搬动
                      </Button>
                    )}
                    <Button
                      hoverClass="de-pressed"
                      onClick={() => open(blankDraft(shelf))}
                    >
                      ＋ 放这里
                    </Button>
                  </View>
                </View>
                {rows.map((item) => (
                  <View key={itemKey(item)} className="row inv-item">
                    <Button
                      className="grow"
                      ariaLabel={"编辑" + item.name}
                      hoverClass="de-pressed"
                      onClick={() =>
                        open({
                          ...item,
                          quantity: String(item.quantity),
                          edit: item,
                        })
                      }
                    >
                      <View className="grow">
                        {item.name}
                        {item.note && <View className="hint">{item.note}</View>}
                      </View>
                      <Text>× {item.quantity}</Text>
                      <Text className="hint">编辑</Text>
                    </Button>
                    <Button
                      hoverClass="de-pressed"
                      ariaLabel={"复制" + item.name + "的位置"}
                      onClick={() =>
                        void Taro.setClipboardData({
                          data: locationText(item),
                          fail: () =>
                            void Taro.showToast({
                              title: "复制失败",
                              icon: "none",
                            }),
                        })
                      }
                    >
                      <Image className="icon" src={copy} />
                    </Button>
                  </View>
                ))}
              </View>
            ))}
            {!matches.count && (
              <View className="empty">
                {all.count ? "没有匹配的物品，试试其他名字" : "清单是空的"}
              </View>
            )}
            {book.hasMore && (
              <Button hoverClass="de-pressed" onClick={book.more}>
                更多物品
              </Button>
            )}
          </>
        )
      )}
      <View className="note">仅保存在当前设备</View>
    </View>
  );
}
