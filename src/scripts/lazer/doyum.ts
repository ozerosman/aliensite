// SAHNE: Doyuma ulaşma süresi (v0.16 · Araç 1). Çok geçişli kovukta atım aynalar arasında gidip gelir; her geçişte
// g·L kadar ln büyür, I_sat'a ulaşmak için m = hedef / (g L) geçiş gerekir. Süre t_s = m·[η_C(d−L) + η_L L] / c.
// Darbeli pompada kazanç yalnız t_p süre açık: t_p < t_s ise ışın gelişemez. Aynalardaki kayıp bu sahnede yok sayıldı.
import { kabukKur, type SahneKodu } from './kabuk';
import { dikdortgen, daire, isima, dalga, yazi, cizgi, rgba, kis, rozet } from './cizim';
import { C as CIsik, KAZANC_HEDEF, optikYol, doyumSuresi } from './fizik';
import { bilimsel, trSayi, uzunlukYaz, zamanYaz } from './bicim';

const S = { t: 0, bitti: false };

function durum(k: { deger(a: string): number; on: { amp: { gth: number; L: number; eta: number }; n: number } }) {
  const a = k.on.amp;
  const g = k.deger('x') * a.gth;
  const L = a.L;
  const d = Math.max(k.deger('d'), L);
  const hedef = k.deger('hedef');
  const m = hedef / (g * L);
  const etaC = 1;
  const etaL = a.eta;
  const yol = optikYol(d, L, etaC, etaL);
  const ts = (m * yol) / CIsik;
  return { g, L, d, hedef, m, etaC, etaL, yol, ts, tp: k.deger('tp') };
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Kovuk', nokta: 'kisit', satirlar: [{ ad: 'g', id: 'g' }, { ad: 'L', id: 'l' }, { ad: 'd', id: 'd' }] },
    { baslik: 'Doyuma kadar', nokta: 'sonuc', satirlar: [{ ad: 'geçiş sayısı m', id: 'm', sonuc: true }, { ad: 't_s', id: 'ts', sonuc: true }] },
    { baslik: 'Pompa', nokta: 'gradyan', satirlar: [{ ad: 'kazanç süresi t_p', id: 'tp' }, { ad: 'sonuç', id: 'son' }] },
  ],
  dongu(k) {
    const s = durum(k);
    return Math.max(s.ts, s.tp) * 1.4;
  },
  onAyar(k) {
    const a = k.on.amp;
    k.ayarla('x', 1);
    k.ayarla('d', a.d);
    k.ayarla('hedef', KAZANC_HEDEF);
    const s = durum(k);
    k.ayarla('tp', s.ts * 3);
    S.t = 0;
    S.bitti = false;
  },
  girdi(k) {
    const s = durum(k);
    k.formul(
      `\\parca{m}{sonuc}{m} = \\dfrac{12}{\\parca{g}{sonuc}{g_{th}}\\,\\parca{l}{kisit}{L}}, \\qquad \\parca{ts}{sonuc}{t_s} = \\dfrac{m\\,[\\,\\eta_C(\\parca{d}{kisit}{d}-L) + \\eta_L L\\,]}{c}`,
    );
    k.hud({
      g: `${trSayi(s.g, 3)} m⁻¹`,
      l: uzunlukYaz(s.L),
      d: uzunlukYaz(s.d),
      m: trSayi(s.m, 3),
      ts: zamanYaz(s.ts),
      tp: zamanYaz(s.tp),
      son: s.tp >= s.ts ? 'ışın gelişir' : 'ışın gelişmez',
    });
    S.t = 0;
    S.bitti = false;
  },
  ilerle(dt, k) {
    const s = durum(k);
    S.t += dt;
    const T = Math.max(s.ts, s.tp) * 1.4;
    if (S.t > T) S.t = 0;
    k.saat(S.t);
  },
  ciz({ x, W, H, C, R }, k) {
    const s = durum(k);
    const vur = k.vurgu;
    const bx = 60;
    const bw = W - bx - 70;
    const ky = 56;
    const kh = H * 0.22;
    // kazanç en çok tp kadar sürer
    const tEtkin = Math.min(S.t, s.tp);
    const gecis = (CIsik * tEtkin) / s.yol; // geçiş sayısı (kesirli)
    const lnI = Math.min(0, -s.hedef + s.g * s.L * gecis);
    const gelisti = lnI >= -1e-9;
    // kovuk
    dikdortgen(x, bx, ky, bw, kh, { kenar: R.cizgi, dolgu: R.zemin, dolguOpak: 0.3 });
    const lw = (s.L / s.d) * bw;
    dikdortgen(x, bx + (bw - lw) / 2, ky + 6, lw, kh - 12, { dolgu: C.kisit, dolguOpak: vur === 'l' ? 0.35 : 0.14, kenar: C.kisit, kenarOpak: 0.6, yaricap: 4 });
    for (const px of [bx, bx + bw]) dikdortgen(x, px - 3, ky - 8, 6, kh + 16, { dolgu: R.metin, dolguOpak: 0.5, kenar: R.metin, yaricap: 2 });
    yazi(x, `d = ${uzunlukYaz(s.d)}`, bx + bw / 2, ky - 14, vur === 'd' ? C.kisit : R.soluk, { boyut: 10, hiza: 'center' });
    // atım
    const faz = (CIsik * S.t) / s.yol / 1; // geçiş sayısı (zaman tam)
    const f = faz % 2;
    const u = f <= 1 ? f : 2 - f;
    const par = kis(1 + lnI / s.hedef, 0.08, 1);
    const px = bx + u * bw;
    const py = ky + kh / 2;
    isima(x, px, py, 8 + 36 * par, C.secili, 0.12 + 0.55 * par);
    dalga(x, px, py, 22, 3 + 12 * par, C.secili, { faz: faz * 14, kalin: 1.5 + par, yon: f <= 1 ? 1 : -1 });
    // zaman şeridi: t_s ve t_p
    const sy = ky + kh + 44;
    const tmax = Math.max(s.ts, s.tp) * 1.2;
    const X = (t: number) => bx + (t / tmax) * bw;
    cizgi(x, bx, sy + 20, bx + bw, sy + 20, R.cizgi, { opak: 0.7 });
    dikdortgen(x, bx, sy, (s.tp / tmax) * bw, 14, { dolgu: C.gradyan, dolguOpak: vur === 'tp' ? 0.7 : 0.4, yaricap: 4 });
    yazi(x, `kazanç süresi t_p = ${zamanYaz(s.tp)}`, bx + 6, sy + 7, R.metin, { boyut: 10 });
    cizgi(x, X(s.ts), sy - 8, X(s.ts), sy + 26, C.sonuc, { kalin: 2 });
    yazi(x, `t_s = ${zamanYaz(s.ts)}`, X(s.ts), sy - 16, vur === 'ts' ? C.sonuc : C.sonuc, { boyut: 10, hiza: 'center' });
    daire(x, X(Math.min(S.t, tmax)), sy + 20, 5, { dolgu: C.secili });
    // ln şiddet çubuğu
    const iy = sy + 54;
    dikdortgen(x, bx, iy, bw, 16, { kenar: R.cizgi, yaricap: 5, kenarOpak: 0.6 });
    dikdortgen(x, bx, iy, Math.max(4, (1 + lnI / s.hedef) * bw), 16, { dolgu: gelisti ? C.sonuc : C.secili, dolguOpak: 0.8, yaricap: 5 });
    yazi(x, 'ln (I / I_sat): −' + trSayi(s.hedef, 2) + ' … 0', bx, iy - 10, R.soluk, { boyut: 10 });
    yazi(x, `geçiş ${trSayi(Math.min(gecis, s.m), 3)} / ${trSayi(s.m, 3)}`, bx + bw, iy - 10, R.soluk, { boyut: 10, hiza: 'right' });
    const ok = s.tp >= s.ts;
    rozet(x, ok ? 'ışın gelişir' : 'kazanç çok kısa: ışın gelişmez', W - 8, 16, ok ? C.sonuc : C.gradyan, R.zemin, { hiza: 'right' });
    if (!ok && S.t > s.tp) yazi(x, 'pompa bitti, kazanç yok', bx + bw / 2, iy + 36, C.gradyan, { boyut: 11, hiza: 'center' });
  },
  dugme(ad) {
    if (ad === 'bastan') {
      S.t = 0;
    }
  },
  bicim(ad, v) {
    if (ad === 'x') return `${trSayi(v, 3)}× g_eşik`;
    if (ad === 'd') return uzunlukYaz(v);
    if (ad === 'tp') return zamanYaz(v);
    return trSayi(v, 3);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
