// SAHNE: Lazerin hikâyesi (v0.16 · Araç 1). Atom sütunları, soldan giren foton; soğurma ve uyarılmış salım tek tek,
// ağır çekimde. Üst düzey oranı kaydırıcısı: %50'nin altında ışık söner, üstünde büyür. σ atomun etrafında
// "hedef alanı", Δν atomların tepki verdiği frekans eğrisi olarak küçük bir grafik.
//
// Şematik bir sahne: atomlar rastgele ama tohumlu yerleşmiş (her ziyarette aynı), hedef alanı bir yarıçap. Bir foton
// bir atomun hedef alanının içinden geçerse etkileşir: alt düzeydeyse yutulur, üst düzeydeyse ikinci bir foton doğar.
// Atomlar etkileşimden sonra ilk durumlarına döner (pompa ve bozunma oranı sabit tutuyor). Bu yüzden ortalama
// çarpan her etkileşimde 2·f_u: f_u = 0,5'te denge, üstünde büyüme, altında sönme.
import { kabukKur, type SahneKodu, type Kabuk } from './kabuk';
import { karis, rastgele, dikdortgen, daire, isima, dalga, yazi, cizgi, kis, rozet } from './cizim';
import { gecisSuresi } from './fizik';
import { bilimsel, dalgaYaz, trSayi } from './bicim';

const SUTUN = 10;
const SATIR = 6;
const GOSTERILEN_UZUNLUK = 0.1; // m (şematik ortam)
const MAKS_FOTON = 220;
/** Hedef alanı yarıçapı, kutu yüksekliğinin oranı (σ kaydırıcısı = 1, ön ayar çarpanı = 1). */
const R0 = 0.04;

interface Atom { u: number; v: number; sira: number; ust: boolean; g: number; don: number; fl: number; tur: 0 | 1 | 2 } // g: gösterilen düzey 0..1; don: tabana dönmeye kalan süre; tur: 1 soğurma, 2 salım
interface Foton { u: number; v: number; faz: number; yeni: number }
interface Halka { u: number; v: number; t: number } // kendiliğinden salım: her yöne yayılan dalga
/** Uyarılmış salımda doğan ikinci fotonun gelenin yanına konduğu uzaklık (kutu yüksekliğinin oranı). */
const IKIZ_ARALIK = 0.05;
/** Atomun bir olaydan sonra pompa ya da kendiliğinden bozunmayla tabanına dönme süresi (ortam geçişi birimiyle). */
const DONUS = 0.9;

const S = {
  atomlar: [] as Atom[],
  siralar: [] as number[],
  fotonlar: [] as Foton[],
  enjekte: 0,
  giren: 0,
  cikan: 0,
  t: 0,
  rng: rastgele(7),
  imza: '',
  tBox: 1,
  halkalar: [] as Halka[],
  etiket: { u: 0, v: 0, kalan: 0 },
  kendiliginden: 0,
};

function atomlariKur() {
  const r = rastgele(20261223);
  S.atomlar = [];
  for (let i = 0; i < SUTUN; i++)
    for (let j = 0; j < SATIR; j++)
      S.atomlar.push({
        u: 0.07 + ((i + 0.5 + (r() - 0.5) * 0.7) / SUTUN) * 0.86,
        v: 0.08 + ((j + 0.5 + (r() - 0.5) * 0.7) / SATIR) * 0.84,
        sira: r(),
        ust: false,
        g: 0,
        don: 0,
        fl: 0,
        tur: 0,
      });
  S.atomlar.sort((a, b) => a.u - b.u);
}

function bastan(k: Kabuk) {
  S.fotonlar = [];
  S.enjekte = 0;
  S.giren = 0;
  S.cikan = 0;
  S.t = 0;
  S.rng = rastgele(7);
  S.halkalar = [];
  S.etiket.kalan = 0;
  S.kendiliginden = 1.2 * S.tBox;
  for (const a of S.atomlar) {
    a.ust = a.sira < ustOran(k);
    a.g = a.ust ? 1 : 0;
    a.don = 0;
    a.fl = 0;
  }
  k.iste();
}

/** Ön ayarın kesitine göre hedef alanı çarpanı (şematik): 10⁻²³ m²'den 10⁻¹⁵ m²'ye 0,7 … 1,6. */
const onCarpani = (k: Kabuk) => kis(0.7 + (0.9 * (Math.log10(k.on.sigma) + 22.5)) / 7, 0.6, 1.7);

