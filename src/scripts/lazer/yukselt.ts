// SAHNE: Yükselteç (v0.16.1 · Araç 2). Tek geçişte F = F_sat ln{1 + e^{g₀L}[e^{F₀/F_sat} − 1]}.
// F₀ ≪ F_sat: F = F₀ e^{g₀L} (üstel); F₀ ≫ F_sat: F = F₀ + g₀ F_sat L (doğrusal). Katı hâlde alt düzey boşalmadığı için F_sat = hν / 2σ.
import { kabukKur, type SahneKodu } from './kabuk';
import { dikdortgen, daire, isima, dalga, yazi, cizgi, rgba, kis, rozet, us } from './cizim';
import { fsat, yukseltecAkisi, gecisSuresi } from './fizik';
import { bilimsel, trSayi } from './bicim';

const S = { t: 0, u: 0 };

const FSAT = (k: { on: { lambda: number; sigma: number; tur: string } }) => fsat(k.on.lambda, k.on.sigma) / (k.on.tur === 'katı hal' ? 2 : 1);

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Doyum', nokta: 'kisit', satirlar: [{ ad: 'F_sat', id: 'fs' }, { ad: 'giriş F₀', id: 'f0' }] },
    { baslik: 'Çıkış', nokta: 'sonuc', satirlar: [{ ad: 'çıkış F', id: 'f', sonuc: true }, { ad: 'kazanç F / F₀', id: 'g', sonuc: true }] },
    { baslik: 'Sınırlar', nokta: 'gradyan', satirlar: [{ ad: 'sadece üstel olsaydı', id: 'ust' }, { ad: 'F₀ / F_sat', id: 'oran' }] },
  ],
  dongu: (k) => gecisSuresi(0.1, k.on.n) * 6,
  onAyar(k) {
    k.ayarla('f0', 0.01);
    k.ayarla('gl', 8);
    S.t = 0;
  },
  girdi(k) {
    const fs = FSAT(k);
    const F0 = k.deger('f0') * fs;
    const gl = k.deger('gl');
    const F = yukseltecAkisi(F0, fs, gl, 1);
    k.formul(
      `\\parca{f}{sonuc}{F} = \\parca{fs}{kisit}{F_{sat}}\\,\\ln\\!\\Big\\{1 + e^{\\parca{gl}{sonuc}{g_0 L}}\\big[e^{\\parca{f0}{secili}{F_0}/F_{sat}} - 1\\big]\\Big\\}, \\quad F_0 \\ll F_{sat}: F_0 e^{g_0 L}, \\quad F_0 \\gg F_{sat}: F_0 + g_0 F_{sat} L`,
    );
    k.hud({
      fs: `${bilimsel(fs)} J/m²`,
      f0: `${bilimsel(F0)} J/m²`,
      f: `${bilimsel(F)} J/m²`,
      g: bilimsel(F / F0),
      ust: bilimsel(F0 * Math.exp(gl)) + ' J/m²',
      oran: bilimsel(F0 / fs),
    });
  },
  ilerle(dt, k) {
    const T = kod.dongu(k);
    S.t = (S.t + dt) % T;
    S.u = kis(S.t / (T / 1.2), 0, 1);
    k.saat(S.t);
  },
  ciz({ x, W, H, C, R }, k) {
    const fs = FSAT(k);
    const u0 = k.deger('f0');
    const gl = k.deger('gl');
    const vur = k.vurgu;
    const F = (z: number) => yukseltecAkisi(u0 * fs, fs, gl, z) / fs; // F / F_sat
    // çubuk + gezen atım
    const bx = 70;
    const bw = W - bx - 26;
    const ky = 34;
    const kh = H * 0.13;
    dikdortgen(x, bx, ky, bw, kh, { dolgu: C.kisit, dolguOpak: 0.14, kenar: C.kisit, kenarOpak: 0.6, yaricap: 8 });
    yazi(x, 'KAZANÇ ÇUBUĞU (tek geçiş)', bx + 8, ky - 12, R.soluk, { boyut: 10 });
    const par = kis(Math.log10(F(S.u) / u0 + 1) / Math.log10(F(1) / u0 + 1 + 1e-9), 0.1, 1);
    const px = bx + S.u * bw;
    const py = ky + kh / 2;
    isima(x, px, py, 10 + 24 * par, C.secili, 0.2 + 0.5 * par);
    dalga(x, px, py, 22, 3 + 10 * par, C.secili, { faz: S.t * 4e9, kalin: 1.5 + par });
    // log F(z)/F_sat
    const gy = ky + kh + 34;
    const gh = H - gy - 34;
    const yEn = Math.floor(Math.log10(u0)) - 0.4;
    const yUst = Math.max(1.5, Math.log10(F(1)) + 0.4);
    const Y = (lg: number) => gy + gh - ((kis(lg, yEn, yUst) - yEn) / (yUst - yEn)) * gh;
    const X = (u: number) => bx + u * bw;
    dikdortgen(x, bx, gy, bw, gh, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.6 });
    x.fillStyle = rgba(C.secili, 0.1);
    x.fillRect(bx, Y(-1), bw, gy + gh - Y(-1));
    x.fillStyle = rgba(C.gradyan, 0.1);
    x.fillRect(bx, gy, bw, Y(1) - gy);
    yazi(x, 'F ≪ F_sat: üstel', bx + 8, Y(-1) + 12, C.secili, { boyut: 10 });
    yazi(x, 'F ≫ F_sat: doğrusal', bx + 8, gy + 12, C.gradyan, { boyut: 10 });
    for (let e = Math.ceil(yEn); e <= yUst; e += e < 0 ? 2 : 1) {
      cizgi(x, bx, Y(e), bx + bw, Y(e), R.cizgi, { opak: 0.4 });
      yazi(x, us(e), bx - 8, Y(e), R.soluk, { boyut: 10, hiza: 'right' });
    }
    cizgi(x, bx, Y(0), bx + bw, Y(0), C.sonuc, { kesikli: true, kalin: 1.3 });
    yazi(x, 'F_sat', bx + bw - 4, Y(0) - 8, C.sonuc, { boyut: 10, hiza: 'right' });
    yazi(x, 'F / F_sat', bx, gy - 10, R.soluk, { boyut: 10 });
    const n = 160;
    const egri = (f: (z: number) => number, renk: string, kal: number, kes: boolean) => {
      x.setLineDash(kes ? [5, 5] : []);
      x.strokeStyle = renk;
      x.lineWidth = kal;
      x.beginPath();
      for (let i = 0; i <= n; i++) {
        const z = i / n;
        const yy = Y(Math.log10(f(z)));
        i ? x.lineTo(X(z), yy) : x.moveTo(X(z), yy);
      }
      x.stroke();
      x.setLineDash([]);
    };
    egri((z) => u0 * Math.exp(gl * z), rgba(C.secili, 0.8), 1.4, true);
    egri((z) => u0 + gl * z, rgba(C.gradyan, 0.9), 1.4, true);
    egri(F, vur === 'f' ? C.sonuc : R.metin, 2.8, false);
    daire(x, X(S.u), Y(Math.log10(F(S.u))), 5, { dolgu: C.sonuc });
    yazi(x, 'z / L →', bx, gy + gh + 14, R.soluk, { boyut: 10 });
    rozet(x, `F çıkış = ${trSayi(F(1) / u0, 3)} × F₀`, W - 8, 14, C.sonuc, R.zemin, { hiza: 'right' });
  },
  bicim(ad, v) {
    return ad === 'f0' ? `${bilimsel(v)} F_sat` : trSayi(v, 3);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
