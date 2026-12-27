// ZENER 3B SAHNESİ: dalgalanan kaynak, seri direnç düğmesi, 5,1 V isteyen çip; sonra Zener devralıyor.
import * as THREE from 'three';
import { ZGOREV, BOZ, PARCALAR, vinZ, direncCikis, zenerCikis } from '../diyot-fizik';
import { MAL, motorKur, eksenelDiyot, yaziPano, kis, tr } from './cekirdek';
import { Ortak, type Durak } from './ortak';
import { isikMasa, direncKur, telKur, Boncuklar, ibreKur, dugmeKur } from './nesneler';
import { kabuk } from './kabuk';
import { ayrilirkenYap } from '../../sayfa';

const P = PARCALAR.zener;
const TOL = 0.25;

export function zenerKur(kok: HTMLElement) {
  const m = motorKur(kok); const { sahne, kamera, renderer } = m;
  const golgele = isikMasa(sahne, renderer);
  const kume = new THREE.Group(); sahne.add(kume);
  const V3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

  // kaynak: ibreli güç kaynağı
  const kaynak = new THREE.Group(); kaynak.position.set(-23, 0, 0);
  const kk = new THREE.Mesh(new THREE.BoxGeometry(9, 12, 7), MAL.plastik(0x39414f)); kk.position.z = -0.8; kaynak.add(kk);
  const ibV = ibreKur(0, 2.2, 'kaynak (V)', 16); ibV.grup.position.z = 2.9; kaynak.add(ibV.grup);
  const ky = yaziPano('Kaynak', 5, 1, '#cfd6e4'); ky.position.set(0, -4, 2.8); kaynak.add(ky); kume.add(kaynak);
  // seri direnç + düğme
  const dirR = direncKur(-10.5, 5, ''); kume.add(dirR);
  const dug = dugmeKur(-10.5, 8.8, 0.2); kume.add(dug.grup);
  const dEt = yaziPano('seri direnç', 5, 0.9, '#cfd6e4'); dEt.position.set(-10.5, 10.9, 0.2); kume.add(dEt);
  // çip (yük)
  const cip = new THREE.Group(); cip.position.set(12, 0, 0);
  const cipMal = new THREE.MeshStandardMaterial({ color: 0x1c2230, roughness: 0.5, emissive: 0x2fa84f, emissiveIntensity: 0.0 });
  const govde = new THREE.Mesh(new THREE.BoxGeometry(5.5, 5.5, 1.4), cipMal); cip.add(govde);
  for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { const pn = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.8, 0.2), MAL.gumus()); pn.position.set(i * 1.0, s * 3.1, -0.3); cip.add(pn); }
  const ce = yaziPano('çip', 3, 1, '#cfd6e4'); ce.position.set(0, 0.2, 0.75); cip.add(ce);
  const ce2 = yaziPano('5,1 V ister', 5, 0.8, '#9fb0c8'); ce2.position.set(0, -1.0, 0.75); ce2.scale.setScalar(0.6); cip.add(ce2);
  kume.add(cip);
  const ibO = ibreKur(12, 10.2, 'çıkış (V)', 8, [ZGOREV.hedef - TOL, ZGOREV.hedef + TOL]); ibO.grup.position.z = 0.6; kume.add(ibO.grup);
  // Zener (yatay, anot solda; katot sağda düğüme bağlı)
  const diyot = eksenelDiyot([0x9c6b73, 0x5f7694, 0x3f5a85], 0.065, 0.6);
  const dGrup = new THREE.Group(); dGrup.add(diyot.grup); dGrup.scale.setScalar(5); dGrup.position.set(-3.4, -1.5, 0); sahne.add(dGrup);
  const kutu = new THREE.Box3().setFromObject(dGrup); const sol = kutu.min.x, sag = kutu.max.x;
  // teller
  const N = V3(2.5, 5);
  telKur(kume, [V3(-18.3, 5), V3(-13, 5)], 0xc23b3b); telKur(kume, [V3(-8, 5), N, V3(12, 5), V3(12, 2.8)], 0xc23b3b);
  const kol = new THREE.Group(); kume.add(kol); telKur(kol, [V3(N.x, 5), V3(N.x, -1.5), V3(sag, -1.5)], 0xc23b3b);
  telKur(kume, [V3(12, -2.8), V3(12, -7), V3(-18.3, -7), V3(-18.3, -5)], 0x3b6fc2); telKur(kol, [V3(sol, -1.5), V3(sol - 1, -1.5), V3(sol - 1, -7)], 0x3b6fc2);
  for (const yy of [5, -5]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 14), MAL.pirinc()); t.rotation.z = Math.PI / 2; t.position.set(-18.6, yy, 0); kume.add(t); }
  // boncuklar: ana, çip kolu, zener kolu
  const bA = new Boncuklar(kume, [V3(-23 + 4.7, 5), V3(-13, 5), V3(-8, 5), N], false, 3, 300);
  const bC = new Boncuklar(kume, [N, V3(12, 5), V3(12, 2.8)], false, 3, 300);
  const bZ = new Boncuklar(kume, [V3(N.x, 5), V3(N.x, -1.5), V3(sag, -1.5)], false, 3, 300);
  const bR = new Boncuklar(kume, [V3(12, -2.8), V3(12, -7), V3(-18.3, -7)], false, 3, 300);
  const Q = { a: 0, c: 0, z: 0 };

  const k = kabuk(kok); const oge = k.oge;
  const kcv = oge.kose.getContext('2d')!;
  const st = { akti: false, t: 0, iyi: 0, bitis: false, sonuc: null as null | number, rSl: 100, enBuyuk: 0, gorevSon: null as null | number };
  let diyotTakili = false;
  const hist: { t: number; vin: number; vo: number }[] = [];
  const o: Ortak = new Ortak({
    kok, m, P, boz: BOZ.zener, diyot, dGrup, dGorev: 5, genel: { hedef: V3(-4, -0.5), mesafe: 56 }, gerilim: [-6.5, 1, -5.1],
    kilit: (n): boolean => (n === 2 && !o.gorevBitti) || (n >= 3 && !o.devralBitti),
    yazDis: () => yaz(),
    durakDegisti: (n) => { diyotTakili = n === 2; if (n <= 2) { sifirla(); st.sonuc = null; } else diyotTakili = true; },
  });
  const gs = k.gagir('Seri direnç', ZGOREV.rMin, ZGOREV.rMax, ZGOREV.rSeri, (v) => `${tr(v, 0)} Ω`, (v) => { st.rSl = v; dug.koy((v - ZGOREV.rMin) / (ZGOREV.rMax - ZGOREV.rMin)); m.iste(); });
  void gs;
  function sifirla() { st.akti = false; st.t = 0; st.iyi = 0; st.bitis = false; hist.length = 0; Q.a = Q.c = Q.z = 0; }
  function baslat() { sifirla(); st.akti = true; st.sonuc = null; yaz(); }
  function bitir() { st.akti = false; st.bitis = true; st.sonuc = st.iyi; if (diyotTakili) o.devralBitti = true; else { o.gorevBitti = true; st.gorevSon = st.iyi; } yaz(); }
  const rEtkin = () => (diyotTakili ? ZGOREV.rSeri : st.rSl);
  const cikis = (t: number) => { const vin = vinZ(t), r = rEtkin(); return { vin, vo: diyotTakili ? zenerCikis(vin, P, r) : direncCikis(vin, r), r }; };

  function yaz() {
    const d = o.durak; k.iskelet(o, { g: o.gorevBitti, d: o.devralBitti });
    oge.gEtiketli.hidden = d !== 1;
    if (d >= 3) return;
    const c = cikis(st.t);
    if (d === 1) {
      oge.baslik.textContent = "Çıkışı 5,1 V'ta tut";
      oge.gorev.textContent = 'Kaynak oynuyor; seri direncin düğmesini çevirerek çipin gördüğü gerilimi yeşil çizgide tut.';
      oge.olcu.textContent = st.akti ? `Süre ${tr(st.t, 1)} / ${ZGOREV.sure} s · kaynak ${tr(c.vin, 1)} V · çıkış ${tr(c.vo, 2)} V · yeşilde ${tr(st.iyi, 1)} s` : st.sonuc !== null ? `Yeşilde kaldığın süre: ${tr(st.sonuc, 1)} s / ${ZGOREV.sure} s` : "Başlat'a bas, düğmeyi kaydırıcıyla çevir.";
      oge.basla.hidden = st.akti; oge.basla.textContent = st.sonuc !== null ? 'Yeniden dene' : 'Başlat'; oge.devral.hidden = !o.gorevBitti || st.akti;
    } else {
      oge.baslik.textContent = 'Zener devralıyor';
      oge.gorev.textContent = 'Direnç 100 Ω sabit; çipin yanına ters bağlı Zener var: kaynak yükselince fazlasını o akıtıyor.';
      const iz = Math.max(0, (c.vin - c.vo) / c.r - c.vo / ZGOREV.rYuk);
      oge.olcu.textContent = st.akti ? `Süre ${tr(st.t, 1)} / ${ZGOREV.sure} s · kaynak ${tr(c.vin, 1)} V · çıkış ${tr(c.vo, 2)} V · Zener ${tr(iz * 1000, 0)} mA` : st.sonuc !== null && diyotTakili ? `Sen ${tr(st.gorevSon ?? 0, 1)} s · Zener ${tr(st.sonuc, 1)} s yeşilde` : "Çevir'e bas.";
      oge.tekrar.hidden = st.akti; oge.tekrar.textContent = st.sonuc !== null && diyotTakili ? 'Yeniden çalıştır' : 'Çalıştır'; oge.in.hidden = !(o.devralBitti && !st.akti);
    }
  }
  oge.pills.forEach((b, i) => b.addEventListener('click', () => o.git((i + 1) as Durak)));
  oge.basla.addEventListener('click', () => { diyotTakili = false; baslat(); });
  oge.devral.addEventListener('click', () => o.git(2));
  oge.tekrar.addEventListener('click', () => { diyotTakili = true; baslat(); });
  oge.in.addEventListener('click', () => { o.git(3); o.otoIn(); });
  ayrilirkenYap(() => o.orbit.dispose());

  let ks = 0;
  function kareFn(dt: number): boolean {
    let degisti = false; const d = o.durak;
    dGrup.visible = diyotTakili || d >= 3; kol.visible = dGrup.visible; bZ.mesh.visible = diyotTakili;
    if (st.akti) {
      st.t += dt; degisti = true; const c = cikis(st.t); if (Math.abs(c.vo - ZGOREV.hedef) <= TOL) st.iyi += dt;
      const i1 = (c.vin - c.vo) / c.r, ic = c.vo / ZGOREV.rYuk, iz = Math.max(0, i1 - ic);
      Q.a += i1 * dt; Q.c += ic * dt; Q.z += iz * dt;
      if (hist.length === 0 || st.t - hist[hist.length - 1].t > 0.05) hist.push({ t: st.t, vin: c.vin, vo: c.vo });
      ibV.koy(c.vin); ibO.koy(c.vo);
      const sap = Math.abs(c.vo - ZGOREV.hedef);
      cipMal.emissive.setHex(c.vo > ZGOREV.hedef + TOL ? 0xe0412b : c.vo < ZGOREV.hedef - TOL ? 0x2f6fe0 : 0x2fa84f); cipMal.emissiveIntensity = sap <= TOL ? 0.3 : kis(0.25 + sap * 0.15, 0, 0.8);
      if (st.t >= ZGOREV.sure) bitir(); yaz();
    } else if (st.t === 0) { const c = cikis(0); ibV.koy(c.vin); ibO.koy(c.vo); }
    bA.ciz(Q.a); bC.ciz(Q.c); bZ.ciz(Q.z); bR.ciz(Q.a);
    if (d >= 3) { if (o.adim(dt)) degisti = true; }
    ks += dt; if (ks > 0.05 || st.akti) { ks = 0; if (!o.koseCiz()) koseCiz(); }
    return degisti;
  }
  m.kare = kareFn;
  function koseCiz() {
    oge.kose.style.visibility = 'visible';
    const w = oge.kose.width, h = oge.kose.height, g = kcv; g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(10,13,20,0.78)'; g.fillRect(0, 0, w, h);
    const x0 = 34, y0 = 20, gw = w - x0 - 10, gh = h - y0 - 20, T = ZGOREV.sure, vy = (v: number) => y0 + gh - (v / 14) * gh;
    g.fillStyle = '#aab2c3'; g.font = '11px system-ui, sans-serif'; g.fillText('Kaynak ve çıkış (V)', x0, 13);
    g.strokeStyle = '#3b4252'; g.strokeRect(x0, y0, gw, gh);
    g.fillStyle = 'rgba(47,168,79,0.35)'; g.fillRect(x0, vy(ZGOREV.hedef + TOL), gw, vy(ZGOREV.hedef - TOL) - vy(ZGOREV.hedef + TOL));
    g.fillStyle = '#aab2c3'; for (const v of [0, 5, 10]) g.fillText(String(v), 14, vy(v) + 4);
    const ciz = (anahtar: 'vin' | 'vo', renk: string) => { g.strokeStyle = renk; g.lineWidth = 1.8; g.beginPath(); hist.forEach((p, i) => { const x = x0 + (p.t / T) * gw, y = vy(p[anahtar]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
    ciz('vin', '#8aa4d8'); ciz('vo', '#ffb454');
  }
  golgele(kume); golgele(dGrup); renderer.shadowMap.needsUpdate = true;
  yaz(); koseCiz(); ibV.koy(vinZ(0)); ibO.koy(direncCikis(vinZ(0), ZGOREV.rSeri)); m.iste();
  (kok as unknown as { __ds: unknown }).__ds = {
    atla(sn: number) { for (let t = 0; t < sn; t += 1 / 30) kareFn(1 / 30); m.iste(); },
    durak(n: Durak) { if (n >= 2) o.gorevBitti = true; if (n >= 3) o.devralBitti = true; o.git(n, true); },
    kosu: () => ({ ...st }), u(x: number) { o.uAyarla(x); kareFn(0.0001); m.iste(); }, v(x: number) { o.vAyarla(x); }, boz(x: number) { o.bozAyarla(x); },
    cizim: () => renderer.render(sahne, kamera), durum: () => ({ durak: o.durak, u: o.u, tj: o.tj, kirik: o.bozKirik }),
  };
  return m;
}
