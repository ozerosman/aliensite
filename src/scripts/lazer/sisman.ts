// SAHNE: Şişman-kısa ve sıska-uzun ortam, yan yana (v0.16.1). İki ortam aynı hacimde ve aynı anda çalışıyor.
// Ortamın içinde rastgele noktalarda atomlar rastgele yönlere kısa ışık parçaları (ışınlar) salıyor; her ışın c/n hızıyla
// ilerliyor ve ortamda aldığı yol ℓ kadar kazanç görüyor: ln(I/I₀) = g·ℓ. ℓ = L_sat'a ulaşan ışın doyuma çıkar (en parlak ve
// en kalın), yan duvara erken çarpan ışın sönük kalıp ortamdan çıkar ve kaybolur. Ortamın ucundan çıkan ışınlar demeti
// oluşturuyor; açıları canlı ölçülüyor. Fizik gerçek koordinatta (d_a = 1, L_sat = r) hesaplanır; yalnız çizimde enine ölçek
// büyütülmüştür (aksi halde r = 1000'de ortam bir çizgi olurdu).
import { kabukKur, type SahneKodu, type Kabuk } from './kabuk';
import { rastgele, dikdortgen, cizgi, yazi, isima, karis, kis } from './cizim';
import { doyumUssu, gecisSuresi, iraksama } from './fizik';
import { aciYaz, bilimsel, trSayi, uzunlukYaz } from './bicim';

const MAKS_ISIN = 900;
// Bir geçiş süresinde doğan ışın sayısı: sıska ortamda eksen boyunca giden ışın çok seyrek, bu yüzden daha çok ışın doğuyor.
const YAYIM = [90, 900];
const PENCERE = 48; // ölçüm penceresi: son çıkan ışınlar

interface Isin { x0: number; y0: number; c: number; s: number; sn: number; ls: number; sag: boolean; son: number; u: number }
interface Ortam { r: number; isin: Isin[]; cikan: { a: number; u: number }[]; birikim: number }

const S = { t: 0, rng: rastgele(31), o: [{ r: 1, isin: [], cikan: [], birikim: 0 }, { r: 100, isin: [], cikan: [], birikim: 0 }] as Ortam[] };

/** Karşılaştırılan çift: kaydırıcı sıska ortamın L_sat/d_a'sı; şişman ortamınki r^(1/4) (en az 1). */
const cift = (k: Kabuk): [number, number] => {
  const r = k.deger('oran');
  return [Math.max(1, Math.pow(r, 0.25)), r];
};

function topla() {
  S.t = 0;
  for (const m of S.o) {
    m.isin = [];
    m.cikan = [];
    m.birikim = 0;
  }
}

/** Gerçek koordinatta yeni ışın: d_a = 1 (enine −½…½), boyuna 0…r. */
function dogur(m: Ortam): Isin {
  const x0 = S.rng() * m.r;
  const y0 = S.rng() - 0.5;
  const a = (S.rng() - 0.5) * 2 * Math.PI; // her yöne
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const tx = c > 1e-9 ? (m.r - x0) / c : c < -1e-9 ? -x0 / c : 1e9;
  const ty = sn > 1e-9 ? (0.5 - y0) / sn : sn < -1e-9 ? (-0.5 - y0) / sn : 1e9;
  const ls = Math.min(tx, ty);
  return { x0, y0, c, s: 0, sn, ls, sag: tx < ty && c > 0, son: 0, u: 0 };
}

function olcum(m: Ortam) {
  const iyi = m.cikan.filter((e) => e.u >= 0.25);
  // Ölçecek yeterli ışın yoksa (üçten az) kuram değeri gösterilir: ıraksama ≈ d_a / L_sat.
  if (iyi.length < 3) return { aralik: iraksama(m.r), irak: iraksama(m.r), kuram: true };
  const aralik = Math.max(...iyi.map((e) => Math.abs(e.a)));
  let pay = 0;
  let payda = 0;
  for (const e of iyi) {
    pay += e.u * e.a * e.a;
    payda += e.u;
  }
  return { aralik, irak: Math.sqrt(pay / payda), kuram: false };
}

