// KURAN · ŞEHİR YÜRÜYÜŞÜ · PANAYIR: ATEŞ BAŞLARI VE ŞİİR DİNLEME HALKALARI (v0.31.2). Hepsi temsilî.
// Sınır: bu sahnede hiç kimse adıyla anılmaz. Halkanın ortasındaki adsız figürün kim olduğu, ne okuduğu bilinmez; ses yoktur.
// Kimse "şair" diye adlandırılmaz, hiç söz duyulmaz. Hz. Peygamber, ailesi, sahabe ve siyerde adı geçen kimse çizilmez.
// Fizik: alev parlaklığı üç sinüsün toplamıdır (sınırlı, düzensiz); ateşin ışığı hem sahne ışığı havuzuna girer hem zemine
// yayılan ışık halesiyle çizilir. Azaltılmış harekette alev titremez, oturanlar sallanmaz. Sahne ekran dışındayken çizim yapılmaz
// (sehir.ts döngüsü durur); uzaktaki oturanlar sallanmaz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAS_ORTU, KUMAS, TENLER } from './halk.ts';
import { alevParlakligi, oturanGorunur, type PanayirDagitimi } from './panayir-plan.ts';
import { rastgele } from './yerlesim.ts';
import type { Engel } from './yurume.ts';
import type { Zemin } from './zemin.ts';

const PI = Math.PI;
const SIFIR = new THREE.Matrix4().makeScale(0, 0, 0);

interface Oturan {
  /** 'ates': başında oturan; 'halka': halkada dinleyen */
  tur: 'ates' | 'halka';
  x: number;
  y: number;
  /** bakış yönü, kuzeyden doğuya radyan (merkeze doğru) */
  yon: number;
  esik: number;
  faz: number;
  s: number;
  sarik: boolean;
}
interface Aktor {
  x: number;
  y: number;
  yon: number;
  s: number;
  sarik: boolean;
}

export interface PanayirSahne {
  grup: THREE.Group;
  /** Yerleşim planı (yalnız okunur; testler ve etiketler için) */
  plan: PanayirDagitimi;
  /** Işık havuzu girdisi: x, y (ENU), z (zemin), g (çarpan) */
  isiklar: { x: number; y: number; z: number; g: number }[];
  engeller: Engel[];
  /** kalabalık 0…1; saat yerel güneş saati */
  ayarla(kalabalik: number, saat: number): void;
  guncelle(dt: number, t: number, kx: number, ky: number, gece: number): void;
  /** Oyuncuya en yakın yanık ateşin ve dinleme halkasının ses ağırlıkları */
  ses(cx: number, cy: number): { ates: number; atesKonum: [number, number] | null; halka: number; halkaKonum: [number, number] | null };
  sayilar(): { ates: number; halka: number; oturan: number; gorunenOturan: number };
  at(): void;
}

export interface PanayirGirdi {
  zemin: Zemin;
  plan: PanayirDagitimi;
  tohum: number;
  azaltilmisHareket: () => boolean;
  tasMat: (renk: number) => THREE.Material;
}

