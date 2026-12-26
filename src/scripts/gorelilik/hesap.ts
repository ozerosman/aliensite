// ÖZEL GÖRELİLİK, hesap (v0.46.0). Saf fonksiyonlar, DOM yok; sahneler sayıyı yalnız buradan alır. Test: tests/gorelilik.test.ts
// Birimler: hız β = v/c; uzunluk ve zaman aynı birimde (c = 1), yani zaman yerine ct yazılır. Metre ve saniye için C kullanılır.

export const C = 299_792_458; // m/s
export type Cift = [number, number];

/** Lorentz çarpanı γ = 1 / √(1 − β²). */
export const gamma = (b: number) => 1 / Math.sqrt(1 - b * b);

/** Hızlılık (rapidite) φ: β = tanh φ. Hızlar toplanmaz, hızlılıklar toplanır. */
export const hizlilik = (b: number) => Math.atanh(b);
export const hizdan = (phi: number) => Math.tanh(phi);

/** Hız toplama: u ⊕ v = (u + v) / (1 + uv). Hızlılıkta tanh(φu + φv) ile aynıdır. */
export const hizTopla = (u: number, v: number) => (u + v) / (1 + u * v);

/** Lorentz dönüşümü: S'de (x, ct) olan olayın, S'ye göre +β ile giden S′'deki koordinatları. */
export const lorentz = (x: number, ct: number, b: number): Cift => {
  const g = gamma(b);
  return [g * (x - b * ct), g * (ct - b * x)];
};
/** Ters dönüşüm: S′'de (x′, ct′) olan olayın S'deki koordinatları. */
export const lorentzTers = (xp: number, ctp: number, b: number): Cift => lorentz(xp, ctp, -b);

/** Değişmez aralık: s² = (ct)² − x². Her gözlemci aynı sayıyı bulur. */
export const aralik2 = (x: number, ct: number) => ct * ct - x * x;

/**
 * Doppler çarpanı D = ν_gözlenen / ν_yayılan. Kaynak gözlemcinin çerçevesinde β hızıyla gidiyor;
 * cosA, kaynağın hızı ile "kaynaktan gözlemciye giden ışığın yönü" arasındaki açının kosinüsü (gözlemcinin çerçevesinde).
 * Kaynak tam üstüne geliyorsa cosA = 1 ve D = √((1+β)/(1−β)); uzaklaşıyorsa cosA = −1.
 */
export const doppler = (b: number, cosA: number) => 1 / (gamma(b) * (1 - b * cosA));

/** Aynı çarpan, açı kaynağın kendi çerçevesinde verilirse: D = γ(1 + β cos A′). */
export const dopplerKaynak = (b: number, cosAk: number) => gamma(b) * (1 + b * cosAk);

/**
 * Işık sapması. Durgun çerçevede hareket yönüyle θ açısı yapan kaynağı, β hızıyla ilerleyen gözlemci θ′ açısında görür:
 * cos θ′ = (cos θ + β) / (1 + β cos θ). Gözlemci ilerledikçe gök, hareket yönüne doğru yığılır.
 */
export const sapma = (cosT: number, b: number) => (cosT + b) / (1 + b * cosT);
export const sapmaTers = (cosTp: number, b: number) => (cosTp - b) / (1 - b * cosTp);

/** Kendi çerçevesinde yarım küreye (90° yarı açı) yayılan ışığın, hızı β olan kaynağın çerçevesinde toplandığı yarı açı: arccos β. */
export const huzmeYariAcisi = (b: number, kendiYariAci = Math.PI / 2) => 2 * Math.atan(Math.sqrt((1 - b) / (1 + b)) * Math.tan(kendiYariAci / 2));

/**
 * Gecikmiş zaman. Gözlemci (x = cx; çizgiden dik uzaklık h) T anında ışık alıyor. Nokta, gözlemcinin çerçevesinde
 * x(t) = a + b·t ile gidiyor (b işaretli hız). Işığın yola çıktığı t: T = t + √((a + b t − cx)² + h²)
 * Kapalı çözüm (A = a − cx): t = [ (T + A b) − √((A + b T)² + (1 − b²) h²) ] / (1 − b²)
 */
export function gecikmisZaman(T: number, A: number, h: number, b: number): number {
  const k = 1 - b * b;
  return (T + A * b - Math.sqrt((A + b * T) ** 2 + k * h * h)) / k;
}

/** Eşzamanlılık farkı: tren çerçevesinde eş zamanlı olan iki ucun saati, peron çerçevesinde aynı anda okununca ön saat β L₀/c kadar geri kalır. */
export const saatFarki = (b: number, L0: number) => b * L0; // ct birimiyle; saniye için /C

/** Peronda aynı anda düşen iki olayın (aralarında dx) tren çerçevesindeki zaman farkı: Δ(ct′) = −γ β dx. */
export const sira = (b: number, dx: number, dct: number): number => gamma(b) * (dct - b * dx);

