// POISSON, çizim ve arayüz (v0.24.0). Solda potansiyel yüksekliğe çevrilmiş (gerilmiş zar), sağda üstüne çizilen harita. Hesap poisson.ts'te.
// Izgara aralığı 1 mm: kutu 9,6 cm × 6,4 cm.
import { sahneKur, THREE } from '../sahne3b';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { kis, sayi } from '../tezgah/ortak';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudYaz } from '../gorsel/hud';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { DUZENEKLER, alanE, boya, duzenekKur, sifirla, tara, yuru, type Firca } from './poisson';

const NX = 97, NY = 65, TOL = 1e-5, H = 6 / (NX - 1), BOY = 1.35;
const sayiT = (x: number, n = 3) => sayi(x, n).replace('.', ',');

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const S3 = sahneKur($('[data-sahne]'), { kamera: { konum: [1.6, -6.6, 5.0], hedef: [0, 0, 0.3] }, yakinlik: [3, 16] }), RS = sozlukRenkleri();
  let duz = kok.dataset.poisson!, z = duzenekKur(duz, NX, NY), n = 0, kalan = Infinity, gecmis: number[] = [], omega = 1, kosuyor = false, firca: Firca | 'yuru' = 'arti', isaret = -1;
  const ac = { es: true, ok: true };
  let yr: { k: number; top: number; say: number; yollar: number[][] } | null = null;

  // ---------- Renk: + sıcak, − soğuk, 0 koyu; iletken açık ----------
  const renk = (v: number, metal: boolean, o: number[], i: number, kat: number) => { const u = kis(Math.abs(v), 0, 1) ** 0.75, t = v >= 0 ? [255, 122, 107] : [90, 169, 255], b = metal ? 0.38 : 0; for (let c = 0; c < 3; c++) { const x = [20, 26, 44][c] + (t[c] - [20, 26, 44][c]) * u; o[i + c] = (x + (235 - x) * b) * kat; } };

  // ---------- 3B zar ----------
  const geo = new THREE.PlaneGeometry(6, (NY - 1) * H, NX - 1, NY - 1), poz = geo.attributes.position as THREE.BufferAttribute, rk = new Float32Array(NX * NY * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(rk, 3));
  const zar = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 })), esG = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#dfe7ff', transparent: true, opacity: 0.5 })), yolG = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: RS.secili, transparent: true, opacity: 0.75 }));
  S3.sahne.add(zar, esG, yolG);
  const px = (i: number) => -3 + i * H, py = (j: number) => ((j - (NY - 1) / 2)) * H, tmp = [0, 0, 0];
  function zarCiz(es: number[]) {
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = i + NX * j, g = i + NX * (NY - 1 - j); poz.setZ(g, z.V[k] * BOY); renk(z.V[k], !!z.sabit[k] && i > 0 && j > 0 && i < NX - 1 && j < NY - 1, tmp, 0, 1 / 255); const c = new THREE.Color().setRGB(tmp[0], tmp[1], tmp[2], THREE.SRGBColorSpace); rk[3 * g] = c.r; rk[3 * g + 1] = c.g; rk[3 * g + 2] = c.b; }
    poz.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
    const p: number[] = []; if (ac.es) for (let q = 0; q < es.length; q += 5) { const h = es[q + 4] * BOY + 0.012; p.push(px(es[q]), py(es[q + 1]), h, px(es[q + 2]), py(es[q + 3]), h); }
    esG.geometry.dispose(); esG.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const w: number[] = []; if (yr) for (const y of yr.yollar) for (let q = 1; q < y.length; q++) for (const k of [y[q - 1], y[q]]) w.push(px(k % NX), py(Math.floor(k / NX)), z.V[k] * BOY + 0.02);
    yolG.geometry.dispose(); yolG.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(w, 3));
    S3.iste();
  }
  /** Eş potansiyel parçaları: [x1, y1, x2, y2, V]. Her hücre iki üçgen. */
  function esler(): number[] {
    const o: number[] = [];
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const K = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = K.map(([a, b]) => z.V[a + NX * b]), en = Math.max(...v), az = Math.min(...v);
      if (en - az < 1e-9) continue;
      for (let s = Math.ceil(az * 10 - 0.5); s <= en * 10 - 0.5 + 1; s++) { const L = (s + 0.5) / 10; if (L <= az || L >= en) continue; // düzeyler ±0,05 ±0,15 …: iletkenin kendi değerine denk gelmez
        for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) { const u: number[] = []; for (const [p, q] of [[a, b], [b, c], [c, a]]) if (v[p] > L !== v[q] > L) { const t = (L - v[p]) / (v[q] - v[p]); u.push(K[p][0] + t * (K[q][0] - K[p][0]), K[p][1] + t * (K[q][1] - K[p][1])); } if (u.length === 4) o.push(...u, L); } }
    }
    return o;
  }

  // ---------- Harita ----------
  const hr = $<HTMLCanvasElement>('[data-harita]'), hc = hr.getContext('2d')!, kucuk = document.createElement('canvas'); kucuk.width = NX; kucuk.height = NY;
  let enE = 0;
  function harita(es: number[]) {
    const [w, h] = tuvalHazirla(hr, hc); if (!w) return;
    const x = (i: number) => ((i + 0.5) / NX) * w, y = (j: number) => ((NY - j - 0.5) / NY) * h, im = new ImageData(NX, NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = i + NX * j, g = 4 * (i + NX * (NY - 1 - j)); renk(z.V[k], !!z.sabit[k] && i > 0 && j > 0 && i < NX - 1 && j < NY - 1, tmp, 0, 1); im.data.set([tmp[0], tmp[1], tmp[2], 255], g); }
    kucuk.getContext('2d')!.putImageData(im, 0, 0); hc.imageSmoothingEnabled = false; hc.drawImage(kucuk, 0, 0, w, h);
    if (ac.es) { hc.strokeStyle = 'rgba(223,231,255,0.55)'; hc.lineWidth = 1; hc.beginPath(); for (let q = 0; q < es.length; q += 5) { hc.moveTo(x(es[q]), y(es[q + 1])); hc.lineTo(x(es[q + 2]), y(es[q + 3])); } hc.stroke(); }
    enE = 0; for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) if (!z.sabit[i + NX * j]) enE = Math.max(enE, Math.hypot(...alanE(z, i, j)));
    if (ac.ok && enE > 0) { hc.strokeStyle = RS.aki; hc.fillStyle = RS.aki; hc.lineWidth = 1.3;
      for (let j = 4; j < NY - 2; j += 6) for (let i = 4; i < NX - 2; i += 6) { if (z.sabit[i + NX * j]) continue; const e = alanE(z, i, j), l = Math.hypot(...e), b = 15 * Math.sqrt(l / enE); if (b < 2.5) continue; const [ux, uy] = [e[0] / l, -e[1] / l], [X, Y] = [x(i) + (ux * b) / 2, y(j) + (uy * b) / 2]; hc.beginPath(); hc.moveTo(X - ux * b, Y - uy * b); hc.lineTo(X, Y); hc.stroke(); hc.beginPath(); hc.moveTo(X + ux * 2, Y + uy * 2); hc.lineTo(X - ux * 3 - uy * 2.6, Y - uy * 3 + ux * 2.6); hc.lineTo(X - ux * 3 + uy * 2.6, Y - uy * 3 - ux * 2.6); hc.fill(); } }
    hc.font = 'bold 13px sans-serif'; hc.textAlign = 'center'; for (let k = 0; k < z.s.length; k++) if (z.s[k]) { hc.fillStyle = z.s[k] > 0 ? '#ffd0c9' : '#cfe6ff'; hc.fillRect(x(k % NX) - 1.5, y(Math.floor(k / NX)) - 1.5, 3, 3); }
    if (yr) { hc.strokeStyle = RS.secili; hc.globalAlpha = 0.7; hc.lineWidth = 1; for (const p of yr.yollar) { hc.beginPath(); p.forEach((k, q) => (q ? hc.lineTo : hc.moveTo).call(hc, x(k % NX), y(Math.floor(k / NX)))); hc.stroke(); } hc.globalAlpha = 1; hc.fillStyle = '#fff'; hc.beginPath(); hc.arc(x(yr.k % NX), y(Math.floor(yr.k / NX)), 4, 0, 7); hc.fill(); }
  }
  // ---------- Uyuşmazlık grafiği ----------
  const kg = $<HTMLCanvasElement>('[data-kalan]'), kc = kg.getContext('2d')!;
  function kalanCiz() {
    const [w, h] = tuvalHazirla(kg, kc), r = renkler(); if (!w) return;
    const s = 40, a = 18, X = Math.max(50, gecmis.length), x = (i: number) => s + (i / X) * (w - s - 8), y = (l: number) => 8 + (-l / 5) * (h - 8 - a);
    kc.font = YAZI_HUD; kc.lineWidth = 1; for (const l of [0, -1, -2, -3, -4, -5]) { kc.strokeStyle = r.cizgi; kc.beginPath(); kc.moveTo(s, y(l)); kc.lineTo(w - 8, y(l)); kc.stroke(); }
    kc.fillStyle = r.soluk; kc.textAlign = 'right'; kc.fillText('1 V', s - 5, y(0) + 4); kc.fillText('10⁻⁵', s - 5, y(-5) + 4); kc.fillText(`${X} tarama`, w - 8, h - 3);
    kc.strokeStyle = RS.sonuc; kc.lineWidth = 2; kc.beginPath(); gecmis.forEach((v, i) => { const l = kis(Math.log10(v || 1e-9), -5, 0); if (i) kc.lineTo(x(i), y(l)); else kc.moveTo(x(i), y(l)); }); kc.stroke();
  }

  function metin(): string {
    if (yr) { const v = yr.say ? yr.top / yr.say : 0; return `Sarhoş, her adımda dört yönden birine rastgele gidiyor; metale çarpınca oradaki voltu yazıyor${z.s.some(Boolean) ? ', yükün üstünden geçerken de payını topluyor' : ''}. ${yr.say} yürüyüşün ortalaması ${sayiT(v)} V. ${kalan < 1e-3 ? 'Oturmuş ızgaradaki değer' : 'Izgaranın şu anki, henüz oturmamış değeri'} ${sayiT(z.V[yr.k])} V. Denklem çözmeden aynı sayı.`; }
    const d = DUZENEKLER.find((q) => q.id === duz), bas = d ? d.cumle : 'Kendi düzeneğin.';
    if (n === 0) return `${bas} Çalıştır’a bas: her nokta dört komşusunun ortalamasına eşitlenecek.`;
    if (kalan > TOL) return `Her taramada bütün noktalar komşularının ortalamasına çekiliyor. Kenarlardaki bilgi içeri adım adım yayılıyor${omega < 1.05 ? '; ω’yı 1,9’a getirirsen ortalamayı bilerek aşar, çok daha çabuk oturur' : ''}.`;
    return `Oturdu, ${n} taramada. ${bas}${z.s.some(Boolean) ? '' : ' Boşlukta ne tepe var ne çukur: en yüksek ve en alçak yer hep metalde.'}`;
  }
  let sonCumle = 0;
  function ciz() {
    const es = ac.es ? esler() : []; zarCiz(es); harita(es); kalanCiz();
    hudYaz(kok, { n: String(n), k: !Number.isFinite(kalan) ? '—' : kalan < 1e-3 ? `${sayiT(kalan * 1e6, 2)} μV` : `${sayiT(kalan, 2)} V`, E: `${sayiT(enE * 10)} V/cm`, V: isaret >= 0 ? `${sayiT(Math.abs(z.V[isaret]) < 1e-6 ? 0 : z.V[isaret])} V` : '—' });
    $('[data-o="omega"]').textContent = sayiT(omega);
    const t = performance.now(), m = $('[data-cumle]'); if (t - sonCumle > 250 || !(kosuyor || yr)) { sonCumle = t; const s = metin(); if (m.textContent !== s) m.textContent = s; }
  }

  // ---------- Döngü ----------
  let kare = 0, gorunur = true, kirli = true;
  const birTarama = () => { kalan = tara(z, omega); n++; gecmis.push(kalan); };
  function dongu() {
    kare = 0;
    if (kosuyor) { const k = animAcik() ? (n < 60 ? 1 : n < 300 ? 4 : 12) : 5000; for (let i = 0; i < k && kosuyor; i++) { birTarama(); if (kalan < TOL || n > 20000) kos(false); } kirli = true; }
    if (yr && yr.say < 4000) { const k = yr.say < 12 ? 1 : 40; yr.yollar = []; for (let i = 0; i < k; i++) { const y: number[] = [], v = yuru(z, yr.k % NX, Math.floor(yr.k / NX), Math.random, y); yr.top += v; yr.say++; if (i < 3) yr.yollar.push(y); } kirli = true; bekle = yr.say < 12 && animAcik() ? 380 : 0; }
    if (kirli) { kirli = false; ciz(); }
    uyan();
  }
  let bekle = 0, saat = 0;
  function uyan() { if (kare || saat || !gorunur || document.hidden || !(kirli || kosuyor || (yr && yr.say < 4000))) return; if (bekle && !kirli && !kosuyor) { saat = window.setTimeout(() => { saat = 0; bekle = 0; uyan(); }, bekle); return; } kare = requestAnimationFrame(dongu); }
  const iste = () => { kirli = true; if (saat) { clearTimeout(saat); saat = 0; } uyan(); };
  function kos(a: boolean) { kosuyor = a; const b = $('[data-kos]'); b.textContent = a ? 'Durdur' : 'Çalıştır'; b.setAttribute('aria-pressed', String(a)); }
  const yeni = () => { n = 0; kalan = Infinity; gecmis = []; yr = null; };
  function kurDuz(id: string) { duz = id; z = duzenekKur(id, NX, NY); yeni(); kos(id !== 'bos'); iste(); }

  // ---------- Girdi ----------
  const hucre = (e: PointerEvent): [number, number] => { const r = hr.getBoundingClientRect(); return [kis(Math.floor(((e.clientX - r.left) / r.width) * NX), 0, NX - 1), kis(NY - 1 - Math.floor(((e.clientY - r.top) / r.height) * NY), 0, NY - 1)]; };
  let once: [number, number] | null = null;
  function cek(e: PointerEvent) {
    const [i, j] = hucre(e);
    if (firca === 'yuru') { const k = i + NX * j; if (!z.sabit[k]) yr = { k, top: 0, say: 0, yollar: [] }; }
    else { const [a, b] = once ?? [i, j], u = Math.max(Math.abs(i - a), Math.abs(j - b), 1), yuk = firca.startsWith('yuk'); if (yuk) { if (!once) boya(z, i, j, firca); } else for (let q = 0; q <= u; q++) boya(z, Math.round(a + ((i - a) * q) / u), Math.round(b + ((j - b) * q) / u), firca); once = [i, j]; duz = ''; n = 0; gecmis = []; yr = null; kos(true); }
    iste();
  }
  hr.addEventListener('pointerdown', (e) => { hr.setPointerCapture(e.pointerId); once = null; cek(e); });
  hr.addEventListener('pointermove', (e) => { const [i, j] = hucre(e); isaret = i + NX * j; if (hr.hasPointerCapture(e.pointerId)) cek(e); else iste(); });
  hr.addEventListener('pointerleave', () => { isaret = -1; iste(); });
  kok.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.dataset.g === 'omega') omega = Number(t.value); else if (t.dataset.t) ac[t.dataset.t as 'es' | 'ok'] = t.checked; else return; iste(); });
  $('[data-duzenek]').addEventListener('change', (e) => kurDuz((e.target as HTMLSelectElement).value));
  const tam = $<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled;
  const tamD = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; iste(); };
  document.addEventListener('fullscreenchange', tamD);
  kok.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!t) return;
    if (t.dataset.firca) { firca = t.dataset.firca as Firca | 'yuru'; kok.querySelectorAll<HTMLElement>('[data-firca]').forEach((b) => b.setAttribute('aria-pressed', String(b === t))); if (firca !== 'yuru') yr = null; }
    else if (t.hasAttribute('data-kos')) { yr = null; kos(!kosuyor); }
    else if (t.hasAttribute('data-adim')) { yr = null; kos(false); birTarama(); }
    else if (t.hasAttribute('data-sifir')) { sifirla(z); yeni(); kos(false); }
    else if (t === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); return; }
    else return;
    iste();
  });
  const goz = new IntersectionObserver((g) => { gorunur = g[g.length - 1].isIntersecting; uyan(); }); goz.observe(kok);
  document.addEventListener('visibilitychange', uyan);
  const boyut = new ResizeObserver(iste); boyut.observe(hr);
  ayrilirkenYap(() => { kosuyor = false; yr = null; kirli = false; gorunur = false; cancelAnimationFrame(kare); clearTimeout(saat); goz.disconnect(); boyut.disconnect(); document.removeEventListener('visibilitychange', uyan); document.removeEventListener('fullscreenchange', tamD); geo.dispose(); esG.geometry.dispose(); yolG.geometry.dispose(); S3.yokEt(); });
  kos(true); iste();
}
