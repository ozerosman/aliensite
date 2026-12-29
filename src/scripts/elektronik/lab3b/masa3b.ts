// 3B LABORATUVAR MASASI (v0.85.0): tahta, 13 parça, teller, güç kaynağı, sinyal üreteci, osiloskop, multimetre, şema, kayıt, hazır devreler. Devreyi lab/ çözer; burada yalnız görüntü ve el var.
// Masadan sürükle: çevir · tahtanın boş yerinden sürükle: kaydır · tekerlek: yaklaş · delikten sürükle: tel çek · R: seçili parçayı döndür. Yalnız bir şey değişince ya da akım yürürken çizilir.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { V, kis } from '../tezgah3b/kit';
import { animAcik } from '../../ayarlar.js';
import { ayrilirkenYap } from '../../sayfa';
import { CIPLER } from '../led-fizik.ts';
import { adP, bosMasa, varsayilanMultimetre, dugmeKapali, degerOku, degerYaz, seramikKod, type Iz, type Masa, type Multimetre, type Parca, type ParcaTur, type Tel, type Uc } from '../lab/devre.ts';
import { HAZIRLAR, hazirKur } from '../lab/hazir.ts';
import { ayir, boyKolon, gecerli, seritDelikleri, seritId, tumDelikler, type Boy } from '../lab/kart.ts';
import { TEL_RENKLERI, baglantiMetni, baglantidanMasa, kaydet, kayitSil, kayitlar, metindenMasa, metne } from '../lab/kayit.ts';
import { multimetreOlc, type MultimetreSonuc } from '../lab/multimetre.ts';
import { TDIV, VDIV, otoAyar } from '../lab/oto-ayar.ts';
import { semaCiz } from '../lab/sema.ts';
import { devreLedIleCoz, type LedDurum } from '../lab/led-durum.ts';
import { telAkimlari } from '../lab/tel-akimi.ts';
import { direncOku, isikLx, isikNe, isikYaz, sicaklikC, transistorDurumlari, transistorTanilari, ucBacakli, type TransistorDurum } from '../lab/yari-iletken.ts';
import { AD, RAF, VARSAYILAN, dondur, kaydir, rafBacak, satirNo, ucBos, yeniId, yeniTelId, yerGecerli } from '../lab/yerlesim.ts';
import { MASA_Y, TEL_RENK, ag, anahtar, delikYeri, kaynakModeli, kisaBilgi, model, std, pilZ, tahtaKutu, tahtalar, telEgrisi, type Model } from './model';
import { PROB_EV, multimetreModeli, osiloskopModeli, probModeli, sonrakiKip, uretecModeli } from './aletler';

const GRUP = 'Direnç, kondansatör, bobin, diyot', SON = 'felektron-lab-son';
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, at: Record<string, string> = {}, ...c: (Node | string)[]) => { const e = document.createElement(tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...c); return e; };
const sayi = (x: number, birim: string) => degerYaz(Number(x.toPrecision(3)), birim).replace('-', '−');

