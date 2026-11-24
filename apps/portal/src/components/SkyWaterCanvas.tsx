import { useEffect, useRef, useState } from 'react';

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Four-layer Makoto Shinkai daylight clear sky + backlit cumulus + Tyndall shafts + water mirror horizon + 6 multi-ripples
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;

  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_pointer;
  uniform float u_pointer_active;
  uniform vec3 u_ripples[6];

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 2.03;
      amp *= 0.5;
    }
    return v;
  }

  float causticPattern(vec2 p, float t) {
    float c1 = sin(p.x * 1.15 + t * 0.85 + cos(p.y * 1.35 - t * 0.65));
    float c2 = cos(p.y * 1.45 - t * 0.72 + sin(p.x * 1.05 + t * 0.6));
    float wave = abs(c1 + c2);
    return pow(clamp(1.0 - wave * 0.45, 0.0, 1.0), 3.6);
  }

  vec3 sampleSkyDome(vec2 skyUv, float aspect, vec2 parallax, float t) {
    vec2 p = skyUv + parallax * 0.025;
    vec3 zenith = vec3(0.106, 0.518, 0.910);   // #1B84E8
    vec3 midSky = vec3(0.400, 0.722, 0.980);   // #66B8FA
    vec3 horizon = vec3(0.961, 0.984, 1.000);  // #F5FBFF
    vec3 sunWhite = vec3(1.000, 0.992, 0.965);
    vec3 cloudShadow = vec3(0.765, 0.882, 0.988);

    float h = clamp((p.y - 0.30) / 0.70, 0.0, 1.0);
    vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.48, h));
    sky = mix(sky, zenith, smoothstep(0.38, 1.0, h));

    // Upper-right radiant sun bloom
    vec2 sunPos = vec2(0.82 * aspect, 0.86) + parallax * 0.04;
    vec2 scaled = vec2(p.x * aspect, p.y);
    float sunDist = distance(scaled, sunPos);
    float sunCore = exp(-sunDist * 7.5);
    float sunHalo = exp(-sunDist * 1.9);
    sky = mix(sky, sunWhite, clamp(sunHalo * 0.42 + sunCore * 0.65, 0.0, 0.92));

    // Volumetric billowing cumulus cloud silhouettes with silver-gold backlit rims
    vec2 cloudCoord1 = vec2(p.x * aspect * 1.25 + t * 0.012, (p.y - 0.30) * 2.1);
    float billow1 = fbm(cloudCoord1) * smoothstep(0.28, 0.45, p.y) * smoothstep(0.88, 0.44, p.y);
    float cloudBody = smoothstep(0.36, 0.58, billow1);
    float cloudRim = smoothstep(0.33, 0.44, billow1) * (1.0 - smoothstep(0.44, 0.58, billow1));

    vec2 cloudCoord2 = vec2(p.x * aspect * 2.1 - t * 0.008 + 4.2, (p.y - 0.36) * 2.8);
    float billow2 = fbm(cloudCoord2) * smoothstep(0.34, 0.55, p.y) * smoothstep(0.96, 0.62, p.y);
    float highWisp = smoothstep(0.48, 0.76, billow2) * 0.55;

    vec3 cloudColor = mix(cloudShadow, sunWhite, smoothstep(0.34, 0.66, p.y) * 0.75 + 0.25);
    sky = mix(sky, cloudColor, clamp(cloudBody * 0.82 + highWisp, 0.0, 0.92));
    sky += vec3(1.0, 0.97, 0.88) * cloudRim * 0.36;

    // Soft diagonal Tyndall sunlight shafts radiating from upper-right
    vec2 fromSun = scaled - sunPos;
    float angle = atan(fromSun.y, fromSun.x);
    float rays = pow(max(0.0, sin(angle * 7.0 + t * 0.16) * 0.5 + 0.5), 3.0);
    float rayMask = exp(-sunDist * 0.95) * smoothstep(0.28, 0.88, p.y);
    sky += vec3(1.0, 0.985, 0.94) * rays * rayMask * 0.18;

    return clamp(sky, 0.0, 1.0);
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 scaled = vec2(uv.x * aspect, uv.y);
    vec2 pointerScaled = vec2(u_pointer.x * aspect, u_pointer.y);
    vec2 parallax = u_pointer - vec2(0.5);

    // Combine continuous pointer wake + 6 expanding click ripple rings
    vec2 totalOffset = vec2(0.0);
    float totalCrest = 0.0;

    float pDist = distance(scaled, pointerScaled);
    float pWave = sin(pDist * 30.0 - u_time * 5.2) * exp(-pDist * 4.2) * u_pointer_active;
    vec2 pDir = pDist > 0.0001 ? (scaled - pointerScaled) / pDist : vec2(0.0);
    totalOffset += pDir * pWave * 0.011;
    totalCrest += abs(pWave) * 0.75;

    for (int i = 0; i < 6; i++) {
      vec3 r = u_ripples[i];
      if (r.z > 0.0) {
        float age = u_time - r.z;
        if (age >= 0.0 && age < 3.4) {
          vec2 rPos = vec2(r.x * aspect, r.y);
          float d = distance(scaled, rPos);
          float radius = age * 0.42;
          float band = exp(-pow((d - radius) * 11.5, 2.0));
          float ring = sin((d - radius) * 52.0) * band * exp(-age * 0.82);
          vec2 dir = d > 0.0001 ? (scaled - rPos) / d : vec2(0.0);
          totalOffset += dir * ring * 0.022;
          totalCrest += abs(ring) * 1.45;
        }
      }
    }

    float horizonY = 0.30;
    vec2 distUv = uv + totalOffset;

    vec3 colorR;
    vec3 colorG;
    vec3 colorB;

    if (distUv.y >= horizonY) {
      // Sky dome with subtle prismatic dispersion along active ripple crests
      colorR = sampleSkyDome(uv + totalOffset * 1.28, aspect, parallax, u_time);
      colorG = sampleSkyDome(uv + totalOffset * 1.00, aspect, parallax, u_time);
      colorB = sampleSkyDome(uv + totalOffset * 0.74, aspect, parallax, u_time);
    } else {
      // Water Mirror layer (uv.y < 0.30): reflect sky & clouds with perspective wave distortion
      float depth = clamp((horizonY - distUv.y) / horizonY, 0.0, 1.0);
      float persp = 1.0 / (0.18 + depth * 1.35);
      float waveX = sin(distUv.y * 95.0 - u_time * 2.6 + distUv.x * 16.0) * 0.007 * (0.35 + depth);
      float waveY = cos(distUv.x * 26.0 + u_time * 2.1 + persp * 1.2) * 0.011 * (0.25 + depth);

      vec2 reflBase = vec2(distUv.x + waveX, horizonY + (horizonY - distUv.y) * 1.45 + waveY);
      colorR = sampleSkyDome(reflBase + totalOffset * 1.4, aspect, parallax, u_time);
      colorG = sampleSkyDome(reflBase + totalOffset * 1.0, aspect, parallax, u_time);
      colorB = sampleSkyDome(reflBase + totalOffset * 0.65, aspect, parallax, u_time);

      // Clear shallow-aqua tint & shimmering daylight caustics
      vec3 aquaTint = vec3(0.84, 0.945, 1.0);
      float caustics = causticPattern(vec2(distUv.x * aspect * 3.8, persp * 2.4), u_time * 0.9);
      float sunGlintPath = exp(-pow((distUv.x - 0.78) * 3.4, 2.0)) * (0.35 + 0.65 * sin(persp * 6.0 - u_time * 3.2) * 0.5 + 0.5);

      vec3 waterBase = vec3(colorR.r, colorG.g, colorB.b) * aquaTint;
      waterBase += vec3(0.95, 0.99, 1.0) * caustics * (0.24 + depth * 0.16);
      waterBase += vec3(1.0, 0.985, 0.92) * sunGlintPath * 0.14;
      colorR = waterBase;
      colorG = waterBase;
      colorB = waterBase;
    }

    vec3 finalColor = vec3(colorR.r, colorG.g, colorB.b);

    // Crisp luminous water-mirror horizon shimmer line
    float horizonGlow = exp(-abs(distUv.y - horizonY) * 110.0);
    finalColor = mix(finalColor, vec3(1.0, 0.996, 0.98), horizonGlow * 0.72);

    // Ice-cyan / sun-gold glass prism highlight on ripple crests
    float crestClamped = clamp(totalCrest, 0.0, 1.0);
    vec3 prismGlint = mix(
      vec3(0.75, 0.94, 1.0),
      vec3(1.0, 0.95, 0.80),
      0.5 + 0.5 * sin(uv.x * 18.0 + u_time * 2.0)
    );
    finalColor = mix(finalColor, clamp(finalColor + prismGlint * 0.24, 0.0, 1.0), crestClamped * 0.65);

    gl_FragColor = vec4(clamp(finalColor, 0.0, 1.0), 1.0);
  }
