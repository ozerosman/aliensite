// 3B'de nokta sürükleme: farenin/parmağın ışını bir düzlemle kesiştirilir.
//   yatay: düzlem z = sabit (nokta xy'de kayar, z değişmez)
//   dikey: kameraya dönük, z eksenini içeren düzlem (nokta yukarı-aşağı ve yana kayar)
// Nokta tutulunca sahneyi döndürme (OrbitControls) geçici olarak durur.
import * as THREE from 'three';
import type { Sahne3B } from './sahne';

export type SurukleMod = 'yatay' | 'dikey';

export interface Surukle3BAyar {
  /** Tutulabilecek nesne (genelde noktanın küresi; tutmayı kolaylaştırmak için büyük, görünmez bir küre de olabilir). */
  tutamak: THREE.Object3D;
  /** Şu anki nokta konumu. */
  konum: () => THREE.Vector3;
  /** Yeni konum önerisi; sınırlamayı (kutu, ızgaraya yapışma) çağıran yapar. */
  tasi: (p: THREE.Vector3) => void;
  mod: () => SurukleMod;
  /** Sürükleme başlayınca / bitince (imleç, vurgulama için). */
  durum?: (tutuyor: boolean) => void;
}

export function surukle3B(s: Sahne3B, a: Surukle3BAyar): () => void {
  const el = s.renderer.domElement;
  const isin = new THREE.Raycaster();
  const fare = new THREE.Vector2();
  const duzlem = new THREE.Plane();
  const fark = new THREE.Vector3(); // tutulan yer ile nokta arasındaki fark (nokta zıplamasın)
  let tutan: number | null = null;

  const isinKur = (e: PointerEvent) => {
    const k = el.getBoundingClientRect();
    fare.set(((e.clientX - k.left) / k.width) * 2 - 1, -((e.clientY - k.top) / k.height) * 2 + 1);
    isin.setFromCamera(fare, s.kamera);
  };

  function duzlemKur() {
    const p = a.konum();
    if (a.mod() === 'yatay') {
      duzlem.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), p);
    } else {
      // Kameraya bakan yatay yön; düzlem bu yöne dik ve z'yi içeriyor
      const bakis = new THREE.Vector3().subVectors(s.kamera.position, p);
      bakis.z = 0;
      if (bakis.lengthSq() < 1e-9) bakis.set(1, 0, 0);
      duzlem.setFromNormalAndCoplanarPoint(bakis.normalize(), p);
    }
  }

  function bas(e: PointerEvent) {
    if (tutan !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    isinKur(e);
    if (!isin.intersectObject(a.tutamak, true).length) return;
    duzlemKur();
    const kes = new THREE.Vector3();
    if (!isin.ray.intersectPlane(duzlem, kes)) return;
    fark.subVectors(a.konum(), kes);
    tutan = e.pointerId;
    el.setPointerCapture(e.pointerId);
    s.kontrol.enabled = false;
    a.durum?.(true);
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  function hareket(e: PointerEvent) {
    if (tutan === null) {
      // İmleç: nokta üstündeyse el
      if (e.pointerType === 'mouse') {
        isinKur(e);
        el.style.cursor = isin.intersectObject(a.tutamak, true).length ? 'grab' : '';
      }
      return;
    }
    if (e.pointerId !== tutan) return;
    isinKur(e);
    const kes = new THREE.Vector3();
    if (!isin.ray.intersectPlane(duzlem, kes)) return;
    a.tasi(kes.add(fark));
    s.iste();
  }
  function birak(e: PointerEvent) {
    if (e.pointerId !== tutan) return;
    tutan = null;
    s.kontrol.enabled = true;
    a.durum?.(false);
  }

  // Yakalama aşamasında dinle: OrbitControls'tan önce davranıp onu susturabilmek için
  el.addEventListener('pointerdown', bas, { capture: true });
  el.addEventListener('pointermove', hareket);
  el.addEventListener('pointerup', birak);
  el.addEventListener('pointercancel', birak);
  return () => {
    el.removeEventListener('pointerdown', bas, { capture: true });
    el.removeEventListener('pointermove', hareket);
    el.removeEventListener('pointerup', birak);
    el.removeEventListener('pointercancel', birak);
  };
}
