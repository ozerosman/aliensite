// KURAN · ŞEHİR YÜRÜYÜŞÜ · HURMA BAHÇESİ PLANI (v0.31.1). Saf modül: THREE yok, testlenir.
// Kaynakta olan: Medine'de çok sayıda kuyu ve kuyulara dayanan hurmalıklar. Kaynakta olmayan: belli bir bahçenin yeri, duvarı,
// ağaç dizilişi. Burada bahçeler tohumlu rastgelelikle, yalnız eğimi az yerlere dağıtılır; hepsi "temsilî"dir.
import type { BahceProfil } from './katman.ts';
import { rastgele } from './yerlesim.ts';
import type { Zemin } from './zemin.ts';

export interface BahceYeri {
  id: number;
  x: number;
  y: number;
  /** bahçenin yerel v ekseninin kuzeyden doğuya dönüklüğü (radyan) */
  aci: number;
  /** yarım kenarlar (m): a yerel u (enine), b yerel v (boyuna); kapı v = −b kenarında */
  a: number;
  b: number;
  /** kuyu, havuz ve kurutma alanı (yerel u, v) */
  kuyu: [number, number];
  havuz: [number, number];
  serme: [number, number];
  /** kanal: kuyudan başlayıp yerel +v yönünde uzanır; uzunluk (m) */
  kanalBoy: number;
  /** kuyu derinliği (m, yorum) ve kuyunun başındaki makara yüksekliği (m) */
  derinlik: number;
  makaraY: number;
  /** zerp (devenin çektiği ip) yönü: yerel birim vektör ve başlangıç uzaklığı */
  zerpYon: [number, number];
  faz: number;
}
export interface Palmiye {
  /** yerel konum */
  u: number;
  v: number;
  /** ölçek 0,72…1,05 ve dönme */
  s: number;
  r: number;
  /** bahçe sırası */
  g: number;
}

/** Yerel (u, v) → dünya (x, y). u bahçenin enine yönü; v boyuna yönü, kuzeyden doğuya `aci` kadar döner. */
export function yerelDunya(g: BahceYeri, u: number, v: number): [number, number] {
  const c = Math.cos(g.aci);
  const s = Math.sin(g.aci);
  // v ekseni (sin aci, cos aci) = kuzeyden doğuya aci; u ekseni v'nin sağı
  return [g.x + u * c + v * s, g.y - u * s + v * c];
}

export interface DagitGirdi {
  zemin: Zemin;
  profil: BahceProfil;
  /** [x, y, r]: bahçenin girmeyeceği daireler */
  yasak: [number, number, number][];
}

function enEgim(zemin: Zemin, x: number, y: number, r: number): number {
  let ek = 0;
  const h0 = zemin.govde(x, y);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ek = Math.max(ek, Math.abs(zemin.govde(x + Math.cos(a) * r, y + Math.sin(a) * r) - h0) / r);
  }
  return ek;
}

export function bahceleriDagit({ zemin, profil, yasak }: DagitGirdi): BahceYeri[] {
  const rnd = rastgele(profil.tohum);
  const H = profil.hucre;
  const aday: { x: number; y: number; sira: number }[] = [];
  for (const [cx, cy, R] of profil.bolgeler) {
    const n = Math.ceil(R / H);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const x = cx + (i + 0.5) * H + (rnd() - 0.5) * H * 0.35;
        const y = cy + (j + 0.5) * H + (rnd() - 0.5) * H * 0.35;
        if (Math.hypot(x - cx, y - cy) > R) continue;
        aday.push({ x, y, sira: rnd() });
      }
  }
  aday.sort((p, q) => p.sira - q.sira);
  const sonuc: BahceYeri[] = [];
  for (const c of aday) {
    if (sonuc.length >= profil.adet) break;
    const a = (profil.boy[0] + rnd() * (profil.boy[1] - profil.boy[0])) / 2;
    const b = (profil.boy[0] + rnd() * (profil.boy[1] - profil.boy[0])) / 2;
    const ro = Math.hypot(a, b);
    if (!zemin.icinde(c.x, c.y) || !zemin.icinde(c.x + ro * 1.2, c.y) || !zemin.icinde(c.x - ro * 1.2, c.y)) continue;
    if (yasak.some(([x, y, r]) => Math.hypot(c.x - x, c.y - y) < r + ro + 4)) continue;
    if (sonuc.some((o) => Math.hypot(c.x - o.x, c.y - o.y) < Math.hypot(o.a, o.b) + ro + 8)) continue;
    if (enEgim(zemin, c.x, c.y, ro) > profil.egim) continue;
    const aci = (rnd() - 0.5) * 0.9;
    const kuyuU = a * (0.25 + rnd() * 0.3) * (rnd() < 0.5 ? -1 : 1);
    const kuyuV = b * (0.05 + rnd() * 0.3);
    sonuc.push({
      id: sonuc.length,
      x: c.x,
      y: c.y,
      aci,
      a,
      b,
      kuyu: [kuyuU, kuyuV],
      havuz: [kuyuU + Math.sign(kuyuU) * -3.2, kuyuV],
      serme: [-Math.sign(kuyuU) * a * 0.55, -b * 0.62],
      kanalBoy: b * 0.85 - kuyuV,
      derinlik: 5.5 + rnd() * 2.5,
      makaraY: 4.2,
      zerpYon: [Math.sign(kuyuU) * 0.3, 0.954],
      faz: rnd() * 21,
    });
  }
  return sonuc;
}

