// 5 mm LED'in 3B modeli: Three.js geometrisiyle kodda kurulur (.glb yok). Parça kimlikleri led.tanim.ts ile aynı.
// z yukarı; 1 birim = 1 mm; kesit düzlemi y = 0 (iki bacak, çanak ve çip bu düzlemde).
//
// Çalıştır: akım anottan girip telden çipe iniyor (geleneksel akım yönü), çipten çanağa ve katottan çıkıyor.
// Işık çipin p-n birleşiminde doğuyor; ışınlar led-optik.ts'in kesit düzlemindeki ışın izlemesinden geliyor
// (yansıma, kırılma, tam iç yansıma gerçek hesap) ve eksen çevresinde üç düzleme döndürülerek koni olarak gösteriliyor.
import * as THREE from 'three';
import type { BilesenModeli, BilesenTanimi, MalzemeTanimi, ModelAyar } from './tanim.ts';
import { LED, cipUstZ, type UcBicimi } from './led-geo.ts';
import { cizimIsinlari, demetHesapla, type IsinSonuc } from './led-optik.ts';
import { cipBul, fotonEnerjisi, ileriGerilim, AKIM_ANMA } from './led-fizik.ts';

export type LedModelAyar = ModelAyar;

const AZIMUTLAR = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
const FOTON_HIZ = 14; // mm/s: ağır çekim; ışık gerçekte bu hızın ~10^7 katı
const AKIM_HIZ = 9; // mm/s
const nokta = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ondalik = (x: number, n: number) => x.toFixed(n).replace('.', ',');

function malzemeYap(m: MalzemeTanimi): THREE.MeshStandardMaterial {
  const op = m.opaklik ?? 1;
  return new THREE.MeshStandardMaterial({
    color: m.renk,
    metalness: m.metalik ?? 0,
    roughness: m.puruz ?? 0.5,
    transparent: op < 1,
    opacity: op,
    depthWrite: op >= 1,
    side: THREE.DoubleSide,
  });
}

/** İki nokta arasında kare kesitli çubuk. */
function serit(a: THREE.Vector3, b: THREE.Vector3, kenar: number, mat: THREE.Material): THREE.Mesh {
  const yon = b.clone().sub(a);
  const boy = yon.length();
  const m = new THREE.Mesh(new THREE.BoxGeometry(kenar, kenar, boy), mat);
  m.position.copy(a).addScaledVector(yon, 0.5);
  m.quaternion.setFromUnitVectors(nokta(0, 0, 1), yon.normalize());
  return m;
}

/** Yuvarlak hale: foton noktaları kare görünmesin. Tarayıcı dışında (testler) üretilmez. */
function yuvarlakDoku(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Gövdenin bir yarısı: kesit düzlemi (y = 0) ile ikiye ayrılmış kabuk ve kenar halkası. on: ön yarı (y ≤ 0). */
function govdeYapi(uc: UcBicimi, on: boolean): THREE.Mesh[] {
  const R = LED.R;
  const noktalar: THREE.Vector2[] = [new THREE.Vector2(0, LED.halka.kalinlik), new THREE.Vector2(R, LED.halka.kalinlik)];
  if (uc === 'yuvarlak') {
    noktalar.push(new THREE.Vector2(R, LED.zSilindir));
    for (let k = 1; k <= 18; k++) {
      const a = (k / 18) * (Math.PI / 2);
      noktalar.push(new THREE.Vector2(R * Math.cos(a), LED.zSilindir + R * Math.sin(a)));
    }
  } else {
    noktalar.push(new THREE.Vector2(R, LED.zDuz), new THREE.Vector2(0, LED.zDuz));
  }
  // Lathe ekseni y; döndürünce z olur. z ≥ 0 yarısı döndürmeden sonra y ≤ 0 (ön) olur.
  const govde = new THREE.Mesh(new THREE.LatheGeometry(noktalar, 48, on ? -Math.PI / 2 : Math.PI / 2, Math.PI));
  govde.rotation.x = Math.PI / 2;

  // Kenar halkası: düz kesikli yarım daire, z = 0 … 1
  const sekil = new THREE.Shape();
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const a = Math.PI + (i / N) * Math.PI;
    const px = Math.max(LED.halka.r * Math.cos(a), LED.halka.duzX);
    const py = LED.halka.r * Math.sin(a) * (on ? 1 : -1);
    if (i === 0) sekil.moveTo(px, py);
    else sekil.lineTo(px, py);
  }
  sekil.closePath();
  const halka = new THREE.Mesh(new THREE.ExtrudeGeometry(sekil, { depth: LED.halka.kalinlik, bevelEnabled: false }));
  return [govde, halka];
}

