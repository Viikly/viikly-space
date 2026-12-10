/**
 * 晴空线天空着色器（WebGL1）。
 *
 * 底图本身是静止的插画，不做云流动（叠两层会显得重影发虚），
 * 只随鼠标做很小的视差位移，与 viikly.com 首页一致。
 *
 * 层次（由底向上）：
 *   1. 插画底图 A/B 按时刻交叉淡化
 *   2. 分时段调色（白平衡、饱和度、阴影染色）
 *   3. 丁达尔光束（对插画高光做径向采样，静态）
 *   4. 夜间：星点闪烁 + 右上→左下的细流星
 *   5. 轻微暗角与静态颗粒
 *
 * 鼠标拖尾、雨丝、花瓣、鸟群在前景 Canvas2D 层绘制。
 */

export const SKY_VERTEX = /* glsl */ `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const MAX_METEORS = 6;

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

uniform vec4 u_meteors[${MAX_METEORS}];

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

vec3 samplePlate(sampler2D tex, vec2 uv, vec3 haze) {
  vec3 c = texture2D(tex, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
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
  // m: start.xy（以高度归一化）、angle、progress(0-1，<0 表示未激活)
  if (m.w < 0.0) return vec3(0.0);
  float H = u_res.y;
  vec2 dir = vec2(cos(m.z), sin(m.z));
  float prog = m.w;
  vec2 head = m.xy * H + dir * (0.55 * H) * prog;
  float tailLen = mix(0.03, 0.16, smoothstep(0.0, 0.4, prog)) * H;
  vec2 rel = px - head;
  float along = dot(rel, -dir);
  float across = dot(rel, vec2(-dir.y, dir.x));
  float life = smoothstep(0.0, 0.12, prog) * (1.0 - smoothstep(0.55, 1.0, prog));
  if (along < -2.0 || along > tailLen) return vec3(0.0);
  float t = clamp(along / tailLen, 0.0, 1.0);
  float width = mix(0.75, 0.3, t);
  float body = exp(-across * across / (width * width)) * pow(1.0 - t, 1.8);
  float head0 = exp(-dot(rel, rel) / 2.2);
  return vec3(0.9, 0.95, 1.0) * (body * 0.42 + head0 * 0.35) * life;
}

void main() {
  vec2 px = vec2(v_uv.x, 1.0 - v_uv.y) * u_res; // 左上原点像素
  vec2 drift = (u_pointer - 0.5) * vec2(-0.012, -0.008) + vec2(0.0, -u_scroll * 0.00004);

  vec2 uvA = plateUv(px, u_sizeA, u_coverA, drift);
  vec2 uvB = plateUv(px, u_sizeB, u_coverB, drift);
  vec3 colA = grade(samplePlate(u_texA, uvA, u_hazeA), u_mulA, u_addA, u_shadowA, u_satA);
  vec3 colB = colA;
  if (u_mix > 0.001) {
    colB = grade(samplePlate(u_texB, uvB, u_hazeB), u_mulB, u_addB, u_shadowB, u_satB);
  }
  vec3 col = mix(colA, colB, u_mix);

  vec2 suv = px / u_res;
  float l = luma(col);

  // 丁达尔光束（静态，只随视差移动）
  if (u_rays > 0.01) {
    vec2 lightPx = plateToPx(u_light, u_mix < 0.5 ? u_sizeA : u_sizeB, u_mix < 0.5 ? u_coverA : u_coverB, drift);
    float ra = u_mix < 0.5 ? rayMarch(u_texA, uvA, u_light) : rayMarch(u_texB, uvB, u_light);
    vec2 toL = px - lightPx;
    float ang = atan(toL.y, toL.x);
    float shimmer = 0.65 + 0.35 * vnoise(vec2(ang * 7.0, 1.7)) * vnoise(vec2(ang * 19.0, 3.0));
    float falloff = exp(-length(toL) / (u_res.y * 0.9));
    col += u_lightColor * ra * shimmer * falloff * u_rays * 1.2;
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
    col += mcol * skyOpen * u_night;
  }

  // 柔和高光溢出
  col += smoothstep(0.8, 1.05, luma(col)) * 0.05 * u_lightColor;
  // 暗角（很轻，保持白昼通透）
  vec2 vq = suv - 0.5;
  col *= 1.0 - dot(vq, vq) * 0.16;
  // 静态胶片颗粒
  col += (hash12(px) - 0.5) * 0.01;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
