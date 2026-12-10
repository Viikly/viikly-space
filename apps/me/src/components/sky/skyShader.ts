/**
 * 晴空线天空着色器（WebGL1）。
 *
 * 层次（由底向上）：
 *   1. 插画底图 A/B 交叉淡化 + flowmap 云层呼吸流动
 *   2. 分时段调色（白平衡、饱和度、阴影染色）+ 云影光斑缓慢掠过
 *   3. 程序化高空卷云丝，随风漂移
 *   4. 丁达尔光束（对插画高光做径向采样）
 *   5. 夜间：星点闪烁 + 流星（头部辉光 + 渐细拖尾 + 余迹）
 *   6. 点击：天空折射涟漪（色散）+ 光芒十字 + 碎光粒子
 *   7. 太阳雨雨丝、轻微暗角与胶片颗粒
 */

export const SKY_VERTEX = /* glsl */ `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const MAX_METEORS = 3;
export const MAX_CLICKS = 4;

export const SKY_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 v_uv;

uniform sampler2D u_texA;
uniform sampler2D u_texB;
uniform vec2 u_sizeA;
uniform vec2 u_sizeB;
uniform float u_coverA;
uniform float u_coverB;
uniform float u_mix;

uniform vec3 u_mulA;
uniform vec3 u_addA;
uniform vec3 u_shadowA;
uniform float u_satA;
uniform vec3 u_mulB;
uniform vec3 u_addB;
uniform vec3 u_shadowB;
uniform float u_satB;

uniform vec3 u_hazeA;
uniform vec3 u_hazeB;

uniform float u_time;
uniform vec2 u_res;
uniform vec2 u_pointer;
uniform float u_scroll;
uniform vec2 u_light;
uniform vec3 u_lightColor;
uniform float u_rays;
uniform float u_night;
uniform float u_rain;
uniform float u_motion;

uniform vec4 u_meteors[${MAX_METEORS}];
uniform vec4 u_clicks[${MAX_CLICKS}];

// ---------- noise ----------
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = r * p * 2.03 + 17.1;
    a *= 0.5;
  }
  return v;
}

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// 屏幕像素 -> 插画 UV（顶部锚定，宽度铺满，至少覆盖 cover 比例的高度）
vec2 plateUv(vec2 px, vec2 size, float cover, vec2 drift) {
  float aspect = size.x / max(size.y, 1.0);
  float dispW = max(u_res.x, u_res.y * cover * aspect) * 1.06;
  float dispH = dispW / aspect;
  vec2 offset = vec2((u_res.x - dispW) * 0.5, -dispH * 0.03);
  offset += drift * vec2(dispW, dispH);
  return (px - offset) / vec2(dispW, dispH);
}

vec2 plateToPx(vec2 uv, vec2 size, float cover, vec2 drift) {
  float aspect = size.x / max(size.y, 1.0);
  float dispW = max(u_res.x, u_res.y * cover * aspect) * 1.06;
  float dispH = dispW / aspect;
  vec2 offset = vec2((u_res.x - dispW) * 0.5, -dispH * 0.03);
  offset += drift * vec2(dispW, dispH);
  return uv * vec2(dispW, dispH) + offset;
}

vec3 grade(vec3 c, vec3 mul, vec3 add, vec3 shadow, float sat) {
  float l = luma(c);
  c = mix(vec3(l), c, sat);
  // 分离染色：暗部偏向 shadow 色
  c = mix(c, c * shadow * 1.6, (1.0 - smoothstep(0.35, 0.85, l)) * 0.35);
  return clamp(c * mul + add, 0.0, 1.0);
}

// 带 flowmap 云层流动的插画采样
float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.07 + 11.3;
    a *= 0.5;
  }
  return v / 0.875;
}

vec2 g_flow;

vec3 samplePlate(sampler2D tex, vec2 uv, vec2 size, vec3 haze) {
  float t = u_time * u_motion;
  vec2 flow = g_flow;
  float cyc = 9.0;
  float p0 = fract(t / cyc);
  float p1 = fract(t / cyc + 0.5);
  float amp = 0.0075;
  vec2 uv0 = uv - flow * p0 * amp;
  vec2 uv1 = uv - flow * p1 * amp;
  float w = abs(p0 - 0.5) * 2.0;
  vec2 cuv0 = clamp(uv0, vec2(0.001), vec2(0.999));
  vec2 cuv1 = clamp(uv1, vec2(0.001), vec2(0.999));
  vec3 c = mix(texture2D(tex, cuv0).rgb, texture2D(tex, cuv1).rgb, w);
  // 插画底部向地平线雾霭过渡
  float below = smoothstep(0.84, 1.0, uv.y);
  return mix(c, haze, below);
}

// 光束：沿像素到光源的方向回采样插画高光
float rayMarch(sampler2D tex, vec2 uv, vec2 light) {
  vec2 delta = (light - uv) / 22.0;
  vec2 p = uv;
  float acc = 0.0;
  float decay = 1.0;
  for (int i = 0; i < 22; i++) {
    p += delta;
    vec2 cp = clamp(p, vec2(0.001), vec2(0.999));
    vec3 s = texture2D(tex, cp).rgb;
    float b = smoothstep(0.78, 0.98, luma(s));
    acc += b * decay;
    decay *= 0.94;
  }
  return acc / 22.0;
}

vec3 stars(vec2 px) {
  vec3 col = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float scale = layer == 0 ? 70.0 : 34.0;
    vec2 g = px / scale;
    vec2 id = floor(g);
    vec2 h = hash22(id + float(layer) * 31.7);
    if (h.x > (layer == 0 ? 0.55 : 0.82)) {
      vec2 center = (id + 0.2 + 0.6 * hash22(id + 4.1)) * scale;
      float d = length(px - center);
      float size = layer == 0 ? 0.9 : 1.6;
      float tw = 0.55 + 0.45 * sin(u_time * (1.2 + h.y * 2.5) + h.x * 40.0);
      float core = exp(-d * d / (size * size));
      float spike = exp(-abs(px.x - center.x) * 1.4) * exp(-abs(px.y - center.y) * 0.25)
                  + exp(-abs(px.y - center.y) * 1.4) * exp(-abs(px.x - center.x) * 0.25);
      float k = core + (layer == 1 ? spike * 0.12 : 0.0);
      col += mix(vec3(0.82, 0.9, 1.0), vec3(1.0, 0.95, 0.86), h.y) * k * tw;
    }
  }
  return col;
}

vec3 meteor(vec2 px, vec4 m) {
  // m: start.xy (像素归一化到高度)，angle，progress(0-1，<0 表示未激活)
  if (m.w < 0.0) return vec3(0.0);
  float H = u_res.y;
  vec2 dir = vec2(cos(m.z), sin(m.z));
  float travel = 0.75 * H;
  float prog = m.w;
  float ease = 1.0 - pow(1.0 - prog, 2.2);
  vec2 head = m.xy * H + dir * travel * ease;
  float tailLen = mix(0.04, 0.26, smoothstep(0.0, 0.35, prog)) * H;
  vec2 rel = px - head;
  float along = dot(rel, -dir);
  float across = dot(rel, vec2(-dir.y, dir.x));
  float life = smoothstep(0.0, 0.08, prog) * (1.0 - smoothstep(0.62, 1.0, prog));
  vec3 col = vec3(0.0);
  if (along > -6.0 && along < tailLen) {
    float t = clamp(along / tailLen, 0.0, 1.0);
    float width = mix(1.6, 0.25, t);
    float body = exp(-across * across / (width * width)) * pow(1.0 - t, 1.6);
    col += mix(vec3(1.0, 0.98, 0.92), vec3(0.55, 0.8, 1.0), t) * body * 1.4;
    // 余迹：更宽更淡的电离尾迹
    float glow = exp(-across * across / 40.0) * (1.0 - t) * 0.18;
    col += vec3(0.6, 0.82, 1.0) * glow;
  }
  float hd = length(rel);
  col += vec3(1.0, 0.97, 0.9) * (exp(-hd * hd / 6.0) * 1.2 + exp(-hd / 14.0) * 0.25);
  return col * life;
}

void main() {
  vec2 px = vec2(v_uv.x, 1.0 - v_uv.y) * u_res; // 左上原点像素
  float t = u_time * u_motion;
  vec2 drift = (u_pointer - 0.5) * vec2(-0.012, -0.008) + vec2(0.0, -u_scroll * 0.00004);

  // ---------- 点击折射涟漪：先算偏移，再采样插画 ----------
  vec2 refract = vec2(0.0);
  float chroma = 0.0;
  vec3 clickLight = vec3(0.0);
  vec4 clickInk = vec4(0.0); // 预乘的着色层（在白云上也能看清）
  vec3 accent = vec3(0.055, 0.647, 0.914);
  vec3 gold = vec3(1.0, 0.78, 0.42);
  for (int i = 0; i < ${MAX_CLICKS}; i++) {
    vec4 c = u_clicks[i];
    if (c.z < 0.0 || c.z > 2.4) continue;
    vec2 cpx = c.xy * u_res;
    vec2 d = px - cpx;
    float dist = length(d);
    float age = c.z;
    float r = 260.0 * (1.0 - exp(-age * 2.6));
    float fade = exp(-age * 1.7);
    float ringW = 18.0 + age * 26.0;
    float ring = exp(-pow((dist - r) / ringW, 2.0));
    vec2 n = dist > 0.001 ? d / dist : vec2(0.0);
    refract += n * ring * fade * 22.0 * c.w;
    chroma += ring * fade * c.w;
    // 内环（第二道波纹，较弱）
    float r2 = r * 0.58;
    float ring2 = exp(-pow((dist - r2) / (ringW * 0.7), 2.0));
    refract += n * ring2 * fade * 9.0 * c.w;
    // 中心闪光 + 光芒十字（旋转 22 度）
    float flash = exp(-age * 7.0);
    float ca = 0.38;
    vec2 rd = mat2(cos(ca), -sin(ca), sin(ca), cos(ca)) * d;
    float cross = exp(-abs(rd.x) * 0.9) * exp(-abs(rd.y) * 0.03) + exp(-abs(rd.y) * 0.9) * exp(-abs(rd.x) * 0.03);
    clickLight += vec3(1.0, 0.98, 0.94) * (exp(-dist * dist / 900.0) * 0.9 + cross * 0.45) * flash * c.w;
    // 环上的高光反射
    clickLight += vec3(0.85, 0.95, 1.0) * ring * fade * 0.12 * c.w;
    // 细锐光环：主环青色、内环金色，像镜片边缘的色散
    float thin = exp(-pow((dist - r) / 1.6, 2.0)) * fade;
    float thin2 = exp(-pow((dist - r2) / 1.2, 2.0)) * fade * 0.6;
    float halo = exp(-pow((dist - r) / 10.0, 2.0)) * fade * 0.25;
    clickInk += vec4(accent, 1.0) * (thin * 0.75 + halo) * c.w;
    clickInk += vec4(gold, 1.0) * thin2 * 0.55 * c.w;
    // 中心青色柔光
    clickInk += vec4(accent, 1.0) * exp(-dist * dist / 2600.0) * exp(-age * 4.0) * 0.35 * c.w;
    // 碎光粒子
    for (int k = 0; k < 10; k++) {
      float fk = float(k);
      vec2 h = hash22(vec2(fk * 3.17 + c.x * 91.0, fk * 1.71 + c.y * 57.0));
      float ang = fk / 10.0 * 6.2832 + h.x * 0.6;
      float sp = 120.0 + h.y * 160.0;
      vec2 ppos = cpx + vec2(cos(ang), sin(ang)) * sp * (1.0 - exp(-age * 2.2)) + vec2(0.0, age * age * 18.0);
      vec2 pd = px - ppos;
      float pl = length(pd);
      float tw = 0.6 + 0.4 * sin(age * 18.0 + fk * 2.0);
      float star = exp(-pl * pl / 3.0) + (exp(-abs(pd.x) * 1.2) * exp(-abs(pd.y) * 0.22) + exp(-abs(pd.y) * 1.2) * exp(-abs(pd.x) * 0.22)) * 0.35;
      float plife = exp(-age * (1.6 + h.y));
      vec3 pc = mix(vec3(0.75, 0.92, 1.0), vec3(1.0, 0.93, 0.78), h.x);
      clickLight += pc * star * plife * tw * c.w * 0.9;
      vec3 inkc = mod(fk, 3.0) < 1.0 ? gold : accent;
      clickInk += vec4(inkc, 1.0) * clamp(star, 0.0, 1.0) * plife * tw * c.w * 0.7;
    }
  }

  vec2 basePx = px - refract;
  vec2 fuv = px / u_res.y;
  g_flow = vec2(0.55, 0.06) + vec2(
    fbm3(fuv * vec2(1.3, 1.8) + vec2(t * 0.012, 0.0)) - 0.5,
    fbm3(fuv * vec2(1.3, 1.8) + vec2(7.3, 2.1) - t * 0.009) - 0.5
  ) * vec2(1.3, 0.9);
  vec2 uvA = plateUv(basePx, u_sizeA, u_coverA, drift);
  vec2 uvB = plateUv(basePx, u_sizeB, u_coverB, drift);

  vec3 colA = samplePlate(u_texA, uvA, u_sizeA, u_hazeA);
  vec3 colB = colA;
  if (u_mix > 0.001) colB = samplePlate(u_texB, uvB, u_sizeB, u_hazeB);
  if (chroma > 0.002) {
    colA.r = samplePlate(u_texA, plateUv(basePx - refract * 0.35, u_sizeA, u_coverA, drift), u_sizeA, u_hazeA).r;
    colA.b = samplePlate(u_texA, plateUv(basePx + refract * 0.35, u_sizeA, u_coverA, drift), u_sizeA, u_hazeA).b;
    if (u_mix > 0.001) {
      colB.r = samplePlate(u_texB, plateUv(basePx - refract * 0.35, u_sizeB, u_coverB, drift), u_sizeB, u_hazeB).r;
      colB.b = samplePlate(u_texB, plateUv(basePx + refract * 0.35, u_sizeB, u_coverB, drift), u_sizeB, u_hazeB).b;
    } else {
      colB = colA;
    }
  }

  colA = grade(colA, u_mulA, u_addA, u_shadowA, u_satA);
  colB = grade(colB, u_mulB, u_addB, u_shadowB, u_satB);
  vec3 col = mix(colA, colB, u_mix);

  vec2 suv = px / u_res;
  float l = luma(col);
  float cloudMask = smoothstep(0.55, 0.9, l);

  // 云影光斑：大尺度明暗缓慢掠过云体
  float shade = fbm3(suv * vec2(1.6, 2.4) + vec2(t * 0.018, t * 0.004));
  col *= 1.0 + (shade - 0.5) * 0.16 * cloudMask;

  // 程序化高空卷云丝
  vec2 cp = suv * vec2(2.4, 9.0) + vec2(t * 0.022, 0.0);
  float cirrus = fbm(cp + fbm3(cp * 0.6 + t * 0.01) * 1.6);
  cirrus = smoothstep(0.55, 0.82, cirrus) * (1.0 - smoothstep(0.05, 0.55, suv.y)) * (1.0 - cloudMask);
  vec3 cirrusCol = mix(vec3(1.0), u_lightColor, 0.35);
  col = mix(col, cirrusCol, cirrus * mix(0.32, 0.14, u_night));

  // 低空薄雾带，横向流动
  float mist = fbm3(vec2(suv.x * 3.0 - t * 0.03, suv.y * 6.0));
  float mistBand = smoothstep(0.45, 0.8, suv.y) * (1.0 - smoothstep(0.8, 1.0, suv.y));
  col = mix(col, mix(u_hazeA, u_hazeB, u_mix) + 0.04, mistBand * smoothstep(0.45, 0.75, mist) * 0.22);

  // 丁达尔光束
  if (u_rays > 0.01) {
    vec2 lightPx = plateToPx(u_light, u_mix < 0.5 ? u_sizeA : u_sizeB, u_mix < 0.5 ? u_coverA : u_coverB, drift);
    float ra = u_mix < 0.5 ? rayMarch(u_texA, uvA, u_light) : rayMarch(u_texB, uvB, u_light);
    vec2 toL = px - lightPx;
    float ang = atan(toL.y, toL.x);
    float shimmer = 0.6 + 0.4 * vnoise(vec2(ang * 7.0, t * 0.12)) * vnoise(vec2(ang * 19.0 - t * 0.07, 3.0));
    float falloff = exp(-length(toL) / (u_res.y * 0.9));
    col += u_lightColor * ra * shimmer * falloff * u_rays * 1.25;
    // 光源柔光
    float lg = exp(-length(toL) / (u_res.y * 0.22));
    col += u_lightColor * lg * 0.12 * u_rays;
  }

  // 夜：星点 + 流星
  if (u_night > 0.01) {
    float skyOpen = 1.0 - smoothstep(0.32, 0.6, l);
    col += stars(px) * skyOpen * u_night * 0.9;
    vec3 mcol = vec3(0.0);
    for (int i = 0; i < ${MAX_METEORS}; i++) {
      mcol += meteor(px, u_meteors[i]);
    }
    col += mcol * (0.4 + 0.6 * u_night);
  }

  // 太阳雨：斜向雨丝
  if (u_rain > 0.01) {
    vec2 rp = px;
    rp.x += rp.y * 0.18;
    float rain = 0.0;
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? 1.0 : 1.7;
      vec2 g = vec2(rp.x / (7.0 * s), rp.y / (120.0 * s) - t * (2.6 / s) );
      vec2 id = floor(g);
      float h = hash12(id + float(i) * 13.0);
      vec2 f = fract(g);
      float streak = smoothstep(0.08, 0.0, abs(f.x - 0.5 - (h - 0.5) * 0.6)) * smoothstep(0.0, 0.6, f.y) * smoothstep(1.0, 0.7, f.y);
      rain += streak * step(0.86, h) * (i == 0 ? 0.35 : 0.2);
    }
    col = mix(col, col * vec3(0.94, 0.97, 1.0), u_rain * 0.25);
    col += vec3(0.9, 0.95, 1.0) * rain * u_rain;
  }

  float inkA = clamp(clickInk.a, 0.0, 0.9);
  if (inkA > 0.0005) col = mix(col, clickInk.rgb / max(clickInk.a, 0.0001), inkA);
  col += clickLight;

  // 柔和高光溢出
  col += smoothstep(0.8, 1.05, luma(col)) * 0.05 * u_lightColor;
  // 暗角（很轻，保持白昼通透）
  vec2 vq = suv - 0.5;
  col *= 1.0 - dot(vq, vq) * 0.16;
  // 胶片颗粒
  col += (hash12(px + fract(u_time) * 100.0) - 0.5) * 0.012;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
