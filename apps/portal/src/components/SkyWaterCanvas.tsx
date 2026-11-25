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

    float waterZoneWeight = mix(1.0, 0.25, smoothstep(0.32, 0.58, uv.y));
    float pDist = distance(scaled, pointerScaled);
    float pWave = sin(pDist * 28.0 - u_time * 5.8) * exp(-pDist * 6.5) * u_pointer_active * waterZoneWeight;
    vec2 pDir = pDist > 0.0001 ? (scaled - pointerScaled) / pDist : vec2(0.0);
    refractOffset += pDir * pWave * 0.0055;
    crestIntensity += abs(pWave) * 0.28;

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
          refractOffset += dir * ring * 0.011;
          crestIntensity += abs(ring) * 0.72;
        }
      }
    }

    // 2. Full-frame Water Mirror Lake Zone (bottom ~39.5% — calm perspective micro-ripples)
    float horizonY = 0.395;
    vec2 waterDistort = vec2(0.0);
    float waterShimmer = 0.0;

    if (uv.y < horizonY) {
      float depth = clamp((horizonY - uv.y) / horizonY, 0.0, 1.0);
      float fadeFromHorizon = smoothstep(0.0, 0.09, depth);
      float zDist = 1.0 / (0.08 + depth * 1.45);

      float r1 = sin(zDist * 26.0 - u_time * 1.45 + sin(uv.x * 9.0 + u_time * 0.45) * 0.8);
      float r2 = sin(zDist * 48.0 + u_time * 1.15 - uv.x * 4.5);
      float r3 = cos(zDist * 74.0 - u_time * 1.9 + uv.x * 7.0);
      float rippleWave = r1 * 0.50 + r2 * 0.32 + r3 * 0.18;

      float amp = fadeFromHorizon * (0.00055 + depth * 0.00145);
      waterDistort.x = rippleWave * amp * 1.05;
      waterDistort.y = (r1 * 0.45 + r3 * 0.55) * amp * 0.42;

      float sunCol = exp(-pow((uv.x - 0.62) * 2.1, 2.0));
      float microCrest = pow(max(0.0, r2 * r3), 6.0);
      float sparkleMod = 0.55 + 0.45 * sin(uv.x * 19.0 + u_time * 1.3 + r1 * 1.2);
      waterShimmer = microCrest * sparkleMod * fadeFromHorizon * (0.045 + 0.085 * sunCol) * (0.35 + 0.65 * depth);
    }

    // Zero RGB separation when calm, slight prismatic glint only on active ripple crests
    float dispScale = 0.24 * clamp(crestIntensity, 0.0, 1.0);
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

    color += vec3(0.95, 0.99, 1.0) * waterShimmer;
    float horizonLine = exp(-abs(uv.y - horizonY) * 115.0);
    color = mix(color, vec3(1.0, 0.996, 0.985), horizonLine * (0.18 + 0.08 * sin(u_time * 1.8)));

    // 3. Time-of-Day Luminous Color Grading (Morning / Clear Sky / Sunset)
    float wMorning = u_themeWeights.x;
    float wSunset = u_themeWeights.z;

    if (wMorning > 0.005) {
      float mHorizon = exp(-abs(uv.y - horizonY) * 4.5);
      vec3 morningColor = mix(color * vec3(0.96, 1.04, 1.06) + vec3(0.03, 0.06, 0.07), vec3(0.95, 0.98, 0.97), mHorizon * 0.28);
      morningColor += vec3(0.08, 0.05, 0.01) * exp(-abs(uv.y - horizonY) * 9.0);
      color = mix(color, clamp(morningColor, 0.0, 1.0), wMorning * 0.82);
    }

    if (wSunset > 0.005) {
      float sHorizon = exp(-abs(uv.y - horizonY) * 3.8);
      float sZenith = smoothstep(0.45, 0.98, uv.y);
      vec3 sunsetTint = color * vec3(1.08, 0.93, 0.87);
      sunsetTint = mix(sunsetTint, vec3(1.0, 0.72, 0.50), sHorizon * 0.42);
      sunsetTint = mix(sunsetTint, sunsetTint * vec3(0.86, 0.88, 1.08), sZenith * 0.34);
      sunsetTint += vec3(1.0, 0.76, 0.46) * waterShimmer * 1.15;
      color = mix(color, clamp(sunsetTint, 0.0, 1.0), wSunset * 0.88);
    }

    float crest = clamp(crestIntensity, 0.0, 1.0);
    color = mix(color, clamp(color + vec3(0.18, 0.26, 0.32), 0.0, 1.0), crest * 0.35);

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

interface SplashBead {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  born: number;
  lifeMs: number;
  tone: 'bead-sky' | 'bead-white' | 'star';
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
    const splashBeads: SplashBead[] = [];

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
    let lastPxX = -9999;
    let lastPxY = -9999;
    let lastSampleTs = 0;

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

    const pickTone = (): SplashBead['tone'] => {
      const r = Math.random();
      if (r < 0.5) return 'bead-sky';
      if (r < 0.84) return 'bead-white';
      return 'star';
    };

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

