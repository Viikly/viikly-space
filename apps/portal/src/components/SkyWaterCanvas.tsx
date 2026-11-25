import { useEffect, useRef, useState } from 'react';

export type SkyTheme = 'morning' | 'clear' | 'sunset';

const THEME_WEIGHT_TARGETS: Record<SkyTheme, [number, number, number]> = {
  morning: [1, 0, 0],
  clear: [0, 1, 0],
  sunset: [0, 0, 1],
};

const HORIZON_UV_Y = 0.395;

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Crisp full-frame 1920x1080 sky-mirror shader:
// upper sky/clouds stay 100% razor-sharp with GPU micro-sharpening (zero water distortion above horizon),
// lower lake flows smoothly with perspective-foreshortened elliptical ripples and continuous wake trails.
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
  uniform vec3 u_wake[12];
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
    vec2 parallax = (u_pointer - 0.5) * vec2(-0.009, -0.006);

    float settle = smoothstep(0.0, 0.9, u_time);
    float zoom = mix(1.035, 1.008, settle) + 0.004 * sin(u_time * 0.38);

    float horizonY = 0.395;
    // Strictly confine optical water refraction & ripples to the mirrored lake below horizonY
    float lakeMask = smoothstep(horizonY, horizonY - 0.018, uv.y);
    float lakeDepth = clamp((horizonY - uv.y) / horizonY, 0.0, 1.0);
    float yPersp = mix(2.75, 1.85, lakeDepth);

    // 1. Lake-only perspective elliptical ripples & continuous capsule-segment wake
    vec2 refractOffset = vec2(0.0);
    float crestIntensity = 0.0;

    if (lakeMask > 0.001) {
      vec2 pDiff = vec2((uv.x - u_pointer.x) * aspect, (uv.y - u_pointer.y) * yPersp);
      float pDist = length(pDiff);
      float pWave = sin(pDist * 26.0 - u_time * 5.2) * exp(-pDist * 7.8) * u_pointer_active * lakeMask;
      vec2 pDir = pDist > 0.0001
        ? normalize(vec2(pDiff.x, pDiff.y / yPersp))
        : vec2(0.0);
      refractOffset += pDir * pWave * 0.0038;
      crestIntensity += abs(pWave) * 0.28;

      for (int i = 0; i < 6; i++) {
        vec3 r = u_ripples[i];
        if (r.z > 0.0) {
          float age = u_time - r.z;
          if (age >= 0.0 && age < 1.15) {
            vec2 rDiff = vec2((uv.x - r.x) * aspect, (uv.y - r.y) * yPersp);
            float d = length(rDiff);
            float radius = age * 0.25;
            float band = exp(-pow((d - radius) * 20.0, 2.0));
            float ring = sin((d - radius) * 56.0) * band * exp(-age * 2.1);
            vec2 dir = d > 0.0001
              ? normalize(vec2(rDiff.x, rDiff.y / yPersp))
              : vec2(0.0);
            refractOffset += dir * ring * 0.010 * lakeMask;
            crestIntensity += abs(ring) * 0.68 * lakeMask;
          }
        }
      }

      // Continuous capsule-segment water wake across ordered u_wake[0..11] trajectory
      vec2 pPersp = vec2(uv.x * aspect, uv.y * yPersp);
      vec3 wA = u_wake[0];
      for (int i = 1; i < 12; i++) {
        vec3 wB = u_wake[i];
        if (wA.z > 0.0 && wB.z > 0.0) {
          float dtNode = abs(wB.z - wA.z);
          float distNode = distance(wA.xy, wB.xy);
          if (dtNode < 0.24 && distNode < 0.18) {
            vec2 a = vec2(wA.x * aspect, wA.y * yPersp);
            vec2 b = vec2(wB.x * aspect, wB.y * yPersp);
            vec2 ab = b - a;
            float tSeg = clamp(dot(pPersp - a, ab) / max(dot(ab, ab), 0.00001), 0.0, 1.0);
            vec2 closest = mix(a, b, tSeg);
            float segAge = u_time - mix(wA.z, wB.z, tSeg);
            if (segAge >= 0.0 && segAge < 0.95) {
              float sd = length(pPersp - closest);
              float wr = 0.006 + segAge * 0.135;
              float wBand = exp(-pow((sd - wr) * 26.0, 2.0));
              float wRing = sin((sd - wr) * 62.0) * wBand * exp(-segAge * 2.5);
              vec2 wDir = sd > 0.0001
                ? normalize(vec2(pPersp.x - closest.x, (pPersp.y - closest.y) / yPersp))
                : vec2(0.0);
              refractOffset += wDir * wRing * 0.0062 * lakeMask;
              crestIntensity += abs(wRing) * 0.58 * lakeMask;
            }
          }
        }
        wA = wB;
      }
    }

    // 2. Serene Anime Water Mirror Lake Zone (organic 2D noise glints, zero jelly scanlines)
    vec2 waterDistort = vec2(0.0);
    float waterShimmer = 0.0;

    if (uv.y < horizonY) {
      float depth = lakeDepth;
      float fadeFromHorizon = smoothstep(0.0, 0.08, depth);

      float n1 = vnoise(vec2(uv.x * 7.5 + u_time * 0.16, depth * 32.0 - u_time * 0.22));
      float n2 = vnoise(vec2(uv.x * 13.0 - u_time * 0.12, depth * 54.0 + u_time * 0.18));
      float breezeMask = 0.28 + 0.72 * vnoise(vec2(uv.x * 2.2 + u_time * 0.05, depth * 4.5 - u_time * 0.03));
      float wave = (n1 * 0.62 + n2 * 0.38 - 0.5) * 2.0;

      float amp = fadeFromHorizon * breezeMask * (0.00028 + depth * 0.00068);
      waterDistort.x = wave * amp;
      waterDistort.y = (n2 - 0.5) * amp * 0.45;

      float g1 = vnoise(vec2(uv.x * 20.0 + u_time * 0.24, depth * 74.0 - u_time * 0.32));
      float g2 = vnoise(vec2(uv.x * 36.0 - u_time * 0.19, depth * 116.0 + u_time * 0.26));
      float glintSpot = smoothstep(0.42, 0.76, g1 * g2 * 1.45);
      float sunAxis = 0.32 + 0.68 * exp(-pow((uv.x - 0.64) * 1.85, 2.0));
      float twinkle = 0.55 + 0.45 * sin(u_time * 2.3 + uv.x * 29.0 + depth * 42.0);
      waterShimmer = glintSpot * sunAxis * twinkle * fadeFromHorizon * (0.14 + 0.22 * depth);
    }

    // Zero RGB separation on calm sky/clouds; subtle prismatic glint only on lake wave crests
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
    color = mix(color, clamp(color + vec3(0.16, 0.24, 0.30), 0.0, 1.0), crest * 0.34);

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