export function panayirKur({ zemin, plan, tohum, azaltilmisHareket, tasMat }: PanayirGirdi): PanayirSahne {
  const rnd = rastgele(tohum + 311);
  const grup = new THREE.Group();
  grup.name = 'panayir';
  const yer = (x: number, y: number) => zemin.yukseklik(x, y);
  const engeller: Engel[] = [];

  // ——— Oturanlar: ateş başı ve halka ———
  const oturanlar: Oturan[] = [];
  const aktorler: Aktor[] = [];
  const kisiEkle = (tur: 'ates' | 'halka', x: number, y: number, yon: number, sira: number, n: number) => {
    const kadin = rnd() < 0.3;
    oturanlar.push({ tur, x, y, yon, esik: (sira + 0.5) / n, faz: rnd() * PI * 2, s: 0.94 + rnd() * 0.12, sarik: !kadin && rnd() < 0.8 });
  };
  for (const a of plan.atesler) {
    for (let i = 0; i < a.kisi; i++) {
      const ang = (i / a.kisi) * PI * 2 + (rnd() - 0.5) * 0.4;
      const r = 2.0 + rnd() * 0.45;
      const x = a.x + Math.cos(ang) * r;
      const y = a.y + Math.sin(ang) * r;
      kisiEkle('ates', x, y, Math.atan2(a.x - x, a.y - y), i, a.kisi);
    }
  }
  for (const h of plan.halkalar) {
    for (let i = 0; i < h.kisi; i++) {
      const ang = (i / h.kisi) * PI * 2 + (rnd() - 0.5) * 0.18;
      const r = h.r + (rnd() - 0.5) * 0.7 + (i % 2 ? 0.7 : 0);
      const x = h.x + Math.cos(ang) * r;
      const y = h.y + Math.sin(ang) * r;
      kisiEkle('halka', x, y, Math.atan2(h.x - x, h.y - y), i, h.kisi);
    }
    // ortadaki adsız, ayakta duran figür: kimliği ve sözü yok
    aktorler.push({ x: h.x, y: h.y, yon: h.faz, s: 1, sarik: true });
    engeller.push({ tur: 'daire', x: h.x, y: h.y, r: 0.5 });
  }

  // oturan: bağdaş kurmuş; gövde (kol dahil), baş, başlık
  const lathe = (pts: [number, number][], seg: number, ba = 0, uz = PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, ba, uz);
  // kol: omuzdan dizlere, gövdenin önünden aşağı ve ileri iner
  const kolGeo = (yan: number) => new THREE.CapsuleGeometry(0.05, 0.3, 3, 6).rotateX(-0.6).translate(0.2 * yan, 0.7, 0.15);
  const oturanGovde = mergeGeometries([
    lathe([[0.001, 0.02], [0.42, 0.02], [0.4, 0.2], [0.27, 0.4], [0.19, 0.56], [0.2, 0.78], [0.21, 0.9], [0.12, 0.99], [0.001, 1.01]], 10),
    kolGeo(1),
    kolGeo(-1),
  ])!;
  const oturanBas = new THREE.SphereGeometry(0.105, 9, 7).translate(0, 1.1, 0.01);
  const sarikGeo = mergeGeometries([new THREE.SphereGeometry(0.118, 9, 5, 0, PI * 2, 0, PI * 0.6).translate(0, 1.12, 0.01), new THREE.TorusGeometry(0.108, 0.04, 6, 11).rotateX(PI / 2).translate(0, 1.145, 0.01)])!;
  const ortuGeo = lathe([[0.001, 1.24], [0.09, 1.22], [0.15, 1.08], [0.22, 0.9], [0.24, 0.7]], 9, PI * 0.35, PI * 1.3);
  // ayakta duran adsız figür (halka merkezi)
  const ayaktaGovde = mergeGeometries([
    lathe([[0.001, 0.0], [0.25, 0.0], [0.21, 0.7], [0.165, 0.98], [0.195, 1.24], [0.205, 1.38], [0.12, 1.46], [0.06, 1.5], [0.001, 1.52]], 10),
    new THREE.CapsuleGeometry(0.05, 0.45, 3, 6).rotateX(-0.1).translate(-0.22, 1.1, 0.02),
    new THREE.CapsuleGeometry(0.05, 0.3, 3, 6).rotateX(PI / 2 - 0.5).translate(0.22, 1.42, 0.2),
  ])!;
  const ayaktaBas = new THREE.SphereGeometry(0.105, 9, 7).translate(0, 1.6, 0);
  const ayaktaSarik = mergeGeometries([new THREE.SphereGeometry(0.118, 9, 5, 0, PI * 2, 0, PI * 0.6).translate(0, 1.62, 0), new THREE.TorusGeometry(0.108, 0.04, 6, 11).rotateX(PI / 2).translate(0, 1.645, 0)])!;

  const bez = (geo: THREE.BufferGeometry, n: number, cift = false) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: cift ? THREE.DoubleSide : THREE.FrontSide }), Math.max(1, n));
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < Math.max(1, n); i++) m.setMatrixAt(i, SIFIR);
    grup.add(m);
    return m;
  };
  const N = oturanlar.length;
  const O = { govde: bez(oturanGovde, N), bas: bez(oturanBas, N), sarik: bez(sarikGeo, N), ortu: bez(ortuGeo, N, true) };
  const renkler = oturanlar.map(() => new THREE.Color(KUMAS[Math.floor(rnd() * KUMAS.length)]).offsetHSL(0, 0, (rnd() - 0.5) * 0.06));
  oturanlar.forEach((o, i) => {
    O.govde.setColorAt(i, renkler[i]);
    O.bas.setColorAt(i, new THREE.Color(TENLER[Math.floor(rnd() * TENLER.length)]));
    O.sarik.setColorAt(i, new THREE.Color([0xefe9da, 0xd8cfb4, 0x2f2a33, 0x5a3e3e][Math.floor(rnd() * 4)]));
    O.ortu.setColorAt(i, new THREE.Color(BAS_ORTU[Math.floor(rnd() * BAS_ORTU.length)]));
  });
  // ayaktaki figürler (halka başına bir tane): sayıları az, ayrı InstancedMesh gerekmez
  const AK = aktorler.length;
  const A = { govde: bez(ayaktaGovde, AK), bas: bez(ayaktaBas, AK), sarik: bez(ayaktaSarik, AK) };
  aktorler.forEach((a, i) => {
    A.govde.setColorAt(i, new THREE.Color(KUMAS[(i * 3 + 2) % KUMAS.length]));
    A.bas.setColorAt(i, new THREE.Color(TENLER[i % TENLER.length]));
    A.sarik.setColorAt(i, new THREE.Color(0xe6dfca));
  });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eu = new THREE.Euler();
  const poz = new THREE.Vector3();
  const olc = new THREE.Vector3();
  const yaz = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yon: number, s: number, egim = 0, yanEgim = 0) => {
    // model +z yönüne bakar; yon kuzeyden doğuya radyan (ENU) → sahne dönüşü
    eu.set(egim, yon, yanEgim, 'YXZ');
    q.setFromEuler(eu);
    poz.set(x, z, -y);
    olc.set(s, s, s);
    m4.compose(poz, q, olc);
    m.setMatrixAt(i, m4);
  };

  // ——— Ateş başları ———
  const taslar = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.17, 0), tasMat(0x77705f), Math.max(1, plan.atesler.length * 8));
  const odunlar = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.05, 0.75, 5).rotateZ(PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1, emissive: 0xff4a10, emissiveIntensity: 0.1 }), Math.max(1, plan.atesler.length * 4));
  const kul = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.52, 0.05, 9), new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 1, emissive: 0xff5a1a, emissiveIntensity: 0.25 }), Math.max(1, plan.atesler.length));
  const alevGeo = new THREE.ConeGeometry(0.2, 0.75, 6).translate(0, 0.37, 0);
  const alevMat = new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.9, depthWrite: false });
  const alevler = new THREE.InstancedMesh(alevGeo, alevMat, Math.max(1, plan.atesler.length * 3));
  // ışık halesi: ışığın zemine düşüşü uzaklığın karesiyle söner (1/r²); doku alfası (1−r)² alır, kenarı sert değildir
  const haleDoku = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d')!;
    const g = x.createImageData(128, 128);
    for (let j = 0; j < 128; j++) {
      for (let i = 0; i < 128; i++) {
        const r = Math.hypot(i - 63.5, j - 63.5) / 64;
        const a = r >= 1 ? 0 : (1 - r) * (1 - r);
        const k = (j * 128 + i) * 4;
        g.data[k] = 255;
        g.data[k + 1] = 255;
        g.data[k + 2] = 255;
        g.data[k + 3] = Math.round(255 * a);
      }
    }
    x.putImageData(g, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const haleMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, map: haleDoku, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const haleler = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), haleMat, Math.max(1, plan.atesler.length));
  for (const m of [taslar, odunlar, kul, alevler, haleler]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    grup.add(m);
  }
  alevler.castShadow = false;
  haleler.castShadow = false;
  haleler.receiveShadow = false;
  alevler.userData.golgeYok = true;
  haleler.userData.golgeYok = true;
  const isiklar: PanayirSahne['isiklar'] = [];
  plan.atesler.forEach((a, i) => {
    const h = yer(a.x, a.y);
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * PI * 2;
      yaz(taslar, i * 8 + k, a.x + Math.cos(ang) * (a.r + 0.15), a.y + Math.sin(ang) * (a.r + 0.15), h + 0.1, rnd() * 6, 0.8 + rnd() * 0.5);
    }
    for (let k = 0; k < 4; k++) yaz(odunlar, i * 4 + k, a.x, a.y, h + 0.12 + (k % 2) * 0.08, (k / 4) * PI + a.faz, 1);
    yaz(kul, i, a.x, a.y, h + 0.04, 0, a.r / 0.5);
    isiklar.push({ x: a.x, y: a.y, z: h, g: 2.8 });
    engeller.push({ tur: 'daire', x: a.x, y: a.y, r: a.r + 0.2 });
  });
  taslar.instanceMatrix.needsUpdate = true;
  odunlar.instanceMatrix.needsUpdate = true;
  kul.instanceMatrix.needsUpdate = true;
  taslar.castShadow = true;
  odunlar.castShadow = true;

  // ——— Güncelleme durumu ———
  let kalabalik = 1;
  let saat = 12;
  let sonGece = 0;
  let gorunenSay = 0;
  const gorunenAktor: boolean[] = [];

  const oturanlariYaz = (t: number, kx: number, ky: number, sallan: boolean) => {
    gorunenSay = 0;
    oturanlar.forEach((o, i) => {
      const gor = oturanGorunur(o.tur, o.esik, saat, kalabalik);
      if (!gor) {
        O.govde.setMatrixAt(i, SIFIR);
        O.bas.setMatrixAt(i, SIFIR);
        O.sarik.setMatrixAt(i, SIFIR);
        O.ortu.setMatrixAt(i, SIFIR);
        return;
      }
      gorunenSay++;
      const h = yer(o.x, o.y);
      // yakındakiler soluk alır, dinleyenler hafifçe öne eğilir; uzaktakiler sabit
      const yakin = sallan && Math.hypot(o.x - kx, o.y - ky) < 90;
      const sal = yakin ? Math.sin(t * 0.9 + o.faz) * 0.035 : 0;
      const egim = yakin && o.tur === 'halka' ? 0.06 + 0.04 * Math.sin(t * 0.37 + o.faz * 1.7) : 0;
      yaz(O.govde, i, o.x, o.y, h, o.yon, o.s, egim + sal, 0);
      yaz(O.bas, i, o.x, o.y, h, o.yon, o.s, egim + sal * 1.6, 0);
      if (o.sarik) {
        yaz(O.sarik, i, o.x, o.y, h, o.yon, o.s, egim + sal * 1.6, 0);
        O.ortu.setMatrixAt(i, SIFIR);
      } else {
        yaz(O.ortu, i, o.x, o.y, h, o.yon, o.s, egim + sal * 1.6, 0);
        O.sarik.setMatrixAt(i, SIFIR);
      }
    });
    for (const m of [O.govde, O.bas, O.sarik, O.ortu]) m.instanceMatrix.needsUpdate = true;
  };
  const aktorleriYaz = () => {
    aktorler.forEach((a, i) => {
      // halkanın ortasındaki figür halka dinleyen varken görünür (halka kalabalığının yarısı çıkınca)
      const gor = oturanGorunur('halka', 0.5, saat, kalabalik);
      gorunenAktor[i] = gor;
      const h = yer(a.x, a.y);
      for (const m of [A.govde, A.bas, A.sarik]) {
        if (!gor) m.setMatrixAt(i, SIFIR);
        else yaz(m, i, a.x, a.y, h, a.yon, a.s);
        m.instanceMatrix.needsUpdate = true;
      }
    });
  };
  oturanlariYaz(0, 1e9, 1e9, false);
  aktorleriYaz();

  let sonYaz = -1;
  const alevYaz = (t: number, gece: number, titret: boolean) => {
    // Ateşin yakıldığı saat: akşam ve gece (güneş alçalınca) ve sabah pişirme; gündüz yalnız kor
    const yan = THREE.MathUtils.clamp(0.12 + gece * 1.1, 0, 1);
    sonGece = gece;
    plan.atesler.forEach((a, i) => {
      const h = yer(a.x, a.y);
      const p = titret ? alevParlakligi(t, a.faz) : 1;
      for (let k = 0; k < 3; k++) {
        const pk = titret ? alevParlakligi(t + k * 0.37, a.faz + k * 1.9) : 1;
        const o = yan * (k === 0 ? 1.0 : 0.62) * pk;
        const sapma = k === 0 ? 0 : 0.13;
        const ang = a.faz + k * 2.1;
        // boyu parlaklığa bağlı (en çok ≈1,4 kat); yanmıyorsa kor kadar alçak
        poz.set(a.x + Math.cos(ang) * sapma, h + 0.12, -(a.y + Math.sin(ang) * sapma));
        q.identity();
        const en = 0.25 + 0.75 * Math.min(1.2, yan);
        olc.set(en, Math.max(0.001, o), en);
        m4.compose(poz, q, olc);
        alevler.setMatrixAt(i * 3 + k, m4);
      }
      // ışık halesi: yarıçap ve parlaklık yanma ile birlikte artar (ışığın zemine saçılması); gündüz görünmez
      const hr = 2.2 + 3.8 * yan * p;
      yaz(haleler, i, a.x, a.y, h + 0.09, 0, hr);
    });
    alevler.instanceMatrix.needsUpdate = true;
    haleler.instanceMatrix.needsUpdate = true;
    haleMat.opacity = 0.5 * Math.min(1, gece * 1.4);
    (kul.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2 + gece * 1.2;
    sonYaz = t;
  };
  alevYaz(0, 0, false);

  const ayarla = (k: number, s: number) => {
    kalabalik = k;
    saat = s;
    oturanlariYaz(0, 1e9, 1e9, false);
    aktorleriYaz();
  };
  let sallanSay = 0;
  return {
    grup,
    plan,
    isiklar,
    engeller,
    ayarla,
    guncelle(dt, t, kx, ky, gece) {
      if (!grup.visible) return;
      const anim = !azaltilmisHareket();
      if (anim && (t - sonYaz > 1 / 30 || Math.abs(gece - sonGece) > 0.02)) alevYaz(t, gece, true);
      else if (!anim && Math.abs(gece - sonGece) > 0.004) alevYaz(0, gece, false);
      sallanSay += dt;
      if (anim && sallanSay > 0.06) {
        sallanSay = 0;
        oturanlariYaz(t, kx, ky, true);
      }
    },
    ses(cx, cy) {
      let ates = 0;
      let aK: [number, number] | null = null;
      let ad = Infinity;
      for (const a of plan.atesler) {
        const d = Math.hypot(a.x - cx, a.y - cy);
        if (d < ad) {
          ad = d;
          aK = [a.x, a.y];
        }
      }
      // ateş çıtırtısı yalnız yanıkken (gece ve akşam) ve oturanlar varken yakında duyulur
      if (aK) ates = Math.max(0, 1 - (ad - 4) / 42) * Math.min(1, 0.15 + sonGece * 1.1);
      let halka = 0;
      let hK: [number, number] | null = null;
      let hd = Infinity;
      plan.halkalar.forEach((h, i) => {
        if (!gorunenAktor[i]) return;
        const d = Math.hypot(h.x - cx, h.y - cy);
        if (d < hd) {
          hd = d;
          hK = [h.x, h.y];
        }
      });
      if (hK) halka = Math.max(0, 1 - (hd - 6) / 46);
      return { ates, atesKonum: aK, halka, halkaKonum: hK };
    },
    sayilar: () => ({ ates: plan.atesler.length, halka: plan.halkalar.length, oturan: N, gorunenOturan: gorunenSay }),
    at() {
      grup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry?.dispose();
          const mt = m.material;
          (Array.isArray(mt) ? mt : [mt]).forEach((x) => x?.dispose?.());
        }
      });
      haleDoku.dispose();
    },
  };
}
