// KOZMİK TAKVİM (v0.104.0). Yerde uzanan on iki ay; her ayın penceresinde evrenin o zamanki hâli canlı duruyor (kozmik-takvim-gorsel.ts).
// Yıl (kamera takvimin üstünde) → ay (gerçek bir ay yaprağı, notlar) → 31 Aralık'ta son gün, son dakika, son saniye (kadran). Yolculuk: olayları tek tek, sırayla anlatır.
// Köşedeki yapraktan her sayfada açılır (Base.astro), kendi sayfası da var. kur() her şeyi kendi kurar, birak() hepsini bırakır.
import * as THREE from 'three';
import { animAcik } from '../ayarlar.js';
import { AY_F, AY_V } from './kozmik-takvim-gorsel';
import { AYLAR, GUN, GUNLER, DK, OLAYLAR, SN, YAS, ayBoyu, gunBasi, olayYasi, simdiYeri, sure, tarih, yasi, yeri, yilMs, yilinGunleri, type Gercek, type Olay } from './kozmik-takvim-hesap';

const ISIK = '#ffcf8f', BENIM = '#8fd8ff', BAS = '"Space Grotesk Variable", system-ui, sans-serif', YAZI = '"Inter Variable", system-ui, sans-serif';
const iki = (n: number) => String(n).padStart(2, '0'), kis = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const SAHNE: [string, string][] = [
  ['Büyük patlama', 'Önce ışık, sonra uzun bir karanlık, sonra ilk yıldızlar.'], ['İlk galaksiler', 'Küçük ve biçimsizler. Birbirlerine karışarak büyüyorlar.'], ['Yıldız fırtınası', 'Yıldız doğumu doruğa çıkıyor. Evren bir daha bu kadar hızlı yıldız yapmayacak.'], ['Galaksiler çarpışıyor', 'Samanyolu, Gaia-Enceladus adında küçük bir galaksiyi içine alıyor.'],
  ['Disk oturuyor', 'Samanyolu sakinleşiyor, diski büyüyor.'], ['Kenardan Samanyolu', 'Diskin ortasında toz birikti. Bugün göğümüzdeki karanlık şerit bu.'], ['Boşluklar açılıyor', 'Galaksiler bir ağın ipliklerinde duruyor. Genişleme bu ay hızlanmaya başlıyor.'], ['Güneş’ten önce', 'Gaz ve toz bulutları. Bizi yapacak atomlar böyle bulutların içinde.'],
  ['Güneş doğuyor', 'Çevresindeki diskte gezegenler toplanıyor. Biri Dünya.'], ['Mikropların Dünyası', 'Denizlerde hayat var, havada oksijen yok. Gök belki turuncuydu.'], ['Hava değişti', 'Mikropların çıkardığı oksijen havada birikti.'], ['Hepimiz bu aydayız', 'Hayvanlar, dinozorlar, insan. Hepsi Aralık’ta.'],
];
const DURAK = ['patlama', 'cmb', 'ilk-yildiz', 'tepe', 'enceladus', 'hizlan', 'gunes', 'yasam', 'oksijen', 'kambriyen', 'goktasi', 'ayrilma', 'sapiens', 'gobekli', 'yazi', 'galileo', 'ligo'];
const PW = 4, PH = 2.75, ARA = 0.42, N_X = 4, UST = 0.255, ALT = 0.03, YAN = 0.03; // ay penceresinin boyu ve içindeki yaprağın payları
interface Kam { x: number; z: number; d: number; e: number; y: number }
interface Not { s: string; m: string }
type Hal = { k: 'yil' } | { k: 'ay'; ay: number } | { k: 'kadran'; kat: 0 | 1 | 2 };

