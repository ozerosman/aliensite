// KÖPRÜ 3B SAHNESİ: aynı krank ve pil; dört kollu bir tahta. Önce dört anahtar (iki çift), sonra dört diyot (DB107'nin içindeki dört yonga).
import * as THREE from 'three';
import { GOREV, BOZ, PARCALAR, dalga, anahtarAkimi, koprAkimi } from '../diyot-fizik';
import { MAL, motorKur, eksenelDiyot, yaziPano, kis, tr, RAD } from './cekirdek';
import { Ortak, type Durak } from './ortak';
import { isikMasa, dinamoKur, pilKur, direncKur, telKur, Boncuklar } from './nesneler';
import { ayrilirkenYap } from '../../sayfa';

const P = PARCALAR.kopru;
const DX = -19, PX = 16, YU = 4, YA = -4, AC1 = -9, AC2 = 9;

export function kopruKur(kok: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const m = motorKur(kok);
  const { sahne, kamera, renderer } = m;
  const golgele = isikMasa(sahne, renderer);
  const kume = new THREE.Group(); sahne.add(kume);

  const din = dinamoKur(DX); kume.add(din.dinamo, din.el);
  const pil = pilKur(PX, 0); kume.add(pil.pil);
  const dr = direncKur(PX - 3.5, -5.5); kume.add(dr);

  // tahta
  const tahta = new THREE.Mesh(new THREE.BoxGeometry(23, 0.6, 13), MAL.plastik(0x3b3126)); tahta.position.set(0, -9.0 + 0.0, -0.5); tahta.rotation.x = Math.PI / 2; tahta.position.set(0, 0, -1.2); tahta.scale.set(1, 1, 1);
  tahta.geometry = new THREE.BoxGeometry(23, 15, 0.6); tahta.rotation.set(0, 0, 0); tahta.position.set(0, -0.3, -0.8);
  kume.add(tahta);

  // dört kol: [anotta x konumu, y, yön (+1: anot solda), ad]
  const kollar = [
    { x: -4.5, y: YU, yon: 1, cift: 0 }, // D1: AC1 → DC+
    { x: 4.5, y: YU, yon: -1, cift: 1 }, // D2: AC2 → DC+
    { x: -4.5, y: YA, yon: -1, cift: 1 }, // D3: DC− → AC1
    { x: 4.5, y: YA, yon: 1, cift: 0 }, // D4: DC− → AC2
  ];
  const LEAD = 0.6, DS = 5;
  // D1 ana diyot (içine inilen); ötekiler kopya
  const diyot = eksenelDiyot([0x9c6b73, 0x5f7694, 0x3f5a85], 0.065, LEAD);
  const dGrup = new THREE.Group(); dGrup.add(diyot.grup); dGrup.position.set(kollar[0].x, kollar[0].y, 0); dGrup.scale.setScalar(DS); sahne.add(dGrup);
  const digerler = [1, 2, 3].map((i) => { const d = eksenelDiyot([0x9c6b73, 0x5f7694, 0x3f5a85], 0.065, LEAD); const g = new THREE.Group(); g.add(d.grup); g.position.set(kollar[i].x, kollar[i].y, 0); g.scale.setScalar(DS); if (kollar[i].yon < 0) g.rotation.z = Math.PI; sahne.add(g); return g; });
  // anahtarlar: her kolun yerinde bir kol
  const levers = kollar.map((k) => {
    const g = new THREE.Group(); g.position.set(k.x, k.y, 0);
    const taban = new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 2.6), MAL.plastik(0x4a2f22)); taban.position.y = -0.6;
    const c0 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 12), MAL.pirinc()); c0.position.set(-3, 0.2, 0);
    const c1 = c0.clone(); c1.position.x = 3;
    const pv = new THREE.Group(); pv.position.set(-3, 0.65, 0);
    const kb = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 0.7), MAL.pirinc()); kb.position.x = 3.1;
    const tk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), MAL.plastik(k.cift ? 0x2f7fd6 : 0xd6542f)); tk.position.set(5.5, 0.55, 0);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(7, 1.2, 1.8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(3, 0.3, 0); hit.userData.cift = k.cift;
    pv.add(kb, tk, hit); g.add(taban, c0, c1, pv); sahne.add(g); return { g, pv, hit, cift: k.cift, a: 1 };
  });
  const etiket = (t: string, x: number, y: number) => { const e = yaziPano(t, 2.6, 1.7, '#cfd6e4'); e.position.set(x, y, 0.2); kume.add(e); };
  etiket('~', AC1 - 1.6, 0); etiket('~', AC2 + 1.6, 0); etiket('+', 0, YU + 2.3); etiket('−', 0, YA - 2.3);
  const yazi1 = yaziPano('kırmızı çift', 5, 0.9, '#ffb08a'); yazi1.position.set(-4.5, 11, 0); kume.add(yazi1);
  const yazi2 = yaziPano('mavi çift', 5, 0.9, '#8fb8ff'); yazi2.position.set(4.5, 11, 0); kume.add(yazi2);

  // teller (z = 0 düzlemi; AC2 dönüşü z = −3'te)
  const T1 = din.uc[0], T2 = din.uc[1];
  const Z0 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
  const acA = [T1, Z0(T1.x, YU + 3), Z0(AC1, YU + 3), Z0(AC1, YU), Z0(AC1, YA)];
  const acB = [T2, Z0(T2.x, -8.5, -3), Z0(AC2, -8.5, -3), Z0(AC2, YA, -3), Z0(AC2, YA, 0), Z0(AC2, YU)];
  const dcArti = [Z0(0, YU), Z0(0, YU + 2.2), Z0(PX, YU + 2.2), Z0(PX, 3.5)];
  const dcEksi = [Z0(PX, -3.5), Z0(PX, -5.5), Z0(0, -5.5), Z0(0, YA)];
  telKur(kume, acA, 0xc23b3b); telKur(kume, acB, 0xc23b3b); telKur(kume, dcArti, 0xc23b3b); telKur(kume, dcEksi, 0x3b6fc2);
  // yatay kol telleri (diyot ya da anahtar uçları)
  for (const k of kollar) { const xs = k.x < 0 ? [AC1, 0] : [0, AC2]; telKur(kume, [Z0(xs[0], k.y), Z0(xs[1], k.y)], 0xaaaaaa, 0.16); }
  // boncuklar: AC yolu (açık dizi, ileri geri sallanır) ve DC yolu (tek yönlü)
  const acYol = [...acA, ...acB.slice(0)].filter((p, i, a) => i === 0 || !p.equals(a[i - 1]));
  // AC dizisi dinamodan çıkan T1 → …→ AC1; AC2 → T2: iki ayrı açık yol
  const bAcA = new Boncuklar(kume, acA, false, 3, 10); const bAcB = new Boncuklar(kume, acB, false, 3, 10);
  const bDc = new Boncuklar(kume, [...dcArti, ...dcEksi], false, 3, 14);
  void acYol;
  const bAcAS = [bAcA, bAcB, bDc]; void bAcAS;
  // dinamonun içinde boncuk gizle: yolların ilk 0,5 cm'si
  const sBat0 = bDc.sBul(Z0(PX, 3.4)), sBat1 = bDc.sBul(Z0(PX, -3.4));
  bDc.gizli = [[sBat0 + 0.4, sBat1 - 0.4]];

  // ---------------------------------------------------------------- durum
  const kosu = { akti: false, t: 0, ben: 0, ideal: 0, diyot: 0, kisa: 0, bitis: false };
  type Sonuc = { ben: number; ideal: number; diyot: number; kisa: number };
  let sonuc = null as Sonuc | null, gorevSon = null as Sonuc | null;
  let diyotTakili = false, Qa = 0, Qb = 0, Qd = 0, Qp = 0, tS = 0;
  const basili = [false, false];
  const oge = {
    baslik: q('[data-baslik]'), gorev: q('[data-gorev]'), olcu: q('[data-olcu]'), kose: q<HTMLCanvasElement>('[data-kose]'),
    pills: Array.from(kok.querySelectorAll<HTMLButtonElement>('[data-durak]')), kont: Array.from(kok.querySelectorAll<HTMLElement>('[data-kont]')),
    basla: q<HTMLButtonElement>('[data-basla]'), tut: q<HTMLButtonElement>('[data-tut]'), tut2: q<HTMLButtonElement>('[data-tut2]'), devral: q<HTMLButtonElement>('[data-devral]'), tekrar: q<HTMLButtonElement>('[data-tekrar]'), in: q<HTMLButtonElement>('[data-in]'),
  };
  oge.tut.textContent = 'Kırmızı çifti bas (Boşluk)'; oge.tut2.textContent = 'Mavi çifti bas (Enter)'; oge.tut2.hidden = false;
  const kcv = oge.kose.getContext('2d')!;
  const o = new Ortak({
    kok, m, P, boz: BOZ.kopru, diyot, dGrup, dGorev: DS, genel: { hedef: new THREE.Vector3(-2, -1.5, 0), mesafe: 52 }, gerilim: [-6, 1, 0],
    kilit: (n): boolean => (n === 2 && !o.gorevBitti) || (n >= 3 && !o.devralBitti),
    yazDis: () => yaz(),
    durakDegisti: (n) => { if (n <= 2) { diyotTakili = n === 2; sonuc = null; sifirla(); } else diyotTakili = true; },
  });
  const durak = () => o.durak;
  function sifirla() { kosu.akti = false; kosu.t = kosu.ben = kosu.ideal = kosu.diyot = kosu.kisa = 0; kosu.bitis = false; Qa = Qb = Qd = Qp = 0; tS = 0; }
  function baslat() { sifirla(); kosu.akti = true; sonuc = null; yaz(); }
  function bitir() { kosu.akti = false; kosu.bitis = true; sonuc = { ben: kosu.ben, ideal: kosu.ideal, diyot: kosu.diyot, kisa: kosu.kisa }; if (diyotTakili) o.devralBitti = true; else { o.gorevBitti = true; gorevSon = sonuc; } yaz(); }

  function yaz() {
    const d = durak(); kok.dataset.durak = String(d);
    oge.pills.forEach((b, i) => { const n = i + 1; b.setAttribute('aria-current', String(n === d)); b.classList.toggle('bitti', (n === 1 && o.gorevBitti) || (n === 2 && o.devralBitti) || (n === 3 && o.devralBitti && o.u > 0.99)); b.disabled = o.c.kilit(n as Durak); });
    oge.kont.forEach((k) => (k.hidden = k.dataset.kont !== String(d)));
    if (d >= 3) return;
    if (d === 1) {
      oge.baslik.textContent = 'İki yarıyı da pile yolla';
      oge.gorev.textContent = 'Dalga artıyken kırmızı çifti, eksiyken mavi çifti kapat; ikisi birden kapanırsa dinamo kısa devre olur.';
      oge.olcu.textContent = kosu.akti ? `Süre ${tr(kosu.t, 1)} / ${GOREV.sure} s · pile giden yük ${tr(kosu.ben, 2)} C · kısa devre ${tr(kosu.kisa, 1)} s` : sonuc ? `Senin yükün: ${tr(sonuc.ben, 2)} C · ideal: ${tr(sonuc.ideal, 2)} C · kısa devre ${tr(sonuc.kisa, 1)} s` : "Başlat'a bas, çiftleri basılı tutarak dene.";
      oge.basla.hidden = kosu.akti; oge.basla.textContent = sonuc ? 'Yeniden dene' : 'Başlat'; oge.devral.hidden = !o.gorevBitti || kosu.akti;
    } else {
      oge.baslik.textContent = 'Diyotlar devralıyor';
      oge.gorev.textContent = 'Dört anahtarın yerine dört diyot geçti (DB107 kılıfının içindeki yongalar): kararı kimse vermiyor, iki yarı da aynı yönde pile gidiyor.';
      oge.olcu.textContent = kosu.akti ? `Süre ${tr(kosu.t, 1)} / ${GOREV.sure} s · pile giden yük ${tr(kosu.diyot, 2)} C` : sonuc && diyotTakili ? `Sen ${tr(gorevSon?.ben ?? 0, 2)} C · ideal ${tr(sonuc.ideal, 2)} C · köprü ${tr(sonuc.diyot, 2)} C` : "Çevir'e bas.";
      oge.tekrar.hidden = kosu.akti; oge.tekrar.textContent = sonuc && diyotTakili ? 'Yeniden çevir' : 'Çevir'; oge.in.hidden = !(o.devralBitti && !kosu.akti);
    }
  }

  const tut = (c: number, a: boolean) => { basili[c] = a; m.iste(); };
  oge.pills.forEach((b, i) => b.addEventListener('click', () => o.git((i + 1) as Durak)));
  oge.basla.addEventListener('click', () => { diyotTakili = false; baslat(); q('[data-tamkap]').focus({ preventScroll: true }); });
  oge.devral.addEventListener('click', () => o.git(2));
  oge.tekrar.addEventListener('click', () => { diyotTakili = true; baslat(); });
  oge.in.addEventListener('click', () => { o.git(3); o.otoIn(); });
  [[oge.tut, 0], [oge.tut2, 1]].forEach(([b, c]) => { const bb = b as HTMLButtonElement, cc = c as number; bb.addEventListener('pointerdown', (e) => { e.preventDefault(); tut(cc, true); }); bb.addEventListener('pointerup', () => tut(cc, false)); bb.addEventListener('pointerleave', () => tut(cc, false)); });
  const rc = new THREE.Raycaster();
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (durak() !== 1) return;
    const r = renderer.domElement.getBoundingClientRect();
    rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), kamera);
    const h = rc.intersectObjects(levers.map((l) => l.hit), false)[0];
    if (h) { tut(h.object.userData.cift, true); o.orbit.enabled = false; }
  });
  const birak = () => { if (basili[0] || basili[1]) { tut(0, false); tut(1, false); o.orbit.enabled = durak() <= 2 || durak() === 4; } };
  window.addEventListener('pointerup', birak);
  const tus = (a: boolean) => (e: KeyboardEvent) => { if (!kok.contains(document.activeElement) || durak() !== 1 || document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLInputElement) return; if (e.key === ' ') { e.preventDefault(); tut(0, a); } else if (e.key === 'Enter') { e.preventDefault(); tut(1, a); } };
  const kd = tus(true), ku = tus(false); window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  q('[data-tamkap]').tabIndex = 0;
  ayrilirkenYap(() => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('pointerup', birak); o.orbit.dispose(); });

  let sonCizim = 0;
  function kareFn(dt: number): boolean {
    let degisti = false;
    const d = durak();
    // kollar: anahtar tahtası yalnız 1. durakta; diyotlar 2. durak ve sonrasında
    levers.forEach((l) => { const hedef = !diyotTakili && kosu.akti && basili[l.cift] ? 0 : 1; if (Math.abs(l.a - hedef) > 1e-3) { l.a += Math.sign(hedef - l.a) * Math.min(Math.abs(hedef - l.a), dt * 8); degisti = true; } l.pv.rotation.z = l.a * 38 * RAD; l.g.visible = !diyotTakili && d <= 2; });
    dGrup.visible = diyotTakili; digerler.forEach((g) => (g.visible = diyotTakili));
    yazi1.visible = yazi2.visible = d === 1;
    if (kosu.akti) {
      const sub = 4, h = dt / sub;
      for (let k = 0; k < sub; k++) {
        const t = kosu.t + h * k, v = dalga(t);
        let idc = 0, iac = 0;
        if (diyotTakili) { idc = koprAkimi(v, P); iac = Math.sign(v) * idc; kosu.diyot += idc * h; }
        else {
          const A = basili[0], B = basili[1];
          if (A && B) kosu.kisa += h;
          else if (A) { idc = anahtarAkimi(v); iac = idc; kosu.ben += idc * h; }
          else if (B) { idc = anahtarAkimi(-v); iac = -idc; kosu.ben += idc * h; }
        }
        kosu.ideal += Math.max(0, anahtarAkimi(Math.abs(v))) * h;
        Qa += iac * h; Qd += idc * h; Qp += idc * h;
      }
      kosu.t += dt; tS = kosu.t; degisti = true; if (kosu.t >= GOREV.sure) bitir(); yaz();
    }
    const ang = (2 * Math.PI * tS) / GOREV.periyot;
    const kisaSimdi = !diyotTakili && kosu.akti && basili[0] && basili[1];
    din.guncelle(ang, kosu.akti ? (kisaSimdi ? 1 : dalga(tS) / GOREV.tepeV) : 0);
    pil.seviye(kis(0.5 + Qp / 3.2, 0, 1));
    bAcA.ciz(Qa); bAcB.ciz(-Qa); bDc.ciz(Qd); void Qb;
    if (d >= 3) { if (o.adim(dt)) degisti = true; }
    sonCizim += dt;
    if (sonCizim > 0.04 || kosu.akti) { sonCizim = 0; if (!o.koseCiz()) koseCiz(); }
    return degisti;
  }
  m.kare = kareFn;
  function koseCiz() {
    oge.kose.style.visibility = 'visible';
    const w = oge.kose.width, h = oge.kose.height, g = kcv; g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(10,13,20,0.78)'; g.fillRect(0, 0, w, h);
    const x0 = 36, y0 = 20, gw = w - x0 - 10, gh = h - y0 - 20, cy = y0 + gh / 2, T = GOREV.sure;
    g.fillStyle = '#aab2c3'; g.font = '11px system-ui, sans-serif'; g.fillText('Dinamo gerilimi (V)', x0, 13); g.strokeStyle = '#3b4252'; g.lineWidth = 1; g.strokeRect(x0, y0, gw, gh);
    const vy = (v: number) => cy - (v / 14) * (gh / 2);
    g.strokeStyle = '#35507a'; g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k <= 160; k++) { const t = (k / 160) * T, x = x0 + (t / T) * gw; k ? g.lineTo(x, vy(dalga(t))) : g.moveTo(x, vy(dalga(t))); } g.stroke();
    if (kosu.t > 0) { const te = Math.min(kosu.t, T); g.strokeStyle = '#ffb454'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 160; k++) { const t = (k / 160) * te, x = x0 + (t / T) * gw; k ? g.lineTo(x, vy(dalga(t))) : g.moveTo(x, vy(dalga(t))); } g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x0 + (te / T) * gw, vy(dalga(te)), 3.5, 0, 6.3); g.fill(); }
    g.fillStyle = '#aab2c3'; g.fillText('0', 22, cy + 4); g.fillText('+12', 8, vy(12) + 4); g.fillText('−12', 8, vy(-12) + 4);
  }
  golgele(kume); golgele(dGrup); digerler.forEach(golgele); levers.forEach((l) => golgele(l.g)); renderer.shadowMap.needsUpdate = true;
  yaz(); koseCiz(); m.iste();
  (kok as unknown as { __ds: unknown }).__ds = {
    atla(sn: number) { for (let t = 0; t < sn; t += 1 / 30) kareFn(1 / 30); m.iste(); },
    durak(n: Durak) { if (n >= 2) o.gorevBitti = true; if (n >= 3) o.devralBitti = true; o.git(n, true); },
    basili(c: number, a: boolean) { basili[c] = a; }, kosu: () => ({ ...kosu, sonuc }), u(x: number) { o.uAyarla(x); kareFn(0.0001); m.iste(); }, v(x: number) { o.vAyarla(x); }, boz(x: number) { o.bozAyarla(x); },
    cizim: () => renderer.render(sahne, kamera), durum: () => ({ durak: o.durak, u: o.u, tj: o.tj, kirik: o.bozKirik }),
  };
  return m;
}
