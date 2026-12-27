// KİMYA'NIN SAHNESİ: atomdan periyodik tabloya tek uzaklaşma. Yalnız bir şey değiştiğinde çizer.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { A0_PM, ELEMENTLER, HARF, N, dizilim, enDis, enOlasi, kabukProfili, radyal, sonTepe, yaricap, yer, type Kabuk } from './atom';
import { ATOM, KOSE } from './atom.glsl';

/** Gözler arası uzaklık (a0): bütün atomlar aynı ölçekte dursun diye en büyüğüne göre */
const ARA = 21, RMAX = 11, M = 256;
export interface Durum { z: number; kabuk: Kabuk; m: number; /** 0 atom, 1 tablo */ u: number; ust: number | null }
export interface Kimya { durum(): Durum; sec(z: number, dal?: boolean): void; orbital(n: number, l: number): void; yon(m: number): void; /** Hidrojenin uyarılmış hâli; tazele: ölçek yeni orbitale göre */ uyar(n: number, l: number, tazele: boolean): void; /** Seçili atomun ekrandaki yeri */ merkez(): [number, number]; uzak(du: number): void; git(u: number): void; dinle(f: (d: Durum, pm: number) => void): void }

const sonDolan = (z: number) => dizilim(z).reduce((a, k) => (k.n + k.l > a.n + a.l || (k.n + k.l === a.n + a.l && k.n > a.n) ? k : a));
export function kimyaKur(tuval: HTMLCanvasElement, yazi: HTMLCanvasElement): Kimya | null {
  const gl = tuval.getContext('webgl2', { antialias: false, alpha: false }), c2 = yazi.getContext('2d'); if (!gl || !c2) return null;
  const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, KOSE], [gl.FRAGMENT_SHADER, ATOM]] as const) { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error('Kimya:', gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null; gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const doku = (birim: number, w: number, h: number, ic: number, bi: number, tur: number, v: ArrayBufferView, suz: number) => { gl.activeTexture(gl.TEXTURE0 + birim); if (!dokular[birim]) dokular[birim] = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, dokular[birim]); gl.texImage2D(gl.TEXTURE_2D, 0, ic, w, h, 0, bi, tur, v); for (const [k, d] of [[gl.TEXTURE_MIN_FILTER, suz], [gl.TEXTURE_MAG_FILTER, suz], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, d); }; const dokular: WebGLTexture[] = [];
  // Kabuk kesitleri: satır Z, sütun kök(r / RMAX)
  { const v = new Float32Array(N * M * 4); for (let z = 1; z <= N; z++) { const f = kabukProfili(z); for (let i = 0; i < M; i++) v.set(f(((i + 0.5) / M) ** 2 * RMAX), ((z - 1) * M + i) * 4); } doku(0, M, N, gl.RGBA16F, gl.RGBA, gl.FLOAT, v, gl.LINEAR); }
  { const v = new Uint8Array(18 * 9); for (let z = 1; z <= N; z++) { const [s, t] = yer(z); v[Math.floor(t) * 18 + s] = z; } doku(1, 18, 9, gl.R8, gl.RED, gl.UNSIGNED_BYTE, v, gl.NEAREST); }
  const u = (n: string) => gl.getUniformLocation(p, n), U = Object.fromEntries(['uRes', 'uMer', 'uSec', 'uK', 'uAra', 'uHac', 'uBoy', 'uRmax', 'uOnem', 'uKom', 'uKes', 'uL', 'uM', 'uDon', 'uKab', 'uYer', 'uRad', 'uUst'].map((n) => [n, u(n)]));

  let z = 26, kabuk: Kabuk = { n: 3, l: 2, e: 6 }, m = 0, s = 0, hs = 0, ust: number | null = null, boy = 1, hBoy = 1, yari = 1, hYari = 1, yx = 0.55, yy = 0.42, hyx = yx, hyy = yy, kare = 0, once = 0, W = 1, H = 1, O = 1; const mer = yer(z).map((q) => q * ARA), dinleyen: ((d: Durum, pm: number) => void)[] = []; let geom = { k: 1, x: 0, y: 0 };
  /** Orbitalin radyal dokusu; en dış tepesi Slater yarıçapına oturur */
  function radDoku(tazele: boolean) {
    const { n, l } = kabuk, tepe = sonTepe(n, l), f = (x: number) => radyal(n, l, x); let L = tepe; const en = (tepe * f(tepe)) ** 2; while ((L * f(L)) ** 2 > en * 0.012) L += 0.05;
    const v = new Float32Array(M); let b = 0; for (let i = 0; i < M; i++) { v[i] = f(((i + 0.5) / M) * L); b = Math.max(b, Math.abs(v[i])); }
    // s orbitalinde çekirdekteki sivri tepe her şeyi bastırmasın: ölçek dış lobla çekirdek arasında
    const dis = Math.abs(f(tepe)), o = l ? b : Math.min(b, dis * 2.4); for (let i = 0; i < M; i++) v[i] /= o; doku(2, M, 1, gl!.R16F, gl!.RED, gl!.FLOAT, v, gl!.LINEAR);
    hBoy = z === 1 ? (L * n) / 2 : (L / tepe) * enOlasi(z, n, l); // hidrojende r = rho n / 2, kesin
    if (tazele || hBoy > hYari * 0.86 || hBoy < hYari * 0.28) hYari = hBoy * 1.42;
  }
  function boyut() { O = Math.min(devicePixelRatio || 1, 2); W = tuval.clientWidth; H = tuval.clientHeight; for (const t of [tuval, yazi]) { t.width = Math.round(W * O); t.height = Math.round(H * O); } }
  const ustBosluk = 57, tabloK = () => ARA / Math.min((W - 60) / 18, (H - 180) / 9.5);
  function ciz() {
    const kt = tabloK(), ka = (2 * yari) / (H - ustBosluk), e = s * s * (3 - 2 * s), k = ka * (kt / ka) ** e, g = (k - ka) / (kt - ka), cy = 30 + (H - ustBosluk - 60) / 2 + ustBosluk - H / 2 - 30;
    const x = mer[0] * (1 - g) + 8.5 * ARA * g - Math.min(150, W * 0.1) * k * (1 - g), y = mer[1] * (1 - g) + 4.25 * ARA * g - (cy * (1 - g) + 28 * g) * k; geom = { k, x, y };
    const hac = Math.min(1, Math.max(0, (boy / k - 26) / 90)), h = hac * hac * (3 - 2 * hac), S = yer(z), us = ust ? yer(ust) : [-9, -9];
    const a = Math.cos(yx), b = Math.sin(yx), c = Math.cos(yy), d = Math.sin(yy);
    gl!.viewport(0, 0, tuval.width, tuval.height); gl!.uniform2f(U.uRes, tuval.width, tuval.height); gl!.uniform2f(U.uMer, x, y); gl!.uniform1f(U.uK, k / O); gl!.uniform1f(U.uAra, ARA); gl!.uniform1f(U.uHac, h); gl!.uniform1f(U.uBoy, boy); gl!.uniform1f(U.uRmax, RMAX); gl!.uniform1f(U.uOnem, ust ? 1 : 0); gl!.uniform1f(U.uKom, yari > 8 ? 0 : 0.5); gl!.uniform1f(U.uKes, kabuk.l === 0 && kabuk.n > 1 ? 1 : 0); gl!.uniform1i(U.uL, kabuk.l); gl!.uniform1i(U.uM, m); gl!.uniform2f(U.uSec, S[0], S[1]); gl!.uniform2f(U.uUst, us[0], us[1]); gl!.uniformMatrix3fv(U.uDon, false, [a, b * d, -b * c, 0, c, d, b, -a * d, a * c]); gl!.uniform1i(U.uKab, 0); gl!.uniform1i(U.uYer, 1); gl!.uniform1i(U.uRad, 2); gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    // Simgeler: göz büyüdükçe büyür, atomun içine girince kaybolur
    c2!.setTransform(O, 0, 0, O, 0, 0); c2!.clearRect(0, 0, W, H); const goz = ARA / k, al = Math.min(1, Math.max(0, (goz - 22) / 16)) * Math.min(1, Math.max(0, (900 - goz) / 500)) * Math.min(1, s / 0.12);
    if (al > 0.01) { c2!.textBaseline = 'top'; for (const el of ELEMENTLER) { const [q, r] = yer(el.z), X = (q * ARA - x) / k + W / 2 - goz * 0.43, Y = (r * ARA - y) / k + H / 2 - goz * 0.43; if (X > W || Y > H || X < -goz || Y < -goz) continue; const F = Math.min(46, Math.max(14, goz * 0.235)); c2!.globalAlpha = al * (ust && ust !== el.z ? 0.5 : 1); c2!.font = `600 ${F}px ${yaziTipi}`; c2!.fillStyle = '#f2fbfa'; c2!.fillText(el.sembol, X, Y); c2!.font = `500 ${Math.max(11, F * 0.62)}px ${yaziTipi}`; c2!.fillStyle = '#a9c9c8'; c2!.textAlign = 'right'; c2!.fillText(String(el.z), X + goz * 0.86, Y + 1); c2!.textAlign = 'left'; } c2!.globalAlpha = 1; }
    dinleyen.forEach((f) => f({ z, kabuk, m, u: s, ust }, k * A0_PM));
  }
  const yaziTipi = getComputedStyle(document.body).fontFamily; let gorunur = true;
  const calis = () => !document.hidden && gorunur && !('onSahne' in document.documentElement.dataset);
  function dongu(t: number) {
    kare = 0; const dt = Math.min(0.05, once ? (t - once) / 1000 : 0.016); once = t; const hep = !animAcik(), y = (a: number, b: number, h: number) => (hep || Math.abs(b - a) < 1e-4 * (1 + Math.abs(b)) ? b : a + (b - a) * (1 - Math.exp(-dt * h)));
    const S = yer(z); s = y(s, hs, 3.6); boy = y(boy, hBoy, 6); yari = y(yari, hYari, 5); yx = y(yx, hyx, 9); yy = y(yy, hyy, 9); mer[0] = y(mer[0], S[0] * ARA, s < 0.4 ? 4 : 5); mer[1] = y(mer[1], S[1] * ARA, s < 0.4 ? 4 : 5); ciz();
    if (s !== hs || boy !== hBoy || yari !== hYari || yx !== hyx || yy !== hyy || mer[0] !== S[0] * ARA || mer[1] !== S[1] * ARA) iste(); else once = 0;
  }
  const iste = () => { if (!kare && calis()) kare = requestAnimationFrame(dongu); };
  const ekle = new AbortController(), o = { signal: ekle.signal }, ro = new ResizeObserver(() => { boyut(); ciz(); }); ro.observe(tuval);
  const kim = (X: number, Y: number): number | null => { const X2 = (geom.x + (X - W / 2) * geom.k) / ARA, Y2 = (geom.y + (Y - H / 2) * geom.k) / ARA; return ELEMENTLER.find((e) => { const [a, b] = yer(e.z); return Math.abs(a - X2) < 0.49 && Math.abs(b - Y2) < 0.49; })?.z ?? null; };
  const bos = (e: Event) => !(e.target as Element).closest?.('a, button, header.ust, input, dialog, [data-bilgi]'); let tut: { x: number; y: number; yol: number } | null = null;
  addEventListener('pointerdown', (e) => { if (bos(e) && e.button === 0) tut = { x: e.clientX, y: e.clientY, yol: 0 }; }, o);
  addEventListener('pointermove', (e) => { if (tut) { const dx = e.clientX - tut.x, dy = e.clientY - tut.y; tut.x = e.clientX; tut.y = e.clientY; tut.yol += Math.abs(dx) + Math.abs(dy); if (s < 0.5) { hyx += dx * 0.008; hyy = Math.max(-1.5, Math.min(1.5, hyy + dy * 0.008)); iste(); } return; } const y = hs > 0.35 && bos(e) ? kim(e.clientX, e.clientY) : null; if (y !== ust) { ust = y; document.documentElement.style.cursor = y ? 'pointer' : ''; iste(); } }, o);
  addEventListener('pointerup', (e) => { const t = tut; tut = null; if (t && t.yol < 6 && s > 0.3) { const y = kim(e.clientX, e.clientY); if (y) api.sec(y, true); } }, o); addEventListener('pointercancel', () => (tut = null), o);
  document.addEventListener('visibilitychange', () => { once = 0; iste(); }, o); addEventListener('uzayli:on-sahne', () => { once = 0; iste(); }, o); ayarDegisince(iste);
  ayrilirkenYap(() => { gorunur = false; cancelAnimationFrame(kare); ekle.abort(); ro.disconnect(); document.documentElement.style.cursor = ''; });
  const api: Kimya = {
    durum: () => ({ z, kabuk, m, u: s, ust }), dinle(f) { dinleyen.push(f); ciz(); },
    sec(y, dal) { y = Math.max(1, Math.min(N, y)); const eski = kabuk, o2 = sonDolan(z), sonda = eski.n === o2.n && eski.l === o2.l; z = y; // son dolan orbitale bakılıyorsa yeni atomun son dolanına geç, yoksa aynı orbitalde kal
      kabuk = (!dal && !sonda && dizilim(z).find((k) => k.n === eski.n && k.l === eski.l)) || sonDolan(z); // uyarılmış hidrojenden çıkınca taban durumu
      m = Math.min(m, 2 * kabuk.l); radDoku(!!dal); if (dal) { hs = 0; ust = null; document.documentElement.style.cursor = ''; } iste(); },
    orbital(n, l) { const k = dizilim(z).find((q) => q.n === n && q.l === l); if (!k) return; kabuk = k; m = Math.min(m, 2 * l); radDoku(true); iste(); },
    yon(q) { m = q; iste(); }, uyar(n, l, taze) { if (z !== 1) return; kabuk = { n, l, e: 1 }; m = 0; radDoku(taze); iste(); }, merkez: () => [(mer[0] - geom.x) / geom.k + W / 2, (mer[1] - geom.y) / geom.k + H / 2], uzak(du) { hs = Math.max(0, Math.min(1, hs + du)); iste(); }, git(q) { hs = q; iste(); },
  };
  radDoku(true); boy = hBoy; yari = hYari; boyut(); ciz(); iste(); document.fonts?.ready.then(() => gorunur && iste()); return api;
}
export { hidrojenNm, fotonEv } from './atom';
export { A0_PM, ELEMENTLER, HARF, dizilim, enDis, yaricap };
