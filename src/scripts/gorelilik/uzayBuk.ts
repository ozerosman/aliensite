// UZAYI BÜK sahnesi: tam ekran gökyüzü, sürüklenen kütle, yandan ışık yolu. Hesap bukme.ts, çizim uzayBuk.glsl.ts.
import { donguKur } from '../sim/dongu';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { COKME_RS, KAMERA, TABLO_N, halkaAcisi, izle, kenarAcisi, kutleden, tablo } from './bukme';
import { KOSE, PIKSEL } from './uzayBuk.glsl';

const D = Math.PI / 180, YARIM = 21 * D;
type V = [number, number, number];
const yon = (x: number, y: number): V => [Math.sin(x * D) * Math.cos(y * D), Math.sin(y * D), -Math.cos(x * D) * Math.cos(y * D)];
const ic = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ac = (a: V, b: V) => Math.acos(Math.min(1, Math.max(-1, ic(a, b))));
const sayi = (x: number, n = 1) => x.toFixed(n).replace('.', ',');
// Gökyüzü uydurma. [x°, y°, boy°, b/a, konum açısı, renk, sarmal]
const GAL = [[7, 3.5, 0.62, 0.8, 0.4, 0, 0], [-12, -6, 1.25, 0.62, 0.9, 1, 1], [19, -8, 0.95, 0.3, -0.5, 0.8, 0.8], [-21, 9, 0.7, 0.9, 0, 0, 0], [0.5, 12.5, 0.8, 0.45, 1.9, 1, 1.1], [27, 10, 0.75, 0.75, 0.3, 0.9, 1], [-31, -11, 0.85, 0.4, 2.2, 0.7, 0.9], [9, -15, 0.5, 0.85, 0, 0.1, 0], [-5, 5, 0.36, 0.5, 0.7, 0.9, 1], [15, 15, 0.4, 0.6, 2.6, 0, 0], [-16, 17, 0.45, 0.35, 0.2, 0.8, 0.9], [34, -3, 0.6, 0.8, 1, 0, 0], [-27, 1.5, 0.42, 0.25, 1.3, 0.6, 0], [2, -6.5, 0.3, 0.7, 0.1, 0.5, 1]];
const GY = GAL.map((g) => yon(g[0], g[1]));

