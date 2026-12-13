import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { playSkyRipple } from '../../lib/lineAudio';
import { interpolateSky, wrapHour, type Weather } from '../../lib/skyClock';
import {
  drawFlock,
  drawFog,
  makePetal,
  makeRainDrop,
  makeSnowflake,
  spawnFlock,
  stepAndDrawPetal,
  stepAndDrawRain,
  stepAndDrawSnow,
  type Flock,
  type Petal,
  type RainDrop,
  type Snowflake,
} from './skyCritters';
import { MAX_METEORS, SKY_FRAGMENT, SKY_VERTEX } from './skyShader';
import { FujiRange } from './FujiRange';
import { SkyTrail } from './skyTrail';
import { resolveSlotBlend, SKY_SLOTS } from './skyPlates';

interface SkyStageProps {
  hour: number;
  weather: Weather;
  soundEnabled: boolean;
  /** 是否显示鼠标拖尾与点击效果（404 等静态页可关闭） */
  interactive?: boolean;
}

interface PlateTex {
  tex: WebGLTexture;
  w: number;
  h: number;
  haze: [number, number, number];
  ready: boolean;
}

interface MeteorState {
  x: number;
  y: number;
  angle: number;
  start: number;
  duration: number;
}

const UNIFORMS = [
  'u_texA',
  'u_texB',
  'u_sizeA',
  'u_sizeB',
  'u_coverA',
  'u_coverB',
  'u_mix',
  'u_mulA',
  'u_addA',
  'u_shadowA',
  'u_satA',
  'u_mulB',
  'u_addB',
  'u_shadowB',
  'u_satB',
  'u_hazeA',
  'u_hazeB',
  'u_time',
  'u_res',
  'u_pointer',
  'u_scroll',
  'u_light',
  'u_lightColor',
  'u_rays',
  'u_night',
  'u_meteors',
] as const;
type UniformName = (typeof UNIFORMS)[number];

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** 取插画底部若干行的平均色作为地平线雾霭色 */
function sampleHaze(img: HTMLImageElement): [number, number, number] {
  try {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 16;
    const ctx = c.getContext('2d');
    if (!ctx) return [0.86, 0.93, 0.99];
    ctx.drawImage(
      img,
      0,
      img.naturalHeight * 0.9,
      img.naturalWidth,
      img.naturalHeight * 0.1,
      0,
      0,
      32,
      16
    );
    const data = ctx.getImageData(0, 0, 32, 16).data;
    let r = 0;
    let g = 0;
    let b = 0;
    const n = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
    }
    return [r / n / 255, g / n / 255, b / n / 255];
  } catch {
    return [0.86, 0.93, 0.99];
  }
}

function shortestHourDelta(from: number, to: number): number {
  let d = wrapHour(to) - wrapHour(from);
  if (d > 12) d -= 24;
  if (d < -12) d += 24;
  return d;
}

function birdColor(hour: number): string {
  const h = wrapHour(hour);
  if (h < 8.5 || h > 16.5) return 'rgba(48, 38, 76, 0.78)';
  return 'rgba(24, 52, 88, 0.6)';
}

