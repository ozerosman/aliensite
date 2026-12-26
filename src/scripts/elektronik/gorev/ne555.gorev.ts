// 555 · GÖREV, DEVRALMA, YAKINLAŞMA, BOZ. Önce kondansatörü elinle sürüyorsun: 2/3'e varınca boşalt, 1/3'e inince doldur.
// Sonra NE555 aynı RC ağında tutuyor; C'yi küçültünce hızlanıyor ve (isteğe bağlı) ses çıkıyor.
// Hesap: ../ne555-fizik.ts (adim, dalga, olayAdim), ../entegre-fizik.ts.
import { NE555, adim as ne555Adim, dalga, esikUst, esikAlt, frekans, doluluk, tYuksek, tDusuk, olayAdim, KUANTA, bosaltmaAkimi, sureYaz, frekansYaz, type Dis, type Durum, type OlayDurum } from '../ne555-fizik.ts';
import { poisson, PHI0 } from '../entegre-fizik.ts';
import { azHareket, arayuzKur, tuvalKur, renkleriOku, izCiz, lejant, donguKur, sesKur, MONO, virgul, type Seri, type Renkler } from './ortak.ts';
import { yakinlasmaKur, kartCiz, paketIciCiz, type Kat } from './kat.ts';
import { Kavsak, kesitCiz } from './kavsak.ts';

const SURE = 20;
const TAU = 2 * Math.PI;
const D0: Dis = { Ra: 47e3, Rb: 100e3, C: 10e-6, Vcc: 5 };
const mV = (v: number) => `${virgul(v * 1000, 0)} mV`;
interface Iz { t: number[]; vc: number[]; q: number[] }
let paylasilanEl: (Iz & { hata: number; f: number }) | null = null;

/** Astable devre: Ra, Rb, C ve 555'in içindeki durum. Noktalar akımın yönünde akar (dolum: Ra→Rb→C; boşalma: C→Rb→DISCH). */
function devreCiz(c: CanvasRenderingContext2D, R: Renkler, ox: number, oy: number, d: Dis, vc: number, q: boolean, t: number, elle: boolean) {
  c.save(); c.translate(ox, oy); c.font = MONO; c.lineWidth = 1.8; c.strokeStyle = R.metin; c.lineJoin = 'round'; c.textBaseline = 'middle';
  const kutu = (x: number, y: number, w: number, h: number, ad: string, dik = true) => { c.fillStyle = 'rgba(8,12,24,.9)'; c.fillRect(x, y, w, h); c.strokeStyle = R.metin; c.strokeRect(x, y, w, h); c.fillStyle = R.metin; c.textAlign = 'center'; if (dik) { c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(-Math.PI / 2); c.fillText(ad, 0, 0); c.restore(); } else c.fillText(ad, x + w / 2, y + h / 2); };
  // tel yolu
  c.strokeStyle = R.metin; c.beginPath();
  c.moveTo(40, 10); c.lineTo(310, 10); c.moveTo(60, 10); c.lineTo(60, 250); c.moveTo(60, 120); c.lineTo(160, 120); c.moveTo(60, 250); c.lineTo(160, 250);
  c.moveTo(60, 250); c.lineTo(60, 330); c.moveTo(250, 10); c.lineTo(250, 50); c.moveTo(250, 220); c.lineTo(250, 340);
  c.stroke();
  kutu(46, 40, 28, 56, `Ra ${virgul(d.Ra / 1e3, 0)}k`); kutu(46, 160, 28, 62, `Rb ${virgul(d.Rb / 1e3, 0)}k`);
  // kondansatör
  c.strokeStyle = R.metin; c.beginPath(); c.moveTo(42, 282); c.lineTo(78, 282); c.moveTo(42, 292); c.lineTo(78, 292); c.stroke();
  c.fillStyle = R.metin; c.textAlign = 'left'; c.fillText(`C ${d.C >= 1e-6 ? virgul(d.C * 1e6, 0) + ' µF' : virgul(d.C * 1e9, 0) + ' nF'}`, 84, 288);
  c.textAlign = 'left'; c.fillStyle = R.sonuc; c.fillText(`Vc ${virgul(vc, 2)} V`, 84, 262);
  // 555 kutusu
  c.fillStyle = 'rgba(8,12,24,.9)'; c.fillRect(160, 80, 90, 150); c.strokeStyle = R.metin; c.strokeRect(160, 80, 90, 150);
  c.fillStyle = R.metin; c.textAlign = 'center'; c.fillText('555', 205, 100);
  c.fillStyle = R.soluk; c.textAlign = 'left'; c.font = '10px ui-monospace, monospace'; c.fillText('7 DISCH', 164, 120); c.fillText('6,2 THR/TRG', 164, 250 - 6);
  c.textAlign = 'right'; c.fillText('3 OUT', 246, 150);
  // iç durum: flip-flop Q ve boşaltma transistörü
  c.font = '11px ui-monospace, monospace'; c.textAlign = 'left';
  c.fillStyle = q ? R.sonuc : R.soluk; c.fillText(q ? 'Q yüksek' : 'Q düşük', 166, 185);
  c.fillStyle = q ? R.soluk : R.y; c.fillText(q ? 'DISCH kapalı' : elle ? 'DISCH: elin' : 'DISCH açık', 166, 205);
  // çıkış lambası
  c.beginPath(); c.arc(285, 150, 11, 0, TAU); c.fillStyle = q ? R.sonuc : 'rgba(8,12,24,.9)'; c.fill(); c.strokeStyle = R.metin; c.stroke(); c.strokeStyle = R.metin; c.beginPath(); c.moveTo(250, 150); c.lineTo(274, 150); c.stroke();
  // noktalar
  const nokta = (yol: [number, number][], hiz: number, renk: string, yon = 1) => {
    let L = 0; const seg = yol.slice(1).map((p, i) => { const l = Math.hypot(p[0] - yol[i][0], p[1] - yol[i][1]); L += l; return l; });
    c.fillStyle = renk;
    for (let i = 0; i < 9; i++) { let s = ((((i / 9 + yon * t * hiz) % 1) + 1) % 1) * L, j = 0; while (j < seg.length - 1 && s > seg[j]) { s -= seg[j]; j++; } const f = s / seg[j]; c.beginPath(); c.arc(yol[j][0] + (yol[j + 1][0] - yol[j][0]) * f, yol[j][1] + (yol[j + 1][1] - yol[j][1]) * f, 3, 0, TAU); c.fill(); }
  };
  if (q) nokta([[60, 10], [60, 250], [60, 282]], Math.min(1.4, 0.25 + (d.Vcc - vc) / (d.Ra + d.Rb) * 8000), R.sonuc);
  else nokta([[60, 282], [60, 250], [60, 120], [160, 120]], Math.min(1.4, 0.25 + vc / (d.Rb + NE555.Rd) * 8000), R.y);
  c.restore();
}

