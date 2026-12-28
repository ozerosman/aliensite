// UFUKTAN ÇIKAN IŞIMA: 1B dağınımlı analog kütleçekim dalga denklemi (c = 1, ħ = k_B = 1).
//   (∂_t + ∂_x U)(∂_t + U ∂_x) φ = −F²(−i∂_x) φ,   F²(k) = k² / (1 + k² / K²)
// İki alan: ∂_t φ = π − U φ',  ∂_t π = −(U π)' − F² φ.
// Türevler kendi radix-2 FFT'imizle Fourier uzayında, zaman integrasyonu RK4 ile yapılır.
// Saf modül: DOM yok, Worker yok; sahne ve testler aynı işlevleri kullanır.

export const VARSAYILAN_L = 1600;
export const VARSAYILAN_N = 2048;
export const VARSAYILAN_DT = 0.06;
export const VARSAYILAN_XH = 600;
export const VARSAYILAN_XP = 900;
export const VARSAYILAN_D = 0.4;
export const VARSAYILAN_K = 1.5;
export const K_MAKS = 1.5;

// Fiziksel sabitler (CODATA 2018) — gerçek kara delik ve su kanalı sıcaklık hesabı için
export const HBAR = 1.054571817e-34; // J·s
export const C_ISIK = 2.99792458e8; // m/s
export const G_EVRENSEL = 6.6743e-11; // m³/(kg·s²)
export const K_BOLTZMANN = 1.380649e-23; // J/K
export const M_GUNES = 1.98847e30; // kg

export interface UfukParam {
  kappa: number;
  omega0: number;
  K?: number;
  sure: number;
  L?: number;
  N?: number;
  dt?: number;
  xh?: number;
  xp?: number;
  D?: number;
  xDonus?: number;
  wDonus?: number;
}

export interface NormSonuc {
  /** Uzay integrali N = i ∫ (φ* π − φ π*) dx. */
  nUzay: number;
  /** Artı normlu kiplerin toplamı N_+ ≥ 0. */
  nArti: number;
  /** Eksi normlu kiplerin toplamı N_- ≤ 0. */
  nEksi: number;
  /** Başlangıç normuna göre |β|² = |N_-| / N_0. */
  betaKare: number;
  /** Norm korunumu (N_+ + N_-) / N_0. */
  korunumOrani: number;
}

export interface KareVerisi {
  t: number;
  /** Artı normlu dalga zarfı |φ_+(x)| (alt-örneklenmiş). */
  artiZarf: Float32Array;
  /** Eksi normlu dalga zarfı |φ_-(x)| (alt-örneklenmiş). */
  eksiZarf: Float32Array;
  /** Gerçel toplam dalga Re φ(x) (alt-örneklenmiş). */
  reToplam: Float32Array;
  nArtiOran: number;
  nEksiOran: number;
}

export interface BenzetimSonuc {
  param: Required<UfukParam>;
  nBaslangic: number;
  sonNorm: NormSonuc;
  /** İsteğe bağlı kaydedilen zaman kareleri (ileri oynatım için kronolojik ya da geri sıra). */
  kareler: KareVerisi[];
  kareX: Float32Array;
  kareU: Float32Array;
}

// ---------------------------------------------------------------- radix-2 FFT
/** Önceden hesaplanmış bit-tersleme ve aşama tablolu hızlı radix-2 karmaşık FFT. */
export class Radix2FFT {
  readonly n: number;
  private readonly bitRev: Int32Array;
  private readonly wrTab: Float64Array[];
  private readonly wiTab: Float64Array[];

  constructor(n: number) {
    if ((n & (n - 1)) !== 0 || n < 4) {
      throw new Error(`FFT boyutu en az 4 ve 2'nin kuvveti olmalı, verilen: ${n}`);
    }
    this.n = n;
    this.bitRev = new Int32Array(n);
    const bits = Math.round(Math.log2(n));
    for (let i = 0; i < n; i++) {
      let r = 0;
      let v = i;
      for (let b = 0; b < bits; b++) {
        r = (r << 1) | (v & 1);
        v >>= 1;
      }
      this.bitRev[i] = r;
    }
    this.wrTab = [];
    this.wiTab = [];
    for (let boyut = 8; boyut <= n; boyut <<= 1) {
      const yari = boyut >> 1;
      const wr = new Float64Array(yari);
      const wi = new Float64Array(yari);
      const aci = (-2 * Math.PI) / boyut;
      for (let k = 0; k < yari; k++) {
        wr[k] = Math.cos(aci * k);
        wi[k] = Math.sin(aci * k);
      }
      this.wrTab.push(wr);
      this.wiTab.push(wi);
    }
  }

