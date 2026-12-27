// JÜPİTER SAHNESİ: bölümün arka planı. Bölüm sayfasında göstergeyle birlikte tekerlekle inilir; öteki sayfalarda yüzenlerin katında durur.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { basinc, P_DIP, UST_BAR, sicaklik, yukseklik } from './atmosfer';
import { BIRIK, BULUT, KOSE, SON } from './jupiter.glsl';

/** Döşenebilir 3B gürültü. R: iri kümeler (değer gürültüsü + ters Worley), G: karnabahar ayrıntısı */
function gurultu(n = 64): Uint8Array {
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), v = new Uint8Array(n * n * n * 2);
  const izgara = (k: number) => Float32Array.from({ length: k ** 3 }, r), D = [4, 8, 16].map((k) => [k, izgara(k)] as const);
  const deger = (x: number, y: number, z: number) => { let t = 0, a = 0.55; for (const [k, g] of D) { const X = x * k, Y = y * k, Z = z * k, i = X | 0, j = Y | 0, l = Z | 0, y1 = (q: number) => q * q * (3 - 2 * q), f = y1(X - i), h = y1(Y - j), m = y1(Z - l), G = (a2: number, b: number, c: number) => g[((c % k) * k + (b % k)) * k + (a2 % k)]; const L = (p: number, q: number, w: number) => p + (q - p) * w; t += a * L(L(L(G(i, j, l), G(i + 1, j, l), f), L(G(i, j + 1, l), G(i + 1, j + 1, l), f), h), L(L(G(i, j, l + 1), G(i + 1, j, l + 1), f), L(G(i, j + 1, l + 1), G(i + 1, j + 1, l + 1), f), h), m); a *= 0.5; } return t / 0.9625; };
  const W = (k: number) => { const p = Float32Array.from({ length: k ** 3 * 3 }, r); return (x: number, y: number, z: number) => { const X = x * k, Y = y * k, Z = z * k, i = X | 0, j = Y | 0, l = Z | 0; let e = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const q = ((((l + c + k) % k) * k + ((j + b + k) % k)) * k + ((i + a + k) % k)) * 3, u = i + a + p[q] - X, w = j + b + p[q + 1] - Y, o = l + c + p[q + 2] - Z, m = u * u + w * w + o * o; if (m < e) e = m; } return 1 - Math.min(1, Math.sqrt(e)); }; };
  const w4 = W(4), w8 = W(8), w14 = W(14); let i = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n, Y = y / n, Z = z / n, b = w8(X, Y, Z); v[i++] = 255 * Math.min(1, Math.max(0, (0.62 * deger(X, Y, Z) + 0.38 * w4(X, Y, Z) - 0.2) * 1.55)); v[i++] = 255 * Math.min(1, Math.max(0, 0.6 * b + 0.4 * w14(X, Y, Z))); }
  return v;
}

type V = [number, number, number];
export interface Jupiter { /** hedef basınç, bar */ in(bar: number): void; bar(): number; bak(yon: 'yuzen' | 'avci' | 'batan' | 'lesci'): void; dinle(f: (bar: number, K: number, km: number) => void): void; cevir(x: number, y: number): void }