export function gorevKur(kok: HTMLElement, bolum: 'gorev' | 'devral' = 'gorev') {
  const R = renkleriOku(kok), U = arayuzKur(kok), T = tuvalKur(U.tuval());
  T.cv.style.height = '480px';
  T.cv.setAttribute('aria-label', '555 devresi, kondansatör gerilimi ve çıkışın zamanla değişimi');
  const ses = sesKur();
  let d: Dis = { ...D0 };
  let mod: 'el' | 'parca' | 'olcek' = bolum === 'devral' ? 'parca' : 'el';
  let faz: 'hazir' | 'kosuyor' | 'bitti' = 'hazir';
  let t = 0, basili = false;
  let vc = 0, q = true;
  let s555: Durum = { vc: 0, cikis: true, t: 0 };
  let cur: Iz = { t: [], vc: [], q: [] };
  let el: (Iz & { hata: number; f: number }) | null = paylasilanEl;
  const hatalar: number[] = [];
  let tepeler = 0;
  let olcek: { t: number[]; vc: number[]; cikis: number[] } | null = null;
  const sEl = U.sonuc('Elle: eşiği ne kadar kaçırdın'), sElF = U.sonuc('Elle: frekans'), sF = U.sonuc('555: frekans'), sDu = U.sonuc('555: çıkış yüksek payı');
  const not = U.not();
  const bGo = U.dugme('Başla (20 s)', () => basla('el'));
  const bOp = U.dugme('555 devralsın', () => basla('parca'));
  bOp.disabled = !el && bolum !== 'devral';
  const elKutulari = () => { const goster = !!el && el.hata === el.hata; for (const k of [sEl, sElF]) (k.el.parentElement as HTMLElement).hidden = !goster; };
  if (bolum === 'devral') elKutulari();
  const bilgi = () => { sF.yaz(frekansYaz(frekans(d))); sDu.yaz(`%${virgul(doluluk(d) * 100, 0)}`); };
  bilgi();
  let kayC: { ayarla(v: number): void } | null = null;
  if (bolum === 'devral') {
    if (!azHareket()) { bGo.hidden = true; bOp.hidden = true; }
    kayC = U.kaydirici('Zamanlama kondansatörü C', -8, -5, 0.01, -5, (v) => { const c = Math.pow(10, v); return c >= 1e-6 ? `${virgul(c * 1e6, 1)} µF` : `${virgul(c * 1e9, 0)} nF`; }, (v) => {
      d = { ...D0, C: Math.pow(10, v) }; bilgi();
      if (Math.abs(v + 5) < 0.005) basla('parca'); else { mod = 'olcek'; faz = 'bitti'; olcekYenile(); }
    });
    const bSes = U.dugme('Sesi aç', () => { if (ses.acik) { ses.kapat(); bSes.textContent = 'Sesi aç'; bSes.setAttribute('aria-pressed', 'false'); } else { ses.ac(); bSes.textContent = 'Sesi kapat'; bSes.setAttribute('aria-pressed', 'true'); sesYenile(); } }, true);
    window.addEventListener('pagehide', () => ses.kapat());
  }
  function olcekYenile() {
    olcek = dalga(d, 4, 800);
    not.textContent = `C = ${d.C >= 1e-6 ? virgul(d.C * 1e6, 1) + ' µF' : virgul(d.C * 1e9, 0) + ' nF'}: ${frekansYaz(frekans(d))}, periyot ${sureYaz(1 / frekans(d))}. Zaman ekseni dört periyot gösteriyor (osiloskobun zaman/bölme ayarı gibi).`;
    sesYenile();
  }
  function sesYenile() {
    if (!ses.acik) return;
    const f = frekans(d);
    if (f < 20) { ses.ton(f, 0); return; }
    const w = dalga(d, 1, 400);
    ses.dalga(w.cikis.map((x) => x - doluluk(d)), f, 0.05);
  }
  function basla(m: 'el' | 'parca') {
    mod = m; faz = 'kosuyor'; t = 0; vc = 0; q = true; s555 = { vc: 0, cikis: true, t: 0 }; cur = { t: [], vc: [], q: [] }; hatalar.length = 0; tepeler = 0; olcek = null;
    if (m === 'parca' && paylasilanEl && !el) el = paylasilanEl;
    if (m === 'el') { bGo.disabled = true; setTimeout(() => (bGo.disabled = false), 400); }
    not.textContent = m === 'el' ? 'Kondansatör boş, doluyor. 2/3 çizgisine (3,33 V) varınca Boşluk ya da fareyi basılı tut (boşalıyor); 1/3 çizgisine (1,67 V) inince bırak.' : '555 aynı RC ağında. Eşiğe tam varıyor, çevirme kaçırmıyor.';
    sesYenile();
  }
  const tus = (e: KeyboardEvent, a: boolean) => { if (e.code === 'Space' && mod === 'el' && faz === 'kosuyor') { basili = a; e.preventDefault(); } };
  T.cv.addEventListener('keydown', (e) => tus(e, true)); T.cv.addEventListener('keyup', (e) => tus(e, false));
  T.cv.addEventListener('pointerdown', (e) => { if (mod === 'el' && faz === 'kosuyor') { basili = true; T.cv.setPointerCapture(e.pointerId); } });
  T.cv.addEventListener('pointerup', () => { basili = false; });
  if (bolum === 'devral' && !azHareket()) basla('parca');
  else not.textContent = 'Başla\'ya bas. Kondansatör boşken dolmaya başlar; eşikleri sen yakala.';

  const bitir = () => {
    faz = 'bitti';
    if (mod === 'el') {
      const h = hatalar.length ? hatalar.reduce((a, b) => a + Math.abs(b), 0) / hatalar.length : NaN;
      const f = tepeler > 1 ? (tepeler - 1) / (cur.t[cur.t.length - 1] - 0) : 0;
      el = paylasilanEl = { ...cur, hata: h, f };
      sEl.yaz(Number.isFinite(h) ? mV(h) : '–', 'el'); sElF.yaz(frekansYaz(tepeler / SURE), 'el'); bOp.disabled = false;
      not.textContent = Number.isFinite(h) ? `Eşikleri ortalama ${mV(h)} kaçırdın. Aynı RC ağını şimdi 555 sürsün.` : 'Hiç boşaltmadın; kondansatör Vcc\'ye doldu. Yeniden dene.';
    }
  };
  let sonQ = true;
  donguKur({
    eleman: kok, otomatik: true,
    adim(dt) {
      if (faz === 'kosuyor') {
        let kalan = Math.min(dt, 0.05);
        while (kalan > 0) {
          const h = Math.min(kalan, 0.005); kalan -= h;
          if (mod === 'el') {
            const hedef = basili ? 0 : d.Vcc, tau = (basili ? d.Rb + NE555.Rd : d.Ra + d.Rb) * d.C;
            if (basili && q) { hatalar.push(vc - esikUst(d)); tepeler++; }
            if (!basili && !q) hatalar.push(vc - esikAlt(d));
            q = !basili;
            vc = hedef + (vc - hedef) * Math.exp(-h / tau);
          } else { s555 = ne555Adim(d, s555, h); vc = s555.vc; q = s555.cikis; }
          t += h;
        }
        cur.t.push(t); cur.vc.push(vc); cur.q.push(q ? 1 : 0);
        if (mod === 'parca' && q !== sonQ) ses.tik();
        sonQ = q;
        if (t >= SURE) bitir();
      } else if (mod === 'olcek') t += Math.min(dt, 0.05);
      ciz();
    },
  });

  function ciz() {
    const { c, w, h } = T;
    c.clearRect(0, 0, w, h);
    const k = cur.t.length - 1;
    let gosterVc = faz === 'hazir' ? 0 : vc, gosterQ = q;
    if (mod === 'olcek' && olcek) { const i = Math.floor(((t * 0.15) % 1) * (olcek.t.length - 1) / 4 * 1) % (olcek.t.length - 1); gosterVc = olcek.vc[i]; gosterQ = olcek.cikis[i] > 0.5; }
    devreCiz(c, R, 40, 30, d, gosterVc, gosterQ, t, mod === 'el');
    const gx = 470, gw = Math.max(200, w - gx - 60);
    const u = esikUst(d), a = esikAlt(d);
    const cz = [{ v: u, ad: '2/3 Vcc', renk: R.kisit }, { v: a, ad: '1/3 Vcc', renk: R.kisit }];
    if (mod === 'olcek' && olcek) {
      const T1 = 1 / frekans(d), bir = T1 * 4 < 2e-3 ? 1e6 : T1 * 4 < 2 ? 1e3 : 1, bs = bir === 1e6 ? 'µs' : bir === 1e3 ? 'ms' : 's';
      const tt = olcek.t.map((x) => x * bir);
      izCiz(c, R, { x: gx, y: 52, w: gw, h: 200, t0: 0, t1: T1 * 4 * bir, v0: 0, v1: d.Vcc, birim: 'V', baslik: `KONDANSATÖR GERİLİMİ · zaman ${bs}`, basamak: 5, cizgiler: cz }, [{ ad: '555', renk: R.sonuc, t: tt, v: olcek.vc, kalin: 2.5 }]);
      izCiz(c, R, { x: gx, y: 306, w: gw, h: 120, t0: 0, t1: T1 * 4 * bir, v0: 0, v1: d.Vcc, birim: 'V', baslik: 'ÇIKIŞ', basamak: 5 }, [{ ad: '555', renk: R.sonuc, t: tt, v: olcek.cikis.map((x) => x * d.Vcc), kalin: 2.5 }]);
      return;
    }
    const e1: Seri[] = [];
    if (el && mod === 'parca') e1.push({ ad: 'elle', renk: R.y, t: el.t, v: el.vc, soluk: true });
    if (mod === 'el' && faz === 'bitti' && el) e1.push({ ad: 'elle', renk: R.y, t: el.t, v: el.vc });
    else if (mod === 'el' && faz === 'kosuyor') e1.push({ ad: 'elle', renk: R.y, t: cur.t, v: cur.vc });
    if (mod === 'parca') e1.push({ ad: '555', renk: R.sonuc, t: cur.t, v: cur.vc, kalin: 2.5 });
    izCiz(c, R, { x: gx, y: 52, w: gw, h: 200, t0: 0, t1: SURE, v0: 0, v1: d.Vcc, birim: 'V', baslik: 'KONDANSATÖR GERİLİMİ', basamak: 5, cizgiler: cz }, e1);
    lejant(c, gx + gw, 40, [{ ad: 'elle', renk: R.y }, { ad: '555', renk: R.sonuc }]);
    const e2: Seri[] = [];
    if (el && mod === 'parca') e2.push({ ad: 'elle', renk: R.y, t: el.t, v: el.q.map((x) => x * d.Vcc), soluk: true });
    if (mod === 'el') e2.push({ ad: 'elle', renk: R.y, t: faz === 'bitti' && el ? el.t : cur.t, v: (faz === 'bitti' && el ? el.q : cur.q).map((x) => x * d.Vcc) });
    if (mod === 'parca') e2.push({ ad: '555', renk: R.sonuc, t: cur.t, v: cur.q.map((x) => x * d.Vcc), kalin: 2.5 });
    izCiz(c, R, { x: gx, y: 306, w: gw, h: 120, t0: 0, t1: SURE, v0: 0, v1: d.Vcc, birim: 'V', baslik: 'ÇIKIŞ (pin 3)', basamak: 5 }, e2);
    c.fillStyle = R.soluk; c.font = MONO; c.textAlign = 'right'; c.fillText(`${virgul(Math.min(t, SURE), 1)} / ${SURE} s`, gx + gw, 446);
    void k;
  }
  return {};
}

