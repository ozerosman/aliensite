// BOBİN AİLESİNİN BEŞ MODELİ (v0.34.1). Parça kimlikleri bobin.tanim.ts ile aynı. 1 birim = 1 mm, z yukarı.
// Ortak iş (alan çizgisi, sargıdaki akım, HUD, B–H eğrisi) bobin.model.ts'te; burada her parçanın kendi geometrisi ve özel davranışı var.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BilesenModeli, BilesenTanimi, Egri, ModelAyar } from './tanim.ts';
import { kutuG, silZ } from './kondansator.model.ts';
import { kur, type Ic, type Kap } from './direnc.model.ts';
import { ManyetikAlan, TelAkimi, indIc, sarmal, dikdortgenSarmal, telG, halkaX, P, TAU, PCT, type Dongu } from './bobin.model.ts';
import { birimYaz } from './direnc-fizik.ts';
import * as F from './bobin-fizik.ts';

type V3 = THREE.Vector3;
const sy = (k: Kap, id: string, v: number) => { const x = k.sayi(id); return Number.isFinite(x) ? x : v; };
const birlestir = (g: THREE.BufferGeometry[]) => (g.length ? mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)), false)! : new THREE.BufferGeometry());
/** Kapalı döngüyü kenar boyunca sık noktalarla yaz (atım noktaları köşelerde sıçramasın) */
const kenarlar = (kose: V3[], ara = 6): V3[] => kose.flatMap((a, j) => { const b = kose[(j + 1) % kose.length]; return Array.from({ length: ara }, (_, m) => a.clone().lerp(b, m / ara)); });

/** Çekirdeğin içinden eksen boyunca giden, dışarıdan geri dönen döngüler (solenoit ve çubuk). Eksen x. */
function solenoitDonguleri(yarim: number, rhos: number[], n: number, Ro: (rho: number) => number, bulge = 0.35): Dongu[] {
  return Array.from({ length: n }, (_, idx) => {
    const rho = rhos[idx % rhos.length], phi = idx * 2.399963, er = P(0, Math.cos(phi), Math.sin(phi)), R0 = Ro(rho);
    const pts: V3[] = [], nIn = 9, nOut = 24;
    for (let j = 0; j < nIn; j++) pts.push(P(-yarim + (2 * yarim * j) / (nIn - 1), 0, 0).addScaledVector(er, rho));
    for (let j = 1; j < nOut; j++) {
      const th = (Math.PI * j) / nOut;
      pts.push(P(yarim * Math.cos(th) * (1 + bulge * Math.sin(th)), 0, 0).addScaledVector(er, rho + (R0 - rho) * Math.sin(th)));
    }
    return { p: pts, ic: pts.map((_, j) => j < nIn - 1) };
  });
}

// ================================================================ 1. Hava çekirdekli bobin
function havaCekirdekli(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const o = F.ORNEK.hava, c = F.havaCekirdek(), rw = 5.2, yz = -20;
    const imax = t.kaydiricilar!.find((s) => s.id === 'tepe')!.max;
    const sarim = sarmal('x', rw, -10, 10, o.N), g0 = sarim[0], g1 = sarim[sarim.length - 1];
    const lead0 = [g0, P(-11.5, 0, -9), P(-12, 0, yz)], lead1 = [g1, P(11.5, 0, -9), P(12, 0, yz)];
    k.ekle('kalip', halkaX(-12, 12, 4.65, 4.95), halkaX(-12, -11, 4.95, 6.5), halkaX(11, 12, 4.95, 6.5));
    k.ekle('sargi', telG(sarim, 0.3));
    k.ekle('uc', telG(lead0, 0.36), telG(lead1, 0.36));
    const alanGrup = k.ekle('alan');
    const alan = new ManyetikAlan({ renkler: a.renkler, grup: alanGrup, k, cizgiYaricap: 0.07, nokta: 0.5 }, solenoitDonguleri(10, [0.2 * rw, 0.55 * rw, 0.85 * rw], 18, (r) => rw * (1.5 + 2.4 * (1 - r / rw))));
    const yolu = [...lead0.slice().reverse(), ...sarim, ...lead1];
    const tel = new TelAkimi(k, yolu, alanGrup, a.renkler.aki, 0.5);
    return indIc(k, { c: () => c, tepe: () => sy(k, 'tepe', 4), imax, alan, tel, kacak: () => 0.85, bTavan: () => Math.abs(F.Bnet(c, imax)), ekHud: () => ({ kacak: 'Her yöne yayılır' }) });
  });
}

