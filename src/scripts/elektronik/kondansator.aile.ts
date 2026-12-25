// KONDANSATÖR AİLESİNİN YEDİ MODELİ (v0.34.0). Parça kimlikleri kondansator.tanim.ts ile aynı. 1 birim = 1 mm, z yukarı.
// Ortak iş (alan çizgisi, yük, akım, ısınma) kondansator.model.ts'te; burada her bileşenin kendi geometrisi ve özel davranışı var.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BilesenModeli, BilesenTanimi, Egri, ModelAyar } from './tanim.ts';
import { birimYaz, ondalik } from './direnc-fizik.ts';
import { AlanYuk, ortakIc, donguEgrisi, sinirla, rng, kutuG, silZ, silX, silY, donelZ, boruG, degistir, type Cizgi, type Veri } from './kondansator.model.ts';
import { P, TAU, donel, kur, type Kap } from './direnc.model.ts';
import * as F from './kondansator-fizik.ts';

type V3 = THREE.Vector3;
const sy = (k: Kap, id: string, varsayilan: number) => { const v = k.sayi(id); return Number.isFinite(v) ? v : varsayilan; };
const kolay = (x: number) => x * x * (3 - 2 * x);
const adimli = (x: number, a: number, b: number) => kolay(sinirla((x - a) / (b - a), 0, 1));
const birlestir = (g: THREE.BufferGeometry[]) => (g.length ? mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)), false)! : new THREE.BufferGeometry());
const PCT = (x: number) => `%${ondalik(x * 100, x < 0.1 ? 1 : 0)}`;

/** Bir bacak: kırık çizgi boyunca tüp. */
const bacakG = (n: V3[], r = 0.2) => boruG(n, r);

/** C/C₀ – DC alan eğrisi. Seçilen seramiğin eğrisi, o anki nokta. */
function biasEgrisi(e0: number, alanVum: (V: number) => number, V0: number, Vmax: number): Egri {
  const noktalar: [number, number][] = Array.from({ length: 61 }, (_, i) => { const V = (Vmax * i) / 60; return [V, F.biasOrani(alanVum(V), e0)]; });
  return { xAd: 'kaynak gerilimi (V)', yAd: 'C / C₀', noktalar, simdi: [V0, F.biasOrani(alanVum(V0), e0)], x: [0, Vmax], y: [0, 1], xYaz: (x) => `${ondalik(x, 0)} V`, yYaz: (y) => ondalik(y, 2) };
}

// ---------------------------------------------------------------- Yığın (MLCC ve film): katmanlar z boyunca, yarısı sola yarısı sağa bağlı
interface YiginAyar { n: number; x0: number; x1: number; kenar: number; yh: number; z0: number; z1: number; kal: number; nokta: number }
interface Yigin { geo: THREE.BufferGeometry; zler: number[]; artilar: V3[]; eksiler: V3[]; cizgiler: Cizgi[]; adim: number }
function yigin(a: YiginAyar): Yigin {
  const adim = (a.z1 - a.z0) / a.n, zler = Array.from({ length: a.n }, (_, k) => a.z0 + (k + 0.5) * adim), g: THREE.BufferGeometry[] = [], artilar: V3[] = [], eksiler: V3[] = [], cizgiler: Cizgi[] = [];
  const r = rng(11), xa = a.x0 + a.kenar, xb = a.x1 - a.kenar;
  zler.forEach((z, k) => {
    const sol = k % 2 === 0, x0 = sol ? a.x0 : xa, x1 = sol ? xb : a.x1;
    g.push(kutuG((x0 + x1) / 2, 0, z, x1 - x0, a.yh * 2, a.kal));
    for (let i = 0; i < a.nokta; i++) (sol ? artilar : eksiler).push(P(xa + (xb - xa) * r(), (r() * 2 - 1) * a.yh * 0.9, z + a.kal / 2 + 0.004));
    if (k < a.n - 1) {
      for (const fx of [0.2, 0.5, 0.8]) for (const fy of [-0.5, 0.5]) {
        const x = xa + (xb - xa) * fx, y = fy * a.yh, alt = P(x, y, z + a.kal / 2), ust = P(x, y, zler[k + 1] - a.kal / 2);
        cizgiler.push(sol ? [alt, ust] : [ust, alt]);
      }
    }
  });
  return { geo: birlestir(g), zler, artilar, eksiler, cizgiler, adim };
}

