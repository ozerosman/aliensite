// ELEKTROSTATİK SAHNESİ, çizim ve arayüz (v0.22.0). Hesap emt.ts'te.
// Ölçek: P uzaklaştıkça sahne uzaklaşır (cisim küçülür), yaklaşınca cisim büyüyüp kenarları görünmez olur. İki limit böyle gözle görünür.
// P'deki oklar uç uca eklenir; boyları, itişlerin toplam büyüklüğü 1,45 birim olacak biçimde ölçeklenir. Yani son ok ne kadar kısaysa itişler o kadar birbirini götürmüştür.
import { sahneKur, THREE, ok, etiket, nokta, cizgi, gecisYap } from '../sahne3b';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { tex, kis, sayi as sayi0 } from '../tezgah/ortak';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudYaz } from '../gorsel/hud';
import { ayrilirkenYap } from '../sayfa';
import { A, LIMITLER, alanCizgisi, baslangiclar, boy, hizalanma, itis, parcala, tamE, topla, type Konu } from './emt';
import { KONULAR } from './emtKonular';

const sayi = (x: number, b: number) => sayi0(x, b).replace('.', ',');
const ZINCIR = 1.45, HATA = 0.05, LR: [number, number] = [-1.7, 1.301];
const ARTI = ['#ff8a70', '#d9604a'], EKSI = ['#6fb0ff', '#447fd0'];

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const konu = kok.dataset.emt as Konu, T = KONULAR[konu], L = LIMITLER[konu];
  const S3 = sahneKur($('[data-sahne]'), { kamera: { konum: T.kamera, hedef: [0, 0, konu === 'kure' ? 0.85 : 0.95] }, yakinlik: [3, 20] });
  const RS = sozlukRenkleri();
  const D = { lr: Math.log10(T.bas), x: 0, Q: 3, N: T.N, say: Infinity, cizgiler: true };
  $('[data-formul]').innerHTML = T.formul.map((f) => `<span>${tex(f)}</span>`).join('');

  const govde = new THREE.Group(), alanG = new THREE.Group(), pG = new THREE.Group();
  S3.sahne.add(govde, alanG, pG);
  const bosalt = (g: THREE.Group) => { for (const c of [...g.children]) { c.traverse((n) => { const m = n as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); (n as unknown as { element?: HTMLElement }).element?.remove(); }); g.remove(c); } };
  const ustte = (o: THREE.Object3D, sira = 8) => { o.traverse((n) => { const m = (n as THREE.Mesh).material as THREE.Material | undefined; if (m) { m.depthTest = false; m.transparent = true; n.renderOrder = sira; } }); return o; };

  // ---------- Alan çizgileri (birim: A) bir kez izlenir, ölçekle çizilir ----------
  const izler = new Map<number, [number, number][][]>();
  const cizgiAl = (n: number) => { let c = izler.get(n); if (!c) izler.set(n, (c = baslangiclar(konu, n).map(([u, v]) => alanCizgisi(konu, u, v, 26 * A).map(([a, b]) => [a / A, b / A] as [number, number])))); return c; };
  function alanCiz(S: number) {
    bosalt(alanG);
    if (!D.cizgiler || !D.Q) return;
    const n = Math.max(1, Math.round(Math.abs(D.Q) * 2)), tur = 6, p: number[] = [], uc: [THREE.Vector3, THREE.Vector3][] = [];
    const yer = (u: number, v: number, f: number, ay: number) => (konu === 'cizgi' ? new THREE.Vector3(u * S, v * S * Math.cos(f), v * S * Math.sin(f)) : new THREE.Vector3(u * S * Math.cos(f), u * S * Math.sin(f), v * S * ay));
    for (const c of cizgiAl(n)) for (let k = 0; k < tur; k++) for (const ay of konu === 'disk' ? [1, -1] : [1]) {
      const f = ((k + 0.5) / tur) * 2 * Math.PI;
      let once = yer(c[0][0], c[0][1], f, ay), yol = 0, konuldu = false;
      for (let i = 1; i < c.length; i++) {
        const q = yer(c[i][0], c[i][1], f, ay);
        if (q.length() > 14) break;
        p.push(once.x, once.y, once.z, q.x, q.y, q.z);
        yol += q.distanceTo(once);
        if (!konuldu && yol > 1.5) { konuldu = true; uc.push([q, q.clone().sub(once).normalize().multiplyScalar(Math.sign(D.Q))]); }
        once = q;
      }
    }
    alanG.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: RS.aki, transparent: true, opacity: 0.34, depthWrite: false })));
    const u = new THREE.InstancedMesh(new THREE.ConeGeometry(0.045, 0.15, 8), new THREE.MeshBasicMaterial({ color: RS.aki, transparent: true, opacity: 0.75 }), uc.length), m = new THREE.Matrix4(), dq = new THREE.Quaternion(), y = new THREE.Vector3(0, 1, 0), bir = new THREE.Vector3(1, 1, 1);
    uc.forEach(([k, d], i) => u.setMatrixAt(i, m.compose(k, dq.setFromUnitVectors(y, d), bir)));
    alanG.add(u);
  }

  // ---------- Cisim ----------
  function govdeCiz(S: number, aktif: number) {
    bosalt(govde);
    const renk = D.Q >= 0 ? ARTI : EKSI, soluk = D.Q === 0;
    for (let i = 0; i < D.N; i++) {
      const secili = i === aktif, c = secili ? RS.secili : soluk ? '#7b86a3' : renk[i % 2];
      const mat = (op: number) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: secili ? 0.6 : 0.18, roughness: 0.6, side: THREE.DoubleSide, transparent: op < 1, opacity: op, depthWrite: op >= 1 });
      let m: THREE.Mesh;
      if (konu === 'cizgi') { const w = (2 * S) / D.N; m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, w, 14), mat(1)); m.rotation.z = Math.PI / 2; m.position.x = -S + w * (i + 0.5); }
      else if (konu === 'disk') m = new THREE.Mesh(new THREE.RingGeometry((S * i) / D.N, (S * (i + 1)) / D.N, 72), mat(secili ? 0.95 : 0.62));
      else { const h = (2 * S) / D.N, z = -S + h * (i + 0.5), b = Math.sqrt(Math.max(0, S * S - z * z)); m = new THREE.Mesh(new THREE.CylinderGeometry(b, b, h * 0.92, 56), mat(secili ? 0.75 : 0.2)); m.rotation.x = Math.PI / 2; m.position.z = z; }
      govde.add(m);
    }
    // Boy ölçüsü: her zaman 10 cm
    const z = konu === 'kure' ? -S - 0.22 : -0.28, y = konu === 'disk' ? -Math.min(S * 1.05, 2) : 0;
    for (const [a, b] of [[[0, y, z], [S, y, z]], [[0, y, z - 0.06], [0, y, z + 0.06]], [[S, y, z - 0.06], [S, y, z + 0.06]]] as [[number, number, number], [number, number, number]][]) govde.add(ustte(cizgi([a, b], '#9aa7c7'), 7));
    govde.add(etiket(`${T.boyAd} = 10\\,\\text{cm}`, [Math.min(S / 2, 2.2), y, z - 0.22], { renk: '#9aa7c7' }));
  }

  // ---------- P noktası ve uç uca oklar ----------
  function pCiz(S: number, pr: ReturnType<typeof parcala>, say: number, aktif: number) {
    bosalt(pG);
    const r = 10 ** D.lr, P = new THREE.Vector3(D.x * S, 0, r * S), top = pr.reduce((t, p) => t + itis(konu, p, r * A), 0);
    pG.add(cizgi([[P.x, 0, 0], P], '#ffffff', { kesikli: true, opaklik: 0.45 }), etiket('r', [P.x - 0.16, 0, P.z / 2], { renk: '#c9d3ea' }));
    pG.add(ustte(nokta(P, '#ffffff', 0.075)), etiket('P', [P.x - 0.26, 0, P.z], { renk: '#ffffff' }));
    if (!top) return;
    const k = ZINCIR / top, u = P.clone();
    for (let i = 0; i < Math.min(say, pr.length); i++) {
      const d = new THREE.Vector3(...pr[i].dE).multiplyScalar(k);
      if (d.length() > 0.012) pG.add(ustte(ok(u.clone().setX(u.x - (konu !== 'cizgi' && d.z * D.Q < 0 ? 0.09 : 0)), d, i === aktif ? RS.secili : i % 2 ? '#dfe7ff' : '#9fb2e6', { kalinlik: 0.014, uc: 0.07 }), 9));
      u.add(d);
    }
    const E = u.clone().sub(P);
    if (E.length() > 0.03) {
      // Sonuç oku zincirin yanında durur ki üst üste binmesinler (eksen boyunca zincir düz çıkar)
      const yan = konu === 'cizgi' ? 0 : 0.13;
      pG.add(ustte(ok([P.x + yan, 0, P.z], E, RS.sonuc, { kalinlik: 0.034, uc: 0.2 }), 10), etiket('\\mathbf{E}', [P.x + yan + E.x * 1.1 + 0.2, 0, P.z + E.z * 1.08], { renk: RS.sonuc }));
    }
    // Seçili parçadan P'ye: çizgide tek ışın, halkada karşılıklı iki nokta (yan bileşenleri birbirini götürür)
    if (aktif >= 0 && aktif < pr.length) {
      const y = (pr[aktif].yer / A) * S;
      if (konu === 'cizgi') pG.add(cizgi([[y, 0, 0], P], RS.secili, { kesikli: true, opaklik: 0.9 }));
      if (konu === 'disk') for (const s of [1, -1]) {
        const a = new THREE.Vector3(s * y, 0, 0), d = P.clone().sub(a).normalize().multiplyScalar(0.75 * (Math.sign(D.Q) || 1));
        pG.add(cizgi([a, P], RS.secili, { kesikli: true, opaklik: 0.8 }), ustte(ok(P, d, RS.secili, { kalinlik: 0.02, uc: 0.12 }), 9));
      }
    }
  }

  // ---------- Grafik: log-log, iki limit kesikli; limitin yüzde 5'ten iyi olduğu yer boyalı ----------
  const graf = $<HTMLCanvasElement>('[data-grafik]'), cg = graf.getContext('2d')!, B = { sol: 42, sag: 10, ust: 10, alt: 34 };
  const LRENK = () => [RS.kisit, RS.y];
  function grafik(E: number, Es: number) {
    const [w, h] = tuvalHazirla(graf, cg), R = renkler(), c = cg, Q = (D.Q || 1) * 1e-9;
    if (!w) return;
    const n = 160, xs = Array.from({ length: n + 1 }, (_, i) => LR[0] + ((LR[1] - LR[0]) * i) / n), ys = xs.map((l) => boy(tamE(konu, Q, 10 ** l * A, D.x * A)));
    const ust = Math.log10(Math.max(...ys)) + 0.25, alt = Math.log10(Math.min(...ys)) - 0.15;
    const px = (l: number) => B.sol + ((l - LR[0]) / (LR[1] - LR[0])) * (w - B.sol - B.sag), py = (e: number) => B.ust + ((ust - Math.log10(e)) / (ust - alt)) * (h - B.ust - B.alt);
    c.font = YAZI_HUD; c.lineWidth = 1;
    for (const [v, ad] of [[0.1, '0,1'], [1, '1'], [10, '10']] as const) { const x = px(Math.log10(v)); c.strokeStyle = R.cizgi; c.beginPath(); c.moveTo(x, B.ust); c.lineTo(x, h - B.alt); c.stroke(); c.fillStyle = R.soluk; c.textAlign = 'center'; c.fillText(ad, x, h - B.alt + 14); }
    for (let k = Math.ceil(alt); k <= ust; k++) { const y = py(10 ** k); c.strokeStyle = R.cizgi; c.beginPath(); c.moveTo(B.sol, y); c.lineTo(w - B.sag, y); c.stroke(); c.fillStyle = R.soluk; c.textAlign = 'right'; c.fillText('10' + String(k).replace(/[-\d]/g, (d) => (d === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])), B.sol - 5, y + 4); }
    c.textAlign = 'center'; c.fillText(`r / ${T.boyAd}`, (B.sol + w - B.sag) / 2, h - 4);
    c.save(); c.beginPath(); c.rect(B.sol, B.ust, w - B.sol - B.sag, h - B.ust - B.alt); c.clip();
    L.forEach((l, j) => {
      const f = xs.map((x) => l.E(Q, 10 ** x * A));
      c.fillStyle = LRENK()[j]; c.globalAlpha = 0.13;
      xs.forEach((x, i) => { if (i < n && Math.abs(f[i] / ys[i] - 1) < HATA) c.fillRect(px(x), B.ust, px(xs[i + 1]) - px(x) + 0.6, h - B.ust - B.alt); });
      c.globalAlpha = 0.95; c.strokeStyle = LRENK()[j]; c.setLineDash([6, 5]); c.lineWidth = 1.5; c.beginPath(); xs.forEach((x, i) => (i ? c.lineTo(px(x), py(f[i])) : c.moveTo(px(x), py(f[i])))); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    });
    c.strokeStyle = RS.sonuc; c.lineWidth = 2.4; c.beginPath(); xs.forEach((x, i) => (i ? c.lineTo(px(x), py(ys[i])) : c.moveTo(px(x), py(ys[i])))); c.stroke();
    if (D.Q) {
      if (Es > 0) { c.strokeStyle = '#dfe7ff'; c.lineWidth = 1.6; c.beginPath(); c.arc(px(D.lr), kis(py(Es), B.ust, h - B.alt), 7.5, 0, 7); c.stroke(); }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(px(D.lr), py(E), 4, 0, 7); c.fill();
    }
    c.restore();
  }

  // ---------- Metin ----------
  const yuzde = (x: number) => (x < 0.001 ? '%0,1’den az' : `%${sayi(100 * x, x >= 0.995 ? 3 : 2).replace('.', ',')}`);
  /** f/E oranını cümleye çevirir: yakınsa yüzde, uzaksa kat. */
  const fark = (o: number) => (o > 2 ? `${sayi(o, 2)} kat büyük bulurum` : `${yuzde(Math.abs(o - 1))} yanılırım`);
  function metin(E: number, r: number, H: number, Fs: number) {
    if (!D.Q) return 'Yük sıfır: alan da yok, çizgi de yok.';
    const Q = D.Q * 1e-9, o = L.map((l) => l.E(Q, r) / E), h = o.map((v) => Math.abs(v - 1)), en = h[0] < h[1] ? 0 : 1;
    if (D.say < D.N) return `${D.say} / ${D.N} ${T.parcaAd} eklendi. Her ok bir öncekinin ucundan başlıyor; bittiğinde baştan sona çizilen ok E.`;
    let s: string;
    if (konu === 'kure') s = r < A * 0.999 ? `İçerideyim. Benden daha dıştaki kabukların itişleri birbirini tam götürüyor; yalnız içimde kalan yük (Q’nun ${yuzde((r / A) ** 3)} kadarı) kalıyor. Bu yüzden alan r ile doğru orantılı.` : 'Dışarıdayım. Uzakta olmam gerekmiyor: yüzeyin hemen dışında bile küre, merkezindeki bir nokta yük gibi davranıyor.';
    else if (h[en] < HATA) s = en ? `Buradan bakınca cisim neredeyse nokta. Nokta yük formülünü yazsam ${fark(o[1])}.` : `Kenarlar görüş alanımın dışında kaldı. Cismi ${L[0].ad} saysam ${fark(o[0])}.`;
    else s = `Ara bölge. ${L[0].ad.charAt(0).toLocaleUpperCase('tr') + L[0].ad.slice(1)} saysam ${fark(o[0])}, nokta yük saysam ${fark(o[1])}. İkisi de yetmiyor, toplamayı yapmam gerek.`;
    if (Fs > HATA) s += ` ${D.N} parça burada az: bir parça P’ye olan uzaklığımdan geniş, nokta sayılamıyor. N’yi artır.`;
    return `${s} ${H > 0.995 ? 'İtişlerin neredeyse hepsi aynı yönde.' : `İtişlerin ${yuzde(H)} kadarı sağ kaldı, gerisi birbirini götürdü.`}`;
  }

  // ---------- Çizimi toplama ----------
  let kare = 0, oynuyor = false, son = 0, dirty = true, alanEski = '', secili = -1, gorunur = true;
  function ciz() {
    dirty = false;
    const r = 10 ** D.lr, S = 2.15 / ((konu === 'kure' ? Math.max(r, 1) : r) + 0.3), Q = D.Q * 1e-9, pr = parcala(konu, Q, D.N, r * A, D.x * A);
    const say = Math.min(D.say, D.N), aktif = D.say < D.N ? Math.max(0, say - 1) : D.say === Infinity ? secili : -1;
    govdeCiz(S, aktif); pCiz(S, pr, say, aktif);
    const an = `${S.toFixed(5)}|${D.Q}|${D.cizgiler}`; if (an !== alanEski) { alanEski = an; alanCiz(S); }
    const E = boy(tamE(konu, Q, r * A, D.x * A)), Es = boy(topla(pr.slice(0, say))), H = D.Q ? hizalanma(konu, parcala(konu, Q, 600, r * A, D.x * A), r * A) : 0;
    hudYaz(kok, { E: `${sayi(E, 3)} V/m`, S: `${sayi(Es, 3)} V/m`, F: D.Q ? yuzde(Math.abs(Es / E - 1)) : '—', H: D.Q ? yuzde(H) : '—' });
    $('[data-o="r"]').textContent = r * A < 1 ? `${sayi(r * A * 100, 3)} cm` : `${sayi(r * A, 3)} m`;
    $('[data-o="Q"]').textContent = `${sayi(D.Q, 2)} nC`;
    $('[data-o="N"]').textContent = String(D.N);
    if (konu === 'cizgi') $('[data-o="x"]').textContent = `${sayi(D.x * A * 100, 3)} cm`;
    $<HTMLInputElement>('[data-g="r"]').value = String(D.lr);
    grafik(E, Es);
    $('[data-cumle]').textContent = metin(E, r * A, H, Math.abs(Es / E - 1));
    S3.iste();
  }
  function dongu(t: number) {
    kare = 0;
    if (oynuyor && t - son > Math.min(420, 6000 / D.N)) { son = t; D.say++; dirty = true; if (D.say >= D.N) dur(); }
    if (dirty) ciz();
    if (oynuyor && gorunur && !document.hidden) kare = requestAnimationFrame(dongu);
  }
  const iste = () => { dirty = true; if (!kare) kare = requestAnimationFrame(dongu); };
  const dur = () => { oynuyor = false; D.say = Infinity; $('[data-topla]').textContent = 'Tek tek topla'; };
  let gecis = 0;
  function git(lr: number) {
    const a = D.lr, no = ++gecis;
    S3.gecisEkle(gecisYap(0.9, (u) => { if (no !== gecis) return; D.lr = a + (lr - a) * u; iste(); }));
  }

  kok.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.g === 'r') { gecis++; D.lr = Number(t.value); } else if (t.dataset.g === 'x') D.x = Number(t.value); else if (t.dataset.g === 'Q') D.Q = Number(t.value); else if (t.dataset.g === 'N') { D.N = Number(t.value); secili = -1; dur(); } else if (t.hasAttribute('data-cizgiler')) D.cizgiler = t.checked; else return;
    iste();
  });
  const tam = $<HTMLButtonElement>('[data-tam]');
  tam.hidden = !document.fullscreenEnabled;
  const tamDegisti = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; iste(); };
  document.addEventListener('fullscreenchange', tamDegisti);
  kok.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!t) return;
    if (t.dataset.yer) return git(Math.log10(Number(t.dataset.yer)));
    if (t === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); return; }
    if (t.hasAttribute('data-topla')) { if (oynuyor) dur(); else { secili = -1; oynuyor = true; D.say = 0; son = 0; t.textContent = 'Durdur'; } iste(); }
  });
  // Grafikte sürüklemek P'yi yürütür
  const grafta = (e: PointerEvent) => { const r = graf.getBoundingClientRect(); gecis++; D.lr = kis(LR[0] + ((e.clientX - r.left - B.sol) / (r.width - B.sol - B.sag)) * (LR[1] - LR[0]), ...LR); iste(); };
  graf.addEventListener('pointerdown', (e) => { graf.setPointerCapture(e.pointerId); grafta(e); });
  graf.addEventListener('pointermove', (e) => { if (graf.hasPointerCapture(e.pointerId)) grafta(e); });
  // Cisme tıklamak bir parçayı seçer
  const tv = S3.renderer.domElement, isin = new THREE.Raycaster();
  let bx = 0, by = 0;
  tv.addEventListener('pointerdown', (e) => { bx = e.clientX; by = e.clientY; });
  tv.addEventListener('pointerup', (e) => {
    if (oynuyor || Math.hypot(e.clientX - bx, e.clientY - by) > 5) return;
    const r = tv.getBoundingClientRect();
    isin.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), S3.kamera);
    const v = isin.intersectObjects(govde.children.slice(0, D.N))[0]?.object, i = v ? govde.children.indexOf(v) : -1;
    secili = i === secili ? -1 : i; iste();
  });

  $('[data-lej]').innerHTML = `<b style="color:${RS.sonuc}">tam</b> · ${L.map((l, i) => `<b style="color:${LRENK()[i]}">${l.ad}</b> ${tex(l.tex)}`).join(' · ')}. Boyalı yerde o limitin hatası %5'ten az. Halka: N parçanın toplamı.`;
  const goz = new IntersectionObserver((g) => { gorunur = g[g.length - 1].isIntersecting; if (gorunur && oynuyor && !kare) kare = requestAnimationFrame(dongu); });
  goz.observe(kok);
  const gizli = () => { if (!document.hidden && oynuyor && gorunur && !kare) kare = requestAnimationFrame(dongu); };
  document.addEventListener('visibilitychange', gizli);
  const boyut = new ResizeObserver(() => iste()); boyut.observe(graf);
  ayrilirkenYap(() => { cancelAnimationFrame(kare); oynuyor = false; goz.disconnect(); boyut.disconnect(); document.removeEventListener('visibilitychange', gizli); document.removeEventListener('fullscreenchange', tamDegisti); bosalt(govde); bosalt(alanG); bosalt(pG); S3.yokEt(); });
  iste();
}
