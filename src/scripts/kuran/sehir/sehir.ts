// KURAN · ŞEHİR YÜRÜYÜŞÜ · SAHNE (v0.31). 7. yüzyılın başındaki Mekke'de sokak hizasında yürüyüş.
//
// Dürüstlük: 7. yüzyıldan sokak planı kalmamıştır. Her yapı üç etiketten birini taşır (kaynakta var, yorum, temsilî);
// "Kaynakları göster" yapıları etikete göre boyar. Hiçbir kişi, siluet ya da gölge çizilmez; hayat izle anlatılır.
// Işık ve gökyüzü astro.ts'in Mekke göğünden gelir. Koordinat: yerel (x doğu, y kuzey, Kâbe = 0) → sahne (x, yukarı, −y).
import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { animAcik } from '../../ayarlar.js';
import { ayrilirkenYap } from '../../sayfa';
import { donguKur } from '../../sim/dongu';
import { DER, gundenTarih, MEKKE } from '../astro.ts';
import { demKur, type Dem, type Sinir } from '../arazi.ts';
import { olayJD } from '../veri.ts';
import { sehirSesDurumu } from '../../ses/sehir-ses.ts';
import { sesAcik, sesAyarla, sesSahneHavasi } from '../../ses.ts';
import { dokuEkle, halkaKur, HALKALAR, type ZeminGirdi } from './arazi3b.ts';
import { izKur } from './iz3b.ts';
import { carsiKur } from './carsi.ts';
import { halkKur, type Halk } from './halk.ts';
import { carsiDuzeni, ROLLER, ROL_SAYISI } from './halk-plan.ts';
import { gokKur } from './gok3b.ts';
import { ETIKETLER, ETIKET_AD, ETIKET_BICIM, gorunenler, type CarsiVerisi, type Etiket, type SehirProfil, type Yapi, type YapiVerisi } from './katman.ts';
import { evEngeli, evleriDagit, rastgele, type Ev } from './yerlesim.ts';
import { evleriKur } from './ev3b.ts';
import { bahceKur, type Bahce } from './bahce3b.ts';
import { hucreKur, mescitKur } from './yapi3b.ts';
import { konakHayvanlari, panayirDagit, panayirDoluluk, type PanayirDagitimi } from './panayir-plan.ts';
import { panayirKur, type PanayirSahne } from './panayir3b.ts';
import { adimla, GOZ_YUKSEKLIGI, type Engel, type YurumeDurumu } from './yurume.ts';
import { KABE, VARSAYILAN_ZEMIN, zeminKur, type Zemin } from './zemin.ts';

export interface SehirAyar {
  pencere: string;
  araziMeta: string;
  varsayilanSaat: number;
  yillar: { yil: number; tarih: string; ad: string }[];
}
export interface SehirGirdi {
  kok: HTMLElement;
  veri: YapiVerisi;
  carsi: CarsiVerisi;
  ayar: SehirAyar;
}

const AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const YONLER = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
const yonAdi = (d: number) => YONLER[Math.round(((d % 360) + 360) % 360 / 45) % 8];
const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const kps = (x: number, y: number, h: number) => new THREE.Vector3(x, h, -y);

async function pngOku(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const cv = document.createElement('canvas');
  cv.width = bmp.width;
  cv.height = bmp.height;
  const x = cv.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(bmp, 0, 0);
  return { w: bmp.width, h: bmp.height, rgba: x.getImageData(0, 0, bmp.width, bmp.height).data };
}

async function demYukle(ayar: SehirAyar): Promise<Dem> {
  const r = await fetch(ayar.araziMeta);
  const ct = r.headers.get('content-type') || '';
  if (!r.ok || !ct.includes('json')) throw new Error('arazi üstverisi yok');
  const meta = (await r.json()) as { detay?: { id?: string; dosya: string; sinir: Sinir }[] };
  const d = (meta.detay ?? []).find((x) => x.id === ayar.pencere);
  if (!d) throw new Error(`"${ayar.pencere}" penceresi yok`);
  const p = await pngOku(ayar.araziMeta.replace(/[^/]*$/, '') + d.dosya);
  return demKur(d.sinir, p.w, p.h, p.rgba);
}