interface LakeFoam {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  aspect: number;
  age: number;
  life: number;
  kind: 'bubble' | 'flake' | 'spray';
  gravity: number;
}

interface WindPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

interface WindRibbon {
  points: WindPoint[];
  detached: boolean;
  width: number;
  phase: number;
  companionOffset: number;
}

interface SkyStardust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  kind: 'dust' | 'star';
  angle: number;
  spin: number;
  twinklePhase: number;
}

const MAX_LAKE_FOAM = 260;
const MAX_WIND_RIBBONS = 10;
const MAX_SKY_STARDUST = 64;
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
    // FIFO chronological wake buffer (glWake[0..32] -> [33..35]) so shader segments connect seamlessly
    const glWake = new Float32Array(36);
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
    let lastMoveTs = 0;
    let lastWakeX = -9999;
    let lastWakeY = -9999;
    let lastWakeTs = 0;
    let lastRibbonX = -9999;
    let lastRibbonY = -9999;
    let lastDustX = -9999;
    let lastDustY = -9999;
    let lastDustTs = 0;
    let nextDustDist = 14 + Math.random() * 10;
    let nextDustInterval = 24 + Math.random() * 20;

    // 42 summer-breeze bokeh orbs, diamond sparkles & drifting light petals (preserved untouched)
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

    // Lake Realm: Dense cohesive white sea-foam band & droplets
    const lakeFoams: LakeFoam[] = [];

    // Sky Realm: Anime summer wind ribbons + crisp sky stardust
    const windRibbons: WindRibbon[] = [];
    const skyStardust: SkyStardust[] = [];
    let activeRibbon: WindRibbon | null = null;
    let activeCompanion: WindRibbon | null = null;

    const getHorizonPxY = () => height * (1 - HORIZON_UV_Y);

    const pushLakeFoam = (foam: LakeFoam) => {
      if (lakeFoams.length >= MAX_LAKE_FOAM) {
        lakeFoams.shift();
      }
      lakeFoams.push(foam);
    };

    const pushRibbon = (ribbon: WindRibbon) => {
      if (windRibbons.length >= MAX_WIND_RIBBONS) {
        const oldest = windRibbons.shift();
        if (oldest === activeRibbon) activeRibbon = null;
        if (oldest === activeCompanion) activeCompanion = null;
      }
      windRibbons.push(ribbon);
    };

    const pushStardust = (dust: SkyStardust) => {
      if (skyStardust.length >= MAX_SKY_STARDUST) {
        skyStardust.shift();
      }
      skyStardust.push(dust);
    };

    const pushWakeNode = (px: number, py: number) => {
      const elapsed = (performance.now() - startTs) / 1000;
      const nx = px / Math.max(width, 1);
      const ny = 1.0 - py / Math.max(height, 1);
      for (let i = 0; i < 33; i++) {
        glWake[i] = glWake[i + 3];
      }
      glWake[33] = nx;
      glWake[34] = ny;
      glWake[35] = Math.max(0.01, elapsed);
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

    const detachSkyRibbons = () => {
      if (activeRibbon) {
        activeRibbon.detached = true;
        activeRibbon = null;
      }
      if (activeCompanion) {
        activeCompanion.detached = true;
        activeCompanion = null;
      }
    };

    const spawnLakeInterpolatedFoam = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      moveDx: number,
      moveDy: number,
      moveDist: number
    ) => {
      const horizonY = getHorizonPxY();
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.min(16, Math.ceil(segLen / 3.5)));
      const moveAngle = Math.atan2(moveDy, moveDx);

      for (let s = 1; s <= steps; s++) {
        const u = s / steps;
        const px = x0 + (x1 - x0) * u;
        const py = y0 + (y1 - y0) * u;
        if (py < horizonY) continue;

        const clusterCount = Math.random() < 0.65 ? 3 : 2;
        for (let k = 0; k < clusterCount; k++) {
          const roll = Math.random();
          const latAngle = moveAngle + (Math.random() < 0.5 ? 1 : -1) * (Math.PI * 0.5 + (Math.random() - 0.5) * 0.7);
          const latDist = 1.5 + Math.random() * 9.5;
          const fx = px + Math.cos(latAngle) * latDist;
          const fy = Math.max(horizonY, py + Math.sin(latAngle) * latDist * 0.55);

          if (roll < 0.08 && moveDist > 10) {
            // Tiny outer spray speck
            pushLakeFoam({
              x: fx,
              y: fy,
              vx: Math.cos(latAngle) * (0.65 + Math.random() * 1.1) + Math.max(-7, Math.min(7, moveDx)) * 0.1,
              vy: -0.65 - Math.random() * 1.05,
              size: 1.2 + Math.random() * 1.3,
              angle: 0,
              spin: 0,
              aspect: 1,
              age: 0,
              life: 0.55 + Math.random() * 0.35,
              kind: 'spray',
              gravity: 0.075,
            });
          } else if (roll < 0.48) {
            // Perspective-flattened irregular white sea-foam flake hugging the wake
            pushLakeFoam({
              x: fx,
              y: fy,
              vx: Math.cos(latAngle) * (0.08 + Math.random() * 0.34),
              vy: Math.sin(latAngle) * (0.04 + Math.random() * 0.16),
              size: 2.8 + Math.random() * 3.8,
              angle: Math.random() * Math.PI * 2,
              spin: (Math.random() - 0.5) * 0.85,
              aspect: 0.44 + Math.random() * 0.26,
              age: 0,
              life: 1.0 + Math.random() * 0.45,
              kind: 'flake',
              gravity: 0,
            });
          } else {
            // Cohesive creamy micro-bubble
            pushLakeFoam({
              x: fx,
              y: fy,
              vx: Math.cos(latAngle) * (0.12 + Math.random() * 0.42),
              vy: Math.sin(latAngle) * (0.05 + Math.random() * 0.17),
              size: 1.4 + Math.random() * 1.9,
              angle: 0,
              spin: 0,
              aspect: 1,
              age: 0,
              life: 0.95 + Math.random() * 0.45,
              kind: 'bubble',
              gravity: 0,
            });
          }
        }
      }
    };

    const spawnLakeClickSplash = (cx: number, cy: number) => {
      const horizonY = getHorizonPxY();
      const foamCount = 18 + Math.floor(Math.random() * 5);
      for (let i = 0; i < foamCount; i++) {
        const theta = (i / foamCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const rx = 4 + Math.random() * 14;
        const ry = 2 + Math.random() * 7;
        const isFlake = i % 2 === 0;
        pushLakeFoam({
          x: cx + Math.cos(theta) * rx,
          y: Math.max(horizonY, cy + Math.sin(theta) * ry),
          vx: Math.cos(theta) * (0.25 + Math.random() * 0.65),
          vy: Math.sin(theta) * (0.12 + Math.random() * 0.28),
          size: isFlake ? 2.8 + Math.random() * 3.4 : 1.5 + Math.random() * 1.85,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 1.0,
          aspect: 0.45 + Math.random() * 0.23,
          age: 0,
          life: isFlake ? 1.05 + Math.random() * 0.45 : 0.95 + Math.random() * 0.45,
          kind: isFlake ? 'flake' : 'bubble',
          gravity: 0,
        });
      }

      const sprayCount = 14 + Math.floor(Math.random() * 5);
      for (let i = 0; i < sprayCount; i++) {
        const theta = (i / sprayCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const speedH = 0.9 + Math.random() * 1.6;
        pushLakeFoam({
          x: cx + Math.cos(theta) * (3 + Math.random() * 8),
          y: Math.max(horizonY, cy + Math.sin(theta) * (2 + Math.random() * 4)),
          vx: Math.cos(theta) * speedH,
          vy: -(1.2 + Math.random() * 1.6),
          size: 1.0 + Math.random() * 1.15,
          angle: 0,
          spin: 0,
          aspect: 1,
          age: 0,
          life: 0.48 + Math.random() * 0.28,
          kind: 'spray',
          gravity: 0.08,
        });
      }
    };

    const spawnSkyStardust = (cx: number, cy: number, vxBias: number, vyBias: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const r = 6 + Math.random() * 14;
        const isStar = Math.random() < 0.3;
        pushStardust({
          x: cx + Math.cos(theta) * r,
          y: cy + Math.sin(theta) * r,
          vx: vxBias + Math.cos(theta) * (0.2 + Math.random() * 0.45) + 0.28,
          vy: vyBias + Math.sin(theta) * (0.2 + Math.random() * 0.45) - 0.16,
          size: isStar ? 3.2 + Math.random() * 2.8 : 1.2 + Math.random() * 1.4,
          age: 0,
          life: 0.95 + Math.random() * 0.5,
          kind: isStar ? 'star' : 'dust',
          angle: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 1.4,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const spawnSkyClickBurst = (cx: number, cy: number) => {
      const dustCount = 14 + Math.floor(Math.random() * 5);
      for (let i = 0; i < dustCount; i++) {
        const angle = (i / dustCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const speed = 0.55 + Math.random() * 0.95;
        const isStar = i % 3 === 0;
        pushStardust({
          x: cx + Math.cos(angle) * (4 + Math.random() * 8),
          y: cy + Math.sin(angle) * (4 + Math.random() * 8),
          vx: Math.cos(angle) * speed + 0.22,
          vy: Math.sin(angle) * speed - 0.15,
          size: isStar ? 3.4 + Math.random() * 2.6 : 1.2 + Math.random() * 1.35,
          age: 0,
          life: 1.0 + Math.random() * 0.5,
          kind: isStar ? 'star' : 'dust',
          angle: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 1.6,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }

      // Two short curving summer-breeze ribbons radiating softly into the upper-right wind
      for (let g = 0; g < 2; g++) {
        const baseAngle = g === 0 ? -0.48 + (Math.random() - 0.5) * 0.35 : 0.25 + (Math.random() - 0.5) * 0.35;
        const pts: WindPoint[] = [];
        const segCount = 9;
        for (let k = 0; k < segCount; k++) {
          const u = k / (segCount - 1);
          const dist = 6 + u * 54;
          const curveAng = baseAngle - u * 0.36 * (g === 0 ? 1 : -1);
          pts.push({
            x: cx + Math.cos(curveAng) * dist,
            y: cy + Math.sin(curveAng) * dist,
            vx: Math.cos(curveAng) * 0.72,
            vy: Math.sin(curveAng) * 0.72 - 0.24,
            age: u * 0.04,
            life: 0.92 + Math.random() * 0.24,
          });
        }
        pushRibbon({
          points: pts,
          detached: true,
          width: 2.3 + Math.random() * 0.6,
          phase: Math.random() * Math.PI * 2,
          companionOffset: 0,
        });
      }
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
      const now = performance.now();
      if (prevMoveX < -1000) {
        prevMoveX = e.clientX;
        prevMoveY = e.clientY;
        lastMoveTs = now;
        lastWakeX = e.clientX;
        lastWakeY = e.clientY;
        lastWakeTs = now;
        lastRibbonX = e.clientX;
        lastRibbonY = e.clientY;
        lastDustX = e.clientX;
        lastDustY = e.clientY;
        lastDustTs = now;
        return;
      }

      const prevY = prevMoveY;
      const moveDx = e.clientX - prevMoveX;
      const moveDy = e.clientY - prevMoveY;
      const moveDist = Math.hypot(moveDx, moveDy);
      const timeGap = now - lastMoveTs;
      const x0 = prevMoveX;
      const y0 = prevMoveY;
      prevMoveX = e.clientX;
      prevMoveY = e.clientY;
      lastMoveTs = now;

      const horizonY = getHorizonPxY();

      if (e.clientY >= horizonY) {
        // Entered/Moving inside Lake Zone: detach sky wind ribbons and generate dense white foam + WebGL wake
        detachSkyRibbons();
        const distFromWake = Math.hypot(e.clientX - lastWakeX, e.clientY - lastWakeY);
        if (distFromWake >= 14 && now - lastWakeTs >= 18) {
          pushWakeNode(e.clientX, e.clientY);
          lastWakeX = e.clientX;
          lastWakeY = e.clientY;
          lastWakeTs = now;
        }
        if (moveDist >= 1.5) {
          spawnLakeInterpolatedFoam(x0, y0, e.clientX, e.clientY, moveDx, moveDy, moveDist);
        }
      } else {
        // Sky Zone: zero water distortion/foam; render tapered anime wind ribbons + crisp stardust
        if (moveDist > 120 || timeGap > 140 || prevY >= horizonY) {
          detachSkyRibbons();
          lastRibbonX = e.clientX;
          lastRibbonY = e.clientY;
        }

        const ribbonDist = Math.hypot(e.clientX - lastRibbonX, e.clientY - lastRibbonY);
        if (ribbonDist >= 6) {
          if (!activeRibbon || activeRibbon.points.length >= 22) {
            if (activeRibbon) activeRibbon.detached = true;
            activeRibbon = {
              points: [],
              detached: false,
              width: 2.4 + Math.random() * 0.7,
              phase: Math.random() * Math.PI * 2,
              companionOffset: 0,
            };
            pushRibbon(activeRibbon);
          }

          const clampedDx = Math.max(-10, Math.min(10, moveDx)) * 0.16;
          const clampedDy = Math.max(-10, Math.min(10, moveDy)) * 0.16;
          activeRibbon.points.push({
            x: e.clientX,
            y: e.clientY,
            vx: clampedDx,
            vy: clampedDy,
            age: 0,
            life: 0.92 + Math.random() * 0.24,
          });
          lastRibbonX = e.clientX;
          lastRibbonY = e.clientY;

          if (moveDist > 12) {
            if (!activeCompanion || activeCompanion.points.length >= 14) {
              if (activeCompanion) activeCompanion.detached = true;
              const side = Math.random() < 0.5 ? 1 : -1;
              activeCompanion = {
                points: [],
                detached: false,
                width: 1.55 + Math.random() * 0.45,
                phase: Math.random() * Math.PI * 2,
                companionOffset: side * (10 + Math.random() * 8),
              };
              pushRibbon(activeCompanion);
            }
            const nx = -moveDy / Math.max(moveDist, 1);
            const ny = moveDx / Math.max(moveDist, 1);
            activeCompanion.points.push({
              x: e.clientX + nx * activeCompanion.companionOffset,
              y: e.clientY + ny * activeCompanion.companionOffset,
              vx: clampedDx * 0.9,
              vy: clampedDy * 0.9,
              age: 0,
              life: 0.85 + Math.random() * 0.18,
            });
          }
        }

        const dustDist = Math.hypot(e.clientX - lastDustX, e.clientY - lastDustY);
        if (dustDist >= nextDustDist && now - lastDustTs >= nextDustInterval) {
          spawnSkyStardust(
            e.clientX,
            e.clientY,
            Math.max(-8, Math.min(8, moveDx)) * 0.15,
            Math.max(-8, Math.min(8, moveDy)) * 0.15,
            moveDist > 20 ? 2 : 1
          );
          lastDustX = e.clientX;
          lastDustY = e.clientY;
          lastDustTs = now;
          nextDustDist = 14 + Math.random() * 10;
          nextDustInterval = 24 + Math.random() * 20;
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const now = performance.now();
      pointerPxX = e.clientX;
      pointerPxY = e.clientY;
      prevMoveX = e.clientX;
      prevMoveY = e.clientY;
      lastMoveTs = now;
      targetNormX = e.clientX / Math.max(width, 1);
      targetNormY = 1.0 - e.clientY / Math.max(height, 1);
      pointerActive = 1.0;

      if (prefersReducedMotion) return;
      const horizonY = getHorizonPxY();

      if (e.clientY >= horizonY) {
        registerClickRipple(e.clientX, e.clientY);
        pushWakeNode(e.clientX, e.clientY);
        lastWakeX = e.clientX;
        lastWakeY = e.clientY;
        lastWakeTs = now;
        spawnLakeClickSplash(e.clientX, e.clientY);
      } else {
        detachSkyRibbons();
        spawnSkyClickBurst(e.clientX, e.clientY);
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

      // 2. Floating summer-breeze particles (preserved untouched; gently pushed away by pointer)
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

      const dtSec = (dtFactor * 16.667) / 1000;

      // 3A. Sky Realm — Tapered Anime Summer Wind Ribbons
      for (let rIdx = windRibbons.length - 1; rIdx >= 0; rIdx--) {
        const ribbon = windRibbons[rIdx];
        const pts = ribbon.points;
        for (let i = pts.length - 1; i >= 0; i--) {
          const pt = pts[i];
          pt.age += dtSec;
          if (pt.age >= pt.life) {
            pts.splice(i, 1);
            continue;
          }
          pt.vx *= Math.pow(0.94, dtFactor);
          pt.vy *= Math.pow(0.94, dtFactor);
          pt.x += (pt.vx + 0.52) * dtFactor;
          pt.y += (pt.vy - 0.28 + Math.sin(t * 3.4 + ribbon.phase + i * 0.45) * 0.22) * dtFactor;
        }

        if (pts.length === 0 && ribbon.detached) {
          windRibbons.splice(rIdx, 1);
          continue;
        }
        if (pts.length < 3) continue;

        fgCtx.save();
        fgCtx.lineCap = 'round';
        fgCtx.lineJoin = 'round';

        const n = pts.length;
        for (let k = 0; k < n - 1; k++) {
          const p0 = pts[Math.max(0, k - 1)];
          const p1 = pts[k];
          const p2 = pts[k + 1];
          const p3 = pts[Math.min(n - 1, k + 2)];

          const mid1X = (p0.x + p1.x) * 0.5;
          const mid1Y = (p0.y + p1.y) * 0.5;
          const mid2X = (p1.x + p2.x) * 0.5;
          const mid2Y = (p1.y + p2.y) * 0.5;
          const mid3X = (p2.x + p3.x) * 0.5;
          const mid3Y = (p2.y + p3.y) * 0.5;

          const startX = k === 0 ? p1.x : mid1X;
          const startY = k === 0 ? p1.y : mid1Y;
          const endX = k === n - 2 ? p2.x : mid3X;
          const endY = k === n - 2 ? p2.y : mid3Y;

          const u = (k + 0.5) / (n - 1);
          const taper = Math.pow(Math.sin(u * Math.PI), 0.75);
          const prog = Math.min(1, ((p1.age / p1.life) + (p2.age / p2.life)) * 0.5);
          const fadeIn = Math.min(1, 0.35 + prog * 18);
          const fade = fadeIn * Math.pow(1 - prog, 1.05);
          const segAlpha = taper * fade;
          const segW = ribbon.width * taper * (1 - prog * 0.3);
          if (segAlpha <= 0.015 || segW <= 0.08) continue;

          // Pass 1: Soft luminous glacier-sky sheen (keeps wind visible against white cumulus clouds)
          fgCtx.beginPath();
          fgCtx.moveTo(k === 0 ? startX : mid2X, k === 0 ? startY : mid2Y);
          fgCtx.quadraticCurveTo(p2.x, p2.y, endX, endY);
          fgCtx.lineWidth = segW * 2.5;
          fgCtx.strokeStyle = `rgba(14, 165, 233, ${(0.56 * segAlpha).toFixed(3)})`;
          fgCtx.stroke();

          // Pass 2: Crisp pure-white inner wind filament
          fgCtx.lineWidth = segW * 1.1;
          fgCtx.strokeStyle = `rgba(255, 255, 255, ${(0.96 * segAlpha).toFixed(3)})`;
          fgCtx.stroke();
        }
        fgCtx.restore();
      }

      // 3B. Sky Realm — Crisp Sky Stardust & Slender 4-Point Needle Stars
      for (let i = skyStardust.length - 1; i >= 0; i--) {
        const s = skyStardust[i];
        s.age += dtSec;
        if (s.age >= s.life) {
          skyStardust.splice(i, 1);
          continue;
        }
        s.vx = s.vx * Math.pow(0.96, dtFactor) + (0.36 - s.vx) * 0.03 * dtFactor;
        s.vy = s.vy * Math.pow(0.96, dtFactor) + (-0.22 - s.vy) * 0.03 * dtFactor;
        s.x += s.vx * dtFactor;
        s.y += s.vy * dtFactor;
        s.angle += s.spin * dtSec;

        const prog = s.age / s.life;
        const fadeIn = Math.min(1, 0.3 + prog * 12);
        const fadeOut = Math.pow(1 - prog, 1.15);
        const twinkle = 0.72 + 0.28 * Math.sin(t * 6.4 + s.twinklePhase);
        const alpha = fadeIn * fadeOut * twinkle;
        if (alpha <= 0.01) continue;

        fgCtx.save();
        fgCtx.globalAlpha = alpha;

        if (s.kind === 'star') {
          const outerR = s.size * (1 - prog * 0.25);
          const innerR = outerR * 0.18;
          fgCtx.translate(s.x, s.y);
          fgCtx.rotate(s.angle);
          fgCtx.fillStyle = '#FFFFFF';
          fgCtx.shadowColor = 'rgba(14, 165, 233, 0.65)';
          fgCtx.shadowBlur = 6;
          fgCtx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rad = k % 2 === 0 ? outerR : innerR;
            const a = (k * Math.PI) / 4;
            const px = Math.cos(a) * rad;
            const py = Math.sin(a) * rad;
            if (k === 0) fgCtx.moveTo(px, py);
            else fgCtx.lineTo(px, py);
          }
          fgCtx.closePath();
          fgCtx.fill();
        } else {
          const r = s.size * (1 - prog * 0.22);
          const grad = fgCtx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 1.8);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
          grad.addColorStop(0.55, 'rgba(125, 211, 252, 0.62)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          fgCtx.fillStyle = grad;
          fgCtx.beginPath();
          fgCtx.arc(s.x, s.y, r * 1.8, 0, Math.PI * 2);
          fgCtx.fill();
        }

        fgCtx.restore();
      }

      // 3C. Lake Realm — Dense Cohesive Creamy Sea-Foam Band & Droplets
      for (let i = lakeFoams.length - 1; i >= 0; i--) {
        const p = lakeFoams[i];
        p.age += dtSec;
        if (p.age >= p.life) {
          lakeFoams.splice(i, 1);
          continue;
        }

        if (p.kind === 'spray') {
          p.vx *= Math.pow(0.955, dtFactor);
          p.vy = p.vy * Math.pow(0.96, dtFactor) + p.gravity * dtFactor;
        } else {
          p.vx *= Math.pow(0.92, dtFactor);
          p.vy *= Math.pow(0.92, dtFactor);
          if (p.kind === 'flake') {
            p.angle += p.spin * dtSec;
          }
        }
        p.x += p.vx * dtFactor;
        p.y += p.vy * dtFactor;

        const prog = p.age / p.life;
        const fadeIn = Math.min(1, prog / 0.08);
        const fadeOut = Math.pow(1 - prog, 1.05);
        const alpha = fadeIn * fadeOut;
        if (alpha <= 0.01) continue;

        fgCtx.save();
        fgCtx.globalAlpha = alpha;

        if (p.kind === 'flake') {
          const scale = p.size * (1 + prog * 0.25);
          fgCtx.translate(p.x, p.y);
          fgCtx.rotate(p.angle);
          fgCtx.fillStyle = 'rgba(255, 255, 255, 0.94)';
          fgCtx.shadowColor = 'rgba(14, 165, 233, 0.58)';
          fgCtx.shadowBlur = 5;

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
        } else if (p.kind === 'spray') {
          const r = p.size * (1 - prog * 0.25);
          if (r > 0.25) {
            const sprayGrad = fgCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.5);
            sprayGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
            sprayGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.78)');
            sprayGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
            fgCtx.fillStyle = sprayGrad;
            fgCtx.beginPath();
            fgCtx.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2);
            fgCtx.fill();
          }
        } else {
          // Perspective-flattened creamy sea-foam micro-bubble on lake surface
          const r = p.size * (1 - prog * 0.16);
          if (r > 0.25) {
            fgCtx.translate(p.x, p.y);
            fgCtx.scale(1, 0.72);
            const grad = fgCtx.createRadialGradient(0, 0, 0, 0, 0, r * 1.45);
            grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
            grad.addColorStop(0.55, 'rgba(125, 211, 252, 0.78)');
            grad.addColorStop(0.88, 'rgba(14, 165, 233, 0.42)');
            grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            fgCtx.fillStyle = grad;
            fgCtx.beginPath();
            fgCtx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
            fgCtx.fill();
          }
        }

        fgCtx.restore();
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
