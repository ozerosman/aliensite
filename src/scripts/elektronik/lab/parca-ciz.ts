// PARÇALARIN ÜSTTEN ÇİZİMİ (v0.38.0): gerçek boyda (1 delik aralığı = 2,54 mm = P birim), gölgeli, tahtanın üstünden bakış.
// Saf metin üretir (SVG parçası); DOM yok. Bacakların delik konumları verilir, gövde aralarına oturur.
import { adP, degerYaz, seramikKod, type Parca } from './devre.ts';
import { cipBul } from '../led-fizik.ts';
import { bacakHarf, isikLx, isikYaz, sicaklikC, ucBacakli } from './yari-iletken.ts';

export type Nokta = [number, number];
export interface Kutu { x0: number; y0: number; x1: number; y1: number }

const f = (x: number) => x.toFixed(1);
const RENK = ['#14110f', '#7b3f00', '#d62828', '#f08a1c', '#f2d21b', '#2e9e44', '#2c6fd1', '#8a4fc9', '#8a8f96', '#f1f1ee'];

export function direncBantlari(r: number): string[] {
  let e = Math.floor(Math.log10(r)) - 1;
  let m = Math.round(r / Math.pow(10, e));
  if (m >= 100) { m = Math.round(m / 10); e += 1; }
  const d1 = Math.floor(m / 10), d2 = m % 10;
  const carp = e === -1 ? '#d4af37' : e === -2 ? '#c0c4c8' : RENK[Math.max(0, Math.min(9, e))];
  return [RENK[d1], RENK[d2], carp, '#d4af37'];
}

/** Parçanın hesaplanmış yerleşimi: bacak noktaları, merkez, açı (rad), bacaklar arası uzaklık. */
export interface Yer { b: Nokta[]; cx: number; cy: number; a: number; d: number }
export function yerles(p: Parca, b: Nokta[]): Yer {
  if (ucBacakli(p.tur)) return { b, cx: b[1][0], cy: b[1][1], a: Math.atan2(b[2][1] - b[0][1], b[2][0] - b[0][0]), d: Math.hypot(b[2][0] - b[0][0], b[2][1] - b[0][1]) };
  const dx = b[1][0] - b[0][0], dy = b[1][1] - b[0][1];
  return { b, cx: (b[0][0] + b[1][0]) / 2, cy: (b[0][1] + b[1][1]) / 2, a: Math.atan2(dy, dx), d: Math.hypot(dx, dy) };
}

/** Parçanın kapladığı kabaca dikdörtgen (yönlendirme ve seçim çerçevesi için). */
export function kutu(p: Parca, y: Yer): Kutu {
  if (p.tur === 'Q' || p.tur === 'M') { const g = Math.cos(y.a) >= 0 ? -1 : 1; return { x0: y.cx - 27, x1: y.cx + 27, y0: y.cy + (g < 0 ? -34 : -26), y1: y.cy + (g < 0 ? 26 : 34) }; }
  const [L, W] = ({ R: [62, 22], C: [42, 42], CE: [40, 40], L: [56, 20], LED: [50, 50], D: [42, 16], BTN: [44, 44], POT: [52, 52], PIL: [80, 48], LDR: [44, 40], NTC: [30, 30] } as Record<string, [number, number]>)[p.tur];
  const c = Math.abs(Math.cos(y.a)), s = Math.abs(Math.sin(y.a));
  const hx = (L * c + W * s) / 2, hy = (L * s + W * c) / 2;
  return { x0: y.cx - hx, y0: y.cy - hy, x1: y.cx + hx, y1: y.cy + hy };
}

const metal = (x: number, y: number) => `<circle class="lab-bacak" cx="${f(x)}" cy="${f(y)}" r="3.6" fill="#cfd3d7" stroke="#7b838a" stroke-width="0.8"/>`;
const bacakCizgi = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#aeb4ba" stroke-width="2.6" stroke-linecap="round"/>`;
/** Değer yazısı: altındaki delikler yazıya karışmasın diye tahta renginde küçük bir zemin üstünde */
const yazi = (x: number, y: number, s: string) => { const g = s.length * 7.4 + 8; return `<rect x="${f(x - g / 2)}" y="${f(y - 12)}" width="${f(g)}" height="16" rx="4" fill="#efe8d4"/><text x="${f(x)}" y="${f(y)}" font-size="13" font-weight="700" fill="#26343a" text-anchor="middle">${s}</text>`; };

