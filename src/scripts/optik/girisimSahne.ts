// GİRİŞİMÖLÇER (Michelson), sahne (v0.29.0). Düzen: Osman'ın gönderdiği LIGO videosu (iki kol iki renk, altta dalgaların toplamı ve kayıt).
// Hesap dalga.ts'te. Tablada 1 birim 1 cm; ayna hareketi ve kütleçekim dalgası sahnede çok büyütülmüş.
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { sahneKur, THREE } from '../sahne3b';
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { tuvalHazirla, renkler, YAZI_HUD, guzelAdim } from '../sim/grafik';
import { ayrilirkenYap } from '../sayfa';
import { HIZ, ayna, cam, camKenari, isinMalzemesi, karisim, pirinc } from './gorunum';
import { BEYAZ, renk } from './optik';
import { adEtiketi, ayak, css, kadraj, kutu, lamba, ortam, torna, yokEt } from './parcalar';
import { civilti, dedektor, esFazBoyu, gerilme, gorunurluk, yolFarki } from './dalga';
import { GIRISIM_KURULUM, kabaUm } from './dalgaKurulum';

const OLCEK = 0.25, KOL = 13, MASA = -4, ALTIN = '#ffb648', MAVI = '#5ec8ff', KOYU = ['#ff8a10', '#1c9dff'], kes = (x: number, b: number) => x.toFixed(b).replace('.', ',').replace('-', '−');
/** LIGO: 4 km kol, tepe gerilme 10⁻²¹; ekranda görünsün diye yol farkı bu katla büyütülüyor */
const LIGO = { kol: 4000, h: 1e-21, sure: 0.22, yavas: 45 }, uzunluk = (um: number) => { const a = Math.abs(um); return a < 0.9995 ? `${kes(um * 1000, 0)} nm` : a < 100 ? `${kes(um, 2)} µm` : `${kes(um / 1000, 3)} mm`; };

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const S = sahneKur($('[data-sahne]'), { kamera: { konum: [0, -8, 5], hedef: [0, 0.6, 0] }, yakinlik: [2, 18] }), T = new THREE.Group(), G = new THREE.Group(); T.scale.setScalar(OLCEK); G.rotation.z = Math.PI / 4; S.sahne.add(T); T.add(G); // kollar V gibi açılsın diye 45° dönük
  const birak = ortam(S, T, 40, 31, MASA, 0, 4.2);
  let kr = GIRISIM_KURULUM.find((k) => k.id === kok.dataset.girisim)!; const D = { ...kr.p }; let gt = 0, yuru = false, degisti = false;
  const fark = () => kabaUm(D.kaba) + D.ince / 1000; // µm, kol 1 − kol 2

  // ---------- Düzenek ----------
  const yonlu = (g: THREE.Object3D, x: number, y: number, a: number) => { g.position.set(x, y, 0); g.rotation.z = a; return g; };
  const aynaKur = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(torna([[0, -0.03], [1.5, -0.03]]), ayna()), new THREE.Mesh(torna([[1.52, -0.03], [1.85, -0.03], [1.85, 0.6], [0.9, 0.85], [0, 0.85]]), pirinc()), ayak(-1.85, MASA)); return g; };
  const m1 = aynaKur(), m2 = aynaKur(); yonlu(m1, KOL, 0, 0); yonlu(m2, 0, KOL, Math.PI / 2); G.add(m1, m2);
  { const k = new THREE.BoxGeometry(2.6, 2.6, 2.6), a = new THREE.Mesh(k, cam('#9fd8ff', 0.12)), b = new THREE.Mesh(k, camKenari('#a8e4ff', 0.9)), e = new THREE.LineSegments(new THREE.EdgesGeometry(k), new THREE.LineBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.85 })), d = new THREE.Mesh(new THREE.PlaneGeometry(2.6 * Math.SQRT2, 2.6), cam('#d9f2ff', 0.28)); d.rotation.set(Math.PI / 2, 0, 0); const dg = new THREE.Group(); dg.add(d); dg.rotation.z = Math.PI / 4; a.renderOrder = 6; b.renderOrder = 7; G.add(a, b, e, dg, kutu(3, 3, 0.3, 0, 0, -1.5, pirinc()), ayak(-1.65, MASA)); }
  const lz = lamba(1.05); yonlu(lz, -7, 0, 0); G.add(lz, yonlu(ayak(-1, MASA, -1.4), -7, 0, 0));
  // Dedektör: desenin düştüğü yuvarlak ekran
  const dt = document.createElement('canvas'); dt.width = dt.height = 160; const dc = dt.getContext('2d')!, dT = new THREE.CanvasTexture(dt); dT.colorSpace = THREE.SRGBColorSpace; const ded = new THREE.Group(); { const e = new THREE.Mesh(new THREE.CircleGeometry(1.75, 64), new THREE.MeshBasicMaterial({ map: dT, side: THREE.DoubleSide })); e.rotation.y = -Math.PI / 2; e.position.x = -0.05; ded.add(e, new THREE.Mesh(torna([[1.75, -0.25], [2.02, -0.25], [2.15, -0.12], [2.15, 0.2], [2.02, 0.32], [1.75, 0.32], [1.75, -0.25]]), pirinc()), ayak(-2.15, MASA)); } yonlu(ded, 0, -7, -Math.PI / 2); G.add(ded);
  const adlar = new THREE.Group(); T.add(adlar); const r2 = Math.SQRT1_2;
  function adlariKur() { for (const x of [...adlar.children]) yokEt(x); const l = D.dalga; adlar.add(adEtiketi(D.isik === 'lazer' ? 'Lazer' : D.isik === 'led' ? 'LED' : 'Beyaz ışık', D.isik === 'beyaz' ? '' : l ? `${D.nm} nm, kızılötesi` : `${D.nm} nm`, -8 * r2 - 4.2, -8 * r2 + 0.6, MASA), adEtiketi('Dedektör', '', 7.6 * r2 + 3.4, -7.6 * r2 + 0.4, MASA), adEtiketi('Işın bölücü', '', 0, -1.6, MASA), adEtiketi('Ayna 1', l ? '4 km' : '', KOL * r2 + 3.2, KOL * r2 - 0.6, MASA, ALTIN), adEtiketi('Ayna 2', l ? '4 km' : 'oynayan ayna', -KOL * r2 - 0.4, KOL * r2 - 1.7, MASA, MAVI)); }

  // ---------- Işınlar: gidiş ve dönüş yan yana, kollar iki renk ----------
  const lm = isinMalzemesi(17), ln = new LineSegments2(new LineSegmentsGeometry(), lm); ln.frustumCulled = false; ln.renderOrder = 5; karisim(lm, true); G.add(ln); let uT = animAcik() ? 0 : 1e5;
  const RG = (h: string) => { const c = new THREE.Color(h).convertLinearToSRGB(); return [c.r, c.g, c.b]; };
  function isinlar(u1: number, u2: number, I: number) {
    const L = D.isik === 'beyaz' ? [1, 1, 1] : renk(D.nm > 700 ? 690 : D.nm).map((v) => 0.1 + 0.9 * v), a = RG(KOYU[0]), b = RG(KOYU[1]), e = 0.2, k1 = KOL + u1, k2 = KOL + u2, p: number[] = [], c: number[] = [], s: number[] = [];
    const ek = (x0: number, y0: number, x1: number, y1: number, r: number[], k: number, s0: number) => { p.push(x0, y0, 0, x1, y1, 0); c.push(...r.map((v) => v * k), ...r.map((v) => v * k)); s.push(s0, s0 + Math.hypot(x1 - x0, y1 - y0)); };
    ek(-7, 0, 0, 0, L, 1, 0); ek(0, -e, k1, -e, a, 0.75, 7); ek(k1, e, 0, e, a, 0.75, 7 + k1); ek(e, 0, e, k2, b, 0.75, 7); ek(-e, k2, -e, 0, b, 0.75, 7 + k2); if (I > 0.003) ek(0, 0, 0, -7, L, Math.sqrt(I), 7 + 2 * KOL); if (I < 0.997) ek(-0.0, 0.35, -7, 0.35, L, 0.55 * Math.sqrt(1 - I), 7 + 2 * KOL);
    const g = new LineSegmentsGeometry(); g.setPositions(p); g.setColors(c); g.setAttribute('instanceS', new THREE.InstancedBufferAttribute(new Float32Array(s), 2)); ln.geometry.dispose(); ln.geometry = g;
  }

  // ---------- Dedektördeki desen ----------
  const denge = [0, 1, 2].map((k) => 1 / BEYAZ.reduce((a, nm) => a + renk(nm)[k], 0)), rk = () => renk(D.nm > 700 ? 690 : D.nm).map((v) => 0.06 + 0.94 * v);
  const siddet = (d: number) => (D.isik === 'beyaz' ? BEYAZ.reduce((a, nm) => a + dedektor(nm, 3, d), 0) / BEYAZ.length : dedektor(D.nm, D.dnm, d));
  function desen(ek: number) {
    const n = 160, im = dc.createImageData(n, n), f = fark(), c = rk(), oto = D.dalga; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * 12, y = ((j + 0.5) / n - 0.5) * 12, r = Math.hypot(x, y), o = (j * n + i) * 4, g = Math.exp(-(r * r) / 26), d = oto ? ek : yolFarki(f, D.egim, x, y) + ek; let q: number[]; if (D.isik === 'beyaz') { q = [0, 0, 0]; for (const nm of BEYAZ) { const I = dedektor(nm, 3, d), e = renk(nm); for (let k = 0; k < 3; k++) q[k] += I * e[k] * denge[k]; } } else { const I = dedektor(D.nm, D.dnm, d); q = c.map((v) => v * I); } for (let k = 0; k < 3; k++) im.data[o + k] = 6 + 249 * Math.min(1, q[k] * g) ** 0.75; im.data[o + 3] = 255; } dc.putImageData(im, 0, 0); dT.needsUpdate = true;
    const [w, h] = tuvalHazirla(bg, bc); if (w) { bc.save(); bc.beginPath(); bc.arc(w / 2, h / 2, h / 2 - 3, 0, 7); bc.clip(); bc.imageSmoothingQuality = 'high'; bc.drawImage(dt, w / 2 - h / 2, 0, h, h); bc.restore(); bc.strokeStyle = '#d79a3c'; bc.lineWidth = 2.5; bc.beginPath(); bc.arc(w / 2, h / 2, h / 2 - 3, 0, 7); bc.stroke(); }
  }
  const bg = $<HTMLCanvasElement>('[data-goz]'), bc = bg.getContext('2d')!;

  // ---------- Göstergeler ----------
  const g1 = $<HTMLCanvasElement>('[data-toplam]'), c1 = g1.getContext('2d')!, g2 = $<HTMLCanvasElement>('[data-kayit]'), c2 = g2.getContext('2d')!; let faz = 0;
  function toplam(d: number) {
    const [w, h] = tuvalHazirla(g1, c1), r = renkler(); if (!w) return; const nm = D.nm, k = (2 * Math.PI) / (nm / 1000), g = D.isik === 'beyaz' ? gorunurluk(550, 300, d) : gorunurluk(nm, D.dnm, d), y1 = h * 0.3, y2 = h * 0.74, A = h * 0.17, x0 = 8, W = w - 16; c1.font = YAZI_HUD; c1.textAlign = 'left'; c1.fillStyle = r.soluk; c1.fillText('dedektöre dönen iki dalga', x0, 11); c1.fillText('toplamları', x0, h * 0.53);
    const ciz = (f: (u: number) => number, y0: number, renkK: string, kal: number) => { c1.strokeStyle = renkK; c1.lineWidth = kal; c1.beginPath(); for (let i = 0; i <= 200; i++) { const u = (i / 200) * 5 * Math.PI, v = y0 - f(u); i ? c1.lineTo(x0 + (W * i) / 200, v) : c1.moveTo(x0, v); } c1.stroke(); };
    c1.strokeStyle = r.cizgi; for (const y of [y1, y2]) { c1.beginPath(); c1.moveTo(x0, y); c1.lineTo(x0 + W, y); c1.stroke(); }
    const p = k * d + Math.PI; ciz((u) => A * Math.cos(u - faz), y1, ALTIN, 2); ciz((u) => A * Math.cos(u - faz + p), y1, MAVI, 2); const I = siddet(d); ciz((u) => A * 1.15 * Math.sqrt(I) * Math.cos(u - faz + p / 2) * Math.sign(Math.cos(p / 2) || 1), y2, '#ffffff', 2.4); if (g < 0.9) { c1.textAlign = 'right'; c1.fillStyle = r.soluk; c1.fillText(`aralarındaki uyum %${kes(g * 100, 0)}`, w - 8, h * 0.53); }
  }
  function egri(d: number) {
    const [w, h] = tuvalHazirla(g2, c2), r = renkler(); if (!w) return; const Lx = 10, Rx = w - 10, Y = (v: number) => h - 24 - v * (h - 44); c2.font = YAZI_HUD; c2.fillStyle = r.soluk; c2.strokeStyle = r.cizgi; c2.lineWidth = 1;
    if (D.dalga) { $('[data-kayitad]').textContent = 'KAYDEDİLEN IŞIK'; const n = 400, sn = LIGO.sure + 0.03, X = (t: number) => Lx + ((t + LIGO.sure) / sn) * (Rx - Lx); for (const t of [-0.2, -0.15, -0.1, -0.05, 0]) { c2.beginPath(); c2.moveTo(X(t), 14); c2.lineTo(X(t), h - 24); c2.stroke(); c2.textAlign = 'center'; c2.fillText(t ? `${kes(t, 2)} s` : 'birleşme', X(t), h - 8); } c2.strokeStyle = '#fff'; c2.lineWidth = 1.8; c2.beginPath(); const son = Math.min(gt, sn); for (let i = 0; i <= n; i++) { const t = (son * i) / n; const v = Y(siddet(yolG(t - LIGO.sure))); i ? c2.lineTo(X(t - LIGO.sure), v) : c2.moveTo(X(-LIGO.sure), v); } c2.stroke(); return; }
    $('[data-kayitad]').textContent = 'IŞIK, YOL FARKINA GÖRE'; const yar = D.isik === 'lazer' ? 1.4 : D.isik === 'led' ? 16 : 3, m = D.isik === 'lazer' ? d : 0, X = (v: number) => Lx + ((v - m + yar) / (2 * yar)) * (Rx - Lx); const ad = guzelAdim(2 * yar, 5); for (let v = Math.ceil((m - yar) / ad) * ad; v <= m + yar + 1e-9; v += ad) { const x = X(v); c2.beginPath(); c2.moveTo(x, 14); c2.lineTo(x, h - 24); c2.stroke(); c2.textAlign = x < 40 ? 'left' : x > w - 40 ? 'right' : 'center'; c2.fillText(Math.abs(m) > 50 ? `${v > m ? '+' : ''}${kes(v - m, 1)}` : kes(Math.abs(v) < 1e-9 ? 0 : v, 1), x, h - 8); }
    c2.textAlign = 'left'; c2.fillText(Math.abs(m) > 50 ? `µm, ${uzunluk(m)} çevresinde` : 'yol farkı (µm)', Lx, 10); c2.strokeStyle = D.isik === 'beyaz' ? '#fff' : css(D.nm); c2.lineWidth = 1.8; c2.beginPath(); for (let i = 0; i <= 900; i++) { const v = m - yar + (2 * yar * i) / 900; i ? c2.lineTo(X(v), Y(siddet(v))) : c2.moveTo(X(v), Y(siddet(v))); } c2.stroke(); if (Math.abs(d - m) <= yar) { c2.fillStyle = '#fff'; c2.beginPath(); c2.arc(X(d), Y(siddet(d)), 5, 0, 7); c2.fill(); }
  }
  /** Kütleçekim dalgasının ekrandaki yol farkı (µm): dedektörde en çok 1,1 dalga boyu */
  const yolG = (t: number) => gerilme(t) * 0.55 * (D.nm / 1000);
  function hepsi(agir = true) {
    const t = gt - LIGO.sure, d = D.dalga ? yolG(t) : 2 * fark(), I = siddet(d), sr = D.dalga ? gerilme(t) : 0, kay = D.dalga ? 0 : 0.9 * Math.tanh(fark() / 1.2); m1.position.x = KOL + sr * 0.8; m2.position.y = KOL - sr * 0.8 - kay * 0.6; m2.rotation.z = Math.PI / 2 + D.egim * 0.35; isinlar(sr * 0.8, -sr * 0.8 - kay * 0.6, I); if (agir) desen(D.dalga ? d : 0); toplam(d); egri(d);
    const L = D.isik === 'beyaz' ? esFazBoyu(550, 300) : esFazBoyu(D.nm, D.dnm); let s = '';
    if (D.dalga) s = t < -0.004 ? `Dalga geçerken bir kol uzuyor, öteki kısalıyor. Şu anki frekans ${kes(civilti(-t), 0)} Hz. Gerçek değişim ${'4 · 10⁻¹⁸ m'}, protonun çapının yaklaşık 400'de biri.` : t < 0.03 ? 'Birleşme anı: titreşim hızlanıp birden sönüyor.' : 'Kayıt bitti. Hızlanarak yükselen bu titreşime cıvıltı (chirp) deniyor.';
    else if (D.isik !== 'lazer' && gorunurluk(D.isik === 'beyaz' ? 550 : D.nm, D.dnm, d) < 0.06) s = `Yol farkı ${uzunluk(d)}, bu ışığın eş fazlılık boyu ${uzunluk(L)}. Dalgalar artık birbirini tutmuyor, saçaklar silindi.`;
    else if (D.egim > 0.02) s = `Ayna biraz eğik: yol farkı soldan sağa değişiyor, ${D.isik === 'beyaz' ? 'yalnız sıfırın yakınında renkli' : 'düz'} saçaklar çıkıyor.`;
    else if (Math.abs(fark()) > 150) s = `Kollar ${uzunluk(fark())} farklı. Yol farkı yöne göre değiştiği için halkalar var. Kol farkı büyüdükçe merkezden yeni halkalar çıkıyor.`;
    else s = I < 0.02 ? 'İki dalga tam ters geliyor ve birbirini söndürüyor: dedektör karanlık, ışık lazere geri dönüyor.' : I > 0.98 ? 'İki dalga üst üste: dedektör en parlak. Aynayı yalnız çeyrek dalga boyu oynatmak yetti.' : `Yol farkı ${uzunluk(d)}. Dedektöre gelen ışık %${kes(I * 100, 0)}.`;
    const e = $('[data-cumle]'); if (e.textContent !== s) e.textContent = s; $('[data-durum]').textContent = D.dalga ? `${LIGO.yavas} kat yavaş` : `yol farkı ${uzunluk(d)}`;
    const v: Record<string, string> = { kaba: uzunluk(kabaUm(D.kaba)), ince: `${kes(D.ince, 0)} nm`, egim: `${kes(D.egim, 2)} mrad`, dnm: `${D.dnm < 0.1 ? kes(D.dnm, 3) : kes(D.dnm, 0)} nm`, nm: `${D.nm} nm` }; for (const i of kok.querySelectorAll<HTMLInputElement>('input[data-g]')) { const k = i.dataset.g as 'kaba' | 'ince' | 'egim' | 'nm'; if (document.activeElement !== i) i.value = String(D[k]); $(`[data-o="${k}"]`).textContent = v[k]; i.disabled = D.dalga; } $<HTMLSelectElement>('[data-isik]').value = D.isik; $<HTMLSelectElement>('[data-isik]').disabled = D.dalga; $('[data-satir="nm"]').style.display = D.isik === 'beyaz' || D.dalga ? 'none' : ''; $('[data-yuru]').hidden = D.dalga; $('[data-yeni]').hidden = !D.dalga; $('[data-yuru]').setAttribute('aria-pressed', String(yuru)); S.iste();
  }
  let kare = 0; const iste = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; hepsi(); }); };
  const serit = () => kok.querySelectorAll<HTMLElement>('[data-kur]').forEach((b) => b.setAttribute('aria-pressed', String(!degisti && b.dataset.kur === kr.id)));
  const BAK: Record<string, [number, number, number]> = { egik: [0, -1, 0.62], ust: [0, -0.02, 1], yan: [0.75, -1, 0.22] }; let bak = 'egik'; const kad = (s?: number) => kadraj(S, BAK[bak], [0, (bak === 'ust' ? 2 : -0.4) * OLCEK, bak === 'ust' ? 0 : -0.25], 3.3, bak === 'ust' ? 2.75 : 2.05, s);
  let ara = 0; const dongu = donguKur({ eleman: $('[data-sahne]'), adim: (dt) => { if (!animAcik()) return; uT += dt * HIZ; if (uT > 5e4) uT = 1e4; lm.uniforms.uT.value = uT; faz = (faz + dt * 3) % (2 * Math.PI); ara++; if (D.dalga) { gt += dt / LIGO.yavas; if (gt > LIGO.sure + 0.09) gt = 0; hepsi(ara % 2 === 0); } else if (yuru) { D.ince += dt * 110; if (D.ince > 1000) D.ince = -1000; hepsi(ara % 2 === 0); } else { toplam(2 * fark()); S.iste(); } } });
  kok.addEventListener('input', (o) => { const e = o.target as HTMLInputElement, k = e.dataset.g as 'kaba' | 'ince' | 'egim' | 'nm' | undefined; if (k) { D[k] = Number(e.value); if (k === 'ince') yuru = false; } else if (e.hasAttribute('data-isik')) { D.isik = e.value as typeof D.isik; D.dnm = D.isik === 'lazer' ? 0.002 : D.isik === 'led' ? 20 : 300; if (D.isik === 'beyaz') D.nm = 550; adlariKur(); } else return; degisti = true; serit(); if (k === 'nm') adlariKur(); iste(); });
  kok.addEventListener('click', (o) => { const b = (o.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; if (b.dataset.kur) { kr = GIRISIM_KURULUM.find((k) => k.id === b.dataset.kur)!; Object.assign(D, kr.p); yuru = degisti = false; gt = animAcik() ? 0 : LIGO.sure + 0.03; adlariKur(); serit(); iste(); } else if (b.dataset.bak) { bak = b.dataset.bak; kad(); } else if (b.hasAttribute('data-yuru')) { yuru = !yuru; degisti = true; serit(); iste(); } else if (b.hasAttribute('data-yeni')) { gt = 0; iste(); } else if (b === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); } });
  const tam = $<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled; const tamD = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; setTimeout(() => kad(0.4), 120); }; document.addEventListener('fullscreenchange', tamD);
  const boyut = new ResizeObserver(iste); boyut.observe(g1); boyut.observe(g2); boyut.observe(bg);
  ayrilirkenYap(() => { cancelAnimationFrame(kare); dongu.durdur(); boyut.disconnect(); document.removeEventListener('fullscreenchange', tamD); yokEt(T); lm.dispose(); dT.dispose(); birak(); S.yokEt(); });
  if (!animAcik()) gt = LIGO.sure + 0.03; adlariKur(); serit(); iste(); requestAnimationFrame(() => kad(0.01));
}
