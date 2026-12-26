// IŞIK HIZINA YAKLAŞAN TREN, sahne (v0.46.0). Hesap hesap.ts'te; nesneler trenDunya.ts'te. Burada durum, düğmeler, sürgü, saatler ve kartlar.
// Zaman ölçeği SABİT: sahnenin 1 saniyesi gerçeğin YAVASLATMA'da biri (100 ns). Hız değişince bu değişmez.
import { sahneKur, THREE } from '../sahne3b';
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { hudKutusu, hudYaz } from '../gorsel/hud';
import * as G from '../astronomi/gokyuzu.ts';
import { anSec } from '../astronomi/rasat-an.ts';
import * as H from './hesap';
import { KOS, L0, SaatTahtasi, dunyaParcalari, ortakKur, tabelaDokusu, trenParcalari, yildizGuncelle, yildizlariHazirla, yildizNoktalari, type Yildiz } from './trenDunya';

const YER = { enlem: 39.93, boylam: 32.86 }, VAR = { x: 330, ctSerbest: 500 };
const tr = (x: number, b = 2) => x.toFixed(b).replace('.', ',').replace('-', '−');
const nsYaz = (m: number) => `${tr((m / H.C) * 1e9, 1)} ns`;
type Gor = 'peron' | 'tren'; type Mod = 'iki' | 'olculen' | 'gorunen';
const KAMERA: Record<Gor, { konum: [number, number, number]; hedef: [number, number, number]; fov: number }> = {
  peron: { konum: [0, -27, 2.9], hedef: [0, 0, 2.6], fov: 64 }, tren: { konum: [12.5, -0.9, 2.7], hedef: [12.5, -16, 2.5], fov: 78 },
};
const HIZ_BASLANGIC = 0.8;