// ================================================================ 2. Ferrit çubuk
function ferritCubuk(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const o = F.ORNEK.cubuk, yz = -22, rw = 4.6;
    const imax = t.kaydiricilar!.find((s) => s.id === 'tepe')!.max;
    const ferrit = F.cubukCekirdek(true), hava = F.cubukCekirdek(false);
    let cek = ferrit;
    const sarim = sarmal('x', rw, -12, 12, o.N, 12), g0 = sarim[0], g1 = sarim[sarim.length - 1];
    const lead0 = [g0, P(-14, 0, -9), P(-14.5, 0, yz)], lead1 = [g1, P(14, 0, -9), P(14.5, 0, yz)];
    const cubuk = k.ekle('cubuk', silXG(4, -25, 25));
    k.ekle('kalip', halkaX(-13, 13, 4.05, 4.3));
    k.ekle('sargi', telG(sarim, 0.17));
    k.ekle('uc', telG(lead0, 0.32), telG(lead1, 0.32));
    const alanGrup = k.ekle('alan');
    const donFerrit = () => solenoitDonguleri(25, [0.25 * 4, 0.6 * 4, 0.9 * 4], 18, (r) => 6.5 + 6 * (1 - r / 4), 0.3);
    const donHava = () => solenoitDonguleri(12, [0.2 * rw, 0.55 * rw, 0.85 * rw], 18, (r) => rw * (1.5 + 2.4 * (1 - r / rw)));
    const alan = new ManyetikAlan({ renkler: a.renkler, grup: alanGrup, k, cizgiYaricap: 0.08, nokta: 0.5 }, donFerrit());
    const tel = new TelAkimi(k, [...lead0.slice().reverse(), ...sarim, ...lead1], alanGrup, a.renkler.aki, 0.45);
    const Bs = o.Bs;
    return indIc(k, {
      c: () => cek, tepe: () => sy(k, 'tepe', 6), imax, alan, tel,
      kacak: () => (cek === ferrit ? 0.7 : 0.85), bTavan: () => (cek === ferrit ? Bs : Math.abs(F.Bnet(hava, imax))),
      secenek(id, v) {
        if (id !== 'cekirdek') return;
        cek = v === 'hava' ? hava : ferrit;
        cubuk.visible = cek === ferrit;
        alan.ayarla(cek === ferrit ? donFerrit() : donHava());
      },
      ekHud: () => ({ kacak: cek === ferrit ? 'Uçlardan taşar' : 'Her yöne yayılır' }),
    });
  });
}
const silXG = (r: number, x0: number, x1: number) => new THREE.CylinderGeometry(r, r, x1 - x0, 40).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, 0, 0);

