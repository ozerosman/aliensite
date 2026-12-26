// Fizik'in arka plan resmi (v0.42.0): gece laboratuvarında Michelson girişimölçeri. Parçalar sitenin optik tezgâhından.
// Tarayıcıda bir kez çizilir, resim ve duvardaki halkaların yeri dosyaya yazılır (kur.mjs). Site bunu yeniden çizmez.
// Eksenler: x sağ, y ileri (duvara doğru), z yukarı; 1 birim 1 cm.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { ayna, cam, camKenari, celik, isinMalzemesi, karisim, leke, odaIsigi, pirinc } from '../../src/scripts/optik/gorunum';
import { ayak, kutu, lamba, silindir, torna } from '../../src/scripts/optik/parcalar';
import { renk } from '../../src/scripts/optik/optik';

const W = 2560, H = 1440, MASA = -4, NM = 632.8;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(r.domElement);
const s = new THREE.Scene(), k = new THREE.PerspectiveCamera(27, W / H, 1, 400);
k.up.set(0, 0, 1); k.position.set(-3, -56, 21); k.lookAt(0, 10, 5.4);
odaIsigi(r, s); s.environmentIntensity = 0.22; s.background = new THREE.Color('#04060e');

// Işık: solda alçak bir masa lambası (sıcak), tavandan çok az soğuk ışık
const sp = new THREE.SpotLight('#ffb873', 1500, 0, 0.62, 0.9); sp.position.set(-30, -6, 26); sp.target.position.set(-6, 0, MASA); sp.castShadow = true; sp.shadow.mapSize.set(2048, 2048); sp.shadow.bias = -0.0005; s.add(sp, sp.target);
const sg = new THREE.DirectionalLight('#7f9dff', 0.28); sg.position.set(20, -30, 40); s.add(sg);
// Duvarı alttan yalayan lamba ışığı ve pencereden gelen soğuk gece ışığı
const dl = new THREE.PointLight('#ffa860', 70, 0, 2); dl.position.set(-30, 24, 0); s.add(dl);
const pn = new THREE.PointLight('#5f86ff', 330, 0, 2); pn.position.set(-8, 6, 34); s.add(pn);

// Oda: duvar ve masa
const duvar = new THREE.Mesh(new THREE.PlaneGeometry(260, 120), new THREE.MeshStandardMaterial({ color: '#33436e', roughness: 0.95 })); duvar.rotation.x = Math.PI / 2; duvar.position.set(0, 34, 30); duvar.receiveShadow = true; s.add(duvar);
const masa = new THREE.Mesh(new THREE.BoxGeometry(76, 34, 2.4), new THREE.MeshStandardMaterial({ color: '#161d30', metalness: 0.5, roughness: 0.42 })); masa.position.set(0, 1, MASA - 1.2); masa.receiveShadow = true; s.add(masa);
{ const n = new THREE.InstancedMesh(new THREE.CircleGeometry(0.17, 14), new THREE.MeshBasicMaterial({ color: '#010207' }), 31 * 13), h = new THREE.InstancedMesh(new THREE.RingGeometry(0.17, 0.23, 18), new THREE.MeshStandardMaterial({ color: '#59627a', metalness: 0.9, roughness: 0.35 }), 31 * 13), q = new THREE.Matrix4(); let i = 0; for (let a = -15; a <= 15; a++) for (let b = -6; b <= 6; b++) { q.makeTranslation(a * 2.5, 1 + b * 2.5, MASA + 0.012); n.setMatrixAt(i, q); h.setMatrixAt(i++, q); } n.frustumCulled = h.frustumCulled = false; s.add(n, h); }

