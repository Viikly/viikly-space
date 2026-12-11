/**
 * 兜底音色（#91）：后台还没上传录音时，在浏览器里现场算出来的雨声 / 风声 / 夜虫 / 列车声。
 * 纯 JS 生成 AudioBuffer，不占任何音频文件体积；录音上传后自动被替换。
 *
 * 思路是“物理上说得通的噪声塑形”，而不是旋律合成：
 * - 雨：两层不同频段的滤波噪声做雨幕 + 成百上千个随机的短促水滴瞬态；
 * - 风：布朗噪声低通，再用整除循环长度的慢速包络做阵风，循环无缝；
 * - 夜：几只不同音高、节奏、声像的蟋蟀 + 很轻的夜风；
 * - 列车：按轮轴经过听者的真实时刻排“咔嗒”，滚动声随距离衰减、声像随位置移动。
 */

type Channel = Float32Array<ArrayBuffer>;

// ---------- 基础 DSP ----------

/** 可复现的伪随机（mulberry32），同一个种子每次生成同样的声音 */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type FilterType = 'lowpass' | 'highpass' | 'bandpass';

/** RBJ 双二阶滤波，原地处理 */
function biquad(data: Channel, type: FilterType, freq: number, q: number, sr: number): void {
  const w = (2 * Math.PI * freq) / sr;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  let b0: number;
  let b1: number;
  let b2: number;
  if (type === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = (1 - cos) / 2;
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = (1 + cos) / 2;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = a1 / a0;
  const na2 = a2 / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = nb0 * x + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    data[i] = y;
  }
}

function whiteNoise(n: number, rand: () => number): Channel {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rand() * 2 - 1;
  return out;
}

/** 布朗噪声（带泄漏的积分），低频厚实 */
function brownNoise(n: number, rand: () => number): Channel {
  const out = new Float32Array(n);
  let last = 0;
  for (let i = 0; i < n; i++) {
    last = (last + 0.02 * (rand() * 2 - 1)) * 0.998;
    out[i] = last * 3.2;
  }
  return out;
}

function peak(data: Channel): number {
  let m = 0;
  for (let i = 0; i < data.length; i++) {
    const v = Math.abs(data[i]);
    if (v > m) m = v;
  }
  return m;
}

function normalize(chs: Channel[], target: number): void {
  const m = Math.max(...chs.map(peak), 1e-6);
  const k = target / m;
  for (const ch of chs) for (let i = 0; i < ch.length; i++) ch[i] *= k;
}

/**
 * 生成 len + fade 秒，再把尾巴等功率叠回开头，得到首尾无缝的循环。
 */
function makeLoop(
  ctx: BaseAudioContext,
  seconds: number,
  render: (n: number, sr: number) => [Channel, Channel]
): AudioBuffer {
  const sr = ctx.sampleRate;
  const fade = Math.floor(sr * 1.2);
  const n = Math.floor(sr * seconds);
  const [l, r] = render(n + fade, sr);
  const buffer = ctx.createBuffer(2, n, sr);
  const outs = [buffer.getChannelData(0), buffer.getChannelData(1)];
  [l, r].forEach((src, c) => {
    const out = outs[c];
    for (let i = 0; i < n; i++) out[i] = src[i];
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      out[i] = src[i] * Math.sin((t * Math.PI) / 2) + src[n + i] * Math.cos((t * Math.PI) / 2);
    }
  });
  return buffer;
}

function addScaled(target: Channel, src: Channel, gain: number): void {
  for (let i = 0; i < target.length; i++) target[i] += src[i] * gain;
}

// ---------- 雨 ----------

