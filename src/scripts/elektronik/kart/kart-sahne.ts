// YÜZEY SAYFASI: gezilen devre kartı. Sayfa aşağı akmaz; sürükle gez, tekerlekle yaklaş. Yaklaştığın parça açılır, bilgisi yanında belirir.
// İçerik MDX'te: <Kart kart="radyo"><Yer x y bilesen …>. Kart ve süs parçaları radyo.ts'te, bileşen modelleri *.aile.ts'te (değişmeden kullanılır).
// Çizim yalnız bir şey değişince; gizli sekmede durur; sayfa geçişinde her şey bırakılır.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ayrilirkenYap } from '../../sayfa';
import { animAcik } from '../../ayarlar.js';
import { sozlukRenkleri } from '../../gorsel/renkler';
import { hudYaz } from '../../gorsel/hud';
import { bilesenBul } from '../bilesenler.ts';
import { AILE_MODELLERI as KOND } from '../kondansator.aile.ts';
import { AILE_MODELLERI as BOBIN } from '../bobin.aile.ts';
import { AILE_MODELLERI as DIRENC } from '../direnc.model.ts';
import { birimYaz, ondalik } from '../direnc-fizik.ts';
import type { BilesenModeli, BilesenTanimi } from '../tanim.ts';
import { RADYO, type KartTanimi, type N } from './radyo.ts';
import { kartDokusu, parcalariKur } from './kart-parcalar.ts';
import { RADYO_YERLERI } from './radyo-yerler.ts';
import * as L from './lamba.ts';
import { olayKur, type Olay } from './olaylar.ts';

const AILE_MODELLERI = { ...KOND, ...BOBIN, ...DIRENC };
const YERLER: Record<string, typeof RADYO_YERLERI> = { radyo: RADYO_YERLERI };

const KARTLAR: Record<string, KartTanimi> = { radyo: RADYO };
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const RAD = Math.PI / 180;
/** Büyütülmüş çizimler: parça açılmadan görünmez. */
const BUYUTME = new Set(['domain', 'tane', 'oksit', 'onarim', 'cift-katman', 'boylar']);

export interface Yer {
  id: string; el: HTMLElement; etiket: HTMLButtonElement; x: number; y: number; ex: number; ey: number; z: number; r: number; az: number; yuk: number;
  tanim?: BilesenTanimi; model?: BilesenModeli; kok?: THREE.Group; ac: number;
  parcalar: { id: string; o: THREE.Object3D; taban: THREE.Vector3; mal: { m: THREE.Material & { opacity: number }; tam: number }[] }[];
}

