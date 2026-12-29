import { foodMaps } from "./food.ts";
import { homeMaps } from "./home.ts";
import { outsideMaps } from "./outside.ts";

export const locations = [
  "贝壳岛",
  "野餐林",
  "星光营地",
  "水果摊",
  "蔬菜园",
  "早餐店",
  "温馨小屋",
  "魔法衣橱",
  "洗漱间",
  "彩虹教室",
  "阳光农场",
  "繁忙小镇",
  "玩具屋",
];
export const modes = ["看图找", "读词找", "猜谜语", "自由点读"];
export const steps = 5;
export const storageKey = "doever.kids.treasure.v1";

// 场景内的坐标和大小按画面宽高的百分比记录，图片和触摸目标共用同一定位。
export const maps = [
  [
    [
      "crab",
      "螃蟹",
      "I walk sideways. I have two claws.",
      "横着走，有两只大钳子。",
      56,
      82,
      14,
    ],
    ["kite", "风筝", "I fly on a string.", "拴着线在天上飞。", 45, 16, 15],
    ["boat", "小船", "The wind fills my sail.", "风吹起我的帆。", 68, 41, 17],
    [
      "shell",
      "贝壳",
      "I was a home in the sea. I am pink.",
      "粉色的我曾是海里的家。",
      29,
      87,
      10,
    ],
    ["ball", "球", "Kick me and I roll.", "踢一脚，我会滚起来。", 84, 78, 12],
    [
      "sun",
      "太阳",
      "I shine and keep you warm.",
      "我发光，也带来温暖。",
      84,
      14,
      13,
    ],
    [
      "bucket",
      "水桶",
      "Fill me with sand. I have a handle.",
      "我有提手，能装满沙子。",
      14,
      73,
      13,
    ],
    ["fish", "鱼", "I swim with fins.", "我用鳍游泳。", 42, 52, 12],
    [
      "bird",
      "小鸟",
      "I have wings and a beak.",
      "我有翅膀和鸟喙。",
      23,
      29,
      11,
    ],
    [
      "starfish",
      "海星",
      "I have five arms and live in the sea.",
      "我有五条腕，住在海里。",
      69,
      67,
      10,
    ],
  ],
  [
    [
      "apple",
      "苹果",
      "I am red and grow on a tree.",
      "红红的我长在树上。",
      16,
      24,
      10,
    ],
    [
      "rabbit",
      "兔子",
      "I hop and have two long ears.",
      "长耳朵，蹦蹦跳。",
      87,
      60,
      17,
    ],
    [
      "cake",
      "蛋糕",
      "I have layers of cream and a cherry on top.",
      "我有好几层奶油，顶上有樱桃。",
      57,
      75,
      14,
    ],
    [
      "butterfly",
      "蝴蝶",
      "My colorful wings used to be hidden in a chrysalis.",
      "我的彩色翅膀曾藏在蛹里。",
      70,
      17,
      12,
    ],
    [
      "basket",
      "篮子",
      "I hold your food on a picnic.",
      "野餐时，我装着你的食物。",
      32,
      65,
      17,
    ],
    ["bee", "蜜蜂", "I buzz and make honey.", "嗡嗡嗡，我会酿蜜。", 39, 23, 10],
    [
      "carrot",
      "胡萝卜",
      "My orange root grows underground.",
      "橙色的根长在土里。",
      77,
      87,
      11,
    ],
    [
      "milk",
      "牛奶",
      "I am a white drink from a cow.",
      "我是来自奶牛的白色饮品。",
      43,
      83,
      13,
    ],
    [
      "snail",
      "蜗牛",
      "I leave a trail of slime behind my shell.",
      "我背着壳，走过的地方有黏液。",
      11,
      84,
      13,
    ],
    [
      "flower",
      "花",
      "Bees visit my petals for nectar.",
      "花瓣迎接来采蜜的蜜蜂。",
      60,
      47,
      12,
    ],
  ],
  [
    ["moon", "月亮", "I go around the Earth.", "我绕着地球转。", 69, 15, 14],
    [
      "tent",
      "帐篷",
      "You can sleep inside me when you camp.",
      "露营时，你可以睡在我里面。",
      24,
      58,
      29,
    ],
    [
      "owl",
      "猫头鹰",
      "I hoot and hunt at night.",
      "夜里咕咕叫，飞出去捕猎。",
      88,
      33,
      13,
    ],
    [
      "fire",
      "火",
      "I glow and crackle as I burn wood.",
      "我烧着木头，发着光，噼啪响。",
      50,
      74,
      17,
    ],
    [
      "telescope",
      "望远镜",
      "Look through me to see distant stars.",
      "透过我看远方的星星。",
      74,
      62,
      20,
    ],
    [
      "rocket",
      "火箭",
      "I blast off into space.",
      "我能发射到太空。",
      29,
      15,
      14,
    ],
    [
      "fox",
      "狐狸",
      "I have red fur and a bushy tail.",
      "我有红毛和蓬松的大尾巴。",
      12,
      84,
      15,
    ],
    [
      "guitar",
      "吉他",
      "Strum my strings to play music.",
      "拨动琴弦，奏响音乐。",
      87,
      84,
      16,
    ],
    [
      "mug",
      "马克杯",
      "I hold hot cocoa. Pick me up by my handle.",
      "握住把手，喝口热可可。",
      33,
      86,
      10,
    ],
    [
      "bat",
      "蝙蝠",
      "I fly in the dark and sleep upside down.",
      "我在黑夜里飞行，倒挂着睡觉。",
      50,
      30,
      12,
    ],
  ],
  ...foodMaps,
  ...homeMaps,
  ...outsideMaps,
] as const;

