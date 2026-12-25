// İki nokta arasındaki kuş uçuşu uzaklık (km, haversine) ve yürüme süresi. Saf hesap, testli.
const RAD = Math.PI / 180;
export interface Yer { enlem: number; boylam: number }
export function uzaklik(a: Yer, b: Yer): number {
  const s = Math.sin(((b.enlem - a.enlem) * RAD) / 2) ** 2 + Math.cos(a.enlem * RAD) * Math.cos(b.enlem * RAD) * Math.sin(((b.boylam - a.boylam) * RAD) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}
/** Düz arazide 4,5 km/sa; gerçek yol kuş uçuşundan uzundur. */
export const HIZ = 4.5;
export function yurume(km: number): string {
  const dk = Math.round((km / HIZ) * 4) * 15;
  return dk < 60 ? `${dk} dk` : `${Math.floor(dk / 60)} sa${dk % 60 ? ` ${dk % 60} dk` : ''}`;
}
