// Anlatı görseli: Stokes'ta kapak değiştirmek (v0.11; Ampère videosu gibi).
// Aynı sınır çemberi (yarıçap R, z = 0), üstüne geçen kapak değişir: disk → yarım küre → paraboloit.
// Alan F = (−y, x, 0); rotasyoneli her yerde (0, 0, 2). Rotasyonelin kapaktan geçen akısı her
// kapakta 2πR², çemberdeki dolaşımla aynı. Kapağın alanı değişir, akı değişmez.
// Durum: <Adim durum={{ kapak: 'disk' }}>; 'yok' | 'disk' | 'yarimkure' | 'paraboloit'.
import { sahneKur, webglVar, eksenler, inceIzgara, pusulaHalkasi, camCisim, camGuncelle, gecisYap, tup, ok, STIL, THREE } from '../scripts/sahne3b';
import { sozlukRenkleri } from '../scripts/gorsel/renkler';
import { hudKutusu, hudYaz } from '../scripts/gorsel/hud';
import type { GorselKur } from './tip';

const R = 1.5;
type Kapak = 'yok' | 'disk' | 'yarimkure' | 'paraboloit';
/** Kapağın yüksekliği, merkezden uzaklık ρ'ya göre (ρ ∈ [0, R]). */
const YUKSEKLIK: Record<Kapak, (r: number) => number> = {
  yok: () => 0,
  disk: () => 0,
  yarimkure: (r) => Math.sqrt(Math.max(0, R * R - r * r)),
  paraboloit: (r) => 1.9 * (1 - (r * r) / (R * R)),
};

/** Dönel yüzeyin alanı: 2π ∫ ρ √(1 + z'(ρ)²) dρ (sayısal). */
export function kapakAlani(z: (r: number) => number, n = 2000): number {
  let t = 0;
  const h = R / n;
  for (let i = 0; i < n; i++) {
    const r = (i + 0.5) * h;
    const e = 1e-4;
    const d = (z(Math.min(R - 1e-9, r + e)) - z(Math.max(0, r - e))) / (2 * e);
    t += r * Math.sqrt(1 + d * d) * h;
  }
  return 2 * Math.PI * t;
}

function kapakGeo(z: (r: number) => number): THREE.BufferGeometry {
  const NR = 22;
  const NF = 64;
  const p = (i: number, j: number) => {
    const r = (R * i) / NR;
    const f = (2 * Math.PI * j) / NF;
    return [r * Math.cos(f), r * Math.sin(f), z(r)];
  };
  const k: number[] = [];
  for (let i = 0; i < NR; i++)
    for (let j = 0; j < NF; j++) {
      const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1);
      k.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(k, 3));
  g.computeVertexNormals();
  return g;
}

export const kur: GorselKur = (kap, { hud }) => {
  if (!webglVar()) throw new Error('Bu tarayıcı WebGL çizemiyor; adımları yazı olarak okuyabilirsin.');
  const s = sahneKur(kap, { kamera: { konum: [4.6, -4.4, 3.2], hedef: [0, 0, 0.6] }, yakinlik: [3, 16] });
  const C = sozlukRenkleri(kap);
  s.sahne.add(eksenler(2.4, { eksi: 0.3 }), inceIzgara(6, 0.5), pusulaHalkasi(2.3, s.renk.soluk, { yazili: false, opaklik: 0.25 }));

  // Sınır çemberi ve dolaşım yönü (saat yönünün tersi, z'den bakınca)
  const sinir = new THREE.Group();
  const cember = tup(Array.from({ length: 97 }, (_, i) => new THREE.Vector3(R * Math.cos((i / 96) * 2 * Math.PI), R * Math.sin((i / 96) * 2 * Math.PI), 0)), C.sinir, 0.022);
  sinir.add(cember);
  for (let k = 0; k < 6; k++) {
    const f = (k / 6) * 2 * Math.PI;
    sinir.add(ok([R * Math.cos(f), R * Math.sin(f), 0], [-Math.sin(f) * 0.32, Math.cos(f) * 0.32, 0], C.sinir, { kalinlik: 0.012, uc: 0.14 }));
  }
  s.sahne.add(sinir);

  let z: (r: number) => number = YUKSEKLIK.yok;
  const kapak = camCisim(kapakGeo(z), C.aki, { dolgu: 0.22, kenar: 0.5 });
  kapak.visible = false;
  s.sahne.add(kapak);

  // Rotasyonel okları: kapağın üstündeki noktalardan yukarı (0, 0, 2) yönünde
  const rotNoktalar: [number, number][] = [];
  for (let x = -1.2; x <= 1.21; x += 0.6) for (let y = -1.2; y <= 1.21; y += 0.6) if (x * x + y * y < (R - 0.15) ** 2) rotNoktalar.push([x, y]);
  const rot = new THREE.Group();
  s.sahne.add(rot);
  let parlak: string | null = null;

  hud.append(
    hudKutusu('Sınır', [{ ad: '∮ F·dr =', id: 'dolasim' }], { nokta: C.sinir }),
    hudKutusu('Kapak', [
      { ad: 'alan =', id: 'alan' },
      { ad: '∬ (∇×F)·dS =', id: 'aki', sonuc: true },
    ], { nokta: C.aki }),
  );
  const tam = 2 * Math.PI * R * R;

  function ciz(gorunur: boolean) {
    kapak.visible = gorunur;
    if (gorunur) camGuncelle(kapak, kapakGeo(z));
    const govde = kapak.children[0] as THREE.Mesh;
    (govde.material as THREE.MeshStandardMaterial).opacity = parlak === 'kapak' || parlak === 'aki' ? 0.42 : 0.22;
    rot.clear();
    if (gorunur)
      for (const [x, y] of rotNoktalar)
        rot.add(ok([x, y, z(Math.hypot(x, y))], [0, 0, 0.5], C.rotasyonel, { kalinlik: parlak === 'rot' ? STIL.ok.kalinlik * 1.4 : STIL.ok.kalinlik * 0.7, uc: 0.13 }));
    (cember.material as THREE.MeshLambertMaterial).emissiveIntensity = parlak === 'sinir' ? 1.4 : 0.35;
    hudYaz(hud, {
      dolasim: `2πR² = ${tam.toFixed(3)}`,
      alan: gorunur ? kapakAlani(z).toFixed(3) : '—',
      aki: gorunur ? tam.toFixed(3) : '—',
    });
    s.iste();
  }
  let gorunur = false;
  ciz(false);

  return {
    adimaGit(_n, durum, gecisli) {
      const ad = ((durum as { kapak?: Kapak } | undefined)?.kapak ?? 'yok') as Kapak;
      const hedef = YUKSEKLIK[ad] ?? YUKSEKLIK.yok;
      const bas = z;
      const yeniGorunur = ad !== 'yok';
      // Kapak yoksa ilk kez beliriyorsa düz diskten başlar
      const kaynak = gorunur ? bas : YUKSEKLIK.disk;
      gorunur = yeniGorunur;
      if (gecisli && yeniGorunur)
        s.gecisEkle(
          gecisYap(1.3, (u) => {
            z = (r) => kaynak(r) + (hedef(r) - kaynak(r)) * u;
            ciz(true);
          }),
        );
      else {
        z = hedef;
        ciz(yeniGorunur);
      }
    },
    vurgula(id) {
      parlak = id;
      ciz(gorunur);
    },
    yokEt: () => s.yokEt(),
  };
};
