// BÜYÜK UYDULAR VE HALKA (v0.20.1). Yörüngeler çember, gezegenin ekvator düzleminde (Triton hariç).
// a (km), P (gün), r (km) gerçek. Yerleri:
//   - Dört Galileo uydusu: ortalama boylamlar (Lieske; Meeus 44. bölüm), hata birkaç derece. `L0`, `n`: JD 2443000,5'ten beri.
//   - Ötekiler: hızları ve uzaklıkları gerçek, ama o anki yerleri DEĞİL (başlangıç keyfî). Ekranda yazar.
import type { GezegenId } from './yorunge.ts';

const DER = Math.PI / 180;

export interface Uydu { id: string; ad: string; gezegen: GezegenId; a: number; P: number; r: number; renk: string; L0?: number; n?: number; egim?: number; cumle: string }

export const UYDULAR: Uydu[] = [
  { id: 'phobos', ad: 'Phobos', gezegen: 'mars', a: 9376, P: 0.31891, r: 11.3, renk: '#b09a88', cumle: 'Mars’ın bir gününde üç tur atar; yavaş yavaş Mars’a yaklaşıyor.' },
  { id: 'deimos', ad: 'Deimos', gezegen: 'mars', a: 23463, P: 1.26244, r: 6.2, renk: '#c4b3a0', cumle: 'Yalnız 12 km çapında.' },
  { id: 'io', ad: 'Io', gezegen: 'jupiter', a: 421800, P: 1.769138, r: 1821.6, renk: '#f2dc6b', L0: 106.07719, n: 203.48895579, cumle: 'Güneş Sistemi’nin en volkanik yeri: Jüpiter’in gelgiti içini sürekli yoğuruyor.' },
  { id: 'europa', ad: 'Europa', gezegen: 'jupiter', a: 671100, P: 3.551181, r: 1560.8, renk: '#e6dccb', L0: 175.73161, n: 101.374724735, cumle: 'Buz kabuğunun altında tuzlu bir okyanus olduğu düşünülüyor.' },
  { id: 'ganymede', ad: 'Ganymede', gezegen: 'jupiter', a: 1070400, P: 7.154553, r: 2634.1, renk: '#b3a593', L0: 120.55883, n: 50.317609209, cumle: 'En büyük uydu; Merkür’den bile büyük.' },
  { id: 'callisto', ad: 'Callisto', gezegen: 'jupiter', a: 1882700, P: 16.689017, r: 2410.3, renk: '#857868', L0: 84.44459, n: 21.571071177, cumle: 'Yüzeyi kraterle dolu: milyarlarca yıldır neredeyse hiç yenilenmedi.' },
  { id: 'enceladus', ad: 'Enceladus', gezegen: 'saturn', a: 238040, P: 1.370218, r: 252.1, renk: '#f4f8ff', cumle: 'Güney kutbundan uzaya su buharı fışkırtıyor; Satürn’ün E halkasını o besliyor.' },
  { id: 'rhea', ad: 'Rhea', gezegen: 'saturn', a: 527070, P: 4.517503, r: 763.8, renk: '#c9c9c9', cumle: 'Satürn’ün ikinci büyük uydusu.' },
  { id: 'titan', ad: 'Titan', gezegen: 'saturn', a: 1221870, P: 15.945421, r: 2574.7, renk: '#e8a94e', cumle: 'Kalın atmosferi, metan yağmurları ve gölleri olan tek uydu.' },
  { id: 'titania', ad: 'Titania', gezegen: 'uranus', a: 436300, P: 8.705872, r: 788.9, renk: '#c4b8ae', cumle: 'Uranüs yan yattığı için uyduları da dik bir çemberde dolanır.' },
  { id: 'oberon', ad: 'Oberon', gezegen: 'uranus', a: 583500, P: 13.463239, r: 761.4, renk: '#a89a92', cumle: 'Uranüs’ün en dıştaki büyük uydusu.' },
  { id: 'triton', ad: 'Triton', gezegen: 'neptun', a: 354800, P: 5.876854, r: 1353.4, renk: '#e4cfc8', egim: 156.9, cumle: 'Gezegeninin dönüşüne ters dolanan tek büyük uydu: büyük ihtimalle sonradan yakalandı.' },
];

/** Uydunun yörüngedeki açısı (derece). Galileo uydularında ekinokstan ölçülen boylam; ötekilerde keyfî başlangıçlı faz. */
export function uyduAcisi(u: Uydu, ms: number): number {
  const jd = ms / 86400000 + 2440587.5;
  if (u.L0 !== undefined && u.n !== undefined) {
    const t = jd - 2443000.5;
    const L = (id: string) => { const x = UYDULAR.find((k) => k.id === id)!; return x.L0! + x.n! * t; };
    // Rezonansın zorladığı salınım (Meeus 44'ün en büyük terimleri): Io ±0,47°, Europa ±1,06°
    const salinim = u.id === 'io' ? 0.47259 * Math.sin(2 * (L('io') - L('europa')) * DER) : u.id === 'europa' ? 1.06476 * Math.sin(2 * (L('europa') - L('ganymede')) * DER) : 0;
    return (u.L0 + u.n * t + salinim + 0.698) % 360; // 0,698°: boylam başlangıcı B1950'den J2000'e
  }
  return ((360 / u.P) * (jd - 2451545)) % 360;
}

/** Laplace rezonansı: λ(Io) − 3 λ(Europa) + 2 λ(Ganymede), 0–360. Hep 180: üçü hiç aynı tarafta dizilemez. */
export function laplaceAcisi(ms: number): number {
  const t = ms / 86400000 + 2440587.5 - 2443000.5;
  const L = (id: string) => { const x = UYDULAR.find((u) => u.id === id)!; return x.L0! + x.n! * t; }; // ortalama boylam
  return (((L('io') - 3 * L('europa') + 2 * L('ganymede')) % 360) + 360) % 360;
}

/** Satürn'ün GM'i (km³/s²) ve halkanın görünen iç–dış yarıçapı (km) */
export const GM_SATURN = 3.7931e7;
export const HALKA_IC = 74658;
export const HALKA_DIS = 136775;
/** Halkada r (km) uzaklığındaki parçanın dolanma süresi (saat): her parça kendi başına bir uydudur. */
export const halkaPeriyodu = (r: number) => (2 * Math.PI * Math.sqrt(r ** 3 / GM_SATURN)) / 3600;
