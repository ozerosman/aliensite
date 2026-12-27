// Sahnelerin ortak gerçek nesneleri: ışık ve masa, kranklı dinamo ile çeviren el, pil, direnç, tel ve elektron boncukları.
import * as THREE from 'three';
import { MAL, yaziPano } from './cekirdek';

export function isikMasa(sahne: THREE.Scene, renderer: THREE.WebGLRenderer) {
  sahne.add(new THREE.HemisphereLight(0xdfe8ff, 0x20222a, 0.7));
  const gunes = new THREE.DirectionalLight(0xfff1dd, 2.4);
  gunes.position.set(-16, 30, 26); gunes.castShadow = true; gunes.shadow.mapSize.set(2048, 2048);
  Object.assign(gunes.shadow.camera, { left: -34, right: 34, top: 26, bottom: -26, near: 5, far: 100 }); gunes.shadow.bias = -0.0004;
  sahne.add(gunes);
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false;
  const masa = new THREE.Mesh(new THREE.BoxGeometry(90, 1, 56), MAL.ahsap()); masa.position.set(0, -9.6, 4); masa.receiveShadow = true;
  sahne.add(masa);
  return (o: THREE.Object3D) => o.traverse((x) => { const mm = x as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });
}

/** Mıknatıs bobinin içinde dönüyor; krank, uçta el. Terminaller kutunun sağ yüzünde (x = konum + 4,7). */
export function dinamoKur(x: number) {
  const dinamo = new THREE.Group(); dinamo.position.set(x, 0, 0);
  const govdeD = new THREE.Mesh(new THREE.BoxGeometry(9, 12, 7), MAL.plastik(0x39414f)); govdeD.position.set(0, -1.5, -0.8);
  const bobinMal = new THREE.MeshStandardMaterial({ color: 0xb8683a, metalness: 1, roughness: 0.38, emissive: 0xff7a1a, emissiveIntensity: 0 });
  const bobin = new THREE.Mesh(new THREE.TorusGeometry(3.3, 1.05, 18, 44), bobinMal); bobin.position.set(0, 1.5, 2.9);
  const mik = new THREE.Group(); mik.position.set(0, 1.5, 2.9);
  const kz = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 1.5), MAL.plastik(0xc7352f)); kz.position.x = 1.4;
  const mv = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 1.5), MAL.plastik(0x2f5fc7)); mv.position.x = -1.4;
  const yK = yaziPano('K', 1.1, 1.1, '#fff'); yK.position.set(1.4, 0, 0.78);
  const yG = yaziPano('G', 1.1, 1.1, '#fff'); yG.position.set(-1.4, 0, 0.78);
  mik.add(kz, mv, yK, yG);
  const mil = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 5, 16), MAL.gumus()); mil.rotation.x = Math.PI / 2; mil.position.set(0, 1.5, 4.3);
  const krank = new THREE.Group(); krank.position.set(0, 1.5, 6.7);
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.5, 28), MAL.pirinc()); disk.rotation.x = Math.PI / 2;
  const kol = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 0.5), MAL.pirinc()); kol.position.set(1.6, 0, 0.35);
  const sap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.6, 14), MAL.plastik(0xe6e1d4)); sap.rotation.x = Math.PI / 2; sap.position.set(3.4, 0, 1.0);
  krank.add(disk, kol, sap);
  const uc1 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 12), MAL.pirinc()); uc1.position.set(4.7, 3.0, -0.8);
  const uc2 = uc1.clone(); uc2.position.set(4.7, -0.6, -0.8);
  dinamo.add(govdeD, bobin, mik, mil, krank, uc1, uc2);
  // el
  const el = new THREE.Group(); const deriM = MAL.deri();
  const onKol = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 1, 16), deriM);
  const yumruk = new THREE.Mesh(new THREE.SphereGeometry(0.85, 18, 14), deriM);
  const kol2 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1, 12), MAL.plastik(0x3a6ea5));
  el.add(onKol, yumruk, kol2);
  const omuz = new THREE.Vector3(x - 5.5, -10, 12), kolBirim = new THREE.Vector3(0, 1, 0);
  const tut = new THREE.Vector3(), yon = new THREE.Vector3(), yb = new THREE.Vector3(), m4 = new THREE.Matrix4();
  return {
    dinamo, el, uc: [new THREE.Vector3(x + 4.7 + 0.5, 3.0, 0), new THREE.Vector3(x + 4.7 + 0.5, -0.6, 0)],
    guncelle(ang: number, emf: number) {
      mik.rotation.z = ang; krank.rotation.z = ang; bobinMal.emissiveIntensity = Math.abs(emf) * 0.9;
      krank.updateMatrix(); dinamo.updateMatrix();
      tut.set(3.4, 0, 1.0).applyMatrix4(m4.multiplyMatrices(dinamo.matrix, krank.matrix));
      yumruk.position.copy(tut).add(new THREE.Vector3(0, 0, 1.4));
      yon.subVectors(omuz, yumruk.position); const boy = yon.length(); yb.copy(yon).normalize();
      onKol.position.copy(yumruk.position).addScaledVector(yb, boy * 0.21); onKol.scale.set(1, boy * 0.42, 1); onKol.quaternion.setFromUnitVectors(kolBirim, yb);
      kol2.position.copy(yumruk.position).addScaledVector(yb, boy * 0.71); kol2.scale.set(1, boy * 0.58, 1); kol2.quaternion.copy(onKol.quaternion);
    },
  };
}

