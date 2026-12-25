// KURAN · ŞEHİR YÜRÜYÜŞÜ · ARAZİ AĞI (v0.31). Üç halka: yakın (3 m), orta (13 m), uzak (60 m). Hepsi bir kez kurulur.
// Halkalar birbirine biraz binişir; dış halka aşağıdan alınır ki çatlak görünmesin.
import * as THREE from 'three';
import { degerGurultusu, type Zemin } from './zemin.ts';

export interface HalkaAyar {
  yarim: number;
  adim: number;
  /** içteki delik: bu kare içinde hücre çizilmez (null: delik yok) */
  delik: number | null;
  /** halkayı aşağı al (m) */
  asagi: number;
}
export const HALKALAR: HalkaAyar[] = [
  { yarim: 640, adim: 3, delik: null, asagi: 0 },
  { yarim: 2600, adim: 13, delik: 610, asagi: 0.9 },
  { yarim: 9000, adim: 60, delik: 2500, asagi: 3 },
];

const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Zemin rengi (sRGB 0–1): kum, kaya ve yükseklik. h: Kâbe'ye göre m, egim: yükseklik/yatay. */
export function zeminRengi(h: number, egim: number, x: number, y: number): [number, number, number] {
  const kum: [number, number, number] = [0.80, 0.68, 0.48];
  const vadi: [number, number, number] = [0.84, 0.74, 0.55];
  const kaya: [number, number, number] = [0.55, 0.46, 0.37];
  const koyu: [number, number, number] = [0.45, 0.37, 0.30];
  const tab = smooth(40, 8, h); // vadi tabanı daha açık
  let r = kum[0] * (1 - tab) + vadi[0] * tab;
  let g = kum[1] * (1 - tab) + vadi[1] * tab;
  let b = kum[2] * (1 - tab) + vadi[2] * tab;
  const gur = degerGurultusu(x / 35, y / 35, 3) * 0.5 + 0.5;
  const km = smooth(0.2, 0.52, egim + 0.14 * (gur - 0.5));
  r = r * (1 - km) + kaya[0] * km;
  g = g * (1 - km) + kaya[1] * km;
  b = b * (1 - km) + kaya[2] * km;
  const dm = smooth(90, 420, h) * 0.5;
  r = r * (1 - dm) + koyu[0] * dm;
  g = g * (1 - dm) + koyu[1] * dm;
  b = b * (1 - dm) + koyu[2] * dm;
  const n = 0.95 + 0.1 * degerGurultusu(x / 60, y / 60, 9);
  return [r * n, g * n, b * n];
}

export function halkaKur(zemin: Zemin, a: HalkaAyar): THREE.BufferGeometry {
  const n = Math.round((2 * a.yarim) / a.adim);
  const k = n + 1;
  const hh = new Float32Array(k * k);
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) hh[j * k + i] = zemin.yukseklik(-a.yarim + i * a.adim, -a.yarim + j * a.adim);
  const pos = new Float32Array(k * k * 3);
  const nor = new Float32Array(k * k * 3);
  const col = new Float32Array(k * k * 3);
  const c = new THREE.Color();
  for (let j = 0; j < k; j++)
    for (let i = 0; i < k; i++) {
      const x = -a.yarim + i * a.adim;
      const y = -a.yarim + j * a.adim;
      const h = hh[j * k + i];
      const gx = (hh[j * k + Math.min(k - 1, i + 1)] - hh[j * k + Math.max(0, i - 1)]) / ((Math.min(k - 1, i + 1) - Math.max(0, i - 1)) * a.adim);
      const gy = (hh[Math.min(k - 1, j + 1) * k + i] - hh[Math.max(0, j - 1) * k + i]) / ((Math.min(k - 1, j + 1) - Math.max(0, j - 1)) * a.adim);
      const L = Math.hypot(gx, gy, 1);
      const o = (j * k + i) * 3;
      pos[o] = x;
      pos[o + 1] = h - a.asagi;
      pos[o + 2] = -y;
      // yerel (x doğu, y kuzey, z yukarı) normal → sahne (x, y yukarı, −z kuzey)
      nor[o] = -gx / L;
      nor[o + 1] = 1 / L;
      nor[o + 2] = gy / L;
      const [r, g, b] = zeminRengi(h, Math.hypot(gx, gy), x, y);
      c.setRGB(r, g, b, THREE.SRGBColorSpace);
      col[o] = c.r;
      col[o + 1] = c.g;
      col[o + 2] = c.b;
    }
  const idx: number[] = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if (a.delik !== null) {
        const x0 = -a.yarim + i * a.adim;
        const y0 = -a.yarim + j * a.adim;
        if (x0 >= -a.delik && x0 + a.adim <= a.delik && y0 >= -a.delik && y0 + a.adim <= a.delik) continue;
      }
      const p = j * k + i;
      // sahne y yukarı, z = −y(yerel): üçgen sargısı yukarı bakacak biçimde
      idx.push(p, p + 1, p + k, p + 1, p + k + 1, p + k);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.computeBoundingSphere();
  return g;
}

