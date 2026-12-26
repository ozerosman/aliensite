// ROKET 3B SAHNESİ: yalnızca çizim. Fizik ve durum Simulasyon'dan gelir; burada her görsel bir fiziksel büyüklüğe bağlıdır:
//  · alev yalnız itki yönünde ve gerçek itkiyle orantılı uzar (itki yoksa yok),
//  · yakıt sütunu tankta kalan kütleyle kısalır (kütle merkezi de onunla kayar),
//  · rüzgâr, rokete göre değil yere göre paralel oklarla gösterilir (uzunluk = rüzgâr hızı, yükseklikle artar),
//  · yükseklik merdiveni yere sabittir: düşüş hızı, işaretlerin geçişinden okunur,
//  · kırmızı-mor levha "kurtarılamaz bölge" sınırıdır: roket bunun altındaysa tam itki bile yetmez.
import { sahneKur, THREE, etiket, izgara, daire } from '../sahne3b';
import { sozlukRengi } from '../gorsel/renkler';
import type { AracTanimi } from './tanim.ts';
import { kutleOzellik } from './fizik.ts';
import type { Simulasyon } from './sim.ts';
import { ruzgarKur } from './ruzgar.ts';

export interface SahneDurum {
  /** Kurtarılamaz bölge sınırının yüksekliği (m); NaN ise çizilmez. */
  bolgeH: number;
  /** Hayalet (öteki uçuşun) konumu: kütle merkezi x, z ve eğim; yoksa null. */
  hayalet: { x: number; z: number; th: number } | null;
  takip: boolean;
  /** Pilot gaz kolu ve gimbal komutu (sahnede küçük gösterge). */
  rotaIzi?: { x: number[]; z: number[] };
}

export interface RoketSahnesi {
  guncelle(sim: Simulasyon, d: SahneDurum): void;
  boyutla(): void;
  yokEt(): void;
  S: ReturnType<typeof sahneKur>;
}

