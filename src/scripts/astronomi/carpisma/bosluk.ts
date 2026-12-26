// Galaksiler çarpışınca: yıldızların arasındaki boşluk. Tek karşılaştırma: Güneş 1 cm'lik bir bilye olsaydı en yakın yıldız nerede olurdu?
// Girdi: Güneş çevresindeki yıldız sayı yoğunluğu 0,0984 ± 0,0068 yıldız/pc³ (Mamajek, RECONS 10 pc sayımına dayanır; beyaz cüceler dahil, kahverengi cüceler hariç).

/** 1 pc = 3,0857e16 m. */
export const PC_M = 3.085677581e16;
/** Güneş'in yarıçapı, m (IAU 2015 nominal). */
export const GUNES_YARICAP_M = 6.957e8;
/** Güneş çevresinde yıldız sayı yoğunluğu, yıldız/pc³. */
export const GUNES_CEVRESI_YOGUNLUK = 0.0984;
/** Güneş'in yüzeyinden kaçış hızı, km/s: √(2GM/R). */
export const KACIS_YUZEY = 617.7;

/** Rastgele (Poisson) dağılmış noktalarda en yakın komşuya ortalama uzaklık: Γ(4/3) (3 / 4π n)^{1/3} ≈ 0,554 n^{−1/3} (Hertz, 1909). */
export function enYakinKomsu(n: number): number {
  return GAMA43 * Math.cbrt(3 / (4 * Math.PI * n));
}

/** Γ(4/3) = 0,89298; 0,893 yeterli. */
export const GAMA43 = 0.89298;

/** Ortalama aralık n^{−1/3}, pc. */
export const ortalamaAralik = (n: number) => Math.cbrt(1 / n);

/** Güneş bir bilye olsaydı (çapı bilyeCm), tipik en yakın yıldızın uzaklığı, km. */
export function bilyeMesafeKm(n: number, bilyeCm = 1): number {
  const d = enYakinKomsu(n) * PC_M; // m
  const oran = d / (2 * GUNES_YARICAP_M);
  return (oran * bilyeCm) / 1e5; // cm → km
}

/** Güneş çapının kaç katı: en yakın yıldız. */
export const capOrani = (n: number) => (enYakinKomsu(n) * PC_M) / (2 * GUNES_YARICAP_M);

/**
 * İki yıldızın yüzeylerinin değmesi için tesir kesiti, pc²: π (2R)² (1 + v_kaçış² / v_göreli²).
 * İkinci terim yerçekimsel odaklanmadır; yıldızlar birbirine doğru eğilir.
 */
export function carpismaKesiti(vGoreli: number, R_m = GUNES_YARICAP_M, vKacis = KACIS_YUZEY): number {
  const Rpc = R_m / PC_M;
  return Math.PI * (2 * Rpc) ** 2 * (1 + (vKacis / vGoreli) ** 2);
}

/** Bir yıldızın L pc'lik yolda karşılaşacağı yıldız sayısının beklenen değeri (Poisson ortalaması): n σ L. */
export const yolBasinaCarpisma = (n: number, L: number, vGoreli: number) => n * carpismaKesiti(vGoreli) * L;

/** Tüm çarpışma boyunca beklenen yıldız–yıldız çarpışması: N yıldız × her birinin yolundaki beklenen sayı. */
export const toplamCarpisma = (N: number, n: number, L: number, vGoreli: number) => N * yolBasinaCarpisma(n, L, vGoreli);