export async function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const S = sahneKur($('[data-sahne]'), { kamera: { konum: KAMERA.peron.konum, hedef: KAMERA.peron.hedef, gorusAcisi: KAMERA.peron.fov }, yakinlik: [2, 140] });
  S.kamera.far = 4000; S.kamera.updateProjectionMatrix();
  S.sahne.children.filter((n) => (n as THREE.Light).isLight).forEach((n) => S.sahne.remove(n));
  S.kontrol.enablePan = false;

  // ---------- Durum ----------
  const D = { b: HIZ_BASLANGIC, gam: H.gamma(HIZ_BASLANGIC), gor: 'peron' as Gor, ct: 0, oyna: animAcik(), kat: { varis: true, renk: true, sapma: true }, mod: 'iki' as Mod, bolme: 0.5, sec: null as null | { px: number; py: number } };
  D.ct = (-60) / D.b;
  const vT = { vel: { value: D.b }, gam: { value: D.gam } }, vD = { vel: { value: 0 }, gam: { value: 1 } };
  const ORT = ortakKur();

  // ---------- Nesneler ----------
  const tabela = tabelaDokusu();
  const parcalar = [...trenParcalari(ORT, vT), ...dunyaParcalari(ORT, vD, tabela)];
  const saatler = [
    new SaatTahtasi(ORT, vT, 'ÖN SAAT', 'tren', [L0 / 2, -2.6, 3.7], '#f0bd6a'), new SaatTahtasi(ORT, vT, 'ARKA SAAT', 'tren', [-L0 / 2, -2.6, 3.7], '#ff8f6b'),
    new SaatTahtasi(ORT, vD, 'PERON B', 'dunya', [100, -3.4, 3.7], '#8fb8ff'), new SaatTahtasi(ORT, vD, 'PERON A', 'dunya', [-100, -3.4, 3.7], '#8fb8ff'),
  ];
  // Her saatin iki tahtası var: biri "ölçülen" geçişinde, biri "görünen" geçişinde çizilir.
  const tahta = saatler.map((s) => { const g = new SaatTahtasi(ORT, s.grup === 'tren' ? vT : vD, s.ad, s.grup, s.q, s.renk); return { olc: s, gor: g }; });
  const kutular: { mesh: THREE.Object3D; mod: 0 | 1 | 2 }[] = parcalar.map((p) => ({ mesh: p.mesh, mod: 2 }));
  for (const t of tahta) { kutular.push({ mesh: t.olc.mesh, mod: 0 }, { mesh: t.gor.mesh, mod: 1 }); }
  // Far demeti: temsilî. Görünen geçişte kayma açıldıysa ışık sapması yüzünden daralır.
  const demet = (mod: 0 | 1) => {
    const a = 24 * Math.PI / 180, g = new THREE.ConeGeometry(Math.tan(a) * 150, 150, 40, 14, true); g.rotateZ(Math.PI / 2); g.translate(75, 0, 0);
    const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < g.attributes.position.count; i++) { const f = (1 - g.attributes.position.getX(i) / 150) ** 3; c.set([1 * f, 0.93 * f, 0.78 * f], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.userData.a0 = a; kutular.push({ mesh: m, mod }); return m;
  };
  const demetO = demet(0), demetG = demet(1);
  const kutuTum = new THREE.Group(); for (const k of kutular) kutuTum.add(k.mesh); S.sahne.add(kutuTum);

  // ---------- Yıldızlar (gerçek göğün Ankara'daki hali) ----------
  let yildiz: Yildiz[] = [], yO: THREE.Points | null = null, yG: THREE.Points | null = null;
  try {
    const ham = await (await fetch(kok.dataset.veri!)).json();
    yildiz = yildizlariHazirla(ham, anSec(Date.now(), YER).ms, YER, G);
    yO = yildizNoktalari(yildiz); yG = yildizNoktalari(yildiz); S.sahne.add(yO, yG);
  } catch { /* yıldızlar yüklenmezse sahne onlarsız çalışır */ }

  // ---------- Yazıları, kutuları, kartları bul ----------
  const hudKap = $('[data-hud]'); hudKap.append(hudKutusu('Anlık', [{ ad: 'hız', id: 'hiz', sonuc: true }, { ad: 'γ', id: 'gam' }, { ad: 'tren boyu', id: 'boy' }, { ad: 'pozlama', id: 'poz' }]));
  const hizK = $<HTMLInputElement>('[data-hiz]'), konumK = $<HTMLInputElement>('[data-konum]'), bolmeEl = $('[data-bolme]'), ustT = $<HTMLCanvasElement>('[data-ust]'), uc = ustT.getContext('2d')!, secEl = $('[data-secim]');
  const saatEl = $('[data-saatler]'), eslT = $<HTMLCanvasElement>('[data-esleme]'), ec = eslT.getContext('2d')!, oynaB = $<HTMLButtonElement>('[data-oyna]');

  // ---------- Hesap: saatler ve gecikmiş zaman ----------
  const kam = () => S.kamera.position;
  const vel = (g: 'tren' | 'dunya') => (g === 'tren' ? vT.vel.value : vD.vel.value), gam = (g: 'tren' | 'dunya') => (g === 'tren' ? vT.gam.value : vD.gam.value);
  /** Gecikmiş ct: q noktasının görünüşte yola çıktığı an (kamera çerçevesinde). */
  const cte = (g: 'tren' | 'dunya', q: [number, number, number]) => { const A = q[0] / gam(g) - kam().x, h = Math.hypot(q[1] - kam().y, q[2] - kam().z); return H.gecikmisZaman(D.ct, A, h, vel(g)); };
  /** Bir saatin okuması (m): yerel zamanı ct_e. Trendeki saatler tren çerçevesinde eş zamanlı kurulmuş: τ = t/γ − β s. Peronunkiler: t. */
  const okuma = (s: SaatTahtasi, t: number) => {
    const b = D.b;
    if (D.gor === 'peron') return s.grup === 'tren' ? t / D.gam - b * s.q[0] : t;
    return s.grup === 'tren' ? t : t / D.gam + b * s.q[0];
  };
  const saatDurum = () => saatler.map((s) => ({ ad: s.ad, olc: okuma(s, D.ct), gor: okuma(s, D.kat.varis ? cte(s.grup, s.q) : D.ct) }));

  // ---------- Uygulama ----------
  const betaDurumu = () => {
    const b = D.b, g = D.gam;
    if (D.gor === 'peron') { vT.vel.value = b; vT.gam.value = g; vD.vel.value = 0; vD.gam.value = 1; } else { vT.vel.value = 0; vT.gam.value = 1; vD.vel.value = -b; vD.gam.value = g; }
  };
  const kameraKur = () => { const k = KAMERA[D.gor]; S.kamera.position.set(...k.konum); S.kontrol.target.set(...k.hedef); S.kamera.fov = k.fov; S.kamera.updateProjectionMatrix(); S.kontrol.maxDistance = D.gor === 'peron' ? 140 : 90; S.kontrol.update(); };
  /** Pozlama (kamera ayarı, fizik değil). Perondayken sabit: dünya referans, tren yaklaşırken beyaza, uzaklaşırken karanlığa gider. Trendeyken peron hareketli olduğu için ekranın ortasındaki yüzeyin D⁴'üne göre otomatik ayarlanır. */
  const pozlama = () => {
    if (!D.kat.renk || D.gor === 'peron') return 1;
    const f = new THREE.Vector3(); S.kamera.getWorldDirection(f); const Dc = 1 / (vD.gam.value * (1 + vD.vel.value * f.x));
    return Math.min(100, Math.max(1 / 2000, Dc ** 4));
  };
  const yildizYenile = () => {
    if (!yO || !yG) return; const b = D.gor === 'tren' ? D.b : 0;
    yildizGuncelle(yO, yildiz, 0, false, false, 1, devicePixelRatio);
    yildizGuncelle(yG, yildiz, b, D.kat.sapma, D.kat.renk && D.gor === 'tren', 1 / pozlama(), devicePixelRatio);
  };
  S.kontrol.addEventListener('change', () => { yildizYenile(); });
  const hudGuncelle = () => {
    hudYaz(kok, { hiz: `${tr(D.b, 3)} c`, gam: tr(D.gam, 3), boy: `${tr(L0 / D.gam, 1)} m`, poz: D.gor === 'peron' ? 'sabit' : pozlama() >= 1 ? `÷ ${tr(pozlama(), 1)}` : `× ${tr(1 / pozlama(), 0)}`});
    $('[data-hizyaz]').textContent = `β = ${tr(D.b, 3)} · ${tr(D.b * H.C / 1000, 0)} km/s · γ = ${tr(D.gam, 3)}`;
    $('[data-uzunluk]').textContent = `Tren: kendi boyu ${L0} m, perondan ölçülen ${tr(L0 / D.gam, 1)} m`;
    const dt = saatDurum();
    saatEl.innerHTML = `<table class="gl-saat"><thead><tr><th></th><th>ölçülen</th><th>görünen</th></tr></thead><tbody>${dt.map((s) => `<tr><th>${s.ad}</th><td>${nsYaz(s.olc)}</td><td>${nsYaz(s.gor)}</td></tr>`).join('')}</tbody></table>`;
    tahta.forEach((t, i) => { t.olc.yaz(tr((dt[i].olc / H.C) * 1e9, 1), 'ns'); t.gor.yaz(tr((dt[i].gor / H.C) * 1e9, 1), 'ns'); });
  };
  function guncelle() {
    ORT.uCt.value = D.ct; ORT.uVaris.value = D.kat.varis ? 1 : 0; ORT.uRenk.value = D.kat.renk ? 1 : 0;
    betaDurumu(); yildizYenile(); hudGuncelle(); ustCiz();
    const ctB = D.b > 0.001 ? D.b * D.ct : D.ct, f = D.b > 0.001 ? VAR.x : VAR.ctSerbest; konumK.value = String(Math.round((ctB / f) * 1000));
    oynaB.setAttribute('aria-pressed', String(D.oyna)); oynaB.textContent = D.oyna ? 'Dur' : 'Oynat'; S.iste();
  }

  // ---------- Çizim geçişleri (ölçülen / görünen yan yana) ----------
  const gercek = S.renderer.render.bind(S.renderer);
  const gecis = (m: 0 | 1) => {
    ORT.uMode.value = m; for (const k of kutular) k.mesh.visible = k.mod === 2 || k.mod === m;
    // Far demeti: apeks farın yeri (ölçülen: aynı anda; görünen: gecikmiş), açısı: ölçülende kendi yarı açısı, görünende ışık sapmasıyla
    const lamba: [number, number, number] = [L0 / 2, 0, 1.95], d = m ? demetG : demetO, a0 = d.userData.a0 as number;
    const x = m && D.kat.varis ? lamba[0] / vT.gam.value + vT.vel.value * cte('tren', lamba) : lamba[0] / vT.gam.value + vT.vel.value * D.ct;
    d.position.set(x, 0, 1.95); const a = m && D.kat.sapma && D.gor === 'peron' ? H.huzmeYariAcisi(D.b, a0) : a0; d.scale.set(1, Math.tan(a) / Math.tan(a0), Math.tan(a) / Math.tan(a0));
    ORT.uPoz.value = m && D.gor === 'peron' ? 1 / pozlama() : m ? 1 / pozlama() : 1;
    if (yO && yG) { yO.visible = m === 0; yG.visible = m === 1; (m ? yG : yO).position.copy(S.kamera.position); }
  };
  S.renderer.render = (sc, kmr) => {
    const r = S.renderer, b = r.getSize(new THREE.Vector2()), x = Math.round(b.x * D.bolme);
    if (D.mod === 'iki') {
      r.setScissorTest(true);
      r.setScissor(0, 0, x, b.y); gecis(0); gercek(sc, kmr);
      r.setScissor(x, 0, b.x - x, b.y); gecis(1); gercek(sc, kmr);
      r.setScissorTest(false);
    } else { gecis(D.mod === 'olculen' ? 0 : 1); gercek(sc, kmr); }
  };

  // ---------- Üstten bakış kartı ----------
  const sozcu = () => ({ nesne: D.gor === 'peron' ? ('tren' as const) : ('dunya' as const), b: D.gor === 'peron' ? D.b : -D.b });
  function ustCiz() {
    const [w, h] = tuvalHazirla(ustT, uc), r = renkler(); if (!w) return;
    const aralik = D.gor === 'peron' ? 170 : 170, X = (x: number) => w / 2 + ((x - kam().x * 0) / aralik) * (w / 2 - 14), yu = D.gor === 'peron' ? -31 : -9, Y = (y: number) => 18 + ((6 - y) / (6 - yu)) * (h - 44);
    uc.clearRect(0, 0, w, h); uc.font = YAZI_HUD; uc.textBaseline = 'middle';
    // ray ve peron
    uc.strokeStyle = r.cizgi; uc.lineWidth = 1; uc.beginPath(); uc.moveTo(10, Y(0)); uc.lineTo(w - 10, Y(0)); uc.stroke();
    uc.fillStyle = r.soluk; uc.textAlign = 'left'; uc.fillText('ray', 12, Y(0) - 9); uc.fillText('peron', 12, Y(-14));
    const { nesne, b } = sozcu(), gm = D.gor === 'peron' ? D.gam : D.gam;
    const kx = D.gor === 'peron' ? 0 : 0, ky = kam().y;
    // Ölçülen yer: nesnenin merkezi b·ct, boyu kısalmış. Görünen: uç noktaların ve merkezin gecikmiş yerleri
    const ay = (qx: number) => { const q: [number, number, number] = [qx, 0, 2]; const a = qx / gm, te = cte(nesne, q); return { olc: a + b * D.ct, gor: a + b * (D.kat.varis ? te : D.ct) }; };
    const uclar = [-L0 / 2, L0 / 2].map(ay), mer = ay(0);
    if (D.gor === 'peron') {
      const ox = uclar.map((u) => u.olc), gx = uclar.map((u) => u.gor);
      uc.fillStyle = 'rgba(143,184,255,0.55)'; uc.fillRect(X(ox[0]), Y(1.4), X(ox[1]) - X(ox[0]), Y(-1.4) - Y(1.4));
      uc.setLineDash([4, 3]); uc.strokeStyle = r.vurgu; uc.lineWidth = 1.4; uc.strokeRect(X(gx[0]), Y(2.2), X(gx[1]) - X(gx[0]), Y(-2.2) - Y(2.2)); uc.setLineDash([]);
      uc.strokeStyle = 'rgba(240,189,106,0.55)'; uc.beginPath(); uc.moveTo(X(kx), Y(ky)); uc.lineTo(X(gx[0]), Y(0)); uc.moveTo(X(kx), Y(ky)); uc.lineTo(X(gx[1]), Y(0)); uc.stroke();
      uc.fillStyle = r.vurgu; uc.fillRect(X(mer.gor) - 1.5, Y(0) - 1.5, 3, 3);
    } else {
      // Trende: peronun lambaları (30 m aralıklı) ölçülen ve görünen yerleriyle
      for (let w0 = -630; w0 <= 630; w0 += 30) { const p = ay(w0); if (Math.abs(p.olc) > aralik) continue; uc.fillStyle = 'rgba(143,184,255,0.7)'; uc.fillRect(X(p.olc) - 1.5, Y(-3.4) - 1.5, 3, 3); if (D.kat.varis && Math.abs(p.gor) < aralik) { uc.strokeStyle = r.vurgu; uc.strokeRect(X(p.gor) - 3.5, Y(-3.4) - 3.5, 7, 7); } }
    }
    // kamera
    uc.fillStyle = '#fff'; uc.beginPath(); uc.arc(X(kx), Y(ky), 4, 0, 7); uc.fill(); uc.textAlign = 'center'; uc.fillStyle = r.soluk; uc.fillText(D.gor === 'peron' ? 'sen (peronda)' : 'sen (trende)', X(kx), Y(ky) + 14);
    // seçilen piksel
    if (D.sec) { uc.strokeStyle = '#ff8f6b'; uc.lineWidth = 1.2; uc.beginPath(); uc.arc(X(D.sec.px), Y(D.sec.py), 6, 0, 7); uc.stroke(); }
    uc.textAlign = 'right'; uc.fillStyle = r.soluk; uc.fillText(D.gor === 'peron' ? 'dolu: ölçülen · kesikli: görünen (ışığın çıktığı yer)' : 'nokta: ölçülen · kare: görünen', w - 10, h - 8);
    uc.textAlign = 'left'; uc.fillText('← batı   doğu →', 10, h - 8);
  }

  // ---------- Saatleri eşle: Einstein'ın ışık sinyaliyle eş zamanlama ----------
  let esT = -1, esKare = 0;
  function eslCiz(f: number) {
    const [w, h] = tuvalHazirla(eslT, ec), r = renkler(); if (!w) return; ec.clearRect(0, 0, w, h); ec.font = YAZI_HUD; ec.textBaseline = 'middle';
    const b = D.b, g = D.gam, ell = L0 / (2 * g), X = (x: number) => w / 2 + (x / (L0 * 0.7)) * (w / 2 - 20), ctMax = (L0 / 2) / (1 - b) * 1.02, ct = f * ctMax, Yr = h * 0.5;
    // Perondan: ışık orta saatin çıkış yerinden (x = 0, ct = 0) yayılıyor; tren b hızıyla gidiyor.
    const orta = b * ct, arka = -ell + b * ct, on = ell + b * ct;
    ec.fillStyle = 'rgba(143,184,255,0.5)'; ec.fillRect(X(arka), Yr - 10, X(on) - X(arka), 20);
    ec.strokeStyle = r.vurgu; ec.lineWidth = 2; ec.beginPath(); ec.moveTo(X(0), Yr + 28); ec.lineTo(X(-ct), Yr + 28); ec.moveTo(X(0), Yr + 28); ec.lineTo(X(ct), Yr + 28); ec.stroke();
    const tArka = ell / (1 + b), tOn = ell / (1 - b); ec.textAlign = 'center'; ec.fillStyle = '#fff';
    ec.fillText('arka saat', X(arka), Yr - 24); ec.fillText('ön saat', X(on), Yr - 24); ec.fillStyle = r.soluk; ec.fillText('orta saat: ışığı buradan yolladı', X(0), Yr + 46);
    ec.fillStyle = ct >= tArka ? r.vurgu : r.soluk; ec.textAlign = 'left'; ec.fillText(ct >= tArka ? `arka saat ışığı aldı: peronda ${nsYaz(tArka)}` : 'arka saat ışığı bekliyor', 12, 14);
    ec.fillStyle = ct >= tOn ? r.vurgu : r.soluk; ec.fillText(ct >= tOn ? `ön saat ışığı aldı: peronda ${nsYaz(tOn)}` : 'ön saat ışığı bekliyor', 12, 32);
    ec.fillStyle = r.soluk; ec.textAlign = 'left'; ec.fillText(`trene göre ikisi de ${nsYaz(L0 / 2)} sonra`, 12, 50); void orta;
  }
  function eslBasla() {
    esT = 0; cancelAnimationFrame(esKare); let son = performance.now();
    const adim = (t: number) => { esT += Math.min(0.05, (t - son) / 1000) / 5; son = t; eslCiz(Math.min(1, esT)); if (esT < 1 && animAcik()) esKare = requestAnimationFrame(adim); else eslCiz(1); };
    esKare = requestAnimationFrame(adim);
  }

  // ---------- Seçim: piksel → ışığın çıktığı yer ----------
  function sec(ox: number, oy: number) {
    const b = $('[data-sahne]').getBoundingClientRect(), gX = ox - b.left, ndc = new THREE.Vector2((gX / b.width) * 2 - 1, -((oy - b.top) / b.height) * 2 + 1);
    if (D.mod === 'olculen' || (D.mod === 'iki' && gX < b.width * D.bolme)) { secEl.textContent = 'Burası ölçülen görüntü: ışığın yolculuğu hesaba katılmıyor, her şey aynı anda. Işığın çıktığı yeri görmek için görünen tarafa tıkla.'; return; }
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, S.kamera); const d = rc.ray.direction, c = S.kamera.position, { nesne, b: bo } = sozcu();
    const dz = D.gor === 'peron' ? d.y : d.z, s = D.gor === 'peron' ? (-KOS.yan - c.y) / dz : (KOS.taban - c.z) / dz;
    if (!(s > 0) || !Number.isFinite(s)) { secEl.textContent = D.gor === 'peron' ? 'Işın trenin yan yüzüne varmıyor.' : 'Işın peron zeminine varmıyor.'; return; }
    const P = c.clone().addScaledVector(d, s), cteT = D.kat.varis ? D.ct - s : D.ct, q = D.gam * (P.x - bo * cteT), Dc = D.kat.renk ? 1 / (D.gam * (1 + bo * d.x)) : 1, simdi = q / D.gam + bo * D.ct;
    D.sec = { px: P.x, py: P.y };
    const ne = nesne === 'tren' ? 'trenin' : 'peronun';
    secEl.textContent = `Bu pikselde görünen ışık ${tr((s / H.C) * 1e9, 1)} ns önce çıktı (${tr(s, 1)} m yol). Çıktığı an ${ne} bu noktası x = ${tr(P.x, 1)} m'deydi; ${ne} kendi çerçevesindeki yeri ${tr(q, 1)} m. Şimdi ise o nokta x = ${tr(simdi, 1)} m'de. Renk çarpanı D = ${tr(Dc, 2)}${Dc > 1.05 ? ' (maviye kaymış)' : Dc < 0.95 ? ' (kırmızıya kaymış)' : ''}.`;
    ustCiz();
  }

  // ---------- Olaylar ----------
  const betaAyarla = (b: number) => { const pos = D.b > 0.001 ? D.b * D.ct : 0; D.b = b; D.gam = H.gamma(b); if (b > 0.001) D.ct = pos / b; guncelle(); };
  kok.addEventListener('input', (o) => {
    const e = o.target as HTMLInputElement;
    if (e === hizK) betaAyarla(H.kaydiriciBeta(Number(e.value) / 1000));
    else if (e === konumK) { const f = Number(e.value) / 1000; D.ct = D.b > 0.001 ? (f * VAR.x) / D.b : f * VAR.ctSerbest; guncelle(); }
    else if (e.dataset.kat) { D.kat[e.dataset.kat as 'varis' | 'renk' | 'sapma'] = e.checked; guncelle(); }
  });
  const dugme = (k: string) => kok.querySelector<HTMLElement>(`[${k}]`);
  kok.addEventListener('click', (o) => {
    const t = (o.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return;
    if (t.dataset.gor) { D.gor = t.dataset.gor as Gor; D.sec = null; secEl.textContent = ''; kok.querySelectorAll('[data-gor]').forEach((x) => x.setAttribute('aria-pressed', String(x === t))); kameraKur(); guncelle(); }
    else if (t.dataset.mod) { D.mod = t.dataset.mod as Mod; kok.querySelectorAll('[data-mod]').forEach((x) => x.setAttribute('aria-pressed', String(x === t))); bolmeEl.hidden = D.mod !== 'iki'; $('[data-etiket-sol]').hidden = D.mod === 'gorunen'; $('[data-etiket-sag]').hidden = D.mod === 'olculen'; S.iste(); }
    else if (t.hasAttribute('data-oyna')) { D.oyna = !D.oyna; dongu[D.oyna ? 'baslat' : 'durdur'](); guncelle(); }
    else if (t.hasAttribute('data-esle')) eslBasla();
    else if (t.hasAttribute('data-sifir')) { D.ct = D.b > 0.001 ? -VAR.x / D.b * 0.2 : 0; guncelle(); }
  });
  void dugme;
  // sürgü
  let surukle = false; bolmeEl.addEventListener('pointerdown', (o) => { surukle = true; bolmeEl.setPointerCapture(o.pointerId); o.stopPropagation(); });
  bolmeEl.addEventListener('pointermove', (o) => { if (!surukle) return; const b = $('[data-sahne]').getBoundingClientRect(); D.bolme = Math.min(0.97, Math.max(0.03, (o.clientX - b.left) / b.width)); bolmeEl.style.left = `${D.bolme * 100}%`; S.iste(); });
  bolmeEl.addEventListener('pointerup', () => { surukle = false; });
  bolmeEl.addEventListener('keydown', (o) => { if (o.key === 'ArrowLeft' || o.key === 'ArrowRight') { D.bolme = Math.min(0.97, Math.max(0.03, D.bolme + (o.key === 'ArrowLeft' ? -0.03 : 0.03))); bolmeEl.style.left = `${D.bolme * 100}%`; S.iste(); o.preventDefault(); } });
  // tıklama (sürüklemeden)
  let bas: [number, number] | null = null; const sah = $('[data-sahne]');
  sah.addEventListener('pointerdown', (o) => { bas = [o.clientX, o.clientY]; }); sah.addEventListener('pointerup', (o) => { if (bas && Math.hypot(o.clientX - bas[0], o.clientY - bas[1]) < 4 && !(o.target as HTMLElement).closest('[data-bolme]')) sec(o.clientX, o.clientY); bas = null; });
  const boyut = new ResizeObserver(() => { ustCiz(); eslCiz(Math.min(1, Math.max(0, esT))); S.iste(); }); boyut.observe(ustT); boyut.observe(eslT);

  // ---------- Döngü ----------
  const dongu = donguKur({
    eleman: kok, otomatik: D.oyna,
    adim: (dt) => {
      D.ct += H.SAHNE_ISIK_HIZI * dt;
      if (D.b > 0.001) { if (D.b * D.ct > VAR.x) D.ct = -VAR.x / D.b; } else if (D.ct > VAR.ctSerbest) D.ct = -VAR.ctSerbest;
      guncelle();
    },
  });
  ayrilirkenYap(() => { dongu.durdur(); cancelAnimationFrame(esKare); boyut.disconnect(); S.renderer.render = gercek; kutuTum.traverse((n) => { const m = n as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }); yO?.geometry.dispose(); yG?.geometry.dispose(); tabela.dispose(); S.yokEt(); });

  hizK.value = String(Math.round(H.betaKaydirici(D.b) * 1000)); kameraKur(); guncelle(); eslCiz(0);
  void dongu;
}