/** 太阳雨：偏亮、偏碎的中小雨，雨滴落在屋檐、树叶和站台顶棚上 */
export function buildRainBuffer(ctx: BaseAudioContext): AudioBuffer {
  return makeLoop(ctx, 14, (n, sr) => {
    const rand = rng(0x5eed1);
    const chans: [Channel, Channel] = [new Float32Array(n), new Float32Array(n)];

    for (let c = 0; c < 2; c++) {
      // 雨幕高频沙沙声
      const hiss = whiteNoise(n, rand);
      biquad(hiss, 'highpass', 1800, 0.6, sr);
      biquad(hiss, 'lowpass', 9000, 0.7, sr);
      // 远处的雨幕低频（像整片屋顶上的雨）
      const body = whiteNoise(n, rand);
      biquad(body, 'lowpass', 900, 0.6, sr);
      biquad(body, 'highpass', 160, 0.7, sr);
      // 缓慢起伏，避免机械感（周期整除循环长度不重要，尾部会被叠回）
      const phase = rand() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const swell = 0.85 + 0.15 * Math.sin(t * 0.45 + phase) * Math.sin(t * 0.17 + phase * 2);
        chans[c][i] = hiss[i] * 0.22 * swell + body[i] * 0.55 * swell;
      }
    }

    // 雨滴：每秒几十个短促瞬态，频率、远近、声像随机
    const drops = Math.floor((n / sr) * 70);
    for (let d = 0; d < drops; d++) {
      const at = Math.floor(rand() * (n - sr * 0.05));
      const near = rand();
      const amp = 0.05 + near * near * 0.35;
      const len = Math.floor(sr * (0.004 + rand() * 0.018));
      const freq = 1400 + rand() * 4800;
      const pan = rand() * 2 - 1;
      const gl = Math.cos(((pan + 1) * Math.PI) / 4);
      const gr = Math.sin(((pan + 1) * Math.PI) / 4);
      const burst = whiteNoise(len, rand);
      biquad(burst, 'bandpass', freq, 1.6 + rand() * 2, sr);
      for (let i = 0; i < len; i++) {
        const env = Math.exp((-i / len) * 6);
        const v = burst[i] * env * amp * 3;
        chans[0][at + i] += v * gl;
        chans[1][at + i] += v * gr;
      }
    }

    // 偶尔的大水滴“嘀”：从水槽、栏杆上落下，带一点下滑音高
    const plips = Math.floor((n / sr) * 2.2);
    for (let d = 0; d < plips; d++) {
      const at = Math.floor(rand() * (n - sr * 0.12));
      const len = Math.floor(sr * (0.05 + rand() * 0.05));
      const f0 = 1500 + rand() * 1600;
      const amp = 0.05 + rand() * 0.08;
      const pan = rand() * 1.6 - 0.8;
      const gl = Math.cos(((pan + 1) * Math.PI) / 4);
      const gr = Math.sin(((pan + 1) * Math.PI) / 4);
      let ph = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const f = f0 * (1 + 0.6 * Math.exp(-t * 8));
        ph += (2 * Math.PI * f) / sr;
        const v = Math.sin(ph) * Math.exp(-t * 7) * amp;
        chans[0][at + i] += v * gl;
        chans[1][at + i] += v * gr;
      }
    }

    normalize(chans, 0.8);
    return chans;
  });
}

// ---------- 白天：风 + 远处的鸟 ----------