  /**
   * Yerinde ileri (ters = false) veya ters (ters = true, 1/N ölçekli) karmaşık FFT.
   */
  donustur(re: Float64Array, im: Float64Array, ters: boolean): void {
    const n = this.n;
    const rev = this.bitRev;
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (i < j) {
        const tr = re[i];
        re[i] = re[j];
        re[j] = tr;
        const ti = im[i];
        im[i] = im[j];
        im[j] = ti;
      }
    }

    // Aşama 1 (boyut = 2): çarpan 1
    for (let i = 0; i < n; i += 2) {
      const r0 = re[i];
      const i0 = im[i];
      const r1 = re[i + 1];
      const i1 = im[i + 1];
      re[i] = r0 + r1;
      im[i] = i0 + i1;
      re[i + 1] = r0 - r1;
      im[i + 1] = i0 - i1;
    }

    // Aşama 2 (boyut = 4): çarpan 1 ve ∓i
    if (ters) {
      for (let i = 0; i < n; i += 4) {
        const r0 = re[i];
        const i0 = im[i];
        const r1 = re[i + 1];
        const i1 = im[i + 1];
        const r2 = re[i + 2];
        const i2 = im[i + 2];
        const r3 = re[i + 3];
        const i3 = im[i + 3];
        // k=0: W=1, k=1: W=+i → (r3 + i i3)*i = -i3 + i r3
        re[i] = r0 + r2;
        im[i] = i0 + i2;
        re[i + 2] = r0 - r2;
        im[i + 2] = i0 - i2;
        re[i + 1] = r1 - i3;
        im[i + 1] = i1 + r3;
        re[i + 3] = r1 + i3;
        im[i + 3] = i1 - r3;
      }
    } else {
      for (let i = 0; i < n; i += 4) {
        const r0 = re[i];
        const i0 = im[i];
        const r1 = re[i + 1];
        const i1 = im[i + 1];
        const r2 = re[i + 2];
        const i2 = im[i + 2];
        const r3 = re[i + 3];
        const i3 = im[i + 3];
        // k=0: W=1, k=1: W=-i → (r3 + i i3)*(-i) = i3 - i r3
        re[i] = r0 + r2;
        im[i] = i0 + i2;
        re[i + 2] = r0 - r2;
        im[i + 2] = i0 - i2;
        re[i + 1] = r1 + i3;
        im[i + 1] = i1 - r3;
        re[i + 3] = r1 - i3;
        im[i + 3] = i1 + r3;
      }
    }

    // Aşama 3..log2(n) (boyut = 8..n)
    const isaret = ters ? -1 : 1;
    let tabIdx = 0;
    for (let boyut = 8; boyut <= n; boyut <<= 1, tabIdx++) {
      const yari = boyut >> 1;
      const wrT = this.wrTab[tabIdx];
      const wiT = this.wiTab[tabIdx];
      for (let bas = 0; bas < n; bas += boyut) {
        for (let k = 0; k < yari; k++) {
          const wr = wrT[k];
          const wi = isaret * wiT[k];
          const i1 = bas + k;
          const i2 = i1 + yari;
          const ur = re[i1];
          const ui = im[i1];
          const r2 = re[i2];
          const im2 = im[i2];
          const vr = r2 * wr - im2 * wi;
          const vi = r2 * wi + im2 * wr;
          re[i1] = ur + vr;
          im[i1] = ui + vi;
          re[i2] = ur - vr;
          im[i2] = ui - vi;
        }
      }
    }

    if (ters) {
      const invN = 1 / n;
      for (let i = 0; i < n; i++) {
        re[i] *= invN;
        im[i] *= invN;
      }
    }
  }
}

// ---------------------------------------------------------------- akış ve dağınım
/**
 * Akış profili U(x): x_h'de U = -1 (yüzey çekimi κ), x > x_h'de -1 + D = -0,6,
 * x < x_h'de -1 - D = -1,4; x ≈ xDonus civarında wDonus genişlikle -1,4'e yumuşakça döner.
 */
