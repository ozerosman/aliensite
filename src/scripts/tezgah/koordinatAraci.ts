// Koordinat aracının 3B tarafı. KoordinatAraci.astro bileşeni ekrana yaklaşınca bu dosyayı
// (ve Three.js'i) yükler ve kur(kok, ayar) çağırır.
//
// Tek bir P noktası var; durum kartezyen [x, y, z] olarak tutulur, üç panel ondan üretilir.
// P değişince sahne katmanları baştan çizilir (birkaç düzine küçük nesne; sürüklerken de hızlı).
import {
  sahneKur,
  webglVar,
  eksenler,
  izgara,
  ok,
  nokta,
  yay,
  cizgi,
  tup,
  etiket,
  kureYuzeyi,
  koniYuzeyi,
  yarimDuzlem,
  silindirYuzeyi,
  yuzey,
  egriKutu,
  surukle3B,
  EKSEN_RENK,
  THREE,
  type Sahne3B,
  type SurukleMod,
} from '../sahne3b';
import { pusulaHalkasi } from '../sahne3b/stil';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudKutusu, hudYaz } from '../gorsel/hud';
import { donustur, kartezyene, birimVektorler, olcekCarpanlari, sistemde, BIRIM_ADLARI, SISTEMLER, aciDuzelt, type Sistem, type V3 } from './koordinat';
import { kabuk, sayilarOku, sayilarYaz } from './kabuk';

export type Katman = 'izdusum' | 'birim' | 'olcu' | 'yuzey' | 'hacim';
const KATMANLAR: Katman[] = ['izdusum', 'birim', 'olcu', 'yuzey', 'hacim'];

export interface AracAyar {
  sistemler: Sistem[];
  katmanlar: Katman[];
  nokta: V3;
  /** true ise P z = 0 düzlemine kilitli başlar (kutupsal koordinatlar). */
  kilit?: boolean;
}

const SINIR = 3; // P bu kübün içinde kalır
const DERECE = 180 / Math.PI;
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const v = (p: V3) => new THREE.Vector3(...p);

/** Araç kendi sayfasındaysa adresteki girdi sayfanın verdiği başlangıcın yerine geçer. */
function adrestenAyar(ayar: AracAyar, u: URLSearchParams | null): AracAyar {
  if (!u) return ayar;
  const P = sayilarOku(u.get('P'));
  const liste = <T extends string>(ad: string, izinli: readonly T[]) => {
    const d = u.get(ad);
    return d === null ? null : (d.split(',').filter((x) => (izinli as readonly string[]).includes(x)) as T[]);
  };
  return {
    nokta: (P as V3) ?? ayar.nokta,
    katmanlar: liste('katman', KATMANLAR) ?? ayar.katmanlar,
    sistemler: liste('sistem', SISTEMLER) ?? ayar.sistemler,
    kilit: u.has('kilit') ? u.get('kilit') === '1' : ayar.kilit,
  };
}

