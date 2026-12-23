// SAHNE: Yarı iletken lazer ve heteroeklem (v0.16.2 · Araç 3). Eşikte tersleme için taşıyıcı yoğunluğu n_c gerekir; aktif katmanın
// kalınlığı d ise akım yoğunluğu j = n_c e d / τ_R: aynı n_c için j ∝ d. Yalnız göreli değerler: homoeklem d ≈ 1 µm referans (Silfvast
// şekli: 1,0 µm; normal heteroeklem 0,1 µm; kuantum kuyusu 10 nm). Mutlak n_c ve τ_R verilmedi, uydurulmadı.
import { kabukKur, type SahneKodu } from './kabuk';
import { cizgi, yazi, daire, dikdortgen, rozet, rastgele, rgba, kis } from './cizim';
import { akimYogunlugu } from './fizik';
import { trSayi } from './bicim';

const REF = 1000; // nm
const YAPI = [{ ad: 'homoeklem', d: 1000 }, { ad: 'heteroeklem', d: 100 }, { ad: 'kuantum kuyusu', d: 10 }];
const S = { t: 0, ac: [] as { u: number; v: number; ph: number }[], rng: rastgele(11), parlama: [] as { u: number; v: number; t: number }[] };

function bastan() { S.t = 0; S.ac = []; S.parlama = []; S.rng = rastgele(11); }

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Aktif katman', nokta: 'gradyan', satirlar: [{ ad: 'kalınlık d', id: 'd' }, { ad: 'd / 1 µm', id: 'o' }] },
    { baslik: 'Gereken akım', nokta: 'sonuc', satirlar: [{ ad: 'j / j(homoeklem)', id: 'j', sonuc: true }, { ad: 'aynı n_c için', id: 'not' }] },
  ],
  dongu: () => 4,
  onAyar(k) { k.ayarla('d', 100); bastan(); },
  girdi(k) {
    const d = k.deger('d');
    k.formul(`\\parca{j}{sonuc}{j} = \\dfrac{n_c\\, e\\, \\parca{d}{gradyan}{d}}{\\tau_R} \\;\\Rightarrow\\; \\dfrac{j}{j_{hom}} = \\dfrac{d}{1\\ \\mu m}, \\qquad d \\approx \\sqrt{D_c \\tau_R}`);
    k.hud({ d: d >= 1000 ? `${trSayi(d / 1000, 3)} µm` : `${trSayi(d, 3)} nm`, o: trSayi(d / REF, 3), j: trSayi(d / REF, 3), not: 'n_c ve τ_R aynı' });
    k.saatMetin('');
  },
  ilerle(dt, k) {
    S.t += dt;
    k.saatMetin(`t = ${trSayi(S.t, 3)} τ_R`);
    const d = k.deger('d');
    const hedef = Math.round(kis(d / REF, 0, 1) * 60 + 2); // yoğunluk sabit: sayı ∝ alan ∝ d
    while (S.ac.length < hedef) S.ac.push({ u: S.rng(), v: S.rng(), ph: S.rng() });
    S.ac.length = Math.min(S.ac.length, hedef);
    // her taşıyıcı ortalama τ_R = 1 birimde birleşip parlıyor, yerine yenisi geliyor
    for (const a of S.ac) {
      if (S.rng() < dt) { S.parlama.push({ u: a.u, v: a.v, t: 0 }); a.u = S.rng(); a.v = S.rng(); }
    }
    for (const p of S.parlama) p.t += dt;
    S.parlama = S.parlama.filter((p) => p.t < 0.5);
  },
  ciz({ x, W, H, C, R }, k) {
    const d = k.deger('d');
    const sol = 50, sag = W - 50;
    const orta = H * 0.33, katman = 14 + 96 * ((Math.log10(d) - 1) / 2.3);
    dikdortgen(x, sol, orta - 90, sag - sol, 90 - katman / 2, { dolgu: C.sonuc, dolguOpak: 0.12, yaricap: 4 });
    dikdortgen(x, sol, orta + katman / 2, sag - sol, 90 - katman / 2, { dolgu: C.secili, dolguOpak: 0.12, yaricap: 4 });
    dikdortgen(x, sol, orta - katman / 2, sag - sol, katman, { dolgu: C.gradyan, dolguOpak: 0.22, kenar: C.gradyan, yaricap: 3, kenarOpak: 0.7 });
    yazi(x, 'p', sol + 10, orta - 76, C.sonuc, { boyut: 12 });
    yazi(x, 'n', sol + 10, orta + 76, C.secili, { boyut: 12 });
    yazi(x, `aktif katman d = ${d >= 1000 ? trSayi(d / 1000, 3) + ' µm' : trSayi(d, 3) + ' nm'}`, sag - 6, orta - katman / 2 - 10, C.gradyan, { boyut: 11, hiza: 'right' });
    for (const a of S.ac) daire(x, sol + 14 + a.u * (sag - sol - 28), orta - katman / 2 + 4 + a.v * (katman - 8), 2.6, { dolgu: a.ph > 0.5 ? C.secili : C.sonuc, dolguOpak: 0.9 });
    for (const p of S.parlama) daire(x, sol + 14 + p.u * (sag - sol - 28), orta - katman / 2 + 4 + p.v * (katman - 8), 4 + 12 * p.t, { kenar: C.gradyan, kenarOpak: 1 - 2 * p.t });
    // göreli akım çubukları
    const by = H * 0.70, bw = sag - sol - 120;
    yazi(x, 'gereken akım yoğunluğu j (homoeklem = 1)', sol, by - 22, R.soluk, { boyut: 10 });
    const bx = (v: number) => sol + 120 + (Math.log10(v) + 2) / 2 * bw;
    YAPI.forEach((y, i) => {
      const yy = by + i * 26;
      yazi(x, y.ad, sol + 112, yy + 9, R.metin, { boyut: 11, hiza: 'right' });
      dikdortgen(x, sol + 120, yy, bx(y.d / REF) - sol - 120, 18, { dolgu: C.gradyan, dolguOpak: 0.55, yaricap: 3 });
      yazi(x, trSayi(akimYogunlugu(1, y.d, 1) / akimYogunlugu(1, REF, 1), 3), bx(y.d / REF) + 6, yy + 9, R.soluk, { boyut: 10 });
    });
    cizgi(x, bx(d / REF), by - 8, bx(d / REF), by + 80, C.sonuc, { kalin: 1.6 });
    rozet(x, `şimdi: ${trSayi(d / REF, 3)}`, bx(d / REF), by + 94, C.sonuc, R.zemin, { hiza: 'center', boyut: 10 });
  },
  dugme(ad) { if (ad === 'bastan') bastan(); },
  bicim(ad, v) { return v >= 1000 ? `${trSayi(v / 1000, 3)} µm` : `${trSayi(v, 3)} nm`; },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