/** Çalıştır sırasında bir ışının çizgisi (üç düzlemde) ve foton yolları. */
interface FotonYolu {
  noktalar: THREE.Vector3[];
  kum: number[];
  boy: number;
}

function yolOlustur(s: IsinSonuc, az: number): FotonYolu {
  const c = Math.cos(az);
  const si = Math.sin(az);
  const noktalar = s.yol.map((p) => nokta(p.x * c, p.x * si, p.z));
  const kum = [0];
  for (let i = 1; i < noktalar.length; i++) kum.push(kum[i - 1] + noktalar[i].distanceTo(noktalar[i - 1]));
  return { noktalar, kum, boy: kum[kum.length - 1] };
}

function yoldaKonum(y: FotonYolu, d: number, hedef: THREE.Vector3): THREE.Vector3 {
  let i = 1;
  while (i < y.kum.length - 1 && y.kum[i] < d) i++;
  const u = (d - y.kum[i - 1]) / Math.max(1e-9, y.kum[i] - y.kum[i - 1]);
  return hedef.lerpVectors(y.noktalar[i - 1], y.noktalar[i], Math.min(1, Math.max(0, u)));
}

export function ledModelKur(tanim: BilesenTanimi, ayar: LedModelAyar): BilesenModeli {
  const kok = new THREE.Group();
  const parcalar = new Map<string, THREE.Object3D>();
  const tm = (id: string) => malzemeYap(tanim.parcalar.find((p) => p.id === id)!.malzeme);
  const ekle = (id: string, nesne: THREE.Object3D) => {
    nesne.name = id;
    parcalar.set(id, nesne);
    kok.add(nesne);
  };

  let uc = (ayar.secenekler.uc as UcBicimi) ?? 'yuvarlak';
  let cipId = ayar.secenekler.renk ?? 'kirmizi';
  let ileri = (ayar.secenekler.yon ?? 'ileri') === 'ileri';
  let calisiyor = false;
  let t = 0;

  // ---- Gövde: iki yarı, her birinin tek malzemesi ----
  const epoksiOn = new THREE.Group();
  const epoksiArka = new THREE.Group();
  const matOn = tm('epoksi-on');
  const matArka = tm('epoksi-arka');
  const govdeKur = () => {
    for (const [grup, mat, on] of [[epoksiOn, matOn, true], [epoksiArka, matArka, false]] as const) {
      for (const c of [...grup.children]) {
        (c as THREE.Mesh).geometry.dispose();
        grup.remove(c);
      }
      for (const m of govdeYapi(uc, on)) {
        m.material = mat;
        grup.add(m);
      }
    }
  };
  govdeKur();
  ekle('epoksi-on', epoksiOn);
  ekle('epoksi-arka', epoksiArka);

  // ---- Çanak (katot bacağının ucu) ----
  const c = LED.canak;
  const canakNokta = [
    new THREE.Vector2(0, c.zTaban - 0.15),
    new THREE.Vector2(c.rTaban + 0.15, c.zTaban - 0.15),
    new THREE.Vector2(c.rUst + 0.12, c.zUst),
    new THREE.Vector2(c.rUst, c.zUst),
    new THREE.Vector2(c.rTaban, c.zTaban),
    new THREE.Vector2(0, c.zTaban),
  ];
  const canak = new THREE.Mesh(new THREE.LatheGeometry(canakNokta, 40), tm('canak'));
  canak.rotation.x = Math.PI / 2;
  ekle('canak', canak);

  // ---- Çip ----
  const cipMat = tm('cip');
  const cip = new THREE.Mesh(new THREE.BoxGeometry(LED.cip.w, LED.cip.w, LED.cip.h), cipMat);
  cip.position.set(0, 0, c.zTaban + LED.cip.h / 2);
  ekle('cip', cip);

  // ---- Altın tel ----
  const telEgri = new THREE.CatmullRomCurve3([
    nokta(0.06, 0, cipUstZ),
    nokta(0.4, 0, 4.58),
    nokta(0.9, 0, 4.78),
    nokta(1.2, 0, LED.anotUst),
  ]);
  ekle('tel', new THREE.Mesh(new THREE.TubeGeometry(telEgri, 28, LED.telYaricap, 8), tm('tel')));

  // ---- Bacaklar ----
  const b = LED.bacak;
  const anot = serit(nokta(b.anotX, 0, -b.anotBoy), nokta(b.anotX, 0, LED.anotUst), b.kenar, tm('anot'));
  ekle('anot', anot);
  const katot = new THREE.Group();
  const katotMat = tm('katot');
  katot.add(serit(nokta(b.katotX, 0, -b.katotBoy), nokta(b.katotX, 0, 2.0), b.kenar, katotMat));
  katot.add(serit(nokta(b.katotX, 0, 2.0), nokta(0, 0, c.zTaban - 0.1), b.kenar, katotMat));
  ekle('katot', katot);

  // ---- Çalıştır: akım noktaları ----
  // Geleneksel akım yönü: anot alt ucu → anot ayağı → tel (anot → çip) → çip → çanak → katot ayağı → katot alt ucu.
  const telNok = telEgri.getPoints(20).reverse();
  const yol: THREE.Vector3[] = [
    nokta(b.anotX, 0, -b.anotBoy),
    nokta(b.anotX, 0, LED.anotUst),
    ...telNok,
    nokta(0, 0, c.zTaban + 0.02),
    nokta(0, 0, c.zTaban - 0.1),
    nokta(b.katotX, 0, 2.0),
    nokta(b.katotX, 0, -b.katotBoy),
  ];
  const yolKum = [0];
  for (let i = 1; i < yol.length; i++) yolKum.push(yolKum[i - 1] + yol[i].distanceTo(yol[i - 1]));
  const yolBoy = yolKum[yolKum.length - 1];
  const SAYI = 46;
  const akimNokta = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.13, 10, 8),
    new THREE.MeshBasicMaterial({ color: ayar.aki }),
    SAYI,
  );
  akimNokta.visible = false;
  akimNokta.frustumCulled = false;
  kok.add(akimNokta);
  const gecici = new THREE.Object3D();
  const yoldaAl = (d: number, hedef: THREE.Vector3) => {
    let i = 1;
    while (i < yolKum.length - 1 && yolKum[i] < d) i++;
    const u = (d - yolKum[i - 1]) / Math.max(1e-9, yolKum[i] - yolKum[i - 1]);
    return hedef.lerpVectors(yol[i - 1], yol[i], Math.min(1, Math.max(0, u)));
  };

  // ---- Çalıştır: ışık ----
  const isikGrubu = new THREE.Group();
  isikGrubu.visible = false;
  kok.add(isikGrubu);
  const isikNokta = new THREE.PointLight(0xffffff, 0, 14, 1.6);
  isikNokta.position.set(0, 0, cipUstZ + 0.4);
  isikGrubu.add(isikNokta);
  let yollar: FotonYolu[] = [];
  let cizgiler: THREE.LineSegments | null = null;
  let fotonlar: THREE.Points | null = null;
  const fotonDoku = yuvarlakDoku();
  const FOTON_ADET = 2;
  let demet = demetHesapla(uc);

  const cipRengi = () => new THREE.Color(cipBul(cipId).renk);

  function isinlariKur() {
    cizgiler?.geometry.dispose();
    fotonlar?.geometry.dispose();
    if (cizgiler) isikGrubu.remove(cizgiler);
    if (fotonlar) isikGrubu.remove(fotonlar);
    const isinlar = cizimIsinlari(uc, 22, 80, 14).filter((s) => s.cikis);
    yollar = [];
    const dizi: number[] = [];
    for (const az of AZIMUTLAR) {
      for (const s of isinlar) {
        const y = yolOlustur(s, az);
        yollar.push(y);
        for (let i = 1; i < y.noktalar.length; i++) {
          const p = y.noktalar[i - 1];
          const q = y.noktalar[i];
          dizi.push(p.x, p.y, p.z, q.x, q.y, q.z);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(dizi, 3));
    cizgiler = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: cipRengi(), transparent: true, opacity: 0.2, depthWrite: false }));
    cizgiler.frustumCulled = false;
    isikGrubu.add(cizgiler);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(yollar.length * FOTON_ADET * 3), 3));
    fotonlar = new THREE.Points(
      fg,
      new THREE.PointsMaterial({
        color: cipRengi(),
        size: 0.55,
        map: fotonDoku ?? undefined,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      }),
    );
    fotonlar.frustumCulled = false;
    isikGrubu.add(fotonlar);
    demet = demetHesapla(uc);
  }
  isinlariKur();

  function renkUygula() {
    const cp = cipBul(cipId);
    const col = new THREE.Color(cp.renk);
    (cizgiler!.material as THREE.LineBasicMaterial).color.copy(col);
    (fotonlar!.material as THREE.PointsMaterial).color.copy(col);
    isikNokta.color.copy(col);
    // Gövdenin rengi çipin rengine hafifçe yakın (boyalı epoksi); kızılötesinde gövde şeffaf
    const govdeRengi = new THREE.Color('#dfe8ff').lerp(col, cp.gorunur ? 0.28 : 0);
    matOn.color.copy(govdeRengi);
    matArka.color.copy(govdeRengi);
    durumUygula();
  }

  function durumUygula() {
    const cp = cipBul(cipId);
    const yanik = calisiyor && ileri;
    const col = new THREE.Color(cp.renk);
    cipMat.emissive.copy(yanik ? col : new THREE.Color(0x000000));
    cipMat.emissiveIntensity = yanik ? 1.8 : 0;
    isikNokta.intensity = yanik && cp.gorunur ? 5 : 0;
    // Gövde içeriden aydınlanır (yaygın ışık): gerçekte epoksi ışığı dağıtır
    for (const m of [matOn, matArka]) {
      m.emissive.copy(yanik && cp.gorunur ? col : new THREE.Color(0x000000));
      m.emissiveIntensity = yanik && cp.gorunur ? 0.16 : 0;
    }
    isikGrubu.visible = yanik;
    akimNokta.visible = yanik;
    (fotonlar!.material as THREE.PointsMaterial).opacity = cp.gorunur ? 1 : 0.55;
    (cizgiler!.material as THREE.LineBasicMaterial).opacity = cp.gorunur ? 0.2 : 0.1;
  }
  renkUygula();

  const gp = nokta(0, 0, 0);
  function noktalariYerlestir() {
    if (!calisiyor || !ileri) return;
    // Akım noktaları: eşit aralıklı, yol boyunca kayar
    for (let i = 0; i < SAYI; i++) {
      const d = (((i / SAYI) * yolBoy + t * AKIM_HIZ) % yolBoy + yolBoy) % yolBoy;
      gecici.position.copy(yoldaAl(d, gp));
      gecici.updateMatrix();
      akimNokta.setMatrixAt(i, gecici.matrix);
    }
    akimNokta.instanceMatrix.needsUpdate = true;
    // Fotonlar: her ışında FOTON_ADET nokta
    const pos = fotonlar!.geometry.getAttribute('position') as THREE.BufferAttribute;
    let k = 0;
    for (let r = 0; r < yollar.length; r++) {
      const y = yollar[r];
      for (let f = 0; f < FOTON_ADET; f++) {
        const faz = (f / FOTON_ADET + ((r * 0.37) % 1)) % 1;
        const d = ((faz * y.boy + t * FOTON_HIZ) % y.boy + y.boy) % y.boy;
        yoldaKonum(y, d, gp);
        pos.setXYZ(k++, gp.x, gp.y, gp.z);
      }
    }
    pos.needsUpdate = true;
  }

  const model: BilesenModeli = {
    kok,
    parcalar,
    secenek(id, deger) {
      if (id === 'renk') {
        cipId = deger;
        renkUygula();
      } else if (id === 'uc') {
        uc = deger as UcBicimi;
        govdeKur();
        isinlariKur();
        renkUygula();
      } else if (id === 'yon') {
        ileri = deger === 'ileri';
        durumUygula();
      }
      noktalariYerlestir();
    },
    calistir(acik) {
      calisiyor = acik;
      durumUygula();
      noktalariYerlestir();
    },
    adim(dt) {
      t += dt;
      noktalariYerlestir();
    },
    hud() {
      const cp = cipBul(cipId);
      const yanik = ileri;
      const vf = ileriGerilim(cp.vf, AKIM_ANMA);
      return {
        akim: yanik ? '20 mA' : '≈ 0',
        vf: yanik ? `${ondalik(vf, 2)} V` : 'bariyer',
        foton: `${ondalik(fotonEnerjisi(cp.dalga), 2)} eV (${cp.dalga} nm)`,
        aci: yanik ? `${Math.round(2 * demet.yariAci)}° (tam açı)` : '—',
        verim: yanik ? `%${Math.round(demet.verim * 100)}` : '—',
      };
    },
    yokEt() {
      kok.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mt = m.material as THREE.Material | THREE.Material[] | undefined;
        for (const x of mt ? (Array.isArray(mt) ? mt : [mt]) : []) x.dispose();
      });
      fotonDoku?.dispose();
    },
  };
  return model;
}