export function kartSahnesiKur(kok: HTMLElement) {
  const kap = kok.querySelector<HTMLElement>('[data-sahne]')!, k = KARTLAR[kok.dataset.kart!];
  const css = getComputedStyle(document.documentElement), o = (a: string, v: string) => css.getPropertyValue(a).trim() || v;
  const sozluk = sozlukRenkleri(kok);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  let oran = Math.min(devicePixelRatio || 1, 1.5); renderer.setPixelRatio(oran);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  kap.prepend(renderer.domElement); const el = renderer.domElement;
  const sahne = new THREE.Scene(); sahne.background = new THREE.Color(o('--zemin', '#03120d'));
  const kamera = new THREE.PerspectiveCamera(32, 1, 0.5, 1400); kamera.up.set(0, 0, 1);
  const pm = new THREE.PMREMGenerator(renderer), ortam = pm.fromScene(new RoomEnvironment(), 0.04); sahne.environment = ortam.texture; sahne.environmentIntensity = 0.42; pm.dispose();
  const gunes = new THREE.DirectionalLight('#fff3df', 2.1); gunes.castShadow = true; gunes.shadow.mapSize.set(2048, 2048); gunes.shadow.bias = -0.0004; sahne.add(gunes, gunes.target);

  // ---- Kart ----
  const px = Math.min(20, Math.floor(renderer.capabilities.maxTextureSize / k.en));
  const doku = kartDokusu(k, { maske: o('--kart-maske', '#06271b'), bakir: o('--kart-bakir', '#0c3a28'), bosluk: o('--kart-bosluk', '#042016'), yazi: o('--metin', '#eaf2ea'), iz: '#1d6446' }, px);
  const ust = new THREE.Mesh(new THREE.PlaneGeometry(k.en, k.boy), new THREE.MeshStandardMaterial({ map: doku, roughness: 0.9, metalness: 0, envMapIntensity: 0.1 })); ust.receiveShadow = true;
  const govde = new THREE.Mesh(new THREE.BoxGeometry(k.en, k.boy, 1.6), new THREE.MeshStandardMaterial({ color: '#0f4630', roughness: 0.6 })); govde.position.z = -0.81;
  const masa = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1200), new THREE.MeshStandardMaterial({ color: '#0a1512', roughness: 0.95 })); masa.position.z = -6; masa.receiveShadow = true;
  sahne.add(ust, govde, masa); const cevre = parcalariKur(k); sahne.add(cevre.kok);
  document.fonts?.ready.then(() => { // serigrafi yazıları kendi yazı tipiyle yeniden
    const y = kartDokusu(k, { maske: '', bakir: o('--kart-bakir', '#0c3a28'), bosluk: o('--kart-bosluk', '#042016'), yazi: o('--metin', '#eaf2ea'), iz: '#1d6446' }, px);
    (ust.material as THREE.MeshStandardMaterial).map?.dispose(); (ust.material as THREE.MeshStandardMaterial).map = y; iste();
  });

  // ---- Yerler ----
  const etiketKap = kok.querySelector<HTMLElement>('[data-etiketler]')!;
  const yerler: Yer[] = [...kok.querySelectorAll<HTMLElement>('[data-yer]')].map((e) => {
    const d = e.dataset, b = document.createElement('button'); b.type = 'button'; b.className = 'yz-etiket'; b.innerHTML = '<b></b><span></span>'; b.querySelector('b')!.textContent = d.ad!; b.querySelector('span')!.textContent = d.is ?? ''; etiketKap.append(b);
    const y: Yer = { id: d.yer!, el: e, etiket: b, x: Number(d.x), y: Number(d.y), ex: Number(d.ex ?? d.x), ey: Number(d.ey ?? d.y), z: Number(d.z ?? 0), r: Number(d.r), az: Number(d.az ?? -72), yuk: Number(d.yuk ?? 34), ac: 0, parcalar: [] };
    b.addEventListener('click', () => git(y)); return y;
  });
  // Komşular: radyonun öteki sayfalara ait parçaları. Yerinde durur, küçük etiketi kendi sayfasına götürür.
  const komsular = Object.entries(YERLER[kok.dataset.kart!] ?? {}).filter(([id]) => !yerler.some((y) => y.id === id)).map(([id, v]) => {
    const e = document.createElement('a'); e.className = 'yz-etiket yz-komsu-e'; e.textContent = v.kod; e.href = `../${v.sayfa}/#${id}`; e.title = `${v.ad}: ${v.is}`; etiketKap.append(e); return { id, v, e, kok: null as THREE.Group | null, model: null as BilesenModeli | null };
  });
  function komsuKur(q: (typeof komsular)[number]) {
    const t = bilesenBul(q.v.bilesen!), sec: Record<string, string> = {}; for (const s of t.secenekler ?? []) sec[s.id] = s.varsayilan; for (const s of t.kaydiricilar ?? []) sec[s.id] = String(s.varsayilan);
    if (q.v.vekil) return; const m = AILE_MODELLERI[q.v.bilesen!](t, { secenekler: sec, aki: sozluk.aki, renkler: sozluk }); q.model = m; q.kok = new THREE.Group(); q.kok.position.set(q.v.x, q.v.y, q.v.kot ?? 0); q.kok.rotation.z = (q.v.don ?? 0) * RAD; q.kok.add(m.kok); m.calistir(false);
    for (const p of t.parcalar) { const o = m.parcalar.get(p.id)!; if (BUYUTME.has(p.id)) o.visible = false; o.traverse((a) => { if ((a as THREE.Mesh).isMesh) a.castShadow = a.receiveShadow = true; }); } sahne.add(q.kok); onuAc(); golge();
  }
  function modelKur(y: Yer) {
    const id = y.el.dataset.bilesen; if (!id || y.model) return;
    const t = bilesenBul(id), sec: Record<string, string> = {}; for (const s of t.secenekler ?? []) sec[s.id] = s.varsayilan; for (const s of t.kaydiricilar ?? []) sec[s.id] = String(s.varsayilan);
    y.el.querySelectorAll<HTMLInputElement>('[data-kay]').forEach((e) => (sec[e.dataset.kay!] = e.value));
    const m = AILE_MODELLERI[id](t, { secenekler: sec, aki: sozluk.aki, renkler: sozluk }); y.tanim = t; y.model = m; y.kok = new THREE.Group(); y.kok.position.set(y.x, y.y, Number(y.el.dataset.kot ?? 0)); y.kok.rotation.z = Number(y.el.dataset.don ?? 0) * RAD; y.kok.add(m.kok); sahne.add(y.kok);
    for (const p of t.parcalar) { const n = m.parcalar.get(p.id)!, mal: Yer['parcalar'][0]['mal'] = []; n.traverse((a) => { const q = a as THREE.Mesh; if (!q.isMesh) return; q.castShadow = !BUYUTME.has(p.id); q.receiveShadow = true; q.userData.parca = p.id; for (const x of ([] as THREE.Material[]).concat(q.material)) if (!mal.some((z) => z.m === x)) mal.push({ m: x, tam: x.opacity }); }); y.parcalar.push({ id: p.id, o: n, taban: n.position.clone(), mal }); }
    m.calistir(false); acUygula(y, 0); hud(y); golge(); olayEki?.model?.(y);
  }
  function acUygula(y: Yer, u: number) {
    y.ac = u; if (!y.tanim) return; if (y.el.dataset.vekil && y.kok) { y.kok.visible = y === odak || u > 0.02; cevre.r1.goster(!y.kok.visible && !lam.bos); cevre.r1.ayak(y.kok.visible); }
    for (const p of y.parcalar) { const a = y.tanim.parcalar.find((t) => t.id === p.id)!.acilma; if (BUYUTME.has(p.id)) p.o.visible = u > 0.35; if (!a) continue; p.o.position.copy(p.taban).addScaledVector(new THREE.Vector3(...a.yon).normalize(), a.mesafe * u); if (a.opaklikAcik !== undefined) for (const m of p.mal) { m.m.opacity = m.tam + (a.opaklikAcik - m.tam) * u; m.m.transparent = u > 0 || m.tam < 1; m.m.depthWrite = m.m.opacity > 0.98; } p.o.traverse((q) => { if ((q as THREE.Mesh).isMesh && a.opaklikAcik !== undefined) q.castShadow = u < 0.5; }); }
    const s = y.el.querySelector<HTMLInputElement>('[data-ac]'); if (s && document.activeElement !== s) s.value = String(u);
  }
  const hud = (y: Yer) => { if (y.model) hudYaz(y.el.querySelector<HTMLElement>('[data-model-ic]')!, y.model.hud()); };
  for (const y of yerler) {
    y.el.querySelectorAll<HTMLInputElement>('[data-kay]').forEach((e) => { const kt = bilesenBul(y.el.dataset.bilesen!).kaydiricilar!.find((s) => s.id === e.dataset.kay)!, yaz = () => { e.parentElement!.querySelector('b')!.textContent = kt.yaz(Number(e.value)); }; e.value = String(kt.varsayilan); yaz(); e.addEventListener('input', () => { yaz(); y.model?.secenek(kt.id, e.value); hud(y); golge(); iste(); }); });
    y.el.querySelectorAll<HTMLButtonElement>('[data-sec]').forEach((b) => b.addEventListener('click', () => { b.parentElement!.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); y.model?.secenek(b.dataset.sec!, b.dataset.deger!); hud(y); iste(); }));
    y.el.querySelector<HTMLInputElement>('[data-ac]')?.addEventListener('input', (e) => { elleAc = y; acUygula(y, Number((e.target as HTMLInputElement).value)); golge(); iste(); });
    // Sekmeler: kart içinde aşağı kaydırma yerine
    const sek = [...y.el.querySelectorAll<HTMLElement>(':scope > [data-ic] > [data-sekme]')], cubuk = y.el.querySelector<HTMLElement>('[data-cubuk]')!;
    const goster = (i: number) => { sek.forEach((s, j) => (s.hidden = i !== j)); [...cubuk.children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); y.el.scrollTop = 0; };
    sek.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'yz-sekme'; b.textContent = s.dataset.sekme!; b.addEventListener('click', () => goster(i)); cubuk.append(b); }); goster(0); cubuk.hidden = sek.length < 2;
  }

  // ---- Kamera: hedef, uzaklık, açı ----
  // Bütün kart: kart ve bu sayfanın kart dışındaki yerleri (adaptör)
  const solu = Math.min(-k.en / 2, ...yerler.map((y) => y.x - (y.x < -k.en / 2 ? 34 : 0))), genis = (k.en / 2 - solu) / k.en;
  const bas = { x: (solu + k.en / 2) / 2, y: -2, z: 0, r: 330, az: -90, yuk: 62 }; const sim = { ...bas }, hed = { ...bas }; let odak: Yer | null = null, elleAc: Yer | null = null, kay = 0, kayH = 0;
  const genelR = () => { const a = kamera.aspect, h = Math.tan(16 * RAD); return Math.max((k.en * genis * 0.56) / (h * a), (k.boy * 0.6) / h); };
  const yuzde = (e: HTMLElement) => (e.offsetWidth + 28) / Math.max(1, kap.clientWidth);
  function odakla(y: Yer | null) {
    if (odak === y) return; if (odak) { odak.el.classList.remove('acik'); odak.model?.calistir(false); } odak = y; elleAc = null; kok.toggleAttribute('data-odak', !!y); ipucu(null);
    if (y) { modelKur(y); y.el.classList.add('acik'); y.model?.calistir(true); if (!animAcik()) y.model?.adim(0.8); } kayH = y ? yuzde(y.el) / 2 : 0;
    onuAc(); yerler.forEach((q) => q.etiket.setAttribute('aria-pressed', String(q === y))); golge(); iste();
  }
  /** Yaklaşılan parçanın önünü kapatan komşu, odak bitene kadar çekilir. */
  function onuAc() { for (const q of komsular) { if (!q.kok) continue; const u = odak ? q.v.x - odak.x : 0, v = odak ? q.v.y - odak.y : 0; q.kok.visible = !odak || Math.hypot(u, v) > odak.r * 0.5 || u * Math.cos(odak.az * RAD) + v * Math.sin(odak.az * RAD) < 4; } }
  function git(y: Yer) { Object.assign(hed, { x: y.x, y: y.y, z: y.z, r: y.r, az: y.az, yuk: y.yuk }); odakla(y); if (!animAcik()) Object.assign(sim, hed); iste(); }
  function karta() { Object.assign(hed, bas, { r: genelR() }); odakla(null); if (!animAcik()) Object.assign(sim, hed); iste(); }
  function kameraYaz() {
    const c = Math.cos(sim.yuk * RAD); kamera.position.set(sim.x + sim.r * c * Math.cos(sim.az * RAD), sim.y + sim.r * c * Math.sin(sim.az * RAD), sim.z + sim.r * Math.sin(sim.yuk * RAD)); kamera.near = Math.max(0.2, sim.r * 0.04); kamera.far = sim.r + 900; const w = kap.clientWidth, h = kap.clientHeight; kamera.setViewOffset(w, h, Math.round(kay * w), 0, w, h); kamera.lookAt(sim.x, sim.y, sim.z); kamera.updateMatrixWorld();
  }
  function golge() { const r = Math.min(150, Math.max(12, sim.r * 0.62)); gunes.target.position.set(sim.x, sim.y, 0); gunes.position.set(sim.x - 60, sim.y - 70, 170); const c = gunes.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 20; c.far = 420; c.updateProjectionMatrix(); gunes.shadow.normalBias = r * 0.0012; renderer.shadowMap.needsUpdate = true; }

  // ---- Etiketler ----
  const v3 = new THREE.Vector3();
  function etiketYaz() {
    const w = kap.clientWidth, h = kap.clientHeight, ust_ = 64; const konmus: [number, number, number, number][] = [];
    for (const y of yerler) {
      const g = odak ? 0 : 1; y.etiket.classList.toggle('gizli', !g); if (!g) continue;
      v3.set(y.ex, y.ey, Number(y.el.dataset.tepe ?? 8)).project(kamera); const bw = y.etiket.offsetWidth || 120, bh = y.etiket.offsetHeight || 40; let ex = (v3.x * 0.5 + 0.5) * w - bw / 2, ey = (-v3.y * 0.5 + 0.5) * h - bh - 8;
      for (let i = 0; i < 6; i++) { const c = konmus.find(([a, b, m, n]) => ex < a + m + 4 && ex + bw > a - 4 && ey < b + n + 4 && ey + bh > b - 4); if (!c) break; ey = c[1] - bh - 5; }
      konmus.push([ex, ey, bw, bh]); y.etiket.style.transform = `translate(${ex.toFixed(1)}px,${ey.toFixed(1)}px)`; y.etiket.classList.toggle('disarida', ex < -bw || ex > w || ey < ust_ - bh || ey > h);
    }
    for (const q of komsular) { // komşu etiketi yer bulamazsa çekilir
      q.e.classList.toggle('gizli', !!odak); if (odak) continue; v3.set(q.v.x, q.v.y, q.v.tepe ?? 8).project(kamera); const bw = q.e.offsetWidth || 34, bh = q.e.offsetHeight || 22, ex = (v3.x * 0.5 + 0.5) * w - bw / 2, ey = (-v3.y * 0.5 + 0.5) * h - bh / 2;
      const dolu = konmus.some(([a, b, m, n]) => ex < a + m + 3 && ex + bw > a - 3 && ey < b + n + 3 && ey + bh > b - 3); if (!dolu) konmus.push([ex, ey, bw, bh]); q.e.style.transform = `translate(${ex.toFixed(1)}px,${ey.toFixed(1)}px)`; q.e.classList.toggle('disarida', dolu || ex < 0 || ex + bw > w || ey < ust_ || ey + bh > h);
    }
  }

  // ---- Fiş ve ışık ----
  let olayEki: Olay | null = null, takili = true, V: number = L.LAMBA.V0, fisU = 0, cekildi = 0; const olay = kok.querySelector<HTMLElement>('[data-olay]')!;
  const lam = { R: L.LAMBA.R as number, C: L.LAMBA.C as number, sokulu: false, /** R1'in yeri boş ya da LED yanık: akım yok */ bos: false, yanik: false };
  const akimI = () => (lam.bos || lam.yanik ? 0 : L.akim(V, lam.R)); const Cc = () => (lam.sokulu ? 0 : lam.C);
  const fazlar = { giris: 0, isik: 0 }; const NOK = 26;
  const yolKur = (n: N[]) => { const b = [0]; for (let i = 1; i < n.length; i++) b.push(b[i - 1] + Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1])); return (s: number, v: THREE.Vector3) => { const u = s * b[b.length - 1]; let i = 1; while (i < b.length - 1 && b[i] < u) i++; const t = (u - b[i - 1]) / (b[i] - b[i - 1] || 1); v.set(n[i - 1][0] + (n[i][0] - n[i - 1][0]) * t, n[i - 1][1] + (n[i][1] - n[i - 1][1]) * t, 0.5); }; };
  const yollar = { giris: yolKur(k.yol.giris), isik: yolKur(k.yol.isik) };
  const nokG = new THREE.InstancedMesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshBasicMaterial({ color: sozluk.aki, toneMapped: false }), NOK * 2); nokG.frustumCulled = false; sahne.add(nokG); const mt = new THREE.Matrix4();
 
  function lambaYaz() {
    const I = akimI(); cevre.lamba.isik(L.parlaklik(I)); cevre.fis.cek(fisU);
    let n = 0; const koy = (f: (s: number, v: THREE.Vector3) => void, faz: number, adet: number) => { for (let i = 0; i < adet; i++) { f((i / adet + faz) % 1, v3); nokG.setMatrixAt(n++, mt.makeTranslation(v3)); } };
    if (takili) koy(yollar.giris, fazlar.giris, 14); if (I > 2e-6) koy(yollar.isik, fazlar.isik, 24); nokG.count = n; nokG.instanceMatrix.needsUpdate = true;
    const d = new Date(); cevre.saat.yaz(olayEki?.ekran?.() ?? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    kok.querySelectorAll<HTMLElement>('[data-lv]').forEach((e) => { const m = e.dataset.lv; e.textContent = m === 'v' ? `${ondalik(V, 1)} V` : m === 'i' ? birimYaz(I, 'A') : m === 'tau' ? (Cc() ? birimYaz(lam.R * lam.C, 's') : '0 s') : m === 'son' ? (Cc() ? birimYaz(L.sonmeSuresi(lam.R, lam.C), 's') : 'hemen') : ''; });
    kok.querySelectorAll<HTMLButtonElement>('[data-fis]').forEach((b) => (b.textContent = takili ? 'Fişi çek' : 'Fişi tak'));
  }
  function fisDegis() { takili = !takili; cekildi = 0; olay.dataset.durum = takili ? 'takili' : 'cekili'; if (!animAcik()) { fisU = takili ? 0 : 1; if (takili) V = L.LAMBA.V0; else V = L.LAMBA.Vf; lambaYaz(); } iste(); }
  kok.querySelectorAll('[data-fis]').forEach((b) => b.addEventListener('click', fisDegis));
  const logK = (s: string, f: (v: number) => void, yaz: (v: number) => string) => kok.querySelectorAll<HTMLInputElement>(s).forEach((e) => { const g = () => { const v = 10 ** Number(e.value); f(v); e.parentElement!.querySelector('b')!.textContent = yaz(v); lambaYaz(); iste(); }; e.addEventListener('input', g); g(); });
  kok.querySelectorAll<HTMLInputElement>('[data-sok]').forEach((e) => e.addEventListener('change', () => { lam.sokulu = e.checked; const c1 = yerler.find((y) => y.id === e.dataset.sok); if (c1?.kok) c1.kok.visible = !e.checked; golge(); iste(); }));
  kok.querySelectorAll<HTMLButtonElement>('[data-git]').forEach((b) => b.addEventListener('click', () => { const y = yerler.find((q) => q.id === b.dataset.git); if (y) git(y); }));
  // Ayırma aracındaki uzunluk kaydırıcısı çipin yanındaki kondansatörü gerçekten uzaklaştırır
  kok.querySelectorAll<HTMLInputElement>('[data-uzat] [data-g="uz"]').forEach((e) => { const y = yerler.find((q) => q.id === e.closest<HTMLElement>('[data-uzat]')!.dataset.uzat); const f = () => { if (!y?.kok) return; y.kok.position.y = y.y + Number(e.value) - 2; golge(); iste(); }; e.addEventListener('input', f); });

  // ---- Fare ----
  const isin = new THREE.Raycaster(), fare = new THREE.Vector2(), duz = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0); let bs: { x: number; y: number; d: number; dn: boolean } | null = null;
  const nereye = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); fare.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); isin.setFromCamera(fare, kamera); return isin.ray.intersectPlane(duz, new THREE.Vector3()); };
  const parcaBul = () => { if (!odak?.kok || !odak.tanim) return null; const h = isin.intersectObject(odak.kok, true).find((a) => (a.object as THREE.Mesh).isMesh && a.object.userData.parca && ((a.object as THREE.Mesh).material as THREE.Material).opacity > 0.2); return h ? odak.tanim.parcalar.find((p) => p.id === h.object.userData.parca)! : null; };
  const ip = kok.querySelector<HTMLElement>('[data-ipucu]')!;
  function ipucu(p: { ad: string; cumle: string } | null, e?: PointerEvent) { ip.hidden = !p; if (!p || !e) return; ip.querySelector('b')!.textContent = p.ad; ip.querySelector('span')!.textContent = p.cumle; const r = kap.getBoundingClientRect(); ip.style.transform = `translate(${Math.min(e.clientX - r.left + 18, r.width - 320)}px,${Math.min(e.clientY - r.top + 16, r.height - 130)}px)`; }
  function sinirla() { hed.r = kis(hed.r, 9, genelR() * 1.12); hed.x = kis(hed.x, solu, k.en / 2); hed.y = kis(hed.y, -k.boy / 2, k.boy / 2); hed.yuk = kis(hed.yuk, 8, 88); if (!animAcik()) Object.assign(sim, hed); iste(); }
  el.addEventListener('pointerdown', (e) => { bs = { x: e.clientX, y: e.clientY, d: 0, dn: !!odak || e.button === 2 }; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; ipucu(null); });
  el.addEventListener('pointermove', (e) => {
    if (bs) { const dx = e.clientX - bs.x, dy = e.clientY - bs.y; bs.d += Math.abs(dx) + Math.abs(dy); bs.x = e.clientX; bs.y = e.clientY; if (bs.dn) { hed.az -= dx * 0.35; hed.yuk += dy * 0.25; } else { const m = (2 * sim.r * Math.tan(16 * RAD)) / kap.clientHeight, c = Math.cos(sim.az * RAD), s = Math.sin(sim.az * RAD), f = (dy * m) / Math.max(0.35, Math.sin(sim.yuk * RAD)); hed.x += dx * m * s - f * c; hed.y += -dx * m * c - f * s; } sinirla(); return; }
    const p = nereye(e); const par = parcaBul(); if (par) { ipucu(par, e); el.style.cursor = 'help'; } else { ipucu(null); el.style.cursor = !odak && p && enYakin(p.x, p.y) ? 'pointer' : 'grab'; }
  });
  const enYakin = (x: number, y: number) => yerler.map((q) => ({ q, d: Math.hypot(q.ex - x, q.ey - y) })).filter((a) => a.d < Math.max(7, Number(a.q.el.dataset.alan ?? 8))).sort((a, b) => a.d - b.d)[0]?.q ?? null;
  const birak = (e: PointerEvent) => { const t = bs; bs = null; el.style.cursor = 'grab'; if (!t || t.d > 6) return; const p = nereye(e); if (parcaBul()) return; const y = p && enYakin(p.x, p.y); if (y && y !== odak) git(y); };
  el.addEventListener('pointerup', birak); el.addEventListener('pointercancel', () => (bs = null)); el.addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('pointerleave', () => ipucu(null));
  const teker = (e: WheelEvent) => {
    if ((e.target as HTMLElement).closest('[data-yer]')) return; e.preventDefault(); const c = Math.exp(kis(e.deltaY, -120, 120) * 0.0022), p = nereye(e);
    if (odak) { hed.r *= c; if (hed.r > odak.r * 2.1) { hed.az = bas.az; hed.yuk = 52; odakla(null); } sinirla(); return; }
    const once = hed.r; hed.r = kis(hed.r * c, 9, genelR() * 1.12); if (p && c < 1) { const f = 1 - hed.r / once; hed.x += (p.x - hed.x) * f; hed.y += (p.y - hed.y) * f; } if (c > 1) { const u = kis((hed.r - 120) / (genelR() - 120), 0, 1) * 0.12; hed.x += (bas.x - hed.x) * u; hed.y += (bas.y - hed.y) * u; hed.yuk += (bas.yuk - hed.yuk) * u; }
    if (c < 1) { const y = enYakin(hed.x, hed.y); if (y && hed.r < y.r * 1.7) git(y); } sinirla();
  };
  kap.addEventListener('wheel', teker, { passive: false });
  const tus = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,textarea,select') || kok.hasAttribute('data-duz')) return; const a = hed.r * 0.12, y: Record<string, [number, number]> = { ArrowLeft: [-a, 0], ArrowRight: [a, 0], ArrowUp: [0, a], ArrowDown: [0, -a] }; if (e.key === 'Escape') karta(); else if (y[e.key]) { e.preventDefault(); if (odak) { hed.az += y[e.key][0] ? Math.sign(y[e.key][0]) * 12 : 0; hed.yuk += Math.sign(y[e.key][1]) * 8; } else { hed.x += y[e.key][0]; hed.y += y[e.key][1]; } sinirla(); } };
  document.addEventListener('keydown', tus);
  kok.querySelectorAll('[data-karta]').forEach((b) => b.addEventListener('click', karta));

  // ---- Döngü ----
  let kare = 0, son = 0, yavas = 0.016, denetim = false, sayac = 0;
  function iste() { if (!kare && !denetim && !document.hidden && !kok.hasAttribute('data-duz')) { son = performance.now(); kare = requestAnimationFrame(dongu); } }
  function ilerle(dt: number): boolean {
    let s = false; const a = 1 - Math.exp(-dt * 5.2);
    let fark = 0; for (const n of ['x', 'y', 'z', 'r', 'az', 'yuk'] as const) { const d = hed[n] - sim[n]; fark = Math.max(fark, Math.abs(d) / (n === 'az' || n === 'yuk' ? 40 : sim.r * 0.5)); sim[n] += n === 'r' ? sim.r * (Math.pow(hed.r / sim.r, a) - 1) : d * a; } const ky = kayH - kay; kay += ky * a;
    if (fark > 0.0006 || Math.abs(ky) > 0.0008) { s = true; if (++sayac % 6 === 0) golge(); } else if (sayac) { sayac = 0; golge(); }
    for (const y of yerler) { const h = y === odak ? 1 : 0; if (y.model && y !== elleAc && Math.abs(y.ac - h) > 0.001) { acUygula(y, !animAcik() || Math.abs(y.ac - h) < 0.01 ? h : y.ac + (h - y.ac) * (1 - Math.exp(-dt * 3.4))); s = true; golge(); } }
    if (animAcik()) {
      if (odak?.model) { odak.model.adim(dt); hud(odak); s = true; }
      const I = akimI(); V = L.adim(V, dt, takili, lam.R, Cc()); const fh = takili ? 0 : 1; if (Math.abs(fisU - fh) > 0.002) fisU += (fh - fisU) * (1 - Math.exp(-dt * 6)); fazlar.giris = (fazlar.giris + dt * 0.16) % 1; fazlar.isik = (fazlar.isik + dt * 0.13 * Math.min(2.4, Math.pow(I / 1e-3, 0.7))) % 1;
      if (olayEki?.adim?.(dt)) s = true;
      if (!takili) { cekildi += dt; if (cekildi > 1.6 && olay.dataset.durum === 'cekili') olay.dataset.durum = Cc() ? 'soru' : 'sokulu'; }
      lambaYaz(); if (takili || I > 2e-6 || cekildi < 2) s = true;
    }
    return s;
  }
  function ciz() { kameraYaz(); etiketYaz(); renderer.render(sahne, kamera); }
  function dongu(t: number) {
    kare = 0; const dt = Math.min(0.1, Math.max(0, (t - son) / 1000)) /* ağır model kurulurken kare damgası geride kalabiliyor */; son = t; const s = ilerle(dt); ciz();
    yavas += (dt - yavas) * 0.06; if (yavas > 0.024 && oran > 0.75) { oran = Math.max(0.75, oran - 0.25); yavas = 0.016; renderer.setPixelRatio(oran); boyutla(); }
    if (s && !kare && !denetim && !document.hidden) kare = requestAnimationFrame(dongu);
  }
  function boyutla() { const w = kap.clientWidth, h = kap.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); kamera.aspect = w / h; kamera.updateProjectionMatrix(); if (odak) kayH = yuzde(odak.el) / 2; iste(); }
  const ro = new ResizeObserver(() => { boyutla(); if (!odak && hed.r > 200) { hed.r = genelR(); iste(); } }); ro.observe(kap);
  /** Yüzey açıkken sayfa kaymaz ve arkadaki sahne çizilmez. */
  function arkaDur(a: boolean) { const h = document.documentElement; h.toggleAttribute('data-yuzey', a); if (a) h.dataset.onSahne = ''; else delete h.dataset.onSahne; window.dispatchEvent(new Event('uzayli:on-sahne')); }
  const gorun = () => iste(); document.addEventListener('visibilitychange', gorun); window.addEventListener('uzayli:ayar', gorun);
  kok.querySelectorAll('[data-duz-dugme]').forEach((b) => b.addEventListener('click', () => { const d = kok.toggleAttribute('data-duz'); arkaDur(!d); window.scrollTo(0, 0); if (!d) requestAnimationFrame(() => { boyutla(); iste(); }); }));
  arkaDur(true);
  olayEki = olayKur({ kok, olay, lam, cevre, yerler, yenile: () => { for (const y of yerler) if (y.el.dataset.vekil) acUygula(y, y.ac); lambaYaz(); golge(); iste(); }, ac: (y) => acUygula(y, y.ac) });

  logK('[data-lam-r]', (v) => (lam.R = v), (v) => birimYaz(v, 'Ω')); logK('[data-lam-c]', (v) => (lam.C = v), (v) => birimYaz(v, 'F'));
  boyutla(); Object.assign(sim, bas, { r: genelR() }); Object.assign(hed, sim); golge(); lambaYaz(); iste();
  // Modeller birer birer: ilk görüntü beklemesin
  const sirada = [...yerler], kSira = [...komsular]; let zaman = 0; const kurSira = () => { const y = sirada.shift(); if (y) modelKur(y); else { const q = kSira.shift(); if (!q) return; komsuKur(q); } iste(); zaman = window.setTimeout(kurSira, 30); }; zaman = window.setTimeout(kurSira, 60);

  const ilk = yerler.find((y) => y.id === location.hash.slice(1)); if (ilk) git(ilk);

  (kok as HTMLElement & { __kart?: unknown }).__kart = { atla: (sn: number) => { denetim = true; for (let i = 0; i < sn * 30; i++) ilerle(1 / 30); golge(); ciz(); }, git: (id: string) => git(yerler.find((y) => y.id === id)!), bilgi: () => renderer.info.render, kamera: () => ({ sim: { ...sim }, hed: { ...hed }, kay, kayH }) };
  ayrilirkenYap(() => {
    denetim = true; cancelAnimationFrame(kare); clearTimeout(zaman); ro.disconnect(); document.removeEventListener('visibilitychange', gorun); window.removeEventListener('uzayli:ayar', gorun); document.removeEventListener('keydown', tus); arkaDur(false);
    olayEki?.yokEt?.(); for (const y of yerler) y.model?.yokEt(); for (const q of komsular) q.model?.yokEt(); sahne.traverse((a) => { const m = a as THREE.Mesh; m.geometry?.dispose(); for (const x of ([] as THREE.Material[]).concat(m.material ?? [])) { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); } }); ortam.dispose(); renderer.dispose(); el.remove();
  });
}