// ================================================================ 3. Toroid
function toroid(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const o = F.ORNEK.toroid, R = o.R * 1000, rc = o.rc * 1000, rm = 4.75, yz = -19;
    const imax = t.kaydiricilar!.find((s) => s.id === 'tepe')!.max, c = F.toroidCekirdek();
    // sargı: halkanın çevresinde, kesit çevresinde N kez döner; halkanın küçük bir bölümü boş kalır (uçlar oradan çıkar)
    const f0 = 0.5, f1 = TAU - 0.5, sarim: V3[] = [], adet = o.N * 14;
    for (let j = 0; j <= adet; j++) {
      const u = j / adet, ph = f0 + (f1 - f0) * u, ps = -Math.PI / 2 + TAU * o.N * u, er = P(Math.cos(ph), Math.sin(ph), 0);
      sarim.push(er.clone().multiplyScalar(R + rm * Math.cos(ps)).add(P(0, 0, rm * Math.sin(ps))));
    }
    const g0 = sarim[0], g1 = sarim[sarim.length - 1];
    const yonlu = (g: V3) => P(g.x, g.y, 0).normalize();
    const lead0 = [g0, g0.clone().add(P(0, 0, -3)).addScaledVector(yonlu(g0), 1.5), P(g0.x * 1.12, g0.y * 1.12, yz)];
    const lead1 = [g1, g1.clone().add(P(0, 0, -3)).addScaledVector(yonlu(g1), 1.5), P(g1.x * 1.12, g1.y * 1.12, yz)];
    k.ekle('cekirdek', new THREE.TorusGeometry(R, rc, 28, 96));
    k.ekle('sargi', telG(sarim, 0.2));
    k.ekle('uc', telG(lead0, 0.3), telG(lead1, 0.3));
    const alanGrup = k.ekle('alan');
    const donguler: Dongu[] = Array.from({ length: 14 }, (_, idx) => {
      const al = idx * 2.399963, rho = rc * 0.82 * Math.sqrt((((idx * 5) % 7) + 0.6) / 7.2);
      const pts = Array.from({ length: 72 }, (_, j) => { const ph = (TAU * j) / 72, rr = R + rho * Math.cos(al); return P(rr * Math.cos(ph), rr * Math.sin(ph), rho * Math.sin(al)); });
      return { p: pts, ic: pts.map(() => true) };
    });
    const alan = new ManyetikAlan({ renkler: a.renkler, grup: alanGrup, k, cizgiYaricap: 0.09, nokta: 0.55 }, donguler);
    const tel = new TelAkimi(k, [...lead0.slice().reverse(), ...sarim, ...lead1], alanGrup, a.renkler.aki, 0.45);
    return indIc(k, { c: () => c, tepe: () => sy(k, 'tepe', 0.5), imax, alan, tel, kacak: () => 0.01, bTavan: () => c.Bs, ekHud: () => ({ kacak: '≈ %1, içeride kalır' }) });
  });
}

// ================================================================ 4. SMD güç bobini
function smdGuc(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const o = F.ORNEK.smd, yz = -1.9, rp = o.r * 1000;
    const imax = t.kaydiricilar!.find((s) => s.id === 'tepe')!.max, c = F.smdCekirdek();
    const sarim = sarmal('z', 2.2, -0.85, 0.85, o.N, 18), g0 = sarim[0], g1 = sarim[sarim.length - 1];
    const lead0 = [g0, P(g0.x - 0.5, g0.y, -1.45), P(-2.7, 0, yz + 0.2)], lead1 = [P(2.2, 0, 0.85), P(2.35, 0, -0.2), P(2.7, 0, yz + 0.2)];
    k.ekle('kalkan', kutuG(0, 0, 0, 7, 7, 3.2));
    k.ekle('makara', silZ(2.95, -1.5, -1.05, 48), silZ(2.95, 1.05, 1.5, 48), silZ(rp, -1.05, -0.15, 40), silZ(rp, 0.15, 1.05, 40));
    k.ekle('bosluk', silZ(rp, -0.15, 0.15, 40));
    k.ekle('sargi', telG(sarim, 0.07, 5));
    k.ekle('terminal', kutuG(-2.7, 0, yz + 0.15, 1.7, 4.4, 0.3), kutuG(2.7, 0, yz + 0.15, 1.7, 4.4, 0.3));
    k.ekle('uc', telG(lead0, 0.1, 5), telG(lead1, 0.1, 5));
    const alanGrup = k.ekle('alan');
    const donguler: Dongu[] = Array.from({ length: 16 }, (_, idx) => {
      const f = ((idx * 3) % 4 + 0.5) / 4.5, rho = 0.2 + f * (rp - 0.35), phi = idx * 2.399963, er = P(Math.cos(phi), Math.sin(phi), 0);
      const Rw = 3.0 + 0.25 * ((idx * 7) % 3) / 2, zt = 1.25 + 0.04 * (idx % 3), zb = -zt;
      const pts = kenarlar([P(0, 0, zb).addScaledVector(er, rho), P(0, 0, zt).addScaledVector(er, rho), P(0, 0, zt).addScaledVector(er, Rw), P(0, 0, zb).addScaledVector(er, Rw)], 6);
      return { p: pts, ic: pts.map(() => true) };
    });
    const alan = new ManyetikAlan({ renkler: a.renkler, grup: alanGrup, k, cizgiYaricap: 0.028, nokta: 0.22 }, donguler);
    const tel = new TelAkimi(k, [...lead0.slice().reverse(), ...sarim, ...lead1], alanGrup, a.renkler.aki, 0.2, 24);
    return indIc(k, { c: () => c, tepe: () => sy(k, 'tepe', 5), imax, alan, tel, kacak: () => 0.05, bTavan: () => c.Bs, ekHud: () => ({ kacak: '≈ %5, kalkan tutar' }) });
  });
}

