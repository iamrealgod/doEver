import { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Lightbulb,
  ScanBarcode,
  ShoppingBasket,
  Store,
  Undo2,
  Wallet,
  X,
  BadgeCheck,
  HandCoins,
  ReceiptText,
  Pointer,
} from "lucide-react";
import { usePlaySound } from "@/pages/kids/sound";
import { Fox, Item } from "./Art";
import { Pick } from "./Pick";
import type { Progress } from "./types";
import {
  jobs,
  advance,
  cash,
  total,
  goods,
  sum,
  limit,
  restore,
  suggest,
  remaining,
  fresh,
  money,
  tip,
  freeJob,
} from "./game";
import "./market.css";

const storage = "doever.kids.market.v1";
function load() {
  try {
    return restore(localStorage.getItem(storage));
  } catch {
    return fresh();
  }
}

function Tender({ value }: { value: number }) {
  return (
    <span className="mm-tender" data-unit={value}>
      {value >= 50 && <i>玩具券</i>}
      {money(value)}
    </span>
  );
}

function Receipt({ p }: { p: Progress }) {
  const { scanned, paid, returned } = p;
  const count = sum(returned);
  return (
    <div className="mm-receipt">
      <h2>
        <ReceiptText /> 森林超市
      </h2>
      {Array.from(new Set(scanned)).map((id) => {
        const n = scanned.filter((i) => i === id).length;
        return (
          <p key={id}>
            <Item id={id} />
            {goods[id].name}
            <span>
              {money(goods[id].price)} × {n}
            </span>
            <b>{money(goods[id].price * n)}</b>
          </p>
        );
      })}
      <hr />
      <p>
        合计<b>{money(total(scanned))}</b>
      </p>
      <p>
        实收<b>{money(sum(paid))}</b>
      </p>
      <p>
        找回<b>{money(count)}</b>
      </p>
    </div>
  );
}

function back(p: Progress): Progress {
  const { stage, basket, scanned, paid, returned } = p;
  switch (stage) {
    case "shop":
      return { ...p, basket: basket.slice(0, -1) };
    case "scan":
      return scanned.length
        ? { ...p, scanned: scanned.slice(0, -1) }
        : { ...p, stage: "shop" };
    case "pay":
      return paid.length
        ? { ...p, paid: paid.slice(0, -1) }
        : { ...p, stage: "scan" };
    case "change":
      return returned.length
        ? { ...p, returned: returned.slice(0, -1) }
        : { ...p, stage: "pay" };
    default:
      return p;
  }
}