export function jupiterKur(tuval: HTMLCanvasElement): Jupiter | null {
  const gl = tuval.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const prog = (f: string) => { const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, KOSE], [gl.FRAGMENT_SHADER, f]] as const) { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error('Jüpiter:', gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return p; };
  const pB = prog(BULUT), pS = prog(SON), pE = prog(BIRIK); if (!gl.getProgramParameter(pB, gl.LINK_STATUS)) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const g3 = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, g3); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, 64, 64, 64, 0, gl.RG, gl.UNSIGNED_BYTE, gurultu()); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const dokular = [0, 1, 2].map(() => ({ t: gl.createTexture(), f: gl.createFramebuffer() })),  yuzen16 = !!gl.getExtension('EXT_color_buffer_float'); let w = 0, h = 0, olcek = 0.68;
  const U = new Map<string, WebGLUniformLocation | null>(), u = (n: string) => { if (!U.has(n)) U.set(n, gl.getUniformLocation(pB, n)); return U.get(n)!; };

  // Sürü: ilk yüzen yakında ve büyük, ötekiler ufka doğru. [x, z, 1 bara göre km, yarıçap km]
  const YUZ = [[5.2, -13.5, -7.6, 2.5], [-11, -27, -5, 3], [17, -36, -2.5, 2.4], [-3, -47, -6, 2.4], [-37, -62, -3, 3.1], [44, -78, -9, 3], [9, -92, -2.5, 2.7], [-20, -105, -7, 2.6], [-11, -30, -42, 2.6], [16, -44, -38, 3]];
  const AV = [[-0.6, 0, 5.4, 1.25], [0.4, 2.2, 6.7, 1], [1.1, 4.1, 6, 1.1], [1.9, 1.2, 7.6, 0.9], [2.6, 3.3, 7.1, 1.05], [3.5, 5.2, 8.2, 0.95], [4.4, 0.6, 9.3, 1]];
  const BASLA = basinc(-5.5); let P = BASLA, hP = BASLA, yon = 0.07, hYon = 0.07, egim = 0.02, hEgim = 0.02, T = 40, kare = 0, onceki = 0, gorunur = true, simsek = 0, simZ = 3; let simYer: V = [10, -58, -40]; const dinleyen: ((b: number, K: number, km: number) => void)[] = []; let fx = 0, fy = 0, cift = 1, pay = 1, onKm = 0, no = 0, tavan = 1, onKam: number[] | null = null; const halton = (i: number, t: number) => { let f = 1, r = 0; while (i > 0) { f /= t; r += f * (i % t); i = Math.floor(i / t); } return r; };
  const G: V = (() => { const v = [-0.5, 0.2, -0.84], l = Math.hypot(...v); return v.map((c) => c / l) as V; })();

  // Çizim dokusu (0) düşük, birikim dokuları (1, 2) ekranla aynı çözünürlükte
  function boyut() {
    const o = Math.min(devicePixelRatio || 1, 2), W = Math.max(2, Math.round(tuval.clientWidth * o)), H = Math.max(2, Math.round(tuval.clientHeight * o));
    const yeniTuval = tuval.width !== W || tuval.height !== H; if (yeniTuval) { tuval.width = W; tuval.height = H; }
    w = Math.max(2, Math.round((W / o) * olcek)); h = Math.max(2, Math.round((H / o) * olcek));
    dokular.forEach(({ t, f }, i) => { if (i && !yeniTuval && pay === 0) return; gl!.activeTexture(gl!.TEXTURE1); gl!.bindTexture(gl!.TEXTURE_2D, t); gl!.texImage2D(gl!.TEXTURE_2D, 0, yuzen16 ? gl!.RGBA16F : gl!.RGBA8, i ? W : w, i ? H : h, 0, gl!.RGBA, yuzen16 ? gl!.HALF_FLOAT : gl!.UNSIGNED_BYTE, null); for (const k of [gl!.TEXTURE_MIN_FILTER, gl!.TEXTURE_MAG_FILTER]) gl!.texParameteri(gl!.TEXTURE_2D, k, gl!.LINEAR); for (const k of [gl!.TEXTURE_WRAP_S, gl!.TEXTURE_WRAP_T]) gl!.texParameteri(gl!.TEXTURE_2D, k, gl!.CLAMP_TO_EDGE); gl!.bindFramebuffer(gl!.FRAMEBUFFER, f); gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, t, 0); if (i) pay = 1; });
  }
  function ciz() {
    const km = yukseklik(P), isik = 0.05 + 0.95 * Math.exp(-Math.max(0, -km - 12) / 27), yw = yon + fx * 0.1 + 0.02 * Math.sin(T * 0.05), eg = egim - fy * 0.06 + 0.008 * Math.sin(T * 0.08), f: V = [Math.sin(yw) * Math.cos(eg), Math.sin(eg), -Math.cos(yw) * Math.cos(eg)], s: V = [Math.cos(yw), 0, Math.sin(yw)], y: V = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
    const kam = [...s, ...y, -f[0], -f[1], -f[2]]; no = (no + 1) % 32; const kx = halton(no + 1, 2) - 0.5, ky = halton(no + 1, 3) - 0.5;
    gl!.useProgram(pB); gl!.bindFramebuffer(gl!.FRAMEBUFFER, dokular[0].f); gl!.viewport(0, 0, w, h); gl!.uniform1i(u('uG'), 0); gl!.uniform2f(u('uRes'), w, h); gl!.uniform1f(u('uT'), T); gl!.uniform1f(u('uTan'), 0.55); gl!.uniform1f(u('uIsik'), isik); gl!.uniform1f(u('uSimsek'), simsek); gl!.uniform3fv(u('uSimYer'), simYer); gl!.uniform3f(u('uGoz'), 0, km, 0); gl!.uniform3fv(u('uGunes'), G); gl!.uniformMatrix3fv(u('uKam'), false, kam); gl!.uniform2f(u('uKay'), kx, ky); gl!.uniform1f(u('uNo'), no); gl!.uniform1f(u('uSec'), -1);
    const Y = YUZ.map((q, i) => [q[0] + 1.6 * Math.sin(T * 0.021 + i * 2), q[2] + 0.7 * Math.sin(T * 0.045 + i * 1.7), q[1] + 1.2 * Math.cos(T * 0.017 + i), q[3]]);
    gl!.uniform4fv(u('uY[0]'), Y.flat()); gl!.uniform4fv(u('uYr[0]'), YUZ.flatMap((_, i) => [0.35 + 0.05 * (i % 4), i * 1.37, i * 0.173, 1]));
    // Avcılar ikinci yüzenin çevresinde döner, arada bir yaklaşır
    const m = Y[1]; const av = AV.map((q) => { const a = q[0] + T * 0.075, r = q[2] + 1.6 * Math.sin(T * 0.11 + q[1]); return [m[0] + r * Math.cos(a), m[1] + 0.6 + 1.7 * Math.sin(T * 0.13 + q[1]), m[2] + r * Math.sin(a), q[3]]; });
    gl!.uniform4fv(u('uA[0]'), av.flat()); gl!.uniform4fv(u('uAy[0]'), AV.flatMap((q) => [-(q[0] + T * 0.075), 0.35 + 0.12 * Math.sin(T * 0.2 + q[1]), q[1], 0])); gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    // Biriktirme: dönme taşınarak telafi edilir; inişte ve şimşekte yeni kare daha ağır basar
    const oy = Math.abs(km - onKm); onKm = km; const yeni = pay === 1 ? 1 : Math.min(0.5, oy * 0.35 + simsek * 0.4); pay = 0; const eski = dokular[cift], simdi = dokular[3 - cift]; cift = 3 - cift; const e = (n: string) => gl!.getUniformLocation(pE, n);
    gl!.useProgram(pE); gl!.bindFramebuffer(gl!.FRAMEBUFFER, simdi.f); gl!.viewport(0, 0, tuval.width, tuval.height); gl!.activeTexture(gl!.TEXTURE1); gl!.bindTexture(gl!.TEXTURE_2D, dokular[0].t); gl!.activeTexture(gl!.TEXTURE2); gl!.bindTexture(gl!.TEXTURE_2D, eski.t); gl!.uniform1i(e('uB'), 1); gl!.uniform1i(e('uE'), 2); gl!.uniform1f(e('uPay'), yeni); gl!.uniform1f(e('uTan'), 0.55); gl!.uniform2f(e('uTam'), tuval.width, tuval.height); gl!.uniform2f(e('uKay'), kx, ky); gl!.uniformMatrix3fv(e('uKam'), false, kam); gl!.uniformMatrix3fv(e('uKamE'), false, onKam ?? kam); onKam = kam; gl!.drawArrays(gl!.TRIANGLES, 0, 3); gl!.activeTexture(gl!.TEXTURE1); gl!.bindTexture(gl!.TEXTURE_2D, simdi.t);
    gl!.useProgram(pS); gl!.bindFramebuffer(gl!.FRAMEBUFFER, null); gl!.viewport(0, 0, tuval.width, tuval.height); gl!.uniform1i(gl!.getUniformLocation(pS, 'uB'), 1); gl!.uniform2f(gl!.getUniformLocation(pS, 'uRes'), tuval.width, tuval.height); gl!.uniform1f(gl!.getUniformLocation(pS, 'uT'), T); gl!.uniform1f(gl!.getUniformLocation(pS, 'uPoz'), isik ** -0.6); // göz karanlığa alışır: derinde pozlama artar
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    dinleyen.forEach((d) => d(P, sicaklik(P), km));
  }
  let top = 0, say = 0, isindi = false;
  function dongu(z: number) {
    kare = 0; const dt = Math.min(0.1, Math.max(0, (z - onceki) / 1000)); if (onceki && z - onceki < 300) { top += z - onceki; if (++say === 45) { const o = top / 45; if (!isindi) isindi = true; else if (o > 30 && olcek > 0.42) { tavan = olcek * 0.98; olcek = Math.max(0.42, olcek * 0.86); boyut(); } else if (o < 17.5 && olcek * 1.12 < tavan) { olcek *= 1.12; boyut(); } top = say = 0; } } onceki = z; T += dt;
    const lp = Math.log(P), lh = Math.log(hP); P = Math.exp(lp + (lh - lp) * Math.min(1, dt * 2.6)); yon += (hYon - yon) * Math.min(1, dt * 1.7); egim += (hEgim - egim) * Math.min(1, dt * 1.7);
    // Şimşek: su bulutlarının katında, seyrek ve kısa
    simZ -= dt; simsek *= Math.exp(-dt * 7); if (simZ < 0) { simsek = 0.6 + 0.4 * Math.random(); simZ = Math.random() < 0.4 ? 0.14 : 4 + 7 * Math.random(); if (simZ > 1) { const a = yon + (Math.random() - 0.5) * 1.1, r = 28 + 45 * Math.random(); simYer = [r * Math.sin(a), -48 - 18 * Math.random(), -r * Math.cos(a)]; } }
    ciz(); iste();
  }
  const calis = () => animAcik() && !document.hidden && gorunur && !('onSahne' in document.documentElement.dataset);
  function iste() { if (calis()) { if (!kare) kare = requestAnimationFrame(dongu); } else onceki = 0; }
  const dur = () => { if (!calis() && kare) { cancelAnimationFrame(kare); kare = 0; onceki = 0; } iste(); };
  /** Animasyon kapalıyken hedefe hemen geçer ve tek kare çizer */
  const tek = () => { if (!animAcik()) { P = hP; yon = hYon; egim = hEgim; simsek = 0; pay = 1; for (let i = 0; i < 24; i++) { T += 0.004; ciz(); } } else iste(); };
  const ro = new ResizeObserver(() => { boyut(); ciz(); }); ro.observe(tuval); const fare = (e: PointerEvent) => { fx = (e.clientX / innerWidth) * 2 - 1; fy = (e.clientY / innerHeight) * 2 - 1; }; if (animAcik()) addEventListener('pointermove', fare, { passive: true });
  document.addEventListener('visibilitychange', dur); addEventListener('uzayli:on-sahne', dur); ayarDegisince(dur); boyut(); ciz(); iste();
  ayrilirkenYap(() => { gorunur = false; cancelAnimationFrame(kare); ro.disconnect(); removeEventListener('pointermove', fare); document.removeEventListener('visibilitychange', dur); removeEventListener('uzayli:on-sahne', dur); });
  return {
    in(b) { hP = Math.min(P_DIP, Math.max(UST_BAR, b)); tek(); }, bar: () => hP, dinle(f) { dinleyen.push(f); f(P, sicaklik(P), yukseklik(P)); }, cevir(x, y) { hYon += x; hEgim = Math.max(-0.7, Math.min(0.7, hEgim + y)); tek(); },
    bak(k) { if (k === 'yuzen') { hP = basinc(-9.5); hYon = 0.28; hEgim = 0; } if (k === 'avci') { hP = basinc(-7); hYon = -0.36; hEgim = 0.01; } if (k === 'batan') { hP = basinc(-14); hYon = 0.6; hEgim = -0.25; } if (k === 'lesci') { hP = P_DIP; hEgim = 0.12; } tek(); },
  };
}
