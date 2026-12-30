// DÖNEN KARA DELİĞİN GÖRÜNTÜSÜ: piksel başına Kerr ışın izleme. Mino zamanıyla w = 1/r ve u = cos(kutup açısı) iki ayrı
// yay gibi çözülüyor (w'' ve u'' polinom); azimut ve ışığın yolda geçen süresi yanında toplanıyor. a = 0'da inis.glsl.ts ile aynı.
import { ORTAK } from './inis.glsl';
import { TABLO_T_MAX, TABLO_T_MIN } from '../kara-delik-renk.js';

export const KERR = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uRes, uKose;
uniform float uPoz, uTan, uT, uR, uTeta, uA, uIc, uUt;   // uIc: diskin iç kenarı, uUt: oradaki dt/dtau
uniform vec4 uGez;                                       // gezegen: r, açı, boy, var mı
uniform vec4 uG[14];
uniform vec4 uH[14];
uniform sampler2D uKara;
out vec4 cikti;
const float DIS = 20.0;
const float T_MIN = ${TABLO_T_MIN.toFixed(1)};
const float T_MAX = ${TABLO_T_MAX.toFixed(1)};
${ORTAK}
float ham(float r, float ic) { return pow(max(0.0, pow(r, -3.0) * (1.0 - sqrt(ic / r))), 0.25); }
vec3 disk(float r, float f, float g) {
  float prof = ham(r, uIc) / ham(49.0 / 6.0, 6.0);
  float topak = 0.0;
  for (int k = 0; k < 2; k++) {
    float tt = mod(uT + float(k) * 45.0, 90.0), a = f - (tt - 45.0) / (pow(r, 1.5) + uA);
    vec3 q = vec3(cos(a) * 3.2, sin(a) * 3.2, r * 1.9 + float(k) * 31.0);
    topak += (1.0 - abs(tt / 45.0 - 1.0)) * (0.55 * deger(q) + 0.3 * deger(q * vec3(2.3, 2.3, 3.1)) + 0.15 * deger(q * vec3(5.1, 5.1, 7.3)));
  }
  float kal = min(0.35, 0.35 * (uIc - 1.0) + 0.04);
  return karaCisimRenk(7200.0 * max(0.08, prof) * max(0.05, g)) * pow(max(0.0, g), 4.0) * pow(prof, 4.0) * (0.25 + 1.75 * smoothstep(0.22, 0.8, topak)) * smoothstep(uIc, uIc + kal, r) * smoothstep(DIS, DIS - 1.8, r) * 1.15;
}
vec3 yer(float w, float u, float f) { float s = sqrt(max(0.0, 1.0 - u * u)); return vec3(s * cos(f), s * sin(f), u) / w; }

// durum: (w, w', u, u') ve (azimut, süre)
float a2, c1, K, Q, L;
vec4 ivme(vec4 s) { float w = s.x, u = s.z; return vec4(s.y, 2.0 * c1 * w * (1.0 + c1 * w * w) - K * (w - 3.0 * w * w + 2.0 * a2 * w * w * w), s.w, u * (a2 - Q - L * L) - 2.0 * a2 * u * u * u); }
vec2 yan(vec4 s) { float w = s.x, p = 1.0 - s.z * s.z, d = max(1e-4, 1.0 - 2.0 * w + a2 * w * w); return vec2(-(L / max(p, 1e-7) - uA + uA * (1.0 + c1 * w * w) / d), (1.0 + a2 * w * w) * (1.0 + c1 * w * w) / (d * max(w * w, 1e-4)) + uA * (L - uA * p)); }

