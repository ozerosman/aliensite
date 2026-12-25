// İKİ KATMANLI DİELEKTRİK, çizim ve arayüz (v0.25.0). Hesap dielektrik.ts'te.
// Kutu: x −2,6..2,6, y −1,1..1,1, z −1,25..1,25; + plaka üstte, alan aşağı. Her molekül bir artı bir eksi top; aralarındaki açıklık P ile orantılı (çok büyütülmüş).
// Çizgi sıklığı: D çizgileri D'nin dik bileşeniyle, E çizgileri E'nin dik bileşeniyle orantılı.
import { sahneKur, THREE, etiket } from '../sahne3b';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { tex, kis, sayi as sayi0 } from '../tezgah/ortak';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudYaz } from '../gorsel/hud';
import { ayrilirkenYap } from '../sayfa';
import { MADDELER, kirilma, kondansator, type KSonuc, type Sonuc, type V2 } from './dielektrik';

const X = 2.6, Yk = 1.1, Z = 1.25, ACIKLIK = 0.26, ARTI = '#ff7a6b', EKSI = '#5aa9ff', PLAKA = { V: 10, d: 1e-3, A: 0.01 }, ALAN = 1e4;
const sayi = (x: number, b = 3) => sayi0(x, b).replace('.', ',');
type Kip = 'plaka' | 'sinir';

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const S3 = sahneKur($('[data-sahne]'), { kamera: { konum: [0.8, -8.4, 1.7], hedef: [0, 0, 0] }, yakinlik: [3, 18] }), RS = sozlukRenkleri();
  const eps = (id: string) => MADDELER.find((m) => m.id === id)!.eps, ilk = (n: number) => Math.log10(eps($<HTMLSelectElement>(`[data-madde="${n}"]`).value));
  const D = { kip: kok.dataset.dielektrik as Kip, l1: ilk(1), l2: ilk(2), t: 0.5, aci: 40, cizgi: 'E' as 'E' | 'D', pil: true, sigma: 0 };
  const G = new THREE.Group(); S3.sahne.add(G);
  const bosalt = () => { for (const c of [...G.children]) { c.traverse((n) => { const m = n as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); (n as unknown as { element?: HTMLElement }).element?.remove(); }); G.remove(c); } };
  const m4 = new THREE.Matrix4(), dq = new THREE.Quaternion(), YY = new THREE.Vector3(0, 1, 0), BIR = new THREE.Vector3(1, 1, 1);
  const toplar = (n: [number, number, number][], r: number, renk: string, op = 1) => { if (!n.length) return; const g = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshLambertMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.35, transparent: op < 1, opacity: op }), n.length); n.forEach((p, i) => g.setMatrixAt(i, m4.makeTranslation(...p))); G.add(g); };

  function sahne(s: Sonuc, k: KSonuc | null, e1: number, e2: number) {
    bosalt();
    const z0 = k ? Z - 2 * Z * D.t : 0, enP = Math.max(Math.hypot(...s.P1), Math.hypot(...s.P2), 1e-30), enD = Math.max(Math.hypot(...s.D1), Math.hypot(...s.D2));
    // Katmanlar: ε büyüdükçe dolgunlaşan kutular
    for (const [zu, za, e] of [[Z, z0, e1], [z0, -Z, e2]] as const) {
      const b = new THREE.BoxGeometry(2 * X, 2 * Yk, zu - za), o = e > 1.001 ? 0.05 + 0.1 * Math.log10(e) : 0;
      if (o) { const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: '#7fa3e0', transparent: true, opacity: o, depthWrite: false })); m.position.z = (zu + za) / 2; G.add(m); }
      const kn = new THREE.LineSegments(new THREE.EdgesGeometry(o ? b.clone() : b), new THREE.LineBasicMaterial({ color: '#6d7ea8', transparent: true, opacity: 0.5 })); kn.position.z = (zu + za) / 2; G.add(kn);
    }
    // Moleküller: artı uç alan yönüne, eksi uç tersine kayar
    const art: [number, number, number][] = [], eks: [number, number, number][] = [], ad = 0.58, cubuk: number[] = []; // moleküller ön yüzde tek sıra, çizgiler arkada
    for (const [zu, za, e, P] of [[Z, z0, e1, s.P1], [z0, -Z, e2, s.P2]] as [number, number, number, V2][]) {
      if (e < 1.001) continue;
      const kat = Math.max(1, Math.round((zu - za) / 0.48)), h = (zu - za) / kat, dx = ((P[0] / enP) * ACIKLIK) / 2, dz = ((-P[1] / enP) * ACIKLIK) / 2;
      for (let a = 0; a < kat; a++) for (let i = -4; i <= 4; i++) { const y = -Yk, x = i * ad, z = zu - h * (a + 0.5); art.push([x + dx, y, z + dz]); eks.push([x - dx, y, z - dz]); cubuk.push(x + dx, y, z + dz, x - dx, y, z - dz); }
    }
    toplar(art, 0.062, ARTI); toplar(eks, 0.062, EKSI);
    if (cubuk.length) G.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(cubuk, 3)), new THREE.LineBasicMaterial({ color: '#dfe7ff', transparent: true, opacity: 0.7 })));
    // Yüzeylerdeki bağlı yük: rengi işareti, koyuluğu miktarı
    const yuzey = (z: number, q: number) => { if (Math.abs(q) < 1e-6 * enD) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, 2 * Yk), new THREE.MeshBasicMaterial({ color: q > 0 ? ARTI : EKSI, transparent: true, opacity: 0.12 + 0.5 * Math.min(1, Math.abs(q) / enD), side: THREE.DoubleSide, depthWrite: false })); m.position.z = z; G.add(m); };
    yuzey(z0, s.sigmaB);
    if (k) {
      yuzey(Z - 0.03, k.ust); yuzey(-Z + 0.03, k.alt);
      for (const [z, r, i] of [[Z + 0.09, ARTI, 1], [-Z - 0.09, EKSI, -1]] as const) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(2 * X, 2 * Yk, 0.08), new THREE.MeshStandardMaterial({ color: '#8b93a8', roughness: 0.4, metalness: 0.5 })); p.position.z = z; G.add(p);
        // Serbest yük: sayısı σ ile orantılı
        const n = Math.round(kis(k.sigma / 5e-6, 0, 1) ** 0.5 * 60), q: [number, number, number][] = []; for (let a = 0; a < n; a++) q.push([-X + 2 * X * ((a * 0.618034) % 1), -Yk + (2 * Yk * (a + 0.5)) / n, z + i * 0.07]); toplar(q, 0.045, r);
      }
      G.add(etiket('+', [X + 0.25, 0, Z + 0.09], { renk: ARTI, boyut: 1.3 }), etiket('-', [X + 0.25, 0, -Z - 0.09], { renk: EKSI, boyut: 1.3 }));
    } else {
      const n: THREE.Vector3[] = [new THREE.Vector3(0, -Yk, Z), new THREE.Vector3(0, -Yk, -Z)]; const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(n), new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.1, gapSize: 0.08, transparent: true, opacity: 0.55 })); l.computeLineDistances(); G.add(l);
    }
    G.add(etiket(`\\varepsilon_1 = ${sayi(e1).replace(',', '{,}')}`, [-X - 0.85, 0, (Z + z0) / 2], { renk: '#c9d3ea' }), etiket(`\\varepsilon_2 = ${sayi(e2).replace(',', '{,}')}`, [-X - 0.85, 0, (z0 - Z) / 2], { renk: '#c9d3ea' }));
    // Alan çizgileri
    const E = D.cizgi === 'E', a1 = E ? s.E1 : s.D1, a2 = E ? s.E2 : s.D2, en = Math.max(a1[1], a2[1]) || 1, renk = E ? RS.aki : RS.kisit, p: number[] = [], uc: [THREE.Vector3, THREE.Vector3][] = [], nx = 22;
    for (const y of [-0.35, 0.45]) for (let i = 0; i < nx * 3; i++) {
      const x = -X * 3 + ((i + 0.5) / nx) * 2 * X, sira = (i * 0.618034 + (y + 1) * 0.37) % 1;
      for (const [a, bas, son] of [[a1, z0, Z], [a2, z0, -Z]] as [V2, number, number][]) {
        if (sira > a[1] / en) continue;
        const eg = a[0] / Math.max(1e-30, a[1]); // z aşağı indikçe x artar
        let zA = bas, zB = son, xA = x, xB = x - eg * (son - bas);
        const kes = (sin: number) => { if ((xA - sin) * (xB - sin) < 0) { const u = (sin - xA) / (xB - xA), zz = zA + u * (zB - zA); if (Math.abs(xA) > X) { xA = sin; zA = zz; } else { xB = sin; zB = zz; } } };
        kes(-X); kes(X); if (Math.abs(xA) > X + 1e-6 || Math.abs(xB) > X + 1e-6) continue;
        p.push(xA, y, zA, xB, y, zB);
        const zo = (bas + son) / 2, xo = x - eg * (zo - bas); // oklar katmanın ortasında aynı hizada
        if (Math.abs(son - bas) > 0.3 && Math.abs(xo) < X - 0.05) uc.push([new THREE.Vector3(xo, y, zo), new THREE.Vector3(a[0], 0, -a[1]).normalize()]);
      }
    }
    G.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: 0.6 })));
    const g = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.13, 8), new THREE.MeshBasicMaterial({ color: renk }), uc.length); uc.forEach(([c, d], i) => g.setMatrixAt(i, m4.compose(c, dq.setFromUnitVectors(YY, d), BIR))); G.add(g);
  }

  // ---------- Panel çizimi ----------
  const graf = $<HTMLCanvasElement>('[data-grafik]'), c = graf.getContext('2d')!;
  function kesit(k: KSonuc) { // yukarıdan aşağıya: V, E, D
    const [w, h] = tuvalHazirla(graf, c), r = renkler(); if (!w) return; const sol = 58, ust = 22, alt = 8, H = h - ust - alt, y = (u: number) => ust + u * H, g = (w - sol - 10) / 3, Vt = k.V1 + k.V2;
    c.font = YAZI_HUD; c.textAlign = 'right'; c.fillStyle = r.soluk; c.fillText('+ plaka', sol - 6, y(0) + 5); c.fillText('sınır', sol - 6, kis(y(D.t) + 4, y(0) + 19, y(1) - 13)); c.fillText('− plaka', sol - 6, y(1) + 2);
    c.strokeStyle = r.cizgi; c.lineWidth = 1; for (const u of [0, D.t, 1]) { c.beginPath(); c.moveTo(sol, y(u)); c.lineTo(w - 8, y(u)); c.stroke(); }
    const enE = Math.max(k.E1[1], k.E2[1]);
    [['V', RS.sonuc, [[1, 0], [k.V2 / Vt, D.t], [0, 1]]], ['E', RS.aki, [[k.E1[1] / enE, 0], [k.E1[1] / enE, D.t], [k.E2[1] / enE, D.t], [k.E2[1] / enE, 1]]], ['D', RS.kisit, [[0.8, 0], [0.8, 1]]]].forEach(([ad, renk, n], i) => {
      const x = (v: number) => sol + g * i + 8 + v * (g - 22); c.strokeStyle = r.cizgi; c.beginPath(); c.moveTo(x(0), y(0)); c.lineTo(x(0), y(1)); c.stroke();
      c.strokeStyle = renk as string; c.lineWidth = 2.4; c.beginPath(); (n as number[][]).forEach(([v, u], j) => (j ? c.lineTo(x(v), y(u)) : c.moveTo(x(v), y(u)))); c.stroke(); c.lineWidth = 1; c.fillStyle = renk as string; c.textAlign = 'left'; c.fillText(ad as string, x(0), 13);
    });
  }
  function vektorler(s: Sonuc) { // iki yanda E ve D, bileşenleriyle
    const [w, h] = tuvalHazirla(graf, c), r = renkler(); if (!w) return; const m = h / 2;
    c.font = YAZI_HUD; c.strokeStyle = r.soluk; c.lineWidth = 1; c.beginPath(); c.moveTo(8, m); c.lineTo(w - 8, m); c.stroke();
    const okc = (x0: number, y0: number, x1: number, y1: number, renk: string, k: number) => { const l = Math.hypot(x1 - x0, y1 - y0); if (l < 2) return; const u = [(x1 - x0) / l, (y1 - y0) / l], b = Math.min(8, l * 0.6); c.strokeStyle = c.fillStyle = renk; c.lineWidth = k; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - u[0] * b * 0.7, y1 - u[1] * b * 0.7); c.stroke(); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - u[0] * b - u[1] * b * 0.45, y1 - u[1] * b + u[0] * b * 0.45); c.lineTo(x1 - u[0] * b + u[1] * b * 0.45, y1 - u[1] * b - u[0] * b * 0.45); c.fill(); };
    ([['E', s.E1, s.E2, RS.aki], ['D', s.D1, s.D2, RS.kisit]] as [string, V2, V2, string][]).forEach(([ad, a, b, renk], i) => {
      const cx = w * (0.25 + 0.5 * i), k = Math.min((w * 0.21) / Math.max(a[0], b[0], 1e-30), (m - 20) / Math.max(a[1], b[1]));
      c.strokeStyle = r.cizgi; c.setLineDash([4, 4]); c.lineWidth = 1; c.beginPath(); c.moveTo(cx, 6); c.lineTo(cx, h - 6);
      if (i === 0) { c.moveTo(cx - a[0] * k, 6); c.lineTo(cx - a[0] * k, m); c.moveTo(cx + b[0] * k, m); c.lineTo(cx + b[0] * k, h - 6); } else { c.moveTo(cx - w * 0.22, m - a[1] * k); c.lineTo(cx + w * 0.22, m - a[1] * k); c.moveTo(cx - w * 0.22, m + b[1] * k); c.lineTo(cx + w * 0.22, m + b[1] * k); }
      c.stroke(); c.setLineDash([]);
      okc(cx - a[0] * k, m - a[1] * k, cx, m, renk, 2.4); okc(cx, m, cx + b[0] * k, m + b[1] * k, renk, 2.4);
      c.fillStyle = renk; c.textAlign = 'left'; c.fillText(`${ad}₁`, cx + 6, 14); c.fillText(`${ad}₂`, cx - 20, h - 8);
    });
  }

  function metin(s: Sonuc & { aci2?: number }, k: KSonuc | null, e1: number, e2: number): string {
    const ayni = Math.abs(e1 / e2 - 1) < 0.01, isa = s.sigmaB > 0 ? 'artı' : 'eksi';
    if (D.cizgi === 'D') return `D çizgileri sınırı görmüyor bile: üstteki sayı alttakiyle aynı. ${k ? 'Yalnız plakalardaki serbest yükte başlayıp bitiyorlar.' : 'Yönleri değişiyor ama hiçbiri sınırda başlamıyor ya da bitmiyor.'} E çizgilerine geçince aradaki fark bağlı yükü gösterecek.`;
    if (ayni) return 'İki yan aynı madde. Birinin artı uçları öbürünün eksi uçlarını tam örtüyor; sınırda yük kalmıyor, alan da hiçbir şey fark etmiyor.';
    if (k) {
      const [az, cok] = k.E1[1] > k.E2[1] ? ['1.', k.V1] : ['2.', k.V2], o = Math.max(e1, e2) / Math.min(e1, e2);
      return `Alan, ε’si küçük olan ${az} maddede ${sayi(o, 2)} kat büyük; gerilimin %${sayi((100 * cok) / (k.V1 + k.V2), 3)} kadarı onun üstünde. E çizgilerinin sayısı sınırda değişiyor, çünkü orada ${isa} bağlı yük duruyor.${Math.min(e1, e2) < 1.01 && (k.E1[1] > k.E2[1] ? D.t : 1 - D.t) < 0.2 ? ' Yalıtkanların içindeki hava kabarcıkları bu yüzden tehlikeli: alan orada yoğunlaşıyor.' : ''}`;
    }
    if (D.aci === 0) return `Alan dik geliyor, kırılacak bir şey yok; yalnız büyüklüğü değişiyor. Sınırda ${isa} yük var.`;
    return e2 > e1 ? `Alan daha kolay kutuplanan maddeye geçince dikten uzaklaşıp yüzeye yatıyor. Yüzey boyunca bileşen aynı, dik bileşen ${sayi(e2 / e1, 2)} kat küçük. Sınırdaki ${isa} yük dik bileşenin bir kısmını bastırıyor.` : `Alan daha zor kutuplanan maddeye geçince dikleşiyor: yüzey boyunca bileşen aynı, dik bileşen ${sayi(e1 / e2, 2)} kat büyük.${e1 / e2 > 15 ? ' Oran büyüdükçe 1. madde metale benziyor, alan yüzeyinden dik çıkıyor.' : ''}`;
  }

  function ciz() {
    const e1 = 10 ** D.l1, e2 = 10 ** D.l2, k = D.kip === 'plaka' ? kondansator(e1, e2, D.t, PLAKA, D.pil ? undefined : D.sigma) : null, a = (D.aci * Math.PI) / 180, kr = k ? null : kirilma(e1, e2, a, ALAN), s: Sonuc = k ?? kr!;
    if (k && D.pil) D.sigma = k.sigma;
    sahne(s, k, e1, e2);
    $('[data-formul]').innerHTML = (k ? ['D = \\varepsilon_1 \\varepsilon_0 E_1 = \\varepsilon_2 \\varepsilon_0 E_2 = \\sigma', 'V = E_1 d_1 + E_2 d_2'] : ['E_1^{\\parallel} = E_2^{\\parallel}', 'D_1^{\\perp} = D_2^{\\perp}', '\\dfrac{\\tan\\theta_2}{\\tan\\theta_1} = \\dfrac{\\varepsilon_2}{\\varepsilon_1}']).map((f) => `<span>${tex(f)}</span>`).join('');
    const nc = `${sayi(s.sigmaB * 1e9)} nC/m²`, oran = (p: V2, q: V2) => sayi(Math.hypot(...q) / Math.hypot(...p));
    if (k) { kesit(k); hudYaz(kok, { pE1: `${sayi(k.E1[1] / 1000)} kV/m`, pE2: `${sayi(k.E2[1] / 1000)} kV/m`, pV: `${sayi(k.V1 + k.V2)} V`, pC: `${sayi(k.C * 1e12)} pF`, pS: nc }); }
    else { vektorler(s); hudYaz(kok, { sA1: `${D.aci}°`, sA2: `${sayi((kr!.aci2 * 180) / Math.PI)}°`, sE: oran(s.E1, s.E2), sD: oran(s.D1, s.D2), sS: nc }); }
    $('[data-grafikad]').textContent = k ? 'YUKARIDAN AŞAĞIYA' : 'BİLEŞENLER: KESİKLİ OLANLAR EŞİT';
    $('[data-o="l1"]').textContent = sayi(e1); $('[data-o="l2"]').textContent = sayi(e2); $('[data-o="t"]').textContent = `%${Math.round(D.t * 100)}`; $('[data-o="aci"]').textContent = `${D.aci}°`;
    for (const g of ['l1', 'l2', 't', 'aci'] as const) $<HTMLInputElement>(`[data-g="${g}"]`).value = String(D[g]);
    for (const [n, e] of [[1, e1], [2, e2]] as const) $<HTMLSelectElement>(`[data-madde="${n}"]`).value = MADDELER.find((m) => Math.abs(m.eps / e - 1) < 0.006)?.id ?? 'ozel';
    kok.querySelectorAll<HTMLElement>('[data-yalniz]').forEach((b) => (b.hidden = b.dataset.yalniz !== D.kip));
    kok.querySelectorAll<HTMLElement>('[data-kip]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kip === D.kip)));
    kok.querySelectorAll<HTMLElement>('[data-cizgi]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cizgi === D.cizgi)));
    const p = $('[data-pil]'); p.setAttribute('aria-pressed', String(D.pil)); p.textContent = D.pil ? 'Pil bağlı' : 'Pil sökük';
    const t = metin(s, k, e1, e2) + (k && !D.pil ? ' Pil sökük: plakalardaki yük sabit, maddeyi değiştirince gerilim oynuyor.' : ''); if ($('[data-cumle]').textContent !== t) $('[data-cumle]').textContent = t;
    S3.iste();
  }
  let kare = 0; const iste = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; ciz(); }); };
  const L = (id: string) => Math.log10(eps(id));
  const HAZIR: Record<string, () => void> = { bosluk: () => { D.l1 = L('hava'); D.l2 = L('cam'); D.t = 0.06; }, ayni: () => { D.l1 = D.l2 = L('cam'); D.t = 0.5; }, dik: () => { D.aci = 0; }, su: () => { D.l1 = L('hava'); D.l2 = L('su'); D.aci = 10; }, sudan: () => { D.l1 = L('su'); D.l2 = L('hava'); D.aci = 70; } };

  kok.addEventListener('input', (e) => { const t = e.target as HTMLInputElement, g = t.dataset.g as 'l1' | 'l2' | 't' | 'aci' | undefined; if (!g) return; D[g] = Number(t.value); iste(); });
  kok.addEventListener('change', (e) => { const t = e.target as HTMLSelectElement; if (t.dataset.madde && t.value !== 'ozel') { D[`l${t.dataset.madde}` as 'l1' | 'l2'] = L(t.value); iste(); } });
  const tam = $<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled;
  const tamD = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; iste(); };
  document.addEventListener('fullscreenchange', tamD);
  kok.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!t) return;
    if (t.dataset.kip) D.kip = t.dataset.kip as Kip; else if (t.dataset.cizgi) D.cizgi = t.dataset.cizgi as 'E' | 'D'; else if (t.dataset.hazir) HAZIR[t.dataset.hazir](); else if (t.hasAttribute('data-pil')) D.pil = !D.pil;
    else if (t === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); return; } else return;
    iste();
  });
  const boyut = new ResizeObserver(iste); boyut.observe(graf);
  ayrilirkenYap(() => { cancelAnimationFrame(kare); boyut.disconnect(); document.removeEventListener('fullscreenchange', tamD); bosalt(); S3.yokEt(); });
  iste();
}