export function SkyStage({ hour, weather, soundEnabled, interactive = true }: SkyStageProps) {
  const glRef = useRef<HTMLCanvasElement | null>(null);
  const fgRef = useRef<HTMLCanvasElement | null>(null);
  const trailRef = useRef<HTMLCanvasElement | null>(null);
  const hourRef = useRef(hour);
  const weatherRef = useRef(weather);
  const soundRef = useRef(soundEnabled);
  const prefersReducedMotion = useReducedMotion();
  const reducedRef = useRef(Boolean(prefersReducedMotion));
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    hourRef.current = hour;
  }, [hour]);
  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);
  useEffect(() => {
    reducedRef.current = Boolean(prefersReducedMotion);
  }, [prefersReducedMotion]);

  useEffect(() => {
    const glCanvas = glRef.current;
    const fgCanvas = fgRef.current;
    if (!glCanvas || !fgCanvas) return;
    const fg = fgCanvas.getContext('2d');
    const trailCanvas = trailRef.current;
    const tctx = trailCanvas?.getContext('2d') ?? null;
    const gl = glCanvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'low-power',
    });
    if (!gl) {
      setFallback(true);
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('[SkyStage]', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, SKY_VERTEX);
    const fs = compile(gl.FRAGMENT_SHADER, SKY_FRAGMENT);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      setFallback(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const U = {} as Record<UniformName, WebGLUniformLocation | null>;
    for (const name of UNIFORMS) U[name] = gl.getUniformLocation(program, name);
    gl.uniform1i(U.u_texA, 0);
    gl.uniform1i(U.u_texB, 1);

    // ---------- 纹理 ----------
    const plates = new Map<string, PlateTex>();
    let disposed = false;
    let rafId = 0;
    const requestFrame = () => {
      if (!rafId && !disposed) rafId = requestAnimationFrame(frame);
    };
    for (const slot of SKY_SLOTS) {
      if (plates.has(slot.src)) continue;
      const tex = gl.createTexture();
      if (!tex) continue;
      const entry: PlateTex = { tex, w: 1920, h: 1080, haze: [0.86, 0.93, 0.99], ready: false };
      plates.set(slot.src, entry);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([200, 225, 250, 255])
      );
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (disposed) return;
        entry.w = img.naturalWidth;
        entry.h = img.naturalHeight;
        entry.haze = sampleHaze(img);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        entry.ready = true;
        glCanvas.style.opacity = '1';
        requestFrame();
      };
      img.src = slot.src;
    }

    // ---------- 尺寸 ----------
    let width = 0;
    let height = 0;
    let fgDpr = 1;
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const glScale = Math.min(window.devicePixelRatio || 1, width > 1600 ? 1 : 1.25);
      glCanvas.width = Math.max(1, Math.floor(width * glScale));
      glCanvas.height = Math.max(1, Math.floor(height * glScale));
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      fgDpr = Math.min(window.devicePixelRatio || 1, 2);
      fgCanvas.width = Math.floor(width * fgDpr);
      fgCanvas.height = Math.floor(height * fgDpr);
      if (trailCanvas) {
        trailCanvas.width = fgCanvas.width;
        trailCanvas.height = fgCanvas.height;
      }
      requestFrame();
    };
    resize();

    // ---------- 交互 ----------
    let pointerX = 0.5;
    let pointerY = 0.4;
    let smoothPX = 0.5;
    let smoothPY = 0.4;
    const trail = new SkyTrail();
    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX / Math.max(width, 1);
      pointerY = e.clientY / Math.max(height, 1);
      if (interactive && e.pointerType === 'mouse' && !reducedRef.current) {
        trail.move(e.clientX, e.clientY, performance.now() / 1000);
      }
      requestFrame();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!interactive || e.button !== 0) return;
      if (!reducedRef.current) trail.click(e.clientX, e.clientY, performance.now() / 1000);
      // 点在按钮、链接或看板娘上时由它们自己发声，天空不再叠加提示音
      const target = e.target instanceof Element ? e.target : null;
      if (!target?.closest('button, a, input, textarea, select, [role="button"]')) {
        playSkyRipple(weatherRef.current, soundRef.current);
      }
      requestFrame();
    };
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    // ---------- 状态 ----------
    let displayHour = wrapHour(hourRef.current);
    let rainW = weatherRef.current === 'rain' ? 1 : 0;
    let snowW = weatherRef.current === 'snow' ? 1 : 0;
    let fogW = weatherRef.current === 'fog' ? 1 : 0;
    const meteors: MeteorState[] = [];
    let nextMeteorAt = performance.now() / 1000 + rand(1, 3);
    const flocks: Flock[] = [];
    let nextFlockAt = performance.now() / 1000 + rand(1.5, 4);
    const petals: Petal[] = [];
    const drops: RainDrop[] = [];
    const flakes: Snowflake[] = [];
    const meteorBuf = new Float32Array(MAX_METEORS * 4);
    const t0 = performance.now() / 1000;
    let lastNow = t0;

    function frame() {
      rafId = 0;
      if (disposed || !gl || !fg || !glCanvas) return;
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, now - lastNow);
      lastNow = now;
      const reduced = reducedRef.current;
      const w = weatherRef.current;

      // 时刻平滑过渡（沿最短方向绕表盘）
      const delta = shortestHourDelta(displayHour, hourRef.current);
      displayHour =
        Math.abs(delta) < 0.01 || reduced
          ? hourRef.current
          : wrapHour(displayHour + delta * Math.min(1, dt * 3));
      rainW += ((w === 'rain' ? 1 : 0) - rainW) * Math.min(1, dt * 2);
      // 雪、雾淡入淡出得更慢一些，像天气真的在变
      snowW += ((w === 'snow' ? 1 : 0) - snowW) * Math.min(1, dt * 1.2);
      fogW += ((w === 'fog' ? 1 : 0) - fogW) * Math.min(1, dt * 0.8);
      if (reduced) {
        snowW = w === 'snow' ? 1 : 0;
        fogW = w === 'fog' ? 1 : 0;
      }

      const blend = resolveSlotBlend(displayHour);
      const A = SKY_SLOTS[blend.a];
      const B = SKY_SLOTS[blend.b];
      const pa = plates.get(A.src);
      const pb = plates.get(B.src);
      const m = blend.mix;
      const night = lerp(A.night, B.night, m);

      smoothPX += (pointerX - smoothPX) * Math.min(1, dt * 2.2);
      smoothPY += (pointerY - smoothPY) * Math.min(1, dt * 2.2);

      // 流星：统一从右上往左下，细而淡，间隔较短
      if (!reduced && night > 0.35 && now > nextMeteorAt && meteors.length < MAX_METEORS) {
        const aspect = width / Math.max(height, 1);
        meteors.push({
          x: rand(0.4, 1.05) * aspect,
          y: rand(-0.04, 0.3),
          angle: Math.PI - 0.6 + rand(-0.04, 0.04),
          start: now,
          duration: rand(0.9, 1.4),
        });
        nextMeteorAt = now + (Math.random() < 0.3 ? rand(0.25, 0.8) : rand(1.1, 2.8));
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        if (now - meteors[i].start > meteors[i].duration) meteors.splice(i, 1);
      }
      meteorBuf.fill(-1);
      meteors.forEach((mt, i) => {
        meteorBuf.set([mt.x, mt.y, mt.angle, (now - mt.start) / mt.duration], i * 4);
      });

      // ---------- WebGL ----------
      if (pa && pb) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, pa.tex);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, pb.tex);
        gl.uniform2f(U.u_sizeA, pa.w, pa.h);
        gl.uniform2f(U.u_sizeB, pb.w, pb.h);
        gl.uniform1f(U.u_coverA, A.cover);
        gl.uniform1f(U.u_coverB, B.cover);
        gl.uniform1f(U.u_mix, m);
        gl.uniform3fv(U.u_mulA, A.grade.mul);
        gl.uniform3fv(U.u_addA, A.grade.add);
        gl.uniform3fv(U.u_shadowA, A.grade.shadow);
        gl.uniform1f(U.u_satA, A.grade.sat);
        gl.uniform3fv(U.u_mulB, B.grade.mul);
        gl.uniform3fv(U.u_addB, B.grade.add);
        gl.uniform3fv(U.u_shadowB, B.grade.shadow);
        gl.uniform1f(U.u_satB, B.grade.sat);
        gl.uniform3fv(U.u_hazeA, pa.haze);
        gl.uniform3fv(U.u_hazeB, pb.haze);
        gl.uniform1f(U.u_time, reduced ? 12 : now - t0);
        gl.uniform2f(U.u_res, glCanvas.width, glCanvas.height);
        gl.uniform2f(U.u_pointer, smoothPX, smoothPY);
        gl.uniform1f(U.u_scroll, window.scrollY * (glCanvas.height / Math.max(height, 1)));
        const light = lerp3([A.light[0], A.light[1], 0], [B.light[0], B.light[1], 0], m);
        gl.uniform2f(U.u_light, light[0], light[1]);
        gl.uniform3fv(U.u_lightColor, lerp3(A.lightColor, B.lightColor, m));
        gl.uniform1f(U.u_rays, lerp(A.rays, B.rays, m) * (1 - rainW * 0.5) * (1 - snowW * 0.45) * (1 - fogW * 0.7));
        gl.uniform1f(U.u_night, night);
        gl.uniform4fv(U.u_meteors, meteorBuf);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // ---------- 前景：鸟群 / 花瓣 ----------
      fg.setTransform(fgDpr, 0, 0, fgDpr, 0, 0);
      fg.clearRect(0, 0, width, height);
      // 雾是静态也成立的效果，减弱动效时同样绘制（只是不漂移）
      // 雪天也带一层较淡的冷白雾气，让晴空插画像是阴下来了
      drawFog(fg, width, height, Math.max(fogW, snowW * 0.4), reduced ? 0 : now - t0, night);
      if (!reduced) {
        const birdsAllowed = night < 0.4 && w !== 'rain' && w !== 'snow' && w !== 'fog';
        if (birdsAllowed && now > nextFlockAt && flocks.length < 2) {
          flocks.push(spawnFlock(now, width, height));
          nextFlockAt = now + rand(9, 20);
        }
        const color = birdColor(displayHour);
        for (let i = flocks.length - 1; i >= 0; i--) {
          if (!drawFlock(fg, flocks[i], now, width, color)) flocks.splice(i, 1);
        }

        const petalTarget = w === 'petals' ? (width < 720 ? 8 : 16) : 0;
        while (petals.length < petalTarget) petals.push(makePetal(width, height, true));
        if (petals.length > petalTarget) petals.length = petalTarget;
        for (const p of petals) stepAndDrawPetal(fg, p, dt, now, width, height);

        const dropTarget = rainW > 0.02 ? Math.round((width < 720 ? 60 : 130) * rainW) : 0;
        while (drops.length < dropTarget) drops.push(makeRainDrop(width, height, true));
        if (drops.length > dropTarget) drops.length = dropTarget;
        if (drops.length) stepAndDrawRain(fg, drops, dt, width, height, rainW);

        const flakeTarget = snowW > 0.02 ? Math.round((width < 720 ? 110 : 260) * snowW) : 0;
        while (flakes.length < flakeTarget) flakes.push(makeSnowflake(width, height, true));
        if (flakes.length > flakeTarget) flakes.length = flakeTarget;
        if (flakes.length) stepAndDrawSnow(fg, flakes, dt, now, width, height, snowW);
      }

      // 拖尾画在页面最上层（不拦截指针），面板上方也能看见
      if (tctx) {
        tctx.setTransform(fgDpr, 0, 0, fgDpr, 0, 0);
        tctx.clearRect(0, 0, width, height);
        if (!reduced) trail.draw(tctx, now);
      }

      const animating =
        !reduced || Math.abs(shortestHourDelta(displayHour, hourRef.current)) > 0.01;
      if (animating && !document.hidden) requestFrame();
    }

    const onVisibility = () => {
      if (!document.hidden) {
        lastNow = performance.now() / 1000;
        requestFrame();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    requestFrame();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      for (const p of plates.values()) gl.deleteTexture(p.tex);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [interactive]);

  // 静态模式下时刻变化也需要重绘
  useEffect(() => {
    if (prefersReducedMotion) {
      window.dispatchEvent(new Event('resize'));
    }
  }, [hour, weather, prefersReducedMotion]);

  const sky = interpolateSky(hour);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, ${sky.top} 0%, ${sky.mid} 55%, ${sky.horizon} 100%)`,
          }}
        />
        {!fallback && (
          <canvas
            ref={glRef}
            className="absolute inset-0 h-full w-full transition-opacity duration-700"
            style={{ opacity: 0 }}
          />
        )}
        <FujiRange hour={hour} weather={weather} />
        <canvas ref={fgRef} className="absolute inset-0 h-full w-full" />
      </div>
      {interactive ? (
        <canvas
          ref={trailRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[65] h-full w-full"
        />
      ) : null}
    </>
  );
}
