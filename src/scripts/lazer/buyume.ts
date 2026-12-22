// SAHNE: Kazanç ve üstel büyüme (v0.16 · Araç 1). Işık atımı kazanç ortamından geçerken I = I₀ e^{gz} büyür;
// şiddet I_sat'a yaklaşınca büyüme yavaşlar (doyum). Altta log I(z) grafiği: kesikli çizgi doyumsuz üstel,
// düz çizgi doyumlu gerçek büyüme. Kaydırıcılar: ΔN (g = σΔN) ve ortamın uzunluğu.
// Şiddet I_sat birimiyle çizilir; I₀ = I_sat / [16 (L/d_a)²] ve L/d_a = 100 alındı (notlardaki örnek aralığın ortası).
import { kabukKur, type SahneKodu } from './kabuk';
import { dikdortgen, daire, isima, dalga, yazi, cizgi, rgba, kis, rozet, us } from './cizim';
import { buyumeDoygun, gecisSuresi, isat, KAZANC_HEDEF } from './fizik';
import { bilimsel, trSayi, uzunlukYaz, zamanYaz } from './bicim';

const I0 = Math.exp(-KAZANC_HEDEF); // I_sat biriminde
const S = { t: 0, u: 0 };

const gOf = (k: { deger(a: string): number; on: { amp: { gth: number } } }) => k.deger('x') * k.on.amp.gth;
const lnI = (g: number, z: number) => Math.log(buyumeDoygun(g, z, I0, 1));

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Kazanç', nokta: 'sonuc', satirlar: [{ ad: 'g = σΔN', id: 'g', sonuc: true }, { ad: 'ΔN', id: 'dn' }, { ad: 'g·L', id: 'gl' }] },
    { baslik: 'Işık', nokta: 'secili', satirlar: [{ ad: 'giriş I₀/I_sat', id: 'i0' }, { ad: 'çıkış I/I_sat', id: 'ic', sonuc: true }, { ad: 'I_sat', id: 'isat' }] },
    { baslik: 'Zaman', nokta: 'gradyan', satirlar: [{ ad: 'ortamdan geçiş', id: 'gec' }] },
  ],
  dongu: (k) => gecisSuresi(k.deger('L'), k.on.n) * 1.5,
  onAyar(k) {
    k.ayarla('x', 1);
    k.ayarla('L', Math.min(200, KAZANC_HEDEF / k.on.amp.gth));
    S.t = 0;
  },
  girdi(k) {
    const g = gOf(k);
    const L = k.deger('L');
    const o = k.on;
    k.formul(
      `\\parca{i}{secili}{I}(z) = \\parca{i0}{secili}{I_0}\\,e^{\\,\\parca{g}{sonuc}{g}\\,z}, \\qquad \\parca{g}{sonuc}{g} = \\parca{sigma}{kisit}{\\sigma}\\,\\parca{dn}{sonuc}{\\Delta N}`,
    );
    k.hud({
      g: `${trSayi(g, 3)} m⁻¹`,
      dn: `${bilimsel(g / o.sigma)} m⁻³`,
      gl: trSayi(g * L, 3),
      i0: bilimsel(I0),
      ic: bilimsel(Math.exp(lnI(g, L))),
      isat: Number.isFinite(isat(o)) ? `${bilimsel(isat(o))} W/m²` : '—',
      gec: zamanYaz(gecisSuresi(L, o.n)),
    });
    S.t = Math.min(S.t, gecisSuresi(L, o.n) * 1.5);
  },
  ilerle(dt, k) {
    const T = gecisSuresi(k.deger('L'), k.on.n);
    S.t = (S.t + dt) % (1.5 * T);
    S.u = kis(S.t / T, 0, 1);
    k.saat(S.t);
  },
  ciz({ x, W, H, C, R }, k) {
    const g = gOf(k);
    const L = k.deger('L');
    const vur = k.vurgu;
    const kutuY = 36;
    const kutuH = H * 0.2;
    const bx = 56;
    const bw = W - bx - 24;
    // ortam
    dikdortgen(x, bx, kutuY, bw, kutuH, { dolgu: R.zemin, dolguOpak: 0.35, kenar: R.cizgi });
    yazi(x, 'KAZANÇ ORTAMI', bx + 8, kutuY - 12, R.soluk, { boyut: 10 });
    // atımın parlaklığı log şiddetle
    const lnU = lnI(g, S.u * L);
    const par = kis(1 + lnU / KAZANC_HEDEF, 0.12, 1);
    const px = bx + S.u * bw;
    const py = kutuY + kutuH / 2;
    isima(x, px, py, 10 + 34 * par, C.secili, 0.18 + 0.5 * par);
    dalga(x, px, py, 26, 4 + 13 * par, C.secili, { faz: S.t * 4e9, kalin: 1.8 + par });
    for (const [u, ad] of [[0, 'z = 0'], [1, `z = ${uzunlukYaz(L)}`]] as const) yazi(x, ad, bx + u * bw, kutuY + kutuH + 12, R.soluk, { boyut: 10, hiza: u ? 'right' : 'left' });
    // grafik
    const gx = bx;
    const gw = bw;
    const gy = kutuY + kutuH + 34;
    const gh = H - gy - 30;
    const yMin = -Math.max(KAZANC_HEDEF + 2, 8);
    const yMax = 1.2;
    const Y = (lg: number) => gy + gh - ((lg - yMin) / (yMax - yMin)) * gh; // lg = log10(I/I_sat)
    const X = (u: number) => gx + u * gw;
    for (let e = Math.ceil(yMin); e <= 1; e += 2) {
      cizgi(x, gx, Y(e), gx + gw, Y(e), R.cizgi, { opak: 0.5 });
      yazi(x, us(e), gx - 8, Y(e), R.soluk, { boyut: 10, hiza: 'right' });
    }
    yazi(x, 'I / I_sat', gx, gy - 10, R.soluk, { boyut: 10 });
    cizgi(x, gx, Y(0), gx + gw, Y(0), C.sonuc, { kalin: 1.4, kesikli: true, opak: 0.9 });
    yazi(x, 'I_sat', gx + gw - 4, Y(0) - 9, C.sonuc, { boyut: 10, hiza: 'right' });
    const n = 160;
    const egri = (doygun: boolean) => {
      x.beginPath();
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const l = doygun ? lnI(g, u * L) : Math.log(I0) + g * u * L;
        const lg = l / Math.LN10;
        const yy = Y(Math.min(lg, yMax));
        i ? x.lineTo(X(u), yy) : x.moveTo(X(u), yy);
      }
      x.stroke();
    };
    x.lineWidth = 1.6;
    x.setLineDash([5, 5]);
    x.strokeStyle = rgba(C.gradyan, vur === 'g' ? 1 : 0.65);
    egri(false);
    x.setLineDash([]);
    x.lineWidth = vur === 'i' ? 3.4 : 2.4;
    x.strokeStyle = C.secili;
    egri(true);
    // giriş işareti I₀ ve atımın nokta
    daire(x, X(0), Y(Math.log10(I0)), vur === 'i0' ? 6 : 4, { dolgu: C.secili });
    yazi(x, 'I₀', X(0) + 8, Y(Math.log10(I0)) + 12, C.secili, { boyut: 10 });
    daire(x, X(S.u), Y(lnU / Math.LN10), 5, { dolgu: C.sonuc });
    cizgi(x, X(S.u), gy, X(S.u), gy + gh, C.sonuc, { opak: 0.25 });
    yazi(x, 'doyumsuz üstel', X(0.04), Y(Math.log10(I0) + (g * L * 0.04) / Math.LN10) - 14, C.gradyan, { boyut: 10 });
    rozet(x, `g·L = ${trSayi(g * L, 3)}`, W - 8, 16, C.sonuc, R.zemin, { hiza: 'right' });
  },
  bicim(ad, v, k) {
    return ad === 'x' ? `${trSayi(v, 3)}× ΔN_tablo` : uzunlukYaz(v);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
