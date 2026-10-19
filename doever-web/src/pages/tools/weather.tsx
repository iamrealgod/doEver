import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Cloud,
  CloudSun,
  CloudRain,
  Download,
  Snowflake,
  Sun,
  Wind,
  Shuffle,
} from "lucide-react";
import { download } from "@/utils/output";
import {
  weatherNames,
  skies,
  localDate,
  validTemperature,
  landscape,
  printCard,
  type Weather,
} from "@/utils/weather";
import { weatherMessages } from "@/utils/weatherMessages";
import "./weather.css";

const icons = [Sun, CloudSun, Cloud, CloudRain, Snowflake, Wind];
const messages = [
  "见字如晤，想寄一片海给你。",
  "风从海上来，带走了一些心事。",
  "今天也有值得记住的小事。",
  "等到下次见面，慢慢讲给你听。",
  "很想和你一起走这段路。",
  ...weatherMessages,
];

export default function WeatherPostcard() {
  const [weather, setWeather] = useState<Weather>("晴");
  const [sky, setSky] = useState<(typeof skies)[number]>("白天");
  const [date, setDate] = useState(() => localDate(new Date()));
  const [place, setPlace] = useState("");
  const [temp, setTemp] = useState("");
  const [note, setNote] = useState(messages[0]);
  const [report, say] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useMemo(() => landscape(weather, sky), [weather, sky]);
  const valid = validTemperature(temp);
  const error = !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ? "请填写完整日期"
    : !valid
      ? "气温范围为 −100 至 100°C，最多一位小数"
      : "";
  useLayoutEffect(() => {
    printCard(
      canvas.current!,
      scene,
      date,
      place,
      weather,
      valid ? temp.trim() : "",
      note,
    );
  }, [scene, date, place, weather, temp, valid, note]);
  return (
    <section className="weather-post">
      <div className="weather-print">
        <canvas
          ref={canvas}
          width={1500}
          height={1000}
          aria-label={[
            date,
            place,
            sky,
            weather,
            temp ? temp + "°C" : "",
            note,
          ].join(" ")}
        />
      </div>
      <aside>
        <div className="weather-options">
          {weatherNames.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={name}
                onClick={() => setWeather(name)}
                aria-pressed={weather === name}
              >
                <Icon size={23} />
                {name}
              </button>
            );
          })}
        </div>
        <div className="weather-sky">
          {skies.map((s) => (
            <button key={s} aria-pressed={sky === s} onClick={() => setSky(s)}>
              {s}
            </button>
          ))}
        </div>
        <div className="weather-fields">
          <label>
            地点
            <input
              value={place}
              maxLength={12}
              placeholder="城市或地名"
              onChange={(e) => setPlace(e.target.value)}
            />
          </label>
          <label>
            气温 °C
            <input
              value={temp}
              placeholder="选填"
              maxLength={6}
              aria-invalid={!valid}
              onChange={(e) => setTemp(e.target.value)}
            />
          </label>
        </div>
        <label>
          日期
          <input
            type="date"
            value={date}
            min="0001-01-01"
            max="9999-12-31"
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <div className="weather-message">
          <label>
            寄语
            <input
              value={note}
              maxLength={28}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <button
            title="换一句寄语"
            aria-label="换一句寄语"
            onClick={() =>
              setNote(messages[(messages.indexOf(note) + 1) % messages.length])
            }
          >
            <Shuffle size={18} />
          </button>
        </div>
        <button
          className="primary"
          disabled={!!error}
          onClick={() =>
            canvas.current?.toBlob((blob) =>
              blob
                ? download(blob, "Postcard-" + date + ".png")
                : say("导出失败，请重试"),
            )
          }
        >
          <Download size={18} />
          下载明信片
        </button>
        {(error || report) && <p role="status">{error || report}</p>}
      </aside>
    </section>
  );
}
