// SAHNE: Çıkış gücü ve en iyi çıkış aynası (v0.16.1 · Araç 2). İki özdeş ayna, kayıp a, geçirgenlik t, g_th L = a + t.
// Kovuk içinde I_ss = (g₀L/(a+t) − 1) I_sat, çıkıştaki şiddet I_t = (I_ss / 2) t. Kip "pompa": çıkış pompayla eşikte kırılan
// doğru boyunca artar. Kip "ayna": çıkış t'ye göre bir tepeden geçer; tepe t_opt = √(g₀La) − a'dadır.
import { kabukKur, type SahneKodu } from './kabuk';
import { dikdortgen, daire, dalga, yazi, cizgi, rgba, kis, rozet } from './cizim';
import { C as CIsik, cikisSiddeti, enIyiGecirgenlik, enIyiCikis, turSuresi } from './fizik';
import { trSayi } from './bicim';

const S = { t: 0 };
const yuzde = (v: number) => `%${trSayi(v * 100, 3)}`;

// Kipe göre (g₀L, a, t) üçlüsü: pompa kipinde g₀L = r (a + t)
function durum(k: { kip: string; deger(a: string): number }) {
  const a = k.deger('a');
  const t = k.deger('t');
  const g0L = k.kip === 'pompa' ? k.deger('r') * (a + t) : k.deger('g0l');
  const r = g0L / (a + t);
  const Iss = Math.max(0, r - 1);
  const It = cikisSiddeti(g0L, a, t, 1);
  const topt = enIyiGecirgenlik(g0L, a);
  return { a, t, g0L, r, Iss, It, topt, Itopt: enIyiCikis(g0L, a, 1), esik: Math.max(0, g0L - a) };
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Kovuk', nokta: 'kisit', satirlar: [{ ad: 'g₀L', id: 'g0l' }, { ad: 'kayıp a', id: 'a' }, { ad: 'g₀L / (a+t)', id: 'r' }] },
    { baslik: 'Şiddet (I_sat biriminde)', nokta: 'secili', satirlar: [{ ad: 'kovukta I_ss', id: 'iss' }, { ad: 'çıkışta I_t', id: 'it', sonuc: true }] },
    { baslik: 'En iyi ayna', nokta: 'sonuc', satirlar: [{ ad: 't_opt', id: 'topt', sonuc: true }, { ad: 'I_t en çok', id: 'itopt' }] },
  ],
  dongu: (k) => turSuresi(k.on.amp.d, k.on.amp.L, 1, k.on.amp.eta) * 5,
  onAyar(k) {
    k.ayarla('r', 3);
    k.ayarla('g0l', 0.3);
    k.ayarla('a', 0.01);
    k.ayarla('t', 0.045);
    S.t = 0;
  },
  girdi(k) {
    const s = durum(k);
    k.formul(
      k.kip === 'pompa'
        ? `\\parca{it}{sonuc}{I_t} = \\dfrac{\\parca{t}{kisit}{t}}{2}\\left[\\dfrac{g_0 L}{a + t} - 1\\right] I_{sat}, \\qquad \\dfrac{g_0 L}{a+t} = \\parca{r}{gradyan}{\\dfrac{P}{P_{th}}}`
        : `\\parca{it}{sonuc}{I_t} = \\dfrac{I_{sat}}{2}\\left[\\dfrac{\\parca{g0l}{kisit}{g_0 L}}{\\parca{a}{kisit}{a} + \\parca{t}{kisit}{t}} - 1\\right] t, \\qquad \\parca{topt}{sonuc}{t_{opt}} = \\sqrt{g_0 L\\,a} - a`,
    );
    k.hud({
      g0l: trSayi(s.g0L, 3),
      a: yuzde(s.a),
      r: trSayi(s.r, 3),
      iss: trSayi(s.Iss, 3),
      it: trSayi(s.It, 3),
      topt: s.topt > 0 ? yuzde(s.topt) : 'eşik altı',
      itopt: trSayi(s.Itopt, 3),
    });
  },
  ilerle(dt, k) {
    S.t += dt;
    const T = kod.dongu(k);
    if (S.t > T) S.t -= T;
    k.saat(S.t);
  },
  ciz({ x, W, H, C, R }, k) {
    const s = durum(k);
    const vur = k.vurgu;
    const pompa = k.kip === 'pompa';
    // --- üst: kovuk ---
    const bx = 56;
    const bw = W - bx - 130;
    const cy = 58;
    const ch = Math.min(70, H * 0.17);
    dikdortgen(x, bx, cy, bw, ch, { kenar: R.cizgi, dolgu: R.zemin, dolguOpak: 0.3 });
    const gw = bw * 0.5;
    const ort = Math.max(0.12, s.Iss > 0 ? kis(Math.log10(1 + s.Iss) / 1.2, 0.12, 1) : 0.05);
    dikdortgen(x, bx + (bw - gw) / 2, cy + 6, gw, ch - 12, { dolgu: C.kisit, dolguOpak: 0.1 + 0.25 * ort, kenar: C.kisit, kenarOpak: 0.5, yaricap: 4 });
    dikdortgen(x, bx - 4, cy - 8, 8, ch + 16, { dolgu: R.metin, dolguOpak: 0.7, yaricap: 2 });
    dikdortgen(x, bx + bw - 4, cy - 8, 8, ch + 16, { dolgu: R.metin, dolguOpak: 0.3 + 0.4 * (1 - s.t), kenar: C.sonuc, kenarOpak: vur === 't' ? 1 : 0.5, yaricap: 2 });
    yazi(x, 'R ≈ 1', bx, cy - 16, R.soluk, { boyut: 10, hiza: 'center' });
    yazi(x, `t = ${yuzde(s.t)}`, bx + bw, cy - 16, vur === 't' ? C.sonuc : R.soluk, { boyut: 10, hiza: 'center' });
    // gidip gelen dalgalar (kalınlık I_ss ile), çıkıştan çıkan demet (kalınlık I_t ile)
    const T = kod.dongu(k);
    const fz = (S.t / T) * 5;
    const sag = (fz % 1) * bw;
    const sol = bw - sag;
    const py = cy + ch / 2;
    const gen = 2 + 11 * ort;
    dalga(x, bx + sag, py - 5, 26, gen, C.secili, { faz: fz * 18, kalin: 1.4 + 1.6 * ort, yon: 1 });
    dalga(x, bx + sol, py + 5, 26, gen, C.secili, { faz: -fz * 18, kalin: 1.4 + 1.6 * ort, yon: -1 });
    if (s.It > 0) {
      const o = kis(Math.log10(1 + s.It * 8) / 1.4, 0.05, 1);
      const ox = bx + bw + 8 + ((fz * 1.7) % 1) * 90;
      x.fillStyle = rgba(C.sonuc, 0.12 + 0.4 * o);
      x.fillRect(bx + bw + 6, py - 2 - 8 * o, 100, 4 + 16 * o);
      dalga(x, ox, py, 28, 2 + 9 * o, C.sonuc, { faz: fz * 18, kalin: 1.4 + 1.6 * o });
    }
    yazi(x, 'çıkış', bx + bw + 56, cy + ch + 20, C.sonuc, { boyut: 10, hiza: 'center' });
    // --- alt: grafik ---
    const gx = bx + 6;
    const gw2 = W - gx - 40;
    const gy = cy + ch + 56;
    const gh = H - gy - 34;
    dikdortgen(x, gx, gy, gw2, gh, { kenar: R.cizgi, yaricap: 6, kenarOpak: 0.6 });
    const n = 160;
    if (pompa) {
      const rMax = 6;
      const yMax = Math.max(0.05, ((rMax - 1) * s.t) / 2) * 1.15;
      const X = (v: number) => gx + (v / rMax) * gw2;
      const Y = (v: number) => gy + gh - (v / yMax) * gh;
      cizgi(x, X(1), gy, X(1), gy + gh, C.kisit, { kesikli: true, opak: 0.7 });
      yazi(x, 'eşik P_th', X(1) + 6, gy + 12, C.kisit, { boyut: 10 });
      cizgi(x, X(0), Y(0), X(1), Y(0), C.sonuc, { kalin: 2.6 });
      cizgi(x, X(1), Y(0), X(rMax), Y((rMax - 1) * s.t / 2), C.sonuc, { kalin: 2.6 });
      cizgi(x, X(s.r), gy, X(s.r), gy + gh, C.gradyan, { kesikli: true, opak: 0.6 });
      daire(x, X(s.r), Y(s.It), 5.5, { dolgu: C.sonuc });
      yazi(x, 'çıkış I_t / I_sat', gx + 8, gy + 12, R.soluk, { boyut: 10 });
      yazi(x, 'pompa P / P_th →', gx, gy + gh + 14, R.soluk, { boyut: 10 });
      yazi(x, 'eşiğin üstünde çıkış doğrusal artıyor', X(3.2), Y(((3.2 - 1) * s.t) / 2) - 14, C.sonuc, { boyut: 10, hiza: 'center' });
    } else {
      const tMax = Math.max(s.esik, 0.02);
      const tEks = Math.min(tMax, 0.5);
      const egri = (t: number) => cikisSiddeti(s.g0L, s.a, t, 1);
      const yMax = Math.max(1e-6, s.Itopt) * 1.25;
      const X = (v: number) => gx + (v / tEks) * gw2;
      const Y = (v: number) => gy + gh - (v / yMax) * gh;
      x.strokeStyle = C.sonuc;
      x.lineWidth = 2.6;
      x.beginPath();
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * tEks;
        i ? x.lineTo(X(t), Y(egri(t))) : x.moveTo(X(t), Y(egri(t)));
      }
      x.stroke();
      if (s.topt > 0 && s.topt < tEks) {
        cizgi(x, X(s.topt), gy, X(s.topt), gy + gh, C.sonuc, { kesikli: true, opak: 0.8 });
        daire(x, X(s.topt), Y(s.Itopt), 6, { kenar: C.sonuc, kalin: 2 });
        yazi(x, `t_opt = ${yuzde(s.topt)}`, X(s.topt) + 8, gy + 14, C.sonuc, { boyut: 10 });
      }
      if (s.t <= tEks) {
        cizgi(x, X(s.t), gy, X(s.t), gy + gh, C.gradyan, { kesikli: true, opak: 0.7 });
        daire(x, X(s.t), Y(s.It), 5.5, { dolgu: C.gradyan });
      }
      yazi(x, 'çıkış I_t / I_sat', gx + 8, gy + 12, R.soluk, { boyut: 10 });
      yazi(x, `geçirgenlik t →  (0 … ${yuzde(tEks)})`, gx, gy + gh + 14, R.soluk, { boyut: 10 });
      yazi(x, 't → 0: ışık çıkamıyor', gx + 10, gy + gh - 12, R.soluk, { boyut: 10 });
      yazi(x, 't çok büyük: eşik yükseliyor, ışık doymuyor', gx + gw2 - 8, gy + gh - 12, R.soluk, { boyut: 10, hiza: 'right' });
    }
    rozet(x, s.r > 1 ? 'eşiğin üstü' : 'eşiğin altı: çıkış yok', W - 8, 16, s.r > 1 ? C.sonuc : R.soluk, R.zemin, { hiza: 'right' });
  },
  bicim(ad, v) {
    if (ad === 'a' || ad === 't') return yuzde(v);
    if (ad === 'r') return `${trSayi(v, 3)}× eşik`;
    return trSayi(v, 3);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
