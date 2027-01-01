// KOZMİK TAKVİM, AYLARIN İÇİ (v0.104.0). Her ayın penceresinde evrenin o zamanki hâli; hepsi matematikle çiziliyor, fotoğraf değil (Aralık'taki ve Eylül'deki küre dokuları hariç).
// Sarmal galaksiler kollarını arkadan sürükler (trailing). Evren saati tek yönlü akar.
export const AY_V = /* glsl */ `varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const AY_F = /* glsl */ `
precision highp float;
varying vec2 u; uniform float t; uniform int ay; uniform sampler2D dunya; uniform vec2 ilkGun;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
const mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * n2(p); p = R * p * 2.03 + 11.7; a *= 0.5; } return s; }
float sirt(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { float v = 1.0 - abs(2.0 * n2(p) - 1.0); s += a * v * v * v; p = R * p * 2.1 + 5.3; a *= 0.5; } return s; }
mat2 don(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 ton(vec3 c){ c = max(c, 0.0); return pow(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), vec3(0.9)); }

// Kozmik ağ: boşlukların (Voronoi hücreleri) arasında kalan duvarlar; üç boşluğun buluştuğu yer düğüm
vec3 ag(vec2 p){ vec2 i = floor(p), f = fract(p); vec3 m = vec3(9.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h1(i + g), h1(i + g + 31.7)); float d = length(g + o - f); if (d < m.x) m = vec3(d, m.x, m.y); else if (d < m.y) m = vec3(m.x, d, m.y); else if (d < m.z) m.z = d; } return m; }
// Sarmal galaksi: egim bakış açısı, sar kolların açıklığı, genc mavi genç yıldız payı
vec3 galaksi(vec2 p, float boy, float egim, float yon, float sar, float genc, float w){
  p = don(yon) * p / boy; p.y /= cos(egim); float r = length(p); if (r > 1.9) return vec3(0.0);
  float th = atan(p.y, p.x), f = 2.0 * (th - sar * log(r + 0.06)) + w; vec2 q = don(w * 0.5) * p;
  float ince = fbm(q * 5.0 + 3.0), lif = fbm(vec2(f * 0.8, r * 9.0) + q * 2.0), kol = pow(0.5 + 0.5 * cos(f + (ince - 0.5) * 2.2), 2.4), toz = pow(0.5 + 0.5 * cos(f + 0.95 + (lif - 0.5) * 2.4), 5.0);
  float disk = exp(-r * 2.7) * smoothstep(1.7, 0.5, r), gob = exp(-r * r * 46.0) * 2.1 + exp(-r * 9.0) * 1.1;
  vec3 c = mix(vec3(1.0, 0.72, 0.45), vec3(0.42, 0.62, 1.0), smoothstep(0.08, 0.6, r) * genc) * disk * (0.35 + 3.4 * kol * (0.35 + ince * 1.1));
  c += vec3(1.0, 0.28, 0.42) * disk * kol * pow(fbm(q * 17.0 + 9.0) * 1.35, 9.0) * 5.0 * genc;
  c *= 1.0 - 0.78 * toz * smoothstep(0.05, 0.18, r) * smoothstep(1.3, 0.4, r);
  return c + vec3(1.0, 0.8, 0.55) * gob;
}
vec3 parilti(vec2 p, vec3 c, float b){ float r = length(p) + 1e-4; float ok = exp(-abs(p.x) * 260.0 / b) * exp(-abs(p.y) * 22.0 / b) + exp(-abs(p.y) * 260.0 / b) * exp(-abs(p.x) * 22.0 / b); return c * (0.0011 * b * b / (r * r + 0.00012 * b) * exp(-r * 9.0 / b) + ok * 0.5); }
// Küre: merkez, yarıçap, güneş yönü; normal döner, dışarıda atmosfer payı
float kure(vec2 p, vec2 m, float r, out vec3 n){ vec2 d = (p - m) / r; float k = dot(d, d); n = k < 1.0 ? vec3(d, sqrt(1.0 - k)) : vec3(normalize(d), 0.0); return (1.0 - sqrt(k)) * r; }
vec3 gezegen(vec2 p, int tur){
  vec3 n, L = normalize(vec3(-0.55, 0.62, 0.42)); float d = kure(p, vec2(0.16, -1.02), 1.22, n); vec3 hava = tur == 0 ? vec3(1.0, 0.56, 0.3) : vec3(0.32, 0.6, 1.0), c = vec3(0.0);
  float isik = smoothstep(-0.18, 0.55, dot(n, L));
  if (d > 0.0) {
    vec2 q = vec2(atan(n.x, n.z) + t * 0.008, asin(clamp(n.y, -1.0, 1.0))) * 2.6; float y = fbm(q * 1.7 + (tur == 0 ? 4.0 : 21.0)), ay2 = fbm(q * 6.0 + 2.0);
    float kara = smoothstep(0.55, 0.585, y + (ay2 - 0.5) * 0.16); vec3 deniz = tur == 0 ? vec3(0.05, 0.16, 0.13) : vec3(0.015, 0.1, 0.26), toprak = tur == 0 ? vec3(0.2, 0.1, 0.06) : vec3(0.36, 0.24, 0.16);
    c = mix(deniz, toprak * (0.5 + ay2), kara); vec3 yy = normalize(L + vec3(0, 0, 1)); c += (1.0 - kara) * pow(max(dot(n, yy), 0.0), 60.0) * vec3(1.0, 0.85, 0.65) * 0.55;
    float bulut = smoothstep(0.5, 0.78, fbm(q * vec2(2.2, 4.0) + vec2(t * 0.01, 0) + 2.2 * fbm(q * 1.5 + 7.0))); c = mix(c, tur == 0 ? vec3(0.85, 0.6, 0.42) : vec3(0.95), bulut * 0.8) * isik * 1.5;
    if (tur == 0) c += vec3(1.0, 0.22, 0.04) * kara * smoothstep(0.66, 0.84, sirt(q * 3.0 + 3.0)) * 1.6;
    c += hava * pow(1.0 - n.z, 3.0) * isik * 1.3;
  } else c += hava * exp(d * 26.0) * isik * 1.1;
  return c;
}
void main(){
  vec2 p = (u - 0.5) * vec2(1.4545, 1.0); vec3 c = vec3(0.0);
  if (ay == 0) { // patlama, sonra karanlık, en sağda ilk yıldızlar
    vec2 d = (u - ilkGun) * vec2(1.4545, 1.0); float r = length(d), a = atan(d.y, d.x), is = fbm(vec2(a * 5.0, r * 2.2 - t * 0.12)) , duman = fbm(d * 4.0 - vec2(t * 0.03, 0.0) + is);
    c = vec3(1.0, 0.93, 0.82) * 0.03 / (r * r + 0.009) + vec3(1.0, 0.55, 0.2) * exp(-r * 3.1) * (0.5 + 2.2 * is * duman) * 1.5 + vec3(0.8, 0.12, 0.05) * exp(-r * 2.0) * duman * 0.9;
    c *= smoothstep(1.25, 0.1, r); c += vec3(0.05, 0.07, 0.17) * fbm(p * 3.0 + 8.0) * smoothstep(0.5, 1.1, r);
    c += parilti(p - vec2(0.5, 0.2), vec3(0.55, 0.72, 1.0), 1.5) + parilti(p - vec2(0.3, -0.27), vec3(0.6, 0.76, 1.0), 1.0) + parilti(p - vec2(0.62, -0.16), vec3(0.5, 0.68, 1.0), 1.15);
  } else if (ay == 1) { // küçük, biçimsiz ilk galaksiler
    c = vec3(0.03, 0.04, 0.12) * (0.4 + 1.6 * fbm(p * 2.5)); for (int i = 0; i < 7; i++) { float k = float(i); vec2 m = i == 0 ? vec2(-0.5, 0.24) : i == 1 ? vec2(-0.16, -0.05) : i == 2 ? vec2(0.19, 0.27) : i == 3 ? vec2(0.52, 0.02) : i == 4 ? vec2(0.24, -0.3) : i == 5 ? vec2(-0.55, -0.2) : vec2(-0.2, -0.38); vec2 q = don(k * 2.1) * (p - m); q.y *= 1.5 + h1(vec2(k, 1.0)); float s = 0.055 + 0.055 * h1(vec2(k, 9.0)), r = length(q) / s, b = fbm(q / s * 2.2 + k * 7.0 + t * 0.01); c += (vec3(0.35, 0.55, 1.0) * exp(-r * 1.9) * smoothstep(0.25, 0.75, b) * 2.6 + vec3(0.9, 0.92, 1.0) * exp(-r * r * 9.0) * 0.9 + vec3(1.0, 0.3, 0.5) * exp(-r * 2.2) * smoothstep(0.58, 0.78, fbm(q / s * 5.0 + k)) * 2.0); }
  } else if (ay == 2) { // yıldız doğumunun tepesi: her yanda genç, mavi, pembe bulutlu galaksiler
    c = vec3(0.05, 0.03, 0.1) * (0.3 + 1.5 * fbm(p * 2.0 + 3.0)); c += galaksi(p - vec2(-0.3, 0.08), 0.42, 0.75, 0.5, 2.3, 1.35, t * 0.05) * 1.25; c += galaksi(p - vec2(0.42, -0.2), 0.27, 0.35, 2.0, 1.9, 1.35, t * 0.06 + 2.0) * 1.2; c += galaksi(p - vec2(0.45, 0.3), 0.16, 1.05, -0.5, 2.4, 1.3, t * 0.06) * 1.2; c += galaksi(p - vec2(-0.02, -0.37), 0.12, 0.9, 1.0, 2.0, 1.3, t * 0.06) * 1.1;
  } else if (ay == 3) { // Gaia-Enceladus: küçük galaksi büyüğe karışıyor, arkasında yıldız akıntısı
    c = vec3(0.02, 0.03, 0.08) * (0.4 + fbm(p * 2.0)); vec2 a = p - vec2(-0.16, -0.03); c += galaksi(a, 0.5, 0.95, 0.35, 2.1, 0.9, t * 0.05) * 1.2;
    float r = length(a * vec2(1.0, 1.25)), th = atan(a.y * 1.25, a.x), iz = exp(-pow((r - 0.2 - 0.085 * (th + 3.1416)) / (0.02 + 0.006 * (th + 3.1416)), 2.0)) * smoothstep(-3.1, 0.2, th) ; c += vec3(1.0, 0.66, 0.42) * iz * (0.25 + 0.9 * fbm(p * 9.0 + 2.0)) * 0.6; c += galaksi(p - vec2(0.43, 0.25), 0.16, 0.5, 0.8, 1.7, 0.5, t * 0.06) * 1.5;
  } else if (ay == 4) { // disk oturuyor: geniş, sakin bir sarmal
    c = vec3(0.02, 0.03, 0.09) * (0.3 + fbm(p * 2.0 + 1.0)); c += galaksi(p - vec2(0.03, 0.0), 0.78, 0.82, 0.32, 2.5, 1.1, t * 0.04) * 1.35;
  } else if (ay == 5) { // kenardan bakış: toz şeridi
    c = vec3(0.02, 0.025, 0.07) * (0.3 + fbm(p * 2.0 + 5.0)); vec2 q = don(-0.2) * p; float x = abs(q.x), ince = fbm(vec2(q.x * 7.0 + t * 0.01, q.y * 20.0)); float y = q.y + (ince - 0.5) * 0.02; c += mix(vec3(1.0, 0.76, 0.5), vec3(0.55, 0.68, 1.0), smoothstep(0.1, 0.55, x)) * exp(-x * 2.6) * exp(-abs(y) * mix(13.0, 30.0, smoothstep(0.0, 0.4, x))) * (0.8 + ince) * 2.3; c += vec3(1.0, 0.8, 0.55) * exp(-dot(q * vec2(1.0, 1.5), q * vec2(1.0, 1.5)) * 42.0) * 1.7;
    float toz = exp(-pow((q.y + 0.004 + (fbm(vec2(q.x * 9.0, 2.0)) - 0.5) * 0.03) / (0.012 + 0.012 * ince), 2.0)) * smoothstep(0.75, 0.35, x); c *= 1.0 - 0.9 * toz; c += vec3(1.0, 0.3, 0.4) * smoothstep(0.66, 0.85, fbm(q * vec2(16.0, 40.0))) * exp(-abs(q.y) * 60.0) * exp(-x * 2.0) * 0.8;
  } else if (ay == 6) { // kozmik ağ, aralar açılıyor
    c = vec3(0.012, 0.012, 0.045); for (int k = 0; k < 3; k++) { float K = float(k), o = 1.0 - K * 0.27; vec2 q = p * (2.3 + 1.5 * K - 0.04 * sin(t * 0.05)) + 9.0 * K + 3.0; q += 0.3 * (vec2(fbm(q * 1.3), fbm(q * 1.3 + 7.0)) - 0.5); vec3 m = ag(q); float kum = pow(fbm(q * 9.0) * 1.5, 3.0), lif = exp(-(m.y - m.x) * 17.0), dug = exp(-(m.z - m.x) * 11.0);
      c += o * (vec3(0.17, 0.16, 0.6) * exp(-(m.y - m.x) * 5.0) * 0.5 + mix(vec3(0.45, 0.35, 1.0), vec3(1.0, 0.62, 0.4), dug) * lif * (0.15 + kum) * 0.85 + vec3(1.0, 0.78, 0.5) * dug * dug * (0.3 + kum) * 1.5); }
  } else if (ay == 7) { // Güneş'in doğacağı bulut
    vec2 q = p * 1.5 + vec2(1.0, 4.0); float a = fbm(q + t * 0.004), b = fbm(q + 2.6 * vec2(a, fbm(q + 5.2)) + 1.7), e = fbm(q * 2.0 + 3.2 * b); c = mix(vec3(0.02, 0.05, 0.09), vec3(0.06, 0.42, 0.52), smoothstep(0.25, 0.7, b)); c = mix(c, vec3(0.95, 0.42, 0.2), smoothstep(0.42, 0.78, e) * smoothstep(0.6, -0.5, p.y)); c += vec3(1.0, 0.75, 0.5) * pow(smoothstep(0.5, 0.95, b * 0.55 + e * 0.6), 3.0) * 1.6;
    float kara = smoothstep(0.02, -0.16, p.y + 0.36 - 1.15 * pow(fbm(vec2(p.x * 2.6 + 4.0, 1.0 + p.y * 0.5)), 2.2) - 0.12 * fbm(p * 8.0)); c = mix(c * 1.35, vec3(0.05, 0.026, 0.024) + vec3(0.3, 0.13, 0.06) * pow(fbm(p * 6.0 + 3.0), 2.5), kara); c += vec3(1.0, 0.55, 0.25) * exp(-pow((kara - 0.35) * 5.0, 2.0)) * 0.35; c += parilti(p - vec2(-0.32, 0.24), vec3(0.8, 0.9, 1.0), 1.7) + parilti(p - vec2(0.36, 0.3), vec3(1.0, 0.85, 0.7), 1.1);
  } else if (ay == 8) { // genç Güneş ve gezegenlerin doğduğu disk
    vec2 q = don(0.16) * (p - vec2(0.0, 0.02)); float ry = q.y / 0.34, r = length(vec2(q.x, ry)), th = atan(ry, q.x); vec2 s = don(-t * 0.05 / (0.2 + r)) * vec2(q.x, ry); float g = fbm(vec2(r * 20.0, 1.0)) * 0.6 + 0.55 * fbm(s * 6.0), bos = 1.0 - 0.85 * exp(-pow((r - 0.36) / 0.022, 2.0)) - 0.8 * exp(-pow((r - 0.53) / 0.03, 2.0));
    c = mix(vec3(1.0, 0.72, 0.36), vec3(0.72, 0.22, 0.1), smoothstep(0.1, 0.62, r)) * exp(-r * 2.9) * smoothstep(0.84, 0.55, r) * smoothstep(0.05, 0.12, r) * g * bos * 5.0 * (1.0 + 0.3 * (-ry) / (r + 0.1)); c += vec3(0.04, 0.03, 0.07) * fbm(p * 2.0 + 2.0);
    float k = length(p - vec2(0.0, 0.02)); c += vec3(1.0, 0.86, 0.6) * (0.006 / (k * k + 0.0009) * exp(-k * 7.0) + exp(-k * 7.0) * 0.5); c += parilti(vec2(0.36 * cos(0.9 - t * 0.06), 0.34 * 0.36 * sin(0.9 - t * 0.06)) * -1.0 + q * 1.0, vec3(1.0, 0.8, 0.6), 0.45);
  } else if (ay == 9) { c = gezegen(p, 0); c += vec3(0.05, 0.03, 0.05) * fbm(p * 2.0);
  } else if (ay == 10) { c = gezegen(p, 1); c += vec3(0.02, 0.03, 0.07) * fbm(p * 2.0);
  } else { // bugünün Dünyası
    vec3 n, L = normalize(vec3(-0.62, 0.5, 0.5)); float d = kure(p, vec2(0.2, -0.1), 0.5, n), is = smoothstep(-0.12, 0.5, dot(n, L)); if (d > 0.0) { vec3 m = n; m.yz = don(-0.45) * m.yz; vec2 q = vec2(0.5 + (atan(m.x, m.z) + 0.55 + t * 0.02) / 6.28318, 0.5 + asin(clamp(m.y, -1.0, 1.0)) / 3.14159); vec3 k = pow(textureGrad(dunya, q, vec2(0.0012, 0.0), vec2(0.0, 0.0024)).rgb, vec3(1.5)); c = k * is * 1.35; c += vec3(0.3, 0.58, 1.0) * pow(1.0 - n.z, 2.6) * is * 1.3; } else c += vec3(0.3, 0.58, 1.0) * exp(d * 24.0) * is * 0.9; c += vec3(0.02, 0.025, 0.07) * fbm(p * 2.0 + 4.0);
  }
  c += (h1(gl_FragCoord.xy) - 0.5) / 200.0; gl_FragColor = vec4(ton(c), 1.0);
}`;