export function akisHizi(
  x: number,
  kappa: number,
  xh = VARSAYILAN_XH,
  D = VARSAYILAN_D,
  xDonus = 1400,
  wDonus = 30,
): number {
  return -1 + D * Math.tanh((kappa * (x - xh)) / D) - D * (1 + Math.tanh((x - xDonus) / wDonus));
}

/** Akış türevi U'(x) (ışın izleme için). */
export function akisTurevi(
  x: number,
  kappa: number,
  xh = VARSAYILAN_XH,
  D = VARSAYILAN_D,
  xDonus = 1400,
  wDonus = 30,
): number {
  const t1 = Math.tanh((kappa * (x - xh)) / D);
  const t2 = Math.tanh((x - xDonus) / wDonus);
  return kappa * (1 - t1 * t1) - (D / wDonus) * (1 - t2 * t2);
}

/** Alt-ışık (subluminal) dağınım: F²(k) = k² / (1 + k² / K²). */
export function daginimKare(k: number, K: number): number {
  const k2 = k * k;
  return k2 / (1 + k2 / (K * K));
}

/** F(k) = |k| / √(1 + k² / K²). */
export function daginimF(k: number, K: number): number {
  return Math.sqrt(daginimKare(k, K));
}

/** Grup hızı katkısı F'(k) = (1 + k² / K²)^(-3/2) (k ≥ 0 için). */
export function daginimTurevi(k: number, K: number): number {
  const s = 1 + (k * k) / (K * K);
  return 1 / (s * Math.sqrt(s));
}

// ---------------------------------------------------------------- ısıl beklenti ve gerçek sıcaklıklar
/**
 * Paketin frekans dağılımı üzerinden ısıl beklentinin ağırlıklı ortalaması:
 *   ⟨1 / (e^(2π ω / κ) − 1)⟩,  ağırlık w(ω) = ω exp(−((ω − ω₀) / (0,18 ω₀))²),
 *   aralık [0,3 ω₀, 1,8 ω₀]. Sıcaklık T = κ / (2π) (veya verilen T).
 */
export function isilBeklenti(omega0: number, kappa: number, T?: number): number {
  const sicaklik = T ?? kappa / (2 * Math.PI);
  if (!(sicaklik > 0) || !(omega0 > 0)) return 0;
  const a = 0.3 * omega0;
  const b = 1.8 * omega0;
  const M = 1200; // Simpson için çift
  const h = (b - a) / M;
  const s = 0.18 * omega0;
  let pay = 0;
  let payda = 0;
  for (let i = 0; i <= M; i++) {
    const om = a + i * h;
    const simp = i === 0 || i === M ? 1 : i % 2 === 1 ? 4 : 2;
    const u = (om - omega0) / s;
    const agirlik = om * Math.exp(-u * u);
    const x = om / sicaklik;
    const termal = x > 500 ? 0 : 1 / Math.expm1(x);
    pay += simp * agirlik * termal;
    payda += simp * agirlik;
  }
  return payda > 0 ? pay / payda : 0;
}

/** Gerçek Schwarzschild kara deliğinin Hawking sıcaklığı (Kelvin); M Güneş kütlesi cinsinden. */
export function karaDelikSicakligiK(kutleGunes = 1): number {
  const M = kutleGunes * M_GUNES;
  return (HBAR * C_ISIK * C_ISIK * C_ISIK) / (8 * Math.PI * G_EVRENSEL * M * K_BOLTZMANN);
}

/** Su kanalı vb. analog düzenekte yüzey çekiminden (κ, 1/s) çıkan Hawking sıcaklığı (Kelvin). */
export function analogSicaklikK(kappaSaniye: number): number {
  return (HBAR * kappaSaniye) / (2 * Math.PI * K_BOLTZMANN);
}