export interface Takvim { birak(): void; /** Bir kat geri; en üstteyse false */ geri(): boolean }
export function kur(kok: HTMLElement): Takvim | null {
  kok.innerHTML = `<canvas class="kt-tuval" aria-hidden="true"></canvas><div class="kt-perde"></div>
<nav class="kt-aylar" aria-label="Aylar"></nav>
<div class="kt-ust"><div class="kt-iz"></div><button type="button" class="kt-simdi">Bugün</button><button type="button" class="kt-yol">Yolculuğa çık</button></div>
<p class="kt-ad" aria-hidden="true"></p>
<div class="kt-izgara" hidden></div>
<div class="kt-kadran" hidden><svg viewBox="-300 -300 600 600" aria-hidden="true"></svg><div class="kt-orta"><b></b><span></span></div><div class="kt-katlar" role="group" aria-label="Yakınlık"></div></div>
<aside class="kt-yaprak" aria-live="polite" hidden></aside>
<section class="kt-anlati" aria-live="polite" hidden><h2></h2><p></p><div><button type="button" data-o aria-label="Önceki">‹</button><button type="button" data-d></button><button type="button" data-s aria-label="Sonraki">›</button><button type="button" data-b>Bitir</button></div></section>
<p class="kt-canli"></p>`;
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!, el = (t: string, m = '', s = '') => { const e = document.createElement(t); if (m) e.textContent = m; if (s) e.className = s; return e; }, dg = (m: string, f: () => void, s = '', ad = '') => { const e = el('button', m, s) as HTMLButtonElement; e.type = 'button'; if (ad) e.setAttribute('aria-label', ad); e.addEventListener('click', f); return e; };
  const tuval = $<HTMLCanvasElement>('.kt-tuval'), izgara = $('.kt-izgara'), yaprak = $('.kt-yaprak'), kadran = $('.kt-kadran'), anlati = $('.kt-anlati'), ad = $('.kt-ad'); let r: THREE.WebGLRenderer; try { r = new THREE.WebGLRenderer({ canvas: tuval, antialias: true }); } catch { kok.textContent = 'Bu tarayıcı üç boyutlu sahneyi açamadı.'; return null; }
  const son = new AbortController(), D = { signal: son.signal }; let olu = false;

  // ---- Notlar (bu tarayıcıda) ----
  const ANAHTAR = 'uzayli:takvim', notlar: Record<string, Not[]> = {}; try { for (const [g, L] of Object.entries(JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}') ?? {})) if (/^\d{4}-\d\d-\d\d$/.test(g) && Array.isArray(L)) { const t = L.filter((n) => typeof n?.m === 'string').map((n) => ({ s: /^\d\d:\d\d$/.test(n.s) ? n.s : '', m: n.m })); if (t.length) notlar[g] = t; } } catch { /* okunamazsa boş başlar */ }
  const sakla = () => { try { localStorage.setItem(ANAHTAR, JSON.stringify(notlar)); } catch { /* saklanamazsa bu sayfalık */ } };

  let s0 = simdiYeri(new Date()), yil = s0.y, hal: Hal = { k: 'yil' }, secili = Math.floor(s0.t / GUN) * GUN, gercek: Gercek[] = [], olaylar: { t: number; o: Olay }[] = [], ustunde = -1, durak = -1, oynuyor = false, bekle = 0, kadranda = 0;
  const iso = (t: number) => { const d = tarih(yil, t); return `${yil}-${iki(d.ay + 1)}-${iki(d.gun)}`; }, gunun = (t: number) => olaylar.filter((i) => i.t >= t && i.t < t + GUN), gunYaz = (t: number) => { const d = tarih(yil, t); return `${d.gun} ${AYLAR[d.ay]}`; };
  function hazirla() { const b = new Date().getFullYear(); gercek = yilinGunleri(yil); olaylar = OLAYLAR.map((o) => ({ o, t: kis(yeri(yil, olayYasi(o, b)), 0, yilMs(yil) - 1) })).sort((p, q) => p.t - q.t); }
  const ofset = (a: number) => (new Date(Date.UTC(yil, a, 1)).getUTCDay() + 6) % 7, satir = (a: number) => Math.ceil((ofset(a) + ayBoyu(yil, a)) / 7);
  /** Günün penceredeki yeri, sol üstten 0–1 */
  const hucre = (a: number, g: number) => { const i = ofset(a) + g - 1; return { u: YAN + ((i % 7) + 0.5) * ((1 - 2 * YAN) / 7), v: UST + (Math.floor(i / 7) + 0.5) * ((1 - UST - ALT) / satir(a)) }; };
  const merkez = (a: number) => ({ x: ((a % N_X) - 1.5) * (PW + ARA), z: (Math.floor(a / N_X) - 1) * (PH + ARA) });

  // ---- Ayların içi: küçük resimler sırayla yenilenir, girilen ayınki büyük ve her karede ----
  const gs = new THREE.Scene(), gk = new THREE.Camera(), rt = (w: number) => { const q = new THREE.WebGLRenderTarget(w, Math.round(w * 0.6875), { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); q.texture.anisotropy = 8; return q; };
  const kucuk = AYLAR.map(() => rt(768)), buyuk = rt(1536); let buyukAy = -1, sira = 0;
  const dunya = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/astronomi/dunya.jpg`, () => { if (olu) return; boya(11); iste(); }); dunya.wrapS = THREE.RepeatWrapping;
  const gm = new THREE.ShaderMaterial({ vertexShader: AY_V, fragmentShader: AY_F, uniforms: { t: { value: 0 }, ay: { value: 0 }, dunya: { value: dunya }, ilkGun: { value: new THREE.Vector2(0.1, 0.7) } }, depthTest: false, depthWrite: false }); gs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gm));
  function boya(a: number, h = kucuk[a]) { const g = hucre(0, 1); gm.uniforms.ilkGun.value.set(g.u, 1 - g.v); gm.uniforms.ay.value = a; r.setRenderTarget(h); r.render(gs, gk); r.setRenderTarget(null); }

  // ---- Takvimin kendisi ----
  const sahne = new THREE.Scene(), kam = new THREE.PerspectiveCamera(36, 1, 0.1, 200), geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), VS = 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'; sahne.background = new THREE.Color(0x020308);
  const pencere = AYLAR.map((_, a) => {
    const m = merkez(a), u = { h: { value: kucuk[a].texture }, parlak: { value: 1 }, kenar: { value: 0.5 } };
    const p = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: `varying vec2 u; uniform sampler2D h; uniform float parlak, kenar; void main(){ vec3 c = texture2D(h, u).rgb * parlak; vec2 k = min(u, 1.0 - u) * vec2(${PW}.0, ${PH}); float d = min(k.x, k.y); c *= mix(0.55, 1.0, smoothstep(0.0, 0.35, d)); c += vec3(0.72, 0.82, 1.0) * (1.0 - smoothstep(0.008, 0.022, d)) * kenar; gl_FragColor = vec4(c, 1.0); }` })); p.scale.set(PW, 1, PH); p.position.set(m.x, 0, m.z); p.userData.ay = a;
    // Pencereden yere sızan ışık: aynı resmin çok bulanık hâli
    const s = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: `varying vec2 u; uniform sampler2D h; uniform float parlak; void main(){ vec2 q = (u - 0.5) * vec2(${PW + 2}.0, ${PH + 2}), e = max(abs(q) - vec2(${PW / 2}.0, ${PH / 2}), 0.0); vec3 c = textureLod(h, clamp(q / vec2(${PW}.0, ${PH}) + 0.5, 0.06, 0.94), 6.0).rgb; gl_FragColor = vec4(c * exp(-length(e) * 4.2) * 0.5 * parlak, 1.0); }`, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(PW + 2, 1, PH + 2); s.position.set(m.x, -0.02, m.z);
    const k = document.createElement('canvas'); k.width = 1280; k.height = 880; const tx = new THREE.CanvasTexture(k); tx.anisotropy = 8; const y = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { h: { value: tx }, g: { value: 1 } }, vertexShader: VS, fragmentShader: 'varying vec2 u; uniform sampler2D h; uniform float g; void main(){ vec4 c = texture2D(h, u); gl_FragColor = vec4(c.rgb, c.a * g); }', transparent: true, depthWrite: false })); y.scale.set(PW, 1, PH); y.position.set(m.x, 0.012, m.z);
    sahne.add(s, p, y); return { p, u, y, k, tx };
  });
  function yaziCiz(a: number) {
    const { k, tx } = pencere[a], c = k.getContext('2d')!, W = k.width, H = k.height; c.clearRect(0, 0, W, H); const g = c.createLinearGradient(0, 0, 0, H * 0.36); g.addColorStop(0, 'rgba(2,3,10,.72)'); g.addColorStop(1, 'rgba(2,3,10,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.shadowColor = 'rgba(0,0,0,.95)'; c.shadowBlur = 16; c.fillStyle = '#fff'; c.font = `700 150px ${BAS}`; c.fillText(AYLAR[a], 46, 150); c.textAlign = 'center';
    for (let i = 1; i <= ayBoyu(yil, a); i++) { const h = hucre(a, i), t = gunBasi(yil, a, i), o = gunun(t).length, n = notlar[iso(t)]; c.font = `${o || n ? 700 : 500} 46px ${YAZI}`; c.fillStyle = n ? BENIM : o ? ISIK : 'rgba(255,255,255,.42)'; c.fillText(String(i), h.u * W, h.v * H + 16); }
    c.textAlign = 'left'; c.shadowBlur = 0; tx.needsUpdate = true;
  }
  // Bugün: takvimin üstünde duran ışık. Yıl boyunca Ocak'tan Aralık'a yürüyor.
  const bugun = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.6).translate(0, 1.3, 0), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u; void main(){ float x = abs(u.x - 0.5) * 2.0; float a = (exp(-x * x * 260.0) + 0.3 * exp(-x * x * 14.0) * (1.0 - x)) * pow(1.0 - u.y, 1.7); gl_FragColor = vec4(vec3(0.5, 0.84, 1.0) * a * 1.5, 1.0); }', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sahne.add(bugun);
  const halka = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.195, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true })); sahne.add(halka);
  const gunYeri = (t: number) => { const d = tarih(yil, t), h = hucre(d.ay, d.gun), m = merkez(d.ay); return { x: m.x + (h.u - 0.5) * PW, z: m.z + (h.v - 0.5) * PH }; };
  function bugunKoy() { s0 = simdiYeri(new Date()); const v = s0.y === yil; bugun.visible = halka.visible = v; if (v) { const p = gunYeri(s0.t); bugun.position.set(p.x, 0, p.z); halka.position.set(p.x, 0.02, p.z); } }

  // ---- Kamera ----
  let W = 1, H = 1; const tan = Math.tan((kam.fov * Math.PI) / 360), YAP = 370;
  const yilKam = (): Kam => { const en = N_X * (PW + ARA) + 1; return { x: 0, z: 0.45, d: Math.max(en / (2 * tan * kam.aspect) * 1.2, 11.6), e: 0.82, y: 0 }; };
  const ayKam = (a: number): Kam => { const m = merkez(a), w = W - YAP - 70, h = H - ustBosluk() - 60, d = Math.max((PH * H) / h, (PW * W) / w / kam.aspect) / (2 * tan), px = (2 * tan * d) / H; return { x: m.x + (YAP / 2) * px, z: m.z - ((ustBosluk() - 60) / 2) * px, d, e: Math.PI / 2 - 0.002, y: 0 }; };
  const durakKam = (t: number): Kam => { const g = gunYeri(t), m = merkez(tarih(yil, t).ay); return { x: g.x * 0.45 + m.x * 0.55, z: g.z * 0.3 + m.z * 0.7 + 0.35, d: 5.4, e: 0.72, y: m.x > 0 ? 0.16 : -0.16 }; };
  const ustBosluk = () => (parseFloat(getComputedStyle(kok).getPropertyValue('--ust')) || 0) + 128;
  let simdi: Kam, hedef: Kam, eski: Kam, o = 1, sureS = 1.4, t = 3, gx = 0, gy = 0;
  function git(k: Kam, s = 1.5) { eski = { ...simdi }; hedef = k; sureS = s; o = animAcik() ? 0 : 1; if (o === 1) { simdi = { ...k }; vardi(); } iste(); }
  function kamKoy() { const s = hal.k === 'yil' ? 1 : durak >= 0 ? 0.5 : 0, e = simdi.e - gy * 0.05 * s, y = simdi.y + (gx * 0.09 + (animAcik() ? Math.sin(t * 0.13) * 0.03 : 0)) * s; kam.position.set(simdi.x + simdi.d * Math.cos(e) * Math.sin(y), simdi.d * Math.sin(e), simdi.z + simdi.d * Math.cos(e) * Math.cos(y)); kam.lookAt(simdi.x, 0, simdi.z); kam.updateMatrixWorld(); }
  const ekran = (x: number, z: number) => { const v = new THREE.Vector3(x, 0, z).project(kam); return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H }; };
  function vardi() { kamKoy(); if (hal.k === 'ay' && durak < 0) izgaraKoy(); }

  // ---- Çizim döngüsü ----
  let raf = 0, onceki = 0; const iste = () => { if (!raf && !olu && !document.hidden) raf = requestAnimationFrame(kare); };
  function kare(z: number) {
    raf = 0; const dt = kis((z - onceki) / 1000, 0, 0.05), canli = animAcik(); onceki = z; if (canli) { t += dt; }
    gx += (gx0 - gx) * (canli ? 0.05 : 0); gy += (gy0 - gy) * (canli ? 0.05 : 0);
    if (o < 1) { o = Math.min(1, o + dt / sureS); const s = o * o * o * (o * (6 * o - 15) + 10); for (const k of ['x', 'z', 'e', 'y'] as const) simdi[k] = eski[k] + (hedef[k] - eski[k]) * s; const tepe = durak >= 0 ? Math.hypot(hedef.x - eski.x, hedef.z - eski.z) * 0.32 : 0; simdi.d = eski.d + (hedef.d - eski.d) * s + tepe * Math.sin(Math.PI * s); if (o === 1) vardi(); }
    const ic = hal.k === 'ay' ? hal.ay : hal.k === 'kadran' ? 11 : -1, yaprakta = hal.k !== 'yil' && durak < 0;
    gm.uniforms.t.value = t; if (ic >= 0) { if (canli || buyukAy !== ic) boya(ic, buyuk); buyukAy = ic; } if (canli && (ic < 0 || o < 1)) boya(sira = (sira + 1) % 12);
    pencere.forEach((p, a) => { p.u.h.value = a === ic ? buyuk.texture : kucuk[a].texture; const h = ic < 0 ? (a === ustunde ? 1.18 : 0.86) : a === ic ? (yaprakta ? 0.5 : 1) : yaprakta ? 0.03 : 0.3, k = canli ? 0.1 : 1; p.u.parlak.value += (h - p.u.parlak.value) * k; p.u.kenar.value += ((a === ustunde && ic < 0 ? 1 : yaprakta ? (a === ic ? 0.25 : 0) : 0.42) - p.u.kenar.value) * k; const g = p.y.material.uniforms.g; g.value += ((a === ic ? (yaprakta ? 0 : 0.25) : ic < 0 ? 1 : yaprakta ? 0 : 0.3) - g.value) * (canli ? 0.14 : 1); });
    bugun.material.opacity = 1; const gor = s0.y === yil && ic < 0; bugun.visible = halka.visible = gor; kamKoy(); if (gor) bugun.lookAt(kam.position.x, 0, kam.position.z); r.render(sahne, kam);
    if (oynuyor && o === 1 && canli && !document.hidden) { bekle -= dt; if (bekle <= 0) duraga(durak + 1); }
    if (canli) iste();
  }

  // ---- Ay yaprağı ----
  function izgaraKoy() {
    if (hal.k !== 'ay') return; const a = hal.ay, m = merkez(a), p = ekran(m.x - PW / 2, m.z - PH / 2), q = ekran(m.x + PW / 2, m.z + PH / 2); Object.assign(izgara.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${q.x - p.x}px`, height: `${q.y - p.y}px` }); izgara.hidden = false;
    const ic = el('div', '', 'kt-gunler'); ic.style.gridTemplateRows = `repeat(${satir(a)}, 1fr)`; ic.style.inset = `${UST * 100}% ${YAN * 100}% ${ALT * 100}%`; const bas = el('div', '', 'kt-hafta'); bas.style.left = bas.style.right = `${YAN * 100}%`; bas.style.top = `${(UST - 0.065) * 100}%`; for (const g of ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']) bas.append(el('span', g));
    for (let i = 1; i <= ayBoyu(yil, a); i++) {
      const z = gunBasi(yil, a, i), L = gunun(z).sort((x, y) => x.o.o - y.o.o), n = notlar[iso(z)], b = dg('', () => sec(z)), d = tarih(yil, z); b.dataset.t = String(z); if (i === 1) b.style.gridColumnStart = String(ofset(a) + 1);
      b.append(el('b', String(i))); if (gercek.some((g) => g.tur === 'tatil' && g.t === z)) b.classList.add('tatil'); if (s0.y === yil && Math.floor(s0.t / GUN) * GUN === z) b.classList.add('bugun');
      if (n) b.append(el('i', n.length > 1 ? `${n[0].m} +${n.length - 1}` : n[0].m, 'benim')); else if (L.length) b.append(el('i', L.length > 9 ? 'İnsanın bütün tarihi' : L.length > 1 ? `${L[0].o.ad} +${L.length - 1}` : L[0].o.ad)); b.setAttribute('aria-pressed', String(z === secili)); b.setAttribute('aria-label', `${i} ${AYLAR[a]} ${GUNLER[d.hafta]}${L.length ? `, ${L.map((x) => x.o.ad).join(', ')}` : ''}${n ? `, notun var` : ''}`); ic.append(b);
    }
    const H2 = el('h2', AYLAR[a]); H2.append(el('small', SAHNE[a][0])); izgara.replaceChildren(H2, bas, ic);
  }
  function sec(z: number) { secili = z; izgara.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.t) === z))); yaprakYaz(); }
  const ONCE = (o: Olay) => `${o.yil ? (o.yil < 0 ? `MÖ ${-o.yil}` : String(o.yil)) : o.yas !== undefined ? (o.yas ? `Büyük patlamadan ${sure(o.yas)} sonra` : 'Zamanın başı') : `${sure(o.once!)} önce`}${o.yaklasik ? ', yaklaşık' : ''}`;
  function olayKutu(o: Olay) { const k = el('article', '', 'kt-olay'), c = el('small', `Kaynak: ${o.kaynak}`); k.append(el('h3', o.ad), el('span', ONCE(o)), el('p', o.cumle)); if (o.url) { const a = el('a', 'Sitede gör') as HTMLAnchorElement; a.href = o.url; c.append(' · ', a); } k.append(c); return k; }
  function yaprakYaz() {
    yaprak.replaceChildren(); yaprak.scrollTop = 0; yaprak.hidden = hal.k === 'yil' || durak >= 0; if (yaprak.hidden) return; if (hal.k === 'kadran') { kadranListe(); return; }
    const z = secili, d = tarih(yil, z), L = gunun(z); yaprak.append(el('h2', gunYaz(z)), el('p', GUNLER[d.hafta], 'kt-gunad'), el('p', z === 0 ? 'Evren bugün doğuyor.' : `Evren ${sure(yasi(yil, z)).replace(/ yıl$/, '')} yaşında, bugünden ${sure(YAS - yasi(yil, z))} önce.`, 'kt-yas'));
    if (L.length > 9) yaprak.append(el('p', `${L.length} olay bu güne sığıyor: ilk taş aletlerden kütleçekim dalgalarına kadar.`), dg('Son günün saatine gir', () => gecir({ k: 'kadran', kat: 0 }), 'kt-gir')); else for (const i of L) yaprak.append(olayKutu(i.o)); if (!L.length) yaprak.append(el('p', SAHNE[d.ay][1]));
    const G = gercek.filter((e) => Math.floor(e.t / GUN) * GUN === z), b = el('div', '', 'kt-benim'); b.append(el('h3', 'Benim takvimim')); if (G.length) { const u = el('ul'); for (const e of G) u.append(el('li', e.saat ? `${e.ad}, ${e.saat}` : e.tur === 'gok' ? `${e.ad} (gecesi, ±1 gün)` : e.ad)); b.append(u); }
    const K = iso(z), yenile = () => { sakla(); yaziCiz(d.ay); izgaraKoy(); yaprakYaz(); }, nu = el('ul', '', 'kt-notlar'); (notlar[K] ?? []).forEach((n, i) => { const li = el('li'); li.append(el('span', n.s ? `${n.s} ${n.m}` : n.m), dg('×', () => { notlar[K].splice(i, 1); if (!notlar[K].length) delete notlar[K]; yenile(); }, '', `Notu sil: ${n.m}`)); nu.append(li); }); b.append(nu);
    const f = el('form', '', 'kt-not') as HTMLFormElement; f.innerHTML = '<input type="time" aria-label="Saat (istersen)"><input type="text" aria-label="Not" placeholder="Bu güne not yaz" maxlength="120"><button type="submit">Ekle</button>'; f.addEventListener('submit', (e) => { e.preventDefault(); const [s, m] = f.querySelectorAll('input'), y = m.value.trim(); if (!y) return; notlar[K] = [...(notlar[K] ?? []), { s: s.value, m: y }].sort((p, q) => p.s.localeCompare(q.s)); yenile(); }); b.append(f); yaprak.append(b);
    const bg = `${s0.y}-${iki(tarih(s0.y, s0.t).ay + 1)}-${iki(tarih(s0.y, s0.t).gun)}`, Y = Object.keys(notlar).filter((k) => k >= bg && k !== K).sort().slice(0, 4); if (Y.length) { const u = el('ul', '', 'kt-yakin'); for (const k of Y) { const [yy, aa, gg] = k.split('-').map(Number), li = el('li'); li.append(dg(`${gg} ${AYLAR[aa - 1]}${yy !== yil ? ` ${yy}` : ''}: ${notlar[k][0].m}`, () => { if (yy !== yil) yilaGec(yy); secili = gunBasi(yy, aa - 1, gg); gecir({ k: 'ay', ay: aa - 1 }); })); u.append(li); } yaprak.append(el('h3', 'Yaklaşan notların'), u); }
  }

  // ---- Kadran: 31 Aralık'ın son günü, son dakikası, son saniyesi ----
  const KAT = [{ ad: 'Son gün', bas: () => yilMs(yil) - GUN, boy: GUN, n: 24, b: 6 }, { ad: 'Son dakika', bas: () => yilMs(yil) - DK, boy: DK, n: 60, b: 5 }, { ad: 'Son saniye', bas: () => yilMs(yil) - SN, boy: SN, n: 100, b: 10 }] as const;
  const kat = () => KAT[hal.k === 'kadran' ? hal.kat : 0], saat = (z: number, k = hal.k === 'kadran' ? hal.kat : 0) => { const d = tarih(yil, z); return `${iki(d.sa)}:${iki(d.dk)}${k ? `:${iki(d.sn)}` : ''}${k === 2 ? `,${iki(Math.floor((z % SN) / 10))}` : ''}`; };
  function kadranListe() {
    const k = kat(), kt = hal.k === 'kadran' ? hal.kat : 0, L = olaylar.filter((i) => i.t >= k.bas() && (kt === 2 || i.t < yilMs(yil) - (kt ? SN : DK))); yaprak.append(el('h2', k.ad), el('p', ['Bir saat 1,57 milyon yıl.', 'Bir saniye 437 yıl. Yazının bulunuşundan bugüne 12 saniye geçti.', 'Saniyenin yüzde biri 4,4 yıl. 80 yıllık bir ömür 0,18 saniye.'][kt], 'kt-yas')); const u = el('ul', '', 'kt-olaylar');
    for (const i of L) { const li = el('li'), b = dg('', () => { kadranda = i.t; kadranCiz(); yaprakYaz(); }); b.append(el('b', i.o.ad), el('span', saat(i.t))); b.setAttribute('aria-pressed', String(i.t === kadranda)); li.append(b); if (i.t === kadranda) { const c = el('small', `Kaynak: ${i.o.kaynak}`); if (i.o.url) { const a = el('a', 'Sitede gör') as HTMLAnchorElement; a.href = i.o.url; c.append(' · ', a); } li.append(el('p', `${ONCE(i.o)}. ${i.o.cumle}`), c); } u.append(li); }
    yaprak.append(u); if (kt < 2) yaprak.append(dg(kt ? 'Son saniyeye gir' : 'Son dakikaya gir', () => gecir({ k: 'kadran', kat: (kt + 1) as 1 | 2 }), 'kt-gir'));
  }
  function kadranCiz() {
    const k = kat(), kt = hal.k === 'kadran' ? hal.kat : 0, A = (z: number) => ((z - k.bas()) / k.boy) * 2 * Math.PI, P = (a: number, R: number) => `${(Math.sin(a) * R).toFixed(1)} ${(-Math.cos(a) * R).toFixed(1)}`, a = A(kadranda), T: string[] = [];
    for (let i = 0; i < k.n; i++) { const b = i % k.b === 0, w = (i / k.n) * 2 * Math.PI; T.push(`<path d="M${P(w, b ? 236 : 246)}L${P(w, 256)}" stroke="#fff" stroke-opacity="${b ? 0.9 : 0.35}" stroke-width="${b ? 2.5 : 1.4}"/>`); if (b) { const [x, y] = P(w, 281).split(' '); T.push(`<text x="${x}" y="${Number(y) + 7}" text-anchor="middle" fill="#e8ecf7" font-size="20" font-family='${BAS}'>${kt === 2 ? `,${iki(i)}` : iki(i)}</text>`); } }
    T.push(`<path d="M${P(0, 222)}A222 222 0 ${a > Math.PI ? 1 : 0} 1 ${P(a, 222)}" fill="none" stroke="${ISIK}" stroke-opacity=".55" stroke-width="5"/>`); for (const i of olaylar) if (i.t >= k.bas()) T.push(`<path d="M${P(A(i.t), 208)}L${P(A(i.t), 234)}" stroke="${ISIK}" stroke-width="${i.t === kadranda ? 7 : 3.5}" stroke-linecap="round"/>`); T.push(`<path d="M${P(a, 128)}L${P(a, 222)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`);
    kadran.querySelector('svg')!.innerHTML = T.join(''); const i = olaylar.find((q) => q.t === kadranda); $('.kt-orta b').textContent = saat(kadranda); $('.kt-orta span').textContent = i?.o.ad ?? '';
    $('.kt-katlar').replaceChildren(...KAT.map((q, n) => { const b = dg(q.ad, () => gecir({ k: 'kadran', kat: n as 0 | 1 | 2 })); b.setAttribute('aria-pressed', String(n === kt)); return b; }));
  }

  // ---- Katlar arasında geçiş ----
  function gecir(y: Hal, tut = 0) {
    if (durak >= 0 && !tut) { durak = -1; oynuyor = false; anlati.hidden = true; } const once = hal; hal = y; izgara.hidden = true; ustunde = -1; ad.textContent = ''; kok.dataset.hal = durak >= 0 ? 'yolculuk' : y.k; kok.toggleAttribute('data-kadranda', y.k === 'kadran');
    kadran.hidden = y.k !== 'kadran'; if (y.k === 'kadran') { const k = kat(), ilk = olaylar.find((i) => i.t >= k.bas())!; kadranda = tut || (kadranda >= k.bas() && kadranda < yilMs(yil) - [DK, SN, 0][y.kat] ? kadranda : ilk.t); kadranCiz(); }
    if (y.k === 'ay' && tarih(yil, secili).ay !== y.ay) { const ilk = olaylar.find((i) => tarih(yil, i.t).ay === y.ay); secili = ilk ? Math.floor(ilk.t / GUN) * GUN : gunBasi(yil, y.ay, 1); }
    yaprakYaz(); izYaz(); if (!tut) { if (y.k === 'yil') git(yilKam()); else if (y.k === 'ay') git(ayKam(y.ay), once.k === 'ay' ? 1 : 1.5); else if (once.k !== 'kadran') git(ayKam(11), 1); } iste();
  }
  function izYaz() {
    const iz = $('.kt-iz'); iz.replaceChildren(); if (hal.k === 'yil' || durak >= 0) iz.append(dg('‹', () => yilaGec(yil - 1), 'kt-ok', 'Önceki yıl'), el('b', String(yil)), dg('›', () => yilaGec(yil + 1), 'kt-ok', 'Sonraki yıl'));
    else { const a = hal.k === 'ay' ? hal.ay : 11; iz.append(dg(`← ${yil}`, () => gecir({ k: 'yil' }))); if (hal.k === 'ay') iz.append(dg('‹', () => gecir({ k: 'ay', ay: (a + 11) % 12 }), 'kt-ok', 'Önceki ay'), el('b', AYLAR[a]), dg('›', () => gecir({ k: 'ay', ay: (a + 1) % 12 }), 'kt-ok', 'Sonraki ay')); else iz.append(dg('Aralık', () => gecir({ k: 'ay', ay: 11 })), el('b', '31 Aralık')); }
  }
  function yilaGec(y: number) { const d = tarih(yil, secili); yil = y; secili = gunBasi(y, d.ay, Math.min(d.gun, ayBoyu(y, d.ay))); hazirla(); for (let a = 0; a < 12; a++) yaziCiz(a); bugunKoy(); boya(0); izYaz(); if (durak >= 0) gecir({ k: 'yil' }); iste(); }

  // ---- Yolculuk: tek tek olaylar ----
  function duraga(n: number) {
    if (n < 0) return; if (n >= DURAK.length) { gecir({ k: 'yil' }); return; } durak = n; const { o, t: z } = olaylar.find((i) => i.o.id === DURAK[n])!, d = tarih(yil, z), sonGun = z >= yilMs(yil) - GUN;
    if (sonGun) { const kt = z >= yilMs(yil) - SN ? 2 : z >= yilMs(yil) - DK ? 1 : 0, ilk = hal.k !== 'kadran'; gecir({ k: 'kadran', kat: kt }, z); if (ilk) { const k = ayKam(11); git({ ...k, x: merkez(11).x }, 1.4); } } else { gecir({ k: 'ay', ay: d.ay }, z || 1); git(durakKam(z), 2.4); }
    anlati.hidden = false; anlati.querySelector('h2')!.replaceChildren(el('small', sonGun ? `31 Aralık ${saat(z)}` : `${gunYaz(z)}${z < GUN ? ` ${saat(z, 0)}` : ''}`), o.ad); anlati.querySelector('p')!.textContent = `${ONCE(o)}. ${o.cumle}`; bekle = 4 + o.cumle.length * 0.045; anlatiDugme(); izYaz();
  }
  const anlatiDugme = () => { $('[data-d]').textContent = oynuyor ? 'Duraklat' : 'Devam et'; $<HTMLButtonElement>('[data-o]').disabled = durak === 0; };
  $('[data-o]').addEventListener('click', () => duraga(durak - 1)); $('[data-s]').addEventListener('click', () => duraga(durak + 1)); $('[data-d]').addEventListener('click', () => { oynuyor = !oynuyor; bekle = Math.min(bekle, 1.5); anlatiDugme(); iste(); }); $('[data-b]').addEventListener('click', () => gecir({ k: 'yil' }));
  $('.kt-yol').addEventListener('click', () => { oynuyor = animAcik(); duraga(0); }); $('.kt-simdi').addEventListener('click', () => { const s = simdiYeri(new Date()); if (s.y !== yil) yilaGec(s.y); secili = Math.floor(s.t / GUN) * GUN; gecir({ k: 'ay', ay: tarih(yil, secili).ay }); });

  // ---- Girdiler ----
  const isin = new THREE.Raycaster(), fare = new THREE.Vector2(); let gx0 = 0, gy0 = 0;
  const bul = (e: MouseEvent) => { const b = tuval.getBoundingClientRect(); fare.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); isin.setFromCamera(fare, kam); const v = isin.intersectObjects(pencere.map((p) => p.p))[0]; return v ? (v.object.userData.ay as number) : -1; };
  function isaretle(a: number) { ustunde = a; tuval.style.cursor = a < 0 ? '' : 'pointer'; if (a < 0) ad.textContent = ''; else { ad.replaceChildren(el('b', SAHNE[a][0]), SAHNE[a][1]); } iste(); }
  tuval.addEventListener('pointermove', (e) => { gx0 = (e.offsetX / W) * 2 - 1; gy0 = (e.offsetY / H) * 2 - 1; if (hal.k === 'yil' && o === 1) { const a = bul(e); if (a !== ustunde) isaretle(a); } }); tuval.addEventListener('pointerleave', () => { gx0 = gy0 = 0; if (ustunde >= 0) isaretle(-1); });
  tuval.addEventListener('click', (e) => { if (hal.k !== 'yil' || durak >= 0) return; const a = bul(e); if (a >= 0) gecir({ k: 'ay', ay: a }); });
  $('.kt-aylar').append(...AYLAR.map((m, a) => { const b = dg(`${m}: ${SAHNE[a][0]}`, () => { gecir({ k: 'ay', ay: a }); }); b.addEventListener('focus', () => { if (hal.k === 'yil') isaretle(a); }); b.addEventListener('blur', () => isaretle(-1)); return b; }));
  izgara.addEventListener('keydown', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]'), d = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key]; if (!b || !d) return; e.preventDefault(); izgara.querySelector<HTMLElement>(`[data-t="${Number(b.dataset.t) + d * GUN}"]`)?.focus(); });
  const geri = () => { if (durak >= 0) gecir({ k: 'yil' }); else if (hal.k === 'kadran') gecir({ k: 'ay', ay: 11 }); else if (hal.k === 'ay') gecir({ k: 'yil' }); else return false; return true; };

  const canli = $('.kt-canli'), say = () => { if (document.hidden) return; const s = simdiYeri(new Date()); if (Math.floor(s.t / GUN) !== Math.floor(s0.t / GUN)) bugunKoy(); canli.textContent = `Bugün ${tarih(s.y, s.t).gun} ${AYLAR[tarih(s.y, s.t).ay]}. Bu takvimde evren ${Math.floor(yasi(s.y, s.t)).toLocaleString('tr-TR')} yaşında.`; }, sayac = window.setInterval(say, 1000);
  function boyut() { W = tuval.clientWidth || 1; H = tuval.clientHeight || 1; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(W, H, false); kam.aspect = W / H; kam.updateProjectionMatrix(); const k = durak >= 0 ? hedef : hal.k === 'yil' ? yilKam() : ayKam(hal.k === 'ay' ? hal.ay : 11); simdi = { ...k }; hedef = k; o = 1; vardi(); iste(); }
  const ro = new ResizeObserver(boyut); document.addEventListener('visibilitychange', iste, D);
  hazirla(); simdi = hedef = eski = { x: 0, z: 0, d: 12, e: 1, y: 0 }; kok.dataset.hal = 'yil'; for (let a = 0; a < 12; a++) { boya(a); yaziCiz(a); } bugunKoy(); izYaz(); say(); ro.observe(tuval); boyut(); if (animAcik()) { simdi = { x: 0, z: 4, d: 21, e: 0.42, y: 0 }; git(yilKam(), 2.4); } document.fonts?.ready.then(() => { if (!olu) { for (let a = 0; a < 12; a++) yaziCiz(a); iste(); } });
  Object.assign(kok, { __kt: { durum: () => ({ hal, durak, o, yil, secili }), ay: (a: number) => { const m = merkez(a), p = ekran(m.x, m.z), b = tuval.getBoundingClientRect(); return [p.x + b.left, p.y + b.top]; }, duraga } });
  return { geri, birak() { if (olu) return; olu = true; son.abort(); cancelAnimationFrame(raf); clearInterval(sayac); ro.disconnect(); sahne.traverse((m) => { if (m instanceof THREE.Mesh) { m.geometry.dispose(); const q = m.material as THREE.Material; q.dispose(); } }); pencere.forEach((p) => p.tx.dispose()); [...kucuk, buyuk].forEach((q) => q.dispose()); gm.dispose(); dunya.dispose(); r.dispose(); r.forceContextLoss(); kok.replaceChildren(); } };
}
