import { Lexer, type Tokens } from "marked";

export const sampleArticle = `# 茶馆的早晨

## 一碗茶的时间

街口的茶馆刚卸下木门板，卖花的人就来了。她把扁担搁在台阶上，从两个竹筐里各拣出一枝白兰花，放在收钱的玻璃罐旁边。老板没抬头，伸出两根手指比了一下，转身去提水壶。

清晨六点半，成都的天还带一点灰蓝。茶碗磕在茶船上，叮的一声，把巷子里的早晨叫醒了。

## 靠窗的位子

我坐在靠窗的竹椅上，等一个很久没见的朋友。窗外，一辆送报的自行车歪歪斜斜地停下来。骑车的人没下车，手里的报纸卷成一根细筒，轻轻一抛，就落在隔壁桌上。

老人熟练地把报纸分成两半，递给对面的人。他们一人看一半，等对方看完，再把手里的半份交换一下。两个人的茶都续了三回，没说一句话。

## 留给明天

朋友赶到时，阳光已经爬上了桌沿。他从布包里掏出一只旧相机，镜头朝着我们的茶碗。我把手挪开，他又让我放回去。

“手放着，”他说，“过些年，我怎么知道这杯茶是跟谁喝的？”

快门响了一声。那天的照片我一直没见到。倒是后来每一次揭开茶盖，我都会想起那张桌子，和那束刚好落在我手背上的光。`;

export function validateArticle(text: string) {
  if (!text.trim()) return "请先输入正文";
  if (text.includes("\0")) return "无法识别内容，请使用 UTF-8 文本";
  if (text.length > 100000) return "文章超过 10 万字符，请分段导入";
  if (text.split("\n").length > 4000) return "文章超过 4000 行，请分段导入";
  return "";
}

function plainBlocks(source: string) {
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.flatMap((line, i) => {
    const heading =
      line.length <= 56 &&
      ((i === 0 && lines.length > 1 && !/[。！？.!?]$/.test(line)) ||
        /^第[一二三四五六七八九十百千万零〇两0-9]+[章节卷部回]/.test(line));
    // Break very long pasted paragraphs at sentence boundaries for excerpting.
    const blocks: string[] = [];
    let start = 0;
    for (const end of line.matchAll(/[。！？.!?][”’」】"]*/g)) {
      const next = end.index + end[0].length;
      if (next - start >= 280 && line.length - next > 80) {
        blocks.push(line.slice(start, next));
        start = next;
      }
    }
    blocks.push(line.slice(start));
    return blocks.map(
      (text) =>
        ({
          type: heading ? "heading" : "paragraph",
          raw: text,
          text,
        }) as Tokens.Generic,
    );
  });
}

export function readArticle(source: string, markdown: boolean) {
  const error = validateArticle(source);
  if (error) throw Error(error);
  let blocks: Tokens.Generic[];
  try {
    blocks = markdown
      ? Lexer.lex(source, { gfm: true, breaks: true }).filter(
          (block) => block.type !== "space",
        )
      : plainBlocks(source);
  } catch {
    throw Error("排版失败，请使用纯文本模式重试");
  }
  if (!blocks.length) throw Error("没有可读正文，请切换到纯文本");
  const outline = blocks.flatMap((block, index) =>
    block.type === "heading" || index === 0
      ? [{ index, label: block.type === "heading" ? block.text : "正文" }]
      : [],
  );
  return {
    blocks,
    outline,
    size: Array.from(source.replace(/\s/g, "")).length,
  };
}

export function excerpts(blocks: Tokens.Generic[], saved: number[]) {
  return blocks
    .filter((_, i) => saved.includes(i))
    .map((block) => block.raw.trim())
    .join("\n\n");
}
