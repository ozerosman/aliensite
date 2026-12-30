// SOLUCAN DELİĞİNİN İÇİNDEN GEÇİŞ: Ellis tüneli r² = b² + l² (b = 1), piksel başına ışın izleme.
// l > 0: göl kıyısı (gün batımı), l < 0: uzay. İki tarafın manzarası da yönden üretiliyor, resim dosyası yok.
import { ORTAK } from './inis.glsl';
import { TABLO_T_MAX, TABLO_T_MIN } from '../kara-delik-renk.js';
export const SOLUCAN = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uRes, uKose;
uniform float uTan, uT, uL, uYaw, uPit;
uniform vec4 uG[14];
uniform vec4 uH[14];
uniform sampler2D uKara;
out vec4 cikti;
const float T_MIN = ${TABLO_T_MIN.toFixed(1)};
const float T_MAX = ${TABLO_T_MAX.toFixed(1)};
${ORTAK}
float fbm(vec3 p) { return 0.5 * deger(p) + 0.27 * deger(p * 2.03 + 7.1) + 0.14 * deger(p * 4.1 + 3.7) + 0.09 * deger(p * 8.3 + 1.3); }
const vec3 GUNES = vec3(-0.905, 0.075, 0.418);
vec3 hava(vec3 d) {
  float y = max(d.y, 0.0), s = max(0.0, dot(d, normalize(GUNES)));
  vec3 c = mix(vec3(1.0, 0.46, 0.16), vec3(0.42, 0.4, 0.62), smoothstep(0.0, 0.22, y)); c = mix(c, vec3(0.05, 0.12, 0.34), smoothstep(0.12, 0.85, y));
  c = mix(c * vec3(0.55, 0.6, 0.85), c, 0.35 + 0.65 * smoothstep(-0.4, 0.9, dot(normalize(vec2(d.x, d.z)), normalize(GUNES.xz))));
  c += vec3(1.0, 0.5, 0.18) * (0.5 * pow(s, 12.0) + 0.8 * pow(s, 90.0)) + vec3(1.0, 0.85, 0.6) * 6.0 * smoothstep(0.99965, 0.9998, s);
  if (d.y > 0.02) { vec2 q = d.xz / (d.y + 0.14); float b = smoothstep(0.52, 0.85, fbm(vec3(q * vec2(0.7, 1.5), 2.0 + uT * 0.006))); c = mix(c, mix(vec3(0.5, 0.33, 0.42), vec3(1.0, 0.62, 0.38), pow(s, 3.0)), b * 0.7 * smoothstep(0.02, 0.16, d.y)); }
  return c;
}
float sirt(float az, float k) { vec3 p = vec3(cos(az), sin(az), 0.0) * (3.0 + k * 2.2) + k * 17.0; float v = 1.0 - abs(2.0 * fbm(p) - 0.95); return (0.23 - 0.055 * k) * v * v * (0.55 + 0.75 * deger(p * 0.45 + 5.0)); }
vec3 kiyi(vec3 d) {
  vec3 c = hava(d); float az = atan(d.z, d.x);
  for (int i = 0; i < 3; i++) { float k = float(i), h = sirt(az, k) - 0.008; if (d.y < h) { float g = fbm(vec3(az * 26.0, d.y * 60.0, k)); c = mix(vec3(0.62, 0.36, 0.36), vec3(0.035, 0.05, 0.085), 0.45 + 0.27 * k) * (0.75 + 0.5 * g); c += vec3(0.85, 0.75, 0.75) * 0.3 * (1.0 - 0.3 * k) * smoothstep(0.1, 0.19, d.y + 0.05 * (g - 0.5)); } }
  return c;
}
vec3 gol(vec3 d, float e) {
  if (d.y >= 0.0) return kiyi(d);
  float uz = 1.0 / max(-d.y, 0.004); vec2 q = d.xz * uz * 1.6; float sn = 1.0 / (1.0 + 0.5 * e * uz * uz * 8.0);
  float a = deger(vec3(q * vec2(1.0, 1.0) * 3.0, uT * 0.5)) - 0.5, b = deger(vec3(q * 7.0 + 9.0, uT * 0.8)) - 0.5;
  vec3 r = normalize(vec3(d.x + (a * 0.05 + b * 0.03) * sn, -d.y * 0.93 + abs(a * 0.14 + b * 0.08) * sn, d.z + (b * 0.05) * sn));
  float f = 0.25 + 0.75 * pow(1.0 - min(1.0, -d.y), 3.0);
  return mix(vec3(0.012, 0.035, 0.06), kiyi(r), f);
}
void main() {
  vec2 q = ((gl_FragCoord.xy - uKose) * 2.0 - uRes) / uRes.y * uTan;
  float cy = cos(uYaw), sy = sin(uYaw), cp = cos(uPit), sp = sin(uPit);
  // x: tünelin ekseni (dışa), y: yukarı, z: sağ. Yaw 0'da göz -x'e bakıyor
  vec3 v = vec3(-1.0, q.y, q.x); v = vec3(v.x * cp + v.y * sp, v.y * cp - v.x * sp, v.z); v = normalize(vec3(v.x * cy + v.z * sy, v.y, v.z * cy - v.x * sy));
  float l = uL, r = sqrt(1.0 + l * l), tg = length(v.yz), h = r * tg, w = v.x, f = 0.0; vec3 t = tg > 1e-6 ? vec3(0.0, v.yz / tg) : vec3(0.0, 1.0, 0.0);
  for (int i = 0; i < 260; i++) {
    float r2 = 1.0 + l * l, d = 0.05 * sqrt(r2), a = h * h * l / (r2 * r2), w2 = w + 0.5 * d * a, l2 = l + d * w2, m = 0.5 * (l + l2), n2 = 1.0 + l2 * l2;
    f += d * h / (1.0 + m * m); w = w2 + 0.5 * d * h * h * l2 / (n2 * n2); l = l2; if (abs(l) > 60.0 && l * w > 0.0) break;
  }
  float s = min(1.0, h / sqrt(1.0 + l * l)), cf = cos(f), sf = sin(f);
  vec3 yon = sqrt(1.0 - s * s) * vec3(cf, sf * t.yz) + s * vec3(-sf, cf * t.yz);
  if (l < 0.0) yon.x = -yon.x;   // öbür tarafın eksenleri: dümdüz geçen dümdüz çıkıyor
  yon = normalize(yon); float px = 2.0 * uTan / uRes.y; vec3 fx = dFdx(yon), fy = dFdy(yon); float e = clamp(max(length(fx), length(fy)), px * 0.03, 0.45);
  vec3 c;
  if (l > 0.0) c = gol(yon, e) * 0.5;
  else { vec3 z = vec3(-yon.z, yon.x, yon.y); c = gok(z, e) * 1.7; float b = dot(yon, normalize(vec3(0.3, 0.85, -0.35))), n = fbm(yon * 3.0); c += vec3(0.05, 0.055, 0.085) * exp(-b * b * 14.0) * smoothstep(0.25, 0.8, n) * 1.6; }
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  cikti = vec4(c + (h1(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0, 1.0);
}
`;
