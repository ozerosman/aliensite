// KURAN · 3B HARİTA (v0.19). Three.js, y yukarı; x doğu, −z kuzey (güneyden kuzeye bakılır).
//
// Ne çiziyor:
//  - Gerçek kıyı çizgisi (Natural Earth 10 m, kiyi.json): kara/deniz dokusu. Yükseklik verisi varsa (public/kuran/arazi)
//    arazi o yükseklikte kabartılır ve renk yüksekliğe ve eğime göre verilir; yoksa arazi DÜZ çizilir ve haritada yazar.
//  - Yerler (etiket) ve yollar (kesikli çizgi = şematik, yerler arası düz hat). Yolun üstünde kişi resmedilmez;
//    yalnız yolun yönünü ve zamanını gösteren tek bir ışık noktası yürür.
//  - Güneş: olayın gününde Mekke'deki Güneş'in yönü; ışık ona göre gelir (gece loş). Gölge yalnız arazi varsa açılır.
//  - Kamera: iki ölçek (Bölge, Hicaz), olaydan olaya süzülme, fare ile gezinme, W A S D, tam ekran.
//  Ekranda değilken ya da sekme gizliyken çizim durur; hareket azaltma ayarında süzülme yerine anlık geçiş olur.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { renkler } from '../sim/grafik';
import { DER, gokDurumu, MEKKE } from './astro.ts';
import { DUZ_KARA, R_DUNYA, demKur, demOrnekle, icinde, yukseklikRengi, type Dem, type Sinir } from './arazi.ts';

export interface YerV {
  id: string;
  ad: string;
  enlem: number;
  boylam: number;
  tur: string;
  yaklasik: boolean;
  olcek: 'bolge' | 'yakin';
}
export interface YolV {
  id: string;
  ad: string;
  noktalar: string[];
  yaklasik: boolean;
  not?: string;
}
export interface HaritaOlay {
  id: string;
  baslik: string;
  yer: string;
  yol?: string;
  /** gökyüzü ve Güneş için evrensel zamanda Jülyen gün */
  jd: number;
}
export interface HaritaGirdi {
  kap: HTMLElement;
  yerler: YerV[];
  yollar: YolV[];
  olaylar: HaritaOlay[];
  kiyi: { sinir: Sinir; halkalar: number[][][] };
  ayar: { enlem0: number; sinir: Sinir; dikeyAbarti: number; araziMeta: string | null; sehirler?: { id: string; ad: string; enlem: number; boylam: number; km: number }[] };
  /** Şehir etiketine Hicaz ölçeğinde tıklanınca şehre inilir */
  sehreGit?: (id: string) => void;
  /** kamera şehre (ayar.sehirler) bu kadar yaklaşınca true, uzaklaşınca false: "Şehre in" düğmesi için */
  yaklasti?: (id: string, yakin: boolean) => void;
  /** işaretçiye (etiket ya da nokta) tıklanınca; yer birden çok olaya sahipse sıradaki olay seçilir */
  olayaTikla: (olayId: string) => void;
  /** kullanıcı kamerayı kendi eliyle oynattı (Oynat duraklasın) */
  serbest: () => void;
  /** arazi durumu: 'var' | 'yok' */
  araziDurumu: (d: 'var' | 'yok', kaynak?: string) => void;
}
export interface Harita {
  sec: (olayId: string | null, gecisSure?: number) => void;
  olcek: (o: 'bolge' | 'hicaz') => void;
  abarti: (v: number) => void;
  tamEkran: () => void;
  /** Oynat sırasında ışığı yanmış (gidilmiş) yollar */
  gidilenYollar: (idler: string[]) => void;
  araziVar: () => boolean;
}

const ESIK_YAKIN = 1700; // km: bu kameradan yakında "yakın" etiketler açılır; uzakta bölge adları
const KARA_RENK = [172, 150, 108];

