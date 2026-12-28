// Molekülün şekli 3B sahnesi (Three.js + sahne3b):
// - Ortada merkez atom, bağ çiftleri çubuk+top, yalnız çiftler yarı saydam damla
// - Ekleme rastgele yönden başlar ve `adim` ile kare kare dengeye kayar; oturunca çizim durur
// - Çifte tıklayınca silinir; tutup sürükleyince öbürleri kaçışır, bırakınca geri oturur
// - İki bağ arasında açı yayı + değer etiketi; WebGL yoksa tek cümle uyarı + şekil adı.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur } from '../sim';
import { etiket, sahneKur, THREE, webglVar, type Sahne3B } from '../sahne3b';
import { adim, ciftAcisi, enerji, type Nokta } from './cift-itme.ts';
import {
  HAZIR_MOLEKULLER,
  VARSAYILAN_Q,
  molekulBul,
  sekilAdi,
  temsilciBagAcisi,
  yerlestir,
} from './molekul.ts';

const EN_COK_CIFT = 6;
const BAG_UZUNLUK = 1.65;
const DAMLA_UZUNLUK = 1.38;
const YAY_N = 32;
const YAY_YARICAP = 0.62;

// Kimya paleti (src/sahneler/atom/Liste.astro ile uyumlu)
const RENK_MERKEZ = 0xffd08a;
const RENK_BAG = 0x5fe0e0;
const RENK_CUBUK = 0xa9c9c8;
const RENK_YALNIZ = 0xbba6ff;
const RENK_YAY = 0xffd08a;

interface CiftOge {
  tur: 'bag' | 'yalniz';
  p: Nokta;
}

function trSayi(x: number, basamak = 1): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger);
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

function rastgeleYon(): Nokta {
  const z = 2 * Math.random() - 1;
  const phi = 2 * Math.PI * Math.random();
  const s = Math.sqrt(Math.max(0, 1 - z * z));
  return [s * Math.cos(phi), s * Math.sin(phi), z];
}

/** Y ekseni boyunca [0, DAMLA_UZUNLUK] aralığında pürüzsüz yarı saydam damla geometrisi. */
function damlaGeometri(): THREE.LatheGeometry {
  const noktalar: THREE.Vector2[] = [];
  const adimSay = 20;
  for (let i = 0; i <= adimSay; i++) {
    const t = i / adimSay; // 0 (merkez) → 1 (uç)
    const y = t * DAMLA_UZUNLUK;
    // Kökte ince, uçta yumuşak şişkin damla profili
    const r = 0.34 * Math.pow(t, 0.72) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 2 * t - 1), 2)));
    noktalar.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  return new THREE.LatheGeometry(noktalar, 28);
}

