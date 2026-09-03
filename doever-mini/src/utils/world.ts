import moment from "moment-timezone/builds/moment-timezone-with-data-10-year-range.js";
export const cities = [
  ["北京", "Asia/Shanghai", "Beijing"],
  ["伦敦", "Europe/London"],
  ["纽约", "America/New_York"],
  ["东京", "Asia/Tokyo"],
  ["巴黎", "Europe/Paris"],
  ["洛杉矶", "America/Los_Angeles"],
  ["新加坡", "Asia/Singapore"],
  ["香港", "Asia/Hong_Kong"],
  ["首尔", "Asia/Seoul"],
  ["悉尼", "Australia/Sydney"],
  ["奥克兰", "Pacific/Auckland"],
  ["新德里", "Asia/Kolkata", "Delhi"],
  ["加德满都", "Asia/Kathmandu"],
  ["多伦多", "America/Toronto"],
  ["柏林", "Europe/Berlin"],
  ["迪拜", "Asia/Dubai"],
  ["罗马", "Europe/Rome"],
  ["曼谷", "Asia/Bangkok"],
  ["温哥华", "America/Vancouver"],
  ["芝加哥", "America/Chicago"],
  ["圣保罗", "America/Sao_Paulo"],
  ["莫斯科", "Europe/Moscow"],
  ["开罗", "Africa/Cairo"],
  ["檀香山", "Pacific/Honolulu"],
  ["上海", "Asia/Shanghai"],
  ["台北", "Asia/Taipei"],
  ["旧金山", "America/Los_Angeles", "San Francisco"],
  ["阿姆斯特丹", "Europe/Amsterdam"],
  ["约翰内斯堡", "Africa/Johannesburg"],
  ["墨尔本", "Australia/Melbourne"],
  ["协调世界时", "Etc/UTC"],
].map(([name, zone, alias]) => ({ name, zone, alias }));
export function restore(data: unknown) {
  const names = Array.isArray(data)
    ? Array.from(
        new Set(data.filter((x) => cities.some((c) => c.name === x))),
      ).slice(0, 8)
    : [];
  return names.length ? names : ["北京", "伦敦", "纽约"];
}
export function matches(names: string[], q: string) {
  return cities
    .filter(
      (c) =>
        !names.includes(c.name) &&
        (c.name + (c.alias || "") + c.zone.replace(/_/g, " "))
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .slice(0, 6);
}
export function clocks(names: string[], instant: number) {
  const base = moment.tz(
    instant,
    cities.find((c) => c.name === names[0])!.zone,
  );
  return names.map((name) => {
    const zone = cities.find((c) => c.name === name)!.zone;
    const m = moment.tz(instant, zone),
      hour = m.hour(),
      minutes = m.utcOffset() - base.utcOffset();
    const diff =
      minutes === 0
        ? "同时刻 · 无时差"
        : (minutes > 0 ? "+" : "−") + Math.abs(minutes) / 60 + " h";
    const night = hour < 6 || hour >= 19;
    const sky = night
      ? "linear-gradient(145deg,#12202d,#3c5360)"
      : hour < 9 || hour >= 16
        ? "linear-gradient(145deg,#ffc594,#f6e1cb)"
        : "linear-gradient(145deg,#bcdde2,#edf3de)";
    return {
      name,
      zone,
      diff,
      date: m.format("YYYY.MM.DD") + " 周" + "日一二三四五六"[m.day()],
      time: m.format("HH:mm"),
      utc: "UTC" + m.format("Z"),
      work: m.day() > 0 && m.day() < 6 && hour >= 9 && hour < 18,
      sky,
      night,
      position: (hour * 60 + m.minute()) / 14.4,
    };
  });
}
export function plan(rows: ReturnType<typeof clocks>) {
  return rows.map((c) => [c.name, c.date, c.time, c.utc].join(" ")).join("\n");
}
