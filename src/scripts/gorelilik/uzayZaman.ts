// UZAY-ZAMAN ÇİZİMİ (v0.46.0). Yatay x, dikey ct (c = 1; ışık 45°). Hesap hesap.ts'te; burada çizim ve düğmeler.
// Dört kip: koordinatlar (olaya tıkla), eşzamanlılık (iki yıldırım), ikizler (yol uzunluğu = yaş), nedensellik (olayların sırası).
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { tuvalHazirla, YAZI_HUD } from '../sim/grafik';
import * as H from './hesap';

type Kip = 'koordinat' | 'eszaman' | 'ikiz' | 'neden';
const MAVI = '#8fb8ff', ALTIN = '#f0bd6a', MERCAN = '#ff8f6b', MOR = '#c9a6ff', SOLUK = '#9aa6c0';
const f = (x: number, b = 2) => x.toFixed(b).replace('.', ',').replace('-', '−');
const X_IKIZ = 4;

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const tv = $<HTMLCanvasElement>('[data-cz]'), c = tv.getContext('2d')!, rap = $<HTMLInputElement>('[data-rap]'), okuma = $('[data-okuma]'), ikizT = $<HTMLInputElement>('[data-ikiz-t]');
  const S = { kip: (kok.dataset.kip as Kip) || 'koordinat', phi: ((kok.dataset.kip as Kip) === 'ikiz') ? Math.atanh(0.8) : 0.55, olay: [3, 5] as [number, number], olay2: [4, 1.5] as [number, number], u: 0.6, oyna: false, sinyal: true, simdi: true };
  const beta = () => Math.tanh(S.phi);
  let boyut: [number, number] = [0, 0];

  // ---------- Dönüşüm: dünya → piksel ----------
  let sc = 1, ox = 0, oy = 0;
  const P = (x: number, ct: number): [number, number] => [ox + x * sc, oy - ct * sc];
  function olcekle() {
    const [w, h] = boyut;
    if (S.kip === 'ikiz') {
      const b = Math.max(0.1, beta()), Cs = (2 * X_IKIZ) / b;
      sc = Math.min((w - 70) / (X_IKIZ + 3), (h - 60) / (Cs + 1.2)); ox = w * 0.38 - (X_IKIZ / 2) * sc + 1.2 * sc; oy = h - 30 + 0 * Cs;
    } else { sc = Math.min((w - 20) / 17, (h - 20) / 11); ox = w / 2; oy = h - 20 - 2.4 * sc; }
  }
  const hatY = (a: [number, number], b: [number, number], renk: string, k = 1.5, kes: number[] = []) => { c.strokeStyle = renk; c.lineWidth = k; c.setLineDash(kes); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]); };
  const yazi = (s: string, x: number, y: number, renk = SOLUK, hiz: CanvasTextAlign = 'left') => { c.fillStyle = renk; c.textAlign = hiz; c.fillText(s, x, y); };
  const nokta = (p: [number, number], renk: string, r = 4.5) => { c.fillStyle = renk; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); };
  const cizgi = (x1: number, c1: number, x2: number, c2: number, renk: string, k = 1.5, kes: number[] = []) => hatY(P(x1, c1), P(x2, c2), renk, k, kes);
  /** Çizim alanının uçlarına kadar uzayan doğru: nokta (x0, ct0), yön (dx, dct) */
  function dogru(x0: number, c0: number, dx: number, dc: number, renk: string, k = 1.2, kes: number[] = []) {
    const [w, h] = boyut; c.save(); c.beginPath(); if (S.kip === 'ikiz') c.rect(0, 0, w, h); else c.rect(P(-9, 0)[0], P(0, 9)[1], 18 * sc, 12 * sc); c.clip(); hatY(P(x0 - 200 * dx, c0 - 200 * dc), P(x0 + 200 * dx, c0 + 200 * dc), renk, k, kes); c.restore();
  }

  // ---------- Ortak zemin: S ızgarası, ışık konisi, S′ eksenleri ----------
  function zemin() {
    const [w, h] = boyut, b = beta(), g = H.gamma(b);
    c.clearRect(0, 0, w, h); c.font = YAZI_HUD; c.textBaseline = 'middle';
    if (S.kip !== 'ikiz') {
      c.strokeStyle = 'rgba(154,166,192,0.12)'; c.lineWidth = 1;
      for (let i = -9; i <= 9; i++) { cizgi(i, -3, i, 9, 'rgba(154,166,192,0.12)', 1); cizgi(-9, i, 9, i, 'rgba(154,166,192,0.12)', 1); }
      dogru(0, 0, 1, 1, 'rgba(255,255,255,0.35)', 1.2, [6, 4]); dogru(0, 0, -1, 1, 'rgba(255,255,255,0.35)', 1.2, [6, 4]);
      yazi('ışık', ...P(6.3, 6.6), 'rgba(255,255,255,0.55)');
      cizgi(-9, 0, 9, 0, 'rgba(154,166,192,0.7)', 1.2); cizgi(0, -3, 0, 9, 'rgba(154,166,192,0.7)', 1.2);
      yazi('x', ...P(8.5, -0.35), SOLUK, 'right'); yazi('ct', ...P(0.18, 8.7));
      // S′ ızgarası ve eksenleri: ct′ ekseni x = β ct, x′ ekseni ct = β x
      for (let k = -9; k <= 9; k++) { if (!k) continue; dogru(g * b * k, g * k, 1, b, 'rgba(240,189,106,0.08)', 1); dogru(g * k, g * b * k, b, 1, 'rgba(240,189,106,0.08)', 1); }
      dogru(0, 0, 1, b, ALTIN, 1.8); dogru(0, 0, b, 1, ALTIN, 1.8);
      // birim hiperboller: her gözlemcinin 1 birimi aynı "aralık"
      c.strokeStyle = 'rgba(240,189,106,0.45)'; c.lineWidth = 1; c.setLineDash([3, 3]);
      for (const bk of [1, 2, 3]) { c.beginPath(); for (let i = -60; i <= 60; i++) { const s = i / 20, p = P(bk * Math.sinh(s), bk * Math.cosh(s)); i === -60 ? c.moveTo(...p) : c.lineTo(...p); } c.stroke(); }
      c.setLineDash([]);
      for (let k = 1; k <= 3; k++) { const p1 = P(g * b * k, g * k), p2 = P(g * k, g * b * k); nokta(p1, ALTIN, 2.8); nokta(p2, ALTIN, 2.8); yazi(`${k}`, p1[0] + 8, p1[1] - 4, ALTIN); yazi(`${k}`, p2[0] + 4, p2[1] + 12, ALTIN); }
      const e1 = P(7.4 * b, 7.4), e2 = P(8.6, 8.6 * b); yazi('ct′', e1[0] + 6, e1[1] + 4, ALTIN); yazi('x′', e2[0] - 4, e2[1] - 8, ALTIN, 'right');
    }
  }

  // ---------- Kipler ----------
  function koordinatKip() {
    const [x, ct] = S.olay, [xp, cp] = H.lorentz(x, ct, beta()), p = P(x, ct), b = beta();
    // olayın iki gözlemcideki koordinat çizgileri
    cizgi(x, 0, x, ct, 'rgba(154,166,192,0.6)', 1, [4, 3]); cizgi(0, ct, x, ct, 'rgba(154,166,192,0.6)', 1, [4, 3]);
    const g = H.gamma(b);
    // S′'de aynı olay: ct′ sabit (x′ eksenine paralel) ve x′ sabit çizgileri
    dogru(g * b * cp, g * cp, 1, b, MERCAN, 1.2, [5, 3]); dogru(g * xp, g * b * xp, b, 1, MERCAN, 1.2, [5, 3]);
    nokta(p, MERCAN, 6);
    const k = H.aralik2(xp, cp);
    okuma.innerHTML = `<table class="gl-saat"><thead><tr><th></th><th>x</th><th>ct</th></tr></thead><tbody><tr><th>peron (S)</th><td>${f(x)}</td><td>${f(ct)}</td></tr><tr><th>tren (S′)</th><td>${f(xp, 3)}</td><td>${f(cp, 3)}</td></tr></tbody></table><p class="tz-kucuk">Değişmez aralık: s² = (ct)² − x² = ${f(H.aralik2(x, ct), 2)} (peron) ve ${f(k, 2)} (tren). İki gözlemci farklı sayılar bulur, bu sayı değişmez.</p>`;
  }
  function eszamanKip() {
    const b = beta(), a = 3, g = H.gamma(b), A: [number, number] = [-a, 0], B: [number, number] = [a, 0];
    // trenin uç ve orta dünya çizgileri (yıldırım düştüğü anda uçlar x = ∓a'da)
    dogru(-a, 0, b, 1, 'rgba(143,184,255,0.55)', 1.5); dogru(a, 0, b, 1, 'rgba(143,184,255,0.55)', 1.5); dogru(0, 0, b, 1, MAVI, 2.2); dogru(0, 0, 0, 1, '#fff', 2.2);
    yazi('arka uç', ...P(-a + b * 6.3, 6.5), MAVI, 'center'); yazi('ön uç', ...P(a + b * 6.3, 6.5), MAVI, 'center'); yazi('tren ortası', ...P(b * 7.2 + 0.3, 7.3), MAVI, 'left'); yazi('peron', ...P(0.2, 7.9), '#fff');
    // ışıklar: A'dan sağa, B'dan sola
    const tp = a, tOn = a / (1 + b), tArka = a / (1 - b);
    cizgi(a, 0, a - tOn, tOn, MERCAN, 2); cizgi(-a, 0, -a + tArka, tArka, ALTIN, 2); cizgi(-a, 0, -a + tp, tp, ALTIN, 1.4, [5, 3]); cizgi(a, 0, a - tp, tp, MERCAN, 1.4, [5, 3]);
    nokta(P(A[0], 0), ALTIN, 6); nokta(P(B[0], 0), MERCAN, 6); yazi('A (arka uç)', ...P(A[0], -0.55), ALTIN, 'center'); yazi('B (ön uç)', ...P(B[0], -0.55), MERCAN, 'center');
    nokta(P(0, tp), '#fff', 5); nokta(P(b * tOn, tOn), MERCAN, 5); nokta(P(b * tArka, tArka), ALTIN, 5);
    const sira = H.sira(b, 2 * a, 0);
    okuma.innerHTML = `<table class="gl-saat"><thead><tr><th></th><th>A</th><th>B</th><th>fark</th></tr></thead><tbody><tr><th>peron: ct</th><td>0</td><td>0</td><td>0</td></tr><tr><th>tren: ct′</th><td>${f(H.lorentz(-a, 0, b)[1], 2)}</td><td>${f(H.lorentz(a, 0, b)[1], 2)}</td><td>${f(-Math.abs(sira), 2)}</td></tr></tbody></table><p class="tz-kucuk">Peronda duran gözlemci iki ışığı aynı anda alır (beyaz nokta, ct = ${f(tp, 1)}). Trenin ortasındaki önce B'nin ışığını (ct = ${f(tOn, 2)}), sonra A'nınkini (ct = ${f(tArka, 2)}) alır. İki ucun kendisinden eşit uzakta olduğunu bildiği için "B önce çaktı" der: Δct′ = −γβ·2a = ${f(-2 * g * b * a, 2)}.</p>`;
  }
  function ikizKip() {
    const b = Math.max(0.1, beta()), X = X_IKIZ, ctD = X / b, Cs = 2 * ctD, now = S.u * Cs, r = H.ikizSinyalleri(b, X, 1), g = H.gamma(b);
    const gezgin = (ct: number): [number, number] => [ct <= ctD ? b * ct : X - b * (ct - ctD), ct];
    // eksenler
    c.strokeStyle = 'rgba(154,166,192,0.14)'; c.lineWidth = 1; for (let k = 0; k <= Math.ceil(Cs); k++) cizgi(-0.3, k, X + 0.4, k, 'rgba(154,166,192,0.12)', 1);
    cizgi(0, 0, 0, Cs, '#fff', 2.4); cizgi(0, 0, X, ctD, MERCAN, 2.4); cizgi(X, ctD, 0, Cs, MERCAN, 2.4);
    yazi('x (ışık yılı)', ...P(X + 0.35, -0.0), SOLUK, 'right'); yazi('ct (yıl)', ...P(0.1, Cs + 0.5), SOLUK);
    { const o1 = P(X * 0.5 + 0.5, ctD * 0.5), o2 = P(X * 0.5 + 0.5, ctD * 1.5); yazi(`gidiş: gelen sinyal yılda ${f(H.sinyalOrani(b, true), 2)}`, o1[0] + 18, o1[1], SOLUK); yazi(`dönüş: gelen sinyal yılda ${f(H.sinyalOrani(b, false), 2)}`, o2[0] + 18, o2[1], SOLUK); }
    // sinyaller
    if (S.sinyal) for (const s of r.sinyaller) { const gor = s.varis[1] <= now + 1e-9; cizgi(s.yayilis[0], s.yayilis[1], s.varis[0], s.varis[1], s.yon === 'ev' ? (gor ? ALTIN : 'rgba(240,189,106,0.22)') : gor ? MAVI : 'rgba(143,184,255,0.22)', gor ? 1.6 : 1, gor ? [] : [3, 3]); }
    // yıllık işaretler (her ikizin kendi saati)
    for (let k = 0; k * 1 <= r.evYasi + 1e-9; k++) nokta(P(0, k), '#fff', 3);
    for (let k = 0; k <= r.gezginYasi + 1e-9; k++) nokta(P(...gezgin(k * g)), MERCAN, 3);
    // şimdi
    const gp = gezgin(now), evYas = now, gYas = now <= ctD ? now / g : ctD / g + (now - ctD) / g;
    nokta(P(0, now), '#fff', 6); nokta(P(...gp), MERCAN, 6);
    // gezginin "şimdi" çizgisi (eş zamanlılık çizgisi): ct = ct_g ∓ β (x_g − x); evin saatinden okunan
    const egim = now <= ctD ? b : -b, evOkuma = gp[1] - egim * gp[0];
    if (S.simdi) { cizgi(gp[0], gp[1], 0, evOkuma, 'rgba(255,143,107,0.8)', 1.4, [5, 3]); nokta(P(0, evOkuma), MERCAN, 4); }
    const evAl = r.sinyaller.filter((s) => s.yon === 'gezgin' && s.varis[1] <= now + 1e-9).length, gAl = r.sinyaller.filter((s) => s.yon === 'ev' && s.varis[1] <= now + 1e-9).length;
    okuma.innerHTML = `<table class="gl-saat"><thead><tr><th></th><th>kendi yaşı</th><th>aldığı sinyal</th></tr></thead><tbody><tr><th>evdeki</th><td>${f(evYas, 1)} yıl</td><td>${evAl}</td></tr><tr><th>gezgin</th><td>${f(gYas, 1)} yıl</td><td>${gAl}</td></tr></tbody></table><p class="tz-kucuk">Yaş = yolun çizimdeki uzunluğu: gezgin √(Δ(ct)² − Δx²) toplar. Yolculuk sonunda ev ${f(Cs, 1)}, gezgin ${f(r.gezginYasi, 1)} yaşında. Gezginin "şimdi" çizgisi (kesikli) evin saatinde ${f(evOkuma, 1)} yılı gösteriyor${Cs && S.u > ctD / Cs ? '; dönüşte bu çizgi eğimini değiştirir ve ev saati bir anda ' + f(H.ikizSicrama(b, X).sicrama, 1) + ' yıl atlar' : ''}.</p>`;
  }
  function nedenKip() {
    const b = beta(), [x, ct] = S.olay2, g = H.gamma(b), uz = H.uzayBenzeri(x, ct), cp = g * (ct - b * x), crit = H.siraDonusHizi(x, ct);
    // ışık konisi ve uzay benzeri bölge
    c.fillStyle = 'rgba(255,143,107,0.07)'; const [w] = boyut; void w; const p0 = P(0, 0), pa = P(-9, 9), pb = P(9, 9), pc = P(-9, -9), pd = P(9, -9); c.beginPath(); c.moveTo(...p0); c.lineTo(...pb); c.lineTo(...pd); c.closePath(); c.fill(); c.beginPath(); c.moveTo(...p0); c.lineTo(...pa); c.lineTo(...pc); c.closePath(); c.fill();
    c.fillStyle = 'rgba(143,184,255,0.06)'; c.beginPath(); c.moveTo(...p0); c.lineTo(...pa); c.lineTo(...pb); c.closePath(); c.fill(); c.beginPath(); c.moveTo(...p0); c.lineTo(...pc); c.lineTo(...pd); c.closePath(); c.fill();
    yazi('geçmiş / gelecek: sıra herkes için aynı', ...P(0, 6.7), 'rgba(143,184,255,0.8)', 'center'); yazi('uzay benzeri: sıra gözlemciye bağlı', ...P(6.6, 0.55), 'rgba(255,143,107,0.9)', 'center');
    // E2'den geçen eş zamanlılık çizgileri: peronunki yatay, trenin x′ eksenine paralel
    cizgi(-9, ct, 9, ct, 'rgba(154,166,192,0.7)', 1.2, [5, 3]); dogru(x, ct, 1, b, MERCAN, 1.4, [5, 3]); dogru(0, 0, 1, b, MERCAN, 1.4, [5, 3]);
    nokta(P(0, 0), ALTIN, 6); yazi('E₁', ...P(0.2, -0.45), ALTIN); nokta(P(x, ct), MERCAN, 6); yazi('E₂', ...P(x + 0.2, ct + 0.45), MERCAN);
    const sir = (d: number) => (Math.abs(d) < 1e-9 ? 'aynı anda' : d > 0 ? 'E₂ sonra' : 'E₂ önce');
    okuma.innerHTML = `<table class="gl-saat"><thead><tr><th></th><th>Δct</th><th>sıra</th></tr></thead><tbody><tr><th>peron</th><td>${f(ct)}</td><td>${sir(ct)}</td></tr><tr><th>tren (β = ${f(b, 2)})</th><td>${f(cp, 2)}</td><td>${sir(cp)}</td></tr></tbody></table><p class="tz-kucuk">${uz ? `E₂ ışık konisinin dışında: aralarında ışık bile yetişemez. β = ${f(Math.abs(crit ?? 0), 2)} hızında sıra tersine döner; kaydırıcıyı oradan geçir.` : 'E₂ ışık konisinin içinde: E₁ ona neden olabilir. Hangi hızla bakarsan bak sıra değişmez.'}</p>`;
  }

  function ciz() {
    boyut = tuvalHazirla(tv, c); if (!boyut[0]) return; olcekle(); zemin();
    ({ koordinat: koordinatKip, eszaman: eszamanKip, ikiz: ikizKip, neden: nedenKip })[S.kip]();
    $('[data-rapyaz]').textContent = `rapidite φ = ${f(S.phi, 2)} · β = tanh φ = ${f(beta(), 3)} · γ = ${f(H.gamma(beta()), 3)}`;
  }

  // ---------- Olaylar ----------
  const kipDegis = (k: Kip) => { S.kip = k; kok.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.m === k))); kok.querySelectorAll<HTMLElement>('[data-kipli]').forEach((e) => (e.hidden = !e.dataset.kipli!.split(' ').includes(k))); S.oyna = false; if (k === 'ikiz') { S.u = 0.6; ikizT.value = '600'; } ciz(); };
  kok.addEventListener('click', (o) => { const t = (o.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return; if (t.dataset.m) kipDegis(t.dataset.m as Kip); else if (t.hasAttribute('data-oyna')) { S.oyna = !S.oyna; if (S.oyna && S.u >= 0.999) S.u = 0; dongu[S.oyna ? 'baslat' : 'durdur'](); t.textContent = S.oyna ? 'Dur' : 'Yolculuğu oynat'; } });
  kok.addEventListener('input', (o) => {
    const e = o.target as HTMLInputElement;
    if (e === rap) S.phi = Number(e.value) / 100; else if (e === ikizT) S.u = Number(e.value) / 1000; else if (e.dataset.sinyal !== undefined) S.sinyal = e.checked; else if (e.dataset.simdi !== undefined) S.simdi = e.checked; else if (e.dataset.t1 !== undefined || e.dataset.t2 !== undefined) { topla(); return; }
    ciz();
  });
  tv.addEventListener('pointerdown', (o) => {
    if (S.kip !== 'koordinat' && S.kip !== 'neden') return; const r = tv.getBoundingClientRect(), px = ((o.clientX - r.left) / r.width) * boyut[0], py = ((o.clientY - r.top) / r.height) * boyut[1], x = Math.round(((px - ox) / sc) * 4) / 4, ct = Math.round(((oy - py) / sc) * 4) / 4;
    if (S.kip === 'koordinat') S.olay = [x, ct]; else S.olay2 = [x, ct]; ciz();
  });
  const dongu = donguKur({ eleman: kok, otomatik: false, adim: (dt) => { if (!S.oyna) return; S.u = Math.min(1, S.u + dt / 14); ikizT.value = String(Math.round(S.u * 1000)); if (S.u >= 1) { S.oyna = false; dongu.durdur(); $('[data-oyna]').textContent = 'Yolculuğu oynat'; } ciz(); } });
  void animAcik;

  // ---------- Hız toplama: hızlılık (rapidite) ----------
  const topla = () => {
    if (!kok.querySelector('[data-t1]')) return;
    const a = Number($<HTMLInputElement>('[data-t1]').value) / 100, b = Number($<HTMLInputElement>('[data-t2]').value) / 100, s = H.hizTopla(a, b), pa = H.hizlilik(a), pb = H.hizlilik(b);
    $('[data-t1o]').textContent = f(a, 2); $('[data-t2o]').textContent = f(b, 2);
    $('[data-topla]').innerHTML = `<tr><th>hızları toplamak</th><td>${f(a, 2)} + ${f(b, 2)} = ${f(a + b, 2)}</td><td class="gl-kotu">${a + b >= 1 ? 'c\'yi aşıyor: yanlış' : 'yanlış'}</td></tr><tr><th>doğrusu</th><td>(${f(a, 2)} + ${f(b, 2)}) / (1 + ${f(a * b, 3)}) = ${f(s, 4)}</td><td>tanh(φ₁ + φ₂)</td></tr><tr><th>rapiditeler</th><td>φ₁ = ${f(pa, 3)}, φ₂ = ${f(pb, 3)}</td><td>toplam ${f(pa + pb, 3)} ⇒ β = ${f(Math.tanh(pa + pb), 4)}</td></tr>`;
  };
  const boyutlayici = new ResizeObserver(() => ciz()); boyutlayici.observe(tv);
  ayrilirkenYap(() => { dongu.durdur(); boyutlayici.disconnect(); });
  kipDegis(S.kip); rap.value = String(Math.round(S.phi * 100)); topla(); ciz();
}