export async function kur(kok: HTMLElement, sayfaAyari: AracAyar) {
  const kab = kabuk(kok);
  const ayar = adrestenAyar(sayfaAyari, kab.oku());
  const kap = kok.querySelector<HTMLElement>('[data-sahne]')!;
  if (!webglVar()) {
    kap.querySelector('.ka-yukleniyor')!.textContent = 'Bu tarayıcı WebGL çizemiyor; koordinatları panelden hesaplayabilirsin.';
  }

  // ---------- Durum ----------
  let P: V3 = [...ayar.nokta];
  const acik = new Set<Katman>(ayar.katmanlar);
  const gorunen = new Set<Sistem>(ayar.sistemler);
  let mod: SurukleMod = 'yatay';
  // z = 0 kilidi: P xy düzleminde kalır; silindirik (s, φ, z) kutupsal (s, φ) olur, küreselde θ = 90°.
  let kilit = !!ayar.kilit;
  if (kilit) P[2] = 0;
  let shift = false;
  // Eksenin üstündeyken φ (ve merkezde θ) tanımsız: son geçerli değeri tutup vektörleri onunla çiz, soluk göster.
  let sonPhi = 0;
  let sonTheta = 0;

  // ---------- Panel ----------
  const girisler = [...kok.querySelectorAll<HTMLInputElement>('[data-q]')];
  const radlar = [...kok.querySelectorAll<HTMLElement>('[data-rad]')];
  const notEl = kok.querySelector<HTMLElement>('[data-not]')!;
  const modD = kok.querySelector<HTMLButtonElement>('[data-is="mod"]');
  const gezD = kok.querySelector<HTMLButtonElement>('[data-is="gezdir"]');
  const kilitD = kok.querySelector<HTMLButtonElement>('[data-is="kilit"]');

  /** Sistemin (q1, q2, q3) değerleri; açılar radyan. Tanımsız açılar son geçerli değerle. */
  function qDegerleri(sistem: Sistem): V3 {
    const k = donustur(P);
    if (sistem === 'silindirik') return [k.silindirik.s, k.phiTanimsiz ? sonPhi : k.silindirik.phi, k.silindirik.z];
    if (sistem === 'kuresel') return [k.kuresel.r, k.thetaTanimsiz ? sonTheta : k.kuresel.theta, k.phiTanimsiz ? sonPhi : k.kuresel.phi];
    return [...P];
  }
  const aciMi = (sistem: Sistem, i: number) => (sistem === 'silindirik' && i === 1) || (sistem === 'kuresel' && i > 0);

  function paneliYaz(yazilan?: HTMLInputElement) {
    const k = donustur(P);
    for (const g of girisler) {
      const [sistem, i] = g.dataset.q!.split('-') as [Sistem, string];
      const n = +i;
      const q = qDegerleri(sistem)[n];
      const tanimsiz =
        (sistem === 'silindirik' && n === 1 && k.phiTanimsiz) ||
        (sistem === 'kuresel' && ((n === 1 && k.thetaTanimsiz) || (n === 2 && k.phiTanimsiz)));
      g.classList.toggle('tanimsiz', tanimsiz);
      // Kilitliyken z ve θ sabit: kutuları yazılamaz yap
      g.disabled = kilit && ((sistem !== 'kuresel' && n === 2) || (sistem === 'kuresel' && n === 1));
      if (g !== yazilan) g.value = aciMi(sistem, n) ? (q * DERECE).toFixed(1) : q.toFixed(2);
    }
    for (const r of radlar) {
      const [sistem, i] = r.dataset.rad!.split('-') as [Sistem, string];
      r.textContent = `${qDegerleri(sistem)[+i].toFixed(3)} rad`;
    }
    const kilitNotu = kilit
      ? 'z = 0\'a kilitli: silindirik koordinatlar kutupsal koordinatlara (s, φ) iner; küreselde θ = 90° ve r = s olur. '
      : '';
    notEl.textContent = kilitNotu + (k.thetaTanimsiz
      ? 'P merkezde: θ ve φ tanımsız. Hangi değeri yazsan aynı nokta çıkar; küresel ve silindirik birim vektörlerin yönü burada belirsiz.'
      : k.phiTanimsiz
        ? 'P z ekseninin üstünde: φ tanımsız (s = 0). Her φ aynı noktayı verir; φ̂ ve ŝ yönleri burada belirsiz, soluk çizildi.'
        : '');
  }

  function girdenNokta(g: HTMLInputElement) {
    const sistem = g.dataset.q!.split('-')[0] as Sistem;
    const q = girisler
      .filter((x) => x.dataset.q!.startsWith(sistem + '-'))
      .sort((a, b) => a.dataset.q!.localeCompare(b.dataset.q!))
      .map((x, i) => {
        const deger = parseFloat(x.value.replace(',', '.'));
        const eski = qDegerleri(sistem)[i];
        if (!Number.isFinite(deger)) return eski;
        return aciMi(sistem, i) ? deger / DERECE : deger;
      }) as V3;
    if (sistem === 'silindirik') {
      q[0] = kis(q[0], 0, SINIR * Math.SQRT2);
      q[1] = aciDuzelt(q[1]);
      q[2] = kis(q[2], -SINIR, SINIR);
      sonPhi = q[1];
    } else if (sistem === 'kuresel') {
      q[0] = kis(q[0], 0, SINIR * 1.6);
      q[1] = kis(q[1], 0, Math.PI);
      q[2] = aciDuzelt(q[2]);
      if (kilit) q[1] = Math.PI / 2;
      sonTheta = q[1];
      sonPhi = q[2];
    } else {
      for (let i = 0; i < 3; i++) q[i] = kis(q[i], -SINIR, SINIR);
    }
    noktayiKoy(kartezyene(sistem, q), g);
  }

  for (const g of girisler) {
    g.addEventListener('input', () => girdenNokta(g));
    g.addEventListener('change', () => paneliYaz()); // kutudan çıkınca kısılmış değeri göster
  }

  // ---------- Sahne ----------
  if (!webglVar()) {
    paneliYaz();
    return;
  }
  const s: Sahne3B = sahneKur(kap, { kamera: { konum: [7.4, 2.9, 4.3], hedef: [0, 0, 0.6] }, yakinlik: [3, 22] });
  kap.querySelector('.ka-yukleniyor')?.remove();
  const R = s.renk;
  // v0.14: sistem renkleri renk sözlüğünden. Kartezyen eksenleri x/y/z renginde; silindirik
  // "rotasyonel" (dönme açısı φ onun), küresel "seçili"; P noktası "sonuç" rengi.
  const RS = sozlukRenkleri();
  const RENK: Record<Sistem, string> = { kartezyen: R.metin, silindirik: RS.rotasyonel, kuresel: RS.secili };
  const P_RENK = RS.sonuc;

  s.sahne.add(eksenler(3), izgara(6, 0.5, R.soluk, 0.12));

  // P noktası ve görünmez büyük tutamak (parmakla tutmak kolay olsun)
  const pNokta = nokta([0, 0, 0], P_RENK, 0.075);
  const pEtiket = etiket('P', [0, 0, 0], { renk: P_RENK });
  const tutamak = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  s.sahne.add(pNokta, pEtiket, tutamak);

  const katmanGrup = new THREE.Group();
  s.sahne.add(katmanGrup);

  // Canlı sayılar sahnenin içinde (HUD): görünen her sistem için bir kutu.
  const hudYer = document.createElement('div');
  hudYer.className = 'hud-kutular tz-hud tz-hud-2b';
  kap.append(hudYer);
  const hudKutu: Record<Sistem, HTMLElement> = {
    kartezyen: hudKutusu('Kartezyen', [{ ad: 'x', id: 'k0' }, { ad: 'y', id: 'k1' }, { ad: 'z', id: 'k2' }], { nokta: 'var(--r-x)' }),
    silindirik: hudKutusu('Silindirik', [{ ad: 's', id: 's0' }, { ad: 'φ', id: 's1' }, { ad: 'z', id: 's2' }], { nokta: 'var(--r-rotasyonel)' }),
    kuresel: hudKutusu('Küresel', [{ ad: 'r', id: 'u0' }, { ad: 'θ', id: 'u1' }, { ad: 'φ', id: 'u2' }], { nokta: 'var(--r-secili)' }),
  };
  function hudGuncelle() {
    hudYer.replaceChildren(...SISTEMLER.filter((x) => gorunen.has(x)).map((x) => hudKutu[x]));
    const d = (r: number) => `${(r * DERECE).toFixed(1)}°`;
    const k = donustur(P);
    const f = (x: number) => x.toFixed(2).replace('-', '−');
    hudYaz(hudYer, {
      k0: f(P[0]), k1: f(P[1]), k2: f(P[2]),
      s0: f(k.silindirik.s), s1: k.phiTanimsiz ? 'tanımsız' : d(k.silindirik.phi), s2: f(P[2]),
      u0: f(k.kuresel.r), u1: k.thetaTanimsiz ? 'tanımsız' : d(k.kuresel.theta), u2: k.phiTanimsiz ? 'tanımsız' : d(k.kuresel.phi),
    });
  }

  function temizle(g: THREE.Object3D) {
    g.traverse((o) => {
      if ((o as any).isCSS2DObject) (o as any).element.remove();
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = m.material;
      if (mats) for (const x of Array.isArray(mats) ? mats : [mats]) x.dispose();
    });
    g.clear();
  }
  function soldur(o: THREE.Object3D, k: number) {
    o.traverse((x) => {
      const mats = (x as THREE.Mesh).material;
      if (mats)
        for (const m of Array.isArray(mats) ? mats : [mats]) {
          m.transparent = true;
          m.opacity *= k;
        }
      if ((x as any).isCSS2DObject) (x as any).element.style.opacity = String(k);
    });
  }

  function ciz() {
    temizle(katmanGrup);
    const k = donustur(P);
    if (!k.phiTanimsiz) sonPhi = k.silindirik.phi;
    if (!k.thetaTanimsiz) sonTheta = k.kuresel.theta;
    const phi = sonPhi;
    const theta = sonTheta;
    const p = v(P);
    const O = new THREE.Vector3();
    const pxy = new THREE.Vector3(P[0], P[1], 0);
    const zP = new THREE.Vector3(0, 0, P[2]);
    const ekle = (...o: THREE.Object3D[]) => katmanGrup.add(...o);
    const yarim = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(b).multiplyScalar(0.5);

    pNokta.position.copy(p);
    tutamak.position.copy(p);
    pEtiket.position.copy(p).add(new THREE.Vector3(0, 0, 0.26));

    // İzdüşüm: P'den xy düzlemine ve oradan eksenlere kesikli çizgiler (kartezyen "kutu")
    if (acik.has('izdusum')) {
      ekle(cizgi([p, pxy], R.soluk, { kesikli: true, opaklik: 0.8 }));
      ekle(cizgi([pxy, new THREE.Vector3(P[0], 0, 0)], R.soluk, { kesikli: true, opaklik: 0.6 }));
      ekle(cizgi([pxy, new THREE.Vector3(0, P[1], 0)], R.soluk, { kesikli: true, opaklik: 0.6 }));
      ekle(cizgi([p, zP], R.soluk, { kesikli: true, opaklik: 0.45 }));
      ekle(nokta(pxy, R.soluk, 0.035));
    }

    // Ölçüler: her sistemin uzunluk ve açıları
    if (acik.has('olcu')) {
      if (gorunen.has('kartezyen')) {
        const c = EKSEN_RENK;
        ekle(tup([O, new THREE.Vector3(P[0], 0, 0)], c.x, 0.018), etiket('x', [P[0] / 2, -0.22, 0], { renk: c.x, boyut: 0.85 }));
        ekle(tup([new THREE.Vector3(P[0], 0, 0), new THREE.Vector3(P[0], P[1], 0)], c.y, 0.018), etiket('y', [P[0] + 0.2, P[1] / 2, 0], { renk: c.y, boyut: 0.85 }));
        if (Math.abs(P[2]) > 1e-3) ekle(tup([pxy, p], c.z, 0.018), etiket('z', [P[0] + 0.18, P[1], P[2] / 2], { renk: c.z, boyut: 0.85 }));
      }
      if (gorunen.has('silindirik') && k.silindirik.s > 1e-6) {
        const c = RENK.silindirik;
        ekle(tup([O, pxy], c, 0.02), etiket('s', yarim(O, pxy).add(new THREE.Vector3(0, 0, -0.2)), { renk: c }));
      }
      if ((gorunen.has('silindirik') || gorunen.has('kuresel')) && k.silindirik.s > 1e-6) {
        // φ: x ekseninden xy düzleminde, P'nin izdüşümüne kadar
        const c = gorunen.has('silindirik') ? RENK.silindirik : RENK.kuresel;
        const rr = kis(k.silindirik.s * 0.45, 0.35, 0.9);
        if (phi > 0.01) ekle(yay(O, [1, 0, 0], [0, 1, 0], phi, rr, c, { dolu: true }));
        // Açı işaretli halka: φ'nin okunacağı cetvel (v0.14, stil.ts)
        ekle(pusulaHalkasi(rr + 0.12, c, { yazili: false, opaklik: 0.3 }));
        ekle(etiket('\\varphi', new THREE.Vector3(Math.cos(phi / 2), Math.sin(phi / 2), 0).multiplyScalar(rr + 0.22), { renk: c }));
      }
      if (gorunen.has('kuresel') && k.kuresel.r > 1e-6) {
        const c = RENK.kuresel;
        ekle(ok(O, p, c, { kalinlik: 0.016 }), etiket('r', yarim(O, p).add(new THREE.Vector3(0, 0, 0.2)), { renk: c }));
        // θ: z ekseninden aşağı, P'ye kadar
        const rr = kis(k.kuresel.r * 0.4, 0.35, 0.85);
        const yon = k.phiTanimsiz ? new THREE.Vector3(Math.cos(phi), Math.sin(phi), 0) : p;
        if (theta > 0.01) ekle(yay(O, [0, 0, 1], yon, theta, rr, c, { dolu: true }));
        const orta = new THREE.Vector3(Math.sin(theta / 2) * Math.cos(phi), Math.sin(theta / 2) * Math.sin(phi), Math.cos(theta / 2));
        ekle(etiket('\\theta', orta.multiplyScalar(rr + 0.22), { renk: c }));
        // z ekseni vurgusu (θ'nın başladığı yer)
        ekle(cizgi([O, new THREE.Vector3(0, 0, 3)], c, { opaklik: 0.5 }));
      }
    }

    // Birim vektörler P'nin üstünde
    if (acik.has('birim')) {
      const BOY = 0.85;
      for (const sistem of SISTEMLER) {
        if (!gorunen.has(sistem)) continue;
        const q: V3 = sistem === 'silindirik' ? [k.silindirik.s, phi, P[2]] : sistem === 'kuresel' ? [k.kuresel.r, theta, phi] : P;
        const e = birimVektorler(sistem, q);
        e.forEach((ei, i) => {
          if (sistem === 'silindirik' && i === 2 && gorunen.has('kartezyen')) return; // ẑ zaten kartezyende var
          const renk = sistem === 'kartezyen' ? [EKSEN_RENK.x, EKSEN_RENK.y, EKSEN_RENK.z][i] : RENK[sistem];
          const d = v(ei).multiplyScalar(BOY);
          const g = new THREE.Group();
          g.add(ok(p, d, renk, { kalinlik: 0.02, uc: 0.17 }));
          const ad = sistem === 'silindirik' && i === 2 ? '\\hat z' : BIRIM_ADLARI[sistem][i];
          g.add(etiket(ad, p.clone().add(d.clone().multiplyScalar(1.28)), { renk, boyut: 0.95 }));
          // Tanımsız açıya bağlı vektörler soluk
          const belirsiz = (sistem === 'silindirik' && i < 2 && k.phiTanimsiz) || (sistem === 'kuresel' && (k.phiTanimsiz || k.thetaTanimsiz));
          if (belirsiz) soldur(g, 0.3);
          ekle(g);
        });
      }
    }

    // Sabit koordinat yüzeyleri: P, her sistemde üç yüzeyin kesiştiği yer
    if (acik.has('yuzey')) {
      const H = 2.6;
      if (gorunen.has('kartezyen')) {
        const c = R.soluk;
        const kare = (f: (a: number, b: number) => THREE.Vector3) => yuzey((a, b) => f((2 * a - 1) * H, (2 * b - 1) * H), c, { opaklik: 0.07, bolumU: 1, bolumV: 1 });
        ekle(kare((a, b) => new THREE.Vector3(P[0], a, b)), kare((a, b) => new THREE.Vector3(a, P[1], b)), kare((a, b) => new THREE.Vector3(a, b, P[2])));
      }
      if (gorunen.has('silindirik')) {
        const c = RENK.silindirik;
        if (k.silindirik.s > 1e-3) ekle(silindirYuzeyi(k.silindirik.s, H, c, 0.12));
        ekle(yarimDuzlem(phi, Math.max(2.8, k.silindirik.s + 0.4), H, c, 0.1));
        if (!gorunen.has('kartezyen')) ekle(yuzey((a, b) => new THREE.Vector3((2 * a - 1) * H, (2 * b - 1) * H, P[2]), c, { opaklik: 0.07, bolumU: 1, bolumV: 1 }));
      }
      if (gorunen.has('kuresel') && k.kuresel.r > 1e-3) {
        const c = RENK.kuresel;
        ekle(kureYuzeyi(k.kuresel.r, c, 0.1));
        if (theta > 0.02 && theta < Math.PI - 0.02) ekle(koniYuzeyi(theta, Math.max(3, k.kuresel.r + 0.5), c, 0.1));
        if (!gorunen.has('silindirik')) ekle(yarimDuzlem(phi, Math.max(2.8, k.silindirik.s + 0.4), H, c, 0.08));
      }
    }

    // Hacim elemanı: P'de her sistemin küçük kutusu; kenarları h1 dq1, h2 dq2, h3 dq3
    if (acik.has('hacim')) {
      const KENAR = 0.6;
      const KENAR_AD: Record<Sistem, [string, string, string]> = {
        kartezyen: ['dx', 'dy', 'dz'],
        silindirik: ['ds', 's\\,d\\varphi', 'dz'],
        kuresel: ['dr', 'r\\,d\\theta', 'r\\sin\\theta\\,d\\varphi'],
      };
      for (const sistem of SISTEMLER) {
        if (!gorunen.has(sistem)) continue;
        const q0 = sistem === 'kartezyen' ? P : sistemde(sistem, P);
        if (sistem === 'silindirik') q0[1] = phi;
        if (sistem === 'kuresel') [q0[1], q0[2]] = [theta, phi];
        const h = olcekCarpanlari(sistem, q0);
        if (sistem !== 'kartezyen' && (k.silindirik.s < 0.25 || (sistem === 'kuresel' && k.kuresel.r < 0.3))) continue;
        const dq = h.map((hi) => KENAR / hi) as V3;
        // Kutu P'den başlayıp koordinatların arttığı yöne uzanıyor (türetme sayfalarındaki gibi)
        const yer = (a: number, b: number, c: number) => v(kartezyene(sistem, [q0[0] + a * dq[0], q0[1] + b * dq[1], q0[2] + c * dq[2]]));
        const renk = sistem === 'kartezyen' ? P_RENK : RENK[sistem];
        ekle(egriKutu(yer, renk, { opaklik: 0.18, bolum: sistem === 'kartezyen' ? 1 : 8 }));
        const ad = KENAR_AD[sistem];
        ekle(
          etiket(ad[0], yer(0.5, 1.35, 1.35), { renk, boyut: 0.8 }),
          etiket(ad[1], yer(1.35, 0.5, 1.35), { renk, boyut: 0.8 }),
          etiket(ad[2], yer(1.35, 1.35, 0.5), { renk, boyut: 0.8 }),
        );
      }
    }
    hudGuncelle();
    s.iste();
  }

  function noktayiKoy(yeni: V3, yazilan?: HTMLInputElement) {
    P = yeni.map((x) => kis(x, -SINIR * 1.6, SINIR * 1.6)) as V3;
    if (kilit) P[2] = 0;
    ciz();
    paneliYaz(yazilan);
    adresYaz();
  }

  /** O anki girdiyi adrese (ya da "Tek başına aç" bağlantısına) yazar. */
  function adresYaz() {
    const u = new URLSearchParams();
    u.set('P', sayilarYaz(P));
    u.set('katman', [...acik].join(','));
    u.set('sistem', [...gorunen].join(','));
    if (kilit) u.set('kilit', '1');
    kab.yaz(u);
  }

  // ---------- Sürükleme ----------
  const modu = (): SurukleMod => (kilit ? 'yatay' : shift ? (mod === 'yatay' ? 'dikey' : 'yatay') : mod);
  const kaldir = surukle3B(s, {
    tutamak,
    konum: () => v(P),
    tasi: (p) => {
      durdurGezinti();
      noktayiKoy([kis(p.x, -SINIR, SINIR), kis(p.y, -SINIR, SINIR), kis(p.z, -SINIR, SINIR)]);
    },
    mod: modu,
    durum: (tutuyor) => {
      kok.classList.toggle('surukleniyor', tutuyor);
      s.renderer.domElement.style.cursor = tutuyor ? 'grabbing' : '';
    },
  });
  const modYaz = () => {
    if (!modD) return;
    const m = modu();
    modD.textContent = m === 'yatay' ? 'Sürükleme: yatay (xy)' : 'Sürükleme: dikey (z)';
    modD.setAttribute('aria-pressed', String(m === 'dikey'));
    modD.disabled = kilit;
  };

  // ---------- z = 0 kilidi ----------
  const UST: [number, number, number] = [2.4, -3.2, 8.2]; // kilitliyken düzleme yukarıdan, hafif eğik bakış
  const YAN: [number, number, number] = [7.4, 2.9, 4.3];
  function kilitYaz() {
    if (!kilitD) return;
    kilitD.setAttribute('aria-pressed', String(kilit));
    kilitD.textContent = kilit ? 'z = 0 kilidini aç' : 'z = 0\'a kilitle';
    kok.classList.toggle('kilitli', kilit);
  }
  kilitD?.addEventListener('click', () => {
    kilit = !kilit;
    durdurGezinti();
    kilitYaz();
    modYaz();
    noktayiKoy([...P]);
    s.kameraGit(kilit ? UST : YAN, kilit ? [0, 0, 0] : [0, 0, 0.6], 0.9);
  });
  modD?.addEventListener('click', () => {
    mod = mod === 'yatay' ? 'dikey' : 'yatay';
    modYaz();
  });
  const tus = (e: KeyboardEvent) => {
    if (e.key !== 'Shift' || shift === (e.type === 'keydown')) return;
    shift = e.type === 'keydown';
    modYaz();
  };
  window.addEventListener('keydown', tus);
  window.addEventListener('keyup', tus);

  // ---------- Katman ve sistem düğmeleri ----------
  kok.querySelectorAll<HTMLButtonElement>('[data-katman]').forEach((d) => {
    const ad = d.dataset.katman as Katman;
    d.setAttribute('aria-pressed', String(acik.has(ad)));
    d.addEventListener('click', () => {
      acik.has(ad) ? acik.delete(ad) : acik.add(ad);
      d.setAttribute('aria-pressed', String(acik.has(ad)));
      ciz();
      adresYaz();
    });
  });
  kok.querySelectorAll<HTMLButtonElement>('[data-goster]').forEach((d) => {
    const ad = d.dataset.goster as Sistem;
    d.setAttribute('aria-pressed', String(gorunen.has(ad)));
    d.addEventListener('click', () => {
      gorunen.has(ad) ? gorunen.delete(ad) : gorunen.add(ad);
      d.setAttribute('aria-pressed', String(gorunen.has(ad)));
      kok.querySelector(`[data-sistem-panel="${ad}"]`)?.classList.toggle('kapali', !gorunen.has(ad));
      ciz();
      adresYaz();
    });
  });

  // ---------- Noktayı gezdir: s ve z sabit, φ bir tam tur ----------
  let gezinti = 0;
  function durdurGezinti() {
    if (!gezinti) return;
    cancelAnimationFrame(gezinti);
    gezinti = 0;
    gezD?.setAttribute('aria-pressed', 'false');
    if (gezD) gezD.textContent = 'Noktayı gezdir';
  }
  gezD?.addEventListener('click', () => {
    if (gezinti) return durdurGezinti();
    const k = donustur(P);
    const sBoy = k.silindirik.s > 0.3 ? k.silindirik.s : 1.6;
    const z = P[2];
    const bas = k.phiTanimsiz ? sonPhi : k.silindirik.phi;
    const t0 = performance.now();
    const SURE = 7000;
    gezD.setAttribute('aria-pressed', 'true');
    gezD.textContent = 'Durdur';
    const adim = (t: number) => {
      const u = (t - t0) / SURE;
      if (u >= 1) {
        noktayiKoy(kartezyene('silindirik', [sBoy, bas, z]));
        return durdurGezinti();
      }
      noktayiKoy(kartezyene('silindirik', [sBoy, bas + u * 2 * Math.PI, z]));
      gezinti = requestAnimationFrame(adim);
    };
    gezinti = requestAnimationFrame(adim);
  });
  kok.querySelector('[data-is="bastan"]')?.addEventListener('click', () => {
    durdurGezinti();
    kilit = !!ayar.kilit;
    kilitYaz();
    modYaz();
    noktayiKoy([...ayar.nokta]);
    s.kameraGit(kilit ? UST : YAN, kilit ? [0, 0, 0] : [0, 0, 0.6], 0.9);
  });

  kilitYaz();
  modYaz();
  noktayiKoy(P);
  if (kilit) s.kameraGit(UST, [0, 0, 0], 0.01);
  kok.classList.add('hazir');

  return () => {
    durdurGezinti();
    kaldir();
    window.removeEventListener('keydown', tus);
    window.removeEventListener('keyup', tus);
    s.yokEt();
  };
}
