// GÖBEKLİTEPE 3B (v0.18.1). Three.js: ana kazı alanı, D yapısı, güneş ve gölge, çatılı/çatısız hal, katmanlar, B-C-D üçgeni.
// Bileşen: src/components/kadim/Gobekli3B.astro. Veri: gobekli-tanim.ts. Hesap: gobekli-geo.ts (testli).
//
// z yukarı, x doğu, y kuzey (metre). Çizim isteğe bağlı: bir şey değişince bir kare çizilir, boşta işlemci yemez.
// Three.js yalnız bu modül yüklenince gelir (bileşen ekrana yaklaşınca dinamik içe aktarır).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';
import { gunesKonumu, gokRengi, type RGB } from './gokyuzu.ts';
import {
  gunesVektoru,
  golgeBoyu,
  golgeUcu,
  yerelZaman,
  gunYazi,
  saatYazi,
  ucgenOlcusu,
  rastgeleUcgenDenemesi,
  idealUcgen,
  halkaNoktalari,
  MAKALE_KENAR,
  MAKALE_BOZULMA,
  type Nokta,
} from './gobekli-geo.ts';
import {
  yapilar,
  aYapisi,
  dikilitas18,
  dikilitas43,
  catiBilgisi,
  ucgenBilgisi,
  katmanBul,
  katmanIIYapilari,
  alanMerkezi,
  sematikNot,
  type Bilgi,
  type DikilitasTanim,
  type YapiTanim,
} from './gobekli-tanim.ts';

interface Etiketler {
  id: string;
  ad: string;
  kisa: string;
  renk: string;
}

