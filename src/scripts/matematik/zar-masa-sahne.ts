// ZAR MASASI, sahne (v0.79.0). Zarın kaç geleceğini rastgele sayı seçer; yuvarlanma, seçilen yüz üste gelecek biçimde canlandırılır.
// Bir sıra = bir atış (arka arkaya n zar). Hiçbiri silinmez: yığın büyüyünce zarlar 1/m boyuna iner, sütuna m tanesi yan yana sığar.
// Yalnız bir şey hareket ederken çizilir.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mulberry32 } from '../kubit/kubit-fizik.ts';
import { kuramsalIstatistik, normalYogunluk, cauchyYogunluk, zarTamDagilim, hileliZarTamDagilim } from './dagilim.ts';
import { Yigin, butunYollar, yolSayisi, zarAt, fenerAcisi, fenerYeri, fenerKutusu, fenerKutuOlasiligi, FENER_CM, KUTU_CM, FENER_KUTU } from './zar-masa.ts';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';

const S = 0.95, PX = 1.1, PY = 0.96, PZ = 0.97, MAX_DUR = 60000, MAX_HAR = 2600;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const say = (x: number, n = 0) => x.toLocaleString('tr-TR', { minimumFractionDigits: n, maximumFractionDigits: n }).replace('-', '−');
/** Yüzlerin değeri: BoxGeometry sırası +x −x +y −y +z −z; karşılıklı yüzlerin toplamı 7 */
const YUZ = [3, 4, 1, 6, 2, 5], NOR = [V(1), V(-1), V(0, 1), V(0, -1), V(0, 0, 1), V(0, 0, -1)];
const UST = [1, 2, 3, 4, 5, 6].map((v) => new THREE.Quaternion().setFromUnitVectors(NOR[YUZ.indexOf(v)], V(0, 1)));
const YON = V(0, 1), durus = (v: number, aci: number) => new THREE.Quaternion().setFromAxisAngle(YON, aci).multiply(UST[v - 1]);