/** Çizgi şekli: foton frekansı ν − ν₀ (Δν_ref birimiyle) ve genişlik; tepe 1/Δν ile ters orantılı (alan sabit). */
const profil = (sapma: number, dnu: number) => 1 / dnu / (1 + ((2 * sapma) / dnu) ** 2);

function etkinYaricap(k: Kabuk): number {
  let r = R0 * onCarpani(k) * k.deger('sigma');
  if (k.kip === 'dnu') r *= Math.sqrt(kis(profil(k.deger('sapma'), k.deger('dnu')), 0, 2.6));
  return r;
}

const ustOran = (k: Kabuk) => k.deger('ust') / 100;

function fotonIlerle(p: Foton, hedef: number, r: number) {
  // p.u'dan hedef'e giderken yoluna çıkan atomlar (u'ya göre sıralı)
  for (const a of S.atomlar) {
    if (a.u <= p.u) continue;
    if (a.u > hedef) break;
    if (Math.abs(a.v - p.v) >= r) continue;
    a.fl = 1;
    a.tur = a.ust ? 2 : 1;
    a.don = DONUS * S.tBox;
    if (!a.ust) {
      a.ust = true; // soğurma: atom fotonu yutar, üst düzeye çıkar
      p.u = 2;
      return;
    }
    a.ust = false; // uyarılmış salım: atom alt düzeye iner, ikinci foton gelenin yanında doğar
    if (S.fotonlar.length < MAKS_FOTON) {
      const yon = p.v > 0.5 ? -1 : 1;
      const ikiz: Foton = { u: a.u, v: kis(p.v + yon * IKIZ_ARALIK, 0.04, 0.96), faz: p.faz, yeni: 1 };
      S.fotonlar.push(ikiz);
      S.etiket = { u: a.u, v: (p.v + ikiz.v) / 2, kalan: 1 };
      fotonIlerle(ikiz, hedef, r);
    }
    p.u = a.u;
  }
  p.u = hedef;
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Atomlar', nokta: 'gradyan', satirlar: [{ ad: 'üst düzey', id: 'ust' }, { ad: 'ΔN', id: 'dn', sonuc: true }] },
    { baslik: 'Işık', nokta: 'secili', satirlar: [{ ad: 'giren foton', id: 'giren' }, { ad: 'çıkan foton', id: 'cikan' }, { ad: 'çıkan ÷ giren', id: 'oran', sonuc: true }] },
    { baslik: 'Seçili lazer', nokta: 'sonuc', satirlar: [{ ad: 'λ', id: 'lam' }, { ad: 'σ (tablo 7-1)', id: 'sig' }, { ad: 'foton hızı', id: 'hiz' }] },
  ],

  dongu(k) {
    return gecisSuresi(GOSTERILEN_UZUNLUK, k.on.n);
  },

  onAyar(k, neden) {
    if (!S.atomlar.length) atomlariKur();
    S.tBox = gecisSuresi(GOSTERILEN_UZUNLUK, k.on.n);
    if (neden === 'kip' || neden === 'ilk') {
      // kipin varsayılan değerleri
      const v = { atom: [30, 1, 0, 1], sogurma: [5, 1, 0, 1], salim: [95, 1, 0, 1], tersleme: [65, 1, 0, 1], sigma: [65, 1, 0, 1], dnu: [65, 1, 0, 1] }[k.kip] ?? [30, 1, 0, 1];
      k.ayarla('ust', v[0]);
      k.ayarla('sigma', v[1]);
      k.ayarla('sapma', v[2]);
      k.ayarla('dnu', v[3]);
    }
    bastan(k);
  },

  girdi(k) {
    const f = ustOran(k);
    const r = etkinYaricap(k);
    const imza = `${k.kip}|${k.on.id}|${f.toFixed(2)}|${r.toFixed(4)}`;
    if (imza !== S.imza) {
      S.imza = imza;
      S.giren = 0;
      S.cikan = 0;
    }
    const dn = 2 * f - 1;
    const dnYazi = `${dn >= 0 ? '+' : '−'}%${trSayi(Math.abs(dn) * 100, 2)}`;
    const karar = dn > 0.005 ? 'büyür' : dn < -0.005 ? 'söner' : 'dengede';
    const T = {
      atom: `N = \\parca{ust}{gradyan}{N_u} + \\parca{alt}{}{N_l}`,
      sogurma: `\\parca{foton}{secili}{h\\nu} + \\text{atom}_{\\,\\text{alt}} \\;\\longrightarrow\\; \\text{atom}_{\\,\\text{üst}}`,
      salim: `\\parca{foton}{secili}{h\\nu} + \\text{atom}_{\\,\\text{üst}} \\;\\longrightarrow\\; \\text{atom}_{\\,\\text{alt}} + 2\\,\\parca{foton}{secili}{h\\nu}`,
      tersleme: `\\parca{dn}{sonuc}{\\Delta N} = \\parca{ust}{gradyan}{N_u} - \\parca{alt}{}{N_l} = (2f_u - 1)\\,N = \\parca{dn}{sonuc}{${dnYazi.replace('%', '\\%').replace('−', '-')}}\\,N \\;\\Rightarrow\\; \\text{ışık ${karar}}`,
      sigma: `I = I_0\\,e^{\\,g z}, \\qquad g = \\parca{sigma}{kisit}{\\sigma}\\,\\parca{dn}{sonuc}{\\Delta N}`,
      dnu: `\\parca{sigma}{kisit}{\\sigma}(\\nu_0) = \\dfrac{\\lambda^2 A}{4\\pi^2 \\eta^2\\,\\parca{dnu}{secili}{\\Delta\\nu}}`,
    } as Record<string, string>;
    k.formul(T[k.kip] ?? T.atom);
    const o = k.on;
    k.hud({
      ust: `%${trSayi(f * 100, 2)}`,
      dn: `${dnYazi} · ${karar}`,
      lam: dalgaYaz(o.lambda),
      sig: `${bilimsel(o.sigma)} m²`,
      hiz: `c / ${trSayi(o.n, 3)}`,
    });
  },

  ilerle(dt, k) {
    const f = ustOran(k);
    const r = etkinYaricap(k);
    const fotonVar = k.kip !== 'atom';
    S.t += dt;
    k.saat(S.t);
    const adim = dt / S.tBox;
    // atomlar: parlama sönüyor, düzey yumuşakça değişiyor, süre dolunca pompa / bozunma tabana döndürüyor
    for (const a of S.atomlar) {
      if (a.fl > 0) a.fl = Math.max(0, a.fl - dt / (0.22 * S.tBox));
      if (a.don > 0) {
        a.don -= dt;
        if (a.don <= 0) {
          a.don = 0;
          a.ust = a.sira < f;
        }
      } else a.ust = a.sira < f;
      const hedefG = a.ust ? 1 : 0;
      a.g += (hedefG - a.g) * Math.min(1, adim * 9);
    }
    // kendiliğinden salım: bir üst düzey atom rastgele bir anda her yöne ışık verip iner
    S.kendiliginden -= dt;
    if (S.kendiliginden <= 0) {
      S.kendiliginden = (0.8 + 1.6 * S.rng()) * S.tBox;
      const adaylar = S.atomlar.filter((a) => a.ust && a.don === 0);
      if (adaylar.length) {
        const a = adaylar[Math.floor(S.rng() * adaylar.length)];
        a.ust = false;
        a.don = DONUS * S.tBox;
        a.fl = 1;
        a.tur = 2;
        S.halkalar.push({ u: a.u, v: a.v, t: 0 });
      }
    }
    for (const h of S.halkalar) h.t += adim;
    S.halkalar = S.halkalar.filter((h) => h.t < 0.5);
    S.etiket.kalan = Math.max(0, S.etiket.kalan - adim * 0.7);
    if (!fotonVar) return;
    // giriş: her 0,5 ortam geçişinde bir foton, rastgele yükseklikte
    S.enjekte -= dt;
    let koruma = 0;
    while (S.enjekte <= 0 && koruma++ < 50) {
      S.enjekte += 0.5 * S.tBox;
      if (S.fotonlar.length < MAKS_FOTON) {
        S.fotonlar.push({ u: 0, v: 0.1 + 0.8 * S.rng(), faz: 0, yeni: 0 });
        S.giren++;
      }
    }
    const mevcut = S.fotonlar.slice();
    for (const p of mevcut) {
      p.faz += adim * 60;
      p.yeni = Math.max(0, p.yeni - adim * 6);
      fotonIlerle(p, p.u + adim, r);
    }
    // çıkanlar ve yutulanlar
    const kalan: Foton[] = [];
    for (const p of S.fotonlar) {
      if (p.u >= 2) continue; // yutuldu
      if (p.u >= 1) {
        S.cikan++;
        continue;
      }
      kalan.push(p);
    }
    S.fotonlar = kalan;
    // sayaçlar sonsuza gitmesin (oran son pencereyi göstersin)
    if (S.giren > 400) {
      S.giren *= 0.5;
      S.cikan *= 0.5;
    }
    const oran = S.giren > 0 ? S.cikan / S.giren : NaN;
    k.hud({ giren: Math.round(S.giren), cikan: Math.round(S.cikan), oran: Number.isFinite(oran) ? `× ${trSayi(oran, 2)}` : '—' });
  },

  ciz({ x, W, H, C, R }, k) {
    const dnuKipi = k.kip === 'dnu';
    const serit = dnuKipi ? 84 : 0;
    const bx = 22;
    const by = 40;
    const bw = W - bx - 46;
    const bh = H - by - 14 - serit;
    const f = ustOran(k);
    const r = etkinYaricap(k);
    const rpx = r * bh;
    const vur = k.vurgu;

    // kutu
    dikdortgen(x, bx, by, bw, bh, { dolgu: R.zemin, dolguOpak: 0.35, kenar: R.cizgi, yaricap: 10 });
    yazi(x, 'KAZANÇ ORTAMI (ŞEMATİK)', bx + 10, by - 12, R.soluk, { boyut: 10 });
    // giriş / çıkış okları
    cizgi(x, 2, by + bh / 2, bx - 2, by + bh / 2, C.secili, { kalin: 2, opak: 0.7 });
    cizgi(x, bx + bw + 2, by + bh / 2, W - 4, by + bh / 2, C.secili, { kalin: 2, opak: k.kip === 'atom' ? 0.2 : 0.7 });
    yazi(x, 'giriş', bx, by + bh + 8, R.soluk, { boyut: 10, hiza: 'left' });
    yazi(x, 'çıkış', bx + bw + 8, by + bh + 8, R.soluk, { boyut: 10, hiza: 'right' });

    // atomlar: düzey gösterilen değere (a.g) göre gri ↔ turuncu; olay anında kısa bir parlama (halka yok)
    const sigVurgu = k.kip === 'sigma' || k.kip === 'dnu' || vur === 'sigma';
    for (const a of S.atomlar) {
      const px = bx + a.u * bw;
      const py = by + a.v * bh;
      // hedef alanı
      daire(x, px, py, rpx, { kenar: C.kisit, kenarOpak: sigVurgu ? 0.55 : 0.14, dolgu: C.kisit, dolguOpak: sigVurgu ? 0.07 : 0.015, kalin: 1 });
      const parla = vur === 'ust' || k.kip === 'tersleme' || k.kip === 'atom';
      if (a.g > 0.02) isima(x, px, py, 15 + (parla ? 4 : 0), C.gradyan, (0.28 + (parla ? 0.18 : 0)) * a.g);
      const renk = karis(R.soluk, C.gradyan, a.g);
      daire(x, px, py, 5.2, { dolgu: karis(R.zemin, C.gradyan, a.g), kenar: renk, kalin: 1.6 });
      if (a.fl > 0) isima(x, px, py, 24, a.tur === 2 ? C.sonuc : C.rotasyonel, 0.75 * a.fl);
    }

    // kendiliğinden salım: her yöne yayılan dalga (uyarılmış salımın yönlü, paralel fotonundan farkı)
    for (const h of S.halkalar) {
      const q = h.t / 0.5;
      daire(x, bx + h.u * bw, by + h.v * bh, 6 + q * 46, { kenar: R.soluk, kenarOpak: 0.7 * (1 - q), kalin: 1.2 });
    }

    // fotonlar
    const fp = vur === 'foton' ? 1 : 0.9;
    for (const p of S.fotonlar) {
      const px = bx + p.u * bw;
      const py = by + p.v * bh;
      if (p.yeni > 0) isima(x, px, py, 22, C.sonuc, 0.35 * p.yeni);
      dalga(x, px, py, 22, 5, p.yeni > 0 ? C.sonuc : C.secili, { faz: p.faz, opak: fp, kalin: 1.8 });
    }

    // uyarılmış salım etiketi: gelen ve doğan foton paralel, aynı fazda
    if (k.kip === 'salim' && S.etiket.kalan > 0) {
      const ex = bx + S.etiket.u * bw;
      const ey = by + S.etiket.v * bh;
      const yazi_ = 'aynı yön, aynı faz, aynı frekans';
      cizgi(x, ex + 6, ey, ex + 26, ey - 22, C.sonuc, { opak: S.etiket.kalan, kalin: 1.2 });
      rozet(x, yazi_, Math.min(ex + 28, bx + bw - 240), Math.max(by + 14, ey - 24), C.sonuc, R.zemin, { boyut: 10.5, dolguOpak: 0.85 * Math.min(1, S.etiket.kalan * 2) });
    }
    if (k.kip === 'salim' || k.kip === 'tersleme') {
      yazi(x, 'uyarılmış salım: tek yön, aynı faz', bx + 10, by + bh - 24, C.sonuc, { boyut: 10 });
      yazi(x, 'kendiliğinden salım: her yöne, rastgele', bx + 10, by + bh - 10, R.soluk, { boyut: 10 });
    }

    // açıklama: renkler
    if (k.kip === 'atom' || k.kip === 'tersleme') {
      daire(x, bx + bw - 150, by + 14, 4.5, { dolgu: C.gradyan });
      yazi(x, 'üst düzey', bx + bw - 140, by + 14, R.soluk, { boyut: 10 });
      daire(x, bx + bw - 70, by + 14, 4.5, { dolgu: R.zemin, kenar: R.soluk });
      yazi(x, 'alt düzey', bx + bw - 60, by + 14, R.soluk, { boyut: 10 });
    }

    // Δν eğrisi
    if (dnuKipi) {
      const gy = by + bh + 22;
      const gh = serit - 36;
      const gx0 = bx + bw * 0.12;
      const gx1 = bx + bw * 0.88;
      const dnu = k.deger('dnu');
      const sap = k.deger('sapma');
      cizgi(x, gx0, gy + gh, gx1, gy + gh, R.soluk, { opak: 0.6 });
      const X = (s: number) => gx0 + ((s + 3) / 6) * (gx1 - gx0);
      const Y = (v: number) => gy + gh - (v / 2.6) * gh;
      x.strokeStyle = C.kisit;
      x.lineWidth = 2;
      x.beginPath();
      for (let i = 0; i <= 120; i++) {
        const s = -3 + (6 * i) / 120;
        const px = X(s);
        const py = Y(Math.min(2.6, profil(s, dnu)));
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.stroke();
      cizgi(x, X(sap), gy - 2, X(sap), gy + gh, C.secili, { kalin: 1.6, kesikli: true });
      daire(x, X(sap), Y(Math.min(2.6, profil(sap, dnu))), 4.5, { dolgu: C.secili });
      yazi(x, 'tepki (σ)', gx0 - 6, gy + 4, R.soluk, { boyut: 10, hiza: 'right' });
      yazi(x, 'foton frekansı →', gx1, gy - 2, R.soluk, { boyut: 10, hiza: 'right' });
      // Δν yarı yükseklikte genişlik
      const yar = profil(0, dnu) / 2;
      cizgi(x, X(-dnu / 2), Y(yar), X(dnu / 2), Y(yar), C.secili, { kalin: 1.2, opak: 0.8 });
      yazi(x, 'Δν', X(0), Y(yar) - 9, C.secili, { boyut: 11, hiza: 'center' });
    }

    // zaman
  },

  dugme(ad, k) {
    if (ad === 'bastan') bastan(k);
  },

  bicim(ad, v) {
    return ad === 'ust' ? `%${trSayi(v, 2)}` : ad === 'sigma' ? `${trSayi(v, 2)}×` : ad === 'dnu' ? `${trSayi(v, 2)}×` : ad === 'sapma' ? `${v >= 0 ? '+' : '−'}${trSayi(Math.abs(v), 2)} Δν` : trSayi(v, 3);
  },
};

export function kur(kok: HTMLElement) {
  return kabukKur(kok, kod);
}
