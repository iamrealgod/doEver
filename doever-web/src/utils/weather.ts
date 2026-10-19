export const weatherNames = ["晴", "多云", "阴", "雨", "雪", "风"] as const;
export type Weather = (typeof weatherNames)[number];
export const skies = ["白天", "黄昏", "夜晚"] as const;
type Sky = (typeof skies)[number];

export function localDate(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
}
export function validTemperature(raw: string) {
  if (!raw.trim()) return true;
  return (
    /^[+-]?\d{1,3}(\.\d)?$/.test(raw.trim()) && Math.abs(Number(raw)) <= 100
  );
}

function randomSequence() {
  let seed = 151;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

// Cache the textured print independently of the lettering.
export function landscape(weather: Weather, sky: Sky) {
  const scene = document.createElement("canvas");
  scene.width = 1500;
  scene.height = 720;
  const ctx = scene.getContext("2d")!,
    random = randomSequence();
  const night = sky === "夜晚",
    dusk = sky === "黄昏",
    snow = weather === "雪",
    rain = weather === "雨";
  const dark = rain || weather === "阴";
  const [top, bottom, sea, cliff, grass, cloud] = night
    ? ["#142442", "#5f91bb", "#143e68", "#112438", "#25526b", "#99bad0"]
    : dusk
      ? ["#af6073", "#ffbd81", "#437187", "#243444", "#866155", "#ffdec3"]
      : dark
        ? ["#546f88", "#d8e0df", "#487280", "#223b4b", "#4e7662", "#b3c7d4"]
        : snow
          ? ["#769cc3", "#f9fcfe", "#77adc6", "#365069", "#dce6ef", "#e8eff4"]
          : ["#429cd6", "#c7edf5", "#18889f", "#123c4a", "#6c9736", "#fffce3"];
  function path(d: string, fill: string) {
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(d));
  }
  function disk(x: number, y: number, r: number, fill: string) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  const shade = ctx.createLinearGradient(0, 0, 0, 485);
  shade.addColorStop(0, top);
  shade.addColorStop(1, bottom);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1500, 720);
  const sun = night ? "#fffbd9" : dusk ? "#fff7a9" : "#ffda59";
  if (night)
    for (let i = 0; i < 100; i++)
      disk(random() * 1500, random() * 390, random() * 2, "#fff9");
  if (!dark && !snow) disk(442, dusk ? 397 : 244, night ? 65 : 108, sun);
  const clear = weather === "晴" || weather === "风";
  const count = clear ? 3 : dark ? 14 : 8;
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.translate(
      i === 0 ? 0 : i === 1 ? 1110 : random() * 1500,
      i < 2 ? 290 + i * 54 : random() * 335,
    );
    const scale =
      (i < 2 ? 1.2 : random() + 0.36) * (weather === "风" ? 1.9 : 1);
    ctx.scale(scale, weather === "风" ? 0.3 : scale);
    ctx.globalAlpha = clear ? 0.75 : i % 2 ? 0.48 : 0.76;
    path(
      "M-365 0 Q-340 -45 -242 -28 Q-210 -90 -132 -63 C-99 -161 42 -162 53 -58 Q115 -86 153 -21 Q276 -35 302 0Z",
      cloud,
    );
    ctx.restore();
  }
  if (weather === "多云") {
    path(
      "M250 316Q272 280 328 292C331 175 488 193 492 268Q564 241 582 294L690 316Z",
      cloud,
    );
  }
  path("M0 434L100 412L147 419L225 381L310 414L349 412L465 455L0 470Z", sea);
  ctx.fillStyle = sea;
  ctx.fillRect(0, 454, 1500, 266);
  for (let i = 0; i < 450; i++) {
    const x = random() * 1500,
      y = 455 + random() * 263;
    ctx.fillStyle =
      !dark && Math.abs(442 - x) < random() * 145
        ? sun + "aa"
        : i % 3
          ? "#fffcde58"
          : "#00275445";
    ctx.fillRect(x, y, random() * 86, random() * 4 + 1);
  }
  path("M168 553L211 545H294L262 565H195Z", cliff);
  path("M218 449V538H284Z", night ? "#ffc57d" : "#fffde5");
  path("M207 480V538H169Z", "#f25128");
  if (clear)
    for (const [x, y, k] of [
      [663, 185, 1.3],
      [750, 154, 0.85],
      [710, 250, 0.55],
      [1320, 237, 1],
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      ctx.rotate(-0.24);
      path(
        "M-44 -12 Q-21 -19 0 -5 Q16 -23 43 -12 Q14 -11 1 7 Q-21 -8 -44 -12",
        night ? "#ffc" : "#15283b",
      );
      ctx.restore();
    }
  // Lantern and keeper's cottage
  const ink = "#1b3240",
    brick = night ? "#c5453b" : "#ed4423",
    chalk = night ? "#98aec6" : "#fff7db";
  path("M950 485L979 180H1069L1100 485Z", chalk);
  path("M972 243H1076L1082 304H966ZM960 364H1088L1094 425H954Z", brick);
  path("M1024 180H1069L1100 485H1050Z", "#302b453b");
  path(
    "M962 193H1086V172H1066V107H982V172H962ZM1019 59H1028V96H1019Z M1008 317H1030V351H1008Z",
    ink,
  );
  path("M991 123H1018V169H991ZM1028 123H1056V169H1028Z", sun);
  if (night || dark) path("M990 125L0 227V420L990 163Z", "#fffdd839");
  path("M963 115L1024 71L1085 115Z", brick);
  path("M1125 463V360H1278V463Z", chalk);
  path("M1101 365L1144 299H1255L1303 365Z", brick);
  path("M1150 393H1180V460H1150ZM1215 390H1257V426H1215Z", ink);
  path(
    "M640 720L714 659L704 612L775 586L792 508L952 452L1193 462L1500 375V720Z",
    cliff,
  );
  path(
    "M747 581L798 491L954 433L1193 442L1500 349V720H941L1023 568L933 529Z",
    snow ? "#e3f4ff" : grass,
  );
  path("M850 720L1145 554L1343 553L1500 468V720Z", cliff);
  for (let i = 0; i < 390; i++) {
    const x = 905 + random() * 595,
      y = 550 + random() * 233;
    if (y < 1030 - x * 0.36) continue;
    ctx.strokeStyle = i % 2 ? grass : "#a8b975";
    ctx.lineWidth = random() * 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + random() * 32, y + 65);
    ctx.stroke();
    if (i % 3 === 0)
      disk(x, y, random() * 8 + 3, snow || i % 4 ? "#ffedd0" : "#ff9c35");
  }
  for (let i = 0; i < 700 && (rain || snow); i++) {
    const x = random() * 1500,
      y = random() * 720;
    if (snow) disk(x, y, random() * 5 + 1, "#fffC");
    else {
      ctx.strokeStyle = "#fff8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 11, y + 23);
      ctx.stroke();
    }
  }
  const image = ctx.getImageData(0, 0, 1500, 720);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (random() - 0.5) * 35;
    for (let j = 0; j < 3; j++) image.data[i + j] += grain;
  }
  ctx.putImageData(image, 0, 0);
  return scene;
}

