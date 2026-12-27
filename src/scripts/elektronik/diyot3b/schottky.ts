// SCHOTTKY 3B SAHNESİ: ısıl kamera görünümünde 1N4007 ve 1N5819 aynı akımı aynı frekansta anahtarlıyor.
import * as THREE from 'three';
import { BOZ, PARCALAR, TOPARLANMA, TOPAR, toparlanma, toparlanmaAkimi, gerilimBul } from '../diyot-fizik';
import { MAL, motorKur, eksenelDiyot, yaziPano, kis, tr } from './cekirdek';
import { Ortak, type Durak } from './ortak';
import { isikMasa, telKur, canliPano } from './nesneler';
import { kabuk } from './kabuk';
import { ayrilirkenYap } from '../../sayfa';

const P = PARCALAR.schottky, P4 = PARCALAR.redresor;
const HEDEF_F = 100e3, HEDEF_SURE = 3;
const RTH = { d4: 50, s: 80 }, LIM = { d4: 150, s: 125 }; // 1N4007 Rθ: tipik değer; 1N5819: onsemi datasheet
const TAU_ISI = 1.6;
const fden = (s: number) => 1e3 * Math.pow(300, s);
const aFden = (f: number) => TOPAR.IF / (TOPAR.dusmeOran / f);

const MAGMA: [number, number, number][] = [[0.02, 0.02, 0.06], [0.23, 0.06, 0.44], [0.55, 0.16, 0.5], [0.87, 0.29, 0.41], [0.99, 0.62, 0.43], [0.99, 0.99, 0.75]];
function magma(t: number, c = new THREE.Color()) { const x = kis(t, 0, 1) * (MAGMA.length - 1), i = Math.min(MAGMA.length - 2, Math.floor(x)), f = x - i; const a = MAGMA[i], b = MAGMA[i + 1]; return c.setRGB(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); }
const Tdon = (T: number) => (T - 25) / 175;

