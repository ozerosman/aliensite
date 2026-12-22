// SAHNE: Aynalar ve eşik (v0.16 · Araç 1). Üç durum: aynasız (tek geçiş), tek ayna (iki geçiş), iki ayna (gidiş-dönüş).
// Işık atımı kovukta gidip gelir; ln şiddet kazançla artar, her yansımada R(1−a) kadar kaybeder, doyum I_sat'ta kenetlenir.
// Altta bir turun kazanç ve kayıp çubukları (ln cinsinden); kazanç ≥ kayıp olunca "LAZER" ışığı yanar.
// Ortam kovuğu tamamen dolduruyor; tek aynada ayna ideal (R = 1) alındı.
import { kabukKur, type SahneKodu } from './kabuk';
import { dikdortgen, daire, isima, dalga, yazi, cizgi, rgba, kis, rozet } from './cizim';
import { C as CIsik, KAZANC_ARALIK, KAZANC_HEDEF, gEsik, gGereken, turKaybi, type Kovuk } from './fizik';
import { trSayi, uzunlukYaz, zamanYaz } from './bicim';

const S = { lnI: -KAZANC_HEDEF, yol: 0, hizli: 0, sayac: 0, bitis: 0 };

function kovuk(k: { deger(a: string): number; kip: string }): Kovuk {
  const iki = k.kip === 'iki';
  return {
    g: k.deger('g'),
    L: k.deger('L'),
    R1: iki ? k.deger('R1') : 1,
    R2: iki ? k.deger('R2') : 1,
    a1: iki ? k.deger('a1') : 0,
    a2: iki ? k.deger('a2') : 0,
    alfa: iki ? k.deger('alfa') : 0,
  };
}


/** Bir turdaki kazanç ve kayıp (ln). aynasız: g·L / 12; tek: g·2L / 12; iki: (g−α)2L / ln(1/R…). */
function kazancKayip(kv: Kovuk, kip: string) {
  if (kip === 'aynasiz') return { kazanc: kv.g * kv.L, kayip: KAZANC_HEDEF, ad: 'bir geçiş' };
  if (kip === 'tek') return { kazanc: kv.g * 2 * kv.L, kayip: KAZANC_HEDEF, ad: 'gidiş-dönüş' };
  return { kazanc: (kv.g - kv.alfa) * 2 * kv.L, kayip: Math.log(turKaybi(kv)), ad: 'bir tur' };
}

