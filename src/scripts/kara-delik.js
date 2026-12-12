// ============================================================================
//  KARA DELİK MOTORU (WebGL, gerçek zamanlı ışın izleme)
//
//  Ne yapıyor?
//  Ekrandaki her piksel için kameradan geriye doğru bir ışık ışını gönderilir ve ışının
//  Schwarzschild (dönmeyen) kara deliğin çevresindeki yolu hesaplanır.
//   - Işın olay ufkuna düşerse piksel siyah kalır (gölge).
//   - Disk düzlemini keserse diskin o noktadaki rengi eklenir. Işın büküldüğü için diskin
//     arkada kalan kısmı da deliğin üstünde ve altında görünür.
//   - Kaçarsa, vardığı yöndeki gökyüzü (yıldızlar) çizilir: kütleçekimsel merceklenme.
//
//  Birimler: uzunluklar Schwarzschild yarıçapı r_s cinsindendir (r_s = 2GM/c² = 1).
//  Olay ufku r = 1, foton küresi r = 1.5, en içteki kararlı yörünge (ISCO) r = 3.
//
//  Işının yolu (v0.5'te değişti):
//  Merkezcil kuvvette açısal momentum korunur, ışın tek bir düzlemde kalır. O düzlemde
//  u = 1/r'yi yörünge açısı φ'nin fonksiyonu olarak yazınca Schwarzschild'de ışık için
//        d²u/dφ² = −u + (3/2) u²          (r_s = 1)
//  çıkar (Binet denklemi). Bunu φ'de sabit adımlarla (RK4) çözüyoruz. Adım uzunluk değil
//  açı olduğu için foton küresinin çevresinde dolanan ışınlar da her turda aynı sayıda
//  adımla, aynı hassasiyetle çözülüyor; foton halkası elle eklenmeden, kendiliğinden ince
//  ve keskin çıkıyor. Disk düzlemi (y = 0) de bu düzlemi bir doğru boyunca keser: ışın
//  diski tam olarak φ_k = φ_0 + kπ açılarında geçer, kesişme noktası aranmadan bulunur.
//
//  Bu dosya sayfadan bağımsızdır: karaDelikOlustur(canvas, parametreler) çağırırsın,
//  dönen nesnenin ayarla({...}) fonksiyonuyla parametreleri canlı değiştirirsin.
//  Deneme sayfası (/deneme/kara-delik, yalnız yerelde) bütün parametreleri kaydırıcıyla açar.
// ============================================================================

import { karaCisimTablosu, diskProfili, diskTepeYaricapi, TABLO_T_MIN, TABLO_T_MAX, TABLO_LOG_MIN, TABLO_LOG_ARALIK } from './kara-delik-renk.js';

/** Varsayılan parametreler. Hepsi dışarıdan verilebilir. */
export const VARSAYILAN = {
  kutle: 1, // Kütle (bağıl). r_s kütleyle orantılı olduğu için kütleyi 2 katına çıkarmak her şeyi 2 kat büyütür.
  donme: 0, // Kerr dönme parametresi a (0–0.998). Şimdilik sadece diskin iç kenarını (ISCO) değiştirir; aşağıdaki nota bak.
  uzaklik: 17, // Gözlemcinin uzaklığı (r_s cinsinden, kutle = 1 için)
  egim: 80, // Bakış açısı: 0° = diske tam tepeden, 90° = tam kenardan
  yatis: 7, // Kameranın kendi ekseninde yatması (derece); görüntüyü hafif eğik gösterir
  azimut: 0, // Kameranın disk çevresindeki açısı (derece)
  diskIc: null, // Diskin iç yarıçapı. null ise ISCO'dan otomatik hesaplanır.
  diskDis: 10.5, // Diskin dış yarıçapı
  diskHiz: 1, // Diskin dönme hızı çarpanı (görsel). 0 = durur.
  sicaklik: 6500, // Diskin en sıcak yerinin (r = 49/36 r_iç) durgun sıcaklığı, kelvin
  doku: 'lif', // Disk dokusu: 'lif' | 'bant' | 'karma'
  renk: 'fiziksel', // 'fiziksel' (kara cisim) | 'mavi' (tek renk, sinematik)
  sinematik: false, // true: Doppler ve kütleçekimsel kayma kapalı (Interstellar'daki gibi simetrik disk)
  pozlama: 1.3, // Parlaklık
  gorusAcisi: 0.8, // tan(görüş açısının yarısı): büyüdükçe kara delik küçülür
  salinim: 1, // Kameranın kendiliğinden hafif salınımı (0 = kapalı)
  etkilesim: true, // Sürükleyerek kamera döndürülebilsin mi? (surukle / birak)
  kalite: 'oto', // 'oto' | 'dusuk' | 'yuksek'
};