export function kur(kok: HTMLElement): void {
  const sahneKap = kok.querySelector<HTMLElement>('[data-sahne]')!;
  const uyariEl = kok.querySelector<HTMLElement>('[data-uyari]')!;
  const qGirdi = kok.querySelector<HTMLInputElement>('[data-g="q"]')!;
  const qCikti = kok.querySelector<HTMLOutputElement>('[data-o="q"]')!;
  const sekilEl = kok.querySelector<HTMLElement>('[data-s="sekil"]')!;
  const molekulEl = kok.querySelector<HTMLElement>('[data-s="molekul"]')!;
  const sayacEl = kok.querySelector<HTMLElement>('[data-s="sayac"]')!;
  const aciKutuEl = kok.querySelector<HTMLElement>('[data-aci-kutu]')!;
  const aciEl = kok.querySelector<HTMLElement>('[data-s="aci"]')!;

  const bagEkleBtn = kok.querySelector<HTMLButtonElement>('[data-is="bag"]')!;
  const yalnizEkleBtn = kok.querySelector<HTMLButtonElement>('[data-is="yalniz"]')!;
  const sifirlaBtn = kok.querySelector<HTMLButtonElement>('[data-is="sifirla"]')!;
  const hazirSec = kok.querySelector<HTMLSelectElement>('[data-g="hazir"]')!;

  let q = sinirliSayi(qGirdi.value, 1, 1.5, VARSAYILAN_Q);
  let ciftler: CiftOge[] = [];
  let oncekiEnerji = Infinity;
  let suruklenenIndeks = -1;

  // Kare başına dizi ayırmamak için yeniden kullanılan tamponlar
  const agirlikTampon: number[] = [];
  const noktaTampon: Nokta[] = [];
  const bagNoktaTampon: Nokta[] = [];

  function agirlikListesi(): number[] {
    agirlikTampon.length = ciftler.length;
    for (let i = 0; i < ciftler.length; i++) {
      agirlikTampon[i] = ciftler[i].tur === 'yalniz' ? q : 1;
    }
    return agirlikTampon;
  }

  // ================================================================ 3B SAHNE (WebGL varsa)
  let sahne3b: Sahne3B | null = null;
  const geoYok: THREE.BufferGeometry[] = [];
  const matYok: THREE.Material[] = [];
  const bagGrupHavuzu: THREE.Group[] = [];
  const bagTopHavuzu: THREE.Mesh[] = [];
  const yalnizMeshHavuzu: THREE.Mesh[] = [];
  let yayCizgi: THREE.Line | null = null;
  let yayPos: Float32Array | null = null;
  let aciEtiketi: ReturnType<typeof etiket> | null = null;

  const Y_EKSEN = new THREE.Vector3(0, 1, 0);
  const vYon = new THREE.Vector3();
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vAra = new THREE.Vector3();
  const isin = new THREE.Raycaster();
  const fare = new THREE.Vector2();
  const kureHedef = new THREE.Sphere(new THREE.Vector3(0, 0, 0), BAG_UZUNLUK);
  const kesimNokta = new THREE.Vector3();
  const duzlem = new THREE.Plane();
  const bakisYonu = new THREE.Vector3();

  let aktifPointerId: number | null = null;
  let basClientX = 0;
  let basClientY = 0;
  let suruklemeBasladi = false;
  const tutulanNesneler: THREE.Object3D[] = [];

  if (webglVar()) {
    uyariEl.hidden = true;
    // 3B sahnede açı değeri yayın yanında gösterilir; aynı sayıyı altta yineleme
    aciKutuEl.hidden = true;
    sahne3b = sahneKur(sahneKap, {
      kamera: { konum: [3.7, -3.5, 2.3], hedef: [0, 0, 0], gorusAcisi: 38 },
      yakinlik: [2.4, 11],
    });

    const ekGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geoYok.push(g);
      return g;
    };
    const ekMat = <T extends THREE.Material>(m: T): T => {
      matYok.push(m);
      return m;
    };

    const merkezMesh = new THREE.Mesh(
      ekGeo(new THREE.SphereGeometry(0.42, 32, 24)),
      ekMat(new THREE.MeshStandardMaterial({ color: RENK_MERKEZ, roughness: 0.35, metalness: 0.1 })),
    );
    sahne3b.sahne.add(merkezMesh);

    const cubukGeo = ekGeo(new THREE.CylinderGeometry(0.085, 0.085, BAG_UZUNLUK, 16));
    cubukGeo.translate(0, BAG_UZUNLUK * 0.5, 0);
    const cubukMat = ekMat(new THREE.MeshStandardMaterial({ color: RENK_CUBUK, roughness: 0.45 }));
    const topGeo = ekGeo(new THREE.SphereGeometry(0.3, 28, 20));
    const topMat = ekMat(new THREE.MeshStandardMaterial({ color: RENK_BAG, roughness: 0.3, metalness: 0.1 }));

    const dGeo = ekGeo(damlaGeometri());
    const dMat = ekMat(
      new THREE.MeshStandardMaterial({
        color: RENK_YALNIZ,
        roughness: 0.25,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
    );

    for (let i = 0; i < EN_COK_CIFT; i++) {
      const grp = new THREE.Group();
      const cubuk = new THREE.Mesh(cubukGeo, cubukMat);
      const top = new THREE.Mesh(topGeo, topMat);
      top.position.set(0, BAG_UZUNLUK, 0);
      top.userData.ciftIndeks = i;
      cubuk.userData.ciftIndeks = i;
      grp.add(cubuk, top);
      grp.visible = false;
      sahne3b.sahne.add(grp);
      bagGrupHavuzu.push(grp);
      bagTopHavuzu.push(top);

      const damla = new THREE.Mesh(dGeo, dMat);
      damla.visible = false;
      damla.userData.ciftIndeks = i;
      sahne3b.sahne.add(damla);
      yalnizMeshHavuzu.push(damla);
    }

    yayPos = new Float32Array((YAY_N + 1) * 3);
    const yayGeo = ekGeo(new THREE.BufferGeometry());
    yayGeo.setAttribute('position', new THREE.BufferAttribute(yayPos, 3));
    const yayMat = ekMat(new THREE.LineBasicMaterial({ color: RENK_YAY }));
    yayCizgi = new THREE.Line(yayGeo, yayMat);
    yayCizgi.frustumCulled = false;
    yayCizgi.visible = false;
    sahne3b.sahne.add(yayCizgi);

    aciEtiketi = etiket('', [0, 0, 0], { duz: true, renk: '#ffd08a', boyut: 1.0 });
    aciEtiketi.visible = false;
    sahne3b.sahne.add(aciEtiketi);
  } else {
    uyariEl.hidden = false;
    sahneKap.hidden = true;
    aciKutuEl.hidden = false;
  }

  function metinleriGuncelle() {
    let bag = 0;
    let yalniz = 0;
    bagNoktaTampon.length = 0;
    for (let i = 0; i < ciftler.length; i++) {
      if (ciftler[i].tur === 'bag') {
        bag++;
        bagNoktaTampon.push(ciftler[i].p);
      } else {
        yalniz++;
      }
    }
    qCikti.textContent = trSayi(q, 2);
    sekilEl.textContent = sekilAdi(bag, yalniz);
    const m = molekulBul(bag, yalniz);
    molekulEl.textContent = m ? `${m.formul} (${m.ad})` : '—';
    sayacEl.textContent = `${bag} bağ · ${yalniz} yalnız çift`;
    bagEkleBtn.disabled = ciftler.length >= EN_COK_CIFT;
    yalnizEkleBtn.disabled = ciftler.length >= EN_COK_CIFT;

    if (!sahne3b) {
      const temsil = temsilciBagAcisi(bagNoktaTampon, bagNoktaTampon.length);
      aciEl.textContent = temsil ? `${trSayi(temsil.aci, 1)}°` : '—';
    }
  }

  function sahneyiGuncelle() {
    metinleriGuncelle();
    if (!sahne3b) return;

    tutulanNesneler.length = 0;
    for (let i = 0; i < EN_COK_CIFT; i++) {
      bagGrupHavuzu[i].visible = false;
      yalnizMeshHavuzu[i].visible = false;
    }

    let ilkBag = -1;
    let ikinciBag = -1;
    let enKucukAci = Infinity;

    for (let i = 0; i < ciftler.length; i++) {
      const c = ciftler[i];
      vYon.set(c.p[0], c.p[1], c.p[2]);
      if (vYon.lengthSq() < 1e-12) vYon.set(0, 1, 0);
      else vYon.normalize();
      if (c.tur === 'bag') {
        const g = bagGrupHavuzu[i];
        g.visible = true;
        g.quaternion.setFromUnitVectors(Y_EKSEN, vYon);
        tutulanNesneler.push(bagTopHavuzu[i]);
      } else {
        const m = yalnizMeshHavuzu[i];
        m.visible = true;
        m.quaternion.setFromUnitVectors(Y_EKSEN, vYon);
        tutulanNesneler.push(m);
      }
    }

    for (let i = 0; i < ciftler.length; i++) {
      if (ciftler[i].tur !== 'bag') continue;
      for (let j = i + 1; j < ciftler.length; j++) {
        if (ciftler[j].tur !== 'bag') continue;
        const a = ciftAcisi(ciftler[i].p, ciftler[j].p);
        if (a < enKucukAci) {
          enKucukAci = a;
          ilkBag = i;
          ikinciBag = j;
        }
      }
    }

    if (yayCizgi && yayPos && aciEtiketi) {
      if (ilkBag >= 0 && ikinciBag >= 0) {
        vA.set(ciftler[ilkBag].p[0], ciftler[ilkBag].p[1], ciftler[ilkBag].p[2]).normalize();
        vB.set(ciftler[ikinciBag].p[0], ciftler[ikinciBag].p[1], ciftler[ikinciBag].p[2]).normalize();
        const dot = Math.max(-1, Math.min(1, vA.dot(vB)));
        const aciRad = Math.acos(dot);

        if (aciRad > Math.PI - 1e-3) {
          vAra.set(0, 0, 1);
          if (Math.abs(vA.dot(vAra)) > 0.9) vAra.set(1, 0, 0);
          vAra.crossVectors(vA, vAra).normalize();
          for (let k = 0; k <= YAY_N; k++) {
            const th = (k / YAY_N) * Math.PI;
            const ct = Math.cos(th);
            const st = Math.sin(th);
            yayPos[k * 3] = (vA.x * ct + vAra.x * st) * YAY_YARICAP;
            yayPos[k * 3 + 1] = (vA.y * ct + vAra.y * st) * YAY_YARICAP;
            yayPos[k * 3 + 2] = (vA.z * ct + vAra.z * st) * YAY_YARICAP;
          }
        } else if (aciRad < 1e-3) {
          for (let k = 0; k <= YAY_N; k++) {
            yayPos[k * 3] = vA.x * YAY_YARICAP;
            yayPos[k * 3 + 1] = vA.y * YAY_YARICAP;
            yayPos[k * 3 + 2] = vA.z * YAY_YARICAP;
          }
        } else {
          const sinA = Math.sin(aciRad);
          for (let k = 0; k <= YAY_N; k++) {
            const s = k / YAY_N;
            const wA = Math.sin((1 - s) * aciRad) / sinA;
            const wB = Math.sin(s * aciRad) / sinA;
            yayPos[k * 3] = (wA * vA.x + wB * vB.x) * YAY_YARICAP;
            yayPos[k * 3 + 1] = (wA * vA.y + wB * vB.y) * YAY_YARICAP;
            yayPos[k * 3 + 2] = (wA * vA.z + wB * vB.z) * YAY_YARICAP;
          }
        }
        (yayCizgi.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        yayCizgi.visible = true;

        const ortaIdx = (YAY_N >> 1) * 3;
        aciEtiketi.position.set(
          yayPos[ortaIdx] * 1.38,
          yayPos[ortaIdx + 1] * 1.38,
          yayPos[ortaIdx + 2] * 1.38,
        );
        aciEtiketi.element.textContent = `${trSayi(enKucukAci, 1)}°`;
        aciEtiketi.visible = true;
      } else {
        yayCizgi.visible = false;
        aciEtiketi.visible = false;
      }
    }

    sahne3b.iste();
  }

  // ================================================================ ADIM DÖNGÜSÜ (oturunca durur)
  function birKareAdimla(): boolean {
    if (ciftler.length < 2) return false;
    noktaTampon.length = ciftler.length;
    for (let i = 0; i < ciftler.length; i++) noktaTampon[i] = ciftler[i].p;
    const w = agirlikListesi();
    let p: Nokta[] = noktaTampon;

    const sabitP = suruklenenIndeks >= 0 ? ciftler[suruklenenIndeks].p : null;
    for (let k = 0; k < 3; k++) {
      p = adim(p, w, 0.14);
      if (sabitP && suruklenenIndeks >= 0) {
        p[suruklenenIndeks] = sabitP;
      }
    }

    for (let i = 0; i < ciftler.length; i++) {
      ciftler[i].p = p[i];
    }

    const yeniE = enerji(p, w);
    const fark = Math.abs(oncekiEnerji - yeniE);
    oncekiEnerji = yeniE;
    sahneyiGuncelle();

    // Enerji oturduysa (sürüklerken fare sabit tutulsa bile) çizimi durdur
    if (fark < 1e-7) {
      return false;
    }
    return true;
  }

  function anindaOtur() {
    if (ciftler.length < 2) {
      sahneyiGuncelle();
      return;
    }
    const w = agirlikListesi();
    noktaTampon.length = ciftler.length;
    for (let i = 0; i < ciftler.length; i++) noktaTampon[i] = ciftler[i].p;
    let p: Nokta[] = noktaTampon;
    let e0 = enerji(p, w);
    for (let i = 0; i < 300; i++) {
      p = adim(p, w, 0.2);
      const e1 = enerji(p, w);
      if (Math.abs(e0 - e1) < 1e-10) break;
      e0 = e1;
    }
    for (let i = 0; i < ciftler.length; i++) ciftler[i].p = p[i];
    oncekiEnerji = e0;
    sahneyiGuncelle();
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: () => {
      if (document.documentElement.dataset.anim === 'kapali') {
        dongu.durdur();
        anindaOtur();
        return;
      }
      const devam = birKareAdimla();
      if (!devam) dongu.durdur();
    },
  });

  function gevsetmeyiBaslat() {
    oncekiEnerji = Infinity;
    if (ciftler.length < 2) {
      dongu.durdur();
      sahneyiGuncelle();
      return;
    }
    if (document.documentElement.dataset.anim === 'kapali' || !sahne3b) {
      anindaOtur();
    } else {
      dongu.baslat();
    }
  }

  function hazirYukle(bag: number, yalniz: number) {
    dongu.durdur();
    const sonuc = yerlestir(bag, yalniz, q);
    ciftler = [];
    for (let i = 0; i < bag; i++) ciftler.push({ tur: 'bag', p: sonuc.noktalar[i] });
    for (let i = 0; i < yalniz; i++) ciftler.push({ tur: 'yalniz', p: sonuc.noktalar[bag + i] });
    oncekiEnerji = sonuc.enerji;
    sahneyiGuncelle();
  }

  // ================================================================ 3B ETKİLEŞİM (tıkla sil, sürükle kaçış)
  function isinGuncelle(e: PointerEvent) {
    if (!sahne3b) return;
    const rect = sahne3b.renderer.domElement.getBoundingClientRect();
    fare.set(
      ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
    );
    isin.setFromCamera(fare, sahne3b.kamera);
  }

  function pointerDown(e: PointerEvent) {
    if (!sahne3b || aktifPointerId !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    isinGuncelle(e);
    const carpan = isin.intersectObjects(tutulanNesneler, false);
    if (!carpan.length) return;
    const idx = carpan[0].object.userData.ciftIndeks as number;
    if (!(idx >= 0 && idx < ciftler.length)) return;

    aktifPointerId = e.pointerId;
    suruklenenIndeks = idx;
    basClientX = e.clientX;
    basClientY = e.clientY;
    suruklemeBasladi = false;
    sahne3b.kontrol.enabled = false;
    sahne3b.renderer.domElement.setPointerCapture(e.pointerId);
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function pointerMove(e: PointerEvent) {
    if (!sahne3b) return;
    if (aktifPointerId === null) {
      if (e.pointerType === 'mouse') {
        isinGuncelle(e);
        sahne3b.renderer.domElement.style.cursor = isin.intersectObjects(tutulanNesneler, false).length
          ? 'grab'
          : '';
      }
      return;
    }
    if (e.pointerId !== aktifPointerId || suruklenenIndeks < 0) return;
    if (!suruklemeBasladi && Math.hypot(e.clientX - basClientX, e.clientY - basClientY) > 6) {
      suruklemeBasladi = true;
    }
    if (!suruklemeBasladi) return;

    isinGuncelle(e);
    let hedef: THREE.Vector3 | null = isin.ray.intersectSphere(kureHedef, kesimNokta);
    if (!hedef) {
      bakisYonu.copy(sahne3b.kamera.position).normalize();
      duzlem.setFromNormalAndCoplanarPoint(bakisYonu, kureHedef.center);
      hedef = isin.ray.intersectPlane(duzlem, kesimNokta);
    }
    if (hedef && hedef.lengthSq() > 1e-8) {
      hedef.normalize();
      ciftler[suruklenenIndeks].p = [hedef.x, hedef.y, hedef.z];
      oncekiEnerji = Infinity;
      if (document.documentElement.dataset.anim === 'kapali') {
        birKareAdimla();
      } else {
        sahneyiGuncelle();
        if (!dongu.oynuyor) dongu.baslat();
      }
    }
  }

  function pointerUp(e: PointerEvent) {
    if (!sahne3b || e.pointerId !== aktifPointerId) return;
    const idx = suruklenenIndeks;
    const suruklendi = suruklemeBasladi;
    aktifPointerId = null;
    suruklenenIndeks = -1;
    suruklemeBasladi = false;
    sahne3b.kontrol.enabled = true;
    if (sahne3b.renderer.domElement.hasPointerCapture(e.pointerId)) {
      sahne3b.renderer.domElement.releasePointerCapture(e.pointerId);
    }

    if (!suruklendi && idx >= 0 && idx < ciftler.length) {
      // Tıklama: çifti sil ve kalanları yeniden oturt
      ciftler.splice(idx, 1);
      hazirSec.value = '';
      gevsetmeyiBaslat();
    } else if (suruklendi) {
      // Bırakınca geri otursun
      gevsetmeyiBaslat();
    }
  }

  if (sahne3b) {
    const el = sahne3b.renderer.domElement;
    el.addEventListener('pointerdown', pointerDown, { capture: true });
    el.addEventListener('pointermove', pointerMove);
    el.addEventListener('pointerup', pointerUp);
    el.addEventListener('pointercancel', pointerUp);
  }

  // ================================================================ DÜĞMELER VE KAYDIRICI
  const bagEkleTikla = () => {
    if (ciftler.length >= EN_COK_CIFT) return;
    ciftler.push({ tur: 'bag', p: rastgeleYon() });
    hazirSec.value = '';
    gevsetmeyiBaslat();
  };
  const yalnizEkleTikla = () => {
    if (ciftler.length >= EN_COK_CIFT) return;
    ciftler.push({ tur: 'yalniz', p: rastgeleYon() });
    hazirSec.value = '';
    gevsetmeyiBaslat();
  };
  const sifirlaTikla = () => {
    dongu.durdur();
    ciftler = [];
    hazirSec.value = '';
    sahneyiGuncelle();
  };
  const qDegis = () => {
    q = sinirliSayi(qGirdi.value, 1, 1.5, VARSAYILAN_Q);
    gevsetmeyiBaslat();
  };
  const hazirDegis = () => {
    const idx = Number(hazirSec.value);
    if (!Number.isInteger(idx) || idx < 0 || idx >= HAZIR_MOLEKULLER.length) return;
    const m = HAZIR_MOLEKULLER[idx];
    hazirYukle(m.bag, m.yalniz);
  };

  bagEkleBtn.addEventListener('click', bagEkleTikla);
  yalnizEkleBtn.addEventListener('click', yalnizEkleTikla);
  sifirlaBtn.addEventListener('click', sifirlaTikla);
  qGirdi.addEventListener('input', qDegis);
  hazirSec.addEventListener('change', hazirDegis);

  const animDegis = () => {
    if (!animAcik() && dongu.oynuyor) {
      dongu.durdur();
      anindaOtur();
    }
  };
  ayarDegisince(animDegis);

  ayrilirkenYap(() => {
    dongu.durdur();
    bagEkleBtn.removeEventListener('click', bagEkleTikla);
    yalnizEkleBtn.removeEventListener('click', yalnizEkleTikla);
    sifirlaBtn.removeEventListener('click', sifirlaTikla);
    qGirdi.removeEventListener('input', qDegis);
    hazirSec.removeEventListener('change', hazirDegis);
    window.removeEventListener('uzayli:ayar', animDegis);
    if (sahne3b) {
      const el = sahne3b.renderer.domElement;
      el.removeEventListener('pointerdown', pointerDown, { capture: true });
      el.removeEventListener('pointermove', pointerMove);
      el.removeEventListener('pointerup', pointerUp);
      el.removeEventListener('pointercancel', pointerUp);
      for (const g of geoYok) g.dispose();
      for (const m of matYok) m.dispose();
      sahne3b.yokEt();
      sahne3b = null;
    }
  });

  // Su (H₂O, 2/2) ile başla: neden bükük olduğu hemen görünsün
  const suIndeks = HAZIR_MOLEKULLER.findIndex((m) => m.formul === 'H₂O');
  hazirSec.value = String(suIndeks >= 0 ? suIndeks : 0);
  hazirYukle(2, 2);
}
