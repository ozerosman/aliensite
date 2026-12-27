// JÜPİTER'İN ÜST ATMOSFERİ (saf hesap). Galileo sondası (1995): 1 barda 166,1 K, 22 barda 427,7 K; aradaki profil kuru adyabata çok yakın.
// İki ölçüm arasını T = T1·P^k ile bağlıyorum. Yükseklik 1 bara göre, kilometre; sıcaklık gradyanı iki ölçümden: 22 bar 132 km aşağıda.
export const T1 = 166.1, P_DIP = 22, T_DIP = 427.7, KM_DIP = 132;
export const US = Math.log(T_DIP / T1) / Math.log(P_DIP);
export const sicaklik = (bar: number) => T1 * bar ** US;
export const yukseklik = (bar: number) => (-(sicaklik(bar) - T1) * KM_DIP) / (T_DIP - T1);
export const basinc = (km: number) => ((T1 - (km * (T_DIP - T1)) / KM_DIP) / T1) ** (1 / US);
/** Denge modelinin öngördüğü bulut tabanları, yaklaşık. Sonda bulutsuz bir yarıktan indiği için üç katı net göremedi. */
export const KATLAR = [
  { ad: 'Amonyak buzu', bar: 0.7 },
  { ad: 'Amonyum hidrosülfür', bar: 2.2 },
  { ad: 'Su bulutu', bar: 5.5 },
] as const;
export const UST_BAR = 0.55;
