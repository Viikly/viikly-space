import { useEffect, useRef, useState } from 'react';

export type SkyTheme = 'morning' | 'clear' | 'sunset';

const THEME_WEIGHT_TARGETS: Record<SkyTheme, [number, number, number]> = {
  morning: [1, 0, 0],
  clear: [0, 1, 0],
  sunset: [0, 0, 1],
};

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Crisp full-frame 1920x1080 sky-mirror shader:
// upper sky/clouds stay razor-sharp with GPU micro-sharpening, lower lake flows smoothly,
// and click ripples stay localized (~180-240px) and restrained.
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;

  uniform sampler2D u_tex;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_imgSize;
  uniform vec2 u_pointer;
  uniform float u_pointer_active;
  uniform vec3 u_ripples[6];
  uniform vec3 u_themeWeights;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  vec2 toCoverUv(vec2 uv, vec2 res, vec2 imgSize, vec2 parallax, float zoom) {
    float screenAspect = res.x / max(res.y, 1.0);
    float imgAspect = imgSize.x / max(imgSize.y, 1.0);
    vec2 scale = vec2(1.0);
    if (screenAspect > imgAspect) {
      scale.y = imgAspect / screenAspect;
    } else {
      scale.x = screenAspect / imgAspect;
    }
    vec2 centered = (uv - 0.5) * (scale / zoom) + 0.5;
    return clamp(centered + parallax, 0.001, 0.999);
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 scaled = vec2(uv.x * aspect, uv.y);
    vec2 pointerScaled = vec2(u_pointer.x * aspect, u_pointer.y);
    vec2 parallax = (u_pointer - 0.5) * vec2(-0.009, -0.006);

    float settle = smoothstep(0.0, 0.9, u_time);
    float zoom = mix(1.035, 1.008, settle) + 0.004 * sin(u_time * 0.38);

    // 1. Localized & restrained optical water refraction
    vec2 refractOffset = vec2(0.0);
    float crestIntensity = 0.0;

    float waterZoneWeight = mix(1.0, 0.18, smoothstep(0.32, 0.58, uv.y));
    float pDist = distance(scaled, pointerScaled);
    float pWave = sin(pDist * 26.0 - u_time * 5.2) * exp(-pDist * 7.2) * u_pointer_active * waterZoneWeight;
    vec2 pDir = pDist > 0.0001 ? (scaled - pointerScaled) / pDist : vec2(0.0);
    refractOffset += pDir * pWave * 0.0032;
    crestIntensity += abs(pWave) * 0.22;

    for (int i = 0; i < 6; i++) {
      vec3 r = u_ripples[i];
      if (r.z > 0.0) {
        float age = u_time - r.z;
        if (age >= 0.0 && age < 1.15) {
          vec2 rPos = vec2(r.x * aspect, r.y);
          float d = distance(scaled, rPos);
          float radius = age * 0.23;
          float band = exp(-pow((d - radius) * 20.0, 2.0));
          float ring = sin((d - radius) * 56.0) * band * exp(-age * 2.1);
          vec2 dir = d > 0.0001 ? (scaled - rPos) / d : vec2(0.0);
          refractOffset += dir * ring * 0.0095;
          crestIntensity += abs(ring) * 0.65;
        }
      }
    }

    // 2. Serene Anime Water Mirror Lake Zone (bottom ~39.5% — organic 2D noise glints, NO jelly scanlines & NO white mist)
    float horizonY = 0.395;
    vec2 waterDistort = vec2(0.0);
    float waterShimmer = 0.0;

    if (uv.y < horizonY) {
      float depth = clamp((horizonY - uv.y) / horizonY, 0.0, 1.0);
      float fadeFromHorizon = smoothstep(0.0, 0.08, depth);

      // 2D anisotropic calm-breeze noise (broken organic micro-ripples, zero straight lines)
      float n1 = vnoise(vec2(uv.x * 7.5 + u_time * 0.16, depth * 32.0 - u_time * 0.22));
      float n2 = vnoise(vec2(uv.x * 13.0 - u_time * 0.12, depth * 54.0 + u_time * 0.18));
      float breezeMask = 0.28 + 0.72 * vnoise(vec2(uv.x * 2.2 + u_time * 0.05, depth * 4.5 - u_time * 0.03));
      float wave = (n1 * 0.62 + n2 * 0.38 - 0.5) * 2.0;

      // Ultra-subtle UV displacement so cloud reflections stay crisp and glassy
      float amp = fadeFromHorizon * breezeMask * (0.00028 + depth * 0.00068);
      waterDistort.x = wave * amp;
      waterDistort.y = (n2 - 0.5) * amp * 0.45;

      // Crisp anime-style horizontal broken water sparkles
      float g1 = vnoise(vec2(uv.x * 20.0 + u_time * 0.24, depth * 74.0 - u_time * 0.32));
      float g2 = vnoise(vec2(uv.x * 36.0 - u_time * 0.19, depth * 116.0 + u_time * 0.26));
      float glintSpot = smoothstep(0.42, 0.76, g1 * g2 * 1.45);
      float sunAxis = 0.32 + 0.68 * exp(-pow((uv.x - 0.64) * 1.85, 2.0));
      float twinkle = 0.55 + 0.45 * sin(u_time * 2.3 + uv.x * 29.0 + depth * 42.0);
      waterShimmer = glintSpot * sunAxis * twinkle * fadeFromHorizon * (0.14 + 0.22 * depth);
    }

    // Zero RGB separation when calm, subtle prismatic glint only on active ripple crests
    float dispScale = 0.22 * clamp(crestIntensity, 0.0, 1.0);
    vec2 baseUvG = toCoverUv(uv + waterDistort + refractOffset, u_resolution, u_imgSize, parallax, zoom);
    vec2 baseUvR = toCoverUv(uv + waterDistort + refractOffset * (1.0 + dispScale), u_resolution, u_imgSize, parallax, zoom);
    vec2 baseUvB = toCoverUv(uv + waterDistort + refractOffset * (1.0 - dispScale), u_resolution, u_imgSize, parallax, zoom);

    vec3 color = vec3(
      texture2D(u_tex, baseUvR).r,
      texture2D(u_tex, baseUvG).g,
      texture2D(u_tex, baseUvB).b
    );

    // Subtle GPU micro-sharpening tap on upper sky & cumulus clouds for razor-sharp HiDPI clarity
    if (uv.y >= horizonY) {
      vec2 texel = 1.0 / max(u_imgSize, vec2(1.0));
      vec3 blurAvg = (
        texture2D(u_tex, clamp(baseUvG + vec2(texel.x, 0.0), 0.001, 0.999)).rgb +
        texture2D(u_tex, clamp(baseUvG - vec2(texel.x, 0.0), 0.001, 0.999)).rgb +
        texture2D(u_tex, clamp(baseUvG + vec2(0.0, texel.y), 0.001, 0.999)).rgb +
        texture2D(u_tex, clamp(baseUvG - vec2(0.0, texel.y), 0.001, 0.999)).rgb
      ) * 0.25;
      color = clamp(color + (color - blurAvg) * 0.24, 0.0, 1.0);
    }

    vec3 shimmerTint = mix(vec3(1.0, 0.995, 0.95), vec3(0.92, 1.0, 0.99), u_themeWeights.x);
    shimmerTint = mix(shimmerTint, vec3(1.0, 0.85, 0.58), u_themeWeights.z);
    color += shimmerTint * waterShimmer;

    // 3. Time-of-Day Luminous Color Grading (Morning / Clear Sky / Sunset) — zero white horizon mist
    float wMorning = u_themeWeights.x;
    float wSunset = u_themeWeights.z;

    if (wMorning > 0.005) {
      vec3 morningColor = color * vec3(0.95, 1.04, 1.06) + vec3(0.02, 0.05, 0.06);
      morningColor += vec3(0.07, 0.045, 0.01) * exp(-abs(uv.y - horizonY) * 8.0);
      color = mix(color, clamp(morningColor, 0.0, 1.0), wMorning * 0.8);
    }

    if (wSunset > 0.005) {
      float sHorizon = exp(-abs(uv.y - horizonY) * 3.8);
      float sZenith = smoothstep(0.45, 0.98, uv.y);
      vec3 sunsetTint = color * vec3(1.08, 0.93, 0.87);
      sunsetTint = mix(sunsetTint, vec3(1.0, 0.72, 0.50), sHorizon * 0.42);
      sunsetTint = mix(sunsetTint, sunsetTint * vec3(0.86, 0.88, 1.08), sZenith * 0.34);
      sunsetTint += vec3(1.0, 0.76, 0.46) * waterShimmer * 0.85;
      color = mix(color, clamp(sunsetTint, 0.0, 1.0), wSunset * 0.88);
    }

    float crest = clamp(crestIntensity, 0.0, 1.0);
    color = mix(color, clamp(color + vec3(0.16, 0.24, 0.30), 0.0, 1.0), crest * 0.32);

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

interface BokehMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  tone: 'gold' | 'cyan';
  layer: 'lens' | 'dust';
}

