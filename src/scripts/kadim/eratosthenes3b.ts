// ERATOSTHENES ana sahnesi (v0.49.0, 3B): solda Syene'de kuyu, sağda İskenderiye'de dikili çubuk; ikisi aynı küre üzerinde, aynı evrensel anda,
// uruk-geo.ts'in Güneşi ile aydınlanır. "Uzaydan bak": kamera geri çekilirken kuyu ve çubuk Dünya'ya göre küçülür (büyütme ×26 546 → ×1),
// ışınlar paralel kalır ve İskenderiye'deki açı merkezdeki iç ters açı olarak aynı renkle çıkar.
// Geometri: eratosthenes-uzay.ts (testli) · hesap: eratosthenes-geo.ts · ortak durum: eratosthenes-durum.ts
//
// Işık ve gölge: tek bir yönlü ışık (Güneş) ve gölge haritası. Kuyunun aydınlık yeri elle boyanmaz: gölge haritasından çıkar.
// Kuyu kapalı bir kovandır (ön yarısı yalnız görüntüden kesilir, gölgede yerinde durur), böylece ışık yalnız ağızdan girer.
// z yukarı. Çizim isteğe bağlı: bir şey değişince bir kare; sahne ekran dışındayken, sekme gizliyken ya da sayfadan çıkarken durur.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';
import { donguKur } from '../sim/dongu';
import { sehir, yerelSaat, ogleSaati, kuyuPenceresi, GUNES_YARICAP } from './eratosthenes-geo.ts';
import { uzayKur, R_SAHNE, OLCEK_GERCEK, aciArasi, type V3 } from './eratosthenes-uzay.ts';
import { abone, ayarla, durum, turetilen, oturumBaslat, tr, isaret, saatYazi, julyenTarih, yilKutusuBagla, DEG, RAD } from './eratosthenes-durum.ts';

const q = <T extends Element>(kok: ParentNode, s: string) => kok.querySelector<T>(s)!;
const v3 = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const yumusak = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const logLerp = (a: number, b: number, t: number) => Math.exp(lerp(Math.log(a), Math.log(b), t));

const CUBUK_BOYU = 4; // m
const ZEMIN_YARICAP = 9;

interface Tur { yeri: 'sy' | 'al' }

