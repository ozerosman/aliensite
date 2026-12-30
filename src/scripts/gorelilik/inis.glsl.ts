// KARA DELİĞE İNİŞ WebGL2 gölgelendiricisi.
// Piksel başına Schwarzschild ışın izleme (u'' = -u + 3 u²), gözlemci dörtlüsü (dur / yörünge / PG düşüş),
// ince yığılma diski (6 ≤ r ≤ 20, kara cisim tablosu, gT ve g⁴) ve uzayBuk gökyüzü.
import { DISK_DIS, DISK_IC, SHADER_ADIM_MAX, SHADER_H_MAX } from './inis';
import { TABLO_T_MAX, TABLO_T_MIN } from '../kara-delik-renk.js';

export const KOSE = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

// Gökyüzü, kara cisim rengi ve gürültü: dönen delik (kerr.glsl.ts) de kullanıyor
export const ORTAK = `float h1(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
vec3 h3(vec3 p) { return vec3(h1(p), h1(p + 17.3), h1(p + 41.7)); }

vec3 yildiz(vec3 d, float ol, float es, float sg, float e) {
  vec3 p = d * ol;
  vec3 id = floor(p);
  float h = h1(id);
  if (h < es) return vec3(0.0);
  vec3 k = h3(id + 3.1) * 0.5 + 0.25;
  float s = max(sg, 0.75 * e * ol);
  float u = length(fract(p) - k);
  float so = smoothstep(0.5, 0.14, e * ol);
  if (so <= 0.0 || s > 0.3) return vec3(0.0);
  float pr = (h - es) / (1.0 - es);
  vec3 r = mix(vec3(0.62, 0.76, 1.0), vec3(1.0, 0.8, 0.58), h1(id + 9.7));
  return so * r * exp(-u * u / (2.0 * s * s)) * (sg * sg) / (s * s) * (0.35 + 3.2 * pr * pr * pr);
}

vec3 sonuk(vec3 d, float ol, float es, float e) {
  float so = smoothstep(0.5, 0.14, e * ol);
  if (so <= 0.0) return vec3(0.0);
  vec3 p = d * ol;
  vec3 id = floor(p);
  float h = h1(id + 71.0);
  if (h < es) return vec3(0.0);
  vec3 q = fract(p) - (h3(id + 5.0) * 0.36 + 0.32);
  vec3 ek = normalize(h3(id + 11.0) - 0.5);
  float al = dot(q, ek);
  float s = 0.05 + 0.07 * h1(id + 2.0);
  float b = max(s * (0.25 + 0.6 * h1(id + 8.0)), 0.7 * e * ol);
  s = max(s, 0.7 * e * ol);
  float g = exp(-pow(al * al / (s * s) + dot(q - al * ek, q - al * ek) / (b * b), 0.62) * 1.6);
  return so * mix(vec3(1.0, 0.72, 0.46), vec3(0.55, 0.72, 1.0), h1(id + 4.0)) * g * (0.1 + 0.34 * h1(id + 6.0)) * smoothstep(0.5, 0.3, max(abs(q.x), max(abs(q.y), abs(q.z))));
}

vec3 galaksi(vec3 d, int i, float e) {
  vec3 g = uG[i].xyz;
  float bo = uG[i].w;
  float c = dot(d, g);
  if (c < cos(min(1.4, bo * 5.5))) return vec3(0.0);
  vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), g));
  vec3 y = cross(g, x);
  vec2 q = vec2(dot(d, x), dot(d, y)) / bo;
  vec4 H = uH[i];
  float a = H.y;
  q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
  q.y /= H.x;
  float r = length(q);
  float f = atan(q.y, q.x);
  vec3 alt = vec3(1.0, 0.74, 0.42);
  vec3 mav = vec3(0.5, 0.7, 1.0);
  float ce = exp(-r * r * 9.0) * 1.5 + exp(-r * 3.2) * 0.55;
  vec3 s = mix(alt, vec3(1.0, 0.86, 0.64), H.z) * ce;
  float di = exp(-r * 1.55) * 0.62;
  float ko = H.w > 0.0 ? pow(0.5 + 0.5 * cos(2.0 * f - H.w * log(r + 0.07) * 3.4), 2.2) : 0.5;
  float be = H.w > 0.0 ? 0.72 + 0.28 * sin(f * 9.0 + r * 17.0) * sin(r * 23.0 - f * 4.0) : 1.0;
  s += mix(alt * 0.8, mav, H.z * smoothstep(0.12, 0.7, r)) * di * mix(1.0, 0.3 + 1.7 * ko * be, smoothstep(0.1, 0.45, r) * step(0.01, H.w));
  return s * smoothstep(5.2, 2.6, r) * smoothstep(1.6, 0.2, e / bo);
}

vec3 gok(vec3 d, float e) {
  // Fizik ekseni (+z yukarı) → gökyüzü ekseni (+y yukarı)
  vec3 ds = vec3(d.x, d.z, -d.y);
  vec3 c = vec3(0.0012, 0.0016, 0.0035) + vec3(0.0012, 0.0012, 0.0016) * smoothstep(0.0015, 0.008, e);
  c += yildiz(ds, 58.0, 0.80, 0.034, e) * 1.4 + yildiz(ds, 130.0, 0.83, 0.05, e) * 0.65;
  c += sonuk(ds, 30.0, 0.62, e) + sonuk(ds, 64.0, 0.55, e) * 0.65;
  for (int i = 0; i < 14; i++) c += galaksi(ds, i, e);
  return c;
}

vec3 karaCisimRenk(float T) {
  float s = log(clamp(T, T_MIN, T_MAX) / T_MIN) / log(T_MAX / T_MIN);
  return texture(uKara, vec2(clamp(s, 0.0, 1.0), 0.5)).rgb;
}

float deger(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

export const PIKSEL = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform vec2 uRes;
uniform float uPoz;         // gözün ışığa uyumu
uniform vec2 uKose;         // çizilen yarının sol alt köşesi (piksel)
uniform float uTan;
uniform float uT;
uniform int uKip;          // 0: dur, 1: yörünge, 2: düşüş (Painlevé-Gullstrand)
uniform float uR;          // gözlemci yarıçapı (M)
uniform float uTeta;       // kutup açısı (rad)
uniform float uPhi;        // azimut açısı (rad)
uniform mat3 uBak;         // yerel tetrad (e_r, e_θ, e_φ) içinde kamera yön matrisi
uniform float uBukulme;    // 1.0 açık, 0.0 düz çizgi
uniform float uDoppler;    // 1.0 açık, 0.0 kapalı
uniform float uCekim;      // 1.0 açık, 0.0 kapalı
uniform vec4 uG[14];
uniform vec4 uH[14];
uniform sampler2D uKara;   // 256×1 kara cisim renk tablosu (kara-delik-renk.js)

out vec4 cikti;

const float PI = 3.14159265;
const float DISK_IC = ${DISK_IC.toFixed(1)};
const float DISK_DIS = ${DISK_DIS.toFixed(1)};
const float T_MIN = ${TABLO_T_MIN.toFixed(1)};
const float T_MAX = ${TABLO_T_MAX.toFixed(1)};
const float DISK_TEPE_R = 49.0 / 36.0 * DISK_IC;
const float DISK_TEPE_HAM = pow(pow(DISK_TEPE_R, -3.0) * (1.0 - sqrt(DISK_IC / DISK_TEPE_R)), 0.25);

${ORTAK}
vec3 diskRengi(float rDisk, float phiDisk, float g) {
  if (rDisk <= DISK_IC || rDisk > DISK_DIS) return vec3(0.0);
  float prof = pow(pow(rDisk, -3.0) * (1.0 - sqrt(DISK_IC / rDisk)), 0.25) / DISK_TEPE_HAM;
  // Model taban tepe sıcaklığı: 7200 K (kara cisim rengi g·T ile okunur, parlaklık g⁴)
  float T0 = 7200.0 * max(0.08, prof);
  float Tgor = T0 * max(0.05, g);
  // Gazın topakları (uydurma) yerel Kepler hızıyla dönüyor: uT, M cinsinden zaman. İki kopya sırayla
  // sönüp tazeleniyor, yoksa iç taraf daha hızlı döndüğü için desen sonsuza kadar sarılır.
  float topak = 0.0;
  for (int k = 0; k < 2; k++) {
    float tt = mod(uT + float(k) * 45.0, 90.0), a = phiDisk - (tt - 45.0) * pow(rDisk, -1.5);
    vec3 q = vec3(cos(a) * 3.2, sin(a) * 3.2, rDisk * 1.9 + float(k) * 31.0);
    topak += (1.0 - abs(tt / 45.0 - 1.0)) * (0.55 * deger(q) + 0.3 * deger(q * vec3(2.3, 2.3, 3.1)) + 0.15 * deger(q * vec3(5.1, 5.1, 7.3)));
  }
  float desen = 0.25 + 1.75 * smoothstep(0.22, 0.80, topak);
  float kenar = smoothstep(DISK_IC, DISK_IC + 0.35, rDisk) * smoothstep(DISK_DIS, DISK_DIS - 1.8, rDisk);
  float par = pow(max(0.0, g), 4.0) * pow(prof, 4.0) * desen * kenar * 1.15;
  return karaCisimRenk(Tgor) * par;
}

void main() {
  vec2 q = ((gl_FragCoord.xy - uKose) * 2.0 - uRes) / uRes.y * uTan;
  // Kamera yerel uzayından (x sağ, y yukarı, -z ileri) tetrad uzayına (d_r, d_θ, d_φ)
  vec3 dYerel = normalize(uBak * vec3(q, -1.0));
  float dr = dYerel.x;
  float dt = dYerel.y;
  float dp = dYerel.z;

  float st = sin(uTeta), ct = cos(uTeta);
  float sp = sin(uPhi), cp = cos(uPhi);
  vec3 er = vec3(st * cp, st * sp, ct);
  vec3 et = vec3(ct * cp, ct * sp, -st);
  vec3 ep = vec3(-sp, cp, 0.0);

  float r = uR;
  float u0 = 1.0 / r;
  float E, drDl, kTangT, kTangP, eCekim, eHiz;

  if (uKip == 2) {
    float beta = sqrt(2.0 / r);
    E = 1.0 + beta * dr;
    drDl = beta + dr;
    kTangT = dt;
    kTangP = dp;
    if (r > 2.0) {
      eCekim = sqrt(1.0 - 2.0 / r);
      eHiz = E / eCekim;
    } else {
      eCekim = 1.0;
      eHiz = E;
    }
  } else if (uKip == 1) {
    float f0 = sqrt(max(1e-6, 1.0 - 2.0 / r));
    float vOrb = 1.0 / sqrt(max(1e-6, r - 2.0));
    float gam = sqrt((r - 2.0) / max(1e-6, r - 3.0));
    eCekim = f0;
    eHiz = gam * (1.0 - vOrb * dp);
    E = eCekim * eHiz;
    drDl = dr * f0;
    kTangT = dt;
    kTangP = gam * (dp - vOrb);
  } else {
    float f0 = sqrt(max(1e-6, 1.0 - 2.0 / r));
    eCekim = f0;
    eHiz = 1.0;
    E = f0;
    drDl = dr * f0;
    kTangT = dt;
    kTangP = dp;
  }

  vec3 renk = vec3(0.0);
  int son = 2; // 0: gök, 1: disk, 2: ufuk
  vec3 gokYon = er;
  float gFak = 1.0;
  float diskR = 0.0;
  float diskPhi = 0.0;

  float tangMag = length(vec2(kTangT, kTangP));
  float L = r * tangMag;

  if (E > 1e-6) {
    if (L < 1e-6) {
      if (drDl > 0.0) {
        son = 0;
        gokYon = er;
        float pC = mix(1.0, eCekim, uCekim);
        float pH = mix(1.0, eHiz, uDoppler);
        gFak = 1.0 / max(1e-5, pC * pH);
      }
    } else {
      vec3 t0 = (kTangT * et + kTangP * ep) / tangMag;
      float Lz = -L * (er.x * t0.y - er.y * t0.x);
      float bPhi = Lz / E;

      float u = u0;
      float v = (-u0 * drDl) / tangMag;
      float phi = 0.0;
      float zOnce = er.z;
      bool iceride = u >= 0.5;
      float buk = 3.0 * uBukulme;

      for (int i = 0; i < ${SHADER_ADIM_MAX}; i++) {
        float h = min(${SHADER_H_MAX.toFixed(4)}, (0.09 * (u + 0.02)) / (abs(v) + 0.02) + 0.001);
        float k1u = v;
        float k1v = -u + buk * u * u;
        float uA = u + 0.5 * h * k1u;
        float k2u = v + 0.5 * h * k1v;
        float k2v = -uA + buk * uA * uA;
        float uB = u + 0.5 * h * k2u;
        float k3u = v + 0.5 * h * k2v;
        float k3v = -uB + buk * uB * uB;
        float uC = u + h * k3u;
        float k4u = v + h * k3v;
        float k4v = -uC + buk * uC * uC;

        float u2 = u + (h / 6.0) * (k1u + 2.0 * k2u + 2.0 * k3u + k4u);
        float v2 = v + (h / 6.0) * (k1v + 2.0 * k2v + 2.0 * k3v + k4v);
        float phi2 = phi + h;

        float zYeni = cos(phi2) * er.z + sin(phi2) * t0.z;
        if (zOnce * zYeni < 0.0 || (i > 0 && abs(zYeni) <= 1e-7 && abs(zOnce) > 1e-7)) {
          float s = zOnce / (zOnce - zYeni);
          float s2 = s * s, s3 = s2 * s;
          float uD = (2.0 * s3 - 3.0 * s2 + 1.0) * u
                   + (s3 - 2.0 * s2 + s) * h * v
                   + (-2.0 * s3 + 3.0 * s2) * u2
                   + (s3 - s2) * h * v2;
          if (uD > 0.0) {
            float rD = 1.0 / uD;
            if (rD >= DISK_IC && rD <= DISK_DIS) {
              float phiD = phi + s * h;
              vec3 pD = rD * (cos(phiD) * er + sin(phiD) * t0);
              son = 1;
              diskR = rD;
              diskPhi = atan(pD.y, pD.x);
              float omega = pow(rD, -1.5);
              float fD = sqrt(max(1e-6, 1.0 - 2.0 / rD));
              float fY = sqrt(max(1e-6, 1.0 - 3.0 / rD));
              float gamD = fD / fY;
              float payC = mix(1.0, fD, uCekim);
              float paydaC = mix(1.0, eCekim, uCekim);
              float dopD = mix(1.0, 1.0 / max(1e-4, gamD * (1.0 - omega * bPhi)), uDoppler);
              float paydaH = mix(1.0, eHiz, uDoppler);
              gFak = (payC * dopD) / max(1e-5, paydaC * paydaH);
              break;
            }
          }
        }

        if (u2 <= 0.0) {
          float s = u / max(1e-7, u - u2);
          for (int k = 0; k < 3; k++) {
            float s2 = s * s, s3 = s2 * s;
            float val = (2.0 * s3 - 3.0 * s2 + 1.0) * u + (s3 - 2.0 * s2 + s) * h * v + (-2.0 * s3 + 3.0 * s2) * u2 + (s3 - s2) * h * v2;
            float dv = (6.0 * s2 - 6.0 * s) * u + (3.0 * s2 - 4.0 * s + 1.0) * h * v + (-6.0 * s2 + 6.0 * s) * u2 + (3.0 * s2 - 2.0 * s) * h * v2;
            if (abs(dv) > 1e-7) s = clamp(s - val / dv, 0.0, 1.0);
          }
          float phiSon = phi + s * h;
          gokYon = normalize(cos(phiSon) * er + sin(phiSon) * t0);
          son = 0;
          float pC = mix(1.0, eCekim, uCekim);
          float pH = mix(1.0, eHiz, uDoppler);
          gFak = 1.0 / max(1e-5, pC * pH);
          break;
        }

        if (u2 >= 0.5 && (v2 > 0.0 || !iceride)) {
          son = 2;
          break;
        }

        u = u2;
        v = v2;
        phi = phi2;
        zOnce = zYeni;
      }
    }
  }

  float px = 2.0 * uTan / uRes.y;
  vec3 fx = dFdx(gokYon), fy = dFdy(gokYon);
  float e = son == 0 ? clamp(max(length(fx), length(fy)), px * 0.03, 0.45) : px;

  if (son == 1) {
    renk = diskRengi(diskR, diskPhi, gFak);
  } else if (son == 0) {
    // Gökyüzüne hafif Doppler/çekim parlaklık ve renk kayması (gok yıldızlarını görünür tutacak aralıkta)
    vec3 cGok = gok(gokYon, e);
    float gCl = clamp(gFak, 0.25, 3.0);
    vec3 tint = karaCisimRenk(6500.0 * gCl) / max(vec3(0.01), karaCisimRenk(6500.0));
    renk = cGok * tint * clamp(pow(gCl, 1.8), 0.15, 6.0);
  } else {
    renk = vec3(0.0);
  }

  renk *= uPoz;
  // ACES ton eşleme ve gamma
  renk = renk * (2.51 * renk + 0.03) / (renk * (2.43 * renk + 0.59) + 0.14);
  renk = pow(clamp(renk, 0.0, 1.0), vec3(1.0 / 2.2));
  renk += (h1(vec3(gl_FragCoord.xy, uT)) - 0.5) / 255.0;
  cikti = vec4(renk, 1.0);
}
`;
