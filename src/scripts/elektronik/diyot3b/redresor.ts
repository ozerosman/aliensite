// DOĞRULTUCU 3B SAHNESİ: el krankı → dinamo → (anahtar | 1N4007) → pil. Aynı sahnenin durakları: Görev, Parça devralıyor, İçine in, Boz.
import * as THREE from 'three';
import { GOREV, BOZ, PARCALAR, dalga, anahtarAkimi, diyotAkimi } from '../diyot-fizik';
import { ayrilirkenYap } from '../../sayfa';
import { MAL, motorKur, eksenelDiyot, yaziPano, kis, tr, RAD } from './cekirdek';
import { Ortak, type Durak } from './ortak';

const P = PARCALAR.redresor;
const BOZ_R = BOZ.redresor;

export function redresorKur(kok: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const m = motorKur(kok);
  const { sahne, kamera, renderer } = m;

  // ---------------------------------------------------------------- ışık, masa
  sahne.add(new THREE.HemisphereLight(0xdfe8ff, 0x20222a, 0.7));
  const gunes = new THREE.DirectionalLight(0xfff1dd, 2.4);
  gunes.position.set(-16, 30, 26);
  gunes.castShadow = true;
  gunes.shadow.mapSize.set(2048, 2048);
  Object.assign(gunes.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 5, far: 90 });
  gunes.shadow.bias = -0.0004;
  sahne.add(gunes);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const masa = new THREE.Mesh(new THREE.BoxGeometry(80, 1, 50), MAL.ahsap());
  masa.position.set(0, -9.6, 4); masa.receiveShadow = true;
  sahne.add(masa);
  const govdeKume = new THREE.Group(); // diyot dışındaki her şey: yakınlaşırken küçülmez, yalnız uzaklaşır
  sahne.add(govdeKume);
  const golgele = (o: THREE.Object3D) => o.traverse((x) => { const mm = x as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });

  // ---------------------------------------------------------------- dinamo (mıknatıs bobinin içinde döner)
  const dinamo = new THREE.Group(); dinamo.position.set(-14.5, 0, 0);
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
  govdeKume.add(dinamo);

  // ---------------------------------------------------------------- el (otomatik çeviriyor)
  const el = new THREE.Group();
  const deriM = MAL.deri();
  const onKol = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 1, 16), deriM);
  const yumruk = new THREE.Mesh(new THREE.SphereGeometry(0.85, 18, 14), deriM);
  const kol2 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1, 12), MAL.plastik(0x3a6ea5));
  el.add(onKol, yumruk, kol2);
  govdeKume.add(el);
  const omuz = new THREE.Vector3(-20, -10, 12);
  const kolBirim = new THREE.Vector3(0, 1, 0);

  // ---------------------------------------------------------------- pil
  const pil = new THREE.Group(); pil.position.set(10, 0, 0);
  const pilG = new THREE.Mesh(new THREE.BoxGeometry(5, 6.8, 3.4), MAL.plastik(0x2a2f3a));
  const pilArti = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), MAL.pirinc()); pilArti.position.y = 3.6;
  const pilEksi = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), MAL.gumus()); pilEksi.position.y = -3.6;
  pil.add(pilG, pilArti, pilEksi);
  const seg: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.62, 0.3), new THREE.MeshStandardMaterial({ color: 0x1d2a20, emissive: 0x39d96b, emissiveIntensity: 0, roughness: 0.4 })); s.position.set(0, -2.6 + i * 0.95, 1.75); seg.push(s); pil.add(s); }
  const pilYazi = yaziPano('6 V', 2.4, 0.9, '#cfd6e4'); pilYazi.position.set(0, 3.0 - 0.0, 1.72); pilYazi.scale.setScalar(0.8); pil.add(pilYazi);
  govdeKume.add(pil);

  // ---------------------------------------------------------------- yük direnci (6 Ω)
  const direnc = new THREE.Group(); direnc.position.set(2.5, -6.5, 0);
  const dG = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 4.4, 24), MAL.plastik(0xc9b27e)); dG.rotation.z = Math.PI / 2;
  direnc.add(dG);
  [-1.4, -0.7, 0, 1.7].forEach((x, i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.26, 24), MAL.plastik([0x2f4fd0, 0x111111, 0xb02a2a, 0xc9a24a][i])); b.rotation.z = Math.PI / 2; b.position.x = x; direnc.add(b); });
  const dYazi = yaziPano('6 Ω', 2.4, 0.9, '#cfd6e4'); dYazi.position.set(0, -1.9, 0.2); direnc.add(dYazi);
  govdeKume.add(direnc);

  // ---------------------------------------------------------------- anahtar (açılıp kapanan kol) ve diyot yuvası
  const AX0 = -6, AX1 = 0, AY = 6.5; // üst telde iki kontak
  const anahtar = new THREE.Group(); anahtar.position.set((AX0 + AX1) / 2, AY, 0);
  const taban = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.7, 3.4), MAL.plastik(0x4a2f22)); taban.position.y = -0.7;
  const k0 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.0, 14), MAL.pirinc()); k0.position.set(AX0 - (AX0 + AX1) / 2, 0.2, 0);
  const k1 = k0.clone(); k1.position.x = AX1 - (AX0 + AX1) / 2;
  const kolAx = new THREE.Group(); kolAx.position.copy(k0.position).add(new THREE.Vector3(0, 0.55, 0));
  const kolB = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 0.8), MAL.pirinc()); kolB.position.x = 2.8;
  const tutKop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), MAL.plastik(0xd6542f)); tutKop.position.set(5.5, 0.7, 0);
  const tutSap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 0.4), MAL.plastik(0xd6542f)); tutSap.position.set(5.5, 0.35, 0);
  const vurgu = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 1.8), new THREE.MeshBasicMaterial({ visible: false }));
  vurgu.position.set(3.2, 0.2, 0);
  kolAx.add(kolB, tutKop, tutSap, vurgu);
  anahtar.add(taban, k0, k1, kolAx);
  const bas = yaziPano('bas ve tut', 4.2, 0.8, '#ffd9a8'); bas.position.set(0, -1.9, 0.6); anahtar.add(bas);
  govdeKume.add(anahtar);

  // ---------------------------------------------------------------- diyot (1N4007 kılıfı, gerçek ölçülerde; sahneye sığsın diye yalnız görev katlarında büyütülür)
  const diyot = eksenelDiyot(undefined, 0.065, 0.6);
  const dGrup = new THREE.Group(); dGrup.add(diyot.grup);
  dGrup.position.set((AX0 + AX1) / 2, AY, 0);
  sahne.add(dGrup);
  golgele(dGrup);
  const dGorev = 5.0; // diyot, görev katında bu kadar büyütülür (tel boyuna sığar); yaklaştıkça 1'e iner
  const dYaziAdi = yaziPano('1N4007', 4.6, 1.1, '#ffd9a8'); dYaziAdi.position.set(0, 2.5, 0.4);
  dGrup.add(dYaziAdi); dGrup.scale.setScalar(dGorev);

  // ---------------------------------------------------------------- teller + elektron boncukları
  const nok = [
    [-10.5, 1.5], [-10.5, AY], [AX0 - 0.0, AY], [AX1, AY], [10, AY], [10, 3.5],
    [10, -3.5], [10, -6.5], [4.7, -6.5], [0.3, -6.5], [-10.5, -6.5], [-10.5, -1.5],
  ].map(([x, y]) => new THREE.Vector3(x + (x === -10.5 ? 4 : 0) - (x === -10.5 ? 4 : 0), y, 0));
  // dinamo uçları kutunun sağ yüzünde: x = -14.5 + 4.7 = -9.8
  nok[0].x = nok[1].x = nok[10].x = nok[11].x = -9.8;
  const telMal = MAL.tel(0xc23b3b), telMalB = MAL.tel(0x3b6fc2);
  const tel = (a: THREE.Vector3[], mal: THREE.Material) => {
    const yol = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i + 1 < a.length; i++) yol.add(new THREE.LineCurve3(a[i], a[i + 1]));
    const g = new THREE.TubeGeometry(yol, a.length * 6, 0.22, 8, false);
    const mm = new THREE.Mesh(g, mal); mm.castShadow = true; govdeKume.add(mm);
  };
  tel([nok[1], nok[2]], telMal); tel([nok[3], nok[4], nok[5]], telMal);
  tel([nok[6], nok[7], nok[8]], telMalB); tel([nok[9], nok[10], nok[11]], telMalB);
  tel([new THREE.Vector3(-9.8, 1.5, 0), nok[1]], telMal);
  // yol (boncuk hareketi için kapalı döngü): dinamo → üst tel → pil → alt tel → dinamo
  const donguNok = [nok[0], nok[1], nok[2], nok[3], nok[4], nok[5], nok[6], nok[7], nok[8], nok[9], nok[10], nok[11]];
  const egri = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < donguNok.length; i++) egri.add(new THREE.LineCurve3(donguNok[i], donguNok[(i + 1) % donguNok.length]));
  const UZ = egri.getLength();
  const sUzak = (v: THREE.Vector3) => { let s = 0; for (let i = 0; i < donguNok.length; i++) { const a = donguNok[i], b = donguNok[(i + 1) % donguNok.length]; const l = a.distanceTo(b); if (Math.abs(v.x - a.x) < 1e-6 && v.y >= Math.min(a.y, b.y) - 1e-6 && v.y <= Math.max(a.y, b.y) + 1e-6 && a.x === b.x) return s + Math.abs(v.y - a.y); if (Math.abs(v.y - a.y) < 1e-6 && a.y === b.y && v.x >= Math.min(a.x, b.x) - 1e-6 && v.x <= Math.max(a.x, b.x) + 1e-6) return s + Math.abs(v.x - a.x); s += l; } return 0; };
  const sAx0 = sUzak(new THREE.Vector3(AX0, AY, 0)), sAx1 = sUzak(new THREE.Vector3(AX1, AY, 0));
  const sPil0 = sUzak(new THREE.Vector3(10, 3.5, 0)), sPil1 = sUzak(new THREE.Vector3(10, -3.5, 0));
  const sDin0 = sUzak(new THREE.Vector3(-9.8, -1.5, 0)); // dinamo içinden geçiş: son parçadan başa
  const NB = 44, BAS = UZ / NB;
  const bon = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshStandardMaterial({ color: 0x7fd8ff, emissive: 0x2a7bd0, emissiveIntensity: 1.0, roughness: 0.3 }), NB);
  bon.frustumCulled = false;
  govdeKume.add(bon);
  const dm = new THREE.Object3D();
  const bonCiz = (Q: number) => {
    const K = 14; // cm / C: yük kaymasını gözle görülür kılan ölçek
    for (let i = 0; i < NB; i++) {
      let s = (((i * BAS + Q * K) % UZ) + UZ) % UZ;
      const gizli = (s > sAx0 + 0.3 && s < sAx1 - 0.3) || (s > sPil0 + 0.4 && s < sPil1 - 0.4) || s > sDin0 + 0.4 || (s < 1.2 && false);
      const pt = egri.getPointAt(s / UZ);
      dm.position.copy(pt); dm.scale.setScalar(gizli ? 0.0001 : 1); dm.updateMatrix(); bon.setMatrixAt(i, dm.matrix);
    }
    bon.instanceMatrix.needsUpdate = true;
  };

  // ---------------------------------------------------------------- durum
  const AYAR_GENEL = { hedef: new THREE.Vector3(0, 0.6, 0), mesafe: 55 };
  const kosu = { akti: false, t: 0, ben: 0, ideal: 0, diyot: 0, bitis: false };
  let sonuc: { ben: number; ideal: number; diyot: number } | null = null;
  let gorevSon: { ben: number; ideal: number; diyot: number } | null = null;
  let basili = false, anahtarA = 1, diyotTakili = false;
  let Qc = 0, Qpil = 0, tSahne = 0, ang = 0;

  const oge = {
    baslik: q('[data-baslik]'), gorev: q('[data-gorev]'), olcu: q('[data-olcu]'), kose: q<HTMLCanvasElement>('[data-kose]'),
    pills: Array.from(kok.querySelectorAll<HTMLButtonElement>('[data-durak]')), kont: Array.from(kok.querySelectorAll<HTMLElement>('[data-kont]')),
    basla: q<HTMLButtonElement>('[data-basla]'), tut: q<HTMLButtonElement>('[data-tut]'), devral: q<HTMLButtonElement>('[data-devral]'), tekrar: q<HTMLButtonElement>('[data-tekrar]'), in: q<HTMLButtonElement>('[data-in]'),
  };
  const kcv = oge.kose.getContext('2d')!;
  const o = new Ortak({
    kok, m, P, boz: BOZ_R, diyot, dGrup, dGorev, genel: AYAR_GENEL, gerilim: [-6, 1, 0],
    kilit: (n): boolean => (n === 2 && !o.gorevBitti) || (n >= 3 && !o.devralBitti),
    yazDis: () => yaz(),
    durakDegisti: (n) => {
      if (n <= 2) { diyotTakili = n === 2; sonuc = null; kosuSifirla(); }
      if (n >= 3) diyotTakili = true;
    },
  });
  const durak = () => o.durak;

  function kosuSifirla() { kosu.akti = false; kosu.t = 0; kosu.ben = kosu.ideal = kosu.diyot = 0; kosu.bitis = false; Qc = 0; Qpil = 0; tSahne = 0; }
  function kosuBaslat() { kosuSifirla(); kosu.akti = true; sonuc = null; yaz(); }
  function bitir() {
    kosu.akti = false; kosu.bitis = true;
    sonuc = { ben: kosu.ben, ideal: kosu.ideal, diyot: kosu.diyot };
    if (diyotTakili) o.devralBitti = true; else { o.gorevBitti = true; gorevSon = sonuc; }
    yaz();
  }
  const kapali = () => !diyotTakili && anahtarA < 0.15;
  const iAkim = (t: number) => { const v = dalga(t); return diyotTakili ? diyotAkimi(v, P) : kapali() ? anahtarAkimi(v) : 0; };

  function yaz() {
    const d = durak();
    kok.dataset.durak = String(d);
    oge.pills.forEach((b, i) => { const n = i + 1; b.setAttribute('aria-current', String(n === d)); b.classList.toggle('bitti', (n === 1 && o.gorevBitti) || (n === 2 && o.devralBitti) || (n === 3 && o.devralBitti && o.u > 0.99)); b.disabled = o.c.kilit(n as Durak); });
    oge.kont.forEach((k) => (k.hidden = k.dataset.kont !== String(d)));
    if (d >= 3) return;
    if (d === 1) {
      oge.baslik.textContent = 'Pili şarj et';
      oge.gorev.textContent = "Krankı bir el çeviriyor, dinamodan gelen gerilim ileri geri gidip geliyor. Anahtarı yalnızca dalga pilin 6 V'unun üstündeyken kapalı tut.";
      oge.olcu.textContent = kosu.akti ? `Süre ${tr(kosu.t, 1)} / ${GOREV.sure} s · pile giden yük ${tr(kosu.ben, 2)} C` : sonuc ? `Senin pile verdiğin yük: ${tr(sonuc.ben, 2)} C · ideal: ${tr(sonuc.ideal, 2)} C` : "Başlat'a bas, sonra anahtarı fareyle ya da Boşluk tuşuyla basılı tut.";
      oge.basla.hidden = kosu.akti; oge.basla.textContent = sonuc ? 'Yeniden dene' : 'Başlat';
      oge.devral.hidden = !o.gorevBitti || kosu.akti;
    } else {
      oge.baslik.textContent = 'Diyot devralıyor';
      oge.gorev.textContent = 'Anahtarın yerine 1N4007 geçti: kimse kararı vermiyor, yine de akım yalnız pilin tarafına doğru gidiyor.';
      oge.olcu.textContent = kosu.akti ? `Süre ${tr(kosu.t, 1)} / ${GOREV.sure} s · pile giden yük ${tr(kosu.diyot, 2)} C` : sonuc && diyotTakili ? `Sen ${tr(gorevSon?.ben ?? 0, 2)} C · ideal ${tr(sonuc.ideal, 2)} C · diyot ${tr(sonuc.diyot, 2)} C` : "Çevir'e bas.";
      oge.tekrar.hidden = kosu.akti; oge.tekrar.textContent = sonuc && diyotTakili ? 'Yeniden çevir' : 'Çevir';
      oge.in.hidden = !(o.devralBitti && !kosu.akti);
    }
  }

  // ---------------------------------------------------------------- girdi
  const basBirak = (a: boolean) => { basili = a; m.iste(); };
  oge.pills.forEach((b, i) => b.addEventListener('click', () => o.git((i + 1) as Durak)));
  oge.basla.addEventListener('click', () => { diyotTakili = false; kosuBaslat(); q('[data-tamkap]').focus({ preventScroll: true }); });
  oge.devral.addEventListener('click', () => o.git(2));
  oge.tekrar.addEventListener('click', () => { diyotTakili = true; kosuBaslat(); });
  oge.in.addEventListener('click', () => { o.git(3); o.otoIn(); });
  const tutOlay = (a: boolean) => (e: Event) => { e.preventDefault(); basBirak(a); };
  oge.tut.addEventListener('pointerdown', tutOlay(true)); oge.tut.addEventListener('pointerup', tutOlay(false)); oge.tut.addEventListener('pointerleave', tutOlay(false));
  const rc = new THREE.Raycaster();
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (durak() !== 1) return;
    const r = renderer.domElement.getBoundingClientRect();
    rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), kamera);
    if (rc.intersectObject(vurgu, false).length || rc.intersectObject(tutKop, false).length) { basBirak(true); o.orbit.enabled = false; }
  });
  const birak = () => { if (basili) { basBirak(false); o.orbit.enabled = durak() <= 2 || durak() === 4; } };
  window.addEventListener('pointerup', birak);
  const tus = (a: boolean) => (e: KeyboardEvent) => { if ((e.key === ' ' || e.key === 'Enter') && kok.contains(document.activeElement) && durak() === 1 && !(document.activeElement instanceof HTMLButtonElement) && !(document.activeElement instanceof HTMLInputElement)) { e.preventDefault(); basBirak(a); } };
  const kd = tus(true), ku = tus(false);
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  q('[data-tamkap]').tabIndex = 0;
  ayrilirkenYap(() => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('pointerup', birak); o.orbit.dispose(); });

  // ---------------------------------------------------------------- bir kare
  let sonCizim = 0;
  const hedefAnahtar = () => (basili && durak() === 1 && kosu.akti ? 0 : 1);
  function kareFn(dt: number): boolean {
    let degisti = false;
    const ah = diyotTakili ? 1 : hedefAnahtar();
    if (Math.abs(anahtarA - ah) > 1e-3) { anahtarA += Math.sign(ah - anahtarA) * Math.min(Math.abs(ah - anahtarA), dt * 8); degisti = true; }
    kolAx.rotation.z = anahtarA * 38 * RAD;
    anahtar.visible = !diyotTakili && durak() <= 2;
    dGrup.visible = diyotTakili;
    bas.visible = durak() === 1 && !kosu.akti;
    if (kosu.akti) {
      const sub = 4, h = dt / sub;
      for (let k = 0; k < sub; k++) {
        const t = kosu.t + h * k, v = dalga(t), i = iAkim(t);
        if (diyotTakili) kosu.diyot += diyotAkimi(v, P) * h; else if (kapali()) kosu.ben += anahtarAkimi(v) * h;
        kosu.ideal += Math.max(0, anahtarAkimi(v)) * h;
        Qc += i * h; Qpil += i * h;
      }
      kosu.t += dt; tSahne = kosu.t; degisti = true;
      if (kosu.t >= GOREV.sure) bitir();
      yaz();
    }
    ang = (2 * Math.PI * tSahne) / GOREV.periyot;
    mik.rotation.z = ang; krank.rotation.z = ang;
    bobinMal.emissiveIntensity = kosu.akti ? Math.abs(dalga(tSahne) / GOREV.tepeV) * 0.9 : 0;
    krank.updateMatrix(); dinamo.updateMatrix();
    const tut = new THREE.Vector3(3.4, 0, 1.0).applyMatrix4(new THREE.Matrix4().multiplyMatrices(dinamo.matrix, krank.matrix));
    yumruk.position.copy(tut).add(new THREE.Vector3(0, 0, 1.4));
    const yon = new THREE.Vector3().subVectors(omuz, yumruk.position), boy = yon.length(), yb = yon.clone().normalize();
    onKol.position.copy(yumruk.position).addScaledVector(yb, boy * 0.21); onKol.scale.set(1, boy * 0.42, 1); onKol.quaternion.setFromUnitVectors(kolBirim, yb);
    kol2.position.copy(yumruk.position).addScaledVector(yb, boy * 0.71); kol2.scale.set(1, boy * 0.58, 1); kol2.quaternion.copy(onKol.quaternion);
    const seviye = kis(0.5 + Qpil / 3.2, 0, 1);
    seg.forEach((sg, i) => { (sg.material as THREE.MeshStandardMaterial).emissiveIntensity = i < Math.round(seviye * 6) ? 1.2 : 0; });
    bonCiz(Qc);
    if (durak() >= 3) { if (o.adim(dt)) degisti = true; }
    sonCizim += dt;
    if (sonCizim > 0.04 || kosu.akti) { sonCizim = 0; if (!o.koseCiz()) koseCiz(); }
    return degisti;
  }
  m.kare = kareFn;

  function koseCiz() {
    oge.kose.style.visibility = 'visible';
    const w = oge.kose.width, h = oge.kose.height, g = kcv;
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(10,13,20,0.78)'; g.fillRect(0, 0, w, h);
    const x0 = 36, y0 = 20, gw = w - x0 - 10, gh = h - y0 - 20, cy = y0 + gh / 2, T = GOREV.sure;
    g.fillStyle = '#aab2c3'; g.font = '11px system-ui, sans-serif'; g.fillText('Dinamo gerilimi (V)', x0, 13);
    g.strokeStyle = '#3b4252'; g.lineWidth = 1; g.strokeRect(x0, y0, gw, gh);
    const vy = (v: number) => cy - (v / 14) * (gh / 2);
    g.strokeStyle = '#6f7a90'; g.beginPath(); g.moveTo(x0, vy(GOREV.pilV)); g.lineTo(x0 + gw, vy(GOREV.pilV)); g.stroke();
    g.fillStyle = '#6f7a90'; g.fillText('pil 6 V', x0 + gw - 40, vy(6) - 3);
    g.strokeStyle = '#35507a'; g.lineWidth = 1.5; g.beginPath();
    for (let k = 0; k <= 160; k++) { const t = (k / 160) * T, x = x0 + (t / T) * gw; k ? g.lineTo(x, vy(dalga(t))) : g.moveTo(x, vy(dalga(t))); }
    g.stroke();
    if (kosu.t > 0) {
      const te = Math.min(kosu.t, T);
      g.strokeStyle = '#ffb454'; g.lineWidth = 2; g.beginPath();
      for (let k = 0; k <= 160; k++) { const t = (k / 160) * te, x = x0 + (t / T) * gw; k ? g.lineTo(x, vy(dalga(t))) : g.moveTo(x, vy(dalga(t))); }
      g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x0 + (te / T) * gw, vy(dalga(te)), 3.5, 0, 6.3); g.fill();
    }
    g.fillStyle = '#aab2c3'; g.fillText('0', 22, cy + 4); g.fillText('+12', 8, vy(12) + 4); g.fillText('−12', 8, vy(-12) + 4);
  }

  // ---------------------------------------------------------------- ilk durum
  golgele(govdeKume); golgele(dGrup);
  renderer.shadowMap.needsUpdate = true;
  yaz(); koseCiz();
  m.iste();

  // test kancası: zamanı çizmeden ilerlet / durağı seç (betikli denetim için)
  (kok as unknown as { __ds: unknown }).__ds = {
    atla(sn: number) { const dt = 1 / 30; for (let t = 0; t < sn; t += dt) kareFn(dt); m.iste(); },
    durak(n: Durak) { if (n >= 2) o.gorevBitti = true; if (n >= 3) o.devralBitti = true; o.git(n, true); },
    basili(a: boolean) { basili = a; },
    kosu: () => ({ ...kosu, Qpil, sonuc }),
    u(x: number) { o.uAyarla(x); kareFn(0.0001); m.iste(); },
    v(x: number) { o.vAyarla(x); },
    boz(x: number) { o.bozAyarla(x); },
    cizim: () => { renderer.render(sahne, kamera); },
    durum: () => ({ durak: o.durak, u: o.u, tj: o.tj, kirik: o.bozKirik }),
  };
  return m;
}
