// TVS 3B SAHNESİ: parmaktan konnektöre kıvılcım yavaş çekimde; darbe çipe yürüyor, önce eldeki anahtar, sonra TVS.
import * as THREE from 'three';
import { TGOREV, BOZ, PARCALAR, darbe, tvsGerilimi } from '../diyot-fizik';
import { MAL, motorKur, eksenelDiyot, yaziPano, kis, tr } from './cekirdek';
import { Ortak, type Durak } from './ortak';
import { isikMasa, telKur, ibreKur } from './nesneler';
import { kabuk } from './kabuk';
import { ayrilirkenYap } from '../../sayfa';

const P = PARCALAR.tvs;
const YAVAS = 10; // 1 gerçek saniye = 10 µs darbe zamanı (yaklaşık 100 000 kat yavaş)
const SON_US = 90;
const TEPKI_US = 150_000; // insan tepkisi ≈ 150 ms (µs cinsinden)

export function tvsKur(kok: HTMLElement) {
  const m = motorKur(kok); const { sahne, kamera, renderer } = m;
  const golgele = isikMasa(sahne, renderer);
  const V3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
  const kume = new THREE.Group(); sahne.add(kume);
  const tahta = new THREE.Mesh(new THREE.BoxGeometry(38, 15, 0.6), MAL.plastik(0x1d2a22)); tahta.position.set(-1, 0, -0.8); kume.add(tahta);
  // konnektör
  const kon = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 3), MAL.gumus()); kon.position.set(-14, 3, 0.4); kume.add(kon);
  const ke = yaziPano('konnektör', 5, 1, '#cfd6e4'); ke.position.set(-14, 5.4, 0.4); ke.scale.setScalar(0.8); kume.add(ke);
  // çip
  const cip = new THREE.Group(); cip.position.set(14, 0, 0);
  const cipMal = new THREE.MeshStandardMaterial({ color: 0x1c2230, roughness: 0.5, emissive: 0x000000, emissiveIntensity: 1 });
  cip.add(new THREE.Mesh(new THREE.BoxGeometry(5.5, 5.5, 1.4), cipMal));
  for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { const pn = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.8, 0.2), MAL.gumus()); pn.position.set(i * 1.0, s * 3.1, -0.3); cip.add(pn); }
  const ce = yaziPano('çip', 3, 1, '#cfd6e4'); ce.position.set(0, 0.5, 0.75); cip.add(ce);
  const ce2 = yaziPano('sınır 24 V', 5, 0.8, '#9fb0c8'); ce2.position.set(0, -0.7, 0.75); ce2.scale.setScalar(0.7); cip.add(ce2); kume.add(cip);
  const ib = ibreKur(14, 9.6, 'çip bacağı (V)', 120, [0, TGOREV.cipSinir]); ib.grup.position.z = 0.4; kume.add(ib.grup);
  // TVS: yatay; anot solda, katot sağda hat düğümüne bağlı
  const diyot = eksenelDiyot([0x9c6b73, 0x5f7694, 0x3f5a85], 0.065, 0.6);
  const dGrup = new THREE.Group(); dGrup.add(diyot.grup); dGrup.scale.setScalar(5); dGrup.position.set(-2.8, -1.5, 0); sahne.add(dGrup);
  const kb = new THREE.Box3().setFromObject(dGrup), sol = kb.min.x, sag = kb.max.x;
  const N = V3(2.5, 3);
  const iz = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V3(-12.3, 3), V3(14, 3)), 4, 0.22, 8, false), new THREE.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 1, roughness: 0.3, emissive: 0xffd36b, emissiveIntensity: 0 }));
  kume.add(iz); telKur(kume, [V3(14, 3), V3(14, 2.9)], 0xb8bcc4);
  const kol = new THREE.Group(); kume.add(kol); telKur(kol, [V3(N.x, 3), V3(N.x, -1.5), V3(sag, -1.5)], 0xc23b3b); telKur(kol, [V3(sol, -1.5), V3(sol - 1, -1.5), V3(sol - 1, -6)], 0x3b6fc2);
  telKur(kume, [V3(-14, 1.4), V3(-14, -6), V3(14, -6), V3(14, -3)], 0x3b6fc2);
  // el anahtarı (parmak değil: okuyucunun hattı toprağa bağlayan anahtarı)
  const anahtar = new THREE.Group(); anahtar.position.set(-2.8, -1.5, 0); kume.add(anahtar);
  const taban = new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 2.6), MAL.plastik(0x4a2f22)); taban.position.y = -0.8; anahtar.add(taban);
  const c0 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 12), MAL.pirinc()); c0.position.set(-3.2, 0, 0); const c1 = c0.clone(); c1.position.x = 3.2; anahtar.add(c0, c1);
  const pv = new THREE.Group(); pv.position.set(-3.2, 0.4, 0); const kolu = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.28, 0.7), MAL.pirinc()); kolu.position.x = 3.2; const tk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), MAL.plastik(0xd6542f)); tk.position.set(6, 0.5, 0); pv.add(kolu, tk); anahtar.add(pv);
  const ae = yaziPano('hat anahtarı', 5, 0.9, '#ffb08a'); ae.position.set(0, -1.9, 0.6); anahtar.add(ae);
  // parmak
  const parmak = new THREE.Group();
  const pg = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.0, 11, 24), MAL.plastik(0xe3b79a)); pg.rotation.z = Math.PI / 2; pg.position.x = -5.5;
  const uc = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 16), MAL.plastik(0xe3b79a)); parmak.add(pg, uc); parmak.position.set(-24, 3, 0.4); kume.add(parmak);
  // kıvılcım
  const kPos = new Float32Array(14 * 3); const kGeo = new THREE.BufferGeometry(); kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
  const kivilcim = new THREE.Line(kGeo, new THREE.LineBasicMaterial({ color: 0xcfe6ff })); kivilcim.visible = false; kivilcim.frustumCulled = false; kume.add(kivilcim);
  const kEk = [[0.12, 0.1], [-0.12, -0.1]].map(([dy, dz]) => { const l = new THREE.Line(kGeo, kivilcim.material); l.position.set(0, dy, dz); l.frustumCulled = false; l.visible = false; kume.add(l); return l; });
  const isik = new THREE.PointLight(0xaed0ff, 0, 60, 1.6); isik.position.set(-17, 3, 3); sahne.add(isik);
  const on = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); on.visible = false; kume.add(on);

  const k = kabuk(kok); const oge = k.oge; const kcv = oge.kose.getContext('2d')!;
  oge.ek.hidden = false;
  type Faz = 'hazir' | 'bekle' | 'darbe' | 'bitti';
  const st = { faz: 'hazir' as Faz, t: 0, onset: 4, tmu: 0, vmax: 0, yandi: false, kapaliDiger: false, basSure: -1, kapanma: 0, sonuc: null as null | { vmax: number; yandi: boolean; kapali: boolean }, gorevSon: null as null | { vmax: number; yandi: boolean; kapali: boolean }, varyans: 0 };
  let diyotTakili = false; const hist: { t: number; v: number; vin: number }[] = [];
  const o: Ortak = new Ortak({
    kok, m, P, boz: BOZ.tvs, diyot, dGrup, dGorev: 5, genel: { hedef: V3(-1, 0.5), mesafe: 54 }, gerilim: [-16, 1, -13.75],
    kilit: (n): boolean => (n === 2 && !o.gorevBitti) || (n >= 3 && !o.devralBitti),
    yazDis: () => yaz(),
    durakDegisti: (n) => { diyotTakili = n === 2; if (n <= 2) { sifirla(); st.sonuc = null; } else diyotTakili = true; },
  });
  function sifirla() { st.faz = 'hazir'; st.t = 0; st.tmu = 0; st.vmax = 0; st.yandi = false; st.basSure = -1; st.kapanma = 0; hist.length = 0; cipMal.color.setHex(0x1c2230); cipMal.emissive.setHex(0); }
  function hazirla() { sifirla(); st.faz = 'bekle'; st.onset = 2.5 + Math.random() * 4; st.sonuc = null; yaz(); }
  const hatKapali = () => st.basSure >= 0 && st.t - st.basSure >= 0.15 && st.t - st.basSure < 1e6;
  const vcip = (tmu: number) => { const vin = TGOREV.voc * darbe(tmu * 1e-6); return { vin, v: diyotTakili ? tvsGerilimi(vin, P) : st.kapaliDiger ? 0 : vin }; };
  function yaz() {
    const d = o.durak; k.iskelet(o, { g: o.gorevBitti, d: o.devralBitti });
    oge.gEtiketli.hidden = true;
    oge.ek.hidden = diyotTakili || st.faz === 'hazir' || st.faz === 'bitti' || d !== 1;
    if (d >= 3) return;
    const son = st.sonuc;
    const metin = (s: NonNullable<typeof st.sonuc>) => (s.kapali ? `Anahtarı darbeden önce kapattın: çip ${tr(s.vmax, 0)} V gördü ama hat çalışmıyordu` : s.yandi ? `Çip en çok ${tr(s.vmax, 0)} V gördü (sınır ${TGOREV.cipSinir} V): yandı` : `Çip en çok ${tr(s.vmax, 1)} V gördü (sınır ${TGOREV.cipSinir} V): sağlam`);
    if (d === 1) {
      oge.baslik.textContent = 'Darbeyi yakala';
      oge.gorev.textContent = "Parmak konnektöre yaklaşıyor; darbe rastgele bir anda geliyor. Hattı toprağa bağlayan anahtarı kapatmaya çalış. Darbe yavaş çekimde (yaklaşık 100 000 kat) oynuyor.";
      oge.olcu.textContent = st.faz === 'bekle' ? `Parmak yaklaşıyor… ${tr(st.t, 1)} s · anahtar ${hatKapali() ? 'kapalı' : st.basSure >= 0 ? 'kapanıyor' : 'açık'}` : st.faz === 'darbe' ? `Darbe ${tr(st.tmu, 0)} µs · çip bacağı ${tr(vcip(st.tmu).v, 0)} V · tepki süren ≈ ${TEPKI_US / 1000} ms = ${tr(TEPKI_US, 0)} µs` : son ? metin(son) : "Hazırla'ya bas; darbe gelince Yakala'ya bas.";
      oge.basla.hidden = st.faz === 'bekle' || st.faz === 'darbe'; oge.basla.textContent = son ? 'Yeniden hazırla' : 'Hazırla'; oge.devral.hidden = !o.gorevBitti || st.faz === 'bekle' || st.faz === 'darbe';
    } else {
      oge.baslik.textContent = 'TVS devralıyor';
      oge.gorev.textContent = 'Aynı darbe, aynı çip. Hatta hep bağlı duran SMBJ12A var; anahtar yok.';
      oge.olcu.textContent = st.faz === 'bekle' ? `Parmak yaklaşıyor… ${tr(st.t, 1)} s` : st.faz === 'darbe' ? `Darbe ${tr(st.tmu, 0)} µs · çip bacağı ${tr(vcip(st.tmu).v, 1)} V` : son && diyotTakili ? metin(son) : "Çalıştır'a bas.";
      oge.tekrar.hidden = st.faz === 'bekle' || st.faz === 'darbe'; oge.tekrar.textContent = son && diyotTakili ? 'Yeniden çalıştır' : 'Çalıştır'; oge.in.hidden = !(o.devralBitti && st.faz !== 'bekle' && st.faz !== 'darbe');
    }
  }
  oge.pills.forEach((b, i) => b.addEventListener('click', () => o.git((i + 1) as Durak)));
  oge.basla.addEventListener('click', () => { diyotTakili = false; hazirla(); });
  oge.devral.addEventListener('click', () => o.git(2));
  oge.tekrar.addEventListener('click', () => { diyotTakili = true; hazirla(); });
  oge.in.addEventListener('click', () => { o.git(3); o.otoIn(); });
  oge.ek.addEventListener('click', () => { if (st.basSure < 0 && st.faz !== 'hazir' && st.faz !== 'bitti') { st.basSure = st.faz === 'bekle' ? st.t : st.onset + st.tmu / YAVAS; } yaz(); m.iste(); });
  ayrilirkenYap(() => { o.orbit.dispose(); sahne.remove(isik); });

  const tip = new THREE.Vector3(); let ks = 0;
  function kareFn(dt: number): boolean {
    let degisti = false; const d = o.durak;
    dGrup.visible = diyotTakili || d >= 3; kol.visible = dGrup.visible; anahtar.visible = !dGrup.visible; parmak.visible = d <= 2; kon.visible = true;
    if (d <= 2 && (st.faz === 'bekle' || st.faz === 'darbe')) {
      degisti = true; st.t += dt;
      const oncekiKapali = hatKapali();
      if (st.faz === 'bekle' && st.t >= st.onset) { st.faz = 'darbe'; st.tmu = 0; st.kapaliDiger = !diyotTakili && oncekiKapali; }
      else if (st.faz === 'darbe') {
        st.tmu += dt * YAVAS; const c = vcip(st.tmu); st.vmax = Math.max(st.vmax, c.v); if (c.v > TGOREV.cipSinir) st.yandi = true;
        if (hist.length === 0 || st.tmu - hist[hist.length - 1].t > 0.5) hist.push({ t: st.tmu, v: c.v, vin: c.vin });
        if (st.tmu >= SON_US) { st.faz = 'bitti'; const s = { vmax: st.vmax, yandi: st.yandi, kapali: st.kapaliDiger }; st.sonuc = s; if (diyotTakili) o.devralBitti = true; else { o.gorevBitti = true; st.gorevSon = s; } }
      }
      yaz();
    }
    // parmak, kıvılcım, öncü, çip
    const prog = st.faz === 'hazir' ? 0 : st.faz === 'bekle' ? kis(st.t / st.onset, 0, 1) : 1;
    parmak.position.x = -24 + prog * 6.9; tip.set(parmak.position.x + 1.1, 3, 0.4);
    const acik = st.faz === 'darbe', yogun = acik ? darbe(st.tmu * 1e-6) : 0;
    kivilcim.visible = acik && yogun > 0.03; kEk.forEach((l) => (l.visible = kivilcim.visible)); isik.intensity = yogun * 160;
    if (kivilcim.visible) { const A = tip, B = V3(-12.3, 3, 0.4); for (let i = 0; i < 14; i++) { const u = i / 13, j = i === 0 || i === 13 ? 0 : 0.55; kPos[i * 3] = A.x + (B.x - A.x) * u + (Math.random() - 0.5) * j; kPos[i * 3 + 1] = A.y + (Math.random() - 0.5) * j * 1.4; kPos[i * 3 + 2] = A.z + (Math.random() - 0.5) * j; } kGeo.attributes.position.needsUpdate = true; }
    const cv = acik || st.faz === 'bitti' ? vcip(st.faz === 'bitti' ? SON_US : st.tmu) : { v: 0, vin: 0 };
    on.visible = acik && st.tmu < 6; if (on.visible) on.position.set(-12.3 + (st.tmu / 6) * 26.3, 3, 0.2);
    (iz.material as THREE.MeshStandardMaterial).emissiveIntensity = kis(cv.v / 60, 0, 2);
    ib.koy(cv.v);
    if (st.yandi) { cipMal.color.setHex(0x0a0a0a); cipMal.emissive.setHex(st.faz === 'darbe' ? 0xff3b1a : 0x1a0500); } else if (acik) { cipMal.emissive.setHex(0x2fa84f); cipMal.emissiveIntensity = 0.3; }
    // anahtar kolu: basılınca 0,15 s'de kapanıyor
    const kapal = diyotTakili ? 0 : st.basSure < 0 ? 0 : kis((st.faz === 'bekle' ? st.t - st.basSure : st.onset - st.basSure + st.tmu / YAVAS) / 0.15, 0, 1);
    pv.rotation.z = (1 - kapal) * 0.62; if (kapal > 0 && kapal < 1) degisti = true;
    if (d >= 3) { if (o.adim(dt)) degisti = true; }
    ks += dt; if (ks > 0.05 || degisti) { ks = 0; if (!o.koseCiz()) koseCiz(); }
    return degisti;
  }
  m.kare = kareFn;
  function koseCiz() {
    oge.kose.style.visibility = 'visible';
    const w = oge.kose.width, h = oge.kose.height, g = kcv; g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(10,13,20,0.78)'; g.fillRect(0, 0, w, h);
    const x0 = 38, y0 = 20, gw = w - x0 - 10, gh = h - y0 - 22, vy = (v: number) => y0 + gh - (v / 110) * gh, tx = (t: number) => x0 + (t / SON_US) * gw;
    g.fillStyle = '#aab2c3'; g.font = '11px system-ui, sans-serif'; g.fillText('Çip bacağı (V) · zaman (µs)', x0, 13); g.strokeStyle = '#3b4252'; g.strokeRect(x0, y0, gw, gh);
    g.strokeStyle = '#2fa84f'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x0, vy(TGOREV.cipSinir)); g.lineTo(x0 + gw, vy(TGOREV.cipSinir)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#aab2c3'; for (const v of [0, 24, 100]) g.fillText(String(v), 10, vy(v) + 4); g.fillText('90', x0 + gw - 14, h - 6); g.fillText('0', x0, h - 6);
    g.strokeStyle = '#4a6aa0'; g.lineWidth = 1; g.beginPath(); for (let t = 0; t <= SON_US; t += 1) { const x = tx(t), y = vy(TGOREV.voc * darbe(t * 1e-6)); t ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.strokeStyle = '#ffb454'; g.lineWidth = 2; g.beginPath(); hist.forEach((p, i) => { const x = tx(p.t), y = vy(p.v); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
  }
  golgele(kume); golgele(dGrup); renderer.shadowMap.needsUpdate = true; yaz(); koseCiz(); m.iste();
  (kok as unknown as { __ds: unknown }).__ds = {
    atla(sn: number) { for (let t = 0; t < sn; t += 1 / 30) kareFn(1 / 30); m.iste(); },
    durak(n: Durak) { if (n >= 2) o.gorevBitti = true; if (n >= 3) o.devralBitti = true; o.git(n, true); },
    onset(x: number) { st.onset = x; }, kosu: () => ({ ...st }), u(x: number) { o.uAyarla(x); kareFn(0.0001); m.iste(); }, v(x: number) { o.vAyarla(x); }, boz(x: number) { o.bozAyarla(x); },
    cizim: () => renderer.render(sahne, kamera), durum: () => ({ durak: o.durak, u: o.u, tj: o.tj, kirik: o.bozKirik }),
  };
  return m;
}
