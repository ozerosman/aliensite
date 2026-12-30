// Yerinde duran birinin gördüğü kara delik: her noktanın ışığı izleniyor (hesap inis.ts, gölgelendirici inis.glsl.ts).
import { karaCisimTablosu } from '../kara-delik-renk.js';
import type { Vek3 } from './inis';
import { KOSE, PIKSEL } from './inis.glsl';

const D = Math.PI / 180;

// uzayBuk ile aynı gökyüzü galaksileri [x°, y°, boy°, b/a, konum açısı, renk, sarmal]
export const GAL = [
  [7, 3.5, 0.62, 0.8, 0.4, 0, 0],
  [-12, -6, 1.25, 0.62, 0.9, 1, 1],
  [19, -8, 0.95, 0.3, -0.5, 0.8, 0.8],
  [-21, 9, 0.7, 0.9, 0, 0, 0],
  [0.5, 12.5, 0.8, 0.45, 1.9, 1, 1.1],
  [27, 10, 0.75, 0.75, 0.3, 0.9, 1],
  [-31, -11, 0.85, 0.4, 2.2, 0.7, 0.9],
  [9, -15, 0.5, 0.85, 0, 0.1, 0],
  [-5, 5, 0.36, 0.5, 0.7, 0.9, 1],
  [15, 15, 0.4, 0.6, 2.6, 0, 0],
  [-16, 17, 0.45, 0.35, 0.2, 0.8, 0.9],
  [34, -3, 0.6, 0.8, 1, 0, 0],
  [-27, 1.5, 0.42, 0.25, 1.3, 0.6, 0],
  [2, -6.5, 0.3, 0.7, 0.1, 0.5, 1],
];

const gokYon = (x: number, y: number): Vek3 => [
  Math.sin(x * D) * Math.cos(y * D),
  Math.sin(y * D),
  -Math.cos(x * D) * Math.cos(y * D),
];
export const GY = GAL.map((g) => gokYon(g[0], g[1]));

/**
 * Yerel tetrad (e_r, e_θ, e_φ) içinde kamera yön matrisi (sütun sütun: sağ, yukarı, geri).
 * yaw = 0, pitch = 0 → doğrudan kara deliğe (-e_r) bakar, üst yön kuzeye (-e_θ), sağ yön +e_φ.
 */
export function bakisMatrisi(yaw: number, pitch: number, hedef: Float32Array): Float32Array {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  // İleri yön (d_r, d_θ, d_φ): yaw=0, pitch=0 → (-1, 0, 0)
  const fx = -cp * cy;
  const fy = -sp;
  const fz = cp * sy;
  // Sağ yön (pitch'ten bağımsız yatay sağ): yaw=0 → (0, 0, 1)
  const rx = sy;
  const ry = 0;
  const rz = cy;
  // Yukarı yön = sağ × ileri (sağ-elli: (0,0,1) × (-1,0,0) = (0,-1,0) = -e_θ, yani +z kuzey)
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;
  // Sütun 0: sağ, Sütun 1: yukarı, Sütun 2: geri (-ileri)
  hedef[0] = rx; hedef[1] = ry; hedef[2] = rz;
  hedef[3] = ux; hedef[4] = uy; hedef[5] = uz;
  hedef[6] = -fx; hedef[7] = -fy; hedef[8] = -fz;
  return hedef;
}

/** Kara deliği tuvale çizen işlevi verir; WebGL2 yoksa null */
export function gozKur(tuval: HTMLCanvasElement) {
  const gl = tuval.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return null;
  const derle = (t: number, s: string) => {
    const o = gl.createShader(t)!;
    gl.shaderSource(o, s);
    gl.compileShader(o);
    return o;
  };
  const prog = gl.createProgram()!;
  const vs = derle(gl.VERTEX_SHADER, KOSE);
  const fs = derle(gl.FRAGMENT_SHADER, PIKSEL);
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('Kara deliğe iniş shader:', gl.getShaderInfoLog(fs), gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const locA = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(locA);
  gl.vertexAttribPointer(locA, 2, gl.FLOAT, false, 0, 0);

  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = {
    res: U('uRes'),
    kose: U('uKose'),
    poz: U('uPoz'),
    tan: U('uTan'),
    t: U('uT'),
    kip: U('uKip'),
    r: U('uR'),
    teta: U('uTeta'),
    phi: U('uPhi'),
    bak: U('uBak'),
    bukulme: U('uBukulme'),
    doppler: U('uDoppler'),
    cekim: U('uCekim'),
    g: U('uG'),
    h: U('uH'),
    kara: U('uKara'),
  };

  gl.uniform4fv(u.g, new Float32Array(GAL.flatMap((g, i) => [...GY[i], g[2] * D])));
  gl.uniform4fv(u.h, new Float32Array(GAL.flatMap((g) => g.slice(3))));

  // Kara cisim renk tablosu dokusu (256×1 RGBA)
  const karaDoku = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, karaDoku);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, karaCisimTablosu(256));
  gl.uniform1i(u.kara, 0);
  const mat = new Float32Array(9);
  gl.uniform1f(u.teta, 80 * D); gl.uniform1f(u.phi, 0); gl.uniform1f(u.bukulme, 1); gl.uniform1f(u.doppler, 1); gl.uniform1f(u.cekim, 1); gl.uniform1i(u.kip, 0); gl.uniformMatrix3fv(u.bak, false, bakisMatrisi(0, 0, mat));
  return {
    /** r: uzaklık (M), t: diskin zamanı, tan: görüş, (mx, my): deliğin tuvaldeki yeri 0–1, par: parlaklık */
    ciz(r: number, t: number, tan: number, mx: number, my: number, par: number, w: number, h: number) {
      if (tuval.width !== w || tuval.height !== h) { tuval.width = w; tuval.height = h; }
      gl.viewport(0, 0, w, h); gl.uniform2f(u.res, w, h); gl.uniform2f(u.kose, (mx - 0.5) * w, (0.5 - my) * h); gl.uniform1f(u.tan, tan); gl.uniform1f(u.t, t); gl.uniform1f(u.r, r); gl.uniform1f(u.poz, par); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    birak() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
