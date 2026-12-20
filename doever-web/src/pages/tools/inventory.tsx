import { useEffect, useRef, useState } from "react";
import {
  Archive,
  Check,
  ChevronRight,
  Copy,
  Download,
  House,
  MapPin,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
  Undo2,
  X,
} from "lucide-react";
import { useInventory } from "@/hooks/useInventory";
import {
  blankDraft,
  itemKey,
  limits,
  locationText,
  placeKey,
} from "@/utils/inventory";
import type { InventoryDraft, InventoryStore } from "@/utils/inventory/types";
import { copy, download } from "@/utils/output";
import "./inventory.css";

import {
  InventoryCapture,
  PhotoField,
  PhotoButton,
} from "@/components/InventoryCapture";
import {
  inventoryKey as key,
  discardPictures,
  writePicture,
  preparePicture,
  type Picture,
} from "@/utils/inventoryPhotos";
const store: InventoryStore = {
  read: () => localStorage.getItem(key) ?? undefined,
  write: (data) => localStorage.setItem(key, data),
};

export default function Inventory() {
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

  const [picture, pick] = useState<Picture>();
  const [pending, wait] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [photoError, photoWarn] = useState("");
  const live = useRef(true);
  const locked = pending || dictating;
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  // 撤销仍可能用到上一份清单里的图片，直到下一次操作才释放。
  useEffect(() => {
    const candidates =
      book.before?.flatMap((row) => (row.photo ? [row.photo] : [])) ?? [];
    function prune() {
      void discardPictures([...new Set(candidates)]).catch(() => {});
    }
    window.addEventListener("pagehide", prune);
    return () => {
      window.removeEventListener("pagehide", prune);
      prune();
    };
  }, [book.before]);
  function clearPhoto() {
    pick(undefined);
    change({ photo: undefined });
    photoWarn("");
  }
  async function choose(file: File) {
    if (locked) return;
    wait(true);
    photoWarn("");
    try {
      const result = await preparePicture(file);
      pick(result);
      change({ photo: result.id });
    } catch (e) {
      photoWarn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function save() {
    if (locked || blocked) return;
    const photo = picture && picture.id === draft?.photo ? picture : undefined;
    if (!photo) {
      book.save();
      return;
    }
    wait(true);
    try {
      await writePicture(photo);
      if (live.current && book.save()) pick(undefined);
      else await discardPictures([photo.id]);
    } catch {
      photoWarn("无法保存照片，请检查本机空间或移除照片后重试");
    } finally {
      wait(false);
    }
  }
  const area = useRef<HTMLElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (error?.field)
      area.current
        ?.querySelector<HTMLElement>('[name="' + error.field + '"]')
        ?.focus();
  }, [error]);

  function open(next: InventoryDraft) {
    photoWarn("");
    pick(undefined);
    edit(next);
    requestAnimationFrame(() => {
      area.current?.scrollIntoView({ block: "nearest" });
      area.current
        ?.querySelector<HTMLElement>(
          next.move ? '[name="room"]' : '[name="name"]',
        )
        ?.focus({ preventScroll: true });
    });
  }
  function backup() {
    try {
      download(
        new Blob(
          [
            book.items
              .map((item) =>
                [locationText(item), item.note].filter(Boolean).join("　"),
              )
              .join("\n"),
          ],
          { type: "text/plain;charset=utf-8" },
        ),
        "家庭储物清单.txt",
      );
    } catch {
      book.say("下载失败，请检查浏览器权限");
    }
  }
  function field(
    name: "name" | "quantity" | "note" | "room" | "spot",
    placeholder: string,
  ) {
    return {
      name,
      placeholder,
      value: draft?.[name] ?? "",
      maxLength:
        name === "quantity"
          ? 4
          : name === "name" && !draft?.edit
            ? limits.batch
            : limits[name],
      onChange: (
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => change({ [name]: event.target.value }),
      "aria-invalid": error?.field === name,
      "aria-describedby": error?.field === name ? "inventory-error" : undefined,
    };
  }

  return (
    <div className="inventory">
      <aside>
        <div className="line">
          <strong>
            <House size={21} />
            {draft ? "选择房间" : "我的家"}
          </strong>
          {all.count > 0 && (
            <span>
              {all.shelves.length} 处 · {all.count} 件
            </span>
          )}
        </div>
        <div className="inventory-stand" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="inventory-cabinet">
          {book.rooms.map(({ name, count }) => (
            <button
              key={name}
              aria-pressed={book.active === name}
              disabled={locked}
              onClick={() => book.select(name)}
            >
              <span>{name}</span>
              {count > 0 && <small>{count} 件</small>}
            </button>
          ))}
        </div>
        {book.expandable && (
          <button className="plain" onClick={() => book.expand(!book.expanded)}>
            {book.expanded ? "收起" : "全部房间 · " + all.rooms.length}
          </button>
        )}
        <div className="line">
          <p>仅保存在当前浏览器</p>
          {all.count > 0 && (
            <button className="plain" onClick={backup}>
              <Download size={16} />
              导出文字
            </button>
          )}
        </div>
      </aside>
      <section ref={area}>
        {blocked && (
          <div className="line">
            <span role="alert">{blocked}</span>
            <button onClick={book.reload}>
              {draft ? "放弃草稿，重新载入" : "重新载入"}
            </button>
          </div>
        )}
        {draft ? (
          <div className="inv-editor">
            <div className="line">
              <strong>
                {draft.move ? (
                  <Truck />
                ) : draft.edit ? (
                  <Pencil />
                ) : (
                  <PackagePlus />
                )}
                {draft.move ? "整处搬动" : draft.edit ? "编辑物品" : "收纳物品"}
              </strong>
              {(book.items.length > 0 || book.undo) && (
                <button
                  className="plain"
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    pick(undefined);
                    photoWarn("");
                    edit(null);
                  }}
                >
                  <X size={18} />
                  取消
                </button>
              )}
            </div>
            {!draft.move && (
              <InventoryCapture
                draft={draft}
                change={change}
                onBusy={setDictating}
                disabled={pending}
              />
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <fieldset disabled={locked} className="inventory-inputs">
                {draft.move ? (
                  <div className="inventory-move">
                    <b>
                      {draft.move.room} → {draft.move.spot}
                    </b>
                    <p>
                      {draft.move.items.map((item) => item.name).join("、")}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="inv-record">
                      <PhotoField
                        id={draft.photo}
                        source={picture}
                        choose={choose}
                        clear={clearPhoto}
                      />
                      <div className="inventory-pair">
                        <label>
                          物品名称
                          {draft.edit ? (
                            <input {...field("name", "护照")} />
                          ) : (
                            <textarea
                              rows={1}
                              {...field("name", "护照、户口本、出生证明")}
                            />
                          )}
                        </label>
                        <label>
                          每种数量
                          <input
                            inputMode="numeric"
                            {...field("quantity", "1")}
                          />
                        </label>
                        <label className="inv-note">
                          别名或备注
                          <input {...field("note", "选填，如出行证件")} />
                        </label>
                      </div>
                    </div>
                  </>
                )}
                <div className="inventory-address">
                  <label>
                    {draft.move ? "新房间" : "房间"}
                    <input {...field("room", "选填，如主卧")} />
                  </label>
                  <label>
                    {draft.move ? "新位置" : "具体位置"}
                    <input {...field("spot", "文件柜第二层 · 蓝色收纳盒")} />
                  </label>
                </div>
                {photoError && <span role="alert">{photoError}</span>}
                {error && (
                  <span id="inventory-error" role="alert">
                    {error.message}
                  </span>
                )}
                <div className="inventory-actions">
                  {draft.edit && (
                    <button
                      type="button"
                      className="plain danger"
                      onClick={() => confirm.current?.showModal()}
                    >
                      <Trash2 size={18} />
                      删除
                    </button>
                  )}
                  <button
                    className="primary"
                    disabled={!!blocked}
                    type="submit"
                  >
                    <Check size={18} />
                    {pending
                      ? "处理照片中…"
                      : draft.move
                        ? "搬动 " + draft.move.items.length + " 种物品"
                        : draft.edit
                          ? "保存修改"
                          : "放入清单"}
                  </button>
                </div>
              </fieldset>
            </form>
          </div>
        ) : (
          !blocked && (
            <>
              <div className="inventory-toolbar">
                <label className="field-shell">
                  <Search size={20} />
                  <input
                    type="search"
                    aria-label="查找物品"
                    placeholder="物品、别名、位置"
                    value={query}
                    onChange={(e) => browse(e.target.value)}
                  />
                </label>
                <button
                  className="primary"
                  onClick={() => open(blankDraft({ room, spot: "" }))}
                >
                  <Plus size={18} />
                  收纳
                </button>
              </div>
              <div className="line inventory-feedback">
                <span role="status">
                  {book.message ||
                    (query.trim()
                      ? "找到 " + matches.count + " 件"
                      : room || "全部物品")}
                </span>
                {query || room ? (
                  <button className="plain" onClick={() => browse()}>
                    <X size={16} />
                    清除筛选
                  </button>
                ) : (
                  book.undo && (
                    <button className="plain" onClick={book.undo}>
                      <Undo2 size={16} />
                      撤销
                    </button>
                  )
                )}
              </div>
              {error && <span role="alert">{error.message}</span>}
              {book.visible.map(({ shelf, rows }) => (
                <article key={placeKey(shelf)}>
                  <header>
                    <strong>
                      <MapPin size={19} />
                      {shelf.room}
                      <ChevronRight size={16} />
                      {shelf.spot}
                    </strong>
                    <div className="actions">
                      {!query.trim() && (
                        <button
                          className="plain"
                          onClick={() =>
                            open({ ...blankDraft(shelf), move: shelf })
                          }
                        >
                          <Truck size={17} />
                          整处搬动
                        </button>
                      )}
                      <button
                        className="plain"
                        onClick={() => open(blankDraft(shelf))}
                      >
                        <Plus size={17} />
                        放这里
                      </button>
                    </div>
                  </header>
                  {rows.map((item) => (
                    <div className="inventory-row" key={itemKey(item)}>
                      {item.photo && (
                        <PhotoButton id={item.photo} name={item.name} />
                      )}
                      <button
                        className="plain inv-edit"
                        aria-label={"编辑" + item.name}
                        onClick={() =>
                          open({
                            ...item,
                            quantity: String(item.quantity),
                            edit: item,
                          })
                        }
                      >
                        <span>
                          {item.name}
                          {item.note && <small>{item.note}</small>}
                        </span>
                        <b>× {item.quantity}</b>
                        <Pencil size={16} />
                      </button>
                      <button
                        className="plain"
                        title="复制位置"
                        aria-label={"复制" + item.name + "的位置"}
                        onClick={() => void copy(locationText(item), book.say)}
                      >
                        <Copy size={17} />
                      </button>
                    </div>
                  ))}
                </article>
              ))}
              {!matches.count && (
                <div className="inventory-empty">
                  <Archive size={32} />
                  {all.count ? "没有匹配的物品，试试其他名字" : "清单是空的"}
                </div>
              )}
              {book.hasMore && <button onClick={book.more}>更多物品</button>}
            </>
          )
        )}
        <dialog ref={confirm} aria-label="确认删除">
          <form method="dialog">
            <strong>删除「{draft?.edit?.name}」的记录？</strong>
            <p>只删除这个位置的记录，可在下一次修改前撤销。</p>
            <div className="inventory-actions">
              <button autoFocus>取消</button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  confirm.current?.close();
                  book.remove();
                }}
              >
                删除记录
              </button>
            </div>
          </form>
        </dialog>
      </section>
    </div>
  );
}
