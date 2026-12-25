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
  const kaya: [number, number, number] = [0.40, 0.32, 0.26]; // Mekke dağları çıplak, koyu kayadır
  const koyu: [number, number, number] = [0.27, 0.21, 0.17];
  const tab = smooth(40, 8, h); // vadi tabanı daha açık
  let r = kum[0] * (1 - tab) + vadi[0] * tab;
  let g = kum[1] * (1 - tab) + vadi[1] * tab;
  let b = kum[2] * (1 - tab) + vadi[2] * tab;
  const gur = degerGurultusu(x / 35, y / 35, 3) * 0.5 + 0.5;
  const km = smooth(0.1, 0.34, egim + 0.14 * (gur - 0.5));
  r = r * (1 - km) + kaya[0] * km;
  g = g * (1 - km) + kaya[1] * km;
  b = b * (1 - km) + kaya[2] * km;
  const dm = smooth(45, 320, h) * 0.75;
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
/** İz haritası ve kaya gölgelendirmesi için isteğe bağlı girdiler */
export interface ZeminGirdi {
  /** R: çiğnenmiş yol, G: ayak izi bölgesi, B: deve yolu. Dünya karesi: ±yari m */
  iz?: THREE.Texture;
  yari?: number;
}
export function dokuEkle(mat: THREE.Material & { onBeforeCompile: unknown }, bicim: 'zemin' | 'tas' | 'kerpic' | 'kil', girdi: ZeminGirdi = {}) {
  (mat as THREE.MeshStandardMaterial).onBeforeCompile = (sh: any) => {
    const zem = bicim === 'zemin';
    if (zem) {
      sh.uniforms.uIz = { value: girdi.iz ?? null };
      sh.uniforms.uYari = { value: girdi.yari ?? 640 };
      sh.uniforms.uIzVar = { value: girdi.iz ? 1 : 0 };
    }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vDunya;${zem ? '\nvarying vec3 vDN;' : ''}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wp0 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0;
        #endif
        vDunya = (modelMatrix * wp0).xyz;${zem ? '\n        vDN = normalize(mat3(modelMatrix) * normal);' : ''}`,
      );
    const govde: Record<string, string> = {
      zemin: `float mesafe = length(vViewPosition);
        float y1 = 1.0 - smoothstep(25.0, 160.0, mesafe);
        float y2 = 1.0 - smoothstep(120.0, 700.0, mesafe);
        float yakin = 1.0 - smoothstep(14.0, 60.0, mesafe);
        float f = 0.86 + 0.14*dv(vDunya.xz*0.03) + 0.10*dv(vDunya.xz*0.35)*y2 + 0.10*dv(vDunya.xz*3.0)*y1 + 0.06*dv(vDunya.xz*16.0)*y1;
        // kaya: yamaç dikleştikçe üç düzlemli (triplanar) gürültüyle çatlak, tabaka ve parça; yer düzleminin gerilmesi önlenir
        float egimK = length(vDN.xz) / max(vDN.y, 0.05);
        float km = max(smoothstep(0.07, 0.30, egimK + 0.06*(dv(vDunya.xz*0.05)-0.5)), 0.75*smoothstep(25.0, 170.0, vDunya.y));
        if (km > 0.01) {
        vec3 aw = pow(abs(vDN), vec3(4.0)); aw /= (aw.x + aw.y + aw.z + 1e-4);
        vec3 pp = vDunya;
        float rk1 = dv(pp.yz*0.16)*aw.x + dv(pp.xz*0.16)*aw.y + dv(pp.xy*0.16)*aw.z;
        float rk2 = dv(pp.yz*0.7)*aw.x + dv(pp.xz*0.7)*aw.y + dv(pp.xy*0.7)*aw.z;
        float rk3 = dv(pp.yz*3.1)*aw.x + dv(pp.xz*3.1)*aw.y + dv(pp.xy*3.1)*aw.z;
        float catlak = 1.0 - abs(2.0*rk2 - 1.0);
        float tabaka = 0.5 + 0.5*sin(pp.y*2.6 + rk1*7.0);
        float kaya = 0.62 + 0.55*rk1 + 0.22*catlak*y2 + 0.16*rk3*y1 + 0.14*tabaka*y2;
        f = mix(f, kaya, km * 0.9);
        }
        float egimMasku = 1.0 - km;
        float izd = 0.0, gz = 0.0, dv0 = 0.0;
        if (uIzVar > 0.5) {
          vec2 izuv = vec2((vDunya.x + uYari) / (2.0*uYari), (vDunya.z + uYari) / (2.0*uYari));
          vec3 izc = texture2D(uIz, izuv).rgb * step(0.0, izuv.x) * step(izuv.x, 1.0) * step(0.0, izuv.y) * step(izuv.y, 1.0);
          izd = izc.r; gz = izc.g; dv0 = izc.b;
        }
        // çiğnenmiş yol: çakılsız, sıkışmış, biraz açık
        float yol = smoothstep(0.1, 0.8, izd + 0.25*dv(vDunya.xz*1.1)*izd);
        f *= 1.0 + 0.06*yol;
        f = mix(f, f*(0.9 + 0.15*dv(vDunya.xz*4.0)), yol);
        diffuseColor.rgb *= f; f = 1.0;
        if (y1 > 0.001) { // yakın ayrıntı yalnız yakında hesaplanır
        // çakıl ve taş: yakında; ince tanecik, orta çakıl, seyrek iri taş
        vec2 c1 = floor(vDunya.xz*9.0); vec2 u1 = fract(vDunya.xz*9.0) - 0.5;
        float r1 = dh(c1); float d1 = length(u1 + (vec2(dh(c1+3.1), dh(c1+7.7)) - 0.5)*0.5);
        float cakil = smoothstep(0.30 + 0.12*r1, 0.10, d1) * step(0.45, r1);
        vec2 c2 = floor(vDunya.xz*3.4); vec2 u2 = fract(vDunya.xz*3.4) - 0.5;
        float r2 = dh(c2+11.0); float boy2 = 0.07 + 0.17*pow(dh(c2+6.6), 2.5); // çoğu küçük, birkaçı iri
        vec2 m2 = u2 + (vec2(dh(c2+1.3), dh(c2+9.9)) - 0.5)*0.5; float d2 = length(m2) + 0.10*(dv(vDunya.xz*13.0) - 0.5); // kenarı düzensiz
        float tas = smoothstep(boy2 + 0.03, boy2 - 0.02, d2) * step(0.80, r2);
        vec3 tasRenk = vec3(0.50, 0.41, 0.31) * (0.75 + 0.45*dh(c2+4.4)) * (0.72 + 0.5*smoothstep(0.16, -0.16, m2.x + m2.y*0.6));
        // ayak izi: yol bölgesinde, 0,62 m hücrelerde sağ-sol eş iz (oval çukur, karanlık gölge)
        vec2 ci = floor(vDunya.xz*1.6); vec2 ui = fract(vDunya.xz*1.6) - 0.5;
        float ri = dh(ci + 5.5);
        float ang = ri * 6.2832; vec2 rot = vec2(cos(ang)*ui.x + sin(ang)*ui.y, -sin(ang)*ui.x + cos(ang)*ui.y);
        float iz1 = smoothstep(0.5, 0.2, length(vec2(rot.x*1.9, rot.y*5.0) - vec2(0.0, 0.0)) ) * step(0.62, dh(ci+1.7)) * smoothstep(0.1, 0.5, gz);
        // deve izi: geniş yuvarlak pedler, daha seyrek
        vec2 cd = floor(vDunya.xz*0.55); vec2 ud = fract(vDunya.xz*0.55) - 0.5;
        float dpad = smoothstep(0.34, 0.2, length(ud + (vec2(dh(cd+2.0), dh(cd+6.0)) - 0.5)*0.3)) * step(0.5, dh(cd+8.0)) * smoothstep(0.2, 0.6, dv0);
        float yerKarar = egimMasku * yakin;
        f *= 1.0 - 0.30*(iz1 + 0.8*dpad) * yerKarar;
        f = mix(f, f*(0.82 + 0.35*dh(c1+0.5)), cakil * (1.0 - yol*0.85) * y1 * egimMasku * 0.85);
        diffuseColor.rgb *= f;
        diffuseColor.rgb = mix(diffuseColor.rgb, tasRenk * (0.8 + 0.4*dh(c2+0.3)), tas * (1.0 - yol*0.9) * y1 * egimMasku * 0.9);
        }`,
      tas: `float sira = floor(vDunya.y/0.55); float kayma = dh(vec2(sira, 3.0))*3.0;
            float yatay = abs(fract(vDunya.y/0.55)-0.5)*2.0;
            float dikey = abs(fract((vDunya.x+vDunya.z)/1.3 + kayma)-0.5)*2.0;
            float derz = smoothstep(0.93,1.0,yatay) + smoothstep(0.95,1.0,dikey)*0.8;
            float f = 0.82 + 0.20*dv(vDunya.xz*1.7+vDunya.y*2.3) + 0.12*dv(vDunya.xz*9.0+vDunya.y*7.0) - 0.28*clamp(derz,0.0,1.0);
            diffuseColor.rgb *= f;`,
      kerpic: 'float f = 0.80 + 0.16*dv(vDunya.xz*1.3+vDunya.y*1.1) + 0.14*dv(vDunya.xz*6.0+vDunya.y*5.0) - 0.16*smoothstep(0.8,1.0,abs(fract(vDunya.y/0.28)-0.5)*2.0) - 0.12*smoothstep(0.9,1.0,abs(fract((vDunya.x+vDunya.z)/0.5 + floor(vDunya.y/0.28)*0.37)-0.5)*2.0) + 0.10*smoothstep(0.55,0.8,dv(vec2(vDunya.x+vDunya.z, vDunya.y)*0.9)) - 0.10*smoothstep(0.6,0.9,dv(vec2(vDunya.x+vDunya.z, vDunya.y)*2.3+4.0)); diffuseColor.rgb *= f;',
      kil: 'float f = 0.80 + 0.2*dv(vec2(vDunya.x+vDunya.z, vDunya.y*14.0)*0.9) + 0.10*dv(vDunya.xz*9.0); diffuseColor.rgb *= f;',
    };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vDunya;${zem ? '\nvarying vec3 vDN;\nuniform sampler2D uIz;\nuniform float uYari;\nuniform float uIzVar;' : ''}\n${DOKU_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${govde[bicim]}`);
  };
  (mat as THREE.Material).customProgramCacheKey = () => `doku-${bicim}${girdi.iz ? '-iz' : ''}`;
}