/** İki olay arası: ışık konisinin dışında (uzay benzeri) mı? */
export const uzayBenzeri = (dx: number, dct: number) => Math.abs(dx) > Math.abs(dct);

/** Sıranın tersine döndüğü hız (yoksa null): dct′ = 0 ⇒ β = dct / dx. Yalnız uzay benzeri olaylarda vardır. */
export const siraDonusHizi = (dx: number, dct: number): number | null => (uzayBenzeri(dx, dct) && dx !== 0 ? dct / dx : null);

/** Işık saati: ayna aralığı d (hareket yönüne dik). Durgun tik Δt₀ = 2d/c; hareketli saatte bacak √(d² + (βΔt/2·c)²). */
export function isikSaati(d: number, b: number) {
  const dt0 = 2 * d, g = gamma(b);
  const dt = g * dt0; // Pisagor: (Δt/2)² = d² + (βΔt/2)²
  const yatay = (b * dt) / 2, bacak = dt / 2;
  return { dt0, dt, yatay, bacak, d, gama: g };
}

/** Yol boyunca özzaman: köşe noktaları (x, ct) olan kırık çizgi için Σ √(Δ(ct)² − Δx²). Yaş budur. */
export function ozZaman(yol: Cift[]): number {
  let t = 0;
  for (let i = 1; i < yol.length; i++) {
    const dx = yol[i][0] - yol[i - 1][0], dc = yol[i][1] - yol[i - 1][1];
    t += Math.sqrt(Math.max(0, dc * dc - dx * dx));
  }
  return t;
}

/** İkiz gezgin: X uzaklığa β ile gidip anında dönüyor. Köşeler (x, ct). */
export const ikizYolu = (b: number, X: number): Cift[] => [[0, 0], [X, X / b], [0, (2 * X) / b]];

/** Dönüşte gezginin "şimdi" çizgisinin evin saatinde yaptığı sıçrama: iki aşamada 2 β X. Gidişte ev, ct = ct_d − βX; dönüşte ct_d + βX. */
export function ikizSicrama(b: number, X: number) {
  const ctD = X / b;
  return { once: ctD - b * X, sonra: ctD + b * X, sicrama: 2 * b * X };
}

export interface Sinyal { yon: 'ev' | 'gezgin'; yayilis: Cift; varis: Cift; varisYasi: number }
/**
 * İkizler her "aralik" yılda (kendi özzamanıyla) bir ışık sinyali yollar. Sinyal 45° gider.
 * Ev: x = 0 çizgisinde ct = k·aralik. Gezgin: yolu üzerinde özzaman k·aralik olan noktalar.
 * varisYasi: sinyali alan ikizin o andaki yaşı (özzamanı).
 */
export function ikizSinyalleri(b: number, X: number, aralik = 1): { sinyaller: Sinyal[]; evAldi: number; gezginAldi: number; evYasi: number; gezginYasi: number } {
  const g = gamma(b), ctD = X / b, ctSon = 2 * ctD, sinyaller: Sinyal[] = [];
  const gezginKonum = (ct: number): Cift => [ct <= ctD ? b * ct : X - b * (ct - ctD), ct];
  const evYasi = ctSon, gezginYasi = ctSon / g;
  // Ev → gezgin
  for (let k = 1; k * aralik <= ctSon + 1e-9; k++) {
    const e = k * aralik;
    let ct = e / (1 - b); // gidiş ayağına çarpma
    if (b * ct > X + 1e-12 || ct > ctD + 1e-12) ct = (e + 2 * X) / (1 + b); // dönüş ayağına
    if (ct > ctSon + 1e-9) continue;
    const [x] = gezginKonum(ct);
    sinyaller.push({ yon: 'ev', yayilis: [0, e], varis: [x, ct], varisYasi: ct / g });
  }
  // Gezgin → ev
  for (let k = 1; k * aralik <= gezginYasi + 1e-9; k++) {
    const ct = k * aralik * g, [x] = gezginKonum(ct), v = ct + x;
    sinyaller.push({ yon: 'gezgin', yayilis: [x, ct], varis: [0, v], varisYasi: v });
  }
  return { sinyaller, evAldi: sinyaller.filter((s) => s.yon === 'gezgin').length, gezginAldi: sinyaller.filter((s) => s.yon === 'ev').length, evYasi, gezginYasi };
}

/** Işığın sapması ve Doppler çarpanı sinyal sıklığını belirler: gidişte √((1−β)/(1+β)), dönüşte tersi. */
export const sinyalOrani = (b: number, gidis: boolean) => Math.sqrt(gidis ? (1 - b) / (1 + b) : (1 + b) / (1 - b));

/** Zaman ölçeği: sahne gerçek zamandan bu kadar kat yavaş akar (hıza bağlı değil). 10⁷ kat: 1 s = 100 ns. */
export const YAVASLATMA = 1e7;
/** Sahnede 1 s boyunca ilerleyen ışık yolu (metre): C / YAVASLATMA. */
export const SAHNE_ISIK_HIZI = C / YAVASLATMA;
export const nsOlarak = (isikMetre: number) => (isikMetre / C) * 1e9;