export function buildDayBuffer(ctx: BaseAudioContext): AudioBuffer {
  return makeLoop(ctx, 20, (n, sr) => {
    const rand = rng(0xda7);
    const chans: [Channel, Channel] = [new Float32Array(n), new Float32Array(n)];
    const seconds = n / sr;

    for (let c = 0; c < 2; c++) {
      const wind = brownNoise(n, rand);
      biquad(wind, 'lowpass', 520, 0.6, sr);
      biquad(wind, 'highpass', 70, 0.7, sr);
      // 阵风里的一点“呼——”声：带通噪声，跟着同一条包络
      const whistle = whiteNoise(n, rand);
      biquad(whistle, 'bandpass', 620 + c * 90, 3.5, sr);
      const p1 = rand() * Math.PI * 2;
      const p2 = rand() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const gust = 0.55 + 0.3 * Math.sin((2 * Math.PI * t) / 9.5 + p1) + 0.15 * Math.sin((2 * Math.PI * t) / 3.7 + p2);
        chans[c][i] = wind[i] * gust * 0.9 + whistle[i] * Math.max(0, gust - 0.55) * 0.35;
      }
    }

    // 远处鸟鸣：零星几串短促上滑音，低通后放得很轻，只做“空气里有生命”的点缀
    let t = 1.2 + rand() * 2;
    while (t < seconds - 2) {
      const notes = 2 + Math.floor(rand() * 4);
      const base = 2800 + rand() * 1800;
      const pan = rand() * 1.6 - 0.8;
      const gl = Math.cos(((pan + 1) * Math.PI) / 4);
      const gr = Math.sin(((pan + 1) * Math.PI) / 4);
      const amp = 0.025 + rand() * 0.03;
      let at = t;
      for (let k = 0; k < notes; k++) {
        const len = Math.floor(sr * (0.05 + rand() * 0.07));
        const start = Math.floor(at * sr);
        const sweep = 0.15 + rand() * 0.35;
        let ph = 0;
        for (let i = 0; i < len && start + i < n; i++) {
          const u = i / len;
          const f = base * (1 - sweep / 2 + sweep * u) * (1 + 0.02 * Math.sin(u * 60));
          ph += (2 * Math.PI * f) / sr;
          const env = Math.sin(Math.PI * u) ** 2;
          const v = Math.sin(ph) * env * amp;
          chans[0][start + i] += v * gl;
          chans[1][start + i] += v * gr;
        }
        at += len / sr + 0.04 + rand() * 0.08;
      }
      t = at + 2.5 + rand() * 5;
    }

    for (const ch of chans) biquad(ch, 'lowpass', 7000, 0.7, sr);
    normalize(chans, 0.7);
    return chans;
  });
}

// ---------- 夜：蟋蟀 + 很轻的夜风 ----------

export function buildNightBuffer(ctx: BaseAudioContext): AudioBuffer {
  return makeLoop(ctx, 16, (n, sr) => {
    const rand = rng(0x1167);
    const chans: [Channel, Channel] = [new Float32Array(n), new Float32Array(n)];
    const seconds = n / sr;

    for (let c = 0; c < 2; c++) {
      const wind = brownNoise(n, rand);
      biquad(wind, 'lowpass', 380, 0.6, sr);
      addScaled(chans[c], wind, 0.35);
    }

    // 4 只蟋蟀：每声“唧”是 3–4 个 4–5 kHz 的短脉冲
    for (let k = 0; k < 4; k++) {
      const freq = 4200 + rand() * 900;
      const period = 0.45 + rand() * 0.5;
      const pulses = 3 + Math.floor(rand() * 2);
      const amp = 0.04 + rand() * 0.05 * (k === 0 ? 1.5 : 1);
      const pan = rand() * 1.8 - 0.9;
      const gl = Math.cos(((pan + 1) * Math.PI) / 4);
      const gr = Math.sin(((pan + 1) * Math.PI) / 4);
      // 时不时停一会儿，更像真的
      let t = rand() * period;
      while (t < seconds) {
        const rest = rand() < 0.12;
        if (!rest) {
          for (let p = 0; p < pulses; p++) {
            const start = Math.floor((t + p * 0.022) * sr);
            const len = Math.floor(sr * 0.014);
            for (let i = 0; i < len && start + i < n; i++) {
              const u = i / len;
              const v = Math.sin((2 * Math.PI * freq * (start + i)) / sr) * Math.sin(Math.PI * u) * amp;
              chans[0][start + i] += v * gl;
              chans[1][start + i] += v * gr;
            }
          }
        }
        t += rest ? period * (2 + rand() * 3) : period * (0.92 + rand() * 0.16);
      }
    }

    for (const ch of chans) biquad(ch, 'lowpass', 8000, 0.7, sr);
    normalize(chans, 0.6);
    return chans;
  });
}

// ---------- 列车 ----------

export interface TrainPassGeometry {
  duration: number;
  fromX: number;
  toX: number;
  length: number;
  axles: number[];
  listenerX: number;
  viewport: number;
}

/**
 * 高架列车驶过：滚动轰鸣 + 轮轨摩擦 + 与画面同步的轨缝“咔嗒”。
 * 音量随列车最近点与听者的距离衰减，声像跟着列车从右往左走。
 */