const RAD = Math.PI / 180;
const YILLAR_GUN = 86400000;
const yon8 = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
const sayiTr = (n: number, k = 1) => n.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k });
const sinirla = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const yumusak = (a: number, b: number, x: number) => {
  const t = sinirla((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Dikilitaş boyutları (m). Yükseklikler yayından (3–4 m çevre, 5,5 m orta, D); kalınlık ve genişlik şematik.
const GENIS = 1.1;
const KALIN = 0.45;
const BAS_YUK = 0.7;
const BAS_KALIN = 1.15;
const DUVAR_YUK = 0.9;
const DUVAR_KALIN = 0.6;

const rgbCss = (c: RGB) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

export function gobekliKur(kok: HTMLElement, etiketler: Etiketler[]) {
  const q = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s);
  const qa = <T extends HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const kap = q<HTMLElement>('[data-g3-sahne]')!;
  const enlem = Number(kok.dataset.enlem);
  const boylam = Number(kok.dataset.boylam);
  const etiketBul = (id: string) => etiketler.find((e) => e.id === id);

  // ---- Renderer, sahne, kamera ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'g3-tuval';
  kap.prepend(renderer.domElement);

  const sahne = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  kamera.up.set(0, 0, 1);
  const kontrol = new OrbitControls(kamera, renderer.domElement);
  kontrol.enableDamping = true;
  kontrol.dampingFactor = 0.12;
  kontrol.maxPolarAngle = Math.PI / 2 - 0.03;
  kontrol.minDistance = 3;
  kontrol.maxDistance = 120;
  kontrol.screenSpacePanning = false;

  // Sayfa kaydırması tekerleği yutmasın: yakınlaştırma için Ctrl + tekerlek
  const tekerlek = (e: WheelEvent) => {
    if (!e.ctrlKey) e.stopPropagation();
  };
  kap.addEventListener('wheel', tekerlek, { capture: true });

  // ---- Işıklar ----
  const gunes = new THREE.DirectionalLight(0xffffff, 2.4);
  gunes.castShadow = true;
  gunes.shadow.mapSize.set(2048, 2048);
  const sk = gunes.shadow.camera;
  sk.left = -34;
  sk.right = 34;
  sk.top = 34;
  sk.bottom = -34;
  sk.near = 1;
  sk.far = 170;
  gunes.shadow.bias = -0.0004;
  gunes.shadow.normalBias = 0.06;
  gunes.target.position.set(alanMerkezi.x, alanMerkezi.y, 0);
  sahne.add(gunes, gunes.target);
  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x8a7a55, 0.75);
  hemi.position.set(0, 0, 1);
  sahne.add(hemi);

  // ---- Malzemeler ----
  const tas = new THREE.MeshStandardMaterial({ color: '#d8cba9', roughness: 0.95 });
  const duvarMal = new THREE.MeshStandardMaterial({ color: '#c8b995', roughness: 1 });
  const zeminMal = new THREE.MeshStandardMaterial({ color: '#a79870', roughness: 1 });
  const alanMal = new THREE.MeshStandardMaterial({ color: '#b9aa82', roughness: 1 });
  const dolguMal = new THREE.MeshStandardMaterial({ color: '#9b8f78', roughness: 1 });
  const hoyukMal = new THREE.MeshStandardMaterial({ color: '#a39368', roughness: 1 });
  const catiMal = new THREE.MeshStandardMaterial({ color: '#8d6b3f', roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.42, depthWrite: false });

  // ---- Zemin ----
  const zemin = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), zeminMal);
  zemin.receiveShadow = true;
  sahne.add(zemin);
  const alan = new THREE.Mesh(new THREE.CircleGeometry(34, 64), alanMal);
  alan.position.set(alanMerkezi.x, alanMerkezi.y, 0.01);
  alan.receiveShadow = true;
  sahne.add(alan);

  // ---- Dikilitaş ve duvar yapı taşları ----
  const tiklanabilir: THREE.Object3D[] = [];
  const vurguKutular = new Map<string, HTMLCanvasElement>();

  function dikilitasKur(yuk: number, bilgi: Bilgi, x: number, y: number, zDonus: number): THREE.Group {
    const g = new THREE.Group();
    const govde = new THREE.Mesh(new THREE.BoxGeometry(GENIS, KALIN, yuk - BAS_YUK), tas);
    govde.position.z = (yuk - BAS_YUK) / 2;
    const bas = new THREE.Mesh(new THREE.BoxGeometry(GENIS, BAS_KALIN, BAS_YUK), tas);
    bas.position.z = yuk - BAS_YUK / 2;
    for (const m of [govde, bas]) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.bilgi = bilgi;
      tiklanabilir.push(m);
      g.add(m);
    }
    g.position.set(x, y, 0);
    g.rotation.z = zDonus;
    g.userData.yuk = yuk;
    return g;
  }

  function halkaDuvar(merkez: Nokta, ic: number): THREE.Mesh {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, ic + DUVAR_KALIN, 0, Math.PI * 2, false);
    const delik = new THREE.Path();
    delik.absarc(0, 0, ic, 0, Math.PI * 2, true);
    sh.holes.push(delik);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: DUVAR_YUK, bevelEnabled: false, curveSegments: 56 }), duvarMal);
    m.position.set(merkez.x, merkez.y, 0);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  const yapiGrubu = new THREE.Group();
  sahne.add(yapiGrubu);
  const rolyefler: { plan: THREE.Mesh; tanim: DikilitasTanim }[] = [];
  const dolgular: THREE.Mesh[] = [];
  const catilar: THREE.Mesh[] = [];
  const cevreBilgisi: Bilgi = {
    ad: 'Çevre dikilitaşı',
    etiket: 'bulgu',
    metin: 'Çevre dikilitaşları 3–4 m yüksekliğinde T biçimli; iç kenarları alçak bir duvarla (bank) birbirine bağlı. Kalınlıkları bu modelde şematik.',
    kaynak: 'Haklay ve Gopher, 2020',
    kaynakUrl: 'https://doi.org/10.1017/S0959774319000660',
  };

  /** Halka dikilitaşları: iç yüz merkeze bakar. */
  function halkaDikilitas(merkez: Nokta, r: number, n: number, bas: number, yuk: number, ozel?: { indis: number; bilgi: Bilgi; rolyef: DikilitasTanim }) {
    halkaNoktalari(merkez, r + KALIN / 2, n, bas * RAD).forEach((p, i) => {
      const bilgi = ozel && ozel.indis === i ? ozel.bilgi : cevreBilgisi;
      // yerel +y dışarı baksın: dönme = açı − 90°
      const d = dikilitasKur(yuk, bilgi, p.x, p.y, p.aci - Math.PI / 2);
      yapiGrubu.add(d);
      if (ozel && ozel.indis === i) rolyefEkle(d, ozel.rolyef, yuk, -KALIN / 2);
    });
  }

  /** Dikilitaşın merkeze bakan (yerel −y) geniş yüzüne çizgi kabartma düzlemi koyar. */
  function rolyefEkle(d: THREE.Group, tanim: DikilitasTanim, yuk: number, y: number) {
    const h = yuk - BAS_YUK;
    const doku = rolyefDokusu(tanim.id, Math.round(220), Math.round((220 * h) / GENIS));
    const plan = new THREE.Mesh(
      new THREE.PlaneGeometry(GENIS * 0.94, h * 0.97),
      new THREE.MeshStandardMaterial({ map: doku, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    plan.rotation.x = Math.PI / 2; // normal −y
    plan.position.set(0, y - 0.006, h / 2);
    plan.receiveShadow = true;
    plan.userData.rolyef = tanim;
    d.add(plan);
    rolyefler.push({ plan, tanim });
    tiklanabilir.push(plan);
  }

  for (const y of yapilar) {
    const ozelD = y.id === 'D';
    // Çevre duvarı + dikilitaşlar. D'de 43 numaralı dikilitaş doğudaki (indis 0): iç yüzü batıya bakar.
    yapiGrubu.add(halkaDuvar(y.merkez, y.yaricap));
    halkaDikilitas(
      y.merkez,
      y.yaricap,
      y.dikilitas,
      y.baslangic,
      y.cevreYukseklik,
      ozelD ? { indis: 0, bilgi: { ...cevreBilgisi, ad: 'Dikilitaş 43, "Akbaba Taşı"', metin: 'D yapısının duvarındaki bu dikilitaşın batıya bakan geniş yüzü kabartmalarla kaplı. Tıklayıp figürlerini sırayla oku. Dikilitaşın halkadaki yeri şematik.' }, rolyef: dikilitas43 } : undefined,
    );
    if (y.dis) {
      yapiGrubu.add(halkaDuvar(y.merkez, y.dis.yaricap));
      halkaDikilitas(y.merkez, y.dis.yaricap, y.dis.dikilitas, y.baslangic + 20, y.cevreYukseklik);
    }
    // Ortadaki iki dikilitaş: geniş yüzleri güneye, aralarında ~5,6 m (C, D)
    const yarimAralik = y.yaricap >= 5.5 ? 2.8 : 1.7;
    const orta = (ad: string, yon: -1 | 1, rol?: DikilitasTanim) => {
      const x = y.merkez.x + yon * (yarimAralik + GENIS / 2);
      const bilgi: Bilgi = {
        ad,
        etiket: 'bulgu',
        metin: y.ortaYuksekligiKaynaktan
          ? `D yapısının ortadaki iki dikilitaşından biri; 5,5 m'ye kadar yükseliyor, serbest duruyor ve geniş yüzü güneye bakıyor.${rol ? ' Tıklayıp kabartmayı oku.' : ' Kabartması bu modelde çizilmedi.'}`
          : `${y.bilgi.ad} ortasındaki dikilitaşlardan biri. Yüksekliği (${sayiTr(y.ortaYukseklik)} m) kaynaktan değil, D'deki boy/çap oranıyla tahmin ettim.`,
        kaynak: 'Haklay ve Gopher, 2020',
        kaynakUrl: 'https://doi.org/10.1017/S0959774319000660',
      };
      // Güney yüzü (merkez noktası) y = merkez.y: dikilitaşın merkezi KALIN/2 kuzeyde
      const d = dikilitasKur(y.ortaYukseklik, bilgi, x, y.merkez.y + KALIN / 2, 0);
      yapiGrubu.add(d);
      if (rol) rolyefEkle(d, rol, y.ortaYukseklik, -KALIN / 2);
    };
    orta(ozelD ? 'Dikilitaş 18' : `${y.id} · ortadaki batı dikilitaşı`, -1, ozelD ? dikilitas18 : undefined);
    orta(ozelD ? 'Dikilitaş 31' : `${y.id} · ortadaki doğu dikilitaşı`, 1);

    // Dolgu silindiri (katman kaydırıcısı)
    const dr = (y.dis?.yaricap ?? y.yaricap) + DUVAR_KALIN + 0.4;
    const geo = new THREE.CylinderGeometry(dr, dr, 1, 48).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    const dolgu = new THREE.Mesh(geo, dolguMal);
    dolgu.position.set(y.merkez.x, y.merkez.y, 0);
    dolgu.scale.z = 0.001;
    dolgu.receiveShadow = true;
    dolgu.castShadow = true;
    dolgular.push(dolgu);
    sahne.add(dolgu);

    // Çatı: konik, ortası yüksek; güney yönünde bir aralık (giriş). Şematik (kazı verisi değil).
    const cr = dr - 0.2;
    const ch = 0.75 * cr;
    const aralik = 0.55;
    const cone = new THREE.ConeGeometry(cr, ch, 56, 1, true, aralik / 2, Math.PI * 2 - aralik).rotateX(Math.PI / 2);
    const cati = new THREE.Mesh(cone, catiMal);
    cati.position.set(y.merkez.x, y.merkez.y, y.cevreYukseklik + 0.15 + ch / 2);
    cati.castShadow = true;
    cati.visible = false;
    catilar.push(cati);
    sahne.add(cati);
  }

  // A yapısı: yalnız dört dikilitaşlık yay (şematik)
  {
    const m = aYapisi.merkez;
    const g = new THREE.Group();
    const noktalar = halkaNoktalari(m, aYapisi.yaricap, 12, 0.2).slice(0, aYapisi.dikilitas);
    noktalar.forEach((p) => {
      const d = dikilitasKur(3.3, aYapisi.bilgi, p.x, p.y, p.aci - Math.PI / 2);
      g.add(d);
    });
    yapiGrubu.add(g);
  }

  // Katman II: küçük dikdörtgen yapılar (şematik, alçak duvarlar)
  const katman2 = new THREE.Group();
  const kBilgi: Bilgi = { ad: 'Katman II yapısı', etiket: 'bulgu', metin: 'Daha genç katmanda daha küçük, dikdörtgen planlı yapılar var. Bu modelde yerleri ve boyutları şematik.' };
  for (const k of katmanIIYapilari) {
    const [w, d] = k.boyut;
    const kutu = new THREE.Group();
    for (const [sx, sy, bx, by] of [
      [0, d / 2, w, 0.4],
      [0, -d / 2, w, 0.4],
      [w / 2, 0, 0.4, d],
      [-w / 2, 0, 0.4, d],
    ] as const) {
      const duvar = new THREE.Mesh(new THREE.BoxGeometry(bx, by, 0.9), duvarMal);
      duvar.position.set(sx, sy, 0.45);
      duvar.castShadow = true;
      duvar.receiveShadow = true;
      duvar.userData.bilgi = kBilgi;
      tiklanabilir.push(duvar);
      kutu.add(duvar);
    }
    kutu.position.set(k.merkez.x, k.merkez.y, 3.0);
    kutu.rotation.z = k.aci * RAD;
    katman2.add(kutu);
  }
  katman2.visible = false;
  sahne.add(katman2);

  // Üst dolgu: höyük
  const hoyuk = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), hoyukMal);
  hoyuk.rotation.x = Math.PI / 2; // kutup +z
  hoyuk.position.set(alanMerkezi.x, alanMerkezi.y, 0);
  hoyuk.scale.set(1, 0.001, 1); // rotasyondan sonra yerel y → dünya z'ye karşılık gelir; aşağıda scale.y kullanılıyor
  hoyuk.receiveShadow = true;
  hoyuk.castShadow = true;
  hoyuk.visible = false;
  sahne.add(hoyuk);

  // ---- Üçgen ----
  const ideal = idealUcgen(MAKALE_KENAR);
  const ucgenGrubu = new THREE.Group();
  ucgenGrubu.visible = false;
  {
    const pts = [ideal.B, ideal.C, ideal.D, ideal.B].map((p) => new THREE.Vector3(p.x, p.y, 0.12));
    const cizgi = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: '#c0392b', dashSize: 0.8, gapSize: 0.45 }));
    cizgi.computeLineDistances();
    ucgenGrubu.add(cizgi);
    for (const p of [ideal.B, ideal.C, ideal.D]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.25, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c0392b' }));
      m.position.set(p.x, p.y, 0.14);
      ucgenGrubu.add(m);
    }
  }
  sahne.add(ucgenGrubu);

  // Kullanıcının işaretlediği noktalar
  const olcGrubu = new THREE.Group();
  sahne.add(olcGrubu);
  let olcNoktalar: Nokta[] = [];

  // ---- Gölge ucu eğrisi (dikilitaş 18'in tepesinin gün boyu gölgesi) ----
  const d18 = yapilar.find((y) => y.id === 'D')!;
  const p18: Nokta = { x: d18.merkez.x - (2.8 + GENIS / 2), y: d18.merkez.y + KALIN / 2 };
  const golgeEgrisi = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#1e6aa8' }));
  golgeEgrisi.visible = false;
  sahne.add(golgeEgrisi);
  const golgeNokta = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: '#1e6aa8' }));
  golgeNokta.visible = false;
  sahne.add(golgeNokta);

  // ---- Durum ----
  const simdi = new Date(Date.now() + 3 * 3600000);
  const yil = simdi.getUTCFullYear();
  const bugunGun = Math.floor((Date.UTC(yil, simdi.getUTCMonth(), simdi.getUTCDate()) - Date.UTC(yil, 0, 1)) / YILLAR_GUN) + 1;
  const durum = { gun: bugunGun, saat: 12, cati: false, ucgen: false, olc: false, katman: 0, golgeEgrisi: false };

  const gunIn = q<HTMLInputElement>('[data-g3-gun]');
  const saatIn = q<HTMLInputElement>('[data-g3-saat]');
  const katmanIn = q<HTMLInputElement>('[data-g3-katman]');
  const toplamGun = yil % 4 === 0 ? 366 : 365;
  if (gunIn) {
    gunIn.max = String(toplamGun);
    gunIn.value = String(durum.gun);
  }
  if (saatIn) saatIn.value = String(durum.saat);

  let sonGunes = { yuk: 0, yon: 180 };
  let kareId = 0;
  const iste = () => {
    if (!kareId) kareId = requestAnimationFrame(kare);
  };

  // ---- Güneş ----
  function gunesGuncelle() {
    const t = yerelZaman(yil, durum.gun, durum.saat);
    const g = gunesKonumu(t, enlem, boylam);
    sonGunes = g;
    const v = gunesVektoru(g.yon, g.yuk);
    gunes.position.set(gunes.target.position.x + v[0] * 80, gunes.target.position.y + v[1] * 80, v[2] * 80);
    const gok = gokRengi(g.yuk);
    const gunduz = sinirla(Math.sin(Math.max(0, g.yuk) * RAD) * 3.2, 0, 1);
    gunes.intensity = 2.5 * gunduz;
    gunes.color.setRGB(1, 0.86 + 0.14 * gunduz, 0.72 + 0.28 * gunduz);
    // Gök ışığı gölgedeki yüzleri de aydınlatır; güneş batarken gök hâlâ aydınlıktır, ancak alacakaranlığın sonunda kararır
    hemi.intensity = 0.14 + 0.95 * sinirla((g.yuk + 9) / 11, 0, 1);
    kap.style.background = `linear-gradient(180deg, ${rgbCss(gok.tepe)} 0%, ${rgbCss(gok.ufuk)} 100%)`;

    const boy = golgeBoyu(5.5, g.yuk);
    const hud = q('[data-g3-hud]');
    if (hud) {
      const yonAd = yon8[Math.round(g.yon / 45) % 8];
      hud.textContent =
        g.yuk > 0
          ? `Güneş ufkun ${sayiTr(g.yuk, 0)}° üstünde, yön ${sayiTr(g.yon, 0)}° (${yonAd}) · 5,5 m'lik dikilitaşın gölgesi ${boy < 99 ? sayiTr(boy) + ' m' : 'çok uzun'}`
          : `Güneş ufkun ${sayiTr(-g.yuk, 0)}° altında: gece, gölge yok`;
    }
    const gy = q('[data-g3-gun-yazi]');
    if (gy) gy.textContent = gunYazi(yil, durum.gun);
    const sy = q('[data-g3-saat-yazi]');
    if (sy) sy.textContent = saatYazi(durum.saat);

    // Gölge ucu: şimdiki konum
    const uc = golgeUcu(p18, 5.5, g.yon, g.yuk);
    golgeNokta.visible = durum.golgeEgrisi && !!uc && Math.hypot(uc.x - p18.x, uc.y - p18.y) < 40;
    if (uc) golgeNokta.position.set(uc.x, uc.y, 0.2);
    iste();
  }

  function golgeEgrisiGuncelle() {
    const pts: THREE.Vector3[] = [];
    for (let s = 3; s <= 21; s += 0.1) {
      const g = gunesKonumu(yerelZaman(yil, durum.gun, s), enlem, boylam);
      const u = golgeUcu(p18, 5.5, g.yon, g.yuk);
      if (!u) continue;
      if (Math.hypot(u.x - p18.x, u.y - p18.y) > 40) continue;
      pts.push(new THREE.Vector3(u.x, u.y, 0.18));
    }
    golgeEgrisi.geometry.dispose();
    golgeEgrisi.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    golgeEgrisi.visible = durum.golgeEgrisi && pts.length > 1;
  }

  // ---- Katman ----
  function katmanGuncelle() {
    const t = durum.katman;
    const seviye = 3.0 * yumusak(0.3, 1.4, t);
    for (const d of dolgular) {
      d.scale.z = Math.max(0.001, seviye);
      d.visible = seviye > 0.01;
    }
    katman2.visible = t >= 1.6;
    const m = yumusak(2.0, 3.0, t);
    hoyuk.visible = m > 0.01;
    hoyuk.scale.set(1, Math.max(0.001, (8 / 40) * m), 1);
    // Çatı yalnız yapılar ayaktayken
    for (const c of catilar) c.visible = durum.cati && t < 0.5;
    const k = katmanBul(t);
    const ky = q('[data-g3-katman-yazi]');
    if (ky) ky.textContent = k.ad;
    iste();
  }

  // ---- Bilgi paneli ----
  const bilgiKutu = q('[data-g3-bilgi]');
  function bilgiGoster(b: Bilgi) {
    if (!bilgiKutu) return;
    const e = etiketBul(b.etiket);
    bilgiKutu.replaceChildren();
    const ust = document.createElement('div');
    ust.className = 'g3-bilgi-ust';
    if (e) {
      const r = document.createElement('span');
      r.className = 'g3-rozet';
      r.style.setProperty('--e', e.renk);
      r.textContent = e.ad;
      ust.append(r);
    }
    const h = document.createElement('strong');
    h.textContent = b.ad;
    ust.append(h);
    const p = document.createElement('p');
    p.textContent = b.metin;
    bilgiKutu.append(ust, p);
    if (b.kaynak) {
      const k = document.createElement('p');
      k.className = 'g3-kaynak';
      k.append('Kaynak: ');
      if (b.kaynakUrl) {
        const a = document.createElement('a');
        a.href = b.kaynakUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = b.kaynak;
        k.append(a);
      } else k.append(b.kaynak);
      bilgiKutu.append(k);
    }
  }
  const sematik = q('[data-g3-sematik]');
  if (sematik) sematik.textContent = sematikNot;

  // ---- Kamera ----
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const dc = d18.merkez;
  const kameraAyar: Record<string, { konum: THREE.Vector3; hedef: THREE.Vector3; fov: number }> = {
    ust: { konum: v(0, alanMerkezi.y - 14, 66), hedef: v(0, alanMerkezi.y + 1, 0), fov: 40 },
    genel: { konum: v(-26, -26, 24), hedef: v(0, alanMerkezi.y, 1.5), fov: 40 },
    d: { konum: v(9, dc.y - 12, 11), hedef: v(0, dc.y, 1.5), fov: 40 },
    p18: { konum: v(dc.x - 2.8 - GENIS / 2 + 1.5, dc.y - 9.5, 5.2), hedef: v(dc.x - 2.8 - GENIS / 2, dc.y, 2.5), fov: 50 },
    p43: { konum: v(dc.x + 2.6, dc.y - 1.9, 2.4), hedef: v(dc.x + d18.yaricap + 0.1, dc.y, 1.7), fov: 50 },
  };
  let kameraTween = 0;
  function kameraGit(ad: string) {
    const a = kameraAyar[ad];
    if (!a) return;
    cancelAnimationFrame(kameraTween);
    if (!animAcik()) {
      kamera.position.copy(a.konum);
      kontrol.target.copy(a.hedef);
      kamera.fov = a.fov;
      kamera.updateProjectionMatrix();
      kontrol.update();
      iste();
      return;
    }
    const p0 = kamera.position.clone();
    const h0 = kontrol.target.clone();
    const f0 = kamera.fov;
    const t0 = performance.now();
    const sure = 1100;
    const adim = (now: number) => {
      const t = yumusak(0, 1, (now - t0) / sure);
      kamera.position.lerpVectors(p0, a.konum, t);
      kontrol.target.lerpVectors(h0, a.hedef, t);
      kamera.fov = f0 + (a.fov - f0) * t;
      kamera.updateProjectionMatrix();
      kontrol.update();
      iste();
      if ((now - t0) / sure < 1) kameraTween = requestAnimationFrame(adim);
    };
    kameraTween = requestAnimationFrame(adim);
    qa<HTMLButtonElement>('[data-g3-kamera]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g3Kamera === ad)));
  }
  kamera.position.copy(kameraAyar.genel.konum);
  kontrol.target.copy(kameraAyar.genel.hedef);
  kontrol.update();

  // ---- Tıklama ----
  const ray = new THREE.Raycaster();
  const isaretci = new THREE.Vector2();
  function isaretle(e: PointerEvent) {
    const r = renderer.domElement.getBoundingClientRect();
    isaretci.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(isaretci, kamera);
  }
  const gorunur = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  /** İşaretçinin vurduğu ilk tıklanabilir nesne; dolgu ya da höyük önündeyse (gömülü) vurulmaz. */
  function ilkVurgu() {
    const adaylar = [...tiklanabilir.filter(gorunur), ...dolgular.filter(gorunur), ...(gorunur(hoyuk) ? [hoyuk] : [])];
    const v = ray.intersectObjects(adaylar, false)[0];
    return v && tiklanabilir.includes(v.object) ? v : undefined;
  }
  let basla: { x: number; y: number } | null = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    basla = { x: e.clientX, y: e.clientY };
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!basla || Math.hypot(e.clientX - basla.x, e.clientY - basla.y) > 5) return;
    basla = null;
    isaretle(e);
    if (durum.olc) return olcTikla();
    const vurgu = ilkVurgu();
    if (!vurgu) return;
    const nesne = vurgu.object;
    const rol = nesne.userData.rolyef as DikilitasTanim | undefined;
    if (rol && vurgu.uv) {
      const x = vurgu.uv.x;
      const y = 1 - vurgu.uv.y;
      // En küçük kutuyu seç (tüm yüzü kapsayan "anlam" kutusu en sona kalır)
      const adaylar = rol.nesneler.filter((n) => x >= n.kutu[0] && x <= n.kutu[0] + n.kutu[2] && y >= n.kutu[1] && y <= n.kutu[1] + n.kutu[3]);
      adaylar.sort((a, b) => a.kutu[2] * a.kutu[3] - b.kutu[2] * b.kutu[3]);
      const n = adaylar[0] ?? rol.nesneler[rol.nesneler.length - 1];
      bilgiGoster({ ad: `${rol.ad.split(' (')[0]} · ${n.ad}`, etiket: n.etiket, metin: n.metin, kaynak: n.kaynak, kaynakUrl: n.kaynakUrl });
      rolyefVurgu(rol, n.kutu);
      return;
    }
    rolyefVurgu(null, null);
    const b = nesne.userData.bilgi as Bilgi | undefined;
    if (b) bilgiGoster(b);
  });
  // Dokunulabilir yerde imleci elle tut
  let sonHover = 0;
  renderer.domElement.addEventListener('pointermove', (e) => {
    const t = performance.now();
    if (t - sonHover < 80 || e.buttons) return;
    sonHover = t;
    isaretle(e);
    if (durum.olc) {
      renderer.domElement.style.cursor = 'crosshair';
      return;
    }
    renderer.domElement.style.cursor = ilkVurgu() ? 'pointer' : 'grab';
  });

  // Seçili kabartma kutusunu dokuda vurgula
  function rolyefVurgu(rol: DikilitasTanim | null, kutu: [number, number, number, number] | null) {
    for (const r of rolyefler) {
      const doku = (r.plan.material as THREE.MeshStandardMaterial).map as THREE.CanvasTexture;
      const tuval = vurguKutular.get(r.tanim.id);
      if (!tuval) continue;
      const c = tuval.getContext('2d')!;
      const taban = (tuval as HTMLCanvasElement & { taban?: HTMLCanvasElement }).taban!;
      c.clearRect(0, 0, tuval.width, tuval.height);
      c.drawImage(taban, 0, 0);
      if (rol === r.tanim && kutu && !(kutu[2] === 1 && kutu[3] === 1)) {
        c.fillStyle = 'rgba(255, 214, 90, 0.28)';
        c.strokeStyle = 'rgba(200, 120, 10, 0.95)';
        c.lineWidth = 3;
        const [x, y, w, h] = kutu;
        c.fillRect(x * tuval.width, y * tuval.height, w * tuval.width, h * tuval.height);
        c.strokeRect(x * tuval.width, y * tuval.height, w * tuval.width, h * tuval.height);
      }
      doku.needsUpdate = true;
    }
    iste();
  }

  function rolyefDokusu(id: string, w: number, h: number): THREE.CanvasTexture {
    const taban = document.createElement('canvas');
    taban.width = w;
    taban.height = h;
    rolyefCiz(taban.getContext('2d')!, id, w, h);
    const tuval = document.createElement('canvas');
    tuval.width = w;
    tuval.height = h;
    tuval.getContext('2d')!.drawImage(taban, 0, 0);
    (tuval as HTMLCanvasElement & { taban?: HTMLCanvasElement }).taban = taban;
    vurguKutular.set(id, tuval);
    const doku = new THREE.CanvasTexture(tuval);
    doku.colorSpace = THREE.SRGBColorSpace;
    doku.anisotropy = 4;
    return doku;
  }

  // ---- Ölçüm (kendin işaretle) ----
  const olcYazi = q('[data-g3-olcum]');
  function olcTikla() {
    const nokta = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), nokta)) return;
    if (olcNoktalar.length >= 3) olcSifirla(false);
    olcNoktalar.push({ x: nokta.x, y: nokta.y });
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: '#1e6aa8', depthTest: false }));
    m.renderOrder = 5;
    m.position.set(nokta.x, nokta.y, 0.3);
    olcGrubu.add(m);
    if (olcNoktalar.length === 3) {
      const [a, b, c] = olcNoktalar;
      const cz = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([a, b, c, a].map((p) => new THREE.Vector3(p.x, p.y, 0.3))),
        new THREE.LineBasicMaterial({ color: '#1e6aa8', depthTest: false }),
      );
      cz.renderOrder = 5;
      olcGrubu.add(cz);
    }
    olcYaz();
    iste();
  }
  function olcSifirla(yaz = true) {
    for (const c of [...olcGrubu.children]) {
      olcGrubu.remove(c);
      (c as THREE.Mesh).geometry?.dispose();
    }
    olcNoktalar = [];
    if (yaz) olcYaz();
    iste();
  }
  function olcYaz() {
    if (!olcYazi) return;
    if (!durum.olc) {
      olcYazi.textContent = '';
      return;
    }
    const n = olcNoktalar.length;
    if (n < 3) {
      olcYazi.textContent = `Üç yapının merkezini sırayla işaretle (${n} / 3). Merkez, halkanın tam ortası; gözle bulmak zor, deneyip gör.`;
      return;
    }
    const o = ucgenOlcusu(olcNoktalar[0], olcNoktalar[1], olcNoktalar[2]);
    const ort = o.ortalama;
    olcYazi.textContent =
      `Senin üçgenin: kenarlar ${o.kenarlar.map((k) => sayiTr(k, 2)).join(' m, ')} m; açılar ${o.acilar.map((a) => sayiTr(a, 1)).join('°, ')}°. ` +
      `Çarpıklık %${sayiTr(o.carpiklik * 100)} (en uzun ile en kısa kenarın farkı / ortalama). ` +
      `Makale %${sayiTr(MAKALE_BOZULMA * 100)}'ten azını buldu; makalenin tanımı bundan farklı olabilir. ` +
      `Ortalama kenar ${sayiTr(ort, 2)} m, makaledeki ${sayiTr(MAKALE_KENAR, 2)} m ile karşılaştır: ${o.carpiklik < MAKALE_BOZULMA ? 'senin merkezlerin de bu kadar eşkenar çıktı' : 'merkezi gözle bulmak 25 cm\'den çok daha kaba bir iş, farkın çoğu senin tıklama hatan'}.`;
  }

  // ---- Rastgelelik sınaması ----
  const rastgeleBtn = q<HTMLButtonElement>('[data-g3-rastgele]');
  const rastgeleYazi = q('[data-g3-rastgele-yazi]');
  rastgeleBtn?.addEventListener('click', () => {
    const s = rastgeleUcgenDenemesi(200000);
    const oran = s.oran;
    if (rastgeleYazi) {
      rastgeleYazi.textContent =
        `60 × 60 m'lik bir alana üç merkezi rastgele atıyorum (aralarında en az 12 m olsun, yapılar üst üste binmesin). ${sayiTr(s.deneme, 0)} denemenin ${sayiTr(s.gecen, 0)} tanesi %${sayiTr(MAKALE_BOZULMA * 100)}'ten daha eşkenar çıktı: yaklaşık %${sayiTr(oran * 100, 2)}, yani ${oran > 0 ? `her ${sayiTr(Math.round(1 / oran), 0)} denemede bir` : 'hiç'}. ` +
        `Bu sayı benim varsayımlarıma bağlı (alan boyu, en kısa kenar, düzgün dağılım); makalenin kendi hesabı değil. Gerçek yapılar rastgele serpilmedi, birbirine göre yerleştirildi; soru, bunun tek bir plan mı yoksa sonradan uyum mu olduğu.`;
    }
  });

  // ---- Kontroller ----
  qa<HTMLButtonElement>('[data-g3-kamera]').forEach((b) =>
    b.addEventListener('click', () => {
      const ad = b.dataset.g3Kamera!;
      kameraGit(ad);
      qa<HTMLButtonElement>('[data-g3-kamera]').forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      if (ad === 'p18') bilgiGoster({ ad: dikilitas18.ad, etiket: 'bulgu', metin: 'D yapısının batıdaki merkez dikilitaşı. Kabartmanın üstüne tıkla: kollar, eller, kuşak. Çatılı haldeyken çatıyı kaldırınca içerisi görünür.' });
      if (ad === 'p43') bilgiGoster({ ad: dikilitas43.ad, etiket: 'bulgu', metin: 'Duvardaki bu dikilitaşın batıya bakan geniş yüzü hayvanlarla dolu. Bir figüre tıkla.' });
    }),
  );
  gunIn?.addEventListener('input', () => {
    durum.gun = Number(gunIn.value);
    gunesGuncelle();
    golgeEgrisiGuncelle();
  });
  saatIn?.addEventListener('input', () => {
    durum.saat = Number(saatIn.value);
    gunesGuncelle();
  });
  q<HTMLButtonElement>('[data-g3-simdi]')?.addEventListener('click', () => {
    const t = new Date(Date.now() + 3 * 3600000);
    durum.gun = bugunGun;
    durum.saat = t.getUTCHours() + t.getUTCMinutes() / 60;
    if (gunIn) gunIn.value = String(durum.gun);
    if (saatIn) saatIn.value = String(durum.saat);
    gunesGuncelle();
    golgeEgrisiGuncelle();
  });
  const cati = qa<HTMLButtonElement>('[data-g3-cati]');
  cati.forEach((b) =>
    b.addEventListener('click', () => {
      durum.cati = b.dataset.g3Cati === 'catili';
      cati.forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      katmanGuncelle();
      bilgiGoster(durum.cati ? catiBilgisi.catili : catiBilgisi.catisiz);
    }),
  );
  const ucgenBtn = q<HTMLButtonElement>('[data-g3-ucgen]');
  ucgenBtn?.addEventListener('click', () => {
    durum.ucgen = !durum.ucgen;
    ucgenBtn.setAttribute('aria-pressed', String(durum.ucgen));
    ucgenGrubu.visible = durum.ucgen;
    if (durum.ucgen) {
      bilgiGoster(ucgenBilgisi);
      kameraGit('ust');
    }
    iste();
  });
  const olcBtn = q<HTMLButtonElement>('[data-g3-olc]');
  olcBtn?.addEventListener('click', () => {
    durum.olc = !durum.olc;
    olcBtn.setAttribute('aria-pressed', String(durum.olc));
    kontrol.enabled = !durum.olc;
    renderer.domElement.style.cursor = durum.olc ? 'crosshair' : 'grab';
    if (durum.olc) {
      kameraGit('ust');
      olcSifirla(false);
    }
    olcYaz();
  });
  q<HTMLButtonElement>('[data-g3-olc-sifirla]')?.addEventListener('click', () => olcSifirla());
  const golgeBtn = q<HTMLButtonElement>('[data-g3-golge-egri]');
  golgeBtn?.addEventListener('click', () => {
    durum.golgeEgrisi = !durum.golgeEgrisi;
    golgeBtn.setAttribute('aria-pressed', String(durum.golgeEgrisi));
    golgeEgrisiGuncelle();
    gunesGuncelle();
    if (durum.golgeEgrisi) kameraGit('d');
  });
  katmanIn?.addEventListener('input', () => {
    durum.katman = Number(katmanIn.value);
    katmanGuncelle();
  });

  // ---- Boyut ve çizim ----
  function boyutla() {
    const w = kap.clientWidth;
    const h = kap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    iste();
  }
  const izleyici = new ResizeObserver(boyutla);
  izleyici.observe(kap);
  kontrol.addEventListener('change', iste);

  function kare() {
    kareId = 0;
    const hareket = kontrol.update();
    renderer.render(sahne, kamera);
    if (hareket) iste();
  }

  gunesGuncelle();
  golgeEgrisiGuncelle();
  katmanGuncelle();
  boyutla();
  bilgiGoster({
    ad: 'Ana kazı alanı',
    etiket: 'bulgu',
    metin: 'Dört halkalı yapı (A, B, C, D) ve içlerindeki T biçimli kireçtaşı dikilitaşlar. Bir dikilitaşa ya da duvara tıkla. İnsan boyunu karşılaştırmak için 1,8 m\'lik siluet D\'nin yanında duruyor.',
  });

  // ---- Ölçek için insan silueti (1,8 m) ----
  {
    const insan = new THREE.Group();
    const gov = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.45, 14).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3f4a3a', roughness: 1 }));
    gov.position.z = 0.725;
    const bas = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshStandardMaterial({ color: '#3f4a3a', roughness: 1 }));
    bas.position.z = 1.65;
    for (const m of [gov, bas]) {
      m.castShadow = true;
      insan.add(m);
    }
    insan.position.set(d18.merkez.x - 5.4, d18.merkez.y - 3.1, 0);
    insan.userData.bilgi = { ad: 'İnsan siluet (1,8 m)', etiket: 'yorum', metin: 'Ölçek için: boyu 1,8 m. Aynı boyda gölge düşüyor.' } as Bilgi;
    gov.userData.bilgi = insan.userData.bilgi;
    bas.userData.bilgi = insan.userData.bilgi;
    tiklanabilir.push(gov, bas);
    sahne.add(insan);
  }

  ayrilirkenYap(() => {
    cancelAnimationFrame(kareId);
    cancelAnimationFrame(kameraTween);
    izleyici.disconnect();
    kap.removeEventListener('wheel', tekerlek, { capture: true } as EventListenerOptions);
    kontrol.dispose();
    sahne.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else if (mat) {
        (mat as THREE.MeshStandardMaterial).map?.dispose();
        mat.dispose();
      }
    });
    renderer.dispose();
    renderer.domElement.remove();
  });

  // Denetim için: test ve ekran görüntüsü kolaylığı (sayfa davranışını değiştirmez)
  (kok as HTMLElement & { __g3?: unknown }).__g3 = {
    durum,
    kameraGit,
    ciz: () => {
      renderer.render(sahne, kamera);
    },
    gunes: () => sonGunes,
  };
}

