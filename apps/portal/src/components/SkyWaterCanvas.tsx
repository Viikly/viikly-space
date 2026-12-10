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
// lower lake renders perspective elliptical ripples, continuous segment wake, and shader-native horizontal glint foam.
// highp where available: u_time and the ripple/wake timestamps grow without bound, and a
// half-float mediump (common on phone GPUs) quantizes them to 0.5s steps after ~10 minutes.
const FRAGMENT_SHADER = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  varying vec2 v_uv;

  uniform sampler2D u_tex;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_imgSize;
  uniform vec2 u_pointer;
  uniform float u_pointer_active;
  uniform vec3 u_ripples[6];
  uniform vec3 u_wake[16];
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
    // Strictly confine optical water refraction, wake, and glint foam below horizonY
    float lakeMask = smoothstep(horizonY, horizonY - 0.016, uv.y);
    float lakeDepth = clamp((horizonY - uv.y) / horizonY, 0.0, 1.0);
    float yPersp = mix(2.85, 1.85, lakeDepth);

    // 1. Lake-only perspective elliptical ripples & Anime Kelvin Boat Wake (strictly max() envelope, never additive fog)
    vec2 refractOffset = vec2(0.0);
    float crestIntensity = 0.0;
    float wakeEdge = 0.0;
    float wakeInner = 0.0;

    if (lakeMask > 0.001) {
      vec2 pDiff = vec2((uv.x - u_pointer.x) * aspect, (uv.y - u_pointer.y) * yPersp);
      float pDist = length(pDiff);
      float pWave = sin(pDist * 26.0 - u_time * 5.2) * exp(-pDist * 7.8) * u_pointer_active * lakeMask;
      vec2 pDir = pDist > 0.0001
        ? normalize(vec2(pDiff.x, pDiff.y / yPersp))
        : vec2(0.0);
      refractOffset += pDir * pWave * 0.0028;

      for (int i = 0; i < 6; i++) {
        vec3 r = u_ripples[i];
        if (r.z > 0.0) {
          float age = u_time - r.z;
          if (age >= 0.0 && age < 1.15) {
            vec2 rDiff = vec2((uv.x - r.x) * aspect, (uv.y - r.y) * yPersp);
            float d = length(rDiff);
            float radius = age * 0.26;
            float band = exp(-pow((d - radius) * 20.0, 2.0));
            float ring = sin((d - radius) * 54.0) * band * exp(-age * 1.9);
            vec2 dir = d > 0.0001
              ? normalize(vec2(rDiff.x, rDiff.y / yPersp))
              : vec2(0.0);
            refractOffset += dir * ring * 0.011 * lakeMask;
            crestIntensity += abs(ring) * 0.65 * lakeMask;
            wakeEdge = max(wakeEdge, band * exp(-age * 2.1) * 0.85);
          }
        }
      }

      // Continuous Polyline SDF for Anime Kelvin Boat Wake across u_wake[0..15]
      vec2 pPersp = vec2(uv.x * aspect, uv.y * yPersp);
      float minSd = 999.0;
      float bestAge = -1.0;
      float bestIdx = 0.0;
      vec2 bestClosest = vec2(0.0);
      vec3 wA = u_wake[0];
      for (int i = 1; i < 16; i++) {
        vec3 wB = u_wake[i];
        if (wA.z > 0.0 && wB.z > 0.0) {
          float dtNode = abs(wB.z - wA.z);
          float distNode = distance(wA.xy, wB.xy);
          if (dtNode < 0.28 && distNode < 0.22) {
            vec2 a = vec2(wA.x * aspect, wA.y * yPersp);
            vec2 b = vec2(wB.x * aspect, wB.y * yPersp);
            vec2 ab = b - a;
            float tSeg = clamp(dot(pPersp - a, ab) / max(dot(ab, ab), 0.00001), 0.0, 1.0);
            vec2 closest = mix(a, b, tSeg);
            float segAge = u_time - mix(wA.z, wB.z, tSeg);
            if (segAge >= 0.0 && segAge < 1.35) {
              float sd = length(pPersp - closest);
              if (sd < minSd) {
                minSd = sd;
                bestAge = segAge;
                bestIdx = float(i - 1) + tSeg;
                bestClosest = closest;
              }
            }
          }
        }
        wA = wB;
      }

      if (bestAge >= 0.0) {
        float lifeP = bestAge / 1.35;
        float idxFade = smoothstep(0.0, 2.8, bestIdx);
        float decay = pow(1.0 - lifeP, 1.35) * idxFade;
        float halfW = 0.002 + bestAge * 0.048;
        vec2 wobP = vec2(uv.x * 28.0 + uv.y * 44.0, uv.y * 62.0 - uv.x * 21.0);
        float edgeWobble = (vnoise(wobP + vec2(u_time * 0.45, -u_time * 0.35)) - 0.5) * 0.34;
        float uCross = (minSd / halfW) + edgeWobble;

        float arm = exp(-pow((uCross - 0.85) * 3.2, 2.0)) * decay;
        float bow = exp(-pow(uCross * 1.4, 2.0)) * exp(-bestAge * 9.0) * idxFade;
        float bed = smoothstep(1.12, 0.52, uCross) * (0.36 + 0.48 * smoothstep(0.10, 0.78, uCross)) * decay;

        wakeEdge = max(arm, bow);
        wakeInner = bed;

        vec2 wDir = minSd > 0.0001
          ? normalize(vec2(pPersp.x - bestClosest.x, (pPersp.y - bestClosest.y) / yPersp))
          : vec2(0.0);
        float rimWave = sin((minSd - halfW) * 58.0) * exp(-pow((uCross - 0.95) * 3.4, 2.0)) * decay;
        refractOffset += wDir * rimWave * 0.0046 * lakeMask;
      }

      refractOffset = clamp(refractOffset, vec2(-0.016), vec2(0.016));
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

    // 4. Rotated 3-Octave Billowing FBM Anime Kelvin Boat Wake Sea-Foam (unified pure white across all themes)
    if (lakeMask > 0.001 && (wakeEdge > 0.005 || wakeInner > 0.005)) {
      mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
      vec2 p0 = (rot * vec2(uv.x * aspect, uv.y * 2.1)) * 42.0 + vec2(u_time * 0.28, -u_time * 0.22);
      vec2 p1 = (rot * p0) * 2.15 + vec2(3.7 - u_time * 0.35, 1.9 + u_time * 0.27);
      vec2 p2 = (rot * p1) * 2.25 + vec2(-5.2 + u_time * 0.20, 4.4);

      float f1 = vnoise(p0);
      float f2 = vnoise(p1);
      float f3 = vnoise(p2);
      float fbmFoam = f1 * 0.50 + f2 * 0.33 + f3 * 0.17;

      // Billowing frothy V-arms + scattered inner tufts + fine spray flecks
      float armFoam = smoothstep(0.30, 0.56, wakeEdge * (0.28 + 1.38 * fbmFoam));
      float innerTufts = smoothstep(0.46, 0.68, wakeInner * (0.20 + 1.25 * (f2 * 0.65 + f3 * 0.35)));
      float fineSpray = smoothstep(0.68, 0.82, f3 * (0.45 + 0.90 * max(wakeEdge, wakeInner)));

      float waterSheen = max(wakeEdge * 0.50, wakeInner * 0.30) * smoothstep(0.18, 0.52, fbmFoam);
      float foamAlpha = clamp(max(max(armFoam * 0.92, innerTufts * 0.64), fineSpray * 0.78), 0.0, 0.92);
      float rimShadow = smoothstep(0.22, 0.42, max(wakeEdge, wakeInner * 0.7) * (0.25 + 1.25 * fbmFoam)) * (1.0 - foamAlpha);

      color = mix(color, color * vec3(0.76, 0.90, 0.98), rimShadow * 0.36 * lakeMask);
      color = mix(color, mix(color, vec3(0.95, 0.99, 1.0), 0.52), waterSheen * (1.0 - foamAlpha) * lakeMask);
      color = mix(color, vec3(0.98, 0.996, 1.0), foamAlpha * lakeMask);
    }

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

interface SkySparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  kind: 'star' | 'dust';
  angle: number;
  spin: number;
  twinklePhase: number;
}