      // 14 crisp crystal sky-blue & pure-white water-splash droplets on click
      const count = 14;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.36;
        const speed = 1.3 + Math.random() * 2.1;
        splashBeads.push({
          x: px + (Math.random() - 0.5) * 4,
          y: py + (Math.random() - 0.5) * 4,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (0.85 + Math.random() * 1.15),
          size: 1.5 + Math.random() * 2.3,
          born: now,
          lifeMs: 380 + Math.random() * 240,
          tone: i % 4 === 0 ? 'star' : i % 2 === 0 ? 'bead-sky' : 'bead-white',
        });
      }
      if (splashBeads.length > 140) splashBeads.splice(0, splashBeads.length - 140);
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

      if (dist >= 3 && now - lastSampleTs >= 12) {
        if (!prefersReducedMotion) {
          // 2-4 crisp water beads scattering outward with subtle parabolic gravity
          const count = dist > 20 ? 4 : dist > 9 ? 3 : 2;
          const moveAngle = Math.atan2(dy, dx);
          for (let i = 0; i < count; i++) {
            const outwardAngle = Math.random() * Math.PI * 2;
            const blendAngle = i === 0 ? moveAngle + (Math.random() - 0.5) * 1.1 : outwardAngle;
            const speed = 0.8 + Math.random() * (dist > 18 ? 2.1 : 1.45);
            splashBeads.push({
              x: e.clientX + (Math.random() - 0.5) * 8,
              y: e.clientY + (Math.random() - 0.5) * 8,
              vx: Math.cos(blendAngle) * speed + Math.max(-1.4, Math.min(1.4, dx * 0.04)),
              vy: Math.sin(blendAngle) * speed - (0.65 + Math.random() * 0.95),
              size: 1.3 + Math.random() * 2.4,
              born: now,
              lifeMs: 340 + Math.random() * 260,
              tone: pickTone(),
            });
          }
          if (splashBeads.length > 140) splashBeads.splice(0, splashBeads.length - 140);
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

      // 3. Crisp Crystal Water-Splash Beads & Stars (ZERO blurry fog ribbon)
      const dragX = Math.pow(0.94, dtFactor);
      const dragY = Math.pow(0.96, dtFactor);
      for (let i = splashBeads.length - 1; i >= 0; i--) {
        const d = splashBeads[i];
        const ageMs = now - d.born;
        if (ageMs >= d.lifeMs) {
          splashBeads.splice(i, 1);
          continue;
        }
        const progress = ageMs / d.lifeMs;
        const fade = Math.pow(1 - progress, 1.35);
        d.x += d.vx * dtFactor;
        d.y += d.vy * dtFactor;
        d.vx *= dragX;
        d.vy = d.vy * dragY + 0.13 * dtFactor;

        fgCtx.save();
        fgCtx.globalAlpha = fade * 0.95;

        if (d.tone === 'star') {
          fgCtx.translate(d.x, d.y);
          fgCtx.rotate(progress * 1.8);
          const arm = d.size * (1.25 - progress * 0.3);
          fgCtx.fillStyle = '#FFFFFF';
          fgCtx.shadowColor = 'rgba(14, 165, 233, 0.8)';
          fgCtx.shadowBlur = 4;
          fgCtx.beginPath();
          fgCtx.moveTo(0, -arm * 1.45);
          fgCtx.lineTo(arm * 0.42, -arm * 0.42);
          fgCtx.lineTo(arm * 1.45, 0);
          fgCtx.lineTo(arm * 0.42, arm * 0.42);
          fgCtx.lineTo(0, arm * 1.45);
          fgCtx.lineTo(-arm * 0.42, arm * 0.42);
          fgCtx.lineTo(-arm * 1.45, 0);
          fgCtx.lineTo(-arm * 0.42, -arm * 0.42);
          fgCtx.closePath();
          fgCtx.fill();
        } else if (d.tone === 'bead-sky') {
          const r = d.size * (1.0 - progress * 0.25);
          fgCtx.fillStyle = '#38BDF8';
          fgCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          fgCtx.lineWidth = 0.8;
          fgCtx.beginPath();
          fgCtx.arc(d.x, d.y, r, 0, Math.PI * 2);
          fgCtx.fill();
          fgCtx.stroke();

          // Tiny crisp white specular highlight dot
          fgCtx.fillStyle = '#FFFFFF';
          fgCtx.beginPath();
          fgCtx.arc(d.x - r * 0.3, d.y - r * 0.3, Math.max(0.55, r * 0.28), 0, Math.PI * 2);
          fgCtx.fill();
        } else {
          const r = d.size * (0.95 - progress * 0.25);
          fgCtx.fillStyle = '#FFFFFF';
          fgCtx.strokeStyle = 'rgba(14, 165, 233, 0.45)';
          fgCtx.lineWidth = 0.9;
          fgCtx.beginPath();
          fgCtx.arc(d.x, d.y, r, 0, Math.PI * 2);
          fgCtx.fill();
          fgCtx.stroke();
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