// ================================================================ 1. Seramik disk
function seramikDisk(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const veri: Veri = { ESR: 0.1, Rth: 100, Ir: 0.5, Tanma: 125, Rdis: 1000, Vmax: 50 };
    const kd = () => sy(k, 'kalinlik', 0.5), V0 = () => sy(k, 'kaynak', 10), sr = () => F.seramikBul(k.deger('seramik'));
    const r = rng(3);
    const yuzNokta = (x: number, n: number) => Array.from({ length: n }, () => { const rr = 2.75 * Math.sqrt(r()), f = r() * TAU; return P(x, rr * Math.cos(f), rr * Math.sin(f)); });
    const cizgiGrid = (h: number): Cizgi[] => { const c: Cizgi[] = []; for (let y = -2.5; y <= 2.5; y += 0.7) for (let z = -2.5; z <= 2.5; z += 0.7) if (Math.hypot(y, z) < 2.7) c.push([P(-h, y, z), P(h, y, z)]); return c; };
    const bacak = (h: number) => {
      const xp = -(h + 0.22), xm = h + 0.22;
      // Ø0,5 mm bacak, 5 mm aralık (delik aralığı), kaplamadan çıkınca 10 mm'ye kadar paralel iner
      return { ust: [[P(0, -2.5, -15), P(0, -2.5, -5.2), P(xp, -1.5, -3.7), P(xp, -1.5, -2.2)], [P(xm, 1.5, -2.2), P(xm, 1.5, -3.7), P(0, 2.5, -5.2), P(0, 2.5, -15)]] as [V3[], V3[]] };
    };
    const h0 = kd() / 2, b0 = bacak(h0);
    const alan = new AlanYuk({ k, renkler: a.renkler, artilar: yuzNokta(-h0 - 0.02, 120), eksiler: yuzNokta(h0 + 0.02, 120), cizgiler: cizgiGrid(h0), yollar: b0.ust, nokta: 0.34, cizgiYaricap: 0.03, akimBoy: 0.35 }, { yuk: 120, cizgi: 60 });
    const kaplamaProfil = (h: number): [number, number][] => { const H = h + 1.3; return [[-H, 0], [-H + 0.1, 1.2], [-H + 0.4, 2.6], [-H + 0.9, 3.35], [0, 3.55], [H - 0.9, 3.35], [H - 0.4, 2.6], [H - 0.1, 1.2], [H, 0]]; };
    const yenile = () => {
      const h = kd() / 2, b = bacak(h);
      degistir(k.ekle('govde-on'), k.mal('govde-on'), donel(kaplamaProfil(h), 'on'));
      degistir(k.ekle('govde-arka'), k.mal('govde-arka'), donel(kaplamaProfil(h), 'arka'));
      degistir(k.ekle('seramik'), k.mal('seramik'), silX(3, -h, h, 64));
      degistir(k.ekle('elektrot'), k.mal('elektrot'), silX(2.9, -h - 0.03, -h, 64), silX(2.9, h, h + 0.03, 64));
      degistir(k.ekle('bacak'), k.mal('bacak'), bacakG(b.ust[0].slice().reverse(), 0.25), bacakG(b.ust[1], 0.25));
      alan.ayarla(yuzNokta(-h - 0.03, 120), yuzNokta(h + 0.03, 120), cizgiGrid(h));
    };
    yenile();
    const E = () => V0() / (kd() * 1000);
    const bias = () => F.biasOrani(E(), sr().e0);
    const C0 = () => F.diskC(sr().er, F.SERAMIK_DISK.D, kd());
    const Cc = () => C0() * bias();
    return ortakIc(k, veri, alan, [k.mal('govde-on'), k.mal('govde-arka')], {
      C: Cc, V0, qRef: () => Cc() * V0(),
      secenek(id) { if (id === 'kalinlik') yenile(); },
      hud: () => ({ alan: `${ondalik(E(), 3)} V/µm`, bias: PCT(bias()) }),
      egri: () => biasEgrisi(sr().e0, (V) => V / (kd() * 1000), V0(), 50),
    });
  });
}

// ================================================================ 2. MLCC
function mlcc(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const veri: Veri = { ESR: 0.01, Rth: 150, Ir: 1, Tanma: 125, Rdis: 1000, Vmax: 50 };
    const V0 = () => sy(k, 'kaynak', 10), nn = () => Math.round(sy(k, 'katman', 16)), dum = () => sy(k, 'kalinlik', 5), sr = () => F.seramikBul(k.deger('seramik'));
    const kur_ = (n: number) => yigin({ n, x0: -1.3, x1: 1.3, kenar: 0.3, yh: 0.62, z0: -0.6, z1: 0.6, kal: Math.min(0.02, 1.2 / n * 0.4), nokta: 6 });
    const y0 = kur_(nn());
    const alan = new AlanYuk({ k, renkler: a.renkler, artilar: y0.artilar, eksiler: y0.eksiler, cizgiler: y0.cizgiler, yollar: [[P(-4.5, 0, -0.7), P(-1.6, 0, -0.7)], [P(1.6, 0, -0.7), P(4.5, 0, -0.7)]], nokta: 0.09, cizgiYaricap: 0.008, akimBoy: 0.14 }, { yuk: 84, cizgi: 27 * 6 });
    const dip = k.ekle('domain'), dipMaks = 36;
    const cone = new THREE.ConeGeometry(0.1, 0.5, 8).rotateX(Math.PI / 2);
    const dipler = new THREE.InstancedMesh(cone, k.mal('domain'), dipMaks);
    dipler.frustumCulled = false; dip.add(dipler);
    for (const z of [2.2, 3.1]) dip.add(new THREE.Mesh(kutuG(0, 0, z, 2.6, 1.9, 0.04), k.mal('elektrot')));
    const rr = Array.from({ length: dipMaks }, (_, i) => rng(i + 101)());
    const alanVum = (V: number) => V / dum();
    const dipYaz = () => {
      const pay = F.hizaliPay(alanVum(V0()), sr().e0), m = new THREE.Matrix4(), ters = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI), q0 = new THREE.Quaternion(), pos = new THREE.Vector3(), olc = new THREE.Vector3(1, 1, 1);
      let i = 0;
      for (const zc of [2.5, 2.8]) for (const fx of [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0]) for (const fy of [-0.55, 0, 0.55]) {
        const hiz = rr[i] < pay, yon = hiz ? 1 : rr[i] < (1 + pay) / 2 ? 1 : -1;
        dipler.setMatrixAt(i, m.compose(pos.set(fx, fy, zc), yon > 0 ? q0 : ters, olc));
        i++;
      }
      dipler.count = i; dipler.instanceMatrix.needsUpdate = true;
    };
    const yenile = () => {
      const n = nn(), y = kur_(n);
      degistir(k.ekle('elektrot'), k.mal('elektrot'), y.geo);
      alan.ayarla(y.artilar, y.eksiler, y.cizgiler);
      dipYaz();
    };
    degistir(k.ekle('govde-on'), k.mal('govde-on'), kutuG(0, -0.4, 0, 3.2, 0.8, 1.6));
    degistir(k.ekle('govde-arka'), k.mal('govde-arka'), kutuG(0, 0.4, 0, 3.2, 0.8, 1.6));
    degistir(k.ekle('uc'), k.mal('uc'), kutuG(-1.5, 0, 0, 0.22, 1.64, 1.64), kutuG(1.5, 0, 0, 0.22, 1.64, 1.64));
    degistir(k.ekle('pad'), k.mal('pad'), kutuG(-2.6, 0, -0.85, 2.4, 1.7, 0.1), kutuG(2.6, 0, -0.85, 2.4, 1.7, 0.1), kutuG(-4.4, 0, -0.85, 1.6, 0.4, 0.1), kutuG(4.4, 0, -0.85, 1.6, 0.4, 0.1));
    yenile();
    const C0 = () => F.mlccC(sr().er, nn(), dum());
    const bias = () => F.biasOrani(alanVum(V0()), sr().e0);
    const Cc = () => C0() * bias();
    return ortakIc(k, veri, alan, [k.mal('govde-on'), k.mal('govde-arka')], {
      C: Cc, V0, qRef: () => Cc() * V0(),
      secenek(id) { if (id === 'katman' || id === 'kaynak' || id === 'kalinlik' || id === 'seramik') (id === 'katman' ? yenile : dipYaz)(); },
      hud: () => ({ alan: `${ondalik(alanVum(V0()), 2)} V/µm`, bias: PCT(bias()), hizali: PCT(F.hizaliPay(alanVum(V0()), sr().e0)) }),
      egri: () => biasEgrisi(sr().e0, alanVum, V0(), 50),
    });
  });
}