`;

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  diamond: boolean;
}

export function SkyWaterCanvas() {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dustCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallbackCss, setFallbackCss] = useState(false);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const dustCanvas = dustCanvasRef.current;
    if (!glCanvas || !dustCanvas) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = glCanvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      powerPreference: 'low-power',
    });

    if (!gl) {
      setFallbackCss(true);
      return;
    }

    const compileShader = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setFallbackCss(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setFallbackCss(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFallbackCss(true);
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

    const uTime = gl.getUniformLocation(program, 'u_time');
    const uRes = gl.getUniformLocation(program, 'u_resolution');
    const uPointer = gl.getUniformLocation(program, 'u_pointer');
    const uPointerActive = gl.getUniformLocation(program, 'u_pointer_active');
    const uRipples = gl.getUniformLocation(program, 'u_ripples');

    // Ring buffer of up to 6 active click ripples: [x, y, startTime]
    const ripples = new Float32Array(18);
    let rippleIdx = 0;

    let targetX = 0.5;
    let targetY = 0.45;
    let currentX = 0.5;
    let currentY = 0.45;
    let pointerActive = 0.0;
    const startTs = performance.now();
    let rafId = 0;

    const pushRipple = (nx: number, ny: number) => {
      const elapsed = (performance.now() - startTs) / 1000;
      const base = rippleIdx * 3;
      ripples[base] = nx;
      ripples[base + 1] = ny;
      ripples[base + 2] = Math.max(0.01, elapsed);
      rippleIdx = (rippleIdx + 1) % 6;
    };

    // Sunlit bokeh & diamond prism dust particles
    const dustCtx = dustCanvas.getContext('2d');
    const motes: DustMote[] = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00025,
      vy: -0.00022 - Math.random() * 0.00035,
      size: 1.6 + Math.random() * 3.6,
      alpha: 0.25 + Math.random() * 0.48,
      phase: Math.random() * Math.PI * 2,
      diamond: i % 4 === 0,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      if (glCanvas.width !== w || glCanvas.height !== h) {
        glCanvas.width = w;
        glCanvas.height = h;
      }
      if (dustCanvas.width !== w || dustCanvas.height !== h) {
        dustCanvas.width = w;
        dustCanvas.height = h;
      }
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    };

    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX / Math.max(window.innerWidth, 1);
      targetY = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
      pointerActive = 1.0;
    };

    const onPointerDown = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(window.innerWidth, 1);
      const ny = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
      targetX = nx;
      targetY = ny;
      pointerActive = 1.0;
      pushRipple(nx, ny);
    };

    const welcomeTimer = window.setTimeout(() => {
      if (!prefersReducedMotion) {
        pushRipple(0.5, 0.26);
      }
    }, 650);

    const drawDust = (elapsed: number) => {
      if (!dustCtx || prefersReducedMotion) return;
      const w = dustCanvas.width;
      const h = dustCanvas.height;
      dustCtx.clearRect(0, 0, w, h);

      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -0.04) m.y = 1.04;
        if (m.x < -0.04) m.x = 1.04;
        if (m.x > 1.04) m.x = -0.04;

        // Gentle pointer drift avoidance
        const px = m.x * w;
        const py = m.y * h;
        const mx = currentX * w;
        const my = (1.0 - currentY) * h;
        const dx = px - mx;
        const dy = py - my;
        const d2 = dx * dx + dy * dy;
        let offsetX = 0;
        let offsetY = 0;
        if (d2 > 1 && d2 < 22000) {
          const factor = (1 - Math.sqrt(d2) / 148) * 14;
          offsetX = (dx / Math.sqrt(d2)) * factor;
          offsetY = (dy / Math.sqrt(d2)) * factor;
        }

        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 1.4 + m.phase);
        const alpha = m.alpha * twinkle;
        const rx = px + offsetX;
        const ry = py + offsetY;

        dustCtx.save();
        dustCtx.globalAlpha = alpha;
        if (m.diamond) {
          dustCtx.translate(rx, ry);
          dustCtx.rotate(elapsed * 0.25 + m.phase);
          dustCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          dustCtx.beginPath();
          dustCtx.moveTo(0, -m.size * 1.6);
          dustCtx.lineTo(m.size * 1.05, 0);
          dustCtx.lineTo(0, m.size * 1.6);
          dustCtx.lineTo(-m.size * 1.05, 0);
          dustCtx.closePath();
          dustCtx.fill();
        } else {
          const grad = dustCtx.createRadialGradient(rx, ry, 0, rx, ry, m.size * 2.2);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
          grad.addColorStop(0.55, 'rgba(224, 242, 254, 0.45)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          dustCtx.fillStyle = grad;
          dustCtx.beginPath();
          dustCtx.arc(rx, ry, m.size * 2.2, 0, Math.PI * 2);
          dustCtx.fill();
        }
        dustCtx.restore();
      }
    };

    const renderFrame = (now: number) => {
      const elapsed = prefersReducedMotion ? 1.2 : (now - startTs) / 1000;
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      pointerActive *= 0.985;

      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uRes, glCanvas.width, glCanvas.height);
      gl.uniform2f(uPointer, currentX, currentY);
      gl.uniform1f(uPointerActive, pointerActive);
      gl.uniform3fv(uRipples, ripples);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      drawDust(elapsed);

      if (!prefersReducedMotion && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
      } else if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      window.clearTimeout(welcomeTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  if (fallbackCss) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(circle at 82% 14%, rgba(255,253,245,0.95) 0%, rgba(255,255,255,0) 38%), linear-gradient(180deg, #1E88E5 0%, #64B5F6 36%, #E3F2FD 69%, #90CAF9 71%, #F0F9FF 100%)',
        }}
      />
    );
  }

  return (
    <>
      <canvas
        ref={glCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-20 h-full w-full"
      />
      <canvas
        ref={dustCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
      />
    </>
  );
}
