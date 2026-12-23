// SAHNE: Üstelden doğrusala (v0.16.1 · Araç 2). dI/dz = g₀ I / (1 + I/I_sat): I ≪ I_sat bölgesinde üstel (log eksende doğru),
// I ≫ I_sat bölgesinde doğrusal (I = I₀ + g₀ I_sat z). İki bölge grafikte renkle ayrılmış; kesikli çizgiler iki asimptot.
import { kabukKur, type SahneKodu } from './kabuk';
import { dikdortgen, daire, isima, dalga, yazi, cizgi, rgba, kis, rozet, us } from './cizim';
import { buyumeDoygun, buyumeDogrusal, buyumeUstel, gecisSuresi } from './fizik';
import { bilimsel, trSayi, zamanYaz } from './bicim';

const S = { t: 0, u: 0 };
const ALT = 0.1; // I < 0,1 I_sat: üstel bölge
const UST = 10; // I > 10 I_sat: doğrusal bölge

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Kazanç', nokta: 'sonuc', satirlar: [{ ad: 'g₀ L', id: 'gl', sonuc: true }, { ad: 'I_sat’a dek gereken g₀z', id: 'zs' }] },
    { baslik: 'Şiddet', nokta: 'secili', satirlar: [{ ad: 'giriş I₀ / I_sat', id: 'i0' }, { ad: 'çıkış I / I_sat', id: 'ic', sonuc: true }] },
    { baslik: 'Bölgeler', nokta: 'gradyan', satirlar: [{ ad: 'üstel uzunluk', id: 'ue' }, { ad: 'doğrusal uzunluk', id: 'dg' }] },
  ],
  dongu: (k) => gecisSuresi(1, k.on.n) * 1.4,
  onAyar(k) {
    k.ayarla('i0', 1e-5);
    k.ayarla('gl', 28);
    S.t = 0;
  },
  girdi(k) {
    const I0 = k.deger('i0');
    const gl = k.deger('gl');
    const z = (v: number) => buyumeDoygun(gl, v, I0, 1);
    // I = 0,1 ve I = 10 geçtiği z (kesirli): ikiye bölme
    const bul = (hedef: number) => {
      if (z(1) < hedef) return NaN;
      if (I0 >= hedef) return 0;
      let a = 0;
      let b = 1;
      for (let i = 0; i < 60; i++) {
        const m = (a + b) / 2;
        z(m) < hedef ? (a = m) : (b = m);
      }
      return (a + b) / 2;
    };
    const zA = bul(ALT);
    const zU = bul(UST);
    k.formul(
      `\\dfrac{dI}{dz} = \\dfrac{\\parca{g0}{sonuc}{g_0}\\,I}{1 + I/\\parca{isat}{kisit}{I_{sat}}} \\;\\Rightarrow\\; \\begin{cases} I \\ll I_{sat}: & I = \\parca{i0}{secili}{I_0}\\,e^{\\,g_0 z} \\;(\\text{üstel}) \\\\ I \\gg I_{sat}: & I = I_0 + g_0\\,I_{sat}\\,z \\;(\\text{doğrusal}) \\end{cases}`,
    );
    k.hud({
      gl: trSayi(gl, 3),
      zs: trSayi(Math.log(1 / I0), 3),
      i0: bilimsel(I0),
      ic: bilimsel(z(1)),
      ue: Number.isFinite(zA) ? `%${trSayi(zA * 100, 3)}` : '—',
      dg: Number.isFinite(zU) ? `%${trSayi((1 - zU) * 100, 3)}` : '—',
    });
    S.t = 0;
  },
  ilerle(dt, k) {
    const T = gecisSuresi(1, k.on.n);
    S.t = (S.t + dt) % (1.4 * T);
    S.u = kis(S.t / T, 0, 1);
    k.saat(S.t);
  },
  ciz({ x, W, H, C, R }, k) {
    const I0 = k.deger('i0');
    const gl = k.deger('gl');
    const vur = k.vurgu;
    const bx = 70;
    const bw = W - bx - 26;
    const kutuY = 30;
    const kutuH = H * 0.14;
    dikdortgen(x, bx, kutuY, bw, kutuH, { dolgu: R.zemin, dolguOpak: 0.35, kenar: R.cizgi });
    yazi(x, 'KAZANÇ ORTAMI (YOL: z = 0 … L)', bx + 8, kutuY - 12, R.soluk, { boyut: 10 });
    const lnU = Math.log(buyumeDoygun(gl, S.u, I0, 1));
    const par = kis((lnU - Math.log(I0)) / (Math.log(1 / I0) + 4), 0.1, 1);
    const px = bx + S.u * bw;
    const py = kutuY + kutuH / 2;
    isima(x, px, py, 10 + 30 * par, C.secili, 0.2 + 0.5 * par);
    dalga(x, px, py, 24, 3 + 10 * par, C.secili, { faz: S.t * 5e9, kalin: 1.6 + par });
    // grafik: log I / I_sat
    const gy = kutuY + kutuH + 30;
    const gh = H - gy - 34;
    const yMin = Math.floor(Math.log10(I0)) - 0.5;
    const yMax = Math.max(2.2, Math.log10(buyumeDogrusal(gl, 1, I0, 1)) + 0.3);
    const Y = (lg: number) => gy + gh - ((kis(lg, yMin, yMax) - yMin) / (yMax - yMin)) * gh;
    const X = (u: number) => bx + u * bw;
    // bölgeler (yatay şeritler): I < 0,1 I_sat üstel, I > 10 I_sat doğrusal
    x.fillStyle = rgba(C.secili, 0.1);
    x.fillRect(bx, Y(Math.log10(ALT)), bw, gy + gh - Y(Math.log10(ALT)));
    x.fillStyle = rgba(C.gradyan, 0.1);
    x.fillRect(bx, gy, bw, Y(Math.log10(UST)) - gy);
    yazi(x, 'I ≪ I_sat: üstel', bx + 8, Y(Math.log10(ALT)) + 12, C.secili, { boyut: 10 });
    yazi(x, 'I ≫ I_sat: doğrusal', bx + 8, gy + 12, C.gradyan, { boyut: 10 });
    for (let e = Math.ceil(yMin); e <= yMax; e += e < 0 ? 2 : 1) {
      cizgi(x, bx, Y(e), bx + bw, Y(e), R.cizgi, { opak: 0.4 });
      yazi(x, us(e), bx - 8, Y(e), R.soluk, { boyut: 10, hiza: 'right' });
    }
    yazi(x, 'I / I_sat', bx, gy - 10, R.soluk, { boyut: 10 });
    cizgi(x, bx, Y(0), bx + bw, Y(0), C.sonuc, { kesikli: true, kalin: 1.4 });
    yazi(x, 'I_sat', bx + bw - 4, Y(0) - 8, C.sonuc, { boyut: 10, hiza: 'right' });
    const n = 200;
    const egri = (f: (u: number) => number, renk: string, kalin: number, kesik: boolean) => {
      x.setLineDash(kesik ? [5, 5] : []);
      x.strokeStyle = renk;
      x.lineWidth = kalin;
      x.beginPath();
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const yy = Y(Math.log10(f(u)));
        i ? x.lineTo(X(u), yy) : x.moveTo(X(u), yy);
      }
      x.stroke();
      x.setLineDash([]);
    };
    egri((u) => buyumeUstel(gl, u, I0), rgba(C.secili, 0.8), 1.4, true);
    egri((u) => buyumeDogrusal(gl, u, I0, 1), rgba(C.gradyan, 0.9), 1.4, true);
    egri((u) => buyumeDoygun(gl, u, I0, 1), vur === 'i0' ? C.sonuc : R.metin, 2.8, false);
    daire(x, X(S.u), Y(lnU / Math.LN10), 5, { dolgu: C.sonuc });
    yazi(x, 'üstel asimptot', X(0.02), Y(Math.log10(I0)) - 18, C.secili, { boyut: 10 });
    yazi(x, 'doğrusal asimptot', X(0.62), Y(Math.log10(buyumeDogrusal(gl, 0.4, I0, 1))) + 14, C.gradyan, { boyut: 10 });
    yazi(x, 'z / L →', bx, gy + gh + 12, R.soluk, { boyut: 10 });
    rozet(x, `g₀L = ${trSayi(gl, 3)}`, W - 8, 14, C.sonuc, R.zemin, { hiza: 'right' });
  },
  bicim: (ad, v) => (ad === 'i0' ? `${bilimsel(v)} I_sat` : trSayi(v, 3)),
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