// ---------------------------------------------------------------- RK4 + Fourier benzetimi
function paramTamamla(p: UfukParam): Required<UfukParam> {
  return {
    kappa: p.kappa,
    omega0: p.omega0,
    K: Math.min(K_MAKS, p.K ?? VARSAYILAN_K),
    sure: p.sure,
    L: p.L ?? VARSAYILAN_L,
    N: p.N ?? VARSAYILAN_N,
    dt: p.dt ?? VARSAYILAN_DT,
    xh: p.xh ?? VARSAYILAN_XH,
    xp: p.xp ?? VARSAYILAN_XP,
    D: p.D ?? VARSAYILAN_D,
    xDonus: p.xDonus ?? 1400,
    wDonus: p.wDonus ?? 30,
  };
}

/**
 * Ufuktan uzaklaşan Gauss dalga paketini zamanda GERİ (dt < 0) yürütür.
 * Norm korunumunu, artı/eksi norm ayrımını ve isteğe bağlı sahne karelerini döndürür.
 */
export function ufukBenzetimi(
  girdi: UfukParam,
  secenek?: { kareSayisi?: number; kareNokta?: number; ilerleme?: (oran: number) => void },
): BenzetimSonuc {
  const p = paramTamamla(girdi);
  const { N, L, kappa, omega0, K, sure, dt, xh, xp, D, xDonus, wDonus } = p;
  const dx = L / N;
  const fft = new Radix2FFT(N);

  // Uzay ızgarası ve akış U(x)
  const U = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const x = i * dx;
    U[i] = akisHizi(x, kappa, xh, D, xDonus, wDonus);
  }

  // Fourier dalga sayıları, dağınım ve yalnız Nyquist bandında (|k| > 0,82 k_Nyq) süzgeç:
  // K ≤ 1,5 ve κ ≤ 0,3 için tüm fiziksel kipler (|k| ≤ 3,2) sıfır sönümle yürür,
  // yalnız Nyquist katlanma kararsızlığı bastırılır.
  const dk = (2 * Math.PI) / L;
  const kTurev = new Float64Array(N);
  const F2 = new Float64Array(N);
  const F = new Float64Array(N);
  const suzgec = new Float64Array(N);
  const yari = N >> 1;
  const kNyq = yari * dk;
  const adimSayisi = Math.round(sure / dt);
  const dtGercek = sure / adimSayisi;
  for (let m = 0; m < N; m++) {
    const k = m < yari ? m * dk : (m - N) * dk;
    kTurev[m] = m === yari ? 0 : k;
    const f2 = daginimKare(k, K);
    F2[m] = f2;
    F[m] = Math.sqrt(f2);
    const r = Math.abs(k) / kNyq;
    if (r <= 0.82) {
      suzgec[m] = 1;
    } else {
      const u = (r - 0.82) / 0.18;
      suzgec[m] = Math.exp(-36 * dtGercek * u * u * u * u);
    }
  }

  // Alanlar: Fourier uzayında φ̃ ve π̃ (her RK4 aşamasında 5 yerine 4 FFT; süzgeç bedava)
  const phiHR = new Float64Array(N);
  const phiHI = new Float64Array(N);
  const piHR = new Float64Array(N);
  const piHI = new Float64Array(N);

  // Başlangıç paketi: k_0 = ω_0 / D, s = 0,18 k_0, φ = exp(-(x-x_p)² s² / 2) exp(i k_0 (x-x_p))
  const k0 = omega0 / D;
  const s = 0.18 * k0;
  for (let i = 0; i < N; i++) {
    const dX = i * dx - xp;
    const zarf = Math.exp(-0.5 * dX * dX * s * s);
    const faz = k0 * dX;
    phiHR[i] = zarf * Math.cos(faz);
    phiHI[i] = zarf * Math.sin(faz);
  }

  // φ̃(k) = FFT(φ), π̃(k) = −i F(k) φ̃(k)
  fft.donustur(phiHR, phiHI, false);
  for (let m = 0; m < N; m++) {
    piHR[m] = F[m] * phiHI[m];
    piHI[m] = -F[m] * phiHR[m];
  }

  const tmpRe = new Float64Array(N);
  const tmpIm = new Float64Array(N);
  const bufRe = new Float64Array(N);
  const bufIm = new Float64Array(N);

  // Norm ve kip ayrımı yardımcısı (doğrudan Fourier uzayında, sıfır FFT!)
  const normOlc = (nBas: number): NormSonuc => {
    const olcek = dx / N;
    let nArti = 0;
    let nEksi = 0;
    let nUzay = 0;
    for (let m = 0; m < N; m++) {
      // Parseval: i ∫(φ*π − φπ*) dx = (dx/N) Σ 2(Im φ̃ · Re π̃ − Re φ̃ · Im π̃)
      nUzay += 2 * (phiHI[m] * piHR[m] - phiHR[m] * piHI[m]);
      const fm = F[m];
      if (fm <= 0) continue;
      const apr = 0.5 * (fm * phiHR[m] - piHI[m]);
      const api = 0.5 * (fm * phiHI[m] + piHR[m]);
      const amr = 0.5 * (fm * phiHR[m] + piHI[m]);
      const ami = 0.5 * (fm * phiHI[m] - piHR[m]);
      nArti += (2 * (apr * apr + api * api)) / fm;
      nEksi -= (2 * (amr * amr + ami * ami)) / fm;
    }
    nUzay *= olcek;
    nArti *= olcek;
    nEksi *= olcek;
    const payda = nBas > 0 ? nBas : nUzay;
    return {
      nUzay,
      nArti,
      nEksi,
      betaKare: Math.abs(nEksi) / payda,
      korunumOrani: (nArti + nEksi) / payda,
    };
  };

  const nBaslangic = normOlc(0).nUzay;

  // İsteğe bağlı kare kaydı için çalışma tamponları
  const kareSayisi = Math.max(0, secenek?.kareSayisi ?? 0);
  const kareNokta = Math.min(N, Math.max(64, secenek?.kareNokta ?? 320));
  const kareler: KareVerisi[] = [];
  const kareX = new Float32Array(kareNokta);
  const kareU = new Float32Array(kareNokta);
  for (let j = 0; j < kareNokta; j++) {
    const x = (j / (kareNokta - 1)) * L;
    kareX[j] = x;
    kareU[j] = akisHizi(x, kappa, xh, D, xDonus, wDonus);
  }

  const artiRe = kareSayisi > 0 ? new Float64Array(N) : null;
  const artiIm = kareSayisi > 0 ? new Float64Array(N) : null;
  const eksiRe = kareSayisi > 0 ? new Float64Array(N) : null;
  const eksiIm = kareSayisi > 0 ? new Float64Array(N) : null;

  const kareKaydet = (t: number) => {
    if (!artiRe || !artiIm || !eksiRe || !eksiIm) return;
    artiRe[0] = 0;
    artiIm[0] = 0;
    eksiRe[0] = 0;
    eksiIm[0] = 0;
    let nArti = 0;
    let nEksi = 0;
    const olcek = dx / N;
    for (let m = 1; m < N; m++) {
      const fm = F[m];
      if (fm <= 0) {
        artiRe[m] = 0;
        artiIm[m] = 0;
        eksiRe[m] = 0;
        eksiIm[m] = 0;
        continue;
      }
      const apr = 0.5 * (fm * phiHR[m] - piHI[m]);
      const api = 0.5 * (fm * phiHI[m] + piHR[m]);
      const amr = 0.5 * (fm * phiHR[m] + piHI[m]);
      const ami = 0.5 * (fm * phiHI[m] - piHR[m]);
      nArti += (2 * (apr * apr + api * api)) / fm;
      nEksi -= (2 * (amr * amr + ami * ami)) / fm;
      const invF = 1 / fm;
      artiRe[m] = apr * invF;
      artiIm[m] = api * invF;
      eksiRe[m] = amr * invF;
      eksiIm[m] = ami * invF;
    }
    fft.donustur(artiRe, artiIm, true);
    fft.donustur(eksiRe, eksiIm, true);

    const artiZarf = new Float32Array(kareNokta);
    const eksiZarf = new Float32Array(kareNokta);
    const reToplam = new Float32Array(kareNokta);
    for (let j = 0; j < kareNokta; j++) {
      const idx = Math.min(N - 1, Math.round((j / (kareNokta - 1)) * (N - 1)));
      artiZarf[j] = Math.hypot(artiRe[idx], artiIm[idx]);
      eksiZarf[j] = Math.hypot(eksiRe[idx], eksiIm[idx]);
      reToplam[j] = artiRe[idx] + eksiRe[idx];
    }
    kareler.push({
      t,
      artiZarf,
      eksiZarf,
      reToplam,
      nArtiOran: (nArti * olcek) / nBaslangic,
      nEksiOran: Math.abs(nEksi * olcek) / nBaslangic,
    });
  };

  // RK4 tamponları (Fourier uzayında, adım başına sıfır bellek ayırması)
  const k1PhiR = new Float64Array(N);
  const k1PhiI = new Float64Array(N);
  const k1PiR = new Float64Array(N);
  const k1PiI = new Float64Array(N);

  const k2PhiR = new Float64Array(N);
  const k2PhiI = new Float64Array(N);
  const k2PiR = new Float64Array(N);
  const k2PiI = new Float64Array(N);

  const k3PhiR = new Float64Array(N);
  const k3PhiI = new Float64Array(N);
  const k3PiR = new Float64Array(N);
  const k3PiI = new Float64Array(N);

  const k4PhiR = new Float64Array(N);
  const k4PhiI = new Float64Array(N);
  const k4PiR = new Float64Array(N);
  const k4PiI = new Float64Array(N);

  const araPhiR = new Float64Array(N);
  const araPhiI = new Float64Array(N);
  const araPiR = new Float64Array(N);
  const araPiI = new Float64Array(N);

  // Fourier uzayında sağ taraf (yalnız 4 FFT: 2 IFFT + 2 FFT):
  //   ∂_t φ̃ = π̃ − FFT(U · IFFT(i k φ̃))
  //   ∂_t π̃ = −i k FFT(U · IFFT(π̃)) − F² φ̃
  const sagTaraf = (
    pR: Float64Array,
    pI: Float64Array,
    qR: Float64Array,
    qI: Float64Array,
    dPR: Float64Array,
    dPI: Float64Array,
    dQR: Float64Array,
    dQI: Float64Array,
  ) => {
    for (let m = 0; m < N; m++) {
      const k = kTurev[m];
      tmpRe[m] = -k * pI[m];
      tmpIm[m] = k * pR[m];
      bufRe[m] = qR[m];
      bufIm[m] = qI[m];
    }
    fft.donustur(tmpRe, tmpIm, true); // φ'(x)
    fft.donustur(bufRe, bufIm, true); // π(x)

    for (let i = 0; i < N; i++) {
      const ui = U[i];
      tmpRe[i] *= ui; // U φ'
      tmpIm[i] *= ui;
      bufRe[i] *= ui; // U π
      bufIm[i] *= ui;
    }

    fft.donustur(tmpRe, tmpIm, false); // FFT(U φ')
    fft.donustur(bufRe, bufIm, false); // FFT(U π)

    for (let m = 0; m < N; m++) {
      const k = kTurev[m];
      const f2 = F2[m];
      dPR[m] = qR[m] - tmpRe[m];
      dPI[m] = qI[m] - tmpIm[m];
      // −i k (br + i bi) = k bi − i k br
      dQR[m] = k * bufIm[m] - f2 * pR[m];
      dQI[m] = -k * bufRe[m] - f2 * pI[m];
    }
  };

  // Zamanda GERİ adım: h = -dtGercek
  const h = -dtGercek;
  const h2 = 0.5 * h;
  const h6 = h / 6;

  const kareAralik = kareSayisi > 1 ? Math.max(1, Math.floor(adimSayisi / (kareSayisi - 1))) : adimSayisi + 1;
  if (kareSayisi > 0) kareKaydet(0);

  for (let adim = 1; adim <= adimSayisi; adim++) {
    sagTaraf(phiHR, phiHI, piHR, piHI, k1PhiR, k1PhiI, k1PiR, k1PiI);

    for (let i = 0; i < N; i++) {
      araPhiR[i] = phiHR[i] + h2 * k1PhiR[i];
      araPhiI[i] = phiHI[i] + h2 * k1PhiI[i];
      araPiR[i] = piHR[i] + h2 * k1PiR[i];
      araPiI[i] = piHI[i] + h2 * k1PiI[i];
    }
    sagTaraf(araPhiR, araPhiI, araPiR, araPiI, k2PhiR, k2PhiI, k2PiR, k2PiI);

    for (let i = 0; i < N; i++) {
      araPhiR[i] = phiHR[i] + h2 * k2PhiR[i];
      araPhiI[i] = phiHI[i] + h2 * k2PhiI[i];
      araPiR[i] = piHR[i] + h2 * k2PiR[i];
      araPiI[i] = piHI[i] + h2 * k2PiI[i];
    }
    sagTaraf(araPhiR, araPhiI, araPiR, araPiI, k3PhiR, k3PhiI, k3PiR, k3PiI);

    for (let i = 0; i < N; i++) {
      araPhiR[i] = phiHR[i] + h * k3PhiR[i];
      araPhiI[i] = phiHI[i] + h * k3PhiI[i];
      araPiR[i] = piHR[i] + h * k3PiR[i];
      araPiI[i] = piHI[i] + h * k3PiI[i];
    }
    sagTaraf(araPhiR, araPhiI, araPiR, araPiI, k4PhiR, k4PhiI, k4PiR, k4PiI);

    for (let i = 0; i < N; i++) {
      const g = suzgec[i];
      phiHR[i] = (phiHR[i] + h6 * (k1PhiR[i] + 2 * k2PhiR[i] + 2 * k3PhiR[i] + k4PhiR[i])) * g;
      phiHI[i] = (phiHI[i] + h6 * (k1PhiI[i] + 2 * k2PhiI[i] + 2 * k3PhiI[i] + k4PhiI[i])) * g;
      piHR[i] = (piHR[i] + h6 * (k1PiR[i] + 2 * k2PiR[i] + 2 * k3PiR[i] + k4PiR[i])) * g;
      piHI[i] = (piHI[i] + h6 * (k1PiI[i] + 2 * k2PiI[i] + 2 * k3PiI[i] + k4PiI[i])) * g;
    }

    if (kareSayisi > 0 && (adim % kareAralik === 0 || adim === adimSayisi)) {
      kareKaydet(adim * Math.abs(h));
    }
    if (secenek?.ilerleme && adim % 500 === 0) {
      secenek.ilerleme(adim / adimSayisi);
    }
  }

  return {
    param: p,
    nBaslangic,
    sonNorm: normOlc(nBaslangic),
    kareler,
    kareX,
    kareU,
  };
}

