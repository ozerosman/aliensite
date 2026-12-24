// KURAN · "O gece gökyüzü" şeridi (v0.19, plan dışı kendi fikrim): seçili olayın gecesinde Güneş ve Ay ne zaman
// ufkun üstündeydi, Ay ne kadar aydınlıktı. Saf hesap; çizim vahiy.ts'de. Zaman = Mekke yerel ortalama güneş saati.
import { MEKKE, evreAdi, gokDurumu, type Yer } from './astro.ts';

export interface GeceSeridi {
  /** Pencerenin başı (evrensel zamanda Jülyen gün): olaydan önceki son yerel öğle. */
  jd0: number;
  /** Örnek aralığı (gün) */
  adim: number;
  /** Her örnekteki yükseklikler (derece); örnek i, yerel saat 12 + i·adim·24 */
  gunes: number[];
  ay: number[];
  /** Olay anındaki Ay: aydınlık oranı (0–1) ve evre adı */
  aydinlik: number;
  evre: string;
  /** Yerel güneş saati (0–24) olarak doğuş/batış; pencerede yoksa null */
  gunesBatis: number | null;
  gunesDogus: number | null;
  ayDogus: number | null;
  ayBatis: number | null;
  /** Olayın pencere içindeki yeri (0–1) */
  olayKonumu: number;
}

const ADIM = 10 / 1440; // 10 dakika

/** [i, i+1] arasında yükseklik eşiği h0'ı geçen anı bulur (doğrusal). yon: +1 yükselirken (doğuş), −1 alçalırken (batış). */
function gecis(y: number[], h0: number, yon: 1 | -1, sonra = 0): number | null {
  for (let i = Math.max(0, Math.floor(sonra)); i < y.length - 1; i++) {
    const a = y[i] - h0;
    const b = y[i + 1] - h0;
    if (yon === 1 ? a < 0 && b >= 0 : a >= 0 && b < 0) return i + a / (a - b);
  }
  return null;
}

const yerelSaat = (i: number | null) => (i === null ? null : (12 + i * ADIM * 24) % 24);

export function geceSeridi(jdOlay: number, yer: Yer = MEKKE): GeceSeridi {
  const N = Math.floor(jdOlay + yer.boylam / 360);
  const jd0 = N - yer.boylam / 360; // yerel ortalama öğle
  const n = Math.round(1 / ADIM) + 1;
  const gunes: number[] = [];
  const ay: number[] = [];
  for (let i = 0; i < n; i++) {
    const d = gokDurumu(jd0 + i * ADIM, yer);
    gunes.push(d.gunes.yukseklik);
    ay.push(d.ay.yukseklik);
  }
  const d0 = gokDurumu(jdOlay, yer);
  const gb = gecis(gunes, -0.833, -1);
  const gd = gecis(gunes, -0.833, 1, gb ?? 0);
  return {
    jd0,
    adim: ADIM,
    gunes,
    ay,
    aydinlik: d0.aydinlik,
    evre: evreAdi(d0.elongasyon),
    gunesBatis: yerelSaat(gb),
    gunesDogus: yerelSaat(gd),
    ayDogus: yerelSaat(gecis(ay, 0.125, 1)),
    ayBatis: yerelSaat(gecis(ay, 0.125, -1)),
    olayKonumu: Math.max(0, Math.min(1, jdOlay - jd0)),
  };
}

/** 7,5 → "07:30" */
export function saatYaz(h: number | null): string {
  if (h === null) return '—';
  const dk = Math.round(h * 60) % 1440;
  return `${String(Math.floor(dk / 60)).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`;
}