const MAX_SKY_SPARKLES = 140;
const MAX_WAKE_SPRAY = 150;
const WAKE_PARTICLE_COLORS = [
  '#38BDF8',
  '#38BDF8',
  '#7DD3FC',
  '#60A5FA',
  '#0EA5E9',
  '#BAE6FD',
] as const;

interface WakeSpray {
  x: number;
  y: number;
  vx: number;
  vy: number;
  floorY: number;
  radius: number;
  age: number;
  life: number;
  color: string;
  shape: 'dot' | 'grain';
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
    let uWake: WebGLUniformLocation | null = null;
    let uThemeWeights: WebGLUniformLocation | null = null;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let imgW = 1920;
    let imgH = 1080;
    let textureUploaded = false;
    let contextLost = false;
    let disposed = false;
    let bgImage: HTMLImageElement | null = null;

    const uploadTexture = () => {
      if (!gl || !texture || !bgImage || contextLost) return;
      imgW = bgImage.naturalWidth || 1920;
      imgH = bgImage.naturalHeight || 1080;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bgImage);
      textureUploaded = true;
      setTexReady(true);
      paintOnceIfIdle();
    };

    // Builds every GL resource; runs on mount and again after a webglcontextrestored event.
    const initGl = (): boolean => {
      if (!gl) return false;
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
      if (!vs || !fs) return false;
      program = gl.createProgram();
      if (!program) return false;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;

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
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);

      texture = gl.createTexture();
      if (bgImage?.complete && bgImage.naturalWidth > 0) {
        uploadTexture();
      } else if (!bgImage) {
        bgImage = new Image();
        bgImage.decoding = 'async';
        bgImage.onload = () => {
          if (!disposed) uploadTexture();
        };
        bgImage.src = '/images/sky-mirror-bg.webp';
      }
      return true;
    };

    const glRipples = new Float32Array(18);
    let glRippleIdx = 0;
    const glWake = new Float32Array(48);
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
    let lastWakeX = -9999;
    let lastWakeY = -9999;
    let lastWakeTs = 0;
    let lastSparkleX = -9999;
    let lastSparkleY = -9999;
    let lastSparkleTs = 0;
    let nextSparkleDist = 5 + Math.random() * 5;
    let nextSparkleInterval = 10 + Math.random() * 8;
    let lastSprayX = -9999;
    let lastSprayY = -9999;
    let lastSprayTs = 0;
    let wasInLake = false;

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

    // Sky Zone only: crisp anime 4-point needle sparkles (✦) & luminous micro stardust
    const skySparkles: SkySparkle[] = [];
    // Lake Zone only: restrained ballistic clear-blue water droplets & fine spray mist
    const wakeSprays: WakeSpray[] = [];

    const getHorizonPxY = () => height * (1 - HORIZON_UV_Y);

    const pushSparkle = (sparkle: SkySparkle) => {
      if (skySparkles.length >= MAX_SKY_SPARKLES) {
        skySparkles.shift();
      }
      skySparkles.push(sparkle);
    };

    const pushWakeSpray = (spray: WakeSpray) => {
      if (wakeSprays.length >= MAX_WAKE_SPRAY) {
        wakeSprays.shift();
      }
      wakeSprays.push(spray);
    };

    const pushWakeNode = (px: number, py: number) => {
      const elapsed = (performance.now() - startTs) / 1000;
      const nx = px / Math.max(width, 1);
      const ny = 1.0 - py / Math.max(height, 1);
      for (let i = 0; i < 45; i++) {
        glWake[i] = glWake[i + 3];
      }
      glWake[45] = nx;
      glWake[46] = ny;
      glWake[47] = Math.max(0.01, elapsed);
    };

    const pushWakeBreak = () => {
      if (!wasInLake) return;
      wasInLake = false;
      lastWakeX = -9999;
      lastWakeY = -9999;
      for (let i = 0; i < 45; i++) {
        glWake[i] = glWake[i + 3];
      }
      glWake[45] = 0;
      glWake[46] = 0;
      glWake[47] = -1.0;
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

    const spawnSkyMoveSparkles = (
      cx: number,
      cy: number,
      moveDx: number,
      moveDy: number,
      count: number
    ) => {
      const vxBias = Math.max(-9, Math.min(9, moveDx)) * 0.16;
      const vyBias = Math.max(-9, Math.min(9, moveDy)) * 0.16;
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const r = 5 + Math.random() * 19;
        const isStar = Math.random() < 0.48;
        pushSparkle({
          x: cx + Math.cos(theta) * r,
          y: cy + Math.sin(theta) * r,
          vx: vxBias + Math.cos(theta) * (0.18 + Math.random() * 0.35) + 0.22,
          vy: vyBias + Math.sin(theta) * (0.18 + Math.random() * 0.35) - 0.14,
          size: isStar ? 2.6 + Math.random() * 4.6 : 1.0 + Math.random() * 1.2,
          age: 0,
          life: 0.9 + Math.random() * 0.65,
          kind: isStar ? 'star' : 'dust',
          angle: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 1.1,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const spawnSkyClickSparkles = (cx: number, cy: number) => {
      const count = 16 + Math.floor(Math.random() * 7);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
        const speed = 0.5 + Math.random() * 0.65;
        const isStar = i % 2 === 0;
        pushSparkle({
          x: cx + Math.cos(angle) * (4 + Math.random() * 11),
          y: cy + Math.sin(angle) * (4 + Math.random() * 11),
          vx: Math.cos(angle) * speed + 0.2,
          vy: Math.sin(angle) * speed - 0.15,
          size: isStar ? 3.0 + Math.random() * 4.2 : 1.05 + Math.random() * 1.15,
          age: 0,
          life: 0.95 + Math.random() * 0.58,
          kind: isStar ? 'star' : 'dust',
          angle: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 1.25,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const spawnLakeWakeSpray = (
      cx: number,
      cy: number,
      moveDx: number,
      moveDy: number,
      count: number,
      isClick = false
    ) => {
      const dist = Math.hypot(moveDx, moveDy);
      const ux = dist >= 1 ? moveDx / dist : 1;
      const uy = dist >= 1 ? moveDy / dist : 0;
      const nx = -uy;
      const ny = ux;

      for (let i = 0; i < count; i++) {
        const color = WAKE_PARTICLE_COLORS[Math.floor(Math.random() * WAKE_PARTICLE_COLORS.length)];
        const shape: WakeSpray['shape'] = Math.random() < 0.75 ? 'dot' : 'grain';
        let vx: number;
        let vy: number;
        if (isClick) {
          const theta = (i / Math.max(count, 1)) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
          const speed = 0.8 + Math.random() * 2.1;
          vx = Math.cos(theta) * speed;
          vy = -(2.8 + Math.random() * 3.2);
        } else {
          const side = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 1.15);
          vx =
            ux * (0.25 + Math.random() * 0.45) +
            nx * side * 1.35 +
            (Math.random() - 0.5) * 0.65;
          vy = -(2.4 + Math.random() * 3.0) + ny * 0.15;
        }
        pushWakeSpray({
          x: cx + (Math.random() - 0.5) * 6,
          y: cy + (Math.random() - 0.5) * 4,
          vx,
          vy,
          floorY: cy + 8 + Math.random() * 18,
          radius: 1.0 + Math.random() * 1.45,
          age: 0,
          life: 0.52 + Math.random() * 0.34,
          color,
          shape,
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
      paintOnceIfIdle();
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
        lastWakeX = e.clientX;
        lastWakeY = e.clientY;
        lastWakeTs = now;
        lastSparkleX = e.clientX;
        lastSparkleY = e.clientY;
        lastSparkleTs = now;
        lastSprayX = e.clientX;
        lastSprayY = e.clientY;
        lastSprayTs = now;
        return;
      }

      const moveDx = e.clientX - prevMoveX;
      const moveDy = e.clientY - prevMoveY;
      const moveDist = Math.hypot(moveDx, moveDy);
      prevMoveX = e.clientX;
      prevMoveY = e.clientY;

      const horizonY = getHorizonPxY();
      const inLake = e.clientY >= horizonY - 4;

      if (inLake) {
        // Lake Zone: feed WebGL Anime Kelvin Boat Wake nodes & sparse ballistic blue water spray
        if (!wasInLake) {
          // Pointer just entered lake surface from sky or outside viewport: start a fresh wake stroke
          pushWakeNode(e.clientX, e.clientY);
          lastWakeX = e.clientX;
          lastWakeY = e.clientY;
          lastWakeTs = now;
          wasInLake = true;
        } else {
          const distFromWake = Math.hypot(e.clientX - lastWakeX, e.clientY - lastWakeY);
          if (distFromWake >= 10 && now - lastWakeTs >= 12) {
            pushWakeNode(e.clientX, e.clientY);
            lastWakeX = e.clientX;
            lastWakeY = e.clientY;
            lastWakeTs = now;
          }
        }
        const distFromSpray = Math.hypot(e.clientX - lastSprayX, e.clientY - lastSprayY);
        if (distFromSpray >= 6 && now - lastSprayTs >= 10 && moveDist >= 3) {
          const count = moveDist > 22 ? 5 : moveDist > 10 ? 3 : 2;
          spawnLakeWakeSpray(e.clientX, e.clientY, moveDx, moveDy, count);
          lastSprayX = e.clientX;
          lastSprayY = e.clientY;
          lastSprayTs = now;
        }
      } else {
        // Explicitly insert a break sentinel when pointer leaves lake into sky so quick circular arcs never bridge across the dry sky gap
        pushWakeBreak();
      }

      if (e.clientY < horizonY) {
        // Sky Zone: denser anime 4-point needle sparkles (✦) & fine stardust (zero lines/wires)
        const distFromSparkle = Math.hypot(e.clientX - lastSparkleX, e.clientY - lastSparkleY);
        if (distFromSparkle >= nextSparkleDist && now - lastSparkleTs >= nextSparkleInterval) {
          spawnSkyMoveSparkles(e.clientX, e.clientY, moveDx, moveDy, moveDist > 16 ? 3 : 2);
          lastSparkleX = e.clientX;
          lastSparkleY = e.clientY;
          lastSparkleTs = now;
          nextSparkleDist = 5 + Math.random() * 5;
          nextSparkleInterval = 10 + Math.random() * 8;
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const now = performance.now();
      pointerPxX = e.clientX;
      pointerPxY = e.clientY;
      prevMoveX = e.clientX;
      prevMoveY = e.clientY;
      targetNormX = e.clientX / Math.max(width, 1);
      targetNormY = 1.0 - e.clientY / Math.max(height, 1);
      pointerActive = 1.0;

      if (prefersReducedMotion) return;
      const horizonY = getHorizonPxY();

      if (e.clientY >= horizonY - 4) {
        wasInLake = true;
        registerClickRipple(e.clientX, e.clientY);
        pushWakeNode(e.clientX, e.clientY);
        spawnLakeWakeSpray(e.clientX, e.clientY, 0, 0, 14, true);
        lastWakeX = e.clientX;
        lastWakeY = e.clientY;
        lastWakeTs = now;
        lastSprayX = e.clientX;
        lastSprayY = e.clientY;
        lastSprayTs = now;
      } else {
        pushWakeBreak();
        spawnSkyClickSparkles(e.clientX, e.clientY);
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

      // 3. Sky Zone Interactive Sparkles (pure crisp 4-point needle stars ✦ & fine stardust; zero wind lines)
      if (skySparkles.length > 0) {
        const dtSec = (dtFactor * 16.667) / 1000;
        for (let i = skySparkles.length - 1; i >= 0; i--) {
          const s = skySparkles[i];
          s.age += dtSec;
          if (s.age >= s.life) {
            skySparkles.splice(i, 1);
            continue;
          }

          s.vx = s.vx * Math.pow(0.96, dtFactor) + (0.36 - s.vx) * 0.03 * dtFactor;
          s.vy = s.vy * Math.pow(0.96, dtFactor) + (-0.22 - s.vy) * 0.03 * dtFactor;
          s.x += s.vx * dtFactor;
          s.y += s.vy * dtFactor;
          s.angle += s.spin * dtSec;

          const prog = s.age / s.life;
          const fadeIn = Math.min(1, 0.25 + prog * 12);
          const fadeOut = Math.pow(1 - prog, 1.2);
          const twinkle = 0.68 + 0.32 * Math.sin(t * 7.2 + s.twinklePhase);
          const alpha = fadeIn * fadeOut * twinkle;
          if (alpha <= 0.01) continue;

          fgCtx.save();
          fgCtx.globalAlpha = alpha;

          if (s.kind === 'star') {
            const outerR = s.size * (1 - prog * 0.22);
            const innerR = outerR * 0.16;
            fgCtx.translate(s.x, s.y);
            fgCtx.rotate(s.angle);
            fgCtx.fillStyle = '#FFFFFF';
            fgCtx.shadowColor = 'rgba(14, 165, 233, 0.62)';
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
            const grad = fgCtx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 1.75);
            grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
            grad.addColorStop(0.55, 'rgba(125, 211, 252, 0.65)');
            grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            fgCtx.fillStyle = grad;
            fgCtx.beginPath();
            fgCtx.arc(s.x, s.y, r * 1.75, 0, Math.PI * 2);
            fgCtx.fill();
          }

          fgCtx.restore();
        }
      }

      // 4. Lake Zone Gravity-Falling Solid Blue Water Micro-Particles (zero hollow bubbles; theme-invariant)
      if (wakeSprays.length > 0) {
        const dtSec = (dtFactor * 16.667) / 1000;
        for (let i = wakeSprays.length - 1; i >= 0; i--) {
          const s = wakeSprays[i];
          s.age += dtSec;
          s.vy += 0.19 * dtFactor;
          s.vx *= Math.pow(0.988, dtFactor);
          s.x += s.vx * dtFactor;
          s.y += s.vy * dtFactor;

          if (s.age >= s.life || (s.vy > 0 && s.y >= s.floorY)) {
            wakeSprays.splice(i, 1);
            continue;
          }

          const prog = s.age / s.life;
          const landFade = s.vy > 0 ? Math.max(0, Math.min(1, (s.floorY - s.y) / 8)) : 1;
          const alpha = Math.min(1, 0.5 + prog * 12) * Math.pow(1 - prog, 1.2) * landFade * 0.9;
          if (alpha <= 0.01) continue;

          const r = s.radius * (1 - prog * 0.32);
          const ang = Math.atan2(s.vy, s.vx);

          fgCtx.save();
          fgCtx.globalAlpha = alpha;
          fgCtx.fillStyle = s.color;
          fgCtx.translate(s.x, s.y);
          fgCtx.rotate(ang);
          fgCtx.beginPath();

          if (s.shape === 'dot') {
            const speed = Math.hypot(s.vx, s.vy);
            const rx = r * Math.min(1.28, 1 + speed * 0.05);
            const ry = r * Math.max(0.84, 1 - speed * 0.025);
            fgCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          } else {
            fgCtx.moveTo(r * 1.25, 0);
            fgCtx.lineTo(0, r * 0.72);
            fgCtx.lineTo(-r * 1.25, 0);
            fgCtx.lineTo(0, -r * 0.72);
            fgCtx.closePath();
          }

          fgCtx.fill();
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

      if (gl && program && textureUploaded && !contextLost) {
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

    // Reduced-motion mode renders on demand instead of looping, so anything that clears the
    // canvas (resize, rotation, mobile URL bar, context restore) must repaint explicitly.
    let pendingPaint = 0;
    function paintOnceIfIdle() {
      if (!prefersReducedMotion || disposed || pendingPaint) return;
      pendingPaint = requestAnimationFrame((now) => {
        pendingPaint = 0;
        renderFrame(now);
      });
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      textureUploaded = false;
      program = null;
      cancelAnimationFrame(rafId);
      setTexReady(false);
    };

    const onContextRestored = () => {
      contextLost = false;
      if (!initGl()) {
        setGlUnsupported(true);
        return;
      }
      prevNow = performance.now();
      if (!prefersReducedMotion && !document.hidden) {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const onVisibility = () => {
      if (document.hidden || prefersReducedMotion) {
        if (document.hidden) pushWakeBreak();
        cancelAnimationFrame(rafId);
      } else {
        prevNow = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const onPointerExit = () => {
      pushWakeBreak();
    };

    resize();
    if (!initGl()) {
      setGlUnsupported(true);
    }
    requestPaintRef.current = paintOnceIfIdle;
    glCanvas.addEventListener('webglcontextlost', onContextLost);
    glCanvas.addEventListener('webglcontextrestored', onContextRestored);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('blur', onPointerExit);
    document.documentElement.addEventListener('mouseleave', onPointerExit);
    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      requestPaintRef.current = null;
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(pendingPaint);
      glCanvas.removeEventListener('webglcontextlost', onContextLost);
      glCanvas.removeEventListener('webglcontextrestored', onContextRestored);
      if (bgImage) bgImage.onload = null;
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('blur', onPointerExit);
      document.documentElement.removeEventListener('mouseleave', onPointerExit);
      document.removeEventListener('visibilitychange', onVisibility);
      if (gl && !contextLost) {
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
        className="pointer-events-none fixed inset-0 z-[5] h-full w-full"
      />
    </>
  );
}