export function printCard(
  canvas: HTMLCanvasElement,
  scene: HTMLCanvasElement,
  date: string,
  place: string,
  weather: Weather,
  temperature: string,
  note: string,
) {
  const ctx = canvas.getContext("2d")!;
  const ink = "#15383d";
  ctx.fillStyle = "#fffdef";
  ctx.fillRect(0, 0, 1500, 1000);
  ctx.drawImage(scene, 38, 38, 1424, 684);
  ctx.fillStyle = ink;
  ctx.font = "bold 62px serif";
  ctx.fillText(
    [place.trim(), weather, temperature ? Number(temperature) + "°C" : ""]
      .filter(Boolean)
      .join("  ·  "),
    56,
    828,
    1000,
  );
  ctx.font = "43px serif";
  ctx.fillText(note.trim(), 57, 931, 1060);
  ctx.save();
  ctx.translate(1320, 858);
  ctx.rotate(-0.18);
  ctx.strokeStyle = ctx.fillStyle = "#d74428";
  ctx.lineWidth = 4;
  for (const radius of [100, 110]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.textAlign = "center";
  ctx.font = "bold 25px monospace";
  ctx.fillText("POST", 0, -43);
  ctx.font = "bold 30px monospace";
  ctx.fillText(date.replaceAll("-", "."), 0, 10);
  ctx.font = "bold 25px monospace";
  ctx.fillText("DoEver.", 0, 62);
  for (const y of [-30, 30]) {
    ctx.fillRect(-93, y, 186, 3);
    ctx.stroke(new Path2D(`M-198 ${y}q24 -12 48 0t48 0`));
  }
  ctx.restore();
}