// ================================================================ 3. Alüminyum elektrolitik
function elektrolitik(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const E = F.ELEKTROLITIK, veri: Veri = { ESR: E.ESR, Rth: E.Rth, Ir: E.Ir, Tanma: E.Tanma, Rdis: 100, Vmax: 25 };
    const V0 = () => sy(k, 'kaynak', 10), ac = () => sy(k, 'ac', 0), ters = () => k.deger('yon') === 'ters', Vanma = 25, C0 = F.elektrolitikC(Vanma).C;
    const Z0 = 2.0, Z1 = 13.0, TMAX = TAU * (E.rDis - E.rIc) / E.adim, LTOP = E.rIc * TMAX + (E.adim * TMAX * TMAX) / (4 * Math.PI), SMAKS = 70;
    const sUz = (th: number) => E.rIc * th + (E.adim * th * th) / (4 * Math.PI);
    const thBul = (s: number) => (-E.rIc + Math.sqrt(E.rIc * E.rIc + (E.adim * s) / Math.PI)) / (E.adim / TAU);
    const rOf = (th: number) => E.rIc + (E.adim * th) / TAU;
    const KAT = { anot: 0, kagit: 0.075, katot: 0.15 } as const;
    /** Sargı: spiral duvar + son turdan açılan düz şerit. */
    const bant = (ofs: number, S: number): THREE.BufferGeometry => {
      const thE = thBul(Math.max(0, LTOP - S)), fi = Math.PI - thE, N = Math.max(40, Math.ceil(thE * 7)), pos: number[] = [];
      const nk = (th: number) => { const r = rOf(th) + ofs, ang = th + fi; return [r * Math.cos(ang), r * Math.sin(ang)]; };
      const quad = (x0: number, y0: number, x1: number, y1: number) => pos.push(x0, y0, Z0, x1, y1, Z0, x1, y1, Z1, x0, y0, Z0, x1, y1, Z1, x0, y0, Z1);
      let [px, py] = nk(0);
      for (let i = 1; i <= N; i++) { const [x, y] = nk((thE * i) / N); quad(px, py, x, y); px = x; py = y; }
      if (S > 0) quad(px, py, px, py - S);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    };
    const rt = { v: 0 };
    const yarisim: Record<string, THREE.Object3D> = {};
    // Kutu
    const profil: [number, number][] = [[0, 4.5], [1.2, 4.5], [1.5, 4.3], [1.9, 4.5], [13.3, 4.5], [13.5, 4.35], [13.5, 4.0]];
    degistir(k.ekle('govde-on'), k.mal('govde-on'), donelZ(profil, 'on'));
    degistir(k.ekle('govde-arka'), k.mal('govde-arka'), donelZ(profil, 'arka'));
    degistir(k.ekle('tapa'), k.mal('tapa'), silZ(4.3, 0.0, 1.5, 48));
    const blf = [-5, 2.0], pz = [P(0, -1.75, -5), P(0, -1.75, 2.0)], mz = [P(0, 1.75, 2.0), P(0, 1.75, -5)];
    void blf;
    degistir(k.ekle('bacak'), k.mal('bacak'), bacakG(pz, 0.25), bacakG(mz, 0.25));
    // Vana: iki yarım disk, kenardan menteşeli
    const vana = k.ekle('vana');
    const yarim = (basla: number, kaydir: number) => new THREE.CylinderGeometry(4.0, 4.0, 0.15, 40, 1, false, basla, Math.PI).rotateX(Math.PI / 2).translate(kaydir, 0, 0);
    const solK = new THREE.Mesh(yarim(Math.PI, 4), k.mal('vana')), sagK = new THREE.Mesh(yarim(0, -4), k.mal('vana'));
    solK.position.set(-4, 0, 13.58); sagK.position.set(4, 0, 13.58);
    vana.add(solK, sagK); yarisim.vana = vana;
    // Gaz kabarcıkları ve buhar
    const kabarcik = k.nokta(40, 0.22, '#dfe9f2'), buhar = k.nokta(36, 0.5, '#dfe9f2');
    const r = rng(5), kb = Array.from({ length: 40 }, () => ({ th: r() * TAU, rr: 1.2 + 2.8 * Math.sqrt(r()), z: Z0 + (Z1 - Z0) * r(), hiz: 0.8 + r() }));
    const bh = Array.from({ length: 36 }, () => ({ x: (r() - 0.5) * 3, y: (r() - 0.5) * 3, ph: r(), hiz: 0.5 + 0.8 * r() }));

    // Yük konumları: ayrık nokta kümeleri (sargı + şerit boyunca yay uzunluğuna göre)
    const nokKonum = (S: number, ofs: number, rnd: () => number, n: number): V3[] => {
      const thE = thBul(Math.max(0, LTOP - S)), fi = Math.PI - thE, sE = sUz(thE), out: V3[] = [];
      for (let i = 0; i < n; i++) {
        const s = rnd() * (sE + S), z = Z0 + 0.2 + (Z1 - Z0 - 0.4) * rnd();
        if (s <= sE) { const th = thBul(s), rad = rOf(th) + ofs, ang = th + fi; out.push(P(rad * Math.cos(ang), rad * Math.sin(ang), z)); }
        else { const rad = rOf(thE) + ofs; out.push(P(-rad, -(s - sE), z)); }
      }
      return out;
    };
    const kurNokta = (S: number) => { const ra = rng(21), rb = rng(21); return { ar: nokKonum(S, 0.0, ra, 130), ek: nokKonum(S, KAT.katot, rb, 130) }; };
    const kurCizgi = (S: number): Cizgi[] => { const ra = rng(33), rb = rng(33); const a1 = nokKonum(S, 0, ra, 80), b1 = nokKonum(S, KAT.katot, rb, 80); return a1.map((p, i) => [p, b1[i]] as Cizgi); };
    const n0 = kurNokta(0);
    const alan = new AlanYuk({ k, renkler: a.renkler, artilar: n0.ar, eksiler: n0.ek, cizgiler: kurCizgi(0), yollar: [pz, mz], nokta: 0.28, cizgiYaricap: 0.012, akimBoy: 0.6 }, { yuk: 130, cizgi: 80 });
    let sonAc = -1;
    const sargiYenile = () => {
      const a1 = ac(); if (a1 === sonAc) return; sonAc = a1;
      const S = a1 * SMAKS;
      degistir(k.ekle('anot'), k.mal('anot'), bant(KAT.anot, S));
      degistir(k.ekle('kagit'), k.mal('kagit'), bant(KAT.kagit, S));
      degistir(k.ekle('katot'), k.mal('katot'), bant(KAT.katot, S));
      const n = kurNokta(S); alan.ayarla(n.ar, n.ek, kurCizgi(S));
    };
    sargiYenile();
    let tg = 0, durumNo = 0;
    const durumMetin = () => {
      if (!ters()) return 'Normal çalışıyor';
      const u = rt.v;
      return u < 0.2 ? 'Kaçak akım artıyor' : u < 0.5 ? 'Isınıyor, gaz çıkıyor' : u < 0.8 ? 'Kutu şişiyor' : u < 0.9 ? 'Vana açılıyor' : 'Vana açıldı, buhar çıktı';
    };
    const ic = ortakIc(k, veri, alan, [k.mal('govde-on'), k.mal('govde-arka')], {
      C: () => C0, V0, qRef: () => C0 * V0(),
      ters, dalga: () => sy(k, 'dalga', 0), ortam: () => sy(k, 'ortam', 25),
      yuk: () => (ters() ? 0.15 * (1 - rt.v) : 1),
      ekGuc: () => (ters() ? 0.3 + 2.5 * rt.v * rt.v : 0),
      secenek(id) { if (id === 'ac') sargiYenile(); if (id === 'yon') { rt.v = 0; } },
      calistir(acik) { if (!acik) { rt.v = 0; } },
      kare({ dt, acik }) {
        tg += dt;
        if (ters() && acik) rt.v = Math.min(1, rt.v + dt / 12); else rt.v = Math.max(0, rt.v - dt / 2);
        const sisme = adimli(rt.v, 0.35, 0.8), acma = adimli(rt.v, 0.8, 0.92);
        vana.position.z = 0.7 * sisme;
        solK.rotation.y = -acma * 1.2; sagK.rotation.y = acma * 1.2;
        const nb = Math.round(40 * adimli(rt.v, 0.1, 0.6));
        kabarcik.yaz(nb, (i, v) => { const b = kb[i]; b.z += dt * b.hiz * 1.2; if (b.z > Z1) b.z = Z0; v.set(b.rr * Math.cos(b.th), b.rr * Math.sin(b.th), b.z); });
        const nh = acma > 0.5 ? 36 : 0;
        buhar.yaz(nh, (i, v) => { const b = bh[i]; b.ph = (b.ph + dt * 0.35 * b.hiz) % 1; v.set(b.x * (1 + b.ph * 2), b.y * (1 + b.ph * 2), 14 + 9 * b.ph); });
        void tg; void durumNo;
      },
      hud: ({ T }) => {
        const tc = sy(k, 'ortam', 25) + T, h = F.omurSaat(E.L0, E.Tanma, tc);
        return { omur: ters() ? '—' : F.omurYaz(h), durum: durumMetin() };
      },
      egri: () => {
        const noktalar: [number, number][] = Array.from({ length: 41 }, (_, i) => { const T = 25 + (i * 100) / 40; return [T, F.omurSaat(E.L0, E.Tanma, T)]; });
        const Tc = sy(k, 'ortam', 25);
        return { xAd: 'çekirdek sıcaklığı (°C)', yAd: 'ömür (saat)', noktalar, simdi: [Math.min(125, Tc), F.omurSaat(E.L0, E.Tanma, Tc)], logY: true, x: [25, 125], xYaz: (x) => `${ondalik(x, 0)} °C`, yYaz: (y) => `${ondalik(y, 0)} sa` };
      },
    });
    const calistirOnce = ic.calistir!.bind(ic);
    ic.calistir = (acik) => { calistirOnce(acik); kabarcik.p.visible = acik; buhar.p.visible = acik; if (!acik) { vana.position.z = 0; solK.rotation.y = 0; sagK.rotation.y = 0; } };
    return ic;
  });
}

