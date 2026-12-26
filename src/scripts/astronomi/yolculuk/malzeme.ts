// MALZEME SAHNESİ: bulunduğun yarıçapta, gezegenin dilimine içeriden bakış. Ekranın yukarısı dışarı, aşağısı merkez.
// Her piksel kendi yarıçapına (ρ) göre bir katmana düşer; katman sınırları böylece gezegenin eğriliğiyle, yay olarak görünür.
//
// Akkor katmanlarda renk yerel sıcaklıktan hesaplanır (akkor()); soğuk yerlerin farkı görünsün diye abartılıdır.
// Dokular yalnız görüntüdür; sıcaklığı olan tek şey ışımadır: renk Planck rengi (isinim.ts, 10 000 K'ın üstünde sabit),
// parlaklık sıcaklıkla artar. Hücre, damar ve tane desenleri gerçek ölçekli çizim değildir: yalnız o malzemenin ne tür bir
// hareket yaptığını (yükselen/batan hücre, akan sıvı, kıvrılan katı) gösterir. Yakınlaşınca görünen ince ayrıntı gösterim amaçlıdır.
import * as THREE from 'three';
import type { Profil } from './profil.ts';
import { isinimRengiSRGB, parlaklik } from './isinim.ts';

const LUT_N = 1024;

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uT;
uniform float uR;        // kameranın yarıçapı (R birimi)
uniform float uH;        // ekranın yarı yüksekliği (R birimi)
uniform float uKayma;    // yatayda gezinme (R birimi)
uniform sampler2D uLut;  // rgb: ışıma rengi, a: parlaklık
uniform sampler2D uIsi;  // sıcaklık (log) → ışıma rengi
uniform float uSinir[8]; // katmanların dış yarıçapı, içten dışa
uniform float uTip[8];
uniform float uEt[8];    // 0 ölçülen, 1 model, 2 tahmin (sınır çizgisi biçimi)
uniform int uN;
uniform float uOkt;
uniform float uKontrast;
uniform float uMikro;
uniform float uDonuk;    // 1: animasyon durdu

float h13(vec3 p){ p = fract(p*0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x+p.y)*p.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x), mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x), mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x), f.y), f.z);
}
// pxn: bu uzayda bir pikselin boyu. Piksele sığmayan oktavlar yumuşakça kapanır (titreşim ve kirlenme olmasın).
float fbm(vec3 p, float pxn){
  float s = 0.0, a = 0.5, f = 1.0;
  for (int k = 0; k < 12; k++) {
    if (float(k) >= uOkt) break;
    float w = 1.0 - smoothstep(0.12, 0.5, pxn * f);
    s += w * a * (vn(p * f + float(k) * 17.3) - 0.5);
    a *= 0.5; f *= 2.0;
  }
  return 0.5 + s * 1.15;
}
// Voronoi: x = en yakın uzaklık, y = ikinci en yakın, z = hücre numarası. Noktalar zamanla kayar (yükselen/batan hücreler).
vec3 vor(vec2 p, float t){
  vec2 ip = floor(p), fp = fract(p);
  float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = h22(ip + g);
    o = 0.5 + 0.42 * sin(t * (0.4 + 0.6 * o.yx) + 6.2831 * o);
    float d = length(g + o - fp);
    if (d < d1) { d2 = d1; d1 = d; id = h13(vec3(ip + g, 3.0)); }
    else if (d < d2) d2 = d;
  }
  return vec3(d1, d2, id);
}

