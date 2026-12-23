// SAHNE: Gauss demeti ve ABCD yasası (v0.16.3 · Araç 4). Kip "demet": w(z), R(z), z₀, ıraksama. Kip "mercek": q = z + i z₀ demet parametresi
// ince mercekten ABCD yasasıyla geçiyor, yeni bel ve z₀ çıkıyor. Dikey eksen w₀ biriminde, boyuna eksen z₀ biriminde çizildi;
// çizimde z₀ ≈ 3,3 w₀ alındı (gerçekte z₀ ≫ w₀; yoksa demet iğne gibi görünür). HUD'daki sayılar gerçek.
import { kabukKur, type SahneKodu } from './kabuk';
import { cizgi, yazi, daire, rozet, rgba } from './cizim';
import { rayleigh, iraksamaAcisi, belYaricapi, qAbcd, matMercek } from './fizik';
import { trSayi, uzunlukYaz, aciYaz } from './bicim';

const S = { faz: 0 };
const THETA_V = 0.3; // çizimdeki ıraksama (w₀/z₀)

function geo(W: number, H: number) {
  const pxW = H * 0.085;
  const pxZ = pxW / THETA_V;
  return { pxW, pxZ };
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Demet', nokta: 'gradyan', satirlar: [{ ad: 'bel yarıçapı w₀', id: 'w0' }, { ad: 'Rayleigh uzunluğu z₀', id: 'z0' }, { ad: 'ıraksama θ = λ / π w₀', id: 'th' }] },
    { baslik: 'z₀ noktasında', nokta: 'secili', satirlar: [{ ad: 'w(z₀) = √2 w₀', id: 'wz' }, { ad: 'R(z₀) = 2 z₀', id: 'rz' }] },
    { baslik: 'Mercek sonrası', nokta: 'sonuc', satirlar: [{ ad: 'yeni bel w₀′', id: 'w0n' }, { ad: 'bel, mercekten uzaklık', id: 'dn' }, { ad: 'yeni z₀′', id: 'z0n' }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('lam', 633e-9);
    k.ayarla('w0', 300e-6);
    k.ayarla('s', 1);
    k.ayarla('f', 0.8);
  },
  girdi(k) {
    const lam = k.deger('lam'), w0 = k.deger('w0');
    const z0 = rayleigh(w0, lam);
    k.formul(
      k.kip === 'demet'
        ? `\\parca{w}{gradyan}{w(z)} = w_0\\sqrt{1 + (z/z_0)^2}, \\quad \\parca{R}{secili}{R(z)} = z\\left[1 + (z_0/z)^2\\right], \\quad \\parca{z0}{sonuc}{z_0} = \\dfrac{\\pi n w_0^2}{\\lambda}, \\quad \\dfrac{1}{q} = \\dfrac{1}{R} - i\\dfrac{\\lambda}{\\pi n w^2}`
        : `q = z + i z_0, \\qquad \\parca{q2}{sonuc}{q_2} = \\dfrac{A q_1 + B}{C q_1 + D}, \\quad \\begin{pmatrix} A & B \\\\ C & D \\end{pmatrix}_{mercek} = \\begin{pmatrix} 1 & 0 \\\\ -1/f & 1 \\end{pmatrix}`,
    );
    let w0n = '—', dn = '—', z0n = '—';
    if (k.kip === 'mercek') {
      const s = k.deger('s') * z0, f = k.deger('f') * z0;
      const q2 = qAbcd({ re: s, im: z0 }, matMercek(f));
      w0n = uzunlukYaz(belYaricapi(q2.im, lam)); dn = uzunlukYaz(Math.abs(q2.re)) + (q2.re > 0 ? ' (mercekten önce)' : ''); z0n = uzunlukYaz(q2.im);
    }
    k.hud({ w0: uzunlukYaz(w0), z0: uzunlukYaz(z0), th: aciYaz(iraksamaAcisi(w0, lam)), wz: uzunlukYaz(w0 * Math.SQRT2), rz: uzunlukYaz(2 * z0), w0n, dn, z0n });
  },
  ilerle(dt) {
    S.faz += dt * 0.35;
  },
  ciz({ x, W, H, C, R }, k) {
    const { pxW, pxZ } = geo(W, H);
    const yc = H * 0.5;
    const s = k.kip === 'mercek' ? k.deger('s') : 0;
    const zSol = -1.6;
    const px = (z: number) => 40 + (z - zSol) * pxZ;
    const zOf = (xp: number) => (xp - 40) / pxZ + zSol;
    // belirleyici fonksiyonlar (z₀ birimi, w₀ birimi)
    let wAt: (z: number) => number;
    let sonraLens = { z0: 1, belZ: 0, w0: 1 };
    if (k.kip === 'mercek') {
      const f = k.deger('f');
      const q2 = qAbcd({ re: s, im: 1 }, matMercek(f));
      sonraLens = { z0: q2.im, belZ: s - q2.re, w0: Math.sqrt(q2.im) };
      wAt = (z) => (z <= s ? Math.sqrt(1 + z * z) : sonraLens.w0 * Math.sqrt(1 + ((z - sonraLens.belZ) / sonraLens.z0) ** 2));
    } else wAt = (z) => Math.sqrt(1 + z * z);
    // yoğunluk gölgesi
    const aTop = (z: number) => Math.min(Math.max((1 / (wAt(z) ** 2)) * 0.95, 0.1), 0.95);
    for (let xp = 0; xp < W; xp += 3) {
      const z = zOf(xp);
      const w = wAt(z) * pxW;
      const g = x.createLinearGradient(0, yc - 3 * w, 0, yc + 3 * w);
      for (let i = 0; i <= 12; i++) {
        const u = -3 + (6 * i) / 12;
        g.addColorStop(i / 12, rgba(C.gradyan, aTop(z) * Math.exp(-2 * u * u) * 0.9));
      }
      x.fillStyle = g;
      x.fillRect(xp, yc - 3 * w, 3, 6 * w);
    }
    // zarf
    for (const sgn of [-1, 1]) {
      x.beginPath();
      for (let xp = 0; xp <= W; xp += 3) {
        const yy = yc + sgn * wAt(zOf(xp)) * pxW;
        xp ? x.lineTo(xp, yy) : x.moveTo(xp, yy);
      }
      x.strokeStyle = C.gradyan;
      x.lineWidth = 1.8;
      x.stroke();
    }
    // ışık yolu ve z₀, bel
    cizgi(x, 0, yc, W, yc, R.cizgi, { opak: 0.4, kesikli: true });
    for (const sgn of [-1, 1]) cizgi(x, px(0), yc, W, yc + sgn * (W - px(0)) * THETA_V, C.kisit, { opak: 0.45, kesikli: true });
    yazi(x, 'kesikli: uzak alan asimptotu (θ)', W - 10, 18, C.kisit, { boyut: 10, hiza: 'right' });
    // dalga cepheleri (z̃ birimi; görsel dalga boyu 0,45 z₀; Gouy dahil)
    const lamV = 0.45;
    for (let m = -8; m <= 14; m++) {
      let z = lamV * (m + S.faz);
      for (let it = 0; it < 4; it++) z = lamV * (m + S.faz + Math.atan(z) / (2 * Math.PI));
      if (k.kip === 'mercek' && z > s) continue;
      const Rr = z === 0 ? 1e9 : z * (1 + 1 / (z * z));
      const w = wAt(z);
      x.beginPath();
      for (let i = -24; i <= 24; i++) {
        const u = (i / 24) * 1.6 * w * pxW;
        const xp = px(z) - u * u / (2 * Rr * pxZ);
        i === -24 ? x.moveTo(xp, yc + u) : x.lineTo(xp, yc + u);
      }
      x.strokeStyle = rgba(C.secili, 0.55);
      x.lineWidth = 1.1;
      x.stroke();
    }
    // belirteçler
    daire(x, px(0), yc, 3.5, { dolgu: C.sonuc });
    yazi(x, 'bel (w₀)', px(0), yc + pxW + 14, C.sonuc, { boyut: 10, hiza: 'center' });
    for (const zz of [-1, 1]) {
      if (k.kip === 'mercek' && zz > s) continue;
      cizgi(x, px(zz), yc - wAt(zz) * pxW - 8, px(zz), yc + wAt(zz) * pxW + 8, C.secili, { opak: 0.5, kesikli: true });
      yazi(x, zz < 0 ? '−z₀' : 'z₀', px(zz), yc - wAt(zz) * pxW - 16, C.secili, { boyut: 10, hiza: 'center' });
    }
    if (k.kip === 'mercek') {
      const f = k.deger('f');
      const lx = px(s), lh = Math.max(wAt(s) * pxW + 24, 70);
      x.beginPath();
      x.ellipse(lx, yc, 7, lh, 0, 0, Math.PI * 2);
      x.fillStyle = rgba(C.secili, 0.18);
      x.fill();
      x.strokeStyle = C.secili;
      x.lineWidth = 1.6;
      x.stroke();
      yazi(x, `mercek f = ${trSayi(f, 3)} z₀`, lx, yc - lh - 10, C.secili, { boyut: 10, hiza: 'center' });
      const bz = sonraLens.belZ;
      if (bz > s) {
        daire(x, px(bz), yc, 3.5, { dolgu: C.sonuc });
        yazi(x, `yeni bel w₀′ = ${trSayi(sonraLens.w0, 3)} w₀`, px(bz), yc + sonraLens.w0 * pxW + 18, C.sonuc, { boyut: 10, hiza: 'center' });
      }
      rozet(x, bz > s ? 'mercekten sonra gerçek bel' : 'bel mercekten önce (sanal): demet ıraksıyor', 12, H - 16, C.sonuc, R.zemin, { hiza: 'left', boyut: 10 });
    }
  },
  bicim(ad, v) {
    if (ad === 'lam') return `${trSayi(v * 1e9, 4)} nm`;
    if (ad === 'w0') return uzunlukYaz(v);
    return `${trSayi(v, 3)} z₀`;
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