// ---------------------------------------------------------------------------------------------
// Kabartma çizimleri (sade çizgi; fotoğraf kopyası değil). Konumlar gobekli-tanim.ts'teki kutularla uyumlu.
// ---------------------------------------------------------------------------------------------

function rolyefCiz(c: CanvasRenderingContext2D, id: string, W: number, H: number) {
  c.clearRect(0, 0, W, H);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(70, 50, 28, 0.92)';
  c.fillStyle = 'rgba(120, 95, 60, 0.22)';
  c.lineWidth = Math.max(2, W / 70);
  const X = (u: number) => u * W;
  const Y = (v: number) => v * H;
  // Genişlik/yükseklik oranı farklı: şekilleri piksel cinsinden kare tutmak için ortak ölçü
  const S = W;

  if (id === 'p18') {
    // Kollar: omuzdan inip dirsekte öne kıvrılır
    for (const yon of [-1, 1]) {
      const x0 = 0.5 + yon * 0.38;
      c.beginPath();
      c.moveTo(X(x0), Y(0.09));
      c.lineTo(X(x0 + yon * 0.02), Y(0.27));
      c.quadraticCurveTo(X(x0 + yon * 0.02), Y(0.4), X(0.5 + yon * 0.12), Y(0.44));
      c.stroke();
      c.beginPath();
      c.moveTo(X(x0 - yon * 0.1), Y(0.09));
      c.lineTo(X(x0 - yon * 0.09), Y(0.26));
      c.quadraticCurveTo(X(x0 - yon * 0.08), Y(0.36), X(0.5 + yon * 0.08), Y(0.41));
      c.stroke();
    }
    // Eller: kuşağın üstünde iki küçük el, dört parmak
    for (const yon of [-1, 1]) {
      const cx = 0.5 + yon * 0.1;
      c.beginPath();
      c.roundRect(X(cx - 0.07), Y(0.415), X(0.14), Y(0.045), S * 0.02);
      c.fill();
      c.stroke();
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(X(cx - 0.05 + i * 0.033), Y(0.46));
        c.lineTo(X(cx - 0.05 + i * 0.033), Y(0.5));
        c.stroke();
      }
    }
    // Kuşak ve toka
    c.beginPath();
    c.moveTo(X(0.04), Y(0.505));
    c.lineTo(X(0.96), Y(0.505));
    c.moveTo(X(0.04), Y(0.58));
    c.lineTo(X(0.96), Y(0.58));
    c.stroke();
    c.beginPath();
    c.roundRect(X(0.4), Y(0.5), X(0.2), Y(0.085), S * 0.02);
    c.fill();
    c.stroke();
    return;
  }

  if (id === 'p43') {
    // Akbaba: gövde, boyun, baş, kalkık sol kanat ve öne uzanan sağ kanat
    c.beginPath();
    c.ellipse(X(0.5), Y(0.19), X(0.12), Y(0.06), 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(X(0.42), Y(0.15));
    c.quadraticCurveTo(X(0.36), Y(0.09), X(0.4), Y(0.06));
    c.stroke();
    c.beginPath();
    c.arc(X(0.4), Y(0.055), X(0.025), 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(X(0.43), Y(0.058));
    c.lineTo(X(0.47), Y(0.07));
    c.stroke();
    // sol kanat (kalkık)
    c.beginPath();
    c.moveTo(X(0.42), Y(0.18));
    c.quadraticCurveTo(X(0.18), Y(0.14), X(0.08), Y(0.04));
    c.stroke();
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(X(0.38 - i * 0.065), Y(0.17 - i * 0.025));
      c.lineTo(X(0.3 - i * 0.055), Y(0.2 - i * 0.012));
      c.stroke();
    }
    // sağ kanat (öne uzanan)
    c.beginPath();
    c.moveTo(X(0.58), Y(0.19));
    c.quadraticCurveTo(X(0.8), Y(0.2), X(0.94), Y(0.26));
    c.stroke();
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(X(0.62 + i * 0.065), Y(0.2 + i * 0.012));
      c.lineTo(X(0.64 + i * 0.065), Y(0.235 + i * 0.018));
      c.stroke();
    }
    // Kuşlar: üç küçük kuş
    for (let i = 0; i < 3; i++) {
      const bx = 0.12 + i * 0.1;
      const by = 0.44 + (i % 2) * 0.03;
      c.beginPath();
      c.moveTo(X(bx - 0.04), Y(by));
      c.quadraticCurveTo(X(bx), Y(by - 0.03), X(bx + 0.04), Y(by));
      c.moveTo(X(bx - 0.02), Y(by + 0.01));
      c.lineTo(X(bx + 0.02), Y(by + 0.01));
      c.stroke();
    }
    // Akrep: gövde, kıskaçlar, bacaklar, kıvrık kuyruk
    c.beginPath();
    c.ellipse(X(0.62), Y(0.43), X(0.12), Y(0.025), 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(X(0.57 + i * 0.045), Y(0.45));
      c.lineTo(X(0.55 + i * 0.045), Y(0.5));
      c.moveTo(X(0.57 + i * 0.045), Y(0.41));
      c.lineTo(X(0.55 + i * 0.045), Y(0.36));
      c.stroke();
    }
    c.beginPath();
    c.moveTo(X(0.5), Y(0.43));
    c.quadraticCurveTo(X(0.42), Y(0.4), X(0.41), Y(0.35));
    c.moveTo(X(0.5), Y(0.43));
    c.quadraticCurveTo(X(0.42), Y(0.46), X(0.41), Y(0.5));
    c.stroke();
    c.beginPath();
    c.moveTo(X(0.74), Y(0.43));
    c.bezierCurveTo(X(0.9), Y(0.43), X(0.93), Y(0.38), X(0.88), Y(0.34));
    c.lineTo(X(0.84), Y(0.32));
    c.stroke();
    // Yılan: dalgalı çizgi
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = X(0.06 + 0.88 * t);
      const y = Y(0.62 + 0.028 * Math.sin(t * Math.PI * 7));
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.beginPath();
    c.arc(X(0.94), Y(0.62), X(0.022), 0, Math.PI * 2);
    c.stroke();
    // Başsız insan: gövde, kollar, bacaklar; baş yok
    c.beginPath();
    c.roundRect(X(0.43), Y(0.74), X(0.14), Y(0.1), S * 0.03);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(X(0.43), Y(0.76));
    c.lineTo(X(0.34), Y(0.86));
    c.moveTo(X(0.57), Y(0.76));
    c.lineTo(X(0.66), Y(0.86));
    c.moveTo(X(0.46), Y(0.84));
    c.lineTo(X(0.42), Y(0.96));
    c.moveTo(X(0.54), Y(0.84));
    c.lineTo(X(0.58), Y(0.96));
    c.stroke();
  }
}

export type { YapiTanim };