interface WaterSplashDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  born: number;
  lifeMs: number;
  kind: 'teardrop' | 'micro';
}

interface SkyWaterCanvasProps {
  skyTheme?: SkyTheme;
}

export function SkyWaterCanvas({ skyTheme = 'clear' }: SkyWaterCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const skyThemeRef = useRef<SkyTheme>(skyTheme);
  const requestPaintRef = useRef<(() => void) | null>(null);
  const [texReady, setTexReady] = useState(false);
  const [glUnsupported, setGlUnsupported] = useState(false);

  useEffect(() => {
    skyThemeRef.current = skyTheme;
    requestPaintRef.current?.();
  }, [skyTheme]);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    if (!glCanvas || !fgCanvas) return;

    const fgCtx = fgCanvas.getContext('2d');
    const gl = glCanvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      powerPreference: 'low-power',
    });

    let program: WebGLProgram | null = null;
    let vs: WebGLShader | null = null;
    let fs: WebGLShader | null = null;
    let buffer: WebGLBuffer | null = null;
    let texture: WebGLTexture | null = null;

    let uTime: WebGLUniformLocation | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uImgSize: WebGLUniformLocation | null = null;
    let uPointer: WebGLUniformLocation | null = null;
    let uPointerActive: WebGLUniformLocation | null = null;
    let uRipples: WebGLUniformLocation | null = null;
    let uThemeWeights: WebGLUniformLocation | null = null;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let imgW = 1920;
    let imgH = 1080;
    let textureUploaded = false;

    if (gl) {
      const compile = (type: number, src: string): WebGLShader | null => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };

      vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
      fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (vs && fs) {
        program = gl.createProgram();
        if (program) {
          gl.attachShader(program, vs);
          gl.attachShader(program, fs);
          gl.linkProgram(program);
          if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
            gl.useProgram(program);
            buffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
              gl.STATIC_DRAW
            );
            const posLoc = gl.getAttribLocation(program, 'a_pos');
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

            uTime = gl.getUniformLocation(program, 'u_time');
            uRes = gl.getUniformLocation(program, 'u_resolution');
            uImgSize = gl.getUniformLocation(program, 'u_imgSize');
            uPointer = gl.getUniformLocation(program, 'u_pointer');
            uPointerActive = gl.getUniformLocation(program, 'u_pointer_active');
            uRipples = gl.getUniformLocation(program, 'u_ripples');
            uThemeWeights = gl.getUniformLocation(program, 'u_themeWeights');

            texture = gl.createTexture();
            const img = new Image();
            img.onload = () => {
              if (!gl || !texture) return;
              imgW = img.naturalWidth || 1920;
              imgH = img.naturalHeight || 1080;
              gl.bindTexture(gl.TEXTURE_2D, texture);
              gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
              textureUploaded = true;
              setTexReady(true);
              if (prefersReducedMotion) {
                rafId = requestAnimationFrame(renderFrame);
              }
            };
            img.src = '/images/sky-mirror-bg.webp';
          } else {
            setGlUnsupported(true);
          }
        } else {
          setGlUnsupported(true);
        }
      } else {
        setGlUnsupported(true);
      }
    } else {
      setGlUnsupported(true);
    }

    const glRipples = new Float32Array(18);
    let glRippleIdx = 0;
    const themeWeights: [number, number, number] = [...THEME_WEIGHT_TARGETS[skyThemeRef.current]];
    const splashDrops: WaterSplashDrop[] = [];

    let width = 0;
    let height = 0;
    let glDpr = 1;
    let fgDpr = 1;
    let rafId = 0;
    const startTs = performance.now();
    let prevNow = startTs;

    let targetNormX = 0.5;
    let targetNormY = 0.5;
    let curNormX = 0.5;
    let curNormY = 0.5;
    let pointerActive = 0;
    let pointerPxX = -9999;
    let pointerPxY = -9999;
    let pointerVelX = 0;
    let pointerVelY = 0;
    let lastPxX = -9999;
    let lastPxY = -9999;
    let lastSampleTs = 0;

    // 28 layered atmospheric Tyndall bokeh discs (7-19px) & tinted sunlit dust motes (2.4-4.6px)
    const motes: BokehMote[] = Array.from({ length: 28 }, (_, i) => {
      const isLens = i % 2 === 0;
      return {
        x: Math.random(),
        y: Math.random(),
        vx: 0.00024 + Math.random() * 0.00032,
        vy: -0.00018 - Math.random() * 0.00024,
        radius: isLens ? 7 + Math.random() * 12 : 2.4 + Math.random() * 2.2,
        alpha: isLens ? 0.22 + Math.random() * 0.16 : 0.36 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        tone: i % 3 === 0 ? 'gold' : 'cyan',
        layer: isLens ? 'lens' : 'dust',
      };
    });

    const spawnClickSplash = (px: number, py: number) => {
      const now = performance.now();
      const elapsed = (now - startTs) / 1000;
      const nx = px / Math.max(width, 1);
      const ny = 1.0 - py / Math.max(height, 1);

      const base = glRippleIdx * 3;
      glRipples[base] = nx;
      glRipples[base + 1] = ny;
      glRipples[base + 2] = Math.max(0.01, elapsed);
      glRippleIdx = (glRippleIdx + 1) % 6;

      // 16 semi-realistic outward-arcing water droplets (stretched teardrops + fine spray)
      const count = 16;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.38;
        const speed = 1.65 + Math.random() * 2.1;
        const isTeardrop = i % 5 !== 0 && i % 5 !== 3;
        splashDrops.push({
          x: px + (Math.random() - 0.5) * 6,
          y: py + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (1.0 + Math.random() * 1.05),
          radius: isTeardrop ? 2.1 + Math.random() * 1.7 : 1.15 + Math.random() * 0.95,
          born: now,
          lifeMs: 540 + Math.random() * 260,
          kind: isTeardrop ? 'teardrop' : 'micro',
        });
      }
      if (splashDrops.length > 145) splashDrops.splice(0, splashDrops.length - 145);
    };

    const resize = () => {
      const rawDpr = window.devicePixelRatio || 1;
      glDpr = Math.min(rawDpr, 1.5);
      fgDpr = Math.min(rawDpr, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      glCanvas.width = Math.floor(width * glDpr);
      glCanvas.height = Math.floor(height * glDpr);
      fgCanvas.width = Math.floor(width * fgDpr);
      fgCanvas.height = Math.floor(height * fgDpr);
      if (gl) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }
      if (fgCtx) {
        fgCtx.setTransform(fgDpr, 0, 0, fgDpr, 0, 0);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      pointerPxX = e.clientX;
      pointerPxY = e.clientY;
      targetNormX = e.clientX / Math.max(width, 1);
      targetNormY = 1.0 - e.clientY / Math.max(height, 1);
      pointerActive = 1.0;

      if (lastPxX < -500) {
        lastPxX = e.clientX;
        lastPxY = e.clientY;
      }

      const dx = e.clientX - lastPxX;
      const dy = e.clientY - lastPxY;
      const dist = Math.hypot(dx, dy);

      pointerVelX = Math.max(-2.2, Math.min(2.2, dx * 0.045));
      pointerVelY = Math.max(-2.2, Math.min(2.2, dy * 0.045));

      if (dist >= 4 && now - lastSampleTs >= 14) {
        if (!prefersReducedMotion) {
          // 2-4 translucent water splash teardrops & fine micro-droplets with pointer inertia & gravity
          const count = dist > 22 ? 4 : dist > 10 ? 3 : 2;
          const moveAngle = Math.atan2(dy, dx);
          for (let i = 0; i < count; i++) {
            const splashAngle =
              i % 2 === 0
                ? moveAngle + (Math.random() - 0.5) * 1.35
                : Math.random() * Math.PI * 2;
            const speed = 1.15 + Math.random() * (dist > 20 ? 2.25 : 1.55);
            const isTeardrop = i === 0 || Math.random() < 0.65;
            splashDrops.push({
              x: e.clientX + (Math.random() - 0.5) * 8,
              y: e.clientY + (Math.random() - 0.5) * 8,
              vx: Math.cos(splashAngle) * speed + Math.max(-1.6, Math.min(1.6, dx * 0.045)),
              vy:
                Math.sin(splashAngle) * speed +
                Math.max(-1.2, Math.min(1.2, dy * 0.035)) -
                (0.7 + Math.random() * 0.75),
              radius: isTeardrop ? 1.95 + Math.random() * 1.65 : 1.1 + Math.random() * 0.9,
              born: now,
              lifeMs: 490 + Math.random() * 250,
              kind: isTeardrop ? 'teardrop' : 'micro',
            });
          }
          if (splashDrops.length > 145) splashDrops.splice(0, splashDrops.length - 145);
        }

        lastPxX = e.clientX;
        lastPxY = e.clientY;
        lastSampleTs = now;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerPxX = e.clientX;
      pointerPxY = e.clientY;
      lastPxX = e.clientX;
      lastPxY = e.clientY;
      targetNormX = e.clientX / Math.max(width, 1);
      targetNormY = 1.0 - e.clientY / Math.max(height, 1);
      pointerActive = 1.0;
      if (!prefersReducedMotion) {
        spawnClickSplash(e.clientX, e.clientY);
      }
    };

    const drawSoftBokeh = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      radius: number,
      alpha: number,
      tone: 'gold' | 'cyan',
      activeTheme: SkyTheme
    ) => {
      const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
      const effectiveTone = activeTheme === 'sunset' ? 'gold' : tone;
      if (effectiveTone === 'gold') {
        const midRgb = activeTheme === 'sunset' ? '251, 191, 114' : '253, 214, 118';
        grad.addColorStop(0, `rgba(255, 251, 232, ${Math.min(1, alpha * 1.15)})`);
        grad.addColorStop(0.42, `rgba(${midRgb}, ${alpha * 0.78})`);
        grad.addColorStop(0.78, `rgba(${midRgb}, ${alpha * 0.22})`);
        grad.addColorStop(1, `rgba(${midRgb}, 0)`);
      } else {
        const midRgb = activeTheme === 'morning' ? '103, 232, 249' : '56, 189, 248';
        grad.addColorStop(0, `rgba(244, 250, 255, ${Math.min(1, alpha * 1.1)})`);
        grad.addColorStop(0.45, `rgba(${midRgb}, ${alpha * 0.72})`);
        grad.addColorStop(0.8, `rgba(${midRgb}, ${alpha * 0.18})`);
        grad.addColorStop(1, `rgba(${midRgb}, 0)`);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawWaterSplashDrop = (
      ctx: CanvasRenderingContext2D,
      drop: WaterSplashDrop,
      fade: number,
      activeTheme: SkyTheme
    ) => {
      const speed = Math.hypot(drop.vx, drop.vy);
      const angle = Math.atan2(drop.vy, drop.vx);
      const scale = 1.0 - (1.0 - fade) * 0.24;
      const r = drop.radius * scale;

      const bodyColor =
        activeTheme === 'morning'
          ? 'rgba(6, 182, 212, 0.44)'
          : activeTheme === 'sunset'
            ? 'rgba(38, 132, 198, 0.46)'
            : 'rgba(14, 165, 233, 0.46)';
      const headColor =
        activeTheme === 'morning'
          ? 'rgba(14, 116, 144, 0.64)'
          : activeTheme === 'sunset'
            ? 'rgba(3, 105, 161, 0.68)'
            : 'rgba(2, 132, 199, 0.68)';

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(drop.x, drop.y);
      ctx.rotate(angle);

      if (drop.kind === 'teardrop') {
        const headLen = r * 1.18;
        const tailLen = r * (2.35 + Math.min(speed, 4.5) * 1.15);
        const w = r * 0.68;

        const grad = ctx.createLinearGradient(-tailLen, 0, headLen, 0);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.06)');
        grad.addColorStop(0.55, bodyColor);
        grad.addColorStop(1, headColor);

        ctx.fillStyle = grad;
        ctx.strokeStyle = 'rgba(3, 105, 161, 0.56)';
        ctx.lineWidth = 0.72;
        ctx.beginPath();
        ctx.moveTo(headLen, 0);
        ctx.bezierCurveTo(headLen, -w * 0.86, -headLen * 0.35, -w * 0.92, -tailLen, 0);
        ctx.bezierCurveTo(-headLen * 0.35, w * 0.92, headLen, w * 0.86, headLen, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crisp microscopic sunlit specular reflection on leading water surface
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.ellipse(headLen * 0.34, -w * 0.24, Math.max(0.55, r * 0.38), Math.max(0.3, r * 0.17), -0.15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const rx = r * (1.15 + Math.min(speed, 3.2) * 0.28);
        const ry = r * 0.78;

        ctx.fillStyle = headColor;
        ctx.strokeStyle = 'rgba(3, 105, 161, 0.5)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(rx * 0.28, -ry * 0.26, Math.max(0.45, r * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawForeground = (now: number, t: number, dtFactor: number) => {
      if (!fgCtx) return;
      fgCtx.clearRect(0, 0, width, height);

      // 1. Cinematic Upper-Right Sunlight Lens Flare harmonized with SkyTheme
      const sunX = width * 0.86;
      const sunY = height * 0.11;
      const shiftX = (curNormX - 0.5) * -36;
      const shiftY = (curNormY - 0.5) * 24;
      const activeTheme = skyThemeRef.current;
      const flareDiscs =
        activeTheme === 'sunset'
          ? [
              { k: 0.22, r: 92, c: '255, 214, 170', a: 0.14 },
              { k: 0.44, r: 48, c: '253, 186, 116', a: 0.14 },
              { k: 0.68, r: 62, c: '254, 215, 170', a: 0.11 },
            ]
          : activeTheme === 'morning'
            ? [
                { k: 0.22, r: 88, c: '236, 253, 245', a: 0.12 },
                { k: 0.44, r: 44, c: '165, 243, 252', a: 0.13 },
                { k: 0.68, r: 58, c: '254, 249, 195', a: 0.1 },
              ]
            : [
                { k: 0.22, r: 85, c: '255, 248, 225', a: 0.11 },
                { k: 0.44, r: 42, c: '186, 230, 253', a: 0.13 },
                { k: 0.68, r: 58, c: '254, 243, 199', a: 0.09 },
              ];
      for (const f of flareDiscs) {
        const fx = sunX + (width * 0.5 - sunX) * f.k + shiftX * (1 + f.k);
        const fy = sunY + (height * 0.5 - sunY) * f.k + shiftY * (1 + f.k);
        const grad = fgCtx.createRadialGradient(fx, fy, 0, fx, fy, f.r);
        grad.addColorStop(0, `rgba(${f.c}, ${f.a})`);
        grad.addColorStop(0.6, `rgba(${f.c}, ${f.a * 0.35})`);
        grad.addColorStop(1, `rgba(${f.c}, 0)`);
        fgCtx.fillStyle = grad;
        fgCtx.beginPath();
        fgCtx.arc(fx, fy, f.r, 0, Math.PI * 2);
        fgCtx.fill();
      }

      // 2. Ambient Tyndall Air Bokeh & Sunlit Dust Motes
      for (const m of motes) {
        m.x += (m.vx + Math.sin(t * 0.75 + m.phase) * 0.00014) * dtFactor;
        m.y += m.vy * dtFactor;
        if (m.y < -0.06) m.y = 1.06;
        if (m.x > 1.06) m.x = -0.06;

        let px = m.x * width;
        let py = m.y * height;

        const dx = px - pointerPxX;
        const dy = py - pointerPxY;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 190) {
          const breezeForce = 1 - dist / 190;
          px += (dx / dist) * breezeForce * 22 + pointerVelX * breezeForce * 4;
          py += (dy / dist) * breezeForce * 22 + pointerVelY * breezeForce * 4;
        }

        const twinkle = 0.72 + 0.28 * Math.sin(t * 1.5 + m.phase);
        drawSoftBokeh(fgCtx, px, py, m.radius, m.alpha * twinkle, m.tone, activeTheme);
      }

      // 3. Makoto-Shinkai Style Velocity-Stretched Translucent Water Splash Drops
      const dragX = Math.pow(0.955, dtFactor);
      const dragY = Math.pow(0.97, dtFactor);
      for (let i = splashDrops.length - 1; i >= 0; i--) {
        const d = splashDrops[i];
        const ageMs = now - d.born;
        if (ageMs >= d.lifeMs) {
          splashDrops.splice(i, 1);
          continue;
        }
        const progress = ageMs / d.lifeMs;
        const fade = Math.pow(1 - progress, 1.3);

        d.x += d.vx * dtFactor;
        d.y += d.vy * dtFactor;
        d.vx *= dragX;
        d.vy = d.vy * dragY + 0.145 * dtFactor;

        drawWaterSplashDrop(fgCtx, d, fade, activeTheme);
      }
    };

    const renderFrame = (now: number) => {
      const dtFactor = Math.min(Math.max((now - prevNow) / 16.667, 0.2), 2.5);
      prevNow = now;
      const t = (now - startTs) / 1000;
      curNormX += (targetNormX - curNormX) * 0.11;
      curNormY += (targetNormY - curNormY) * 0.11;
      pointerActive *= Math.pow(0.985, dtFactor);

      const targetWeights = THEME_WEIGHT_TARGETS[skyThemeRef.current];
      const themeBlend = prefersReducedMotion ? 1 : Math.min(1, 0.055 * dtFactor);
      themeWeights[0] += (targetWeights[0] - themeWeights[0]) * themeBlend;
      themeWeights[1] += (targetWeights[1] - themeWeights[1]) * themeBlend;
      themeWeights[2] += (targetWeights[2] - themeWeights[2]) * themeBlend;

      if (gl && program && textureUploaded) {
        gl.uniform1f(uTime, prefersReducedMotion ? 1.0 : t);
        gl.uniform2f(uRes, glCanvas.width, glCanvas.height);
        gl.uniform2f(uImgSize, imgW, imgH);
        gl.uniform2f(uPointer, curNormX, curNormY);
        gl.uniform1f(uPointerActive, prefersReducedMotion ? 0.0 : pointerActive);
        gl.uniform3fv(uRipples, glRipples);
        gl.uniform3f(uThemeWeights, themeWeights[0], themeWeights[1], themeWeights[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      if (!prefersReducedMotion) {
        drawForeground(now, t, dtFactor);
      }

      if (!prefersReducedMotion && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const onVisibility = () => {
      if (document.hidden || prefersReducedMotion) {
        cancelAnimationFrame(rafId);
      } else {
        prevNow = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    resize();
    requestPaintRef.current = () => {
      if (prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      requestPaintRef.current = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      if (gl) {
        if (texture) gl.deleteTexture(texture);
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
      }
    };
  }, []);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {!texReady || glUnsupported ? (
          <img
            src="/images/sky-mirror-bg.webp"
            alt=""
            className="h-full w-full object-cover object-center"
          />
        ) : null}
        <canvas
          ref={glCanvasRef}
          className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${
            texReady && !glUnsupported ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      <canvas
        ref={fgCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 h-full w-full"
      />
    </>
  );
}