/** Dünya konumuna bağlı ince gürültü; yüzeye kum tanesi, taş lekesi ve ince renk dalgalanması ekler. */
export const DOKU_GLSL = /* glsl */ `
float dh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float dv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(dh(i), dh(i+vec2(1,0)), f.x), mix(dh(i+vec2(0,1)), dh(i+vec2(1,1)), f.x), f.y); }
`;
export function dokuEkle(mat: THREE.Material & { onBeforeCompile: unknown }, bicim: 'zemin' | 'tas' | 'kerpic' | 'kil') {
  (mat as THREE.MeshStandardMaterial).onBeforeCompile = (sh: any) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDunya;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wp0 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0;
        #endif
        vDunya = (modelMatrix * wp0).xyz;`,
      );
    const govde: Record<string, string> = {
      zemin: 'float mesafe = length(vViewPosition); float y1 = 1.0 - smoothstep(25.0, 160.0, mesafe); float y2 = 1.0 - smoothstep(120.0, 700.0, mesafe); float f = 0.86 + 0.14*dv(vDunya.xz*0.03) + 0.10*dv(vDunya.xz*0.35)*y2 + 0.10*dv(vDunya.xz*3.0)*y1 + 0.06*dv(vDunya.xz*16.0)*y1; diffuseColor.rgb *= f;',
      tas: `float sira = floor(vDunya.y/0.55); float kayma = dh(vec2(sira, 3.0))*3.0;
            float yatay = abs(fract(vDunya.y/0.55)-0.5)*2.0;
            float dikey = abs(fract((vDunya.x+vDunya.z)/1.3 + kayma)-0.5)*2.0;
            float derz = smoothstep(0.93,1.0,yatay) + smoothstep(0.95,1.0,dikey)*0.8;
            float f = 0.82 + 0.20*dv(vDunya.xz*1.7+vDunya.y*2.3) + 0.12*dv(vDunya.xz*9.0+vDunya.y*7.0) - 0.28*clamp(derz,0.0,1.0);
            diffuseColor.rgb *= f;`,
      kerpic: 'float f = 0.84 + 0.14*dv(vDunya.xz*1.3+vDunya.y*1.1) + 0.12*dv(vDunya.xz*6.0+vDunya.y*5.0) - 0.10*smoothstep(0.85,1.0,abs(fract(vDunya.y/0.28)-0.5)*2.0); diffuseColor.rgb *= f;',
      kil: 'float f = 0.80 + 0.2*dv(vec2(vDunya.x+vDunya.z, vDunya.y*14.0)*0.9) + 0.10*dv(vDunya.xz*9.0); diffuseColor.rgb *= f;',
    };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vDunya;\n${DOKU_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${govde[bicim]}`);
  };
  (mat as THREE.Material).customProgramCacheKey = () => `doku-${bicim}`;
}