export function pilKur(x: number, y: number, yazi = '6 V') {
  const pil = new THREE.Group(); pil.position.set(x, y, 0);
  const g = new THREE.Mesh(new THREE.BoxGeometry(5, 6.8, 3.4), MAL.plastik(0x2a2f3a));
  const arti = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), MAL.pirinc()); arti.position.y = 3.6;
  const eksi = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), MAL.gumus()); eksi.position.y = -3.6;
  pil.add(g, arti, eksi);
  const seg: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.62, 0.3), new THREE.MeshStandardMaterial({ color: 0x1d2a20, emissive: 0x39d96b, emissiveIntensity: 0, roughness: 0.4 })); s.position.set(0, -2.6 + i * 0.95, 1.75); seg.push(s); pil.add(s); }
  const t = yaziPano(yazi, 2.4, 0.9, '#cfd6e4'); t.position.set(0, 3.0, 1.72); t.scale.setScalar(0.8); pil.add(t);
  return { pil, seviye(s: number) { seg.forEach((sg, i) => { (sg.material as THREE.MeshStandardMaterial).emissiveIntensity = i < Math.round(s * 6) ? 1.2 : 0; }); } };
}

export function direncKur(x: number, y: number, yazi = '6 Ω') {
  const d = new THREE.Group(); d.position.set(x, y, 0);
  const g = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 4.4, 24), MAL.plastik(0xc9b27e)); g.rotation.z = Math.PI / 2; d.add(g);
  [-1.4, -0.7, 0, 1.7].forEach((bx, i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.26, 24), MAL.plastik([0x2f4fd0, 0x111111, 0xb02a2a, 0xc9a24a][i])); b.rotation.z = Math.PI / 2; b.position.x = bx; d.add(b); });
  const t = yaziPano(yazi, 2.4, 0.9, '#cfd6e4'); t.position.set(0, -1.9, 0.2); d.add(t);
  return d;
}

export function telKur(parent: THREE.Object3D, nok: THREE.Vector3[], renk = 0xc23b3b, r = 0.22) {
  const yol = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i + 1 < nok.length; i++) yol.add(new THREE.LineCurve3(nok[i], nok[i + 1]));
  const mm = new THREE.Mesh(new THREE.TubeGeometry(yol, nok.length * 6, r, 8, false), MAL.tel(renk)); mm.castShadow = true; parent.add(mm);
}

