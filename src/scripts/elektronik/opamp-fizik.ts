// OP-AMP FİZİĞİ (v0.54.0). Saf hesap: DOM ve Three.js yok, testli (tests/opamp.test.ts).
// Gerçek parça: Texas Instruments LM358 (SLOS068, "LM358, LM358A" sütunu; https://www.ti.com/product/LM358).
// Datasheet'ten alınanlar (25 °C, VS = 15 V): açık çevrim kazancı tipik 100 V/mV (RL ≥ 2 kΩ; en az 25 V/mV), kazanç–bant genişliği
// çarpımı 0,7 MHz, dönüş hızı 0,3 V/µs (G = +1), ofset gerilimi tipik 3 mV (en çok 7 mV), giriş kutuplama akımı tipik 20 nA
// (en çok 250 nA), ortak mod aralığı (V−)…(V+) − 1,5 V, çıkış üst rayın 1,5 V altına kadar iner/çıkar.
// "Temsilî" diye işaretlenenler datasheet'te yok: tek kutuplu modelin sayfadaki kolay haline uyum için seçildi.

export const ondalik = (x: number, n: number) => x.toFixed(n).replace('.', ',').replace('-', '−');

export interface OpAmp {
  /** Açık çevrim DC kazancı (V/V). Datasheet tipik 100 V/mV. */
  A0: number;
  /** Kazanç–bant genişliği çarpımı (Hz). */
  GBW: number;
  /** Dönüş hızı (V/s). */
  SR: number;
  /** Çıkışın en yüksek ve en düşük değeri (V). Çift besleme ±15 V'ta üst sınır V+ − 1,5; alt sınırın simetrik olması temsilî. */
  ust: number;
  alt: number;
}
export const LM358: OpAmp = { A0: 1e5, GBW: 0.7e6, SR: 0.3e6, ust: 13.5, alt: -13.5 };
/** LM358'in datasheet'teki ek değerleri (sayfada ve sahnede gösterilir). */
export const LM358_VERI = { Vos: 3e-3, VosEnCok: 7e-3, Ib: 20e-9, IbEnCok: 250e-9, Icc: 0.35e-3 /* kanal başına, ailenin tablosu */, VS: 15 };

/** Kutup frekansı (Hz): tek kutuplu model, A(f) = A0 / (1 + jf/fp), A0·fp = GBW. */
export const kutup = (o: OpAmp = LM358) => o.GBW / o.A0;

/** Açık çevrim kazancının genliği ve fazı (derece). */
export function acikKazanc(f: number, o: OpAmp = LM358): { mag: number; faz: number } {
  const u = f / kutup(o);
  return { mag: o.A0 / Math.sqrt(1 + u * u), faz: -(Math.atan(u) * 180) / Math.PI };
}

/**
 * Evirmeyen yükselteç: V₋ = β·Vout, β = Rg/(Rg+Rf) = 1/G. Kapalı çevrim kazancı A/(1 + Aβ).
 * Tek kutup olduğu için kapalı çevrimde de tek kutup var: DC kazancı A0/(1 + A0β), kutup frekansı fp·(1 + A0β).
 */
export function kapaliKazanc(f: number, beta: number, o: OpAmp = LM358): { mag: number; faz: number; dc: number; f3: number } {
  const T0 = o.A0 * beta, dc = o.A0 / (1 + T0), f3 = kutup(o) * (1 + T0), u = f / f3;
  return { mag: dc / Math.sqrt(1 + u * u), faz: -(Math.atan(u) * 180) / Math.PI, dc, f3 };
}
/** Döngü kazancı A·β: geri beslemenin iki girişi ne kadar sıkı eşitlediğini söyler. */
export const dongu = (beta: number, o: OpAmp = LM358) => o.A0 * beta;

/** Çıkış tepe değeri Vp olan sinüsün dönüş hızına takılmadan geçebildiği en yüksek frekans (tam güç bant genişliği). */
export const tamGucBandi = (Vp: number, o: OpAmp = LM358) => o.SR / (2 * Math.PI * Vp);

/** Fark girişindeki iki transistörün akım paylaşımı: I1/(I1+I2) = 1/(1 + e^(−Vd/VT)). Shockley, VT = kT/q. */
export const VT = 0.02585; // 300 K
export function ciftPay(Vd: number): { p1: number; p2: number; fark: number } {
  const p1 = 1 / (1 + Math.exp(-Vd / VT));
  return { p1, p2: 1 - p1, fark: p1 - (1 - p1) }; // fark = tanh(Vd / 2VT)
}

export interface Adim { t: number[]; vin: number[]; vm: number[]; vo: number[]; vd: number[]; dolu: boolean[]; egimde: boolean[] }
export interface SimAyar { f: number; Vp: number; /** 1/G; 0 ise geri besleme yok (V₋ toprakta) */ beta: number; donem?: number; o?: OpAmp }

/**
 * Zaman alanı. Tek kutuplu op-amp: dVo/dt = ωc (Vss − Vo), Vss = A0·Vin/(1 + A0β), ωc = 2π fp (1 + A0β).
 * Üstüne iki gerçek sınır: çıkış rayları (kırpma) ve dönüş hızı (|dVo/dt| ≤ SR).
 * Üstel adım kullanıldığı için dt büyük olsa da kararlı. Önce dengeye oturması için ısınma döngüleri koşar; sonraki `donem` döngü döner.
 */