// ================================================================ 4. Tantal
function tantal(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const T = F.TANTAL, veri: Veri = { ESR: T.ESR, Rth: T.Rth, Ir: T.Ir, Tanma: T.Tanma, Rdis: 10, Vmax: 16 };
    const V0 = () => sy(k, 'kaynak', 10), goz = () => sy(k, 'gozenek', T.bosluk), Vanma = 10;
    const merkez = P(0, 0, 3.7), ga = 0.1, oks = 0.035;
    const yer = Array.from({ length: 420 }, (_, i) => { const q = rng(i * 7 + 1); return P((q() - 0.5) * 1.1, (q() - 0.5) * 1.1, (q() - 0.5) * 1.1); });
    const grains = () => Math.round(Math.min(380, 220 * ((1 - goz()) / 0.35)));
    const veriNokta = (n: number) => {
      const r = rng(77), ar: V3[] = [], ek: V3[] = [], cz: Cizgi[] = [];
      for (let g = 0; g < n * 3 && ar.length < 120; g++) {
        const i = Math.floor(r() * n), c = yer[i].clone().add(merkez), u = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        const p = c.clone().addScaledVector(u, ga + oks + 0.01);
        let icinde = false;
        for (let j = 0; j < n && !icinde; j++) if (j !== i && yer[j].clone().add(merkez).distanceTo(p) < ga + oks) icinde = true;
        if (icinde) continue;
        ar.push(c.clone().addScaledVector(u, ga + 0.001)); ek.push(p);
        if (cz.length < 60) cz.push([ar[ar.length - 1], c.clone().addScaledVector(u, ga + oks)]);
      }
      return { ar, ek, cz };
    };
    const v0 = veriNokta(grains());
    const alan = new AlanYuk({ k, renkler: a.renkler, artilar: v0.ar, eksiler: v0.ek, cizgiler: v0.cz, yollar: [[P(-4.6, 0, -0.7), P(-1.7, 0, -0.7)], [P(1.7, 0, -0.7), P(4.6, 0, -0.7)]], nokta: 0.05, cizgiYaricap: 0.004, akimBoy: 0.14 }, { yuk: 120, cizgi: 60 });
    const yenile = () => {
      const n = grains(), tane: THREE.BufferGeometry[] = [], oksit: THREE.BufferGeometry[] = [];
      for (let i = 0; i < n; i++) { const c = yer[i]; tane.push(new THREE.IcosahedronGeometry(ga, 1).translate(c.x + merkez.x, c.y + merkez.y, c.z + merkez.z)); oksit.push(new THREE.IcosahedronGeometry(ga + oks, 1).translate(c.x + merkez.x, c.y + merkez.y, c.z + merkez.z)); }
      degistir(k.ekle('tane'), k.mal('tane'), birlestir(tane));
      degistir(k.ekle('oksit'), k.mal('oksit'), birlestir(oksit));
      const d = veriNokta(n); alan.ayarla(d.ar, d.ek, d.cz);
    };
    degistir(k.ekle('govde-on'), k.mal('govde-on'), kutuG(0, -0.4, 0, 3.2, 0.8, 1.6));
    degistir(k.ekle('govde-arka'), k.mal('govde-arka'), kutuG(0, 0.4, 0, 3.2, 0.8, 1.6));
    degistir(k.ekle('pelet'), k.mal('pelet'), kutuG(0.1, 0, -0.2, 1.5, 1.3, 1.0));
    degistir(k.ekle('uc'), k.mal('uc'), kutuG(-1.2, 0, -0.76, 0.9, 1.2, 0.08), kutuG(-1.64, 0, -0.35, 0.08, 1.2, 0.9), kutuG(-1.0, 0, -0.2, 0.8, 0.12, 0.12), kutuG(1.1, 0, -0.76, 1.0, 1.2, 0.08), kutuG(1.64, 0, -0.35, 0.08, 1.2, 0.9));
    degistir(k.ekle('pad'), k.mal('pad'), kutuG(-2.6, 0, -0.85, 2.4, 1.7, 0.1), kutuG(2.6, 0, -0.85, 2.4, 1.7, 0.1), kutuG(-4.4, 0, -0.85, 1.6, 0.4, 0.1), kutuG(4.4, 0, -0.85, 1.6, 0.4, 0.1));
    yenile();
    const C0 = () => F.tantalC(Vanma, goz()).C;
    return ortakIc(k, veri, alan, [k.mal('govde-on'), k.mal('govde-arka')], {
      C: C0, V0, qRef: () => C0() * V0(), dalga: () => sy(k, 'dalga', 0), ortam: () => sy(k, 'ortam', 25),
      secenek(id) { if (id === 'gozenek') yenile(); },
      hud: () => ({ kat: `×${ondalik(F.tantalAlani(goz()).kat, 0)}` }),
    });
  });
}

