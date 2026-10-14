// 各轨使用不等长的立体声噪声，海浪和风的包络独立于循环周期。
const tracks = [
  { seconds: 7, cutoff: 5500, strength: 0.53, pulse: 0 },
  { seconds: 4, cutoff: 420, strength: 2.2, pulse: 0.084 },
  { seconds: 5, cutoff: 1400, strength: 1.25, pulse: 0.142 },
  { seconds: 2, cutoff: 0, strength: 0.26, pulse: 0 },
];

export function validMix(values: unknown): values is number[] {
  return (
    Array.isArray(values) &&
    values.length === tracks.length &&
    values.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
  );
}

export function fillNoise(samples: Float32Array, rate: number, rain: boolean) {
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  if (!rain) return;
  // 散落在背景雨幕上的短促雨滴，跨越缓冲区尾部的尾音绕回开头。
  for (let i = 0; i < (samples.length / rate) * 55; i++) {
    const start = Math.floor(samples.length * Math.random());
    const pitch = 600 + Math.random() * 2300;
    const amplitude = 0.2 + Math.random() ** 4 * 0.85;
    for (let j = 0; j < rate * 0.042; j++) {
      const t = j / rate;
      samples[(start + j) % samples.length] +=
        amplitude *
        Math.sin(2 * Math.PI * pitch * t * (1 + 3 * t)) *
        Math.exp(-175 * t);
    }
  }
}

function modulate(
  ctx: AudioContext,
  param: AudioParam,
  frequency: number,
  depth: number,
) {
  const wave = ctx.createOscillator(),
    scale = ctx.createGain();
  wave.frequency.value = frequency;
  scale.gain.value = depth;
  wave.connect(scale).connect(param);
  wave.start();
}

export function createMixer(ctx: AudioContext) {
  const master = ctx.createGain(),
    fade = ctx.createGain(),
    limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.ratio.value = 12;
  master.gain.value = 0;
  master.connect(limiter).connect(fade).connect(ctx.destination);
  const channels = tracks.map(({ seconds, cutoff, strength, pulse }, index) => {
    const samples = ctx.createBuffer(
      2,
      seconds * ctx.sampleRate,
      ctx.sampleRate,
    );
    for (let i = 0; i < 2; i++)
      fillNoise(samples.getChannelData(i), ctx.sampleRate, index === 0);
    const src = ctx.createBufferSource(),
      volume = ctx.createGain();
    src.buffer = samples;
    src.loop = true;
    volume.gain.value = 0;
    if (cutoff) {
      const filter = ctx.createBiquadFilter(),
        envelope = ctx.createGain();
      filter.type = "lowpass";
      filter.frequency.value = cutoff;
      filter.Q.value = -4;
      if (pulse) {
        envelope.gain.value = 0.56;
        modulate(ctx, envelope.gain, pulse, 0.4);
        modulate(ctx, filter.frequency, pulse, cutoff * 0.45);
        modulate(ctx, filter.frequency, 0.037, cutoff * 0.2);
      }
      src.connect(filter).connect(envelope).connect(volume);
    } else src.connect(volume);
    volume.connect(master);
    src.start();
    return (level: number) =>
      volume.gain.setTargetAtTime(
        (level * strength) / 100,
        ctx.currentTime,
        0.04,
      );
  });
  return {
    mix(levels: number[], gain: number) {
      channels.forEach((apply, i) => apply(levels[i]));
      master.gain.setTargetAtTime(gain / 100, ctx.currentTime, 0.05);
    },
    // 用音频时钟预约最后 10 秒渐弱，避免后台页面定时器降频导致一直播放。
    sleep(seconds: number) {
      const now = ctx.currentTime,
        volume = fade.gain;
      volume.cancelScheduledValues(now);
      volume.setValueAtTime(volume.value, now);
      volume.linearRampToValueAtTime(1, now + 0.08);
      if (seconds > 0) {
        volume.setValueAtTime(1, now + Math.max(0.08, seconds - 10));
        volume.linearRampToValueAtTime(0, now + seconds);
      }
    },
  };
}