void main() {
  vec2 q = ((gl_FragCoord.xy - uKose) * 2.0 - uRes) / uRes.y * uTan;
  vec3 y = normalize(vec3(-1.0, -q.y, q.x));   // (e_r, e_theta, e_phi)
  float st = sin(uTeta), ct = cos(uTeta), r = uR;
  a2 = uA * uA;
  float Si = r * r + a2 * ct * ct, De = r * r - 2.0 * r + a2, Aa = (r * r + a2) * (r * r + a2) - a2 * De * st * st;
  float gf = sqrt(Aa / Si) * st, E0;
  // Tam eksenden geçen ışında azimut tanımsız: ışın bir pikselden az yana alınıyor
  if (abs(gf * y.z) < 0.04) y.z = (y.z < 0.0 ? -0.04 : 0.04) / gf;
  E0 = sqrt(Si * De / Aa) - 2.0 * uA * r / Aa * gf * y.z;
  L = -gf * y.z / E0;
  float pt = -y.y * sqrt(Si) / E0;
  Q = pt * pt + ct * ct * (L * L / (st * st) - a2);
  K = (L - uA) * (L - uA) + Q; c1 = a2 - uA * L;
  vec4 s = vec4(1.0 / r, -y.x * sqrt(De * Si) / (E0 * r * r), ct, st * pt);
  vec2 z = vec2(0.0);
  float ufkw = 0.9985 / (1.0 + sqrt(max(0.0, 1.0 - a2))), kK = sqrt(max(K, 1e-3)), g = 1.0;
  int son = 2; vec3 yon = vec3(1.0, 0.0, 0.0), renk = vec3(0.0); float dR = 0.0, dF = 0.0;
  for (int i = 0; i < 420; i++) {
    float p = 1.0 - s.z * s.z;
    float h = min(min(0.045, 0.09 * (s.x + 0.02) / (abs(s.y) / kK + 0.02) + 0.001) / kK, min(0.3 * max(p, 1e-6) / max(abs(L), 1e-5), 0.3 * sqrt(max(p, 1e-6)) / kK));
    vec4 k1 = ivme(s), sA = s + 0.5 * h * k1, k2 = ivme(sA), sB = s + 0.5 * h * k2, k3 = ivme(sB), sC = s + h * k3, k4 = ivme(sC), s2 = s + h / 6.0 * (k1 + 2.0 * k2 + 2.0 * k3 + k4);
    vec2 z2 = z + h / 6.0 * (yan(s) + 4.0 * yan(0.5 * (s + s2) + h * 0.125 * (k1 - ivme(s2))) + yan(s2));
    if (uGez.w > 0.5 && s2.x > 0.02 && abs(1.0 / s.x - uGez.x) < uGez.z * 2.5 + 0.25 * uGez.x) {
      // Gezegenle birlikte dönen eksende: ufka yakın yerde açı da süre de hızlı akıyor, farkları yavaş
      float om = 1.0 / (pow(uGez.x, 1.5) + uA);
      vec3 P = vec3(uGez.x, 0.0, 0.0), A = yer(s.x, s.z, z.x - uGez.y + om * z.y), B = yer(s2.x, s2.z, z2.x - uGez.y + om * z2.y), d = B - A;
      float o = clamp(dot(P - A, d) / max(dot(d, d), 1e-9), 0.0, 1.0);
      vec3 n = A + o * d - P;
      if (length(n) < uGez.z) { son = 3; yon = n / uGez.z; g = 1.0 / (E0 * uUt * (1.0 - L / (pow(uGez.x, 1.5) + uA))); renk = mix(vec3(0.02, 0.1, 0.35), vec3(0.25, 0.6, 1.0), 0.5 + 0.5 * yon.z) * (0.35 + 0.65 * smoothstep(1.0, 0.0, length(yon))) * clamp(pow(g, 3.0), 0.6, 3.0) * 1.6 / uPoz; break; }
    }
    if (s.z * s2.z < 0.0 || (s2.z == 0.0 && i > 0)) {
      float o = s.z / (s.z - s2.z), o2 = o * o, o3 = o2 * o;
      float w = (2.0 * o3 - 3.0 * o2 + 1.0) * s.x + (o3 - 2.0 * o2 + o) * h * s.y + (3.0 * o2 - 2.0 * o3) * s2.x + (o3 - o2) * h * s2.y;
      if (w > 1.0 / DIS && w < 1.0 / uIc) {
        dR = 1.0 / w; dF = mix(z.x, z2.x, o); son = 1;
        float v = pow(dR, -1.5), ut = (1.0 + uA * v) / sqrt(max(1e-6, 1.0 - 3.0 / dR + 2.0 * uA * v));
        g = 1.0 / (E0 * ut * (1.0 - L * v / (1.0 + uA * v)));
        break;
      }
    }
    if (s2.x <= 0.0) { float o = s.x / max(1e-7, s.x - s2.x); yon = yer(1.0, mix(s.z, s2.z, o), mix(z.x, z2.x, o)); son = 0; g = 1.0 / E0; break; }
    if (s2.x >= ufkw) break;
    s = s2; z = z2;
  }
  float px = 2.0 * uTan / uRes.y;
  vec3 fx = dFdx(yon), fy = dFdy(yon);
  float e = son == 0 ? clamp(max(length(fx), length(fy)), px * 0.03, 0.45) : px;
  if (son == 1) renk = disk(dR, dF, g); else if (son == 0) renk = gok(yon, e);
  renk *= uPoz;
  renk = renk * (2.51 * renk + 0.03) / (renk * (2.43 * renk + 0.59) + 0.14);
  renk = pow(clamp(renk, 0.0, 1.0), vec3(1.0 / 2.2));
  cikti = vec4(renk + (h1(vec3(gl_FragCoord.xy, uT)) - 0.5) / 255.0, 1.0);
}
`;
