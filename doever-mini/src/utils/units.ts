import Decimal from "decimal.js";
const D = Decimal.clone({ precision: 60 });
// 符号、名称、基准单位分子、分母、乘法前的偏移量。
const tables: Record<string, [string, string, string, string?, string?][]> = {
  长度: [
    ["cm", "厘米", "0.01"],
    ["m", "米", "1"],
    ["mm", "毫米", "0.001"],
    ["km", "千米", "1000"],
    ["in", "英寸", "0.0254"],
    ["ft", "英尺", "0.3048"],
    ["mi", "英里", "1609.344"],
  ],
  质量: [
    ["kg", "千克", "1000"],
    ["g", "克", "1"],
    ["斤", "中国市斤", "500"],
    ["lb", "磅", "453.59237"],
    ["oz", "盎司", "28.349523125"],
    ["t", "吨", "1000000"],
  ],
  温度: [
    ["°C", "摄氏度", "1", "1", "273.15"],
    ["°F", "华氏度", "5", "9", "459.67"],
    ["K", "开尔文", "1"],
  ],
  面积: [
    ["m²", "平方米", "1"],
    ["亩", "市亩", "2000", "3"],
    ["ha", "公顷", "10000"],
    ["km²", "平方千米", "1000000"],
    ["ft²", "平方英尺", "0.09290304"],
  ],
  体积: [
    ["L", "升", "1"],
    ["mL", "毫升", "0.001"],
    ["m³", "立方米", "1000"],
    ["gal", "美制液体加仑", "3.785411784"],
  ],
  速度: [
    ["km/h", "千米每小时", "5", "18"],
    ["m/s", "米每秒", "1"],
    ["mph", "英里每小时", "0.44704"],
    ["kn", "节", "1852", "3600"],
  ],
  时间: [
    ["h", "小时", "3600"],
    ["min", "分钟", "60"],
    ["s", "秒", "1"],
    ["ms", "毫秒", "0.001"],
    ["d", "天", "86400"],
  ],
  存储: [
    ["GB", "吉字节", "1000000000"],
    ["B", "字节", "1"],
    ["MB", "兆字节", "1000000"],
    ["TB", "太字节", "1000000000000"],
    ["GiB", "吉比字节", "1073741824"],
    ["TiB", "太比字节", "1099511627776"],
  ],
  带宽: [
    ["Mbps", "兆比特每秒", "1"],
    ["Gbps", "吉比特每秒", "1000"],
    ["MB/s", "兆字节每秒", "8"],
    ["MiB/s", "兆比字节每秒", "8.388608"],
  ],
};
export const groups = Object.keys(tables);
export const units = groups.flatMap((group) =>
  tables[group].map(([id, name, n, d = "1", offset = "0"]) => ({
    group,
    id,
    name,
    n,
    d,
    offset,
  })),
);
export const examples = ["180cm", "32°F", "1亩", "1TB", "100Mbps"];
const aliases: Record<string, string> = {
  公斤: "kg",
  公里: "km",
  "℃": "°C",
  "℉": "°F",
  m2: "m²",
  m3: "m³",
  C: "°C",
  F: "°F",
};
export function convert(raw: string, base: string) {
  const match = raw
    .trim()
    .match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/);
  const suffix = match?.[2] || base;
  const source =
    units.find(
      (u) => u.id === suffix || u.name === suffix || u.id === aliases[suffix],
    ) ?? units.find((u) => u.id.toLowerCase() === suffix.toLowerCase());
  const group =
    source?.group ?? units.find((u) => u.id === base)?.group ?? groups[0];
  const invalid = { group, rows: [], id: source?.id ?? base };
  if (!match || !source)
    return { ...invalid, error: "输入数字和已知单位，例如 180cm" };
  if (/e[+-]?0*[1-9]\d{2,}$/i.test(match[1]))
    return { ...invalid, error: "指数超出范围" };
  const value = new D(match[1]);
  if (!value.isFinite() || Math.abs(value.e) > 30 || value.sd() > 24)
    return {
      ...invalid,
      error: "最多 24 位有效数字，数量级限制为 10⁻³⁰ 至 10³⁰",
    };
  const shifted = value.plus(source.offset);
  if (group === "温度" && shifted.isNegative() && !shifted.isZero())
    return { ...invalid, error: "温度不能低于绝对零度" };
  const rows = units
    .filter((u) => u.group === group)
    .map((u) => {
      const v = shifted
        .times(source.n)
        .times(u.d)
        .div(new D(source.d).times(u.n))
        .minus(u.offset);
      return { ...u, result: v.toSignificantDigits(15).toString() };
    });
  return { group, id: source.id, rows, error: "" };
}