/** Bir bahçedeki hurma ağaçları: yaklaşık 7 m aralıklı sıralar; kuyu, havuz, patika ve kurutma alanı boş. */
export function agaclariDagit(g: BahceYeri, tohum: number): Palmiye[] {
  const rnd = rastgele(tohum + g.id * 131);
  const ad = 7.2;
  const liste: Palmiye[] = [];
  for (let u = -g.a + 3.2; u <= g.a - 3.2 + 1e-6; u += ad)
    for (let v = -g.b + 4.5; v <= g.b - 3.2 + 1e-6; v += ad) {
      const uu = u + (rnd() - 0.5) * 1.6;
      const vv = v + (rnd() - 0.5) * 1.6;
      if (Math.abs(uu) < 1.8 && vv < g.kuyu[1]) continue; // kapıdan kuyuya patika
      if (Math.hypot(uu - g.kuyu[0], vv - g.kuyu[1]) < 6.5) continue;
      if (Math.hypot(uu - g.havuz[0], vv - g.havuz[1]) < 4) continue;
      if (Math.abs(uu - g.kuyu[0]) < 1.3 && vv > g.kuyu[1] && vv < g.kuyu[1] + g.kanalBoy) continue; // kanal
      if (Math.abs(uu - g.serme[0]) < 5.2 && Math.abs(vv - g.serme[1]) < 4.2) continue; // kurutma alanı
      liste.push({ u: uu, v: vv, s: 0.72 + rnd() * 0.33, r: rnd() * Math.PI * 2, g: g.id });
    }
  return liste;
}

/** Ay (1–12) hangi mevsimde? Mevsim yoksa null. */
export function sezonBul<T extends { aylar: number[] }>(sezonlar: T[], ay: number): T | null {
  return sezonlar.find((s) => s.aylar.includes(ay)) ?? null;
}

/**
 * Zerp (devenin çektiği ip) kinematiği. Makara sabit, ip uzunluğu sabit: kova, devenin uzaklaşmasıyla çıkar.
 *   kovaY = makaraY − (L − √(d² + (makaraY − yuk)²)),  L = (makaraY + derinlik) + √(d0² + (makaraY − yuk)²)
 * Sabit uzunluk her an korunur; deve geri dönünce kova kendi ağırlığıyla iner.
 * Çevrim: çekme → boşaltma → dönüş → doldurma. Süreler yorumdur.
 */
export interface ZerpDurumu {
  /** devenin kuyudan uzaklığı (m) */
  d: number;
  /** kovanın zeminden yüksekliği (m; kuyu içinde negatif) */
  kovaY: number;
  /** 0: çekme, 1: boşaltma, 2: dönüş, 3: doldurma */
  evre: 0 | 1 | 2 | 3;
  /** boşaltma sırasında havuza akan debi (litre/sn); diğer evrelerde 0 */
  debi: number;
}
export const ZERP = { d0: 2.2, yuk: 1.3, hiz: 0.8, bosaltma: 3, doldurma: 2.5, kovaLitre: 15 };
export function zerpDurumu(g: BahceYeri, t: number): ZerpDurumu {
  const { d0, yuk, hiz } = ZERP;
  const mY = g.makaraY;
  const diag = (d: number) => Math.hypot(d, mY - yuk);
  const L = mY + g.derinlik + diag(d0);
  // kova ağzı zemine (+0,4 m) ulaşınca durur: diag(d1) = L − mY + 0,4
  const d1 = Math.sqrt(Math.max(0, (L - mY + 0.4) ** 2 - (mY - yuk) ** 2));
  const cek = (d1 - d0) / hiz;
  const T = cek + ZERP.bosaltma + cek + ZERP.doldurma;
  let s = (((t + g.faz) % T) + T) % T;
  const kova = (d: number) => mY - (L - diag(d));
  if (s < cek) return { d: d0 + hiz * s, kovaY: kova(d0 + hiz * s), evre: 0, debi: 0 };
  s -= cek;
  if (s < ZERP.bosaltma) return { d: d1, kovaY: kova(d1), evre: 1, debi: ZERP.kovaLitre / ZERP.bosaltma };
  s -= ZERP.bosaltma;
  if (s < cek) return { d: d1 - hiz * s, kovaY: kova(d1 - hiz * s), evre: 2, debi: 0 };
  return { d: d0, kovaY: kova(d0), evre: 3, debi: 0 };
}

/** Havuzun hacmi (litre): kova boşalınca dolar, kanal ve toprak emişiyle √(h) kadar akar. Dönüş: yeni hacim ve çıkış debisi. */
export function havuzAdimi(hacim: number, debiGiren: number, dt: number): { hacim: number; cikis: number } {
  const alan = 3.0; // m² (yorum)
  const h = Math.max(0, hacim) / 1000 / alan; // m
  const cikis = 90 * Math.sqrt(h); // litre/sn: orifis (Torricelli) benzeri; katsayı yorum
  const yeni = Math.max(0, hacim + (debiGiren - cikis) * dt);
  return { hacim: yeni, cikis };
}