export type Treasure = (typeof maps)[number][number];
export type Word = Treasure[0];
export type English = Word | Treasure[2];
export const audioClips = new Map<English, string>();
for (const [word, , riddle] of maps.flat()) {
  const path = `/kids/treasure/en-US-v2/${word}`;
  audioClips.set(word, path + ".mp3");
  audioClips.set(riddle, path + "-clue.mp3");
}
export type Game = {
  place: number;
  mode: number;
  stamps: Word[];
  rounds: { words: Word[]; found: number }[];
};
export function newGame(): Game {
  return {
    place: 0,
    mode: 0,
    stamps: [],
    rounds: maps.map((items) => ({
      words: items.slice(0, steps).map((w) => w[0]),
      found: 0,
    })),
  };
}
const unique = (items: Word[]) =>
  Array.isArray(items) && new Set(items).size === items.length;
export function restore(raw: string | null) {
  try {
    if (!raw) return newGame();
    const data: Game = JSON.parse(raw);
    // v1 存档按地图序号保存进度，新地图只追加在原有三张之后。
    if (Array.isArray(data.rounds) && data.rounds.length === 3) {
      if (!data.rounds[data.place]) return newGame();
      data.rounds.push(...newGame().rounds.slice(3));
    }
    if (
      Number.isInteger(data.place) &&
      maps[data.place] &&
      Number.isInteger(data.mode) &&
      modes[data.mode] &&
      unique(data.stamps) &&
      data.stamps.every((w) => maps.some((m) => m.some((t) => t[0] === w))) &&
      Array.isArray(data.rounds) &&
      data.rounds.length === maps.length &&
      data.rounds.every(
        ({ words, found }, i) =>
          unique(words) &&
          words.length === steps &&
          words.every((w) => maps[i].some((t) => t[0] === w)) &&
          Number.isInteger(found) &&
          found >= 0 &&
          found <= steps &&
          words.slice(0, found).every((w) => data.stamps.includes(w)),
      )
    )
      return data;
  } catch {
    /* 旧版本或损坏的存档从新地图开始。 */
  }
  return newGame();
}

export function collect(game: Game, word: Word): Game {
  const { place, mode, stamps, rounds } = game;
  const round = rounds[place];
  if (mode === 3 || round.words[round.found] !== word) return game;
  return {
    ...game,
    stamps: stamps.includes(word) ? stamps : [...stamps, word],
    rounds: rounds.map((r, i) =>
      i === place ? { ...r, found: r.found + 1 } : r,
    ),
  };
}

export function replay(game: Game): Game {
  const { place, rounds, stamps } = game;
  const pool: Word[] = maps[place].map((t) => t[0]);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  // 优先遇见还没收集的物品。集齐后每次至少换两个，保留复习机会。
  const unseen = pool.filter((w) => !stamps.includes(w));
  const fresh = pool.filter((w) => !rounds[place].words.includes(w));
  const words = [...new Set([...unseen, ...fresh.slice(0, 2), ...pool])].slice(
    0,
    steps,
  );
  return {
    ...game,
    rounds: rounds.map((r, i) => (i === place ? { words, found: 0 } : r)),
  };
}
