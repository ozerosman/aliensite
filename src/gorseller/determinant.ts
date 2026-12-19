// Anlatı görseli: determinant bir hacimdir (v0.11; determinant videosu gibi).
// Her adımın durumu bir 3×3 matris: <Adim durum={{ A: [[1,0,0],[0,1,0],[0,0,1]] }}> (satır satır).
// Birim küp A'nın sütunlarına (a₁ a₂ a₃) gerilen paralelyüze dönüşür; hacmi |det A|.
// det < 0: yönelim döner, dolgu magentaya geçer. det = 0: sütunlar bir düzlemde, hacim çöker.
// Adımlar arası matris yumuşakça değişir (her eleman ayrı ayrı).
import { sahneKur, webglVar, eksenler, inceIzgara, pusulaHalkasi, camCisim, camGuncelle, paralelyuzGeo, gecisYap, ok, etiket, STIL, THREE } from '../scripts/sahne3b';
import { sozlukRenkleri, karistir } from '../scripts/gorsel/renkler';
import { hudKutusu, hudYaz } from '../scripts/gorsel/hud';
import type { GorselKur } from './tip';

type M3 = number[][];
const BIRIM: M3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const det3 = (A: M3) =>
  A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);

const sutun = (A: M3, k: number) => new THREE.Vector3(A[0][k], A[1][k], A[2][k]);
const ara = (A: M3, B: M3, u: number): M3 => A.map((s, i) => s.map((x, j) => x + (B[i][j] - x) * u));
const uygula = (A: M3, p: THREE.Vector3) =>
  new THREE.Vector3(A[0][0] * p.x + A[0][1] * p.y + A[0][2] * p.z, A[1][0] * p.x + A[1][1] * p.y + A[1][2] * p.z, A[2][0] * p.x + A[2][1] * p.y + A[2][2] * p.z);

export const kur: GorselKur = (kap, { hud }) => {
  if (!webglVar()) throw new Error('Bu tarayıcı WebGL çizemiyor; adımları yazı olarak okuyabilirsin.');
  const s = sahneKur(kap, { kamera: { konum: [5.2, -4.6, 3.6], hedef: [0.6, 0.5, 0.4] }, yakinlik: [3, 16] });
  const C = sozlukRenkleri(kap);
  s.sahne.add(eksenler(2.6, { eksi: 0.4 }), inceIzgara(6, 0.5), pusulaHalkasi(2.9, s.renk.soluk, { yazili: false, opaklik: 0.25 }));

  // Matrisle bükülen soluk kafes: [-2, 2]³ içindeki birim aralıklı doğrular
  const kafesP: THREE.Vector3[] = [];
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      kafesP.push(new THREE.Vector3(-2, i, j), new THREE.Vector3(2, i, j));
      kafesP.push(new THREE.Vector3(i, -2, j), new THREE.Vector3(i, 2, j));
      kafesP.push(new THREE.Vector3(i, j, -2), new THREE.Vector3(i, j, 2));
    }
  const kafes = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#c9c3ff', transparent: true, opacity: 0.06 }));
  s.sahne.add(kafes);

  let A: M3 = BIRIM;
  const cisim = camCisim(paralelyuzGeo(sutun(A, 0), sutun(A, 1), sutun(A, 2)), C.sonuc, { dolgu: 0.26 });
  s.sahne.add(cisim);
  const oklar = new THREE.Group();
  s.sahne.add(oklar);
  const RENK = [C.x, C.y, C.z];
  const ADLAR = ['a1', 'a2', 'a3'];
  let parlak: string | null = null;

  hud.append(
    hudKutusu('Determinant', [
      { ad: 'det A =', id: 'det', sonuc: true },
      { ad: 'hacim =', id: 'hacim' },
    ], { nokta: C.sonuc }),
    hudKutusu('Yönelim', [{ ad: 'durum', id: 'yon' }], { nokta: C.rotasyonel, olcek: 'det' }),
  );

  function ciz() {
    const d = det3(A);
    const a = [0, 1, 2].map((k) => sutun(A, k));
    camGuncelle(cisim, paralelyuzGeo(a[0], a[1], a[2]));
    // Renk: det > 0 altın, det < 0 magenta; sıfıra yaklaştıkça ikisinin arası
    const t = Math.max(0, Math.min(1, (d + 0.25) / 0.5));
    const r = karistir(C.rotasyonel, C.sonuc, t);
    cisim.children.forEach((c) => {
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
      m.color.set(r);
      if (m.emissive) m.emissive.set(r);
      if (c instanceof THREE.Mesh) m.opacity = (parlak === 'V' ? 1.7 : 1) * STIL.dolgu * 1.3;
    });
    oklar.clear();
    a.forEach((v, k) => {
      const kalin = parlak === ADLAR[k] ? STIL.ok.kalinlik * 1.9 : STIL.ok.kalinlik;
      oklar.add(ok([0, 0, 0], v, RENK[k], { kalinlik: kalin, uc: STIL.ok.uc }));
      if (v.length() > 0.2) oklar.add(etiket(`\\vec a_${k + 1}`, v.clone().multiplyScalar(1.12).add(new THREE.Vector3(0, 0, 0.12)), { renk: RENK[k] }));
    });
    const kp: number[] = [];
    for (const p of kafesP) {
      const q = uygula(A, p);
      kp.push(q.x, q.y, q.z);
    }
    kafes.geometry.dispose();
    kafes.geometry = new THREE.BufferGeometry();
    kafes.geometry.setAttribute('position', new THREE.Float32BufferAttribute(kp, 3));
    const sifir = Math.abs(d) < 1e-3;
    hudYaz(hud, {
      det: Math.round(d * 1000) / 1000,
      hacim: `${Math.abs(Math.round(d * 1000) / 1000)} u³`,
      yon: sifir ? 'çöktü: düzlemde' : d > 0 ? 'korunuyor' : 'döndü (ayna)',
    });
    hud.querySelector<HTMLElement>('[data-hud-olcek="det"]')?.style.setProperty('--konum', `${Math.max(0, Math.min(100, 50 + d * 10))}%`);
    s.iste();
  }
  ciz();

  return {
    adimaGit(_n, durum, gecisli) {
      const B = ((durum as { A?: M3 } | undefined)?.A ?? BIRIM).map((r) => r.map(Number));
      const bas = A;
      if (gecisli)
        s.gecisEkle(
          gecisYap(1.2, (u) => {
            A = ara(bas, B, u);
            ciz();
          }),
        );
      else {
        A = B;
        ciz();
      }
    },
    vurgula(id) {
      parlak = id;
      ciz();
    },
    yokEt: () => s.yokEt(),
  };
};