export function buildTrainPassBuffer(ctx: BaseAudioContext, g: TrainPassGeometry): AudioBuffer {
  const sr = ctx.sampleRate;
  const tail = 1.2;
  const total = g.duration + tail;
  const n = Math.floor(sr * total);
  const rand = rng(Math.floor(Math.random() * 1e9));
  const speed = (g.fromX - g.toX) / g.duration; // px/s，向左为正
  const half = g.viewport / 2;

  const rumble = brownNoise(n, rand);
  biquad(rumble, 'lowpass', 160, 0.8, sr);
  const roar = whiteNoise(n, rand);
  biquad(roar, 'bandpass', 850, 0.6, sr);
  const hiss = whiteNoise(n, rand);
  biquad(hiss, 'highpass', 3500, 0.7, sr);

  const buffer = ctx.createBuffer(2, n, sr);
  const L = buffer.getChannelData(0);
  const R = buffer.getChannelData(1);

  for (let i = 0; i < n; i++) {
    const t = Math.min(i / sr, g.duration);
    const head = g.fromX - speed * t;
    const tailX = head + g.length;
    // 列车上离听者最近的点
    const nearest = g.listenerX < head ? head : g.listenerX > tailX ? tailX : g.listenerX;
    const d = Math.abs(nearest - g.listenerX) / half;
    let amp = 1 / (1 + d * d * 6);
    // 驶离后的余音
    if (i / sr > g.duration) amp *= Math.exp(-((i / sr - g.duration) / tail) * 5);
    // 声像：最近点在右侧 → 偏右；车身横跨听者时居中、更宽
    const pan = Math.max(-0.9, Math.min(0.9, (nearest - g.listenerX) / half));
    const gl = Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = Math.sin(((pan + 1) * Math.PI) / 4);
    const overlap = nearest === g.listenerX ? 1 : 0;
    const v = rumble[i] * 0.9 * amp + roar[i] * 0.22 * amp + hiss[i] * 0.05 * amp * (0.5 + overlap);
    L[i] = v * gl;
    R[i] = v * gr;
  }

  // 轨缝咔嗒：每根轮轴经过听者脚下的那一刻
  for (const axle of g.axles) {
    const at = (g.fromX + axle - g.listenerX) / speed;
    if (at < 0 || at > g.duration) continue;
    const start = Math.floor(at * sr);
    const len = Math.floor(sr * 0.045);
    const click = whiteNoise(len, rand);
    biquad(click, 'bandpass', 1600 + rand() * 500, 1.2, sr);
    const amp = 0.5 + rand() * 0.2;
    for (let i = 0; i < len && start + i < n; i++) {
      const u = i / len;
      const thump = Math.sin((2 * Math.PI * 95 * i) / sr) * Math.exp(-u * 7) * 0.9;
      const v = (click[i] * Math.exp(-u * 14) * 1.6 + thump) * amp;
      L[start + i] += v;
      R[start + i] += v;
    }
  }

  normalize([L, R], 0.85);
  return buffer;
}

/** 换站列车穿屏：由远及近再远去的“呼——”，声像从右扫到左 */
export function buildTransitBuffer(ctx: BaseAudioContext, duration: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const total = duration + 0.8;
  const n = Math.floor(sr * total);
  const rand = rng(Math.floor(Math.random() * 1e9));
  const rumble = brownNoise(n, rand);
  biquad(rumble, 'lowpass', 220, 0.7, sr);
  const air = whiteNoise(n, rand);
  biquad(air, 'bandpass', 1100, 0.5, sr);

  const buffer = ctx.createBuffer(2, n, sr);
  const L = buffer.getChannelData(0);
  const R = buffer.getChannelData(1);
  const peakAt = duration * 0.38;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const x = (t - peakAt) / (duration * 0.32);
    const amp = Math.exp(-x * x * 1.6);
    const pan = Math.max(-0.85, Math.min(0.85, -x * 0.7));
    const gl = Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = Math.sin(((pan + 1) * Math.PI) / 4);
    const v = (rumble[i] * 0.9 + air[i] * 0.35) * amp;
    L[i] = v * gl;
    R[i] = v * gr;
  }
  normalize([L, R], 0.75);
  return buffer;
}