const kesif = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export async function haritaKur(g: HaritaGirdi): Promise<Harita> {
  const { kap, ayar } = g;
  const [b0, e0, b1, e1] = ayar.sinir;
  const lonC = (b0 + b1) / 2;
  const latC = (e0 + e1) / 2;
  const kx = R_DUNYA * DER * Math.cos(ayar.enlem0 * DER); // km / derece boylam
  const kz = R_DUNYA * DER; // km / derece enlem
  const X = (lon: number) => (lon - lonC) * kx;
  const Z = (lat: number) => -(lat - latC) * kz;
  const gen = (b1 - b0) * kx;
  const yuk = (e1 - e0) * kz;

  let abarti = ayar.dikeyAbarti;
  let cikti = false;
  let kirli = true;
  // Sayfadan çıkış, yükleme bitmeden gelirse de temizlik çalışsın: temizlikFn sonradan atanır.
  let temizlikFn: (() => void) | null = null;
  ayrilirkenYap(() => {
    cikti = true;
    temizlikFn?.();
  });

  // ── Renderer ────────────────────────────────────────────────────────────────────────────────────────────
  const renk = renkler();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(new THREE.Color(renk.zemin || '#0a0c13'), 1);
  renderer.domElement.className = 'vh-tuval';
  kap.appendChild(renderer.domElement);
  const etiketR = new CSS2DRenderer();
  etiketR.domElement.className = 'vh-etiketler';
  kap.appendChild(etiketR.domElement);

  const sahne = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(38, 1, 1, 30000);
  const kontrol = new OrbitControls(kamera, renderer.domElement);
  kontrol.enableDamping = true;
  kontrol.dampingFactor = 0.09;
  kontrol.maxPolarAngle = Math.PI / 2 - 0.06;
  kontrol.minDistance = 25;
  kontrol.maxDistance = 6500;
  kontrol.screenSpacePanning = false;

  // ── Işık ────────────────────────────────────────────────────────────────────────────────────────────────
  const gunes = new THREE.DirectionalLight(0xfff1dc, 2);
  const hemi = new THREE.HemisphereLight(0xaabbdd, 0x403830, 0.5);
  sahne.add(gunes, gunes.target, hemi);

  // ── Kara/deniz dokusu: kıyı çizgisi (gerçek veri) ─────────────────────────────────────────────────────────
  const dokuGen = 3600;
  const dokuYuk = Math.round((dokuGen * yuk) / gen);
  const tuval = document.createElement('canvas');
  tuval.width = dokuGen;
  tuval.height = dokuYuk;
  const c = tuval.getContext('2d', { willReadFrequently: true })!;
  const px = (lon: number) => ((lon - b0) / (b1 - b0)) * dokuGen;
  const py = (lat: number) => ((e1 - lat) / (e1 - e0)) * dokuYuk;
  const denizRenk = [18, 36, 54];
  c.fillStyle = `rgb(${denizRenk.join(',')})`;
  c.fillRect(0, 0, dokuGen, dokuYuk);
  const karaYolu = new Path2D();
  for (const h of g.kiyi.halkalar) {
    h.forEach(([lon, lat], i) => (i ? karaYolu.lineTo(px(lon), py(lat)) : karaYolu.moveTo(px(lon), py(lat))));
    karaYolu.closePath();
  }
  c.fillStyle = `rgb(${KARA_RENK.join(',')})`;
  c.fill(karaYolu, 'evenodd');

  // ── Arazi verisi (varsa) ──────────────────────────────────────────────────────────────────────────────────
  let taban: Dem | null = null;
  let araziKaynak: string | undefined;
  const detaylar: Dem[] = [];
  async function pngOku(url: string): Promise<{ w: number; h: number; rgba: Uint8ClampedArray }> {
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
  try {
    if (!ayar.araziMeta) throw new Error('arazi yok');
    const r = await fetch(ayar.araziMeta);
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || !ct.includes('json')) throw new Error('arazi yok');
    const meta = (await r.json()) as { kaynak?: string; taban: { dosya: string; sinir: Sinir }; detay?: { dosya: string; sinir: Sinir }[] };
    araziKaynak = meta.kaynak;
    const dizin = ayar.araziMeta.replace(/[^/]*$/, '');
    const t = await pngOku(dizin + meta.taban.dosya);
    taban = demKur(meta.taban.sinir, t.w, t.h, t.rgba);
    for (const d of meta.detay ?? []) {
      const p = await pngOku(dizin + d.dosya);
      detaylar.push(demKur(d.sinir, p.w, p.h, p.rgba));
    }
  } catch {
    taban = null;
    detaylar.length = 0;
  }
  const araziVar = taban !== null;
  g.araziDurumu(araziVar ? 'var' : 'yok', araziKaynak);

  /** (boylam, enlem) → metre ve eğim; en ayrıntılı kutu önce. Veri yoksa null. */
  function arazidenOku(lon: number, lat: number): { yuk: number; egim: number } | null {
    for (let i = detaylar.length - 1; i >= 0; i--) if (icinde(detaylar[i], lon, lat)) return demOrnekle(detaylar[i], lon, lat);
    return taban ? demOrnekle(taban, lon, lat) : null;
  }
  const karaMi = (lon: number, lat: number) => {
    const x = Math.max(0, Math.min(dokuGen - 1, Math.floor(px(lon))));
    const y = Math.max(0, Math.min(dokuYuk - 1, Math.floor(py(lat))));
    return maske[(y * dokuGen + x) * 4] > 100;
  };
  // kara maskesi: boyamadan önceki hâl (deniz koyu, kara açık)
  const maske = c.getImageData(0, 0, dokuGen, dokuYuk).data;
  /** km cinsinden yükseklik (deniz ve veri yok = 0) */
  const yukKm = (lon: number, lat: number) => {
    if (!taban || !karaMi(lon, lat)) return 0;
    const o = arazidenOku(lon, lat);
    return o ? Math.max(0, o.yuk) / 1000 : 0;
  };

  // Doku: veri varsa her kara pikseli yüksekliğe ve eğime göre boyanır
  if (taban) {
    const im = c.getImageData(0, 0, dokuGen, dokuYuk);
    const d = im.data;
    for (let y = 0; y < dokuYuk; y++) {
      const lat = e1 - ((y + 0.5) / dokuYuk) * (e1 - e0);
      for (let x = 0; x < dokuGen; x++) {
        const i = (y * dokuGen + x) * 4;
        if (d[i] <= 100) continue;
        const lon = b0 + ((x + 0.5) / dokuGen) * (b1 - b0);
        const o = arazidenOku(lon, lat);
        const k = o ? yukseklikRengi(Math.max(0, o.yuk), o.egim) : DUZ_KARA;
        d[i] = k[0];
        d[i + 1] = k[1];
        d[i + 2] = k[2];
      }
    }
    c.putImageData(im, 0, 0);
  }
  // kıyı çizgisi: ince, açık
  c.lineWidth = 1.3;
  c.strokeStyle = 'rgba(236,222,186,0.55)';
  c.stroke(karaYolu);
  const doku = new THREE.CanvasTexture(tuval);
  doku.colorSpace = THREE.SRGBColorSpace;
  doku.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  doku.generateMipmaps = true;
  doku.minFilter = THREE.LinearMipmapLinearFilter;

  // ── Arazi ağları ──────────────────────────────────────────────────────────────────────────────────────────
  const malzeme = new THREE.MeshStandardMaterial({ map: doku, roughness: 1, metalness: 0 });
  const araziGrubu = new THREE.Group();
  sahne.add(araziGrubu);
  const araziAglari: THREE.Mesh[] = [];
  const nx = taban ? Math.min(taban.w - 1, 260) : 2;
  const nz = taban ? Math.round((nx * yuk) / gen) : 2;

  function izgara(sinir: Sinir, sx: number, sz: number, etek: number, polygon: boolean) {
    const [l0, a0, l1, a1] = sinir;
    const poz: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const sutun = sx + 1;
    for (let j = 0; j <= sz; j++)
      for (let i = 0; i <= sx; i++) {
        const lon = l0 + (i / sx) * (l1 - l0);
        const lat = a1 - (j / sz) * (a1 - a0);
        poz.push(X(lon), yukKm(lon, lat), Z(lat));
        uv.push((lon - b0) / (b1 - b0), (lat - e0) / (e1 - e0));
      }
    for (let j = 0; j < sz; j++)
      for (let i = 0; i < sx; i++) {
        const a = j * sutun + i;
        idx.push(a, a + sutun, a + 1, a + 1, a + sutun, a + sutun + 1);
      }
    if (etek > 0) {
      // etek: kenar köşelerinin altına inen şerit; döşemeler arası çatlakları kapatır
      const kenar: number[] = [];
      for (let i = 0; i <= sx; i++) kenar.push(i);
      for (let j = 1; j <= sz; j++) kenar.push(j * sutun + sx);
      for (let i = sx - 1; i >= 0; i--) kenar.push(sz * sutun + i);
      for (let j = sz - 1; j > 0; j--) kenar.push(j * sutun);
      const ilk = poz.length / 3;
      for (const k of kenar) {
        poz.push(poz[k * 3], poz[k * 3 + 1] - etek, poz[k * 3 + 2]);
        uv.push(uv[k * 2], uv[k * 2 + 1]);
      }
      for (let n = 0; n < kenar.length; n++) {
        const m = (n + 1) % kenar.length;
        idx.push(kenar[n], ilk + n, kenar[m], kenar[m], ilk + n, ilk + m);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = polygon ? malzeme.clone() : malzeme;
    if (polygon) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = -2;
      m.polygonOffsetUnits = -2;
    }
    const mesh = new THREE.Mesh(geo, m);
    mesh.scale.y = abarti;
    mesh.castShadow = taban !== null;
    mesh.receiveShadow = taban !== null;
    araziGrubu.add(mesh);
    araziAglari.push(mesh);
    return mesh;
  }
  izgara(ayar.sinir, nx, nz, 0, false);
  for (const d of detaylar) {
    const sx = Math.min(d.w - 1, 300);
    const sz = Math.min(d.h - 1, Math.round((sx * (d.sinir[3] - d.sinir[1])) / ((d.sinir[2] - d.sinir[0]) * Math.cos(ayar.enlem0 * DER))));
    izgara(d.sinir, sx, sz, 0.35, true);
  }
  if (taban) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    gunes.castShadow = true;
    gunes.shadow.mapSize.set(2048, 2048);
    gunes.shadow.bias = -0.0004;
    gunes.shadow.normalBias = 0.35;
  }

  // ── Yerler, etiketler, işaretler ──────────────────────────────────────────────────────────────────────────
  const yerHarita = new Map(g.yerler.map((y) => [y.id, y]));
  const olayHarita = new Map(g.olaylar.map((o) => [o.id, o]));
  const yerOlaylari = new Map<string, string[]>();
  for (const o of g.olaylar) yerOlaylari.set(o.yer, [...(yerOlaylari.get(o.yer) ?? []), o.id]);

  interface Etiket { yer: YerV; el: HTMLElement; nesne: CSS2DObject }
  const etiketler: Etiket[] = [];
  const poz3 = (lon: number, lat: number, kaldir = 0.4) => new THREE.Vector3(X(lon), yukKm(lon, lat) * abarti + kaldir, Z(lat));
  for (const y of g.yerler) {
    const el = document.createElement(yerOlaylari.has(y.id) ? 'button' : 'div');
    el.className = `vh-etiket vh-${y.tur}${y.yaklasik ? ' vh-yaklasik' : ''}${y.olcek === 'yakin' ? ' vh-yakin' : ''}`;
    if (el instanceof HTMLButtonElement) el.type = 'button';
    el.dataset.yer = y.id;
    const nokta = document.createElement('span');
    nokta.className = 'vh-nokta';
    nokta.setAttribute('aria-hidden', 'true');
    const ad = document.createElement('span');
    ad.className = 'vh-ad';
    ad.textContent = y.ad;
    el.append(nokta, ad);
    if (yerOlaylari.has(y.id)) {
      el.title = `${y.ad}: ${yerOlaylari.get(y.id)!.length} olay${y.yaklasik ? ' · konum yaklaşık' : ''}`;
      el.addEventListener('click', () => {
        // Şehir etiketi: Hicaz ölçeğinde ya da yakında tıklamak şehre iner (olaylar zaman çizgisinden seçilir)
        const sh = y.tur === 'sehir' ? ayar.sehirler?.find((c) => Math.abs(y.enlem - c.enlem) < 0.05 && Math.abs(y.boylam - c.boylam) < 0.05) : undefined;
        if (sh && sehreYakin.get(sh.id) && g.sehreGit) {
          g.sehreGit(sh.id);
          return;
        }
        const ids = yerOlaylari.get(y.id)!;
        const simdi = secili ? ids.indexOf(secili) : -1;
        g.olayaTikla(ids[(simdi + 1) % ids.length]);
      });
    } else if (y.yaklasik) el.title = `${y.ad}: konum yaklaşık`;
    const nesne = new CSS2DObject(el);
    nesne.center.set(y.tur === 'bolge' ? 0.5 : 0, 0.5); // nokta, yerin tam üstünde dursun (yazı sağında)
    nesne.position.copy(poz3(y.boylam, y.enlem));
    sahne.add(nesne);
    etiketler.push({ yer: y, el, nesne });
  }

  // ── Yollar ────────────────────────────────────────────────────────────────────────────────────────────────
  interface Yol { v: YolV; ham: [number, number][]; kutu: LineGeometry; cizgi: Line2; malz: LineMaterial; uzunluk: number; km: number[]; poz: THREE.Vector3[] }
  const yollar = new Map<string, Yol>();
  const yolRengi = new THREE.Color(renk.sicak || '#e2b56a');
  function yolNoktalari(v: YolV): [number, number][] {
    const ham: [number, number][] = [];
    for (let i = 0; i < v.noktalar.length - 1; i++) {
      const a = yerHarita.get(v.noktalar[i])!;
      const b = yerHarita.get(v.noktalar[i + 1])!;
      const km = Math.hypot((b.boylam - a.boylam) * kx, (b.enlem - a.enlem) * kz);
      const n = Math.max(2, Math.ceil(km / 15));
      for (let k = i === 0 ? 0 : 1; k <= n; k++) ham.push([a.boylam + ((b.boylam - a.boylam) * k) / n, a.enlem + ((b.enlem - a.enlem) * k) / n]);
    }
    return ham;
  }
  function yolKonumlari(y: Yol) {
    const dizi: number[] = [];
    y.poz = y.ham.map(([lon, lat]) => poz3(lon, lat, 0.7));
    y.km = [0];
    y.poz.forEach((p, i) => {
      dizi.push(p.x, p.y, p.z);
      if (i) y.km.push(y.km[i - 1] + p.distanceTo(y.poz[i - 1]));
    });
    y.uzunluk = y.km[y.km.length - 1];
    y.kutu.setPositions(dizi);
    y.cizgi.computeLineDistances();
  }
  for (const v of g.yollar) {
    const kutu = new LineGeometry();
    const malz = new LineMaterial({ color: yolRengi.getHex(), linewidth: 2.2, transparent: true, opacity: 0.35, dashed: true, dashSize: 14, gapSize: 11, depthTest: false });
    const cizgi = new Line2(kutu, malz);
    cizgi.renderOrder = 5;
    const y: Yol = { v, ham: yolNoktalari(v), kutu, cizgi, malz, uzunluk: 0, km: [], poz: [] };
    yolKonumlari(y);
    sahne.add(cizgi);
    yollar.set(v.id, y);
  }

  // yolu yürüyen ışık: tek nokta (kişi yok); yön, olayın anlattığı yöndür (yolun ilk noktasından sonuna)
  const isikDoku = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const x = cv.getContext('2d')!;
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,244,214,1)');
    gr.addColorStop(0.25, 'rgba(255,214,140,0.8)');
    gr.addColorStop(1, 'rgba(255,190,90,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  const isik = new THREE.Sprite(new THREE.SpriteMaterial({ map: isikDoku, transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
  isik.visible = false;
  isik.renderOrder = 6;
  sahne.add(isik);

  // seçili olay işareti: yerin çevresinde ince bir halka (ölçek km cinsinden, yerin yerini işaret eder)
  const halka = new THREE.Mesh(
    new THREE.RingGeometry(0.88, 1, 48),
    new THREE.MeshBasicMaterial({ color: yolRengi, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }),
  );
  halka.rotation.x = -Math.PI / 2;
  halka.visible = false;
  halka.renderOrder = 7;
  sahne.add(halka);

  // ── Boyut ─────────────────────────────────────────────────────────────────────────────────────────────────
  function boyutla() {
    const w = kap.clientWidth;
    const h = kap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    etiketR.setSize(w, h);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    for (const y of yollar.values()) y.malz.resolution.set(w, h);
    kirli = true;
  }
  const izleyici = new ResizeObserver(boyutla);
  izleyici.observe(kap);

  // ── Kamera süzülmesi ──────────────────────────────────────────────────────────────────────────────────────
  interface Cerceve { hedef: THREE.Vector3; uzaklik: number; polar: number; azimut: number }
  const bak = (): Cerceve => {
    const fark = kamera.position.clone().sub(kontrol.target);
    const uz = fark.length();
    return { hedef: kontrol.target.clone(), uzaklik: uz, polar: Math.acos(Math.max(-1, Math.min(1, fark.y / uz))), azimut: Math.atan2(fark.x, fark.z) };
  };
  function cerceveUygula(f: Cerceve) {
    kontrol.target.copy(f.hedef);
    kamera.position.set(
      f.hedef.x + f.uzaklik * Math.sin(f.polar) * Math.sin(f.azimut),
      f.hedef.y + f.uzaklik * Math.cos(f.polar),
      f.hedef.z + f.uzaklik * Math.sin(f.polar) * Math.cos(f.azimut),
    );
    kamera.lookAt(f.hedef);
  }
  let tween: { a: Cerceve; b: Cerceve; t: number; sure: number; ziplama: number } | null = null;
  function git(f: Cerceve, sure: number) {
    if (sure <= 0 || !animAcik()) {
      tween = null;
      cerceveUygula(f);
      kontrol.update();
      kirli = true;
      return;
    }
    const a = bak();
    const yatay = Math.hypot(f.hedef.x - a.hedef.x, f.hedef.z - a.hedef.z);
    tween = { a, b: f, t: 0, sure, ziplama: Math.min(900, yatay * 0.28) };
  }
  function tweenIlerle(dt: number) {
    if (!tween) return;
    tween.t = Math.min(1, tween.t + dt / tween.sure);
    const e = kesif(tween.t);
    const { a, b } = tween;
    // azimut en kısa yoldan
    let da = b.azimut - a.azimut;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    cerceveUygula({
      hedef: a.hedef.clone().lerp(b.hedef, e),
      uzaklik: a.uzaklik + (b.uzaklik - a.uzaklik) * e + tween.ziplama * Math.sin(Math.PI * tween.t),
      polar: a.polar + (b.polar - a.polar) * e,
      azimut: a.azimut + da * e,
    });
    kirli = true;
    if (tween.t >= 1) tween = null;
  }
  const POLAR = 0.95;
  const bolgeCerceve = (): Cerceve => ({ hedef: new THREE.Vector3(X(46), 0, Z(24)), uzaklik: 4300, polar: 0.8, azimut: 0 });
  const hicazCerceve = (): Cerceve => ({ hedef: new THREE.Vector3(X(40.8), 0, Z(22.4)), uzaklik: 950, polar: POLAR, azimut: 0 });
  function olayCercevesi(o: HaritaOlay): Cerceve {
    const y = yerHarita.get(o.yer)!;
    const yol = o.yol ? yollar.get(o.yol) : undefined;
    if (yol) {
      let kx0 = Infinity, kx1 = -Infinity, kz0 = Infinity, kz1 = -Infinity;
      for (const p of yol.poz) {
        kx0 = Math.min(kx0, p.x); kx1 = Math.max(kx1, p.x);
        kz0 = Math.min(kz0, p.z); kz1 = Math.max(kz1, p.z);
      }
      const yayilim = Math.max(kx1 - kx0, (kz1 - kz0) * 1.2, 120);
      return { hedef: new THREE.Vector3((kx0 + kx1) / 2, 0, (kz0 + kz1) / 2), uzaklik: Math.min(3600, yayilim * 1.55 + 120), polar: POLAR, azimut: 0 };
    }
    return { hedef: new THREE.Vector3(X(y.boylam), yukKm(y.boylam, y.enlem) * abarti, Z(y.enlem)), uzaklik: 620, polar: POLAR, azimut: 0 };
  }
  cerceveUygula(bolgeCerceve());
  kontrol.update();

  // ── Güneş ve gece ─────────────────────────────────────────────────────────────────────────────────────────
  function gunesiAyarla(jd: number | null) {
    const d = gokDurumu(jd ?? 2440587.5 + Date.now() / 86400000, MEKKE);
    const a = d.gunes.yukseklik * DER;
    const az = d.gunes.azimut * DER;
    // yön (Güneş'e doğru): x doğu, y yukarı, −z kuzey
    const yon = new THREE.Vector3(Math.cos(a) * Math.sin(az), Math.sin(a), -Math.cos(a) * Math.cos(az));
    gunes.userData.yon = yon;
    const gunduz = Math.max(0, Math.min(1, (d.gunes.yukseklik + 1) / 6));
    const alcak = Math.max(0, 1 - Math.max(0, d.gunes.yukseklik) / 25);
    gunes.color.setRGB(1, 0.92 - 0.3 * alcak, 0.82 - 0.5 * alcak);
    gunes.intensity = 2.3 * gunduz;
    const ayIsik = d.ay.yukseklik > 0 ? d.aydinlik : 0;
    hemi.intensity = 0.55 + 0.18 * gunduz + 0.1 * ayIsik;
    hemi.color.setRGB(0.55 + 0.2 * gunduz, 0.62 + 0.15 * gunduz, 0.85);
    gunesKonumla();
    kirli = true;
  }
  function gunesKonumla() {
    const yon = (gunes.userData.yon as THREE.Vector3) ?? new THREE.Vector3(0, 1, 0);
    const yaricap = Math.max(120, kamera.position.distanceTo(kontrol.target) * 0.7);
    gunes.target.position.copy(kontrol.target);
    gunes.position.copy(kontrol.target).addScaledVector(yon, 4000);
    const s = gunes.shadow.camera;
    s.left = -yaricap; s.right = yaricap; s.top = yaricap; s.bottom = -yaricap;
    s.near = 100; s.far = 8000;
    s.updateProjectionMatrix();
  }

  // ── Seçim ve vurgu ────────────────────────────────────────────────────────────────────────────────────────
  let secili: string | null = null;
  let aktifYol: Yol | null = null;
  let isikZaman = 0;
  let isikSure = 0; // süzülme boyunca ışık, süzülme süresi kadar 0→1 gider
  let gidilen = new Set<string>();

  function yolVurgu() {
    for (const [id, y] of yollar) {
      const aktif = aktifYol === y;
      y.malz.opacity = aktif ? 1 : gidilen.has(id) ? 0.7 : 0.3;
      y.malz.linewidth = aktif ? 3.2 : 2.2;
    }
  }
  function sec(olayId: string | null, gecisSure = 0) {
    secili = olayId;
    for (const e of etiketler) e.el.classList.toggle('vh-secili', false);
    const o = olayId ? olayHarita.get(olayId) : undefined;
    if (!o) {
      aktifYol = null;
      halka.visible = false;
      isik.visible = false;
      gunesiAyarla(null);
      yolVurgu();
      kirli = true;
      return;
    }
    const y = yerHarita.get(o.yer)!;
    etiketler.find((e) => e.yer.id === o.yer)?.el.classList.add('vh-secili');
    aktifYol = o.yol ? yollar.get(o.yol) ?? null : null;
    halka.position.set(X(y.boylam), yukKm(y.boylam, y.enlem) * abarti + 1.2, Z(y.enlem));
    halka.visible = true;
    isik.visible = aktifYol !== null;
    isikZaman = 0;
    isikSure = gecisSure;
    gunesiAyarla(o.jd);
    yolVurgu();
    git(olayCercevesi(o), gecisSure);
    kirli = true;
  }
  function isikiIlerlet(dt: number) {
    if (!aktifYol || !isik.visible) return;
    let u: number;
    if (!animAcik()) u = 1;
    else if (isikSure > 0 && isikZaman < isikSure) {
      isikZaman += dt;
      u = Math.min(1, isikZaman / isikSure);
    } else {
      // bekleme: ışık yolu yavaşça yeniden yürür; baştan sona 9 sn, uçlarda bir an durur
      isikZaman += dt;
      const faz = ((isikZaman - Math.max(0, isikSure)) % 10) / 9;
      u = Math.min(1, faz);
    }
    const hedefKm = aktifYol.uzunluk * kesif(u);
    const km = aktifYol.km;
    let i = 1;
    while (i < km.length - 1 && km[i] < hedefKm) i++;
    const t = km[i] === km[i - 1] ? 0 : (hedefKm - km[i - 1]) / (km[i] - km[i - 1]);
    isik.position.lerpVectors(aktifYol.poz[i - 1], aktifYol.poz[i], Math.max(0, Math.min(1, t)));
    kirli = true;
  }

  // ── Etiketler: ölçeğe göre süzülür, sonra ekranda çakışanlar önceliğe göre elenir ───────────────────────────
  const gecici = new THREE.Vector3();
  const genislik = new WeakMap<HTMLElement, number>();
  function etiketleriGuncelle() {
    const uz = kamera.position.distanceTo(kontrol.target);
    const w = kap.clientWidth;
    const h = kap.clientHeight;
    const seciliYer = secili ? olayHarita.get(secili)?.yer : undefined;
    interface Aday { e: Etiket; x: number; y: number; oncelik: number }
    const adaylar: Aday[] = [];
    for (const e of etiketler) {
      const bolge = e.yer.tur === 'bolge';
      const olcekte = bolge ? uz > 1900 : e.yer.olcek === 'bolge' || uz < ESIK_YAKIN;
      gecici.copy(e.nesne.position).project(kamera);
      const ekranda = gecici.z < 1 && Math.abs(gecici.x) < 1.05 && Math.abs(gecici.y) < 1.05;
      if (!ekranda || (!olcekte && e.yer.id !== seciliYer)) {
        e.el.classList.add('vh-gizli');
        continue;
      }
      const oncelik = e.yer.id === seciliYer ? 100 : bolge ? 10 : e.yer.olcek === 'bolge' ? 70 : yerOlaylari.has(e.yer.id) ? 60 : 30;
      adaylar.push({ e, x: (gecici.x * 0.5 + 0.5) * w, y: (-gecici.y * 0.5 + 0.5) * h, oncelik });
    }
    adaylar.sort((a, b) => b.oncelik - a.oncelik);
    const dolu: [number, number, number, number][] = [];
    for (const a of adaylar) {
      let gen = genislik.get(a.e.el);
      if (!gen) {
        gen = a.e.el.offsetWidth;
        if (gen) genislik.set(a.e.el, gen);
        else gen = 80;
      }
      const sol = a.e.yer.tur === 'bolge' ? a.x - gen / 2 : a.x - 6;
      const dik: [number, number, number, number] = [sol, a.y - 10, sol + gen + 4, a.y + 10];
      const cakisir = dolu.some((r) => dik[0] < r[2] && dik[2] > r[0] && dik[1] < r[3] && dik[3] > r[1]);
      a.e.el.classList.toggle('vh-gizli', cakisir);
      if (!cakisir) dolu.push(dik);
    }
    // ışık ve halka ekranda aşağı yukarı aynı boyutta kalsın
    isik.scale.setScalar(uz * 0.026 * 1.6);
    halka.scale.setScalar(Math.max(4, uz * 0.028));
  }

  // ── Klavye: W A S D ──────────────────────────────────────────────────────────────────────────────────────
  const basili = new Set<string>();
  const tusAdi = (k: string) => ({ w: 'ileri', a: 'sol', s: 'geri', d: 'sag', arrowup: 'ileri', arrowleft: 'sol', arrowdown: 'geri', arrowright: 'sag' } as Record<string, string>)[k.toLowerCase()];
  const asagi = (ev: KeyboardEvent) => {
    const t = tusAdi(ev.key);
    if (!t || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    ev.preventDefault();
    basili.add(t);
    tween = null;
    g.serbest();
  };
  const yukari = (ev: KeyboardEvent) => {
    const t = tusAdi(ev.key);
    if (t) basili.delete(t);
  };
  const odakKaybi = () => basili.clear();
  kap.addEventListener('keydown', asagi);
  kap.addEventListener('keyup', yukari);
  kap.addEventListener('blur', odakKaybi);
  function klavyeIlerle(dt: number) {
    if (!basili.size) return;
    const ileri = new THREE.Vector3();
    kamera.getWorldDirection(ileri);
    ileri.y = 0;
    if (ileri.lengthSq() < 1e-6) return;
    ileri.normalize();
    const sag = new THREE.Vector3().crossVectors(ileri, new THREE.Vector3(0, 1, 0));
    const hiz = kamera.position.distanceTo(kontrol.target) * 0.9 * dt;
    const d = new THREE.Vector3();
    if (basili.has('ileri')) d.addScaledVector(ileri, hiz);
    if (basili.has('geri')) d.addScaledVector(ileri, -hiz);
    if (basili.has('sag')) d.addScaledVector(sag, hiz);
    if (basili.has('sol')) d.addScaledVector(sag, -hiz);
    kontrol.target.add(d);
    kamera.position.add(d);
    kirli = true;
  }
  const elBasladi = () => {
    tween = null;
    g.serbest();
  };
  kontrol.addEventListener('start', elBasladi);
  kontrol.addEventListener('change', () => (kirli = true));

  // ── Döngü: yalnız görünürken ──────────────────────────────────────────────────────────────────────────────
  let gorunur = true;
  let calisiyor = false;
  let son = 0;
  const sehreYakin = new Map<string, boolean>();
  function sehirYakinligi() {
    if (!ayar.sehirler || !g.yaklasti) return;
    // Birden çok şehir menzildeyse yalnız kameraya en yakın olanın düğmesi görünür
    const uz = ayar.sehirler.map((sh) => kamera.position.distanceTo(new THREE.Vector3(X(sh.boylam), 0, Z(sh.enlem))));
    // "En yakın" şehri kameranın baktığı yer belirler (kamera hedefin gerisinde durduğu için kameranın kendisi yanıltır)
    const hedefUz = ayar.sehirler.map((sh) => Math.hypot(kontrol.target.x - X(sh.boylam), kontrol.target.z - Z(sh.enlem)));
    // Her şehrin kendi menzili var (Zülmecâz'ınki Mekke'ninkinden çok dar): menzildekiler arasından hedefe en yakın olan seçilir
    const aday = hedefUz.map((d, i) => (uz[i] < ayar.sehirler![i].km ? d : Infinity));
    const enYakin = aday.indexOf(Math.min(...aday));
    for (const [i, sh] of ayar.sehirler.entries()) {
      const yakin = i === enYakin && aday[i] < Infinity;
      if (yakin !== (sehreYakin.get(sh.id) ?? false)) {
        sehreYakin.set(sh.id, yakin);
        g.yaklasti(sh.id, yakin);
      }
    }
  }
  function render() {
    sehirYakinligi();
    gunesKonumla();
    etiketleriGuncelle();
    renderer.render(sahne, kamera);
    etiketR.render(sahne, kamera);
    kirli = false;
  }
  function dongu(t: number) {
    if (cikti || !gorunur || document.hidden) {
      calisiyor = false;
      return;
    }
    const dt = Math.min(0.1, son ? (t - son) / 1000 : 0.016);
    son = t;
    tweenIlerle(dt);
    klavyeIlerle(dt);
    isikiIlerlet(dt);
    if (kontrol.update()) kirli = true;
    if (kirli) render();
    requestAnimationFrame(dongu);
  }
  function baslat() {
    if (calisiyor || cikti || !gorunur || document.hidden) return;
    calisiyor = true;
    son = 0;
    requestAnimationFrame(dongu);
  }
  const gozlem = new IntersectionObserver(
    (l) => {
      gorunur = l[l.length - 1].isIntersecting;
      if (gorunur) baslat();
    },
    { threshold: 0.02 },
  );
  gozlem.observe(kap);
  const gorunurlukDegisti = () => baslat();
  document.addEventListener('visibilitychange', gorunurlukDegisti);
  const tamEkranDegisti = () => {
    boyutla();
    kirli = true;
  };
  document.addEventListener('fullscreenchange', tamEkranDegisti);

  boyutla();
  gunesiAyarla(null);
  yolVurgu();
  render();
  baslat();

  temizlikFn = () => {
    cikti = true;
    gozlem.disconnect();
    izleyici.disconnect();
    document.removeEventListener('visibilitychange', gorunurlukDegisti);
    document.removeEventListener('fullscreenchange', tamEkranDegisti);
    kap.removeEventListener('keydown', asagi);
    kap.removeEventListener('keyup', yukari);
    kap.removeEventListener('blur', odakKaybi);
    kontrol.dispose();
    for (const m of araziAglari) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    for (const y of yollar.values()) {
      y.kutu.dispose();
      y.malz.dispose();
    }
    doku.dispose();
    isikDoku.dispose();
    halka.geometry.dispose();
    (halka.material as THREE.Material).dispose();
    (isik.material as THREE.Material).dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
    etiketR.domElement.remove();
  };
  if (cikti) temizlikFn();

  return {
    sec,
    olcek: (o) => git(o === 'bolge' ? bolgeCerceve() : hicazCerceve(), 1.4),
    abarti: (v) => {
      abarti = v;
      for (const m of araziAglari) m.scale.y = v;
      for (const e of etiketler) e.nesne.position.copy(poz3(e.yer.boylam, e.yer.enlem));
      for (const y of yollar.values()) yolKonumlari(y);
      if (secili) {
        const o = olayHarita.get(secili)!;
        const yy = yerHarita.get(o.yer)!;
        halka.position.set(X(yy.boylam), yukKm(yy.boylam, yy.enlem) * abarti + 1.2, Z(yy.enlem));
      }
      kirli = true;
    },
    tamEkran: () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void (kap.closest<HTMLElement>('.vh-sol') ?? kap).requestFullscreen?.();
    },
    gidilenYollar: (idler) => {
      gidilen = new Set(idler);
      yolVurgu();
      kirli = true;
    },
    araziVar: () => araziVar,
  };
}