/** Değer etiketi: parçanın hemen altında (tahtanın aşağısı). */
export function etiket(p: Parca, y: Yer): string {
  const k = kutu(p, y);
  let s = '';
  switch (p.tur) {
    case 'R': s = degerYaz(p.deger, 'Ω'); break;
    case 'POT': s = degerYaz(p.deger, 'Ω') + ' · ' + Math.round((p.poz ?? 0.5) * 100) + '%'; break;
    case 'C': case 'CE': s = degerYaz(p.deger, 'F'); break;
    case 'L': s = degerYaz(p.deger, 'H'); break;
    case 'LED': s = cipBul(p.renk ?? 'kirmizi').ad + (p.yanik ? ' · yanık' : ''); break;
    case 'D': s = p.renk ?? '1N4148'; break;
    case 'PIL': s = `${String(p.deger).replace('.', ',')} V pil`; break;
    case 'BTN': s = 'düğme'; break;
    case 'Q': s = p.renk ?? '2N3904'; break;
    case 'M': s = p.renk ?? '2N7000'; break;
    case 'LDR': s = `LDR · ${isikYaz(isikLx(p.poz))}`; break;
    case 'NTC': s = `NTC · ${Math.round(sicaklikC(p.poz))} °C`; break;
  }
  const ly = (p.tur === 'C' ? y.cy + 21 : k.y1) + 13;
  return yazi(y.cx, ly, s);
}