/** Hız kaydırıcısı hızlılıkla ilerler: u ∈ [0,1] → β. */
export const kaydiriciBeta = (u: number, bUst = 0.99) => (u <= 0 ? 0 : Math.tanh(u * Math.atanh(bUst)));
export const betaKaydirici = (b: number, bUst = 0.99) => Math.min(1, Math.max(0, Math.atanh(Math.min(b, bUst)) / Math.atanh(bUst)));

// ---------- Renk kayması: tayf hesabı ----------
// Işık kaynağı (kendi ışıyan) ν_yayılan tayfı I0(ν) ile yayıyorsa, D çarpanıyla giden gözlemcinin gördüğü tayf
//   I(ν) = D³ · I0(ν / D)
// Parlaklık değişimi bu D³'ün içinde ve ν'nün D katına kayan ölçeğinde: toplam alınca D⁴ çıkar. Ayrıca D⁴ ile ÇARPILMAZ.
export const PLANCK_H = 6.62607015e-34, BOLTZMANN = 1.380649e-23;
/** Siyah cismin (ν, T) için ışıma tayfı B_ν(T) */
export const planck = (nu: number, T: number) => (2 * PLANCK_H * nu ** 3) / (C * C) / Math.expm1((PLANCK_H * nu) / (BOLTZMANN * T));
/** Kaymış tayf: D³·I0(ν/D) */
export const kaymisTayf = (I0: (nu: number) => number, D: number) => (nu: number) => D ** 3 * I0(nu / D);

/** ln ν ızgarasında ∫ f(ν) dν (kapsama: ışık tayfın görünür olmayan uçlarını da taşısın) */
const NU_MIN = 1.5e13, NU_MAX = 1.2e16, NU_N = 1400;
const NU = Array.from({ length: NU_N }, (_, i) => NU_MIN * (NU_MAX / NU_MIN) ** (i / (NU_N - 1)));
const DLN = Math.log(NU_MAX / NU_MIN) / (NU_N - 1);
export const tayfToplam = (f: (nu: number) => number) => NU.reduce((t, nu) => t + f(nu) * nu * DLN, 0);

const gauss = (x: number, m: number, s: number) => Math.exp(-0.5 * ((x - m) / s) ** 2);
/** Kamera duyarlılığı (kırmızı, yeşil, mavi): dalga boyunda (nm) yumuşak çan eğrileri */
export const DUYARLILIK: ((nu: number) => number)[] = [
  (nu) => { const l = (C / nu) * 1e9; return gauss(l, 600, 42) + 0.12 * gauss(l, 440, 22); },
  (nu) => { const l = (C / nu) * 1e9; return gauss(l, 545, 38); },
  (nu) => { const l = (C / nu) * 1e9; return gauss(l, 455, 28); },
];
/** Bir tayfın RGB'si (beyaz dengesi öncesi) */
export const tayfRGB = (I: (nu: number) => number): [number, number, number] => [0, 1, 2].map((k) => tayfToplam((nu) => DUYARLILIK[k](nu) * I(nu))) as [number, number, number];
/** Beyaz dengesi: 5600 K siyah cisim, D = 1'de (1, 1, 1) versin */
const BEYAZ = tayfRGB((nu) => planck(nu, 5600));
const parlaklik = (c: number[]) => 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2];

/**
 * Siyah cisimle ışıyan kaynaklar için D tablosu (satır = sıcaklık, sütun = log-aralıklı D).
 * Her satır kendi D = 1 parlaklığına bölünür: değer "bu kaynağın durgunken gördüğümüz parlaklığının kaç katı".
 * Kaymış tayf I0'dan D³·I0(ν/D) ile bulunur; ayrıca D⁴ ile çarpılmaz.
 */
export function renkTablosu(sicakliklar: number[], nD = 96, dMin = 0.07, dMax = 14.2): { veri: Float32Array; nD: number; dMin: number; dMax: number; satir: number } {
  const veri = new Float32Array(sicakliklar.length * nD * 4);
  sicakliklar.forEach((T, s) => {
    const I0 = (nu: number) => planck(nu, T), ref = parlaklik(tayfRGB(I0).map((v, k) => v / BEYAZ[k]));
    for (let i = 0; i < nD; i++) {
      const D = dMin * (dMax / dMin) ** (i / (nD - 1)), c = tayfRGB(kaymisTayf(I0, D)).map((v, k) => v / BEYAZ[k] / ref);
      veri.set([c[0], c[1], c[2], 1], (s * nD + i) * 4);
    }
  });
  return { veri, nD, dMin, dMax, satir: sicakliklar.length };
}
/** Renk indeksi (B−V) → yaklaşık sıcaklık (Ballesteros) */
export const renkIndeksiSicaklik = (bv: number) => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