const DOKULAR = { lif: 0, bant: 1, karma: 2 };

// NOT (Kerr): Dönen kara delikte ışık yolları da değişir (çerçeve sürüklenmesi, gölgenin
// yassılaşması); ışın artık tek bir düzlemde kalmaz. Bunun için aşağıdaki Binet adımının
// Kerr geodezikleriyle değiştirilmesi gerekir (Katman 3). Şu an `donme` sadece ISCO'yu,
// yani diskin iç kenarını etkiler.

/** Kerr kara deliğinde aynı yönde dönen disk için ISCO yarıçapı (r_s cinsinden). a = 0 → 3. */
export function iscoYaricapi(a) {
  a = Math.min(Math.max(a, 0), 0.998);
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  const rM = 3 + z2 - Math.sqrt((3 - z1) * (3 + z1 + 2 * z2)); // GM/c² cinsinden
  return rM / 2; // r_s = 2GM/c²
}

const KOSE_SHADER = `
attribute vec2 aKonum;
void main() { gl_Position = vec4(aKonum, 0.0, 1.0); }
`;

const PIKSEL_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2  uRes;       // tuvalin piksel boyutu
uniform float uZaman;
uniform vec3  uKam;       // kamera konumu
uniform mat3  uKamR;      // kamera eksenleri: sağ, yukarı, ileri
uniform float uTan;       // görüş açısı
uniform float uDiskIc;
uniform float uDiskDis;
uniform float uDiskHiz;
uniform float uPoz;
uniform mat3  uGok;       // gökyüzünü döndüren matris (çok yavaş kendiliğinden kayar)
uniform float uAdim;      // φ adımı (radyan)
uniform sampler2D uKaraCisim; // kara cisim tablosu (kara-delik-renk.js)
uniform float uTnorm;     // T(r) = uTnorm · profil(r)
uniform float uTref;      // diskin en sıcak yerinin durgun sıcaklığı
uniform float uDoku;      // 0 lif, 1 bant, 2 karma
uniform float uMavi;      // 1: tek renk mavi palet
uniform float uSinema;    // 1: Doppler ve kütleçekimsel kayma kapalı

const float PI = 3.14159265;

// ---------- Rastgelelik ve gürültü ----------
float h13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float h12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float h11(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float gurultu1(float x) {
  float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(h11(i), h11(i + 1.0), f);
}
float gurultu3(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// Açı yönünde kendini tekrar eden (dikişsiz) gürültü: disk dokusu için.
float gurultuHalka(vec2 p, float periyot) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, periyot); float x1 = mod(i.x + 1.0, periyot);
  return mix(mix(h12(vec2(x0, i.y)), h12(vec2(x1, i.y)), f.x),
             mix(h12(vec2(x0, i.y + 1.0)), h12(vec2(x1, i.y + 1.0)), f.x), f.y);
}

