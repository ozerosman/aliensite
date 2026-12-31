// EVREN GEZGİNİ · Güneş Sistemi (v0.20), yıldızlar ve Samanyolu (v0.33, katman: gezgin-yildiz.ts). Sonraki aşamalar (galaksiler) aynı kameraya yeni katman ekler.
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
import { IC_YAPI } from './icyapi';
import { UYDULAR, uyduAcisi, laplaceAcisi, halkaPeriyodu, HALKA_IC, HALKA_DIS, type Uydu } from './uydular';
import { CISIMLER, buyutme, cisimBul, type Cisim, type CisimId } from './cisimler';
import { yildizKatmaniKur, type Secilebilir } from './gezgin-yildiz';
import { evrenKatmaniKur } from './gezgin-evren';
import { evrenYasi, olcekCarpani, Z_CMB, H0_SH0ES_NOT, PLANCK_2018_KAYNAK, PLANCK } from './kozmoloji';
import { PC_AB, GUNES_MUTLAK_KADIR, isikYili, yolaCikisYili, yilYaz, galaktikEkliptik } from './galaksi';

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
  const kam = new THREE.PerspectiveCamera(42, 1, 1e-4, 1e8);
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
  let icHedef: number | null = null;
  let ucus: { yer: V3; t: number } | null = null; // uçuşta odak, eski yerden yeni cisme kayar
  let isik: { bas: number; oncekiHiz: number; oncekiOynuyor: boolean; varan: Set<string> } | null = null;
  let alanlar = false;
  let kirli = true;
  // v0.33: Güneş Sistemi dışındaki odak (yıldız, küme, galaksi merkezi); null ise odak `secili` cismi
  let dis: Secilebilir | null = null;
  let icten = false; // "buradan bak": kamera odaktaki yıldızın içinde, bakış yönü dışarı
  let sonYk = { gok: 1, gunes: 1, pozlama: 0 };
  const MAKS_UZAK = 4.5e10 * PC_AB; // 45 Gpc: gözlenebilir evrenin ufku (yarıçap ≈ 14 Gpc) tümüyle ekrana sığar

  // ---------- Işık ve yıldızlar ----------
  let gokMal: THREE.ShaderMaterial;
  let gok: THREE.Points;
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
    gokMal = new THREE.ShaderMaterial({
      depthWrite: false, depthTest: false, uniforms: { dpr: { value: renderer.getPixelRatio() }, guc: { value: 1 } },
      vertexShader: 'attribute float boy; attribute vec3 color; varying vec3 vR; uniform float dpr; void main(){ vR=color; gl_PointSize=boy*dpr; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vR; uniform float guc; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=0.8*smoothstep(1.0,0.15,d)*guc; if(a<0.02) discard; gl_FragColor=vec4(mix(vec3(0.012,0.02,0.047), vR, a), 1.0); }',
    });
    gok = new THREE.Points(g, gokMal);
    gok.renderOrder = -10; // opak geçişte ilk çizilir; cisimler üstünü örter
    sahne.add(gok);
  }

  // ---------- Cisimler ----------
  const yukleyici = new THREE.TextureLoader();
  const kureGeo = new THREE.SphereGeometry(1, 96, 64);
  const dokuYolu = kok.dataset.doku!;
  const yk = yildizKatmaniKur({
    sahne, etiketKap: katman, veriYolu: dokuYolu, dpr: renderer.getPixelRatio(), kirli: () => { kirli = true; uyandir(); },
    secildi: (n) => gitDis(n), yilBugun: () => new Date(ms).getUTCFullYear(),
  });
  const ev = evrenKatmaniKur({
    sahne, etiketKap: katman, veriYolu: dokuYolu, dpr: renderer.getPixelRatio(), kirli: () => { kirli = true; uyandir(); },
    secildi: (n) => gitDis(n), yilBugun: () => new Date(ms).getUTCFullYear(),
  });
  const dokular = new Map<CisimId, THREE.Texture>();
  const dugumler = new Map<CisimId, Dugum>();
  let halkaMal: THREE.ShaderMaterial | null = null;
  let halkaMesh: THREE.Mesh | null = null;
  // Halka yarışı: aynı anda aynı doğruda başlayan parçalar. Her biri kendi Kepler hızında gider, doğru sarmala döner.
  const YARIS_N = 260;
  const yaris = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(YARIS_N * 3), 3)), new THREE.PointsMaterial({ color: 0xff9d4d, size: 3.4 * renderer.getPixelRatio(), sizeAttenuation: false }));
  yaris.visible = false;
  yaris.frustumCulled = false;
  let yarisBas: number | null = null;
  let yarisKati = false;
  for (const c of CISIMLER) {
    const mal = c.id === 'gunes' ? new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: c.doku ? 0xffffff : c.renk, roughness: 1, metalness: 0 });
    if (c.doku) yukleyici.load(`${dokuYolu}${c.id}.jpg`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      dokular.set(c.id, t);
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
      const m = new THREE.ShaderMaterial({
        side: THREE.DoubleSide, transparent: true, depthWrite: false,
        uniforms: { map: { value: null }, gunes: { value: new THREE.Vector3(1, 0, 0) } },
        // Güneş yönü halkanın kendi eksenlerinde; gezegenin gölgesi yarıçapı 1 olan silindir
        vertexShader: `varying vec2 vU; varying vec3 vP;
          #include <common>
          #include <logdepthbuf_pars_vertex>
          void main(){ vU = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          #include <logdepthbuf_vertex>
          }`,
        fragmentShader: `uniform sampler2D map; uniform vec3 gunes; varying vec2 vU; varying vec3 vP;
          #include <common>
          #include <logdepthbuf_pars_fragment>
          void main(){
            #include <logdepthbuf_fragment>
            vec4 c = texture2D(map, vU);
            float b = dot(vP, gunes);
            float g = b < 0.0 ? smoothstep(0.985, 1.015, length(vP - b * gunes)) : 1.0;
            gl_FragColor = vec4(c.rgb * 0.95 * mix(0.05, 1.0, g), c.a);
            #include <colorspace_fragment>
          }`,
      });
      halkaMal = m;
      yukleyici.load(`${dokuYolu}saturn-halka.png`, (t) => { t.colorSpace = THREE.SRGBColorSpace; m.uniforms.map.value = t; kirli = true; });
      const halka = new THREE.Mesh(g, m);
      halkaMesh = halka;
      halka.add(yaris);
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

  // ---------- Uydular (yalnız gezegeni seçiliyken) ----------
  interface UyduDugum { u: Uydu; mesh: THREE.Mesh; yol: THREE.LineLoop; etiket: HTMLSpanElement }
  const uyduKat = (u: Uydu) => Math.pow(u.a / cisimBul(u.gezegen).r, 1 - 0.68 * olcek); // çizilen uzaklık, gezegenin çizilen yarıçapı cinsinden
  const cemberGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 200 }, (_, i) => new THREE.Vector3(Math.cos((i / 200) * 2 * Math.PI), 0, -Math.sin((i / 200) * 2 * Math.PI))));
  const uydular: UyduDugum[] = UYDULAR.map((u) => {
    const mesh = new THREE.Mesh(kureGeo, new THREE.MeshStandardMaterial({ color: u.renk, roughness: 1 }));
    const yol = new THREE.LineLoop(cemberGeo, new THREE.LineBasicMaterial({ color: u.renk, transparent: true, opacity: 0.34 }));
    yol.frustumCulled = false;
    const etiket = document.createElement('span');
    etiket.className = 'eg-uydu';
    etiket.style.setProperty('--c', u.renk);
    etiket.textContent = u.ad;
    etiket.hidden = true;
    mesh.visible = yol.visible = false;
    katman.append(etiket);
    sahne.add(mesh, yol);
    return { u, mesh, yol, etiket };
  });
  const [ux, uy, uz] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function uyduCiz() {
    for (const { u, mesh, yol, etiket } of uydular) {
      const acik = secili === u.gezegen && !ucus;
      mesh.visible = yol.visible = acik;
      etiket.hidden = !acik;
      if (!acik) continue;
      const g = dugumler.get(u.gezegen)!;
      const R = g.grup.scale.x;
      // Düzlem: gezegenin ekvatoru (x = düğüm yönü, y = kutup); Triton için düğüm çevresinde yatırılmış
      const i = (u.egim ?? 0) * DER;
      ux.copy(g.dugumYonu);
      uy.copy(g.kutup).multiplyScalar(Math.cos(i)).addScaledVector(g.yanYon, -Math.sin(i));
      uz.crossVectors(ux, uy);
      const aci = (uyduAcisi(u, ms) - (u.L0 === undefined ? 0 : Math.atan2(-g.dugumYonu.z, g.dugumYonu.x) / DER)) * DER;
      const r = R * uyduKat(u);
      yol.matrixAutoUpdate = false;
      yol.matrix.makeBasis(ux, uy, uz).scale(gecici.setScalar(r)).setPosition(g.grup.position);
      mesh.position.copy(g.grup.position).addScaledVector(ux, Math.cos(aci) * r).addScaledVector(uz, -Math.sin(aci) * r);
      mesh.scale.setScalar(Math.max((R * u.r) / cisimBul(u.gezegen).r, 0));
      const p = gecici.copy(mesh.position).project(kam);
      const disari = p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      etiket.hidden = disari;
      etiket.style.transform = `translate(${(((p.x + 1) / 2) * en).toFixed(1)}px, ${(((1 - p.y) / 2) * boyu).toFixed(1)}px)`;
    }
  }

  // ---------- İçini aç: kabuktan bir dilim çıkar, kesit yüzeylerinde katmanlar görünsün ----------
  const kesit = new THREE.Group();
  sahne.add(kesit);
  let acik = 0; // 0..1
  let kesitYonu = 0; // dilimin ortasının düğüm yönünden açısı (kutup çevresinde)
  function kesitTemizle() {
    kesit.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    kesit.clear();
  }
  function kesitKur() {
    kesitTemizle();
    const d = dugumler.get(secili)!;
    d.kure.visible = acik < 0.01;
    if (acik < 0.01) return;
    const aralik = acik * 0.62 * Math.PI;
    const kabuk = new THREE.SphereGeometry(1, 96, 64, Math.PI + aralik / 2, 2 * Math.PI - aralik);
    const uv = kabuk.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (Math.PI + aralik / 2 + uv.getX(i) * (2 * Math.PI - aralik)) / (2 * Math.PI));
    const t = dokular.get(secili)?.clone();
    if (t) { t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; }
    const km = secili === 'gunes' ? new THREE.MeshBasicMaterial({ map: t ?? null, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: t ?? null, color: t ? 0xffffff : d.c.renk, roughness: 1 });
    const kabukMesh = new THREE.Mesh(kabuk, km);
    kabukMesh.name = 'kabuk';
    kesit.add(kabukMesh);
    const L = IC_YAPI[secili].katmanlar;
    L.forEach((k, i) => {
      const ic = i ? L[i - 1].r : 0;
      if (i === 0) {
        const m = secili === 'gunes' ? new THREE.MeshBasicMaterial({ color: k.renk }) : new THREE.MeshLambertMaterial({ color: k.renk, emissive: k.renk, emissiveIntensity: 0.55 });
        kesit.add(new THREE.Mesh(new THREE.SphereGeometry(k.r, 64, 40), m));
      }
      for (const yon of [-1, 1]) {
        const g = new THREE.RingGeometry(ic, k.r, 64, 1, -Math.PI / 2, Math.PI);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(k.renk).multiplyScalar(yon > 0 ? 0.92 : 0.74), side: THREE.DoubleSide }));
        m.rotation.y = (-yon * aralik) / 2;
        kesit.add(m);
      }
    });
  }
  function icAc(v: number) {
    if (acik < 0.01 && v >= 0.01) {
      const d = dugumler.get(secili)!; // dilim bakan göze dönük açılsın, sonra yerinde kalsın
      kesitYonu = Math.atan2(kam.position.dot(d.yanYon), kam.position.dot(d.dugumYonu));
    }
    if (acik < 0.01 && v >= 0.01) { hedefUzaklik = Math.min(hedefUzaklik, cizimR(cisimBul(secili)) * 4.2); if (!animAcik()) uzaklik = hedefUzaklik; } // Güneş uzaktan seçiliyor; kesit için yaklaş
    acik = v;
    q<HTMLInputElement>('[data-eg-ic]').value = String(v);
    q('[data-eg-katmanlar]').hidden = v < 0.01;
    kesitKur();
    kirli = true;
  }
  function kesitYerlestir() {
    const d = dugumler.get(secili)!;
    kesit.visible = acik >= 0.01;
    d.grup.children.forEach((o) => { if ((o as THREE.Sprite).isSprite) o.visible = acik < 0.01; });
    if (!kesit.visible) return;
    const x = gecici.copy(d.dugumYonu).multiplyScalar(Math.cos(kesitYonu)).addScaledVector(d.yanYon, Math.sin(kesitYonu));
    kesit.matrixAutoUpdate = false;
    kesit.matrix.makeBasis(x, d.kutup, new THREE.Vector3().crossVectors(x, d.kutup)).scale(new THREE.Vector3().setScalar(d.grup.scale.x)).setPosition(d.grup.position);
    const m = (kesit.getObjectByName('kabuk') as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const gun = ms / 86400000 + 2440587.5 - 2451545;
    if (m.map) m.map.offset.x = (((kesitYonu - (d.c.W[0] + d.c.W[1] * gun) * DER) / (2 * Math.PI)) % 1 + 1) % 1; // yüzey dönmeye devam eder
  }
  function katmanlariYaz() {
    const y = IC_YAPI[secili];
    const l = q('[data-eg-katmanlar] ol');
    l.replaceChildren(...[...y.katmanlar].reverse().map((k) => {
      const li = document.createElement('li');
      li.style.setProperty('--c', k.renk);
      const b = document.createElement('b');
      b.textContent = k.ad;
      const s = document.createElement('small');
      s.textContent = `${k.r === 1 ? 'yüzeye' : Math.round(k.r * cisimBul(secili).r).toLocaleString('tr-TR') + ' km’ye'} kadar${k.tahmin ? ' · tahmini' : ''}`;
      const p = document.createElement('span');
      p.textContent = k.ne;
      li.append(b, s, p);
      return li;
    }));
    q('[data-eg-nasil]').textContent = `Nereden biliyoruz? ${y.nasil}`;
    q('[data-eg-kaynak]').textContent = `Kaynak: ${y.kaynak}`;
  }

  function yarisCiz() {
    if (!halkaMesh || !halkaMal) return;
    const g = gunesIsigi.position.clone().sub(dugumler.get('saturn')!.grup.position).normalize();
    halkaMal.uniforms.gunes.value.copy(g.applyQuaternion(halkaMesh.quaternion.clone().invert()));
    yaris.visible = yarisBas !== null;
    if (yarisBas === null) return;
    const saat = (ms - yarisBas) / 3600000;
    const p = yaris.geometry.attributes.position as THREE.BufferAttribute;
    const orta = halkaPeriyodu((HALKA_IC + HALKA_DIS) / 2);
    for (let i = 0; i < YARIS_N; i++) {
      const r = HALKA_IC + ((HALKA_DIS - HALKA_IC) * i) / (YARIS_N - 1);
      const f = (2 * Math.PI * saat) / (yarisKati ? orta : halkaPeriyodu(r));
      const R = r / cisimBul('saturn').r;
      p.setXYZ(i, Math.cos(f) * R, Math.sin(f) * R, 0.004);
    }
    p.needsUpdate = true;
  }
  function yarisBaslat(kati: boolean) {
    const ayni = yarisBas !== null && yarisKati === kati;
    yarisKati = kati;
    yarisBas = ayni ? null : ms;
    q('[data-eg-yaris]').setAttribute('aria-pressed', String(!ayni && !kati));
    q('[data-eg-kati]').setAttribute('aria-pressed', String(!ayni && kati));
    if (!ayni) { yonu = 1; q('[data-eg-geri]').setAttribute('aria-pressed', 'false'); hiziAyarla(3600); oynat(true); }
    kirli = true;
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

  const enYakin = () => (dis ? dis.min : cizimR(cisimBul(secili)) * 1.5);
  /** Seçilen cisme rahat bakış uzaklığı */
  const bakis = (id: CisimId) => (id === 'gunes' ? 7 : cizimR(cisimBul(id)) * (id === 'saturn' ? 9 : 5.2));

  /** Uçuş süresi: yol uzadıkça uzar (1,6 s → 5 s) */
  const ucusSuresi = (a: V3, b: V3) => Math.min(5, Math.max(1.6, 0.9 + 0.3 * Math.log10(Math.max(1, boy(fark(a, b))))));
  let ucusSure = 1.6;
  function git(id: CisimId) {
    ictenCik(false);
    const eski = odakYeri();
    if (dis) { dis = null; kokKartGoster(false); }
    if (id !== secili) { if (acik) icAc(0); if (yarisBas !== null) yarisBaslat(yarisKati); }
    secili = id; q<HTMLElement>('[data-eg-yolculuk]').hidden = id !== 'gunes' && id !== 'dunya';
    ucusSure = ucusSuresi(eski, dugumler.get(id)!.yer);
    ucus = animAcik() ? { yer: eski, t: 0 } : null;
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
  /** Yıldız, küme, galaksi merkezi gibi Güneş Sistemi dışı bir odağa git */
  function gitDis(n: Secilebilir) {
    if (n.yonOku) { kartYaz(n); return; } // yön oku: yalnız bilgi, oraya uçulmaz
    isikBitir();
    if (acik) icAc(0);
    if (yarisBas !== null) yarisBaslat(yarisKati);
    ictenCik(false);
    const eski = odakYeri();
    ucusSure = ucusSuresi(eski, n.yer);
    ucus = animAcik() ? { yer: eski, t: 0 } : null;
    dis = n;
    const oran = n.yaricap > 0 ? n.yaricap * (n.galaksi ? 3.4 : 3.2) : n.id.startsWith('yildiz') || n.id === 'gunes' ? 3e3 : n.min * 3;
    hedefUzaklik = Math.min(MAKS_UZAK, Math.max(n.min, n.galaksi ? oran : n.pc > 1e5 ? 1e10 : oran));
    if (!animAcik()) uzaklik = hedefUzaklik;
    seciliYaz();
    kirli = true;
    uyandir();
  }
  /** Odağı Güneş'te bırakıp verilen uzaklığa (pc) ve bakış açısına git */
  function ustteGit(pc: number, galaktikYukari = false) {
    isikBitir();
    if (dis) { dis = null; kokKartGoster(false); }
    ictenCik(false);
    secili = 'gunes'; q<HTMLElement>('[data-eg-yolculuk]').hidden = false;
    seciliYaz();
    ucus = null;
    hedefUzaklik = Math.min(MAKS_UZAK, pc * PC_AB);
    if (galaktikYukari) {
      // Kuzey galaktik kutuptan bak: disk yüzünden görünür
      const u = galaktikEkliptik([0, 0, 1]);
      yukseklik = Math.asin(u[2]);
      hedefAzimut = Math.atan2(-u[1], u[0]);
    }
    if (!animAcik()) uzaklik = hedefUzaklik;
    kirli = true;
    uyandir();
  }
  /** Seçili takımyıldızına Güneş'ten değil yandan bak: odak takımyıldızının merkezi, kamera Güneş'e dik yönde, Güneş'ten merkezin uzaklığının 2,2 katı kadar ötede */
  function yandanBak() {
    const Gm = yk.takimMerkezi();
    const sk = yk.sekil();
    if (!Gm || !sk) return;
    const l = Math.hypot(...Gm);
    const pc = l / PC_AB;
    const n: Secilebilir = {
      id: 'takim-merkez', ad: `${sk.ad} takımyıldızının ortası`, tur: 'takımyıldızı merkezi', olcu: 'olculen', yer: Gm, pc, dpc: null, yaricap: 0, min: 1e6,
      bilgi: 'Takımyıldızının çizgilerindeki yıldızların ortalama yeri. Kameranın bakışı Güneş’ten bakışa dik; çizgiler yalnız Güneş’ten bakınca tanıdık şekli veriyor.',
      kaynak: 'HYG v4.1 paralaksları (gokyuzu.json ve yakin.json)',
    };
    gitDis(n);
    const u = [Gm[0] / l, Gm[1] / l, Gm[2] / l];
    const e = [-u[1], u[0], 0];
    const el = Math.hypot(e[0], e[1]) || 1;
    // kameranın merkezden bakışı: Güneş yönüne dik gelen nokta (Güneş + 2,2 l · e) − merkez
    const v = [2.2 * l * (e[0] / el) - Gm[0], 2.2 * l * (e[1] / el) - Gm[1], -Gm[2]];
    const vl = Math.hypot(...v);
    yukseklik = Math.asin(v[2] / vl);
    hedefAzimut = null;
    azimut = Math.atan2(-v[1] / vl, v[0] / vl);
    hedefUzaklik = vl;
    if (!animAcik()) uzaklik = hedefUzaklik;
  }
  function merkezeGit(pc: number, egim = 0) {
    gitDis(yk.merkez);
    hedefUzaklik = Math.min(MAKS_UZAK, pc * PC_AB);
    // Güneş tarafına eğik bakış: kutuptan egim kadar Güneş'e doğru yatık (galaktik kartezyende −x yönü)
    const u = galaktikEkliptik([-Math.sin(egim), 0, Math.cos(egim)]);
    yukseklik = Math.asin(u[2]);
    hedefAzimut = Math.atan2(-u[1], u[0]);
    if (!animAcik()) { uzaklik = hedefUzaklik; azimut = hedefAzimut; hedefAzimut = null; }
  }
  const ictenDugme = q<HTMLButtonElement>('[data-eg-icten]');
  function ictenGir() {
    if (!dis?.yildiz) return;
    icten = true;
    kam.fov = 72;
    kam.updateProjectionMatrix();
    const d = yk.yonYildizaDogru(dis.yer);
    yukseklik = d.yukseklik; azimut = d.azimut; hedefAzimut = null;
    ictenDugme.setAttribute('aria-pressed', 'true');
    kirli = true;
  }
  function ictenCik(yaz = true) {
    if (!icten) return;
    icten = false;
    kam.fov = 42;
    kam.updateProjectionMatrix();
    ictenDugme.setAttribute('aria-pressed', 'false');
    if (yaz) { hedefUzaklik = Math.max(hedefUzaklik, 3e3); kirli = true; }
  }
  function odakYeri(): V3 {
    const h = dis ? dis.yer : dugumler.get(secili)!.yer;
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
    gorunumKaydir();
    kirli = true;
  }
  /** Bilgi kartı açıkken sahnenin merkezini kartın sağındaki boş alanın ortasına kaydır: galaksi kartın arkasında kalmasın */
  function gorunumKaydir() {
    const kartGenis = kart && !kart.hidden && !icten && en > 760 ? kart.offsetWidth + 14 : 0;
    if (kartGenis > 0) kam.setViewOffset(en, boyu, -kartGenis / 2, 0, en, boyu);
    else kam.clearViewOffset();
    kam.updateProjectionMatrix();
  }

  function ciz() {
    yerleriHesapla();
    const F = odakYeri();
    const k = icten ? 1 / PC_AB : 1 / uzaklik;
    const bak = new THREE.Vector3(Math.cos(yukseklik) * Math.cos(azimut), Math.sin(yukseklik), Math.cos(yukseklik) * Math.sin(azimut));
    if (icten) { kam.position.set(0, 0, 0); kam.lookAt(bak); } else { kam.position.copy(bak); kam.lookAt(0, 0, 0); }
    kam.updateMatrixWorld();
    const pikselBasi = boyu / 2 / Math.tan((kam.fov * DER) / 2);
    const girdi = { F, k, uzaklik, kam, icten, dis, pikselBasi, en, boyu, mwK: ev.mwKatsayi(uzaklik / PC_AB) };
    sonYk = yk.ciz(girdi);
    ev.ciz(girdi);
    gokMal.uniforms.guc.value = sonYk.gok;
    gok.visible = sonYk.gok > 0.004;
    const gs = sonYk.gunes;
    if (gs <= 0.003) {
      for (const d of dugumler.values()) { d.grup.visible = false; d.etiket.hidden = true; if (d.yol) d.yol.visible = false; }
      for (const { mesh, yol, etiket } of uydular) { mesh.visible = yol.visible = false; etiket.hidden = true; }
      kesit.visible = false; alanGrubu.visible = false; isikHalkasi.visible = false; yaris.visible = false;
      renderer.render(sahne, kam);
      kirli = false;
      return;
    }
    kesit.visible = true; alanGrubu.visible = true; isikHalkasi.visible = isik !== null;
    for (const d of dugumler.values()) d.grup.visible = true;
    const gunGecen = ms / 86400000 + 2440587.5 - 2451545;
    const goreli = (v: V3, hedef: THREE.Vector3) => hedef.set((v[0] - F[0]) * k, (v[2] - F[2]) * k, -(v[1] - F[1]) * k);
    goreli([0, 0, 0], gunesIsigi.position);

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
        d.yol.material.uniforms.guc.value *= gs;
        d.yol.visible = d.yol.material.uniforms.guc.value > 0.01;
      }
      const u = gecici.copy(d.grup.position).applyMatrix4(kam.matrixWorldInverse);
      const z = -u.z;
      if (z > 0) {
        const pr = u.applyMatrix4(kam.projectionMatrix);
        adaylar.push({ d, x: ((pr.x + 1) / 2) * en, y: ((1 - pr.y) / 2) * boyu, z, r: (r / z) * pikselBasi });
      } else d.etiket.hidden = true;
    }
    kesitYerlestir();
    uyduCiz();
    yarisCiz();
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
  const kart = q('[data-eg-kart]');
  const bilgiKutu = q('[data-eg-bilgi]');
  function kokKartGoster(v: boolean) { kart.hidden = !v; bilgiKutu.hidden = v; gorunumKaydir(); kirli = true; }
  const bicim = (v: number, b = 0) => v.toLocaleString('tr-TR', { maximumFractionDigits: b });
  const uzakYaz = (pc: number, dpc: number | null) => {
    const pm = dpc ? ` ± ${bicim(dpc, dpc < 10 ? 1 : 0)}` : '';
    const iy = isikYili(pc);
    const sade = pc < 1000 ? `${bicim(pc, pc < 10 ? 2 : 1)}${pm} pc` : `${bicim(pc / 1000, 2)}${dpc ? ` ± ${bicim(dpc / 1000, 2)}` : ''} kpc`;
    return `${sade} · ${iy < 1e4 ? bicim(iy, iy < 100 ? 1 : 0) : bicim(iy / 1000, 1) + ' bin'} ışık yılı`;
  };
  const astro = (y: number) => (y < 0 ? y + 1 : y);
  const mpcYaz = (m: number) => (m < 1 ? `${bicim(m * 1000, m < 0.01 ? 1 : 0)} kpc` : m < 1000 ? `${bicim(m, m < 10 ? 2 : m < 100 ? 1 : 0)} Mpc` : `${bicim(m / 1000, 2)} Gpc`);
  const gyrYaz = (g: number) => (g < 1e-3 ? `${bicim(g * 1e9, 0)} yıl` : g < 1 ? `${bicim(g * 1000, g < 0.01 ? 1 : 0)} milyon yıl` : `${bicim(g, g < 10 ? 2 : 1)} milyar yıl`);
  /** Işık yola çıktığında Dünya'da ne vardı: kaba ders kitabı eşikleri, yaklaşık */
  function donemYaz(gyr: number): string {
    const Y = gyr * 1e9, bugun = new Date(ms).getUTCFullYear();
    if (Y < 1e5) return `${yilYaz(yolaCikisYili(Y / 3.2615638, bugun))} yılı`;
    const T: [number, string][] = [
      [3e5, 'modern insan (Homo sapiens) henüz ortaya çıkmamıştı'], [2.3e6, 'insanın ataları taş aletler kullanıyordu'], [3.3e6, 'insanın ataları ilk taş aletleri yapıyordu'], [6.6e7, 'dinozorlar çoktan yok olmuş, memeliler çeşitleniyordu'], [2.52e8, 'dinozorlar çağıydı'],
      [5.4e8, 'ilk karmaşık hayvanlar ve karasal bitkiler ortaya çıkıyordu'], [2.4e9, 'Dünya\'da yalnız mikroplar ve basit çok hücreliler vardı'], [4.54e9, 'Dünya\'da yaşam çok erkendi, atmosferde oksijen yoktu'],
    ];
    for (const [e, t] of T) if (Y < e) return t;
    return 'Güneş Sistemi ve Dünya daha oluşmamıştı';
  }
  const devamD = q<HTMLButtonElement>('[data-eg-k-devam]');
  dinle(devamD, 'click', () => { const k_ = q('[data-eg-kart]'); const ac = !k_.classList.contains('acik'); k_.classList.toggle('acik', ac); devamD.setAttribute('aria-expanded', String(ac)); devamD.textContent = ac ? 'Daha az' : 'Devamı'; });
  function galaksiKartiYaz(n: Secilebilir) {
    const k = n.galaksi!;
    const kart_ = q('[data-eg-kart]'); kart_.classList.add('kisa'); kart_.classList.remove('acik'); devamD.hidden = false; devamD.textContent = 'Devamı'; devamD.setAttribute('aria-expanded', 'false');
    const qk = (a: string) => q(`[data-eg-k-${a}]`);
    qk('ad').textContent = n.ad;
    const t = qk('tur'); t.textContent = `${k.turOlcu === 'olculen' ? 'ölçülen' : 'model'} · ${k.tur}`; t.className = k.turOlcu === 'olculen' ? 'olculen' : 'model';
    qk('uzak').textContent = `${mpcYaz(k.bugunMpc)} · ${k.uzakKaynak.startsWith('YALNIZ') ? 'YALNIZ kırmızıya kaymadan' : k.uzakKaynak.split(' · ')[0].split(' (')[0]}`;
    const isikEl = qk('isik'); isikEl.replaceChildren();
    const dev = k.geriBakisGyr * 1e9 > 5e4 ? donemYaz(k.geriBakisGyr) : donemYaz(k.geriBakisGyr);
    isikEl.append(`Bu ışık yola çıktığında ${dev}${k.geriBakisGyr * 1e9 < 1e5 ? '' : ' (yaklaşık)'}. `);
    const uzun = document.createElement('span'); uzun.className = 'eg-isik-uzun'; isikEl.append(uzun);
    uzun.append(`Geri bakış zamanı: ${gyrYaz(k.geriBakisGyr)}. Bugünkü uzaklığı: ${mpcYaz(k.bugunMpc)}${k.yayilmaMpc !== undefined && k.bugunMpc > 30 ? `; ışık yola çıktığında ${mpcYaz(k.yayilmaMpc)} uzaktaydı` : ''}. `);
    const aciklama = document.createElement('span');
    aciklama.textContent = k.bugunMpc > 30 ? 'İki sayı ayrı: ışık yolculuğunda uzay genişlediği için galaksi, ışığın aldığı yoldan daha uzakta kaldı; ışık yılı olarak yazılan süre yolda geçen zaman, bugünkü uzaklık ise şimdiki mesafe.' : 'Bu yakınlıkta iki sayı hemen hemen aynı: genişleme, yolculuk sırasında uzaklığı pek değiştirmedi.';
    uzun.append(aciklama);
    const ek = q('[data-eg-k-ek]'); ek.replaceChildren();
    const satir = (a: string, b: string | Node) => { const d = document.createElement('div'); const dt = document.createElement('dt'); dt.textContent = a; const dd = document.createElement('dd'); dd.append(b); d.append(dt, dd); ek.append(d); };
    satir('Tür', `${k.tur}`);
    satir('Uzaklığın kaynağı', k.uzakKaynak);
    if (k.yaricapKpc) satir('Boy (yarıçap)', `${bicim(k.yaricapKpc, k.yaricapKpc < 10 ? 1 : 0)} kpc · ${k.boyKaynak}`);
    satir('Kırmızıya kayma', k.z !== null ? `z ≈ ${bicim(k.z, k.z < 0.1 ? 4 : 3)} · ${k.zNot}` : k.zNot || '—');
    for (const [a, b] of k.ozel) satir(a, b);
    const nx = k.nexstar;
    const d = document.createElement('span');
    if (nx.kolay === null) d.textContent = nx.not;
    else {
      const KA = ['görünmez', 'zor', 'orta', 'kolay'];
      d.append(`karanlık bir gökte (Bortle 4) ${KA[nx.kolay]}${nx.V !== null ? ` · V ≈ ${bicim(nx.V, 1)} (${nx.kaynak === 'OpenNGC' ? 'OpenNGC' : 'tahmin'})` : ''}${nx.not ? ` · ${nx.not}` : ''}. `);
      if (nx.baglanti) { const l = document.createElement('a'); l.href = nx.baglanti; l.textContent = 'Bu gece sayfasında bak →'; d.append(l); }
      else if (nx.kolay > 0) d.append('Katalogda eşleşen kayıt yok; "Bu gece" sayfasında aranamaz.');
    }
    satir('Celestron NexStar 127 SLT', d);
    qk('bilgi').textContent = n.bilgi;
    qk('kaynak').textContent = `Kaynak: ${n.kaynak}. Kozmoloji: ${PLANCK_2018_KAYNAK}, H0 = ${PLANCK.H0} km/s/Mpc (varsayım: düz ΛCDM). ${H0_SH0ES_NOT}`;
    q<HTMLButtonElement>('[data-eg-icten]').hidden = true;
    kokKartGoster(true);
  }
  let sonSek = 'gs';
  function kartYaz(n: Secilebilir) {
    if (n.galaksi) { galaksiKartiYaz(n); return; }
    q('[data-eg-kart]').classList.remove('kisa', 'acik'); devamD.hidden = true;
    q('[data-eg-k-ek]').replaceChildren();
    const qk = (a: string) => q(`[data-eg-k-${a}]`);
    qk('ad').textContent = n.ad;
    const t = qk('tur');
    t.textContent = `${n.varsayim ? 'varsayım' : n.olcu === 'olculen' ? 'ölçülen' : 'model'} · ${n.tur}`;
    t.className = n.olcu === 'olculen' ? 'olculen' : 'model';
    qk('uzak').textContent = n.id === 'gunes' ? 'Güneş’in kendisi' : n.olcu === 'model' ? 'model parçası' : uzakYaz(n.pc, n.dpc);
    const bugun = new Date(ms).getUTCFullYear();
    const isikEl = qk('isik');
    isikEl.replaceChildren();
    if (n.olcu === 'olculen' && !n.yonOku && n.pc > 0.0001 && n.id !== 'gunes' && n.tur !== 'takımyıldızı merkezi') {
      const dp = n.dpc ?? 0;
      const yil = yolaCikisYili(n.pc, bugun), uzY = yolaCikisYili(n.pc + dp, bugun), yakY = yolaCikisYili(Math.max(0, n.pc - dp), bugun);
      const iy = isikYili(n.pc);
      isikEl.append(`Bu ışık yola çıktığında: ${yilYaz(yil)}${dp > 0 && iy > 50 ? ' (yaklaşık)' : ''} (${iy < 1e4 ? bicim(iy, iy < 100 ? 1 : 0) : bicim(iy / 1000, 1) + ' bin'} yıl önce). `);
      const [a0, a1] = [astro(uzY), astro(yakY)];
      const baglan = (ad: string, yol: string, b0: number, b1: number) => {
        if (a1 < b0 || a0 > b1) return;
        const l = document.createElement('a'); l.href = yol; l.textContent = ad; isikEl.append(l, ' ');
      };
      baglan('Göbeklitepe sayfası', '/kadim/medeniyetler/gobeklitepe/', -9744, -7794);
      baglan('Vahyin 23 yılı', '/kuran/vahiy/vahyin-23-yili/', 610, 632);
    }
    let bilgi = n.bilgi;
    if (n.yildiz) {
      const y = n.yildiz;
      const bol = [`Mutlak kadir ${bicim(y.M, 1)}, Dünya'dan görünür kadir ${bicim(y.m, 1)}; yüzey sıcaklığı yaklaşık ${bicim(Math.round(y.K / 100) * 100)} K (renk indeksinden).`];
      if (y.varsayilan) bol.push('Uzaklığı bilinmiyor; 150 pc varsayıldı, bu yüzden yeri ve çizgileri kesikli işaretli.');
      else if (n.pc > 300) bol.push('Uzaklık paralakstan; 300 pc ötesinde paralaks hatası uzaklığa göre büyür, yeri kabaca doğru.');
      const ozet = yk.takimOzeti(n);
      if (ozet) bol.push(ozet);
      bilgi = [bilgi, ...bol].filter(Boolean).join(' ');
    }
    qk('bilgi').textContent = bilgi;
    qk('kaynak').textContent = `Kaynak: ${n.kaynak}${n.yas && n.yas !== '—' ? ` · yaş: ${n.yas}` : ''}`;
    q<HTMLButtonElement>('[data-eg-icten]').hidden = !n.yildiz;
    kokKartGoster(true);
  }
  function seciliYaz() {
    if (dis) {
      kartYaz(dis);
      kok.querySelectorAll<HTMLButtonElement>('[data-eg-git]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      q('[data-eg-katmanlar]').hidden = true;
      kok.style.setProperty('--secili', dis.olcu === 'model' ? '#a8dcff' : '#7fe3ff');
      hudGuncelle();
      return;
    }
    kokKartGoster(false);
    const c = cisimBul(secili);
    q('[data-eg-ad]').textContent = c.ad;
    q('[data-eg-cumle]').textContent = c.cumle;
    katmanlariYaz();
    q('[data-eg-saturn]').hidden = secili !== 'saturn';
    q('[data-eg-uydu-not]').textContent = secili === 'jupiter' ? '' : UYDULAR.some((u) => u.gezegen === secili) ? 'Uyduların uzaklığı ve hızı gerçek; o anki yerleri değil.' : '';
    kok.style.setProperty('--secili', c.renk);
    kok.querySelectorAll<HTMLButtonElement>('[data-eg-git]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.egGit === secili)));
    kok.querySelectorAll('[data-eg-t2]').forEach((e) => e.classList.toggle('secili', (e as SVGElement).dataset.egT2 === secili));
    hudGuncelle();
  }
  function ustHud() {
    q('[data-eg-tarih]').textContent = tarihYaz.format(ms);
    const ab = uzaklik;
    const poz = sonYk.pozlama >= 0.5 && ab / PC_AB < 3000 ? ` · yıldız parlaklığı ${bicim(sonYk.pozlama, 0)} kadir yapay artırıldı` : '';
    const pc = ab / PC_AB;
    q('[data-eg-uzaklik]').textContent = icten
      ? `${dis?.ad ?? ''} içinden bakıyorsun · Güneş buradan ${bicim(GUNES_MUTLAK_KADIR + 5 * Math.log10(Math.max(dis?.pc ?? 0, 1e-3) / 10), 1)} kadir`
      : ab < 1e4 ? `Bakış uzaklığı: ${bicim(ab, ab < 10 ? 2 : 0)} AB`
      : pc >= 1e6 ? `Bakış uzaklığı: ${mpcYaz(pc / 1e6)} · ${bicim(isikYili(pc) / (pc >= 1e9 ? 1e9 : 1e6), 2)} ${pc >= 1e9 ? 'milyar' : 'milyon'} ışık yılı`
      : `Bakış uzaklığı: ${bicim(pc, pc < 10 ? 2 : 0)} pc · ${bicim(isikYili(pc), isikYili(pc) < 100 ? 1 : 0)} ışık yılı${poz}`;
    // Güneş Sistemi kutuları yalnız Güneş Sistemi görünürken açık
    const gsAcik = !dis && sonYk.gunes > 0.5;
    kok.classList.toggle('eg-yildizda', !gsAcik);
    // Sekme bakılan ölçeği izler; ölçek değişmedikçe elle seçilen sekme kalır
    const olcekSek = gsAcik ? 'gs' : uzaklik / PC_AB < 4e5 && !dis?.galaksi ? 'sy' : 'ev';
    if (olcekSek !== sonSek) { sonSek = olcekSek; sekGoster(olcekSek); }
    const sk = yk.sekil();
    const kutu = q('[data-eg-sekil]');
    if (!sk || sonYk.gok > 0.97) { kutu.textContent = ''; return; }
    if (sk.kameraAcisi < 2) { kutu.textContent = ''; return; }
    const durum = sk.kameraAcisi < 1.15 * sk.gunesAcisi && sk.bozulma < 25 ? 'Şekil Güneş’ten göründüğüne hâlâ benziyor.' : sk.bozulma < 70 ? 'Şekil Güneş’ten göründüğünden belirgin biçimde değişti.' : 'Şekil Güneş’ten göründüğünden tanınmayacak kadar değişti.';
    const yandan = sk.bakisAcisi >= 10 ? ` Bakış açısı ${bicim(sk.bakisAcisi, 0)}° (Güneş’ten bakınca 0°): aynı yıldızlar, başka bakış noktası.` : '';
    kutu.textContent = `${sk.ad}: en uzun çizgisi Güneş’ten bakınca ${bicim(sk.gunesAcisi, 0)}°, buradan ${bicim(sk.kameraAcisi, sk.kameraAcisi < 10 ? 1 : 0)}° görünüyor. ${durum} Çizgiler gerçekte ${bicim(sk.enKisa, 0)}–${bicim(sk.enUzun, 0)} ışık yılı uzunluğunda; yıldızlar Güneş’ten ${bicim(sk.uzakMin, 0)}–${bicim(sk.uzakMax, 0)} ışık yılı uzakta, bu yüzden şekil yalnız Güneş’ten bakınca tanıdık.${yandan}`;
  }
  function hudGuncelle() {
    ustHud();
    evrenHudYaz();
    if (dis) {
      q('[data-eg-gecmis]').textContent = dis.olcu === 'model' ? 'Model parçası: ölçüme uydurulmuş bir şekil, bir cisim değil.' : dis.id === 'gunes' ? 'Güneş de bir yıldız.' : '';
      return;
    }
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
    if (secili === 'jupiter') q('[data-eg-uydu-not]').textContent = `Io 4 tur atarken Europa 2, Ganymede 1 tur atar. λ₁ − 3λ₂ + 2λ₃ = ${sayi(laplaceAcisi(ms), 1)}°: hep 180, bu yüzden üçü hiç aynı tarafta dizilmez.`;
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
      // Gezegenler görünmüyorken zaman yalnız tarihi değiştirir; sahneyi yeniden çizmeye gerek yok
      if (sonYk.gunes > 0.003 || isik) kirli = true;
      else if (!kirli && ++hudSayac % 12 === 0) hudGuncelle();
    }
    if (ucus) { ucus.t = Math.min(1, ucus.t + dt / ucusSure); if (ucus.t >= 1) ucus = null; kirli = true; }
    if (hedefAzimut !== null) {
      azimut += (hedefAzimut - azimut) * (1 - Math.exp(-dt * 3));
      if (Math.abs(hedefAzimut - azimut) < 0.002) hedefAzimut = null;
      kirli = true;
    }
    if (icHedef !== null) { const v = acik + Math.sign(icHedef - acik) * dt * 0.9; const son = Math.abs(icHedef - v) < 0.02 || (icHedef - acik) * (icHedef - v) <= 0; icAc(son ? icHedef : v); if (son) icHedef = null; }
    const oran = Math.log(hedefUzaklik / uzaklik);
    if (Math.abs(oran) > 1e-4 && !icten) {
      let h = oran * (1 - Math.exp(-dt * 3.2));
      if (Math.abs(oran) > 2) h = Math.max(-7 * dt, Math.min(7 * dt, h)); // çok uzun yolculuk: saniyede en çok 7 e katı, kesintisiz görünsün
      uzaklik *= Math.exp(h);
      kirli = true;
    }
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
  const yakinlas = (o: number) => {
    if (icten) { kam.fov = Math.min(100, Math.max(6, kam.fov * Math.sqrt(o))); kam.updateProjectionMatrix(); kirli = true; return; }
    hedefUzaklik = Math.min(MAKS_UZAK, Math.max(enYakin(), hedefUzaklik * o));
    if (!animAcik()) uzaklik = hedefUzaklik;
    kirli = true;
  };
  let tut: { x: number; y: number; id: number; x0: number; y0: number } | null = null;
  dinle(renderer.domElement, 'pointerdown', (e: PointerEvent) => { hedefAzimut = null; tut = { x: e.clientX, y: e.clientY, id: e.pointerId, x0: e.clientX, y0: e.clientY }; renderer.domElement.setPointerCapture(e.pointerId); });
  dinle(renderer.domElement, 'pointermove', (e: PointerEvent) => {
    if (!tut || e.pointerId !== tut.id) return;
    azimut += (e.clientX - tut.x) * 0.006 * (icten ? -1 : 1);
    yukseklik = Math.min(1.55, Math.max(-1.55, yukseklik + (e.clientY - tut.y) * 0.006));
    tut.x = e.clientX;
    tut.y = e.clientY;
    kirli = true;
  });
  dinle(renderer.domElement, 'pointercancel', () => (tut = null));
  dinle(renderer.domElement, 'pointerup', (e: PointerEvent) => {
    const t = tut;
    tut = null;
    if (!t || Math.hypot(e.clientX - t.x0, e.clientY - t.y0) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const uzak = uzaklik / PC_AB > 2e5;
    const n = uzak ? ev.sec(x, y) ?? yk.sec(x, y) : yk.sec(x, y) ?? ev.sec(x, y);
    if (n) gitDis(n);
  });
  dinle(kap, 'wheel', (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey && !document.fullscreenElement) return;
    e.preventDefault();
    yakinlas(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.006));
  }, { passive: false });
  dinle(q('[data-eg-yakin]'), 'click', () => yakinlas(0.6));
  dinle(q('[data-eg-uzak]'), 'click', () => yakinlas(1 / 0.6));
  dinle(q('[data-eg-tam]'), 'click', () => { if (document.fullscreenElement) void document.exitFullscreen(); else { sayfaYeri = window.scrollY; void kok.requestFullscreen?.().catch(() => {}); } });
  let sayfaYeri = 0; // tam ekrandan çıkınca sayfa kaldığı yerde dursun
  const secimAc = (acik: boolean) => { kok.classList.toggle('secim-acik', acik); q('[data-eg-secim]').setAttribute('aria-pressed', String(acik)); q('[data-eg-secim]').textContent = acik ? 'Seçimleri kapat' : 'Seçimler'; };
  dinle(q('[data-eg-secim]'), 'click', () => secimAc(!kok.classList.contains('secim-acik')));
  dinle(document, 'fullscreenchange', () => { q('[data-eg-tam]').textContent = document.fullscreenElement ? 'Tam ekrandan çık' : 'Tam ekran'; if (!document.fullscreenElement) requestAnimationFrame(() => window.scrollTo({ top: sayfaYeri, behavior: 'instant' })); });
  kok.querySelectorAll<HTMLButtonElement>('[data-eg-git]').forEach((b) => dinle(b, 'click', () => { isikBitir(); git(b.dataset.egGit as CisimId); }));
  dinle(q('[data-eg-butun]'), 'click', () => { isikBitir(); git('gunes'); hedefUzaklik = 78; });
  const yerler: Record<string, () => void> = {
    komsu: () => ustteGit(8),
    orion: () => ustteGit(1500),
    samanyolu: () => merkezeGit(27000, 0.9),
    disari: () => merkezeGit(1.1e5, 0.6),
  };
  kok.querySelectorAll<HTMLButtonElement>('[data-eg-yer]').forEach((b) => dinle(b, 'click', () => yerler[b.dataset.egYer!]?.()));
  dinle(q('[data-eg-yandan]'), 'click', yandanBak);
  // ---- v0.35: galaksiler ve evrenin sınırı ----
  const T_MIN = 0.55, T_MAX = 33.8; // Gyr: z ≈ 9 anı ile bugünden ~20 milyar yıl sonrası
  const zamanGirdi = q<HTMLInputElement>('[data-eg-ev-zaman]');
  const sToT = (s_: number) => Math.exp(Math.log(T_MIN) + s_ * (Math.log(T_MAX) - Math.log(T_MIN)));
  const bugunS = Math.log(evrenYasi() / T_MIN) / Math.log(T_MAX / T_MIN);
  zamanGirdi.value = String(bugunS);
  const zamanUygula = () => { ev.ayarla({ tGyr: sToT(Number(zamanGirdi.value)) }); evrenHudYaz(); kirli = true; uyandir(); };
  dinle(zamanGirdi, 'input', zamanUygula);
  dinle(q('[data-eg-ev-bugun]'), 'click', () => { zamanGirdi.value = String(bugunS); ev.ayarla({ tGyr: evrenYasi() }); evrenHudYaz(); kirli = true; uyandir(); });
  const evYer = async (ad: string) => {
    await ev.hazir;
    if (ad === 'andromeda') { const n = ev.bul('g-m31'); if (n) { gitDis(n); azimut = 1.2; yukseklik = 0.5; } }
    else if (ad === 'andromeda-bak') {
      // Kamera Andromeda'nın merkezine konur, odak Samanyolu'nun merkezidir: Samanyolu 785 kpc ötede görünür
      const m31 = ev.bul('g-m31'); if (!m31) return;
      gitDis(yk.merkez);
      const dx = m31.yer[0] - yk.merkez.yer[0], dy = m31.yer[1] - yk.merkez.yer[1], dz = m31.yer[2] - yk.merkez.yer[2];
      const L = Math.hypot(dx, dy, dz), sx = dx / L, sy = dz / L, sz = -dy / L; // sahne ekseni (x, z, −y)
      hedefUzaklik = L * 0.985; yukseklik = Math.asin(sy); azimut = Math.atan2(sz, sx); hedefAzimut = null;
      if (!animAcik()) uzaklik = hedefUzaklik;
    }
    else if (ad === 'virgo') { const n = ev.bul('grp-2987'); if (n) gitDis(n); }
    else if (ad === 'yerel') {
      const n = ev.bul('yerel-grup'); const m31 = ev.bul('g-m31'); if (!n || !m31) return;
      gitDis(n);
      const dx = m31.yer[0] - yk.merkez.yer[0], dy = m31.yer[1] - yk.merkez.yer[1], dz = m31.yer[2] - yk.merkez.yer[2];
      const L = Math.hypot(dx, dy, dz), ax = dx / L, ay = dz / L, az = -dy / L; // Samanyolu→Andromeda ekseni, sahne koordinatında
      // bakış yönü: eksene dik ve biraz yukarıdan
      let vx = -az, vy = 0, vz = ax; const vl = Math.hypot(vx, vz) || 1; vx /= vl; vz /= vl; vy = 0.35; const vm = Math.hypot(vx, vy, vz); vx /= vm; vy /= vm; vz /= vm; void ay;
      hedefUzaklik = 1.15e6 * PC_AB; yukseklik = Math.asin(vy); azimut = Math.atan2(vz, vx); hedefAzimut = null;
      if (!animAcik()) uzaklik = hedefUzaklik;
    }
    else if (ad === 'harita') ustteGit(2.5e8);
    else if (ad === 'ufuk') ustteGit(4.2e10);
  };
  // sekmeler: yalnız ilgili düğmeler görünür
  function sekGoster(id: string) {
    kok.querySelectorAll<HTMLElement>('[data-eg-sek]').forEach((d) => d.setAttribute('aria-selected', String(d.dataset.egSek === id)));
    kok.querySelectorAll<HTMLElement>('[data-eg-sekpanel]').forEach((p) => { p.hidden = p.dataset.egSekpanel !== id; });
  }
  kok.querySelectorAll<HTMLButtonElement>('[data-eg-sek]').forEach((d) => dinle(d, 'click', () => sekGoster(d.dataset.egSek!)));
  kok.querySelectorAll<HTMLButtonElement>('[data-eg-ev-yer]').forEach((b) => dinle(b, 'click', () => void evYer(b.dataset.egEvYer!)));
  const aciklik2 = (dugme: string, fn: (v: boolean) => void) => { const d = q(dugme); dinle(d, 'click', () => { const v = d.getAttribute('aria-pressed') !== 'true'; d.setAttribute('aria-pressed', String(v)); fn(v); evrenHudYaz(); }); };
  aciklik2('[data-eg-ev-ag]', (v) => ev.ayarla({ ag: v }));
  aciklik2('[data-eg-ev-ufuk]', (v) => ev.ayarla({ ufuk: v }));
  aciklik2('[data-eg-ev-bant]', (v) => ev.ayarla({ bant: v }));
  aciklik2('[data-eg-ev-parmak]', (v) => ev.ayarla({ parmak: v }));
  function evrenHudYaz() {
    const d = ev.durum();
    q('[data-eg-ev-t]').textContent = `${bicim(d.t, d.t < 10 ? 2 : 1)} milyar yıl · ölçek çarpanı a = ${bicim(d.a, 3)} · z = ${bicim(d.z0, 2)}${d.t > evrenYasi() + 0.05 ? ' (gelecek)' : d.t < evrenYasi() - 0.05 ? ' (geçmiş)' : ' (bugün)'}`;
    const uzPc = uzaklik / PC_AB;
    const kutu = q('[data-eg-ev-not]');
    if (uzPc < 3e5 || icten) { kutu.textContent = ''; return; }
    const par = [`Genişleme: kaydırıcıyı oynat; aralarında bağ olmayan galaksiler birbirinden ${bicim(d.a, 2)} kat uzaklaşırken galaksilerin kendisi büyümüyor. ${d.ayakta} galaksisinde durduğun için her şey ondan uzaklaşıyor; başka bir galaksiye gidersen ondan uzaklaşıyormuş gibi görünür. Yerel Grup ve kümeler çekimle bağlı, genişlemiyor.`];
    if (uzPc > 2e7) par.push(`Gözlenebilir evrenin yarıçapı bu anda ${bicim(d.ufukGpc, 1)} Gpc${d.cmbGpc !== null ? `, CMB yüzeyi ${bicim(d.cmbGpc, 1)} Gpc` : ''} (MODEL: düz ΛCDM, ${PLANCK_2018_KAYNAK}). Ufkun merkezinde olman, evrenin merkezinde olduğun anlamına gelmez: yalnız senin ışığın buraya ulaşabildiği yerleri görüyorsun; başka bir galaksiye gidince ufuk onun çevresinde yeniden çizilir. CMB, z ≈ ${bicim(Z_CMB, 0)}’da evrenin ışığa şeffaflaştığı yüzey.`);
    if (uzPc > 5e6) par.push(`Ölçülen: 2MRS galaksileri (turuncu, 300 Mpc içinde) ve grupları. Model: mor noktalar, Zel’dovich yaklaşımıyla üretilmiş bir evren; bizim evrenimiz değil, istatistiksel benzeri. Kesikli turuncu halka ölçümün bittiği 300 Mpc. Kesikli kırmızı çizgiler 2MRS’in göremediği bant: Samanyolu’nun tozu arkadaki galaksileri gizliyor, orada galaksi yok demek değil. Kaynaklar: 2MRS (Huchra ve ark. 2012; Macri ve ark. 2019; özgün adres http://tdc-www.harvard.edu/2mrs/), gruplar Lambert ve ark. 2020, cüce galaksiler Yerel Hacim Veri Tabanı (LVDB, Pace 2025), Andromeda ve Üçgen uzaklıkları McConnachie ve ark. 2005. Ham 2MRS dosyaları bu sitede durmaz; çizim için türetilmiş küçük bir dosya kullanılır.`);
    par.push(`Çizilen ${d.cizilen.toLocaleString('tr-TR')} galaksi; ${d.dusen.toLocaleString('tr-TR')} tanesi uzaklığı güvenilir olmadığından çizilmedi (yakın ve yavaş, ölçülmüş uzaklığı yok); ${d.atilan} tanesi 30 000 km/s üstü aykırı satır olduğundan haritayı bozmasın diye atıldı.${d.parmak ? ' Şu an uzaklık yalnız kırmızıya kaymadan alındığı için kümeler bize doğru uzuyor (Tanrı’nın parmakları): sahte bir uzama, gerçekte küme yuvarlak.' : ''}`);
    const yazi = par.join(' ');
    if (kutu.textContent !== yazi) kutu.textContent = yazi;
  }
  dinle(q('[data-eg-on-uzak]'), 'click', () => yakinlas(10));
  dinle(q('[data-eg-on-yakin]'), 'click', () => yakinlas(0.1));
  const aciklik = (dugme: string, fn: (v: boolean) => void) => {
    const d = q(dugme);
    dinle(d, 'click', () => { const v = d.getAttribute('aria-pressed') !== 'true'; d.setAttribute('aria-pressed', String(v)); fn(v); hudGuncelle(); });
  };
  aciklik('[data-eg-cizgi]', (v) => yk.ayarla({ cizgiler: v }));
  aciklik('[data-eg-model]', (v) => yk.ayarla({ model: v }));
  const takimSec = q<HTMLSelectElement>('[data-eg-takim]');
  const vurguNot = q('[data-eg-vurgu-not]');
  dinle(takimSec, 'change', () => { yk.ayarla({ takim: takimSec.value }); vurguNot.hidden = takimSec.value === ''; hudGuncelle(); });
  dinle(ictenDugme, 'click', () => { if (icten) ictenCik(); else ictenGir(); });
  dinle(q('[data-eg-k-gunes]'), 'click', () => { isikBitir(); git('gunes'); });
  void yk.hazir.then(() => {
    if (birak.signal.aborted) return;
    const c = yk.sayac();
    q('[data-eg-sayac]').textContent = `Ölçülen: ${c.olculen.toLocaleString('tr-TR')} yıldız, ${c.nesne} küme, bulutsu ve uydu galaksi. Model: 5 kol (uzak yarıları varsayım), çubuk, disk, toz ve genç yıldız bulutsuları (140 000 temsili nokta; her biri bir yıldız değil).`;
    kirli = true; uyandir();
  });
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
  dinle(q('[data-eg-ic]'), 'input', (e) => ((icHedef = null), icAc(Number((e.target as HTMLInputElement).value))));
  dinle(q('[data-eg-ic-dugme]'), 'click', () => { icHedef = acik > 0.5 ? 0 : 1; if (!animAcik()) { icAc(icHedef); icHedef = null; } kirli = true; });
  dinle(q('[data-eg-yaris]'), 'click', () => yarisBaslat(false));
  dinle(q('[data-eg-kati]'), 'click', () => yarisBaslat(true));
  dinle(q('[data-eg-isik]'), 'click', () => (isik ? isikBitir() : isikGonder()));
  dinle(q('[data-eg-alan]'), 'click', () => {
    // Güneş, Ay ya da bir yıldız seçiliyken gösterilecek yörünge yok: en basık yörüngeli gezegene, Merkür'e gider
    if (!(GEZEGENLER as string[]).includes(secili)) {
      git('merkur');
      alanlar = true;
    } else alanlar = !alanlar;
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
    yk.temizle();
    ev.temizle();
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