// ================================================================ 5. Film
function film(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const Fm = F.FILM, veri: Veri = { ESR: Fm.ESR, Rth: Fm.Rth, Ir: Fm.Ir, Tanma: Fm.Tanma, Rdis: 10, Vmax: 63 };
    const V0 = () => sy(k, 'kaynak', 12), nn = () => Math.round(sy(k, 'katman', 12)), onarma = () => sy(k, 'onarma', 0);
    const kur_ = (n: number) => yigin({ n, x0: -5.5, x1: 5.5, kenar: 0.6, yh: 2.5, z0: 1.2, z1: 8.8, kal: 0.03, nokta: 5 });
    const y0 = kur_(nn());
    const alan = new AlanYuk({ k, renkler: a.renkler, artilar: y0.artilar, eksiler: y0.eksiler, cizgiler: y0.cizgiler, yollar: [[P(-5.7, 0, -4), P(-5.7, 0, 1.2)], [P(5.7, 0, 1.2), P(5.7, 0, -4)]], nokta: 0.12, cizgiYaricap: 0.014, akimBoy: 0.4 }, { yuk: 50, cizgi: 19 * 6 });
    const yenile = () => {
      const n = nn(), y = kur_(n);
      degistir(k.ekle('metal'), k.mal('metal'), y.geo, kutuG(-5.7, 0, 5, 0.4, 5.6, 8.4), kutuG(5.7, 0, 5, 0.4, 5.6, 8.4));
      const arali: THREE.BufferGeometry[] = [];
      for (let i = 0; i < n - 1; i++) arali.push(kutuG(0, 0, (y.zler[i] + y.zler[i + 1]) / 2, 11.4, 5.4, Math.max(0.02, y.adim - 0.04)));
      degistir(k.ekle('film'), k.mal('film'), birlestir(arali));
      alan.ayarla(y.artilar, y.eksiler, y.cizgiler);
    };
    degistir(k.ekle('govde-on'), k.mal('govde-on'), kutuG(0, -1.6, 5, 13, 3.2, 10));
    degistir(k.ekle('govde-arka'), k.mal('govde-arka'), kutuG(0, 1.6, 5, 13, 3.2, 10));
    degistir(k.ekle('bacak'), k.mal('bacak'), bacakG([P(-5.7, 0, -4), P(-5.7, 0, 1.4)], 0.25), bacakG([P(5.7, 0, 1.4), P(5.7, 0, -4)], 0.25));
    yenile();
    // Kendini onarma: büyütülmüş katman penceresi (canvas)
    const tuval = document.createElement('canvas'); tuval.width = tuval.height = 512;
    const bag = tuval.getContext('2d')!, doku = new THREE.CanvasTexture(tuval); doku.colorSpace = THREE.SRGBColorSpace;
    const pen = k.ekle('onarim', new THREE.PlaneGeometry(6, 6).rotateX(Math.PI / 2).translate(0, 0, 14));
    const pm = k.mal('onarim'); pm.map = doku; pm.color.set('#ffffff'); pm.emissive.set('#ffffff'); pm.emissiveMap = doku; pm.emissiveIntensity = 0.55; pm.metalness = 0; pm.roughness = 0.9; pm.needsUpdate = true; void pen;
    const rFin = () => F.temizlemeYaricapi(V0());
    const ciz = () => {
      const u = onarma(), R = 12 + rFin() * 9 * u, c = 256;
      bag.fillStyle = '#7d8696'; bag.fillRect(0, 0, 512, 512);
      const rr = rng(9); bag.globalAlpha = 0.25;
      for (let i = 0; i < 700; i++) { bag.fillStyle = rr() > 0.5 ? '#a4adbb' : '#5f6878'; bag.fillRect(rr() * 512, rr() * 512, 2 + rr() * 4, 1); }
      bag.globalAlpha = 1;
      if (u > 0) {
        bag.fillStyle = '#d9e2ee'; bag.beginPath(); bag.arc(c, c, R, 0, TAU); bag.fill();
        bag.strokeStyle = '#ffe9a8'; bag.lineWidth = 4; bag.beginPath(); bag.arc(c, c, R + 2, 0, TAU); bag.stroke();
        bag.fillStyle = '#1b1f2a'; bag.beginPath(); bag.arc(c, c, 6, 0, TAU); bag.fill();
      } else { bag.fillStyle = '#1b1f2a'; bag.beginPath(); bag.arc(c, c, 5, 0, TAU); bag.fill(); }
      bag.fillStyle = '#ffffff'; bag.fillRect(24, 478, 90, 4); bag.font = '22px sans-serif'; bag.fillText('10 µm', 24, 470);
      doku.needsUpdate = true;
    };
    ciz();
    const Cc = () => F.filmC(10.4e-3 * 5e-3 * (nn() - 1));
    return ortakIc(k, veri, alan, [k.mal('govde-on'), k.mal('govde-arka')], {
      C: Cc, V0, qRef: () => Cc() * V0(), dalga: () => sy(k, 'dalga', 0), ortam: () => sy(k, 'ortam', 25),
      secenek(id) { if (id === 'katman') yenile(); if (id === 'onarma' || id === 'kaynak') ciz(); },
      hud: () => {
        const u = onarma(), r = rFin() * u, ac = (Math.PI * r * r * 1e-12) / (10.4e-3 * 5e-3), kayip = ac / 300;
        return { temiz: u > 0 ? `${ondalik(r, 0)} µm` : '—', kayip: u > 0 ? `≈ ${ondalik(kayip * 1e6, 2)} ppm` : '—' };
      },
    });
  });
}