export default function Market() {
  const { play } = usePlaySound();
  const [p, setP] = useState(load);
  const [saved, setSaved] = useState(true);
  const [hint, setHint] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { task, basket, stage, scanned, paid, returned, completed } = p;
  const job = jobs[task];
  const shop = stage === "shop",
    scan = stage === "scan",
    done = stage === "done",
    pay = stage === "pay";
  const price = total(basket);
  const canTake = basket.length < limit(task);
  const chosen = pay ? paid : returned;
  const till = pay ? remaining(job.wallet, paid) : cash.slice(1);
  const cue =
    hint || (task === 0 && !completed.includes(0)) ? suggest(p) : undefined;
  const next = advance(p);
  const change = sum(paid) - price;
  function update(value: Progress) {
    setP(value);
    setHint(false);
    play(
      value.stage === "done"
        ? "finish"
        : value.stage !== stage
          ? "success"
          : scan
            ? "step"
            : "tap",
    );
    try {
      localStorage.setItem(storage, JSON.stringify(value));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  function select(i: number) {
    dialog.current?.close();
    update(fresh(i, completed));
  }
  function take(id: number) {
    if (shop && canTake) update({ ...p, basket: [...basket, id] });
    if (scan && remaining(basket, scanned).includes(id))
      update({ ...p, scanned: [...scanned, id] });
    if (pay && till.includes(id)) update({ ...p, paid: [...paid, id] });
    if (stage === "change" && returned.length < 16)
      update({ ...p, returned: [...returned, id] });
  }
  function remove(i: number) {
    if (shop) update({ ...p, basket: basket.filter((_, j) => j !== i) });
    else if (pay) update({ ...p, paid: paid.filter((_, j) => j !== i) });
    else update({ ...p, returned: returned.filter((_, j) => j !== i) });
  }
  const ready = next !== p;
  const start = shop && !basket.length;
  const wrongItem =
    shop && job.list.length ? remaining(basket, job.list)[0] : undefined;
  const toRemove =
    hint && shop && !ready && cue === undefined
      ? wrongItem === undefined
        ? basket.length - 1
        : basket.indexOf(wrongItem)
      : -1;
  const tooMuch = stage === "change" && sum(returned) > change;
  const hintText =
    toRemove >= 0
      ? "先放回" + goods[basket[toRemove]].name + "试试"
      : tooMuch
        ? "点一下刚放的钱，把它拿回来"
        : scan
          ? "扫一件，少一件"
          : cue !== undefined
            ? shop
              ? "下一件找" + goods[cue].name
              : "试试这张或这枚 " + money(cue)
            : "";
  const counter = scan ? total(scanned) : pay ? sum(paid) : sum(returned);
  return (
    <main className="mm-store" data-stage={stage}>
      <div className="mm-frame">
        <div className="mm-toolbar">
          <button
            aria-label="选择购物任务"
            onClick={() => dialog.current?.showModal()}
          >
            <Store />
            {job.name}
            <ChevronDown size={17} />
          </button>
          <div className="mm-guide" role="status">
            <Fox />
            <span>
              {!saved && (
                <small>
                  无法保存进度，本轮仍可继续
                  <br />
                </small>
              )}
              {stage === "change" && returned.length === 16 && !ready
                ? "试试换一张大面额的吧"
                : hint && hintText
                  ? hintText
                  : tip(p)}
            </span>
          </div>
          <div>
            <button
              aria-label="提示"
              title="提示"
              disabled={done || ready || (shop && task === freeJob)}
              aria-pressed={hint}
              onClick={() => {
                setHint(!hint);
                play("hint");
              }}
            >
              <Lightbulb />
            </button>
            <button
              aria-label="撤销"
              title="撤销"
              disabled={done || start}
              onClick={() => update(back(p))}
            >
              <Undo2 />
            </button>
          </div>
        </div>
        <div className="mm-main" key={stage}>
          {shop ? (
            <div className="mm-shelves">
              <div className="mm-awning" aria-hidden="true">
                {Array.from({ length: 10 }, (_, i) => (
                  <i key={i} />
                ))}
              </div>
              {[0, 3, 6].map((row) => (
                <div key={row} className="mm-shelf">
                  {goods.slice(row, row + 3).map(({ name, price }, j) => {
                    const id = row + j;
                    return (
                      <Pick
                        key={id}
                        label={"拿" + name + " " + money(price)}
                        onPick={() => take(id)}
                        cue={cue === id}
                        disabled={!canTake}
                      >
                        <Item id={id} />
                        <span>
                          {name}
                          <b>{money(price)}</b>
                        </span>
                      </Pick>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : scan ? (
            <div className="mm-checkout">
              <div className="mm-bar">
                <ScanBarcode /> 待扫码 <b>{basket.length - scanned.length}</b>
              </div>
              <div className="mm-belt">
                {remaining(basket, scanned).map((id, i) => (
                  <Pick
                    key={i}
                    label={"扫码" + goods[id].name}
                    onPick={() => take(id)}
                    cue={!i && (hint || task === 0)}
                  >
                    <Item id={id} />
                  </Pick>
                ))}
                {ready && <BadgeCheck size={64} color="#5ff4c3" />}
              </div>
              <div className="mm-reader" data-mm-drop="true">
                <ScanBarcode size={60} />
                {!!scanned.length && (
                  <span key={scanned.length}>
                    + {money(goods[scanned.at(-1)!].price)}
                  </span>
                )}
              </div>
            </div>
          ) : done ? (
            <Receipt p={p} />
          ) : (
            <div className="mm-wallet">
              <div className="mm-bar">
                {pay ? <Wallet /> : <HandCoins />}
                {pay ? "顾客的钱包" : "收银员的钱箱"}
              </div>
              <div className="mm-drawer">
                {Array.from(new Set(pay ? job.wallet : till)).map((value) => {
                  const n = till.filter((v) => v === value).length;
                  return (
                    <Pick
                      key={value}
                      cue={cue === value}
                      disabled={
                        pay
                          ? !n
                          : sum(returned) >= change || returned.length >= 16
                      }
                      onPick={() => take(value)}
                      label={(pay ? "付" : "找") + money(value)}
                    >
                      <Tender value={value} />
                      {pay && <small>× {n}</small>}
                    </Pick>
                  );
                })}
              </div>
              {!pay && (
                <div className="mm-count">
                  <span>
                    {money(price)} ＋ {money(counter)} ＝{" "}
                    {money(price + counter)}
                  </span>
                  <progress
                    value={Math.min(counter, change)}
                    max={change}
                    aria-label="找零进度"
                  />
                </div>
              )}
            </div>
          )}
          <div
            className="mm-side"
            data-mm-drop={scan || done ? undefined : "true"}
          >
            {shop ? (
              <>
                <h2>
                  <ShoppingBasket />
                  {job.list.length ? "购物清单" : job.goal}
                </h2>
                {!!job.list.length && (
                  <div className="mm-list">
                    {job.list.map((id, i) => {
                      const ok =
                        job.list.slice(0, i + 1).filter((k) => k === id)
                          .length <= basket.filter((k) => k === id).length;
                      return (
                        <span
                          key={i}
                          aria-label={goods[id].name + (ok ? "已拿" : "待拿")}
                          data-got={ok}
                        >
                          <Item id={id} />
                          {ok && <Check />}
                        </span>
                      );
                    })}
                  </div>
                )}
                <div className="mm-basket">
                  {basket.map((id, i) => (
                    <button
                      key={i}
                      className={i === toRemove ? "mm-cue" : ""}
                      aria-label={"放回" + goods[id].name}
                      onClick={() => remove(i)}
                    >
                      <Item id={id} />
                      <X />
                    </button>
                  ))}
                  {!basket.length && <Pointer size={42} />}
                </div>
              </>
            ) : done ? (
              <div className="mm-done">
                <BadgeCheck size={76} />
                <h2>购物成功！</h2>
                <div>
                  {basket.map((id, i) => (
                    <Item key={i} id={id} />
                  ))}
                </div>
                <button onClick={() => select(task)}>再玩一次</button>
              </div>
            ) : (
              <>
                <h2>
                  {scan ? (
                    <>
                      <ReceiptText />
                      收银小票
                    </>
                  ) : (
                    <>
                      {pay
                        ? "应付 " + money(price)
                        : "实收 " + money(sum(paid)) + " − " + money(price)}
                    </>
                  )}
                </h2>
                {scan ? (
                  <div className="mm-scanned">
                    {scanned.map((id, i) => (
                      <span key={i}>
                        <Item id={id} />
                        {money(goods[id].price)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="mm-pile">
                    {chosen.map((v, i) => (
                      <button
                        key={i}
                        className={
                          tooMuch && hint && i === chosen.length - 1
                            ? "mm-cue"
                            : ""
                        }
                        aria-label={"拿回" + money(v)}
                        onClick={() => remove(i)}
                      >
                        <Tender value={v} />
                      </button>
                    ))}
                    {!chosen.length && <HandCoins size={52} />}
                  </div>
                )}
              </>
            )}
            {!done && (
              <div className="mm-total">
                <span>
                  {shop
                    ? "篮子 " + basket.length + "/" + limit(task)
                    : scan
                      ? "已扫 " + scanned.length + "/" + basket.length
                      : pay
                        ? "已付"
                        : "已找"}
                </span>
                <b>{money(shop ? price : counter)}</b>
              </div>
            )}
            <button
              className="mm-next"
              disabled={!ready && !done}
              onClick={() =>
                done ? select((task + 1) % jobs.length) : update(next)
              }
            >
              {shop
                ? "去扫码"
                : scan
                  ? "去付款"
                  : pay
                    ? "确认付款"
                    : done
                      ? task === freeJob
                        ? "回到第一单"
                        : task === freeJob - 1
                          ? "自由选购"
                          : "下一单"
                      : "交给顾客"}
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
      <dialog ref={dialog} aria-label="购物任务">
        <div className="mm-bar">
          换一张购物单
          <button aria-label="关闭" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        {!start && !done && <p>选好后会重新开始购物。</p>}
        {jobs.map((j, i) => (
          <button key={i} aria-current={i === task} onClick={() => select(i)}>
            <b>{i === freeJob ? <Store /> : i + 1}</b>
            <div>
              {j.name}
              <small>{j.goal}</small>
            </div>
            {completed.includes(i) && <BadgeCheck />}
          </button>
        ))}
      </dialog>
    </main>
  );
}
