// Damla damla asit ve baz sahnesi:
// - Titrasyon ve Bilinmeyen kiplerinde üç tuvalli düzen: (1) büret ve kap, (2) pH-hacim eğrisi, (3) tür payları çubuğu
// - "Tampon mu su mu?" kipinde iki kap yan yana: ikisine de aynı 1 M NaOH damlası düşer.
import { ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  ASITLER,
  GOSTERGELER,
  gosterge,
  paylar,
  tamponGucu,
  titrasyonPh,
  type AsitId,
  type GostergeId,
  type RgbRenk,
} from './asit-baz';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const DAMLA_ML = 0.05;
const AKIS_ML_SN = 5.5; // "Akıt" basılıyken saniyede akan mL (ekrandan bağımsız)
const V_ASIT = 25; // mL
const C_BAZ = 0.1; // M NaOH
const IZ_MAKS = 600;
const EGRI_N = 200;
const KESIKLI = [5, 4];
const DUZ: number[] = [];

type ModId = 'titrasyon' | 'tampon' | 'bilinmeyen';

interface BilinmeyenSoru {
  asit: AsitId;
  derisim: number;
}

const BILINMEYEN_HAVUZ: readonly BilinmeyenSoru[] = [
  { asit: 'hcl', derisim: 0.084 },
  { asit: 'asetik', derisim: 0.116 },
  { asit: 'hcl', derisim: 0.132 },
  { asit: 'asetik', derisim: 0.072 },
  { asit: 'hcl', derisim: 0.096 },
];

const TUR_RENK = ['#66d9ef', '#ffd08a', '#a78bfa', '#7cf5b6'];

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger.replace(',', '.'));
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