// Akkor malzeme: renk ve parlaklık YEREL sıcaklıktan gelir. x: 0 en soğuk, 1 en sıcak yer; oyn: soğuk yerin ne kadar
// soğuk çizildiği (gösterim için abartılı). Parlaklık oranı Planck'ın 550 nm'deki oranıdır: exp(-26200 K · (1/T − 1/T_sıcak)),
// ekran için 0,33 kuvvetiyle kodlanır. Soğuk şerit bu yüzden grileşmez, turuncuya döner. Koyu yerler aynı rengin
// doygun hâliyle çizilir (gösterim kodlaması); 10⁴ K'ın çok üstünde renk değişmediği için farkı yalnız bu anlatır.
vec3 akkor(vec4 L, float x, float oyn){
  x = clamp(x, 0.0, 1.0);
  float T0 = 700.0 * exp(L.a * 10.26);
  float Ts = T0 * 1.1, T = T0 * mix(1.0 - oyn, 1.1, x);
  float a = log(max(T, 701.0) / 700.0) / 10.26;
  vec3 c = texture2D(uIsi, vec2(clamp(a, 0.0005, 0.9995), 0.5)).rgb;
  float g = pow(exp(-26200.0 * (1.0 / T - 1.0 / Ts)), 0.33);
  float derin = smoothstep(1.2e4, 3.0e4, T0);
  c = pow(c, vec3(1.0 + mix(1.5, 5.0, derin) * (1.0 - x)));
  g *= mix(1.0, mix(0.3, 1.0, x), derin);
  return c * g * mix(0.86, 0.97, L.a);
}

vec3 sinirCizgi(float rho, float px, float t, vec3 col){
  for (int i = 0; i < 8; i++) {
    if (i >= uN) break;
    float d = abs(rho - uSinir[i]) / px;
    float et = uEt[i];
    if (et < 0.5) {            // ölçülen: ince, keskin, parlak çizgi
      col = mix(col, vec3(0.93, 0.98, 1.0), 0.9 * (1.0 - smoothstep(0.6, 1.6, d)));
    } else if (et < 1.5) {     // model: ince çizgi, kesikli
      float ph = 0.5 + 0.5 * sin(gl_FragCoord.x * 0.35);
      col = mix(col, vec3(0.65, 0.78, 1.0), 0.75 * (1.0 - smoothstep(0.5, 1.4, d)) * step(0.35, ph));
    } else {                   // tahmin: keskin çizgi çizilmez; geniş, lekeli, belirsiz bir bant
      float n = vn(vec3(gl_FragCoord.xy * 0.05, t * 0.1));
      float w = 26.0;
      col = mix(col, vec3(1.0, 0.62, 0.25), 0.28 * exp(-d * d / (w * w)) * (0.6 + 0.4 * n));
    }
  }
  return col;
}

