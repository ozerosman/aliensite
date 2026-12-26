// TEK KÜBİT · BLOCH KÜRESİ (v0.48.0): 3B sahne, grafikler, düğmeler. Hesap kubit-fizik.ts'te (testli).
// Küre: kuzey kutbu |0⟩ taban durum, güney kutbu |1⟩ uyarılmış durum (sahnede her zaman yazılı).
// Dönen çerçeve: ok, sürücüyle aynı hızda dönen çerçevede çizilir (Δ = 0 ise durgun). "Dışarıdan bak"ta tüm çerçeve z etrafında döndürülür.
// Zaman iki saatte akar: darbeler nanosaniye, bekleme mikrosaniye. İkisi de ekranda saniyelere yayılır, oranı HUD'da yazılı.
import * as K from './kubit-fizik.ts';
import { donguKur } from '../sim/dongu';
import { hudYaz } from '../gorsel/hud';
import { olcekRengi, sozlukRenkleri } from '../gorsel/renkler';
import { sahneKur, camCisim, etiket, THREE } from '../sahne3b';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';
import { ondalik } from '../elektronik/direnc-fizik.ts';

const F_Q = 4.97; // GHz, sahnedeki transmon (kubit-degerler.ts 'f-sahne')
const T_EKRAN_DARBE = 1.4, T_EKRAN_BEKLE = 2.4; // s: bir darbe ve bir bekleme ekranda bu kadar sürer
const F_GORUNEN = 2; // tur/s: "dışarıdan bak"ta çerçevenin ekrandaki dönüşü
const S_DIS = (F_Q * 1e9) / F_GORUNEN; // dönüş yavaşlatması (dışarıdan bak)
const S_IC = 2.5e7; // Δ kaymasını görmek için (birlikte dön): Δ/2π = 10 MHz → 0,4 tur/s
const Z_DENGE = K.zDenge(F_Q, 0.02);
const sayi = (x: number, n = 2) => ondalik(x, n);
const us = (t: number) => (t >= 1000 ? `${sayi(t / 1000, 2)} ms` : t >= 10 ? `${sayi(t, 0)} µs` : t >= 1 ? `${sayi(t, 1)} µs` : `${sayi(t * 1000, 0)} ns`);
const ussu = (x: number) => { const e = Math.floor(Math.log10(x)); const m = x / 10 ** e; return `${sayi(m, 1)}·10${String(e).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])}`; };
const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const RADYAN = Math.PI / 180;

interface Seg { tur: 'darbe' | 'bekle'; gercek: number; p: K.Darbe; ekran: number }

