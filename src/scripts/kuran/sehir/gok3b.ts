// KURAN · ŞEHİR YÜRÜYÜŞÜ · GÖK KUBBESİ (v0.31). Güneş, Ay ve yıldızların konumu astro.ts'ten (Meeus) gelir;
// burada yalnız three.js'e çizilir. Sahne y yukarı: x doğu, −z kuzey (harita.ts ile aynı).
// Boyutlar gerçektir: Güneş 0,53°; Ay sitenin gökyüzü paneliyle aynı AY_BUYUTME ile büyütülür (3 kat).
import * as THREE from 'three';
import { DER, gokDurumu, gunIsigi, sicaklikRengi, yildizUfuk, MEKKE, type Yer } from '../astro.ts';
import yildizlarVeri from '../../../data/kuran/yildizlar.json';

type Yildiz = [number, number, number, number, string];
const KATALOG = (yildizlarVeri as unknown as Yildiz[]).filter((y) => y[2] <= 5.2);
/** Katalogda olmayan sönük yıldızlar (4,6–6,3 kadir): yerleri rastgele, yalnız çıplak gözle görülen yıldız sayısını (≈ 3 000 / yarım küre) göstermek için; gerçek konumları değildir. */
function sonukYildizlar(n: number): Yildiz[] {
  let a = 90210;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const cikti: Yildiz[] = [];
  for (let i = 0; i < n; i++) {
    const dec = Math.asin(2 * r() - 1) / DER;
    cikti.push([r() * 360, dec, 4.6 + Math.pow(r(), 0.55) * 1.7, 4200 + r() * 9000, '']);
  }
  return cikti;
}
const YILDIZLAR: Yildiz[] = [...KATALOG, ...sonukYildizlar(4800)];
const AY_BUYUTME = 3;
const KUBBE_R = 15000;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** (d, k, y) doğu-kuzey-yukarı birim vektörünü sahne vektörüne çevirir. */
export const sahneVektoru = (d: number, k: number, y: number) => new THREE.Vector3(d, y, -k);