/** Kapalı ya da açık yol boyunca dizili elektron boncukları; konum = başlangıç dizilimi + yük kayması. */
export class Boncuklar {
  mesh: THREE.InstancedMesh; egri = new THREE.CurvePath<THREE.Vector3>(); uz = 0; n: number;
  gizli: [number, number][] = [];
  private dm = new THREE.Object3D();
  constructor(parent: THREE.Object3D, nok: THREE.Vector3[], kapali: boolean, aralik = 3.0, public K = 14) {
    const m = nok.length;
    for (let i = 0; i < (kapali ? m : m - 1); i++) this.egri.add(new THREE.LineCurve3(nok[i], nok[(i + 1) % m]));
    this.uz = this.egri.getLength(); this.n = Math.max(4, Math.round(this.uz / aralik)); this.kapali = kapali;
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshStandardMaterial({ color: 0x7fd8ff, emissive: 0x2a7bd0, emissiveIntensity: 1.0, roughness: 0.3 }), this.n);
    this.mesh.frustumCulled = false; parent.add(this.mesh);
  }
  private kapali: boolean;
  /** yolun s uzaklığı (cm) bir noktaya en yakın yerde */
  sBul(p: THREE.Vector3) { let best = 0, bd = 1e9; for (let s = 0; s <= this.uz; s += 0.1) { const d = this.egri.getPointAt(s / this.uz).distanceToSquared(p); if (d < bd) { bd = d; best = s; } } return best; }
  ciz(Q: number) {
    const aral = this.uz / this.n;
    for (let i = 0; i < this.n; i++) {
      let s = i * aral + Q * this.K;
      s = this.kapali ? ((s % this.uz) + this.uz) % this.uz : Math.min(this.uz, Math.max(0, ((s % this.uz) + this.uz) % this.uz));
      const gz = this.gizli.some(([a, b]) => s > a && s < b);
      this.dm.position.copy(this.egri.getPointAt(Math.min(0.9999, s / this.uz))); this.dm.scale.setScalar(gz ? 0.0001 : 1); this.dm.updateMatrix(); this.mesh.setMatrixAt(i, this.dm.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** İbreli gösterge: kadran kanvastan çiziliyor, ibre gerçek bir çubuk. bant: yeşil işaretli aralık. */
export function ibreKur(x: number, y: number, yazi: string, enb: number, bant?: [number, number]) {
  const g = new THREE.Group(); g.position.set(x, y, 0);
  const kutu = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.6, 2.2), MAL.plastik(0x2c313b)); g.add(kutu);
  const c = document.createElement('canvas'); c.width = 400; c.height = 270; const k = c.getContext('2d')!;
  k.fillStyle = '#e8e4d6'; k.fillRect(0, 0, 400, 270);
  const aci = (v: number) => (-Math.PI * 0.82) + (v / enb) * Math.PI * 0.64 * 1; // -148° .. -33° (yukarı ortalı yay)
  const cx = 200, cy = 250, R = 190;
  const a0 = -Math.PI * 0.84, a1 = -Math.PI * 0.16, ac = (v: number) => a0 + (v / enb) * (a1 - a0);
  if (bant) { k.strokeStyle = '#2fa84f'; k.lineWidth = 14; k.beginPath(); k.arc(cx, cy, R - 20, ac(bant[0]), ac(bant[1])); k.stroke(); }
  k.strokeStyle = '#222'; k.fillStyle = '#222'; k.lineWidth = 3; k.font = '600 26px system-ui, sans-serif'; k.textAlign = 'center';
  const adim = enb / (enb > 100 ? 6 : 8);
  for (let v = 0; v <= enb; v += adim) { const a = ac(v); k.beginPath(); k.moveTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6)); k.lineTo(cx + Math.cos(a) * (R - 34), cy + Math.sin(a) * (R - 34)); k.stroke(); k.fillText(String(Math.round(v)), cx + Math.cos(a) * (R - 62), cy + Math.sin(a) * (R - 62) + 9); }
  k.font = '600 30px system-ui, sans-serif'; k.fillText(yazi, cx, 232);
  void aci;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const yuz = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.78), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); yuz.position.z = 1.12; g.add(yuz);
  const pivot = new THREE.Group(); pivot.position.set(0, -1.77, 1.2);
  const ibre = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.9, 0.05), new THREE.MeshBasicMaterial({ color: 0xb4231c })); ibre.position.y = 1.45; pivot.add(ibre); g.add(pivot);
  const A0 = a0, A1 = a1;
  return { grup: g, koy(v: number) { const a = A0 + (Math.min(Math.max(v, 0), enb) / enb) * (A1 - A0); pivot.rotation.z = -a - Math.PI / 2; } };
}

/** Döner düğme: gösterge çizgisi ile; s = 0..1 */
export function dugmeKur(x: number, y: number, z = 1.3) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const d = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 1.0, 28), MAL.plastik(0x1b1d22)); d.rotation.x = Math.PI / 2; g.add(d);
  const ok = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.12), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 })); ok.position.set(0, 0.55, 0.55); g.add(ok);
  return { grup: g, koy(s: number) { g.rotation.z = (0.5 - s) * Math.PI * 1.5; } };
}

/** İçeriği sonradan yeniden yazılabilen etiket panosu */
export function canliPano(en: number, boy: number, px = 64) {
  const c = document.createElement('canvas'); c.width = Math.round(en * px); c.height = Math.round(boy * px); const g = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(en, boy), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
  return { mesh, canvas: c, g, yenile() { t.needsUpdate = true; } };
}