// ======================= İÇİNE İN =======================
export function yakinKur(kok: HTMLElement) {
  const d: Dis = { ...D0 };
  const kv = new Kavsak('tek');
  let s: OlayDurum = { n: 0, cikis: true };
  const gecmis: { t: number; v: number }[] = [];
  let tt = 0, bosPaket = 0, yukPaket = 0;
  const r01 = Math.random;
  const YH = { cx: 0.2, cy: 0.1, s: 0.2 };
  const yongaCiz = (c: CanvasRenderingContext2D, P: { px: number; A: number; R: Renkler }) => {
    const { A, px, R } = P;
    c.fillStyle = '#080c16'; c.fillRect(-A / 2, -0.5, A, 1);
    c.fillStyle = '#243a5e'; c.fillRect(-0.5, -0.31, 1, 0.62); c.strokeStyle = '#7fa0d6'; c.lineWidth = px * 1.5; c.strokeRect(-0.5, -0.31, 1, 0.62);
    const b = (x: number, y: number, w: number, h: number, ad: string, renk: string) => { c.fillStyle = renk; c.globalAlpha = 0.55; c.fillRect(x, y, w, h); c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = px; c.strokeRect(x, y, w, h); c.fillStyle = '#fff'; c.font = `${px * 12}px ui-monospace, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ad, x + w / 2, y + h / 2); };
    b(-0.46, -0.27, 0.34, 0.54, '3 × 5 kΩ bölücü', '#6f4f8a'); b(-0.08, -0.27, 0.26, 0.24, 'eşik karşılaştırıcıları', '#5b7a3c'); b(-0.08, 0.03, 0.26, 0.24, 'flip-flop', '#8a6a3a'); b(0.22, -0.27, 0.24, 0.2, 'çıkış katı', '#3a6a8a');
    c.strokeStyle = R.sonuc; c.lineWidth = px * 2; c.setLineDash([px * 6, px * 4]); c.strokeRect(YH.cx - (YH.s * A) / 2, YH.cy - YH.s / 2, YH.s * A, YH.s); c.setLineDash([]);
    c.fillStyle = R.sonuc; c.font = `${px * 11}px ui-monospace, monospace`; c.textAlign = 'left'; c.fillText('boşaltma transistörü', YH.cx - 0.22, YH.cy + 0.14);
    c.fillStyle = R.soluk; c.fillText('NE555 yongası: tipik blok düzeni, kabası', -0.5, -0.36);
  };
  const mantik = (c: CanvasRenderingContext2D, P: { px: number; A: number; t: number; R: Renkler }) => {
    const { A, px, R } = P;
    c.fillStyle = '#0a1020'; c.fillRect(-A / 2, -0.5, A, 1);
    const f = (n: number) => `${px * n}px ui-monospace, monospace`;
    const yaz = (st: string, x: number, y: number, renk = R.soluk, al: CanvasTextAlign = 'left', n = 12) => { c.fillStyle = renk; c.font = f(n); c.textAlign = al; c.textBaseline = 'middle'; c.fillText(st, x, y); };
    c.strokeStyle = R.metin; c.lineWidth = px * 2;
    const vc = s.n * KUANTA, u = esikUst(d), a = esikAlt(d);
    // bölücü: üç direnç, iki ara düğüm (2/3 ve 1/3)
    const X = -A / 2 + 0.18;
    c.beginPath(); c.moveTo(X, -0.4); c.lineTo(X, 0.4); c.stroke();
    for (let i = 0; i < 3; i++) { c.fillStyle = '#0a1020'; c.fillRect(X - 0.025, -0.3 + i * 0.22, 0.05, 0.16); c.strokeRect(X - 0.025, -0.3 + i * 0.22, 0.05, 0.16); yaz('5 kΩ', X + 0.05, -0.22 + i * 0.22, R.soluk, 'left', 11); }
    yaz(`Vcc ${d.Vcc} V`, X, -0.45, R.kisit, 'center', 11); yaz('toprak', X, 0.46, R.soluk, 'center', 11);
    // karşılaştırıcılar: üst (eşik, 2/3), alt (tetik, 1/3)
    const kar = (y: number, ad: string, ac: boolean, esik: number) => {
      c.strokeStyle = ac ? R.sonuc : R.metin; c.beginPath(); c.moveTo(X + 0.05, y > 0 ? 0.04 : -0.08); c.lineTo(-0.1, y); c.stroke();
      c.strokeStyle = R.metin; c.beginPath(); c.moveTo(-0.1, y - 0.07); c.lineTo(-0.1, y + 0.07); c.lineTo(0.0, y); c.closePath(); c.stroke();
      yaz(ad, -0.09, y - 0.1, ac ? R.sonuc : R.soluk, 'left', 11); yaz(`${virgul(esik, 2)} V`, -0.28, y - 0.03, R.soluk, 'left', 10);
    };
    kar(-0.14, 'THRES > 2/3 ?', vc >= u, u); kar(0.18, 'TRIG < 1/3 ?', vc <= a, a);
    // flip-flop ve çıkış
    c.strokeStyle = R.metin; c.strokeRect(0.12, -0.08, 0.2, 0.24); yaz('SR', 0.22, 0.02, R.metin, 'center', 13); yaz(s.cikis ? 'Q yüksek' : 'Q düşük', 0.22, 0.12, s.cikis ? R.sonuc : R.soluk, 'center', 11);
    c.beginPath(); c.moveTo(0.0, -0.14); c.lineTo(0.12, -0.02); c.moveTo(0.0, 0.18); c.lineTo(0.12, 0.1); c.moveTo(0.32, 0.02); c.lineTo(0.48, 0.02); c.stroke();
    yaz('OUT', 0.5, 0.02, R.sonuc, 'left', 11);
    // boşaltma transistörü ve kondansatör
    const on = !s.cikis;
    c.strokeStyle = on ? R.y : R.metin; c.beginPath(); c.arc(0.3, 0.34, 0.06, 0, 7); c.stroke();
    yaz(on ? 'DISCH açık' : 'DISCH kapalı', 0.38, 0.34, on ? R.y : R.soluk, 'left', 11);
    c.strokeStyle = R.metin; c.beginPath(); c.moveTo(0.22, 0.16); c.lineTo(0.3, 0.28); c.stroke();
    yaz(`Vc = ${virgul(vc, 2)} V · her paket 1 mV`, 0.1, 0.46, R.sonuc, 'left', 12);
    yaz(`dolum paketi: ${yukPaket}`, 0.52, 0.2, R.soluk, 'left', 11); yaz(`boşalma paketi: ${bosPaket}`, 0.52, 0.26, R.soluk, 'left', 11);
    // paket akışı
    const n = on ? 14 : 0; c.fillStyle = R.y; for (let i = 0; i < n; i++) { const uu = (i / n + P.t * 0.8) % 1; c.beginPath(); c.arc(0.3, 0.46 - uu * 0.12, px * 3, 0, 7); c.fill(); }
    // Vc kayıt şeridi
    const gx = 0.52, gw = A / 2 - gx - 0.06, gy = -0.4, gh = 0.5;
    c.strokeStyle = R.cizgi; c.lineWidth = px; c.strokeRect(gx, gy, gw, gh);
    yaz('Vc: olay paketlerinden birikmiş', gx, gy - 0.03, R.soluk, 'left', 10);
    const Y = (v: number) => gy + gh - (v / d.Vcc) * gh;
    for (const [v, ad] of [[u, '2/3'], [a, '1/3']] as [number, string][]) { c.strokeStyle = R.kisit; c.setLineDash([px * 4, px * 3]); c.beginPath(); c.moveTo(gx, Y(v)); c.lineTo(gx + gw, Y(v)); c.stroke(); c.setLineDash([]); yaz(ad, gx + gw + 0.01, Y(v), R.kisit, 'left', 9); }
    c.strokeStyle = R.sonuc; c.lineWidth = px * 2; c.beginPath();
    const t1 = tt, t0 = tt - 8; let b = false;
    for (const g of gecmis) { if (g.t < t0) continue; const x = gx + ((g.t - t0) / 8) * gw; b ? c.lineTo(x, Y(g.v)) : (c.moveTo(x, Y(g.v)), (b = true)); }
    c.stroke(); void t1;
  };
  const kavsakCiz = (c: CanvasRenderingContext2D, P: { px: number; A: number; t: number; R: Renkler }) => {
    const on = !s.cikis;
    kv.ciz(c, P, { mod: 'tek', v: on ? 0.9 : 0, acik: on, sinir: 5e4, grafikYok: true }, { sol: 'boşaltma transistörü', sag: on ? 'açık: engel sıfıra iniyor; akımı dış direnç (Rb + Rd) belirliyor' : 'kapalı: engel yüksek; kondansatör Ra ve Rb üzerinden doluyor' });
    const { A, px, R } = P;
    const f = (n: number) => `${px * n}px ${MONO.split("px ")[1]}`;
    const gw = A * 0.29, gx = -A / 2 + 0.16 + gw + 0.1, gww = A * 0.4, gy = -0.36, gh = 0.62;
    c.strokeStyle = R.cizgi; c.lineWidth = px; c.strokeRect(gx, gy, gww, gh);
    const yaz = (t: string, x: number, y: number, renk = R.soluk, n = 11, al: CanvasTextAlign = 'left') => { c.save(); c.translate(x, y); c.scale(px, px); c.fillStyle = renk; c.font = `${n}px ${MONO.split('px ')[1]}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, 0, 0); c.restore(); };
    yaz('Vc: olay paketlerinden birikmiş, son 8 s', gx, gy - 0.03, R.soluk, 10);
    yaz(`her paket: C·1 mV ≈ ${(d.C * KUANTA / 1.602e-19).toExponential(1).replace('e+', '·10^').replace('.', ',')} elektron`, gx, gy + gh + 0.05, R.soluk, 10);
    const Y = (v: number) => gy + gh - (v / d.Vcc) * gh;
    for (const [v, ad] of [[esikUst(d), '2/3'], [esikAlt(d), '1/3']] as [number, string][]) { c.strokeStyle = R.kisit; c.setLineDash([px * 4, px * 3]); c.beginPath(); c.moveTo(gx, Y(v)); c.lineTo(gx + gww, Y(v)); c.stroke(); c.setLineDash([]); yaz(ad, gx + gww - 0.01, Y(v) - 0.02, R.kisit, 9, 'right'); }
    c.strokeStyle = R.sonuc; c.lineWidth = px * 2; c.beginPath(); let b = false;
    for (const g of gecmis) { if (g.t < tt - 8) continue; const x = gx + ((g.t - (tt - 8)) / 8) * gww; b ? c.lineTo(x, Y(g.v)) : (c.moveTo(x, Y(g.v)), (b = true)); }
    c.stroke();
  };
  const katlar: Kat[] = [
    { ad: 'kart', yukseklik: '30 mm', cubuk: { yerel: 10 / 30, ad: '1 cm' }, hedef: { cx: 0, cy: 0, s: 8 / 30 }, ciz: (c, P) => kartCiz(c, P, 'NE555', ['GND', 'TRIG', 'OUT', 'RESET', 'CONT', 'THR', 'DISCH', 'VCC'], '555') },
    { ad: 'paketin içi', yukseklik: '8 mm', cubuk: { yerel: 1 / 8, ad: '1 mm' }, hedef: { cx: 0, cy: 0, s: 1.6 / 8 }, ciz: (c, P) => paketIciCiz(c, P, 'NE555') },
    { ad: 'yonga', yukseklik: '1,6 mm', cubuk: { yerel: 0.1 / 1.6, ad: '100 µm' }, hedef: YH, ciz: (c, P) => yongaCiz(c, P) },
    { ad: 'mantık: eşikler ve flip-flop', yukseklik: '320 µm', cubuk: { yerel: 100 / 320, ad: '100 µm' }, hedef: { cx: 0.3, cy: 0.34, s: 20 / 320 }, ciz: (c, P) => mantik(c, P) },
    { ad: 'boşaltma transistörünün kesiti', yukseklik: '20 µm', cubuk: { yerel: 5 / 20, ad: '5 µm' }, hedef: { cx: -0.02, cy: -0.2, s: 0.025 }, ciz: (c, P) => kesitCiz(c, P, 'boşaltma') },
    { ad: 'emitör–taban kavşağı', yukseklik: '500 nm', cubuk: { yerel: 0.2, ad: '100 nm' }, ciz: (c, P) => kavsakCiz(c, P) },
  ];
  yakinlasmaKur(kok, {
    ad: 'NE555', katlar,
    adim(dt) {
      tt += dt;
      const o = olayAdim(d, s, dt, (l) => poisson(l, r01));
      yukPaket += o.yuk; bosPaket += o.bos;
      gecmis.push({ t: tt, v: s.n * KUANTA }); if (gecmis.length > 900) gecmis.shift();
      kv.adim(dt, { mod: 'tek', v: s.cikis ? 0 : 0.9, acik: !s.cikis, sinir: 5e4, olaylar: o.bos, grafikYok: true });
    },
    kontrol: (U) => {
      U.kaydirici('Zamanlama kondansatörü C', -8, -5, 0.01, -5, (v) => { const c = Math.pow(10, v); return c >= 1e-6 ? `${virgul(c * 1e6, 1)} µF` : `${virgul(c * 1e9, 0)} nF`; }, (v) => { d.C = Math.pow(10, v); });
      U.dugme('Kondansatörü boşalt', () => { s = { n: 0, cikis: true }; gecmis.length = 0; yukPaket = bosPaket = 0; });
    },
  });
  void PHI0;
}

