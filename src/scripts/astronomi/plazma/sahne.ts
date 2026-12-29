// GÜNEŞ'İN PLAZMA HALKALARI: tam ekran, elle sürüklenen lekeler. Alan alan.ts, çizim golge.glsl.ts.
import { donguKur } from '../../sim/dongu';
import { animAcik, ayarDegisince } from '../../ayarlar.js';
import { ayrilirkenYap } from '../../sayfa';
import { DUNYA_R, NOKTA, R_KM, ayak, birim, boy, capraz, izle, kutuplar, nok, type Leke, type V } from './alan';
import { EKRAN_F, EKRAN_V, IGNE_F, IGNE_V, TEL_F, TEL_V } from './golge.glsl';

const TEL = 960, EN_COK = 14, IGNE = 9000, TAN = Math.tan((19 * Math.PI) / 180), DERIN = 0.05;
const H: V = [0, 1, 0]; // etkin bölgenin merkezi
const yer = (x: number, z: number): V => birim([x, Math.sqrt(Math.max(0.05, 1 - x * x - z * z)), z]);
// Başlangıçtaki lekeler [sağ, geri, akı]; akı toplamı sıfır değil, artanı öbür yüze gidiyor
const ILK = [[-0.17, 0.02, 1.25], [0.13, -0.05, -1.1], [0.36, -0.2, 0.75], [0.27, 0.12, -0.5], [-0.42, -0.24, -0.7], [-0.34, -0.02, 0.45], [0.03, -0.34, 0.6]];
interface L2 extends Leke { hedef: number; git?: V }

