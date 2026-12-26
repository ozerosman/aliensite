// SAHNE ZAMANI (v0.36). Saf hesap: DOM yok, bu yüzden testlerle sınanıyor.
//
// Bir sahne, tek bir zaman T (saniye) ile yürüyen perdelerden oluşur. Her perde bir fikir anlatır ve
// altında tek cümle durur. Sahnenin durumu T'nin fonksiyonudur (zıplama olmasın diye ara değerler
// yumuşak): perdeye atlamak yalnızca T'yi o perdenin başına koymaktır.
//
// Kullanıcı bir perdeyle etkileşirse (bir noktayı sürüklemek gibi) zaman o perdede durur ("tut");
// kullanıcı "Sonraki" diyene kadar kendiliğinden ilerlemez.

export const kis01 = (x: number) => Math.min(1, Math.max(0, x));
/** [a, b] aralığında 0..1 ilerleme. */
export const dilim = (t: number, a: number, b: number) => kis01((t - a) / (b - a));
/** Beşinci dereceden yumuşak geçiş: başta ve sonda hız ve ivme sıfır. */
export const yumusak = (u: number) => {
  const x = kis01(u);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** Çarpansal ara değer (a, b > 0): zoom gibi ölçek değişimleri doğrusal değil üstel gider. */
export const logLerp = (a: number, b: number, u: number) => a * Math.pow(b / a, u);
/** Ekranda 1 → 2 gibi düzgün geçiş: bir değeri hedefe doğru üstel yaklaştırır (kare kare güncelleme için). */
export const yaklas = (simdi: number, hedef: number, dt: number, tau = 0.12) => simdi + (hedef - simdi) * (1 - Math.exp(-dt / tau));
export const logYaklas = (simdi: number, hedef: number, dt: number, tau = 0.15) => Math.exp(yaklas(Math.log(simdi), Math.log(hedef), dt, tau));

export interface Perde {
  ad: string;
  /** Saniye. Son perdede bu süreden sonra durur (bekler). */
  sure: number;
  /** Altta duran tek cümle. */
  metin: string;
}

export class Cizelge {
  readonly perdeler: Perde[];
  readonly basla: number[];
  readonly toplam: number;
  /** Toplam süre içinde geçen zaman (son perdede süre aşılabilir; boşta hareketler için). */
  T = 0;
  /** Kullanıcı bu perdeyle oynuyor: zaman ilerlemez. */
  tutuk = false;

  constructor(perdeler: Perde[]) {
    this.perdeler = perdeler;
    let s = 0;
    this.basla = perdeler.map((p) => {
      const b = s;
      s += p.sure;
      return b;
    });
    this.toplam = s;
  }

  /** T'nin düştüğü perde. */
  get perde(): number {
    for (let i = this.perdeler.length - 1; i >= 0; i--) if (this.T >= this.basla[i]) return i;
    return 0;
  }
  /** Perde içinde 0..1. */
  get u(): number {
    const i = this.perde;
    return kis01((this.T - this.basla[i]) / this.perdeler[i].sure);
  }
  /** Son perdede mi (süre dolmuş, bekliyor)? */
  get bitti(): boolean {
    return this.T >= this.toplam;
  }

  /** dt kadar ilerler. Perde değiştiyse true. */
  ilerle(dt: number): boolean {
    const once = this.perde;
    if (this.tutuk) return false;
    this.T += dt;
    // Son perdede süre aşılırsa T büyümeye devam eder (boşta hareket), perde numarası sabit kalır
    return this.perde !== once;
  }
  git(i: number) {
    const k = Math.max(0, Math.min(this.perdeler.length - 1, i));
    this.T = this.basla[k];
    this.tutuk = false;
  }
  /** Perdenin sonuna atlar (animasyon kapalıyken adımlama). */
  sonaGit(i: number) {
    const k = Math.max(0, Math.min(this.perdeler.length - 1, i));
    this.T = this.basla[k] + this.perdeler[k].sure;
    this.tutuk = false;
  }
  sonraki() {
    this.git(this.perde + 1);
  }
  onceki() {
    // Perdenin başından ilerlemişsek önce başına dön, değilse bir öncekine geç
    const i = this.perde;
    if (this.T - this.basla[i] > 1.2) this.git(i);
    else this.git(i - 1);
  }
  bas() {
    this.git(0);
  }
}