// ---------------------------------------------------------------- uzay-zaman ışın izleme
export interface IsinNokta {
  t: number;
  x: number;
  k: number;
}

/**
 * Uzay-zaman ışın yolu (zamanda geri yürütülerek ufka yaklaşma ve dağınımlı geri dönüş).
 * daginimAcik = false ise F'(k) = 1 → ışınlar ufukta x = x_h'de yığılır.
 * daginimAcik = true  ise F'(k) = (1 + k²/K²)^(-3/2) → k büyüdükçe grup hızı tersine döner.
 */
export function uzayZamanIsini(
  xBas: number,
  kBas: number,
  kappa: number,
  K: number,
  daginimAcik: boolean,
  tMaks = 900,
  dt = 2,
): IsinNokta[] {
  const yol: IsinNokta[] = [{ t: 0, x: xBas, k: kBas }];
  let x = xBas;
  let k = kBas;
  const h = -dt;
  const adimSay = Math.round(tMaks / dt);

  const fx = (xx: number, kk: number) =>
    akisHizi(xx, kappa) + (daginimAcik ? daginimTurevi(kk, K) : 1);
  const fk = (xx: number, kk: number) => -akisTurevi(xx, kappa) * kk;

  for (let i = 1; i <= adimSay; i++) {
    const k1x = fx(x, k);
    const k1k = fk(x, k);
    const k2x = fx(x + 0.5 * h * k1x, k + 0.5 * h * k1k);
    const k2k = fk(x + 0.5 * h * k1x, k + 0.5 * h * k1k);
    const k3x = fx(x + 0.5 * h * k2x, k + 0.5 * h * k2k);
    const k3k = fk(x + 0.5 * h * k2x, k + 0.5 * h * k2k);
    const k4x = fx(x + h * k3x, k + h * k3k);
    const k4k = fk(x + h * k3x, k + h * k3k);

    x += (h * (k1x + 2 * k2x + 2 * k3x + k4x)) / 6;
    k += (h * (k1k + 2 * k2k + 2 * k3k + k4k)) / 6;

    if (!Number.isFinite(x) || !Number.isFinite(k) || x < 100 || x > 1350 || k > 500) break;
    yol.push({ t: i * dt, x, k });
  }
  return yol;
}
