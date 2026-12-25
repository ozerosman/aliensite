/**
 * Zemin iz haritası: ±yari m'lik karede R = çiğnenmiş yol, G = ayak izi bölgesi, B = deve yolu.
 * Yollar kaynaklardaki izleri değil, temsilî kullanım izlerini gösterir: Kâbe çevresindeki matâf yolu, Safâ–Merve yolu (yapilar.json),
 * çarşı yolu ve kervan yolu, mahalle ızgarasındaki sokaklar. Yerleri ve genişlikleri yorumdur.
 */
import * as THREE from 'three';
import { MAHALLE_ADIM, MAHALLE_YARICAP } from './yerlesim.ts';
import type { Kume } from './katman.ts';

export interface IzGirdi {
  yari: number;
  /** Safâ–Merve ya da benzeri yol çizgileri (ENU m) */
  yollar: { pts: [number, number][]; w: number; kanal: 'r' | 'g' | 'b' | 'rg' }[];
  carsi: [number, number];
  kervanYon: number;
  kabe: [number, number];
  aci: number;
  /** Çok kümeli şehir (Medine): her kümenin sokak ızgarası kendi açısında çizilir; verilmezse Kâbe çevresinde tek ızgara */
  kumeler?: Kume[];
  /** Kâbe çevresinde matâf halkası çizilir mi (Mekke) */
  tavaf?: boolean;
}

export function izKur(g: IzGirdi): THREE.CanvasTexture {
  const S = 2048;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const px = (x: number) => ((x + g.yari) / (2 * g.yari)) * S;
  const py = (y: number) => ((g.yari - y) / (2 * g.yari)) * S;
  const m2p = S / (2 * g.yari);
  const renk = (k: string, a: number) => (k === 'r' ? `rgba(255,0,0,${a})` : k === 'g' ? `rgba(0,255,0,${a})` : `rgba(0,0,255,${a})`);
  const cizgi = (pts: [number, number][], w: number, kanal: string, a = 1) => {
    for (const k of kanal) {
      ctx.strokeStyle = renk(k, a);
      ctx.lineWidth = Math.max(1, w * m2p);
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
      ctx.stroke();
    }
  };
  // mahalle sokakları: dar (≈2,6 m) ve geniş (her 7. ve 6. hat) yollar
  const KUME: { merkez: [number, number]; yaricap: number; rad: number }[] = g.kumeler ? g.kumeler.map((k) => ({ merkez: k.merkez, yaricap: k.yaricap, rad: (k.aci * Math.PI) / 180 })) : [{ merkez: [0, 0], yaricap: MAHALLE_YARICAP, rad: g.aci }];
  for (const km of KUME) {
    const ca = Math.cos(km.rad);
    const sa = Math.sin(km.rad);
    const R = km.yaricap;
    const rot = (ux: number, uy: number): [number, number] => [ux * ca - uy * sa + km.merkez[0], ux * sa + uy * ca + km.merkez[1]];
    const n = Math.ceil(R / MAHALLE_ADIM);
    for (let i = -n; i <= n; i++) {
      const u = (i + 0.5) * MAHALLE_ADIM;
      cizgi([rot(u, -R), rot(u, R)], 2.6, 'rg', 0.55);
      cizgi([rot(-R, u), rot(R, u)], 2.6, 'rg', 0.55);
      if (((i % 7) + 7) % 7 === 0) cizgi([rot(i * MAHALLE_ADIM, -R), rot(i * MAHALLE_ADIM, R)], 7, 'rg', 0.85);
      if (((i % 6) + 6) % 6 === 0) cizgi([rot(-R, i * MAHALLE_ADIM), rot(R, i * MAHALLE_ADIM)], 7, 'rg', 0.85);
    }
  }
  if (g.tavaf !== false) {
    // matâf: Kâbe çevresinde halka
    ctx.strokeStyle = renk('r', 0.9);
    ctx.lineWidth = 9 * m2p;
    ctx.beginPath();
    ctx.arc(px(g.kabe[0]), py(g.kabe[1]), 14 * m2p, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = renk('g', 0.9);
    ctx.beginPath();
    ctx.arc(px(g.kabe[0]), py(g.kabe[1]), 14 * m2p, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Kâbe'den çarşıya
  cizgi([g.kabe, g.carsi], 7, 'rg', 0.9);
  // kervan yolu: çarşıya güneybatıdan, deve izleriyle
  const kv: [number, number][] = [[g.carsi[0] + Math.cos(g.kervanYon) * 300, g.carsi[1] + Math.sin(g.kervanYon) * 300], [g.carsi[0] + Math.cos(g.kervanYon) * 52, g.carsi[1] + Math.sin(g.kervanYon) * 52], g.carsi];
  cizgi(kv, 6, 'rb', 0.8);
  cizgi(kv, 6, 'g', 0.5);
  for (const y of g.yollar) cizgi(y.pts, y.w, y.kanal, 0.9);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}