function bastan() {
  S.lnI = -KAZANC_HEDEF;
  S.yol = 0;
  S.sayac = 0;
  S.bitis = 0;
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Eşik', nokta: 'sonuc', satirlar: [{ ad: 'g_eşik', id: 'gth', sonuc: true }, { ad: 'g (şimdi)', id: 'g' }, { ad: 'g / g_eşik', id: 'oran' }] },
    { baslik: 'Bir tur', nokta: 'secili', satirlar: [{ ad: 'ln kazanç', id: 'kz' }, { ad: 'ln kayıp', id: 'ky' }] },
    { baslik: 'Kovuk', nokta: 'gradyan', satirlar: [{ ad: 'geçiş sayısı', id: 'gec' }, { ad: 'şiddet I/I_sat', id: 'ii', sonuc: true }] },
  ],
  dongu: (k) => (2 * k.deger('L') * k.on.n * 14) / CIsik,
  onAyar(k, neden) {
    const o = k.on;
    // varsayılan: ortamın uzunluğu ön ayardan; g, eşiğin (iki ayna: 5 katı, yoksa 1,5 katı) üstünde, ışığın birkaç yüz turda gelişmesi için
    k.ayarla('L', o.amp.L);
    k.ayarla('R1', 0.99);
    k.ayarla('R2', 0.95);
    k.ayarla('a1', 0.005);
    k.ayarla('a2', 0.005);
    k.ayarla('alfa', 0);
    const kv = kovuk({ deger: (a) => (a === 'g' ? 1 : k.deger(a)), kip: k.kip });
    const gG = k.kip === 'iki' ? gEsik({ ...kv }) : gGereken(k.kip as 'aynasiz' | 'tek', kv);
    k.ayarla('g', gG * (k.kip === 'iki' ? 5 : 1.5));
    bastan();
  },
  girdi(k) {
    const kv = kovuk(k);
    const { kazanc, kayip } = kazancKayip(kv, k.kip);
    const gth = k.kip === 'iki' ? gEsik(kv) : gGereken(k.kip as 'aynasiz' | 'tek', kv);
    const T = {
      aynasiz: `\\parca{gl}{sonuc}{g\\,L} \\;\\gtrsim\\; \\parca{h}{kisit}{12 \\pm 5}`,
      tek: `\\parca{gl}{sonuc}{g\\,(2L)} \\;\\gtrsim\\; \\parca{h}{kisit}{12 \\pm 5}`,
      iki: `\\parca{r}{kisit}{R_1 R_2 (1-a_1)(1-a_2)}\\,e^{(\\parca{g}{sonuc}{g}-\\alpha)\\,2L} \\;\\ge\\; 1 \\;\\Longleftrightarrow\\; \\parca{g}{sonuc}{g} \\ge \\parca{gth}{sonuc}{g_{th}} = \\dfrac{1}{2L}\\ln\\dfrac{1}{R_1R_2(1-a_1)(1-a_2)} + \\alpha`,
    } as Record<string, string>;
    k.formul(T[k.kip]);
    k.hud({
      gth: `${trSayi(gth, 3)} m⁻¹`,
      g: `${trSayi(kv.g, 3)} m⁻¹`,
      oran: `${trSayi(kv.g / gth, 3)}×`,
      kz: trSayi(kazanc, 3),
      ky: trSayi(kayip, 3),
      gec: k.kip === 'iki' ? String(S.sayac) : k.kip === 'tek' ? '2' : '1',
      ii: trSayi(Math.exp(S.lnI), 2),
    });
    bastan();
  },
  ilerle(dt, k) {
    const kv = kovuk(k);
    const dts = dt * (S.hizli > 0 ? 40 : 1);
    if (S.hizli > 0) S.hizli = Math.max(0, S.hizli - dt * 0.08);
    const bitir = k.kip === 'iki' ? Infinity : k.kip === 'tek' ? 2 : 1;
    const gez = (CIsik / k.on.n) * dts; // atımın bu adımdaki yolu (m)
    let kalan = gez;
    const net = kv.g - kv.alfa;
    while (kalan > 1e-12) {
      const gecen = Math.floor(S.yol / kv.L + 1e-9);
      const siradaki = (gecen + 1) * kv.L;
      const adim = Math.min(kalan, siradaki - S.yol);
      S.yol += adim;
      kalan -= adim;
      S.lnI = Math.min(0, S.lnI + net * adim);
      if (S.yol + 1e-9 >= siradaki) {
        // ayna ucuna geldi: iki ayna iken yansıma kaybı
        const gecis = Math.round(siradaki / kv.L);
        if (k.kip === 'iki') {
          const R = gecis % 2 ? kv.R2 : kv.R1;
          const a = gecis % 2 ? kv.a2 : kv.a1;
          S.lnI = Math.min(0, S.lnI + Math.log(R * (1 - a)));
        }
        S.sayac = gecis;
        if (gecis >= bitir) {
          S.bitis += 1;
          S.yol = 0;
          if (k.kip !== 'iki') S.lnI = -KAZANC_HEDEF;
          S.sayac = 0;
        }
      }
    }
    k.saat((S.yol * k.on.n) / CIsik + (S.sayac * kv.L * k.on.n) / CIsik);
    k.hud({ gec: k.kip === 'iki' ? String(S.sayac) : k.kip === 'tek' ? '2' : '1', ii: trSayi(Math.exp(S.lnI), 2) });
  },
  ciz({ x, W, H, C, R }, k) {
    const kv = kovuk(k);
    const { kazanc, kayip, ad } = kazancKayip(kv, k.kip);
    const lazer = kazanc >= kayip;
    const vur = k.vurgu;
    const bx = 70;
    const bw = W - bx - 120;
    const ky = 56;
    const kh = H * 0.24;
    // kovuk: ortam + aynalar
    dikdortgen(x, bx, ky, bw, kh, { dolgu: C.kisit, dolguOpak: 0.1, kenar: R.cizgi });
    yazi(x, 'KOVUK', bx + 6, ky - 14, R.soluk, { boyut: 10 });
    const ayna = (px: number, ideal: boolean, R_: number, var_: boolean) => {
      dikdortgen(x, px - 3, ky - 8, 6, kh + 16, { dolgu: var_ ? R.metin : R.cizgi, dolguOpak: var_ ? 0.25 + 0.7 * R_ : 0.2, kenar: var_ ? R.metin : R.cizgi, yaricap: 2, kalin: 1 });
    };
    ayna(bx, true, kv.R1, k.kip !== 'aynasiz' ? true : false);
    ayna(bx + bw, true, kv.R2, k.kip === 'iki' || k.kip === 'tek');
    if (k.kip === 'aynasiz') yazi(x, 'aynasız: çıkışta doğrudan ışık', bx + bw / 2, ky + kh + 16, R.soluk, { boyut: 10, hiza: 'center' });
    // atım: S.yol/L → konum (üçgen dalga)
    const gec = S.yol / kv.L;
    const faz = gec % 2;
    const u = faz <= 1 ? faz : 2 - faz;
    const yon = faz <= 1 ? 1 : -1;
    const par = kis(1 + S.lnI / KAZANC_HEDEF, 0.1, 1);
    const px = bx + u * bw;
    const py = ky + kh / 2;
    isima(x, px, py, 8 + 40 * par, C.secili, 0.15 + 0.5 * par);
    dalga(x, px, py, 24, 3 + 12 * par, C.secili, { faz: S.yol * 7, kalin: 1.6 + par, yon });
    // çıkış ışını (lazer)
    const cikis = k.kip === 'iki' ? S.lnI >= -0.3 : S.lnI > -3 && S.sayac === 0 && false;
    if (k.kip === 'iki') {
      const p = Math.exp(S.lnI);
      cizgi(x, bx + bw + 4, py, bx + bw + 100, py, C.secili, { kalin: 1 + 4 * p, opak: kis(p * (1 - kv.R2) * 8, 0.04, 1) });
    }
    // çubuklar
    const cy = ky + kh + 54;
    const cw = bw;
    const en = Math.max(kazanc, kayip, k.kip === 'iki' ? 0 : KAZANC_ARALIK[1]) * 1.08 || 1;
    const bar = (yy: number, deger: number, renk: string, etiket: string, vurgulu: boolean) => {
      dikdortgen(x, bx, yy, cw, 20, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.6 });
      dikdortgen(x, bx, yy, Math.max(4, (kis(deger, 0, en) / en) * cw), 20, { dolgu: renk, dolguOpak: vurgulu ? 0.95 : 0.7, yaricap: 6 });
      yazi(x, etiket, bx - 8, yy + 10, renk, { boyut: 10, hiza: 'right' });
      yazi(x, trSayi(deger, 3), bx + Math.min(cw - 36, (kis(deger, 0, en) / en) * cw + 8), yy + 10, R.metin, { boyut: 10 });
    };
    bar(cy, kazanc, C.sonuc, 'kazanç', vur === 'gl' || vur === 'g');
    bar(cy + 30, kayip, C.kisit, 'kayıp', vur === 'r' || vur === 'h');
    if (k.kip !== 'iki') {
      const lo = (KAZANC_ARALIK[0] / en) * cw;
      const hi = (KAZANC_ARALIK[1] / en) * cw;
      x.fillStyle = rgba(C.kisit, 0.18);
      x.fillRect(bx + lo, cy + 30 - 3, hi - lo, 26);
      yazi(x, '7 … 17', bx + (lo + hi) / 2, cy + 66, C.kisit, { boyut: 10, hiza: 'center' });
    }
    yazi(x, `ln cinsinden, ${ad}`, bx, cy - 14, R.soluk, { boyut: 10 });
    // LAZER ışığı
    const lx = W - 62;
    const ly = cy + 25;
    if (lazer) isima(x, lx, ly, 44, C.sonuc, 0.35);
    daire(x, lx, ly, 15, { dolgu: lazer ? C.sonuc : R.zemin, kenar: lazer ? C.sonuc : R.cizgi, kalin: 2 });
    yazi(x, 'LAZER', lx, ly + 32, lazer ? C.sonuc : R.soluk, { boyut: 11, hiza: 'center' });
    yazi(x, lazer ? 'kazanç ≥ kayıp' : 'kazanç < kayıp', lx, ly + 47, R.soluk, { boyut: 9, hiza: 'center' });
    rozet(x, `g = ${trSayi(kv.g, 3)} m⁻¹ · L = ${uzunlukYaz(kv.L)}`, W - 8, 16, C.sonuc, R.zemin, { hiza: 'right' });
  },
  dugme(ad, k) {
    if (ad === 'bastan') bastan();
    if (ad === 'hizli') S.hizli = 1;
  },
  bicim(ad, v) {
    if (ad === 'g') return `${trSayi(v, 3)} m⁻¹`;
    if (ad === 'L') return uzunlukYaz(v);
    if (ad === 'alfa') return `${trSayi(v, 2)} m⁻¹`;
    return `%${trSayi(v * 100, 3)}`.replace(/^%(.*)$/, ad.startsWith('a') ? `%$1` : `%$1`);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