export function kur(kok: HTMLElement) {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const tuval = $<HTMLCanvasElement>('[data-tuval]'), gl = tuval.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  const derle = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const p = gl.createProgram()!; gl.attachShader(p, derle(gl.VERTEX_SHADER, KOSE)); const fs = derle(gl.FRAGMENT_SHADER, PIKSEL); gl.attachShader(p, fs); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error('Uzayı Bük:', gl.getShaderInfoLog(fs), gl.getProgramInfoLog(p)); return false; }
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(p, n), u = Object.fromEntries(['uRes', 'uTan', 'uT', 'uK', 'uRs', 'uR', 'uIzgara', 'uSolgun', 'uKam', 'uM', 'uSay', 'uG', 'uH'].map((n) => [n, U(n)]));
  gl.uniform4fv(u.uG, GAL.flatMap((g, i) => [...GY[i], g[2] * D])); gl.uniform4fv(u.uH, GAL.flatMap((g) => g.slice(3)));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  const kay = $<HTMLInputElement>('[data-kutle]'), cumle = $('[data-cumle]'), etik = $('[data-halka]'), kutleY = $('[data-kutle-yaz]'), yan = $<HTMLCanvasElement>('[data-yan]'), yanY = $('[data-yan-yaz]'), ipucu = $('[data-ipucu]');
  // Kaydırıcı 0–1 → Güneş kütlesi, logaritmik: 0,004 – 8
  const G0 = 0.004, G1 = 8, kutle = (s: number) => G0 * (G1 / G0) ** s, yer = (m: number) => Math.log(m / G0) / Math.log(G1 / G0);
  kok.querySelectorAll<HTMLElement>('[data-isaret]').forEach((e) => (e.style.left = `${yer(+e.dataset.isaret!) * 100}%`));
  let m = 0.12, rs = kutleden(m), R = 1, cokus = -1, delik = false, izgara = 0, izgaraH = 0, bak: [number, number] = [0, 0], konum: [number, number][] = [[1.5, 0.5]], fare: V | null = null, tut = -1, son: [number, number] = [0, 0], hesapla = true, ciz = true, dokundu = false, halka: number | null = null, kenar = 0, sonYol = '', T = 0, W = 1, H = 1;
  const veri = new Float32Array(TABLO_N * 2), M = () => konum.map((k) => yon(k[0], k[1]));
  /** Kameranın eksenleri, sütun sütun: sağ, yukarı, geri */
  const eksen = (): number[] => { const f = yon(bak[0], bak[1]), r: V = [Math.cos(bak[0] * D), 0, Math.sin(bak[0] * D)]; return [...r, r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0], -f[0], -f[1], -f[2]]; };
  /** Ekran noktası (CSS piksel) → gökteki yön; ve tersi */
  const isin = (x: number, y: number): V => { const t = Math.tan(YARIM), q = [((x * 2 - W) / H) * t, (1 - (y * 2) / H) * t, -1], K = eksen(), v = [0, 1, 2].map((i) => K[i] * q[0] + K[3 + i] * q[1] + K[6 + i] * q[2]), l = Math.hypot(...v); return v.map((c) => c / l) as V; };
  const ekran = (d: V): [number, number] => { const K = eksen(), t = Math.tan(YARIM), c = [0, 3, 6].map((i) => K[i] * d[0] + K[i + 1] * d[1] + K[i + 2] * d[2]); return [W / 2 + ((c[0] / -c[2] / t) * H) / 2, H / 2 - ((c[1] / -c[2] / t) * H) / 2]; };
  const aciya = (d: V): [number, number] => [Math.atan2(d[0], -d[2]) / D, Math.asin(d[1]) / D];

  function yaz() {
    kutleY.textContent = `${sayi(m, m < 0.1 ? 3 : m < 1 ? 2 : 1)} Güneş kütlesi`;
    const L = M(), en0 = GY.map((g) => Math.min(...L.map((q) => ac(g, q)))), yakin = Math.min(...en0), hiza = halka !== null && L.length === 1 && yakin < 0.16 * halka;
    etik.hidden = !hiza;
    if (hiza) { const [x, y] = ekran(L[0]), r = ((Math.tan(halka!) / Math.tan(YARIM)) * H) / 2; etik.style.transform = `translate(${x}px, ${Math.max(130, y - r - 12)}px) translate(-50%, -100%)`; etik.innerHTML = `<b>Einstein halkası</b><span>yarıçapı ${sayi(halka! / D)}°</span>`; }
    const yer2 = L.length > 1 ? 'İki kütle birbirinin görüntüsünü de büküyor. Birini tutup ötekinin önünden geçir.' : delik ? 'Kara delik oldu. Karanlık daire ufkun kendisinden geniş: ışık, ufka varmadan da yakalanıyor.' : cokus >= 0 ? 'Çöküyor. Hiçbir madde bu kadar kütleyi bu yarıçapta taşıyamaz.' : halka === null ? 'Işık bükülüyor ama az. Küre, oluşacak halkayı kendi arkasında bırakıyor.' : hiza ? 'Tam hizada. Işık kütlenin her yanından aynı açıyla sapıp geliyor, galaksi bir çembere yayılıyor.' : rs < 0.2 ? 'Arkadan geçen her galaksi yay gibi uzuyor. Birini tam kütlenin arkasına getirirsen yay kapanıp halka oluyor.' : rs < 0.7 ? 'Kürenin kendi ışığı da bükülüyor: arka yüzünün bir kısmını da görüyorsun. Işık çıkarken kızarıyor.' : 'Sınıra az kaldı. Kürenin bütün yüzeyini, arkası dahil, aynı anda görüyorsun.';
    if (cumle.textContent !== yer2) cumle.textContent = yer2;
    kay.setAttribute('aria-valuetext', kutleY.textContent!);
  }
  function guncelle() { rs = kutleden(m); const r = R > 0 ? Math.max(R, rs * 1.0005) : 0; tablo(rs, r, KAMERA, veri); gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R32F, TABLO_N, 2, 0, gl!.RED, gl!.FLOAT, veri); kenar = kenarAcisi(rs, r); halka = halkaAcisi(rs, r); hesapla = false; ciz = true; sonYol = ''; yaz(); }

  // ——— Yandan: gözle kütleden geçen düzlemde ışığın gerçek yolu
  const x2 = yan.getContext('2d')!;
  function yandan() {
    const L = M(), i = fare && L.length > 1 && ac(fare, L[1]) < ac(fare, L[0]) ? 1 : 0, th = fare ? ac(fare, L[i]) : 0, k = `${th.toFixed(4)}|${rs}|${R}|${yan.clientWidth}`; if (k === sonYol) return; sonYol = k;
    const w = yan.clientWidth, h = yan.clientHeight, o = Math.min(2, devicePixelRatio || 1); if (!w) return; if (yan.width !== Math.round(w * o)) { yan.width = Math.round(w * o); yan.height = Math.round(h * o); }
    const e = w / 64, X = (x: number) => w / 2 + x * e, Y = (y: number) => h / 2 - y * e, r = R > 0 ? Math.max(R, rs * 1.0005) : 0; x2.setTransform(o, 0, 0, o, 0, 0); x2.clearRect(0, 0, w, h);
    const yol = (t: number, s: number) => { const y = izle(Math.max(t, 1e-5), rs, r, KAMERA, true), n = y.noktalar!; x2.beginPath(); n.forEach(([q, f], j) => (j ? x2.lineTo(X(-q * Math.cos(f)), Y(s * q * Math.sin(f))) : x2.moveTo(X(-q), Y(0)))); if (y.son === 'kacti') { const [q, f] = n[n.length - 1]; x2.lineTo(X(-q * Math.cos(f) - 90 * Math.cos(y.phi)), Y(s * (q * Math.sin(f) + 90 * Math.sin(y.phi)))); } x2.stroke(); return y; };
    x2.lineWidth = 1; x2.strokeStyle = 'rgba(150,185,255,0.3)'; for (let j = 1; j < 8; j++) for (const s of [1, -1]) yol(j * 3 * D, s);
    if (r > 0) { x2.fillStyle = '#ffe6c0'; x2.beginPath(); x2.arc(X(0), Y(0), Math.max(2.5, e * r), 0, 7); x2.fill(); } else { x2.fillStyle = '#000'; x2.strokeStyle = '#f0bd6a'; x2.beginPath(); x2.arc(X(0), Y(0), Math.max(2.5, e * rs), 0, 7); x2.fill(); x2.stroke(); x2.setLineDash([2, 3]); x2.beginPath(); x2.arc(X(0), Y(0), e * rs * 1.5, 0, 7); x2.stroke(); x2.setLineDash([]); }
    if (fare) { x2.setLineDash([5, 5]); x2.strokeStyle = 'rgba(255,255,255,0.55)'; x2.beginPath(); x2.moveTo(X(-KAMERA), Y(0)); x2.lineTo(X(-KAMERA + 90 * Math.cos(th)), Y(90 * Math.sin(th))); x2.stroke(); x2.setLineDash([]); x2.lineWidth = 2.2; x2.strokeStyle = '#ffd27a'; const y = yol(th, 1); const b = (Math.PI - y.phi) / D, b2 = ((((b + 180) % 360) + 360) % 360) - 180; yanY.innerHTML = y.son === 'kacti' ? `Baktığın yer kütleden <b>${sayi(th / D)}°</b> uzakta, ışık ise <b>${sayi(Math.abs(b2))}°</b> uzaktan${b2 < 0 ? ', kütlenin <b>öbür yanından</b>' : ''} geliyor.${Math.abs(b) > 180 ? ' Gelmeden önce kütlenin çevresinde tur atmış.' : ''}` : y.son === 'kure' ? `Bu ışık kürenin <b>${y.phi > Math.PI / 2 ? 'arka' : 'ön'}</b> yüzünden çıkmış.` : 'Buradan ışık gelmiyor: geriye izleyince ufka düşüyor.'; }
    x2.fillStyle = '#fff'; x2.beginPath(); x2.arc(X(-KAMERA), Y(0), 3.2, 0, 7); x2.fill();
  }

  // ——— Etkileşim
  const yerel = (e: PointerEvent | WheelEvent): [number, number] => { const b = tuval.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const tutulan = (d: V) => { let i = -1, eu = Math.max(2.2 * D, kenar * 1.25); M().forEach((q, j) => { const c = ac(d, q); if (c < eu) { eu = c; i = j; } }); return i; };
  let fark: [number, number] = [0, 0];
  const ilk = () => { if (!dokundu) { dokundu = true; ipucu.classList.add('git'); } };
  tuval.addEventListener('pointerdown', (e) => { const q = yerel(e), d = isin(...q); tuval.setPointerCapture(e.pointerId); tuval.focus({ preventScroll: true }); son = q; const i = tutulan(d); tut = i < 0 ? 9 : i; if (i >= 0) { const k = aciya(d); fark = [konum[i][0] - k[0], konum[i][1] - k[1]]; ilk(); } tuval.style.cursor = 'grabbing'; });
  tuval.addEventListener('pointermove', (e) => { const q = yerel(e); if (tut === 9) { const c = (2 * YARIM) / H / D; bak = [Math.max(-24, Math.min(24, bak[0] - (q[0] - son[0]) * c)), Math.max(-12, Math.min(12, bak[1] + (q[1] - son[1]) * c))]; } fare = isin(...q); if (tut >= 0 && tut < 9) { const k = aciya(fare); konum[tut] = [Math.max(-50, Math.min(50, k[0] + fark[0])), Math.max(-30, Math.min(30, k[1] + fark[1]))]; } son = q; if (tut < 0) tuval.style.cursor = tutulan(fare) >= 0 ? 'grab' : 'default'; else { ciz = true; yaz(); } });
  const birak = () => { tut = -1; tuval.style.cursor = 'default'; }; tuval.addEventListener('pointerup', birak); tuval.addEventListener('pointercancel', birak); tuval.addEventListener('pointerleave', () => { if (tut < 0) fare = null; });
  const kutleVer = (y: number) => { y = Math.max(G0, Math.min(G1, y)); if (delik || cokus >= 0) y = Math.max(m, y); m = y; kay.value = String(yer(m)); if (!delik && cokus < 0 && kutleden(m) >= COKME_RS) { cokus = 0; if (!animAcik()) { cokus = -1; delik = true; R = 0; } } kok.toggleAttribute('data-delik', delik || cokus >= 0); hesapla = true; };
  tuval.addEventListener('wheel', (e) => { e.preventDefault(); ilk(); kutleVer(m * Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0016))); }, { passive: false });
  kay.addEventListener('input', () => { ilk(); kutleVer(kutle(+kay.value)); });
  tuval.addEventListener('keydown', (e) => { const a2 = ({ ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] } as Record<string, number[]>)[e.key]; if (a2) { e.preventDefault(); ilk(); konum[0] = [konum[0][0] + a2[0], konum[0][1] + a2[1]]; ciz = true; yaz(); } else if (e.key === '+' || e.key === '=') kutleVer(m * 1.1); else if (e.key === '-') kutleVer(m / 1.1); });
  const dugme = (s: string, f: (b: HTMLButtonElement) => void) => { const b = $<HTMLButtonElement>(s); b.addEventListener('click', () => f(b)); };
  dugme('[data-izgara]', (b) => { izgaraH = izgaraH ? 0 : 1; b.setAttribute('aria-pressed', String(!!izgaraH)); if (!animAcik()) izgara = izgaraH; ciz = true; });
  const ikinci = $<HTMLButtonElement>('[data-ikinci]');
  dugme('[data-ikinci]', (b) => { if (konum.length > 1) konum.length = 1; else konum.push([konum[0][0] + (konum[0][0] > 0 ? -9 : 9), konum[0][1] - 2]); const v = konum.length > 1; b.textContent = v ? 'İkinci kütleyi kaldır' : 'İkinci kütle'; b.setAttribute('aria-pressed', String(v)); kok.toggleAttribute('data-iki', v); ciz = true; sonYol = ''; yaz(); });
  dugme('[data-bastan]', () => { delik = false; cokus = -1; R = 1; m = 0.12; konum = [[1.5, 0.5]]; bak = [0, 0]; kok.removeAttribute('data-iki'); ikinci.textContent = 'İkinci kütle'; ikinci.setAttribute('aria-pressed', 'false'); kutleVer(0.12); });
  const defter = $('[data-defter]');
  const ac2 = (v: boolean) => { kok.toggleAttribute('data-defter-acik', v); defter.inert = !v; $('[data-defter-ac]').setAttribute('aria-expanded', String(v)); if (v) $('[data-defter-kapat]').focus(); }; ac2(false);
  dugme('[data-defter-ac]', () => ac2(!kok.hasAttribute('data-defter-acik'))); dugme('[data-defter-kapat]', () => { ac2(false); $('[data-defter-ac]').focus(); }); kok.addEventListener('keydown', (e) => { if (e.key === 'Escape') ac2(false); });

  // ——— Boyut ve kare. Kare uzun sürerse çözünürlük iner
  let olcek = 1, top = 0, say = 0;
  function boyut() { W = tuval.clientWidth || 1; H = tuval.clientHeight || 1; const o = Math.min(devicePixelRatio || 1, 1.75) * olcek; tuval.width = Math.round(W * o); tuval.height = Math.round(H * o); ciz = true; sonYol = ''; yaz(); }
  const go = new ResizeObserver(boyut); go.observe(tuval);
  function kare(dt: number) {
    const doner = R > 0 && animAcik(); T += dt;
    if (cokus >= 0) { cokus += dt / 1.8; R = 1 + (rs - 1) * Math.min(1, cokus) ** 2; hesapla = true; if (cokus >= 1) { cokus = -1; R = 0; delik = true; } }
    if (hesapla) guncelle(); if (Math.abs(izgara - izgaraH) > 0.004) { izgara += (izgaraH - izgara) * Math.min(1, dt * 7); ciz = true; } else izgara = izgaraH;
    if (dt > 0 && dt < 0.2 && doner) { top += dt; if (++say === 40) { if (top / 40 > 0.03 && olcek > 0.5) { olcek *= 0.8; boyut(); } top = say = 0; } }
    if (ciz || doner) { gl!.viewport(0, 0, tuval.width, tuval.height); gl!.uniform2f(u.uRes, tuval.width, tuval.height); gl!.uniform1f(u.uTan, Math.tan(YARIM)); gl!.uniform1f(u.uT, T % 1000); gl!.uniform1f(u.uK, kenar); gl!.uniform1f(u.uRs, rs); gl!.uniform1f(u.uR, R > 0 ? Math.max(R, rs * 1.0005) : 0); gl!.uniform1f(u.uIzgara, izgara); gl!.uniform1f(u.uSolgun, 1); gl!.uniformMatrix3fv(u.uKam, false, eksen()); const L = M(); gl!.uniform3fv(u.uM, [...L[0], ...(L[1] ?? L[0])]); gl!.uniform1i(u.uSay, L.length); gl!.drawArrays(gl!.TRIANGLES, 0, 3); ciz = false; }
    yandan();
  }
  document.documentElement.toggleAttribute('data-yuzey', true);
  kay.value = String(yer(m)); boyut(); kare(0);
  // Azaltılmış harekette de etkileşim çizilsin: döngü hep açık, dönen bir şey yoksa kare çizilmez
  const dongu = donguKur({ eleman: tuval, adim: (dt) => kare(dt), otomatik: true });
  ayarDegisince(() => { ciz = true; dongu.baslat(); });
  ayrilirkenYap(() => { go.disconnect(); document.documentElement.removeAttribute('data-yuzey'); gl.getExtension('WEBGL_lose_context')?.loseContext(); });
  return true;
}