// ---------- Gökyüzü ----------
// Yön vektörünü hücrelere böler; bazı hücrelere birer yıldız koyar.
vec3 yildizKatmani(vec3 d, float olcek, float esik, float sigma) {
  vec3 p = d * olcek;
  vec3 id = floor(p);
  float h = h13(id);
  if (h < esik) return vec3(0.0);
  vec3 konum = vec3(h13(id + 1.7), h13(id + 5.3), h13(id + 9.1)) * 0.6 + 0.2;
  float uz = length(fract(p) - konum);
  float parlak = (h - esik) / (1.0 - esik);
  float isik = exp(-uz * uz / (2.0 * sigma * sigma)) * (0.25 + 1.6 * parlak * parlak);
  vec3 renk = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.88, 0.72), h13(id + 3.1));
  return renk * isik;
}
// Parlak, küçük bir kaynak (uzak gökada gibi). Deliğin tam arkasına denk gelirse Einstein halkası olur.
vec3 kaynak(vec3 d, vec3 yon, float boy, vec3 renk) {
  float c = clamp(dot(d, normalize(yon)), -1.0, 1.0);
  float a2 = 2.0 * (1.0 - c); // küçük açılar için açı²
  return renk * exp(-a2 / (boy * boy));
}
vec3 gokyuzu(vec3 d) {
  d = uGok * normalize(d);
  vec3 c = vec3(0.0);
  c += yildizKatmani(d, 46.0, 0.72, 0.045);
  c += yildizKatmani(d, 95.0, 0.80, 0.06) * 0.6;
  // Bulutsu: ağırlıkla violet, yer yer lacivert-camgöbeği. Merceklenen bölgede bükülerek
  // görünür; sahnenin arkasındaki hafif violet ışımayla (Sahne.astro) aynı tonda.
  float n = gurultu3(d * 2.1 + 4.0) * 0.6 + gurultu3(d * 4.7) * 0.4;
  float m = gurultu3(d * 1.3 - 2.0);
  c += mix(vec3(0.24, 0.1, 0.46), vec3(0.05, 0.16, 0.32), m * m) * (0.05 + pow(n, 2.5) * 0.2);
  // Birkaç parlak kaynak. İlki eskiden kameranın tam karşısında, deliğin arkasındaydı ve
  // kalın bir Einstein halkası çiziyordu; şimdi yaklaşık 25° yanda: deliğin yanında kaynağın
  // kendisi ve kenarda merceklenmiş küçük ikinci görüntüsü görünüyor.
  c += kaynak(d, vec3(-0.86, 0.33, -0.39), 0.022, vec3(0.75, 0.88, 1.0));
  c += kaynak(d, vec3(-0.6, 0.25, -0.76), 0.022, vec3(1.0, 0.8, 0.65));
  c += kaynak(d, vec3(0.3, -0.4, 0.87), 0.02, vec3(0.8, 0.7, 1.0));
  c += kaynak(d, vec3(-0.7, -0.1, 0.7), 0.016, vec3(0.6, 1.0, 0.95));
  return c;
}

