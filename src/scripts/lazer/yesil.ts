// SAHNE: Yeşil lazer işaretleyici (v0.16.2 · Araç 3). Diyot 808 nm → Nd:YVO₄ 1064 nm → frekans ikileyici 532 nm.
// Her pompa fotonu bir 1064 fotonu veriyor (varsayım: kuantum verimi sayımda 1); iki 1064 fotonu bir 532 fotonu oluyor.
// Güç hesabı: 1064 gücü = (808/1064) × pompa gücü ≈ 0,76; ikilemeyle enerji korunuyor. Renkler simgesel (808, 1064 görünmez).
import { kabukKur, type SahneKodu } from './kabuk';
import { cizgi, yazi, daire, dikdortgen, rozet, rastgele, kis } from './cizim';
import { kuantumVerimi } from './fizik';
import { trSayi } from './bicim';

interface Foton { x: number; tur: 'p' | 'y' | 'g'; olu: number; }
const S = { ph: [] as Foton[], t: 0, birikim: 0, sayac: { p: 0, y: 0, g: 0 }, esles: 0, rng: rastgele(3) };
const XD = 0.3, XK = 0.68;

function bastan() {
  S.ph = []; S.t = 0; S.birikim = 0; S.sayac = { p: 0, y: 0, g: 0 }; S.esles = 0; S.rng = rastgele(3);
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Foton sayımı', nokta: 'gradyan', satirlar: [{ ad: '808 nm giren', id: 'p' }, { ad: '1064 nm oluşan', id: 'y' }, { ad: '532 nm çıkan', id: 'g', sonuc: true }] },
    { baslik: 'Güç', nokta: 'sonuc', satirlar: [{ ad: 'P(1064) / P(808)', id: 'q', sonuc: true }, { ad: 'P(532) / P(808)', id: 'qg' }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('hiz', 6);
    k.ayarla('eta', 0.8);
    bastan();
  },
  girdi(k) {
    const eta = k.deger('eta');
    const q = kuantumVerimi(808, 1064);
    k.formul(`\\parca{q}{gradyan}{\\dfrac{P_{1064}}{P_{808}}} = \\dfrac{808}{1064} \\approx ${trSayi(q, 3)}, \\qquad 2 \\times h\\nu_{1064} = h\\nu_{532} \\;\\Rightarrow\\; \\parca{qg}{sonuc}{\\dfrac{P_{532}}{P_{808}}} = \\eta \\cdot \\dfrac{808}{1064}`);
    k.hud({ p: S.sayac.p, y: S.sayac.y, g: S.sayac.g, q: trSayi(q, 3), qg: trSayi(eta * q, 3) });
  },
  ilerle(dt, k) {
    S.t += dt;
    k.saatMetin(`t = ${trSayi(S.t, 3)} birim`);
    const hiz = k.deger('hiz'), eta = k.deger('eta');
    S.birikim += hiz * dt;
    while (S.birikim >= 1) { S.birikim -= 1; S.ph.push({ x: 0, tur: 'p', olu: 0 }); S.sayac.p++; }
    for (const f of S.ph) {
      f.x += dt * 0.35;
      if (f.tur === 'p' && f.x > XD) { f.tur = 'y'; S.sayac.y++; }
      if (f.tur === 'y' && f.x > XK && f.olu === 0) {
        if (S.rng() < eta) {
          if (S.esles++ % 2 === 0) f.olu = 1; // çifte katılıp kaybolan
          else { f.tur = 'g'; S.sayac.g++; }
        }
        else f.olu = -1; // çevrilmeden geçen
      }
    }
    S.ph = S.ph.filter((f) => f.x < 1.02 && f.olu !== 1);
    k.hud({ p: S.sayac.p, y: S.sayac.y, g: S.sayac.g, q: trSayi(kuantumVerimi(808, 1064), 3), qg: trSayi(eta * kuantumVerimi(808, 1064), 3) });
  },
  ciz({ x, W, H, C, R }, k) {
    const sol = 40, sag = W - 40, yo = H * 0.5;
    const gx = (u: number) => sol + u * (sag - sol);
    const kutu = (a: number, b: number, ad: string, alt: string, renk: string) => {
      dikdortgen(x, gx(a), yo - 52, gx(b) - gx(a), 104, { dolgu: renk, dolguOpak: 0.13, kenar: renk, yaricap: 10, kenarOpak: 0.8 });
      yazi(x, ad, (gx(a) + gx(b)) / 2, yo - 66, renk, { boyut: 11, hiza: 'center' });
      yazi(x, alt, (gx(a) + gx(b)) / 2, yo + 68, R.soluk, { boyut: 10, hiza: 'center' });
    };
    kutu(0.0, 0.1, 'diyot', '808 nm', C.gradyan);
    kutu(XD - 0.1, XD + 0.1, 'Nd:YVO₄', '1064 nm', C.sonuc);
    kutu(XK - 0.08, XK + 0.12, 'ikileyici kristal', '532 nm', C.secili);
    cizgi(x, sol, yo, sag, yo, R.cizgi, { opak: 0.4, kesikli: true });
    const renk = { p: C.gradyan, y: C.sonuc, g: C.secili };
    S.ph.forEach((f, i) => {
      const yy = yo + ((i * 37) % 23) - 11;
      daire(x, gx(f.x), yy, f.tur === 'g' ? 5.5 : 4, { dolgu: renk[f.tur], dolguOpak: f.olu === -1 ? 0.5 : 0.95 });
    });
    rozet(x, '2 × 1064 nm foton → 1 × 532 nm foton', gx(XK + 0.02), yo + 92, C.secili, R.zemin, { hiza: 'center', boyut: 10 });
  },
  dugme(ad) {
    if (ad === 'bastan') bastan();
  },
  bicim(ad, v) {
    return ad === 'eta' ? `%${trSayi(v * 100, 3)}` : trSayi(v, 3);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