const aralikYaz = (v: number, kuram: boolean) => `±${aciYaz(v)}${kuram ? ' (kuram)' : ''}`;
const irakYaz = (v: number, kuram: boolean) => `${aciYaz(v)}${kuram ? ' (kuram)' : ''}`;

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Şişman-kısa', nokta: 'gradyan', satirlar: [{ ad: 'L_sat / d_a', id: 'r1' }, { ad: 'L_sat · d_a', id: 'b1' }, { ad: 'uca ulaşanların açı aralığı', id: 'a1' }, { ad: 'demetin ıraksaması', id: 'i1', sonuc: true }] },
    { baslik: 'Sıska-uzun', nokta: 'secili', satirlar: [{ ad: 'L_sat / d_a', id: 'r2' }, { ad: 'L_sat · d_a', id: 'b2' }, { ad: 'uca ulaşanların açı aralığı', id: 'a2' }, { ad: 'demetin ıraksaması', id: 'i2', sonuc: true }] },
  ],
  dongu(k) {
    const [, r2] = cift(k);
    return gecisSuresi(doyumUssu(r2) / k.on.amp.gth, k.on.n) * 1.6;
  },
  onAyar(k) {
    k.ayarla('oran', 100);
    topla();
  },
  girdi(k) {
    const [r1, r2] = cift(k);
    S.o[0].r = r1;
    S.o[1].r = r2;
    const g = k.on.amp.gth;
    const x1 = doyumUssu(r1);
    const x2 = doyumUssu(r2);
    k.formul(
      `\\parca{i}{secili}{I} = I_0\\,e^{\\,\\parca{g}{sonuc}{g}\\,\\parca{l}{kisit}{\\ell}} \\;\\Rightarrow\\; \\parca{u}{kisit}{\\ell = L_{sat}} \\text{ olan ışın doyar}, \\qquad e^{x} = 16\\left(\\dfrac{\\parca{lsat}{kisit}{L_{sat}}}{\\parca{da}{kisit}{d_a}}\\right)^{2}, \\quad \\text{ıraksama} \\approx \\dfrac{d_a}{L_{sat}}`,
    );
    k.hud({
      r1: trSayi(r1, 3),
      b1: `${uzunlukYaz(x1 / g)} · ${uzunlukYaz(x1 / g / r1)}`,
      r2: trSayi(r2, 3),
      b2: `${uzunlukYaz(x2 / g)} · ${uzunlukYaz(x2 / g / r2)}`,
    });
    topla();
  },
  ilerle(dt, k) {
    const [r1, r2] = cift(k);
    S.t += dt;
    k.saat(S.t);
    const g = k.on.amp.gth;
    const olc = [r1, r2];
    for (let i = 0; i < 2; i++) {
      const m = S.o[i];
      m.r = olc[i];
      const Tm = gecisSuresi(doyumUssu(m.r) / g, k.on.n); // bu ortamın geçiş süresi
      const v = m.r / Tm; // gerçek koordinatta hız (L = r birim)
      m.birikim += (dt / Tm) * YAYIM[i];
      while (m.birikim >= 1 && m.isin.length < MAKS_ISIN) {
        m.birikim -= 1;
        m.isin.push(dogur(m));
      }
      if (m.birikim > 3) m.birikim = 0;
      for (const q of m.isin) {
        q.s += v * dt;
        q.u = kis(Math.min(q.s, q.ls) / m.r, 0, 1);
        if (q.son === 0 && q.s >= q.ls) {
          q.son = 1;
          if (q.sag) {
            m.cikan.push({ a: Math.atan2(q.sn, q.c), u: q.u });
            if (m.cikan.length > PENCERE) m.cikan.shift();
          }
        }
        if (q.son > 0) q.son += (dt / Tm) * (q.sag ? 0.9 : 3);
      }
      m.isin = m.isin.filter((q) => q.son < 1.9);
    }
    const a = olcum(S.o[0]);
    const b = olcum(S.o[1]);
    k.hud({ a1: aralikYaz(a.aralik, a.kuram), i1: irakYaz(a.irak, a.kuram), a2: aralikYaz(b.aralik, b.kuram), i2: irakYaz(b.irak, b.kuram) });
  },
  ciz({ x, W, H, C, R }, k) {
    const [r1, r2] = cift(k);
    const vur = k.vurgu;
    const bx = 56;
    const sagBos = 150;
    const wMax = W - bx - sagBos;
    const panelH = (H - 54) / 2;
    const hs = kis(panelH * 0.2, 14, 30); // sıska ortamın çizim yüksekliği
    const ad = ['ŞİŞMAN-KISA', 'SIŞKA-UZUN'];
    const renk = [C.gradyan, C.secili];
    for (let i = 0; i < 2; i++) {
      const m = S.o[i];
      const r = i ? r2 : r1;
      // eşit hacim: d ∝ r^(-1/3), L ∝ r^(2/3)
      const Wm = wMax * Math.pow(r / r2, 2 / 3);
      const Hm = hs * Math.pow(r2 / r, 1 / 3);
      const cy = 30 + panelH * i + panelH * 0.5 + (i ? 8 : 0);
      const px = (u: number) => bx + u * Wm; // u = x / r
      const py = (y: number) => cy + y * Hm;
      yazi(x, `${ad[i]} · L_sat / d_a = ${trSayi(r, 3)}`, bx, cy - panelH * 0.5 + 4, renk[i], { boyut: 10.5 });
      dikdortgen(x, bx, cy - Hm / 2, Wm, Hm, { dolgu: C.kisit, dolguOpak: 0.1, kenar: C.kisit, kenarOpak: 0.7, yaricap: Math.min(6, Hm / 3), kalin: vur === 'lsat' || vur === 'da' ? 2.4 : 1.2 });
      // ışınlar: yol boyunca parlaklık ve kalınlık (ℓ / L_sat)
      for (const q of m.isin) {
        const bitis = Math.min(q.s, q.ls);
        const n = 7;
        const sol = q.son === 0 ? 1 : Math.max(0, 1 - (q.son - 1) * (q.sag ? 1.1 : 3.2));
        for (let j = 0; j < n; j++) {
          const s0 = (bitis * j) / n;
          const s1 = (bitis * (j + 1)) / n;
          const u1 = kis(s1 / m.r, 0, 1);
          cizgi(
            x,
            px((q.x0 + q.c * s0) / m.r),
            py(q.y0 + q.sn * s0),
            px((q.x0 + q.c * s1) / m.r),
            py(q.y0 + q.sn * s1),
            karis(R.soluk, renk[i], Math.pow(u1, 0.7)),
            { kalin: 0.7 + 3.4 * u1, opak: (0.18 + 0.82 * u1) * sol },
          );
        }
        // ucundan çıkan ışın demetin parçası olarak devam eder
        if (q.sag && q.son > 0) {
          const ex = q.x0 + q.c * q.ls;
          const ey = q.y0 + q.sn * q.ls;
          const uz = Math.min(q.son, 1) * 0.5 * m.r;
          cizgi(x, px(ex / m.r), py(ey), px((ex + q.c * uz) / m.r), py(ey + q.sn * uz), C.sonuc, { kalin: 0.8 + 3.4 * q.u, opak: (0.15 + 0.85 * q.u) * sol });
        }
        if (q.u > 0.85 && q.son === 0) isima(x, px((q.x0 + q.c * bitis) / m.r), py(q.y0 + q.sn * bitis), 10, C.sonuc, 0.5);
      }
      yazi(x, `L_sat = ${uzunlukYaz((doyumUssu(r) / k.on.amp.gth))}`, bx + Wm / 2, cy + Hm / 2 + 14, R.soluk, { boyut: 10, hiza: 'center' });
      // teorik ıraksama konisi
      const ir = iraksama(r);
      yazi(x, `ıraksama ≈ ${aciYaz(ir)}`, bx + Wm + 10, cy, C.sonuc, { boyut: 10 });
    }
    // parlaklık göstergesi
    const gy = H - 12;
    for (let j = 0; j < 40; j++) {
      const u = j / 39;
      cizgi(x, bx + j * 3, gy, bx + j * 3 + 3, gy, karis(R.soluk, C.secili, u), { kalin: 2 + 3 * u, opak: 0.2 + 0.8 * u });
    }
    yazi(x, 'ışının ortamda aldığı yol ℓ: kısa → L_sat (parlaklık ve kalınlık e^(gℓ) ile artar)', bx + 130, gy, R.soluk, { boyut: 10 });
  },
  bicim: (_ad, v) => trSayi(v, 3),
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
