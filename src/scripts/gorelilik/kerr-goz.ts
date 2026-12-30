// Dönen kara deliği tuvale çizer (gölgelendirici kerr.glsl.ts). Göz r = 28'de, ekvatorun 10° üstünde duruyor.
import { karaCisimTablosu } from '../kara-delik-renk.js';
import { golgeKur } from '../anlatim/golge';
import { GAL, GY } from './inis-goz';
import { KERR } from './kerr.glsl';
import { carpan, kararli, ufuk } from './kerr';

const D = Math.PI / 180;
export function kerrGoz(tuval: HTMLCanvasElement) {
  const g = golgeKur(tuval, KERR); if (!g) return null; const { gl } = g;
  g.v4('uG', new Float32Array(GAL.flatMap((q, i) => [...GY[i], q[2] * D]))); g.v4('uH', new Float32Array(GAL.flatMap((q) => q.slice(3))));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, karaCisimTablosu(256)); g.i1('uKara', 0); g.f1('uR', 28); g.f1('uTeta', 80 * D);
  return {
    /** a: dönüş (en çok 0,998), t: zaman (M), tan: görüş, mx/my: deliğin tuvaldeki yeri 0–1, gez: gezegenin açısı (yoksa null) */
    ciz(a: number, t: number, tan: number, mx: number, my: number, w: number, h: number, gez: number | null) {
      const ic = kararli(a); g.f1('uA', a); g.f1('uIc', ic); g.f1('uUt', carpan(ic, a)); g.f1('uT', t); g.f1('uTan', tan); g.f2('uRes', w, h); g.f2('uKose', (mx - 0.5) * w, (0.5 - my) * h);
      // Disk içeri sokuldukça çok parlıyor; göz buna alışıyor
      g.f1('uPoz', (ic / 6) ** 1.6 * 0.8 + 0.2 * (ic / 6) ** 0.6); g.f4('uGez', ic, gez ?? 0, Math.min(0.42, 0.75 * (ic - ufuk(a))), gez === null ? 0 : 1); g.ciz(w, h);
    },
    birak: () => g.birak(),
  };
}