function atlas(zemin: string, benek: string, tek: string) {
  const c = document.createElement('canvas'), k = 256; c.width = 3 * k; c.height = 2 * k; const x = c.getContext('2d')!; x.fillStyle = zemin; x.fillRect(0, 0, c.width, c.height);
  const B: Record<number, number[][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
  for (let i = 0; i < 6; i++) { const v = YUZ[i], ox = (i % 3) * k + k / 2, oy = Math.floor(i / 3) * k + k / 2; for (const [a, b] of B[v]) { const r = v === 1 ? 34 : 23, px = ox + a * 58, py = oy + b * 58, g = x.createRadialGradient(px, py + r * 0.35, r * 0.1, px, py, r); g.addColorStop(0, v === 1 ? tek : benek); g.addColorStop(0.86, v === 1 ? tek : benek); g.addColorStop(1, zemin); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function zarGeo(ince: number) {
  const g = ince ? new RoundedBoxGeometry(S, S, S, ince, 0.13) : new THREE.BoxGeometry(S, S, S), uv = g.attributes.uv as THREE.BufferAttribute, n = uv.count / 6;
  for (let f = 0; f < 6; f++) for (let i = f * n; i < (f + 1) * n; i++) uv.setXY(i, ((f % 3) + kis(uv.getX(i), 0.01, 0.99)) / 3, (1 - Math.floor(f / 3) + kis(uv.getY(i), 0.01, 0.99)) / 2);
  g.clearGroups(); return g;
}
/** Ceviz masa: boyuna damar, tahta ekleri */
function ahsap() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d')!, r = mulberry32(7); x.fillStyle = '#5b3a22'; x.fillRect(0, 0, 1024, 1024);
  for (let t = 0; t < 4; t++) { const y0 = t * 256; x.fillStyle = `rgba(${r() < 0.5 ? '20,8,0' : '150,95,50'},${0.08 + 0.1 * r()})`; x.fillRect(0, y0, 1024, 256);
    for (let i = 0; i < 170; i++) { const y = y0 + r() * 256, g = 2 + 7 * r(), f = r() * 6; x.strokeStyle = `rgba(${r() < 0.65 ? '32,14,4' : '176,120,70'},${0.05 + 0.13 * r()})`; x.lineWidth = 0.6 + 2 * r() * r(); x.beginPath(); for (let u = 0; u <= 1024; u += 32) { const v = kis(y + g * Math.sin((u / 1024) * 2 * Math.PI + f), y0 + 1, y0 + 255); u ? x.lineTo(u, v) : x.moveTo(u, v); } x.stroke(); }
    x.fillStyle = 'rgba(12,5,1,0.75)'; x.fillRect(0, y0, 1024, 2.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

type Poz = { p: THREE.Vector3; q: THREE.Quaternion; b?: number };
/** Hareketli bir parça: t0'dan başlayan, `sure` süren yol; biter bitmez `son` */
interface Ucus { t0: number; sure: number; yol: (u: number, c: Poz) => void; parca: number; son?: () => void }

export function zarMasasiKur(kok: HTMLElement) {
  const q = <E extends HTMLElement>(s: string) => kok.querySelector<E>(s)!, hepsi = (s: string) => [...kok.querySelectorAll<HTMLButtonElement>(s)];
  const tuval = q<HTMLCanvasElement>('[data-tuval]'), soz = q('[data-soz]'), ipucu = q('[data-ipucu]'), etiket = q('[data-etiket]');
  const cizer = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, powerPreference: 'high-performance' });
  cizer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); cizer.toneMapping = THREE.ACESFilmicToneMapping; cizer.toneMappingExposure = 1.08; cizer.shadowMap.enabled = true; cizer.shadowMap.type = THREE.PCFSoftShadowMap;
  const sahne = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(cizer), oda = pm.fromScene(new RoomEnvironment(), 0.04); sahne.environment = oda.texture; sahne.environmentIntensity = 0.32; pm.dispose();
  const kam = new THREE.PerspectiveCamera(30, 1, 0.5, 600);
  const lamba = new THREE.SpotLight('#ffe2b4', 3.6, 0, 0.6, 0.75, 0); lamba.castShadow = true; lamba.shadow.mapSize.set(2048, 2048); lamba.shadow.bias = -0.0004; lamba.shadow.normalBias = 0.03; sahne.add(lamba, lamba.target);
  sahne.add(new THREE.HemisphereLight('#cfd8ff', '#3a2413', 0.28));

  // ---- Malzemeler ----
  const geolar = [zarGeo(3), zarGeo(1), zarGeo(0)], geo = geolar[0], fil = atlas('#f3e8cf', '#1d1712', '#a3281c'), kirmizi = atlas('#8f1d1a', '#f6e9cf', '#f6e9cf');
  const zarM = new THREE.MeshStandardMaterial({ map: fil, roughness: 0.34, metalness: 0 }), isikM = new THREE.MeshStandardMaterial({ color: '#ffb84d', emissive: '#ff8a1c', emissiveIntensity: 0.55, roughness: 0.3 });
  const duran = new THREE.InstancedMesh(geo, zarM, MAX_DUR), giden = new THREE.InstancedMesh(geo, zarM, MAX_HAR);
  for (const m of [duran, giden]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; sahne.add(m); }
  duran.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const beyaz = new THREE.Color(1, 1, 1), secRenk = new THREE.Color(1.5, 1.12, 0.6); for (let i = 0; i < MAX_DUR; i++) duran.setColorAt(i, beyaz);
  const tahta = ahsap(), masaM = new THREE.MeshStandardMaterial({ map: tahta, roughness: 0.52 }), masa = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), masaM); masa.receiveShadow = true; sahne.add(masa);
  const pirinc = new THREE.MeshStandardMaterial({ color: '#e0ab52', metalness: 0.95, roughness: 0.28, envMapIntensity: 2.4, emissive: '#6b4410', emissiveIntensity: 0.55 });
  const tel = new THREE.Mesh(new THREE.BufferGeometry(), pirinc); tel.castShadow = true; sahne.add(tel);
  const cetvel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, depthWrite: false })); cetvel.rotation.x = -Math.PI / 2; cetvel.receiveShadow = true; sahne.add(cetvel);
  // Fener: çizgiden 10 cm geride duran, dönen gövde
  const FZ = (FENER_CM / KUTU_CM) * PX, fener = new THREE.Group(), govde = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.5, 32), pirinc), basi = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.17, 0.62, 24), pirinc), cam = new THREE.Mesh(new THREE.CircleGeometry(0.23, 24), new THREE.MeshBasicMaterial({ color: '#fff3d0' }));
  govde.position.y = 0.25; const bas = new THREE.Group(); basi.rotation.x = -Math.PI / 2; basi.position.set(0, 0.68, -0.22); cam.position.set(0, 0.68, -0.54); cam.rotation.y = Math.PI; bas.add(basi, cam); fener.add(govde, bas); fener.scale.setScalar(1.45); fener.position.z = FZ; fener.traverse((o) => { o.castShadow = true; }); fener.visible = false; sahne.add(fener);
  const isinlar = new THREE.Group(); sahne.add(isinlar);
  const isinG = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0).rotateX(-Math.PI / 2), izG = new THREE.CircleGeometry(0.2, 20);

  // ---- Durum ----
  let kip: 'zar' | 'fener' = 'zar', n = 2, isik = 1, hileli = false, telAcik = true, surekli = false, yollar = false, tasan = 0;
  const rng = mulberry32((Date.now() ^ 0x5bd1e995) >>> 0);
  let y = new Yigin(11), sut: number[] = [], ucuslar: Ucus[] = [], yerdeki: Poz[] = [], sonDeger: number[] = [], saat = 0, dizilme: { t0: number; m: number } | null = null, tumu = true, ustunde = -1, atiyor = false, ilkAtis = true;
  const sutunSay = () => (kip === 'zar' ? 5 * n + 1 : FENER_KUTU), der = () => (kip === 'zar' ? n : 1), en = () => sutunSay() * PX, X = (k: number) => (k - (sutunSay() - 1) / 2) * PX;
  const sinir = () => Math.round(kis(en() * 0.6, 14, 22));
  /** k. sütundaki s. atışın j. zarı; m: zarların küçülmesi */
  const yeri = (k: number, s: number, j: number, m = y.m) => V(X(k) + ((s % m) - (m - 1) / 2) * (0.985 / m), (S / 2 + Math.floor(s / m) * PY) / m, (-0.5 - j * PZ) / m);
  const yuzAci = (k: number, s: number, j: number) => ((k * 7 + s * 13 + j * 5) % 4) * (Math.PI / 2);
  const mt = new THREE.Matrix4(), bir = V(1, 1, 1), poz: Poz = { p: V(), q: new THREE.Quaternion(), b: 1 };

  // ---- Yığın ----
  const qs = new THREE.Quaternion(), dur = (k: number, s: number, j: number, d: number[]) => (kip === 'zar' ? qs.copy(durus(d[j], yuzAci(k, s, j))) : qs.identity());
  /** Yalnız eklenen aralık ekran kartına gider; yığın yenilenince hepsi */
  const yolla = (ilk: number) => { for (const [a, w] of [[duran.instanceMatrix, 16], [duran.instanceColor!, 3]] as const) { if (tumu) a.clearUpdateRanges(); else a.addUpdateRange(ilk * w, (duran.count - ilk) * w); a.needsUpdate = true; } };
  function siraKoy(k: number, s: number, d: number[], gonder = true) {
    const ilk = duran.count, b = bir.setScalar(1 / y.m); for (let j = 0; j < der() && duran.count < MAX_DUR; j++) { const i = duran.count++; duran.setMatrixAt(i, mt.compose(yeri(k, s, j), dur(k, s, j, d), b)); duran.setColorAt(i, k === ustunde ? secRenk : beyaz); sut[i] = k; }
    bir.setScalar(1); if (gonder) yolla(ilk);
  }
  /** Yığını baştan dizer. o < 1: zarlar eski boylarından (m0) yeni yerlerine giderken */
  function yiginYenile(o = 1, m0 = y.m) {
    duran.geometry = geolar[y.m < 3 ? 0 : y.m < 6 ? 1 : 2]; duran.count = 0; if (o >= 1) sut = []; tumu = true; const p = V(), e = o * o * (3 - 2 * o);
    y.satir.forEach((q, k) => q.forEach((d, s) => { if (havada.has(k * 1e6 + s)) return; if (o >= 1) return siraKoy(k, s, d, false); const b = bir.setScalar(1 / m0 + (1 / y.m - 1 / m0) * e); for (let j = 0; j < der() && duran.count < MAX_DUR; j++) { const i = duran.count++; p.lerpVectors(yeri(k, s, j, m0), yeri(k, s, j), e); duran.setMatrixAt(i, mt.compose(p, dur(k, s, j, d), b)); duran.setColorAt(i, beyaz); sut[i] = k; } bir.setScalar(1); }));
    yolla(0); if (o >= 1) telCiz();
  }
  function renkle() { for (let i = 0; i < duran.count; i++) duran.setColorAt(i, sut[i] === ustunde ? secRenk : beyaz); duran.instanceColor!.clearUpdateRanges(); duran.instanceColor!.needsUpdate = true; }
  const beklenen = (k: number) => y.N * (kip === 'fener' ? fenerKutuOlasiligi(k) : (hileli ? hileliZarTamDagilim(n) : zarTamDagilim(n)).olasilik[k]);
  let telN = -1;
  function telCiz() {
    tel.visible = telAcik && y.N >= 20; if (!tel.visible) return; telN = y.N;
    const st = kip === 'zar' ? kuramsalIstatistik(hileli ? 'hileli' : 'zar', n)! : null, W = en() / 2 + 0.6, nok: THREE.Vector3[] = [];
    for (let i = 0; i <= 90; i++) { const x = -W + (2 * W * i) / 90, h = st ? normalYogunluk(n + x / PX + (sutunSay() - 1) / 2, st.ortalama, st.ss) : (cauchyYogunluk((x / PX) * (KUTU_CM / FENER_CM)) * KUTU_CM) / FENER_CM; nok.push(V(x, 0.05 + ((y.N * h) / y.m ** 2) * PY, 0.12)); }
    tel.geometry.dispose(); tel.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(nok), 180, 0.045 + en() * 0.0009, 8);
  }
  /** Havada olan sıralar (sütun·10⁶ + sıra): yığın yeniden dizilirken yerleri boş kalır */
  const havada = new Set<number>();
  /** Atışı yığına işler, sıradaki yerini verir. Yer kalmadıysa zarlar birlikte küçülür */
  function isle(k: number, d: number[]) { if (k < 0) { tasan++; y.N++; return -1; } const e = y.m, r = y.ekle(k, d); havada.add(k * 1e6 + r.sira); if (r.kuculdu) { if (animAcik()) { dizilme = { t0: saat, m: dizilme?.m ?? e }; yiginYenile(0, dizilme.m); } else yiginYenile(); } return r.sira; }
  /** Havadaki sıra yerine kondu */
  function kondu(k: number, s: number, d: number[]) { havada.delete(k * 1e6 + s); if (!dizilme) siraKoy(k, s, d); }
  const dolduMu = () => (y.N + 1) * der() > MAX_DUR - 200;

  // ---- Masa ve cetvel ----
  function cetvelCiz() {
    const k = sutunSay(), c = document.createElement('canvas'), o = Math.min(96, 4096 / (k + 2)); c.width = Math.round((k + 2) * o); c.height = Math.round(o * 1.3); const x = c.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f7e6bd'; x.strokeStyle = '#f7e6bdaa'; x.lineWidth = o * 0.03; x.beginPath(); x.moveTo(o * 0.6, 2); x.lineTo(c.width - o * 0.6, 2); x.stroke();
    if (kip === 'zar') { const ad = k > 40 ? 5 : k > 22 ? 2 : 1; x.font = `600 ${o * (ad > 1 ? 0.86 : 0.6)}px "Space Grotesk Variable", Inter, sans-serif`; for (let i = 0; i < k; i++) if ((i + n) % ad === 0) x.fillText(String(i + n), (i + 1.5) * o, o * 0.62); }
    else { x.font = `600 ${o * 0.5}px "Space Grotesk Variable", Inter, sans-serif`; for (let i = 0; i <= k; i += 4) { const cm = (i - k / 2) * KUTU_CM; x.fillText(cm ? `${say(cm)} cm` : '0', (i + 1) * o, o * 0.66); x.beginPath(); x.moveTo((i + 1) * o, 2); x.lineTo((i + 1) * o, o * 0.22); x.stroke(); } }
    const m = cetvel.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.map = new THREE.CanvasTexture(c); m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 8; m.needsUpdate = true; const g = 1.3 * PX; cetvel.scale.set((k + 2) * PX, g, 1); cetvel.position.set(0, 0.012, 0.14 + g / 2);
  }
  const onZ = () => (kip === 'zar' ? 5 : 3.4);
  function masaKur() {
    y = new Yigin(sutunSay(), yollar ? Infinity : sinir()); tasan = 0; ucuslar = []; havada.clear(); dizilme = null; isinlar.clear(); atiyor = false; ustunde = -1; etiket.hidden = true;
    duran.material = giden.material = kip === 'zar' ? zarM : isikM; zarM.map = hileli ? kirmizi : fil; zarM.needsUpdate = true; fener.visible = kip === 'fener';
    const W = Math.max(en() + 7, 20), on = onZ() + 4.2, arka = -der() - 3.5; masa.scale.set(W, 0.7, on - arka); masa.position.set(0, -0.35, (on + arka) / 2); tahta.repeat.set(W / 26, (on - arka) / 13);
    const R = Math.max(en(), 14); lamba.position.set(-R * 0.55, R * 1.7, R * 1.05); lamba.target.position.set(0, 1, 0); const sk = lamba.shadow.camera; sk.near = R * 0.6; sk.far = R * 4; sk.updateProjectionMatrix();
    cetvelCiz(); yiginYenile(); if (kip === 'zar') zarlariKoy(); else yerdeki = []; sozYaz(); iste();
  }

  // ---- Öndeki zarlar ----
  /** n zar için üst üste binmeyen yerler */
  function duraklar(cx: number, cz: number): Poz[] {
    const sira = n > 5 ? 2 : 1, r: Poz[] = []; for (let i = 0; i < n; i++) { const a = Math.floor((i * sira) / n), ilk = Math.ceil((a * n) / sira), kac = Math.ceil(((a + 1) * n) / sira) - ilk; r.push({ p: V(cx + (i - ilk - (kac - 1) / 2) * 1.75 + (rng() - 0.5) * 0.3, S / 2, cz + (a - (sira - 1) / 2) * 1.8 + (rng() - 0.5) * 0.4), q: new THREE.Quaternion() }); } return r;
  }
  const yarim = () => Math.max(en() / 2, 6), dolu = () => ((Math.ceil(n / (n > 5 ? 2 : 1)) - 1) * 1.75) / 2;
  function zarlariKoy() { yerdeki = duraklar(0, onZ()); sonDeger = yerdeki.map(() => zarAt(rng, false)); yerdeki.forEach((d, i) => d.q.copy(durus(sonDeger[i], (rng() - 0.5) * 1.4))); }

  // ---- Atış ----
  const destek = (a: THREE.Quaternion) => { const e = mt.makeRotationFromQuaternion(a).elements; return (S / 2) * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])); };
  function zarFirlat(cikis?: THREE.Vector3[], hiz?: THREE.Vector3) {
    if (atiyor) return; if (dolduMu()) return sozYaz(); if (yollar) { yollar = false; masaKur(); }
    ilkAtis = false; ipucu.classList.add('gizli');
    const d = Array.from({ length: n }, () => zarAt(rng, hileli)), top = d.reduce((a, b) => a + b, 0), k = top - n, S0 = saat;
    if (!animAcik()) { yerdeki.forEach((p, i) => p.q.copy(durus(d[i], 0.3 * i))); kondu(k, isle(k, d), d); telCiz(); sozYaz(d); return iste(); }
    const sag = yarim() + 3, c0 = cikis ?? yerdeki.map((_, i) => V(sag - 0.6 * i, 3.2 + 0.4 * (i % 3), onZ() + 3 - 0.5 * (i % 2))), v = hiz ?? V(-14, 0, -4), ort = c0.reduce((a, b) => a.add(b), V()).divideScalar(n);
    const sx = Math.max(0, yarim() - dolu() - 0.4), hedef = duraklar(kis(cikis ? ort.x + v.x * 0.3 : (rng() - 0.5) * 3, -sx, sx), kis(cikis ? ort.z + v.z * 0.16 : onZ() + (rng() - 0.5) * 0.8, onZ() - 0.5, onZ() + 1.7)); // yığının önünde dursunlar
    hedef.forEach((h, i) => h.q.copy(durus(d[i], (rng() - 0.5) * 2.4))); yerdeki = []; atiyor = true; let kalan = n;
    hedef.forEach((h, i) => {
      const a = c0[i % c0.length].clone(), yn = h.p.clone().sub(a).setY(0); if (yn.lengthSq() < 0.01) yn.set(-1, 0, 0); const eks = V().crossVectors(YON, yn.clone().normalize()), A = Math.max(5, yn.length() / 0.62) + 3 * rng(), T = 0.95 + 0.3 * rng(), dq = new THREE.Quaternion();
      ucuslar.push({ t0: S0 + 0.03 * i, sure: T, parca: 1, yol: (u, c) => {
        const e = 1 - (1 - u) ** 2.3; c.p.lerpVectors(a, h.p, e); c.q.copy(h.q).premultiply(dq.setFromAxisAngle(eks, -A * (1 - e)));
        const f = u < 0.34 ? a.y * (1 - (u / 0.34) ** 2) : u < 0.64 ? 1.15 * 4 * ((u - 0.34) / 0.3) * (1 - (u - 0.34) / 0.3) : u < 0.82 ? 0.32 * 4 * ((u - 0.64) / 0.18) * (1 - (u - 0.64) / 0.18) : 0; c.p.y = destek(c.q) + Math.max(0, f);
      }, son: () => { yerdeki[i] = h; if (--kalan) return; sozYaz(d); siraya(d, k); } });
    });
    iste();
  }
  /** Duran zarlar okunduktan sonra toplamın sütununa dizilir */
  function siraya(d: number[], k: number) {
    const kalkan = yerdeki.map((p) => ({ p: p.p.clone(), q: p.q.clone() })), t = saat + 0.55, s = isle(k, d); let kalan = n;
    kalkan.forEach((a, j) => { const h = yeri(k, s, j), m0 = y.m, hq = durus(d[j], yuzAci(k, s, j)), tep = Math.max(a.p.y, h.y) + 1.6;
      ucuslar.push({ t0: t + 0.05 * (n - 1 - j), sure: 0.55, parca: 1, yol: (u, c) => { const e = u * u * (3 - 2 * u); if (u > 0) yerdeki = []; c.b = 1 + (1 / m0 - 1) * e; c.p.lerpVectors(a.p, h, e); const b = 4 * e * (1 - e); c.p.y += b * (tep - (a.p.y + h.y) / 2); c.q.slerpQuaternions(a.q, hq, Math.min(1, e * 1.25)); }, son: () => {
        if (--kalan) { yerdeki = []; const g: Poz = { p: h, q: hq, b: 1 / m0 }; bekleyen.push(g); return; } bekleyen = []; yerdeki = []; kondu(k, s, d); telCiz(); sozYaz(d); atiyor = false; zarlariKoy();
      } }); });
  }
  let bekleyen: Poz[] = [];

  /** Bir atışı yukarıdan sütununa bırakır */
  function dusur(k: number, d: number[], gec: number) {
    if (dolduMu()) return surekliYaz(false); const s = isle(k, d); if (s < 0) return; if (!animAcik()) return kondu(k, s, d);
    const son = yeri(k, s, 0).y, bas0 = Math.max(sinir(), y.tepe) * PY + 5 + 3 * rng(), T = Math.sqrt((2 * (bas0 - son)) / 62); let kalan = der();
    for (let j = 0; j < der(); j++) { const hq = kip === 'zar' ? durus(d[j], yuzAci(k, s, j)) : new THREE.Quaternion(), eks = V(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), dq = new THREE.Quaternion(), dn = kip === 'zar' ? 5 * rng() : 0;
      ucuslar.push({ t0: saat + gec, sure: T, parca: 0, yol: (u, c) => { const h = yeri(k, s, j); c.b = 1 / y.m; c.p.copy(h); c.p.y = bas0 - (bas0 - h.y) * u * u; c.q.copy(hq).premultiply(dq.setFromAxisAngle(eks, dn * (1 - u) ** 2)); }, son: () => { if (!--kalan) kondu(k, s, d); } }); }
  }
  const rastgele = (): [number, number[]] => { if (kip === 'zar') { const d = Array.from({ length: n }, () => zarAt(rng, hileli)); return [d.reduce((a, b) => a + b, 0) - n, d]; } let t = 0; for (let i = 0; i < isik; i++) t += fenerYeri(fenerAcisi(rng)); return [fenerKutusu(t / isik), []]; };
  function cokAt(kac: number, yay: number) { if (dolduMu()) return sozYaz(); if (yollar) { yollar = false; masaKur(); } ipucu.classList.add('gizli'); for (let i = 0; i < kac; i++) { const [k, d] = rastgele(); dusur(k, d, (i / kac) * yay); } telCiz(); sozYaz(); iste(); }
  function yollariDiz() { if (n > 3) return; surekliYaz(false); hileli = false; yollar = true; masaKur(); basKur(); ipucu.classList.add('gizli'); const h = butunYollar(n); for (let i = h.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [h[i], h[j]] = [h[j], h[i]]; } h.forEach((d, i) => dusur(d.reduce((a, b) => a + b, 0) - n, d, (i / h.length) * 2.6)); telCiz(); sozYaz(); iste(); }

  // ---- Fener ----
  function fenerYak() {
    if (atiyor) return; if (dolduMu()) return sozYaz(); ipucu.classList.add('gizli'); isinlar.clear(); const acilar = Array.from({ length: isik }, () => fenerAcisi(rng)), yer = acilar.map((a) => fenerYeri(a)), ort = yer.reduce((a, b) => a + b, 0) / isik, k = fenerKutusu(ort), cmX = (c: number) => (c / KUTU_CM) * PX, W = masa.scale.x / 2;
    acilar.forEach((a, i) => { const x = cmX(yer[i]), ic = Math.abs(x) < W, boyu = ic ? Math.hypot(x, FZ) : W / Math.abs(Math.sin(a)), m = new THREE.Mesh(isinG, new THREE.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); m.scale.set(boyu, 1, 0.09); m.position.set(0, 0.16, FZ); m.rotation.y = Math.PI / 2 - a; m.userData.t = saat; isinlar.add(m);
      if (ic) { const z = new THREE.Mesh(izG, new THREE.MeshBasicMaterial({ color: '#fff0c4', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); z.position.set(x, 0.42, 0.05); z.userData.t = saat; isinlar.add(z); } });
    bas.rotation.y = -acilar[isik - 1]; sozYaz(undefined, ort, yer);
    if (!animAcik()) { const s = isle(k, []); if (s >= 0) kondu(k, s, []); telCiz(); sozYaz(undefined, ort, yer); return iste(); }
    if (k < 0) { isle(k, []); return iste(); }
    atiyor = true; const s = isle(k, []), h = yeri(k, s, 0), m0 = y.m, b0 = V(cmX(ort), 0.4, 0.6);
    ucuslar.push({ t0: saat + 0.45, sure: 0.6, parca: 1, yol: (u, c) => { const e = u * u * (3 - 2 * u); c.b = 1 + (1 / m0 - 1) * e; c.p.lerpVectors(b0, h, e); c.p.y += 4 * e * (1 - e) * (1.2 + h.y / 2); c.p.z += 4 * e * (1 - e) * 1.4; c.q.identity(); }, son: () => { kondu(k, s, []); telCiz(); atiyor = false; } }); iste();
  }

  // ---- Yazı ----
  const yaz = (a: string, b = '') => { soz.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; soz.append(s); } };
  function sozYaz(d?: number[], ort?: number, yer?: number[]) {
    const kac = y.N ? `${say(y.N)} atış${dolduMu() ? ', masa doldu' : ''}${tasan ? `, ${say(tasan)} tanesi masaya sığmadı` : ''}` : '';
    if (yollar) { const enC = Math.max(...Array.from({ length: 5 * n + 1 }, (_, i) => yolSayisi(n, i + n))); return yaz(`${say(6 ** n)} yolun hepsi, birer kez`, n === 1 ? 'Her sayıya bir yol var; şekil düz.' : `En uçtaki toplama 1 yol çıkıyor, ortadakine ${enC}.`); }
    if (ort !== undefined && yer) { const cm = (v: number) => (Math.abs(v) >= 100 ? `${say(v / 100, 1)} m` : `${say(v, 1)} cm`), uz = yer.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)); return yaz(isik === 1 ? `Işık ${cm(ort)} noktasına vurdu` : `${isik} ışığın ortalaması ${cm(ort)}`, isik > 1 ? `En uzağa giden ${cm(uz)}` : fenerKutusu(ort) < 0 ? 'Masaya sığmadı' : kac); }
    if (d) return yaz(d.length > 1 ? `${d.join(' + ')} = ${d.reduce((a, b) => a + b, 0)}` : String(d[0]), kac);
    yaz(kac);
  }

  // ---- Kamera: yığın, cetvel ve öndeki zarlar hep kadrajda ----
  let sap = -0.24, egim = 0.44, yakin = 1; const kd = { h: V(0, 2, 0), r: 24 }, kh = { h: V(0, 2, 0), r: 24 }; let ilkKam = true;
  const yonu = () => V(Math.sin(sap) * Math.cos(egim), Math.sin(egim), Math.cos(sap) * Math.cos(egim));
  function kadraj() {
    const W = en() / 2, tepe = Math.max(yollar ? Math.max(y.tepe * 1.1, 6) : Math.max(y.tepe + 1.5, sinir() * 0.5), 4) * PY, w2 = Math.min(W, 6), nk = [V(-W, 0, 0.8), V(W, 0, 0.8), V(-W, 0, -der()), V(W, 0, -der()), V(-W * 0.55, tepe, 0), V(W * 0.55, tepe, 0), V(0, tepe, -der()), V(-w2, 0, onZ() + 1.6), V(w2, 0, onZ() + 1.6)];
    const h = tuval.clientHeight || 1, ust = 1 - (2 * (parseFloat(getComputedStyle(kok).getPropertyValue('--ust')) + 92)) / h, alt = -1 + (2 * (q('.zm-alt').offsetHeight - 14)) / h, y0 = yonu(), p = V(); kh.h.set(0, tepe * 0.4, 0); kh.r = 30; const k = kam.clone();
    for (let i = 0; i < 16; i++) {
      k.position.copy(kh.h).addScaledVector(y0, kh.r); k.lookAt(kh.h); k.updateMatrixWorld(); let [a, b, c, d] = [9, -9, 9, -9]; for (const v of nk) { p.copy(v).project(k); a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.y); d = Math.max(d, p.y); }
      const tan = Math.tan((kam.fov * Math.PI) / 360) * kh.r, sg = V().setFromMatrixColumn(k.matrixWorld, 0), yk = V().setFromMatrixColumn(k.matrixWorld, 1); kh.h.addScaledVector(sg, ((a + b) / 2) * tan * k.aspect).addScaledVector(yk, ((c + d) / 2 - (ust + alt) / 2) * tan); kh.r *= Math.max((b - a) / 1.8, (d - c) / (ust - alt)) ** 0.8;
    }
    kh.r /= yakin; if (ilkKam || !animAcik()) { kd.h.copy(kh.h); kd.r = kh.r; ilkKam = false; }
  }

  // ---- Döngü ----
  let kare = 0, son = 0, bitti = false, birikim = 0; const gorsun = V();
  function iste() { if (!kare && !bitti) kare = requestAnimationFrame(dongu); }
  function dongu(t: number) {
    kare = 0; const dt = Math.min(0.05, Math.max(0.001, (t - (son || t - 16)) / 1000)); son = t; saat += dt; let canli = false;
    if (surekli && !atiyor) { birikim += dt * Math.min(900, 9 + y.N * 0.4); const m = Math.floor(birikim); birikim -= m; for (let i = 0; i < m; i++) { const [k, d] = rastgele(); dusur(k, d, 0); } if (m) sozYaz(); if (y.N > telN * 1.02) telCiz(); canli = true; }
    // Uçuşlar
    giden.count = 0; const koy = (p: Poz) => { if (giden.count < MAX_HAR) giden.setMatrixAt(giden.count++, mt.compose(p.p, p.q, bir.setScalar(p.b ?? 1))); bir.setScalar(1); }, biten: Ucus[] = [], kalanlar: Ucus[] = [];
    for (const u of ucuslar) { const r = (saat - u.t0) / u.sure; if (r >= 1) biten.push(u); else { kalanlar.push(u); poz.b = 1; if (r >= 0) { u.yol(r, poz); koy(poz); } else if (u.parca) { u.yol(0, poz); if (!yerdeki.length) koy(poz); } } }
    ucuslar = kalanlar; for (const u of biten) u.son?.();
    if (tutulan) tut(dt); yerdeki.forEach((p) => p && koy(p)); bekleyen.forEach(koy); giden.instanceMatrix.needsUpdate = true; if (ucuslar.length || tutulan || biten.length) canli = true;
    if (dizilme) { const o = (saat - dizilme.t0) / 0.8; if (o >= 1) { dizilme = null; yiginYenile(); } else yiginYenile(o, dizilme.m); canli = true; }
    for (const m of [...isinlar.children] as THREE.Mesh[]) { const yas = saat - m.userData.t; (m.material as THREE.MeshBasicMaterial).opacity = 0.85 * Math.exp(-Math.max(0, yas - 0.35) * 2.4); if (yas > 2.6) isinlar.remove(m); canli = true; }
    kadraj(); const a = 1 - Math.exp(-dt * 4), f = kh.h.distanceTo(kd.h) + Math.abs(kh.r - kd.r); kd.h.lerp(kh.h, donuyor ? 1 : a); kd.r += (kh.r - kd.r) * (donuyor ? 1 : a); if (f > 0.02) canli = true; kam.position.copy(kd.h).addScaledVector(yonu(), kd.r); kam.lookAt(kd.h); kam.updateMatrixWorld();
    if (ilkAtis && kip === 'zar' && yerdeki.length) { gorsun.set(0, 0, 0); yerdeki.forEach((p) => gorsun.add(p.p)); gorsun.divideScalar(yerdeki.length); gorsun.y = 1.5; gorsun.project(kam); ipucu.style.transform = `translate(${((gorsun.x + 1) / 2) * tuval.clientWidth}px, ${((1 - gorsun.y) / 2) * tuval.clientHeight}px) translate(-50%, -100%)`; }
    cizer.render(sahne, kam); tumu = false; if (canli) iste(); else son = 0;
  }

  // ---- Fare: zarları tut ve fırlat, boş yerde dön, sütunun üstünde oku ----
  const kutu = new THREE.Box3(), vur = V(), isini = new THREE.Raycaster(), fp = new THREE.Vector2(), duz = new THREE.Plane(YON, -1.7), el = V(), elO = V(), elV = V(); let tutulan = 0, donuyor = false, sx = 0, sy = 0;
  const nisan = (e: PointerEvent) => { const r = tuval.getBoundingClientRect(); fp.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); isini.setFromCamera(fp, kam); };
  const zarMi = () => kip === 'zar' && !atiyor && yerdeki.some((p) => isini.ray.distanceToPoint(p.p) < 0.95);
  function tut(dt: number) { elV.lerp(V().subVectors(el, elO).divideScalar(dt), 0.35); elO.copy(el); yerdeki.forEach((p, i) => { const a = (i / n) * 6.283 + saat * 5, r = n > 1 ? 0.62 + 0.09 * n : 0; p.p.lerp(V(el.x + r * Math.cos(a), el.y + 0.25 * Math.sin(saat * 23 + i * 2), el.z + r * Math.sin(a)), 1 - Math.exp(-dt * 18)); p.q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(Math.sin(i), 1, Math.cos(i)).normalize(), dt * 9)); }); }
  tuval.addEventListener('pointerdown', (e) => { if (e.button) return; nisan(e); tuval.setPointerCapture(e.pointerId); sx = e.clientX; sy = e.clientY; if (zarMi()) { if (isini.ray.intersectPlane(duz, el)) { elO.copy(el); elV.set(0, 0, 0); tutulan = 1; ipucu.classList.add('gizli'); surekliYaz(false); tuval.style.cursor = 'grabbing'; } } else donuyor = true; etiketKapat(); iste(); });
  tuval.addEventListener('pointermove', (e) => {
    nisan(e); if (tutulan) { const v = V(); if (isini.ray.intersectPlane(duz, v)) el.set(kis(v.x, -yarim() - 4, yarim() + 4), v.y, kis(v.z, 0.8, onZ() + 5)); return iste(); }
    if (donuyor) { sap = kis(sap - (e.clientX - sx) * 0.005, -1.15, 1.15); egim = kis(egim + (e.clientY - sy) * 0.004, 0.1, 1.35); sx = e.clientX; sy = e.clientY; return iste(); }
    const z = zarMi(); tuval.style.cursor = z ? 'grab' : 'default'; let k = -1; if (!z) { let en1 = Infinity; y.satir.forEach((q, i) => { if (!q.length) return; kutu.min.set(X(i) - PX / 2, 0, -der() / y.m); kutu.max.set(X(i) + PX / 2, y.boy(q.length) * PY, 0); const v = isini.ray.intersectBox(kutu, vur); if (v) { const u = v.distanceTo(isini.ray.origin); if (u < en1) { en1 = u; k = i; } } }); }
    if (k !== ustunde) { ustunde = k; renkle(); iste(); } if (k < 0) return void (etiket.hidden = true);
    const b = document.createElement('b'), alt = document.createElement('span'), be = beklenen(k); b.textContent = kip === 'zar' ? `Toplam ${k + n}` : `${say((k - FENER_KUTU / 2) * KUTU_CM)} ile ${say((k - FENER_KUTU / 2 + 1) * KUTU_CM)} cm`;
    alt.textContent = `${say(y.sayac[k])} atış, beklenen ${say(be, be < 100 ? 1 : 0)}` + (kip === 'zar' && !hileli ? (n <= 6 ? ` · ${say(6 ** n)} yoldan ${say(yolSayisi(n, k + n))}` : '') : ''); if (yollar) alt.textContent = `${yolSayisi(n, k + n)} yol`; etiket.replaceChildren(b, document.createElement('br'), alt); etiket.hidden = false; const r = kok.getBoundingClientRect(); etiket.style.transform = `translate(${Math.min(e.clientX - r.left + 16, r.width - etiket.offsetWidth - 10)}px, ${e.clientY - r.top - etiket.offsetHeight - 12}px)`;
  });
  const etiketKapat = () => { etiket.hidden = true; if (ustunde >= 0) { ustunde = -1; renkle(); } };
  const birak = () => { donuyor = false; tuval.style.cursor = ''; if (!tutulan) return; tutulan = 0; elV.clampLength(0, 40); zarFirlat(yerdeki.map((p) => p.p.clone()), elV.clone()); };
  tuval.addEventListener('pointerup', birak); tuval.addEventListener('pointercancel', birak); tuval.addEventListener('pointerleave', () => { if (!tutulan && !donuyor) { etiketKapat(); iste(); } });
  tuval.addEventListener('wheel', (e) => { e.preventDefault(); yakin = kis(yakin * Math.exp(-e.deltaY * 0.0012), 0.75, 3); iste(); }, { passive: false });
  tuval.addEventListener('keydown', (e) => { const o = ({ ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] } as Record<string, number[]>)[e.key]; if (o) { sap = kis(sap + o[0], -1.15, 1.15); egim = kis(egim + o[1], 0.1, 1.35); } else if (e.key === ' ' || e.key === 'Enter') at(); else return; e.preventDefault(); iste(); });

  // ---- Düğmeler ----
  const at = () => (kip === 'zar' ? zarFirlat() : fenerYak()), bas_ = (s: string, v: boolean) => q(s).setAttribute('aria-pressed', String(v));
  function surekliYaz(v: boolean) { surekli = v; const b = q('[data-is="surekli"]'); b.textContent = v ? 'Dur' : 'Durmadan at'; b.setAttribute('aria-pressed', String(v)); }
  function basKur() {
    kok.dataset.kip = kip; hepsi('[data-kipsec]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kipsec === kip))); hepsi('[data-n]').forEach((b) => { b.classList.toggle('dolu', Number(b.dataset.n) <= n); b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n)); }); q('[data-kac]').textContent = `${n} zar`; hepsi('[data-isik]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.isik) === isik)));
    bas_('[data-is="hileli"]', hileli); bas_('[data-is="tel"]', telAcik); q('[data-is="tel"]').textContent = kip === 'zar' ? 'Çan teli' : 'Beklenen şekil'; const yl = q<HTMLButtonElement>('[data-is="yollar"]'); yl.disabled = n > 3; yl.title = n > 3 ? `${say(6 ** n)} yol var, masaya sığmaz. 3 zara kadar dizebilirsin.` : ''; q('[data-is="at"]').textContent = kip === 'zar' ? 'At' : 'Yak'; q('[data-is="yuz"]').textContent = kip === 'zar' ? '100 kez at' : '100 kez yak'; if (!surekli) q('[data-is="surekli"]').textContent = kip === 'zar' ? 'Durmadan at' : 'Durmadan yak';
  }
  const yeniden = () => { yollar = false; surekliYaz(false); basKur(); masaKur(); };
  kok.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return; const d = b.dataset;
    if (d.kipsec) { if (d.kipsec !== kip) { kip = d.kipsec as typeof kip; yakin = 1; yeniden(); ipucu.classList.toggle('gizli', kip === 'fener' || !ilkAtis); } } else if (d.n) { n = Number(d.n); yeniden(); } else if (d.isik) { isik = Number(d.isik); yeniden(); }
    else if (d.is === 'at') at(); else if (d.is === 'yuz') cokAt(100, 2.2); else if (d.is === 'surekli') { if (yollar) yeniden(); surekliYaz(!surekli); basKur(); ipucu.classList.add('gizli'); iste(); } else if (d.is === 'yollar') yollariDiz(); else if (d.is === 'hileli') { hileli = !hileli; yeniden(); } else if (d.is === 'tel') { telAcik = !telAcik; basKur(); telCiz(); iste(); } else if (d.is === 'topla') yeniden();
  });

  const boyut = () => { const w = kok.clientWidth, h = kok.clientHeight; if (!w || !h) return; cizer.setSize(w, h, false); kam.aspect = w / h; kam.updateProjectionMatrix(); ilkKam = true; iste(); }, ro = new ResizeObserver(boyut); ro.observe(kok);
  boyut(); basKur(); masaKur(); document.fonts?.ready.then(() => { if (!bitti) { cetvelCiz(); iste(); } });
  (kok as unknown as { __zm: unknown }).__zm = { yigin: () => y, durum: () => ({ kip, n, isik, tasan, ucus: ucuslar.length, atiyor, kare: !!kare, yerdeki: yerdeki.map((p) => p.p.clone().project(kam)) }) };
  ayrilirkenYap(() => { bitti = true; cancelAnimationFrame(kare); ro.disconnect(); geolar.forEach((g) => g.dispose()); duran.dispose(); giden.dispose(); fil.dispose(); kirmizi.dispose(); tahta.dispose(); oda.dispose(); cizer.dispose(); });
}
