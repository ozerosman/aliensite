// EVREN GEZGİNİ · Güneş Sistemi (v0.20). Sonraki aşamalar (yıldızlar, galaksiler) aynı kameraya yeni katman ekler.
//
// Titremeden her ölçekte çizmek için iki kural:
//   1) Kayan merkez: konumlar çift duyarlıkta (AB) tutulur; çizimden önce odak cismin yeri çıkarılır.
//   2) Birim uzaklık: her şey kameranın odağa uzaklığına bölünür. Kamera hep odaktan 1 birim uzaktadır; Dünya'nın
//      dibinde de Neptün'ün ötesinde de ekran kartına giden sayılar aynı büyüklüktedir.
// Yakınlaşma üsteldir: her adım uzaklığı aynı ORANDA değiştirir.
// Eksenler: ekliptik (x, y, z) → sahne (x, z, −y); ekliptiğin kuzeyi yukarı.
import * as THREE from 'three';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { hudYaz } from '../gorsel/hud';
import yildizlar from '../../data/kuran/yildizlar.json';
import { sicaklikRengi } from '../kuran/astro';
import { AB_KM, EGIKLIK_J2000, EN_ERKEN, EN_GEC, GEZEGENLER, ayYeri, boy, dilimAlani, esitSureler, fark, hiz, isikSuresi, keplerCoz, konum, ogeler, sureYaz, yorungeNoktasi, yuzyilMs, type GezegenId, type V3 } from './yorunge';
import { CISIMLER, buyutme, cisimBul, type Cisim, type CisimId } from './cisimler';

const DER = Math.PI / 180;
const YORUNGE_N = 720;
const sahneye = (v: V3) => new THREE.Vector3(v[0], v[2], -v[1]);
/** Ekvatoral J2000 yön (derece) → sahne birim vektörü */
function yon(ra: number, dec: number): THREE.Vector3 {
  const [a, d] = [ra * DER, dec * DER];
  const [x, y, z] = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  const [c, s] = [Math.cos(EGIKLIK_J2000), Math.sin(EGIKLIK_J2000)];
  return sahneye([x, c * y + s * z, -s * y + c * z]);
}

const YOL_V = `
  attribute float faz; varying float vFaz; uniform float bas;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vFaz = fract((bas - faz) / 6.283185307);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }`;
const YOL_F = `
  uniform vec3 renk; uniform float guc; varying float vFaz;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    gl_FragColor = vec4(renk, guc * mix(0.95, 0.16, pow(vFaz, 0.55)));
  }`;

interface Dugum {
  c: Cisim;
  grup: THREE.Group;
  kure: THREE.Mesh;
  kutup: THREE.Vector3;
  dugumYonu: THREE.Vector3;
  yanYon: THREE.Vector3;
  yer: V3;
  etiket: HTMLButtonElement;
  yol?: THREE.Line<THREE.BufferGeometry, THREE.ShaderMaterial>;
  yolT: number;
}

