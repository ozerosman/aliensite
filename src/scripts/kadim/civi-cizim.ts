// ÇİVİ İŞARETİ ÇİZİMİ (v0.30). Saf metin üretir (SVG parçası); DOM'a dokunmaz, testli.
// Bir çivi, kamışın kilde bıraktığı oyuktur: geniş bir baş ve ince bir kuyruk. Yüzlerden biri ışığa bakar (açık), öteki gölgede (koyu);
// ışık soldan üstten geliyormuş gibi çizilir, her yerde aynı.
//
// Yerleşim: bir basamak = solda köşe çivileri (on), sağda dik çiviler (bir). Satır düzeni Eski Babil yazımına şematik uyar
// (altmis.ts → satirDuzeni). Gerçek tabletlerde yazıcıdan yazıcıya değişir; bu bir çizim, kopya değil.
import { isaretDuzeni, satirDuzeni } from './altmis.ts';

export const CIVI = {
  /** Dik çivinin başının genişliği ve boyu. */
  w: 10,
  h: 24,
  /** Köşe çivisi: iki çivi sivri uçta birleşir; kol uzunluğu ve açılma açısı (derece, yatayla). */
  kol: 22,
  aci: 24,
  bosluk: 5,
} as const;

const f = (x: number) => (Math.round(x * 100) / 100).toString();

/** Uç noktası (x,y), aşağı bakan dik çivi: baş üstte. */
export function dikCivi(x: number, y: number, olcek = 1): string {
  const w = (CIVI.w / 2) * olcek;
  const h = CIVI.h * olcek;
  const bas = 3.2 * olcek;
  // y: baş kenarının üst çizgisi; uç aşağıda (y+h).
  const acik = `${f(x - w)},${f(y)} ${f(x)},${f(y + bas)} ${f(x)},${f(y + h)}`;
  const koyu = `${f(x)},${f(y + bas)} ${f(x + w)},${f(y)} ${f(x)},${f(y + h)}`;
  return `<g class="civi"><polygon class="ca" points="${acik}"/><polygon class="ck" points="${koyu}"/></g>`;
}

/** Köşe çivisi (on): sivri uç solda (x,y); iki çivi yukarı ve aşağı açılır, başları sağda. */
export function koseCivi(x: number, y: number, olcek = 1): string {
  const a = (CIVI.aci * Math.PI) / 180;
  const kol = CIVI.kol * olcek;
  const w = (CIVI.w / 2) * olcek * 0.9;
  const kenar = (yon: 1 | -1) => {
    // yön: -1 yukarı kol, +1 aşağı kol. Başın merkezi:
    const bx = x + kol * Math.cos(a);
    const by = y + yon * kol * Math.sin(a);
    // Başın genişliği kolun dikinde.
    const nx = -Math.sin(a) * yon * -1;
    const ny = Math.cos(a);
    const p1 = [bx + nx * w * -1, by + ny * w * -1 * yon];
    const p2 = [bx + nx * w, by + ny * w * yon];
    return `<polygon class="${yon === -1 ? 'ca' : 'ck'}" points="${f(x)},${f(y)} ${f(p1[0])},${f(p1[1])} ${f(p2[0])},${f(p2[1])}"/>`;
  };
  return `<g class="civi">${kenar(-1)}${kenar(1)}</g>`;
}

/** Bir sayının bloğu (satırlar). cx: satırın soldan başlangıcı. Dönen: svg parçası ve ölçüsü. */
function blok(satirlar: number[], tip: 'bir' | 'on', olcek: number): { svg: string; g: number; y: number } {
  const dx = (tip === 'bir' ? CIVI.w + 2 : CIVI.kol * Math.cos((CIVI.aci * Math.PI) / 180) + CIVI.w * 0.9 + 1) * olcek;
  const dy = (tip === 'bir' ? CIVI.h + CIVI.bosluk : 2 * CIVI.kol * Math.sin((CIVI.aci * Math.PI) / 180) + CIVI.bosluk + 2) * olcek;
  let svg = '';
  let g = 0;
  satirlar.forEach((n, r) => {
    g = Math.max(g, n * dx);
    for (let i = 0; i < n; i++) {
      if (tip === 'bir') svg += dikCivi(i * dx + (CIVI.w / 2) * olcek, r * dy, olcek);
      else svg += koseCivi(i * dx, r * dy + dy / 2 - CIVI.bosluk * olcek * 0.5, olcek);
    }
  });
  return { svg, g, y: satirlar.length * dy };
}

export interface Hucre {
  svg: string;
  /** Hücrenin genişliği ve yüksekliği (olcek dahil). */
  g: number;
  y: number;
}


/** Bir basamağın (0–59) çiziminin (0,0) köşesinden başlayan parçası. 0: boş hücre (Eski Babil'de yer tutucu yok). */
export function basamakCiz(basamak: number, olcek = 1): Hucre {
  const { on, satirlar } = isaretDuzeni(basamak);
  const onB = blok(satirDuzeni(on), 'on', olcek);
  const birB = blok(satirlar, 'bir', olcek);
  const ara = on > 0 && satirlar.length > 0 ? 8 * olcek : 0;
  const g = onB.g + ara + birB.g;
  const y = Math.max(onB.y, birB.y);
  const svg = `<g transform="translate(0 ${f((y - onB.y) / 2)})">${onB.svg}</g><g transform="translate(${f(onB.g + ara)} ${f((y - birB.y) / 2)})">${birB.svg}</g>`;
  return { svg, g, y };
}

/** Çivi sayısına göre bir hücrenin en büyük ölçüsü (düzen için sabit sütun genişliği). */
export function enBuyukHucre(olcek = 1): { g: number; y: number } {
  const a = basamakCiz(37, olcek); // 3 köşe + 7 (4,3)
  const b = basamakCiz(59, olcek);
  const c = basamakCiz(48, olcek);
  return { g: Math.max(a.g, b.g, c.g), y: Math.max(a.y, b.y, c.y) };
}

/** Bir sayının basamaklarını yan yana dizer (YBC 7289 gibi tabletlerde yazı satırı). Her basamak kendi genişliğini alır. basamaklar: 0–59. */
export function sayiSatiri(basamaklar: number[], olcek = 1, aralik = 14): Hucre {
  const hucreler = basamaklar.map((b) => basamakCiz(b, olcek));
  const y = Math.max(0, ...hucreler.map((c) => c.y));
  let x = 0;
  let svg = '';
  hucreler.forEach((c) => {
    svg += `<g transform="translate(${f(x)} ${f((y - c.y) / 2)})">${c.svg}</g>`;
    x += c.g + aralik * olcek;
  });
  return { svg, g: Math.max(0, x - aralik * olcek), y };
}
