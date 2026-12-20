const roomPrefix =
  /^(?:[一二三四五六七八九十\d]+楼)?(?:主卧室|次卧室|主卧|次卧|卧室|客卧|客房|儿童房|婴儿房|老人房|衣帽间|书房|餐厅|厨房|客厅|玄关|门厅|储物间|储藏室|杂物间|卫生间|洗手间|浴室|阳台|露台|洗衣房|车库|地下室|阁楼|办公室|宿舍|走廊|过道|院子)/;
const furniture =
  /柜|橱|架|盒|箱|抽屉|桌|台|床|沙发|篮|筐|包|袋|格|层|墙|门口|冰箱|角落|后备厢|后备箱/;
const multiple = "一次只能记录一个位置，请把不同位置拆开说";
const example = "请说清物品和位置，例如“护照放在主卧床头柜”";

function trimPause(text: string) {
  return text.replace(/^[、\s]+|[、\s]+$/g, "");
}

function splitSentence(text: string) {
  // “在抽屉放了钥匙”和“钥匙放在抽屉”的“在”方向相反。
  text = text.replace(/^我?(?:刚才|刚刚?|已经)?在、?/, "");
  const toPlace =
    /(?:存放|收纳|放置|保管|放|存|藏|塞|搁|装|摆|收|移)(?:好)?了?(?:在|到|进|入|于)了?|在/;
  const toItems =
    /(?:存放|收纳|放置|保管|储存|放|存|藏|塞|搁|装|摆|收)(?:着|了(?!在|进|到)|有|的是)|有(?!线|机|的)/;
  const reverse = text.match(toPlace);
  const forward = text.match(toItems);
  if (reverse && forward) throw Error(multiple);
  const marker = reverse ?? forward;
  if (marker) {
    const left = text.slice(0, marker.index);
    const right = text.slice((marker.index ?? 0) + marker[0].length);
    if (toItems.test(right) || toPlace.test(right) || /、[^、]*放/.test(right))
      throw Error(multiple);
    return reverse ? [left, right] : [right, left];
  }
  const pair = text.split(/存放|放|：|:/);
  if (pair.length > 2) throw Error(multiple);
  if (pair.length !== 2) throw Error(example);
  if (furniture.test(pair[0]) || roomPrefix.test(pair[0]))
    return [pair[1], pair[0]];
  if (furniture.test(pair[1]) || roomPrefix.test(pair[1])) return pair;
  throw Error(example);
}

function itemNames(value: string) {
  const names = trimPause(value)
    .replace(/^(?:我刚刚?|我已经|我)?(?:把|将)/, "")
    .replace(/(?:被我|我|已经|一起|都|就|全都|也)+$/, "")
    // 保护常见含“和”的名称，避免把品牌拆成两件物品。
    .replace(
      /和田玉|和田枣|和其正|和面机|和纸胶带|和平精英|颐和园|和|以及|跟|与/g,
      (part) => (/^(和|以及|跟|与)$/.test(part) ? "、" : part),
    )
    .split("、")
    .map((part) =>
      part.trim().replace(/^(?:一个|一张|一本|一把|一份|一套|一只)/, ""),
    )
    .filter(Boolean);
  if (!names.length) throw Error("请说出要记录的物品名");
  if (names.some((name) => name.length > 40))
    throw Error("每件物品名最多 40 个字符，请简短些");
  return names.join("、");
}

export function parseLocation(text: string) {
  if (text.length > 800) throw Error("口述太长，请分几次记录");
  const line = trimPause(
    text
      .replace(/[，,、；;。！!\n]+|还有/g, "、")
      .replace(/([\u3400-\u9fff])\s+|\s+(?=[\u3400-\u9fff])/g, "$1")
      .replace(
        /^(?:嗯|啊|呃|请|帮我|麻烦|记一下|记住|记录一下|记下|刚才|现在|刚刚|、)+/,
        "",
      )
      .replace(/(?:了|哦|啊|啦|呢|吧|、)+$/, ""),
  );
  if (/分别|各自|或者|还是|另外|不对|改成/.test(line)) throw Error(multiple);
  if (!line || /哪里|哪儿|哪个|什么|没有|没放|不在|是不是|[?？]|吗$/.test(line))
    throw Error(example);
  const [items, place] = splitSentence(line);
  const name = itemNames(items);
  const address = trimPause(place)
    .replace(/、?我$/, "")
    .replace(/^(?:家里|我家)的?/, "")
    .replace(/(?:里面|里头|里边|里|内)$/, "");
  const room = address.match(roomPrefix)?.[0] ?? "";
  const spot = trimPause(address.slice(room.length))
    .replace(/^的?一个(?=抽屉|柜子|盒子|箱子)/, "")
    .replace(/^的/, "");
  if (/和|跟|与|及|或/.test(spot) || roomPrefix.test(spot))
    throw Error(multiple);
  const parts = spot.split("、");
  for (const part of parts.slice(1)) {
    if (
      roomPrefix.test(part) ||
      (furniture.test(part) &&
        !/^(?:第|[左右上下前后中里外最]|\d|[一二三四五六七八九十])/.test(part))
    )
      throw Error(multiple);
  }
  if (!spot || /^(?:这里|那里|这边|那边|家里|一个)$/.test(spot))
    throw Error("请补充具体位置，例如床头柜左边的抽屉");
  if (room.length > 20 || spot.length > 60)
    throw Error("请简短描述房间和具体位置");
  return { name, room, spot: spot.replace(/、/g, "") };
}