export async function sehirKur(g: SehirGirdi) {
  const { kok, veri, ayar, carsi: carsiVeri } = g;
  // Şehir profili veriden gelir (yapilar.json → profil); yoksa Mekke varsayılanı. Aynı motor iki şehri de kurar.
  const profil: SehirProfil = veri.profil ?? { ad: 'Mekke', merkez: MEKKE, havasi: 'mekke', kutsal: 'kabe', hudUzak: "Kâbe'ye", kutsalYakin: [14, 38], baslangic: { x: 34, y: -46 }, tavaf: true, kusYuk: 230 };
  const merkez = Math.abs(profil.merkez.enlem - KABE.enlem) < 1e-9 && Math.abs(profil.merkez.boylam - KABE.boylam) < 1e-9 ? KABE : profil.merkez;
  const kutsalY = veri.yapilar.find((y) => y.tur === profil.kutsal);
  const kutsalKonum: [number, number] = kutsalY?.konum ?? [0, 0];
  const q = <T extends HTMLElement = HTMLElement>(ad: string) => kok.querySelector<T>(`[data-sy="${ad}"]`)!;
  const qa = (ad: string) => [...kok.querySelectorAll<HTMLElement>(`[data-sy="${ad}"]`)];
  const durumYazi = q('durum');
  const yaz = (m: string) => (durumYazi.textContent = m);
  yaz(`${profil.ad} arazisi yükleniyor…`);

  let dem: Dem;
  try {
    dem = await demYukle(ayar);
  } catch (e) {
    yaz(`Yükseklik verisi yüklenemedi: ${(e as Error).message}`);
    return;
  }
  const zemin = zeminKur(dem, profil.zemin ? { ...VARSAYILAN_ZEMIN, ...profil.zemin } : VARSAYILAN_ZEMIN, merkez);
  const yapilar = veri.yapilar;

  // ——— Işleyici, sahne, kamera ———
  const host = q('tuval');
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    yaz('Bu tarayıcıda WebGL açılamadı; şehir yürüyüşü çizilemiyor.');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // kare() içinde aralıklı yenilenir
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  host.appendChild(renderer.domElement);
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('aria-label', `${profil.ad} sokak yürüyüşü sahnesi`);
  const etiketIsleyici = new CSS2DRenderer();
  etiketIsleyici.domElement.className = 'sy-etiketler';
  host.appendChild(etiketIsleyici.domElement);

  const sahne = new THREE.Scene();
  sahne.fog = new THREE.FogExp2(0xc4b89e, 0.00011);
  const kamera = new THREE.PerspectiveCamera(72, 1, 0.1, 40000);
  kamera.rotation.order = 'YXZ';

  const gok = gokKur(sahne, profil.merkez);
  const gunIsik = new THREE.DirectionalLight(0xffffff, 3);
  gunIsik.castShadow = true;
  gunIsik.shadow.mapSize.set(2048, 2048);
  const sc = gunIsik.shadow.camera;
  sc.left = sc.bottom = -110;
  sc.right = sc.top = 110;
  sc.near = 1;
  sc.far = 1200;
  // Pay, ışık kamerasının derinliğiyle (≈1200 m) çarpılır: −0,0004 yaklaşık 0,5 m eder ve gölgeyi yapıdan koparır
  gunIsik.shadow.bias = -0.00004;
  gunIsik.shadow.normalBias = 0.12;
  sahne.add(gunIsik, gunIsik.target);
  const ayIsik = new THREE.DirectionalLight(0xb8ccff, 0);
  ayIsik.castShadow = false;
  sahne.add(ayIsik);
  const ortam = new THREE.HemisphereLight(0xaac4ee, 0x8a7656, 0.6);
  sahne.add(ortam);
  // Akşam ve gece: oyuncuya en yakın ışıklı kapılara nokta ışık (ocak ışığı); ışıklar taşınır, sayısı sabit kalır
  const NOKTA_ISIK = 7;
  const noktaIsiklar: THREE.PointLight[] = [];
  for (let i = 0; i < NOKTA_ISIK; i++) {
    const l = new THREE.PointLight(0xff9a45, 0, 17, 1.6);
    l.castShadow = false;
    noktaIsiklar.push(l);
    sahne.add(l);
  }

  // ——— Arazi ———
  const zeminMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const zGirdi: ZeminGirdi = { yari: HALKALAR[0].yarim };
  dokuEkle(zeminMat, 'zemin', zGirdi);
  const araziGrup = new THREE.Group();
  for (const h of HALKALAR) {
    const m = new THREE.Mesh(halkaKur(zemin, h), zeminMat);
    m.receiveShadow = true;
    m.frustumCulled = false;
    araziGrup.add(m);
  }
  sahne.add(araziGrup);

  // ——— Yapılar ———
  interface Kayit {
    id: string;
    etiket: Etiket;
    yil: [number, number];
    nesne: THREE.Object3D;
    meshler: THREE.Mesh[];
    etiketNesne?: CSS2DObject;
    yapi?: Yapi;
    x: number;
    y: number;
    yaricap: number;
    /** panayırla birlikte kurulur ve kaldırılır (çadırlar, tezgâhlar, ateş başları) */
    panayir?: boolean;
  }
  const kayitlar: Kayit[] = [];
  const engeller: Engel[] = [];
  /** panayır kurulu değilken yürüyüşü engellememesi gereken engeller */
  const pEngel = new Set<Engel>();
  /** yürüyüşün çarptığı engeller: panayır kurulu değilken çadır, tezgâh ve ateş çıkar */
  let yurEngel: Engel[] = engeller;
  const yer = (x: number, y: number) => zemin.yukseklik(x, y);

  const tasMat = (renk: number) => {
    const m = new THREE.MeshStandardMaterial({ color: renk, roughness: 0.95 });
    dokuEkle(m, 'tas');
    return m;
  };
  const kerpicMat = (renk: number) => {
    const m = new THREE.MeshStandardMaterial({ color: renk, roughness: 1 });
    dokuEkle(m, 'kerpic');
    return m;
  };
  const kayaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  const tepeMat = new THREE.MeshStandardMaterial({ color: 0x6b5e50, roughness: 1, flatShading: true });
  const sadeMat = (renk: number, r = 0.9) => new THREE.MeshStandardMaterial({ color: renk, roughness: r });

  function kayit(k: Omit<Kayit, 'meshler'> & { meshler?: THREE.Mesh[] }): Kayit {
    const meshler: THREE.Mesh[] = [];
    k.nesne.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        meshler.push(o as THREE.Mesh);
        o.castShadow = true;
        o.receiveShadow = true;
        o.userData.orijinal = (o as THREE.Mesh).material;
      }
    });
    const r = { ...k, meshler };
    sahne.add(r.nesne);
    kayitlar.push(r);
    return r;
  }
  function etiketle(r: Kayit, yukseklik: number) {
    if (!r.yapi) return;
    const d = document.createElement('div');
    d.className = `sy-etiket e-${r.etiket}`;
    d.innerHTML = `<b></b><i></i>`;
    (d.firstChild as HTMLElement).textContent = r.yapi.ad;
    (d.lastChild as HTMLElement).textContent = ETIKET_AD[r.etiket];
    const o = new CSS2DObject(d);
    o.position.set(0, yukseklik, 0);
    r.nesne.add(o);
    r.etiketNesne = o;
  }

  const kabeY = yapilar.find((y) => y.tur === 'kabe');
  for (const y of yapilar) {
    const [x0, y0] = y.konum ?? [0, 0];
    const h0 = yer(x0, y0);
    if (y.tur === 'kabe') {
      const o = y.olcu!;
      const grup = new THREE.Group();
      grup.position.copy(kps(x0, y0, h0));
      grup.rotation.y = -(o.yon ?? 0) * DER;
      // Kureyş yapısı (TDV "Kâbe"): "bir sıra taştan sonra ahşap bir hatıl" konarak örülmüş duvar; yükseklik ≈8,6 m (18 zira', yorum),
      // dam düz ve üstü açık değil, kuzeybatı kenarında yağmur oluğu (mîzâb) Hicr'e akar, kapı yerden yüksekte, Hacerülesved doğu köşe yakınında.
      // Kaynak sayısı: taş sırası kalınlığı, hatıl kalınlığı, kisvenin boyu ve renkleri yorumdur.
      const X = o.yariX!;
      const Y = o.yariY!;
      const T = o.yukseklik!;
      const tasR = [0x8b8377, 0x948b7c, 0x80786b, 0x978e7e];
      const sıraH = 0.46;
      const hatilH = 0.12;
      const n = Math.floor((T + hatilH) / (sıraH + hatilH));
      let yy = 0;
      const rk = rastgele(77);
      const hatilMat = sadeMat(0x3d2d20, 0.95);
      for (let i = 0; i < n; i++) {
        const tm = sadeMat(tasR[i % tasR.length], 0.97);
        const taş = new THREE.Mesh(new THREE.BoxGeometry(X * 2 - (i % 2 ? 0.0 : 0.04), sıraH, Y * 2 - (i % 3 ? 0.0 : 0.04)), tm);
        taş.position.y = yy + sıraH / 2;
        grup.add(taş);
        yy += sıraH;
        if (i < n - 1) {
          // hatıl: duvarın dışına ince çıkıntı yapar (kütük uçları görünür)
          const h = new THREE.Mesh(new THREE.BoxGeometry(X * 2 + 0.07, hatilH, Y * 2 + 0.07), hatilMat);
          h.position.y = yy + hatilH / 2;
          grup.add(h);
          yy += hatilH;
        }
      }
      const tepe = yy;
      // düz dam ve alçak korkuluk
      const dam = new THREE.Mesh(new THREE.BoxGeometry(X * 2 + 0.3, 0.22, Y * 2 + 0.3), sadeMat(0x9a8e78, 1));
      dam.position.y = tepe + 0.11;
      grup.add(dam);
      for (const [px, pz, sx, sz] of [[0, -Y - 0.1, X * 2 + 0.3, 0.2], [0, Y + 0.1, X * 2 + 0.3, 0.2], [-X - 0.1, 0, 0.2, Y * 2], [X + 0.1, 0, 0.2, Y * 2]] as const) {
        const k = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.3, sz), sadeMat(0x8a7f6b, 1));
        k.position.set(px, tepe + 0.35, pz);
        grup.add(k);
      }
      // mîzâb: kuzeybatı (yerel −x) kenarında dama ve dışarı uzanan oyuk kütük
      const mizab = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.9, 8), hatilMat);
      mizab.rotation.z = Math.PI / 2;
      mizab.position.set(-X - 0.55, tepe + 0.3, 0.4);
      grup.add(mizab);
      // kapı: kuzeydoğu duvarında (yerel −z), yerden ≈1,9 m yüksekte; eşik taşı, kereste çerçeve, koyu kanat
      const kapiY0 = 1.92;
      const kapiH = 2.5;
      const kapi = new THREE.Mesh(new THREE.BoxGeometry(1.3, kapiH, 0.2), sadeMat(0x24180f, 0.8));
      kapi.position.set(3.4, kapiY0 + kapiH / 2, -Y - 0.06);
      const cerc = sadeMat(0x4a3523, 0.9);
      const lento = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 0.34), cerc);
      lento.position.set(3.4, kapiY0 + kapiH + 0.08, -Y - 0.12);
      const esik = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.5), sadeMat(0xa09684, 0.95));
      esik.position.set(3.4, kapiY0 - 0.06, -Y - 0.2);
      grup.add(kapi, lento, esik);
      for (const sx of [-1, 1]) {
        const sv = new THREE.Mesh(new THREE.BoxGeometry(0.14, kapiH, 0.3), cerc);
        sv.position.set(3.4 + sx * 0.78, kapiY0 + kapiH / 2, -Y - 0.1);
        grup.add(sv);
      }
      // Hacerülesved: doğu köşeye yakın (yerel +x yüzü, kapı tarafına yakın), ≈1,5 m yükseklikte; yalnız koyu taş, kaynaklı gümüş çerçeve yok
      const hacer = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.34), sadeMat(0x16110e, 0.55));
      hacer.position.set(X + 0.03, 1.5, -Y + 0.55);
      grup.add(hacer);
      // Kisve: o dönemde tek siyah örtü yok; kaynakta kırmızı-beyaz çizgili Yemen dokuması geçer (gzt.com, ikincil).
      // Çizginin genişliği, kıvrımlar ve örtünün nereye kadar indiği yorumdur; alt yarı açık bırakıldı ki taş-ahşap sıraları görünsün.
      const kisveAlt = 3.7;
      const kisveBoy = tepe - kisveAlt + 0.1;
      const kumasTuval = document.createElement('canvas');
      kumasTuval.width = 512;
      kumasTuval.height = 64;
      {
        const c = kumasTuval.getContext('2d')!;
        const N = 16; // 2 m'lik dokumada 16 çizgi
        for (let i = 0; i < N; i++) {
          c.fillStyle = i % 2 ? '#c9bb9c' : '#7d2f28';
          c.fillRect((i * 512) / N, 0, 512 / N, 64);
          c.fillStyle = 'rgba(40,18,14,0.55)';
          c.fillRect((i * 512) / N, 0, 2, 64);
        }
        for (let y = 0; y < 64; y += 2) {
          c.fillStyle = `rgba(30,20,12,${0.05 + rk() * 0.08})`; // atkı ipliği
          c.fillRect(0, y, 512, 1);
        }
        for (let x = 0; x < 512; x++) {
          c.fillStyle = `rgba(0,0,0,${0.16 + 0.16 * Math.sin((x / 512) * Math.PI * 6)})`; // dökümlü kumaşın kıvrım gölgesi
          c.fillRect(x, 0, 1, 64);
        }
      }
      const kumasDoku = new THREE.CanvasTexture(kumasTuval);
      kumasDoku.colorSpace = THREE.SRGBColorSpace;
      kumasDoku.wrapS = kumasDoku.wrapT = THREE.RepeatWrapping;
      kumasDoku.anisotropy = 8;
      const kumasMat = new THREE.MeshStandardMaterial({ map: kumasDoku, roughness: 0.95, side: THREE.DoubleSide });
      /** Bir yüzdeki kumaş parçası: u0–u1 yüz boyunca (m), y0–y1 yerden (m) */
      const kumasParca = (px: number, pz: number, don: number, u0: number, u1: number, y0k: number, y1k: number) => {
        const g = new THREE.PlaneGeometry(u1 - u0, y1k - y0k);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (u0 + uv.getX(i) * (u1 - u0)) / 2, uv.getY(i) * (y1k - y0k));
        const m = new THREE.Mesh(g, kumasMat);
        const um = (u0 + u1) / 2;
        m.rotation.y = don;
        m.position.set(px + Math.cos(don) * um, (y0k + y1k) / 2, pz - Math.sin(don) * um);
        grup.add(m);
      };
      const ustY = kisveAlt + kisveBoy;
      // kapının üstünde örtü toplanmış: kuzeydoğu yüzü üç parça
      const kapiUst = kapiY0 + kapiH + 0.5;
      const yon = Math.PI; // -z yüzü dışarı bakar; u ekseni ters döner
      const [ku0, ku1] = [-(3.4 + 1.1), -(3.4 - 1.1)];
      kumasParca(0, -Y - 0.05, yon, -X, ku0, kisveAlt, ustY);
      kumasParca(0, -Y - 0.05, yon, ku0, ku1, Math.max(kisveAlt, kapiUst), ustY);
      kumasParca(0, -Y - 0.05, yon, ku1, X, kisveAlt, ustY);
      kumasParca(0, Y + 0.05, 0, -X, X, kisveAlt, ustY);
      kumasParca(X + 0.05, 0, Math.PI / 2, -Y, Y, kisveAlt, ustY);
      kumasParca(-X - 0.05, 0, -Math.PI / 2, -Y, Y, kisveAlt, ustY);
      grup.traverse((m) => {
        if ((m as THREE.Mesh).isMesh) {
          m.castShadow = true;
          m.receiveShadow = true;
        }
      });
      engeller.push({ tur: 'kutu', x: x0, y: y0, yariX: o.yariX!, yariY: o.yariY!, yon: o.yon ?? 0 });
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: grup, yapi: y, x: x0, y: y0, yaricap: 40 });
      etiketle(r, o.yukseklik! + 2);
    } else if (y.tur === 'hatim' && kabeY) {
      const ko = kabeY.olcu!;
      const R = y.olcu!.yariX!;
      const sh = new THREE.Shape();
      sh.absarc(0, 0, R, 0, Math.PI, false);
      sh.lineTo(-(R - 0.6), 0);
      sh.absarc(0, 0, R - 0.6, Math.PI, 0, true);
      sh.lineTo(R, 0);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: y.olcu!.yukseklik!, bevelEnabled: false, curveSegments: 24 });
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, tasMat(0x6a6660));
      const grup = new THREE.Group();
      // Yarım halka Kâbe'nin kuzeybatı duvarından dışarı (kuzeybatıya) açılır.
      const az = ((ko.yon ?? 0) + 270) * DER;
      grup.position.copy(kps(x0, y0, yer(x0, y0)));
      grup.rotation.y = -az;
      grup.add(m);
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: grup, yapi: y, x: x0, y: y0, yaricap: 14 });
      etiketle(r, 3.5);
    } else if (y.tur === 'kuyu') {
      const R = y.olcu!.r!;
      const grup = new THREE.Group();
      grup.position.copy(kps(x0, y0, h0));
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(R + 2.6, R + 2.8, 0.14, 28), tasMat(0x8a8272));
      plat.position.y = 0.05;
      const prof = [new THREE.Vector2(R, 0), new THREE.Vector2(R + 0.45, 0), new THREE.Vector2(R + 0.45, 0.9), new THREE.Vector2(R, 0.9), new THREE.Vector2(R, 0)];
      const halka = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), tasMat(0x77705f));
      const su = new THREE.Mesh(new THREE.CircleGeometry(R, 24), new THREE.MeshStandardMaterial({ color: 0x0b1b22, roughness: 0.08, metalness: 0.2 }));
      su.rotation.x = -Math.PI / 2;
      su.position.y = 0.35;
      grup.add(plat, halka, su);
      engeller.push({ tur: 'daire', x: x0, y: y0, r: R + 0.45 });
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: grup, yapi: y, x: x0, y: y0, yaricap: 20 });
      etiketle(r, 2.2);
    } else if (y.tur === 'tas') {
      const R = y.olcu!.r!;
      const m = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 12), tasMat(0x35322f));
      m.scale.set(1.1, 0.75, 1);
      m.position.copy(kps(x0, y0, h0 + R * 0.5));
      engeller.push({ tur: 'daire', x: x0, y: y0, r: R });
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: m, yapi: y, x: x0, y: y0, yaricap: 10 });
      etiketle(r, 1.4);
    } else if (y.tur === 'bina') {
      const o = y.olcu!;
      const grup = new THREE.Group();
      grup.position.copy(kps(x0, y0, h0 - 0.1));
      // kapı Kâbe'ye bakar (kaynak): yön = binadan Kâbe'ye
      const az = Math.atan2(-x0, -y0) / DER;
      grup.rotation.y = -az * DER;
      const gov = new THREE.Mesh(new THREE.BoxGeometry(o.yariX! * 2, o.yukseklik!, o.yariY! * 2), kerpicMat(0xa98d65));
      gov.position.y = o.yukseklik! / 2;
      const dam = new THREE.Mesh(new THREE.BoxGeometry(o.yariX! * 2 + 0.4, 0.4, o.yariY! * 2 + 0.4), kerpicMat(0x8a7350));
      dam.position.y = o.yukseklik! + 0.1;
      const kapi = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.3), sadeMat(0x1c140f, 0.8));
      kapi.position.set(0, 1.3, o.yariY! + 0.02);
      grup.add(gov, dam, kapi);
      engeller.push({ tur: 'kutu', x: x0, y: y0, yariX: o.yariX!, yariY: o.yariY!, yon: az });
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: grup, yapi: y, x: x0, y: y0, yaricap: 35 });
      etiketle(r, o.yukseklik! + 2);
    } else if (y.tur === 'tepe') {
      const R = y.olcu!.r!;
      const grup = new THREE.Group();
      const rnd = rastgele(41 + Math.round(x0));
      for (let i = 0; i < 9; i++) {
        const a = rnd() * Math.PI * 2;
        const d = rnd() * R;
        const b = 0.6 + rnd() * 1.6;
        const geo = new THREE.IcosahedronGeometry(b, 1);
        const p = geo.getAttribute('position');
        for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (0.8 + rnd() * 0.4), p.getY(k) * (0.6 + rnd() * 0.3), p.getZ(k) * (0.8 + rnd() * 0.4));
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, tepeMat);
        const bx = x0 + Math.sin(a) * d;
        const by = y0 + Math.cos(a) * d;
        m.position.copy(kps(bx, by, yer(bx, by) + b * 0.2));
        m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
        grup.add(m);
      }
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: grup, yapi: y, x: x0, y: y0, yaricap: 30 });
      const ep = new THREE.Object3D();
      ep.position.copy(kps(x0, y0, yer(x0, y0) + 4));
      grup.add(ep);
      etiketle(r, 0);
      if (r.etiketNesne) {
        r.etiketNesne.position.copy(ep.position);
      }
    } else if (y.tur === 'carsi' || y.tur === 'meydan') {
      // Hazvere, Medine pazarı: yer yorum; toprağı tepilmiş meydan (zemine oturan yassı disk). Tezgâhlar ayrı ve temsilî.
      const R = y.olcu?.r ?? 44;
      const pos: number[] = [];
      const idx: number[] = [];
      const halkaSay = 7;
      const dilim = 36;
      pos.push(x0, yer(x0, y0) + 0.07, -y0);
      for (let r = 1; r <= halkaSay; r++) {
        for (let k2 = 0; k2 < dilim; k2++) {
          const a = (k2 / dilim) * Math.PI * 2;
          const px = x0 + (Math.cos(a) * R * r) / halkaSay;
          const py = y0 + (Math.sin(a) * R * r) / halkaSay;
          pos.push(px, yer(px, py) + 0.07, -py);
        }
      }
      for (let k2 = 0; k2 < dilim; k2++) idx.push(0, 1 + k2, 1 + ((k2 + 1) % dilim));
      for (let r = 1; r < halkaSay; r++) {
        for (let k2 = 0; k2 < dilim; k2++) {
          const a = 1 + (r - 1) * dilim + k2;
          const b = 1 + (r - 1) * dilim + ((k2 + 1) % dilim);
          const c = a + dilim;
          const d2 = b + dilim;
          idx.push(a, c, b, b, c, d2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const meydanMat = new THREE.MeshStandardMaterial({ color: 0xcdb589, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
      dokuEkle(meydanMat, 'zemin', zGirdi);
      const m = new THREE.Mesh(geo, meydanMat);
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: m, yapi: y, x: x0, y: y0, yaricap: R });
      r.meshler.forEach((mm) => (mm.castShadow = false));
      const dv = document.createElement('div');
      dv.className = `sy-etiket e-${y.etiket}`;
      dv.innerHTML = '<b></b><i></i>';
      (dv.firstChild as HTMLElement).textContent = y.ad;
      (dv.lastChild as HTMLElement).textContent = ETIKET_AD[y.etiket];
      const o = new CSS2DObject(dv);
      o.position.set(x0, yer(x0, y0) + 3.2, -y0);
      m.add(o);
      r.etiketNesne = o;
    } else if (y.tur === 'mescit' || y.tur === 'kuba') {
      // Mescit ve Kubâ: kerpiç duvar, hurma gövdesi direk, hurma dalı örtü. İçeride kimse çizilmez (figursuz), ışık yanmaz.
      const sn = mescitKur(y, { kerpic: kerpicMat, sade: sadeMat }, y.tur === 'kuba');
      sn.grup.position.copy(kps(x0, y0, h0));
      for (const e of sn.engeller) engeller.push(e);
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: sn.grup, yapi: y, x: x0, y: y0, yaricap: Math.max(y.olcu?.yariX ?? 12, y.olcu?.yariY ?? 12) + 14 });
      etiketle(r, sn.etiketY);
    } else if (y.tur === 'hucre') {
      const sn = hucreKur(y, { kerpic: kerpicMat, sade: sadeMat });
      sn.grup.position.copy(kps(x0, y0, h0));
      for (const e of sn.engeller) engeller.push(e);
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: sn.grup, yapi: y, x: x0, y: y0, yaricap: 24 });
      etiketle(r, sn.etiketY);
    } else if (y.tur === 'nokta') {
      // Yalnız yer işareti (Uhud gibi): yapı çizilmez, arazi zaten dağı gösterir; etiket zeminin biraz üstünde
      const grup = new THREE.Group();
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: grup, yapi: y, x: x0, y: y0, yaricap: y.figursuz ?? 120 });
      const ep = new THREE.Object3D();
      ep.position.copy(kps(x0, y0, yer(x0, y0) + (y.olcu?.yukseklik ?? 40)));
      grup.add(ep);
      etiketle(r, 0);
      if (r.etiketNesne) r.etiketNesne.position.copy(ep.position);
    } else if (y.tur === 'yol' && y.yol) {
      const nokta: THREE.Vector3[] = y.yol.map(([a, b]) => new THREE.Vector3(a, 0, -b));
      const egri = new THREE.CatmullRomCurve3(nokta);
      const n = Math.max(8, Math.round(egri.getLength() / 3));
      const pts = egri.getSpacedPoints(n);
      const pos: number[] = [];
      const idx: number[] = [];
      pts.forEach((p, i) => {
        const t = egri.getTangent(i / n);
        const nx = -t.z;
        const nz = t.x;
        for (const s of [-1.8, 1.8]) {
          const x = p.x + nx * s;
          const z = p.z + nz * s;
          pos.push(x, yer(x, -z) + 0.07, z);
        }
        if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xc9b58c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
      const r = kayit({ id: y.id, etiket: y.etiket, yil: y.yil, nesne: m, yapi: y, x: y.yol[0][0], y: y.yol[0][1], yaricap: 12 });
      r.meshler.forEach((mm) => (mm.castShadow = false));
    }
  }

  // ——— Temsilî yerleşim: dolu, gerçekçi evler (etiket: temsilî; "Kaynakları göster"de tel çizilir) ———
  const yasakYaricap = (y: Yapi) =>
    y.tur === 'carsi' || y.tur === 'meydan' ? (y.olcu?.r ?? 44) + 4 : y.tur === 'bina' ? 22 : y.tur === 'tepe' ? 20 : y.tur === 'mescit' ? Math.hypot(y.olcu?.yariX ?? 12, y.olcu?.yariY ?? 12) + 10 : y.tur === 'kuba' ? 24 : y.tur === 'hucre' ? 14 : 18;
  const yasak: [number, number, number][] = yapilar.filter((y) => y.tur !== 'yol' && y.tur !== 'nokta' && y.konum).map((y) => [y.konum![0], y.konum![1], yasakYaricap(y)]);
  if (profil.panayir) for (const k of profil.kuyular ?? []) yasak.push([k[0], k[1], 8]);
  const sayYolu = yapilar.find((y) => y.tur === 'yol');
  // Hurma bahçeleri (yalnız profilinde bahçe olan şehir): evlerden önce yer alır, evler çevrelerinden kaçınır
  const bahce: Bahce | null = profil.bahce
    ? bahceKur({ sahne, zemin, profil: profil.bahce, yasak, tohum: veri.yerlesim.tohum, duvarMat: kerpicMat(0xb3a07a), azaltilmisHareket: () => !animAcik() })
    : null;
  if (bahce) {
    for (const e of bahce.engeller) engeller.push(e);
    yasak.push(...bahce.daireler);
    kayit({ id: 'bahce', etiket: profil.bahce!.etiket, yil: [0, 9999], nesne: bahce.grup, x: 0, y: 0, yaricap: 0 });
  }
  const evler: Ev[] = evleriDagit({ zemin, tohum: veri.yerlesim.tohum, adet: profil.evAdet ?? 2000, yasak, yollar: sayYolu?.yol ? [{ yol: sayYolu.yol, yari: 7 }] : [], kumeler: profil.kumeler });
  for (const e of evler) {
    const eg = evEngeli(e);
    engeller.push(eg);
    if (profil.panayir) pEngel.add(eg);
  }

  {
    const hz = yapilar.find((y) => y.tur === 'carsi');
    zGirdi.iz = izKur({
      yari: HALKALAR[0].yarim,
      yollar: sayYolu?.yol ? [{ pts: sayYolu.yol, w: 6, kanal: 'rg' }] : [],
      carsi: hz?.konum ?? [-40, -108],
      kervanYon: profil.kervanYon === undefined ? Math.atan2(-0.32, -0.95) : Math.atan2(Math.cos((profil.kervanYon * Math.PI) / 180), Math.sin((profil.kervanYon * Math.PI) / 180)),
      kabe: kutsalKonum,
      aci: (23 * Math.PI) / 180,
      kumeler: profil.kumeler,
      tavaf: profil.tavaf,
    });
  }
  const evSonuc = evleriKur(evler, veri.yerlesim.tohum, { kerpic: kerpicMat(0xffffff), tas: tasMat(0xffffff) });
  for (const o of evSonuc.engeller) {
    engeller.push(o);
    if (profil.panayir) pEngel.add(o);
  }
  const evGrup = evSonuc.grup;
  kayit({ id: 'evler', etiket: 'temsili', yil: veri.yerlesim.yil, nesne: evGrup, x: 0, y: 0, yaricap: 0, panayir: !!profil.panayir });

  // çalı ve taş: temsilî doluluk
  {
    const rnd = rastgele(veri.yerlesim.tohum + 99);
    const calilar: { x: number; y: number; r: number }[] = [];
    const taslar: { x: number; y: number; r: number }[] = [];
    let t = 0;
    while ((calilar.length < 420 || taslar.length < 900) && t++ < 60000) {
      const u = 40 + -Math.log(1 - rnd() * 0.99) * 500;
      const a = rnd() * Math.PI * 2;
      const x = Math.sin(a) * u;
      const y = Math.cos(a) * u;
      if (!zemin.icinde(x, y) || u > 2000) continue;
      const gx = (zemin.govde(x + 3, y) - zemin.govde(x - 3, y)) / 6;
      const gy = (zemin.govde(x, y + 3) - zemin.govde(x, y - 3)) / 6;
      const egim = Math.hypot(gx, gy);
      if (egim < 0.2 && calilar.length < 420 && u > 70 && rnd() < 0.5) calilar.push({ x, y, r: 0.5 + rnd() * 0.9 });
      else if (taslar.length < 900 && u > 30) taslar.push({ x, y, r: 0.12 + rnd() * rnd() * 0.85 * (1 + egim * 2.5) });
    }
    const dummy = new THREE.Object3D();
    // çöl çalısı: dipten çıkıp dışa açılan ince dallar (tek geometri, her çalı aynı ağın dönmüş ve ölçeklenmiş hali)
    const calGeo = new THREE.BufferGeometry();
    {
      const p: number[] = [];
      const nn: number[] = [];
      for (let k = 0; k < 90; k++) {
        const a = rnd() * Math.PI * 2;
        const yat = 0.15 + rnd() * 1.15; // düşeyden açı
        const L = 0.65 + rnd() * 0.5;
        const [dx, dy, dz] = [Math.sin(yat) * Math.cos(a), Math.cos(yat), Math.sin(yat) * Math.sin(a)];
        const w = 0.035 + rnd() * 0.035;
        const [tx, tz] = [-Math.sin(a) * w, Math.cos(a) * w];
        const kok = 0.12 * rnd();
        p.push(dx * kok - tx, -0.45, dz * kok - tz, dx * kok + tx, -0.45, dz * kok + tz, dx * L, dy * L * 1.2 - 0.35, dz * L);
        for (let q = 0; q < 3; q++) nn.push(dx * 0.5, 0.85, dz * 0.5);
      }
      calGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      calGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
    }
    const cal = new THREE.InstancedMesh(calGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }), calilar.length);
    const col = new THREE.Color();
    calilar.forEach((c, i) => {
      dummy.position.copy(kps(c.x, c.y, yer(c.x, c.y) + c.r * 0.3));
      dummy.rotation.set(0, rnd() * 6, 0);
      dummy.scale.set(c.r * 0.85, c.r * 0.75, c.r * 0.85);
      dummy.updateMatrix();
      cal.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.17 + rnd() * 0.05, 0.26, 0.42 + rnd() * 0.12);
      cal.setColorAt(i, col);
    });
    const tasGeo = new THREE.DodecahedronGeometry(1, 0);
    const tas = new THREE.InstancedMesh(tasGeo, kayaMat, taslar.length);
    taslar.forEach((c, i) => {
      dummy.position.copy(kps(c.x, c.y, yer(c.x, c.y) + c.r * 0.25));
      dummy.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      dummy.scale.set(c.r, c.r * 0.7, c.r * 0.9);
      dummy.updateMatrix();
      tas.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.08 + rnd() * 0.03, 0.14, 0.26 + rnd() * 0.16);
      tas.setColorAt(i, col);
    });
    const grup = new THREE.Group();
    for (const m of [cal, tas]) {
      m.instanceMatrix.needsUpdate = true;
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      grup.add(m);
    }
    kayit({ id: 'doluluk', etiket: 'temsili', yil: veri.yerlesim.yil, nesne: grup, x: 0, y: 0, yaricap: 0 });
  }

  // ——— Çarşı ve adsız halk (temsilî) ———
  const hazvere = yapilar.find((y) => y.tur === 'carsi');
  const figursuz = yapilar.filter((y) => y.figursuz && y.konum).map((y) => ({ x: y.konum![0], y: y.konum![1], r: y.figursuz! }));
  let halk: Halk | null = null;
  let panayir: PanayirSahne | null = null;
  let panayirPlan: PanayirDagitimi | null = null;
  if (hazvere?.konum) {
    const tezgahlar = carsiDuzeni(hazvere.konum, hazvere.olcu?.yon ?? 0, carsiVeri.tezgahlar, carsiVeri.satirAralik, carsiVeri.tezgahAralik);
    const rc = rastgele(veri.yerlesim.tohum + 7);
    const cs = carsiKur(zemin, tezgahlar, rc);
    for (const e of cs.engeller) {
      engeller.push(e);
      if (profil.panayir) pEngel.add(e);
    }
    kayit({ id: 'carsi-tezgahlar', etiket: 'temsili', yil: hazvere.yil, nesne: cs.grup, x: hazvere.konum[0], y: hazvere.konum[1], yaricap: 0, panayir: !!profil.panayir });
    // Panayır: ateş başları, şiir halkaları, deve konakları (temsilî). Çadırlar yukarıda, ortak ev dağıtıcısından gelir.
    const meydanY = yapilar.find((y) => y.tur === 'meydan');
    if (profil.panayir && meydanY?.konum) {
      const pyasak: [number, number, number][] = [[hazvere.konum[0], hazvere.konum[1], (hazvere.olcu?.r ?? 44) + 4]];
      for (const k of profil.kuyular ?? []) pyasak.push([k[0], k[1], 7]);
      for (const y of yapilar) if (y.figursuz && y.konum) pyasak.push([y.konum[0], y.konum[1], y.figursuz]);
      panayirPlan = panayirDagit({ zemin, profil: profil.panayir, kumeler: profil.kumeler ?? [], meydan: { x: meydanY.konum[0], y: meydanY.konum[1], r: meydanY.olcu?.r ?? 100 }, yasak: pyasak });
      panayir = panayirKur({ zemin, plan: panayirPlan, tohum: veri.yerlesim.tohum, azaltilmisHareket: () => !animAcik(), tasMat });
      for (const e of panayir.engeller) {
        engeller.push(e);
        pEngel.add(e);
      }
      kayit({ id: 'panayir', etiket: 'temsili', yil: meydanY.yil, nesne: panayir.grup, x: meydanY.konum[0], y: meydanY.konum[1], yaricap: 0, panayir: true });
    }
    halk = halkKur({
      sahne,
      zemin,
      evler,
      engeller,
      yasak: figursuz,
      carsi: { merkez: hazvere.konum, yon: hazvere.olcu?.yon ?? 0, tezgahlar },
      tohum: veri.yerlesim.tohum,
      rolSayisi: profil.tavaf && !profil.nufus ? undefined : Object.fromEntries(ROLLER.map((r) => [r, r === 'tavaf' ? (profil.tavaf ? ROL_SAYISI.tavaf : 0) : Math.round(ROL_SAYISI[r] * (profil.nufus ?? 1))])),
      kuyuNoktalari: profil.kuyular,
      kervanYon: profil.kervanYon,
      ekHayvan: panayirPlan ? konakHayvanlari(panayirPlan) : undefined,
      gunes: () => gok.isik.gunes,
      gece: () => 1 - Math.min(1, Math.max(0, gok.isik.gun * 3)),
    });
    kayit({ id: 'halk', etiket: 'temsili', yil: [600, 632], nesne: halk.grup, x: 0, y: 0, yaricap: 0 });
  }
  const halkGoster = { v: true };

  // ——— Etiket renkleri ("Kaynakları göster") ———
  const bicimMat: Record<Etiket, THREE.Material> = {
    'kaynakta-var': new THREE.MeshStandardMaterial({ color: ETIKET_BICIM['kaynakta-var'].renk, roughness: 0.7, emissive: 0x0b3a27 }),
    yorum: new THREE.MeshStandardMaterial({ color: ETIKET_BICIM.yorum.renk, transparent: true, opacity: ETIKET_BICIM.yorum.opaklik, depthWrite: false, emissive: 0x3a2a08 }),
    temsili: new THREE.MeshBasicMaterial({ color: ETIKET_BICIM.temsili.renk, wireframe: true }),
  };
  const durum = {
    yilIndex: 0,
    saat: ayar.varsayilanSaat,
    kaynakGoster: false,
    gorunur: { 'kaynakta-var': true, yorum: true, temsili: true } as Record<Etiket, boolean>,
    kus: false,
    /** Mevsim düğmesinin kaydırdığı gün sayısı (yalnız bahçeli şehirde) */
    gunKay: 0,
    /** Panayır günü (Zilhicce'nin günü; yalnız panayırlı şehirde) ve panayır kurulu mu */
    panayirGun: profil.panayir?.gunler.varsayilan ?? 0,
    panayirKurulu: true,
  };

  function katmanlariUygula() {
    const yil = ayar.yillar[durum.yilIndex].yil;
    const acik = new Set(gorunenler(yapilar, yil, durum.gorunur).map((y) => y.id));
    for (const k of kayitlar) {
      const gecerli = k.yil[0] <= yil && yil <= k.yil[1];
      const goster = gecerli && durum.gorunur[k.etiket] && (!k.yapi || acik.has(k.yapi.id)) && (!k.panayir || durum.panayirKurulu);
      k.nesne.visible = goster && (k.id !== 'halk' || (halkGoster.v && durum.panayirKurulu));
      for (const m of k.meshler) {
        m.material = durum.kaynakGoster ? bicimMat[k.etiket] : (m.userData.orijinal as THREE.Material);
        // Örnek renkleri etiket renginin üstüne çarpılmasın: tel ve renk katmanları kendi renginde kalsın
        const im = m as THREE.InstancedMesh;
        if (im.isInstancedMesh) {
          if (im.instanceColor && !im.userData.orijinalRenk) im.userData.orijinalRenk = im.instanceColor;
          im.instanceColor = durum.kaynakGoster ? null : ((im.userData.orijinalRenk as THREE.InstancedBufferAttribute | undefined) ?? null);
        }
        m.castShadow = !(durum.kaynakGoster && k.etiket !== 'kaynakta-var') && !(k.id === 'say-yolu') && !m.userData.golgeYok;
      }
      if (k.etiketNesne) k.etiketNesne.element.style.display = goster ? '' : 'none';
    }
    if (hazvere) halk?.carsiAyarla(hazvere.yil[0] <= yil && yil <= hazvere.yil[1]);
    kok.classList.toggle('kaynak-modu', durum.kaynakGoster);
  }

  // ——— Zaman: yıl ve saat → Jülyen gün → gök ———
  let jd = 0;
  let mevsimYazi: HTMLElement | null = null;
  let sonMevsim = '';
  function mevsimYaz(sz: { id: string; ad: string; etiket: Etiket; not: string } | null) {
    const m = sz ? `${sz.ad} · ${ETIKET_AD[sz.etiket]}` : 'Bu ay için bahçe işi çizilmedi';
    if (m === sonMevsim) return;
    sonMevsim = m;
    mevsimYazi ??= kok.querySelector<HTMLElement>('[data-sy="mevsim-yazi"]');
    if (mevsimYazi) {
      mevsimYazi.textContent = m;
      mevsimYazi.title = sz?.not ?? '';
    }
  }
  const isikDurum = { aksam: 0 };
  function panayirYaz(dl: { kurulu: boolean; kalabalik: number; su: number }) {
    const p = profil.panayir;
    const o = kok.querySelector<HTMLElement>('[data-sy="panayir-yazi"]');
    if (!p || !o) return;
    o.textContent = `${p.gunler.ay} ${durum.panayirGun} · ${dl.kurulu ? (dl.su > 1 ? 'panayır kurulu, su ikmali yoğun (terviye)' : dl.kalabalik < 0.99 ? 'panayır kuruluyor, kalabalık artıyor' : 'panayır kurulu') : 'alan boş'}`;
  }
  function zamaniUygula() {
    const y = ayar.yillar[durum.yilIndex];
    if (profil.panayir) durum.gunKay = durum.panayirGun - profil.panayir.gunler.ilk;
    jd = olayJD({ yil: y.yil, tarih: y.tarih, saat: durum.saat }, durum.saat) + durum.gunKay;
    const is = gok.guncelle(jd);
    gunIsik.color.copy(is.gunRengi);
    gunIsik.intensity = is.gunSiddeti;
    ayIsik.intensity = is.aySiddeti;
    ortam.color.copy(is.ortam);
    ortam.groundColor.setRGB(0.42 * (0.2 + 0.8 * is.gun), 0.34 * (0.2 + 0.8 * is.gun), 0.24 * (0.2 + 0.8 * is.gun));
    ortam.intensity = is.ortamSiddeti;
    (sahne.fog as THREE.FogExp2).color.copy(is.sis);
    renderer.toneMappingExposure = 0.9 + 0.3 * (1 - is.gun);
    gunIsik.visible = is.gunSiddeti > 0.01;
    ayIsik.position.copy(is.ay);
    gunIsik.position.copy(is.gunes);
    if (profil.panayir) {
      // Panayır günü: Zilhicce'nin 1'i ile 8'i arasında kurulu; kalabalık doluşla artar, son gün su ikmali yoğunlaşır (kaynak: TDV "Zülmecâz")
      durum.gunKay = durum.panayirGun - profil.panayir.gunler.ilk;
      jd = olayJD({ yil: y.yil, tarih: y.tarih, saat: durum.saat }, durum.saat) + durum.gunKay;
      const dl = panayirDoluluk(durum.panayirGun, profil.panayir);
      const degisti = dl.kurulu !== durum.panayirKurulu;
      durum.panayirKurulu = dl.kurulu;
      halk?.panayirAyarla(dl.kalabalik, dl.su);
      panayir?.ayarla(dl.kalabalik, durum.saat);
      if (degisti) {
        yurEngel = dl.kurulu ? engeller : engeller.filter((e) => !pEngel.has(e));
        katmanlariUygula();
      }
      panayirYaz(dl);
    }
    halk?.saatAyarla(durum.saat);
    if (bahce) mevsimYaz(bahce.ayAyarla(gundenTarih(jd).ay));
    // akşam ve gece: ev kapılarının ve çadır ağızlarının ocak ışığı (güneş alçalınca açılır)
    const aksam = THREE.MathUtils.clamp((8 - is.gunYukseklik) / 14, 0, 1);
    evSonuc.isikAyarla(aksam);
    isikDurum.aksam = aksam;
  }

  // ——— Girdi ———
  const D: YurumeDurumu = { x: profil.baslangic.x, y: profil.baslangic.y, yaw: 0, pitch: -4, goz: GOZ_YUKSEKLIGI };
  D.yaw = profil.baslangic.yaw ?? (Math.atan2(kutsalKonum[0] - D.x, kutsalKonum[1] - D.y) / DER + 360) % 360;
  let kusYaw = D.yaw;
  let kusPitch = -50;
  const KUS_YUK0 = profil.kusYuk ?? 230;
  let kusYuk = KUS_YUK0;
  let kusK = 0; // 0 yürüyüş, 1 kuşbakışı
  let kusHedef = 0;
  const tus = new Set<string>();
  const cubuk = { ileri: 0, sag: 0 };
  let yuruPitch = D.pitch;
  let inisT = -1;
  const INIS_SURE = 6;

  // ——— Tam ekran: sahne ve denetimler birlikte büyür ———
  const tamDugme = q('tam');
  const ayarAc = q('ayar-ac');
  const klavye = (navigator as Navigator & { keyboard?: { lock?(k: string[]): Promise<void>; unlock?(): void } }).keyboard;
  tamDugme.hidden = !document.fullscreenEnabled;
  const tamGecis = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    // Esc önce fareyi bıraksın, ikinci basışta tam ekrandan çıksın diye tuşu sahne alır (destekleyen tarayıcıda)
    else void kok.requestFullscreen?.().then(() => klavye?.lock?.(['Escape'])).catch(() => {});
  };
  const tamDegisti = () => {
    const a = document.fullscreenElement === kok;
    tamDugme.textContent = a ? '⛶ Küçült' : '⛶ Tam ekran';
    tamDugme.setAttribute('aria-pressed', String(a));
    ayarAc.hidden = !a;
    if (!a) {
      klavye?.unlock?.();
      kok.classList.remove('ayar-acik');
      ayarAc.setAttribute('aria-expanded', 'false');
    } else renderer.domElement.focus({ preventScroll: true });
  };
  tamDugme.addEventListener('click', tamGecis);
  ayarAc.addEventListener('click', () => ayarAc.setAttribute('aria-expanded', String(kok.classList.toggle('ayar-acik'))));
  document.addEventListener('fullscreenchange', tamDegisti);

  const onKey = (e: KeyboardEvent, a: boolean) => {
    if (a && e.code === 'Escape' && document.fullscreenElement === kok) {
      if (document.pointerLockElement) document.exitPointerLock();
      else void document.exitFullscreen();
      return;
    }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const k = e.code;
    if (a && !e.repeat && k === 'KeyT' && !e.ctrlKey && !e.metaKey && (document.fullscreenElement === kok || document.activeElement === renderer.domElement)) tamGecis();
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyF', 'KeyQ', 'KeyE'].includes(k)) {
      if (a) tus.add(k);
      else tus.delete(k);
      if (document.pointerLockElement === renderer.domElement || document.activeElement === renderer.domElement) e.preventDefault();
    }
    if (a && k === 'KeyB' && document.activeElement === renderer.domElement) kusDegistir();
  };
  const kd = (e: KeyboardEvent) => onKey(e, true);
  const ku = (e: KeyboardEvent) => onKey(e, false);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  const blur = () => tus.clear();
  window.addEventListener('blur', blur);

  let surukleme = false;
  let sx = 0;
  let sy = 0;
  let hareket = 0;
  const bak = (dx: number, dy: number) => {
    const hz = 0.12;
    if (kusK > 0.5) {
      kusYaw += dx * hz;
      kusPitch = Math.max(-89, Math.min(-8, kusPitch - dy * hz));
    } else {
      D.yaw += dx * hz;
      yuruPitch = Math.max(-85, Math.min(85, yuruPitch - dy * hz));
    }
  };
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    surukleme = true;
    hareket = 0;
    sx = e.clientX;
    sy = e.clientY;
    el.focus();
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (document.pointerLockElement === el) {
      bak(e.movementX, e.movementY);
    } else if (surukleme) {
      hareket += Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy);
      bak(e.clientX - sx, e.clientY - sy);
      sx = e.clientX;
      sy = e.clientY;
    }
  });
  el.addEventListener('pointerup', (e) => {
    surukleme = false;
    if (e.pointerType !== 'touch' && hareket < 4 && kusK < 0.5 && !document.pointerLockElement) el.requestPointerLock?.();
  });
  el.addEventListener(
    'wheel',
    (e) => {
      if (kusK > 0.5) {
        e.preventDefault();
        kusYuk = Math.max(40, Math.min(4000, kusYuk * Math.exp(e.deltaY * 0.0012)));
      }
    },
    { passive: false },
  );
  // dokunmatik: sol yarı yürü, sağ yarı bak
  const dokun = new Map<number, { t: 'sol' | 'sag'; x: number; y: number }>();
  el.addEventListener('touchstart', (e) => {
    for (const t of Array.from(e.changedTouches)) {
      const sol = t.clientX < el.getBoundingClientRect().left + el.clientWidth / 2;
      dokun.set(t.identifier, { t: sol ? 'sol' : 'sag', x: t.clientX, y: t.clientY });
    }
    e.preventDefault();
  }, { passive: false });
  el.addEventListener('touchmove', (e) => {
    for (const t of Array.from(e.changedTouches)) {
      const k = dokun.get(t.identifier);
      if (!k) continue;
      if (k.t === 'sag') bak((t.clientX - k.x) * 1.4, (t.clientY - k.y) * 1.4);
      else {
        cubuk.sag = Math.max(-1, Math.min(1, (t.clientX - k.x) / 50));
        cubuk.ileri = Math.max(-1, Math.min(1, -(t.clientY - k.y) / 50));
        continue;
      }
      k.x = t.clientX;
      k.y = t.clientY;
    }
    e.preventDefault();
  }, { passive: false });
  const dokunBitti = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      if (dokun.get(t.identifier)?.t === 'sol') {
        cubuk.ileri = 0;
        cubuk.sag = 0;
      }
      dokun.delete(t.identifier);
    }
  };
  el.addEventListener('touchend', dokunBitti);
  el.addEventListener('touchcancel', dokunBitti);

  function kusDegistir(v?: boolean) {
    kusHedef = (v ?? kusHedef < 0.5) ? 1 : 0;
    if (kusHedef === 1) {
      // kuşbakışı kutsal yapı ortada başlar
      kusX = kutsalKonum[0];
      kusY = kutsalKonum[1];
      kusYuk = KUS_YUK0;
      kusPitch = -50;
      kusYaw = D.yaw;
      if (document.pointerLockElement) document.exitPointerLock();
    }
    qa('kus').forEach((b) => b.setAttribute('aria-pressed', String(kusHedef === 1)));
  }

  // ——— Etiket kartı: yakındaki yapı ———
  const kart = q('kart');
  let kartId = '';
  let kapatilanKart = '';
  function kartGuncelle() {
    if (kusK > 0.5 || inisT >= 0) {
      kart.hidden = true;
      kartId = '';
      return;
    }
    let en: Kayit | null = null;
    let ed = Infinity;
    for (const k of kayitlar) {
      if (!k.yapi || !k.nesne.visible) continue;
      const d = Math.hypot(k.x - D.x, k.y - D.y);
      if (d < k.yaricap && d < ed) {
        ed = d;
        en = k;
      }
    }
    if (!en?.yapi) {
      kart.hidden = true;
      kartId = '';
      kapatilanKart = '';
      return;
    }
    if (kapatilanKart && kapatilanKart !== en.id) kapatilanKart = '';
    if (kapatilanKart === en.id) {
      kart.hidden = true;
      return;
    }
    if (kartId !== en.id) {
      kartId = en.id;
      const y = en.yapi;
      kart.innerHTML = '';
      kart.scrollTop = 0;
      const b = document.createElement('div');
      b.className = `sy-kart-baslik e-${y.etiket}`;
      b.innerHTML = '<b></b><i></i><button type="button" class="sy-kart-kapat" aria-label="Kartı kapat">×</button>';
      (b.firstChild as HTMLElement).textContent = y.ad;
      (b.children[1] as HTMLElement).textContent = ETIKET_AD[y.etiket];
      (b.lastChild as HTMLButtonElement).addEventListener('click', () => {
        kapatilanKart = en!.id;
        kart.hidden = true;
      });
      // ilk cümle görünür, gerisi "Devamı" ile açılır
      const metin = y.aciklama;
      const nokta = metin.search(/[.!?](\s|$)/);
      const ilk = nokta > 0 ? metin.slice(0, nokta + 1) : metin;
      const kalan = nokta > 0 ? metin.slice(nokta + 1).trim() : '';
      const p = document.createElement('p');
      p.textContent = ilk;
      kart.append(b, p);
      const det = document.createElement('div');
      det.className = 'sy-kart-detay';
      det.hidden = true;
      if (kalan) {
        const p2 = document.createElement('p');
        p2.textContent = kalan;
        det.append(p2);
      }
      if (y.olcu?.not) {
        const n = document.createElement('p');
        n.className = 'sy-kart-not';
        n.textContent = y.olcu.not;
        det.append(n);
      }
      if (y.mallar?.length) {
        const mh = document.createElement('p');
        mh.className = 'sy-kart-not';
        mh.textContent = 'Tezgâhlardaki mallar (her birinin etiketi ve kaynağı):';
        const ml = document.createElement('ul');
        for (const ml0 of y.mallar) {
          const li = document.createElement('li');
          li.textContent = `${ml0.ad} · ${ETIKET_AD[ml0.etiket]} · ${ml0.kaynak}`;
          ml.append(li);
        }
        det.append(mh, ml);
      }
      const ul = document.createElement('ul');
      for (const kk of y.kaynak) {
        const li = document.createElement('li');
        li.textContent = [kk.eser, kk.yer, kk.not].filter(Boolean).join(' · ');
        ul.append(li);
      }
      det.append(ul);
      const dv = document.createElement('button');
      dv.type = 'button';
      dv.className = 'sy-kart-devam';
      dv.textContent = 'Devamı';
      dv.setAttribute('aria-expanded', 'false');
      dv.addEventListener('click', () => {
        det.hidden = !det.hidden;
        dv.textContent = det.hidden ? 'Devamı' : 'Daha az';
        dv.setAttribute('aria-expanded', String(!det.hidden));
        kart.scrollTop = 0;
      });
      kart.append(dv, det);
    }
    kart.hidden = false;
  }

  // ——— HUD ———
  const hud = { uzak: q('hud-uzak'), yon: q('hud-yon'), yuk: q('hud-yuk'), tarih: q('hud-tarih'), saat: q('hud-saat'), gunes: q('hud-gunes'), ay: q('hud-ay'), mod: q('hud-mod') };
  function hudGuncelle() {
    const x = kusK > 0.5 ? kusX : D.x;
    const y = kusK > 0.5 ? kusY : D.y;
    const h = zemin.yukseklik(D.x, D.y);
    hud.uzak.textContent = `${Math.round(Math.hypot(x - kutsalKonum[0], y - kutsalKonum[1]))} m`;
    const yaw = kusK > 0.5 ? kusYaw : D.yaw;
    hud.yon.textContent = `${yonAdi(yaw)} ${Math.round(((yaw % 360) + 360) % 360)}°`;
    hud.yuk.textContent = `${h >= 0 ? '+' : '−'}${Math.abs(h).toFixed(1)} m (SRTM ${Math.round(h + zemin.ref)} m)`;
    const t = gundenTarih(jd);
    hud.tarih.textContent = `${Math.floor(t.gun)} ${AY_ADLARI[t.ay - 1]} ${t.yil} (Jülyen)`;
    const sa = Math.floor(durum.saat);
    const dk = Math.floor((durum.saat - sa) * 60);
    hud.saat.textContent = `${String(sa).padStart(2, '0')}:${String(dk).padStart(2, '0')} yerel güneş saati`;
    hud.gunes.textContent = `${gok.isik.gunYukseklik.toFixed(1)}°`;
    hud.ay.textContent = gok.isik.ayYukseklik > 0 ? `${gok.isik.ayYukseklik.toFixed(0)}° · %${Math.round(gok.isik.aydinlik * 100)} aydınlık` : 'ufuk altında';
    hud.mod.textContent = kusK > 0.5 ? 'Kuşbakışı' : inisT >= 0 ? 'İniş' : 'Yürüyüş';
  }

  // ——— Kare ———
  let kusX = 0;
  let kusY = 0;
  const v3 = new THREE.Vector3();
  let hudSay = 0;
  let zamanT = 0;
  let sesSay = 0;
  const [KUTSAL_ICERI, KUTSAL_DIS] = profil.kutsalYakin;
  const sm = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  /** Konuma göre ses ağırlıkları: çarşı, kuyu, kervan, gece, Kâbe yakınlığı. Ses kapalıysa bile ucuzdur. */
  function sesBildir(cx: number, cy: number) {
    if (!halk || !hazvere?.konum) return;
    const dl = (ax: number, ay: number) => Math.hypot(ax - cx, ay - cy);
    const carsiD = dl(hazvere.konum[0], hazvere.konum[1]);
    let kuyuK: [number, number] | null = null;
    let kuyuD = Infinity;
    for (const k of halk.kuyular) {
      const d = dl(k.x, k.y);
      if (d < kuyuD) {
        kuyuD = d;
        kuyuK = [k.x, k.y];
      }
    }
    const kv = halk.kervan();
    const kvD = kv ? dl(kv.x, kv.y) : Infinity;
    const kabeD = dl(kutsalKonum[0], kutsalKonum[1]);
    const bs = bahce?.ses(cx, cy);
    const ps = panayir && durum.panayirKurulu ? panayir.ses(cx, cy) : null;
    const yaw = kusK > 0.5 ? kusYaw : D.yaw;
    sehirSesDurumu(profil.havasi, {
      carsi: sm(1 - (carsiD - 30) / 140),
      kuyu: sm(1 - (kuyuD - 6) / 50),
      kervan: kv ? sm(1 - (kvD - 12) / 110) : 0,
      gece: 1 - Math.min(1, Math.max(0, gok.isik.gun * 3)),
      kabe: KUTSAL_DIS > KUTSAL_ICERI ? sm(1 - (kabeD - KUTSAL_ICERI) / (KUTSAL_DIS - KUTSAL_ICERI)) : 0,
      bahce: bs?.bahce,
      su: bs?.su,
      ruzgar: bs ? 0.5 : undefined,
      suKonum: bs?.suKonum,
      bahceKonum: bs?.bahceKonum,
      ayet: kart.hidden ? 0 : 1,
      dinleyici: { x: cx, y: cy, z: kamera.position.y, fx: Math.sin(yaw * DER), fy: Math.cos(yaw * DER) },
      ates: ps ? ps.ates : undefined,
      atesKonum: ps?.atesKonum,
      halka: ps ? ps.halka : undefined,
      halkaKonum: ps?.halkaKonum,
      carsiKonum: hazvere.konum,
      kuyuKonum: kuyuK,
      kervanKonum: kv ? [kv.x, kv.y] : null,
    });
  }
  let zamanT2 = 0;
  let isikSay = 0;
  const isikSecim: ({ x: number; y: number; z: number; g?: number } | undefined)[] = [];
  const isikAday: { d: number; i: number }[] = [];
  function isikSec(cx: number, cy: number) {
    isikAday.length = 0;
    const L = panayir && durum.panayirKurulu ? evSonuc.isikli.concat(panayir.isiklar) : evSonuc.isikli;
    for (let i = 0; i < L.length; i++) {
      const dx = L[i].x - cx;
      const dy = L[i].y - cy;
      const d = dx * dx + dy * dy;
      if (d < 70 * 70) isikAday.push({ d, i });
    }
    isikAday.sort((a, b) => a.d - b.d);
    for (let i = 0; i < NOKTA_ISIK; i++) isikSecim[i] = isikAday[i] ? L[isikAday[i].i] : undefined;
  }
  let golgeSay = 0;
  // ——— Kendini ayarlayan çözünürlük: kare uzarsa piksel oranı iner, rahatlayınca çıkar ———
  const ORAN_EN_COK = Math.min(window.devicePixelRatio || 1, 2);
  const ORAN_EN_AZ = Math.min(0.75, ORAN_EN_COK);
  let oran = Math.min(ORAN_EN_COK, 1.5);
  let hizOnceki = 0;
  let hizTop = 0;
  let hizN = 0;
  let hizBekle = 0;
  let oranTavan = ORAN_EN_COK;
  function hizOlc() {
    const s = performance.now();
    const d = s - hizOnceki;
    hizOnceki = s;
    if (d > 400) return; // sekme dönüşü ya da ilk kare
    hizTop += d;
    if (++hizN < 45) return;
    const ort = hizTop / hizN;
    hizTop = hizN = 0;
    let yeni = oran;
    if (ort > 21) {
      yeni = Math.max(ORAN_EN_AZ, oran * (ort > 34 ? 0.7 : 0.85));
      oranTavan = oran * 0.95; // bu oranda zorlandı: bir daha oraya çıkıp gidip gelmesin
      hizBekle = 6;
    } else if (ort < 17.6 && --hizBekle <= 0) yeni = Math.min(ORAN_EN_COK, oranTavan, oran * 1.12);
    if (Math.abs(yeni - oran) < 0.03) return;
    oran = yeni;
    renderer.setPixelRatio(oran);
  }
  function kare(dt: number) {
    // iniş
    if (inisT >= 0) {
      inisT += dt;
      const k = ease(inisT / INIS_SURE);
      kusK = 1 - k;
      kusHedef = 0;
      if (inisT >= INIS_SURE) {
        inisT = -1;
        kusK = 0;
        yaz('Yürüyebilirsin: W A S D, fareyle bak. B tuşu kuşbakışı.');
      }
    } else {
      kusK += (kusHedef - kusK) * Math.min(1, dt * 3.2);
      if (Math.abs(kusK - kusHedef) < 0.002) kusK = kusHedef;
    }
    const ileri = (tus.has('KeyW') || tus.has('ArrowUp') ? 1 : 0) - (tus.has('KeyS') || tus.has('ArrowDown') ? 1 : 0) + cubuk.ileri;
    const sag = (tus.has('KeyD') || tus.has('ArrowRight') ? 1 : 0) - (tus.has('KeyA') || tus.has('ArrowLeft') ? 1 : 0) + cubuk.sag;
    const hizli = tus.has('KeyF');
    const kos = tus.has('ShiftLeft') || tus.has('ShiftRight');
    if (inisT < 0 && kusHedef < 0.5 && kusK < 0.5) {
      const din = halk && halkGoster.v ? halk.dinamik(D.x, D.y) : [];
      Object.assign(D, adimla(D, { ileri: Math.max(-1, Math.min(1, ileri)), sag: Math.max(-1, Math.min(1, sag)), hiz: hizli ? 'hizli' : kos ? 'kos' : 'yuru' }, dt, zemin, din.length ? yurEngel.concat(din) : yurEngel));
      D.pitch = yuruPitch;
    } else if (inisT < 0 && kusK >= 0.5) {
      // kuşbakışı: bakış yönünde süzül, hız irtifayla orantılı
      const v = kusYuk * 0.5;
      const c = Math.cos(kusYaw * DER);
      const s = Math.sin(kusYaw * DER);
      const fx = s * ileri + c * sag;
      const fy = c * ileri - s * sag;
      kusX = Math.max(zemin.sinir[0] + 50, Math.min(zemin.sinir[2] - 50, kusX + fx * v * dt));
      kusY = Math.max(zemin.sinir[1] + 50, Math.min(zemin.sinir[3] - 50, kusY + fy * v * dt));
      if (tus.has('KeyQ')) kusYuk = Math.min(4000, kusYuk * (1 + dt));
      if (tus.has('KeyE')) kusYuk = Math.max(40, kusYuk / (1 + dt));
    }
    if (kusK < 0.5 && inisT < 0 && kusHedef < 0.5) {
      kusX += (D.x - kusX) * Math.min(1, dt * 6);
      kusY += (D.y - kusY) * Math.min(1, dt * 6);
    }
    // kamera: yürüyüş ↔ kuşbakışı karışımı
    const k = ease(kusK);
    const cx = D.x * (1 - k) + (inisT >= 0 ? D.x : kusX) * k;
    const cy = D.y * (1 - k) + (inisT >= 0 ? D.y : kusY) * k;
    const zeminH = zemin.yukseklik(cx, cy);
    const ust = GOZ_YUKSEKLIGI * (1 - k) + (inisT >= 0 ? 700 : kusYuk) * k;
    const yaw = inisT >= 0 ? D.yaw : D.yaw * (1 - k) + kusYaw * k;
    const pitch = yuruPitch * (1 - k) + (inisT >= 0 ? -58 : kusPitch) * k;
    // kuşbakışında bakış hedefi (cx, cy) ekranın ortasında kalsın: kamera bakış yönünün tersine geri çekilir
    const geri = k > 0.001 ? (k * ust) / Math.max(0.2, Math.tan(-pitch * DER)) : 0;
    const kx = cx - Math.sin(yaw * DER) * geri;
    const ky = cy - Math.cos(yaw * DER) * geri;
    kamera.position.copy(kps(kx, ky, Math.max(zeminH, zemin.yukseklik(kx, ky)) + ust));
    kamera.rotation.set(pitch * DER, -yaw * DER, 0);
    gok.takip(kamera.position);
    if (panayir && durum.panayirKurulu) panayir.guncelle(dt, zamanT2 += dt, cx, cy, 1 - Math.min(1, Math.max(0, gok.isik.gun * 3)));
    if (halk) {
      halk.guncelle(dt, kamera.position, D);
      sesSay += dt;
      if (sesSay > 0.1 || dt === 0) {
        sesSay = 0;
        sesBildir(cx, cy);
      }
    }
    if (bahce) {
      zamanT += dt;
      bahce.guncelle(animAcik() ? dt : 0, animAcik() ? zamanT : 0, cx, cy, durum.saat, true);
    }
    // kapı ışıkları: ~3 sn'de bir en yakın ışıklı kapılar seçilir; her biri hafifçe titrer (ocak alevi)
    isikSay += dt;
    if (isikSay > 0.4 || dt === 0) {
      isikSay = 0;
      isikSec(cx, cy);
      evSonuc.ayrintiSinir(cx, cy, k > 0.3 ? 900 : 320);
    }
    {
      const a = isikDurum.aksam;
      const tt = performance.now() / 1000;
      noktaIsiklar.forEach((l, i) => {
        const sec = isikSecim[i];
        // Görünür ışık sayısı değişince three bütün malzemeleri yeniden derler (yürürken takılma): hepsi birlikte açılır
        l.visible = a > 0.02;
        if (!sec) {
          l.intensity = 0;
          return;
        }
        l.position.set(sec.x, sec.z + 1.1, -sec.y);
        l.intensity = a * 22 * (sec.g ?? 1) * (0.88 + 0.12 * Math.sin(tt * 7.3 + i * 2.1) * Math.sin(tt * 3.1 + i));
      });
    }
    // gölge kamerası kamerayı izler
    v3.copy(kamera.position);
    v3.y = zeminH;
    gunIsik.target.position.copy(v3);
    gunIsik.position.copy(v3).addScaledVector(gok.isik.gunes, 500);
    const kapsam = 110 + 200 * k;
    sc.left = sc.bottom = -kapsam;
    sc.right = sc.top = kapsam;
    sc.updateProjectionMatrix();
    ayIsik.position.copy(v3).addScaledVector(gok.isik.ay, 500);
    ayIsik.target.position.copy(v3);
    // etiketler: yakındakiler; üst üste binenlerden yakın olan kalır
    kamera.updateMatrixWorld();
    sahne.updateMatrixWorld();
    {
      const W = host.clientWidth;
      const Hh = host.clientHeight;
      const lim = 170 + 1500 * k;
      const adaylar: { r: Kayit; d: number }[] = [];
      for (const r of kayitlar) {
        if (!r.etiketNesne) continue;
        const d = Math.hypot(r.x - cx, r.y - cy);
        if (d < lim && r.nesne.visible) adaylar.push({ r, d });
        else r.etiketNesne.element.style.opacity = '0';
      }
      adaylar.sort((p, q2) => p.d - q2.d);
      const dolu: [number, number, number, number][] = [];
      for (const { r } of adaylar) {
        const e = r.etiketNesne!.element;
        r.etiketNesne!.getWorldPosition(v3);
        v3.project(kamera);
        const ekranda = v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05;
        const sxp = (v3.x * 0.5 + 0.5) * W;
        const syp = (1 - (v3.y * 0.5 + 0.5)) * Hh;
        const ew = e.offsetWidth || 150;
        const eh = e.offsetHeight || 22;
        const kutu: [number, number, number, number] = [sxp - ew / 2 - 4, syp - eh - 4, sxp + ew / 2 + 4, syp + 4];
        const cakisir = dolu.some((o) => kutu[0] < o[2] && kutu[2] > o[0] && kutu[1] < o[3] && kutu[3] > o[1]);
        if (ekranda && !cakisir) {
          dolu.push(kutu);
          e.style.opacity = '1';
        } else e.style.opacity = '0';
      }
    }
    // Gölge haritası sahneyi ikinci kez çizdirir: saniyede 12 kez yenilenmesi yeter
    golgeSay += dt;
    if (dt === 0 || golgeSay > 1 / 12) {
      golgeSay = 0;
      renderer.shadowMap.needsUpdate = gunIsik.visible;
    }
    if (dt > 0) hizOlc();
    renderer.render(sahne, kamera);
    etiketIsleyici.render(sahne, kamera);
    hudSay += dt;
    if (hudSay > 0.12 || dt === 0) {
      hudSay = 0;
      hudGuncelle();
      kartGuncelle();
    }
  }

  // ——— Boyut ———
  const boyutla = () => {
    const w = Math.max(320, host.clientWidth);
    const h = Math.max(240, host.clientHeight);
    renderer.setSize(w, h);
    etiketIsleyici.setSize(w, h);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    kare(0);
  };
  const ro = new ResizeObserver(boyutla);
  ro.observe(host);

  // ——— Denetimler ———
  const yilKay = q<HTMLInputElement>('yil');
  yilKay.max = String(ayar.yillar.length - 1);
  yilKay.value = String(durum.yilIndex);
  const yilYazi = q('yil-yazi');
  const yilAyarla = (i: number) => {
    durum.yilIndex = Math.max(0, Math.min(ayar.yillar.length - 1, i));
    yilKay.value = String(durum.yilIndex);
    yilYazi.textContent = ayar.yillar[durum.yilIndex].ad;
    qa('yil-dugme').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.i) === durum.yilIndex)));
    katmanlariUygula();
    zamaniUygula();
    kare(0);
  };
  yilKay.addEventListener('input', () => yilAyarla(Number(yilKay.value)));
  qa('yil-dugme').forEach((b) => b.addEventListener('click', () => yilAyarla(Number(b.dataset.i))));
  const saatKay = q<HTMLInputElement>('saat');
  saatKay.value = String(durum.saat);
  const saatAyarla = (s: number) => {
    durum.saat = ((s % 24) + 24) % 24;
    saatKay.value = String(durum.saat);
    zamaniUygula();
    kare(0);
  };
  saatKay.addEventListener('input', () => saatAyarla(Number(saatKay.value)));
  const kaynakDugme = q('kaynak');
  const kaynakAyarla = (v: boolean) => {
    durum.kaynakGoster = v;
    kaynakDugme.setAttribute('aria-pressed', String(v));
    katmanlariUygula();
    kare(0);
  };
  kaynakDugme.addEventListener('click', () => kaynakAyarla(!durum.kaynakGoster));
  for (const e of ETIKETLER) {
    const c = q<HTMLInputElement>(`kat-${e}`);
    c.checked = true;
    c.addEventListener('change', () => {
      durum.gorunur[e] = c.checked;
      katmanlariUygula();
      kare(0);
    });
  }
  const halkKut = q<HTMLInputElement>('kat-halk');
  halkKut.checked = true;
  halkKut.addEventListener('change', () => {
    halkGoster.v = halkKut.checked;
    katmanlariUygula();
    kare(0);
  });
  // Mevsim: bahçeli şehirde yılın gününü bir sonraki bahçe mevsiminin başına kaydırır (güneş de ona göre değişir)
  // Panayır günü: Zilhicce'nin 1'i ile 8'i arası kurulu (TDV "Zülmecâz"); 0 ve 9'da alan boştur
  const pGunKay = kok.querySelector<HTMLInputElement>('[data-sy="panayir-gun"]');
  pGunKay?.addEventListener('input', () => {
    durum.panayirGun = Number(pGunKay.value);
    zamaniUygula();
    kare(0);
  });
  const mevsimDugme = kok.querySelector<HTMLElement>('[data-sy="mevsim"]');
  if (mevsimDugme) {
    mevsimDugme.hidden = !bahce;
    mevsimDugme.addEventListener('click', () => {
      if (!bahce || !profil.bahce) return;
      const jd0 = jd - durum.gunKay;
      const simdi = bahce.sezon()?.id;
      const liste = profil.bahce.sezonlar;
      const sira = Math.max(0, liste.findIndex((x) => x.id === simdi));
      const hedef = liste[(sira + 1) % liste.length].id;
      for (let g = durum.gunKay + 1; g < durum.gunKay + 400; g++) {
        const ay = gundenTarih(jd0 + g).ay;
        if (liste.find((x) => x.id === hedef)?.aylar.includes(ay)) {
          // Aynı takvim yılında kal: yılın sonuna geçince başa sar (olay yılı değişmesin)
          let gg = g;
          const yil = ayar.yillar[durum.yilIndex].yil;
          while (gundenTarih(jd0 + gg).yil > Math.max(yil, gundenTarih(jd0).yil)) gg -= 365;
          durum.gunKay = gg;
          break;
        }
      }
      zamaniUygula();
      kare(0);
    });
  }
  const sesDugme = q('ses');
  const sesYaz = () => {
    sesDugme.setAttribute('aria-pressed', String(sesAcik()));
    sesDugme.textContent = sesAcik() ? 'Ses: açık' : 'Ses: kapalı';
  };
  sesYaz();
  const sesOlay = () => sesYaz();
  window.addEventListener('uzayli:ses-durum', sesOlay);
  sesDugme.addEventListener('click', async () => {
    await sesAyarla(!sesAcik());
    sesYaz();
  });
  if (halk) sesSahneHavasi(profil.havasi);
  qa('kus').forEach((b) => b.addEventListener('click', () => kusDegistir()));
  q('inis').addEventListener('click', () => {
    if (animAcik()) {
      inisT = 0;
    } else {
      D.x = profil.baslangic.x;
      D.y = profil.baslangic.y;
    }
    kusK = 1;
    kusHedef = 0;
  });

  // ——— Döngü ———
  const dongu = donguKur({
    eleman: kok,
    adim: (dt) => kare(dt),
    degisince: (o) => {
      kok.classList.toggle('duruyor', !o);
    },
  });
  q('oynat').addEventListener('click', () => dongu.degistir());

  // ——— Başlat ———
  yilAyarla(0);
  boyutla();
  yaz('');
  if (animAcik()) {
    kusK = 1;
    kusX = D.x;
    kusY = D.y;
    inisT = 0;
  } else {
    yaz('Animasyonlar kapalı: iniş atlandı. "Yürüyüşü başlat"a bas, W A S D ile yürü.');
  }
  kare(0);

  if (location.hash.includes('test')) {
    (window as unknown as Record<string, unknown>).__sehir = {
      git(x: number, y: number, yaw?: number, pitch?: number) {
        inisT = -1;
        kusK = kusHedef = 0;
        D.x = x;
        D.y = y;
        if (yaw !== undefined) D.yaw = yaw;
        if (pitch !== undefined) yuruPitch = pitch;
        kare(0);
      },
      kus(v: boolean, x = 0, y = 0, yuk = 320, pitch = -52) {
        inisT = -1;
        kusX = x;
        kusY = y;
        kusYuk = yuk;
        kusPitch = pitch;
        kusYaw = D.yaw;
        kusHedef = kusK = v ? 1 : 0;
        kare(0);
      },
      saat: saatAyarla,
      yil: yilAyarla,
      mevsim: () => mevsimDugme?.click(),
      bahce: () => bahce,
      zemin: () => zemin,
      kaynak: kaynakAyarla,
      kare,
      sahne: () => ({ sahne, renderer, kamera }),
      panayir: () => panayir,
      sayilar: () => ({ pan: panayir?.sayilar() ?? null, ev: evler.length, engel: yurEngel.length, kayit: kayitlar.length, halk: halk?.sayilar() ?? null, bahce: bahce?.sayilar() ?? null }),
      halk: () => halk,
      evler: () => evler.slice(0, 400),
      durum: () => ({ ...D, kusK, inisT }),
      dongu,
    };
  }

  ayrilirkenYap(() => {
    ro.disconnect();
    document.removeEventListener('fullscreenchange', tamDegisti);
    window.removeEventListener('keydown', kd);
    window.removeEventListener('keyup', ku);
    window.removeEventListener('blur', blur);
    window.removeEventListener('uzayli:ses-durum', sesOlay);
    sesSahneHavasi(null);
    halk?.at();
    bahce?.at();
    panayir?.at();
    if (document.pointerLockElement === el) document.exitPointerLock();
    gok.at();
    sahne.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry?.dispose();
        const mt = m.material;
        (Array.isArray(mt) ? mt : [mt]).forEach((x) => x?.dispose?.());
      }
    });
    Object.values(bicimMat).forEach((m) => m.dispose());
    renderer.dispose();
    renderer.domElement.remove();
    etiketIsleyici.domElement.remove();
    delete (window as unknown as Record<string, unknown>).__sehir;
  });
}
