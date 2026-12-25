// GÖRÜNTÜ YÜKÜ, çizim ve arayüz (v0.24.0). Hesap goruntu.ts'te (R = 1, q = 1). Ekrandaki sayılar R = 10 cm, q = 3 nC için.
import { sahneKur, THREE, etiket, nokta, cizgi, gecisYap } from '../sahne3b';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { tex, kis, sayi as sayi0 } from '../tezgah/ortak';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudYaz } from '../gorsel/hud';
import { ayrilirkenYap } from '../sayfa';
import { K } from './emt';
import { cizgiIzle, dogruGoruntu, kuvvet, potansiyel, sifirKure, sigma, yuzeyHatasi, type Goruntu } from './goruntu';

const R = 0.1, Q = 3e-9, ARTI = new THREE.Color('#ff7a6b'), EKSI = new THREE.Color('#5aa9ff'), SIFIR = new THREE.Color('#1c2438'), METAL = new THREE.Color('#4a556e');
const sayi = (x: number, b: number) => sayi0(x, b).replace('.', ',');
type Kip = 'gercek' | 'hayali' | 'bul';

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const S3 = sahneKur($('[data-sahne]'), { kamera: { konum: [0.8, -8.4, 3.0], hedef: [0, 0, 0] }, yakinlik: [3, 20] }), RS = sozlukRenkleri();
  const D = { a: 2, kip: 'gercek' as Kip, q: -0.85, b: 0.2 };
  $('[data-formul]').innerHTML = ["q' = -\\dfrac{R}{a}\\,q", 'b = \\dfrac{R^2}{a}', "F = \\dfrac{k\\,q\\,q'}{(a-b)^2}"].map((f) => `<span>${tex(f)}</span>`).join('');
  const G = new THREE.Group(), LG = new THREE.Group();
  S3.sahne.add(G, LG);
  const bosalt = (g: THREE.Group) => { for (const c of [...g.children]) { c.traverse((n) => { const m = n as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); (n as unknown as { element?: HTMLElement }).element?.remove(); }); g.remove(c); } };
  const olcek = () => { const S = Math.min(1.75, 5.6 / (D.a + 1.4)); return { S, x0: (-S * (D.a - 1)) / 2 }; };
  const gor = (): Goruntu => (D.kip === 'bul' ? { q: D.q, b: D.b } : dogruGoruntu(D.a));

  // ---------- Küre: rengi yüzey yükü (metal) ya da yüzey potansiyeli (kendin bul) ----------
  function kureCiz(S: number, x0: number, g: Goruntu) {
    const geo = new THREE.SphereGeometry(S, 72, 48), p = geo.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(), enS = Math.abs(sigma(D.a, 1));
    for (let i = 0; i < p.count; i++) {
      const cs = p.getX(i) / S;
      if (D.kip === 'bul') { const v = potansiyel(D.a, g, cs, Math.sqrt(Math.max(0, 1 - cs * cs))) * D.a; k.copy(SIFIR).lerp(v > 0 ? ARTI : EKSI, Math.min(1, Math.sqrt(Math.abs(v)) * 0.95)); }
      else k.copy(METAL).lerp(EKSI, Math.pow(Math.abs(sigma(D.a, cs)) / enS, 0.8));
      c.set([k.r, k.g, k.b], 3 * i);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const op = { gercek: 1, hayali: 0.07, bul: 0.5 }[D.kip];
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, emissive: '#ffffff', emissiveIntensity: 0, transparent: op < 1, opacity: op, depthWrite: op >= 1 }));
    m.position.x = x0; G.add(m);
    // Topraklama işareti
    const y = -S, t = (w: number, d: number) => cizgi([[x0 - w, 0, y - d], [x0 + w, 0, y - d]], '#9aa7c7', { opaklik: D.kip === 'hayali' ? 0.25 : 0.9 });
    G.add(cizgi([[x0, 0, y], [x0, 0, y - 0.35]], '#9aa7c7', { opaklik: D.kip === 'hayali' ? 0.25 : 0.9 }), t(0.2, 0.35), t(0.13, 0.42), t(0.06, 0.49));
    if (D.kip === 'hayali') G.add(cember(x0, S, '#9aa7c7', 0.7, true));
  }
  const cember = (x: number, r: number, renk: string, op: number, kesikli = false) => cizgi(Array.from({ length: 97 }, (_, i) => [x + r * Math.cos((i / 48) * Math.PI), 0, r * Math.sin((i / 48) * Math.PI)] as [number, number, number]), renk, { kesikli, opaklik: op });

  function yukler(S: number, x0: number, g: Goruntu) {
    const P: [number, number, number] = [x0 + S * D.a, 0, 0];
    G.add(nokta(P, '#ff7a6b', 0.13), etiket('q', [P[0], 0, 0.34], { renk: '#ffb3a8' }));
    if (D.kip === 'gercek') return;
    const m = nokta([x0 + S * g.b, 0, 0], '#5aa9ff', 0.05 + 0.1 * Math.sqrt(-g.q));
    (m.material as THREE.Material).depthTest = false; (m.material as THREE.Material).transparent = true; m.renderOrder = 9;
    G.add(m, etiket("q'", [x0 + S * g.b, 0, 0.34], { renk: '#a9d2ff' }));
    const z = -0.32; // ölçü: b ve a
    G.add(cizgi([[x0, 0, z], [x0 + S * g.b, 0, z]], '#a9d2ff'), etiket('b', [x0 + (S * g.b) / 2, 0, z - 0.2], { renk: '#a9d2ff' }));
    if (D.kip === 'bul') { const s = sifirKure(D.a, g); if (s && s.r < 12) { G.add(cember(x0 + S * s.x, S * s.r, RS.kisit, 1)); const e = etiket('V = 0', [x0 + S * (s.x - s.r * 0.72), 0, S * s.r * 0.72 + 0.2], { renk: RS.kisit }); G.add(e); } }
  }

  // ---------- Alan çizgileri ----------
  function cizgiler(S: number, x0: number, g: Goruntu) {
    const N = 14, TUR = 6, dis: number[] = [], ic: number[] = [], uc: [THREE.Vector3, THREE.Vector3][] = [];
    for (let i = 0; i < N; i++) {
      const { n } = cizgiIzle(D.a, g, -1 + (2 * (i + 0.5)) / N, D.kip === 'gercek', 14 / S);
      for (let k = 0; k < TUR; k++) {
        const f = ((k + 0.5) / TUR) * 2 * Math.PI, yer = (p: [number, number]) => new THREE.Vector3(x0 + S * p[0], S * p[1] * Math.cos(f), S * p[1] * Math.sin(f));
        let o = yer(n[0]), yol = 0, kondu = false;
        for (let j = 1; j < n.length; j++) {
          const q = yer(n[j]), icte = Math.hypot(...n[j]) < 0.9999 || Math.hypot(...n[j - 1]) < 0.9999;
          (icte ? ic : dis).push(o.x, o.y, o.z, q.x, q.y, q.z);
          yol += q.distanceTo(o); if (!kondu && (i + k) % 2 === 0 && !icte && yol > Math.min(1.35, 0.6 * S * (D.a - 1)) * (0.75 + 0.5 * ((i * 5) % 7) / 6)) { kondu = true; uc.push([q, q.clone().sub(o).normalize()]); }
          o = q;
        }
      }
    }
    for (const [p, op] of [[dis, 0.42], [ic, 0.2]] as const) if (p.length) LG.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: RS.aki, transparent: true, opacity: op, depthWrite: false })));
    const u = new THREE.InstancedMesh(new THREE.ConeGeometry(0.042, 0.14, 8), new THREE.MeshBasicMaterial({ color: RS.aki, transparent: true, opacity: 0.8 }), uc.length), m = new THREE.Matrix4(), dq = new THREE.Quaternion(), y = new THREE.Vector3(0, 1, 0), bir = new THREE.Vector3(1, 1, 1);
    uc.forEach(([k, d], i) => u.setMatrixAt(i, m.compose(k, dq.setFromUnitVectors(y, d), bir)));
    LG.add(u);
  }

  // ---------- Grafik: yüzey boyunca, θ yükün olduğu yönden ----------
  const graf = $<HTMLCanvasElement>('[data-grafik]'), c = graf.getContext('2d')!;
  function grafik(g: Goruntu) {
    const [w, h] = tuvalHazirla(graf, c), r = renkler(), B = { sol: 48, sag: 10, ust: 12, alt: 32 }; if (!w) return;
    const bul = D.kip === 'bul', N = 180;
    const f = (t: number) => (bul ? (K * Q / R) * potansiyel(D.a, g, Math.cos(t), Math.sin(t)) : ((Q / (R * R)) * sigma(D.a, Math.cos(t))) * 1e9);
    const ys = Array.from({ length: N + 1 }, (_, i) => f((Math.PI * i) / N)), sinir = (K * Q) / R / D.a;
    let ust = Math.max(0, ...ys), alt = Math.min(0, ...ys); if (bul) { ust = Math.max(ust, 0.25 * sinir); alt = Math.min(alt, -0.25 * sinir); }
    const pay = (ust - alt) * 0.08; ust += pay; alt -= pay;
    const px = (i: number) => B.sol + (i / N) * (w - B.sol - B.sag), py = (v: number) => B.ust + ((ust - v) / (ust - alt)) * (h - B.ust - B.alt);
    c.font = YAZI_HUD; c.strokeStyle = r.cizgi; c.lineWidth = 1; c.fillStyle = r.soluk; c.textAlign = 'center';
    for (const d of [0, 45, 90, 135, 180]) { c.beginPath(); c.moveTo(px(d), B.ust); c.lineTo(px(d), h - B.alt); c.stroke(); c.fillText(`${d}°`, kis(px(d), B.sol, w - 18), h - B.alt + 14); }
    c.fillText('θ, yükün olduğu yönden', (B.sol + w) / 2, h - 3);
    c.textAlign = 'right'; const uc = bul ? [ust - pay, alt + pay] : [alt + pay]; for (const v of uc) c.fillText(sayi(v, 3), B.sol - 5, py(v) + 4);
    c.fillText('0', B.sol - 5, py(0) + 4);
    c.strokeStyle = bul ? RS.kisit : r.soluk; c.setLineDash(bul ? [] : [4, 4]); c.beginPath(); c.moveTo(B.sol, py(0)); c.lineTo(w - B.sag, py(0)); c.stroke(); c.setLineDash([]);
    c.strokeStyle = RS.sonuc; c.lineWidth = 2.4; c.beginPath(); ys.forEach((v, i) => (i ? c.lineTo(px(i), py(v)) : c.moveTo(px(i), py(v)))); c.stroke();
    $('[data-grafikad]').textContent = bul ? 'YÜZEYDEKİ POTANSİYEL (V): SIFIR OLMALI' : 'YÜZEY YÜKÜ (nC/m²)';
  }

  const yuzde = (x: number) => `%${sayi(100 * x, x < 0.1 ? 2 : 3).replace('.', ',')}`;
  function metin(g: Goruntu, hata: number) {
    if (D.kip === 'gercek') return `Yük, metaldeki elektronları kendine çekti; topraktan da takviye geldi. Yakın yüzde toplanan eksi yükün toplamı q’nun ${yuzde(1 / D.a)} kadarı. q’dan çıkan çizgilerin de o kadarı kürede bitiyor, hepsi yüzeye dik.`;
    if (D.kip === 'hayali') return D.a < 1.25 ? 'Yüzey bu kadar yakından düz görünüyor. Görüntü yükü yüzeyin öbür tarafında neredeyse aynı uzaklıkta ve neredeyse aynı büyüklükte: düzlem ayna.' : D.a > 5 ? 'Uzaktayken görüntü zayıflıyor ve merkeze yaklaşıyor; çekim de hızla azalıyor.' : 'Metali kaldırdım, içine tek bir yük koydum. Dışarıdaki çizgiler hiç kıpırdamadı. İçerideki kısım uydurma: gerçek metalin içinde alan yok.';
    if (hata < 0.02) return 'Buldun. Küre baştan başa sıfır voltta, mor V = 0 yüzeyi de metalin üstüne oturdu. Dışarıdan bakan biri metal küreyle bu yükü ayırt edemez.';
    const s = sifirKure(D.a, g);
    if (!s) return 'Mor yüzey yok: q′ sıfırken ya da q kadar büyükken V = 0 kapalı bir küre olmuyor.';
    const tarafa = s.x > 0.02 ? 'sağa kaymış' : s.x < -0.02 ? 'sola kaymış' : 'ortada', boy = s.r > 1.02 ? 'büyük' : s.r < 0.98 ? 'küçük' : 'doğru boyda';
    return `Mavi q′ yükünü sürükle, büyüklüğünü değiştir. Kırmızı yer artıda, mavi yer ekside kalmış. Mor V = 0 yüzeyi hep bir küre; şu an ${tarafa}, ${boy}. Metalin üstüne oturtmaya çalış.`;
  }

  function ciz() {
    const { S, x0 } = olcek(), g = gor(), hata = yuzeyHatasi(D.a, g);
    bosalt(G); bosalt(LG); kureCiz(S, x0, g); yukler(S, x0, g); cizgiler(S, x0, g); grafik(g);
    const F = Math.abs(D.kip === 'bul' ? g.q / Math.max(0.02, D.a - g.b) ** 2 : kuvvet(D.a)) * ((K * Q * Q) / (R * R)), uz = (x: number) => `${sayi(x * R * 100, 3)} cm`, nc = (x: number) => `${sayi(x * Q * 1e9, 3)} nC`;
    hudYaz(kok, { q: nc(g.q), b: uz(g.b), F: `${sayi(F * 1e6, 3)} μN`, V: `${sayi(hata < 1e-9 ? 0 : (hata * K * Q) / R / D.a, 3)} V` });
    $('[data-o="a"]').textContent = uz(D.a); $('[data-o="q"]').textContent = nc(D.q); $('[data-o="b"]').textContent = uz(D.b);
    for (const k of ['a', 'q', 'b'] as const) $<HTMLInputElement>(`[data-g="${k}"]`).value = String(D[k]);
    $('[data-formul]').style.visibility = D.kip === 'bul' && hata >= 0.02 ? 'hidden' : ''; // bulana kadar formül saklı
    const t = metin(g, hata); if ($('[data-cumle]').textContent !== t) $('[data-cumle]').textContent = t;
    S3.iste();
  }
  let kare = 0, gecis = 0;
  const iste = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; ciz(); }); };

  // ---------- Girdi ----------
  kok.addEventListener('input', (e) => { const t = e.target as HTMLInputElement, k = t.dataset.g as 'a' | 'q' | 'b' | undefined; if (!k) return; gecis++; D[k] = Number(t.value); iste(); });
  const tam = $<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled;
  const tamD = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; iste(); };
  document.addEventListener('fullscreenchange', tamD);
  kok.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!t) return;
    if (t.dataset.yer) { const a0 = Math.log(D.a - 1), a1 = Math.log(Number(t.dataset.yer) - 1), no = ++gecis; S3.gecisEkle(gecisYap(0.9, (u) => { if (no !== gecis) return; D.a = 1 + Math.exp(a0 + (a1 - a0) * u); iste(); })); }
    else if (t.dataset.kip) { D.kip = t.dataset.kip as Kip; kok.querySelectorAll('[data-kip]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.kip === D.kip))); $('[data-bulkutu]').hidden = D.kip !== 'bul'; iste(); }
    else if (t === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); }
  });
  // Yükleri eksen üstünde sürükleme
  const tv = S3.renderer.domElement, isin = new THREE.Raycaster(), duzlem = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v = new THREE.Vector3();
  let tutulan: 'a' | 'b' | null = null;
  const ekrana = (x: number) => { const r = tv.getBoundingClientRect(); v.set(x, 0, 0).project(S3.kamera); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; };
  const yakinYuk = (e: PointerEvent): 'a' | 'b' | null => { const { S, x0 } = olcek(), u = (x: number) => { const p = ekrana(x0 + S * x); return Math.hypot(p[0] - e.clientX, p[1] - e.clientY); }; if (D.kip === 'bul' && u(D.b) < 20) return 'b'; return u(D.a) < 20 ? 'a' : null; };
  let olc = { S: 1, x0: 0 };
  tv.addEventListener('pointerdown', (e) => { tutulan = yakinYuk(e); if (tutulan) { S3.kontrol.enabled = false; olc = olcek(); tv.setPointerCapture(e.pointerId); gecis++; } });
  tv.addEventListener('pointermove', (e) => {
    if (!tutulan) { if (!e.buttons) tv.style.cursor = yakinYuk(e) ? 'ew-resize' : ''; return; }
    const r = tv.getBoundingClientRect(); isin.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), S3.kamera);
    if (!isin.ray.intersectPlane(duzlem, v)) return;
    if (tutulan === 'b') D.b = kis((v.x - olc.x0) / olc.S, 0, 0.98);
    else D.a = kis((v.x - olc.x0) / olc.S, 1.06, 8); // sürüklerken ölçek basılan andaki ölçektir
    iste();
  });
  const birak = () => { if (tutulan) S3.kontrol.enabled = true; tutulan = null; };
  tv.addEventListener('pointerup', birak); tv.addEventListener('pointercancel', birak);
  const boyut = new ResizeObserver(iste); boyut.observe(graf);
  ayrilirkenYap(() => { cancelAnimationFrame(kare); gecis++; boyut.disconnect(); document.removeEventListener('fullscreenchange', tamD); bosalt(G); bosalt(LG); S3.yokEt(); });
  iste();
}
