import toWav from "audiobuffer-to-wav";
import { duration, frequency } from "./score";
import type { Song } from "./types";
function tone(
  out: AudioNode,
  start: number,
  hz: number,
  end: number,
  level: number,
  type: OscillatorType = "sine",
  fall = false,
) {
  const ctx = out.context,
    osc = ctx.createOscillator(),
    env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, start);
  if (fall) osc.frequency.exponentialRampToValueAtTime(50, start + 0.11);
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(level, start + 0.006);
  env.gain.exponentialRampToValueAtTime(0.00001, start + end);
  osc.connect(env).connect(out);
  osc.start(start);
  osc.stop(start + end + 0.004);
}
export function sound(
  out: AudioNode,
  mask: number,
  instrument: number,
  at: number,
) {
  frequency.forEach((pitch, row) => {
    if (!(mask & (1 << row))) return;
    if (instrument === 0) {
      tone(out, at, pitch, 0.58, 0.1);
      tone(out, at, pitch * 3, 0.13, 0.036);
    } else if (instrument === 1) {
      tone(out, at, pitch * 2, 1, 0.078);
      tone(out, at, pitch * 4.01, 0.58, 0.032);
    } else tone(out, at, pitch / 2, 0.86, 0.105, "triangle");
  });
  if (mask & 128) tone(out, at, 168, 0.45, 0.2, "sine", true);
  if (mask & 64) {
    const ctx = out.context;
    const noise = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * 0.115),
      ctx.sampleRate,
    );
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] =
        (Math.random() * 2 - 1) * 0.14 * Math.exp((-i / data.length) * 6);
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 980;
    source.buffer = noise;
    source.connect(filter).connect(out);
    source.start(at);
  }
}
export async function render(song: Song) {
  const columns = song.bars.flat(),
    beat = duration(song),
    rate = 44100;
  const ctx = new OfflineAudioContext(
    1,
    Math.ceil(rate * ((columns.length - 1) * beat + 1.05)),
    rate,
  );
  columns.forEach((mask, i) =>
    sound(ctx.destination, mask, song.instrument, i * beat),
  );
  return new Blob([toWav(await ctx.startRendering())], { type: "audio/wav" });
}