// Düzenek
const BX = 14.2, LZ = -16.5, M1X = 20, M2Y = -7, KY = 7.5; // bölücü, lazer ağzı, uzak ayna, yakın ayna, yönlendirici ayna
const HEDEF = new THREE.Vector3(20.6, 34, 12.6); // duvarda halkaların merkezi
const yerlestir = (g: THREE.Object3D, x: number, y: number, a: number) => { g.position.set(x, y, 0); g.rotation.z = a; s.add(g); return g; };
const aynaKur = (ayakli = true) => { const g = new THREE.Group(); g.add(new THREE.Mesh(torna([[0, -0.03], [1.25, -0.03]]), ayna()), new THREE.Mesh(torna([[1.27, -0.03], [1.55, -0.03], [1.55, 0.55], [0.8, 0.75], [0, 0.75]]), pirinc())); if (ayakli) g.add(ayak(-1.55, MASA, 0.3)); return g; };
yerlestir(aynaKur(), M1X, 0, 0);
// Oynayan ayna: altında kızak ve mikrometre vidası
{ const g = aynaKur(false); g.add(kutu(3, 2.6, 0.5, 0.9, 0, MASA + 0.75, celik()), kutu(3.8, 3, 0.45, 0.9, 0, MASA + 0.23, pirinc(true)), silindir(0.28, 0.28, -1.55 - MASA - 1, (-1.55 + MASA + 1) / 2, pirinc())); const v = new THREE.Mesh(torna([[0.22, 2.4], [0.22, 3.4], [0.42, 3.4], [0.42, 4.6], [0, 4.6]]), celik()); v.position.z = MASA + 0.75; g.add(v); yerlestir(g, BX, M2Y, -Math.PI / 2); }
{ const g = new THREE.Group(), a = 2.2, kb = new THREE.BoxGeometry(a, a, a), d = new THREE.Mesh(new THREE.PlaneGeometry(a * Math.SQRT2, a), cam('#d9f2ff', 0.3)); d.rotation.x = Math.PI / 2; const dg = new THREE.Group(); dg.add(d); dg.rotation.z = -Math.PI / 4; const x = new THREE.Mesh(kb, cam('#9fd8ff', 0.12)), y = new THREE.Mesh(kb, camKenari('#a8e4ff', 0.8)); x.renderOrder = 6; y.renderOrder = 7; g.add(x, y, dg, new THREE.LineSegments(new THREE.EdgesGeometry(kb), new THREE.LineBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.6 })), kutu(2.6, 2.6, 0.3, 0, 0, -1.26, pirinc()), ayak(-1.41, MASA)); yerlestir(g, BX, 0, 0); }
yerlestir(lamba(1.05), LZ, 0, 0); yerlestir(ayak(-1, MASA, -1.4), LZ, 0, 0);
// Işını yukarı, duvara gönderen eğik ayna: normali gelen (+y) ile gidenin açıortayında
const K = new THREE.Vector3(BX, KY, 0), git = HEDEF.clone().sub(K).normalize(), gel = new THREE.Vector3(0, 1, 0), nrm = git.clone().sub(gel).normalize();
{ const g = aynaKur(false); g.quaternion.setFromUnitVectors(new THREE.Vector3(-1, 0, 0), nrm); g.position.copy(K); s.add(g); s.add(ayak(-1.7, MASA, BX, KY + 0.5)); }
s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== duvar && m !== masa) { const t = (m.material as THREE.Material); if (!t.transparent) { m.castShadow = true; m.receiveShadow = true; } } });

// Işınlar (gerçek yol): lazer → bölücü → iki ayna → bölücü → eğik ayna → duvar. Duvara giden demet mercekle açılır; onu site çizer.
const c = renk(NM).map((v) => 0.08 + 0.92 * v), p: number[] = [], cs: number[] = [], ss: number[] = [];
const ek = (a: number[], b: number[], g: number) => { p.push(...a, ...b); cs.push(...c.map((v) => v * g), ...c.map((v) => v * g)); ss.push(1, 2); };
ek([LZ, 0, 0], [BX, 0, 0], 1); ek([BX, 0, 0], [M1X, 0, 0], 0.72); ek([BX, 0, 0], [BX, M2Y, 0], 0.72); ek([BX, 0, 0], [BX, KY, 0], 0.8);
const m = isinMalzemesi(26); m.uniforms.uT.value = 1e5; m.resolution.set(W, H); karisim(m, true); const g = new LineSegmentsGeometry(); g.setPositions(p); g.setColors(cs); g.setAttribute('instanceS', new THREE.InstancedBufferAttribute(new Float32Array(ss), 2)); const l = new LineSegments2(g, m); l.frustumCulled = false; l.renderOrder = 5; s.add(l);
const parla = (x: number, y: number, z: number, b: number, o: number) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: leke(), color: new THREE.Color(...(c as [number, number, number])), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })); q.position.set(x, y, z); q.scale.setScalar(b); q.renderOrder = 8; s.add(q); };
parla(BX, 0, 0, 5, 0.7); parla(M1X, 0, 0, 3.4, 0.6); parla(BX, M2Y, 0, 3.4, 0.6); parla(BX, KY, 0, 3.6, 0.7); parla(LZ, 0, 0, 2.6, 0.5);
// Işının masaya ve duvara yaydığı zayıf kızıl ışık
for (const [x, y, z, i] of [[BX, 1, 1.5, 26], [M1X, 0, 1.5, 10], [0, 0, 0.5, 7], [HEDEF.x, 27, HEDEF.z, 70]] as const) { const q = new THREE.PointLight('#ff3a22', i, 0, 2); q.position.set(x, y, z); s.add(q); }

r.render(s, k);
// Site için: duvardaki halka düzlemi ve ışının çıktığı yer (0..1 ekran oranı)
const ekr = (v: THREE.Vector3) => { const q = v.clone().project(k); return [+((q.x + 1) / 2).toFixed(5), +((1 - q.y) / 2).toFixed(5)]; };
const R = 7.2, yan = new THREE.Vector3(git.x, 0, git.z).normalize(), dik = new THREE.Vector3(-yan.z, 0, yan.x), uzat = 1 / git.y; // eğik gelen koni duvarda git yönünde uzar
(window as unknown as { __veri: unknown }).__veri = { nm: NM, merkez: ekr(HEDEF), uzun: ekr(HEDEF.clone().addScaledVector(yan, R * uzat)), kisa: ekr(HEDEF.clone().addScaledVector(dik, R)), cikis: ekr(K), oynayan: ekr(new THREE.Vector3(BX, M2Y, 0)) };
