import { ToolInput, ToolTextarea } from "../../components/ToolField";
import { Button, Image, Text, View } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { useEffect, useState } from "react";
import InventoryVoice from "../../components/InventoryVoice";
import {
  choosePhoto,
  clearPhotos,
  isLocalPhoto,
} from "../../utils/inventoryPhotos";
import { parseLocation } from "../../utils/location";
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

function Thumbnail({ photo, name }: { photo: string; name: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <Button
      className="inv-photo"
      hoverClass="de-pressed"
      ariaLabel={"查看" + name + "照片"}
      onClick={() => {
        if (!broken && isLocalPhoto(photo))
          void Taro.previewImage({ urls: [photo] });
      }}
    >
      {broken || !isLocalPhoto(photo) ? (
        "已失效"
      ) : (
        <Image
          src={photo}
          mode="aspectFill"
          lazyLoad
          onError={() => setBroken(true)}
        />
      )}
    </Button>
  );
}

function spokenQuery(text: string) {
  return (
    text
      .replace(/^(?:请|帮我|帮忙|找一下|查一下|找找|查查|我的|找|查)+/, "")
      .replace(
        /(?:放|收|摆|藏)?(?:在)?哪(?:里|儿)?(?:了|啊|呢|呀)?[。，？?！!]*$|[。，？?！!]+$/g,
        "",
      )
      .trim() || text
  );
}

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
  const [notice, report] = useState("");
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    if (!blocked) clearPhotos(book.before, draft?.photo);
  }, [book.items, book.before, draft?.photo, blocked]);
  useEffect(() => () => clearPhotos(), []);
  function fill(text: string) {
    try {
      const value = parseLocation(text);
      change({ ...value, room: value.room || draft?.room || "" });
      report("");
    } catch (e) {
      report((e as Error).message);
    }
  }
  async function pick() {
    if (picking) return;
    report("");
    setPicking(true);
    try {
      const photo = await choosePhoto();
      if (photo) change({ photo });
    } catch (e) {
      if (!/cancel/i.test((e as { errMsg?: string }).errMsg || ""))
        report(
          e instanceof Error
            ? e.message
            : "选图失败，请检查相册或拍摄权限后重试",
        );
    } finally {
      setPicking(false);
    }
  }

  function top() {
    void Taro.pageScrollTo({ scrollTop: 0, duration: 150 });
  }
  function open(next: InventoryDraft) {
    report("");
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
      className: "inv-input" + (error?.field === name ? " de-invalid" : ""),
      value: draft?.[name] ?? "",
      maxlength:
        name === "quantity"
          ? 4
          : name === "name" && !draft?.edit
            ? limits.batch
            : limits[name],
      placeholder,
      ariaLabel: label,
      onInput: (e: { detail: { value: string } }) => {
        report("");
        change({ [name]: e.detail.value });
      },
    };
    return (
      <View className="inv-field">
        <View>{label}</View>
        {name === "name" && !draft?.edit ? (
          <ToolTextarea {...attrs} autoHeight />
        ) : (
          <ToolInput
            {...attrs}
            type={name === "quantity" ? "number" : "text"}
          />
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
              <Button
                disabled={picking}
                hoverClass="de-pressed"
                onClick={() => edit(null)}
              >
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
              <View className="row inv-quick">
                <View className="grow">
                  <InventoryVoice key="fill" onResult={fill} />
                </View>
                <Button
                  className="inv-pick"
                  disabled={picking}
                  hoverClass="de-pressed"
                  onClick={pick}
                >
                  {picking ? "处理中" : draft.photo ? "替换照片" : "添加照片"}
                </Button>
              </View>
              {draft.photo && (
                <View className="row inv-preview">
                  <Thumbnail
                    key={draft.photo}
                    photo={draft.photo}
                    name="物品"
                  />
                  <Button
                    hoverClass="de-pressed"
                    onClick={() => change({ photo: undefined })}
                  >
                    移除照片
                  </Button>
                </View>
              )}
              {notice && <View className="inv-error">{notice}</View>}
              {field(
                "name",
                draft.edit ? "物品名称" : "物品名称 · 可用顿号分隔",
                draft.edit ? "护照" : "护照、户口本放在书房文件柜",
              )}
              {draft.name.trim() && (
                <Button
                  className="inv-parse"
                  hoverClass="de-pressed"
                  onClick={() => fill(draft.name)}
                >
                  一句话填表
                </Button>
              )}
            </>
          )}
          {field("room", draft.move ? "新房间" : "房间（选填）", "书房")}
          {field(
            "spot",
            draft.move ? "新位置" : "具体位置",
            "文件柜第二层 · 蓝色收纳盒",
          )}
          {!draft.move && (
            <View className="inv-pair">
              {field("quantity", "每种数量", "1")}
              {field("note", "别名或备注（选填）", "重要证件")}
            </View>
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
              disabled={!!blocked || picking}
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
            <View className="row inv-search">
              <Image className="icon" src={search} />
              <ToolInput
                className="grow"
                placeholder="物品、别名、位置"
                ariaLabel="查找物品"
                value={query}
                onInput={(e) => browse(e.detail.value)}
              />
            </View>
            <View className="row inv-quick">
              <View className="grow">
                <InventoryVoice
                  search
                  key="search"
                  onResult={(text) => browse(spokenQuery(text))}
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
                    {item.photo && (
                      <Thumbnail
                        key={item.photo}
                        photo={item.photo}
                        name={item.name}
                      />
                    )}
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
