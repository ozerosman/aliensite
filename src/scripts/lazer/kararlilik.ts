// SAHNE: Rezonatör kararlılığı, g₁g₂ diyagramı (v0.16.3 · Araç 4). g_i = 1 − L/R_i; kararlı ⇔ 0 ≤ g₁g₂ ≤ 1. Sol: kovuktaki bir ışın
// (ABCD matrisleriyle) gidip geliyor; kararsızsa yükseliyor ve ayna açıklığından kaçıyor. Sağ: durum g₁g₂ düzleminde bir nokta.
// Ayna eğriliği 1/R (m⁻¹): artı = çukur, 0 = düzlem, eksi = tümsek. Spot boyutlar için λ = 633 nm alındı (şematik seçim).
import { kabukKur, type SahneKodu } from './kabuk';
import { cizgi, yazi, daire, dikdortgen, rozet, kis, rgba } from './cizim';
import { gParam, kararliKovuk, kovukDemeti } from './fizik';
import { trSayi, uzunlukYaz } from './bicim';

const LAM = 633e-9;
const S = { t: 0 };
const APERTUR = 0.5e-2; // ayna açıklığı yarıçapı (m), şematik

function izle(L: number, k1: number, k2: number) {
  // ışın: ayna 1'den başlıyor; r (m), eğim
  let r = 0.001, sl = 0.0045;
  const pts: { z: number; r: number; ayna: number }[] = [{ z: 0, r, ayna: 1 }];
  let escaped = false;
  for (let n = 0; n < 60 && !escaped; n++) {
    const ayna = n % 2 === 0 ? 2 : 1;
    r += sl * L;
    const kk = ayna === 2 ? k2 : k1;
    pts.push({ z: ayna === 2 ? L : 0, r, ayna });
    if (Math.abs(r) > APERTUR) escaped = true;
    sl -= 2 * kk * r;
  }
  return { pts, escaped };
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Düzlem noktası', nokta: 'secili', satirlar: [{ ad: 'g₁ = 1 − L/R₁', id: 'g1' }, { ad: 'g₂ = 1 − L/R₂', id: 'g2' }, { ad: 'g₁g₂', id: 'gg' }] },
    { baslik: 'Durum', nokta: 'sonuc', satirlar: [{ ad: 'kovuk', id: 'durum', sonuc: true }, { ad: 'ışın', id: 'isin' }] },
    { baslik: 'Kararlıysa demet (λ = 633 nm)', nokta: 'gradyan', satirlar: [{ ad: 'ayna 1 de w₁', id: 'w1' }, { ad: 'ayna 2 de w₂', id: 'w2' }, { ad: 'bel w₀', id: 'w0' }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('L', 0.5);
    k.ayarla('k1', 1);
    k.ayarla('k2', 1);
    S.t = 0;
  },
  girdi(k) {
    const L = k.deger('L'), k1 = k.deger('k1'), k2 = k.deger('k2');
    const g1 = 1 - L * k1, g2 = 1 - L * k2;
    const st = kararliKovuk(g1, g2);
    const { escaped, pts } = izle(L, k1, k2);
    k.formul(`\\parca{g1}{secili}{g_1} = 1 - \\dfrac{L}{R_1}, \\quad \\parca{g2}{secili}{g_2} = 1 - \\dfrac{L}{R_2}, \\qquad \\text{kararlı} \\;\\Longleftrightarrow\\; 0 \\le \\parca{gg}{sonuc}{g_1 g_2} \\le 1`);
    let w1 = '—', w2 = '—', w0 = '—';
    if (st && g1 * g2 > 0 && g1 * g2 < 1) {
      const d = kovukDemeti(g1, g2, L, LAM);
      w1 = uzunlukYaz(d.w1); w2 = uzunlukYaz(d.w2); w0 = isFinite(d.w0) ? uzunlukYaz(d.w0) : '—';
    } else if (st && g1 === 0 && g2 === 0) {
      const d = kovukDemeti(0, 0, L, LAM);
      w1 = uzunlukYaz(d.w1); w2 = uzunlukYaz(d.w2); w0 = uzunlukYaz(d.w0);
    }
    k.hud({ g1: trSayi(g1, 3), g2: trSayi(g2, 3), gg: trSayi(g1 * g2, 3), durum: st ? (g1 * g2 === 0 || g1 * g2 === 1 ? 'sınırda (marjinal)' : 'kararlı') : 'kararsız', isin: escaped ? `${pts.length - 1}. çarpışmada kaçıyor` : 'kovukta kalıyor', w1, w2, w0 });
    k.saatMetin('');
  },
  ilerle(dt, k) {
    S.t += dt * 3;
    k.saatMetin(`ışın: ${Math.max(0, Math.floor(S.t))}. geçiş`);
  },
  ciz({ x, W, H, C, R }, k) {
    const L = k.deger('L'), k1 = k.deger('k1'), k2 = k.deger('k2');
    const g1 = 1 - L * k1, g2 = 1 - L * k2;
    const st = kararliKovuk(g1, g2);
    // ── sol: kovuk ve ışın
    const sw = W * 0.56;
    const a0 = 40, a1 = sw - 30, yc = H * 0.46, ph = H * 0.30;
    const pz = (z: number) => a0 + (z / L) * (a1 - a0);
    const pr = (r: number) => yc - (r / APERTUR) * ph;
    // aynalar
    for (const [zz, kk, ad, renk] of [[0, k1, 'ayna 1', C.gradyan], [L, k2, 'ayna 2', C.secili]] as const) {
      const sag = zz === 0 ? 1 : -1;
      x.beginPath();
      for (let i = -20; i <= 20; i++) {
        const r = (i / 20) * APERTUR;
        const xx = pz(zz) + sag * Math.min(40, (kk * r * r) / 2 / L * (a1 - a0));
        i === -20 ? x.moveTo(xx, pr(r)) : x.lineTo(xx, pr(r));
      }
      x.strokeStyle = renk;
      x.lineWidth = 3;
      x.stroke();
      yazi(x, `${ad}: 1/R = ${trSayi(kk, 3)} m⁻¹`, pz(zz), yc + ph + 22, renk, { boyut: 10, hiza: zz === 0 ? 'left' : 'right' });
    }
    cizgi(x, a0, yc, a1, yc, R.cizgi, { kesikli: true, opak: 0.5 });
    cizgi(x, a0, pr(APERTUR), a1, pr(APERTUR), C.kisit, { opak: 0.3, kesikli: true });
    cizgi(x, a0, pr(-APERTUR), a1, pr(-APERTUR), C.kisit, { opak: 0.3, kesikli: true });
    yazi(x, 'ayna açıklığı', a1, pr(APERTUR) - 8, C.kisit, { boyut: 10, hiza: 'right' });
    const { pts, escaped } = izle(L, k1, k2);
    const ilerleme = Math.max(0, S.t) % (pts.length + 6);
    const dur = Math.min(ilerleme, pts.length - 1);
    x.beginPath();
    x.moveTo(pz(pts[0].z), pr(pts[0].r));
    let son = { x: pz(pts[0].z), y: pr(pts[0].r) };
    for (let i = 1; i <= Math.floor(dur); i++) { x.lineTo(pz(pts[i].z), pr(pts[i].r)); son = { x: pz(pts[i].z), y: pr(pts[i].r) }; }
    const fr = dur - Math.floor(dur);
    if (Math.floor(dur) < pts.length - 1) {
      const A = pts[Math.floor(dur)], B = pts[Math.floor(dur) + 1];
      son = { x: pz(A.z + (B.z - A.z) * fr), y: pr(A.r + (B.r - A.r) * fr) };
      x.lineTo(son.x, son.y);
    }
    x.strokeStyle = rgba(C.sonuc, 0.9);
    x.lineWidth = 1.6;
    x.stroke();
    daire(x, son.x, kis(son.y, 4, H - 4), 4, { dolgu: C.sonuc });
    rozet(x, escaped ? 'ışın kovuktan kaçıyor' : 'ışın kovukta kalıyor', a1, 18, escaped ? C.gradyan : C.sonuc, R.zemin, { hiza: 'right', boyut: 10 });
    // ── sağ: g₁g₂
    const gx0 = sw + 34, gw = W - gx0 - 24, gh = Math.min(H - 80, gw);
    const gy0 = 36;
    const G = 2.2;
    const tx = (g: number) => gx0 + ((g + G) / (2 * G)) * gw;
    const ty = (g: number) => gy0 + gh - ((g + G) / (2 * G)) * gh;
    dikdortgen(x, gx0, gy0, gw, gh, { kenar: R.cizgi, yaricap: 4, kenarOpak: 0.6 });
    // kararlı bölge: 0 ≤ g1g2 ≤ 1
    x.fillStyle = rgba(C.sonuc, 0.14);
    for (const sg of [1, -1]) {
      // 0 ≤ g1g2 ≤ 1 bölgesi: eksenler ile hiperbol arası; kare kırpılır
      x.save();
      x.beginPath();
      x.rect(gx0, gy0, gw, gh);
      x.clip();
      x.beginPath();
      x.moveTo(tx(0), ty(sg * G));
      x.lineTo(tx(sg * (1 / G)), ty(sg * G));
      for (let i = 0; i <= 60; i++) {
        const g = sg * (1 / G + (i / 60) * (G - 1 / G));
        x.lineTo(tx(g), ty(sg / Math.abs(g)));
      }
      x.lineTo(tx(sg * G), ty(0));
      x.lineTo(tx(0), ty(0));
      x.closePath();
      x.fill();
      x.restore();
    }
    cizgi(x, tx(0), gy0, tx(0), gy0 + gh, R.metin, { opak: 0.6 });
    cizgi(x, gx0, ty(0), gx0 + gw, ty(0), R.metin, { opak: 0.6 });
    for (const sg of [1, -1]) {
      x.beginPath();
      for (let i = 0; i <= 80; i++) {
        const g = sg * (1 / G + (i / 80) * (G - 1 / G));
        i ? x.lineTo(tx(g), ty(sg / Math.abs(g))) : x.moveTo(tx(g), ty(sg / Math.abs(g)));
      }
      x.strokeStyle = C.kisit;
      x.lineWidth = 1.6;
      x.stroke();
    }
    yazi(x, 'g₁', gx0 + gw - 4, ty(0) - 8, R.soluk, { boyut: 10, hiza: 'right' });
    yazi(x, 'g₂', tx(0) + 6, gy0 + 8, R.soluk, { boyut: 10 });
    yazi(x, 'g₁g₂ = 1', tx(1.5) , ty(0.667) - 10, C.kisit, { boyut: 10 });
    const ozel: [string, number, number][] = [['düzlem', 1, 1], ['konfokal', 0, 0], ['eşmerkezli', -1, -1], ['yarıküre', 1, 0]];
    for (const [ad, a, b] of ozel) {
      daire(x, tx(a), ty(b), 3, { dolgu: R.soluk });
      yazi(x, ad, tx(a) + (ad === 'konfokal' ? -6 : a > 0.5 ? -6 : 6), ty(b) + (ad === 'konfokal' ? 14 : ad === 'yarıküre' ? -8 : 12), R.soluk, { boyut: 9, hiza: ad === 'konfokal' || a > 0.5 ? 'right' : 'left' });
    }
    const px = kis(g1, -G, G), py = kis(g2, -G, G);
    daire(x, tx(px), ty(py), 6, { dolgu: st ? C.sonuc : C.gradyan, kenar: R.metin });
    if (px !== g1 || py !== g2) yazi(x, '(sınır dışı)', tx(px) - (tx(px) > gx0 + gw - 60 ? 8 : 0), ty(py) - 12, C.gradyan, { boyut: 9, hiza: tx(px) > gx0 + gw - 60 ? 'right' : 'center' });
    rozet(x, st ? 'kararlı bölge' : 'kararsız', gx0, 18, st ? C.sonuc : C.gradyan, R.zemin, { hiza: 'left', boyut: 10 });
  },
  dugme(ad, k) {
    k.ayarla('L', 0.5);
    const v = { duzlem: [0, 0], konfokal: [2, 2], esmerkezli: [4, 4], yarikure: [0, 2] }[ad];
    if (v) { k.ayarla('k1', v[0]); k.ayarla('k2', v[1]); S.t = 0; }
  },
  bicim(ad, v) {
    return ad === 'L' ? `${trSayi(v * 100, 3)} cm` : `${trSayi(v, 3)} m⁻¹`;
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