export function benzet(a: SimAyar): Adim {
  const o = a.o ?? LM358, donem = a.donem ?? 3, N = 900, T = 1 / a.f, dt = T / N, wp = 2 * Math.PI * kutup(o), wc = wp * (1 + o.A0 * a.beta);
  // Isınma: dengeye oturması 5/(ωc T) döngü sürer (açık çevrimde kutup 7 Hz: yavaş), en az bir döngü.
  const isin = Math.min(300, Math.max(1, Math.ceil(5 / (wc * T)))), e = 1 - Math.exp(-wc * dt), k = o.A0 / (1 + o.A0 * a.beta), M = (donem + isin) * N, N0 = isin * N;
  const vo = new Float64Array(M + 1), vin = new Float64Array(M), sinirda = new Uint8Array(M), egimde = new Uint8Array(M);
  for (let n = 0; n < M; n++) {
    vin[n] = a.Vp * Math.sin(2 * Math.PI * a.f * n * dt);
    // Sürücü kırpılmaz: raya yaslanan yalnız çıkış. Kırpılmış hedefe gitmek yanlış olurdu (açık çevrimde A0·Vd yüzlerce volt eder).
    let d = (k * vin[n] - vo[n]) * e;
    const sinir = o.SR * dt;
    if (Math.abs(d) > sinir) { d = Math.sign(d) * sinir; egimde[n] = 1; }
    vo[n + 1] = Math.min(o.ust, Math.max(o.alt, vo[n] + d));
    sinirda[n] = Math.abs(vo[n + 1]) >= Math.min(o.ust, -o.alt) - 1e-9 ? 1 : 0;
  }
  const r: Adim = { t: [], vin: [], vm: [], vo: [], vd: [], dolu: [], egimde: [] };
  for (let n = N0; n < M; n++) {
    const v = vo[n + 1];
    // V₊ − V₋: iki büyük sayının farkı sayısal gürültüye boğulur. Sınırsız çalışırken op-amp'in kendi denkleminden alınır:
    // A0·Vd = Vo + Vo'/ωp. Raya ya da dönüş hızına dayanınca denklem geçerli değil; orada fark doğrudan Vin − β·Vo.
    const sinirli = sinirda[n] || egimde[n] || sinirda[n - 1] || egimde[n - 1];
    const dv = (vo[n + 1] - vo[n - 1]) / (2 * dt);
    r.t.push((n - N0) * dt); r.vin.push(vin[n]); r.vo.push(v); r.vm.push(a.beta * v);
    r.vd.push(sinirli ? vin[n] - a.beta * v : (v + dv / wp) / o.A0);
    r.dolu.push(!!sinirda[n]); r.egimde.push(!!egimde[n]);
  }
  return r;
}

/** Bir dizinin tepe değeri (mutlak). */
export const tepe = (x: number[]) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Açık ya da kapalı çevrimde Vin → Vout (DC) aktarım eğrisi: eğim A0/(1 + A0β), raylarda kırpılır; ofset yok (temsilî). */
export function aktarim(Vin: number, beta: number, o: OpAmp = LM358): number {
  return Math.min(o.ust, Math.max(o.alt, (o.A0 * Vin) / (1 + o.A0 * beta)));
}
/** Ucu raya dayanmadan verilebilecek en büyük giriş tepesi. */
export const dogrusalSinir = (beta: number, o: OpAmp = LM358) => (o.ust * (1 + o.A0 * beta)) / o.A0;

export function frekansYaz(f: number): string {
  return f >= 1e6 ? `${ondalik(f / 1e6, 2)} MHz` : f >= 1e3 ? `${ondalik(f / 1e3, f >= 1e4 ? 1 : 2)} kHz` : `${ondalik(f, f >= 100 ? 0 : 1)} Hz`;
}

export interface OpDurum { vo: number }
/**
 * Tek adım, durum tutarak (canlı sahneler için). Giriş de türeviyle verilir (dvin, V/s).
 * Kalan fark `Vo' = ωc (Vss − Vo)`: Vss doğrusal değişirken çözüm kapalı biçimde bilinir, adım uzunluğundan bağımsız.
 * vd: sınırsız çalışırken op-amp'in kendi denkleminden (A0·Vd = Vo + Vo'/ωp); rayda ya da dönüş hızında doğrudan Vin − β·Vo.
 */
export function opAdim(s: OpDurum, vin: number, dvin: number, beta: number, dt: number, o: OpAmp = LM358): { vo: number; vd: number; dolu: boolean; egimde: boolean } {
  const wp = 2 * Math.PI * kutup(o), wc = wp * (1 + o.A0 * beta), k = o.A0 / (1 + o.A0 * beta);
  const vss = k * vin, dvss = k * dvin, geri = vss - dvss / wc;                // yarı-durağan denge: Vss − Vss'/ωc
  const eski = geri - dvss * dt, yeni = geri + (s.vo - eski) * Math.exp(-wc * dt);
  let d = yeni - s.vo, egimde = false;
  if (Math.abs(d) > o.SR * dt) { d = Math.sign(d) * o.SR * dt; egimde = true; }
  const ham = s.vo + d, vo = Math.min(o.ust, Math.max(o.alt, ham)), dolu = vo !== ham || Math.abs(vo) >= Math.min(o.ust, -o.alt) - 1e-9;
  s.vo = vo;
  return { vo, vd: egimde || dolu ? vin - beta * vo : (vo + dvss / wp) / o.A0, dolu, egimde };
}
