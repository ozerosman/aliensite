// Araç ve kart kaydı: klasördeki her tanım dosyası kendiliğinden listelenir (yalnız tarayıcı/derleme tarafında; testler dosyaları doğrudan içe alır).
import type { AracTanimi, KartProfili } from './tanim.ts';

const araclarDosya = import.meta.glob('./araclar/*.tanim.ts', { eager: true }) as Record<string, { default: AracTanimi }>;
const kartlarDosya = import.meta.glob('./kartlar/*.kart.ts', { eager: true }) as Record<string, { default: KartProfili }>;

export const araclar: AracTanimi[] = Object.values(araclarDosya).map((m) => m.default);
export const kartlar: KartProfili[] = Object.values(kartlarDosya).map((m) => m.default);