/** Parçayı çizer. glow: seçili / şemadan vurgulanmış. ledParlaklik: 0…1 LED ışıması. Elektrolitikte b[0] artı, LED'de b[0] anot. */
export function parcaCiz(p: Parca, y: Yer, glow: boolean, ledParlaklik = 0): string {
  const deg = (y.a * 180) / Math.PI;
  const [b0, b1] = y.b;
  let ic = '', lead = '', ledIsik = '';
  const kok = (govde: string) => `<g transform="translate(${f(y.cx)},${f(y.cy)}) rotate(${f(deg)})">${govde}</g>`;
  switch (p.tur) {
    case 'R': {
      const bl = 60, bh = 19, hl = y.d / 2, bn = direncBantlari(p.deger);
      lead = bacakCizgi(b0[0], b0[1], b1[0], b1[1]);
      ic = kok(`<rect x="${-bl / 2}" y="${-bh / 2}" width="${bl}" height="${bh}" rx="8" fill="url(#lb-dir)" stroke="#a88a4e" stroke-width="0.8"/>` +
        [-21, -12, -3, 19].map((o, i) => `<rect x="${o - 2.9}" y="${-bh / 2 + 0.6}" width="5.8" height="${bh - 1.2}" fill="${bn[i]}"/>`).join('') +
        `<rect x="${-bl / 2 + 3}" y="${-bh / 2 + 2}" width="${bl - 6}" height="3" rx="1.5" fill="#fff" fill-opacity="0.28"/>`);
      void hl; break;
    }
    case 'C': {
      lead = bacakCizgi(b0[0], b0[1], b1[0], b1[1]);
      ic = `<circle cx="${f(y.cx)}" cy="${f(y.cy)}" r="20" fill="url(#lb-disk)" stroke="#9a6a12" stroke-width="0.9"/>` +
        `<ellipse cx="${f(y.cx - 6)}" cy="${f(y.cy - 8)}" rx="8" ry="4" fill="#fff" fill-opacity="0.35"/>` +
        `<text x="${f(y.cx)}" y="${f(y.cy + 4.5)}" font-size="13" font-weight="700" fill="#4f3204" text-anchor="middle">${p.renk ?? seramikKod(p.deger)}</text>`;
      break;
    }
    case 'CE': {
      lead = bacakCizgi(b0[0], b0[1], b1[0], b1[1]);
      // gövde dairesi; eksi (b1) tarafında açık renk şerit
      ic = kok(`<circle r="18" fill="#1d3f7a" stroke="#0d2144" stroke-width="1"/>` +
        `<path d="M${(18 * Math.cos(-0.9)).toFixed(1)},${(18 * Math.sin(-0.9)).toFixed(1)} A18,18 0 0 1 ${(18 * Math.cos(0.9)).toFixed(1)},${(18 * Math.sin(0.9)).toFixed(1)} L10,0 Z" fill="#dfe7f2" fill-opacity="0.9"/>` +
        `<text x="13" y="4.5" font-size="13" font-weight="700" fill="#1d3f7a" text-anchor="middle">−</text>` +
        `<text x="-6" y="4.5" font-size="11" font-weight="700" fill="#dfe7f2" text-anchor="middle" transform="rotate(${-f2(deg)} -6 0)">+</text>`);
      break;
    }
    case 'L': {
      lead = bacakCizgi(b0[0], b0[1], b1[0], b1[1]);
      ic = kok(`<rect x="-26" y="-9" width="52" height="18" rx="6" fill="#3b6f6a" stroke="#1d3f3c" stroke-width="0.8"/>` +
        [-16, -8, 0, 8, 16].map((o) => `<rect x="${o - 2}" y="-9" width="4" height="18" fill="#e08a3b" fill-opacity="0.9"/>`).join('') +
        `<rect x="-22" y="-7" width="44" height="3" rx="1.5" fill="#fff" fill-opacity="0.22"/>`);
      break;
    }
    case 'D': {
      lead = bacakCizgi(b0[0], b0[1], b1[0], b1[1]);
      ic = kok(`<rect x="-19" y="-6" width="38" height="12" rx="5" fill="#e9a23a" fill-opacity="0.92" stroke="#7a4a0c" stroke-width="0.8"/><rect x="9" y="-6" width="5" height="12" fill="#17130f"/>` +
        `<rect x="-15" y="-4.5" width="22" height="2.4" rx="1" fill="#fff" fill-opacity="0.38"/>`);
      break;
    }
    case 'LED': {
      const cip = cipBul(p.renk ?? 'kirmizi'), r0 = 22;
      lead = bacakCizgi(b0[0], b0[1], b1[0], b1[1]);
      if (p.yanik) {
        // Yanık LED: gövde grileşir, çipin yerinde koyu leke; kıvılcım, duman ya da titreme yok
        ic = kok(`<circle r="${r0 + 3}" fill="#767b80" fill-opacity="0.65" stroke="#222" stroke-opacity="0.55" stroke-width="0.9"/><circle r="${r0 - 1}" fill="#5e6368"/>` +
          `<circle r="${r0 - 1}" fill="url(#lb-camsi)"/><circle r="7.5" fill="#1b1817" fill-opacity="0.88"/><circle cx="-1" cy="1" r="4" fill="#0d0b0b"/>` +
          `<ellipse cx="-7" cy="-9" rx="7" ry="3.8" fill="#fff" fill-opacity="0.22"/>` +
          `<line x1="${r0 + 2.5}" y1="-12" x2="${r0 + 2.5}" y2="12" stroke="#111" stroke-width="1.4" stroke-opacity="0.7"/>`);
      } else {
        const isik = cip.gorunur && ledParlaklik > 0 ? Math.min(1, ledParlaklik) : 0;
        if (isik > 0) {
          const kimlik = `lb-led-${p.id.replace(/[^\w-]/g, '')}`, op = 0.3 + 0.6 * isik;
          ledIsik = `<radialGradient id="${kimlik}"><stop offset="0.25" stop-color="${cip.renk}" stop-opacity="${op.toFixed(2)}"/><stop offset="0.6" stop-color="${cip.renk}" stop-opacity="${(op * 0.35).toFixed(2)}"/><stop offset="1" stop-color="${cip.renk}" stop-opacity="0"/></radialGradient>` +
            `<circle class="lab-led-isik" cx="${f(y.cx)}" cy="${f(y.cy)}" r="${(r0 + 14 + 48 * isik).toFixed(1)}" fill="url(#${kimlik})" pointer-events="none"/>`;
        }
        const cekirdek = isik > 0 ? `<circle r="${(4 + 8 * isik).toFixed(1)}" fill="#fff" fill-opacity="${(0.18 + 0.67 * isik).toFixed(2)}"/>` : '';
        // gövde bacak çiftinin ortasında; yassı kenar katot (b1) tarafında
        ic = kok(`<circle r="${r0 + 3}" fill="${cip.renk}" fill-opacity="0.55" stroke="#222" stroke-opacity="0.5" stroke-width="0.9"/><circle r="${r0 - 1}" fill="${cip.renk}"/>` +
          `${cekirdek}<circle r="${r0 - 1}" fill="url(#lb-camsi)"/><ellipse cx="-7" cy="-9" rx="8" ry="4.5" fill="#fff" fill-opacity="0.5"/>` +
          `<line x1="${r0 + 2.5}" y1="-12" x2="${r0 + 2.5}" y2="12" stroke="#111" stroke-width="1.4" stroke-opacity="0.7"/>`);
      }
      break;
    }
    case 'BTN': {
      lead = bacakCizgi(b0[0], b0[1], b1[0], b1[1]);
      ic = kok(`<rect x="-21" y="-21" width="42" height="42" rx="5" fill="#2c3036" stroke="#111" stroke-width="1"/><rect x="-17" y="-17" width="34" height="34" rx="3" fill="#3a4048"/>` +
        `<circle r="${p.basili ? 10 : 12.5}" fill="${p.basili ? '#8d2a22' : '#c9382d'}" stroke="#611" stroke-width="1"/>` +
        (p.basili ? '' : `<ellipse cx="-3" cy="-4" rx="5" ry="3" fill="#fff" fill-opacity="0.35"/>`));
      break;
    }
    case 'POT': {
      ic = `<g transform="translate(${f(y.cx)},${f(y.cy)}) rotate(${f(deg)})"><rect x="-24" y="-24" width="48" height="48" rx="4" fill="#2a64b8" stroke="#143a73" stroke-width="1"/><circle r="13" fill="#d9bd6a" stroke="#7a6320" stroke-width="1"/>` +
        `<line x1="-9" y1="0" x2="9" y2="0" stroke="#4a3a0c" stroke-width="3" stroke-linecap="round" transform="rotate(${f(-135 + 270 * (p.poz ?? 0.5))})"/></g>`;
      break;
    }
    case 'Q': case 'M': {
      // TO-92, üstten: yarım daire gövde bacakların arkasında, düz yüz harflerin tarafında
      lead = y.b.map((q) => bacakCizgi(q[0], q[1], q[0], q[1] + (Math.cos(y.a) >= 0 ? -10 : 10))).join('');
      ic = kok(`<path d="M-26,-5 H26 V-12 A26,22 0 0 0 -26,-12 Z" fill="${p.tur === 'M' ? '#23303a' : '#26282c'}" stroke="#0c0d0f" stroke-width="1"/><path d="M-20,-15 A21,17 0 0 1 4,-29" fill="none" stroke="#fff" stroke-opacity="0.28" stroke-width="3" stroke-linecap="round"/>`);
      const g = Math.cos(y.a) >= 0 ? 1 : -1;
      ic += y.b.map((q, i) => `<text x="${f(q[0])}" y="${f(q[1] + (g > 0 ? 18 : -9))}" font-size="14" font-weight="800" fill="#1c3d8f" stroke="#efe8d4" stroke-width="3.5" paint-order="stroke" text-anchor="middle">${bacakHarf(p.tur)[i]}</text>`).join('');
      break;
    }
    case 'LDR': {
      const k = Math.max(0, Math.min(1, p.poz ?? 0.6));
      lead = bacakCizgi(b0[0], b0[1], b1[0], b1[1]);
      ic = `<circle cx="${f(y.cx)}" cy="${f(y.cy)}" r="20" fill="#e7c9a0" stroke="#8a6a3c" stroke-width="1"/><path transform="translate(${f(y.cx)},${f(y.cy)})" d="M-12,-9 H12 V-3 H-12 V3 H12 V9 H-12" fill="none" stroke="#b3422f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${f(y.cx)}" cy="${f(y.cy)}" r="20" fill="#0a0f1c" fill-opacity="${(0.62 * (1 - k)).toFixed(2)}"/>`;
      break;
    }
    case 'NTC': {
      lead = bacakCizgi(b0[0], b0[1], b1[0], b1[1]);
      ic = `<circle cx="${f(y.cx)}" cy="${f(y.cy)}" r="14" fill="#1c1d20" stroke="#000" stroke-width="1"/><ellipse cx="${f(y.cx - 4)}" cy="${f(y.cy - 5)}" rx="5" ry="3" fill="#fff" fill-opacity="0.3"/>`;
      break;
    }
    case 'PIL': {
      lead = `<line x1="${f(b0[0])}" y1="${f(b0[1])}" x2="${f(y.cx - Math.cos(y.a) * 30)}" y2="${f(y.cy - Math.sin(y.a) * 30)}" stroke="#d6403a" stroke-width="3" stroke-linecap="round"/>` +
        `<line x1="${f(b1[0])}" y1="${f(b1[1])}" x2="${f(y.cx + Math.cos(y.a) * 30)}" y2="${f(y.cy + Math.sin(y.a) * 30)}" stroke="#2a2f34" stroke-width="3" stroke-linecap="round"/>`;
      ic = kok(`<rect x="-34" y="-22" width="68" height="44" rx="5" fill="#26292d" stroke="#0e0f11" stroke-width="1"/><rect x="-34" y="-22" width="22" height="44" rx="5" fill="#e0a21f"/>` +
        `<text x="6" y="5" font-size="15" font-weight="800" fill="#f0f0f0" text-anchor="middle">9V</text>`);
      break;
    }
  }
  const halka = glow ? `<g class="lab-parlak"><circle cx="${f(y.cx)}" cy="${f(y.cy)}" r="${p.tur === 'PIL' ? 46 : 34}" fill="#7fe0b4" fill-opacity="0.38" filter="url(#lb-isik)"/></g>` : '';
  const govde = `<g class="lab-gol" filter="url(#lb-g1)">${lead}${ic}</g>`;
  const ucs = ucBacakli(p.tur) ? y.b.map((q) => metal(q[0], q[1])).join('') : metal(b0[0], b0[1]) + metal(b1[0], b1[1]);
  return `${halka}${ledIsik}${govde}${ucs}`;
}
const f2 = (x: number) => x;
export { adP };