// ======================= BOZ =======================
/** Sınırlar: pin 7 akımı (datasheet'in ölçtüğü 8 mA'in ötesi), besleme aralığı, çıkış akımı. Ra ya da Rb küçülünce boşalma sırasında pin 7'ye akan akım büyür. */
export function bozKur(kok: HTMLElement) {
  const R = renkleriOku(kok), U = arayuzKur(kok), T = tuvalKur(U.tuval());
  T.cv.style.height = '440px';
  T.cv.setAttribute('aria-label', '555 kondansatör gerilimi ve çıkışı; pin 7 akımı ve sınırlar');
  let d: Dis = { ...D0, C: 1e-6, Ra: 10e3, Rb: 10e3 }, yuk = 0;
  const log = (v: number) => Math.pow(10, v);
  const rYaz = (v: number) => (log(v) >= 1e3 ? `${virgul(log(v) / 1e3, 1)} kΩ` : `${Math.round(log(v))} Ω`);
  const sF = U.sonuc('Frekans'), sI = U.sonuc('Boşalırken pin 7 akımı (tepe)'), sD = U.sonuc('Doluluk'), sIcc = U.sonuc('Besleme akımı (tipik, aralık)'), sDu = U.sonuc('Durum');
  const not = U.not();
  const hesapla = () => {
    const u = esikUst(d);
    // pin 7'ye giren akım: Ra'dan (Vcc − V7)/Ra ve Rb'den (Vc − V7)/Rb; V7 = I7·Rd
    const I7 = (d.Vcc / d.Ra + u / d.Rb) / (1 + NE555.Rd / d.Ra + NE555.Rd / d.Rb);
    const icc = d.Vcc <= 5 ? 3 : d.Vcc >= 15 ? 10 : 3 + ((d.Vcc - 5) / 10) * 7;
    const uyar: string[] = [];
    if (I7 > 8e-3) uyar.push('pin 7 akımı 8 mA\'in üstünde: 0,15 V açık gerilimi yalnız 8 mA\'de ölçülmüş');
    if (d.Vcc < NE555.VccMin || d.Vcc > NE555.VccMax) uyar.push('besleme önerilen 4,5–16 V aralığının dışında');
    if (yuk > 200) uyar.push('çıkış akımı ±200 mA sınırının üstünde');
    if (tDusuk(d) < 2e-6 || tYuksek(d) < 2e-6) uyar.push('süreler mikrosaniyelere indi: iç gecikmeler sürede pay almaya başlar (model bunu içermiyor)');
    sF.yaz(frekansYaz(frekans(d))); sD.yaz(`%${virgul(doluluk(d) * 100, 0)}`); sI.yaz(`${virgul(I7 * 1000, 1)} mA`, I7 > 8e-3 ? 'uyari' : undefined);
    sIcc.yaz(`${virgul(icc, 1)} mA`); sDu.yaz(uyar.length ? 'sınır aşıldı' : 'sınırlar içinde', uyar.length ? 'uyari' : undefined);
    not.textContent = uyar.length ? uyar.join('. ') + '. Bu bölgede sayfadaki formüller ve datasheet değerleri parçayı tarif etmeyi bırakıyor; sınırı yeniden okumak için yenisini tak.' : 'Ra ve Rb\'yi küçültünce boşalma sırasında pin 7\'ye akan akım büyür; C\'yi küçültürsen frekans artar.';
    ciz();
  };
  U.kaydirici('Ra', 0.7, 6, 0.01, 4, rYaz, (v) => { d = { ...d, Ra: log(v) }; hesapla(); });
  U.kaydirici('Rb', 0.7, 6, 0.01, 4, rYaz, (v) => { d = { ...d, Rb: log(v) }; hesapla(); });
  U.kaydirici('Besleme Vcc', 3, 20, 0.5, 5, (v) => `${virgul(v, 1)} V`, (v) => { d = { ...d, Vcc: v }; hesapla(); });
  U.kaydirici('Çıkıştan çekilen akım', 0, 300, 5, 0, (v) => `${v} mA`, (v) => { yuk = v; hesapla(); });
  U.dugme('Yenisini tak', () => { const v = [4, 4, 5, 0]; kok.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((i, k) => { i.value = String(v[k]); i.dispatchEvent(new Event('input')); }); });
  function ciz() {
    const { c, w, h } = T; c.clearRect(0, 0, w, h);
    const w4 = dalga(d, 4, 600), T1 = 1 / frekans(d), bir = T1 * 4 < 2e-3 ? 1e6 : T1 * 4 < 2 ? 1e3 : 1, bs = bir === 1e6 ? 'µs' : bir === 1e3 ? 'ms' : 's';
    const tt = w4.t.map((x) => x * bir);
    const Vm = Math.ceil(d.Vcc / 2) * 2;
    izCiz(c, R, { x: 60, y: 60, w: w - 150, h: h - 110, t0: 0, t1: T1 * 4 * bir, v0: 0, v1: Vm, birim: 'V', baslik: `KONDANSATÖR GERİLİMİ VE ÇIKIŞ · zaman ${bs}`, basamak: 4, cizgiler: [{ v: esikUst(d), ad: '2/3 Vcc', renk: R.kisit }, { v: esikAlt(d), ad: '1/3 Vcc', renk: R.kisit }] },
      [{ ad: 'çıkış', renk: R.soluk, t: tt, v: w4.cikis.map((x) => x * d.Vcc), kesik: true, kalin: 1.5 }, { ad: 'Vc', renk: R.sonuc, t: tt, v: w4.vc, kalin: 2.5 }]);
    lejant(c, w - 90, 40, [{ ad: 'çıkış (pin 3)', renk: R.soluk, kesik: true }, { ad: 'kondansatör Vc', renk: R.sonuc }]);
    void bosaltmaAkimi; void PHI0;
  }
  donguKur({ eleman: kok, otomatik: true, adim() { /* durağan sahne; yeniden çizim değişince */ } });
  hesapla();
  new ResizeObserver(() => ciz()).observe(T.cv);
}
