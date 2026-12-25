// YARIKLAR, sahne (v0.29.0). Sahnedeki 1 birim 1 µm. Hesap dalga.ts'te: alan bir kez bulunur, ekran kartı yalnız zamanı ilerletir.
import { sahneKur, THREE } from '../sahne3b';
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { kis } from '../tezgah/ortak';
import { ayrilirkenYap } from '../sayfa';
import { cam, camKenari, celik, pirinc } from './gorunum';
import { BEYAZ, renk } from './optik';
import { adEtiketi, ayak, css, kadraj, kutu, lamba, ortam, yokEt } from './parcalar';
import { DY, NG, birikimli, ekran, fotonYeri, merkezler, perde, uzak, yer, zincir, type Mercek, type Yarik } from './dalga';
import { YARIK_KURULUM } from './dalgaKurulum';

const OLCEK = 0.25, X = 14, X0 = -7, YM = 8, MASA = -4, O = NG / 2, YH = YM / DY, NX = 336, kes = (x: number, b: number) => x.toFixed(b).replace('.', ',').replace('-', '−');
/** Mercek perdeden 4 µm sonra; ekran tam odağında */
const MERCEK: Mercek = { x: 4, f: X - 4, h: 6.6 };
const UCLU = [640, 540, 460];

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const S = sahneKur($('[data-sahne]'), { kamera: { konum: [-1, -7, 5], hedef: [0.8, 0, 0] }, yakinlik: [2, 16] }), G = new THREE.Group(); G.scale.setScalar(OLCEK); G.position.x = -0.9; S.sahne.add(G);
  const birak = ortam(S, G, 33, 21, MASA, 3.5, 0);
  let kr = YARIK_KURULUM.find((k) => k.id === kok.dataset.yarik)!; const D = { ...kr.p }; let P = 0;
  const y = (): Yarik => ({ N: D.N, d: D.d, a: Math.min(D.a, D.N > 1 ? D.d - 0.1 : 99) }), beyaz = () => D.isik === 'beyaz', mr = () => (D.mercek ? MERCEK : undefined);

  // ---------- Dalga yüzeyi: karmaşık alan dokuda, zaman ekran kartında ----------
  const doku = () => { const t = new THREE.DataTexture(new Uint16Array(NX * 2 * YH * 4), NX, 2 * YH, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; return t; }, t1 = doku(), t2 = doku();
  const dm = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { a: { value: t1 }, b: { value: t2 }, w: { value: new THREE.Vector3() }, c1: { value: new THREE.Vector3() }, c2: { value: new THREE.Vector3() }, c3: { value: new THREE.Vector3() }, op: { value: 1 }, dx: { value: new THREE.Vector2(1 / NX, 1 / (2 * YH)) } },
    vertexShader: `uniform sampler2D a, b; uniform vec3 w; varying vec2 u; vec3 al(vec2 q){ vec4 p = texture2D(a, q); vec2 r = texture2D(b, q).xy; return vec3(p.x*cos(w.x)+p.y*sin(w.x), p.z*cos(w.y)+p.w*sin(w.y), r.x*cos(w.z)+r.y*sin(w.z)); }
      void main(){ u = uv; vec3 v = al(uv); gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0.55 * tanh(dot(v, vec3(1.))), 1.); }`,
    fragmentShader: `uniform sampler2D a, b; uniform vec3 w, c1, c2, c3; uniform float op; uniform vec2 dx; varying vec2 u; vec3 al(vec2 q){ vec4 p = texture2D(a, q); vec2 r = texture2D(b, q).xy; return vec3(p.x*cos(w.x)+p.y*sin(w.x), p.z*cos(w.y)+p.w*sin(w.y), r.x*cos(w.z)+r.y*sin(w.z)); }
      void main(){ vec3 v = tanh(al(u)); vec3 p = max(v, 0.); vec3 r = c1*p.x + c2*p.y + c3*p.z; float t = dot(v, vec3(1.)), e = dot(tanh(al(u + vec2(dx.x, 0.))), vec3(1.)) - t, f = dot(tanh(al(u + vec2(0., dx.y))), vec3(1.)) - t;
        float par = pow(max(0., 1. - 3.2 * length(vec2(e + .05, f - .05))), 6.) * smoothstep(.45, 1., t); vec3 dip = vec3(.012, .022, .05) + .03 * (c1 + c2 + c3) * max(0., 1. + t); vec3 s = dip + r * 1.05 + vec3(1.) * par * .4; float k = smoothstep(0., .04, u.x) * smoothstep(0., .05, u.y) * smoothstep(1., .95, u.y);
        gl_FragColor = vec4(s, op * k * (.5 + .5 * smoothstep(.02, .5, abs(t)))); }` });
  const geo = new THREE.PlaneGeometry(X - X0, 2 * YM, 230, 160); geo.translate((X + X0) / 2, 0, 0); const dalga = new THREE.Mesh(geo, dm); dalga.renderOrder = 2; dalga.frustumCulled = false; G.add(dalga);
  /** Yarık öncesi düzlem dalga, sonrası açısal tayf. `yalniz`: hangi yarıktan geçtiği belliyken o anki yarık */
  function alanKur(yalniz = -1) {
    const nm = beyaz() ? UCLU : [D.nm], q = y(), e = Math.max(1.6, ((q.N - 1) * q.d + q.a) / 2 + 0.7), d1 = t1.image.data as unknown as Uint16Array, d2 = t2.image.data as unknown as Uint16Array, H = THREE.DataUtils.toHalfFloat; d1.fill(0); d2.fill(0); let bk = 0;
    const cols = nm.map((l) => ({ p: zincir(perde(q, yalniz), l, mr()), k: (2 * Math.PI) / (l / 1000) })); { const { re, im } = cols[0].p(D.mercek ? 9 : 5); for (let i = O - YH; i < O + YH; i++) bk = Math.max(bk, Math.hypot(re[i], im[i])); } const gu = (1.25 / Math.max(bk, 0.05)) / Math.sqrt(nm.length), gi = 0.95 / Math.sqrt(nm.length);
    cols.forEach(({ p, k }, m) => { const hd = m < 2 ? d1 : d2, kay = m === 1 ? 2 : 0; for (let i = 0; i < NX; i++) { const x = X0 + ((X - X0) * (i + 0.5)) / NX, u = x > 0.15 ? p(x) : null; for (let j = 0; j < 2 * YH; j++) { const o = (j * NX + i) * 4 + kay; let a: number, b: number; if (u) { a = u.re[O - YH + j] * gu; b = u.im[O - YH + j] * gu; } else { const s = gi / (1 + Math.exp((Math.abs(yer(O - YH + j)) - e) * 5)); a = Math.cos(k * x) * s; b = Math.sin(k * x) * s; } hd[o] = H(a); hd[o + 1] = H(b); } } });
    t1.needsUpdate = t2.needsUpdate = true; [dm.uniforms.c1, dm.uniforms.c2, dm.uniforms.c3].forEach((c, m) => (c.value as THREE.Vector3).set(...(nm[m] ? (renk(nm[m]).map((v) => 0.08 + 0.92 * v) as [number, number, number]) : ([0, 0, 0] as [number, number, number]))));
  }

  // ---------- Düzenek ----------
  let duzenek = new THREE.Group(); G.add(duzenek);
  const tv = document.createElement('canvas'); tv.width = 1024; tv.height = 256; const tc = tv.getContext('2d')!, tt = new THREE.CanvasTexture(tv); tt.colorSpace = THREE.SRGBColorSpace;
  function duzenekKur() {
    yokEt(duzenek); duzenek = new THREE.Group(); G.add(duzenek); const q = y(), yari = ((q.N - 1) * q.d + q.a) / 2, r = Math.max(2.1, yari + 0.7), l = lamba(r); l.position.x = X0 - 0.1; duzenek.add(l, ayak(-r, MASA, X0 - 1.5));
    // Perde: yarıkların arası dolu, çevresi pirinç
    const W = Math.max(4.4, yari + 2), H = 2.4, koyu = () => { const m = celik(); m.color.set('#171c2a'); return m; }; let b = -W; for (const m of [...merkezler(q), Infinity]) { const s = m === Infinity ? W : m - q.a / 2; if (s > b) duzenek.add(kutu(0.14, s - b, 2 * H, 0, (s + b) / 2, 0, koyu())); b = m + q.a / 2; }
    for (const [w, h, py, pz] of [[2 * W + 0.7, 0.35, 0, H + 0.1], [2 * W + 0.7, 0.35, 0, -H - 0.1], [0.35, 2 * H, W + 0.17, 0], [0.35, 2 * H, -W - 0.17, 0]]) duzenek.add(kutu(0.4, w, h, 0, py, pz, pirinc())); duzenek.add(ayak(-H - 0.27, MASA));
    if (D.mercek) { const s = new THREE.Shape(), n = 40, R = 26, b = (u: number) => Math.sqrt(R * R - u * u) - Math.sqrt(R * R - 49) + 0.12; for (let i = 0; i <= n; i++) { const u = -7 + (14 * i) / n; if (i) s.lineTo(b(u), u); else s.moveTo(b(u), u); } for (let i = n; i >= 0; i--) { const u = -7 + (14 * i) / n; s.lineTo(-b(u), u); } const g = new THREE.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: false }); g.translate(MERCEK.x, 0, -1.7); const c1 = new THREE.Mesh(g, cam(undefined, 0.1)), c2 = new THREE.Mesh(g, camKenari()); c1.renderOrder = 4; c2.renderOrder = 5; duzenek.add(c1, c2, kutu(1.5, 14.6, 0.3, MERCEK.x, 0, -1.9, pirinc()), ayak(-2.05, MASA, MERCEK.x, -5), ayak(-2.05, MASA, MERCEK.x, 5), adEtiketi('Mercek', '', MERCEK.x, -YM - 0.6, MASA)); }
    // Ekran
    const e = new THREE.Mesh(new THREE.PlaneGeometry(2 * YM, 5), new THREE.MeshBasicMaterial({ map: tt, side: THREE.DoubleSide })); e.rotation.set(Math.PI / 2, -Math.PI / 2, 0, 'YXZ'); e.rotation.set(0, 0, 0); { const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)); e.quaternion.setFromRotationMatrix(m); } e.position.set(X + 0.02, 0, 0.3); duzenek.add(e);
    for (const [w, h, py, pz] of [[2 * YM + 0.6, 0.3, 0, 2.95], [2 * YM + 0.6, 0.3, 0, -2.35], [0.3, 5, YM + 0.15, 0.3], [0.3, 5, -YM - 0.15, 0.3]]) duzenek.add(kutu(0.35, w, h, X + 0.12, py, pz, pirinc())); duzenek.add(ayak(-2.5, MASA, X + 0.1, -5), ayak(-2.5, MASA, X + 0.1, 5));
    duzenek.add(adEtiketi(beyaz() ? 'Beyaz ışık' : 'Lazer', beyaz() ? '' : `${D.nm} nm`, X0 - 1.5, -2, MASA), adEtiketi(q.N === 1 ? 'Tek yarık' : q.N === 2 ? 'Çift yarık' : `${q.N} yarık`, q.N > 1 ? `ara ${kes(q.d, 1)} · en ${kes(q.a, 1)} µm` : `en ${kes(q.a, 1)} µm`, 0, -W - 1.4, MASA), adEtiketi('Ekran', `${X} µm uzakta`, X, -YM - 0.6, MASA));
  }

  // ---------- Ekrandaki desen ve fotonlar ----------
  let I: Float64Array = new Float64Array(NG), tepe = 1, bir: Float64Array = new Float64Array(1), sayac = 0, birak_ = 0, geri = 0; const his = new Uint32Array(128);
  function desen() {
    const q = y(), l = beyaz() ? BEYAZ : [D.nm]; I = new Float64Array(NG); const kan = [new Float64Array(2 * YH), new Float64Array(2 * YH), new Float64Array(2 * YH)], denge = beyaz() ? [0, 1, 2].map((k) => 1 / BEYAZ.reduce((a, nm) => a + renk(nm)[k], 0)) : [1, 1, 1];
    for (const nm of l) { const s = ekran(q, nm, X, D.belli, mr()), r = renk(nm).map((v) => (beyaz() ? v : 0.05 + 0.95 * v)); for (let i = 0; i < NG; i++) I[i] += s[i] / l.length; for (let j = 0; j < 2 * YH; j++) for (let k = 0; k < 3; k++) kan[k][j] += s[O - YH + j] * r[k] * denge[k]; }
    tepe = 0; for (let i = O - YH; i < O + YH; i++) tepe = Math.max(tepe, I[i]); const kt = Math.max(...kan.map((k) => Math.max(...k))) || 1; bir = birikimli(I, O - YH, O + YH);
    tc.globalCompositeOperation = 'source-over'; tc.fillStyle = '#05070d'; tc.fillRect(0, 0, 1024, 256);
    if (!D.foton) { const g = tc.createImageData(1024, 1); for (let x = 0; x < 1024; x++) { const j = kis((x / 1024) * 2 * YH - 0.5, 0, 2 * YH - 1.001), a = Math.floor(j), f = j - a; for (let k = 0; k < 3; k++) g.data[x * 4 + k] = 8 + 247 * Math.min(1, ((kan[k][a] * (1 - f) + kan[k][a + 1] * f) / kt) ** 0.8); g.data[x * 4 + 3] = 255; } for (let r = 0; r < 256; r++) tc.putImageData(g, 0, r); } // 0,8: ekran gamması payı, yalnız görünüş
    tt.needsUpdate = true; sayac = 0; birak_ = 0; his.fill(0);
  }
  function foton(dt: number) {
    if (!D.foton) return; birak_ += dt * D.hiz; const n = Math.min(400, Math.floor(birak_)); if (!n) return; birak_ -= n; tc.globalCompositeOperation = 'lighter'; const nm = beyaz() ? BEYAZ : [D.nm];
    for (let i = 0; i < n; i++) { const p = fotonYeri(bir, Math.random(), O - YH), px = ((p + YM) / (2 * YM)) * 1024, pz = Math.random() * 256; tc.fillStyle = css(nm[Math.floor(Math.random() * nm.length)], 0.95); tc.beginPath(); tc.arc(px, pz, sayac < 3000 ? 2 : 1.3, 0, 7); tc.fill(); his[Math.min(127, Math.floor(((p + YM) / (2 * YM)) * 128))]++; sayac++; } tt.needsUpdate = true;
  }

  // ---------- Göstergeler ----------
  const g1 = $<HTMLCanvasElement>('[data-siddet]'), c1 = g1.getContext('2d')!, g2 = $<HTMLCanvasElement>('[data-ok]'), c2 = g2.getContext('2d')!; let B0 = 0, B1 = 1;
  function siddet() {
    const [w, h] = tuvalHazirla(g1, c1), r = renkler(); if (!w) return; const Lx = 12, Rx = w - 10, X_ = (v: number) => Lx + ((v + YM) / (2 * YM)) * (Rx - Lx), Y_ = (v: number) => h - 24 - v * (h - 40), q = y(), nm = beyaz() ? 550 : D.nm; B0 = Lx; B1 = Rx; c1.font = YAZI_HUD; c1.fillStyle = r.soluk; c1.strokeStyle = r.cizgi; c1.lineWidth = 1; c1.textAlign = 'center';
    for (const v of [-8, -4, 0, 4, 8]) { c1.beginPath(); c1.moveTo(X_(v), 10); c1.lineTo(X_(v), h - 24); c1.stroke(); c1.textAlign = v === -8 ? 'left' : v === 8 ? 'right' : 'center'; c1.fillText(v === 8 ? '8 µm' : String(v).replace('-', '−'), X_(v), h - 8); }
    if (D.foton && sayac) { const m = Math.max(...his); c1.fillStyle = css(nm, 0.45); for (let i = 0; i < 128; i++) { const a = X_(-YM + (i * 2 * YM) / 128), b = X_(-YM + ((i + 1) * 2 * YM) / 128); c1.fillRect(a, Y_(his[i] / m), b - a, h - 24 - Y_(his[i] / m)); } }
    if (!beyaz()) { let m = 0; const f = Array.from({ length: 321 }, (_, i) => { const v = -YM + i * 0.05, s = v / Math.hypot(v, D.mercek ? MERCEK.f : X), u = uzak(q, nm, s, D.belli) * (1 - s * s) ** 1.5; m = Math.max(m, u); return [v, u]; }); c1.strokeStyle = '#c9d3ea'; c1.setLineDash([4, 4]); c1.lineWidth = 1.2; c1.beginPath(); f.forEach(([v, u], i) => (i ? c1.lineTo(X_(v), Y_(u / m)) : c1.moveTo(X_(v), Y_(u / m)))); c1.stroke(); c1.setLineDash([]); }
    c1.strokeStyle = beyaz() ? '#fff' : css(nm); c1.lineWidth = 2; c1.beginPath(); for (let i = 0; i < 2 * YH; i++) { const v = yer(O - YH + i); i ? c1.lineTo(X_(v), Y_(I[O - YH + i] / tepe)) : c1.moveTo(X_(v), Y_(I[O - YH + i] / tepe)); } c1.stroke();
    const pi = O + Math.round(P / DY); c1.strokeStyle = '#5ee0ff'; c1.lineWidth = 1; c1.beginPath(); c1.moveTo(X_(P), 10); c1.lineTo(X_(P), h - 24); c1.stroke(); c1.fillStyle = '#fff'; c1.beginPath(); c1.arc(X_(P), Y_(I[pi] / tepe), 4.5, 0, 7); c1.fill();
  }
  /** Seçilen noktaya her yarıktan gelen dalga bir ok; oklar uç uca */
  function oklar() {
    const [w, h] = tuvalHazirla(g2, c2), r = renkler(); if (!w) return; const q = y(), nm = beyaz() ? 550 : D.nm, i = O + Math.round(P / DY), v = q.N > 1 ? merkezler(q).map((_, k) => { const { re, im } = zincir(perde(q, k), nm, mr())(X); return [re[i], im[i]]; }) : (() => { const n = 12, o: number[][] = []; for (let k = 0; k < n; k++) { const m = -q.a / 2 + ((k + 0.5) * q.a) / n, R = X, f = (2 * Math.PI * yol(m)) / (nm / 1000); o.push([Math.cos(f) / Math.sqrt(R), Math.sin(f) / Math.sqrt(R)]); } return o; })();
    const f0 = Math.atan2(v[0][1], v[0][0]), dn = v.map(([a, b]) => [a * Math.cos(f0) + b * Math.sin(f0), b * Math.cos(f0) - a * Math.sin(f0)]), L = v.reduce((t, a) => t + Math.hypot(a[0], a[1]), 0) || 1, s = Math.min((w - 40) / L, (h - 34) / (0.72 * L)), pt = [[0, 0]]; for (const a of dn) pt.push([pt[pt.length - 1][0] + a[0], pt[pt.length - 1][1] + a[1]]); const xs = pt.map((p) => p[0]), ys = pt.map((p) => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2, X_ = (a: number) => w / 2 + (a - mx) * s, Y_ = (a: number) => h / 2 - 6 - (a - my) * s;
    const ok = (a: number[], b: number[], c: string, k: number) => { const x0 = X_(a[0]), y0 = Y_(a[1]), x1 = X_(b[0]), y1 = Y_(b[1]), l = Math.hypot(x1 - x0, y1 - y0), t = Math.atan2(y1 - y0, x1 - x0), u = Math.min(9, l * 0.35); c2.strokeStyle = c2.fillStyle = c; c2.lineWidth = k; c2.beginPath(); c2.moveTo(x0, y0); c2.lineTo(x1 - u * 0.8 * Math.cos(t), y1 - u * 0.8 * Math.sin(t)); c2.stroke(); c2.beginPath(); c2.moveTo(x1, y1); c2.lineTo(x1 - u * Math.cos(t - 0.4), y1 - u * Math.sin(t - 0.4)); c2.lineTo(x1 - u * Math.cos(t + 0.4), y1 - u * Math.sin(t + 0.4)); c2.fill(); };
    const R = [SARI, '#5ee0ff', '#b79bff', '#6bd98c', '#ff9d7a', '#ff7ab8', '#9fd0ff', '#e9e2c0']; dn.forEach((_, k) => ok(pt[k], pt[k + 1], q.N > 1 ? R[k % 8] : css(nm), 2.4)); if (!D.belli) { c2.setLineDash([5, 4]); ok(pt[0], pt[pt.length - 1], '#ffffff', 1.6); c2.setLineDash([]); }
    c2.font = YAZI_HUD; c2.fillStyle = r.soluk; c2.textAlign = 'center'; const m = merkezler(q), dl = q.N > 1 ? yol(m[0]) - yol(m[1]) : yol(-q.a / 2) - yol(q.a / 2); c2.fillText(`${q.N > 1 ? 'komşu yarıkların' : 'iki kenarın'} yol farkı ${kes(dl / (nm / 1000), 2)} λ`, w / 2, h - 6);
  }
  const SARI = '#ffd45e';
  /** Perdedeki m noktasından seçilen noktaya optik yol (sabit bir farkla); mercekle: yön farkı */
  const yol = (m: number) => (D.mercek ? (-m * P) / Math.hypot(P, MERCEK.f) : Math.hypot(X, P - m));
  function cumle() {
    const q = y(), nm = beyaz() ? 550 : D.nm; let t = '';
    if (D.foton) t = D.belli ? 'Her foton tek yarıktan geçiyor ve bunu biliyoruz. Saçak hiç oluşmuyor.' : `Her nokta tek bir foton. Nereye düşeceği rastgele, ama ${sayac < 300 ? 'biraz bekle, desen çıkacak' : 'hepsi birlikte aynı deseni çiziyor'}.`;
    else if (D.belli) t = 'Işığın hangi yarıktan geçtiği belli. İki yarığın şiddeti ayrı ayrı toplanıyor, saçaklar yok.';
    else if (q.N === 1) { const s = nm / 1000 / q.a; t = s < 1 ? `Yarık daraldıkça ışık daha çok yayılıyor. Uzak ekranda ilk karanlık ${kes((Math.asin(s) * 180) / Math.PI, 1)}° yönünde.` : 'Yarık dalga boyundan dar: ışık her yöne yayılıyor, karanlık bir yön yok.'; }
    else { const s = nm / 1000 / q.d; t = s < 1 ? `İki yoldan gelen dalgalar tepe tepeye gelirse parlak, tepe çukura gelirse karanlık. ${beyaz() ? 'Her rengin' : 'İlk yan'} parlak çizgi${beyaz() ? 'si ayrı yerde' : `nin yönü ${kes((Math.asin(s) * 180) / Math.PI, 1)}°`}.` : 'Aralık dalga boyundan küçük: yanlarda parlak çizgi oluşamıyor.'; if (q.N > 3 && s < 1) t += D.mercek ? ' Yarık arttıkça çizgiler inceliyor.' : ' Ekran bu kadar yakınken çizgiler karışıyor; mercek koyunca ayrılıyorlar.'; }
    const e = $('[data-cumle]'); if (e.textContent !== t) e.textContent = t; $('[data-sayac]').textContent = D.foton ? `${sayac.toLocaleString('tr')} foton` : '10.000 kat büyük';
  }

  // ---------- Ayarlar ----------
  const yaz = () => { const q = y(), v: Record<string, string> = { N: String(D.N), d: `${kes(D.d, 2)} µm`, a: `${kes(q.a, 2)} µm`, nm: `${D.nm} nm`, hiz: `${D.hiz}/s` }; for (const i of kok.querySelectorAll<HTMLInputElement>('input[data-g]')) { const k = i.dataset.g as 'N' | 'd' | 'a' | 'nm' | 'hiz'; if (document.activeElement !== i) i.value = String(D[k]); $(`[data-o="${k}"]`).textContent = v[k]; } $('[data-satir="d"]').style.display = D.N > 1 ? '' : 'none'; $('[data-satir="nm"]').style.display = beyaz() ? 'none' : ''; $('[data-satir="hiz"]').style.display = D.foton ? '' : 'none'; $<HTMLSelectElement>('[data-isik]').value = D.isik; $<HTMLInputElement>('[data-foton]').checked = D.foton; $<HTMLInputElement>('[data-mercek]').checked = D.mercek; $<HTMLInputElement>('[data-belli]').checked = D.belli; $<HTMLInputElement>('[data-belli]').disabled = D.N < 2; };
  let kare = 0, kirli = true; const iste = (agir = true) => { kirli ||= agir; if (!kare) kare = requestAnimationFrame(() => { kare = 0; if (kirli) { kirli = false; if (D.N < 2) D.belli = false; acik = D.belli ? 0 : -1; alanKur(acik); desen(); duzenekKur(); } yaz(); siddet(); oklar(); cumle(); S.iste(); }); };
  const serit = () => kok.querySelectorAll<HTMLElement>('[data-kur]').forEach((b) => b.setAttribute('aria-pressed', String(!degisti && b.dataset.kur === kr.id)));
  const BAK: Record<string, [number, number, number]> = { egik: [-0.42, -0.95, 0.72], ust: [0, -0.02, 1], arka: [-1, -0.05, 1.05] }; let bak = 'egik'; const kad = (s?: number) => kadraj(S, BAK[bak], [bak === 'arka' ? 1.3 : -0.25, 0, bak === 'ust' ? 0 : -0.35], bak === 'arka' ? 3 : 4.5, bak === 'ust' ? 2.6 : 2.2, s);
  let degisti = false, t = 0, acik = -1, tut = false, akis = true;
  const dongu = donguKur({ eleman: $('[data-sahne]'), adim: (dt) => { if (!animAcik()) return; if (akis) { t += dt; const v = 0.55; (dm.uniforms.w.value as THREE.Vector3).set(...((beyaz() ? UCLU : [D.nm, 1, 1]).map((l) => (2 * Math.PI * v * t) / (l / 1000)) as [number, number, number])); }
    if (D.belli && t - geri > 1.6) { geri = t; acik = (acik + 1) % D.N; alanKur(acik); } if (D.foton) { foton(dt); siddet(); cumle(); } S.iste(); } });
  kok.addEventListener('input', (o) => { const e = o.target as HTMLInputElement, k = e.dataset.g as 'N' | 'd' | 'a' | 'nm' | 'hiz' | undefined; if (k) { D[k] = Number(e.value); if (k !== 'hiz') { degisti = true; serit(); } return iste(k !== 'hiz'); } if (e.hasAttribute('data-isik')) D.isik = e.value as 'tek' | 'beyaz'; else if (e.hasAttribute('data-mercek')) D.mercek = e.checked; else if (e.hasAttribute('data-foton')) D.foton = e.checked; else if (e.hasAttribute('data-belli')) D.belli = e.checked; else return; degisti = true; serit(); iste(); });
  kok.addEventListener('click', (o) => { const b = (o.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; if (b.dataset.kur) { kr = YARIK_KURULUM.find((k) => k.id === b.dataset.kur)!; Object.assign(D, kr.p); degisti = false; P = 0; serit(); iste(); } else if (b.dataset.bak) { bak = b.dataset.bak; kad(); } else if (b.hasAttribute('data-akis')) { akis = !akis; b.setAttribute('aria-pressed', String(akis)); } else if (b === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); } });
  const tam = $<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled; const tamD = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; setTimeout(() => kad(0.4), 120); }; document.addEventListener('fullscreenchange', tamD);
  const tasi = (o: PointerEvent) => { const r = g1.getBoundingClientRect(); P = kis(-YM + ((o.clientX - r.left - B0) / (B1 - B0)) * 2 * YM, -7.9, 7.9); iste(false); }; g1.addEventListener('pointerdown', (o) => { tut = true; g1.setPointerCapture(o.pointerId); tasi(o); }); g1.addEventListener('pointermove', (o) => { if (tut) tasi(o); }); g1.addEventListener('pointerup', () => (tut = false));
  const boyut = new ResizeObserver(() => iste(false)); boyut.observe(g1); boyut.observe(g2);
  ayrilirkenYap(() => { cancelAnimationFrame(kare); dongu.durdur(); boyut.disconnect(); document.removeEventListener('fullscreenchange', tamD); yokEt(G); t1.dispose(); t2.dispose(); tt.dispose(); birak(); S.yokEt(); });
  serit(); iste(); requestAnimationFrame(() => kad(0.01));
}