export function gezginKur(kok: HTMLElement): void {
  const q = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const kap = q('[data-eg-sahne]');
  const katman = q('[data-eg-etiketler]');
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
  } catch {
    q('[data-eg-yok]').hidden = false;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  kap.prepend(renderer.domElement);
  const sahne = new THREE.Scene();
  sahne.background = new THREE.Color(0x03050c);
  const kam = new THREE.PerspectiveCamera(42, 1, 1e-4, 1e5);
  const birak = new AbortController();
  const dinle = (el: EventTarget, ad: string, fn: (e: any) => void, ek: AddEventListenerOptions = {}) => el.addEventListener(ad, fn, { signal: birak.signal, ...ek });

  // ---------- Durum ----------
  let ms = Date.now();
  let hizi = 86400; // sahne saniyesi başına geçen gerçek saniye
  let yonu = 1;
  let oynuyor = animAcik();
  let olcek = 1; // 0 gerçek, 1 görünür
  let secili: CisimId = 'gunes';
  let uzaklik = 7; // odağa uzaklık, AB
  let hedefUzaklik = 7;
  let azimut = -0.7;
  let yukseklik = 0.62;
  let hedefAzimut: number | null = null;
  let ucus: { yer: V3; t: number } | null = null; // uçuşta odak, eski yerden yeni cisme kayar
  let isik: { bas: number; oncekiHiz: number; oncekiOynuyor: boolean; varan: Set<string> } | null = null;
  let alanlar = false;
  let kirli = true;

  // ---------- Işık ve yıldızlar ----------
  const gunesIsigi = new THREE.PointLight(0xfff4e2, 4.2, 0, 0);
  sahne.add(gunesIsigi, new THREE.AmbientLight(0x8fa6d8, 0.11));
  {
    const n = yildizlar.length;
    const p = new Float32Array(n * 3), r = new Float32Array(n * 3), b = new Float32Array(n);
    (yildizlar as unknown as [number, number, number, number | null, string | null][]).forEach(([ra, dec, v, k], i) => {
      yon(ra, dec).multiplyScalar(4e4).toArray(p, i * 3);
      sicaklikRengi(k ?? 6500).forEach((x, j) => (r[i * 3 + j] = x > 1 ? x / 255 : x));
      b[i] = Math.max(1.1, 4.6 - 0.75 * v);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(r, 3));
    g.setAttribute('boy', new THREE.BufferAttribute(b, 1));
    sahne.add(new THREE.Points(g, new THREE.ShaderMaterial({
      depthWrite: false, depthTest: false, uniforms: { dpr: { value: renderer.getPixelRatio() } },
      vertexShader: 'attribute float boy; attribute vec3 color; varying vec3 vR; uniform float dpr; void main(){ vR=color; gl_PointSize=boy*dpr; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vR; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=0.8*smoothstep(1.0,0.15,d); if(a<0.02) discard; gl_FragColor=vec4(mix(vec3(0.012,0.02,0.047), vR, a), 1.0); }',
    })));
    sahne.children[sahne.children.length - 1].renderOrder = -10; // opak geçişte ilk çizilir; cisimler üstünü örter
  }

  // ---------- Cisimler ----------
  const yukleyici = new THREE.TextureLoader();
  const kureGeo = new THREE.SphereGeometry(1, 96, 64);
  const dokuYolu = kok.dataset.doku!;
  const dugumler = new Map<CisimId, Dugum>();
  for (const c of CISIMLER) {
    const mal = c.id === 'gunes' ? new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: c.doku ? 0xffffff : c.renk, roughness: 1, metalness: 0 });
    if (c.doku) yukleyici.load(`${dokuYolu}${c.id}.jpg`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      mal.map = t;
      mal.needsUpdate = true;
      kirli = true;
    });
    const grup = new THREE.Group();
    const kure = new THREE.Mesh(kureGeo, mal);
    kure.matrixAutoUpdate = false;
    grup.add(kure);
    if (c.id === 'gunes') {
      const t = document.createElement('canvas');
      t.width = t.height = 256;
      const x = t.getContext('2d')!;
      const gr = x.createRadialGradient(128, 128, 26, 128, 128, 128);
      gr.addColorStop(0, 'rgba(255,205,130,.75)');
      gr.addColorStop(0.35, 'rgba(255,160,70,.2)');
      gr.addColorStop(1, 'rgba(255,140,50,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 256, 256);
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(t), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
      h.scale.setScalar(8);
      grup.add(h);
    }
    const kutup = yon(...c.kutup);
    const dugumYonu = yon(c.kutup[0] + 90, 0); // gezegen ekvatorunun Dünya ekvatorunu kestiği yön: W buradan ölçülür
    if (c.id === 'saturn') {
      const ic = 74500 / c.r, dis = 140220 / c.r;
      const g = new THREE.RingGeometry(ic, dis, 180, 1);
      const pos = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - ic) / (dis - ic), 0.5);
      const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, color: 0xd8cdb8 });
      yukleyici.load(`${dokuYolu}saturn-halka.png`, (t) => { t.colorSpace = THREE.SRGBColorSpace; m.map = t; m.needsUpdate = true; kirli = true; });
      const halka = new THREE.Mesh(g, m);
      halka.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), kutup);
      grup.add(halka);
    }
    const etiket = document.createElement('button');
    etiket.type = 'button';
    etiket.className = 'eg-etiket';
    etiket.style.setProperty('--c', c.renk);
    etiket.innerHTML = '<i></i><span></span>';
    etiket.querySelector('span')!.textContent = c.ad;
    etiket.addEventListener('click', () => git(c.id));
    katman.append(etiket);
    sahne.add(grup);
    const d: Dugum = { c, grup, kure, kutup, dugumYonu, yanYon: new THREE.Vector3().crossVectors(kutup, dugumYonu), yer: [0, 0, 0], etiket, yolT: NaN };
    if (c.id !== 'gunes') {
      const n = c.id === 'ay' ? 160 : YORUNGE_N;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 3), 3));
      const f = new Float32Array(n + 1);
      for (let i = 0; i <= n; i++) f[i] = (i / n) * 2 * Math.PI;
      g.setAttribute('faz', new THREE.BufferAttribute(f, 1));
      d.yol = new THREE.Line(g, new THREE.ShaderMaterial({ vertexShader: YOL_V, fragmentShader: YOL_F, transparent: true, depthWrite: false, uniforms: { renk: { value: new THREE.Color(c.renk) }, bas: { value: 0 }, guc: { value: 1 } } }));
      d.yol.frustumCulled = false;
      sahne.add(d.yol);
    }
    dugumler.set(c.id, d);
  }

  // Işık her yöne küre olarak yayılır; burada kürenin tutulum düzlemini kestiği çember çiziliyor (sayfada yazıyor)
  const isikHalkasi = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 256 }, (_, i) => new THREE.Vector3(Math.cos((i / 256) * 2 * Math.PI), 0, Math.sin((i / 256) * 2 * Math.PI)))),
    new THREE.LineBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.95 }),
  );
  isikHalkasi.visible = false;
  isikHalkasi.frustumCulled = false;
  sahne.add(isikHalkasi);

  // Eşit sürede eşit alan
  const alanGrubu = new THREE.Group();
  sahne.add(alanGrubu);
  function alanCiz() {
    for (const m of alanGrubu.children as THREE.Mesh[]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    alanGrubu.clear();
    if (!alanlar || secili === 'gunes' || secili === 'ay') return;
    const o = ogeler(secili, yuzyilMs(ms));
    const E = esitSureler(o.e, 12);
    E.slice(1).forEach((e2, k) => {
      const p: number[] = [];
      for (let i = 0; i < 24; i++) {
        const [u, v] = [0, 1].map((j) => sahneye(yorungeNoktasi(o, E[k] + ((e2 - E[k]) * (i + j)) / 24)));
        p.push(0, 0, 0, u.x, u.y, u.z, v.x, v.y, v.z);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: cisimBul(secili).renk, transparent: true, opacity: k % 2 ? 0.1 : 0.26, side: THREE.DoubleSide, depthWrite: false }));
      m.frustumCulled = false;
      alanGrubu.add(m);
    });
  }

  // ---------- Hesap ----------
  const cizimR = (c: Cisim) => (c.r * buyutme(c, olcek)) / AB_KM;
  /** Ay'ın çizilen uzaklığı: Dünya büyütülünce Ay içinde kalmasın diye uzaklık da (daha az) büyür. Gerçek ölçekte gerçek. */
  const ayKat = (gercek: number) => (cizimR(cisimBul('dunya')) * Math.pow(gercek / (6371 / AB_KM), 1 - 0.68 * olcek)) / gercek;

  function yerleriHesapla() {
    for (const id of GEZEGENLER) dugumler.get(id)!.yer = konum(id, ms);
    const a = ayYeri(ms);
    const k = ayKat(boy(a));
    const D = dugumler.get('dunya')!.yer;
    dugumler.get('ay')!.yer = [D[0] + a[0] * k, D[1] + a[1] * k, D[2] + a[2] * k];
  }
  function yolGuncelle(d: Dugum) {
    const T = yuzyilMs(ms);
    const p = d.yol!.geometry.attributes.position as THREE.BufferAttribute;
    if (d.c.id === 'ay') {
      // Son bir turun gerçek yolu (27,32 gün), Dünya'ya göre
      if (Math.abs(T - d.yolT) * 36525 > 0.05 || d.yolT !== d.yolT) {
        for (let i = 0; i < p.count; i++) {
          const a = ayYeri(ms - (1 - i / (p.count - 1)) * 27.32166 * 86400000);
          p.setXYZ(i, a[0], a[2], -a[1]);
        }
        p.needsUpdate = true;
        d.yolT = T;
      }
      d.yol!.material.uniforms.bas.value = 2 * Math.PI - 1e-3;
      return;
    }
    const o = ogeler(d.c.id as GezegenId, T);
    if (d.yolT !== d.yolT || Math.abs(T - d.yolT) > 0.02) {
      for (let i = 0; i < p.count; i++) {
        const v = yorungeNoktasi(o, (i / YORUNGE_N) * 2 * Math.PI);
        p.setXYZ(i, v[0], v[2], -v[1]);
      }
      p.needsUpdate = true;
      d.yolT = T;
    }
    d.yol!.material.uniforms.bas.value = keplerCoz(o.M, o.e);
  }

  const enYakin = () => cizimR(cisimBul(secili)) * 1.5;
  /** Seçilen cisme rahat bakış uzaklığı */
  const bakis = (id: CisimId) => (id === 'gunes' ? 7 : cizimR(cisimBul(id)) * (id === 'saturn' ? 9 : 5.2));

  function git(id: CisimId) {
    ucus = animAcik() ? { yer: odakYeri(), t: 0 } : null;
    secili = id;
    hedefUzaklik = bakis(id);
    if (id !== 'gunes') {
      // Güneş tarafından, biraz yandan bak: aydınlık yüz ve gece çizgisi birlikte görünsün
      const y = dugumler.get(id)!.yer;
      const h = Math.atan2(y[1], -y[0]) + 0.75;
      hedefAzimut = azimut + Math.atan2(Math.sin(h - azimut), Math.cos(h - azimut));
      if (!animAcik()) { azimut = hedefAzimut; hedefAzimut = null; }
    } else hedefAzimut = null;
    if (!animAcik()) uzaklik = hedefUzaklik;
    alanCiz();
    seciliYaz();
    kirli = true;
  }
  function odakYeri(): V3 {
    const h = dugumler.get(secili)!.yer;
    if (!ucus) return h;
    const s = ucus.t * ucus.t * (3 - 2 * ucus.t);
    return [0, 1, 2].map((i) => ucus!.yer[i] + (h[i] - ucus!.yer[i]) * s) as V3;
  }

  // ---------- Çizim ----------
  const gecici = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  let en = 1, boyu = 1;
  function boyutla() {
    en = kap.clientWidth || 1;
    boyu = kap.clientHeight || 1;
    renderer.setSize(en, boyu, false);
    kam.aspect = en / boyu;
    kam.updateProjectionMatrix();
    kirli = true;
  }

  function ciz() {
    yerleriHesapla();
    const F = odakYeri();
    const k = 1 / uzaklik;
    kam.position.set(Math.cos(yukseklik) * Math.cos(azimut), Math.sin(yukseklik), Math.cos(yukseklik) * Math.sin(azimut));
    kam.lookAt(0, 0, 0);
    kam.updateMatrixWorld();
    const gunGecen = ms / 86400000 + 2440587.5 - 2451545;
    const goreli = (v: V3, hedef: THREE.Vector3) => hedef.set((v[0] - F[0]) * k, (v[2] - F[2]) * k, -(v[1] - F[1]) * k);
    goreli([0, 0, 0], gunesIsigi.position);

    const pikselBasi = boyu / 2 / Math.tan((kam.fov * DER) / 2);
    const adaylar: { d: Dugum; x: number; y: number; z: number; r: number }[] = [];
    for (const d of dugumler.values()) {
      goreli(d.yer, d.grup.position);
      const r = cizimR(d.c) * k;
      d.grup.scale.setScalar(r);
      // Eksen ve dönüş: x = W boylamı, y = kutup
      const W = (d.c.W[0] + d.c.W[1] * gunGecen) * DER;
      if (d.c.id === 'ay') {
        const D = dugumler.get('dunya')!.yer; // hep aynı yüz: başlangıç boylamı Dünya'ya bakar
        gecici.set(D[0] - d.yer[0], D[2] - d.yer[2], -(D[1] - d.yer[1])).normalize();
        gecici.addScaledVector(d.kutup, -gecici.dot(d.kutup)).normalize();
      } else gecici.copy(d.dugumYonu).multiplyScalar(Math.cos(W)).addScaledVector(d.yanYon, Math.sin(W));
      m4.makeBasis(gecici, d.kutup, new THREE.Vector3().crossVectors(gecici, d.kutup));
      d.kure.matrix.copy(m4);
      d.kure.matrixWorldNeedsUpdate = true;
      if (d.yol) {
        yolGuncelle(d);
        const ay = d.c.id === 'ay';
        const D = dugumler.get('dunya')!.yer;
        goreli(ay ? D : [0, 0, 0], d.yol.position);
        d.yol.scale.setScalar(k * (ay ? ayKat(384400 / AB_KM) : 1));
        // Cismin dibindeyken yörünge çizgisi (tek duyarlıklı, kırık çizgi) kaybolur; Ay'ın yolu yalnız Dünya'ya yakınken
        const yakinlik = uzaklik / boy(ay ? [cizimR(cisimBul('dunya')) * 12, 0, 0] : d.yer);
        d.yol.material.uniforms.guc.value = ay ? THREE.MathUtils.smoothstep(1.6 - yakinlik, 0, 0.6) : (d.c.id === secili ? THREE.MathUtils.smoothstep(yakinlik, 0.004, 0.05) : THREE.MathUtils.smoothstep(yakinlik, 0.002, 0.02)) * (d.c.id === 'pluton' ? 0.55 : 1);
        d.yol.visible = d.yol.material.uniforms.guc.value > 0.01;
      }
      const u = gecici.copy(d.grup.position).applyMatrix4(kam.matrixWorldInverse);
      const z = -u.z;
      if (z > 0) {
        const pr = u.applyMatrix4(kam.projectionMatrix);
        adaylar.push({ d, x: ((pr.x + 1) / 2) * en, y: ((1 - pr.y) / 2) * boyu, z, r: (r / z) * pikselBasi });
      } else d.etiket.hidden = true;
    }
    goreli([0, 0, 0], alanGrubu.position);
    alanGrubu.scale.setScalar(k);
    if (isik) {
      const R = isikYolu();
      goreli([0, 0, 0], isikHalkasi.position);
      isikHalkasi.scale.setScalar(Math.max(R, 1e-6) * k);
    }
    etiketle(adaylar);
    renderer.render(sahne, kam);
    kirli = false;
  }

  /** Etiketler çakışmasın: önce seçili, sonra Güneş, sonra tablodaki sıra; üst üste gelen gizlenir (noktası kalır). */
  function etiketle(adaylar: { d: Dugum; x: number; y: number; r: number }[]) {
    const kutular: [number, number, number, number][] = [];
    const oncelik = (d: Dugum) => (d.c.id === secili ? -2 : d.c.id === 'gunes' ? -1 : d.c.id === 'ay' ? 50 : 0);
    adaylar.sort((a, b) => oncelik(a.d) - oncelik(b.d));
    for (const { d, x, y, r } of adaylar) {
      const disari = x < -20 || x > en + 20 || y < -20 || y > boyu + 20;
      d.etiket.hidden = disari;
      if (disari) continue;
      const kay = Math.min(r, 400) * 0.72 + 8;
      const [bx, by] = [x + kay, y - Math.min(r, 400) * 0.72 - 9];
      const w = d.c.ad.length * 7.4 + 12;
      const carp = kutular.some(([a, b, c, e]) => bx < c && bx + w > a && by < e && by + 18 > b) || bx + w > en || by < 0;
      if (!carp) kutular.push([bx, by, bx + w, by + 18]);
      d.etiket.classList.toggle('dar', carp);
      d.etiket.classList.toggle('secili', d.c.id === secili);
      d.etiket.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      d.etiket.style.setProperty('--kay', `${kay.toFixed(1)}px`);
      d.etiket.style.setProperty('--nokta', r > 3.2 ? '0' : '1');
    }
  }

  // ---------- Işık saati ----------
  const isikYolu = () => (isik ? Math.max(0, (ms - isik.bas) / 1000) / isikSuresi(1) : 0);
  const varisListe = q('[data-eg-varis]');
  function isikGonder() {
    isikBitir(false);
    isik = { bas: ms, oncekiHiz: hizi, oncekiOynuyor: oynuyor, varan: new Set() };
    varisListe.replaceChildren();
    isikHalkasi.visible = true;
    if (secili !== 'gunes') git('gunes');
    hedefUzaklik = 2;
    yonu = 1;
    hiziAyarla(600);
    oynat(true);
    q('[data-eg-isik]').textContent = 'Işığı durdur';
  }
  function isikBitir(geriAl = true) {
    if (!isik) return;
    const o = isik;
    isik = null;
    isikHalkasi.visible = false;
    if (geriAl) { hiziAyarla(o.oncekiHiz); oynat(o.oncekiOynuyor); }
    q('[data-eg-isik]').textContent = 'Güneş’ten ışık gönder';
    kirli = true;
  }
  function isikAdim() {
    if (!isik) return;
    const R = isikYolu();
    for (const id of GEZEGENLER) {
      const r = boy(dugumler.get(id)!.yer);
      if (R >= r && !isik.varan.has(id)) {
        isik.varan.add(id);
        const li = document.createElement('li');
        li.style.setProperty('--c', cisimBul(id).renk);
        li.innerHTML = '<b></b><span></span>';
        li.querySelector('b')!.textContent = cisimBul(id).ad;
        li.querySelector('span')!.textContent = sureYaz(isikSuresi(r));
        varisListe.append(li);
      }
    }
    q('[data-eg-isik-saat]').textContent = sureYaz((ms - isik.bas) / 1000);
    hedefUzaklik = Math.max(2, R * 2.5);
    if (isik.varan.has('mars') && hizi < 1500) hiziAyarla(1500); // dış gezegenler çok uzak: saat hızlanır, çarpan ekranda yazar
    if (isik.varan.size === GEZEGENLER.length) isikBitir();
  }

  // ---------- Zaman ----------
  const tarihYaz = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
  const hizGirdi = q<HTMLInputElement>('[data-eg-hiz]');
  const HIZ_LOG = Math.log(31557600);
  function hiziAyarla(h: number) {
    hizi = h;
    hizGirdi.value = String(Math.log(h) / HIZ_LOG);
    q('[data-eg-hiz-yazi]').textContent = hizYazi(h);
  }
  function hizYazi(h: number): string {
    const y = (v: number) => (v < 10 ? v.toFixed(1).replace('.', ',').replace(',0', '') : String(Math.round(v)));
    if (h < 1.05) return 'gerçek zaman';
    if (h < 60) return `1 sn = ${y(h)} sn`;
    if (h < 3600) return `1 sn = ${y(h / 60)} dk`;
    if (h < 86400) return `1 sn = ${y(h / 3600)} saat`;
    if (h < 31557600 * 0.98) return `1 sn = ${y(h / 86400)} gün`;
    return '1 sn = 1 yıl';
  }
  function oynat(a: boolean) {
    oynuyor = a;
    q('[data-eg-oynat]').textContent = a ? '⏸ Durdur' : '▶ Oynat';
    q('[data-eg-oynat]').setAttribute('aria-pressed', String(a));
    uyandir();
  }

  // ---------- HUD ----------
  const sayi = (v: number, b: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: b, minimumFractionDigits: b });
  function seciliYaz() {
    const c = cisimBul(secili);
    q('[data-eg-ad]').textContent = c.ad;
    q('[data-eg-cumle]').textContent = c.cumle;
    kok.style.setProperty('--secili', c.renk);
    kok.querySelectorAll<HTMLButtonElement>('[data-eg-git]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.egGit === secili)));
    q<HTMLButtonElement>('[data-eg-alan]').disabled = secili === 'gunes' || secili === 'ay';
    kok.querySelectorAll('[data-eg-t2]').forEach((e) => e.classList.toggle('secili', (e as SVGElement).dataset.egT2 === secili));
    hudGuncelle();
  }
  function hudGuncelle() {
    const c = cisimBul(secili);
    const yer = secili === 'ay' ? ([0, 1, 2].map((i) => dugumler.get('dunya')!.yer[i] + ayYeri(ms)[i]) as V3) : dugumler.get(secili)!.yer;
    const D = dugumler.get('dunya')!.yer;
    const r = boy(yer);
    const rD = secili === 'dunya' ? 0 : boy(fark(yer, D));
    const kat = buyutme(c, olcek);
    const ab = (v: number) => (v < 0.01 ? `${sayi(v * AB_KM, 0)} km` : `${sayi(v, 3)} AB`);
    hudYaz(kok, {
      gunes: secili === 'gunes' ? '—' : ab(r),
      dunya: secili === 'dunya' ? '—' : ab(rD),
      hiz: secili === 'gunes' || secili === 'ay' ? '—' : `${sayi(hiz(r, ogeler(secili as GezegenId, yuzyilMs(ms)).a), 1)} km/s`,
      isik: secili === 'dunya' ? '—' : sureYaz(isikSuresi(rD)),
      kat: kat < 1.05 ? 'gerçek boy' : `${kat < 10 ? sayi(kat, 1) : sayi(kat, 0)} kat büyük`,
    });
    q('[data-eg-tarih]').textContent = tarihYaz.format(ms);
    const g = q('[data-eg-gecmis]');
    if (secili === 'dunya') g.textContent = 'Buradasın. Öbür cisimlerin ışığı sana hep biraz geçmişten gelir.';
    else g.textContent = `${c.ad === 'Ay' ? 'Ay’dan' : c.ad + '’' + EK[c.id]} Dünya’ya şu an varan ışık ${sureYaz(isikSuresi(rD))} önce yola çıktı.`;
    if (alanlar && secili !== 'gunes' && secili !== 'ay') {
      const o = ogeler(secili as GezegenId, yuzyilMs(ms));
      const A = dilimAlani(o, 0, 2 * Math.PI) / 12;
      q('[data-eg-alan-yazi]').textContent = `Yörünge eşit sürelerde 12 dilime bölündü. Her dilim ${A < 0.1 ? sayi(A, 4) : sayi(A, 2)} AB²: şekilleri farklı, alanları aynı.`;
    } else q('[data-eg-alan-yazi]').textContent = '';
  }
  const EK: Record<string, string> = { gunes: 'ten', merkur: 'den', venus: 'ten', mars: 'tan', jupiter: 'den', saturn: 'den', uranus: 'ten', neptun: 'den', pluton: 'dan' };

  // ---------- Döngü ----------
  let gorunur = false, kare = 0, onceki = 0, hudSayac = 0;
  const calis = () => gorunur && !document.hidden;
  function adim(simdi: number) {
    const dt = Math.max(0, Math.min(0.05, (simdi - onceki) / 1000));
    onceki = simdi;
    kare = calis() ? requestAnimationFrame(adim) : 0;
    if (oynuyor) {
      ms += dt * 1000 * hizi * yonu;
      if (ms <= EN_ERKEN || ms >= EN_GEC) { ms = Math.min(EN_GEC, Math.max(EN_ERKEN, ms)); oynat(false); }
      isikAdim();
      kirli = true;
    }
    if (ucus) { ucus.t = Math.min(1, ucus.t + dt / 1.6); if (ucus.t >= 1) ucus = null; kirli = true; }
    if (hedefAzimut !== null) {
      azimut += (hedefAzimut - azimut) * (1 - Math.exp(-dt * 3));
      if (Math.abs(hedefAzimut - azimut) < 0.002) hedefAzimut = null;
      kirli = true;
    }
    const oran = Math.log(hedefUzaklik / uzaklik);
    if (Math.abs(oran) > 1e-4) { uzaklik *= Math.exp(oran * (1 - Math.exp(-dt * 3.2))); kirli = true; }
    if (kirli) {
      ciz();
      if (++hudSayac % 6 === 0 || !oynuyor) hudGuncelle();
    }
  }
  function uyandir() {
    if (calis() && !kare) { onceki = performance.now(); kare = requestAnimationFrame(adim); }
  }
  const gozcu = new IntersectionObserver((g) => { gorunur = g[g.length - 1].isIntersecting; uyandir(); });
  gozcu.observe(kap);
  const boyGozcu = new ResizeObserver(() => { boyutla(); uyandir(); });
  boyGozcu.observe(kap);
  dinle(document, 'visibilitychange', uyandir);
  ayarDegisince(() => { if (!birak.signal.aborted && !animAcik() && oynuyor) oynat(false); });

  // ---------- Kumanda ----------
  const yakinlas = (o: number) => { hedefUzaklik = Math.min(140, Math.max(enYakin(), hedefUzaklik * o)); if (!animAcik()) uzaklik = hedefUzaklik; kirli = true; };
  let tut: { x: number; y: number; id: number } | null = null;
  dinle(renderer.domElement, 'pointerdown', (e: PointerEvent) => { hedefAzimut = null; tut = { x: e.clientX, y: e.clientY, id: e.pointerId }; renderer.domElement.setPointerCapture(e.pointerId); });
  dinle(renderer.domElement, 'pointermove', (e: PointerEvent) => {
    if (!tut || e.pointerId !== tut.id) return;
    azimut += (e.clientX - tut.x) * 0.006;
    yukseklik = Math.min(1.55, Math.max(-1.55, yukseklik + (e.clientY - tut.y) * 0.006));
    tut.x = e.clientX;
    tut.y = e.clientY;
    kirli = true;
  });
  for (const o of ['pointerup', 'pointercancel']) dinle(renderer.domElement, o, () => (tut = null));
  dinle(kap, 'wheel', (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey && !document.fullscreenElement) return;
    e.preventDefault();
    yakinlas(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.006));
  }, { passive: false });
  dinle(q('[data-eg-yakin]'), 'click', () => yakinlas(0.6));
  dinle(q('[data-eg-uzak]'), 'click', () => yakinlas(1 / 0.6));
  dinle(q('[data-eg-tam]'), 'click', () => (document.fullscreenElement ? document.exitFullscreen() : kok.requestFullscreen?.().catch(() => {})));
  dinle(document, 'fullscreenchange', () => { q('[data-eg-tam]').textContent = document.fullscreenElement ? 'Tam ekrandan çık' : 'Tam ekran'; });
  kok.querySelectorAll<HTMLButtonElement>('[data-eg-git]').forEach((b) => dinle(b, 'click', () => { isikBitir(); git(b.dataset.egGit as CisimId); }));
  dinle(q('[data-eg-butun]'), 'click', () => { isikBitir(); git('gunes'); hedefUzaklik = 78; });
  dinle(q('[data-eg-oynat]'), 'click', () => oynat(!oynuyor));
  dinle(q('[data-eg-geri]'), 'click', () => {
    isikBitir();
    yonu = -yonu;
    q('[data-eg-geri]').setAttribute('aria-pressed', String(yonu < 0));
  });
  dinle(hizGirdi, 'input', () => hiziAyarla(Math.exp(Number(hizGirdi.value) * HIZ_LOG)));
  const tarihGirdi = q<HTMLInputElement>('[data-eg-tarih-sec]');
  dinle(q('[data-eg-simdi]'), 'click', () => { isikBitir(); ms = Date.now(); tarihGirdi.value = ''; alanCiz(); kirli = true; });
  dinle(tarihGirdi, 'change', () => {
    const t = Date.parse(`${tarihGirdi.value}T12:00:00+03:00`);
    if (!Number.isFinite(t)) return;
    isikBitir();
    ms = Math.min(EN_GEC, Math.max(EN_ERKEN, t));
    alanCiz();
    kirli = true;
  });
  const olcekGirdi = q<HTMLInputElement>('[data-eg-olcek]');
  const olcekle = (v: number) => {
    const once = cizimR(cisimBul(secili));
    olcek = v;
    // Cismin yanındayken ölçek değişince ekrandaki boyu aynı kalsın; sistem görünümünde uzaklık değişmesin
    if (secili !== 'gunes' && hedefUzaklik < once * 60) { const o = cizimR(cisimBul(secili)) / once; hedefUzaklik *= o; uzaklik *= o; }
    q('[data-eg-olcek-yazi]').textContent = v < 0.01 ? 'gerçek ölçek' : v > 0.99 ? 'görünür ölçek' : 'arada';
    kirli = true;
  };
  dinle(olcekGirdi, 'input', () => olcekle(Number(olcekGirdi.value)));
  dinle(q('[data-eg-isik]'), 'click', () => (isik ? isikBitir() : isikGonder()));
  dinle(q('[data-eg-alan]'), 'click', () => {
    alanlar = !alanlar;
    q('[data-eg-alan]').setAttribute('aria-pressed', String(alanlar));
    alanCiz();
    if (alanlar) hedefUzaklik = Math.max(hedefUzaklik, ogeler(secili as GezegenId, yuzyilMs(ms)).a * 3.2);
    kirli = true;
  });

  ayrilirkenYap(() => {
    birak.abort();
    gozcu.disconnect();
    boyGozcu.disconnect();
    cancelAnimationFrame(kare);
    gorunur = false;
    sahne.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) if (x) { (x as THREE.MeshBasicMaterial).map?.dispose(); x.dispose(); }
    });
    renderer.dispose();
  });

  hiziAyarla(hizi);
  oynat(oynuyor);
  yerleriHesapla();
  seciliYaz();
  boyutla();
  q('[data-eg-yukleniyor]').hidden = true;
}
