// SAHNE: Kısa atımları yükseltmek ve CPA (v0.16.1 · Araç 2). Kip "dogrudan": kısa atım doğrudan yükselteçten geçer, tepe gücü
// hasar eşiğini aşar. Kip "cpa": atım önce uzatılır (stretch), düşük tepe gücüyle yükseltilir, sonra sıkıştırılır (compress).
// Hasar eşiği şematik bir çizgidir; gerçek değer ortama ve ışın alanına göre değişir. Zaman ekseni ölçeksiz, süreler sol kutuda.
import { kabukKur, type SahneKodu } from './kabuk';
import { dikdortgen, yazi, cizgi, rgba, kis, rozet, okBasi, isima } from './cizim';
import { bilimsel, trSayi, zamanYaz } from './bicim';

const S = { t: 0 };
const GERME_SURE = 100e-15; // başlangıç atımı 100 fs (şematik)
const ESIK = 1e5; // hasar eşiği, başlangıç tepe gücünün katı olarak (şematik)

function asamalar(k: { kip: string; deger(a: string): number }) {
  const G = k.deger('kazanc');
  const e = k.kip === 'cpa' ? k.deger('germe') : 1;
  const ad = k.kip === 'cpa' ? ['germe atımı', 'uzatıcı', 'yükselteç', 'sıkıştırıcı'] : ['germe atımı', '—', 'yükselteç', '—'];
  // her aşama için (süre, tepe gücü / başlangıç tepe gücü)
  const asa = [
    { ad: ad[0], sure: GERME_SURE, tepe: 1 },
    { ad: ad[1], sure: GERME_SURE * e, tepe: 1 / e },
    { ad: ad[2], sure: GERME_SURE * e, tepe: G / e },
    { ad: ad[3], sure: GERME_SURE, tepe: G },
  ];
  return { G, e, asa, yikilir: G / e > ESIK };
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Girdi', nokta: 'kisit', satirlar: [{ ad: 'germe çarpanı', id: 'e' }, { ad: 'yükselteç kazancı', id: 'G' }] },
    { baslik: 'Yükseltecin içinde', nokta: 'gradyan', satirlar: [{ ad: 'tepe gücü / hasar eşiği', id: 'hasar', sonuc: true }, { ad: 'süre', id: 'sure' }] },
    { baslik: 'Çıkış', nokta: 'sonuc', satirlar: [{ ad: 'süre', id: 'csure' }, { ad: 'tepe gücü / giriş', id: 'ctepe', sonuc: true }] },
  ],
  dongu: () => 12e-9,
  onAyar(k) {
    k.ayarla('germe', 1e4);
    k.ayarla('kazanc', 1e6);
    S.t = 0;
  },
  girdi(k) {
    const s = asamalar(k);
    k.formul(
      k.kip === 'cpa'
        ? `P_{tepe} = \\dfrac{E}{\\tau}: \\quad \\tau \\to \\parca{e}{kisit}{q}\\,\\tau \\;\\Rightarrow\\; \\left(\\dfrac{P}{P_{0}}\\right)_{\\text{yükselteç}} = \\dfrac{\\parca{G}{gradyan}{G}}{q}, \\qquad \\text{sonra } \\tau \\leftarrow \\tau / q`
        : `P_{tepe} = \\dfrac{E}{\\tau}: \\quad \\left(\\dfrac{P}{P_0}\\right)_{\\text{yükselteç}} = \\parca{G}{gradyan}{G} \\;>\\; P_{hasar}/P_0 \\;\\Rightarrow\\; \\text{ortam zarar görür}`,
    );
    const y = s.asa[2];
    const c = s.asa[3];
    k.hud({
      e: k.kip === 'cpa' ? bilimsel(s.e) : '1 (yok)',
      G: bilimsel(s.G),
      hasar: trSayi(y.tepe / ESIK, 3),
      sure: zamanYaz(y.sure),
      csure: zamanYaz(c.sure),
      ctepe: bilimsel(c.tepe),
    });
    S.t = 0;
  },
  ilerle(dt, k) {
    const T = kod.dongu(k);
    S.t = (S.t + dt) % T;
    k.saat(S.t);
  },
  ciz({ x, W, H, C, R }, k) {
    const s = asamalar(k);
    const vur = k.vurgu;
    const bx = 20;
    const bw = W - 40;
    const kolW = bw / 4;
    const ay = 52;
    const ah = H - ay - 86;
    // log tepe gücü ekseni: 10^-6 … 10^10 (başlangıç = 1)
    const lMin = -6;
    const lMax = 10;
    const Y = (g: number) => ay + ah - ((kis(Math.log10(g), lMin, lMax) - lMin) / (lMax - lMin)) * ah;
    // hasar eşiği
    cizgi(x, bx, Y(ESIK), bx + bw, Y(ESIK), C.kisit, { kesikli: true, kalin: 1.6 });
    yazi(x, 'hasar eşiği (şematik)', bx + 4, Y(ESIK) - 9, C.kisit, { boyut: 10 });
    cizgi(x, bx, Y(1), bx + bw, Y(1), R.cizgi, { opak: 0.5, kesikli: true });
    yazi(x, 'giriş tepe gücü', bx + bw - 4, Y(1) - 9, R.soluk, { boyut: 10, hiza: 'right' });
    const etik = s.asa.map((a) => a.ad);
    const ilerleme = (S.t / kod.dongu(k)) * 4; // 0…4: hangi aşamadayız
    s.asa.forEach((a, i) => {
      const cx0 = bx + kolW * i;
      const aktif = ilerleme >= i && ilerleme < i + 1;
      const yok = a.ad === '—';
      dikdortgen(x, cx0 + 6, ay - 28, kolW - 12, 22, { dolgu: R.zemin, dolguOpak: 0.5, kenar: aktif ? C.secili : R.cizgi, kenarOpak: aktif ? 1 : 0.5, yaricap: 11 });
      yazi(x, etik[i], cx0 + kolW / 2, ay - 17, yok ? R.soluk : R.metin, { boyut: 10, hiza: 'center' });
      if (yok) return;
      // atım: genişlik log(süre), yükseklik log(tepe)
      const w = kis((Math.log10(a.sure / 1e-15) / 12) * (kolW - 20), 4, kolW - 20) ;
      const top = Y(a.tepe);
      const taban = Y(1e-6);
      const asar = i === 2 && a.tepe > ESIK;
      const renk = asar ? C.gradyan : i === 3 ? C.sonuc : C.secili;
      x.fillStyle = rgba(renk, aktif ? 0.55 : 0.28);
      x.strokeStyle = renk;
      x.lineWidth = 1.8;
      x.beginPath();
      x.moveTo(cx0 + kolW / 2 - w / 2, taban);
      x.bezierCurveTo(cx0 + kolW / 2 - w / 4, taban, cx0 + kolW / 2 - w / 6, top, cx0 + kolW / 2, top);
      x.bezierCurveTo(cx0 + kolW / 2 + w / 6, top, cx0 + kolW / 2 + w / 4, taban, cx0 + kolW / 2 + w / 2, taban);
      x.closePath();
      x.fill();
      x.stroke();
      yazi(x, zamanYaz(a.sure), cx0 + kolW / 2, taban + 14, R.soluk, { boyut: 10, hiza: 'center' });
      yazi(x, `${bilimsel(a.tepe)} P₀`, cx0 + kolW / 2, top - 10, vur === 'G' && i === 2 ? C.sonuc : R.metin, { boyut: 10, hiza: 'center' });
      if (asar && aktif) isima(x, cx0 + kolW / 2, top, 28, C.gradyan, 0.6);
    });
    for (let i = 0; i < 3; i++) okBasi(x, bx + kolW * (i + 1) - 2, ay + ah + 28, 1, R.soluk, 8, 0.7);
    // gezen nokta
    const px = bx + (ilerleme / 4) * bw;
    x.fillStyle = rgba(C.sonuc, 0.9);
    x.beginPath();
    x.arc(px, ay + ah + 28, 4, 0, Math.PI * 2);
    x.fill();
    if (s.yikilir) rozet(x, 'tepe gücü eşiği aştı: ortam zarar görüyor', W - 8, 16, C.gradyan, R.zemin, { hiza: 'right' });
    else rozet(x, k.kip === 'cpa' ? 'CPA: yükselteç eşiğin altında' : 'eşiğin altında', W - 8, 16, C.sonuc, R.zemin, { hiza: 'right' });
  },
  bicim(ad, v) {
    return bilimsel(v);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