export function eratosthenes3bKur(kok: HTMLElement) {
  oturumBaslat();
  yilKutusuBagla(kok);
  const sy = sehir('syene');
  const al = sehir('iskenderiye');
  const uz = uzayKur();
  const kap = q<HTMLElement>(kok, '[data-e3-sahne]');
  const etiketKap = q<HTMLElement>(kok, '[data-e3-etiketler]');
  const css = getComputedStyle(kok);
  const renk = (n: string, y: string) => css.getPropertyValue(n).trim() || y;
  const C = { vurgu: renk('--vurgu', '#2e7a3c'), vurgu2: renk('--vurgu-2', '#9a5b2a'), sicak: renk('--sicak', '#c07a1c'), metin: renk('--metin', '#1e2618'), soluk: renk('--soluk', '#5d6650') };

  // ——— Çizici, sahne, kamera ———
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  renderer.domElement.className = 'e3-tuval';
  kap.prepend(renderer.domElement);
  const sahne = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(38, 2, 0.05, 4000);
  kamera.up.set(0, 0, 1);
  const kontrol = new OrbitControls(kamera, renderer.domElement);
  kontrol.enableDamping = true;
  kontrol.dampingFactor = 0.12;
  kontrol.enableZoom = false;
  kontrol.enablePan = false;
  kontrol.minPolarAngle = 0.12;
  kontrol.maxPolarAngle = Math.PI / 2;

  // ——— Durum ———
  const A = { t: 0, odak: 'orta' as 'orta' | 'sy' | 'al', adim: 1 };
  const onDir = (yuk: number) => new THREE.Vector3(0, -Math.cos(yuk * RAD), Math.sin(yuk * RAD));
  const tercihDir = (t: number) => onDir(lerp(A.odak === 'al' ? 40 : 26, 0, yumusak(t)));
  let dir = tercihDir(0);
  let gorunur = false;
  let bekliyor = 0;
  let geciciKare = 0;

  // ——— Kuyu için ortak uniformlar (küre ve kesit yüzeyinde kovan, gölgede kalmasın diye oyulur) ———
  const uK = { o: { value: new THREE.Vector3() }, u: { value: new THREE.Vector3(0, 0, 1) }, r: { value: 0.5 }, d: { value: 10 } };
  function kuyuOy(mat: THREE.Material) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.kuyuO = uK.o; sh.uniforms.kuyuU = uK.u; sh.uniforms.kuyuR = uK.r; sh.uniforms.kuyuD = uK.d;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunya;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDunya = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vDunya;\nuniform vec3 kuyuO;\nuniform vec3 kuyuU;\nuniform float kuyuR;\nuniform float kuyuD;\nfloat tane(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }')
        .replace('void main() {', 'void main() {\n  { vec3 w = vDunya - kuyuO; float ax = dot(w, kuyuU); float rd = length(w - ax * kuyuU); if (rd < kuyuR && ax > -kuyuD && ax < 6.0) discard; }')
        // kum ve toprak tanesi: dünya konumundan gürültü, uzaklaşınca kendiliğinden siliniyor
        .replace('#include <color_fragment>', `#include <color_fragment>
  { float kd = length(fwidth(vDunya)); float t = 0.0, a = 0.5, f = 0.35; for (int i = 0; i < 6; i++) { vec3 q = vDunya * f, c = floor(q), u = fract(q); u = u * u * (3.0 - 2.0 * u);
      float n = mix(mix(mix(tane(c), tane(c + vec3(1,0,0)), u.x), mix(tane(c + vec3(0,1,0)), tane(c + vec3(1,1,0)), u.x), u.y), mix(mix(tane(c + vec3(0,0,1)), tane(c + vec3(1,0,1)), u.x), mix(tane(c + vec3(0,1,1)), tane(c + vec3(1,1,1)), u.x), u.y), u.z);
      t += a * (n - 0.5) * smoothstep(0.9, 0.25, kd * f); a *= 0.72; f *= 2.3; } diffuseColor.rgb *= 1.0 + 0.32 * t; }`);
    };
    mat.customProgramCacheKey = () => 'er-kuyu';
  }

  // Kesit düzlemi: y = 0 (iki şehir ve Dünya'nın merkezi bu düzlemde); ön yarı (y < 0) görüntüden kesilir.
  const kesit = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // ——— Dünya: yüzey (kürenin arka yarısı) ve kesit yüzü ———
  const yuzeyMal = new THREE.MeshStandardMaterial({ color: '#dcc391', roughness: 1, clippingPlanes: [kesit] });
  kuyuOy(yuzeyMal);
  const yuzey = new THREE.Mesh(new THREE.SphereGeometry(R_SAHNE, 480, 200), yuzeyMal);
  yuzey.rotation.x = Math.PI / 2; // kutup ekseni z olsun (gerekmez ama UV düzgün)
  yuzey.position.set(0, 0, -R_SAHNE);
  yuzey.receiveShadow = true;
  sahne.add(yuzey);

  const kesitMal = new THREE.MeshBasicMaterial({ color: '#a5875a', side: THREE.DoubleSide });
  kuyuOy(kesitMal);
  const kesitYuzu = new THREE.Mesh(new THREE.CircleGeometry(R_SAHNE + 0.012, 720).rotateX(Math.PI / 2), kesitMal);
  kesitYuzu.position.set(0, 0, -R_SAHNE);
  sahne.add(kesitYuzu);
  const yuzeyCizgisi = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 241 }, (_, i) => new THREE.Vector3(R_SAHNE * Math.cos((i / 240) * 2 * Math.PI), -0.03, R_SAHNE * Math.sin((i / 240) * 2 * Math.PI) - R_SAHNE))),
    new THREE.LineBasicMaterial({ color: C.metin, transparent: true, opacity: 0.55 }),
  );
  sahne.add(yuzeyCizgisi);
  // gece tarafı: kesit yüzünde Güneş'e bakmayan yarım daire
  const geceGrup = new THREE.Group();
  geceGrup.position.set(0, -0.02, -R_SAHNE);
  const geceMal = new THREE.MeshBasicMaterial({ color: '#1c2430', transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });
  const gece = new THREE.Mesh(new THREE.CircleGeometry(R_SAHNE, 96, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), geceMal);
  geceGrup.add(gece);
  sahne.add(geceGrup);

  // ——— Işık ———
  const gunes = new THREE.DirectionalLight(0xfff4dc, 3.1);
  gunes.castShadow = true;
  gunes.shadow.mapSize.set(4096, 4096);
  const sk = gunes.shadow.camera;
  sk.left = -40; sk.right = 40; sk.top = 40; sk.bottom = -40; sk.near = 1; sk.far = 330;
  gunes.shadow.bias = -0.0003;
  gunes.shadow.normalBias = 0.03;
  sahne.add(gunes, gunes.target);
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x8a7a55, 0.62);
  hemi.position.set(0, 0, 1);
  sahne.add(hemi);

  // ——— Yer grupları (metre ölçeği; σ ile küçülür) ———
  function yerGrubu(t: typeof uz.sy) {
    const g = new THREE.Group();
    g.position.copy(v3(t.konum));
    const m = new THREE.Matrix4().makeBasis(v3(t.X), v3(t.Y), v3(t.Z));
    g.quaternion.setFromRotationMatrix(m);
    sahne.add(g);
    return g;
  }
  const gSy = yerGrubu(uz.sy);
  const gAl = yerGrubu(uz.al);

  // Kuyu: taş örgülü kovan (iç yüz), ağızda taş halka, dipte su
  const tasMal = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.BackSide, clippingPlanes: [kesit] });
  const tasDoku = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const x = c.getContext('2d')!;
    let tohum = 7;
    const rnd = () => { tohum = (tohum * 16807) % 2147483647; return tohum / 2147483647; };
    const tonlar = ['#cdbb94', '#c2ae84', '#d3c29d', '#b9a478', '#c8b58a'];
    x.fillStyle = '#6f6044'; x.fillRect(0, 0, 512, 512);
    const sira = 8, yuk = 512 / sira;
    for (let r = 0; r < sira; r++) {
      let px = -rnd() * 60;
      while (px < 512) {
        const w = 64 + rnd() * 70;
        x.fillStyle = tonlar[Math.floor(rnd() * tonlar.length)];
        x.fillRect(px + 2, r * yuk + 2, w - 4, yuk - 4);
        px += w;
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  })();
  tasMal.map = tasDoku;
  const kovan = new THREE.Mesh(new THREE.BufferGeometry(), tasMal);
  kovan.castShadow = true; kovan.receiveShadow = true;
  const halkaMal = new THREE.MeshStandardMaterial({ color: '#cbb98f', roughness: 1, clippingPlanes: [kesit] });
  const halka = new THREE.Group();
  const suMal = new THREE.MeshStandardMaterial({ color: '#2f7391', roughness: 0.25, clippingPlanes: [kesit], side: THREE.DoubleSide });
  const su = new THREE.Mesh(new THREE.BufferGeometry(), suMal);
  su.receiveShadow = true; su.castShadow = true;
  gSy.add(kovan, halka, su);
  const kuyuGeo = { w: -1, d: -1 };
  function kuyuKur() {
    const { kuyuW: w, kuyuD: D } = durum();
    if (kuyuGeo.w === w && kuyuGeo.d === D) return;
    kuyuGeo.w = w; kuyuGeo.d = D;
    const H = D + 1.5 + 0.06;
    kovan.geometry.dispose();
    kovan.geometry = new THREE.CylinderGeometry(w / 2, w / 2, H, 56, 1, true).rotateX(Math.PI / 2);
    kovan.position.set(0, 0, 0.06 - H / 2);
    tasDoku.repeat.set(Math.max(2, Math.round((Math.PI * w) / 1.1)), Math.max(1, H / 2.2));
    su.geometry.dispose();
    su.geometry = new THREE.CircleGeometry(w / 2 - 0.004, 48);
    su.position.set(0, 0, -D);
    // taş halka: ağzın çevresinde 24 taş
    for (const c of [...halka.children]) { halka.remove(c); (c as THREE.Mesh).geometry.dispose(); }
    const N = 24, r0 = w / 2 + 0.3;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 2 * Math.PI;
      const gen = ((2 * Math.PI * r0) / N) * 0.94;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, gen, 0.3 + 0.05 * Math.sin(i * 2.3)), i % 2 ? halkaMal : halkaMal);
      m.position.set(r0 * Math.cos(a), r0 * Math.sin(a), 0.14);
      m.rotation.z = a;
      m.castShadow = true; m.receiveShadow = true;
      halka.add(m);
    }
  }

  // İskenderiye: dikili çubuk (temsilî), tepesinde küçük uç; gölge ucunun izi
  const cubukMal = new THREE.MeshStandardMaterial({ color: '#6f5b3a', roughness: 0.9 });
  const cubuk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, CUBUK_BOYU, 20).rotateX(Math.PI / 2), cubukMal);
  cubuk.position.z = CUBUK_BOYU / 2;
  cubuk.castShadow = true;
  const cubukUc = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: C.vurgu, roughness: 0.6 }));
  cubukUc.position.z = CUBUK_BOYU;
  const taban = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.14), halkaMal);
  taban.position.z = 0.07; taban.castShadow = true; taban.receiveShadow = true;
  gAl.add(cubuk, cubukUc, taban);
  const izGeo = new THREE.BufferGeometry();
  const iz = new THREE.Line(izGeo, new THREE.LineBasicMaterial({ color: C.vurgu, transparent: true, opacity: 0.85 }));
  iz.position.z = 0.05;
  gAl.add(iz);
  const golgeUcu = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: C.vurgu }));
  gAl.add(golgeUcu);
  const golgeCizgisi = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#111a0d', transparent: true, opacity: 0.0 }));
  void golgeCizgisi;

  // yer işaretleri (yalnız uzaktan: yerler artık görünmeyecek kadar küçük)
  const igneMal = (c: string) => new THREE.MeshBasicMaterial({ color: c });
  const igneSy = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), igneMal(C.vurgu2));
  const igneAl = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), igneMal(C.vurgu));
  sahne.add(igneSy, igneAl);

  // ——— Bindirmeler (ölçekten bağımsız çizgiler): ışınlar, açılar, merkez ———
  const cizgi = (c: string, op = 1) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: op });
  const kesikCizgi = (c: string, op = 1) => new THREE.LineDashedMaterial({ color: c, transparent: true, opacity: op, dashSize: 4, gapSize: 3 });
  const arkaIsinlar = new THREE.LineSegments(new THREE.BufferGeometry(), cizgi('#d9a21b', 0.5));
  const isinSy = new THREE.Line(new THREE.BufferGeometry(), cizgi(C.vurgu2));
  const isinAl = new THREE.Line(new THREE.BufferGeometry(), cizgi(C.vurgu));
  const yatayAl = new THREE.Line(new THREE.BufferGeometry(), cizgi(C.vurgu, 0.7)); // çubuğun uzantısı (dikey)
  const yayAl = new THREE.Line(new THREE.BufferGeometry(), cizgi(C.vurgu));
  const yaricapSy = new THREE.Line(new THREE.BufferGeometry(), kesikCizgi(C.soluk, 0.9));
  const yaricapAl = new THREE.Line(new THREE.BufferGeometry(), kesikCizgi(C.soluk, 0.9));
  const merkezIsini = new THREE.Line(new THREE.BufferGeometry(), kesikCizgi(C.vurgu, 0.9));
  const yayMerkez = new THREE.Line(new THREE.BufferGeometry(), cizgi(C.vurgu));
  const kama = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: C.sicak, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  const yayBoru = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: C.sicak }));
  const cevreHalka = new THREE.LineLoop(new THREE.BufferGeometry(), kesikCizgi(C.sicak, 0.95));
  const bind = [arkaIsinlar, isinSy, isinAl, yatayAl, yayAl, yaricapSy, yaricapAl, merkezIsini, yayMerkez, kama, yayBoru, cevreHalka];
  for (const o of bind) { o.frustumCulled = false; sahne.add(o); }
  const nokta = (a: THREE.Vector3[]) => new THREE.BufferGeometry().setFromPoints(a);
  const yenile = (o: THREE.Line | THREE.LineSegments | THREE.LineLoop, a: THREE.Vector3[]) => { o.geometry.dispose(); o.geometry = nokta(a); if ((o.material as THREE.Material).type === 'LineDashedMaterial') o.computeLineDistances(); };

  // ——— Etiketler (DOM; projeksiyonla yerleşir) ———
  interface Et { el: HTMLElement; poz: THREE.Vector3; ac: boolean; ek?: string; hiza?: 'sol' | 'sag' }
  const etiketler: Record<string, Et> = {};
  function etiketEkle(ad: string, sinif = '') {
    const el = document.createElement('div');
    el.className = `e3-et ${sinif}`;
    el.style.display = 'none';
    etiketKap.appendChild(el);
    etiketler[ad] = { el, poz: new THREE.Vector3(), ac: false };
  }
  for (const [ad, s] of [['sy', 'sy'], ['al', 'al'], ['kuyu', 'sy kucuk'], ['aci', 'al'], ['golge', 'al kucuk'], ['gunes', 'soluk'], ['merkez', 'soluk'], ['kama', 'sicak'], ['aciMerkez', 'al'], ['yay', 'sicak'], ['cevre', 'sicak'], ['sifir', 'soluk kucuk']] as const) etiketEkle(ad, s);
  const et = (ad: string, poz: THREE.Vector3, metin: string, ac = true, hiza?: 'sol' | 'sag') => {
    const e = etiketler[ad];
    e.hiza = hiza;
    e.poz.copy(poz);
    e.ac = ac;
    if (e.ek !== metin) { e.el.innerHTML = metin; e.ek = metin; }
  };
  function etiketleriYerlestir() {
    const W = kap.clientWidth, H = kap.clientHeight;
    for (const e of Object.values(etiketler)) {
      if (!e.ac) { e.el.style.display = 'none'; continue; }
      const p = e.poz.clone().project(kamera);
      if (p.z > 1 || p.z < -1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) { e.el.style.display = 'none'; continue; }
      e.el.style.display = '';
      e.el.style.transform = `translate(${((p.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-p.y * 0.5 + 0.5) * H).toFixed(1)}px) translate(${e.hiza === 'sol' ? '-100%' : e.hiza === 'sag' ? '0%' : '-50%'}, -100%)`;
    }
  }

  // ——— Durumdan sahneye ———
  let izAnahtari = '';
  const gunesKuvvet = new THREE.Vector3();
  function guncelle() {
    kuyuKur();
    const { cag, d } = turetilen();
    const { saat, yil, gun, kuyuW, kuyuD } = durum();
    const e = A.t;
    const sigma = logLerp(1, OLCEK_GERCEK, e);
    gSy.scale.setScalar(sigma);
    gAl.scale.setScalar(sigma);
    gSy.updateMatrixWorld(true);
    gAl.updateMatrixWorld(true);
    const gunV = v3(uz.gunesYonu(cag, d, saat));
    gunesKuvvet.copy(gunV);
    // ışık
    gunes.position.copy(gunV).multiplyScalar(150);
    gunes.target.position.set(0, 0, 0);
    gunes.target.updateMatrixWorld();
    const gunYuk = Math.max(uz.yerele(uz.sy, [gunV.x, gunV.y, gunV.z])[2], uz.yerele(uz.al, [gunV.x, gunV.y, gunV.z])[2]);
    gunes.intensity = gunYuk > -0.02 ? 3.1 : 0.0;
    hemi.intensity = lerp(0.62, 0.55, e);
    // kuyu oyuğu
    const kBas = new THREE.Vector3(...uz.sy.konum);
    uK.o.value.copy(kBas);
    uK.u.value.set(...uz.sy.Z);
    uK.r.value = (kuyuW / 2) * sigma;
    uK.d.value = kuyuD * sigma;
    // kesit düzlemi yüzeyin biraz önünde: kovan ve halka kesilsin
    kesit.constant = 0.0;
    // yerel Güneş vektörleri
    const sS = uz.yerele(uz.sy, [gunV.x, gunV.y, gunV.z]);
    const sA = uz.yerele(uz.al, [gunV.x, gunV.y, gunV.z]);
    const zS = Math.acos(Math.max(-1, Math.min(1, sS[2]))) * DEG;
    const zA = Math.acos(Math.max(-1, Math.min(1, sA[2]))) * DEG;
    const altS = 90 - zS, altA = 90 - zA;
    // gökyüzü ve dolaylı ışık: Güneş iki yerin de altındaysa gece (yalnız yerden bakışta)
    const gece = Math.max(0, Math.min(1, (3 - Math.max(altS, altA)) / 9));
    kap.style.setProperty('--gece', String(+(gece * (1 - A.t)).toFixed(3)));
    hemi.intensity = 0.62 - 0.5 * gece * (1 - A.t);

    // gölge ucunun izi (gün veya yıl değişince)
    const anahtar = `${yil}|${gun}`;
    if (anahtar !== izAnahtari) {
      izAnahtari = anahtar;
      const pts: THREE.Vector3[] = [];
      for (let h = 0; h <= 24.001; h += 0.05) {
        const s = uz.yerele(uz.al, uz.gunesYonu(cag, d, h));
        if (s[2] < 0.14) continue;
        const x = (-CUBUK_BOYU * s[0]) / s[2], y = (-CUBUK_BOYU * s[1]) / s[2];
        if (Math.hypot(x, y) > ZEMIN_YARICAP) continue;
        pts.push(new THREE.Vector3(x, y, 0));
      }
      izGeo.dispose();
      iz.geometry = nokta(pts);
    }
    const gunUstu = altA > 0.3;
    golgeUcu.visible = gunUstu;
    const uc = gunUstu ? new THREE.Vector3((-CUBUK_BOYU * sA[0]) / sA[2], (-CUBUK_BOYU * sA[1]) / sA[2], 0.05) : new THREE.Vector3();
    golgeUcu.position.copy(uc);
    iz.visible = e < 0.5;

    // dünya koordinatında yardımcılar
    const dunya = (g: THREE.Object3D, v: THREE.Vector3) => g.localToWorld(v.clone());
    const ucDunya = dunya(gAl, new THREE.Vector3(0, 0, CUBUK_BOYU));
    const alKonum = v3(uz.al.konum), syKonum = v3(uz.sy.konum);
    const alZ = v3(uz.al.Z), syZ = v3(uz.sy.Z);
    const merkez = v3(uz.merkez);

    // yer işaretleri
    const igneR = 3.4 * Math.pow(Math.max(0, (e - 0.25) / 0.75), 2);
    igneSy.visible = igneAl.visible = igneR > 0.05;
    igneSy.scale.setScalar(Math.max(0.01, igneR)); igneAl.scale.setScalar(Math.max(0.01, igneR));
    igneSy.position.copy(syKonum).addScaledVector(syZ, igneR);
    igneAl.position.copy(alKonum).addScaledVector(alZ, igneR);

    // ışın uzunluğu ve açı yayı yarıçapı
    const LS = logLerp(12, 330, e);
    const rA = logLerp(1.7, 26, e);

    // arka paralel ışınlar (Dünya'ya gelen demet)
    {
      const pts: THREE.Vector3[] = [];
      const e1 = new THREE.Vector3().crossVectors(gunV, new THREE.Vector3(0, 1, 0));
      if (e1.lengthSq() > 1e-6) {
        e1.normalize();
        for (let i = -4; i <= 4; i++) {
          const t = (i / 4.6) * R_SAHNE;
          const vur = merkez.clone().addScaledVector(e1, t).addScaledVector(gunV, Math.sqrt(Math.max(0, R_SAHNE * R_SAHNE - t * t)));
          pts.push(vur.clone().addScaledVector(gunV, LS * 1.1), vur);
        }
      }
      yenile(arkaIsinlar, pts);
      (arkaIsinlar.material as THREE.LineBasicMaterial).opacity = 0.5 * yumusak((e - 0.2) / 0.5);
      arkaIsinlar.visible = e > 0.2;
    }

    // Syene ışını: ağzın ortasına inen ışın, kuyuda ilerler (duvara ya da dibe kadar)
    {
      const ag = dunya(gSy, new THREE.Vector3(0, 0, 0.06));
      const baslangic = ag.clone().addScaledVector(gunV, LS);
      const pts = [baslangic, ag];
      if (altS > 0.3) {
        const lz = sS[2];
        const yaricap = kuyuW / 2;
        const tDip = kuyuD / lz;
        const tDuvar = Math.hypot(sS[0], sS[1]) > 1e-9 ? yaricap / Math.hypot(sS[0], sS[1]) : Infinity;
        const tS = Math.min(tDip, tDuvar);
        pts.push(dunya(gSy, new THREE.Vector3(-sS[0] * tS, -sS[1] * tS, 0.06 - sS[2] * tS)));
      }
      yenile(isinSy, pts);
      isinSy.visible = e > 0.0 || true;
    }
    // İskenderiye ışını: tepeden gölge ucuna
    {
      const pts = [ucDunya.clone().addScaledVector(gunV, LS), ucDunya];
      if (gunUstu) pts.push(dunya(gAl, uc.clone().setZ(0.05)));
      yenile(isinAl, pts);
      // çubuğun dikey uzantısı
      yenile(yatayAl, [ucDunya, ucDunya.clone().addScaledVector(alZ, rA * 1.35)]);
      // açı yayı: dikey (Z) ile Güneş yönü arasında
      const ap: THREE.Vector3[] = [];
      const ang = aciArasi(uz.al.Z, [gunV.x, gunV.y, gunV.z]) * RAD;
      const ax = new THREE.Vector3().crossVectors(alZ, gunV);
      if (ax.lengthSq() > 1e-12 && gunUstu) {
        ax.normalize();
        for (let i = 0; i <= 24; i++) ap.push(ucDunya.clone().addScaledVector(alZ.clone().applyAxisAngle(ax, (ang * i) / 24), rA));
      }
      yenile(yayAl, ap);
    }

    // merkez bindirmeleri (adım ≥ 2, uzaktan)
    const merkezAc = A.adim >= 2 && e > 0.35;
    const mA = merkezAc ? 1 : 0;
    {
      const rM = R_SAHNE;
      const dirSy = syKonum.clone().sub(merkez).normalize();
      const dirAl = alKonum.clone().sub(merkez).normalize();
      yenile(yaricapSy, mA ? [merkez, merkez.clone().addScaledVector(dirSy, rM * 1.08)] : []);
      yenile(yaricapAl, mA ? [merkez, merkez.clone().addScaledVector(dirAl, rM * 1.08)] : []);
      yenile(merkezIsini, mA ? [merkez, merkez.clone().addScaledVector(gunV, rM * 1.3)] : []);
      // iç ters açı: merkezde, ışına paralel doğru ile İskenderiye yarıçapı arasında (aynı renk, aynı derece)
      const ap: THREE.Vector3[] = [];
      const ax = new THREE.Vector3().crossVectors(gunV, dirAl);
      if (mA && ax.lengthSq() > 1e-12) {
        ax.normalize();
        const ang = aciArasi([gunV.x, gunV.y, gunV.z], [dirAl.x, dirAl.y, dirAl.z]) * RAD;
        for (let i = 0; i <= 32; i++) ap.push(merkez.clone().addScaledVector(gunV.clone().applyAxisAngle(ax, (ang * i) / 32), rM * 0.34));
      }
      yenile(yayMerkez, ap);
      // iki yarıçap arasındaki kama (merkez açısı)
      const kv: number[] = [];
      const ax2 = new THREE.Vector3().crossVectors(dirSy, dirAl);
      if (mA && ax2.lengthSq() > 1e-12) {
        ax2.normalize();
        const ang = Math.acos(Math.max(-1, Math.min(1, dirSy.dot(dirAl))));
        for (let i = 0; i < 24; i++) {
          const a0 = merkez.clone().addScaledVector(dirSy.clone().applyAxisAngle(ax2, (ang * i) / 24), rM * 0.62);
          const a1 = merkez.clone().addScaledVector(dirSy.clone().applyAxisAngle(ax2, (ang * (i + 1)) / 24), rM * 0.62);
          kv.push(merkez.x, merkez.y, merkez.z, a0.x, a0.y, a0.z, a1.x, a1.y, a1.z);
        }
      }
      kama.geometry.dispose();
      kama.geometry = new THREE.BufferGeometry();
      kama.geometry.setAttribute('position', new THREE.Float32BufferAttribute(kv, 3));
      // yay (adım ≥ 3): iki şehir arasında yüzey boyunca kalın şerit
      const yp: THREE.Vector3[] = [];
      if (A.adim >= 3 && e > 0.35 && ax2.lengthSq() > 1e-12) {
        const ang = Math.acos(Math.max(-1, Math.min(1, dirSy.dot(dirAl))));
        for (let i = 0; i <= 40; i++) yp.push(merkez.clone().addScaledVector(dirSy.clone().applyAxisAngle(ax2, (ang * i) / 40), rM + 0.5));
      }
      yayBoru.geometry.dispose();
      yayBoru.geometry = yp.length > 1 ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(yp), 40, 0.9 + 1.6 * e, 8, false) : new THREE.BufferGeometry();
      // çevre (adım 4): kesit düzleminde tam daire
      const cp: THREE.Vector3[] = [];
      if (A.adim >= 4 && e > 0.35) for (let i = 0; i < 160; i++) cp.push(new THREE.Vector3((rM + 1.2) * Math.cos((i / 160) * 2 * Math.PI), -0.05, (rM + 1.2) * Math.sin((i / 160) * 2 * Math.PI) - R_SAHNE));
      yenile(cevreHalka, cp);
    }

    // gece yarısı: kesit yüzünde Güneş'e bakmayan taraf
    geceGrup.rotation.y = -Math.atan2(gunV.z, gunV.x);
    geceGrup.visible = e > 0.3;
    gunes.castShadow = e < 0.5; // uzaktan gölge haritası çizgi çizgi bozuluyor, orada görülecek gölge de yok

    // ——— Etiketler ———
    const yEt = lerp(4.6, 9, e);
    et('sy', syKonum.clone().addScaledVector(syZ, e > 0.4 ? igneR * 2 + 4 : yEt), e > 0.4 ? 'Syene' : 'Syene · kuyu <i>(temsilî)</i>', true, e > 0.4 ? 'sol' : undefined);
    et('al', alKonum.clone().addScaledVector(alZ, e > 0.4 ? igneR * 2 + 4 : CUBUK_BOYU * sigma + 1.8), e > 0.4 ? 'İskenderiye' : 'İskenderiye · çubuk <i>(temsilî)</i>', true, e > 0.4 ? 'sag' : 'sol');
    const kp = kuyuPenceresi(cag, sy.enlem, kuyuW, kuyuD);
    const dipAydinlik = altS > 0 && zS <= kp.esik;
    et('kuyu', dunya(gSy, new THREE.Vector3(0, 0, -kuyuD * 0.5)).addScaledVector(syZ, 0), `genişlik ${tr(kuyuW)} m · derinlik ${tr(kuyuD, 0)} m<br>${altS <= 0 ? 'Güneş ufkun altında' : dipAydinlik ? 'dibin ortası aydınlık' : 'dibin ortası gölgede'}`, e < 0.12 && A.odak !== 'al');
    const ogle = Math.abs(yerelSaat(saat, al.boylam) - ogleSaati(cag, d)) < 0.2;
    const aciMetin = `${tr(zA, 2)}°${ogle ? ' · öğle' : ''}`;
    const aciOrta = ucDunya.clone().addScaledVector(alZ.clone().applyAxisAngle(new THREE.Vector3().crossVectors(alZ, gunV).normalize(), (zA * RAD) / 2), rA * 1.12);
    et('aci', e > 0.4 ? aciOrta.clone().addScaledVector(alZ, igneR * 9) : aciOrta, aciMetin, gunUstu && A.adim >= 1, 'sag');
    const golgeDunya = dunya(gAl, uc.clone());
    et('golge', golgeDunya, `gölge ${tr(CUBUK_BOYU * Math.tan(zA * RAD), 2)} m = çubuk × ${tr(Math.tan(zA * RAD), 3)}`, gunUstu && e < 0.35, 'sag');
    et('gunes', alKonum.clone().addScaledVector(gunV, LS * 1.05).addScaledVector(alZ, 0), 'Güneş ışınları (paralel) →', e > 0.15 || true);
    etiketler.gunes.ac = e > 0.1;
    etiketler.gunes.poz.copy(ucDunya.clone().addScaledVector(gunV, LS * 0.98));
    et('merkez', merkez.clone().add(new THREE.Vector3(0, 0, -R_SAHNE * 0.06)), 'Dünya&#39;nın merkezi', merkezAc);
    const dirSy2 = syKonum.clone().sub(merkez).normalize(), dirAl2 = alKonum.clone().sub(merkez).normalize();
    const ortaYon = dirSy2.clone().add(dirAl2).normalize();
    et('kama', merkez.clone().addScaledVector(ortaYon, R_SAHNE * 0.72), `${tr(uz.merkezAci, 2)}°<br>iki yerin merkezden açısı`, merkezAc);
    const aciDir = gunV.clone().applyAxisAngle(new THREE.Vector3().crossVectors(gunV, dirAl2).normalize(), (aciArasi([gunV.x, gunV.y, gunV.z], [dirAl2.x, dirAl2.y, dirAl2.z]) * RAD) / 2);
    et('aciMerkez', merkez.clone().addScaledVector(aciDir, R_SAHNE * 0.4), `${tr(aciArasi([gunV.x, gunV.y, gunV.z], [dirAl2.x, dirAl2.y, dirAl2.z]), 2)}°<br>iç ters açı`, merkezAc);
    et('yay', merkez.clone().addScaledVector(ortaYon, R_SAHNE * 0.94), 'yay: 5000 stadyon', A.adim >= 3 && e > 0.35, 'sag');
    et('cevre', merkez.clone().add(new THREE.Vector3(-R_SAHNE * 0.72, 0, -R_SAHNE * 0.78)), 'çevre = 360° / θ × yay', A.adim >= 4 && e > 0.35);
    et('sifir', merkez.clone(), '', false);

    // ——— Ekran yazıları ———
    const K = sigma / OLCEK_GERCEK;
    q(kok, '[data-e3-buyutme]').innerHTML = e < 0.995
      ? `Büyütme <b>×${Math.round(K).toLocaleString('tr-TR')}</b> <small>kuyu ve çubuk, Dünya'ya göre gerçeğinden bu kadar büyük</small>`
      : `Büyütme <b>×1</b> <small>gerçek ölçek: kuyu ve çubuk görünmeyecek kadar küçük; renkli toplar yer işareti</small>`;
    q(kok, '[data-e3-an]').innerHTML = `MÖ ${yil} · ${gun === 0 ? 'gündönümü' : `${isaret(gun, 0)} gün`} · Syene <b>${saatYazi(saat)}</b> · İskenderiye <b>${saatYazi(((yerelSaat(saat, al.boylam) % 24) + 24) % 24)}</b>`;
    q(kok, '[data-e3-bilgi]').innerHTML = `Güneş yüksekliği: Syene ${isaret(altS)}° · İskenderiye ${isaret(altA)}°. Zenit uzaklığı: Syene ${tr(zS, 2)}° · İskenderiye ${tr(zA, 2)}°${altS > 0 && altA > 0 ? `; fark <b>${tr(zA - zS, 2)}°</b>` : ''}.`;
    adimMetniYaz(cag, d, zA, zS);
    // yıl kutusu zaten sayı gösteriyor
    q(kok, '[data-gun-yazi]').textContent = gun === 0 ? 'gündönümü' : `${isaret(gun, 0)} gün`;
    q(kok, '[data-saat-yazi]').textContent = saatYazi(saat);
    q(kok, '[data-jul-yazi]').textContent = `Jülyen takvimle yaklaşık ${julyenTarih(yil, d)}`;
    q(kok, '[data-egiklik-yazi]').textContent = `Eğiklik ${tr(cag.egiklik, 3)}° (bugün 23,436°)`;
    q(kok, '[data-kuyu-w-yazi]').textContent = `${tr(kuyuW)} m`;
    q(kok, '[data-kuyu-d-yazi]').textContent = `${tr(kuyuD, 0)} m`;
    q(kok, '[data-gorunum-yazi]').textContent = e < 0.5 ? 'Uzaydan bak' : 'Yerden bak';
    kok.querySelectorAll<HTMLElement>('[data-adim-dugme]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.adimDugme! === A.adim)));
    kok.querySelectorAll<HTMLElement>('[data-odak]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.odak === A.odak && e < 0.5)));
  }

  function adimMetniYaz(cag: ReturnType<typeof turetilen>['cag'], d: number, zA: number, zS: number) {
    void cag; void d;
    const enlemFark = al.enlem - sy.enlem;
    const adimlar = [
      `<b>1 · Gölge açısı.</b> İskenderiye'de çubuğun gölgesi, çubuğun boyunun ${tr(Math.tan(zA * RAD), 3)} katı; bu, Güneş ışınıyla çubuk arasında ${tr(zA, 2)}° demek (θ = arctan(gölge / çubuk): gölgenin çubuğa oranının açıya çevrilmesi). Aynı anda Syene'de ışın çubukla ${tr(zS, 2)}° yapıyor, yani neredeyse paralel. Açı, iki yerin de öğle anında en küçüğüdür; saati kaydırınca değiştiğini görebilirsin.`,
    `<b>2 · Merkezdeki açı.</b> Işınlar paralel olduğu için, İskenderiye'deki ${tr(zA, 2)}°'lik açı ile Dünya'nın merkezinde ışına paralel çizilen doğru ile İskenderiye yarıçapı arasındaki açı iç ters açılardır; eşittirler (aynı renkle gösterdim). İki yerin merkezden görünüş açısı ise ${tr(uz.merkezAci, 2)}°: enlem farkı ${tr(enlemFark, 2)}°, ayrıca İskenderiye Syene'nin yaklaşık 3° batısında. Eratosthenes ikisini aynı meridyen saydı; bu farkı "Hata nereden geliyor" bölümünde sayıyla görüyorsun.`,
    `<b>3 · Yay.</b> İki yer arasındaki yay, tam çevrenin ${tr(enlemFark, 2)}°/360° kadarı (iki yerin enlem farkı; öğle anlarında ölçülen gölge açılarının farkı da bu). Eratosthenes'in aktarılan sayıları: 7,2° ve 5000 stadyon.`,
    `<b>4 · Çevre.</b> Bir yay ve onun açısı biliniyorsa, tüm çevre C = (360° / θ) · yay olur. Aktarılan sayılarla 360/7,2 = 50 ve 50 × 5000 = 250 000 stadyon. Kendi sayılarımla, enlem farkı ${tr(enlemFark, 2)}° ve meridyen uzaklığı 791 km: ${Math.round((360 / enlemFark) * 790.7).toLocaleString('tr-TR')} km.`,
    ];
    q(kok, '[data-adim-metin]').innerHTML = adimlar[A.adim - 1];
  }

  // ——— Kamera ———
  function kameraHedefi() {
    const e = yumusak(A.t);
    const { kuyuD } = durum();
    let yakinHedef: THREE.Vector3;
    let yakinMesafe: number;
    if (A.odak === 'sy') { yakinHedef = v3(uz.sy.konum).addScaledVector(v3(uz.sy.Z), -Math.min(kuyuD, 30) * 0.5 + 0.6); yakinMesafe = 9 + Math.min(kuyuD, 30) * 1.15; }
    else if (A.odak === 'al') { yakinHedef = v3(uz.al.konum).addScaledVector(v3(uz.al.Z), 2.0); yakinMesafe = 8.5; }
    else { yakinHedef = new THREE.Vector3(0, 0, 1.4); yakinMesafe = 46; }
    const uzakHedef = new THREE.Vector3(0, 0, -R_SAHNE * 0.86);
    return { hedef: yakinHedef.lerp(uzakHedef, e), mesafe: logLerp(yakinMesafe, 1050, e) };
  }
  function kamerayiKur() {
    const { hedef, mesafe } = kameraHedefi();
    // kullanıcının döndürdüğü yön korunur
    const kendi = kamera.position.clone().sub(kontrol.target);
    if (kendi.lengthSq() > 1e-9) dir = kendi.normalize();
    kontrol.target.copy(hedef);
    kamera.position.copy(hedef).addScaledVector(dir, mesafe);
    kamera.near = Math.max(0.02, mesafe * 0.002);
    kamera.far = mesafe * 12 + 3000;
    kamera.updateProjectionMatrix();
    kontrol.update();
  }

  // ——— Çizim ———
  function boyutla() {
    const w = kap.clientWidth, h = kap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    iste();
  }
  function iste() {
    if (bekliyor) return;
    bekliyor = requestAnimationFrame(kare);
  }
  function kare() {
    bekliyor = 0;
    if (!gorunur || document.hidden) return;
    guncelle();
    kamerayiKur();
    kamera.updateMatrixWorld();
    renderer.render(sahne, kamera);
    etiketleriYerlestir();
  }
  const izleyici = new ResizeObserver(boyutla);
  izleyici.observe(kap);
  const gozlem = new IntersectionObserver((g) => { gorunur = g[g.length - 1].isIntersecting; if (gorunur) iste(); });
  gozlem.observe(kap);
  const gorunurluk = () => { if (!document.hidden) iste(); };
  document.addEventListener('visibilitychange', gorunurluk);
  kontrol.addEventListener('change', iste);

  // ——— t (yerden/uzaydan) geçişi ———
  function tGit(hedef: number, anlik = false) {
    cancelAnimationFrame(geciciKare);
    if (anlik || !animAcik()) {
      A.t = hedef;
      dir = tercihDir(hedef);
      kamera.position.copy(kontrol.target).addScaledVector(dir, 1);
      guncelleSlider();
      iste();
      return;
    }
    const t0 = A.t, d0 = kamera.position.clone().sub(kontrol.target).normalize();
    const d1 = tercihDir(hedef);
    const basla = performance.now();
    const adim = (now: number) => {
      const p = Math.min(1, (now - basla) / 1800);
      A.t = lerp(t0, hedef, yumusak(p));
      const dd = d0.clone().lerp(d1, yumusak(p)).normalize();
      kamera.position.copy(kontrol.target).addScaledVector(dd, 1);
      guncelleSlider();
      iste();
      if (p < 1) geciciKare = requestAnimationFrame(adim);
    };
    geciciKare = requestAnimationFrame(adim);
  }
  const tKay = q<HTMLInputElement>(kok, '[data-e3-t]');
  function guncelleSlider() { tKay.value = String(A.t); }
  tKay.addEventListener('input', () => {
    cancelAnimationFrame(geciciKare);
    A.t = +tKay.value;
    kamera.position.copy(kontrol.target).addScaledVector(tercihDir(A.t), 1);
    iste();
  });
  q(kok, '[data-e3-gorunum]').addEventListener('click', () => { tGit(A.t < 0.5 ? 1 : 0); });
  kok.querySelectorAll<HTMLElement>('[data-odak]').forEach((b) => b.addEventListener('click', () => { A.odak = b.dataset.odak as typeof A.odak; if (A.t < 0.02) { dir = tercihDir(0); kamera.position.copy(kontrol.target).addScaledVector(dir, 1); } if (A.t > 0.02) tGit(0); else iste(); }));
  kok.querySelectorAll<HTMLElement>('[data-adim-dugme]').forEach((b) => b.addEventListener('click', () => {
    A.adim = +b.dataset.adimDugme!;
    if (A.adim >= 2 && A.t < 0.75) tGit(1); else iste();
  }));

  // ——— Denetimler ———
  const yilK = q<HTMLInputElement>(kok, '[data-yil]');
  void yilK;
  const gunK = q<HTMLInputElement>(kok, '[data-gun]');
  const saatK = q<HTMLInputElement>(kok, '[data-saat]');
  const kw = q<HTMLInputElement>(kok, '[data-kuyu-w]');
  const kd = q<HTMLInputElement>(kok, '[data-kuyu-d]');
  gunK.value = String(durum().gun); saatK.value = String(durum().saat); kw.value = String(durum().kuyuW); kd.value = String(durum().kuyuD);
  gunK.addEventListener('input', () => ayarla({ gun: +gunK.value }));
  saatK.addEventListener('input', () => ayarla({ saat: +saatK.value }));
  kw.addEventListener('input', () => ayarla({ kuyuW: +kw.value }));
  kd.addEventListener('input', () => ayarla({ kuyuD: +kd.value }));
  q(kok, '[data-oglen-sy]').addEventListener('click', () => { const { cag, d } = turetilen(); ayarla({ saat: ogleSaati(cag, d) }); });
  q(kok, '[data-oglen-al]').addEventListener('click', () => { const { cag, d } = turetilen(); ayarla({ saat: ogleSaati(cag, d) - (al.boylam - sy.boylam) / 15 }); });
  q(kok, '[data-gundonumu]').addEventListener('click', () => ayarla({ gun: 0 }));
  const eslestir = (p: Record<string, unknown>) => {
    if (p.gun !== undefined && document.activeElement !== gunK) gunK.value = String(p.gun);
    if (p.saat !== undefined && document.activeElement !== saatK) saatK.value = String(p.saat);
    if (p.kuyuW !== undefined && document.activeElement !== kw) kw.value = String(p.kuyuW);
    if (p.kuyuD !== undefined && document.activeElement !== kd) kd.value = String(p.kuyuD);
  };
  const cik = abone((p) => { eslestir(p); iste(); });

  // günü oynat
  const oynat = q<HTMLButtonElement>(kok, '[data-oynat]');
  const dongu = donguKur({
    eleman: kap,
    otomatik: false,
    adim: (dt) => {
      let s = durum().saat + dt * 2.2;
      if (s >= 24) { s = 24; dongu.durdur(); }
      ayarla({ saat: s });
    },
    degisince: (oynuyor) => { oynat.textContent = oynuyor ? 'Durdur' : 'Günü oynat'; oynat.setAttribute('aria-pressed', String(oynuyor)); },
  });
  oynat.addEventListener('click', () => {
    if (!animAcik()) { ayarla({ saat: (durum().saat + 1) % 24 }); return; }
    if (!dongu.oynuyor && durum().saat >= 23.9) ayarla({ saat: 0 });
    dongu.degistir();
  });

  // tam ekran
  const tamBtn = q<HTMLButtonElement>(kok, '[data-e3-tam]');
  const tamKok = kok;
  const tamDegisti = () => { tamBtn.setAttribute('aria-pressed', String(document.fullscreenElement === tamKok)); setTimeout(boyutla, 50); };
  if (!document.fullscreenEnabled) tamBtn.hidden = true;
  tamBtn.addEventListener('click', () => { if (document.fullscreenElement) void document.exitFullscreen(); else void tamKok.requestFullscreen?.({ navigationUI: 'hide' }); });
  document.addEventListener('fullscreenchange', tamDegisti);

  // ——— Temizlik ———
  ayrilirkenYap(() => {
    cancelAnimationFrame(bekliyor);
    cancelAnimationFrame(geciciKare);
    dongu.durdur();
    cik();
    izleyici.disconnect();
    gozlem.disconnect();
    document.removeEventListener('visibilitychange', gorunurluk);
    document.removeEventListener('fullscreenchange', tamDegisti);
    if (document.fullscreenElement === tamKok) void document.exitFullscreen();
    kontrol.dispose();
    sahne.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose?.();
    });
    tasDoku.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    etiketKap.innerHTML = '';
  });

  // Denetim için: sayfa davranışını değiştirmez
  (kok as HTMLElement & { __e3?: unknown }).__e3 = {
    A, tGit, iste, ciz: () => { gorunur = true; guncelle(); kamerayiKur(); kamera.updateMatrixWorld(); renderer.render(sahne, kamera); etiketleriYerlestir(); },
    render: () => renderer.info.render,
    gorunurYap: () => { gorunur = true; },
  };
  void (null as unknown as Tur);
  void GUNES_YARICAP;
  boyutla();
  iste();
}
