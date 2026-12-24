// KURAN · "Oynat" durum makinesi (v0.19). DOM ve zamanlayıcı yok: `ilerle(dt)` ana döngüden çağrılır, böylece
// sekme gizliyken ya da harita ekranda değilken döngü durunca Oynat da durur. Testleri tests/kuran.test.ts'de.
//
// Her olay için iki faz: geçiş (kamera önceki olaydan bu olaya süzülür) ve bekleme (olay okunur).
// Süre dağılımı: geçiş %40, bekleme %60.
import { HIZLAR, type Hiz } from './veri.ts';

export type Komut =
  | { tur: 'git'; index: number; gecisSure: number }
  | { tur: 'durdu' }
  | { tur: 'bitti' };

export class Oynatici {
  oynuyor = false;
  /** Seçili olay (−1: henüz hiçbiri) */
  index = -1;
  faz: 'gecis' | 'bekle' = 'bekle';
  hiz: Hiz = 'normal';
  private gecen = 0;

  readonly n: number;

  constructor(n: number) {
    this.n = n;
  }

  get olayBasinaSure() {
    return HIZLAR[this.hiz];
  }
  get gecisSuresi() {
    return this.olayBasinaSure * 0.4;
  }
  get beklemeSuresi() {
    return this.olayBasinaSure * 0.6;
  }

  private git(i: number): Komut {
    this.index = Math.max(0, Math.min(this.n - 1, i));
    this.faz = 'gecis';
    this.gecen = 0;
    return { tur: 'git', index: this.index, gecisSure: this.gecisSuresi };
  }

  /** Oynat'a basıldı: sonda ya da hiç başlamadıysa baştan, değilse kaldığı yerden. */
  oyna(): Komut[] {
    if (this.n === 0) return [];
    this.oynuyor = true;
    if (this.index < 0 || (this.index >= this.n - 1 && this.faz === 'bekle')) return [this.git(0)];
    return [];
  }

  duraklat(): Komut[] {
    if (!this.oynuyor) return [];
    this.oynuyor = false;
    return [{ tur: 'durdu' }];
  }

  ileri(): Komut[] {
    return [this.git(this.index < 0 ? 0 : this.index + 1)];
  }

  geri(): Komut[] {
    return [this.git(this.index < 0 ? 0 : this.index - 1)];
  }

  /** Dışarıdan seçim (zaman çizgisi ya da haritadan tıklama): Oynat durumunu bozmaz. */
  sec(i: number): Komut[] {
    return [this.git(i)];
  }

  ilerle(dt: number): Komut[] {
    if (!this.oynuyor || this.index < 0) return [];
    this.gecen += dt;
    const k: Komut[] = [];
    if (this.faz === 'gecis' && this.gecen >= this.gecisSuresi) {
      this.gecen -= this.gecisSuresi;
      this.faz = 'bekle';
    }
    if (this.faz === 'bekle' && this.gecen >= this.beklemeSuresi) {
      if (this.index + 1 >= this.n) {
        this.oynuyor = false;
        k.push({ tur: 'bitti' });
      } else k.push(this.git(this.index + 1));
    }
    return k;
  }

  /** Hız değişince çalışan geçişin süresi yeniden hesaplanır; geçen süre aynı kalır. */
  hizAyarla(h: Hiz) {
    this.hiz = h;
  }
}