// ================================================================ 6. Süper kondansatör
function super_(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const S = F.SUPER, veri: Veri = { ESR: S.ESR, Rth: S.Rth, Ir: S.Ir, Tanma: S.Tanma, Rdis: 10, Vmax: S.Vmax };
    const V0 = () => sy(k, 'kaynak', 2.5), yz = () => sy(k, 'yuzey', 1500), kutle = 0.1;
    const profil: [number, number][] = [[0, 5], [10.8, 5], [11, 4.8], [11, 0]];
    degistir(k.ekle('govde-on'), k.mal('govde-on'), donelZ(profil, 'on'));
    degistir(k.ekle('govde-arka'), k.mal('govde-arka'), donelZ(profil, 'arka'));
    degistir(k.ekle('tapa'), k.mal('tapa'), silZ(4.8, 0, 1.2, 48));
    degistir(k.ekle('elektrot-b'), k.mal('elektrot-b'), silZ(4.5, 1.4, 5.4, 56));
    degistir(k.ekle('ayirici'), k.mal('ayirici'), silZ(4.55, 5.4, 5.8, 56));
    degistir(k.ekle('elektrot-a'), k.mal('elektrot-a'), silZ(4.5, 5.8, 9.8, 56));
    const pz = [P(0, -1.75, -5), P(0, -1.75, 1.4)], mz = [P(0, 1.75, 1.4), P(0, 1.75, -5)];
    degistir(k.ekle('bacak'), k.mal('bacak'), bacakG(pz, 0.25), bacakG(mz, 0.25));
    // elektrotların ön yüzeyinde yük noktaları
    const r = rng(41);
    const yuzey = (z0: number, z1: number, n: number) => Array.from({ length: n }, () => { const f = Math.PI + (r() - 0.5) * 2.6 + (Math.PI) * 0 , z = z0 + 0.1 + (z1 - z0 - 0.2) * r(); const ang = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.8; void f; return P(4.53 * Math.cos(ang), 4.53 * Math.sin(ang), z); });
    const alan = new AlanYuk({ k, renkler: a.renkler, artilar: yuzey(5.8, 9.8, 80), eksiler: yuzey(1.4, 5.4, 80), cizgiler: [], yollar: [pz, mz], nokta: 0.24, akimBoy: 0.6 }, { yuk: 80, cizgi: 1 });
    // Çift katman: büyütülmüş arayüz (artı elektrot yüzeyi ve karşısındaki eksi iyonlar)
    const O = P(10.5, 0, 8), d = 0.9;
    degistir(k.ekle('cift-katman'), k.mal('cift-katman'), kutuG(O.x - 0.6, 0, O.z, 1.2, 5, 5));
    const r2 = rng(53), duvar: V3[] = [], iyon: V3[] = [], cz: Cizgi[] = [];
    for (let i = 0; i < 40; i++) { const y = (r2() - 0.5) * 4.4, z = O.z + (r2() - 0.5) * 4.4; duvar.push(P(O.x + 0.02, y, z)); iyon.push(P(O.x + d, y + (r2() - 0.5) * 0.2, z + (r2() - 0.5) * 0.2)); if (i < 24) cz.push([P(O.x + 0.02, y, z), P(O.x + d, y, z)]); }
    const alan2 = new AlanYuk({ k, renkler: a.renkler, artilar: duvar, eksiler: iyon, cizgiler: cz, yollar: [[P(O.x, 0, O.z), P(O.x, 0.01, O.z)], [P(O.x, 0, O.z), P(O.x, 0.01, O.z)]], nokta: 0.32, cizgiYaricap: 0.03 }, { yuk: 40, cizgi: 24 });
    const hucre = () => F.superC(kutle, yz());
    const C0 = () => hucre().C;
    const ic = ortakIc(k, veri, alan, [k.mal('govde-on'), k.mal('govde-arka')], {
      C: C0, V0, qRef: () => C0() * V0(), dalga: () => sy(k, 'dalga', 0), ortam: () => sy(k, 'ortam', 25),
      kare({ q, e, dt }) { alan2.guncelle(q, e, 0, dt); },
      hud: () => ({ yuz: `${ondalik(kutle * yz(), 0)} m²` }),
    });
    const c1 = ic.calistir!.bind(ic);
    ic.calistir = (acik) => { c1(acik); alan2.gorunur(acik); if (!acik) alan2.guncelle(0, 0, 0, 0); };
    return ic;
  });
}