void main(){
  vec2 q = (vUv * 2.0 - 1.0);
  vec2 P = vec2(q.x * uH * uRes.x / uRes.y + uKayma, uR + q.y * uH);
  float rho = length(P);
  float px = 2.0 * uH / uRes.y;
  float t = uDonuk > 0.5 ? 0.0 : uT;
  float phi = atan(P.x, P.y);
  vec3 col = vec3(0.0);

  if (rho > uSinir[uN - 1]) {
    // gezegenin dışı: boşluk
    float d = (rho - uSinir[uN - 1]) / px;
    col = vec3(0.016, 0.018, 0.043);
    vec4 yuz = texture2D(uLut, vec2(0.9995, 0.5));   // yüzey akkorsa ışığı kenardan taşar (kameranın saçtığı ışık)
    col += yuz.rgb * vec3(1.0, 0.72, 0.45) * smoothstep(0.05, 0.2, yuz.a) * (0.5 * exp(-d / 14.0) + 0.16 * exp(-d / 110.0));
    gl_FragColor = vec4(sinirCizgi(rho, px, t, col), 1.0);
    return;
  }

  int k = uN - 1;
  for (int i = 0; i < 8; i++) { if (i < uN && rho <= uSinir[i]) { k = i; break; } }
  float tip = uTip[0];
  for (int i = 0; i < 8; i++) if (i == k) tip = uTip[i];
  vec4 L = texture2D(uLut, vec2(clamp(rho, 0.0, 0.9999), 0.5));
  float B = pow(L.a, 0.5);
  float isik = 0.0;          // 1: renk akkor() ile hazır, omuz uygulanmaz

  if (tip < 0.5) {            // 0 çekirdek plazması: yoğun, çalkantılı, ince parlak damarlı (füzyon bölgesi)
    float f = 22.0; vec3 s = vec3(P * f, t * 0.05);
    float a = fbm(s, px * f);
    vec3 s2 = s + vec3(a * 1.6, fbm(s + 7.3, px * f) * 1.6, 0.0);
    float n = fbm(s2 * 2.0, px * f * 2.0);
    float rid = 1.0 - abs(2.0 * fbm(s2 * 4.0 + 3.1, px * f * 4.0) - 1.0);
    float rid2 = 1.0 - abs(2.0 * fbm(s2 * 9.0 + 1.7, px * f * 9.0) - 1.0);
    float v = 0.28 + 1.0 * smoothstep(0.25, 0.8, n) + 0.55 * pow(rid, 5.0) + 0.3 * pow(rid2, 6.0);
    col = akkor(L, 0.08 + 0.62 * v, 0.3); isik = 1.0;
  } else if (tip < 1.5) {     // 1 ışınım plazması: sakin ve düzgün; taşınım yok, yalnız yarıçapla değişen hafif katmanlaşma
    vec3 s = vec3(rho * 90.0, phi * rho * 9.0 + t * 0.01, t * 0.03);
    float a = fbm(s, px * 90.0);
    float b = fbm(vec3(P * 70.0, t * 0.04), px * 70.0);
    float kabuk = 0.5 + 0.5 * sin(rho * 520.0 + 7.0 * (a - 0.5));
    float v = 0.5 + 0.55 * (a - 0.5) + 0.07 * (kabuk - 0.5) + 0.5 * (b - 0.5);
    col = akkor(L, v, 0.3); isik = 1.0;
  } else if (tip < 2.5 || tip < 3.5) {   // 2 taşınım hücreleri, 3 taneler (granül)
    bool tane = tip > 2.5 || (uH < 0.01 && rho > 0.99);   // yüzeyin hemen altında hücreler taneler kadar küçüktür
    float f = tane ? 1.0 / 0.0014 : mix(34.0, 9.0, smoothstep(1.0, 0.72, rho));
    vec2 w = vec2(fbm(vec3(P * f * 0.35, t * 0.03), px * f * 0.35), fbm(vec3(P * f * 0.35 + 5.2, t * 0.03), px * f * 0.35)) - 0.5;
    vec3 v = vor(P * f + w * 1.6, t * 0.6);
    float merkez = 1.0 - smoothstep(0.05, 0.62, v.x);
    float serit = smoothstep(0.02, 0.22, v.y - v.x);
    float ince = fbm(vec3(P * f * 4.0, t * 0.05), px * f * 4.0) - 0.5;
    float x = mix(0.28, 1.0, serit) * (0.55 + 0.55 * merkez) + 0.22 * ince * serit;
    x = max(mix(1.0, x, uKontrast), 0.02);
    col = akkor(L, x * (0.88 + 0.2 * v.z), 0.66); isik = 1.0;
  } else if (tip < 4.5) {     // 4 katı demir: ince taneli, kristalleri dönme eksenine (dikey) dizili (sismik anizotropi)
    vec2 e = vec2(P.x * 260.0, P.y * 70.0);                       // eksen boyunca uzamış taneler
    float g1 = fbm(vec3(e, 1.0), px * 260.0);
    float g2 = fbm(vec3(e * vec2(2.7, 2.2) + 4.0, 2.0), px * 260.0 * 2.7);
    float lif = 1.0 - abs(2.0 * g2 - 1.0);
    float genis = fbm(vec3(P * 9.0, t * 0.01), px * 9.0);
    float v = 0.1 + 0.75 * g1 + 0.35 * pow(lif, 4.0) + 0.5 * (genis - 0.5);
    col = akkor(L, v, 0.36); isik = 1.0;
  } else if (tip < 5.5) {     // 5 sıvı demir: akan, burgaç burgaç, parlak damarlı
    vec2 p = P * 15.0;
    float zt = t * 0.22;
    vec2 a = vec2(fbm(vec3(p, zt), px * 15.0), fbm(vec3(p + 5.2, zt + 1.3), px * 15.0));
    vec2 b = vec2(fbm(vec3(p + 3.0 * a + vec2(1.7, 9.2), zt * 0.8), px * 15.0), fbm(vec3(p + 3.0 * a + vec2(8.3, 2.8), zt * 0.8), px * 15.0));
    float f = fbm(vec3(p + 4.0 * b, zt * 0.6), px * 15.0);
    float rid = pow(1.0 - abs(2.0 * f - 1.0), 5.0);
    float m = smoothstep(0.18, 0.9, f);
    col = akkor(L, 0.05 + 0.75 * m + 0.4 * rid, 0.34); isik = 1.0;
  } else if (tip < 6.5) {     // 6 manto kayası: katı, ağır ağır kıvrılan katmanlar; taneli; sıcaklık farkı hafif ışıma farkı yapar
    vec2 p = P * 7.0;
    vec2 w = vec2(fbm(vec3(p * 0.9, t * 0.004), px * 6.0), fbm(vec3(p * 0.9 + 9.1, t * 0.004), px * 6.0)) - 0.5;
    float s1 = sin((p.y * 2.6 + 9.0 * w.x + 6.0 * w.y) * 3.1416);
    float s2 = sin((p.y * 11.0 + 24.0 * w.y - 14.0 * w.x + 2.0 * s1) * 3.1416);
    float bant = 0.5 + 0.3 * s1 + 0.2 * s2;
    float tane = fbm(vec3(P * 240.0, 2.0), px * 240.0);
    float tane2 = fbm(vec3(P * 1100.0, 4.0), px * 1100.0);
    vec3 kaya = mix(vec3(0.07, 0.05, 0.045), vec3(0.34, 0.22, 0.16), clamp(bant, 0.0, 1.0)) * (0.55 + 0.9 * tane) * (0.8 + 0.4 * tane2);
    float sicak = fbm(vec3(P * 5.5, t * 0.01), px * 5.5);               // geniş ölçekli sıcak/soğuk lekeleri
    float isi = (0.25 + 1.5 * B) * (0.45 + 1.1 * sicak);
    col = kaya * (0.35 + 0.9 * B) + L.rgb * isi * (0.35 + 0.65 * tane) * 0.75;
  } else if (tip < 7.5) {     // 7 kabuk kayası: yüzeye paralel ince tortul katmanlar, ara sıra faylar, tane tane; soğuk
    float kv = fbm(vec3(P * 800.0, 5.0), px * 800.0);
    float s = sin((rho * 5200.0 + 14.0 * (fbm(vec3(P * 150.0, 1.0), px * 150.0) - 0.5)) * 3.1416);
    float s3 = sin((rho * 21000.0 + 30.0 * (kv - 0.5)) * 3.1416);
    float bant = 0.5 + 0.35 * s + 0.15 * s3;
    float tane = fbm(vec3(P * 5200.0, 2.0), px * 5200.0);
    float fay = 1.0 - smoothstep(0.0, 0.004, abs(fbm(vec3(P * 55.0, 8.0), px * 55.0) - 0.5) - 0.0);
    col = mix(vec3(0.16, 0.13, 0.11), vec3(0.46, 0.38, 0.29), clamp(bant, 0.0, 1.0)) * (0.5 + 0.9 * tane);
    col *= 1.0 - 0.55 * fay;
    col += L.rgb * L.a * 0.6;
  } else if (tip < 8.5) {     // 8 seyrelmiş çekirdek: sıvı hidrojenin içinde, merkeze doğru çoğalan koyu ağır madde lekeleri (YORUM)
    float rA = 0.0, rU = uSinir[0];
    for (int i = 0; i < 8; i++) if (i == k) { rU = uSinir[i]; rA = i > 0 ? uSinir[i - 1] : 0.0; }
    float Z = clamp(1.0 - (rho - rA) / max(rU - rA, 1e-6), 0.0, 1.0);   // ağır madde oranı: merkezde çok, üstte yok (gradyan yorumu)
    vec2 p = P * 20.0; float zt = t * 0.12;
    vec2 a = vec2(fbm(vec3(p, zt), px * 20.0), fbm(vec3(p + 5.2, zt + 1.3), px * 20.0));
    float f = fbm(vec3(p + 3.0 * a, zt * 0.7), px * 20.0);
    float agir = smoothstep(0.62 - 0.38 * Z, 0.86 - 0.3 * Z, fbm(vec3(p * 1.7 + 11.0, zt * 0.5), px * 34.0));
    col = akkor(L, 0.1 + 0.7 * smoothstep(0.2, 0.85, f), 0.34);
    col = mix(col, vec3(0.2, 0.17, 0.25) * (0.5 + 0.9 * f), agir * (0.25 + 0.7 * Z));
    isik = 1.0;
  } else if (tip < 9.5) {     // 9 sıvı metalik hidrojen: iletken, akışkan; geniş ve yavaş burgaçlar, gümüşi parıltı
    vec2 p = P * 9.0; float zt = t * 0.16;
    vec2 a = vec2(fbm(vec3(p, zt), px * 9.0), fbm(vec3(p + 5.2, zt + 1.3), px * 9.0));
    vec2 b = vec2(fbm(vec3(p + 3.0 * a + vec2(1.7, 9.2), zt * 0.8), px * 9.0), fbm(vec3(p + 3.0 * a + vec2(8.3, 2.8), zt * 0.8), px * 9.0));
    float f = fbm(vec3(p + 4.0 * b, zt * 0.6), px * 9.0);
    float rid = pow(1.0 - abs(2.0 * f - 1.0), 6.0);
    col = akkor(L, 0.08 + 0.72 * smoothstep(0.18, 0.9, f) + 0.35 * rid, 0.34);
    col = mix(col, vec3(dot(col, vec3(0.333))) * vec3(0.92, 0.97, 1.1), 0.35);   // metal: renk doygunluğu düşer
    isik = 1.0;
  } else {                    // 10 moleküler hidrojen, gazdan sıvıya: aynı akışkan; üstte (seyrek) şeritli ve ince, derinde yoğun ve pürüzsüz
    float sivi = smoothstep(0.03, 0.14, L.a);   // yalnız GÖRÜNÜM kodlaması: sıcaklık arttıkça gaz → sıvı; gerçekte sürekli, sınırı yok
    float gx = fbm(vec3(P.x * 5.0, P.y * 70.0, t * 0.02), px * 70.0);
    float gaz = 0.35 + 0.6 * smoothstep(0.25, 0.8, gx);
    float sv = fbm(vec3(P * 12.0, t * 0.06), px * 12.0);
    float svV = 0.25 + 0.55 * smoothstep(0.2, 0.85, sv);
    col = akkor(L, mix(gaz, svV, sivi), 0.5); isik = 1.0;
  }
  // yakın çekimde ince, aynı türden mikro ayrıntı (gösterim amaçlı; ölçülmüş yapı değil)
  float mik = fbm(vec3(P / px * 0.0035, t * 0.02), 0.0016) - 0.5;
  col *= 1.0 + uMikro * 0.55 * mik;

  col = sinirCizgi(rho, px, t, col);
  // yumuşak omuz, parlaklık üzerinden: ışıma renginin tonu (Planck rengi) beyaza kaçmadan korunur
  float Y = dot(col, vec3(0.299, 0.587, 0.114));
  if (isik < 0.5) col *= (1.0 - exp(-1.2 * Y)) / max(Y, 1e-4);
  col *= 1.0 - 0.28 * dot(q, q) * 0.5;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export interface MalzemeSahnesi {
  canvas: HTMLCanvasElement;
  ayarla(p: Profil): void;
  ciz(durum: { r: number; H: number; zaman: number; kayma?: number; kontrast?: number; mikro?: number; donuk?: boolean }): void;
  kalite(dusuk: boolean): void;
  boyutla(): void;
  yokEt(): void;
}

export function malzemeKur(kap: HTMLElement): MalzemeSahnesi {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  kap.prepend(renderer.domElement);
  const sahne = new THREE.Scene();
  const kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const lutVeri = new Float32Array(LUT_N * 4);
  const lut = new THREE.DataTexture(lutVeri, LUT_N, 1, THREE.RGBAFormat, THREE.FloatType);
  lut.minFilter = lut.magFilter = THREE.NearestFilter;
  lut.needsUpdate = true;
  const isiVeri = new Float32Array(LUT_N * 4);
  for (let i = 0; i < LUT_N; i++) isiVeri.set([...isinimRengiSRGB(700 * Math.exp(((i + 0.5) / LUT_N) * 10.26)), 1], i * 4);
  const isi = new THREE.DataTexture(isiVeri, LUT_N, 1, THREE.RGBAFormat, THREE.FloatType);
  isi.minFilter = isi.magFilter = THREE.NearestFilter;
  isi.needsUpdate = true;
  const sinir = new Array(8).fill(1), tip = new Array(8).fill(0), et = new Array(8).fill(0);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uR: { value: 1 }, uH: { value: 0.2 }, uKayma: { value: 0 },
      uLut: { value: lut }, uIsi: { value: isi }, uSinir: { value: sinir }, uTip: { value: tip }, uEt: { value: et }, uN: { value: 3 },
      uOkt: { value: 9 }, uKontrast: { value: 1 }, uMikro: { value: 0 }, uDonuk: { value: 0 },
    },
    depthTest: false, depthWrite: false,
  });
  sahne.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  let dusuk = false;

  function boyutla() {
    const w = kap.clientWidth, h = kap.clientHeight;
    if (!w || !h) return;
    const oran = Math.min(window.devicePixelRatio || 1, 2) * (dusuk ? 0.5 : 1);
    renderer.setPixelRatio(oran);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mat.uniforms.uRes.value.set(w * oran, h * oran);
  }
  const izleyici = new ResizeObserver(boyutla);
  izleyici.observe(kap);
  boyutla();

  return {
    canvas: renderer.domElement,
    ayarla(p) {
      for (let i = 0; i < LUT_N; i++) {
        const o = p.ornekle((i + 0.5) / LUT_N, 'dis');
        const [r, g, b] = isinimRengiSRGB(o.T);
        lutVeri.set([r, g, b, parlaklik(o.T)], i * 4);
      }
      lut.needsUpdate = true;
      const n = p.katmanlar.length;
      for (let i = 0; i < 8; i++) {
        const k = p.katmanlar[Math.min(i, n - 1)];
        sinir[i] = k.dis; tip[i] = k.malzeme;
        et[i] = k.sinir === 'olculen' ? 0 : k.sinir === 'model' ? 1 : 2; // i. katmanın dış sınırının ne kadar bilindiği
      }
      mat.uniforms.uN.value = n;
    },
    ciz({ r, H, zaman, kayma = 0, kontrast = 1, mikro = 0, donuk = false }) {
      const u = mat.uniforms;
      u.uR.value = r; u.uH.value = H; u.uT.value = zaman; u.uKayma.value = kayma;
      u.uKontrast.value = kontrast; u.uMikro.value = mikro; u.uDonuk.value = donuk ? 1 : 0;
      u.uOkt.value = dusuk ? 6 : 9;
      renderer.render(sahne, kamera);
    },
    kalite(d) { dusuk = d; boyutla(); },
    boyutla,
    yokEt() { izleyici.disconnect(); renderer.dispose(); mat.dispose(); lut.dispose(); isi.dispose(); renderer.domElement.remove(); },
  };
}