// ---------- Disk ----------
// Kara cisim tablosu: sıcaklık → (renk tonu, parlaklık)
vec4 karaCisim(float T) {
  float t = log(max(T, ${TABLO_T_MIN.toFixed(1)}) / ${TABLO_T_MIN.toFixed(1)}) / log(${(TABLO_T_MAX / TABLO_T_MIN).toFixed(4)});
  vec4 k = texture2D(uKaraCisim, vec2(clamp(t, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0, 0.5));
  float Y = pow(10.0, k.a * ${TABLO_LOG_ARALIK.toFixed(1)} + (${TABLO_LOG_MIN.toFixed(1)}));
  return vec4(k.rgb, Y);
}

// Disk dokusu. u: diskle birlikte dönen açı (0–1), r: yarıçap.
// Lifler: gürültü açı yönünde az, yarıçap yönünde çok hücreye bölünür, yani yörünge boyunca
// uzamış ince şeritler çıkar. İçeriler daha hızlı döndüğü için (Kepler) şeritler zamanla
// sarmal gibi gerilir.
vec2 diskDokusu(float r, float aci, float t, float kaydir) {
  float w = 0.9 * uDiskHiz * pow(r, -1.5);          // açısal hız ∝ r^(−3/2)
  float u = fract((aci - w * t) / (2.0 * PI) + kaydir);
  float rr = r + kaydir * 7.0;
  float lif = 0.5 * gurultuHalka(vec2(u * 9.0, rr * 4.5), 9.0)
            + 0.3 * gurultuHalka(vec2(u * 20.0, rr * 12.0), 20.0)
            + 0.2 * gurultuHalka(vec2(u * 44.0, rr * 30.0), 44.0);
  lif = smoothstep(0.25, 0.8, lif);
  // Yarıçapa göre bantlar ve boşluklar (dönmeyle değişmez)
  float bant = gurultu1(r * 1.7 + 3.1) * 0.65 + gurultu1(r * 4.3 + 1.3) * 0.35;
  float parlak; float opak;
  if (uDoku < 0.5) {            // lif: ince şeritler, hafif bantlar
    parlak = (0.18 + 1.1 * lif * lif) * mix(0.55, 1.0, smoothstep(0.25, 0.6, bant));
    opak = 0.35 + 0.6 * lif;
  } else if (uDoku < 1.5) {     // bant: belirgin halkalar, aralarında boşluklar
    float b = smoothstep(0.38, 0.52, bant);
    parlak = (0.35 + 0.75 * lif) * mix(0.05, 1.0, b);
    opak = (0.4 + 0.55 * lif) * mix(0.1, 1.0, b);
  } else {                      // karma: lifler + kümeler
    float kume = gurultuHalka(vec2(u * 16.0, rr * 2.4), 16.0);
    kume = pow(kume, 5.0) * 3.0;
    parlak = (0.2 + 0.9 * lif) * mix(0.3, 1.0, smoothstep(0.3, 0.55, bant)) + kume * lif;
    opak = 0.35 + 0.6 * lif;
  }
  return vec2(parlak, opak);
}

// Işının diski kestiği noktadaki renk (rgb, zaten opaklıkla çarpılmış) ve opaklık (a).
// Ly: ışının disk eksenine göre açısal momentumu (enerji başına, korunur).
vec4 disk(vec3 nokta, float Ly) {
  float r = length(nokta.xz);
  if (r < uDiskIc || r > uDiskDis) return vec4(0.0);
  float aci = atan(nokta.z, nokta.x);

  // Frekans kayması g = ν_gelen / ν_çıkan. Dairesel yörüngedeki madde için tam formül:
  //   g = √(1 − 3/(2r)) / (1 − Ω · L_y),   Ω = √(1/(2r³))   (r_s = 1)
  // Pay kütleçekimsel kırmızıya kayma ile hareketin zaman genişlemesini birlikte içerir;
  // payda Doppler: madde bize doğru geliyorsa g > 1 (sıcak, parlak), uzaklaşıyorsa g < 1.
  float Om = sqrt(0.5 / (r * r * r)) * sign(uDiskHiz + 0.0001);
  float g = sqrt(max(1.0 - 1.5 / r, 0.0)) / max(1.0 - Om * Ly, 0.05);
  g = mix(g, 1.0, uSinema);

  // Doku: iki ayrı zaman fazı yumuşakça değiştirilir, böylece doku zamanla düğümlenmez
  const float T = 48.0;
  float f1 = mod(uZaman, T); float f2 = mod(uZaman + 0.5 * T, T);
  float a1 = 1.0 - abs(f1 / T * 2.0 - 1.0);
  vec2 dk = diskDokusu(r, aci, f1, 0.0) * a1 + diskDokusu(r, aci, f2, 0.37) * (1.0 - a1);

  // Sıcaklık profili ve gözlenen sıcaklık g·T
  float s = 1.0 - sqrt(uDiskIc / r);
  float Tr = uTnorm * pow(r, -0.75) * pow(max(s, 0.0), 0.25);
  vec4 kc = karaCisim(g * Tr);
  float tepe = karaCisim(uTref).a;
  float isik = kc.a / tepe;                          // diskin en sıcak yerine göre parlaklık
  vec3 renk = kc.rgb;
  if (uMavi > 0.5) {
    float l = clamp(isik, 0.0, 2.5) / 2.5;
    renk = mix(vec3(0.12, 0.3, 1.0), vec3(0.75, 0.9, 1.0), sqrt(l));
  }

  float kenar = smoothstep(uDiskIc, uDiskIc + 0.06, r) * (1.0 - smoothstep(uDiskDis * 0.55, uDiskDis, r));
  float opak = clamp(kenar * dk.y, 0.0, 0.97);
  return vec4(renk * isik * dk.x * 2.4 * opak, opak);
}

// Binet: u'' = −u + (3/2) u²
float ivme(float u) { return -u + 1.5 * u * u; }

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y) * 2.0;
  vec3 p0 = uKam;
  vec3 v0 = normalize(uKamR * vec3(uv * uTan, 1.0));

  // Yörünge düzlemi: e1 kameradan dışarı, e2 onunla dik ve ışının gittiği yönde.
  float R0 = length(p0);
  vec3 e1 = p0 / R0;
  vec3 L = cross(p0, v0);          // açısal momentum (enerji başına); büyüklüğü çarpma parametresi b
  float b = length(L);
  vec3 e2 = normalize(cross(L / max(b, 1e-6), e1));

  // Başlangıç: u = 1/r, u' = du/dφ. Düz uzaydaki ilişki: dr/dφ = r (v·e1)/(v·e2).
  float u = 1.0 / R0;
  float up = -u * dot(v0, e1) / max(dot(v0, e2), 1e-4);
  float phi = 0.0;
  float uKacis = 1.0 / (R0 * 1.05 + 1.0);

  // Disk düzlemi y = 0, yörünge düzlemini φ_c + kπ açılarında keser.
  float phiC = atan(-e1.y, e2.y);
  if (phiC <= 0.0) phiC += PI;
  float sonraki = phiC;

  vec3 renk = vec3(0.0);
  float gecirgen = 1.0;   // önümüzdeki disk katmanlarından sonra kalan ışık oranı
  bool yutuldu = b < 1e-4;
  bool kacti = false;
  float h = uAdim;

  for (int i = 0; i < ADIM; i++) {
    if (yutuldu) break;
    // RK4 adımı (u, u') → φ + h
    float k1u = up,                 k1v = ivme(u);
    float k2u = up + 0.5 * h * k1v, k2v = ivme(u + 0.5 * h * k1u);
    float k3u = up + 0.5 * h * k2v, k3v = ivme(u + 0.5 * h * k2u);
    float k4u = up + h * k3v,       k4v = ivme(u + h * k3u);
    float un = u + h / 6.0 * (k1u + 2.0 * k2u + 2.0 * k3u + k4u);
    float upn = up + h / 6.0 * (k1v + 2.0 * k2v + 2.0 * k3v + k4v);

    // Bu adımda diski geçtik mi? Geçtiysek u'yu Hermite ara değeriyle bul.
    if (sonraki <= phi + h) {
      float t = (sonraki - phi) / h;
      float t2 = t * t; float t3 = t2 * t;
      float uc = (2.0*t3 - 3.0*t2 + 1.0) * u + (t3 - 2.0*t2 + t) * h * up + (-2.0*t3 + 3.0*t2) * un + (t3 - t2) * h * upn;
      if (uc > 0.0 && uc < 1.0) {
        vec3 nokta = (cos(sonraki) * e1 + sin(sonraki) * e2) / uc;
        vec4 d = disk(nokta, L.y);
        renk += gecirgen * d.rgb;
        gecirgen *= 1.0 - d.a;
      }
      sonraki += PI;
    }
    u = un; up = upn; phi += h;
    if (u >= 1.0) { yutuldu = true; break; }                 // olay ufku
    if (u < uKacis && up < 0.0) { kacti = true; break; }     // uzaklaştı
    if (gecirgen < 0.02) break;
  }

  // Işının son yönü: dr/dφ = −u'/u², hız ∝ (dr/dφ) r̂ + r φ̂ → (−u') r̂ + u φ̂
  vec3 rH = cos(phi) * e1 + sin(phi) * e2;
  vec3 pH = -sin(phi) * e1 + cos(phi) * e2;
  vec3 v = normalize(-up * rH + max(u, 0.0) * pH);

  // Işın ne kadar büküldüyse gökyüzünü o kadar biz çiziyoruz. Az bükülen ışınlarda sayfanın
  // kendi arka planı (yıldız alanı, bulutsu) görünsün; ikisi yumuşakça karışır.
  float sapma = acos(clamp(dot(v0, v), -1.0, 1.0));
  float gokA = yutuldu ? 1.0 : smoothstep(0.22, 0.75, sapma);
  if (!yutuldu) renk += gecirgen * gokyuzu(v) * gokA;

  // Ton eşleme (ACES yaklaşımı) ve sRGB gaması
  vec3 x = renk * uPoz;
  renk = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  renk = pow(renk, vec3(0.4545));

  // Önceden çarpılmış alfa: disk ve büküklü bölge örter, gerisi sayfayla karışır.
  float a = 1.0 - (1.0 - gokA) * gecirgen;
  gl_FragColor = vec4(renk, max(a, max(renk.r, max(renk.g, renk.b))));
}
`;

function shaderDerle(gl, tur, kaynak) {
  const s = gl.createShader(tur);
  gl.shaderSource(s, kaynak);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error('[kara delik] shader derlenemedi:\n' + gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

const RAD = Math.PI / 180;
const capraz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const birim = (a) => {
  const u = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / u, a[1] / u, a[2] / u];
};
/** Açı farkını −180…180 aralığına getirir. */
const sar = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

/**
 * Kara deliği verilen <canvas> üzerine kurar.
 * @returns {null | {ayarla, baslat, durdur, tekKare, surukle, birak, kamera, yokEt, parametreler}}
 *   WebGL yoksa null döner.
 */
export function karaDelikOlustur(canvas, parametreler = {}) {
  const P = { ...VARSAYILAN, ...parametreler };
  const gl =
    canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }) ||
    canvas.getContext('experimental-webgl');
  if (!gl) return null;

  const telefon = matchMedia('(max-width: 720px), (pointer: coarse)').matches;
  const dusuk = P.kalite === 'dusuk' || (P.kalite === 'oto' && telefon);
  // Kalite: φ adımı, en fazla adım sayısı ve çözünürlük ölçeği. Telefonda hepsi düşük.
  // En fazla adım × adım ≈ 2.5 tur: foton küresinde iki tur atan ışınlar da çözülüyor.
  const ADIM = dusuk ? 220 : 400;
  const adimPhi = dusuk ? 0.07 : 0.04;
  let olcek = dusuk ? 0.6 : 1.0;

  const vs = shaderDerle(gl, gl.VERTEX_SHADER, KOSE_SHADER);
  const fs = shaderDerle(gl, gl.FRAGMENT_SHADER, `#define ADIM ${ADIM}\n` + PIKSEL_SHADER);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('[kara delik] program bağlanamadı: ' + gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);

  // Ekranı kaplayan tek üçgen
  const tampon = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const konum = gl.getAttribLocation(prog, 'aKonum');
  gl.enableVertexAttribArray(konum);
  gl.vertexAttribPointer(konum, 2, gl.FLOAT, false, 0, 0);

  // Kara cisim tablosu: 256 × 1 doku
  const doku = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, doku);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, karaCisimTablosu(256));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const U = {};
  for (const ad of ['uRes', 'uZaman', 'uKam', 'uKamR', 'uTan', 'uDiskIc', 'uDiskDis', 'uDiskHiz', 'uPoz', 'uGok', 'uAdim', 'uKaraCisim', 'uTnorm', 'uTref', 'uDoku', 'uMavi', 'uSinema']) {
    U[ad] = gl.getUniformLocation(prog, ad);
  }
  gl.uniform1i(U.uKaraCisim, 0);

  let calisiyor = false;
  let kareId = 0;
  let zaman = 0;
  let onceki = 0;
  let yavasKare = 0;
  let olcumSayisi = 0;

  // Sürükleme: varsayılan açıya eklenen sapmalar (derece). Bırakınca sönümlenerek sıfıra döner.
  let ekAz = 0;
  let ekEgim = 0;
  let surukleniyor = false;
  let birakilali = 0; // bırakıldıktan sonra geçen süre (s)
  let donusId = 0; // animasyon kapalıyken dönüşü çizen döngü
  let sonKamera = { egim: P.egim, azimut: P.azimut };

  function boyutla() {
    const dpr = Math.min(window.devicePixelRatio || 1, dusuk ? 1.25 : 1.5) * olcek;
    const g = Math.max(2, Math.round(canvas.clientWidth * dpr));
    const y = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== g || canvas.height !== y) {
      canvas.width = g;
      canvas.height = y;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /** Sürükleme sapmasını dt saniye boyunca sıfıra doğru sönümler. */
  function geriDon(dt) {
    if (surukleniyor) return;
    birakilali += dt;
    if (birakilali < 0.35) return; // bırakınca kısa bir an olduğu yerde dursun
    const k = Math.exp(-dt / 0.55); // zaman sabiti ~0.55 s: 2–3 saniyede yerine oturur
    ekAz *= k;
    ekEgim *= k;
    if (Math.abs(ekAz) < 0.01) ekAz = 0;
    if (Math.abs(ekEgim) < 0.01) ekEgim = 0;
  }

  function ciz() {
    boyutla();

    // --- Kamera ---
    const s = P.salinim;
    const egimD = Math.min(Math.max(P.egim + ekEgim + Math.sin(zaman * 0.13) * 1.6 * s, 3), 177);
    const azD = P.azimut + ekAz + Math.sin(zaman * 0.09) * 5 * s;
    sonKamera = { egim: egimD, azimut: azD };
    const egim = egimD * RAD;
    const az = azD * RAD;
    const D = P.uzaklik / Math.max(P.kutle, 0.05); // kütle büyürse delik büyür = göreli olarak yaklaşırız
    const kam = [D * Math.sin(egim) * Math.cos(az), D * Math.cos(egim), D * Math.sin(egim) * Math.sin(az)];
    const ileri = birim([-kam[0], -kam[1], -kam[2]]);
    const sag = birim(capraz(ileri, [0, 1, 0]));
    const yukari = capraz(sag, ileri);
    const y = (P.yatis + Math.sin(zaman * 0.07) * 1.2 * s) * RAD;
    const c = Math.cos(y);
    const sn = Math.sin(y);
    const sag2 = [sag[0] * c + yukari[0] * sn, sag[1] * c + yukari[1] * sn, sag[2] * c + yukari[2] * sn];
    const yuk2 = [yukari[0] * c - sag[0] * sn, yukari[1] * c - sag[1] * sn, yukari[2] * c - sag[2] * sn];

    // --- Gökyüzü: çok yavaş kendiliğinden kayma (fareyle değil; fare kamerayı döndürüyor) ---
    const a = zaman * 0.012;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const gok = [ca, 0, -sa, 0, 1, 0, sa, 0, ca];

    const ic = P.diskIc ?? iscoYaricapi(P.donme);
    const tepe = diskProfili(diskTepeYaricapi(ic), ic);

    const dikey = canvas.height > canvas.width;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uZaman, zaman);
    gl.uniform3fv(U.uKam, kam);
    gl.uniformMatrix3fv(U.uKamR, false, [...sag2, ...yuk2, ...ileri]);
    gl.uniform1f(U.uTan, P.gorusAcisi * (dikey ? 1.2 : 1));
    gl.uniform1f(U.uDiskIc, ic);
    gl.uniform1f(U.uDiskDis, Math.max(P.diskDis, ic + 0.5));
    gl.uniform1f(U.uDiskHiz, P.diskHiz);
    gl.uniform1f(U.uPoz, P.pozlama);
    gl.uniformMatrix3fv(U.uGok, false, gok);
    gl.uniform1f(U.uAdim, adimPhi);
    gl.uniform1f(U.uTnorm, P.sicaklik / tepe);
    gl.uniform1f(U.uTref, P.sicaklik);
    gl.uniform1f(U.uDoku, DOKULAR[P.doku] ?? 0);
    gl.uniform1f(U.uMavi, P.renk === 'mavi' ? 1 : 0);
    gl.uniform1f(U.uSinema, P.sinematik ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, doku);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function dongu(simdi) {
    if (!calisiyor) return;
    const dt = Math.min(0.1, (simdi - onceki) / 1000 || 0);
    onceki = simdi;
    zaman += dt;
    geriDon(dt);

    // Otomatik kalite: kareler sürekli yavaşsa çözünürlüğü düşür
    if (P.kalite === 'oto' && dt > 0) {
      olcumSayisi++;
      if (dt > 0.03) yavasKare++;
      if (olcumSayisi >= 45) {
        if (yavasKare > 28 && olcek > 0.34) olcek *= 0.8;
        olcumSayisi = 0;
        yavasKare = 0;
      }
    }
    ciz();
    kareId = requestAnimationFrame(dongu);
  }

  return {
    parametreler: P,
    /** Parametreleri canlı değiştirir: ayarla({ kutle: 2, egim: 60 }) */
    ayarla(yeni) {
      Object.assign(P, yeni);
      if (!calisiyor) ciz();
    },
    baslat() {
      if (calisiyor) return;
      calisiyor = true;
      onceki = performance.now();
      kareId = requestAnimationFrame(dongu);
    },
    durdur() {
      calisiyor = false;
      cancelAnimationFrame(kareId);
    },
    /** Tek bir durağan kare çizer (animasyonlar kapalıyken). */
    tekKare(t = 12) {
      zaman = t;
      ciz();
    },
    /**
     * Sürükleme: dx, dy piksel. Sağa-sola azimutu, yukarı-aşağı eğimi değiştirir.
     * sadeceYatay (telefonda dokunma): dikey hareket sayfa kaydırmasına kalır.
     */
    surukle(dx, dy, sadeceYatay = false) {
      if (!P.etkilesim) return;
      surukleniyor = true;
      cancelAnimationFrame(donusId);
      ekAz = sar(ekAz - dx * 0.35);
      if (!sadeceYatay) ekEgim = Math.min(Math.max(ekEgim - dy * 0.25, 3 - P.egim), 177 - P.egim);
      if (!calisiyor) ciz();
    },
    /** Sürükleme bitti: birkaç saniyede varsayılan açıya döner. */
    birak() {
      if (!surukleniyor) return;
      surukleniyor = false;
      birakilali = 0;
      if (calisiyor) return;
      // Animasyonlar kapalıysa (ya da sahne duruyorsa) dönüşü kendi küçük döngüsüyle çiz.
      let son = performance.now();
      const adim = (t) => {
        const dt = Math.min(0.1, (t - son) / 1000);
        son = t;
        geriDon(dt);
        ciz();
        if ((ekAz || ekEgim) && !calisiyor && !surukleniyor) donusId = requestAnimationFrame(adim);
      };
      donusId = requestAnimationFrame(adim);
    },
    /** Kameranın o anki açıları (derece). Ana sayfadaki istasyon yörüngesi bunu izliyor. */
    kamera() {
      return { ...sonKamera, ekAz, ekEgim };
    },
    get calisiyor() {
      return calisiyor;
    },
    yokEt() {
      this.durdur();
      cancelAnimationFrame(donusId);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