export function roketSahnesi(kap: HTMLElement, a: AracTanimi): RoketSahnesi {
  const S = sahneKur(kap, { kamera: { konum: [-12, -22, 8], hedef: [0, 0, 4] }, yakinlik: [4, 120], dondur: false });
  S.kamera.far = 2000;
  S.kamera.updateProjectionMatrix();
  const G = new THREE.Group();
  S.sahne.add(G);
  const geo: THREE.BufferGeometry[] = [];
  const mat: THREE.Material[] = [];
  const yeniG = <T extends THREE.BufferGeometry>(g: T) => (geo.push(g), g);
  const yeniM = <T extends THREE.Material>(m: T) => (mat.push(m), m);
  const cSonuc = sozlukRengi('sonuc'), cKisit = sozlukRengi('kisit'), cAki = sozlukRengi('aki'), cX = sozlukRengi('x'), cZ = sozlukRengi('z');

  // ---------- zemin: 5 m'lik ızgara, iniş pisti (10 m çaplı) ----------
  const zemin = izgara(400, 5);
  G.add(zemin);
  const pist = daire([0, 0, 0.01], [0, 0, 1], 5, cSonuc, { opaklik: 0.8 });
  G.add(pist);
  const pist2 = daire([0, 0, 0.01], [0, 0, 1], 1, cSonuc, { opaklik: 0.5 });
  G.add(pist2);

  // ---------- yükseklik merdiveni (yere sabit): her 10 m'de bir işaret ----------
  const merdiven = new THREE.Group();
  G.add(merdiven);
  const mx = -6;
  const direk = new THREE.Line(yeniG(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(mx, 0, 0), new THREE.Vector3(mx, 0, 400)])), yeniM(new THREE.LineBasicMaterial({ color: cZ, transparent: true, opacity: 0.5 })));
  merdiven.add(direk);
  const isaretG = yeniG(new THREE.BoxGeometry(0.9, 0.06, 0.06));
  const isaretM = yeniM(new THREE.MeshBasicMaterial({ color: cZ }));
  for (let h = 0; h <= 400; h += 10) {
    const m = new THREE.Mesh(isaretG, isaretM);
    m.position.set(mx, 0, h);
    m.scale.x = h % 50 === 0 ? 2.2 : 1;
    merdiven.add(m);
  }
  for (let h = 0; h <= 200; h += 10) {
    const e = etiket(`${h} m`, [mx - 1.6, 0, h], { duz: true, renk: cZ, boyut: 0.9 });
    merdiven.add(e);
  }

  // ---------- roket ----------
  const R = new THREE.Group(); // kütle merkezinde, yerel z = gövde ekseni (burun +z)
  G.add(R);
  const g = a.govde;
  const govdeG = new THREE.Group();
  R.add(govdeG);
  const govdeM = yeniM(new THREE.MeshStandardMaterial({ color: S.renk.metin, metalness: 0.5, roughness: 0.4 }));
  const silG = yeniG(new THREE.CylinderGeometry(g.cap / 2, g.cap / 2, 1, 28, 1, true));
  silG.rotateX(Math.PI / 2); // eksen z
  const govde = new THREE.Mesh(silG, govdeM);
  govde.scale.z = g.boy - 0.3;
  govde.position.z = (g.boy - 0.3) / 2;
  govdeG.add(govde);
  const burunG = yeniG(new THREE.ConeGeometry(g.cap / 2, 0.3, 28));
  burunG.rotateX(Math.PI / 2);
  const burun = new THREE.Mesh(burunG, govdeM);
  burun.position.z = g.boy - 0.15;
  govdeG.add(burun);
  // yakıt sütunu (tank içi): kalan kütleyle kısalır
  const yakitG = yeniG(new THREE.CylinderGeometry(g.cap / 2 - 0.012, g.cap / 2 - 0.012, 1, 24));
  yakitG.rotateX(Math.PI / 2);
  const yakit = new THREE.Mesh(yakitG, yeniM(new THREE.MeshBasicMaterial({ color: cSonuc, transparent: true, opacity: 0.85 })));
  govdeG.add(yakit);
  // tank sınırı
  const tankKenar = new THREE.LineSegments(yeniG(new THREE.EdgesGeometry(new THREE.BoxGeometry(g.cap + 0.01, g.cap + 0.01, a.yakit.tankBoy))), yeniM(new THREE.LineBasicMaterial({ color: cSonuc, transparent: true, opacity: 0.55 })));
  tankKenar.position.z = a.yakit.tankBas + a.yakit.tankBoy / 2;
  govdeG.add(tankKenar);
  // ayaklar: kuyruktan dışarı açılan dört çubuk (düzlemde görünenler x yönünde)
  const ayakM = yeniM(new THREE.LineBasicMaterial({ color: S.renk.metin }));
  for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const gg = yeniG(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sx * g.cap * 0.4, sy * g.cap * 0.4, 0.35), new THREE.Vector3(sx * g.bacakAciklik, sy * g.bacakAciklik, -g.bacakBoy)]));
    govdeG.add(new THREE.Line(gg, ayakM));
  }
  // motor ve gimbal: nozul yerel eksende δ kadar döner; alev nozulun içinde
  const nozul = new THREE.Group();
  govdeG.add(nozul);
  const nozG = yeniG(new THREE.CylinderGeometry(0.05, 0.026, 0.14, 20, 1, true));
  nozG.rotateX(Math.PI / 2);
  const noz = new THREE.Mesh(nozG, yeniM(new THREE.MeshStandardMaterial({ color: S.renk.soluk, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide })));
  noz.position.z = -0.07;
  nozul.add(noz);
  const alevG = yeniG(new THREE.ConeGeometry(0.045, 1, 20));
  alevG.rotateX(-Math.PI / 2); // tepe +z? ConeGeometry tepesi +y; -π/2 ile tepe −z yönüne bakar
  alevG.translate(0, 0, -0.5); // taban nozulda, tepe −z yönünde uzar
  const alev = new THREE.Mesh(alevG, yeniM(new THREE.MeshBasicMaterial({ color: cSonuc, transparent: true, opacity: 0.8, depthWrite: false })));
  alev.position.z = -0.14;
  nozul.add(alev);
  // itki yönü oku (yalnız itki varken): alevin zıttı
  // kütle merkezi işareti
  const kmM = new THREE.Mesh(yeniG(new THREE.SphereGeometry(0.035, 12, 8)), yeniM(new THREE.MeshBasicMaterial({ color: cX })));
  R.add(kmM);

  // hayalet (öteki uçuş)
  const hayalet = new THREE.Group();
  const hGov = new THREE.Mesh(yeniG(new THREE.CylinderGeometry(g.cap / 2, g.cap / 2, g.boy, 16).rotateX(Math.PI / 2)), yeniM(new THREE.MeshBasicMaterial({ color: sozlukRengi('secili'), transparent: true, opacity: 0.28, depthWrite: false })));
  hGov.position.z = g.boy / 2 - 0.8;
  hayalet.add(hGov);
  hayalet.visible = false;
  G.add(hayalet);

  // ---------- rüzgâr okları (yere göre; uzunluk = yerel rüzgâr hızı) ----------
  const NO = 5;
  const okGrup = new THREE.Group();
  G.add(okGrup);
  const sapG = yeniG(new THREE.CylinderGeometry(0.03, 0.03, 1, 8).rotateZ(Math.PI / 2).translate(0.5, 0, 0));
  const ucG = yeniG(new THREE.ConeGeometry(0.1, 0.3, 12).rotateZ(-Math.PI / 2));
  const okM = yeniM(new THREE.MeshBasicMaterial({ color: cAki, transparent: true, opacity: 0.7 }));
  const oklar: { sap: THREE.Mesh; uc: THREE.Mesh }[] = [];
  for (let i = 0; i < NO; i++) {
    const sap = new THREE.Mesh(sapG, okM), uc = new THREE.Mesh(ucG, okM);
    okGrup.add(sap, uc);
    oklar.push({ sap, uc });
  }

  // ---------- kurtarılamaz bölge levhası ----------
  const bolge = new THREE.Mesh(yeniG(new THREE.CircleGeometry(14, 48)), yeniM(new THREE.MeshBasicMaterial({ color: cKisit, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })));
  const bolgeHalka = daire([0, 0, 0], [0, 0, 1], 14, cKisit, { opaklik: 0.9 });
  const bolgeG = new THREE.Group();
  bolgeG.add(bolge, bolgeHalka);
  bolgeG.visible = false;
  G.add(bolgeG);

  // ---------- uçuş izi ----------
  const IZ_N = 2000;
  const izPos = new Float32Array(IZ_N * 3);
  const izGeo = yeniG(new THREE.BufferGeometry());
  izGeo.setAttribute('position', new THREE.BufferAttribute(izPos, 3));
  izGeo.setDrawRange(0, 0);
  const izCizgi = new THREE.Line(izGeo, yeniM(new THREE.LineBasicMaterial({ color: cX, transparent: true, opacity: 0.55 })));
  izCizgi.frustumCulled = false;
  G.add(izCizgi);

  let ruzgarFn: ((z: number, t: number) => number) | null = null;
  let ruzgarSen = '';

  function guncelle(sim: Simulasyon, d: SahneDurum) {
    const s = sim.u.s;
    const km = kutleOzellik(a, s.mp);
    R.position.set(s.x, 0, s.z);
    R.rotation.y = s.th;
    govdeG.position.z = -km.cm;
    // yakıt sütunu: tankın dibinde, kalan oranla
    const oran = a.yakit.kutle > 0 ? s.mp / a.yakit.kutle : 0;
    const L = a.yakit.tankBoy * oran;
    yakit.visible = L > 1e-4;
    yakit.scale.z = Math.max(L, 1e-4);
    yakit.position.z = a.yakit.tankBas + L / 2;
    // motor: nozul δ kadar döner; alev gerçek itkiyle orantılı uzar
    nozul.position.z = a.motor.konum;
    nozul.rotation.y = s.dl;
    const itki = s.mp > 0 ? Math.max(s.Ta, 0) : 0;
    alev.visible = itki > 0.5;
    alev.scale.set(0.6 + 0.4 * (itki / a.motor.itkiMaks), 0.6 + 0.4 * (itki / a.motor.itkiMaks), 0.15 + 1.6 * (itki / a.motor.itkiMaks));

    // rüzgâr okları: roketin çevresinde, yere sabit yüksekliklerde
    const sen = sim.sen;
    const anahtar = `${sen.id}|${sen.tohum}`;
    if (!ruzgarFn || anahtar !== ruzgarSen) {
      ruzgarFn = ruzgarKur(sen.ruzgarOrt, sen.ruzgarHamle, sen.ruzgarYon, sen.tohum);
      ruzgarSen = anahtar;
    }
    const adim = s.z > 60 ? 6 : 2;
    const z0 = Math.round(s.z / adim) * adim;
    for (let i = 0; i < NO; i++) {
      const zk = Math.max(z0 + (i - 2) * adim, 0.3);
      const w = ruzgarFn(zk, s.t);
      const uz = Math.max(Math.abs(w) * 0.4, 0.001);
      const yon = Math.sign(w) || 1;
      const { sap, uc } = oklar[i];
      const xk = s.x + 4;
      sap.position.set(xk, 0, zk);
      sap.scale.set(uz * yon, 1, 1);
      uc.position.set(xk + uz * yon, 0, zk);
      uc.rotation.y = yon < 0 ? Math.PI : 0;
      sap.visible = uc.visible = Math.abs(w) > 0.05;
    }

    // kurtarılamaz bölge
    if (Number.isFinite(d.bolgeH) && d.bolgeH > 0) {
      bolgeG.visible = true;
      bolgeG.position.set(s.x, 0, d.bolgeH);
    } else bolgeG.visible = false;

    // iz
    const iz = d.rotaIzi;
    if (iz) {
      const n = Math.min(iz.x.length, IZ_N);
      for (let i = 0; i < n; i++) {
        izPos[i * 3] = iz.x[i];
        izPos[i * 3 + 1] = 0;
        izPos[i * 3 + 2] = iz.z[i];
      }
      izGeo.setDrawRange(0, n);
      (izGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    // hayalet
    if (d.hayalet) {
      hayalet.visible = true;
      hayalet.position.set(d.hayalet.x, 0, d.hayalet.z);
      hayalet.rotation.y = d.hayalet.th;
    } else hayalet.visible = false;

    // kamera: takip kipinde irtifaya göre yakınlaşır; yer kipinde sabit geniş görünüm
    const h = Math.max(sim.u.ayakYuksekligi(), 0);
    const en = kap.clientWidth / Math.max(kap.clientHeight, 1);
    if (d.takip) {
      const uzak = Math.min(Math.max(4.5 + 0.12 * h, 4.5), 30) * (en < 1.2 ? 1.5 : 1);
      const hedef = new THREE.Vector3(s.x, 0, Math.max(s.z, 1.6) + uzak * 0.05);
      S.kontrol.target.copy(hedef);
      S.kamera.position.set(hedef.x - uzak * 0.55, -uzak, hedef.z + uzak * 0.18);
    } else {
      S.kontrol.target.set(0, 0, 55);
      S.kamera.position.set(-70, -190, 75);
    }
    S.kontrol.update();
    S.iste();
  }

  function boyutla() {
    S.iste();
  }
  function yokEt() {
    geo.forEach((x) => x.dispose());
    mat.forEach((x) => x.dispose());
    S.yokEt();
  }
  return { guncelle, boyutla, yokEt, S };
}
