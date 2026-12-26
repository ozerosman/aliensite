// SENSÖRLER: ivmeölçer, jiroskop, barometre, GNSS, yere bakan lazer. Her biri kendi hızında örnek alır; örnek, gerçek durumdan
// (t_örnek anında) üretilir ve ancak t_örnek + dönüşüm gecikmesi + veri yolu süresi sonra işlemciye ulaşır. Anahtar kapalıysa
// sensör kusursuzdur (gürültü ve sapma yok); GNSS ve lazer kapalıysa hiç örnek vermez.
import type { AracTanimi } from './tanim.ts';
import { Ucus } from './fizik.ts';
import { rastgele, normal } from './rastgele.ts';

export interface Anahtarlar {
  /** Gürültü + sapma: ivmeölçer / jiroskop / barometre hatası. */
  ivmeGurultu: boolean;
  jiroGurultu: boolean;
  baroHata: boolean;
  gnss: boolean;
  lazer: boolean;
  gecikenMotor: boolean;
  kalman: boolean;
}
export const varsayilanAnahtarlar = (): Anahtarlar => ({ ivmeGurultu: false, jiroGurultu: false, baroHata: false, gnss: true, lazer: true, gecikenMotor: false, kalman: true });

export type SensorAdi = 'ivme' | 'jiro' | 'baro' | 'gnss' | 'lazer';

export interface Ornek {
  /** Örneğin alındığı an ve işlemcide kullanılabildiği an (s). */
  t: number;
  tHazir: number;
  /** ivme: [fU, fN]; jiro: [w]; baro: [h]; gnss: [x, vx, vz]; lazer: [uzaklık]. */
  d: number[];
}

export class SensorTakimi {
  readonly a: AracTanimi;
  sw: Anahtarlar;
  /** Gerçek sapmalar (bilinmez, süzgeç tahmin eder). */
  readonly sapma: { ba: number; bg: number; bb: number };
  private r: () => number;
  private sonT: Record<SensorAdi, number> = { ivme: -1, jiro: -1, baro: -1, gnss: -1, lazer: -1 };
  private kuyruk: Record<SensorAdi, Ornek[]> = { ivme: [], jiro: [], baro: [], gnss: [], lazer: [] };
  private son: Record<SensorAdi, Ornek | null> = { ivme: null, jiro: null, baro: null, gnss: null, lazer: null };
  /** Ölçülen son değerler (grafik için; gecikmeden bağımsız, örnek anındaki değer). */
  readonly kayit: Record<SensorAdi, Ornek | null> = { ivme: null, jiro: null, baro: null, gnss: null, lazer: null };

  constructor(a: AracTanimi, tohum: number, sw: Anahtarlar) {
    this.a = a;
    this.sw = sw;
    this.r = rastgele(tohum * 7919 + 101);
    const isaret = () => (this.r() < 0.5 ? -1 : 1);
    this.sapma = { ba: isaret() * a.sensorler.ivme.sapma, bg: isaret() * a.sensorler.jiro.sapma, bb: isaret() * a.sensorler.baro.sapma };
  }

  private g(sigma: number): number {
    return sigma * normal(this.r);
  }

  /** Her fizik adımından sonra çağrılır. */
  ornekle(u: Ucus): void {
    const t = u.s.t;
    const sn = this.a.sensorler;
    const h = u.ayakYuksekligi();
    const al = (ad: SensorAdi, ayar: { hz: number; gecikme: number; yol: number }, veri: () => number[]) => {
      if (t - this.sonT[ad] + 1e-9 < 1 / ayar.hz) return;
      this.sonT[ad] = t;
      const o: Ornek = { t, tHazir: t + ayar.gecikme + ayar.yol, d: veri() };
      this.kuyruk[ad].push(o);
      this.kayit[ad] = o;
    };
    al('ivme', sn.ivme, () => {
      const on = this.sw.ivmeGurultu;
      return [u.kuv.fU + (on ? this.sapma.ba + this.g(sn.ivme.sigma) : 0), u.kuv.fN + (on ? this.g(sn.ivme.sigma) : 0)];
    });
    al('jiro', sn.jiro, () => [u.s.w + (this.sw.jiroGurultu ? this.sapma.bg + this.g(sn.jiro.sigma) : 0)]);
    al('baro', sn.baro, () => [h + (this.sw.baroHata ? this.sapma.bb + this.g(sn.baro.sigma) : 0)]);
    if (this.sw.gnss)
      al('gnss', sn.gnss, () => [u.s.x + this.g(sn.gnss.sigma), u.s.vx + this.g(sn.gnss.sigmaHiz), u.s.vz + this.g(sn.gnss.sigmaHiz)]);
    if (this.sw.lazer) {
      const c = Math.cos(u.s.th);
      const d = c > 0.3 ? h / c : Infinity;
      if (d <= sn.lazer.menzil) al('lazer', sn.lazer, () => [d + this.g(sn.lazer.sigma)]);
    }
  }

  /** İşlemcinin şimdi okuyabildiği en yeni örnek (t_hazır ≤ t). Okunan örnekten öncekiler atılır. */
  oku(ad: SensorAdi, t: number): Ornek | null {
    const k = this.kuyruk[ad];
    let i = -1;
    while (i + 1 < k.length && k[i + 1].tHazir <= t) i++;
    if (i >= 0) {
      this.son[ad] = k[i];
      k.splice(0, i + 1);
    }
    return this.son[ad];
  }

  /** Okumadan, o sensörden henüz alınmamış yeni örnek var mı? (süzgeç her örneği yalnız bir kez kullanır) */
  yeniOrnekler(ad: SensorAdi, t: number): Ornek[] {
    const k = this.kuyruk[ad];
    const cikan: Ornek[] = [];
    while (k.length && k[0].tHazir <= t) {
      const o = k.shift()!;
      this.son[ad] = o;
      cikan.push(o);
    }
    return cikan;
  }
}