const KUBBE_VS = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
}`;
const KUBBE_FS = /* glsl */ `
varying vec3 vDir;
uniform vec3 uGunes;
uniform float uGunYuk; // Güneş yüksekliği (radyan)
void main() {
  vec3 d = normalize(vDir);
  float e = d.y;
  float gun = smoothstep(-0.31, 0.1, uGunYuk);          // gündüz oranı
  float alaca = smoothstep(-0.31, -0.02, uGunYuk) * (1.0 - smoothstep(-0.02, 0.2, uGunYuk)); // alacakaranlık
  vec3 zenitGun = vec3(0.22, 0.42, 0.72);
  vec3 ufukGun = vec3(0.80, 0.83, 0.86);
  vec3 zenitGece = vec3(0.006, 0.010, 0.030);
  vec3 ufukGece = vec3(0.030, 0.040, 0.075);
  float t = pow(clamp(1.0 - abs(e), 0.0, 1.0), 2.4);
  vec3 gunRenk = mix(zenitGun, ufukGun, t);
  vec3 geceRenk = mix(zenitGece, ufukGece, t);
  vec3 renk = mix(geceRenk, gunRenk, gun);
  // alacakaranlıkta Güneş yönünde turuncu-kırmızı, karşı yönde mor-mavi (Venüs kuşağı)
  float gunesYani = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uGunes.x, 0.0, uGunes.z) + 1e-5)), 0.0);
  vec3 sicak = mix(vec3(0.18, 0.18, 0.34), vec3(1.0, 0.50, 0.22), pow(gunesYani, 2.0));
  renk = mix(renk, sicak * (0.25 + 0.75 * t), alaca * 0.85 * t);
  // Mie saçılması: Güneş çevresinde ışıltı
  float c = max(dot(d, uGunes), 0.0);
  float ayd = smoothstep(-0.12, 0.05, uGunYuk);
  renk += vec3(1.0, 0.80, 0.55) * (pow(c, 14.0) * 0.09 + pow(c, 160.0) * 0.30) * ayd;
  // Güneş diski (gerçek çap 0,53°)
  float acisal = acos(clamp(c, -1.0, 1.0));
  float disk = 1.0 - smoothstep(0.0044, 0.0050, acisal);
  renk += vec3(1.0, 0.95, 0.85) * disk * 7.0 * step(-0.002, e);
  // çöl tozu: ufukta hafif bej
  renk = mix(renk, vec3(0.78, 0.68, 0.52) * (0.15 + 0.85 * gun), (1.0 - smoothstep(0.0, 0.18, e)) * 0.35 * gun);
  if (e < 0.0) renk = mix(renk, renk * 0.6, smoothstep(0.0, -0.3, e));
  gl_FragColor = vec4(renk, 1.0);
}`;
const AY_FS = /* glsl */ `
varying vec3 vN;
uniform vec3 uGunes;
uniform float uGorunur;
uniform float uGun;
void main() {
  float l = max(dot(normalize(vN), normalize(uGunes)), 0.0);
  float k = smoothstep(0.0, 0.08, l);
  vec3 renk = vec3(0.86, 0.85, 0.80) * (0.04 + 0.96 * l) ;
  // gündüz aradaki hava parlak: Ay'ın karanlık yanı seçilmez, aydınlık yanı soluk beyaz kalır
  vec3 geceRenk = renk * k + vec3(0.025, 0.027, 0.035) * (1.0 - k);
  gl_FragColor = vec4(mix(geceRenk, vec3(0.93, 0.94, 0.95), uGun), uGorunur * mix(1.0, 0.55 * smoothstep(0.0, 0.5, l), uGun));
}`;
const AY_VS = /* glsl */ `
varying vec3 vN;
void main() {
  vN = normalize(position);   // küre yüzeyi normali, dünya eksenlerinde
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export interface GokIsigi {
  gunes: THREE.Vector3;
  ay: THREE.Vector3;
  gunYukseklik: number;
  ayYukseklik: number;
  gun: number;
  aydinlik: number;
  /** üretilen ışık ayarı */
  gunSiddeti: number;
  gunRengi: THREE.Color;
  aySiddeti: number;
  ortam: THREE.Color;
  ortamSiddeti: number;
  sis: THREE.Color;
}

export function gokKur(sahne: THREE.Scene, yer: Yer = MEKKE) {
  const kubbeMat = new THREE.ShaderMaterial({
    vertexShader: KUBBE_VS,
    fragmentShader: KUBBE_FS,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uGunes: { value: new THREE.Vector3(0, 1, 0) }, uGunYuk: { value: 0.5 } },
  });
  const kubbe = new THREE.Mesh(new THREE.SphereGeometry(KUBBE_R, 48, 24), kubbeMat);
  kubbe.renderOrder = -10;
  kubbe.frustumCulled = false;
  sahne.add(kubbe);

  // yıldızlar
  const n = YILDIZLAR.length;
  const poz = new Float32Array(n * 3);
  const renk = new Float32Array(n * 3);
  const boyut = new Float32Array(n);
  YILDIZLAR.forEach((y, i) => {
    const c = sicaklikRengi(y[3]);
    const parlak = Math.max(0.45, Math.min(1, Math.pow(10, -0.4 * (y[2] - 1.5)) * 0.8 + 0.3));
    renk[i * 3] = (c[0] / 255) * parlak;
    renk[i * 3 + 1] = (c[1] / 255) * parlak;
    renk[i * 3 + 2] = (c[2] / 255) * parlak;
    boyut[i] = Math.max(2.4, Math.min(7, 5.8 - 0.7 * y[2]));
  });
  const yg = new THREE.BufferGeometry();
  yg.setAttribute('position', new THREE.BufferAttribute(poz, 3));
  yg.setAttribute('color', new THREE.BufferAttribute(renk, 3));
  yg.setAttribute('size', new THREE.BufferAttribute(boyut, 1));
  const yildizMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uGorunur: { value: 1 }, uOran: { value: window.devicePixelRatio || 1 } },
    vertexShader: /* glsl */ `
      attribute float size; varying vec3 vC; uniform float uOran; varying float vY;
      void main(){ vC = color; vY = normalize(position).y; gl_PointSize = size * uOran; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vY; uniform float uGorunur;
      void main(){ vec2 p = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.08, length(p)); gl_FragColor = vec4(vC, a * uGorunur * smoothstep(-0.02, 0.12, vY)); }`,
    vertexColors: true,
  });
  const yildizNok = new THREE.Points(yg, yildizMat);
  yildizNok.frustumCulled = false;
  yildizNok.renderOrder = -9;
  sahne.add(yildizNok);

  // Ay
  const ayR = KUBBE_R * 0.9 * Math.tan(0.2605 * DER * AY_BUYUTME);
  const ayMat = new THREE.ShaderMaterial({
    vertexShader: AY_VS,
    fragmentShader: AY_FS,
    transparent: true,
    depthWrite: false,
    uniforms: { uGunes: { value: new THREE.Vector3(1, 0, 0) }, uGorunur: { value: 1 }, uGun: { value: 0 } },
  });
  const ay = new THREE.Mesh(new THREE.SphereGeometry(ayR, 32, 16), ayMat);
  ay.renderOrder = -8;
  ay.frustumCulled = false;
  sahne.add(ay);

  const isik: GokIsigi = {
    gunes: new THREE.Vector3(0, 1, 0),
    ay: new THREE.Vector3(0, -1, 0),
    gunYukseklik: 0,
    ayYukseklik: 0,
    gun: 1,
    aydinlik: 0,
    gunSiddeti: 1,
    gunRengi: new THREE.Color(1, 1, 1),
    aySiddeti: 0,
    ortam: new THREE.Color(0.5, 0.6, 0.7),
    ortamSiddeti: 0.5,
    sis: new THREE.Color(0.7, 0.75, 0.8),
  };

  /** jd: Jülyen gün (UT). Yıldız konumları presesyonla o yıla çekilir. */
  function guncelle(jd: number) {
    const d = gokDurumu(jd, yer);
    isik.gunes.copy(sahneVektoru(d.gunes.d, d.gunes.k, d.gunes.y));
    isik.ay.copy(sahneVektoru(d.ay.d, d.ay.k, d.ay.y));
    isik.gunYukseklik = d.gunes.yukseklik;
    isik.ayYukseklik = d.ay.yukseklik;
    isik.aydinlik = d.aydinlik;
    isik.gun = gunIsigi(d.gunes.yukseklik);
    kubbeMat.uniforms.uGunes.value.copy(isik.gunes);
    kubbeMat.uniforms.uGunYuk.value = d.gunes.yukseklik * DER;
    ay.position.copy(isik.ay).multiplyScalar(KUBBE_R * 0.9);
    ayMat.uniforms.uGunes.value.copy(isik.gunes);
    ayMat.uniforms.uGorunur.value = smooth(-2, 1, d.ay.yukseklik);
    ayMat.uniforms.uGun.value = isik.gun;
    const p = yg.getAttribute('position') as THREE.BufferAttribute;
    YILDIZLAR.forEach((y, i) => {
      const u = yildizUfuk(y[0], y[1], d.t, d.yildizZamani, yer.enlem);
      p.setXYZ(i, u.d * KUBBE_R * 0.95, u.y * KUBBE_R * 0.95, -u.k * KUBBE_R * 0.95);
    });
    p.needsUpdate = true;
    // gündüz gökyüzü yıldızları siler: Güneş −6°'de ilk parlaklar, −12°'de hepsi
    yildizMat.uniforms.uGorunur.value = 1 - smooth(-14, -4, d.gunes.yukseklik);
    // ışıklar
    const sa = d.gunes.yukseklik;
    isik.gunSiddeti = 2.7 * smooth(-1.5, 12, sa);
    const alcak = 1 - smooth(4, 28, sa);
    isik.gunRengi.setRGB(1, 0.93 - 0.30 * alcak, 0.84 - 0.55 * alcak);
    isik.aySiddeti = 3.1 * (0.35 + 0.65 * d.aydinlik) * smooth(-1, 8, d.ay.yukseklik) * (1 - smooth(-10, 0, sa));
    const gece = new THREE.Color(0.24, 0.31, 0.52);
    const gund = new THREE.Color(0.62, 0.72, 0.88);
    isik.ortam.copy(gece).lerp(gund, isik.gun);
    isik.ortamSiddeti = 0.62 + 0.58 * isik.gun + 0.45 * d.aydinlik * (1 - isik.gun);
    const sisGece = new THREE.Color(0.02, 0.03, 0.06);
    const sisGun = new THREE.Color(0.76, 0.72, 0.64);
    const sisAlaca = new THREE.Color(0.80, 0.52, 0.34);
    isik.sis.copy(sisGece).lerp(sisGun, isik.gun);
    isik.sis.lerp(sisAlaca, Math.max(0, 1 - Math.abs(sa) / 7) * 0.6 * smooth(-12, 0, sa));
    return isik;
  }

  function takip(kamera: THREE.Vector3) {
    kubbe.position.copy(kamera);
    yildizNok.position.copy(kamera);
    ay.position.copy(isik.ay).multiplyScalar(KUBBE_R * 0.9).add(kamera);
  }
  function at() {
    for (const o of [kubbe, yildizNok, ay]) {
      sahne.remove(o);
      (o.geometry as THREE.BufferGeometry).dispose();
      (o.material as THREE.Material).dispose();
    }
  }
  return { guncelle, takip, isik, at };
}