export function masa3bKur(kok: HTMLElement) {
  const q = <E extends HTMLElement>(s: string) => kok.querySelector<E>(s)!, tuval = q<HTMLCanvasElement>('[data-tuval]'), tip = q('[data-tip]'), kart = q('[data-kart]'), soz = q('[data-soz]'), taniEl = q('[data-tani]'), sec_ = q<HTMLSelectElement>('[data-hazirlar]');
  const cizer = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, powerPreference: 'high-performance' }); cizer.toneMapping = THREE.ACESFilmicToneMapping; cizer.shadowMap.enabled = true; cizer.shadowMap.type = THREE.PCFSoftShadowMap;
  const sahne = new THREE.Scene(), pm = new THREE.PMREMGenerator(cizer), oda = pm.fromScene(new RoomEnvironment(), 0.04); sahne.environment = oda.texture; sahne.environmentIntensity = 0.36; pm.dispose();
  const kam = new THREE.PerspectiveCamera(28, 1, 1, 500), L = new THREE.SpotLight('#fff0d8', 2.1, 0, 0.62, 0.8, 0); L.position.set(-22, 62, 30); L.castShadow = true; L.shadow.mapSize.set(4096, 4096); L.shadow.bias = -0.0003; L.shadow.normalBias = 0.04; L.shadow.camera.near = 30; L.shadow.camera.far = 130; sahne.add(L, L.target, new THREE.HemisphereLight('#e2ebff', '#2a2622', 0.25));

  // raf resimleri: gerçek modellerden, açılışta bir kez
  const raf = q('[data-raf]');
  { cizer.setPixelRatio(1); cizer.setSize(200, 130, false); const k = new THREE.PerspectiveCamera(24, 200 / 130, 1, 100), is = new THREE.DirectionalLight('#fff', 2); is.position.set(-4, 9, 6); sahne.add(is);
    for (const tur of RAF) { const y = tur === 'PIL', b = tur === 'BTN' ? ['15e', '15f'] : tur === 'POT' ? ['13e', '15e', '17e'] : ucBacakli(tur) ? ['14e', '15e', '16e'] : tur === 'R' || tur === 'L' || tur === 'D' ? ['13e', '17e'] : ['14e', '16e'], md = model({ id: 'x1', tur, ...VARSAYILAN[tur], bacak: y ? ['12e', '18e'] : b }); md.g.traverse((o) => { if (o.userData.yazi && o.position.y < 0.1) o.visible = false; }); sahne.add(md.g);
      const c = tur === 'BTN' ? V(-0.5, 0.8, 0) : y ? V(-22, 0, 13) : V(-0.5, tur === 'LED' || tur === 'CE' ? 2.1 : tur === 'R' || tur === 'L' || tur === 'D' ? 0.4 : 1.3, -1.5); k.position.copy(c).add(V(0.5, 0.6, 1).normalize().multiplyScalar(y ? 62 : tur === 'LED' || tur === 'CE' ? 15 : 12)); k.lookAt(c); cizer.render(sahne, k);
      raf.append(h('button', { type: 'button', class: 'm3-karo', 'data-tur': tur, 'aria-label': `${AD[tur]}: sürükle ya da Enter ile tak` }, h('img', { src: tuval.toDataURL(), alt: '', draggable: 'false' }), AD[tur].replace(/ kondansatör| pil/, '').replace('Sürgülü anahtar', 'Anahtar').replace('Potansiyometre', 'Pot'))); sahne.remove(md.g); }
    sahne.remove(is); cizer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); }

  // ------------------------------------------------------------ duran şeyler
  const masaZ = ag(new THREE.PlaneGeometry(400, 400), std('#24211e', 0.78), 0, MASA_Y, 0); masaZ.rotation.x = -Math.PI / 2; masaZ.receiveShadow = true; const ps = kaynakModeli(), gen = uretecModeli(), osk = osiloskopModeli(), mmM = multimetreModeli(); sahne.add(masaZ, ps.g, gen.g, osk.g, mmM.g);
  const jak: Record<string, THREE.Vector3> = { ...ps.jak, ...gen.jak, ...osk.jak }, jg: Record<string, THREE.Object3D> = { ...ps.jg, ...gen.jg, ...osk.jg }, alet = { kaynak: ps.g, uretec: gen.g, osk: osk.g, mm: mmM.g };
  type ProbAd = 'kirmizi' | 'siyah'; const probG = { kirmizi: probModeli('kirmizi'), siyah: probModeli('siyah') }, probT: Record<ProbAd, THREE.Mesh | null> = { kirmizi: null, siyah: null }; sahne.add(probG.kirmizi, probG.siyah);
  let boy: Boy = 'yarim', tahtaG: THREE.Group | null = null, kutu = tahtaKutu();
  const isiklar = Array.from({ length: 3 }, () => { const l = new THREE.PointLight('#fff', 0, 0, 1.7); sahne.add(l); return l; });
  const gParca = new THREE.Group(), gTel = new THREE.Group(), gSerit = new THREE.Group(), gGecici = new THREE.Group(); sahne.add(gParca, gTel, gSerit, gGecici);
  const NB = 700, bon = new THREE.InstancedMesh(new THREE.SphereGeometry(0.25, 14, 10), std('#ffe08a', 0.4, 0, { emissive: '#ffb52e', emissiveIntensity: 1.3 }), NB); bon.count = 0; bon.frustumCulled = false; sahne.add(bon);

  // ------------------------------------------------------------ durum
  let m: Masa = bosMasa(), iz: Iz | null = null, mmS: MultimetreSonuc | null = null, telK: Map<string, number>[] | null = null, dalgali = false, an_ = 0, vurgu: string | null = null, semaAcik = false, led = new Map<string, LedDurum>(), tr = new Map<string, TransistorDurum>(), telI = new Map<string, number>(), volt: (d: string) => number | null = () => null;
  const mmD = (): Multimetre => (m.mm ??= varsayilanMultimetre());
  let sec: { k: 'p' | 't' | 'k'; id: string } | null = null, akimAcik = false, renk = 'kirmizi', ust: { t: { x: number; z: number; r: number; az: number; el: number } } | null = null; const geri: string[] = [], ileri: string[] = [];
  const parcaM = new Map<string, Model & { an: string; y: number; hy: number }>(), telM = new Map<string, { an: string; o: THREE.Mesh; kalin: THREE.Mesh; uc: THREE.Mesh[]; e: THREE.CatmullRomCurve3; L: number; s: number }>();
  const anla = () => { geri.push(metne(m)); if (geri.length > 60) geri.shift(); ileri.length = 0; };
  const jakYeri = (j: string) => jak[j], ucYeri = (u: Uc) => ('d' in u ? delikYeri(u.d) : jakYeri(u.j));
  /** Osiloskobun uçları: kabloları alçaktan gider, ekranın önünü kapatmaz */
  const prob_ = (u: Uc) => 'j' in u && u.j in osk.jak;
  const birak = (o: THREE.Object3D) => { o.traverse((x) => { const w = x as THREE.Mesh; w.geometry?.dispose(); for (const t of Array.isArray(w.material) ? w.material : w.material ? [w.material] : []) { const mp = (t as THREE.MeshStandardMaterial).map; if (mp && !(x as THREE.Sprite).isSprite) mp.dispose(); t.dispose(); } }); o.removeFromParent(); };

  /** Tahtayı seçili boya göre yeniden kurar; ışık ve gölge de ona göre genişler */
  function boyKur() {
    const b = m.boy ?? 'yarim'; if (tahtaG && b === boy) return; boy = b; if (tahtaG) birak(tahtaG); kutu = tahtaKutu(boy); tahtaG = tahtalar(boy); sahne.add(tahtaG); hepsi = tumDelikler(boy).map((d) => ({ d, p: delikYeri(d) })); q<HTMLSelectElement>('[data-boy]').value = boy;
    const cx = (kutu.x0 + kutu.x1) / 2, cz = (kutu.z0 + kutu.z1) / 2, k = boy === 'yarim' ? 1 : 1.45; L.target.position.set(cx - 4, 0, cz); L.position.set(cx - 4 - 22 * k, 62 * k, cz + 30 * k); L.shadow.camera.near = 30 * k; L.shadow.camera.far = 130 * k; L.shadow.camera.updateProjectionMatrix(); L.target.updateMatrixWorld(); if (tuval.clientHeight) { ust = null; q('[data-ust]').setAttribute('aria-pressed', 'false'); bas(); }
  }
  function kur3b() {
    boyKur();
    const p0 = new Set(m.parcalar.map((p) => p.id)), t0 = new Set(m.teller.map((t) => t.id));
    for (const [id, x] of parcaM) if (!p0.has(id)) { birak(x.g); parcaM.delete(id); }
    for (const [id, x] of telM) if (!t0.has(id)) { [x.o, x.kalin, ...x.uc].forEach(birak); telM.delete(id); }
    for (const p of m.parcalar) {
      const a = anahtar(p), e = parcaM.get(p.id); if (e?.an !== a) { if (e) birak(e.g); const n = model(p); n.g.userData.parca = p.id; const y = e?.y ?? 0; n.g.position.y = y; gParca.add(n.g); if (p.tur !== 'BTN') p.bacak.forEach((b, i) => { const c = ag(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 8), new THREE.MeshBasicMaterial()); c.position.copy(delikYeri(b)).setY(0.45); c.visible = false; c.userData.bacak = i; n.g.add(c); }); parcaM.set(p.id, { ...n, an: a, y, hy: e?.hy ?? 0 }); }
      parcaM.get(p.id)!.hal(p, led.get(p.id)?.parlaklik ?? 0);
    }
    for (const t of m.teller) {
      if (('j' in t.a && !jakYeri(t.a.j)) || ('j' in t.b && !jakYeri(t.b.j))) continue;
      const a = JSON.stringify([t.a, t.b, t.renk]), e = telM.get(t.id); if (e?.an === a) continue; if (e) [e.o, e.kalin, ...e.uc].forEach(birak);
      const c = telEgrisi(ucYeri(t.a), ucYeri(t.b), 'j' in t.a, 'j' in t.b, prob_(t.a) || prob_(t.b)), Lc = c.getLength(), o = ag(new THREE.TubeGeometry(c, Math.max(24, Math.round(Lc * 3)), 0.17, 10), std(TEL_RENK[t.renk] ?? '#888', 0.42, 0, { transparent: true })), kalin = ag(new THREE.TubeGeometry(c, 30, 0.5, 6), new THREE.MeshBasicMaterial()); kalin.visible = false; o.castShadow = o.receiveShadow = true;
      const uc = [t.a, t.b].map((u, i) => { const y = ucYeri(u), s = ag(new THREE.CylinderGeometry(0.27, 0.27, 0.75, 14), std('#1c1d20', 0.5)); if ('d' in u) s.position.copy(y).setY(0.42); else { s.position.copy(y); s.rotation.x = Math.PI / 2; } s.castShadow = true; s.userData.uc = i ? 'b' : 'a'; return s; }); for (const x of [o, kalin, ...uc]) { x.userData.tel = t.id; gTel.add(x); }
      telM.set(t.id, { an: a, o, kalin, uc, e: c, L: Lc, s: 0 });
    }
    const yanan = m.parcalar.filter((p) => p.tur === 'LED' && (led.get(p.id)?.parlaklik ?? 0) > 0.02).sort((a, b) => led.get(b.id)!.parlaklik - led.get(a.id)!.parlaklik); isiklar.forEach((l, i) => { const p = yanan[i], x = p && parcaM.get(p.id)?.isik; l.intensity = x ? 9 * led.get(p.id)!.parlaklik : 0; if (x) { l.position.copy(x.yer); l.color.set(x.renk); } });
  }
  function coz() {
    const c = devreLedIleCoz(m), K = c.iz.kurulum, kr = c.iz.kareler.at(-1); led = c.durumlar; tr = transistorDurumlari(m, c.iz); telI = kr ? telAkimlari(m, K, kr.akim) : new Map(); volt = (d) => { const n = K.dugum(d); return kr && n !== undefined && K.ag.has(n) ? kr.v[n] : null; };
    const s = new Map<string, number>(); for (const d of [...m.parcalar.flatMap((p) => p.bacak), ...m.teller.flatMap((t) => [t.a, t.b].flatMap((u) => ('d' in u ? [u.d] : [])))]) s.set(seritId(d), (s.get(seritId(d)) ?? 0) + 1);
    iz = c.iz; telK = null; dalgali = m.uretec.acik && K.uretecEl >= 0 && [m.teller, m.teller].some((t) => t.some((y) => [y.a, y.b].some((u) => 'j' in u && u.j === 'gen+')));
    mmS = multimetreOlc(m); if (mmS.sigortaAtik) mmD().sigortaAtik = true; bip(mmS.kip === 'bip' && mmS.surekli); gen.yaz(m.uretec); osk.yaz(m, c.iz); mmM.yaz(mmS); probKoy();
    const ort = (e: number) => c.iz.kareler.reduce((t, k) => t + k.akim[e], 0) / Math.max(1, c.iz.kareler.length), probVar = m.teller.some((t) => [t.a, t.b].some((u) => 'j' in u && u.j.startsWith('ch')));
    const i = kr && K.kaynakEl >= 0 ? Math.max(0, -ort(K.kaynakEl)) : 0, sinirda = i > m.kaynak.ilim * 0.999, vp = kr && K.kaynakEl >= 0 ? kr.v[K.dugum('ps+')!] - kr.v[K.dugum('ps-')!] : m.kaynak.v; ps.yaz(m.kaynak, vp, i, sinirda);
    const bosta = m.parcalar.filter((p) => p.bacak.filter((b) => (s.get(seritId(b)) ?? 0) < 2).length > (p.tur === 'POT' || p.tur === 'SW' ? 1 : 0));
    const tn = [...(sinirda ? [{ tur: 'uyari', metin: `Kaynak akım sınırında (${sayi(m.kaynak.ilim, 'A')}): gerilimi düşürdü. Kısa devre olabilir.` }] : []), ...c.tani, ...transistorTanilari(m, tr, (d) => (s.get(seritId(d)) ?? 0) > 1), ...mmS.tani.filter((t) => !/akım sınırına/.test(t.metin)), ...c.iz.tani.filter((t) => t.tur !== 'bilgi' && !(bosta.length && /yakınsa/.test(t.metin)) && !(probVar ? /^Düğüm |Devrede toprak yok|açık uç/ : /Prob toprağı|^Düğüm |Devrede toprak yok|açık uç/).test(t.metin))];
    if (bosta.length && !tn.length) tn.push({ tur: 'bilgi', metin: `Bağlanmamış bacağı olan: ${bosta.map(adP).join(', ')}.` });
    taniEl.replaceChildren(...tn.slice(0, 3).map((t) => h('li', { class: 'm3-' + t.tur }, t.metin)));
    kur3b(); kartYaz(); ustYaz(); semaYaz(); iste(); try { localStorage.setItem(SON, metne(m)); } catch { /* sessiz */ }
  }
  /** Sinyal varken bir noktanın ekran süresince gördüğü en küçük ve en büyük gerilim */
  const aralikV = (d: string): [number, number] | null => { const n = iz?.kurulum.dugum(d); if (!iz || n === undefined || !iz.kurulum.ag.has(n) || !iz.kareler.length) return null; let a = Infinity, b = -Infinity; for (const k of iz.kareler) { a = Math.min(a, k.v[n]); b = Math.max(b, k.v[n]); } return [a, b]; };
  let ses: AudioContext | null = null, otuyor = false;
  function bip(v: boolean) { const bas_ = v && !otuyor; otuyor = v; if (!bas_ || !elDegdi) return; try { ses ??= new AudioContext(); const o = ses.createOscillator(), g = ses.createGain(), t = ses.currentTime; o.frequency.value = 2200; g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g).connect(ses.destination); o.start(); o.stop(t + 0.2); } catch { /* sessiz */ } }
  /** Probu yerine koyar: delikteyse eğik durur, boştaysa masada yatar. Kablosu multimetrenin yuvasından gelir. */
  function probKoy(ad?: ProbAd, uc?: THREE.Vector3) {
    for (const r of ['kirmizi', 'siyah'] as const) { const g = probG[r], d = mmD()[r], el_ = r === ad && uc, x = el_ ? uc : d ? delikYeri(d).setY(0.05) : PROB_EV[r], im = `${x.x.toFixed(2)},${x.y.toFixed(2)},${x.z.toFixed(2)}`; if (g.userData.im === im) continue; g.userData.im = im;
      g.position.copy(x); if (d || el_) g.rotation.set(0.42, 0, r === 'siyah' ? 0.5 : 0.2); else g.rotation.set(Math.PI / 2, 0, 0); g.updateMatrixWorld(true); if (probT[r]) birak(probT[r]!); const s = g.localToWorld(V(0, 8.2, 0)), s2 = g.localToWorld(V(0, 10.2, 0)), y = mmM.yuva[r], ust_ = Math.max(1.5, Math.min(7, s.distanceTo(y) * 0.16));
      const c = new THREE.CatmullRomCurve3(d || el_ ? [s, s2, s2.clone().lerp(y, 0.5).setY(ust_), y.clone().add(V(0, 1.6, 1.2)), y.clone()] : [s, V(s.x, MASA_Y + 0.4, 8), V(-45 + (r === 'siyah' ? -1.4 : 0.8), MASA_Y + 0.4, 11.4), y.clone().add(V(0, 1, 3)), y.clone()], false, 'centripetal'), o = ag(new THREE.TubeGeometry(c, 60, 0.2, 10), std(r === 'kirmizi' ? '#c9362c' : '#26282c', 0.45)); o.castShadow = o.receiveShadow = true; sahne.add(o); probT[r] = o; }
  }
  function semaYaz() { const k = q('[data-sema-kutu]'); k.hidden = !semaAcik; if (!semaAcik || !iz) return; const r = semaCiz(m, iz.kurulum, vurgu), c = q('[data-sema-ic]'); if (!r.w) { c.replaceChildren('Devre kurulunca şeması burada çıkar.'); return; } c.innerHTML = `<svg viewBox="0 0 ${r.w} ${r.h}" preserveAspectRatio="xMidYMid meet"><defs><filter id="lb-isik" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="4"/></filter></defs>${r.svg}</svg>`; }

  // ------------------------------------------------------------ kamera
  const hed = { x: -4, y: 0, z: 0, r: 90, az: 0, el: 0.82 }, sim = { ...hed }; let kare = 0, son = 0, bitti = false, ilk = true;
  const kamKoy = (c: typeof hed) => { const e = Math.min(c.el, 1.5706); kam.position.set(c.x + c.r * Math.cos(e) * Math.sin(c.az), c.y + c.r * Math.sin(e), c.z + c.r * Math.cos(e) * Math.cos(c.az)); kam.up.set(0, 1, 0); if (c.el > 1.55) kam.up.set(-Math.sin(c.az), 0, -Math.cos(c.az)); kam.lookAt(c.x, c.y, c.z); kam.updateMatrixWorld(); };
  const sinirla = () => { hed.x = kis(hed.x, -54, kutu.x1 + 6); hed.z = kis(hed.z, -20, kutu.z1 + 6); hed.r = kis(hed.r, 16, 220); hed.el = kis(hed.el, 0.38, 1.5706); };
  /** Verilen noktalar, üst cümle ile alt çubuk arasına sığsın */
  function kadraj(nk: THREE.Vector3[], sag = 0) {
    const H = tuval.clientHeight || 1, r0 = tuval.getBoundingClientRect().top, u0 = 1 - (2 * (soz.getBoundingClientRect().bottom - r0 + 8)) / H, al = -1 + (2 * (r0 + H - q('[data-alt]').getBoundingClientRect().top + 6)) / H, p = V();
    for (let i = 0; i < 24; i++) { kamKoy(hed); let A = 9, B = -9, C = 9, D = -9; for (const v of nk) { p.copy(v).project(kam); A = Math.min(A, p.x); B = Math.max(B, p.x); C = Math.min(C, p.y); D = Math.max(D, p.y); } const t = Math.tan((kam.fov * Math.PI) / 360) * hed.r, dx = ((A + B) / 2 + sag / 2) * t * kam.aspect, dy = (((C + D) / 2 - (u0 + al) / 2) * t) / Math.sin(hed.el); hed.x += dx * Math.cos(hed.az) - dy * Math.sin(hed.az); hed.z += -dx * Math.sin(hed.az) - dy * Math.cos(hed.az); hed.r *= Math.max((B - A) / (1.94 - sag), (D - C) / Math.max(0.3, u0 - al)) ** 0.8; }
  }
  const koseler = () => [V(kutu.x0, 0, kutu.z0), V(kutu.x1, 0, kutu.z0), V(kutu.x0, 0, kutu.z1), V(kutu.x1, 0, kutu.z1)], hepsiN = () => [...koseler(), V(-55, MASA_Y, 11), V(-55, 0, -7), V(-35.7, 15.8, -3), osk.g.localToWorld(V(-15.7, 15.4, 0)), osk.g.localToWorld(V(15.7, 15.4, 0)), ...m.parcalar.filter((p) => p.tur === 'PIL').map((p) => V(-32, MASA_Y, pilZ(p) + 5))];
  const bas = () => { aciTopla(); yakin = false; Object.assign(hed, { y: 0, az: 0, el: 0.82 }); kadraj(hepsiN(), boy === 'yarim' ? 560 / Math.max(900, tuval.clientWidth) : 0); };
  function ustten(v: boolean) { if (v && !ust) { aciTopla(); ust = { t: { ...hed } }; yakin = false; Object.assign(hed, { y: 0, az: 0, el: 1.5706 }); kadraj(koseler()); } else if (!v && ust) { Object.assign(hed, ust.t); ust = null; } q('[data-ust]').setAttribute('aria-pressed', String(!!ust)); iste(); }
  let yakin = false, onceki: typeof hed | null = null;
  /** Osiloskobun ekranına yaklaşır; bir daha çağrılınca eski yere döner */
  function yaklas(v: boolean) {
    if (v === yakin) return; if (!v) { yakin = false; if (onceki) Object.assign(hed, onceki); iste(); return; } aciTopla(); if (ust) { Object.assign(hed, ust.t); ust = null; q('[data-ust]').setAttribute('aria-pressed', 'false'); } onceki = { ...hed }; yakin = true;
    const H = tuval.clientHeight || 1, r0 = tuval.getBoundingClientRect().top, u0 = 1 - (2 * (soz.getBoundingClientRect().bottom - r0 + 4)) / H, al = -1 + (2 * (r0 + H - q('[data-alt]').getBoundingClientRect().top + 6)) / H, t = Math.tan((kam.fov * Math.PI) / 360), r = Math.max((osk.H * 1.02) / (t * (u0 - al)), (osk.W * 1.04) / (2 * t * kam.aspect * 0.62)), s = ((u0 + al) / 2) * t * r;
    Object.assign(hed, { x: osk.orta.x, y: osk.orta.y - s * Math.cos(0.24), z: osk.orta.z + s * Math.sin(0.24), r, az: 0, el: 0.24 }); iste();
  }
  /** Açıyı −π…π arasına çeker; başa dönerken fazladan tur atmasın */
  const aciTopla = () => { const t = Math.round(hed.az / (2 * Math.PI)) * 2 * Math.PI; hed.az -= t; sim.az -= t; };
  let cevir = 0; // basılı tutulan çevirme düğmesi ya da tuşu: −1, 0, 1
  function iste() { if (!kare && !bitti) kare = requestAnimationFrame(dongu); }
  function dongu(t: number) {
    kare = 0; const dt = kis((t - (son || t - 16)) / 1000, 0.001, 0.05); son = t; let canli = false; if (cevir) { hed.az += cevir * dt * 1.7; if (ust) { ust = null; q('[data-ust]').setAttribute('aria-pressed', 'false'); } canli = true; } if (!tuval.clientHeight || document.hidden) { son = 0; return; }
    const e = animAcik() && !ilk ? 1 - Math.exp(-dt * 11) : 1; let f = 0; for (const k of ['x', 'y', 'z', 'r', 'az', 'el'] as const) { const d = hed[k] - sim[k]; sim[k] += d * e; f += Math.abs(d) * (k === 'az' || k === 'el' ? 40 : 1); } if (f > 0.01) canli = true; else Object.assign(sim, hed); ilk = false;
    for (const x of parcaM.values()) if (x.y !== x.hy) { x.y += (x.hy - x.y) * (animAcik() ? 1 - Math.exp(-dt * 20) : 1); if (Math.abs(x.y - x.hy) < 0.01) x.y = x.hy; x.g.position.y = x.y; canli = true; }
    if (akimYuru(dt)) canli = true; kamKoy(sim); cizer.render(sahne, kam); if (canli) iste(); else son = 0;
  }
  const mt = new THREE.Matrix4(), pn = V();
  /** Noktaların hızı akımın logaritmasıyla artar; gerçek sürüklenme hızı değil. Yön artıdan eksiye. */
  function akimYuru(dt: number) {
    let n = 0, var_ = false; if (akimAcik && dalgali && iz?.kareler.length) { telK ??= iz.kareler.map((k) => telAkimlari(m, iz!.kurulum, k.akim)); if (animAcik()) an_ = (an_ + dt / 8) % 1; const i = Math.min(telK.length - 1, Math.floor(an_ * telK.length)); telI = telK[i]; osk.imlec(iz.kareler[i].t / iz.sure); var_ = true; } else osk.imlec(null); if (akimAcik) for (const t of m.teller) { const x = telM.get(t.id), i = telI.get(t.id) ?? 0; if (!x || Math.abs(i) < 1e-5) continue; var_ = true; if (animAcik()) x.s += (Math.sign(i) * dt * (1 + 1.7 * Math.log10(Math.abs(i) / 1e-5))) / x.L; const k = Math.max(2, Math.round(x.L / 1.5)); for (let j = 0; j < k && n < NB; j++) { x.e.getPointAt((((j / k + x.s) % 1) + 1) % 1, pn); if (pn.y > 0.75 || ayrik(t)) bon.setMatrixAt(n++, mt.makeTranslation(pn.x, pn.y, pn.z)); } }
    bon.count = n; bon.instanceMatrix.needsUpdate = true; return var_ && animAcik();
  }
  const ayrik = (t: Tel) => 'j' in t.a || 'j' in t.b;

  // ------------------------------------------------------------ bulma
  const isin = new THREE.Raycaster(), fp = new THREE.Vector2(), duz = new THREE.Plane(V(0, 1, 0), 0);
  const nisan = (e: { clientX: number; clientY: number }) => { const r = tuval.getBoundingClientRect(); fp.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); isin.setFromCamera(fp, kam); };
  const yer = (e: { clientX: number; clientY: number }) => { nisan(e); return isin.ray.intersectPlane(duz, V()); };
  let hepsi: { d: string; p: THREE.Vector3 }[] = [];
  const yakinDelik = (p: THREE.Vector3 | null, esik = 0.6) => { let en: string | null = null, u = esik; if (p) for (const x of hepsi) { const d = Math.hypot(x.p.x - p.x, x.p.z - p.z); if (d < u) { u = d; en = x.d; } } return en; };
  type Hedef = { k: 'parca'; id: string; bacak?: number } | { k: 'tel'; id: string; uc?: 'a' | 'b' } | { k: 'delik'; d: string } | { k: 'jak'; j: string } | { k: 'dg'; id: string } | { k: 'bt'; id: string } | { k: 'alet'; id: AletAd } | { k: 'ekran' } | { k: 'prob'; r: ProbAd } | null;
  type AletAd = keyof typeof alet;
  const DG: Record<string, { o: THREE.Object3D; alet: AletAd; oku: () => number; yap: (ilk: number, dx: number) => void; yaz: () => string }> = {};
  { const k = (id: string, o: THREE.Object3D, al: AletAd, oku: () => number, yap: (ilk: number, dx: number) => void, yaz: () => string) => { DG[id] = { o, alet: al, oku, yap, yaz }; }, b3 = (x: number) => Number(x.toPrecision(2)), adim = (l: number[], ilk: number, dx: number) => l[kis(l.findIndex((v) => v >= ilk * 0.999) + Math.round(dx / 26), 0, l.length - 1)];
    k('kv', ps.kv, 'kaynak', () => m.kaynak.v, (i, d) => { m.kaynak.v = Math.round(kis(i + d * 0.04, 0, 30) * 10) / 10; }, () => degerYaz(m.kaynak.v, 'V')); k('ki', ps.ki, 'kaynak', () => m.kaynak.ilim, (i, d) => { m.kaynak.ilim = b3(kis(i * Math.exp(d * 0.015), 0.001, 3)); }, () => `En çok ${sayi(m.kaynak.ilim, 'A')}`);
    k('gf', gen.dugme.gf, 'uretec', () => m.uretec.f, (i, d) => { m.uretec.f = b3(kis(i * Math.exp(d * 0.018), 1, 1e5)); }, () => sayi(m.uretec.f, 'Hz')); k('gv', gen.dugme.gv, 'uretec', () => m.uretec.vpp, (i, d) => { m.uretec.vpp = b3(kis(i * Math.exp(d * 0.012), 0.01, 10)); }, () => `Tepeden tepeye ${sayi(m.uretec.vpp, 'V')}`); k('go', gen.dugme.go, 'uretec', () => m.uretec.ofset, (i, d) => { m.uretec.ofset = Math.round(kis(i + d * 0.02, -5, 5) * 10) / 10; }, () => `Ofset ${sayi(m.uretec.ofset, 'V')}`);
    for (const [n, c] of [['1', 'ch1'], ['2', 'ch2']] as const) { k('v' + n, osk.dugme['v' + n], 'osk', () => m.osk[c].vdiv, (i, d) => { m.osk[c].vdiv = adim(VDIV, i, d); }, () => `CH${n}: bölme başına ${sayi(m.osk[c].vdiv, 'V')}`); k('k' + n, osk.dugme['k' + n], 'osk', () => m.osk[c].konum, (i, d) => { m.osk[c].konum = Math.round(kis(i + d * 0.025, 0, 8) * 4) / 4; }, () => `CH${n}: sıfır çizgisi alttan ${String(m.osk[c].konum).replace('.', ',')} bölme`); }
    k('td', osk.dugme.td, 'osk', () => m.osk.tdiv, (i, d) => { m.osk.tdiv = adim(TDIV, i, d); }, () => `Bölme başına ${sayi(m.osk.tdiv, 's')}`); k('ts', osk.dugme.ts, 'osk', () => m.osk.tetikSeviye, (i, d) => { m.osk.tetikSeviye = Math.round(kis(i + (d / 80) * m.osk[m.osk.tetikKaynak].vdiv, -50, 50) * 100) / 100; }, () => `Tetik seviyesi ${sayi(m.osk.tetikSeviye, 'V')}`); }
  /** Düğmesi olan küçük işler */
  const BT: Record<string, { o: THREE.Object3D; ad: () => string; yap: () => void }> = {
    an: { o: ps.an, ad: () => (m.kaynak.acik ? 'Kaynağı kapat' : 'Kaynağı aç'), yap: () => { m.kaynak.acik = !m.kaynak.acik; } },
    gan: { o: gen.dugme.gan, ad: () => (m.uretec.acik ? 'Çıkışı kapat' : 'Çıkışı aç'), yap: () => { m.uretec.acik = !m.uretec.acik; } },
    gs: { o: gen.dugme.gs, ad: () => 'Dalga biçimi: kare, sinüs, üçgen', yap: () => { m.uretec.sekil = ({ kare: 'sin', sin: 'ucgen', ucgen: 'kare' } as const)[m.uretec.sekil]; } },
    oto: { o: osk.dugme.oto, ad: () => 'Sinyale göre ölçekleri kendi seçsin', yap: () => { m.osk = otoAyar(m); } }, ayar: { o: osk.dugme.ayar, ad: () => 'Bütün ayarlar', yap: () => { sec = { k: 'k', id: 'osk' }; } },
    mmk: { o: mmM.kadran, ad: () => 'Kademeyi çevir: V, A, Ω, bip', yap: () => { mmD().kip = sonrakiKip(mmD().kip); sec = { k: 'k', id: 'mm' }; } },
  };
  const nesne = new Map<THREE.Object3D, Exclude<Hedef, null>>(); for (const id in DG) nesne.set(DG[id].o, { k: 'dg', id }); for (const id in BT) nesne.set(BT[id].o, { k: 'bt', id }); for (const j in jg) nesne.set(jg[j], { k: 'jak', j }); for (const r of ['kirmizi', 'siyah'] as const) nesne.set(probG[r], { k: 'prob', r }); for (const id in alet) nesne.set(alet[id as AletAd], { k: 'alet', id: id as AletAd });
  const JAK_AD: Record<string, string> = { 'ps+': 'Kaynağın artı ucu', 'ps-': 'Kaynağın eksi ucu', 'gen+': 'Üretecin çıkışı', 'gen-': 'Üretecin eksi ucu', ch1: 'CH1 probu', ch2: 'CH2 probu', gnd: 'Osiloskobun toprağı' }, ALET_AD: Record<AletAd, string> = { kaynak: 'Güç kaynağı', uretec: 'Sinyal üreteci', osk: 'Osiloskop', mm: 'Multimetre' };
  function bul(e: PointerEvent): Hedef {
    const p = yer(e), ust_ = (o: THREE.Object3D | null, a: string) => { while (o && o.userData[a] === undefined) o = o.parent; return o?.userData[a]; };
    const v = isin.intersectObjects([gParca, gTel, ...Object.values(alet), probG.kirmizi, probG.siyah], true).filter((x) => !(x.object as THREE.Sprite).isSprite && !x.object.userData.golgesiz && !x.object.userData.yazi), gor = v.find((x) => x.object.visible), giz = v.find((x) => !x.object.visible);
    if (gor) { const o = gor.object, t = ust_(o, 'tel'), pr = ust_(o, 'parca'); if (t !== undefined) return { k: 'tel', id: t, uc: o.userData.uc }; if (pr !== undefined && o instanceof THREE.Mesh && o.geometry instanceof THREE.TubeGeometry && m.parcalar.find((y) => y.id === pr)?.tur === 'PIL') { const d = yakinDelik(p, 0.4); if (d && ucBos(m, { d })) return { k: 'delik', d }; } if (pr !== undefined) { const b = v.find((x) => x.object.userData.bacak !== undefined && ust_(x.object, 'parca') === pr), par = m.parcalar.find((y) => y.id === pr)!; return { k: 'parca', id: pr, bacak: b && b.distance < gor.distance + 0.5 && par.tur !== 'Q' && par.tur !== 'M' ? b.object.userData.bacak : undefined }; } if (o.userData.ekran) return { k: 'ekran' }; for (let y: THREE.Object3D | null = o; y; y = y.parent) { const x = nesne.get(y); if (x) return x; } return null; }
    const d = yakinDelik(p, 0.44); if (d && ucBos(m, { d })) return { k: 'delik', d };
    if (giz?.object.userData.tel !== undefined) return { k: 'tel', id: giz.object.userData.tel }; return null;
  }

  // ------------------------------------------------------------ gösterme
  function seritCiz(ds: string[], guc = 0.5) { gSerit.children.slice().forEach(birak); for (const d of new Set(ds.map((x) => seritDelikleri(x, boy)[0]))) { const l = seritDelikleri(d, boy).map(delikYeri), a = l[0], b = l[l.length - 1], y = ag(new THREE.PlaneGeometry(Math.abs(b.x - a.x) + 0.8, Math.abs(b.z - a.z) + 0.8), new THREE.MeshBasicMaterial({ color: '#27a56f', transparent: true, opacity: guc, depthWrite: false }), (a.x + b.x) / 2, 0.02, (a.z + b.z) / 2); y.rotation.x = -Math.PI / 2; gSerit.add(y); } iste(); }
  let ipSon = '';
  function ipucu(e: PointerEvent | null, a = '', b = '') { tip.hidden = !e || !a; if (!e || !a) return; tip.replaceChildren(h('b', {}, a), ...(b ? [h('br'), b] : [])); const r = kok.getBoundingClientRect(); tip.style.transform = `translate(${kis(e.clientX - r.left + 16, 0, r.width - tip.offsetWidth - 8)}px, ${Math.max(0, e.clientY - r.top - tip.offsetHeight - 14)}px)`; }
  const telSoluk = (id: string | null) => { for (const [k, x] of telM) { const o = id && k !== id ? 0.28 : 1; for (const w of [x.o, ...x.uc]) { const mm = w.material as THREE.MeshStandardMaterial; mm.transparent = o < 1; mm.opacity = o; } } };
  const vYaz = (d: string) => { const r = dalgali ? aralikV(d) : null; if (r && r[1] - r[0] > 0.02) return `${sayi(r[0], 'V')} … ${sayi(r[1], 'V')}`; const v = volt(d); return v === null ? '' : `${v.toFixed(2).replace('.', ',').replace('-', '−')} V`; };
  function uzerinde(e: PointerEvent) {
    const x = bul(e), im = JSON.stringify(x); if (im !== ipSon) { ipSon = im; telSoluk(x?.k === 'tel' ? x.id : null); const pr = x?.k === 'parca' ? m.parcalar.find((p) => p.id === x.id) : null; seritCiz(x?.k === 'delik' ? [x.d] : pr ? pr.bacak : [], pr ? 0.28 : 0.5); if ((pr?.id ?? null) !== vurgu) { vurgu = pr?.id ?? null; semaYaz(); } }
    tuval.style.cursor = !x ? 'grab' : x.k === 'delik' || x.k === 'jak' ? 'crosshair' : x.k === 'dg' ? 'ew-resize' : x.k === 'prob' ? 'grab' : x.k === 'ekran' ? (yakin ? 'zoom-out' : 'zoom-in') : 'pointer';
    if (!x) return ipucu(null);
    if (x.k === 'delik') { const v = vYaz(x.d), ray = ayir(x.d)!.k.length === 2; return ipucu(e, `${x.d}${v ? ' · ' + v : ''}`, ray ? 'Bütün ray bağlı' : 'Yeşil beş delik birbirine bağlı'); }
    if (x.k === 'jak') return ipucu(e, JAK_AD[x.j], m.teller.some((t) => [t.a, t.b].some((u) => 'j' in u && u.j === x.j)) ? 'Teli tutup başka deliğe takabilirsin' : 'Buradan tahtaya tel çek'); if (x.k === 'dg') return ipucu(e, DG[x.id].yaz(), 'Sürükle: çevir · Tıkla: değeri yaz'); if (x.k === 'bt') return ipucu(e, BT[x.id].ad()); if (x.k === 'ekran') return ipucu(e, yakin ? 'Geri çekil' : 'Ekrana yaklaş'); if (x.k === 'alet') return ipucu(e, ALET_AD[x.id], 'Tıkla: ayarları aç'); if (x.k === 'prob') return ipucu(e, x.r === 'kirmizi' ? 'Multimetrenin kırmızı ucu' : 'Multimetrenin siyah ucu', mmD()[x.r] ? 'Boşluğa bırakınca yerine döner' : 'Tut, bir deliğe ya da bacağa değdir');
    if (x.k === 'tel') { const i = Math.abs(telI.get(x.id) ?? 0); return ipucu(e, i > 5e-6 ? sayi(i, 'A') : 'Akım yok', x.uc ? 'Ucundan tut, başka deliğe tak' : ''); }
    const p = m.parcalar.find((y) => y.id === x.id)!; ipucu(e, `${kisaBilgi(p)} · ${AD[p.tur]}`, x.bacak !== undefined ? 'Bacağından tut, başka deliğe tak' : tr.get(p.id)?.cumle ?? (p.tur === 'LED' && led.get(p.id)?.ort ? sayi(led.get(p.id)!.ort, 'A') : p.tur === 'BTN' ? (p.renk === 'kal' ? 'Tıkla: basılı kalır, bir daha tıkla: çıkar' : 'Basılı tut') : p.tur === 'SW' ? 'Tıkla: öbür yana kayar' : ''));
  }

  // ------------------------------------------------------------ el
  type El = { k: 'gez'; g: THREE.Vector3 } | { k: 'don'; alet?: AletAd; ekran?: boolean } | { k: 'raf'; tur: ParcaTur; img: HTMLElement; id: string | null } | { k: 'tasi'; id: string; g: THREE.Vector3; ilk: string[]; once: string; oldu: boolean } | { k: 'bacak'; id: string; i: number; ilk: string[]; once: string } | { k: 'tel'; id: string | null; sabit: Uc; hedef: Uc | null; once: string } | { k: 'dg'; id: string; once: string; ilk: number; dx: number } | { k: 'prob'; r: ProbAd; once: string; hedef: string | null } | { k: 'bos' };
  /** Eksi uçtan çıkan tel siyah olsun */
  const telRengi = (u: Uc) => ('j' in u ? ({ 'ps-': 'siyah', 'gen-': 'siyah', gnd: 'siyah', ch1: 'yesil', ch2: 'mavi' } as Record<string, string>)[u.j] ?? renk : renk);
  let elDegdi = false, el: El | null = null, bx = 0, by = 0, yol = 0;
  const kaldir = (id: string, y: number) => { const x = parcaM.get(id); if (x) x.hy = y; };
  function tut(e: PointerEvent) {
    if (el) return; elDegdi = true; bx = e.clientX; by = e.clientY; yol = 0; ipucu(null); tuval.focus({ preventScroll: true });
    if (e.button === 2 || e.shiftKey) { el = { k: 'don' }; } else if (e.button) return; else {
      const x = bul(e), once = metne(m);
      if (!x) { const p = yer(e); el = p && p.x > kutu.x0 && p.x < kutu.x1 && p.z > kutu.z0 && p.z < kutu.z1 ? { k: 'gez', g: p } : { k: 'don' }; }
      else if (x.k === 'delik') el = { k: 'tel', id: null, sabit: { d: x.d }, hedef: null, once };
      else if (x.k === 'jak') { const t = m.teller.find((y) => [y.a, y.b].some((u) => 'j' in u && u.j === x.j)); if (t) { const a = 'j' in t.a && t.a.j === x.j; sec = { k: 't', id: t.id }; el = { k: 'tel', id: t.id, sabit: a ? t.b : t.a, hedef: null, once }; } else el = { k: 'tel', id: null, sabit: { j: x.j }, hedef: null, once }; }
      else if (x.k === 'dg') el = { k: 'dg', id: x.id, once, ilk: DG[x.id].oku(), dx: 0 }; else if (x.k === 'alet') el = { k: 'don', alet: x.id }; else if (x.k === 'ekran') el = { k: 'don', ekran: true }; else if (x.k === 'prob') el = { k: 'prob', r: x.r, once, hedef: null }; else if (x.k === 'bt') { anla(); BT[x.id].yap(); el = { k: 'bos' }; coz(); }
      else if (x.k === 'tel') { sec = { k: 't', id: x.id }; const t = m.teller.find((y) => y.id === x.id)!; el = x.uc ? { k: 'tel', id: t.id, sabit: x.uc === 'a' ? t.b : t.a, hedef: null, once } : { k: 'bos' }; }
      else { sec = { k: 'p', id: x.id }; const p = m.parcalar.find((y) => y.id === x.id)!; if (x.bacak !== undefined) el = { k: 'bacak', id: p.id, i: x.bacak, ilk: p.bacak.slice(), once }; else el = { k: 'tasi', id: p.id, g: yer(e) ?? V(), ilk: p.bacak.slice(), once, oldu: false }; if (p.tur === 'BTN' && p.renk !== 'kal') { p.basili = true; coz(); } }
    }
    tuval.setPointerCapture?.(e.pointerId); tuval.style.cursor = 'grabbing'; kartYaz(); secCiz(); iste();
  }
  /** İşaretçinin altındaki boş uç (delik ya da jak) */
  function ucAl(e: PointerEvent, haric: string, sabit: Uc): Uc | null { const p = yer(e), r = tuval.getBoundingClientRect(); for (const j in jak) { const s = jak[j].clone().project(kam); if (Math.hypot(r.left + ((s.x + 1) / 2) * r.width - e.clientX, r.top + ((1 - s.y) / 2) * r.height - e.clientY) < 24 && ucBos(m, { j }, haric) && !('j' in sabit && sabit.j === j)) return { j }; } const d = yakinDelik(p, 0.75); return d && ucBos(m, { d }, haric) && !('d' in sabit && sabit.d === d) ? { d } : null; }
  function oynat(e: PointerEvent) {
    if (!el) { if (e.target === tuval) uzerinde(e); return; }
    const dx = e.clientX - bx, dy = e.clientY - by; yol += Math.abs(dx) + Math.abs(dy); const s = el;
    if (s.k === 'don') { if (yol < 5) return void (bx = e.clientX, by = e.clientY); yakin = false; if (ust) { ust = null; q('[data-ust]').setAttribute('aria-pressed', 'false'); } hed.az -= dx * 0.006; hed.el += dy * 0.005; sinirla(); }
    else if (s.k === 'gez') { kamKoy(hed); const p = yer(e); if (p) { hed.x += s.g.x - p.x; hed.z += s.g.z - p.z; sinirla(); Object.assign(sim, hed); } }
    else if (s.k === 'dg') { s.dx += dx; if (yol < 5) return void (bx = e.clientX, by = e.clientY); if (dx) { DG[s.id].yap(s.ilk, s.dx); cozSoyle(); ipucu(e, DG[s.id].yaz()); } }
    else if (s.k === 'prob') { if (yol < 4) return; const p = yer(e), d = yakinDelik(p, 1), o = mmD()[s.r === 'kirmizi' ? 'siyah' : 'kirmizi']; s.hedef = d && d !== o ? d : null; if (p) probKoy(s.r, s.hedef ? delikYeri(s.hedef).setY(0.05) : p.setY(1.2)); seritCiz(s.hedef ? [s.hedef] : [], 0.55); ipucu(s.hedef ? e : null, s.hedef ?? '', s.hedef ? vYaz(s.hedef) : ''); }
    else if (s.k === 'raf') {
      const d = e.target === s.img || document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-alt]') ? null : yakinDelik(yer(e), 1.3); const su = s.id ? m.parcalar.find((p) => p.id === s.id) : null; if (su) m.parcalar = m.parcalar.filter((p) => p !== su); const b = d ? rafBacak(m, s.tur, d) : null;
      if (b) { const p: Parca = su ?? { id: yeniId(m, s.tur), tur: s.tur, ...VARSAYILAN[s.tur], bacak: b }; p.bacak = b; m.parcalar.push(p); s.id = p.id; kur3b(); const x = parcaM.get(p.id)!; if (!su) x.y = 2.2; x.hy = 1.1; seritCiz(b, 0.6); } else { s.id = null; if (su) kur3b(); seritCiz([]); ipucu(d ? e : null, 'Buraya sığmıyor', ucBacakli(s.tur) && ayir(d ?? '1a')!.k.length === 2 ? 'Üç bacağı da aynı raya girer, birbirine bağlanırdı' : 'Delikler dolu ya da tahta bitiyor'); } if (b) ipucu(null);
      s.img.hidden = !!b; s.img.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -60%)`;
    }
    else if (s.k === 'tasi') { if (yol < 6) return; const p = m.parcalar.find((y) => y.id === s.id)!, y = yer(e); if (!y) return; if (p.basili && p.renk !== 'kal') { p.basili = false; coz(); } s.oldu = true; kaldir(p.id, 1.1); const b = yeniYer(p, s.ilk, y.x - s.g.x, y.z - s.g.z); if (b && b.join() !== p.bacak.join()) { p.bacak = b; kur3b(); } seritCiz(p.bacak, 0.6); secCiz(); }
    else if (s.k === 'bacak') { if (yol < 4) return; const p = m.parcalar.find((y) => y.id === s.id)!, d = yakinDelik(yer(e), 0.8); if (!d) return; const b = p.bacak.slice(); b[s.i] = d; if (yerGecerli(m, b, p.id)) { p.bacak = b; kur3b(); seritCiz([d], 0.6); secCiz(); } }
    else if (s.k === 'tel') { if (yol < 4) return; s.hedef = ucAl(e, s.id ?? '', s.sabit); telTaslak(e, s); }
    bx = e.clientX; by = e.clientY; iste();
  }
  /** Taşınan parçanın yeni bacakları: ilk bacak en yakın deliğe gider, ötekiler aynı aralıkla. Raya gelince ya da raydan ayrılınca yeniden yerleşir. */
  function yeniYer(p: Parca, ilk: string[], dx: number, dz: number): string[] | null {
    const a = ayir(ilk[0])!, h = delikYeri(ilk[0]).add(V(dx, 0, dz)), orta = ilk.map(delikYeri).reduce((t, v) => t.add(v), V()).multiplyScalar(1 / ilk.length).add(V(dx, 0, dz)), d = yakinDelik(h, 1.3), y = d && ayir(d)!, b = y && kaydir(m, p, ilk, y.c - a.c, satirNo(y.k) - satirNo(a.k)); if (b) return b;
    const o = yakinDelik(orta, 1.3), ray = (x: string | null) => !!x && ayir(x)!.k.length === 2; return o && (ray(o) || ilk.some(ray)) ? rafBacak(m, p.tur, o, p.id) : null;
  }
  function telTaslak(e: PointerEvent, s: Extract<El, { k: 'tel' }>) {
    gGecici.children.slice().forEach(birak); const a = ucYeri(s.sabit), b = s.hedef ? ucYeri(s.hedef) : yer(e) ?? a, x = s.id ? telM.get(s.id) : null; if (x) [x.o, ...x.uc].forEach((w) => { w.visible = false; });
    const o = ag(new THREE.TubeGeometry(telEgrisi(a, b, 'j' in s.sabit, !!s.hedef && 'j' in s.hedef, prob_(s.sabit) || (!!s.hedef && prob_(s.hedef))), 40, 0.17, 10), std(TEL_RENK[s.id ? m.teller.find((t) => t.id === s.id)!.renk : telRengi(s.sabit)], 0.42, 0, { transparent: true, opacity: s.hedef ? 1 : 0.55 })); o.castShadow = true; gGecici.add(o); seritCiz([s.sabit, s.hedef].flatMap((u) => (u && 'd' in u ? [u.d] : [])), 0.55);
  }
  function birakEl(e: PointerEvent | null) {
    if (!el) return; const s = el; el = null; ipSon = ''; gGecici.children.slice().forEach(birak); seritCiz([]); tuval.style.cursor = '';
    const kayit = (once: string) => { geri.push(once); ileri.length = 0; };
    if (s.k === 'gez' || s.k === 'don') { if (yol < 5) { if (s.k === 'don' && s.ekran) yaklas(!yakin); else sec = s.k === 'don' && s.alet ? { k: 'k', id: s.alet } : null; } } else if (s.k === 'raf') { s.img.remove(); ipucu(null); if (s.id) { const p = m.parcalar.find((y) => y.id === s.id)!; m.parcalar = m.parcalar.filter((y) => y !== p); anla(); m.parcalar.push(p); kaldir(p.id, 0); sec = { k: 'p', id: p.id }; } }
    else if (s.k === 'tasi') { const p = m.parcalar.find((y) => y.id === s.id); if (p) { if (p.renk !== 'kal') delete p.basili; kaldir(p.id, 0); if (!s.oldu && ((p.tur === 'BTN' && p.renk === 'kal') || p.tur === 'SW')) { kayit(s.once); if (p.tur === 'SW') p.poz = p.poz ? 0 : 1; else p.basili = !p.basili; } const alt = e && document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-alt]'); if (s.oldu && alt) { kayit(s.once); m.parcalar = m.parcalar.filter((y) => y !== p); sec = null; } else if (p.bacak.join() !== s.ilk.join()) kayit(s.once); } }
    else if (s.k === 'bacak') { const p = m.parcalar.find((y) => y.id === s.id); if (p && p.bacak.join() !== s.ilk.join()) kayit(s.once); }
    else if (s.k === 'tel') { const t = s.id ? m.teller.find((y) => y.id === s.id)! : null, x = t && telM.get(t.id); if (x) [x.o, ...x.uc].forEach((w) => { w.visible = true; });
      if (s.hedef) { kayit(s.once); if (t) { if (t.a === s.sabit) t.b = s.hedef; else t.a = s.hedef; } else { const n: Tel = { id: yeniTelId(m), a: s.sabit, b: s.hedef, renk: telRengi('j' in s.hedef ? s.hedef : s.sabit) }; m.teller.push(n); sec = { k: 't', id: n.id }; } for (const u of [s.sabit, s.hedef]) if ('j' in u && (u.j === 'ch1' || u.j === 'ch2')) m.osk[u.j].acik = true; } else if (t && yol > 40) { kayit(s.once); m.teller = m.teller.filter((y) => y !== t); sec = null; } }
    else if (s.k === 'dg') { ipucu(null); if (metne(m) !== s.once) kayit(s.once); else sec = { k: 'k', id: DG[s.id].alet }; }
    else if (s.k === 'prob') { ipucu(null); if (yol >= 4) mmD()[s.r] = s.hedef; if (metne(m) !== s.once) kayit(s.once); probG[s.r].userData.im = ''; if (yol < 4) sec = { k: 'k', id: 'mm' }; }
    if (s.k !== 'gez' && s.k !== 'don') coz(); else { kartYaz(); secCiz(); } iste();
  }
  let bek = 0; const cozSoyle = () => { if (!bek) bek = requestAnimationFrame(() => { bek = 0; coz(); }); };
  let halka: THREE.Mesh | null = null;
  function secCiz() { if (halka) { birak(halka); halka = null; } const p = sec?.k === 'p' ? m.parcalar.find((y) => y.id === sec!.id) : null; if (p) { const l = p.bacak.map(delikYeri), xs = l.map((v) => v.x), zs = l.map((v) => v.z), a = Math.min(...xs) - 1.3, b = Math.max(...xs) + 1.3, c = Math.min(...zs) - 1.3, d = Math.max(...zs) + 1.3; const s = new THREE.Shape(), r = 0.9, w = (b - a) / 2, y = (d - c) / 2; const kose = (q: THREE.Shape | THREE.Path, W: number, H: number, R: number) => { q.moveTo(-W + R, -H); q.lineTo(W - R, -H); q.quadraticCurveTo(W, -H, W, -H + R); q.lineTo(W, H - R); q.quadraticCurveTo(W, H, W - R, H); q.lineTo(-W + R, H); q.quadraticCurveTo(-W, H, -W, H - R); q.lineTo(-W, -H + R); q.quadraticCurveTo(-W, -H, -W + R, -H); }; kose(s, w, y, r); const ic = new THREE.Path(); kose(ic, w - 0.14, y - 0.14, r - 0.1); s.holes.push(ic); halka = ag(new THREE.ShapeGeometry(s, 10), new THREE.MeshBasicMaterial({ color: '#1f9d68', transparent: true, depthWrite: false }), (a + b) / 2, 0.035, (c + d) / 2); halka.rotation.x = -Math.PI / 2; sahne.add(halka); } }

  // ------------------------------------------------------------ yan kart
  function kartYaz() {
    const od = document.activeElement; if (!kart.hidden && kart.dataset.kim === sec?.id && od instanceof HTMLInputElement && od.type === 'range' && kart.contains(od)) { const c = kart.querySelector('[data-c]'); if (c) c.textContent = cumle(); return; }
    const p = sec?.k === 'p' ? m.parcalar.find((y) => y.id === sec!.id) : null, t = sec?.k === 't' ? m.teller.find((y) => y.id === sec!.id) : null; const ky = sec?.k === 'k'; if (!p && !t && !ky) sec = null; kart.hidden = !p && !t && !ky; kart.dataset.kim = sec?.id ?? ''; if (kart.hidden) return; kart.replaceChildren();
    const dug = (ad: string, f: () => void, s = '') => { const b = h('button', { type: 'button', class: s }, ad); b.addEventListener('click', f); return b; }, islem = (f: () => void) => () => { anla(); f(); coz(); secCiz(); }, satir = h('div', { class: 'm3-satir' });
    if (ky) {
      const bas_ = (ad: string, ...x: Node[]) => kart.append(h('div', { class: 'm3-satir m3-iki' }, h('b', {}, ad), ...x)), sira = (...x: Node[]) => { const d = h('div', { class: 'm3-satir' }, ...x); kart.append(d); return d; }, sec1 = (ad: string, basili: boolean, f: () => void) => { const b = dug(ad, islem(f)); b.setAttribute('aria-pressed', String(basili)); return b; }, not = (s: string) => kart.append(h('p', { class: 'm3-soluk' }, s));
      const kutu_ = (ad: string, birim: string, v: number, f: (x: number) => void, ipu: string, eksi = false) => { const i = h('input', { type: 'text', value: degerYaz(v, birim), spellcheck: 'false', 'aria-label': ad }); i.addEventListener('focus', () => i.select()); i.addEventListener('change', () => { const y = i.value.trim().replace(/^[−-]/, ''), x = degerOku(y.replace(/hz|volt|amper|[VAs]$/gi, '')); if (x === null || (y !== i.value.trim() && !eksi)) { i.classList.add('m3-yanlis'); return; } anla(); f(y !== i.value.trim() ? -x : x); coz(); }); i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); kart.append(h('label', {}, ad + ' ', i, h('small', {}, ipu))); };
      const liste = (ad: string, l: [string, string][], v: string, f: (x: string) => void) => { const s = h('select', { 'aria-label': ad }); for (const [a, b] of l) s.append(h('option', { value: a }, b)); s.value = v; s.addEventListener('change', islem(() => f(s.value))); return s; };
      if (sec!.id === 'kaynak') {
        bas_('Güç kaynağı', dug(m.kaynak.acik ? 'Kapat' : 'Aç', islem(() => { m.kaynak.acik = !m.kaynak.acik; })));
        kutu_('gerilim', 'V', m.kaynak.v, (x) => { m.kaynak.v = Math.round(kis(x, 0, 30) * 100) / 100; }, 'en çok 30 V'); sira(...[3.3, 5, 9, 12].map((v) => sec1(degerYaz(v, 'V'), m.kaynak.v === v, () => { m.kaynak.v = v; })));
        const s = h('input', { type: 'range', min: '0', max: '30', step: '0.1', value: String(m.kaynak.v), 'aria-label': 'Gerilim' }); s.addEventListener('pointerdown', anla); s.addEventListener('input', () => { m.kaynak.v = Number(s.value); cozSoyle(); }); s.addEventListener('change', () => { s.blur(); kartYaz(); }); kart.append(h('label', {}, '0 ', s, ' 30 V'));
        kutu_('akım sınırı', 'A', m.kaynak.ilim, (x) => { m.kaynak.ilim = kis(x, 0.001, 3); }, '"200m"');
      } else if (sec!.id === 'uretec') {
        const u = m.uretec; bas_('Sinyal üreteci', dug(u.acik ? 'Kapat' : 'Aç', islem(() => { u.acik = !u.acik; }))); sira(...([['kare', 'Kare'], ['sin', 'Sinüs'], ['ucgen', 'Üçgen']] as const).map(([k, t]) => sec1(t, u.sekil === k, () => { u.sekil = k; })));
        kutu_('frekans', 'Hz', u.f, (x) => { u.f = kis(x, 1, 1e5); }, '"1k"'); sira(...[10, 100, 1e3, 1e4].map((v) => sec1(degerYaz(v, 'Hz'), u.f === v, () => { u.f = v; }))); kutu_('genlik', 'V', u.vpp, (x) => { u.vpp = kis(x, 0.01, 10); }, 'tepeden tepeye'); kutu_('ofset', 'V', u.ofset, (x) => { u.ofset = kis(x, -5, 5); }, 'orta çizgi', true); not(`Çıkış ${sayi(u.ofset - u.vpp / 2, 'V')} ile ${sayi(u.ofset + u.vpp / 2, 'V')} arasında gidip geliyor.`);
      } else if (sec!.id === 'osk') {
        const o = m.osk; bas_('Osiloskop', sec1('OTO', false, () => { m.osk = otoAyar(m); }), dug(yakin ? 'Geri çekil' : 'Ekrana yaklaş', () => { yaklas(!yakin); kartYaz(); }));
        for (const [c, ad] of [['ch1', 'CH1'], ['ch2', 'CH2']] as const) kart.append(h('label', {}, ad, liste(`${ad} bağlama`, [['dc', 'DC'], ['ac', 'AC'], ['yok', 'kapalı']], !o[c].acik ? 'yok' : o[c].ac ? 'ac' : 'dc', (v) => { o[c].acik = v !== 'yok'; if (v !== 'yok') o[c].ac = v === 'ac'; }), liste(`${ad} bölme başına gerilim`, VDIV.map((v) => [String(v), `${degerYaz(v, 'V')}/böl`]), String(o[c].vdiv), (v) => { o[c].vdiv = Number(v); })));
        kart.append(h('label', {}, 'zaman', liste('Bölme başına zaman', TDIV.map((v) => [String(v), `${degerYaz(v, 's')}/böl`]), String(o.tdiv), (v) => { o.tdiv = Number(v); }))); kart.append(h('label', {}, 'tetik', liste('Tetik kaynağı', [['ch1', 'CH1'], ['ch2', 'CH2']], o.tetikKaynak, (v) => { o.tetikKaynak = v as 'ch1'; }), liste('Tetik kenarı', [['yuk', '↑ çıkarken'], ['in', '↓ inerken']], o.kenar, (v) => { o.kenar = v as 'yuk'; }))); kutu_('seviye', 'V', o.tetikSeviye, (x) => { o.tetikSeviye = kis(x, -50, 50); }, 'tetik', true);
        sira(sec1('CH1 − CH2', o.math && o.mod === 'yt', () => { o.math = !o.math; o.mod = 'yt'; }), sec1('X–Y', o.mod === 'xy', () => { o.mod = o.mod === 'xy' ? 'yt' : 'xy'; })); not('Eğri görünmüyorsa OTO\'ya bas. Toprak ucu devrenin eksisine bağlı olmalı.');
      } else if (sec!.id === 'mm') {
        const d = mmD(); bas_('Multimetre'); sira(...([['V', 'V gerilim'], ['A', 'A akım'], ['ohm', 'Ω direnç'], ['bip', 'Bip']] as const).map(([k, t]) => sec1(t, d.kip === k, () => { d.kip = k; }))); kart.append(h('p', {}, `${mmS?.ekran ?? '—'}${mmS?.alt ? ' · ' + mmS.alt : ''}`));
        not(d.kip === 'V' ? 'İki ucu, aradaki gerilimi merak ettiğin iki deliğe değdir.' : d.kip === 'A' ? 'Akım aletin içinden geçmeli: devreyi bir yerden aç, uçları açılan yerin iki yanına koy. Kaynağın iki ucuna doğrudan değdirirsen kısa devre olur; 0,5 A\'i geçince sigortası atar.' : d.kip === 'ohm' ? 'Direnci, kaynak ve üreteç kapalıyken ölçer.' : 'İki uç birbirine bağlıysa öter. Kaynak ve üreteç kapalı olmalı.'); const s = sira(); if (d.kirmizi || d.siyah) s.append(dug('Uçları topla', islem(() => { d.kirmizi = d.siyah = null; }))); if (d.sigortaAtik) s.append(dug('Sigortayı değiştir', islem(() => { d.sigortaAtik = false; })));
      } else {
        bas_('Kaydet'); not('Masadaki devre bu tarayıcıda kendiliğinden saklanıyor. Birden çok devre için ad ver.'); const ad = h('input', { type: 'text', placeholder: 'devrenin adı', maxlength: '24', 'aria-label': 'Devrenin adı', class: 'm3-genis' }), kay = () => { const n = (ad.value || 'devrem').trim().slice(0, 24); soyle(kaydet(n, m) ? `"${n}" kaydedildi.` : 'Tarayıcı saklamaya izin vermedi. Bağlantıyı kopyalayıp sakla.'); kartYaz(); }; ad.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') kay(); }); kart.append(ad);
        sira(dug('Kaydet', kay), dug('Bağlantıyı kopyala', async () => { const url = `${location.origin}${location.pathname}?d=${await baglantiMetni(m)}`; try { await navigator.clipboard.writeText(url); soyle('Bağlantı kopyalandı. Açan kişi bu devreyi aynen görür.'); } catch { const i = h('input', { type: 'text', readonly: '', class: 'm3-genis', 'aria-label': 'Bağlantı' }); i.value = url; kart.append(i); i.select(); soyle('Bağlantıyı seçtim, Ctrl+C ile kopyala.'); } }));
        const l = h('ul', { class: 'm3-kayitlar' }); for (const k of kayitlar()) l.append(h('li', {}, h('span', { title: k.ad }, k.ad), dug('Aç', () => { const y = metindenMasa(k.veri); if (!y) return; anla(); m = y; sec = null; sec_.value = 'kendi'; coz(); secCiz(); soyle(`"${k.ad}" açıldı.`); }), dug('Sil', () => { kayitSil(k.ad); kartYaz(); }))); if (l.children.length) kart.append(l);
      }
      return;
    }
    if (t) { kart.append(h('b', {}, 'Tel'), h('p', { 'data-c': '' }, cumle())); const rk = h('div', { class: 'm3-renkler' }); for (const r of TEL_RENKLERI) { const b = dug('', islem(() => { t.renk = r; }), 'm3-renk'); b.style.setProperty('--c', TEL_RENK[r]); b.setAttribute('aria-label', r); b.setAttribute('aria-pressed', String(t.renk === r)); rk.append(b); } satir.append(dug('Teli çıkar', islem(() => { m.teller = m.teller.filter((y) => y !== t); sec = null; }), 'm3-sil')); kart.append(rk, satir); return; }
    if (!p) return; kart.append(h('b', {}, `${adP(p)} · ${AD[p.tur]}`), h('p', { 'data-c': '' }, cumle()));
    const secim = (ad: string, l: [string, string][], v: string, f: (x: string) => void) => { const s = h('select', { 'aria-label': ad }); for (const [a, b] of l) s.append(h('option', { value: a }, b)); s.value = v; s.addEventListener('change', islem(() => f(s.value))); kart.append(h('label', {}, ad + ' ', s)); }, surgu = (a: string, b: string, v: number) => { const s = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(v), 'aria-label': `${a} – ${b}` }); s.addEventListener('pointerdown', anla); s.addEventListener('input', () => { p.poz = Number(s.value); cozSoyle(); }); s.addEventListener('pointerup', () => s.blur()); kart.append(h('label', {}, a + ' ', s, ' ' + b)); };
    const birim = ({ R: 'Ω', POT: 'Ω', C: 'F', CE: 'F', L: 'H', PIL: 'V' } as Record<string, string>)[p.tur];
    if (birim) { const i = h('input', { type: 'text', value: degerYaz(p.deger, birim), spellcheck: 'false', 'aria-label': 'Değer' }); i.addEventListener('change', () => { const x = degerOku(i.value.replace(/[ΩFHV]|ohm/gi, '')); if (x === null) { i.classList.add('m3-yanlis'); return; } anla(); p.deger = x; if (p.tur === 'C') p.renk = seramikKod(x); coz(); }); i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); kart.append(h('label', {}, 'değer ', i, h('small', {}, p.tur === 'R' ? ' "470", "10k"' : p.tur === 'C' || p.tur === 'CE' ? ' "100n", "47µ"' : ''))); }
    if (p.tur === 'LED') secim('renk', CIPLER.map((c) => [c.id, c.gorunur ? c.ad : `${c.ad} (görünmez)`]), p.renk ?? 'kirmizi', (x) => { p.renk = x; }); if (p.tur === 'D') secim('tür', [['1N4148', '1N4148 (küçük sinyal)'], ['1N4007', '1N4007 (güç)']], p.renk ?? '1N4148', (x) => { p.renk = x; });
    if (p.tur === 'Q') secim('tür', [['2N3904', '2N3904 · NPN'], ['2N3906', '2N3906 · PNP']], p.renk ?? '2N3904', (x) => { p.renk = x; }); if (p.tur === 'M') secim('tür', [['2N7000', '2N7000 · N kanal'], ['BS250P', 'BS250P · P kanal']], p.renk ?? '2N7000', (x) => { p.renk = x; });
    if (p.tur === 'Q' || p.tur === 'M') { const x = p.renk === '2N3906' || p.renk === 'BS250P', n = p.tur === 'Q'; kart.append(h('p', { class: 'm3-soluk' }, n ? (x ? 'E artıya, C yüke. B eksiye çekilince açılır (dirençle).' : 'E eksiye, C yüke. B\'ye dirençle artı verince açılır.') : x ? 'S artıya, D yüke. G eksiye çekilince açılır.' : 'S eksiye, D yüke. G\'ye artı verince açılır.')); }
    if (p.tur === 'BTN') secim('tür', [['bas', 'Basmalı (bırakınca keser)'], ['kal', 'Kilitli (bas, basılı kalsın)'], ['nk', 'Normalde kapalı (basınca keser)']], p.renk ?? 'bas', (x) => { delete p.basili; if (x === 'bas') delete p.renk; else p.renk = x; });
    if (p.tur === 'LDR') surgu('karanlık', 'aydınlık', p.poz ?? 0.6); if (p.tur === 'NTC') surgu('soğuk', 'sıcak', p.poz ?? 0.32); if (p.tur === 'POT') surgu('sol', 'sağ', p.poz ?? 0.5);
    if (p.yanik) satir.append(dug('Yenisini tak', islem(() => { delete p.yanik; }))); if (!ucBacakli(p.tur) && p.tur !== 'BTN') satir.append(dug('Döndür (R)', parcaDondur)); if (['LED', 'D', 'CE', 'PIL', 'Q', 'M'].includes(p.tur)) satir.append(dug('Ters çevir', islem(() => { p.bacak = [...p.bacak].reverse(); }))); satir.append(dug('Çıkar', islem(() => { m.parcalar = m.parcalar.filter((y) => y !== p); sec = null; }), 'm3-sil')); kart.append(satir);
  }
  /** İki bacaklı çeyrek tur, üç bacaklı yarım tur döner (üç bacak aynı sütuna gelemez) */
  function parcaDondur() { const p = sec?.k === 'p' ? m.parcalar.find((y) => y.id === sec!.id) : null; if (!p || p.tur === 'BTN') return; const b = ucBacakli(p.tur) ? [...p.bacak].reverse() : dondur(m, p); if (!b) return; anla(); p.bacak = b; coz(); secCiz(); }
  function cumle(): string {
    if (sec?.k === 't') { const i = Math.abs(telI.get(sec.id) ?? 0); return i > 5e-6 ? `Üstünden ${sayi(i, 'A')} geçiyor.` : 'Üstünden akım geçmiyor.'; } const p = m.parcalar.find((y) => y.id === sec?.id); if (!p) return ''; const v = p.bacak.map(volt), nn = [p.bacak[0], p.bacak[p.bacak.length - 1]].map((d) => iz?.kurulum.dugum(d)), dv = v[0] !== null && v[v.length - 1] !== null ? dalgali && iz ? Math.max(...iz.kareler.map((k) => Math.abs(k.v[nn[0]!] - k.v[nn[1]!]))) : Math.abs(v[0] - v[v.length - 1]!) : null, ec = dalgali ? 'en çok ' : '', l = led.get(p.id);
    if (tr.has(p.id)) return tr.get(p.id)!.cumle; if (p.tur === 'LED') return p.yanik ? 'Yandı: fazla akım geçti.' : l && l.ort > 5e-5 ? `Yanıyor, ${sayi(l.ort, 'A')} geçiyor.` : 'Sönük: akım yok.'; if (p.tur === 'LDR') return `${isikYaz(isikLx(p.poz))} (${isikNe(isikLx(p.poz))}), direnci ${sayi(direncOku(p), 'Ω')}.`; if (p.tur === 'NTC') return `${Math.round(sicaklikC(p.poz))} °C, direnci ${sayi(direncOku(p), 'Ω')}.`; if (p.tur === 'BTN') return `${dugmeKapali(p) ? 'Şu an iletiyor.' : 'Şu an kesik.'} ${p.renk === 'kal' ? 'Tahtada tıklayınca basılı kalıyor, bir daha tıklayınca çıkıyor.' : p.renk === 'nk' ? 'Tahtada basılı tutunca kesiyor.' : 'Tahtada basılı tutunca iletiyor.'}`; if (p.tur === 'SW') return `Ortadaki bacak şu an ${p.poz ? 'ikinci' : 'birinci'} uca (${p.bacak[p.poz ? 2 : 0]}) bağlı. Tahtada tıklayınca öbürüne geçiyor.`;
    if (p.tur === 'R' && dv !== null) return `İki ucu arasında ${ec}${sayi(dv, 'V')}, içinden ${ec}${sayi(dv / p.deger, 'A')} geçiyor.`; return dv !== null ? `İki ucu arasında ${ec}${sayi(dv, 'V')}.` : 'Henüz bağlı değil.';
  }
  const ustYaz = () => { q<HTMLButtonElement>('[data-geri]').disabled = !geri.length; q<HTMLButtonElement>('[data-ileri]').disabled = !ileri.length; q('[data-akim]').setAttribute('aria-pressed', String(akimAcik)); q('[data-sema]').setAttribute('aria-pressed', String(semaAcik)); q('[data-kaydet]').setAttribute('aria-pressed', String(sec?.k === 'k' && sec.id === 'kayit')); raf.parentElement!.querySelectorAll('[data-renk]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.renk === renk))); };
  const soyle = (s: string) => { soz.textContent = s; };

  // ------------------------------------------------------------ bağlama
  const son_ = new AbortController(), dn = (o: EventTarget, t: string, f: (e: any) => void, ek: AddEventListenerOptions = {}) => o.addEventListener(t, f, { signal: son_.signal, ...ek });
  dn(tuval, 'pointerdown', tut); dn(window, 'pointermove', oynat); dn(window, 'pointerup', birakEl); dn(window, 'pointercancel', () => birakEl(null)); dn(tuval, 'pointerleave', () => { if (!el) { ipucu(null); seritCiz([]); telSoluk(null); ipSon = ''; } }); dn(tuval, 'contextmenu', (e) => e.preventDefault());
  dn(tuval, 'wheel', (e: WheelEvent) => { e.preventDefault(); kamKoy(hed); const p = yer(e), r = hed.r; hed.r *= Math.exp(kis(e.deltaY, -300, 300) * 0.0013); sinirla(); const f = hed.r / r; if (p) { hed.x = p.x + (hed.x - p.x) * f; hed.z = p.z + (hed.z - p.z) * f; sinirla(); } ipucu(null); iste(); }, { passive: false });
  dn(raf, 'pointerdown', (e: PointerEvent) => { const b = (e.target as Element).closest<HTMLElement>('[data-tur]'); if (!b || e.button) return; e.preventDefault(); b.focus(); const img = h('img', { class: 'm3-tasinan', src: b.querySelector('img')!.src, alt: '' }); kok.append(img); bx = e.clientX; by = e.clientY; yol = 0; img.style.transform = `translate(${bx}px, ${by}px) translate(-50%, -60%)`; sec = null; kartYaz(); secCiz(); el = { k: 'raf', tur: b.dataset.tur as ParcaTur, img, id: null }; });
  dn(raf, 'keydown', (e: KeyboardEvent) => { const b = (e.target as Element).closest<HTMLElement>('[data-tur]'); if (!b || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); const tur = b.dataset.tur as ParcaTur; for (const k of 'chbgdi') for (let c = 3; c < boyKolon(boy) - 1; c++) { const y = rafBacak(m, tur, `${c}${k}`); if (y) { anla(); const p: Parca = { id: yeniId(m, tur), tur, ...VARSAYILAN[tur], bacak: y }; m.parcalar.push(p); sec = { k: 'p', id: p.id }; coz(); secCiz(); return; } } });
  const BOY = 'felektron-tahta-boyu'; let secBoy: Boy = 'yarim'; try { const b = localStorage.getItem(BOY); if (b === 'tam' || b === 'cift') secBoy = b; } catch { /* sessiz */ }
  const BOS_SOZ = 'Alttan bir parça tut, tahtaya bırak. Boş bir delikten sürükleyince tel çekiliyor. Aletlerin uçlarından da tel çekebilirsin.';
  const yukle = (id: string) => { const x = HAZIRLAR.find((d) => d.id === id), atik = m.mm?.sigortaAtik; if (x) m = hazirKur(id); else { m = bosMasa(); m.kaynak = { acik: true, v: 9, ilim: 0.2 }; m.uretec.acik = false; } if (atik) mmD().sigortaAtik = true; if (secBoy !== 'yarim') m.boy = secBoy; sec = null; yaklas(false); soyle(x ? x.anlat ?? 'Üreteç kare dalga veriyor, kondansatör dirençten dolup boşalıyor. Osiloskobun ekranına tıkla: yeşil girişi, mavi kondansatörü gösteriyor.' : BOS_SOZ); coz(); secCiz(); };
  sec_.append(h('option', { value: '' }, 'Boş tahta'), h('option', { value: 'kendi' }, 'Kendi devrem')); for (const gr of ['Transistör', GRUP]) sec_.append(h('optgroup', { label: gr }, ...HAZIRLAR.filter((d) => (d.grup ?? GRUP) === gr).map((d) => h('option', { value: d.id }, d.ad)))); dn(sec_, 'change', () => { if (sec_.value === 'kendi') return; anla(); yukle(sec_.value); });
  dn(q('[data-boy]'), 'change', () => {
    const s = q<HTMLSelectElement>('[data-boy]'), b = s.value as Boy, tasan = m.parcalar.filter((p) => p.bacak.some((d) => !gecerli(d, b))).length + m.teller.filter((t) => [t.a, t.b].some((u) => 'd' in u && !gecerli(u.d, b))).length;
    if (tasan) { s.value = boy; soyle(`Bu tahtaya sığmayan ${tasan} parça ya da tel var. Önce onları ${b === 'yarim' ? `ilk ${boyKolon('yarim')} sütuna` : 'birinci tahtaya'} taşı ya da çıkar.`); return; }
    anla(); if (b === 'yarim') delete m.boy; else m.boy = b; secBoy = b; try { localStorage.setItem(BOY, b); } catch { /* sessiz */ } coz();
  });
  const don = (al: string[], ver: string[]) => { const x = al.pop(), y = x && metindenMasa(x); if (!y) return; ver.push(metne(m)); m = y; sec = null; sec_.value = 'kendi'; coz(); secCiz(); }; dn(q('[data-geri]'), 'click', () => don(geri, ileri)); dn(q('[data-ileri]'), 'click', () => don(ileri, geri));
  dn(q('[data-akim]'), 'click', () => { akimAcik = !akimAcik; if (!akimAcik && dalgali) coz(); ustYaz(); iste(); }); dn(q('[data-sema]'), 'click', () => { semaAcik = !semaAcik; try { localStorage.setItem('felektron-lab-sema', semaAcik ? '1' : ''); } catch { /* sessiz */ } semaYaz(); ustYaz(); }); dn(q('[data-kaydet]'), 'click', () => { sec = sec?.k === 'k' && sec.id === 'kayit' ? null : { k: 'k', id: 'kayit' }; kartYaz(); secCiz(); ustYaz(); iste(); });
  dn(q('[data-sema-ic]'), 'pointerover', (e: PointerEvent) => { const id = (e.target as Element).closest('[data-p]')?.getAttribute('data-p') ?? null; if (id === vurgu) return; vurgu = id; const p = m.parcalar.find((y) => y.id === id); seritCiz(p ? p.bacak : [], 0.4); semaYaz(); }); dn(q('[data-sema-ic]'), 'pointerleave', () => { vurgu = null; seritCiz([]); semaYaz(); }); dn(q('[data-ust]'), 'click', () => ustten(!ust)); dn(q('[data-basa]'), 'click', () => { ust = null; q('[data-ust]').setAttribute('aria-pressed', 'false'); bas(); iste(); });
  for (const b of kok.querySelectorAll<HTMLElement>('[data-cevir]')) { const y = Number(b.dataset.cevir); dn(b, 'pointerdown', (e: PointerEvent) => { b.setPointerCapture(e.pointerId); cevir = y; iste(); }); dn(b, 'lostpointercapture', () => { cevir = 0; }); dn(b, 'keydown', (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hed.az += y * 0.4; iste(); } }); }
  dn(window, 'keyup', (e: KeyboardEvent) => { if (/^[qe]$/i.test(e.key)) cevir = 0; }); dn(window, 'blur', () => { cevir = 0; });
  { const k = q('[data-renkler]'); for (const r of TEL_RENKLERI) { const b = h('button', { type: 'button', class: 'm3-renk', 'data-renk': r, 'aria-label': `${r} tel` }); b.style.setProperty('--c', TEL_RENK[r]); b.addEventListener('click', () => { renk = r; ustYaz(); }); k.append(b); } }
  dn(window, 'keydown', (e: KeyboardEvent) => { const a = document.activeElement; if (a && /^(input|select|textarea)$/i.test(a.tagName)) return; if (e.key === 'Escape' && !sec && yakin) yaklas(false); if (e.key === 'Escape' && sec) { sec = null; kartYaz(); secCiz(); iste(); } if (!e.ctrlKey && !e.metaKey && !e.altKey) { const t = e.key.toLowerCase(); if (t === 'q' || t === 'e') { cevir = t === 'q' ? 1 : -1; iste(); } if (t === 'r' && !el) parcaDondur(); } if ((e.key === 'Delete' || e.key === 'Backspace') && sec) { e.preventDefault(); kart.querySelector<HTMLButtonElement>('.m3-sil')?.click(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) don(ileri, geri); else don(geri, ileri); } });
  dn(tuval, 'keydown', (e: KeyboardEvent) => { const o = ({ ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] } as Record<string, number[]>)[e.key]; if (!o) return; e.preventDefault(); hed.x += o[0]; hed.z += o[1]; sinirla(); iste(); }); dn(document, 'visibilitychange', () => { if (!document.hidden) iste(); });
  let kadrajli = false; const ro = new ResizeObserver(() => { const w = kok.clientWidth, y = kok.clientHeight; if (!w || !y) return; cizer.setSize(w, y, false); kok.style.setProperty('--alt', `${q('[data-alt]').offsetHeight}px`); kam.aspect = w / y; kam.updateProjectionMatrix(); if (!kadrajli || !ust) { kadrajli = true; bas(); ilk = true; } iste(); });
  // başlangıç: bağlantıdaki devre, adresteki hazır devre, son kalan devre, yoksa düğmeyle LED
  try { semaAcik = localStorage.getItem('felektron-lab-sema') === '1'; } catch { /* sessiz */ }
  const ara = new URLSearchParams(location.search), hz = ara.get('hazir'), dd = ara.get('d'); let son0: Masa | null = null; try { son0 = metindenMasa(localStorage.getItem(SON) ?? ''); } catch { /* sessiz */ }
  if (hz && HAZIRLAR.some((d) => d.id === hz)) { if (son0) geri.push(metne(son0)); sec_.value = hz; yukle(hz); } else if (son0 && (son0.parcalar.length || son0.teller.length)) { m = son0; sec_.value = 'kendi'; soyle('Bıraktığın devre. Yeni bir devre için alttan "Boş tahta"yı seç.'); coz(); } else { sec_.value = dd ? '' : 'npn-led'; yukle(sec_.value); }
  if (dd) void baglantidanMasa(dd).then((y) => { if (bitti) return; if (!y) return soyle('Bağlantıdaki devreyi okuyamadım.'); anla(); m = y; sec_.value = 'kendi'; soyle('Bağlantıdaki devre açıldı.'); coz(); secCiz(); });
  if (hz || dd) history.replaceState(history.state, '', location.pathname); // yenileyince değişiklikler kaybolmasın
  ro.observe(kok); document.fonts?.ready.then(iste);
  ayrilirkenYap(() => { bitti = true; cancelAnimationFrame(kare); cancelAnimationFrame(bek); son_.abort(); ro.disconnect(); birak(sahne); oda.dispose(); cizer.dispose(); void ses?.close(); });
  (kok as unknown as { __m3: unknown }).__m3 = { kam: () => ({ ...hed }), masa: () => m, iz: () => iz, mm: () => mmS, nesne: (id: string) => { const o = DG[id]?.o ?? BT[id]?.o ?? (id === 'ekran' ? osk.ekran : id in probG ? probG[id as ProbAd] : alet[id as AletAd]), s = o.localToWorld(V(0, id in probG ? 5.4 : 0, 0)).project(kam), r = tuval.getBoundingClientRect(); return [r.left + ((s.x + 1) / 2) * r.width, r.top + ((1 - s.y) / 2) * r.height]; }, led: () => led, tel: () => telI, cagri: () => cizer.info.render, ekran: (d: string, y = 0) => { const s = (jak[d]?.clone() ?? delikYeri(d).setY(y)).project(kam), r = tuval.getBoundingClientRect(); return [r.left + ((s.x + 1) / 2) * r.width, r.top + ((1 - s.y) / 2) * r.height]; } };
}
