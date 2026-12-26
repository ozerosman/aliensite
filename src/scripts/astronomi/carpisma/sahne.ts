// GALAKSİLER ÇARPIŞINCA: sahne. İki sarmal galaksi (kısıtlı üç cisim: Toomre ve Toomre 1972), zaman çubuğu, gaz ve gerçek çiftler için hazır ayarlar.
// Hesap kisitli.ts'te; burası yalnız çizer ve düğmeleri bağlar. Görünüş Rasatron'daki Samanyolu ile aynı dilde: yumuşak toplamalı noktalar, sıcak merkez, mavimsi dış disk.
import * as THREE from 'three';
import { animAcik, ayarDegisince } from '../../ayarlar.js';
import { ayrilirkenYap } from '../../sayfa';
import { donguKur } from '../../sim/dongu';
import { Kisitli, VARSAYILAN, ters, type KisitliAyar } from './kisitli';
import { ONAYARLAR, type OnAyar } from './gercek';

const DER = Math.PI / 180;

const V_YILDIZ = `attribute float boy; attribute vec3 color; varying vec3 vR; uniform float dpr;
  void main(){ vR = color; gl_PointSize = boy * dpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Rasatron'daki MODEL_F ile aynı yumuşak, toplamalı nokta
const F_YILDIZ = `varying vec3 vR; uniform float guc;
  void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = 0.2 * smoothstep(1.0, 0.0, d) * guc; if (a < 0.004) discard; gl_FragColor = vec4(vR, a); }`;
const V_GAZ = `attribute float boy; attribute float sik; varying float vS; uniform float dpr;
  void main(){ vS = sik; gl_PointSize = boy * dpr * (1.0 + 0.9 * sik); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Gaz: soluk pembe; iki diskin gazının üst üste bindiği (karşı galaksiden gaz bulunan) hücrelerde parlar
const F_GAZ = `varying float vS; uniform float guc;
  void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (0.035 + 0.55 * vS) * smoothstep(1.0, 0.0, d) * guc; if (a < 0.004) discard;
    vec3 col = mix(vec3(0.95, 0.42, 0.62), vec3(1.0, 0.9, 0.85), vS); gl_FragColor = vec4(col, a); }`;
const V_ISIK = `uniform float dpr; uniform float boy; void main(){ gl_PointSize = boy * dpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Çekirdek parlaması (Rasatron'daki CIKINTI_F gibi)
const F_ISIK = `uniform float guc;
  void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float I = 0.5 * exp(-r * r * 9.0) + 0.16 * exp(-r * 4.5);
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.5), I * smoothstep(1.0, 0.7, r) * guc); }`;

const RENK_SICAK = new THREE.Color('#ffd08a'), RENK_ORTA = new THREE.Color('#a8dcff'), RENK_SOGUK = new THREE.Color('#8fa8ff');
const G1 = new THREE.Color('#8fa8ff'), G2 = new THREE.Color('#ffb25c');

function halkaRengi(h: number, out: THREE.Color) {
  // merkezde sıcak, dışa doğru mavi (Rasatron disk ışığı gibi)
  if (h < 0.35) return out.copy(RENK_SICAK).lerp(RENK_ORTA, h / 0.35);
  return out.copy(RENK_ORTA).lerp(RENK_SOGUK, Math.min(1, (h - 0.35) / 0.65));
}

export async function kur(kok: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const qa = <T extends HTMLElement>(s: string) => Array.from(kok.querySelectorAll<T>(s));
  const mod = kok.dataset.mod ?? 'serbest';
  const tuval = q<HTMLCanvasElement>('[data-tuval]'), sahneKap = q<HTMLElement>('[data-sahne]');
  const hud = q<HTMLElement>('[data-hud]'), ilerlemeEl = q<HTMLElement>('[data-ilerleme]'), olcekEl = q<HTMLElement>('[data-olcek]');
  const zamanEl = q<HTMLInputElement>('[data-zaman]'), zamanYazi = q<HTMLElement>('[data-zaman-yazi]');
  const oynatEl = q<HTMLButtonElement>('[data-oynat]');
  const azHareket = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Durum ----------
  const ayar: KisitliAyar = { ...VARSAYILAN, gaz: { ...VARSAYILAN.gaz! }, egim: [...VARSAYILAN.egim], dugum: [...VARSAYILAN.dugum] };
  Object.assign(ayar, { f: 0.85, rp: 12, egim: [30, 60] as [number, number], sonra: 1500 });
  if (mod === 'gaz') { ayar.egim = [20, 25]; ayar.dugum = [0, 0]; ayar.rp = 8; ayar.ng = 4000; }
  const durum = {
    ters: false,
    renk: 'halka' as 'halka' | 'galaksi',
    gaz: mod === 'gaz',
    yildiz: true,
    t: 0,
    hiz: 80, // Myr/s
    oynuyor: false,
    bakis: new THREE.Quaternion().setFromEuler(new THREE.Euler(-60 * DER, 0, 0, 'XYZ')),
    zoom: 1,
    mesafe: 150,
  };
  let sim: Kisitli | null = null;
  let hesap: Kisitli | null = null;
  let hesapId = 0;
  let kirli = true;

  // ---------- Üç boyut ----------
  const renderer = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, powerPreference: 'low-power' });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x03050d, 1);
  const sahne = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(35, 2, 1, 5000);
  const kokGrup = new THREE.Group();
  sahne.add(kokGrup);

  const malz = (vs: string, fs: string, ekstra: Record<string, { value: number }> = {}) =>
    new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dpr: { value: dpr }, guc: { value: 1 }, ...ekstra }, vertexShader: vs, fragmentShader: fs });
  const yildizMalz = malz(V_YILDIZ, F_YILDIZ);
  yildizMalz.uniforms.guc.value = 1.4;
  const gazMalz = malz(V_GAZ, F_GAZ);
  const isikMalz = malz(V_ISIK, F_ISIK, { boy: { value: 120 } });
  let yildizGeo: THREE.BufferGeometry | null = null, gazGeo: THREE.BufferGeometry | null = null;
  let yildizPts: THREE.Points | null = null, gazPts: THREE.Points | null = null;
  const isikGeo = new THREE.BufferGeometry();
  isikGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const isikPts = new THREE.Points(isikGeo, isikMalz);
  isikPts.frustumCulled = false; isikPts.renderOrder = 3;
  kokGrup.add(isikPts);
  let kare: Float32Array | null = null;

  function geometriKur(s: Kisitli) {
    if (yildizPts) { kokGrup.remove(yildizPts); yildizGeo?.dispose(); }
    if (gazPts) { kokGrup.remove(gazPts); gazGeo?.dispose(); }
    const ny = s.nYildiz, ng = s.nGaz;
    yildizGeo = new THREE.BufferGeometry();
    yildizGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * ny), 3).setUsage(THREE.DynamicDrawUsage));
    yildizGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3 * ny), 3));
    const boy = new Float32Array(ny);
    for (let i = 0; i < ny; i++) boy[i] = 6.5 - 3 * s.halka[i];
    yildizGeo.setAttribute('boy', new THREE.BufferAttribute(boy, 1));
    yildizPts = new THREE.Points(yildizGeo, yildizMalz);
    yildizPts.frustumCulled = false; yildizPts.renderOrder = 1;
    kokGrup.add(yildizPts);
    if (ng) {
      gazGeo = new THREE.BufferGeometry();
      gazGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * ng), 3).setUsage(THREE.DynamicDrawUsage));
      gazGeo.setAttribute('sik', new THREE.BufferAttribute(new Float32Array(ng), 1).setUsage(THREE.DynamicDrawUsage));
      gazGeo.setAttribute('boy', new THREE.BufferAttribute(new Float32Array(ng).fill(6.5), 1));
      gazPts = new THREE.Points(gazGeo, gazMalz);
      gazPts.frustumCulled = false; gazPts.renderOrder = 2;
      kokGrup.add(gazPts);
    }
    renk(s);
    kare = new Float32Array(3 * s.n);
  }

  function renk(s: Kisitli) {
    if (!yildizGeo) return;
    const a = yildizGeo.getAttribute('color') as THREE.BufferAttribute;
    const c = new THREE.Color();
    for (let i = 0; i < s.nYildiz; i++) {
      if (durum.renk === 'halka') halkaRengi(s.halka[i], c);
      else c.copy(s.galaksi[i] ? G2 : G1).multiplyScalar(0.7 + 0.5 * (1 - s.halka[i]));
      a.setXYZ(i, c.r, c.g, c.b);
    }
    a.needsUpdate = true;
  }

  // ---------- Hesap ----------
  function hesapla(basaSar = true) {
    hesapId++;
    const kimlik = hesapId;
    const a: KisitliAyar = { ...ayar, ...(durum.ters ? ters(ayar) : {}), gaz: ayar.gaz, ng: durum.gaz || mod === 'gaz' ? ayar.ng : 0 };
    const s = new Kisitli(a);
    hesap = s;
    ilerlemeEl.hidden = false;
    const tikla = () => {
      if (kimlik !== hesapId) return;
      const t0 = performance.now();
      while (!s.bitti && performance.now() - t0 < 14) s.ilerle(40);
      ilerlemeEl.textContent = `hesaplanıyor %${Math.round(100 * s.ilerleme)}`;
      if (!s.bitti) setTimeout(tikla, 0);
      else {
        sim = s; hesap = null; ilerlemeEl.hidden = true;
        geometriKur(s);
        const [t0m, t1m] = s.aralikMyr;
        zamanEl.min = String(Math.round(t0m)); zamanEl.max = String(Math.round(t1m)); zamanEl.step = '1';
        if (basaSar) durum.t = t0m;
        durum.t = Math.max(t0m, Math.min(t1m, durum.t));
        zamanEl.value = String(durum.t);
        iste();
      }
    };
    setTimeout(tikla, 0);
  }

  let bekle = 0;
  function degisti() { clearTimeout(bekle); bekle = window.setTimeout(() => hesapla(false), 220); }

  // ---------- Çizim ----------
  function yaz() {
    if (!sim) return;
    const [t0, t1] = sim.aralikMyr;
    const gostergeT = Math.round(durum.t);
    zamanYazi.textContent = gostergeT === 0 ? 'en yakın geçiş' : gostergeT < 0 ? `en yakın geçişten ${-gostergeT} Myr önce` : `en yakın geçişten ${gostergeT} Myr sonra`;
    zamanEl.value = String(durum.t);
    const { c1, c2 } = sim.cekirdekKonum(durum.t / 977.792);
    const ay = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]);
    hud.textContent = `çekirdekler arası ${ay.toFixed(0)} kpc · t = ${durum.t >= 0 ? '+' : '−'}${Math.abs(Math.round(durum.t))} Myr`;
    zamanEl.style.setProperty('--dolu', `${(100 * (durum.t - t0)) / (t1 - t0)}%`);
  }

  function boyutla() {
    const r = sahneKap.getBoundingClientRect();
    const w = Math.max(2, Math.floor(r.width)), h = Math.max(2, Math.floor(r.height));
    renderer.setSize(w, h, false);
    kamera.aspect = w / h; kamera.updateProjectionMatrix();
    kirli = true;
  }

  function ciz() {
    if (!sim || !yildizGeo || !kare) { renderer.render(sahne, kamera); return; }
    sim.konumlar(durum.t, kare);
    const ny = sim.nYildiz, ng = sim.nGaz;
    const pa = (yildizGeo.getAttribute('position') as THREE.BufferAttribute);
    (pa.array as Float32Array).set(kare.subarray(0, 3 * ny)); pa.needsUpdate = true;
    yildizPts!.visible = durum.yildiz;
    if (ng && gazGeo && gazPts) {
      const ga = gazGeo.getAttribute('position') as THREE.BufferAttribute;
      (ga.array as Float32Array).set(kare.subarray(3 * ny, 3 * (ny + ng))); ga.needsUpdate = true;
      // sıkışma: en yakın iki kareden büyük olanı, hücredeki karşı gaz sayısı 0–10 → 0–1
      const [t0, t1] = sim.aralikMyr;
      const k = Math.max(0, Math.min(sim.sikisma.length - 1, Math.round(((durum.t - t0) / (t1 - t0)) * (sim.sikisma.length - 1))));
      const sa = gazGeo.getAttribute('sik') as THREE.BufferAttribute, sk = sim.sikisma[k];
      for (let i = 0; i < ng; i++) (sa.array as Float32Array)[i] = Math.min(1, sk[i] / 8);
      sa.needsUpdate = true;
      gazPts.visible = durum.gaz;
    }
    const { c1, c2 } = sim.cekirdekKonum(durum.t / 977.792);
    const ia = isikGeo.getAttribute('position') as THREE.BufferAttribute;
    ia.setXYZ(0, c1[0], c1[1], c1[2]); ia.setXYZ(1, c2[0], c2[1], c2[2]); ia.needsUpdate = true;
    // kamera: bakış dönüşü, iki çekirdeğin orta noktası görüş merkezi
    const orta = new THREE.Vector3((c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2, (c1[2] + c2[2]) / 2);
    kokGrup.quaternion.copy(durum.bakis);
    kokGrup.position.copy(orta).applyQuaternion(durum.bakis).multiplyScalar(-1);
    // Görüş otomatik izler: iki çekirdek arası + disk yarıçapı; tekerlek yalnız çarpanı değiştirir
    const ayrim = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]);
    const hedefM = Math.max(70, 3.2 * (ayrim / 2 + 1.6 * ayar.yaricap)) * durum.zoom;
    durum.mesafe = hedefM; // zamanın saf işlevi: sarınca aynı görüntü
    kamera.position.set(0, 0, durum.mesafe);
    kamera.lookAt(0, 0, 0);
    const pxKpc = (tuval.height / dpr) / (2 * durum.mesafe * Math.tan((kamera.fov * DER) / 2));
    isikMalz.uniforms.boy.value = Math.max(30, Math.min(220, 28 * pxKpc));
    isikMalz.uniforms.guc.value = durum.yildiz ? 0.5 : 0.2;
    gazMalz.uniforms.guc.value = durum.yildiz ? 3 : 4;
    // ölçek çubuğu
    const hedefKpc = durum.mesafe > 260 ? 50 : durum.mesafe > 90 ? 20 : 10;
    olcekEl.style.width = `${hedefKpc * pxKpc}px`;
    olcekEl.dataset.yazi = `${hedefKpc} kpc`;
    yaz();
    renderer.render(sahne, kamera);
    kirli = false;
  }

  let tSonCizim = 0;
  const dongu = donguKur({
    eleman: sahneKap,
    otomatik: animAcik() && !azHareket,
    adim: (dt) => {
      if (durum.oynuyor && sim) {
        const [, t1] = sim.aralikMyr;
        durum.t += dt * durum.hiz;
        if (durum.t >= t1) { durum.t = t1; durum.oynuyor = false; oynatYaz(); }
        kirli = true;
      }
      if (kirli) { ciz(); tSonCizim = performance.now(); }
    },
  });
  function iste() { kirli = true; if (!dongu.oynuyor) requestAnimationFrame(() => { if (kirli) ciz(); }); }
  function oynatYaz() { oynatEl.textContent = durum.oynuyor ? 'Durdur' : 'Oynat'; oynatEl.setAttribute('aria-pressed', String(durum.oynuyor)); }

  // ---------- Etkileşim ----------
  const sayiYaz = (el: HTMLInputElement) => { const o = el.parentElement?.querySelector('output'); if (o) o.textContent = fmt(el); };
  const fmt = (el: HTMLInputElement) => {
    const v = +el.value, k = el.dataset.s;
    if (k === 'f') return `${v.toFixed(2)}×`;
    if (k === 'q') return v.toFixed(2);
    if (k === 'rp') return `${v.toFixed(0)} kpc`;
    return `${v.toFixed(0)}°`;
  };
  const girdiler = qa<HTMLInputElement>('input[data-s]');
  function girdidenOku() {
    for (const g of girdiler) {
      const v = +g.value;
      switch (g.dataset.s) {
        case 'f': ayar.f = v; break;
        case 'rp': ayar.rp = v; break;
        case 'q': ayar.q = v; break;
        case 'i1': ayar.egim[0] = v; break;
        case 'i2': ayar.egim[1] = v; break;
        case 'w1': ayar.dugum[0] = v; break;
        case 'w2': ayar.dugum[1] = v; break;
      }
      sayiYaz(g);
    }
  }
  function ayardanYaz() {
    for (const g of girdiler) {
      switch (g.dataset.s) {
        case 'f': g.value = String(ayar.f); break;
        case 'rp': g.value = String(ayar.rp); break;
        case 'q': g.value = String(ayar.q); break;
        case 'i1': g.value = String(ayar.egim[0]); break;
        case 'i2': g.value = String(ayar.egim[1]); break;
        case 'w1': g.value = String(ayar.dugum[0]); break;
        case 'w2': g.value = String(ayar.dugum[1]); break;
      }
      sayiYaz(g);
    }
  }
  ayardanYaz();
  for (const g of girdiler) g.addEventListener('input', () => { girdidenOku(); degisti(); });

  zamanEl.addEventListener('input', () => { durum.t = +zamanEl.value; durum.oynuyor = false; oynatYaz(); iste(); });
  oynatEl.addEventListener('click', () => {
    if (!sim) return;
    const [t0, t1] = sim.aralikMyr;
    if (!durum.oynuyor && durum.t >= t1 - 1) durum.t = t0;
    durum.oynuyor = !durum.oynuyor; oynatYaz();
    if (durum.oynuyor && !dongu.oynuyor) dongu.baslat();
    iste();
  });

  const tersDugme = kok.querySelector<HTMLButtonElement>('[data-ters]');
  const tersYaz = () => { if (tersDugme) { tersDugme.setAttribute('aria-pressed', String(durum.ters)); tersDugme.textContent = durum.ters ? 'Diskler ters yönde dönüyor' : 'Diskler aynı yönde dönüyor'; } };
  tersDugme?.addEventListener('click', () => { durum.ters = !durum.ters; tersYaz(); hesapla(false); });
  tersYaz();

  const renkDugme = kok.querySelector<HTMLButtonElement>('[data-renk]');
  const renkYaz = () => { if (renkDugme) { renkDugme.textContent = durum.renk === 'halka' ? 'Renk: başlangıç halkası' : 'Renk: hangi galaksi'; renkDugme.setAttribute('aria-pressed', String(durum.renk === 'galaksi')); } };
  renkDugme?.addEventListener('click', () => { durum.renk = durum.renk === 'halka' ? 'galaksi' : 'halka'; renkYaz(); if (sim) renk(sim); iste(); });
  renkYaz();

  const gazDugme = kok.querySelector<HTMLButtonElement>('[data-gaz]');
  const gazYaz = () => { if (gazDugme) { gazDugme.setAttribute('aria-pressed', String(durum.gaz)); gazDugme.textContent = durum.gaz ? 'Gaz açık' : 'Gaz kapalı'; } };
  gazDugme?.addEventListener('click', () => { durum.gaz = !durum.gaz; gazYaz(); if (durum.gaz && sim && sim.nGaz === 0) hesapla(false); else iste(); });
  gazYaz();
  const yildizDugme = kok.querySelector<HTMLButtonElement>('[data-yildiz]');
  yildizDugme?.addEventListener('click', () => { durum.yildiz = !durum.yildiz; yildizDugme.setAttribute('aria-pressed', String(durum.yildiz)); yildizDugme.textContent = durum.yildiz ? 'Yıldızlar açık' : 'Yıldızlar kapalı'; iste(); });

  q<HTMLButtonElement>('[data-hesapla]').addEventListener('click', () => { hesapla(true); durum.oynuyor = true; oynatYaz(); if (!dongu.oynuyor) dongu.baslat(); });

  // Bakış: sürükleyerek döndür, tekerlekle yakınlaş
  let surukle: { x: number; y: number; id: number } | null = null;
  tuval.addEventListener('pointerdown', (e) => { surukle = { x: e.clientX, y: e.clientY, id: e.pointerId }; tuval.setPointerCapture(e.pointerId); tuval.style.cursor = 'grabbing'; });
  tuval.addEventListener('pointermove', (e) => {
    if (!surukle) return;
    const dx = e.clientX - surukle.x, dy = e.clientY - surukle.y;
    surukle.x = e.clientX; surukle.y = e.clientY;
    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dx * 0.006);
    const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), dy * 0.006);
    durum.bakis.premultiply(qy).premultiply(qx).normalize();
    iste();
  });
  const birak = () => { surukle = null; tuval.style.cursor = 'grab'; };
  tuval.addEventListener('pointerup', birak); tuval.addEventListener('pointercancel', birak);
  tuval.addEventListener('wheel', (e) => { e.preventDefault(); durum.zoom = Math.max(0.2, Math.min(4, durum.zoom * Math.exp(e.deltaY * 0.0012))); iste(); }, { passive: false });
  tuval.addEventListener('dblclick', () => { durum.bakis.setFromEuler(new THREE.Euler(-60 * DER, 0, 0, 'XYZ')); durum.zoom = 1; iste(); });
  // Klavye: oklar döndürür, +/− yakınlaştırır, boşluk oynatır
  tuval.tabIndex = 0;
  tuval.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === ' ') { e.preventDefault(); oynatEl.click(); return; }
    const d = 0.08;
    const dq = (ax: THREE.Vector3, a: number) => { durum.bakis.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, a)).normalize(); iste(); e.preventDefault(); };
    if (k === 'ArrowLeft') dq(new THREE.Vector3(0, 1, 0), -d); else if (k === 'ArrowRight') dq(new THREE.Vector3(0, 1, 0), d);
    else if (k === 'ArrowUp') dq(new THREE.Vector3(1, 0, 0), -d); else if (k === 'ArrowDown') dq(new THREE.Vector3(1, 0, 0), d);
    else if (k === '+' || k === '=') { durum.zoom = Math.max(0.2, durum.zoom / 1.15); iste(); } else if (k === '-') { durum.zoom = Math.min(4, durum.zoom * 1.15); iste(); }
    else if (k === 'ArrowLeft' || k === 'Home') { /* yedek */ }
  });

  // Tam ekran
  const tamDugme = kok.querySelector<HTMLButtonElement>('[data-tam]');
  if (tamDugme) {
    tamDugme.hidden = !document.fullscreenEnabled;
    const tamYaz = () => { const a = document.fullscreenElement === kok; tamDugme.setAttribute('aria-pressed', String(a)); tamDugme.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; boyutla(); iste(); };
    document.addEventListener('fullscreenchange', tamYaz);
    tamDugme.addEventListener('click', () => { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen?.(); });
    ayrilirkenYap(() => document.removeEventListener('fullscreenchange', tamYaz));
  }

  // Hazır ayarlar (gerçek çiftler)
  const onayarlar = ONAYARLAR;
  function onayarUygula(o: OnAyar) {
    Object.assign(ayar, { m1: o.m1, q: o.q, rp: o.rp, f: 1, egim: [...o.egim] as [number, number], dugum: [...o.dugum] as [number, number], yaricap: o.yaricap, sonra: o.sonra });
    durum.ters = false; tersYaz();
    ayardanYaz();
    const e = new THREE.Euler(o.bakis[0] * DER, o.bakis[1] * DER, o.bakis[2] * DER, 'XYZ');
    durum.bakis.setFromEuler(e);
    durum.zoom = 1;
    hesapla(false);
    // yakın geçişten sonra kaç Myr (kaynakta verilen an)
    pendingT = o.an;
    const ad = q<HTMLElement>('[data-onayar-ad]'); if (ad) ad.textContent = o.ad;
    const kay = q<HTMLElement>('[data-onayar-kaynak]'); if (kay) kay.innerHTML = o.kaynak;
  }
  let pendingT: number | null = null;
  qa<HTMLButtonElement>('[data-onayar]').forEach((b) => b.addEventListener('click', () => {
    const o = onayarlar.find((x) => x.id === b.dataset.onayar)!;
    qa<HTMLButtonElement>('[data-onayar]').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    onayarUygula(o);
  }));

  // Hesap bitince bekleyen an varsa ona git
  const eskiHesapla = hesapla;
  void eskiHesapla;
  const gozle = new MutationObserver(() => { /* kullanılmıyor */ });
  gozle.disconnect();

  const ro = new ResizeObserver(boyutla);
  ro.observe(sahneKap);
  ayarDegisince(() => { if (animAcik() && !azHareket && !dongu.oynuyor) dongu.baslat(); });

  // ilk hesap
  boyutla();
  hesapla(true);
  // bitince 'pendingT' için küçük bir döngü: hesap bittiğinde zamanı o ana al
  const sonrakiAn = setInterval(() => {
    if (pendingT !== null && sim && !hesap) { durum.t = pendingT; pendingT = null; durum.oynuyor = false; oynatYaz(); iste(); }
  }, 120);

  ayrilirkenYap(() => {
    clearInterval(sonrakiAn); clearTimeout(bekle); hesapId++; dongu.durdur(); ro.disconnect();
    yildizGeo?.dispose(); gazGeo?.dispose(); isikGeo.dispose(); yildizMalz.dispose(); gazMalz.dispose(); isikMalz.dispose();
    renderer.dispose(); renderer.forceContextLoss();
  });
  void tSonCizim;
}
