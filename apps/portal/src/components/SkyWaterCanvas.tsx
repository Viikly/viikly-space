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
  uniform vec3 u_wake[8];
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

    // Skimming pointer water wake (fluid ripples along fingertip path)
    for (int i = 0; i < 8; i++) {
      vec3 w = u_wake[i];
      if (w.z > 0.0) {
        float age = u_time - w.z;
        if (age >= 0.0 && age < 0.88) {
          vec2 wPos = vec2(w.x * aspect, w.y);
          float wd = distance(scaled, wPos);
          float wr = 0.012 + age * 0.195;
          float wBand = exp(-pow((wd - wr) * 20.0, 2.0));
          float wRing = sin((wd - wr) * 52.0) * wBand * exp(-age * 2.6);
          vec2 wDir = wd > 0.0001 ? (scaled - wPos) / wd : vec2(0.0);
          float wakeZone = mix(1.0, 0.55, smoothstep(0.32, 0.62, uv.y));
          refractOffset += wDir * wRing * 0.0064 * wakeZone;
          crestIntensity += abs(wRing) * 0.56 * wakeZone;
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

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  kind: 'orb' | 'diamond' | 'petal';
}

interface FoamParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  length: number;
  angle: number;
  spin: number;
  aspect: number;
  curve: number;
  age: number;
  life: number;
  kind: 'spray' | 'flake' | 'crest';
  gravity: number;
}

const MAX_FOAM_PARTICLES = 165;
const FOAM_FLAKE_RADII = [1.05, 0.72, 1.15, 0.68, 0.94];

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
    let uWake: WebGLUniformLocation | null = null;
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
            uWake = gl.getUniformLocation(program, 'u_wake');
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
    const glWake = new Float32Array(24);
    let glWakeIdx = 0;
    const themeWeights: [number, number, number] = [...THEME_WEIGHT_TARGETS[skyThemeRef.current]];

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
    let prevMoveX = -9999;
    let prevMoveY = -9999;
    let lastSpawnX = -9999;
    let lastSpawnY = -9999;
    let lastSpawnTs = 0;
    let lastWakeX = -9999;
    let lastWakeY = -9999;
    let lastWakeTs = 0;
    let nextDistThreshold = 6 + Math.random() * 5;
    let nextMinIntervalMs = 11 + Math.random() * 11;

    // 42 summer-breeze bokeh orbs, diamond sparkles & drifting light petals
    const motes: Mote[] = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: 0.0004 + Math.random() * 0.00048,
      vy: -0.00026 - Math.random() * 0.00038,
      size: 2.3 + Math.random() * 4.2,
      alpha: 0.34 + Math.random() * 0.48,
      phase: Math.random() * Math.PI * 2,
      kind: i % 5 === 0 ? 'petal' : i % 3 === 0 ? 'diamond' : 'orb',
    }));

    // Unified crystal sea-foam spray, organic white foam fragments & short wave crests (invariant across all SkyThemes)
    const foamParticles: FoamParticle[] = [];

    const pushFoam = (particle: FoamParticle) => {
      if (foamParticles.length >= MAX_FOAM_PARTICLES) {
        foamParticles.shift();
      }
      foamParticles.push(particle);
    };

    const registerWakeNode = (px: number, py: number) => {
      const elapsed = (performance.now() - startTs) / 1000;
      const nx = px / Math.max(width, 1);
      const ny = 1.0 - py / Math.max(height, 1);

      const base = glWakeIdx * 3;
      glWake[base] = nx;
      glWake[base + 1] = ny;
      glWake[base + 2] = Math.max(0.01, elapsed);
      glWakeIdx = (glWakeIdx + 1) % 8;
    };

    const spawnVWakeSplash = (
      cx: number,
      cy: number,
      moveDx: number,
      moveDy: number,
      moveDist: number
    ) => {
      if (prefersReducedMotion) return;
      const moveAngle = Math.atan2(moveDy, moveDx);
      const count = moveDist > 16 ? 7 : 5;

      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const flankOffset = side * (0.5 + Math.random() * 0.9);
        const angle = moveAngle + flankOffset;
        const kick = 0.85 + Math.random() * 1.55;
        const rOffset = 4 + Math.random() * 11;
        const isFlake = Math.random() < 0.45;
        pushFoam({
          x: cx + Math.cos(angle) * rOffset,
          y: cy + Math.sin(angle) * rOffset,
          vx: Math.cos(angle) * kick + Math.max(-9, Math.min(9, moveDx)) * 0.14,
          vy: Math.sin(angle) * kick - (0.28 + Math.random() * 0.65),
          size: isFlake ? 1.8 + Math.random() * 2.8 : 1.25 + Math.random() * 1.65,
          length: 0,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 1.8,
          aspect: 0.55 + Math.random() * 0.35,
          curve: 0,
          age: 0,
          life: 0.52 + Math.random() * 0.4,
          kind: isFlake ? 'flake' : 'spray',
          gravity: (isFlake ? 0.056 : 0.068) + Math.random() * 0.02,
        });
      }

      if (moveDist > 8) {
        const side = Math.random() < 0.5 ? 1 : -1;
        const angle = moveAngle + side * (0.65 + Math.random() * 0.6);
        const crestAngle = angle + (Math.random() - 0.5) * 0.4;
        pushFoam({
          x: cx + Math.cos(angle) * 6,
          y: cy + Math.sin(angle) * 6,
          vx: Math.cos(angle) * (1.2 + Math.random() * 0.8),
          vy: Math.sin(angle) * (0.95 + Math.random() * 0.6) - 0.35,
          size: 1.3 + Math.random() * 0.7,
          length: 6.0 + Math.random() * 6.0,
          angle: crestAngle,
          spin: 0,
          aspect: 1,
          curve: (Math.random() - 0.5) * 2.8,
          age: 0,
          life: 0.3 + Math.random() * 0.18,
          kind: 'crest',
          gravity: 0.042,
        });
      }
    };

    const spawnClickFoam = (cx: number, cy: number) => {
      if (prefersReducedMotion) return;
      const burstCount = 26 + Math.floor(Math.random() * 7);
      for (let i = 0; i < burstCount; i++) {
        const angle = (i / burstCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const initDist = 4 + Math.random() * 11;
        const speedH = 1.2 + Math.random() * 1.8;
        const isFlake = Math.random() < 0.45;
        pushFoam({
          x: cx + Math.cos(angle) * initDist,
          y: cy + Math.sin(angle) * initDist,
          vx: Math.cos(angle) * speedH,
          vy: Math.sin(angle) * (speedH * 0.78) - (1.05 + Math.random() * 1.65),
          size: isFlake ? 2.0 + Math.random() * 2.6 : 1.3 + Math.random() * 1.6,
          length: 0,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 2.2,
          aspect: 0.55 + Math.random() * 0.35,
          curve: 0,
          age: 0,
          life: 0.55 + Math.random() * 0.37,
          kind: isFlake ? 'flake' : 'spray',
          gravity: (isFlake ? 0.062 : 0.075) + Math.random() * 0.022,
        });
      }

      const crestCount = 4 + (Math.random() < 0.5 ? 1 : 0);
      for (let i = 0; i < crestCount; i++) {
        const angle = (i / crestCount) * Math.PI * 2 + Math.random() * 0.85;
        pushFoam({
          x: cx + Math.cos(angle) * (7 + Math.random() * 10),
          y: cy + Math.sin(angle) * (7 + Math.random() * 7),
          vx: Math.cos(angle) * (1.3 + Math.random() * 1.0),
          vy: Math.sin(angle) * 0.95 - (0.6 + Math.random() * 0.7),
          size: 1.35 + Math.random() * 0.6,
          length: 6.0 + Math.random() * 5.8,
          angle: angle + (Math.random() - 0.5) * 0.45,
          spin: 0,
          aspect: 1,
          curve: (Math.random() - 0.5) * 2.8,
          age: 0,
          life: 0.3 + Math.random() * 0.18,
          kind: 'crest',
          gravity: 0.045,
        });
      }
    };

    const registerClickRipple = (px: number, py: number) => {
      const elapsed = (performance.now() - startTs) / 1000;
      const nx = px / Math.max(width, 1);
      const ny = 1.0 - py / Math.max(height, 1);

      const base = glRippleIdx * 3;
      glRipples[base] = nx;
      glRipples[base + 1] = ny;
      glRipples[base + 2] = Math.max(0.01, elapsed);
      glRippleIdx = (glRippleIdx + 1) % 6;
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
      pointerPxX = e.clientX;
      pointerPxY = e.clientY;
      targetNormX = e.clientX / Math.max(width, 1);
      targetNormY = 1.0 - e.clientY / Math.max(height, 1);
      pointerActive = 1.0;

      if (prefersReducedMotion) return;
      if (prevMoveX < -1000) {
        prevMoveX = e.clientX;
        prevMoveY = e.clientY;
        lastSpawnX = e.clientX;
        lastSpawnY = e.clientY;
        lastSpawnTs = performance.now();
        lastWakeX = e.clientX;
        lastWakeY = e.clientY;
        lastWakeTs = lastSpawnTs;
        return;
      }

      const moveDx = e.clientX - prevMoveX;
      const moveDy = e.clientY - prevMoveY;
      const moveDist = Math.hypot(moveDx, moveDy);
      prevMoveX = e.clientX;
      prevMoveY = e.clientY;

      const now = performance.now();
      const distFromWake = Math.hypot(e.clientX - lastWakeX, e.clientY - lastWakeY);
      if (distFromWake >= 20 && now - lastWakeTs >= 30) {
        registerWakeNode(e.clientX, e.clientY);
        lastWakeX = e.clientX;
        lastWakeY = e.clientY;
        lastWakeTs = now;
      }

      const distFromSpawn = Math.hypot(e.clientX - lastSpawnX, e.clientY - lastSpawnY);
      if (distFromSpawn >= nextDistThreshold && now - lastSpawnTs >= nextMinIntervalMs) {
        spawnVWakeSplash(e.clientX, e.clientY, moveDx, moveDy, moveDist);
        lastSpawnX = e.clientX;
        lastSpawnY = e.clientY;
        lastSpawnTs = now;
        nextDistThreshold = 6 + Math.random() * 5;
        nextMinIntervalMs = 11 + Math.random() * 11;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerPxX = e.clientX;
      pointerPxY = e.clientY;
      prevMoveX = e.clientX;
      prevMoveY = e.clientY;
      lastSpawnX = e.clientX;
      lastSpawnY = e.clientY;
      lastWakeX = e.clientX;
      lastWakeY = e.clientY;
      lastSpawnTs = performance.now();
      lastWakeTs = lastSpawnTs;
      targetNormX = e.clientX / Math.max(width, 1);
      targetNormY = 1.0 - e.clientY / Math.max(height, 1);
      pointerActive = 1.0;
      if (!prefersReducedMotion) {
        registerClickRipple(e.clientX, e.clientY);
        registerWakeNode(e.clientX, e.clientY);
        spawnClickFoam(e.clientX, e.clientY);
      }
    };

    const drawForeground = (t: number, dtFactor: number) => {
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

      // 2. Floating summer-breeze particles (gently pushed away by pointer)
      for (const m of motes) {
        m.x += (m.vx + Math.sin(t * 0.9 + m.phase) * 0.00018) * dtFactor;
        m.y += m.vy * dtFactor;
        if (m.y < -0.05) m.y = 1.05;
        if (m.x > 1.05) m.x = -0.05;

        let px = m.x * width;
        let py = m.y * height;

        const dx = px - pointerPxX;
        const dy = py - pointerPxY;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 165) {
          const push = (1 - dist / 165) * 26;
          px += (dx / dist) * push;
          py += (dy / dist) * push;
        }

        const twinkle = 0.65 + 0.35 * Math.sin(t * 2.1 + m.phase);
        fgCtx.save();
        fgCtx.globalAlpha = m.alpha * twinkle;

        if (m.kind === 'diamond') {
          fgCtx.translate(px, py);
          fgCtx.rotate(t * 0.5 + m.phase);
          fgCtx.fillStyle = '#FFFFFF';
          fgCtx.shadowColor = 'rgba(14, 165, 233, 0.55)';
          fgCtx.shadowBlur = 5;
          fgCtx.beginPath();
          fgCtx.moveTo(0, -m.size * 1.4);
          fgCtx.lineTo(m.size * 0.8, 0);
          fgCtx.lineTo(0, m.size * 1.4);
          fgCtx.lineTo(-m.size * 0.8, 0);
          fgCtx.closePath();
          fgCtx.fill();
        } else if (m.kind === 'petal') {
          fgCtx.translate(px, py);
          fgCtx.rotate(t * 0.85 + m.phase);
          fgCtx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          fgCtx.beginPath();
          fgCtx.ellipse(0, 0, m.size * 1.3, m.size * 0.6, 0, 0, Math.PI * 2);
          fgCtx.fill();
        } else {
          const grad = fgCtx.createRadialGradient(px, py, 0, px, py, m.size * 2.2);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
          grad.addColorStop(0.45, 'rgba(125, 211, 252, 0.42)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          fgCtx.fillStyle = grad;
          fgCtx.beginPath();
          fgCtx.arc(px, py, m.size * 2.2, 0, Math.PI * 2);
          fgCtx.fill();
        }
        fgCtx.restore();
      }

      // 3. Interactive Sea-Foam Spray & Fleeting Short Crest Glimmers (unified translucent water palette across all SkyThemes)
      if (foamParticles.length > 0) {
        const dtSec = (dtFactor * 16.667) / 1000;

        for (let i = foamParticles.length - 1; i >= 0; i--) {
          const p = foamParticles[i];
          p.age += dtSec;
          if (p.age >= p.life) {
            foamParticles.splice(i, 1);
            continue;
          }

          p.vx *= Math.pow(0.955, dtFactor);
          p.vy = p.vy * Math.pow(0.96, dtFactor) + p.gravity * dtFactor;
          p.x += p.vx * dtFactor;
          p.y += p.vy * dtFactor;
          if (p.kind === 'flake') {
            p.angle += p.spin * dtSec;
          }

          const prog = p.age / p.life;
          const fadeIn = Math.min(1, prog / 0.08);
          const fadeOut = Math.pow(1 - prog, 1.35);
          const alpha = fadeIn * fadeOut;
          if (alpha <= 0.01) continue;

          fgCtx.save();
          fgCtx.globalAlpha = alpha;

          if (p.kind === 'crest') {
            const scale = 1 - prog * 0.25;
            const halfLen = (p.length * 0.5) * scale;
            const w = p.size * (1 - prog * 0.35);
            fgCtx.translate(p.x, p.y);
            fgCtx.rotate(p.angle);
            fgCtx.lineCap = 'round';

            // Luminous pale glacier-cyan sheen (keeps bright white foam visible over white clouds)
            fgCtx.lineWidth = w * 1.75;
            fgCtx.strokeStyle = 'rgba(125, 211, 252, 0.46)';
            fgCtx.beginPath();
            fgCtx.moveTo(-halfLen, 0);
            fgCtx.quadraticCurveTo(0, -p.curve, halfLen, 0);
            fgCtx.stroke();

            // Crisp pure-white crest core
            fgCtx.lineWidth = w * 0.85;
            fgCtx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
            fgCtx.stroke();
          } else if (p.kind === 'flake') {
            // Soft organic white sea-foam fragment with pale glacier-aqua shadow halo
            const scale = p.size * (1 - prog * 0.38);
            if (scale > 0.35) {
              fgCtx.translate(p.x, p.y);
              fgCtx.rotate(p.angle);
              fgCtx.fillStyle = 'rgba(255, 255, 255, 0.94)';
              fgCtx.shadowColor = 'rgba(56, 189, 248, 0.52)';
              fgCtx.shadowBlur = 4;

              const n = FOAM_FLAKE_RADII.length;
              const pts: [number, number][] = [];
              for (let k = 0; k < n; k++) {
                const theta = (k / n) * Math.PI * 2;
                const rad = scale * FOAM_FLAKE_RADII[k];
                pts.push([Math.cos(theta) * rad, Math.sin(theta) * rad * p.aspect]);
              }
              fgCtx.beginPath();
              const startMidX = (pts[n - 1][0] + pts[0][0]) * 0.5;
              const startMidY = (pts[n - 1][1] + pts[0][1]) * 0.5;
              fgCtx.moveTo(startMidX, startMidY);
              for (let k = 0; k < n; k++) {
                const next = (k + 1) % n;
                const midX = (pts[k][0] + pts[next][0]) * 0.5;
                const midY = (pts[k][1] + pts[next][1]) * 0.5;
                fgCtx.quadraticCurveTo(pts[k][0], pts[k][1], midX, midY);
              }
              fgCtx.closePath();
              fgCtx.fill();
            }
          } else {
            const r = p.size * (1 - prog * 0.25);
            if (r > 0.25) {
              const sprayGrad = fgCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.45);
              sprayGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
              sprayGrad.addColorStop(0.52, 'rgba(125, 211, 252, 0.72)');
              sprayGrad.addColorStop(0.85, 'rgba(56, 189, 248, 0.32)');
              sprayGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
              fgCtx.fillStyle = sprayGrad;
              fgCtx.beginPath();
              fgCtx.arc(p.x, p.y, r * 1.45, 0, Math.PI * 2);
              fgCtx.fill();
            }
          }

          fgCtx.restore();
        }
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
        gl.uniform3fv(uWake, glWake);
        gl.uniform3f(uThemeWeights, themeWeights[0], themeWeights[1], themeWeights[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      if (!prefersReducedMotion) {
        drawForeground(t, dtFactor);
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