export function schottkyKur(kok: HTMLElement) {
  const m = motorKur(kok); const { sahne, kamera, renderer } = m;
  const golgele = isikMasa(sahne, renderer);
  const V3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
  const kume = new THREE.Group(); sahne.add(kume);
  const isiklar: { l: THREE.Light; v: number }[] = []; let masa: THREE.Mesh | null = null;
  sahne.traverse((x) => { if ((x as THREE.Light).isLight) isiklar.push({ l: x as THREE.Light, v: (x as THREE.Light).intensity }); const mm = x as THREE.Mesh; if (mm.isMesh && (mm.geometry as THREE.BoxGeometry).parameters?.width === 90) masa = mm; });
  const masaRenk = new THREE.Color().copy(((masa as unknown as THREE.Mesh).material as THREE.MeshStandardMaterial).color);

  // iki diyot: sol 1N4007, sağ 1N5819 (Ortak'ın inilen parçası)
  const d4 = eksenelDiyot([0x9c6b73, 0x5f7694, 0x3f5a85], 0.065, 0.6);
  const g4 = new THREE.Group(); g4.add(d4.grup); g4.scale.setScalar(6); g4.position.set(-9, 1.5, 0); sahne.add(g4);
  const ds = eksenelDiyot([0xc9b25a, 0x5f7694, 0x3f5a85], 0.065, 0.6);
  const dGrup = new THREE.Group(); dGrup.add(ds.grup); dGrup.scale.setScalar(6); dGrup.position.set(9, 1.5, 0); sahne.add(dGrup);
  // devre tahtası ve teller
  const tahta = new THREE.Mesh(new THREE.BoxGeometry(40, 15, 0.6), MAL.plastik(0x1d2a22)); tahta.position.set(0, 0, -0.8); kume.add(tahta);
  const k4 = new THREE.Box3().setFromObject(g4), kS = new THREE.Box3().setFromObject(dGrup);
  for (const [kb, ad] of [[k4, '1N4007'], [kS, '1N5819']] as [THREE.Box3, string][]) {
    const x0 = kb.min.x, x1 = kb.max.x, e = yaziPano(ad, 5, 1, '#cfd6e4'); e.position.set((x0 + x1) / 2, 5.6, 0.2); kume.add(e);
    telKur(kume, [V3(x0, 1.5), V3(x0 - 1.8, 1.5), V3(x0 - 1.8, -4.5)], 0xb8bcc4, 0.16); telKur(kume, [V3(x1, 1.5), V3(x1 + 1.8, 1.5), V3(x1 + 1.8, -4.5)], 0xb8bcc4, 0.16);
  }
  const bos = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 2), MAL.plastik(0x0d130f)); bos.position.set(9, 1.5, -0.2); kume.add(bos);
  const bosE = yaziPano('boş yuva', 5, 1, '#6d7a70'); bosE.position.set(9, 2.6, 0.9); kume.add(bosE);
  // ısıl kamera göstergeleri: renk çubuğu ve her diyotun altında akım dalga şekli
  const cubuk = document.createElement('canvas'); cubuk.width = 40; cubuk.height = 256; { const g = cubuk.getContext('2d')!; for (let y = 0; y < 256; y++) { const c = magma(1 - y / 255); g.fillStyle = `rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`; g.fillRect(0, y, 40, 1); } }
  const cT = new THREE.CanvasTexture(cubuk); cT.colorSpace = THREE.SRGBColorSpace;
  const cm = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 9), new THREE.MeshBasicMaterial({ map: cT, toneMapped: false })); cm.position.set(21.5, 0.5, 0); kume.add(cm);
  for (const [y, t] of [[5, '200 °C'], [0.5, '112 °C'], [-4, '25 °C']] as [number, string][]) { const e = yaziPano(t, 3, 0.8, '#cfd6e4'); e.scale.setScalar(0.7); e.position.set(23.6, y, 0); kume.add(e); }
  const dalgaP = [canliPano(9, 4.4, 44), canliPano(9, 4.4, 44)]; dalgaP[0].mesh.position.set(-9, -2.6, 0.1); dalgaP[1].mesh.position.set(9, -2.6, 0.1); kume.add(dalgaP[0].mesh, dalgaP[1].mesh);
  const okuma = [canliPano(8, 1.4, 48), canliPano(8, 1.4, 48)]; okuma[0].mesh.position.set(-9, 8.2, 0.2); okuma[1].mesh.position.set(9, 8.2, 0.2); kume.add(okuma[0].mesh, okuma[1].mesh);

  const k = kabuk(kok); const oge = k.oge; const kcv = oge.kose.getContext('2d')!;
  const st = { akti: false, t: 0, tut: 0, enTut: 0, bitis: false, sonuc: null as null | number, gorevSon: null as null | number, f: fden(0.45), T4: 25, Ts: 25, tepeT4: 25, asti: false };
  let diyotTakili = false, sonDalgaF = -1;
  const hist: { t: number; a: number; b: number; f: number }[] = [];
  const o: Ortak = new Ortak({
    kok, m, P, boz: BOZ.schottky, diyot: ds, dGrup, dGorev: 6, genel: { hedef: V3(0, 1, 0), mesafe: 52 }, gerilim: [-6.5, 1, 0],
    kilit: (n): boolean => (n === 2 && !o.gorevBitti) || (n >= 3 && !o.devralBitti),
    yazDis: () => yaz(),
    durakDegisti: (n) => { diyotTakili = n === 2; if (n <= 2) { sifirla(); st.sonuc = null; } else diyotTakili = true; goruntu(); },
  });
  const gs = k.gagir('Anahtarlama frekansı', 0, 1, 0.45, (s) => `${tr(fden(s) / 1e3, fden(s) < 10e3 ? 1 : 0)} kHz`, (s) => { st.f = fden(s); m.iste(); });
  void gs;
  const guc = (T: typeof TOPARLANMA.redresor, p: typeof P, f: number) => toparlanma(T, aFden(f)).qrr * TOPAR.VR * f + gerilimBul(TOPAR.IF, p) * TOPAR.IF * 0.5;
  const hedefT = (f: number) => ({ a: 25 + RTH.d4 * guc(TOPARLANMA.redresor, P4, f), b: 25 + RTH.s * guc(TOPARLANMA.schottky, P, f) });

  function sifirla() { st.akti = false; st.t = 0; st.tut = 0; st.enTut = 0; st.bitis = false; st.T4 = st.Ts = 25; st.tepeT4 = 25; st.asti = false; hist.length = 0; }
  function baslat() { sifirla(); st.akti = true; st.sonuc = null; yaz(); }
  function bitir() { st.akti = false; st.bitis = true; st.sonuc = st.enTut; if (diyotTakili) o.devralBitti = true; else { o.gorevBitti = true; st.gorevSon = st.enTut; } yaz(); }
  function goruntu() { // ısıl kamera: 1. ve 2. durakta
    const kam = o.durak <= 2;
    isiklar.forEach((e) => (e.l.intensity = kam ? e.v * 0.12 : e.v));
    ((masa as unknown as THREE.Mesh).material as THREE.MeshStandardMaterial).color.copy(kam ? new THREE.Color(0x090a10) : masaRenk);
    cm.visible = kam;
    renderer.shadowMap.needsUpdate = true; m.iste();
  }
  const bolum = (d: number) => (d === 1 ? `${tr(st.f / 1e3, 0)} kHz` : '');
  void bolum;
  function yaz() {
    const d = o.durak; k.iskelet(o, { g: o.gorevBitti, d: o.devralBitti });
    if (d >= 3) return;
    if (d === 1) {
      oge.baslik.textContent = "Frekansı 100 kHz'e çıkar";
      oge.gorev.textContent = 'Aynı 1 A akımı anahtarlıyorsun; frekansı yükseltirken diyodu kırmızıya boyayıp sınırı aşmadan 100 kHz\'de 3 saniye tut.';
      oge.olcu.textContent = st.akti ? `Süre ${tr(st.t, 1)} / 12 s · ${tr(st.f / 1e3, 0)} kHz · 1N4007 ${tr(st.T4, 0)} °C (sınır ${LIM.d4}) · 100 kHz'de ${tr(st.tut, 1)} / ${HEDEF_SURE} s` : st.sonuc !== null ? `100 kHz'de en uzun kaldığın süre: ${tr(st.sonuc, 1)} s · en sıcak ${tr(st.tepeT4, 0)} °C` : "Başlat'a bas, kaydırıcıyla frekansı yükselt.";
      oge.basla.hidden = st.akti; oge.basla.textContent = st.sonuc !== null ? 'Yeniden dene' : 'Başlat'; oge.devral.hidden = !o.gorevBitti || st.akti;
    } else {
      oge.baslik.textContent = 'Schottky devralıyor';
      oge.gorev.textContent = 'Frekans sekiz saniyede kendiliğinden yükseliyor; yuvaya 1N5819 takıldı. Biri ısınıyor, öbürü yerinde.';
      oge.olcu.textContent = st.akti ? `Süre ${tr(st.t, 1)} / 12 s · ${tr(st.f / 1e3, 0)} kHz · 1N4007 ${tr(st.T4, 0)} °C · 1N5819 ${tr(st.Ts, 0)} °C · 100 kHz'de ${tr(st.tut, 1)} s` : st.sonuc !== null && diyotTakili ? `1N5819 100 kHz'de ${tr(st.sonuc, 1)} s kaldı (sen 1N4007 ile ${tr(st.gorevSon ?? 0, 1)} s)` : "Çalıştır'a bas.";
      oge.tekrar.hidden = st.akti; oge.tekrar.textContent = st.sonuc !== null && diyotTakili ? 'Yeniden çalıştır' : 'Çalıştır'; oge.in.hidden = !(o.devralBitti && !st.akti);
    }
  }
  oge.pills.forEach((b, i) => b.addEventListener('click', () => o.git((i + 1) as Durak)));
  oge.basla.addEventListener('click', () => { diyotTakili = false; baslat(); });
  oge.devral.addEventListener('click', () => o.git(2));
  oge.tekrar.addEventListener('click', () => { diyotTakili = true; baslat(); });
  oge.in.addEventListener('click', () => { o.git(3); o.otoIn(); });
  ayrilirkenYap(() => { o.orbit.dispose(); isiklar.forEach((e) => (e.l.intensity = e.v)); });

  function dalgaCiz() {
    if (Math.abs(st.f - sonDalgaF) / st.f < 0.01) return; sonDalgaF = st.f;
    const a = aFden(st.f);
    [[TOPARLANMA.redresor, 0], [TOPARLANMA.schottky, 1]].forEach(([T, i]) => {
      const r = toparlanma(T as typeof TOPARLANMA.redresor, a), p = dalgaP[i as number], g = p.g, w = p.canvas.width, h = p.canvas.height;
      g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(8,10,16,0.85)'; g.fillRect(0, 0, w, h);
      const tgenel = r.t0 * 2.2, xT = (t: number) => 10 + (t / tgenel) * (w - 20), yA = (A: number) => h * 0.45 - (A / TOPAR.IF) * h * 0.28; // sabit ölçek: akım 1 A = h·0,28
      const irrOran = Math.max(r.irr, 1e-9);
      void irrOran;
      g.fillStyle = 'rgba(255,120,90,0.55)'; g.beginPath(); g.moveTo(xT(r.t0), yA(0));
      for (let s = 0; s <= 60; s++) { const t = r.t0 + (s / 60) * (r.bitis - r.t0); const A = Math.min(0, toparlanmaAkimi(r, a, t)); g.lineTo(xT(t), yA(A)); } g.lineTo(xT(r.bitis), yA(0)); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); for (let s = 0; s <= 160; s++) { const t = (s / 160) * tgenel, A = toparlanmaAkimi(r, a, t); s ? g.lineTo(xT(t), yA(A)) : g.moveTo(xT(t), yA(A)); } g.stroke();
      g.strokeStyle = '#555'; g.lineWidth = 1; g.beginPath(); g.moveTo(10, yA(0)); g.lineTo(w - 10, yA(0)); g.stroke();
      g.fillStyle = '#cfd6e4'; g.font = '600 16px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(`geri kaçan yük ${r.qrr >= 1e-6 ? tr(r.qrr * 1e6, 2) + ' µC' : tr(r.qrr * 1e9, 1) + ' nC'}`, 12, h - 10);
      p.yenile();
    });
  }
  function okuYaz() {
    [[st.T4, LIM.d4, '1N4007'], [st.Ts, LIM.s, '1N5819']].forEach(([T, L, ad], i) => {
      const p = okuma[i], g = p.g, w = p.canvas.width, h = p.canvas.height; g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(8,10,16,0.8)'; g.fillRect(0, 0, w, h); g.fillStyle = (T as number) > (L as number) ? '#ff6b5e' : '#e9edf5'; g.font = '600 26px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`${ad}  ${tr(T as number, 0)} °C`, w / 2, h / 2); p.yenile();
    });
  }
  const renkTmp = new THREE.Color();
  function isiBoya() {
    const kam = o.durak <= 2; const b4 = d4.govdeMal, bs = ds.govdeMal;
    if (kam) { magma(Tdon(st.T4), renkTmp); b4.color.copy(renkTmp); b4.emissive.copy(renkTmp); b4.emissiveIntensity = 1.2; magma(Tdon(st.Ts), renkTmp); bs.color.copy(renkTmp); bs.emissive.copy(renkTmp); bs.emissiveIntensity = 1.2; }
  }
  let ks = 0;
  function kareFn(dt: number): boolean {
    let degisti = false; const d = o.durak;
    dGrup.visible = diyotTakili || d >= 3; bos.visible = bosE.visible = !diyotTakili && d <= 2; g4.visible = d <= 2;
    dalgaP[1].mesh.visible = diyotTakili && d <= 2; dalgaP[0].mesh.visible = okuma[0].mesh.visible = d <= 2; okuma[1].mesh.visible = diyotTakili && d <= 2;
    if (d <= 2) {
      const h = hedefT(st.f); const kz = 1 - Math.exp(-dt / TAU_ISI);
      if (st.akti || Math.abs(st.T4 - h.a) > 0.05 || Math.abs(st.Ts - h.b) > 0.05) { if (st.akti) { st.T4 += (h.a - st.T4) * kz; st.Ts += (h.b - st.Ts) * kz; } else { st.T4 += (25 - st.T4) * kz; st.Ts += (25 - st.Ts) * kz; } degisti = true; }
      if (st.akti) {
        st.t += dt; if (diyotTakili) st.f = fden(0.15 + 0.85 * Math.min(1, st.t / 8)); st.tepeT4 = Math.max(st.tepeT4, st.T4);
        const sicak = (diyotTakili ? st.Ts : st.T4) <= (diyotTakili ? LIM.s : LIM.d4);
        if (st.f >= HEDEF_F * 0.995 && sicak) { st.tut += dt; st.enTut = Math.max(st.enTut, st.tut); } else st.tut = 0;
        if (st.T4 > LIM.d4) st.asti = true;
        if (hist.length === 0 || st.t - hist[hist.length - 1].t > 0.1) hist.push({ t: st.t, a: st.T4, b: st.Ts, f: st.f });
        if (st.t >= 12) bitir(); yaz();
      }
      dalgaCiz(); isiBoya(); if (degisti || st.akti) okuYaz();
    }
    if (d >= 3) { if (o.adim(dt)) degisti = true; }
    ks += dt; if (ks > 0.05 || st.akti) { ks = 0; if (!o.koseCiz()) koseCiz(); }
    return degisti || st.akti;
  }
  m.kare = kareFn;
  function koseCiz() {
    oge.kose.style.visibility = 'visible';
    const w = oge.kose.width, h = oge.kose.height, g = kcv; g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(10,13,20,0.78)'; g.fillRect(0, 0, w, h);
    const x0 = 38, y0 = 20, gw = w - x0 - 10, gh = h - y0 - 20, T = 12, vy = (v: number) => y0 + gh - ((v - 25) / 175) * gh;
    g.fillStyle = '#aab2c3'; g.font = '11px system-ui, sans-serif'; g.fillText('Eklem sıcaklığı (°C)', x0, 13); g.strokeStyle = '#3b4252'; g.strokeRect(x0, y0, gw, gh);
    g.strokeStyle = '#a04a3a'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x0, vy(LIM.d4)); g.lineTo(x0 + gw, vy(LIM.d4)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#aab2c3'; for (const v of [25, 100, 150]) g.fillText(String(v), 10, vy(v) + 4);
    const ciz = (a: 'a' | 'b', renk: string) => { g.strokeStyle = renk; g.lineWidth = 1.8; g.beginPath(); hist.forEach((p, i) => { const x = x0 + (p.t / T) * gw, y = vy(p[a]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
    ciz('a', '#ff8a5e'); ciz('b', '#8fb8ff');
  }
  golgele(kume); golgele(g4); golgele(dGrup); goruntu(); dalgaCiz(); okuYaz(); yaz(); koseCiz();
  (kok as unknown as { __ds: unknown }).__ds = {
    atla(sn: number) { for (let t = 0; t < sn; t += 1 / 30) kareFn(1 / 30); m.iste(); },
    durak(n: Durak) { if (n >= 2) o.gorevBitti = true; if (n >= 3) o.devralBitti = true; o.git(n, true); goruntu(); },
    f(x: number) { st.f = x; m.iste(); }, kosu: () => ({ ...st }), u(x: number) { o.uAyarla(x); kareFn(0.0001); m.iste(); }, v(x: number) { o.vAyarla(x); }, boz(x: number) { o.bozAyarla(x); },
    cizim: () => renderer.render(sahne, kamera), durum: () => ({ durak: o.durak, u: o.u, tj: o.tj, kirik: o.bozKirik }),
  };
  return m;
}