// ================================================================ 5. Trafo (EI çekirdek)
const PLAKA = 20; // çizilen sac sayısı (gerçekte yüzlerce, her biri 0,35 mm civarı)
function trafo(t: BilesenTanimi, a: ModelAyar): BilesenModeli {
  return kur(t, a, (k) => {
    const yz = -25, hs = 12, N = F.ORNEK.trafo.N1;
    const c = F.trafoCekirdek();
    const eG: THREE.BufferGeometry[] = [], iG: THREE.BufferGeometry[] = [];
    for (let m = 0; m < PLAKA; m++) {
      const y = -10 + (m + 0.5) * (20 / PLAKA), w = 20 / PLAKA * 0.9;
      eG.push(kutuG(0, y, -20, 60, w, 10), kutuG(0, y, 0, 20, w, 30), kutuG(-25, y, 0, 10, w, 30), kutuG(25, y, 0, 10, w, 30));
      iG.push(kutuG(0, y, 20, 60, w, 10));
    }
    k.ekle('cekirdek-e', birlestir(eG));
    k.ekle('cekirdek-i', birlestir(iG));
    k.ekle('makara', ...[[0, 10.4, 21, 0.6], [0, -10.4, 21, 0.6]].map(([x, y, w, d]) => kutuG(x, y, 0, w, d, 29)), ...[[10.4, 0], [-10.4, 0]].map(([x, y]) => kutuG(x, y, 0, 0.6, 21, 29)));
    const sarimB = dikdortgenSarmal(hs, hs, -13.5, -0.8, 18), sarimS = dikdortgenSarmal(hs, hs, 0.8, 13.5, 12);
    const basUc = (s: V3[], x: number) => telG([s[0], P(x, -17, s[0].z), P(x, -22, yz + 0.3)], 0.32);
    const sonUc = (s: V3[], x: number) => telG([s[s.length - 1], P(x, -17, s[s.length - 1].z), P(x, -22, yz + 0.3)], 0.32);
    k.ekle('birincil', telG(sarimB, 0.33));
    k.ekle('ikincil', telG(sarimS, 0.33));
    k.ekle('uc', basUc(sarimB, -16), sonUc(sarimB, -9), basUc(sarimS, 9), sonUc(sarimS, 16));
    const alanGrup = k.ekle('alan');
    const donguler: Dongu[] = Array.from({ length: 26 }, (_, idx) => {
      const y = -8.6 + ((idx * 7) % 13) * 1.43, sag = idx % 2 === 0, g = sag ? 1 : -1, f = (((idx * 5) % 6) + 0.5) / 6;
      const xc = g * (1.2 + f * 8), xo = g * (21.5 + f * 7), zt = 17.5 + f * 4.5, zb = -zt;
      const pts = kenarlar([P(xc, y, zb), P(xc, y, zt), P(xo, y, zt), P(xo, y, zb)], 7);
      return { p: pts, ic: pts.map(() => true) };
    });
    const alan = new ManyetikAlan({ renkler: a.renkler, grup: alanGrup, k, cizgiYaricap: 0.14, nokta: 0.85 }, donguler);
    const telB = new TelAkimi(k, sarimB, alanGrup, a.renkler.aki, 0.7, 24);
    const telS = new TelAkimi(k, sarimS, alanGrup, a.renkler.aki, 0.7, 24);
    let s = 0, acik = false, hudSay = 0;
    const CEVRIM = 2; // ekranda bir şebeke periyodu (s); gerçekte 20 ms: 100 kat yavaş
    const ayar = (): F.TrafoAyar => ({ c, N1: N, N2: Math.round(sy(k, 'n2', 125)), V1: sy(k, 'v1', 24), f: F.ORNEK.trafo.f, Rload: sy(k, 'yuk', 20), Idc: (sy(k, 'dc', 0) / 100) * c.Isat });
    const hepsi = (p: F.TrafoAyar, n = 200) => {
      let P1 = 0, P2 = 0, bm = 0, imm = 0, i1m = 0, i2m = 0, lam = 0;
      for (let j = 0; j < n; j++) {
        const d = F.trafoDurum(p, (j / n) / p.f);
        P1 += d.v1 * d.i1; P2 += d.v2 * d.i2; bm = Math.max(bm, Math.abs(d.b)); imm = Math.max(imm, Math.abs(d.im)); i1m = Math.max(i1m, Math.abs(d.i1)); i2m = Math.max(i2m, Math.abs(d.i2)); lam = Math.max(lam, Math.abs(d.lam));
      }
      return { P1: P1 / n, P2: P2 / n, bm, imm, i1m, i2m, lam };
    };
    const simdi = () => F.trafoDurum(ayar(), (((s % CEVRIM) + CEVRIM) % CEVRIM) / CEVRIM / F.ORNEK.trafo.f);
    const yerlestir = (dt: number) => {
      const p = ayar(), d = F.trafoDurum(p, (((s % CEVRIM) + CEVRIM) % CEVRIM) / CEVRIM / p.f), ref = hepsi(p, 60);
      // Çizgi parlaklığı |B|/Bs, atımların yönü B'nin işareti (yukarı = +)
      alan.guncelle(Math.abs(d.b), d.b >= 0 ? 1 : -1, 0.03, dt);
      telB.guncelle(d.i1, Math.max(ref.i1m, 1e-9), dt);
      telS.guncelle(-d.i2, Math.max(ref.i2m, 1e-9), dt);
    };
    const ic: Ic = {
      secenek() { yerlestir(0); },
      calistir(ac) { acik = ac; alan.gorunur(ac); if (!ac) { s = 0; alan.guncelle(0, 1, 0, 0); telB.guncelle(0, 1, 0); telS.guncelle(0, 1, 0); } },
      adim(dt, ac) { acik = ac; if (!ac) return; s += dt; yerlestir(dt); },
      hud() {
        const p = ayar(), d = acik ? simdi() : F.trafoDurum(p, 0), h = hepsi(p), yaz = (x: string) => (acik ? x : '—');
        return {
          oran: `${N} : ${p.N2}  (×${F.ondalik(p.N2 / N, 2)})`,
          v1: yaz(birimYaz(d.v1, 'V')), v2: yaz(birimYaz(d.v2, 'V')), i1: yaz(birimYaz(d.i1, 'A')), i2: yaz(birimYaz(d.i2, 'A')),
          phi: yaz(birimYaz(d.phi, 'Wb')), b: yaz(`${F.ondalik(d.b, 2)} Bs`),
          p1: birimYaz(h.P1, 'W'), p2: birimYaz(h.P2, 'W'), bm: PCT(h.bm), im: birimYaz(h.imm, 'A'),
          dsat: birimYaz(F.trafoDoymaGerilimi(p), 'V'),
        };
      },
      egri() {
        const p = ayar(), n = 120, u = (((s % CEVRIM) + CEVRIM) % CEVRIM) / CEVRIM, f = (x: number) => F.trafoDurum(p, x / p.f);
        const nokta = (g: (d: F.TrafoDurum) => number): [number, number][] => Array.from({ length: n + 1 }, (_, j) => [j / n, g(f(j / n))]);
        const gv = (d: F.TrafoDurum) => d.v1 / Math.max(p.V1, 1e-9), gl = (d: F.TrafoDurum) => d.lam / c.lamS;
        const d0 = f(acik ? u : 0);
        return { xAd: 'bir şebeke periyodu', yAd: 'λ / λs (çekirdek akısı)', noktalar: nokta(gl), simdi: [acik ? u : 0, gl(d0)], renk: 'rotasyonel', ek: { yAd: 'v₁ / V₁', noktalar: nokta(gv), simdi: [acik ? u : 0, gv(d0)], renk: 'aki' }, x: [0, 1], y: [-1, 1], xYaz: (v: number) => `${F.ondalik(v * 20, 0)} ms`, yYaz: (v: number) => F.ondalik(v, 1) } as Egri;
      },
    };
    return ic;
  });
}

export const AILE_MODELLERI: Record<string, (t: BilesenTanimi, a: ModelAyar) => BilesenModeli> = {
  'hava-cekirdekli': havaCekirdekli, 'ferrit-cubuk': ferritCubuk, toroid, 'smd-guc': smdGuc, trafo,
};