export function kur(kok: HTMLElement) {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const tuval = $<HTMLCanvasElement>('[data-tuval]'), gl = tuval.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  const program = (v: string, f: string) => {
    const p = gl.createProgram()!, s = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((t, i) => { const o = gl.createShader(t)!; gl.shaderSource(o, i ? f : v); gl.compileShader(o); gl.attachShader(p, o); return o; });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error('Plazma:', ...s.map((o) => gl.getShaderInfoLog(o)), gl.getProgramInfoLog(p)); return null; }
    const say = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number, u: Record<string, WebGLUniformLocation | null> = {};
    for (let i = 0; i < say; i++) { const n = gl.getActiveUniform(p, i)!.name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const pE = program(EKRAN_V, EKRAN_F), pT = program(TEL_V, TEL_F), pI = program(IGNE_V, IGNE_F); if (!pE || !pT || !pI) return false;
  const vE = gl.createVertexArray(), bos = gl.createVertexArray();
  gl.bindVertexArray(vE); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const yA = gl.getAttribLocation(pE.p, 'a'); gl.enableVertexAttribArray(yA); gl.vertexAttribPointer(yA, 2, gl.FLOAT, false, 0, 0);
  // Tohumlu rastgele: her açılışta aynı görüntü
  let toh = 7; const rs = () => { toh = (toh * 16807) % 2147483647; return toh / 2147483647; };
  const gur = new Uint8Array(32 ** 3 * 4); for (let i = 0; i < gur.length; i++) gur[i] = rs() * 256;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, gl.createTexture()); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, gur); gl.generateMipmap(gl.TEXTURE_3D);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const doku = (b: number, w: number, h: number) => { gl.activeTexture(gl.TEXTURE0 + b); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h); };
  doku(1, NOKTA, TEL); doku(2, TEL, 1);
  for (const { p, u } of [pE, pT, pI]) { gl.useProgram(p); if (u.uG) gl.uniform1i(u.uG, 0); if (u.uP) gl.uniform1i(u.uP, 1); if (u.uZ) gl.uniform1i(u.uZ, 2); }

  // ——— Teller
  let lekeler: L2[] = [], tut = -1, uzerinde = -1, kirli = true, akiyor = false, ilkKez = true;
  const hedef = new Float32Array(TEL * NOKTA * 4), gosterilen = new Float32Array(hedef.length), bilgi = new Float32Array(TEL * 4);
  const sonuc = new Int16Array(TEL).fill(-9), sahip = new Int16Array(TEL).fill(-1), parla = new Float32Array(TEL);
  /** Demetler: bir demetin telleri birbirine yakın ayaklardan çıkıyor */
  const DEMET = 12, dem = Array.from({ length: TEL / DEMET }, () => ({ e: Math.acos(1 - 1.02 * rs()), a: 6.2832 * rs(), p: 0.16 + 0.75 * rs() ** 2.2, y: 0.035 + 0.07 * rs() }));
  const tel = Array.from({ length: TEL }, (_, i) => { const d = dem[Math.floor(i / DEMET)], g = () => (rs() + rs() - 1); return { e: Math.max(0.02, d.e + d.y * 1.4 * g()), a: d.a + (d.y * 1.6 * g()) / Math.max(0.3, Math.sin(d.e)), p: d.p * (0.45 + 0.8 * rs()), t: rs() * 0.49 + (Math.floor(i / DEMET) % 2) * 0.5 }; });
  let tepeKm = 0, ayrilan = 0, sonAyrilan = -9;
  const arka = () => H;
  function hesapla() {
    const K = kutuplar(lekeler, arka()), top = lekeler.reduce((t, l) => t + Math.abs(l.q), 0) || 1; let tepe = 0, yeni = 0;
    // Demetler lekelere akılarıyla orantılı dağılıyor; sıra sabit, sürüklerken yer değiştirmiyor
    const sinir: number[] = []; lekeler.reduce((t, l, i) => (sinir[i] = t + Math.abs(l.q) / top), 0);
    for (let i = 0; i < TEL; i++) {
      const d = Math.floor(i / DEMET), f = ((d * 0.61803) % 1), n = Math.max(0, sinir.findIndex((s) => f < s)), l = lekeler[n], c = tel[i];
      const r = izle(K, lekeler.length, ayak(l, c.e, c.a), Math.sign(l.q), hedef, i * NOKTA * 4);
      if (sahip[i] === n && sonuc[i] !== r.son && !ilkKez) { parla[i] = 1; yeni++; }
      if (r.son >= 0) tepe = Math.max(tepe, r.tepe);
      sahip[i] = n; sonuc[i] = r.son; bilgi[i * 4] = r.uzun; bilgi[i * 4 + 1] = c.p * (r.son < 0 ? 0.6 : 1); bilgi[i * 4 + 3] = c.t;
    }
    tepeKm = tepe * R_KM; if (yeni > 5) { ayrilan = yeni; sonAyrilan = T; }
    if (ilkKez) { gosterilen.set(hedef); ilkKez = false; }
    akiyor = true;
  }

  // ——— Kamera: etkin bölgenin çevresinde dönüyor
  let sag = 0.0, yuk = 0.2, uz = 1.42, W = 1, Hh = 1, T = 0, kam: V = [0, 0, 0], B: number[] = [], yalpa = -0.13;
  function kamera() {
    const m: V = [0, 1.06, 0], c = Math.cos(yuk); kam = [m[0] + uz * c * Math.sin(sag), m[1] + uz * Math.sin(yuk), m[2] + uz * c * Math.cos(sag)];
    const g = birim([kam[0] - m[0], kam[1] - m[1], kam[2] - m[2]]), r = birim(capraz(H, g)), y = capraz(g, r), k = Math.cos(yalpa), s = Math.sin(yalpa);
    B = [r[0] * k + y[0] * s, r[1] * k + y[1] * s, r[2] * k + y[2] * s, y[0] * k - r[0] * s, y[1] * k - r[1] * s, y[2] * k - r[2] * s, ...g];
  }
  const ekran = (q: V): [number, number, number] => { const v = [q[0] - kam[0], q[1] - kam[1], q[2] - kam[2]], e = (i: number) => B[i] * v[0] + B[i + 1] * v[1] + B[i + 2] * v[2], w = -e(6); return [W / 2 + (e(0) / w / TAN) * (Hh / 2), Hh / 2 - (e(3) / w / TAN) * (Hh / 2), w]; };
  /** Ekran noktasının altındaki yüzey; gökyüzüyse null */
  const yuzey = (x: number, y: number): V | null => {
    const a = ((x * 2 - W) / Hh) * TAN, b = (1 - (y * 2) / Hh) * TAN, d = birim([0, 1, 2].map((i) => B[i] * a + B[3 + i] * b - B[6 + i]) as V), n = nok(kam, d), q = n * n - nok(kam, kam) + 1;
    if (q < 0) return null; const t = -n - Math.sqrt(q); return t > 0 ? birim([kam[0] + d[0] * t, kam[1] + d[1] * t, kam[2] + d[2] * t]) : null;
  };
  const onde = (q: V) => nok(q, kam) > 1;
  const enYakin = (x: number, y: number) => { let e = 30, n = -1; lekeler.forEach((l, i) => { if (!onde(l.yon)) return; const p = ekran(l.yon), u = Math.hypot(p[0] - x, (p[1] - y) * 1.6); if (u < e) { e = u; n = i; } }); return n; };

  // ——— Yazılar
  const cumle = $('[data-cumle]'), kutup = $('[data-kutup]'), dunya = $('[data-dunya]'), ipucu = $('[data-ipucu]'), bin = (x: number) => String(Math.round(x / 1000));
  function yaz() {
    const s = T - sonAyrilan < 4 ? `<b>Yeniden bağlanma:</b> ${ayrilan} tel eşini değiştirdi. Güneş'te parlamalar böyle anlarda çıkıyor.` : `En yüksek kapalı halka <b>${tepeKm < 1e6 ? `${bin(tepeKm)} bin` : `${(tepeKm / 1e6).toFixed(2).replace('.', ',')} milyon`} km</b>, üst üste ${Math.round(tepeKm / (2 * DUNYA_R * R_KM))} Dünya.`;
    if (cumle.innerHTML !== s) cumle.innerHTML = s;
    const n = tut >= 0 ? tut : uzerinde; kutup.hidden = n < 0; if (n >= 0) { const p = ekran(lekeler[n].yon); kutup.style.transform = `translate(${p[0]}px, ${p[1] + 16}px) translateX(-50%)`; kutup.textContent = lekeler[n].q > 0 ? 'alan dışarı çıkıyor (+)' : 'alan içeri giriyor (−)'; }
  }

  // ——— El
  const yerel = (e: MouseEvent): [number, number] => { const b = tuval.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  let son: [number, number] | null = null, ciz = true;
  const ilkDokunus = () => ipucu.classList.add('git');
  tuval.addEventListener('pointerdown', (e) => { if (e.button) return; const q = yerel(e); tuval.setPointerCapture(e.pointerId); tut = enYakin(...q); son = q; if (tut >= 0) { lekeler[tut].git = undefined; ilkDokunus(); } tuval.style.cursor = 'grabbing'; ciz = true; });
  tuval.addEventListener('pointermove', (e) => {
    const q = yerel(e);
    if (!son) { const n = enYakin(...q); if (n !== uzerinde) { uzerinde = n; ciz = true; } tuval.style.cursor = n >= 0 ? 'grab' : ''; return; }
    if (tut >= 0) { const y = yuzey(...q); if (y && y[1] > 0.35 && lekeler.every((l, i) => i === tut || boy([l.yon[0] - y[0], l.yon[1] - y[1], l.yon[2] - y[2]]) > 0.05)) { lekeler[tut].yon = y; kirli = true; } }
    else { sag -= (q[0] - son[0]) * 0.004; yuk = Math.min(1.35, Math.max(0.04, yuk + (q[1] - son[1]) * 0.003)); }
    son = q; ciz = true;
  });
  const birak = () => { son = null; tut = -1; uzerinde = -1; tuval.style.cursor = ''; ciz = true; }; for (const t of ['pointerup', 'pointercancel']) tuval.addEventListener(t, birak);
  tuval.addEventListener('pointerleave', () => { if (!son) { uzerinde = -1; ciz = true; } });
  tuval.addEventListener('wheel', (e) => { e.preventDefault(); uz = Math.min(3.2, Math.max(0.5, uz * Math.exp(e.deltaY * (e.deltaMode ? 0.03 : 0.0011)))); ciz = true; }, { passive: false });
  /** Yeni çift: alan yüzeyin altından yükselince iki zıt leke doğup birbirinden uzaklaşıyor */
  function dogur(m: V) {
    if (lekeler.length + 2 >= EN_COK) lekeler.splice(ILK.length, 2);
    const a = birim(capraz(H, [kam[0], 0, kam[2]])), git = (s: number) => birim([m[0] + a[0] * s, m[1] + a[1] * s, m[2] + a[2] * s]);
    lekeler.push({ yon: git(-0.028), q: 0.02, derin: DERIN, hedef: 0.8, git: git(-0.09) }, { yon: git(0.028), q: -0.02, derin: DERIN, hedef: -0.8, git: git(0.09) });
    ilkKez = false; kirli = true; ilkDokunus();
  }
  tuval.addEventListener('dblclick', (e) => { const y = yuzey(...yerel(e)); if (y && y[1] > 0.4 && enYakin(...yerel(e)) < 0) dogur(y); });
  tuval.addEventListener('keydown', (e) => {
    const a = ({ ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] } as Record<string, number[]>)[e.key];
    if (a) { e.preventDefault(); sag += a[0]; yuk = Math.min(1.35, Math.max(0.04, yuk + a[1])); } else if (e.key === '+' || e.key === '-') uz = Math.min(3.2, Math.max(0.5, uz * (e.key === '+' ? 0.92 : 1.09))); else if (e.key === 'Enter') dogur(yer(0.02 + 0.3 * Math.sin(T * 7), 0.2)); else return; ciz = true;
  });
  const bastan = () => { lekeler = ILK.map(([x, z, q]) => ({ yon: yer(x, z), q, derin: DERIN, hedef: q })); sag = 0; yuk = 0.2; uz = 1.42; ilkKez = kirli = ciz = true; sonAyrilan = -9; parla.fill(0); };
  $('[data-bastan]').addEventListener('click', bastan);
  const defter = $('[data-defter]'), dAc = $('[data-defter-ac]'), ac = (v: boolean) => { kok.toggleAttribute('data-defter-acik', v); defter.inert = !v; dAc.setAttribute('aria-expanded', String(v)); (v ? $('[data-defter-kapat]') : dAc).focus(); };
  dAc.addEventListener('click', () => ac(!kok.hasAttribute('data-defter-acik'))); $('[data-defter-kapat]').addEventListener('click', () => ac(false)); kok.addEventListener('keydown', (e) => { if (e.key === 'Escape' && kok.hasAttribute('data-defter-acik')) ac(false); }); defter.inert = true;

  // ——— Kare
  let olcek = 1, top = 0, say = 0;
  function boyut() { W = tuval.clientWidth || 1; Hh = tuval.clientHeight || 1; const o = Math.min(devicePixelRatio || 1, 1.75) * olcek; tuval.width = Math.round(W * o); tuval.height = Math.round(Hh * o); ciz = true; }
  const go = new ResizeObserver(boyut); go.observe(tuval);
  function kare(dt: number) {
    const canli = animAcik(); if (canli) T += dt; const adim = canli ? dt : 1e3;
    for (const l of lekeler) if (Math.abs(l.q - l.hedef) > 1e-3 || l.git) { const k = Math.min(1, adim * 1.1); l.q += (l.hedef - l.q) * k; if (l.git) { l.yon = birim(l.yon.map((v, i) => v + (l.git![i] - v) * k) as V); if (k === 1 || boy(l.yon.map((v, i) => v - l.git![i]) as V) < 1e-3) l.git = undefined; } if (Math.abs(l.q - l.hedef) <= 1e-3) l.q = l.hedef; kirli = true; }
    if (kirli) { kirli = false; hesapla(); ciz = true; }
    if (akiyor) { // çizilen tel hedefine kısa sürede oturuyor
      const k = Math.min(1, adim * 9); let en = 0; for (let i = 0; i < hedef.length; i++) { const f = hedef[i] - gosterilen[i]; gosterilen[i] += f * k; if (f > en || -f > en) en = Math.abs(f); }
      if (en < 1e-3) { gosterilen.set(hedef); akiyor = false; }
      gl!.activeTexture(gl!.TEXTURE1); gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, NOKTA, TEL, gl!.RGBA, gl!.FLOAT, gosterilen); ciz = true;
    }
    if (dt > 0 && dt < 0.2 && canli) { top += dt; if (++say === 40) { if (top / 40 > 0.03 && olcek > 0.55) { olcek *= 0.82; boyut(); } top = say = 0; } }
    if (!ciz && !canli) return; ciz = false;
    for (let i = 0; i < TEL; i++) { parla[i] *= canli ? Math.exp(-dt * 1.7) : 0; bilgi[i * 4 + 2] = parla[i]; }
    gl!.activeTexture(gl!.TEXTURE2); gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, TEL, 1, gl!.RGBA, gl!.FLOAT, bilgi);
    kamera(); gl!.viewport(0, 0, tuval.width, tuval.height);
    const ortak = ({ p, u }: NonNullable<typeof pE>) => { gl!.useProgram(p); gl!.uniform3fv(u.uKam, kam); gl!.uniformMatrix3fv(u.uB, false, B); gl!.uniform1f(u.uTan, TAN); gl!.uniform2f(u.uRes, tuval.width, tuval.height); if (u.uT) gl!.uniform1f(u.uT, T % 3000); };
    ortak(pE!); const d = new Float32Array(EN_COK * 4); lekeler.forEach((l, i) => d.set([...l.yon, l.q], i * 4)); gl!.uniform4fv(pE!.u.uL, d); gl!.uniform1i(pE!.u.uN, lekeler.length);
    gl!.disable(gl!.BLEND); gl!.bindVertexArray(vE); gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    gl!.enable(gl!.BLEND); gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_COLOR); gl!.bindVertexArray(bos);
    ortak(pI!); gl!.uniform3fv(pI!.u.uM, H); gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, IGNE);
    ortak(pT!); for (const [kal, par] of [[7, 0.045], [1, 0.62]]) { gl!.uniform1f(pT!.u.uKal, kal); gl!.uniform1f(pT!.u.uPar, par); gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, NOKTA * 2, TEL); }
    const c = 2 * DUNYA_R * (Hh / 2) / TAN / uz; dunya.style.width = dunya.style.height = `${c}px`; yaz();
  }
  document.documentElement.toggleAttribute('data-yuzey', true);
  kamera(); bastan(); boyut(); kare(0);
  const dongu = donguKur({ eleman: tuval, adim: (dt) => kare(dt), otomatik: true });
  ayarDegisince(() => { ciz = true; dongu.baslat(); });
  ayrilirkenYap(() => { go.disconnect(); document.documentElement.removeAttribute('data-yuzey'); gl.getExtension('WEBGL_lose_context')?.loseContext(); });
  Object.assign(kok, { __pl: { leke: () => lekeler.map((l) => [...ekran(l.yon), l.q]), sonuc: () => [...sonuc], olcek: () => olcek, tepe: () => tepeKm, T: () => T } });
  return true;
}