export function kureKur(kok: HTMLElement): void {
  const q = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const g = (id: string) => q<HTMLInputElement>(`[data-g="${id}"]`);
  const cikti = (id: string, t: string) => { q(`[data-o="${id}"]`).textContent = t; };
  const R = sozlukRenkleri(kok);
  const S = sahneKur(q('[data-sahne]'), { kamera: { konum: [3.3, -3.7, 2.2], hedef: [0, 0, 0.05] }, yakinlik: [2.4, 9] });
  const geoYok: THREE.BufferGeometry[] = [], matYok: THREE.Material[] = [];
  const yeni = <T extends THREE.BufferGeometry>(x: T) => { geoYok.push(x); return x; };
  const mat = <T extends THREE.Material>(x: T) => { matYok.push(x); return x; };

  // ============================================================ SAHNE
  const donen = new THREE.Group(); S.sahne.add(donen); // çerçeveyle dönen her şey; "dışarıdan bak"ta z etrafında döner
  const topGrubu = new THREE.Group(); topGrubu.matrixAutoUpdate = false; donen.add(topGrubu); // bozulan top (elipsoit)
  const camTop = camCisim(yeni(new THREE.SphereGeometry(1, 56, 36)), R.secili, { dolgu: 0.12, kenar: 0 });
  topGrubu.add(camTop);
  const halka = (dz: (t: number) => [number, number, number], renk: string, op: number) => { const p: THREE.Vector3[] = []; for (let k = 0; k < 129; k++) { const t = (k / 128) * 2 * Math.PI; p.push(new THREE.Vector3(...dz(t))); } return new THREE.Line(yeni(new THREE.BufferGeometry().setFromPoints(p)), mat(new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: op }))); };
  topGrubu.add(halka((t) => [Math.cos(t), Math.sin(t), 0], '#9fb4d8', 0.55), halka((t) => [Math.cos(t), 0, Math.sin(t)], '#9fb4d8', 0.3), halka((t) => [0, Math.cos(t), Math.sin(t)], '#9fb4d8', 0.3));
  // başvuru küresi: bozulmamış birim küre, çok soluk
  S.sahne.add(new THREE.Mesh(yeni(new THREE.SphereGeometry(1, 28, 18)), mat(new THREE.MeshBasicMaterial({ color: '#9fb4d8', wireframe: true, transparent: true, opacity: 0.045 }))));
  // laboratuvar eksenleri (sabit): x kırmızı, y yeşil, z mavi
  const eks = (v: [number, number, number], renk: string) => new THREE.Line(yeni(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-v[0] * 0.6, -v[1] * 0.6, -v[2] * 0.6), new THREE.Vector3(...v)])), mat(new THREE.LineBasicMaterial({ color: renk })));
  S.sahne.add(eks([1.3, 0, 0], R.x), eks([0, 1.3, 0], R.y), eks([0, 0, 1.3], R.z));
  for (const [t, p, c] of [['x', [1.45, 0, 0], R.x], ['y', [0, 1.45, 0], R.y], ['z', [0, 0, 1.42], R.z]] as const) S.sahne.add(etiket(t, [...p] as [number, number, number], { duz: true, renk: c, boyut: 0.9 }));
  S.sahne.add(etiket('|0⟩ taban', [0, 0, 1.2], { duz: true, renk: '#ffffff', boyut: 1.0 }), etiket('|1⟩ uyarılmış', [0, 0, -1.2], { duz: true, renk: '#ffffff', boyut: 1.0 }));
  for (const z of [1, -1]) { const n = new THREE.Mesh(yeni(new THREE.SphereGeometry(0.035, 12, 8)), mat(new THREE.MeshBasicMaterial({ color: '#ffffff' }))); n.position.set(0, 0, z); S.sahne.add(n); }
  // çerçevenin eksenleri x′, y′ ("dışarıdan bak" için; çerçeveyle döner)
  const cerceve = new THREE.Group(); donen.add(cerceve);
  const tik = (v: [number, number, number]) => new THREE.Line(yeni(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(v[0] * 0.9, v[1] * 0.9, 0), new THREE.Vector3(v[0] * 1.22, v[1] * 1.22, 0)])), mat(new THREE.LineBasicMaterial({ color: '#ffffff' })));
  cerceve.add(tik([1, 0, 0]), tik([0, 1, 0]), etiket('x′', [1.36, 0, 0], { duz: true, renk: '#ffffff', boyut: 0.8 }), etiket('y′', [0, 1.36, 0], { duz: true, renk: '#ffffff', boyut: 0.8 }));
  // ok (kübitin durumu): turkuaz
  const okM = mat(new THREE.MeshBasicMaterial({ color: R.secili }));
  const okSap = new THREE.Mesh(yeni(new THREE.CylinderGeometry(0.028, 0.028, 1, 14).rotateX(Math.PI / 2).translate(0, 0, 0.5)), okM), okUc = new THREE.Mesh(yeni(new THREE.ConeGeometry(0.085, 0.22, 18).rotateX(Math.PI / 2).translate(0, 0, 0.11)), okM);
  const ok = new THREE.Group(); ok.add(okSap, okUc); donen.add(ok);
  const okKoy = (v: K.V3) => { const L = Math.hypot(...v); ok.visible = L > 0.012; if (!ok.visible) return; ok.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(v[0] / L, v[1] / L, v[2] / L)); okSap.scale.z = Math.max(1e-3, L - 0.22); okUc.position.z = Math.max(0, L - 0.22); okUc.scale.setScalar(Math.min(1, L / 0.22)); };
  // hayalet oklar: aynı kübitin biraz farklı frekanslı kopyaları (yavaş kayma)
  const NG = 24, hayGeo = yeni(new THREE.BufferGeometry()), hayPos = new Float32Array(NG * 6); hayGeo.setAttribute('position', new THREE.BufferAttribute(hayPos, 3));
  const hayM = mat(new THREE.LineBasicMaterial({ color: R.secili, transparent: true, opacity: 0.38 })), hay = new THREE.LineSegments(hayGeo, hayM); hay.frustumCulled = false; donen.add(hay);
  // dönme ekseni (macenta) ve gidilecek yol (kesikli)
  const eksenGeo = yeni(new THREE.BufferGeometry()); eksenGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const eksenCiz = new THREE.Line(eksenGeo, mat(new THREE.LineBasicMaterial({ color: R.rotasyonel }))); eksenCiz.frustumCulled = false; donen.add(eksenCiz);
  const yolGeo = yeni(new THREE.BufferGeometry()); yolGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(130 * 3), 3));
  const yolCiz = new THREE.Line(yolGeo, mat(new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.05, gapSize: 0.04, transparent: true, opacity: 0.55 }))); yolCiz.frustumCulled = false; donen.add(yolCiz);
  // iz (altın): ok ucunun yolu
  const IZ_N = 4000, izPos = new Float32Array(IZ_N * 3), izGeo = yeni(new THREE.BufferGeometry()); izGeo.setAttribute('position', new THREE.BufferAttribute(izPos, 3)); izGeo.setDrawRange(0, 0);
  const izCiz = new THREE.Line(izGeo, mat(new THREE.LineBasicMaterial({ color: R.sonuc, transparent: true, opacity: 0.9 }))); izCiz.frustumCulled = false; donen.add(izCiz);
  let izN = 0;
  const izEkle = (v: K.V3) => { if (izN >= IZ_N) { izPos.copyWithin(0, 3); izN = IZ_N - 1; } izPos.set(v, izN * 3); izN++; izGeo.setDrawRange(0, izN); (izGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true; };
  const izSil = () => { izN = 0; izGeo.setDrawRange(0, 0); };

  // ============================================================ HESAP DURUMU
  let sigma = 2 * Math.PI * 0.003, T1 = 145, T2v = 102.7;
  let ens: K.Topluluk, B0: K.Topluluk, Bx: K.Topluluk, By: K.Topluluk, Bz: K.Topluluk;
  const bozulma = (): K.Bozulma => ({ T1, T2: T2v, zeq: Z_DENGE });
  function toplulukKur(r0: K.V3 = [0, 0, 1]) {
    const n = sigma > 0 ? NG : 1;
    ens = K.toplulukKur(n, sigma, r0); B0 = K.toplulukKur(n, sigma, [0, 0, 0]); Bx = K.toplulukKur(n, sigma, [1, 0, 0]); By = K.toplulukKur(n, sigma, [0, 1, 0]); Bz = K.toplulukKur(n, sigma, [0, 0, 1]);
  }
  const topSifirla = () => { const n = ens.r.length; B0 = K.toplulukKur(n, sigma, [0, 0, 0]); Bx = K.toplulukKur(n, sigma, [1, 0, 0]); By = K.toplulukKur(n, sigma, [0, 1, 0]); Bz = K.toplulukKur(n, sigma, [0, 0, 1]); };
  const ilerle = (p: K.Darbe, dt: number) => { const b = bozulma(); for (const E of [ens, B0, Bx, By, Bz]) K.toplulukIlerle(E, p, b, dt); };
  toplulukKur();

  const kuyruk: Seg[] = []; let akt: Seg | null = null, u = 0, tb = 0, labFaz = 0, gorus: 'ic' | 'dis' = 'ic', cokus: { u: number; hedef: K.V3 } | null = null;
  let yolSabit: { u: K.V3; r0: K.V3 } | null = null;

  const Om = () => 2 * Math.PI * Number(g('guc').value), Dl = () => 2 * Math.PI * Number(g('ayar').value), faz = () => Number(g('faz').value) * RADYAN;
  const sure = () => Number(g('sure').value) / 1000; // µs
  const tau = () => 0.1 * 5000 ** Number(g('tau').value);
  const darbeP = (phi = faz()): K.Darbe => ({ Om: Om(), phi, Dl: Dl() });

  function basla(s: Seg) {
    akt = s; u = 0;
    const m = K.ortalama(ens);
    yolSabit = s.tur === 'darbe' ? { u: K.eksen(s.p), r0: m } : null;
    cumle();
  }
  function bitir() { akt = null; yolSabit = null; cumle(); }

  // ============================================================ ÇİZİM (3B)
  const mm = new THREE.Matrix4();
  function ciz3B() {
    const m = K.ortalama(ens);
    okKoy(m);
    // hayaletler
    const n = ens.r.length, gor = n > 1 && sigma > 0;
    hay.visible = gor; if (gor) { for (let k = 0; k < NG; k++) { const r = ens.r[k]; hayPos.set([0, 0, 0, r[0], r[1], r[2]], k * 6); } (hayGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true; }
    // bozulan top: bazı vektörlerin görüntüsünden afin dönüşüm
    const c = K.ortalama(B0), ax = K.ortalama(Bx), ay = K.ortalama(By), az = K.ortalama(Bz);
    mm.set(ax[0] - c[0], ay[0] - c[0], az[0] - c[0], c[0], ax[1] - c[1], ay[1] - c[1], az[1] - c[1], c[1], ax[2] - c[2], ay[2] - c[2], az[2] - c[2], c[2], 0, 0, 0, 1);
    topGrubu.matrix.copy(mm); topGrubu.matrixWorldNeedsUpdate = true;
    // dönme ekseni ve gidilecek yol
    const p = akt && akt.tur === 'darbe' ? akt.p : akt ? null : darbeP();
    eksenCiz.visible = yolCiz.visible = !!p && p.Om > 0;
    if (p && p.Om > 0) {
      const e = yolSabit && akt ? yolSabit.u : K.eksen(p), r0 = yolSabit && akt ? yolSabit.r0 : m;
      (eksenGeo.getAttribute('position') as THREE.BufferAttribute).set([-e[0] * 1.3, -e[1] * 1.3, -e[2] * 1.3, e[0] * 1.3, e[1] * 1.3, e[2] * 1.3]); (eksenGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      const yp = yolGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k <= 128; k++) { const v = K.dondur(r0, e, (k / 128) * 2 * Math.PI); yp.setXYZ(k, v[0], v[1], v[2]); } yp.setXYZ(129, r0[0], r0[1], r0[2]); yp.needsUpdate = true; yolGeo.setDrawRange(0, 129); yolCiz.computeLineDistances();
    }
    donen.rotation.z = gorus === 'dis' ? labFaz : 0; cerceve.visible = gorus === 'dis';
    S.iste();
  }

  // ============================================================ GRAFİKLER
  const cRabi = q<HTMLCanvasElement>('[data-rabi]'), cChev = q<HTMLCanvasElement>('[data-chevron]'), cOlc = q<HTMLCanvasElement>('[data-olc]'), cBoz = q<HTMLCanvasElement>('[data-bozulma]'), cYan = q<HTMLCanvasElement>('[data-yanki]');
  const xRabi = cRabi.getContext('2d')!, xChev = cChev.getContext('2d')!, xOlc = cOlc.getContext('2d')!, xBoz = cBoz.getContext('2d')!, xYan = cYan.getContext('2d')!;
  const yaziAyar = (cx: CanvasRenderingContext2D) => { cx.font = YAZI_HUD; cx.textBaseline = 'alphabetic'; };

  function rabiCiz() {
    const [w, h] = tuvalHazirla(cRabi, xRabi), r = renkler(), cx = xRabi; if (!w) return; yaziAyar(cx);
    const om = Om(), dl = Dl(), weff = K.omEtkin(om, dl), T = 2 * Math.PI / Math.max(weff, 1e-9);
    const tmax = Math.max(2.2 * 2 * Math.PI / om, 1.05 * sure(), 0.001); // µs
    const L = 40, A = 16, U = 8, B = 22, X = (t: number) => L + (t / tmax) * (w - L - 10), Y = (p: number) => U + (1 - p) * (h - U - B);
    cx.lineWidth = 1; cx.strokeStyle = r.cizgi; cx.fillStyle = r.soluk; cx.textAlign = 'right';
    for (const p of [0, 0.5, 1]) { cx.beginPath(); cx.moveTo(L, Y(p)); cx.lineTo(w - 10, Y(p)); cx.stroke(); cx.fillText(ondalik(p, p === 0.5 ? 1 : 0), L - 5, Y(p) + 4); }
    cx.textAlign = 'center'; const ad = (tmax * 1000) / 4; for (let k = 0; k < 4; k++) { cx.fillText(`${sayi(k * ad, ad < 10 ? 1 : 0)}`, X((tmax * k) / 4), h - 8); } cx.textAlign = 'right'; cx.fillText(`${sayi(tmax * 1000, ad < 10 ? 1 : 0)} ns`, w - 4, h - 8);
    const egri = (dd: number, renk: string, kalin: number, kesik: number[]) => { cx.strokeStyle = renk; cx.lineWidth = kalin; cx.setLineDash(kesik); cx.beginPath(); for (let k = 0; k <= 240; k++) { const t = (k / 240) * tmax, p = K.rabiP1(om, dd, t); k ? cx.lineTo(X(t), Y(p)) : cx.moveTo(X(t), Y(p)); } cx.stroke(); cx.setLineDash([]); };
    if (dl !== 0) egri(0, '#ffffff', 1.2, [5, 4]);
    egri(dl, R.secili, 2.4, []);
    const ts = sure(); cx.strokeStyle = R.sonuc; cx.lineWidth = 1.2; cx.setLineDash([3, 3]); cx.beginPath(); cx.moveTo(X(ts), Y(0)); cx.lineTo(X(ts), Y(1)); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle = R.sonuc; cx.beginPath(); cx.arc(X(ts), Y(K.rabiP1(om, dl, ts)), 4, 0, 7); cx.fill();
    if (akt && akt.tur === 'darbe') { const tl = akt.gercek * u; cx.fillStyle = '#ffffff'; cx.beginPath(); cx.arc(X(tl), Y(K.rabiP1(akt.p.Om, akt.p.Dl, tl)), 4.5, 0, 7); cx.fill(); }
    void A; void T;
  }

  const chevOff = document.createElement('canvas'); chevOff.width = 120; chevOff.height = 90; let chevAnahtar = '';
  const CHEV_D = 40; // MHz
  const chevTmax = () => 2.1 * 2 * Math.PI / Om(); // µs
  function chevronCiz() {
    const [w, h] = tuvalHazirla(cChev, xChev), r = renkler(), cx = xChev; if (!w) return; yaziAyar(cx);
    const om = Om(), tmax = chevTmax(), anahtar = `${om.toFixed(3)}`;
    if (anahtar !== chevAnahtar) {
      chevAnahtar = anahtar; const oc = chevOff.getContext('2d')!, im = oc.createImageData(120, 90);
      for (let j = 0; j < 90; j++) for (let i = 0; i < 120; i++) {
        const dl = 2 * Math.PI * (-CHEV_D + ((i + 0.5) / 120) * 2 * CHEV_D), t = (1 - (j + 0.5) / 90) * tmax, p = K.rabiP1(om, dl, t);
        const hex = olcekRengi(['#0a1020', '#143a63', R.secili, '#ffffff'], p), k = (j * 120 + i) * 4;
        im.data[k] = parseInt(hex.slice(1, 3), 16); im.data[k + 1] = parseInt(hex.slice(3, 5), 16); im.data[k + 2] = parseInt(hex.slice(5, 7), 16); im.data[k + 3] = 255;
      }
      oc.putImageData(im, 0, 0);
    }
    const L = 40, U = 8, B = 22, Wd = w - L - 10, Ht = h - U - B;
    cx.imageSmoothingEnabled = true; cx.drawImage(chevOff, L, U, Wd, Ht);
    cx.strokeStyle = r.cizgi; cx.strokeRect(L, U, Wd, Ht); cx.fillStyle = r.soluk; cx.textAlign = 'center';
    for (const d of [-40, -20, 0, 20, 40]) cx.fillText(`${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}`, L + ((d + CHEV_D) / (2 * CHEV_D)) * Wd, h - 8);
    cx.textAlign = 'right';
    for (const f of [0, 0.5, 1]) cx.fillText(`${sayi(f * tmax * 1000, 0)}`, L - 5, U + (1 - f) * Ht + 4);
    
    const px = L + ((Number(g('ayar').value) + CHEV_D) / (2 * CHEV_D)) * Wd, py = U + (1 - kis(sure() / tmax, 0, 1)) * Ht;
    cx.strokeStyle = R.sonuc; cx.lineWidth = 1.3; cx.beginPath(); cx.moveTo(px, U); cx.lineTo(px, U + Ht); cx.moveTo(L, py); cx.lineTo(L + Wd, py); cx.stroke();
    cx.fillStyle = R.sonuc; cx.beginPath(); cx.arc(px, py, 4, 0, 7); cx.fill();
  }
  const chevTikla = (ev: PointerEvent) => {
    const bb = cChev.getBoundingClientRect(), x = ev.clientX - bb.left, y = ev.clientY - bb.top, L = 40, U = 8, B = 22, Wd = bb.width - L - 10, Ht = bb.height - U - B;
    const dl = -CHEV_D + kis((x - L) / Wd, 0, 1) * 2 * CHEV_D, t = (1 - kis((y - U) / Ht, 0, 1)) * chevTmax() * 1000;
    g('ayar').value = String(Math.round(dl * 2) / 2); g('sure').value = String(kis(Math.round(t * 2) / 2, 1, 500)); girdi();
  };
  let chevBasili = false;
  cChev.style.cursor = 'crosshair'; cChev.style.touchAction = 'none';
  cChev.addEventListener('pointerdown', (e) => { chevBasili = true; cChev.setPointerCapture(e.pointerId); chevTikla(e); });
  cChev.addEventListener('pointermove', (e) => { if (chevBasili) chevTikla(e); });
  cChev.addEventListener('pointerup', () => { chevBasili = false; });

  // ---- ölçüm paneli
  let olcSon: { p0: number; eksen: 0 | 1 | 2; sonuc: { N: number; n0: number; oran: number; hata: number }[] } | null = null;
  function olcCiz() {
    const [w, h] = tuvalHazirla(cOlc, xOlc), r = renkler(), cx = xOlc; if (!w) return; yaziAyar(cx);
    const kolon = w / 4;
    K.TEKRARLAR.forEach((N, i) => {
      const x0 = i * kolon + 14, gw = kolon - 28, U = 30, B = 40, Y = (p: number) => U + (1 - p) * (h - U - B);
      cx.fillStyle = '#ffffff'; cx.textAlign = 'left'; cx.fillText(`N = ${N}`, x0, 16);
      cx.strokeStyle = r.cizgi; cx.fillStyle = r.soluk; cx.lineWidth = 1;
      for (const p of [0, 0.5, 1]) { cx.beginPath(); cx.moveTo(x0, Y(p)); cx.lineTo(x0 + gw, Y(p)); cx.stroke(); }
      if (i === 0) { cx.textAlign = 'right'; for (const p of [0, 1]) cx.fillText(`${p}`, x0 - 2, Y(p) + 4); }
      const sig = olcSon ? K.standartHata(olcSon.p0, N) : K.standartHata(0.5, N);
      cx.fillStyle = r.soluk; cx.textAlign = 'center'; cx.fillText('0', x0 + gw * 0.27, h - 24); cx.fillText('1', x0 + gw * 0.73, h - 24);
      if (!olcSon) { cx.textAlign = 'left'; cx.fillText(`±${sayi(sig, N >= 100 ? 3 : 2)} (p = ½)`, x0, h - 6); return; }
      const s = olcSon.sonuc[i], vals: [number, number][] = [[s.oran, olcSon.p0], [1 - s.oran, 1 - olcSon.p0]];
      vals.forEach(([f, gerc], k) => {
        const bx = x0 + gw * (k === 0 ? 0.27 : 0.73), bw = gw * 0.28;
        cx.fillStyle = k === 0 ? R.z : R.sonuc; cx.globalAlpha = 0.85; cx.fillRect(bx - bw / 2, Y(f), bw, Y(0) - Y(f)); cx.globalAlpha = 1;
        cx.strokeStyle = '#ffffff'; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(bx - bw / 2 - 4, Y(gerc)); cx.lineTo(bx + bw / 2 + 4, Y(gerc)); cx.stroke();
        cx.strokeStyle = R.secili; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(bx + bw / 2 + 8, Y(Math.min(1, gerc + sig))); cx.lineTo(bx + bw / 2 + 8, Y(Math.max(0, gerc - sig))); cx.stroke();
      });
      cx.fillStyle = r.soluk; cx.textAlign = 'left'; cx.fillText(`P(0) = ${sayi(s.oran, N >= 100 ? 3 : 2)} ± ${sayi(sig, N >= 100 ? 3 : 2)}`, x0, h - 6);
    });
  }

  // ---- bozulma paneli (x–z kesiti)
  function bozCiz() {
    const [w, h] = tuvalHazirla(cBoz, xBoz), r = renkler(), cx = xBoz; if (!w) return; yaziAyar(cx);
    const m = Math.min(w * 0.46, h) / 2 - 22, ox = w * 0.27, oy = h / 2 + 4, P = (x: number, z: number): [number, number] => [ox + x * m, oy - z * m];
    cx.strokeStyle = r.cizgi; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(ox - m - 8, oy); cx.lineTo(ox + m + 8, oy); cx.moveTo(ox, oy - m - 8); cx.lineTo(ox, oy + m + 8); cx.stroke();
    cx.setLineDash([4, 4]); cx.beginPath(); cx.arc(ox, oy, m, 0, 7); cx.stroke(); cx.setLineDash([]);
    const c = K.ortalama(B0), ax = K.ortalama(Bx), az = K.ortalama(Bz), A = [ax[0] - c[0], az[0] - c[0], ax[2] - c[2], az[2] - c[2]];
    cx.beginPath(); for (let k = 0; k <= 80; k++) { const t = (k / 80) * 2 * Math.PI, cc = Math.cos(t), ss = Math.sin(t), [X, Y] = P(c[0] + A[0] * cc + A[1] * ss, c[2] + A[2] * cc + A[3] * ss); k ? cx.lineTo(X, Y) : cx.moveTo(X, Y); } cx.closePath();
    cx.fillStyle = 'rgba(95,227,255,0.12)'; cx.fill(); cx.strokeStyle = R.secili; cx.lineWidth = 2; cx.stroke();
    // yalnız T1 olsaydı: yatay e^(−t/2T1), düşey e^(−t/T1), merkez 1 − e^(−t/T1)
    const e1 = Math.exp(-tb / T1), e2 = Math.exp(-tb / (2 * T1)); cx.setLineDash([5, 4]); cx.strokeStyle = '#ffffff'; cx.lineWidth = 1.2; cx.beginPath();
    for (let k = 0; k <= 80; k++) { const t = (k / 80) * 2 * Math.PI, [X, Y] = P(e2 * Math.cos(t), Z_DENGE * (1 - e1) + e1 * Math.sin(t)); k ? cx.lineTo(X, Y) : cx.moveTo(X, Y); } cx.stroke(); cx.setLineDash([]);
    const mo = K.ortalama(ens), [X, Y] = P(mo[0], mo[2]); cx.strokeStyle = R.secili; cx.fillStyle = R.secili; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(X, Y); cx.stroke(); cx.beginPath(); cx.arc(X, Y, 3.5, 0, 7); cx.fill();
    cx.fillStyle = r.soluk; cx.textAlign = 'center'; cx.fillText('|0⟩', ox, oy - m - 12); cx.fillText('|1⟩', ox, oy + m + 20); cx.textAlign = 'left'; cx.fillText('x', ox + m + 10, oy + 4);
    // yazılar: sağ sütun
    const tx = w * 0.56, yat = Math.hypot(A[0], A[1]), dus = Math.hypot(A[2], A[3]);
    cx.fillStyle = R.secili; cx.fillText('— şimdiki kesit', tx, 22); cx.fillStyle = '#ffffff'; cx.fillText('- - yalnız T1', tx, 40); cx.fillStyle = r.soluk;
    cx.fillText(`yatay çap  ${sayi(yat, 3)}`, tx, 66); cx.fillText(`düşey çap  ${sayi(dus, 3)}`, tx, 82); cx.fillText(`merkez z   ${sayi(c[2], 3)}`, tx, 98);
    cx.fillText(`e^(−t/T1)  ${sayi(e1, 3)}`, tx, 122); cx.fillText(`e^(−t/2T1) ${sayi(e2, 3)}`, tx, 138);
    cx.fillText(`Tφ = ${Number.isFinite(K.Tphi(T1, T2v)) ? us(K.Tphi(T1, T2v)) : '∞ (T2 = 2·T1)'}`, tx, 162);
  }

  // ---- yankı paneli (x–y üstten)
  function yanCiz() {
    const [w, h] = tuvalHazirla(cYan, xYan), r = renkler(), cx = xYan; if (!w) return; yaziAyar(cx);
    const m = (h - 96) / 2, ox = w / 2, oy = 20 + m, P = (x: number, y: number): [number, number] => [ox + x * m, oy - y * m];
    cx.strokeStyle = r.cizgi; cx.lineWidth = 1; cx.beginPath(); cx.arc(ox, oy, m, 0, 7); cx.moveTo(ox - m, oy); cx.lineTo(ox + m, oy); cx.moveTo(ox, oy - m); cx.lineTo(ox, oy + m); cx.stroke();
    cx.fillStyle = r.soluk; cx.textAlign = 'left'; cx.fillText('x', ox + m + 4, oy + 4); cx.textAlign = 'center'; cx.fillText('y', ox, oy - m - 8);
    cx.strokeStyle = R.secili; cx.lineWidth = 1; cx.globalAlpha = 0.45; for (const v of ens.r) { const [X, Y] = P(v[0], v[1]); cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(X, Y); cx.stroke(); } cx.globalAlpha = 1;
    const mo = K.ortalama(ens), [X, Y] = P(mo[0], mo[1]); cx.lineWidth = 3; cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(X, Y); cx.stroke(); cx.fillStyle = R.secili; cx.beginPath(); cx.arc(X, Y, 4, 0, 7); cx.fill();
    cx.textAlign = 'left'; cx.fillStyle = r.soluk; const xy = Math.hypot(mo[0], mo[1]);
    cx.fillText(`ortalama yatay uzunluk ${sayi(xy, 3)}`, 8, h - 40);
    if (sigma > 0) { cx.fillText(`T2* = ${us(K.T2yildiz(sigma))}: ince oklar ona kadar dağılır`, 8, h - 24); cx.fillText(`yankı yalnız bu dağılmayı geri toplar`, 8, h - 8); } else cx.fillText('σ = 0: yelpaze yok, yankıya gerek kalmaz', 8, h - 24);
  }

  function hepsiniCiz() { rabiCiz(); chevronCiz(); bozCiz(); yanCiz(); }

  // ============================================================ HUD, çıktılar, cümle
  function hud() {
    const om = Om(), dl = Dl(), m = K.ortalama(ens), tdr = akt && akt.tur === 'darbe' ? akt : null;
    const t2y = sigma > 0 ? us(K.T2yildiz(sigma)) : '—';
    hudYaz(kok, { weff: `${sayi(K.omEtkin(om, dl) / (2 * Math.PI), 1)} MHz`, pmax: sayi(K.enCokP1(om, dl), 3), egim: `${sayi((K.eksenEgimi(om, dl) * 180) / Math.PI, 0)}°`, p1: sayi((1 - m[2]) / 2, 3), uz: sayi(Math.hypot(...m), 3), tb: us(tb),
      yavd: gorus === 'dis' ? `${ussu(S_DIS)} kat (${sayi(F_Q, 2)} GHz → ${F_GORUNEN} tur/s)` : `${ussu(S_IC)} kat (Δ kayması için)`, yavp: tdr ? `${ussu(T_EKRAN_DARBE / (tdr.gercek * 1e-6))} kat` : `${ussu(T_EKRAN_DARBE / (sure() * 1e-6))} kat`, t2y });
  }
  function cikCikti() {
    cikti('sure', `${sayi(sure() * 1000, 1)} ns`); cikti('guc', `${sayi(Number(g('guc').value), 1)} MHz`); cikti('faz', `${g('faz').value}°`); cikti('ayar', `${Number(g('ayar').value) > 0 ? '+' : ''}${sayi(Number(g('ayar').value), 1)} MHz`);
    cikti('tau', us(tau())); cikti('t1', us(T1)); cikti('t2', us(T2v)); cikti('sigma', `${sayi(Number(g('sigma').value), 1)} kHz`);
    q('[data-t2not]').textContent = T2v >= 2 * T1 * 0.999
      ? `T2 sınırda: T2 = 2·T1 = ${us(2 * T1)}. Faz kaybı yok (Tφ = ∞); x ve y yalnız enerji kaybıyla, e^(−t/2T1) ile sönüyor. Bundan uzun T2 olamaz.`
      : `T2 en çok 2·T1 = ${us(2 * T1)} olabilir, kaydırıcı buna izin vermiyor. Sebebi: enerji kaybı tek başına x ve y'yi de e^(−t/2T1) ile söndürür; saf faz kaybı (Tφ = ${us(K.Tphi(T1, T2v))}) bunun üstüne eklenir, hiçbir zaman çıkarmaz.`;
  }
  function cumle() {
    const om = Om(), dl = Dl(), pm = K.enCokP1(om, dl), e = q('[data-cumle]');
    let t: string;
    if (akt && akt.tur === 'bekle') t = `Bekliyorum: ${us(akt.gercek)} gerçek süre ekranda ${sayi(akt.ekran, 1)} saniyeye yayıldı. Ok kısalıyor ve yatay düzlemde dağılıyor; küre içe çöküyor.`;
    else if (akt) t = `Darbe sürüyor: ${sayi(akt.gercek * 1000, 1)} ns. Ok dönme ekseninin etrafında dönüyor, kesikli beyaz çember gideceği yol.${gorus === 'dis' ? ` Bu sürede çerçeve gerçekte ${sayi(F_Q * 1e9 * akt.gercek * 1e-6, 0)} tur atıyor; ekranda yalnız birkaç tur çiziyorum.` : ''}`;
    else if (Math.abs(dl) < 1e-9) t = `Ayar tam (Δ = 0): dönme ekseni yatay, ok kuzeyden güneye kadar iniyor. Ω/2π = ${sayi(om / (2 * Math.PI), 1)} MHz ile yarım tur ${sayi(500 / (om / (2 * Math.PI)), 1)} ns sürüyor; "π" düğmesi süreyi bunun için kuruyor.`;
    else t = `Sürücü ${sayi(Math.abs(dl) / (2 * Math.PI), 1)} MHz kaçık: eksen z'ye ${sayi((K.eksenEgimi(om, dl) * 180) / Math.PI, 0)}° yatıyor ve ok en çok P(1) = ${sayi(pm, 3)} kadar uyarılabiliyor. Ne kadar uzun darbe verirsem vereyim ok tam ters dönmüyor.`;
    if (e.textContent !== t) e.textContent = t;
    q('[data-gorus-not]').textContent = gorus === 'dis'
      ? `Dışarıdan bakıyorum: ok, kübit frekansıyla (4,97 GHz) dönüyor. Ekranda ${F_GORUNEN} tur/s, yani ${ussu(S_DIS)} kat yavaş. Beyaz x′ ve y′ çerçevenin eksenleri; ok onlarla birlikte dönüyor, aradaki kayma Δ.`
      : `Birlikte dönüyorum: sürücüyle aynı hızda dönen bir gözlemciye ok durgun. Δ ≠ 0 ise yavaşça kayıyor (ekranda ${ussu(S_IC)} kat yavaş çizildi).`;
  }

  // ============================================================ ETKİLEŞİM
  function girdi() {
    // T1 → T2 sınırı
    cikCikti(); S.iste(); rabiCiz(); chevronCiz(); cumle(); hud();
  }
  const t1Oku = () => 10 ** (1 + 2.7 * Number(g('t1').value));
  const t2Yaz = () => { const mx = 2 * T1; g('t2').value = String(kis(Math.log(T2v / 5) / Math.log(mx / 5), 0, 1)); };
  g('t1').addEventListener('input', () => { T1 = t1Oku(); if (T2v > 2 * T1) T2v = 2 * T1; t2Yaz(); girdi(); bozCiz(); });
  g('t2').addEventListener('input', () => { T2v = 5 * ((2 * T1) / 5) ** Number(g('t2').value); girdi(); bozCiz(); });
  g('sigma').addEventListener('input', () => { sigma = 2 * Math.PI * 1e-3 * Number(g('sigma').value); basaAl(); });
  for (const id of ['sure', 'guc', 'faz', 'ayar', 'tau']) g(id).addEventListener('input', girdi);
  T1 = t1Oku(); T2v = Math.min(102.7, 2 * T1); t2Yaz();

  const kuy = (...s: Seg[]) => { kuyruk.push(...s); if (!dongu.oynuyor) dongu.baslat(); };
  const darbeSeg = (aci: number, phi: number): Seg => ({ tur: 'darbe', gercek: aci / Om(), p: darbeP(phi), ekran: T_EKRAN_DARBE });
  const bekleSeg = (t: number): Seg => ({ tur: 'bekle', gercek: t, p: { Om: 0, phi: 0, Dl: Dl() }, ekran: T_EKRAN_BEKLE });
  function basaAl() {
    kuyruk.length = 0; akt = null; yolSabit = null; cokus = null; tb = 0; olcSon = null; seriDiv.replaceChildren();
    toplulukKur(); izSil(); labFaz = 0; q('[data-olcnot]').textContent = ''; hepsiniCiz(); olcCiz(); girdi(); ciz3B();
  }
  const seriDiv = q('[data-seri]');
  const dugme = (id: string, fn: () => void) => q(`[data-b="${id}"]`).addEventListener('click', fn);
  dugme('basa', basaAl);
  const vur = () => kuy({ tur: 'darbe', gercek: sure(), p: darbeP(), ekran: T_EKRAN_DARBE }); // π ve π/2 hem süreyi kuruyor hem darbeyi veriyor
  dugme('pi', () => { g('sure').value = String(kis(Math.round((500 / Number(g('guc').value)) * 2) / 2, 1, 500)); girdi(); vur(); });
  dugme('pi2', () => { g('sure').value = String(kis(Math.round((250 / Number(g('guc').value)) * 2) / 2, 1, 500)); girdi(); vur(); });
  dugme('darbe', vur);
  dugme('bekle', () => kuy(bekleSeg(tau())));
  dugme('ramsey', () => kuy(darbeSeg(Math.PI / 2, 0), bekleSeg(2 * tau())));
  dugme('yanki', () => kuy(darbeSeg(Math.PI / 2, 0), bekleSeg(tau()), darbeSeg(Math.PI, Math.PI / 2), bekleSeg(tau())));
  const eksenSec = () => Number(g('eksen').value) as 0 | 1 | 2;
  dugme('olc', () => {
    const ax = eksenSec(), m = K.ortalama(ens), p0 = K.olasilik0Eksen(m, ax), s = K.tekOlcum(p0, Math.random), hedef: K.V3 = [0, 0, 0]; hedef[ax] = s === 0 ? 1 : -1;
    kuyruk.length = 0; akt = null; yolSabit = null; cokus = { u: 0, hedef };
    const i = document.createElement('i'); i.dataset.s = String(s); i.textContent = String(s); i.title = `ölçüm: ${s}`; seriDiv.append(i); while (seriDiv.childElementCount > 40) seriDiv.firstElementChild!.remove();
    q('[data-olcnot]').textContent = `P(0) = ${sayi(p0, 3)} iken tek ölçüm ${s} verdi. Bu tek sayıdan p'yi kestiremem; ok şimdi o kutba düştü.`;
    if (!dongu.oynuyor) dongu.baslat();
  });
  dugme('tekrar', () => {
    const ax = eksenSec(), p0 = K.olasilik0Eksen(K.ortalama(ens), ax); olcSon = { p0, eksen: ax, sonuc: K.tekrarSonuclari(p0, Math.random) }; olcCiz();
    q('[data-olcnot]').textContent = `Her tekrarda aynı durumu yeniden hazırlıyorum. Gerçek P(0) = ${sayi(p0, 3)}. Belirsizlik N 10 kat artınca √10 kat daralıyor: ±${K.TEKRARLAR.map((N) => sayi(K.standartHata(p0, N), N >= 100 ? 3 : 2)).join(', ±')}.`;
  });
  kok.querySelectorAll<HTMLButtonElement>('[data-gorus]').forEach((b) => b.addEventListener('click', () => { gorus = b.dataset.gorus as 'ic' | 'dis'; kok.querySelectorAll('[data-gorus]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); cumle(); hud(); ciz3B(); }));
  q('[data-oynat]').addEventListener('click', () => dongu.degistir());

  // ============================================================ DÖNGÜ
  function bitirHepsi() { while (akt || kuyruk.length) { if (!akt) basla(kuyruk.shift()!); const s = akt!; ilerle(s.p, s.gercek * (1 - u)); tb += s.gercek * (1 - u); u = 1; bitir(); } }
  let kare = 0;
  const dongu = donguKur({
    eleman: q('[data-sahne]'),
    adim: (dt) => {
      if (!animAcik()) { if (cokus) { toplulukDusur(cokus.hedef); cokus = null; } bitirHepsi(); } else {
        if (gorus === 'dis') labFaz += 2 * Math.PI * F_GORUNEN * dt;
        if (cokus) { cokus.u += dt / 0.4; const h = cokus.hedef, k = Math.min(1, dt / 0.1); ens.r = ens.r.map((v) => [v[0] + (h[0] - v[0]) * k, v[1] + (h[1] - v[1]) * k, v[2] + (h[2] - v[2]) * k] as K.V3); if (cokus.u >= 1) { toplulukDusur(h); cokus = null; } }
        else if (!akt && kuyruk.length) basla(kuyruk.shift()!);
        if (akt && !cokus) {
          const du = Math.min(1 - u, dt / akt.ekran), dr = akt.gercek * du; ilerle(akt.p, dr); u += du; tb += dr; izEkle(K.ortalama(ens)); if (u >= 1 - 1e-9) bitir();
        } else if (!cokus && (Dl() !== 0 || sigma > 0)) { ilerle({ Om: 0, phi: 0, Dl: Dl() }, (dt / (gorus === 'ic' ? S_IC : S_DIS)) * 1e6); }
      }
      ciz3B(); if (++kare % 2 === 0) { rabiCiz(); chevronCiz(); bozCiz(); yanCiz(); } if (kare % 6 === 0) hud();
    },
    degisince: (o) => { const b = q<HTMLButtonElement>('[data-oynat]'); b.textContent = o ? 'Duraklat' : 'Oynat'; b.setAttribute('aria-pressed', String(o)); },
  });
  function toplulukDusur(h: K.V3) { ens.r = ens.r.map(() => [...h] as K.V3); topSifirla(); izSil(); tb = 0; }

  const boyut = new ResizeObserver(() => { hepsiniCiz(); olcCiz(); S.iste(); }); [cRabi, cChev, cOlc, cBoz, cYan].forEach((c) => boyut.observe(c));
  ayrilirkenYap(() => { dongu.durdur(); boyut.disconnect(); geoYok.forEach((x) => x.dispose()); matYok.forEach((x) => x.dispose()); S.yokEt(); });
  cikCikti(); girdi(); hepsiniCiz(); olcCiz(); ciz3B(); hud();
}