function rgbaStr(c: RgbRenk, tabanAlfa?: number): string {
  const a = tabanAlfa !== undefined ? tabanAlfa : c.a;
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${a.toFixed(3)})`;
}

export function kur(kok: HTMLElement): void {
  const kapTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="kap"]')!;
  const kCtx = kapTuval.getContext('2d')!;
  const egriTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="egri"]')!;
  const eCtx = egriTuval.getContext('2d')!;
  const payTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="pay"]')!;
  const pCtx = payTuval.getContext('2d')!;
  const tamponTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="tampon"]')!;
  const tCtx = tamponTuval.getContext('2d')!;

  const ucTuvalAlan = kok.querySelector<HTMLElement>('[data-alan="uc"]')!;
  const tamponAlan = kok.querySelector<HTMLElement>('[data-alan="tampon"]')!;
  const titrasyonDenetim = kok.querySelector<HTMLElement>('[data-denetim="titrasyon"]')!;
  const tamponDenetim = kok.querySelector<HTMLElement>('[data-denetim="tampon"]')!;
  const bilinmeyenPanel = kok.querySelector<HTMLElement>('[data-bilinmeyen-panel]')!;

  const modBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-mod]')];
  const asitBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-asit]')];
  const gostergeSec = kok.querySelector<HTMLSelectElement>('[data-g="gosterge"]')!;

  const damlaBtn = kok.querySelector<HTMLButtonElement>('[data-is="damla"]')!;
  const akitBtn = kok.querySelector<HTMLButtonElement>('[data-is="akit"]')!;
  const tamEgriBtn = kok.querySelector<HTMLButtonElement>('[data-is="tam-egri"]')!;
  const sifirlaBtn = kok.querySelector<HTMLButtonElement>('[data-is="sifirla"]')!;
  const hacimGirdi = kok.querySelector<HTMLInputElement>('[data-g="hacim"]')!;
  const hacimCikti = kok.querySelector<HTMLOutputElement>('[data-o="hacim"]')!;

  const tDamla01Btn = kok.querySelector<HTMLButtonElement>('[data-is="t-01"]')!;
  const tDamla1Btn = kok.querySelector<HTMLButtonElement>('[data-is="t-1"]')!;
  const tSifirlaBtn = kok.querySelector<HTMLButtonElement>('[data-is="t-sifirla"]')!;

  const tahminGirdi = kok.querySelector<HTMLInputElement>('[data-tahmin="c"]')!;
  const kontrolBtn = kok.querySelector<HTMLButtonElement>('[data-is="kontrol"]')!;
  const cevapBtn = kok.querySelector<HTMLButtonElement>('[data-is="cevap"]')!;
  const yeniSoruBtn = kok.querySelector<HTMLButtonElement>('[data-is="yeni-soru"]')!;
  const bilinmeyenSonuc = kok.querySelector<HTMLElement>('[data-bilinmeyen-sonuc]')!;

  let palet: Renkler = renkler(kok);
  let mod: ModId = 'titrasyon';
  let asitId: AsitId = 'asetik';
  let gostergeId: GostergeId = 'fenolftalein';
  let cAsit = 0.1;
  let vBaz = 0;
  let tamEgriAcik = false;

  // Bilinmeyen modu durumu
  let bilIndeks = 0;
  let bilSoru: BilinmeyenSoru = BILINMEYEN_HAVUZ[0];
  let bilAciklandi = false;

  // "Tampon mu su mu?" durumu: 100 mL 0,1 M asetik + 0,1 M asetat vs 100 mL saf su, 1 M NaOH
  let tamponEklenenMl = 0;

  // Düşen damla görseli (0..1 arası ilerleme; 0 = yok)
  let damlaIlerleme = 0;
  let akitiliyor = false;

  // Önceden ayrılmış iz tamponu (damlattıkça çizilen pH–V noktaları)
  const izV = new Float32Array(IZ_MAKS);
  const izPh = new Float32Array(IZ_MAKS);
  let izSayi = 0;

  // Tam eğri tamponu (önceden ayrılmış)
  const tamV = new Float32Array(EGRI_N + 1);
  const tamPh = new Float32Array(EGRI_N + 1);

  const egriEksen = new Eksen({ x: [0, 50], y: [0, 14], bosluk: [26, 14, 30, 44] });

  function aktifAsit() {
    return ASITLER[mod === 'bilinmeyen' ? bilSoru.asit : asitId];
  }
  function aktifCAsit(): number {
    return mod === 'bilinmeyen' ? bilSoru.derisim : cAsit;
  }
  function maksHacim(): number {
    return mod === 'bilinmeyen' ? 50 : aktifAsit().maksHacim;
  }
  function anlikPh(v = vBaz): number {
    return titrasyonPh(V_ASIT, aktifCAsit(), aktifAsit().K, v, C_BAZ);
  }

  function tamEgriHesapla() {
    const maks = maksHacim();
    egriEksen.x = [0, maks];
    for (let i = 0; i <= EGRI_N; i++) {
      const v = (maks * i) / EGRI_N;
      tamV[i] = v;
      tamPh[i] = anlikPh(v);
    }
  }

  function izSifirla() {
    izSayi = 0;
    izEkle(0, anlikPh(0));
  }

  function izEkle(v: number, ph: number) {
    // Sıralı/yakın noktaları birleştirerek ekle
    if (izSayi > 0 && Math.abs(izV[izSayi - 1] - v) < 0.02) {
      izV[izSayi - 1] = v;
      izPh[izSayi - 1] = ph;
      return;
    }
    if (izSayi < IZ_MAKS) {
      izV[izSayi] = v;
      izPh[izSayi] = ph;
      izSayi++;
    } else {
      izV.copyWithin(0, 1);
      izPh.copyWithin(0, 1);
      izV[IZ_MAKS - 1] = v;
      izPh[IZ_MAKS - 1] = ph;
    }
  }

  function hacimAyarla(yeniV: number, izKaydet = true) {
    const maks = maksHacim();
    const eskiV = vBaz;
    vBaz = Math.max(0, Math.min(maks, Math.round(yeniV * 20) / 20));
    hacimGirdi.max = String(maks);
    hacimGirdi.value = vBaz.toFixed(2);
    hacimCikti.textContent = `${trSayi(vBaz, 2)} mL`;

    if (izKaydet) {
      const fark = vBaz - eskiV;
      if (fark < 0) {
        // Hacim geri alınınca eski izi de geri sar ki eğrinin üstünden çapraz çizgi geçmesin
        while (izSayi > 1 && izV[izSayi - 1] > vBaz + 1e-6) izSayi--;
        izEkle(vBaz, anlikPh(vBaz));
      } else if (fark > 0.25) {
        const adimlar = Math.min(24, Math.ceil(fark / 0.25));
        for (let i = 1; i <= adimlar; i++) {
          const vi = eskiV + (fark * i) / adimlar;
          izEkle(vi, anlikPh(vi));
        }
      } else {
        izEkle(vBaz, anlikPh(vBaz));
      }
    }
    hepsiniCiz();
  }

  // ================================================================ ÇİZİMLER
  function kapCiz() {
    const [w, h] = tuvalHazirla(kapTuval, kCtx);
    if (w < 80 || h < 100) return;

    const ph = anlikPh();
    const gost = GOSTERGELER[gostergeId];
    const renk = gosterge(ph, gost.pK, gost.asitRengi, gost.bazRengi);
    const maks = maksHacim();

    kCtx.save();
    kCtx.font = YAZI;
    const cx = w * 0.5;

    // 1) Büret (üstte dar cam tüp)
    const burGen = Math.min(26, w * 0.14);
    const burUst = 28;
    const burAlt = h * 0.44;
    const kalanOran = Math.max(0.06, 1 - vBaz / maks);
    const siviUst = burAlt - (burAlt - burUst - 6) * kalanOran;

    kCtx.fillStyle = 'rgba(180, 215, 250, 0.26)';
    kCtx.fillRect(cx - burGen * 0.5 + 2, siviUst, burGen - 4, burAlt - siviUst);
    kCtx.strokeStyle = palet.soluk;
    kCtx.lineWidth = 1.6;
    kCtx.strokeRect(cx - burGen * 0.5, burUst, burGen, burAlt - burUst);

    // Musluk ucu
    const ucY = burAlt + 16;
    kCtx.beginPath();
    kCtx.moveTo(cx - 4, burAlt);
    kCtx.lineTo(cx - 2, ucY);
    kCtx.lineTo(cx + 2, ucY);
    kCtx.lineTo(cx + 4, burAlt);
    kCtx.stroke();
    // Musluk kolu (akarken yatay yerine dikey açılır)
    kCtx.strokeStyle = akitiliyor ? palet.vurgu : palet.soluk;
    kCtx.lineWidth = 3;
    kCtx.beginPath();
    if (akitiliyor) {
      kCtx.moveTo(cx + 8, burAlt + 2);
      kCtx.lineTo(cx + 8, burAlt + 14);
    } else {
      kCtx.moveTo(cx + 2, burAlt + 8);
      kCtx.lineTo(cx + 15, burAlt + 8);
    }
    kCtx.stroke();

    // 2) Kap (altta beher/erlen)
    const kapGen = Math.min(120, w * 0.62);
    const kapUst = h * 0.58;
    const kapAlt = h - 30;
    const kapYuk = kapAlt - kapUst;
    const doluluk = Math.min(0.88, 0.34 + 0.5 * (vBaz / maks));
    const kapSiviUst = kapAlt - kapYuk * doluluk;

    // Sıvı dolumu (gösterge rengi)
    kCtx.fillStyle = rgbaStr(renk);
    kCtx.fillRect(cx - kapGen * 0.5 + 2, kapSiviUst, kapGen - 4, kapAlt - kapSiviUst - 2);
    // Üst yüzey çizgisi
    kCtx.strokeStyle = rgbaStr(renk, Math.min(1, renk.a + 0.25));
    kCtx.lineWidth = 2;
    kCtx.beginPath();
    kCtx.moveTo(cx - kapGen * 0.5 + 2, kapSiviUst);
    kCtx.lineTo(cx + kapGen * 0.5 - 2, kapSiviUst);
    kCtx.stroke();

    // Cam kap çerçevesi
    kCtx.strokeStyle = palet.metin;
    kCtx.lineWidth = 1.8;
    kCtx.beginPath();
    kCtx.moveTo(cx - kapGen * 0.5 - 4, kapUst);
    kCtx.lineTo(cx - kapGen * 0.5, kapUst + 6);
    kCtx.lineTo(cx - kapGen * 0.5, kapAlt);
    kCtx.lineTo(cx + kapGen * 0.5, kapAlt);
    kCtx.lineTo(cx + kapGen * 0.5, kapUst + 6);
    kCtx.lineTo(cx + kapGen * 0.5 + 4, kapUst);
    kCtx.stroke();

    // 3) Düşen damla
    if (damlaIlerleme > 0) {
      const dy = ucY + (kapSiviUst - ucY) * damlaIlerleme;
      kCtx.fillStyle = palet.vurgu || '#66d9ef';
      kCtx.beginPath();
      kCtx.arc(cx, dy, 3.6, 0, Math.PI * 2);
      kCtx.fill();
    }

    // Üst ve alt bilgi (14 px)
    kCtx.fillStyle = palet.metin;
    kCtx.textAlign = 'center';
    kCtx.textBaseline = 'top';
    kCtx.fillText(`pH = ${trSayi(ph, 2)}`, cx, 6);

    kCtx.fillStyle = palet.soluk;
    kCtx.textBaseline = 'bottom';
    kCtx.fillText(`${gost.ad}`, cx, h - 6);
    kCtx.restore();
  }

  const Y_ISARET_PH = [0, 2, 4, 7, 10, 12, 14];

  function egriCiz() {
    const [w, h] = tuvalHazirla(egriTuval, eCtx);
    if (w < 100 || h < 100) return;
    const maks = maksHacim();
    egriEksen.x = [0, maks];
    egriEksen.boyut(w, h);

    eCtx.save();
    eCtx.font = YAZI;
    eCtx.lineWidth = 1;

    // Gösterge dönüşüm bandı (pK ± 1)
    const gost = GOSTERGELER[gostergeId];
    const yBantUst = egriEksen.py(Math.min(14, gost.pK + 1));
    const yBantAlt = egriEksen.py(Math.max(0, gost.pK - 1));
    eCtx.fillStyle = rgbaStr(gost.bazRengi, 0.16);
    eCtx.fillRect(egriEksen.sol, yBantUst, egriEksen.sag - egriEksen.sol, yBantAlt - yBantUst);

    // X ekseni işaretleri
    const xAdim = maks > 60 ? 20 : 10;
    for (let v = 0; v <= maks + 1e-6; v += xAdim) {
      const px = Math.round(egriEksen.px(v)) + 0.5;
      eCtx.strokeStyle = palet.cizgi;
      eCtx.globalAlpha = 0.4;
      eCtx.beginPath();
      eCtx.moveTo(px, egriEksen.ust);
      eCtx.lineTo(px, egriEksen.alt);
      eCtx.stroke();
      eCtx.globalAlpha = 1;
      eCtx.fillStyle = palet.soluk;
      eCtx.textAlign = v === 0 ? 'left' : v >= maks - 1e-6 ? 'right' : 'center';
      eCtx.textBaseline = 'top';
      eCtx.fillText(String(v), px, egriEksen.alt + 6);
    }
    for (let i = 0; i < Y_ISARET_PH.length; i++) {
      const v = Y_ISARET_PH[i];
      const py = Math.round(egriEksen.py(v)) + 0.5;
      eCtx.strokeStyle = v === 7 ? palet.soluk : palet.cizgi;
      eCtx.globalAlpha = v === 7 ? 0.65 : 0.4;
      eCtx.beginPath();
      eCtx.moveTo(egriEksen.sol, py);
      eCtx.lineTo(egriEksen.sag, py);
      eCtx.stroke();
      eCtx.globalAlpha = 1;
      eCtx.fillStyle = palet.soluk;
      eCtx.textAlign = 'right';
      eCtx.textBaseline = 'middle';
      eCtx.fillText(String(v), egriEksen.sol - 6, py);
    }

    eCtx.strokeStyle = palet.soluk;
    eCtx.beginPath();
    eCtx.moveTo(egriEksen.sol, Math.round(egriEksen.alt) + 0.5);
    eCtx.lineTo(egriEksen.sag, Math.round(egriEksen.alt) + 0.5);
    eCtx.moveTo(Math.round(egriEksen.sol) + 0.5, egriEksen.ust);
    eCtx.lineTo(Math.round(egriEksen.sol) + 0.5, egriEksen.alt);
    eCtx.stroke();

    // Gizli tam eğri (açıldıysa)
    const tamGoster = tamEgriAcik && (mod !== 'bilinmeyen' || bilAciklandi);
    if (tamGoster) {
      eCtx.strokeStyle = palet.soluk;
      eCtx.lineWidth = 1.6;
      eCtx.setLineDash(KESIKLI);
      eCtx.beginPath();
      for (let i = 0; i <= EGRI_N; i++) {
        const px = egriEksen.px(tamV[i]);
        const py = egriEksen.py(tamPh[i]);
        if (i === 0) eCtx.moveTo(px, py);
        else eCtx.lineTo(px, py);
      }
      eCtx.stroke();
      eCtx.setLineDash(DUZ);
    }

    // Damlattıkça çizilen iz
    if (izSayi > 1) {
      eCtx.strokeStyle = palet.vurgu || '#66d9ef';
      eCtx.lineWidth = 2.4;
      eCtx.beginPath();
      for (let i = 0; i < izSayi; i++) {
        const px = egriEksen.px(izV[i]);
        const py = egriEksen.py(izPh[i]);
        if (i === 0) eCtx.moveTo(px, py);
        else eCtx.lineTo(px, py);
      }
      eCtx.stroke();
    }

    // Anlık nokta
    const ph = anlikPh();
    egriEksen.nokta(eCtx, vBaz, ph, palet.sicak || '#ffb86c', 4.8);

    eCtx.fillStyle = palet.metin;
    eCtx.textAlign = 'left';
    eCtx.textBaseline = 'top';
    eCtx.fillText('pH', egriEksen.sol + 4, 4);
    if (egriEksen.sag - egriEksen.sol >= 140) {
      eCtx.textAlign = 'right';
      eCtx.fillStyle = palet.soluk;
      eCtx.fillText('NaOH (mL)', egriEksen.sag, 4);
    }
    eCtx.restore();
  }

  function payCiz() {
    const [w, h] = tuvalHazirla(payTuval, pCtx);
    if (w < 80 || h < 100) return;

    const ph = anlikPh();
    const asit = aktifAsit();
    const oranlar = paylar(ph, asit.K);
    const vTop = V_ASIT + vBaz;
    const cA = (aktifCAsit() * V_ASIT) / vTop;
    const beta = tamponGucu(cA, asit.K, ph);

    pCtx.save();
    pCtx.font = YAZI;
    pCtx.fillStyle = palet.metin;
    pCtx.textAlign = 'left';
    pCtx.textBaseline = 'top';
    pCtx.fillText('Tür payları', 10, 6);

    const ust = 32;
    const alt = h - 54;
    const alanYuk = Math.max(40, alt - ust);
    const n = oranlar.length;
    const sol = 12;
    const sag = w - 12;
    const adim = (sag - sol) / n;
    const barGen = Math.min(44, adim * 0.62);

    for (let i = 0; i < n; i++) {
      const fr = oranlar[i];
      const cx = sol + (i + 0.5) * adim;
      const barYuk = fr * (alanYuk - 20);
      const y = alt - barYuk;

      pCtx.fillStyle = TUR_RENK[i % TUR_RENK.length];
      pCtx.fillRect(cx - barGen * 0.5, y, barGen, barYuk);

      pCtx.fillStyle = palet.metin;
      pCtx.textAlign = 'center';
      pCtx.textBaseline = 'bottom';
      pCtx.fillText(`%${Math.round(fr * 100)}`, cx, y - 3);

      pCtx.fillStyle = palet.soluk;
      pCtx.textBaseline = 'top';
      pCtx.fillText(asit.turler[i] ?? `Tür ${i}`, cx, alt + 5);
    }

    // Alt kısımda tampon gücü β = dC_b / dpH
    pCtx.fillStyle = palet.soluk;
    pCtx.textAlign = 'left';
    pCtx.textBaseline = 'bottom';
    const betaMetin = w >= 240 ? `Tampon gücü: ${trSayi(beta * 1000, 1)} mM/pH` : `β: ${trSayi(beta * 1000, 1)} mM/pH`;
    pCtx.fillText(betaMetin, 10, h - 6);
    pCtx.restore();
  }

  function tamponCiz() {
    const [w, h] = tuvalHazirla(tamponTuval, tCtx);
    if (w < 120 || h < 120) return;

    const phTampon = titrasyonPh(100, 0.2, ASITLER.asetik.K, tamponEklenenMl, 1.0, 0.1);
    const phSu = titrasyonPh(100, 0, [], tamponEklenenMl, 1.0, 0);
    const gost = GOSTERGELER[gostergeId];
    const rTampon = gosterge(phTampon, gost.pK, gost.asitRengi, gost.bazRengi);
    const rSu = gosterge(phSu, gost.pK, gost.asitRengi, gost.bazRengi);

    tCtx.save();
    tCtx.font = YAZI;

    const cizKap = (cx: number, baslik: string, altYazi: string, ph: number, renk: RgbRenk) => {
      const kapGen = Math.min(130, w * 0.24);
      const kapUst = 66;
      const kapAlt = h - 56;
      const kapYuk = kapAlt - kapUst;
      const siviUst = kapAlt - kapYuk * 0.65;

      tCtx.fillStyle = rgbaStr(renk);
      tCtx.fillRect(cx - kapGen * 0.5 + 2, siviUst, kapGen - 4, kapAlt - siviUst - 2);
      tCtx.strokeStyle = palet.metin;
      tCtx.lineWidth = 1.8;
      tCtx.beginPath();
      tCtx.moveTo(cx - kapGen * 0.5 - 4, kapUst);
      tCtx.lineTo(cx - kapGen * 0.5, kapUst + 6);
      tCtx.lineTo(cx - kapGen * 0.5, kapAlt);
      tCtx.lineTo(cx + kapGen * 0.5, kapAlt);
      tCtx.lineTo(cx + kapGen * 0.5, kapUst + 6);
      tCtx.lineTo(cx + kapGen * 0.5 + 4, kapUst);
      tCtx.stroke();

      // Düşen damla varsa iki kaba da aynı anda düşer
      if (damlaIlerleme > 0) {
        const dy = 44 + (siviUst - 44) * damlaIlerleme;
        tCtx.fillStyle = palet.vurgu || '#66d9ef';
        tCtx.beginPath();
        tCtx.arc(cx, dy, 4, 0, Math.PI * 2);
        tCtx.fill();
      }

      // Yanına dikey pH ölçeği çubuğu
      const barX = cx + kapGen * 0.5 + 14;
      const barYuk = kapYuk;
      const dol = Math.max(0, Math.min(1, ph / 14));
      tCtx.strokeStyle = palet.cizgi;
      tCtx.lineWidth = 1;
      tCtx.strokeRect(barX, kapUst, 10, barYuk);
      tCtx.fillStyle = ph > 8 ? '#ec4899' : ph < 6 ? '#f59e0b' : '#38bdf8';
      tCtx.fillRect(barX + 1, kapAlt - dol * barYuk, 8, dol * barYuk);

      tCtx.fillStyle = palet.metin;
      tCtx.textAlign = 'center';
      tCtx.textBaseline = 'top';
      tCtx.fillText(baslik, cx, 32);
      tCtx.fillText(`pH = ${trSayi(ph, 3)}`, cx, kapAlt + 8);
      if (altYazi) {
        tCtx.fillStyle = palet.soluk;
        tCtx.fillText(altYazi, cx, kapAlt + 28);
      }
    };

    // Üst ortada ortak eklenen baz miktarı
    tCtx.fillStyle = palet.soluk;
    tCtx.textAlign = 'center';
    tCtx.textBaseline = 'top';
    tCtx.fillText(`İki kaba da eklenen: ${trSayi(tamponEklenenMl, 1)} mL (1 M NaOH)`, w * 0.5, 6);

    cizKap(w * 0.27, 'Tampon (100 mL)', w >= 420 ? '0,1 M HA + 0,1 M A⁻' : 'HA + A⁻', phTampon, rTampon);
    cizKap(w * 0.72, 'Saf su (100 mL)', w >= 420 ? 'tampon yok' : '', phSu, rSu);
    tCtx.restore();
  }

  function hepsiniCiz() {
    if (mod === 'tampon') {
      tamponCiz();
    } else {
      kapCiz();
      egriCiz();
      payCiz();
    }
  }

  // ================================================================ DÖNGÜ (akıtma ve damla)
  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (gecen) => {
      if (document.documentElement.dataset.anim === 'kapali') {
        akitiliyor = false;
        damlaIlerleme = 0;
        akitBtn.setAttribute('aria-pressed', 'false');
        dongu.durdur();
        hepsiniCiz();
        return;
      }
      let devam = false;
      if (akitiliyor && mod !== 'tampon') {
        const sonraki = vBaz + gecen * AKIS_ML_SN;
        damlaIlerleme = (damlaIlerleme + gecen * 5) % 1;
        if (sonraki >= maksHacim()) {
          akitiliyor = false;
          akitBtn.setAttribute('aria-pressed', 'false');
          damlaIlerleme = 0;
          hacimAyarla(maksHacim(), true);
        } else {
          hacimAyarla(sonraki, true);
          devam = true;
        }
      } else if (damlaIlerleme > 0) {
        damlaIlerleme += gecen * 4.5;
        if (damlaIlerleme >= 1) {
          damlaIlerleme = 0;
        } else {
          devam = true;
        }
        hepsiniCiz();
      }
      if (!devam) dongu.durdur();
    },
  });

  function damlaAnimasyonuBaslat() {
    if (document.documentElement.dataset.anim === 'kapali') return;
    damlaIlerleme = 0.05;
    dongu.baslat();
  }

  // ================================================================ KİP VE ETKİLEŞİM
  function yeniBilinmeyenBaslat() {
    bilSoru = BILINMEYEN_HAVUZ[bilIndeks % BILINMEYEN_HAVUZ.length];
    bilIndeks++;
    bilAciklandi = false;
    bilinmeyenSonuc.textContent = `25 mL bilinmeyen ${bilSoru.asit === 'hcl' ? 'HCl' : 'asetik asit'} (0,1 M NaOH ile titre ediliyor).`;
    tamEgriAcik = false;
    tamEgriBtn.setAttribute('aria-pressed', 'false');
    tamEgriBtn.disabled = true;
    tamEgriHesapla();
    vBaz = 0;
    izSifirla();
    hacimAyarla(0, false);
  }

  function modSec(yeniMod: ModId) {
    mod = yeniMod;
    akitiliyor = false;
    damlaIlerleme = 0;
    dongu.durdur();

    ucTuvalAlan.hidden = mod === 'tampon';
    tamponAlan.hidden = mod !== 'tampon';
    titrasyonDenetim.hidden = mod === 'tampon';
    tamponDenetim.hidden = mod !== 'tampon';
    bilinmeyenPanel.hidden = mod !== 'bilinmeyen';

    for (const b of modBtnler) b.setAttribute('aria-pressed', String(b.dataset.mod === mod));
    for (const b of asitBtnler) b.disabled = mod !== 'titrasyon';

    if (mod === 'bilinmeyen') {
      yeniBilinmeyenBaslat();
    } else if (mod === 'titrasyon') {
      tamEgriBtn.disabled = false;
      tamEgriHesapla();
      vBaz = 0;
      izSifirla();
      hacimAyarla(0, false);
    } else {
      tamponCiz();
    }
  }

  function asitSec(id: AsitId) {
    asitId = id;
    cAsit = 0.1;
    for (const b of asitBtnler) b.setAttribute('aria-pressed', String(b.dataset.asit === id));
    tamEgriHesapla();
    vBaz = 0;
    izSifirla();
    hacimAyarla(0, false);
  }

  const damlaTikla = () => {
    hacimAyarla(vBaz + DAMLA_ML, true);
    damlaAnimasyonuBaslat();
  };

  let akitPointerId: number | null = null;
  const akitDown = (e: PointerEvent) => {
    if (vBaz >= maksHacim()) return;
    if (document.documentElement.dataset.anim === 'kapali') {
      hacimAyarla(vBaz + 1.0, true);
      return;
    }
    akitPointerId = e.pointerId;
    akitBtn.setPointerCapture(e.pointerId);
    akitiliyor = true;
    akitBtn.setAttribute('aria-pressed', 'true');
    dongu.baslat();
  };
  const akitUp = (e: PointerEvent) => {
    if (akitPointerId !== null && e.pointerId === akitPointerId) {
      if (akitBtn.hasPointerCapture(e.pointerId)) akitBtn.releasePointerCapture(e.pointerId);
      akitPointerId = null;
    }
    akitiliyor = false;
    akitBtn.setAttribute('aria-pressed', 'false');
  };
  const akitKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      hacimAyarla(vBaz + 1.0, true);
    }
  };

  const hacimDegis = () => {
    hacimAyarla(sinirliSayi(hacimGirdi.value, 0, maksHacim(), 0), true);
  };
  const tamEgriTikla = () => {
    if (tamEgriBtn.disabled) return;
    tamEgriAcik = !tamEgriAcik;
    tamEgriBtn.setAttribute('aria-pressed', String(tamEgriAcik));
    egriCiz();
  };
  const sifirlaTikla = () => {
    akitiliyor = false;
    damlaIlerleme = 0;
    dongu.durdur();
    vBaz = 0;
    izSifirla();
    hacimAyarla(0, false);
  };
  const gostergeDegis = () => {
    gostergeId = gostergeSec.value as GostergeId;
    hepsiniCiz();
  };

  const t01Tikla = () => {
    tamponEklenenMl = Math.min(10, Math.round((tamponEklenenMl + 0.1) * 10) / 10);
    tamponCiz();
    damlaAnimasyonuBaslat();
  };
  const t1Tikla = () => {
    tamponEklenenMl = Math.min(10, Math.round((tamponEklenenMl + 1.0) * 10) / 10);
    tamponCiz();
    damlaAnimasyonuBaslat();
  };
  const tSifirlaTikla = () => {
    tamponEklenenMl = 0;
    damlaIlerleme = 0;
    tamponCiz();
  };

  const kontrolTikla = () => {
    const tahmin = Number(tahminGirdi.value.replace(',', '.'));
    if (!Number.isFinite(tahmin) || tahmin <= 0) {
      bilinmeyenSonuc.textContent = 'Geçerli bir derişim (M) yaz.';
      return;
    }
    const hata = ((tahmin - bilSoru.derisim) / bilSoru.derisim) * 100;
    const mutlak = Math.abs(hata);
    const isaret = hata >= 0 ? '+' : '−';
    bilAciklandi = true;
    tamEgriBtn.disabled = false;
    tamEgriAcik = true;
    tamEgriBtn.setAttribute('aria-pressed', 'true');
    bilinmeyenSonuc.textContent =
      `Gerçek derişim: ${trSayi(bilSoru.derisim, 3)} M · Tahminin ${isaret}%${trSayi(mutlak, 1)} saptı` +
      (mutlak <= 2 ? ' (çok yakın!).' : '.');
    egriCiz();
  };
  const cevapTikla = () => {
    bilAciklandi = true;
    tamEgriBtn.disabled = false;
    tamEgriAcik = true;
    tamEgriBtn.setAttribute('aria-pressed', 'true');
    const esdegerV = (V_ASIT * bilSoru.derisim) / C_BAZ;
    bilinmeyenSonuc.textContent = `Cevap: ${trSayi(bilSoru.derisim, 3)} M (dönüm noktası ${trSayi(esdegerV, 1)} mL).`;
    egriCiz();
  };

  damlaBtn.addEventListener('click', damlaTikla);
  akitBtn.addEventListener('pointerdown', akitDown);
  akitBtn.addEventListener('pointerup', akitUp);
  akitBtn.addEventListener('pointercancel', akitUp);
  akitBtn.addEventListener('keydown', akitKey);
  hacimGirdi.addEventListener('input', hacimDegis);
  tamEgriBtn.addEventListener('click', tamEgriTikla);
  sifirlaBtn.addEventListener('click', sifirlaTikla);
  gostergeSec.addEventListener('change', gostergeDegis);
  tDamla01Btn.addEventListener('click', t01Tikla);
  tDamla1Btn.addEventListener('click', t1Tikla);
  tSifirlaBtn.addEventListener('click', tSifirlaTikla);
  kontrolBtn.addEventListener('click', kontrolTikla);
  cevapBtn.addEventListener('click', cevapTikla);
  yeniSoruBtn.addEventListener('click', yeniBilinmeyenBaslat);

  const modDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of modBtnler) {
    const fn = () => modSec(btn.dataset.mod as ModId);
    btn.addEventListener('click', fn);
    modDinleyiciler.push([btn, fn]);
  }
  const asitDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of asitBtnler) {
    const fn = () => asitSec(btn.dataset.asit as AsitId);
    btn.addEventListener('click', fn);
    asitDinleyiciler.push([btn, fn]);
  }

  const paletGuncelle = () => {
    palet = renkler(kok);
    hepsiniCiz();
  };
  const yenidenCiz = () => hepsiniCiz();
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', paletGuncelle);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    damlaBtn.removeEventListener('click', damlaTikla);
    akitBtn.removeEventListener('pointerdown', akitDown);
    akitBtn.removeEventListener('pointerup', akitUp);
    akitBtn.removeEventListener('pointercancel', akitUp);
    akitBtn.removeEventListener('keydown', akitKey);
    hacimGirdi.removeEventListener('input', hacimDegis);
    tamEgriBtn.removeEventListener('click', tamEgriTikla);
    sifirlaBtn.removeEventListener('click', sifirlaTikla);
    gostergeSec.removeEventListener('change', gostergeDegis);
    tDamla01Btn.removeEventListener('click', t01Tikla);
    tDamla1Btn.removeEventListener('click', t1Tikla);
    tSifirlaBtn.removeEventListener('click', tSifirlaTikla);
    kontrolBtn.removeEventListener('click', kontrolTikla);
    cevapBtn.removeEventListener('click', cevapTikla);
    yeniSoruBtn.removeEventListener('click', yeniBilinmeyenBaslat);
    for (const [b, fn] of modDinleyiciler) b.removeEventListener('click', fn);
    for (const [b, fn] of asitDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  asitSec('asetik');
  modSec('titrasyon');
}