// ================================================================ 7. Ayarlı
function ayarli(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const A = F.AYARLI, veri: Veri = { ESR: 0.02, Rth: 100, Ir: 1, Tanma: 125, Rdis: 100, Vmax: 30 };
    const V0 = () => sy(k, 'kaynak', 12), aci = () => (sy(k, 'aci', 20) * Math.PI) / 180, N = A.rotor + A.stator, PITCH = 0.6, PL = 0.3;
    const sektor = () => { const s = new THREE.Shape(); s.absarc(0, 0, A.R, -Math.PI / 2, Math.PI / 2, false); s.absarc(0, 0, A.r, Math.PI / 2, -Math.PI / 2, true); return s; };
    const plaka = (y: number) => new THREE.ExtrudeGeometry(sektor(), { depth: PL, bevelEnabled: false, curveSegments: 48 }).rotateX(-Math.PI / 2).translate(0, y - PL / 2, 0);
    const yy = (i: number) => (i - (N - 1) / 2) * PITCH;
    const st: THREE.BufferGeometry[] = [], ro: THREE.BufferGeometry[] = [];
    for (let i = 0; i < N; i++) (i % 2 === 0 ? st : ro).push(plaka(yy(i)));
    const rod = (x: number, z: number) => silY(0.9, -5.8, 5.8, 20).translate(x, 0, z);
    const stGeo = [...st, rod(20, -6), rod(20, 6), rod(10, -9.5), rod(10, 9.5)];
    degistir(k.ekle('stator'), k.mal('stator'), birlestir(stGeo));
    degistir(k.ekle('rotor'), k.mal('rotor'), birlestir(ro));
    degistir(k.ekle('mil'), k.mal('mil'), silY(3, -12, 14, 32), new THREE.BoxGeometry(2, 4, 7).translate(0, 16, 0));
    degistir(k.ekle('yalitkan'), k.mal('yalitkan'), silZ(1.8, -26, -6).translate(20, -5.8, 0), silZ(1.8, -26, -6).translate(20, 5.8, 0));
    const rotor = k.ekle('rotor'), mil = k.ekle('mil');
    const rr = rng(61);
    const noktala = () => {
      const orten = Math.max(0, Math.PI - aci()), ar: V3[] = [], ek: V3[] = [], cz: Cizgi[] = [];
      if (orten > 0.02) {
        for (let g = 0; g < N - 1; g++) {
          const stBelow = g % 2 === 0, yAlt = yy(g) + PL / 2 + 0.01, yUst = yy(g + 1) - PL / 2 - 0.01;
          for (let i = 0; i < 10; i++) {
            const phi = -Math.PI / 2 + aci() + rr() * orten, rad = A.r + (A.R - A.r) * Math.sqrt(0.04 + 0.92 * rr()), x = rad * Math.cos(phi), z = -rad * Math.sin(phi);
            ar.push(P(x, stBelow ? yAlt : yUst, z)); ek.push(P(x, stBelow ? yUst : yAlt, z));
            if (i < 4) cz.push(stBelow ? [P(x, yAlt, z), P(x, yUst, z)] : [P(x, yUst, z), P(x, yAlt, z)]);
          }
        }
      }
      return { ar, ek, cz };
    };
    const n0 = noktala();
    const alan = new AlanYuk({ k, renkler: a.renkler, artilar: n0.ar, eksiler: n0.ek, cizgiler: n0.cz, yollar: [[P(20, -5.8, -26), P(20, -5.8, -6), P(20, -1, -6)], [P(0, 5, 0), P(0, 13, 0)]], nokta: 0.55, cizgiYaricap: 0.05, akimBoy: 1.2 }, { yuk: 16 * 10, cizgi: 64 });
    const uygula = () => { const al = aci(); rotor.rotation.y = al; mil.rotation.y = al; const n = noktala(); alan.ayarla(n.ar, n.ek, n.cz); };
    uygula();
    const C0 = () => F.ayarliC(aci());
    const f = () => F.rezonans(A.L, C0());
    return ortakIc(k, veri, alan, [k.mal('stator')], {
      C: C0, V0, qRef: () => C0() * V0(),
      secenek(id) { if (id === 'aci') uygula(); },
      hud: () => ({ ortus: PCT(Math.max(0, Math.PI - aci()) / Math.PI), f: birimYaz(f(), 'Hz'), bant: f() >= 530e3 && f() <= 1700e3 ? 'evet (530–1700 kHz)' : 'hayır' }),
      egri: () => ({ xAd: 'rotor açısı (°)', yAd: 'C (pF)', noktalar: Array.from({ length: 61 }, (_, i) => [(180 * i) / 60, F.ayarliC((Math.PI * i) / 60) * 1e12] as [number, number]), simdi: [sy(k, 'aci', 20), C0() * 1e12], x: [0, 180], xYaz: (x) => `${ondalik(x, 0)}°`, yYaz: (y) => `${ondalik(y, 0)} pF` }),
    });
  });
}

export const AILE_MODELLERI: Record<string, (t: BilesenTanimi, a: ModelAyar) => BilesenModeli> = {
  'seramik-disk': seramikDisk, mlcc, elektrolitik, tantal, film, super: super_, ayarli,
};
export { donguEgrisi };
