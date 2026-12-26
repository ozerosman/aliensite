// TRANSİSTÖR ARACI (v0.53.0): görev → parça devralıyor → içine in → boz. Biçim: components/elektronik/TransistorAraci.astro.
// Tek tuval, dört aşama. Görev ve devralma: iki iz üst üste (el, parça). İçine in: kart → kabuk → çip → kesit → elektronların gördüğü yer,
// kesintisiz tek yakınlaşma; ölçek hep yazılı. Son katta eğri formülden değil, tepeyi aşan elektron olaylarından birikir (transistor-gorev.ts).
import * as F from './transistor-fizik.ts';
import * as G from './transistor-gorev.ts';
import { donguKur, type Dongu } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { hudYaz } from '../gorsel/hud';
import { sozlukRenkleri } from '../gorsel/renkler';
import { ayrilirkenYap } from '../sayfa';

const W = 1000, H = 520;
type Asama = 'gorev' | 'devral' | 'ic' | 'boz';
type M = [number, number, number, number, number, number];
const mul = (m: M, n: M): M => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const tel = (x: number, y: number): M => [1, 0, 0, 1, x, y];
const don = (a: number): M => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
const olc = (s: number): M => [s, 0, 0, s, 0, 0];
const sinirla = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const yumusak = (a: number, b: number, x: number) => { const t = sinirla((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Eksen için yuvarlak aralıklı işaretler (1, 2, 5 × 10ⁿ). */
function tikler(a: number, b: number, hedef = 5): number[] {
  const ham = (b - a) / hedef, e = Math.floor(Math.log10(ham)), f = ham / 10 ** e;
  const adim = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * 10 ** e, o: number[] = [];
  for (let v = Math.ceil(a / adim - 1e-9) * adim; v <= b + 1e-9; v += adim) o.push(+v.toPrecision(10));
  return o;
}
const virgul = (v: number, n = 1) => v.toFixed(n).replace('.', ',');

interface Renkler { x: string; y: string; z: string; sonuc: string; secili: string; gradyan: string; aki: string; kisit: string; metin: string; soluk: string; zemin: string; cizgi: string }

/** Gerçek genişlikten okunur yazı: cm, mm, µm, nm. */
export function uzunlukYaz(m: number): string {
  const a = Math.abs(m);
  if (a >= 0.01) return `${virgul(m * 100, a >= 0.1 ? 0 : 1)} cm`;
  if (a >= 1e-3) return `${virgul(m * 1e3, 1)} mm`;
  if (a >= 1e-6) return `${virgul(m * 1e6, a >= 1e-5 ? 0 : 1)} µm`;
  return `${virgul(m * 1e9, 0)} nm`;
}
/** Ölçek çubuğu için güzel uzunluk: 1, 2, 5 × 10ⁿ */
function guzelUzunluk(m: number): number {
  const e = Math.floor(Math.log10(m)), f = m / 10 ** e;
  return (f >= 5 ? 5 : f >= 2 ? 2 : 1) * 10 ** e;
}

// ================================================================ Kesintisiz yakınlaşma: katlar
interface Kat { cx: number; cy: number; w: number; aci: number }
/** Her kat 1000×520 birimlik kendi uzayında çizilir. Bir sonraki katın tam ekranı bu uzayda (cx, cy) merkezli, w birim genişliğinde, aci kadar dönmüş bir dikdörtgendir. */
const KATLAR_ORTAK: Kat[] = [
  { cx: 700, cy: 300, w: 150, aci: 0 }, // kart (8 cm) → kılıf (12 mm)
  { cx: 606, cy: 232, w: 80, aci: 0 }, // kılıf → çip (0,96 mm)
  { cx: 500, cy: 262, w: 12.5, aci: 0 }, // çip → kesit (12 µm)
];
const KATLAR_BJT: Kat[] = [...KATLAR_ORTAK, { cx: 500, cy: 233, w: 267, aci: Math.PI / 2 }]; // kesit → elektronların gördüğü yer (3,2 µm, yan yatmış)
const KATLAR_MOS: Kat[] = [...KATLAR_ORTAK, { cx: 391, cy: 127.7, w: 62.5, aci: 0 }]; // kesit → kanalın bütün boyu (750 nm), yatay
const GERCEK0 = 0.08; // 1. katın tam genişliği, metre
const NK = KATLAR_BJT.length + 1;
function matrisler(katlar: Kat[]): M[] {
  const o: M[] = [];
  let a: M = [1, 0, 0, 1, 0, 0];
  o.push(a);
  for (const k of katlar) {
    a = mul(a, mul(mul(tel(k.cx, k.cy), don(k.aci)), mul(olc(k.w / W), tel(-W / 2, -H / 2))));
    o.push(a);
  }
  return o;
}
const A_BJT = matrisler(KATLAR_BJT), A_MOS = matrisler(KATLAR_MOS);
const olcekA = (a: M) => Math.hypot(a[0], a[1]);
const aciA = (a: M) => Math.atan2(a[1], a[0]);
const merkezA = (a: M): [number, number] => [a[0] * W / 2 + a[2] * H / 2 + a[4], a[1] * W / 2 + a[3] * H / 2 + a[5]];

interface Kamera { v: M; S: number }
function kamera(A: M[], z: number): Kamera {
  const k = Math.min(NK - 2, Math.max(0, Math.floor(z))), f = sinirla(z - k, 0, 1);
  const s0 = olcekA(A[k]), s1 = olcekA(A[k + 1]);
  const S = Math.exp(lerp(Math.log(s0), Math.log(s1), f));
  const c0 = merkezA(A[k]), c1 = merkezA(A[k + 1]);
  const cx = lerp(c0[0], c1[0], f), cy = lerp(c0[1], c1[1], f);
  const fi = lerp(aciA(A[k]), aciA(A[k + 1]), f);
  const v = mul(mul(mul(tel(W / 2, H / 2), don(-fi)), olc(1 / S)), tel(-cx, -cy));
  return { v, S };
}

// ================================================================ Kurulum
export function transistorAraciKur(kok: HTMLElement): void {
  const tur = kok.dataset.tur as G.Tur;
  const g = G.GOREVLER[tur];
  const bjt = tur.startsWith('bjt');
  const npn = tur === 'bjt-npn' || tur === 'mosfet-n';
  const A = bjt ? A_BJT : A_MOS;
  const mp = npn ? F.N7000 : F.BS250;
  const mos = new G.MosTaban(mp);
  const q = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const qa = (s: string) => [...kok.querySelectorAll<HTMLElement>(s)];
  const tuval = q<HTMLCanvasElement>('[data-tuval]');
  const egriTuval = q<HTMLCanvasElement>('[data-egri]');
  const ctx = tuval.getContext('2d')!;
  const ectx = egriTuval.getContext('2d')!;
  const stil = getComputedStyle(kok);
  const css = (ad: string, yedek: string) => stil.getPropertyValue(ad).trim() || yedek;
  const R: Renkler = { ...(sozlukRenkleri(kok) as unknown as Renkler), metin: css('--metin', '#e6e9ef'), soluk: css('--soluk', '#8a93a3'), zemin: css('--zemin', '#0e1117'), cizgi: css('--cizgi-parlak', '#2a3140') };
  const FONT = css('--yazi-hud', 'ui-monospace, monospace');
  const azHareket = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  // ---- Durum
  const st = {
    asama: 'gorev' as Asama,
    calisiyor: false,
    t: 0,
    sonIdx: -1,
    u: g.baslangic,
    uK: 0,
    el: new Float32Array(G.KARE).fill(NaN),
    parca: new Float32Array(G.KARE).fill(NaN),
    hedef: G.hedefIzi(g),
    girisIz: Float32Array.from({ length: G.KARE }, (_, i) => g.giris(i / G.ORNEK)),
    elPuan: NaN,
    parcaPuan: NaN,
    elVar: false,
    surukle: false,
    tus: { yukari: false, asagi: false },
    z: 0,
    zHedef: 0,
    kirli: true,
  };
  const taban = new G.BjtTaban(7);
  const yuruyenler: { x: number; px: number; py: number; evre: 'yuru' | 'dus' | 'pop'; sure: number; y0: number }[] = [];
  const nokta: [number, number][] = [];
  let hiz = 1;
  let sesAcik = false;

  // ---- Yardımcılar
  function yazi(c: CanvasRenderingContext2D, s: string, x: number, y: number, px = 13, renk = R.metin, hiza: CanvasTextAlign = 'left', kalin = false) {
    c.font = `${kalin ? '600 ' : ''}${px}px ${FONT}`;
    c.fillStyle = renk;
    c.textAlign = hiza;
    c.textBaseline = 'alphabetic';
    c.fillText(s, x, y);
  }
  function yuvarla(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function hazirla(c: CanvasRenderingContext2D, cv: HTMLCanvasElement, mantikW: number, mantikH: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.round(cv.clientWidth * dpr)), ch = Math.max(1, Math.round(cv.clientHeight * dpr));
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    c.setTransform(cw / mantikW, 0, 0, ch / mantikH, 0, 0);
    c.clearRect(0, 0, mantikW, mantikH);
  }

  // ================================================================ Görev ve devralma çizimi
  const P = { x0: 70, x1: 880, giris: [26, 132] as [number, number], cikis: [158, 470] as [number, number], el: 950 };
  const tx = (t: number) => P.x0 + (t / G.SURE) * (P.x1 - P.x0);
  const yGiris = (v: number) => lerp(P.giris[1], P.giris[0], (v - g.girisAralik[0]) / (g.girisAralik[1] - g.girisAralik[0]));
  const yCikis = (v: number) => lerp(P.cikis[1], P.cikis[0], (v - g.cikisAralik[0]) / (g.cikisAralik[1] - g.cikisAralik[0]));
  function iz(c: CanvasRenderingContext2D, dizi: ArrayLike<number>, bit: number, y: (v: number) => number, renk: string, kal: number, kesik = false) {
    c.beginPath();
    let acik = false;
    for (let i = 0; i <= bit; i++) {
      const v = dizi[i];
      if (!Number.isFinite(v)) { acik = false; continue; }
      const X = tx(i / G.ORNEK), Y = y(v);
      if (acik) c.lineTo(X, Y); else { c.moveTo(X, Y); acik = true; }
    }
    c.strokeStyle = renk; c.lineWidth = kal; c.lineJoin = 'round'; c.setLineDash(kesik ? [6, 5] : []);
    c.stroke(); c.setLineDash([]);
  }
  function gorevCiz() {
    const c = ctx;
    // Paneller
    for (const [a, b] of [P.giris, P.cikis]) { yuvarla(c, P.x0, a, P.x1 - P.x0, b - a, 6); c.fillStyle = 'rgba(255,255,255,0.025)'; c.fill(); c.strokeStyle = R.cizgi; c.lineWidth = 1; c.stroke(); }
    // Zaman ızgarası
    c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 1;
    for (let s = 0; s <= G.SURE; s += 2) { c.beginPath(); c.moveTo(tx(s), P.giris[0]); c.lineTo(tx(s), P.cikis[1]); c.stroke(); yazi(c, `${s} s`, tx(s), P.cikis[1] + 22, 12, R.soluk, 'center'); }
    // Giriş ekseni: üç değer
    const ga = g.girisAralik;
    for (const v of [ga[0], (ga[0] + ga[1]) / 2, ga[1]]) { const y = yGiris(v); c.strokeStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.moveTo(P.x0, y); c.lineTo(P.x1, y); c.stroke(); }
    for (const v of [ga[0], (ga[0] + ga[1]) / 2, ga[1]]) yazi(c, g.girisYaz(v), P.x0 - 8, yGiris(v) + (v === ga[1] ? 11 : v === ga[0] ? -1 : 4), 11, R.soluk, 'right');
    yazi(c, g.girisAd, P.x0 + 8, P.giris[0] + 15, 12, R.z);
    // Çıkış ekseni
    const ca = g.cikisAralik;
    for (const v of tikler(ca[0], ca[1])) { const y = yCikis(v); c.strokeStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.moveTo(P.x0, y); c.lineTo(P.x1, y); c.stroke(); yazi(c, g.cikisYaz(v), P.x0 - 8, y + 4, 11, R.soluk, 'right'); }
    yazi(c, g.cikisAd, P.x0 + 8, P.cikis[0] + 15, 12, R.metin);
    // Hedef çizgisi (MOSFET'te sabit akım: çizilir; BJT'de gizli, devralmada gösterilir)
    const goster = g.hedefCiz || st.asama === 'devral';
    if (goster) iz(c, st.hedef, G.KARE - 1, yCikis, 'rgba(255,255,255,0.55)', 1.5, true);
    const bit = Math.max(0, Math.min(G.KARE - 1, st.sonIdx));
    // Giriş izi (şimdiye kadar)
    iz(c, st.girisIz, st.asama === 'devral' || st.calisiyor || st.elVar ? bit : 0, yGiris, R.z, 2.2);
    // El izi
    iz(c, st.el, G.KARE - 1, yCikis, R.secili, 2.8);
    // Parça izi
    if (st.asama === 'devral') iz(c, st.parca, G.KARE - 1, yCikis, R.y, 2.8);
    // Şimdi çizgisi
    if (st.calisiyor) { const X = tx(st.t); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(X, P.giris[0]); c.lineTo(X, P.cikis[1]); c.stroke(); }
    // Etiketler: iz adları sağ üstte
    let yy = P.cikis[0] + 15;
    const rozet = (renk: string, ad: string) => { c.fillStyle = renk; c.fillRect(P.x1 - 170, yy - 9, 14, 3); yazi(c, ad, P.x1 - 150, yy - 4, 11.5, R.soluk); yy += 17; };
    rozet(R.secili, 'senin elin');
    if (st.asama === 'devral') rozet(R.y, 'parça');
    if (goster) rozet('rgba(255,255,255,0.7)', g.hedefCiz ? 'hedef' : 'doğru çıkış');
    // Kol
    const kolX = P.el, kolA = P.cikis[0], kolB = P.cikis[1];
    const kolAd = bjt ? 'vana' : st.asama === 'devral' ? 'kapıya yaklaşan yük' : 'ayarlı direnç';
    yuvarla(c, kolX - 7, kolA, 14, kolB - kolA, 7); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fill(); c.strokeStyle = R.cizgi; c.stroke();
    const parcaKolu = st.asama === 'devral' && bjt ? (st.sonIdx >= 0 && Number.isFinite(st.parca[st.sonIdx]) ? st.parca[st.sonIdx] / g.cikisAralik[1] : g.baslangic) : NaN;
    const uK = st.asama === 'devral' ? (bjt ? parcaKolu : st.uK) : st.u;
    const ky = lerp(kolB, kolA, uK);
    yuvarla(c, kolX - 7, ky, 14, kolB - ky, 7); c.fillStyle = (st.asama === 'devral' ? R.y : R.secili) + '55'; c.fill();
    c.beginPath(); c.arc(kolX, ky, 15, 0, 6.2832); c.fillStyle = st.asama === 'devral' ? R.y : R.secili; c.fill();
    c.strokeStyle = '#0008'; c.lineWidth = 2; c.stroke();
    if (!(bjt && st.asama === 'devral')) yazi(c, kolAd, kolX, kolA - 10, 11.5, R.soluk, 'center');
    if (bjt && st.asama === 'devral') { yazi(c, g.cikisYaz(parcaKolu * g.cikisAralik[1]), kolX, kolB + 22, 11.5, R.y, 'center'); yazi(c, 'parça çeviriyor', kolX, kolA - 10, 11.5, R.y, 'center'); }
    else if (!bjt && st.asama === 'devral') yazi(c, `VGS ${virgul(G.mosVgs(npn, st.uK), 1)} V`, kolX, kolB + 22, 11.5, R.y, 'center');
    else if (!bjt) yazi(c, `${Math.round(st.u * (npn ? G.MOS_DEVRE.n.rhMax : G.MOS_DEVRE.p.rhMax))} Ω`, kolX, kolB + 22, 11.5, R.secili, 'center');
    else yazi(c, g.cikisYaz(st.u * g.cikisAralik[1]), kolX, kolB + 22, 11.5, R.secili, 'center');
    if (!st.calisiyor && !st.elVar && st.asama === 'gorev') yazi(c, 'Başla\'ya bas, sonra vanayı yukarı aşağı sürükle', (P.x0 + P.x1) / 2, (P.cikis[0] + P.cikis[1]) / 2, 15, R.soluk, 'center');
  }

  // ================================================================ İçine in: katlar
  const GR = { E: '#2f5fb0', Eacik: '#4a7fd6', B: '#b04a3a', Bacik: '#d86a58', metal: '#cfd6e6', altin: '#d4af37', epoksi: '#1d2024', bakir: '#b87333', pcb: '#14452f' };
  const tipTon = (n: boolean) => (npn ? n : !n); // npn: emiter ve kolektör n; pnp: tersi

  function kat0(c: CanvasRenderingContext2D, m: number) {
    c.fillStyle = GR.pcb; c.fillRect(0, 0, W, H);
    // Bakır izler
    c.strokeStyle = '#2f7a55'; c.lineWidth = 7; c.lineCap = 'round';
    for (const [a, b, d, e] of [[60, 80, 400, 80], [400, 80, 400, 300], [400, 300, 640, 300], [760, 300, 940, 300], [940, 300, 940, 120], [200, 440, 880, 440], [200, 440, 200, 200]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
    // Direnç, kondansatör, LED benzeri parçalar (kart bağlamı)
    yuvarla(c, 140, 55, 130, 50, 12); c.fillStyle = '#c9b383'; c.fill();
    for (const [x, col] of [[170, '#8b5a2b'], [195, '#000'], [220, '#e03c31']] as const) { c.fillStyle = col; c.fillRect(x, 55, 12, 50); }
    c.beginPath(); c.arc(300, 400, 38, 0, 6.2832); c.fillStyle = '#1a2a4a'; c.fill(); c.strokeStyle = '#aab'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.arc(820, 150, 42, 0, 6.2832); c.fillStyle = '#7a1a1a'; c.fill();
    // Bacak delikleri (transistörün altında)
    for (const dx of [-26, 0, 26]) { c.beginPath(); c.arc(700 + dx * 0.5, 330, 4, 0, 6.2832); c.fillStyle = '#c9a24a'; c.fill(); }
    yazi(c, 'devre kartı', 40, 36, 15 / Math.max(m, 0.2), '#bfe4d0');
  }

  function kat1(c: CanvasRenderingContext2D, m: number, kabuk: number) {
    // Zemin: kart (kabuk açılırken de aynı kalır)
    c.fillStyle = GR.pcb; c.fillRect(0, 0, W, H);
    // Bacaklar (kabuğun dışı ve içi aynı bakır/kalay)
    const leg = 42;
    c.fillStyle = '#cfd6e6';
    for (const x of [394, 500, 606]) c.fillRect(x - leg / 2, 300, leg, 240);
    // Çip tablası ve yarım post'lar (kabuk saydamlaşınca görünür)
    c.fillStyle = '#b8bfce';
    c.fillRect(606 - 60, 190, 120, 130);
    c.fillRect(394 - leg / 2, 262, leg, 44); c.fillRect(500 - leg / 2, 262, leg, 44);
    // Çip
    c.fillStyle = '#7a8392'; c.fillRect(606 - 20, 232 - 20, 40, 40);
    c.fillStyle = GR.metal; c.fillRect(606 - 15, 232 - 15, 14, 14); c.fillRect(606 + 2, 232 - 15, 12, 30);
    // Tel (altın)
    c.strokeStyle = GR.altin; c.lineWidth = Math.max(1.2, 1.4 / Math.max(m, 0.5)); c.lineCap = 'round';
    c.beginPath(); c.moveTo(606 - 8, 232 - 8); c.quadraticCurveTo(540, 200, 500, 266); c.stroke();
    c.beginPath(); c.moveTo(606 + 8, 232); c.quadraticCurveTo(520, 190, 394, 266); c.stroke();
    // Kabuk
    const a = kabuk;
    if (a > 0.01) {
      c.globalAlpha = a;
      c.fillStyle = GR.epoksi;
      c.beginPath(); c.moveTo(300, 330); c.lineTo(300, 160); c.arc(500, 160, 200, Math.PI, 0); c.lineTo(700, 330); c.closePath(); c.fill();
      c.strokeStyle = '#3a4048'; c.lineWidth = 2; c.stroke();
      const px = 22 / Math.max(m, 0.3);
      yazi(c, bjt ? (npn ? '2N3904' : '2N3906') : npn ? '2N7000' : 'BS250P', 500, 250, px * 1.1, '#aeb4bd', 'center');
      c.globalAlpha = 1;
    }
    yazi(c, 'TO-92 kılıf, 4,8 mm', 500, 62, 17 / Math.max(m, 0.3), '#cfe', 'center');
  }

  function kat2(c: CanvasRenderingContext2D, m: number) {
    c.fillStyle = '#16181c'; c.fillRect(0, 0, W, H);
    // Tabla (bakır/kalay), çip
    c.fillStyle = '#b8bfce'; c.fillRect(120, -40, 860, 600);
    c.fillStyle = '#7a8392'; c.fillRect(292, 52, 416, 416);
    c.strokeStyle = '#a9b1bf'; c.lineWidth = 2; c.strokeRect(292, 52, 416, 416);
    // Metal alanlar: emiter (geniş), baz (küçük)
    c.fillStyle = GR.metal; c.fillRect(330, 90, 230, 340);
    c.fillRect(590, 90, 90, 150);
    // Telin ayak izi
    c.fillStyle = GR.altin;
    for (const [x, y] of [[445, 260], [635, 165]]) { c.beginPath(); c.arc(x, y, 22, 0, 6.2832); c.fill(); }
    c.strokeStyle = GR.altin; c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(445, 260); c.quadraticCurveTo(260, 140, 40, 330); c.stroke();
    c.beginPath(); c.moveTo(635, 165); c.quadraticCurveTo(300, -20, 40, 120); c.stroke();
    const px = 16 / Math.max(m, 0.3);
    yazi(c, bjt ? 'emiter' : 'kaynak', 445, 330, px, '#0a0c10', 'center', true);
    yazi(c, bjt ? 'baz' : 'kapı', 635, 205, px, '#0a0c10', 'center', true);
    yazi(c, 'çip, 0,4 mm', 500, 40, px * 1.1, '#fff', 'center');
    // Kolektör altta
    yazi(c, bjt ? 'kolektör: çipin altı, tablaya lehimli' : 'savak: çipin altı, tablaya lehimli', 500, 488, px, '#cfd6e6', 'center');
    // Kesit işareti
    c.strokeStyle = R.sonuc; c.setLineDash([6 / m, 4 / m]); c.lineWidth = 1.6 / m; c.strokeRect(494, 255, 12, 14); c.setLineDash([]);
  }

  /** Kesit: yukarıdan aşağı derinlik. 83,3 birim = 1 µm. */
  function kat3(c: CanvasRenderingContext2D, m: number) {
    c.fillStyle = '#0d0f14'; c.fillRect(0, 0, W, H);
    const n = (a: number) => (tipTon(a === 1) ? GR.E : GR.B);
    // Kolektör (n), taban
    c.fillStyle = tipTon(true) ? GR.E : GR.B; c.globalAlpha = 0.55; c.fillRect(0, 247, W, H - 247); c.globalAlpha = 1;
    // Baz (p) ve emiter (n+)
    c.fillStyle = tipTon(false) ? GR.E : GR.B; c.globalAlpha = 0.7; c.fillRect(150, 60, 700, 187); c.globalAlpha = 1;
    c.fillStyle = tipTon(true) ? GR.E : GR.B; c.fillRect(300, 60, 400, 120);
    void n;
    // Tükenme bölgeleri
    c.fillStyle = '#ffb454'; c.globalAlpha = 0.45;
    c.fillRect(300, 180 - 6, 400, 12); c.fillRect(150, 247 - 6, 700, 7); c.fillRect(150, 247, 700, 26);
    c.globalAlpha = 1;
    // Oksit ve metal
    c.fillStyle = '#6c7380'; c.fillRect(0, 44, 300, 16); c.fillRect(700, 44, W - 700, 16); c.fillRect(230, 44, 70, 16);
    c.fillStyle = GR.metal; c.fillRect(300, 26, 400, 34); c.fillRect(150, 26, 80, 34);
    const px = 18 / Math.max(m, 0.4);
    yazi(c, 'emiter', 500, 116, px, '#fff', 'center', true);
    yazi(c, 'baz', 500, 222, px, '#fff', 'center', true);
    yazi(c, 'kolektör', 500, 400, px, '#fff', 'center', true);
    yazi(c, 'emiter metali', 500, 20, px * 0.8, R.soluk, 'center');
    yazi(c, 'baz metali', 190, 20, px * 0.8, R.soluk, 'center');
    // Ölçek
    yazi(c, 'baz kalınlığı ≈ 0,8 µm', 880, 214, px * 0.9, R.sonuc, 'right');
    c.strokeStyle = R.sonuc; c.lineWidth = 1.6 / m; c.beginPath(); c.moveTo(860, 180); c.lineTo(860, 247); c.stroke();
    c.strokeStyle = R.sonuc; c.setLineDash([6 / m, 4 / m]); c.lineWidth = 1.6 / m; c.strokeRect(500 - 69.5, 233 - 133.5, 139, 267); c.setLineDash([]);
  }

  // ---- Son kat: elektronların gördüğü yer
  const E_Y = 385, V_OLCEK = 700, DUS = 120;
  const bazPx = () => 250 * taban.genislik;
  const yBaz = () => E_Y - V_OLCEK * taban.tepe;
  const yKol = () => yBaz() + DUS;
  function bandY(x: number): number {
    const x1 = 300, x2 = 300 + bazPx(), yb = yBaz(), yk = yKol();
    const s = (a: number) => 1 / (1 + Math.exp(-a / 7));
    return E_Y + (yb - E_Y) * s(x - x1) + (yk - yb) * s(x - x2);
  }
  const adaylar: number[] = [];
  function tabanAdim(dt: number) {
    const n = Math.max(1, Math.min(4, Math.round(dt * 60)));
    for (let r = 0; r < n; r++) {
      adaylar.length = 0;
      for (let i = 0; i < G.ADAY; i++) {
        const e = taban.adayEnerjisi();
        taban.nAday++;
        if (e > taban.tepe) {
          if (yuruyenler.length < 60) yuruyenler.push({ x: 1, px: 300, py: yBaz() - 8, evre: 'yuru', sure: 0, y0: 0 });
          else taban.kaydet(taban.yuru().sonuc);
        } else if (adaylar.length < 90) adaylar.push(e);
      }
      if (hiz > 1) taban.hizli(hiz - 1);
      for (const w of yuruyenler) {
        if (w.evre === 'yuru') {
          for (let s = 0; s < 3; s++) {
            const a = taban.adim(w.x);
            w.x = a.x;
            if (a.son) { taban.kaydet(a.son); w.evre = a.son === 'kolektor' ? 'dus' : 'pop'; w.sure = 0; w.y0 = w.py; break; }
          }
          if (w.evre === 'yuru') { w.px = 300 + (w.x / taban.w) * bazPx(); w.py = yBaz() - 8 - Math.sin(w.sure * 7 + w.x) * 4; w.sure += dt; }
        } else if (w.evre === 'dus') { w.sure += dt; w.px = 300 + bazPx() + w.sure * 180; w.py = lerp(w.y0, yKol() - 8, yumusak(0, 0.5, w.sure)); }
        else w.sure += dt;
      }
    }
    for (let i = yuruyenler.length - 1; i >= 0; i--) { const w = yuruyenler[i]; if ((w.evre === 'dus' && w.px > W + 20) || (w.evre === 'pop' && w.sure > 0.7)) yuruyenler.splice(i, 1); }
  }

  function kat4(c: CanvasRenderingContext2D, m: number) {
    c.fillStyle = '#0b0d12'; c.fillRect(0, 0, W, H);
    const bp = bazPx(), yb = yBaz();
    // Katman çubuğu
    const tE = tipTon(true) ? GR.E : GR.B, tB = tipTon(false) ? GR.E : GR.B;
    c.fillStyle = tE; c.globalAlpha = 0.85; c.fillRect(0, 14, 300, 42); c.fillRect(300 + bp, 14, W - 300 - bp, 42);
    c.fillStyle = tB; c.fillRect(300, 14, bp, 42); c.globalAlpha = 1;
    const px = 15 / Math.max(m, 0.5);
    yazi(c, 'emiter', 150, 41, px, '#fff', 'center', true);
    yazi(c, 'baz', 300 + bp / 2, 41, px, '#fff', 'center', true);
    yazi(c, 'kolektör', (300 + bp + W) / 2, 41, px, '#fff', 'center', true);
    // Bant: dolgu ve çizgi
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) c.lineTo(x, bandY(x));
    c.lineTo(W, H); c.closePath(); c.fillStyle = 'rgba(160,170,200,0.07)'; c.fill();
    c.beginPath();
    for (let x = 0; x <= W; x += 4) { const y = bandY(x); if (x) c.lineTo(x, y); else c.moveTo(x, y); }
    c.strokeStyle = R.kisit; c.lineWidth = 3; c.stroke();
    // Tepe işareti
    c.strokeStyle = R.gradyan; c.lineWidth = 2; c.setLineDash([5, 4]);
    c.beginPath(); c.moveTo(0, yb); c.lineTo(300 + bp, yb); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(270, E_Y); c.lineTo(270, yb); c.stroke();
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(270, s < 0 ? yb : E_Y); c.lineTo(270 - 5, (s < 0 ? yb : E_Y) + (s < 0 ? 8 : -8)); c.lineTo(270 + 5, (s < 0 ? yb : E_Y) + (s < 0 ? 8 : -8)); c.closePath(); c.fillStyle = R.gradyan; c.fill(); }
    yazi(c, `tepe ${virgul(taban.tepe * 1000, 0)} meV: bunun üstündeki geçer`, 14, yb - 28, px * 0.95, R.gradyan, 'left', true);
    yazi(c, 'emiterdeki elektronların enerjisi', 12, 100, px * 0.95, R.soluk);
    yazi(c, 'enerji ↑', 12, 120, px * 0.95, R.soluk);
    // Aday elektronlar (bu karenin enerjileri)
    c.fillStyle = R.z;
    for (let i = 0; i < adaylar.length; i++) {
      const x = 14 + ((i * 97) % 270), y = E_Y - adaylar[i] * V_OLCEK - 4 - ((i * 13) % 5);
      c.globalAlpha = 0.65; c.beginPath(); c.arc(x, y, 3.4, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;
    // Bazdaki elektronlar
    for (const w of yuruyenler) {
      if (w.evre === 'pop') {
        const a = 1 - w.sure / 0.7;
        c.beginPath(); c.arc(w.px, w.py, 6 + w.sure * 40, 0, 6.2832); c.strokeStyle = R.x; c.globalAlpha = a; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1;
        yazi(c, 'birleşti → baz akımı', w.px, w.py - 26 - w.sure * 30, px * 0.9, R.x, 'center');
        continue;
      }
      c.beginPath(); c.arc(w.px, w.py, 5, 0, 6.2832); c.fillStyle = w.evre === 'dus' ? R.aki : '#9bd0ff'; c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke();
    }
    // Delik etiketi (bazın çoğunluğu)
    yazi(c, 'baz: delikler çoğunlukta', 300 + bp / 2, 76, px * 0.85, R.x, 'center');
    // Ölçek: baz kalınlığı
    const nm = 800 * taban.genislik;
    c.strokeStyle = R.sonuc; c.lineWidth = 2; c.beginPath(); c.moveTo(300, 500); c.lineTo(300 + bp, 500); c.stroke();
    for (const x of [300, 300 + bp]) { c.beginPath(); c.moveTo(x, 494); c.lineTo(x, 506); c.stroke(); }
    yazi(c, `baz kalınlığı ≈ ${virgul(nm, 0)} nm`, 300 + bp / 2, 490, px * 0.95, R.sonuc, 'center');
    yazi(c, 'kolektör: ters gerilim, bazı geçen elektronu çeker', 996, 160, px * 0.85, R.soluk, 'right');
  }


  // ================================================================ MOSFET: kesit ve kanal
  /** Kesit: bir DMOS hücresi. 83,3 birim = 1 µm; yüzey y = 120. */
  function kat3m(c: CanvasRenderingContext2D, m: number) {
    c.fillStyle = '#0d0f14'; c.fillRect(0, 0, W, H);
    const kaynakRenk = tipTon(true) ? GR.E : GR.B, govdeRenk = tipTon(false) ? GR.E : GR.B;
    const t1 = npn ? 'n' : 'p', t2 = npn ? 'p' : 'n';
    c.fillStyle = kaynakRenk; c.globalAlpha = 0.4; c.fillRect(0, 120, W, 300); c.globalAlpha = 0.85; c.fillRect(0, 420, W, 50); c.globalAlpha = 1;
    c.fillStyle = govdeRenk; c.globalAlpha = 0.75;
    c.fillRect(80, 120, 342.5, 110); c.fillRect(577.5, 120, 342.5, 110); c.globalAlpha = 1;
    c.fillStyle = kaynakRenk;
    c.fillRect(130, 120, 230, 30); c.fillRect(640, 120, 230, 30);
    // oksit (3 birim = çizimde kalın; gerçek 20 nm ≈ 1,7 birim) ve kapı
    c.fillStyle = '#cfd6e6'; c.fillRect(330, 117, 340, 3);
    c.fillStyle = '#7b8190'; c.fillRect(330, 84, 340, 33);
    c.fillStyle = GR.metal; c.fillRect(60, 70, 260, 48); c.fillRect(680, 70, 260, 48);
    c.fillRect(0, 470, W, 40);
    const px = 18 / Math.max(m, 0.4);
    yazi(c, 'kapı (polisilisyum)', 500, 76, px * 0.85, '#fff', 'center');
    yazi(c, 'kaynak metali', 190, 60, px * 0.8, R.soluk, 'center'); yazi(c, 'kaynak metali', 810, 60, px * 0.8, R.soluk, 'center');
    yazi(c, `${t1}⁺ kaynak`, 245, 140, px * 0.8, '#fff', 'center', true);
    yazi(c, `${t2} gövde`, 250, 205, px, '#fff', 'center', true);
    yazi(c, `${t1}⁻ sürüklenme bölgesi`, 500, 310, px, '#fff', 'center', true);
    yazi(c, 'savak: çipin tabanı, metale lehimli', 500, 497, px * 0.9, '#0a0c10', 'center', true);
    yazi(c, 'kanal boyu ≈ 0,75 µm', 391, 180, px * 0.8, R.sonuc, 'center');
    yazi(c, 'oksit ≈ 20 nm (çizimde kalın)', 500, 112, px * 0.7, '#cfd6e6', 'center');
    // Kanalın yeri ve bir sonraki kat
    c.strokeStyle = R.sonuc; c.lineWidth = 1.6 / m; c.beginPath(); c.moveTo(391, 150); c.lineTo(391, 168); c.stroke();
    c.setLineDash([6 / m, 4 / m]); c.strokeRect(360, 112, 62.5, 22); c.setLineDash([]);
  }

  // ---- Son kat: kanalın bütün boyu, 13,3 nm derinlikte bir dilim. 1 birim = 0,75 nm.
  const Y = { govde: 30, govdeAlt: 110, yuz: 137, tab: 14 };
  const ISIK = 101; // eşikte tükenme derinliği (birim): 227 sabit iyon bu derinliğe dağılıyor
  const kalProfil = new Float32Array(41);
  const kalCdf = new Float32Array(41);
  const hs = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const varislar: { x: number; sure: number; n: number }[] = [];
  function kalHazirla() {
    kalCdf[0] = 0;
    for (let i = 0; i < 40; i++) { kalProfil[i] = F.kanalKalinligi(mp, mos.vgs, mos.vds, (i + 0.5) / 40); kalCdf[i + 1] = kalCdf[i] + kalProfil[i]; }
    kalProfil[40] = kalProfil[39];
  }
  function cdfTers(u: number): number {
    const top = kalCdf[40];
    if (top <= 1e-9) return u;
    const h = u * top;
    let i = 0;
    while (i < 39 && kalCdf[i + 1] < h) i++;
    return (i + (h - kalCdf[i]) / Math.max(1e-9, kalCdf[i + 1] - kalCdf[i])) / 40;
  }
  function kat4m(c: CanvasRenderingContext2D, m: number) {
    c.fillStyle = '#0b0d12'; c.fillRect(0, 0, W, H);
    const px = 15 / Math.max(m, 0.5);
    const govdeRenk = tipTon(false) ? GR.E : GR.B;
    const artiRenk = R.x, eksiRenk = R.z;
    const kapiRenk = npn ? artiRenk : eksiRenk, ionRenk = npn ? '#7f9fe0' : '#ff9a8f', tasRenk = npn ? '#bfe4ff' : '#ffc2b8';
    kalHazirla();
    // kapı, oksit, gövde
    c.fillStyle = '#5b6270'; c.fillRect(0, Y.govde, W, Y.govdeAlt - Y.govde);
    c.fillStyle = '#26303f'; c.fillRect(0, Y.govdeAlt, W, Y.yuz - Y.govdeAlt);
    c.fillStyle = govdeRenk; c.globalAlpha = 0.3; c.fillRect(0, Y.yuz, W, H - Y.yuz); c.globalAlpha = 1;
    const nI = mos.nIyon, nEs = Math.max(1, mos.nEsik);
    const dep = Math.min(H - Y.yuz, ISIK * nI / nEs);
    c.fillStyle = '#f0c36a'; c.globalAlpha = 0.12; c.fillRect(0, Y.yuz, W, dep); c.globalAlpha = 1;
    c.strokeStyle = '#f0c36a'; c.globalAlpha = 0.5; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(0, Y.yuz + dep); c.lineTo(W, Y.yuz + dep); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    yazi(c, 'kapı (polisilisyum)', 12, 62, px, '#dfe4ee', 'left', true);
    yazi(c, 'oksit ≈ 20 nm', 12, Y.govdeAlt + 19, px * 0.9, '#cfd6e6');
    // alan çizgileri: artı yükten eksiye (n-kanalda aşağı; p-kanalda yukarı)
    const alan = sinirla(mos.vgs / 10, 0, 1);
    if (alan > 0.02) {
      c.strokeStyle = '#f0c36a'; c.globalAlpha = 0.25 + 0.6 * alan; c.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        const x = 150 + i * 100, y0 = Y.govdeAlt + 3, y1 = Y.yuz - 3, yy = npn ? [y0, y1] : [y1, y0];
        c.beginPath(); c.moveTo(x, yy[0]); c.lineTo(x, yy[1]); c.stroke();
        c.beginPath(); c.moveTo(x - 4, yy[1] + (npn ? -6 : 6)); c.lineTo(x, yy[1]); c.lineTo(x + 4, yy[1] + (npn ? -6 : 6)); c.stroke();
      }
      c.globalAlpha = 1;
    }
    // kapıdaki yükler
    c.fillStyle = kapiRenk;
    for (let i = 0; i < mos.nG; i++) c.fillRect(hs(i, 1) * (W - 3), Y.govdeAlt - 1 - hs(i, 2) * Y.tab, 3, 3);
    // tükenme tabakasındaki sabit iyonlar: içi boş kare (yerinden oynamaz)
    c.strokeStyle = ionRenk; c.lineWidth = 1;
    for (let i = 0; i < nI; i++) {
      const d = Y.yuz + 3 + ((i + 0.5) / nEs) * ISIK * (hs(i, 3) * 0.5 + 0.75);
      c.strokeRect(hs(i, 4) * (W - 4), Math.min(H - 5, d), 4, 4);
    }
    // kanal taşıyıcıları: dolu nokta; hepsi savağa doğru kayıyor
    c.fillStyle = tasRenk;
    for (let i = 0; i < mos.nE; i++) {
      const x = cdfTers((hs(i, 5) + mos.faz) % 1) * W, k = kalProfil[Math.min(40, Math.floor(x / W * 40))];
      c.fillRect(x, Y.yuz + 1 + hs(i, 6) * Math.max(2, Y.tab * k), 3, 3);
    }
    // savağa varış
    for (let i = varislar.length - 1; i >= 0; i--) {
      const v = varislar[i], a = 1 - v.sure / 0.5;
      if (a <= 0) { varislar.splice(i, 1); continue; }
      c.globalAlpha = a; c.strokeStyle = R.sonuc; c.lineWidth = 2.5; c.beginPath(); c.arc(W - 14, Y.yuz + 6, 8 + v.sure * 50, 0, 6.2832); c.stroke();
      c.globalAlpha = 1;
    }
    const bolge = F.mosBolge(mp, mos.vgs, mos.vds);
    yazi(c, 'kaynak ucu', 12, 412, px, R.soluk); yazi(c, '→ taşıyıcılar savağa kayıyor', 12, 434, px * 0.9, R.soluk);
    yazi(c, 'savak ucu', W - 12, 412, px, R.soluk, 'right');
    yazi(c, bolge === 'kesim' ? 'kapı yükünün hepsi sabit iyonlara gidiyor; kanal yok' : bolge === 'doyma' ? 'sıkışma: savak ucunda kanal incelmiş, yük orada iyonlara döndü' : 'kanal her yerde var; savak ucu biraz ince', W - 12, 434, px * 0.9, bolge === 'doyma' ? R.gradyan : R.soluk, 'right');
    yazi(c, `kapıdaki ${npn ? 'artı' : 'eksi'} yük = kanaldaki taşıyıcı + açığa çıkan iyon: ${mos.nG} = ${mos.nE} + ${mos.nIyon}`, W / 2, 360, px, R.metin, 'center', true);
    yazi(c, 'her nokta ya da kare 1 yük (boyutları abartılı); dilim 13 nm derin', W - 12, 500, px * 0.8, R.soluk, 'right');
  }
  const mosAdimDt = (dt: number) => {
    const f0 = mos.faz;
    const n = mos.adim(dt * hiz);
    if (azHareket()) mos.faz = f0; // azaltılmış hareket: noktalar yerinde durur, sayaç işler
    if (n > 0 && varislar.length < 6) varislar.push({ x: 1, sure: 0, n });
    for (const v of varislar) v.sure += dt;
  };
  const mosNokta: [number, number][] = [];
  function mosKaydet() {
    const oran = mos.oran;
    if (!(oran > 0)) { mosNokta.push([mos.vds, 0]); return; }
    const eksik = 2e4 - mos.varan;
    if (eksik > 0) mos.hizli(eksik / oran);
    const i = mosNokta.findIndex(([v]) => Math.abs(v - mos.vds) < 0.04), y = mos.akimSayim;
    if (i >= 0) mosNokta[i] = [mos.vds, y]; else mosNokta.push([mos.vds, y]);
  }
  function hudMos() {
    const ac = mos.akimSayim;
    hudYaz(kok, {
      vbe: `${virgul(mos.vgs, 1)} V`, tepe: `${virgul(mos.vds, 1)} V`,
      aday: mos.nG.toLocaleString('tr-TR'), enj: mos.nE.toLocaleString('tr-TR'), kol: mos.nIyon.toLocaleString('tr-TR'),
      baz: mos.varan.toLocaleString('tr-TR'),
      beta: mos.varan > 500 ? F.akimYaz(ac) : 'sayılıyor',
      mvd: F.akimYaz(F.mosId(mp, mos.vgs, mos.vds)),
    });
    q('[data-vbe-o]').textContent = `${virgul(mos.vgs, 1)} V`;
    q('[data-gen-o]').textContent = `${virgul(mos.vds, 1)} V`;
  }
  function egriCizM() {
    const c = ectx;
    hazirla(c, egriTuval, 280, 200);
    const x0 = 48, x1 = 270, y0 = 22, y1 = 150;
    c.fillStyle = 'rgba(255,255,255,0.025)'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.strokeStyle = R.cizgi; c.lineWidth = 1; c.strokeRect(x0, y0, x1 - x0, y1 - y0);
    const ymax = Math.max(1e-3, G.guzelUst(F.mosId(mp, mos.vgs, 10) * 1.1));
    const vx = (v: number) => lerp(x0, x1, v / 10), iy = (i: number) => lerp(y1, y0, i / ymax);
    yazi(c, 'savak akımı (sayımdan)', x0, 13, 10.5, R.soluk);
    for (const v of tikler(0, ymax, 4)) { const y = iy(v); c.strokeStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); yazi(c, F.akimYaz(v), x0 - 5, y + 4, 10, R.soluk, 'right'); }
    for (const v of [0, 2, 4, 6, 8, 10]) yazi(c, `${v}`, vx(v), y1 + 14, 10, R.soluk, 'center');
    yazi(c, 'savak gerilimi (V)', (x0 + x1) / 2, y1 + 30, 10.5, R.soluk, 'center');
    for (const [v, y] of mosNokta) { c.beginPath(); c.arc(vx(v), iy(Math.min(y, ymax)), 3.6, 0, 6.2832); c.fillStyle = R.sonuc; c.fill(); }
    const sx = vx(mos.vds);
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(sx, y0); c.lineTo(sx, y1); c.stroke(); c.setLineDash([]);
    if (mos.varan > 500) { c.beginPath(); c.arc(sx, iy(Math.min(mos.akimSayim, ymax)), 4.4, 0, 6.2832); c.strokeStyle = R.sonuc; c.lineWidth = 2; c.stroke(); }
    if (!mosNokta.length) yazi(c, 'Süpür: noktalar sayımdan birikir', (x0 + x1) / 2, (y0 + y1) / 2, 10.5, R.soluk, 'center');
  }

  function icCiz() {
    const c = ctx;
    const cam = kamera(A, st.z);
    c.save();
    c.fillStyle = '#080a0e'; c.fillRect(0, 0, W, H);
    const kaplama = (k: number): number => { // k. katın üstünü örten oran = bir sonraki katın ekrandaki genişlik oranı
      if (k >= NK - 1) return 0;
      return olcekA(A[k + 1]) / cam.S;
    };
    for (let k = 0; k < NK; k++) {
      const mk = olcekA(A[k]) / cam.S;
      if (mk < 0.004) continue;
      const alfa = k < NK - 1 ? 1 - yumusak(0.7, 1.05, kaplama(k)) : 1;
      if (alfa <= 0.004) continue;
      const mat = mul(cam.v, A[k]);
      c.save();
      // Çocuk dikdörtgenin içinde çizilir: kesme
      c.setTransform(...(mulCanvas(mat)));
      c.beginPath(); c.rect(0, 0, W, H); c.clip();
      c.globalAlpha = alfa;
      if (k === 0) kat0(c, mk);
      else if (k === 1) kat1(c, mk, 1 - yumusak(0.02, 0.22, kaplama(1)));
      else if (k === 2) kat2(c, mk);
      else if (k === 3) { if (bjt) kat3(c, mk); else kat3m(c, mk); }
      else if (bjt) kat4(c, mk); else kat4m(c, mk);
      c.restore();
    }
    c.restore();
    // Ölçek çubuğu ve okunur genişlik: sahne üstünde, ekran biriminde
    const gercek = GERCEK0 * cam.S;
    const cubuk = guzelUzunluk(gercek / 5);
    const px = (cubuk / gercek) * W;
    c.setTransform(c.canvas.width / W, 0, 0, c.canvas.height / H, 0, 0);
    c.fillStyle = 'rgba(8,10,14,0.72)'; yuvarla(c, 10, H - 54, 250, 44, 8); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(22, H - 26); c.lineTo(22 + px, H - 26); c.moveTo(22, H - 31); c.lineTo(22, H - 21); c.moveTo(22 + px, H - 31); c.lineTo(22 + px, H - 21); c.stroke();
    yazi(c, uzunlukYaz(cubuk), 22 + px + 10, H - 22, 13, '#fff');
    yazi(c, `görüş alanı ≈ ${uzunlukYaz(gercek)}`, 22, H - 38, 12, R.soluk);
  }
  const mulCanvas = (m: M): [number, number, number, number, number, number] => {
    const k = tuval.width / W, l = tuval.height / H;
    return [m[0] * k, m[1] * l, m[2] * k, m[3] * l, m[4] * k, m[5] * l];
  };

  // ================================================================ Boz
  let bozGen = 1, bozMod: 'kirp' | 'isit' = 'kirp';
  let bozIsi = G.BJT_DEVRE.ibQ.npn, bozTj = 25, yandi = false;
  const IB_TABLO: number[] = [];
  const IB_MAX = 520e-6;
  if (bjt) { const p = npn ? F.N3904 : F.N3906; for (let i = 0; i <= 520; i++) IB_TABLO.push(F.bjtYuk(p, (i / 520) * IB_MAX, G.BJT_DEVRE.vcc, G.BJT_DEVRE.rc).ic); }
  const icIb = (ib: number) => { const x = sinirla(ib, 0, IB_MAX) / IB_MAX * 520, i = Math.min(519, Math.floor(x)); return lerp(IB_TABLO[i], IB_TABLO[i + 1], x - i); };
  // ---- MOSFET Boz: kapı oksidi. Alan = VGS / 20 nm; 20 V'ta 1 GV/m = 10 MV/cm.
  let bozVg = 8, bozCatla = 0;
  const OKSIT_SINIR = 20; // V (datasheet VGS maks); 20 nm oksitte 10 MV/cm
  const catlak: [number, number][] = [];
  for (let i = 0; i <= 12; i++) catlak.push([500 + Math.sin(i * 2.3) * 26 + (hs(i, 9) - 0.5) * 30, 180 + (i / 12) * 50]);
  function bozCizM() {
    const c = ctx;
    const e = bozVg / (G.MOS.tox * 1e8); // MV/cm: V / (cm) ... tox = 20e-9 m = 2e-6 cm → V/2e-6 cm = MV/cm × V/2
    const kapiRenk = npn ? R.x : R.z;
    yazi(c, 'Kapı oksidi: yalıtkan ince tabaka', 40, 36, 16, R.metin, 'left', true);
    // Gösterge: oksit alanı
    const gx = 40, gy = 70, gw = 880, gh = 44, emax = 14;
    yuvarla(c, gx, gy, gw, gh, 8); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fill(); c.strokeStyle = R.cizgi; c.stroke();
    const fr = sinirla(e / emax, 0, 1);
    yuvarla(c, gx, gy, Math.max(10, gw * fr), gh, 8); c.fillStyle = yandi ? R.x : e > 10 ? R.x : e > 7 ? R.gradyan : R.sonuc; c.fill();
    const lim = gx + gw * (10 / emax);
    c.strokeStyle = R.x; c.lineWidth = 2; c.beginPath(); c.moveTo(lim, gy - 8); c.lineTo(lim, gy + gh + 8); c.stroke();
    yazi(c, '10 MV/cm: SiO₂ dayanım sınırı (20 V ↔ 20 nm)', lim, gy + gh + 26, 12, R.x, 'center');
    yazi(c, `oksit alanı ${virgul(e, 1)} MV/cm`, gx + gw, gy - 8, 14, R.metin, 'right', true);
    // Dilim: kapı, oksit, gövde. Oksit çizimde kalın (gerçekte 20 nm).
    const x0 = 330, x1 = 670, yg = 210, yo = 300, yb = 330;
    c.fillStyle = '#5b6270'; c.fillRect(x0, yg - 40, x1 - x0, 40);
    c.fillStyle = '#26303f'; c.fillRect(x0, yg, x1 - x0, yo - yg);
    c.fillStyle = tipTon(false) ? GR.E : GR.B; c.globalAlpha = 0.35; c.fillRect(x0, yo, x1 - x0, yb - yo + 60); c.globalAlpha = 1;
    yazi(c, 'kapı', x0 - 12, yg - 14, 13, R.soluk, 'right'); yazi(c, 'oksit (çizimde büyütülmüş, gerçekte 20 nm)', x0 - 12, (yg + yo) / 2 + 4, 12, R.soluk, 'right'); yazi(c, 'gövde', x0 - 12, yo + 22, 13, R.soluk, 'right');
    // Alan okları: yoğunluk alanla orantılı
    const oklar = Math.round(2 + 14 * fr);
    c.strokeStyle = '#f0c36a'; c.lineWidth = 1.6; c.globalAlpha = 0.35 + 0.5 * fr;
    for (let i = 0; i < oklar; i++) { const x = lerp(x0 + 14, x1 - 14, (i + 0.5) / oklar); c.beginPath(); c.moveTo(x, npn ? yg + 4 : yo - 4); c.lineTo(x, npn ? yo - 4 : yg + 4); c.stroke(); }
    c.globalAlpha = 1;
    // Yükler: kapıda ve gövde yüzeyinde (sembolik sayı; gerçek sayı sahne 3'te)
    const ny = Math.round(6 + 40 * fr);
    for (let i = 0; i < ny; i++) {
      const x = lerp(x0 + 6, x1 - 6, hs(i, 7));
      c.fillStyle = kapiRenk; c.fillRect(x, yg - 5, 4, 4);
      c.fillStyle = npn ? R.z : R.x; c.fillRect(x, yo + 2, 4, 4);
    }
    // Delinme
    if (bozCatla > 0) {
      const n = Math.max(2, Math.round(bozCatla * catlak.length));
      c.strokeStyle = '#ffe9a8'; c.lineWidth = 3; c.shadowColor = R.x; c.shadowBlur = 10; c.beginPath();
      for (let i = 0; i < n; i++) { const [px, py] = catlak[i]; const X = px, Y = lerp(yg, yo, i / (catlak.length - 1)); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); void py; }
      c.stroke(); c.shadowBlur = 0;
    }
    const gi = yandi ? 'büyük: kapıdan kanala akım geçiyor' : '0 (oksit yalıtıyor)';
    yazi(c, `kapı akımı: ${gi}`, W / 2, 440, 14, yandi ? R.x : R.soluk, 'center', yandi);
    yazi(c, yandi ? 'oksit delindi: kapı ile gövde kısa devre. Bu parça artık MOSFET değil, kalıcı bir yol.' : e > 10 ? 'alan sınırı aştı: yükler oksitte bir yol açıyor…' : 'alan sınırın altında: yük birikiyor ama oksit tutuyor', W / 2, 470, 13, yandi ? R.x : R.soluk, 'center');
  }
  function bozCiz() {
    const c = ctx;
    c.fillStyle = '#0b0d12'; c.fillRect(0, 0, W, H);
    if (!bjt) { bozCizM(); return; }
    if (bozMod === 'kirp') {
      const x0 = 90, x1 = 940, ya = 40, yb = 440;
      const ica = (v: number) => lerp(yb, ya, v / 30e-3);
      yuvarla(c, x0, ya, x1 - x0, yb - ya, 6); c.fillStyle = 'rgba(255,255,255,0.025)'; c.fill(); c.strokeStyle = R.cizgi; c.stroke();
      for (const v of [0, 10e-3, 20e-3, 30e-3]) { const y = ica(v); c.strokeStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); yazi(c, g.cikisYaz(v), x0 - 8, y + 4, 11, R.soluk, 'right'); }
      const icSat = (G.BJT_DEVRE.vcc - (npn ? F.bjtVceSat(F.N3904, 25e-3, 25e-3 / 10) : F.bjtVceSat(F.N3906, 25e-3, 25e-3 / 10))) / G.BJT_DEVRE.rc;
      c.strokeStyle = R.x; c.setLineDash([6, 5]); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x0, ica(icSat)); c.lineTo(x1, ica(icSat)); c.moveTo(x0, ica(0)); c.lineTo(x1, ica(0)); c.stroke(); c.setLineDash([]);
      yazi(c, 'doyma: VCE neredeyse sıfır, akım yük direncinden sınırlı', x1 - 6, ica(icSat) - 6, 11.5, R.x, 'right');
      yazi(c, 'kesim: akım hiç geçmiyor', x1 - 6, ica(0) - 6, 11.5, R.x, 'right');
      // Giriş ve çıkış dalgası
      const ibq = G.BJT_DEVRE.ibQ.npn, N = 420, per = 3.2;
      c.beginPath();
      for (let i = 0; i <= N; i++) { const t = i / N * per, d = 14e-6 * bozGen * Math.sin(2 * Math.PI * t); const v = icIb(ibq + d); const X = lerp(x0, x1, i / N), Y = ica(v); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
      c.strokeStyle = R.sonuc; c.lineWidth = 3; c.stroke();
      c.beginPath();
      const qIc = icIb(ibq), betaQ = (icIb(ibq + 1e-6) - icIb(ibq - 1e-6)) / 2e-6;
      for (let i = 0; i <= N; i++) { const t = i / N * per, d = 14e-6 * bozGen * Math.sin(2 * Math.PI * t); const v = qIc + betaQ * d; const X = lerp(x0, x1, i / N), Y = ica(v); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
      c.strokeStyle = 'rgba(255,255,255,0.6)'; c.setLineDash([6, 5]); c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
      yazi(c, 'çıkış (parça)', x0 + 8, ya + 16, 12, R.sonuc);
      yazi(c, 'doğru büyütme (düz çizgi)', x0 + 8, ya + 33, 12, 'rgba(255,255,255,0.7)');
      yazi(c, `giriş genliği ×${virgul(bozGen, 1)}`, x0, yb + 28, 13, R.aki);
      const kirpildi = bozGen * 14e-6 * betaQ > Math.min(icSat - qIc, qIc);
      yazi(c, kirpildi ? 'tepeler kırpıldı: çıkışta girişte olmayan harmonikler var' : 'çıkış girişin büyütülmüşü', x1, yb + 28, 13, kirpildi ? R.x : R.soluk, 'right');
      return;
    }
    // Isıt
    const p = npn ? F.N3904 : F.N3906;
    const nk = F.bjtYuk(p, bozIsi, 24, 100);
    const pw = F.bjtGuc(nk), tss = F.eklemSicakligi(pw, p.Rth);
    const gx = 160, gy = 70, gw = 680, gh = 52;
    yazi(c, 'Eklem sıcaklığı', gx, gy - 14, 14, R.metin);
    yuvarla(c, gx, gy, gw, gh, 8); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fill(); c.strokeStyle = R.cizgi; c.stroke();
    const frac = sinirla((bozTj - 25) / 175, 0, 1);
    yuvarla(c, gx, gy, Math.max(10, gw * frac), gh, 8); c.fillStyle = bozTj > 150 ? R.x : bozTj > 120 ? R.gradyan : R.sonuc; c.fill();
    const lim = gx + gw * ((150 - 25) / 175);
    c.strokeStyle = R.x; c.lineWidth = 2; c.beginPath(); c.moveTo(lim, gy - 8); c.lineTo(lim, gy + gh + 8); c.stroke();
    yazi(c, '150 °C: silisyumun dayanım sınırı', lim, gy + gh + 28, 12, R.x, 'center');
    yazi(c, `${virgul(bozTj, 0)} °C`, gx + gw + 14, gy + 32, 18, R.metin, 'left', true);
    // Çip
    const cx = 500, cy = 330;
    const ısı = sinirla((bozTj - 25) / 125, 0, 1);
    c.fillStyle = yandi ? '#2a1612' : `rgb(${Math.round(120 + 135 * ısı)},${Math.round(130 - 60 * ısı)},${Math.round(145 - 100 * ısı)})`;
    yuvarla(c, cx - 70, cy - 70, 140, 140, 10); c.fill(); c.strokeStyle = '#aab'; c.stroke();
    if (yandi) { c.strokeStyle = R.x; c.lineWidth = 3; c.beginPath(); c.moveTo(cx - 40, cy - 30); c.lineTo(cx - 5, cy + 5); c.lineTo(cx - 25, cy + 30); c.lineTo(cx + 30, cy + 45); c.stroke(); }
    yazi(c, yandi ? 'jonksiyon eridi: kısa devre' : `ısı gücü ${virgul(pw * 1000, 0)} mW (sınır ${virgul(p.Pd * 1000, 0)} mW)`, cx, cy + 100, 14, yandi ? R.x : R.soluk, 'center');
    yazi(c, `kararlı sıcaklık olacaktı: ${virgul(Math.min(tss, 999), 0)} °C`, cx, cy + 122, 12, R.soluk, 'center');
  }

  // ================================================================ Sonuç ve yazılar
  const sonucEl = q('[data-sonuc]');
  function sonucYaz() {
    const e = st.elPuan, p = st.parcaPuan;
    const f = (v: number) => (Number.isFinite(v) ? `%${virgul(v, v < 10 ? 1 : 0)}` : '—');
    if (st.asama === 'gorev') {
      sonucEl.hidden = !st.elVar || st.calisiyor;
      sonucEl.innerHTML = Number.isFinite(e) ? `<b>${f(e)}</b> sapma<small>${bjt ? 'doğru büyütmeden' : 'hedef akımdan'}; 0'a ne kadar yakınsan o kadar iyi</small>` : '';
    } else if (st.asama === 'devral') {
      sonucEl.hidden = st.calisiyor && !Number.isFinite(p);
      const kes = !st.calisiyor && Number.isFinite(p);
      sonucEl.innerHTML = kes ? `<span>sen <b>${f(e)}</b></span><span>parça <b>${f(p)}</b></span><small>${bjt ? 'Parçanın kalan sapması kendi eğriliğinden: sinyal büyüdükçe β sabit kalmıyor.' : 'Parça kapıyı bir kere ayarlayınca tutuyor; savak gerilimi değişse de akım hemen hemen aynı.'}</small>` : '';
    } else sonucEl.hidden = true;
  }
  function puanla() {
    const bas = 90;
    st.elPuan = G.sapma(st.el, st.hedef, bas);
    if (Number.isFinite(st.parca[G.KARE - 1])) st.parcaPuan = G.sapma(st.parca, st.hedef, bas);
  }
  function gorevYaz() {
    q('[data-cumle]').textContent =
      st.asama === 'gorev' ? g.cumle :
      st.asama === 'devral' ? (bjt ? 'Aynı sinyal, aynı yük. Bu kez parça yapıyor; kolu tutma.' : 'Aynı besleme, aynı motor. Bu kez direnç yok: yükü kapıya bir kere yaklaştır, MOSFET tutsun.') :
      st.asama === 'ic' ? 'Karttan çipe, çipten elektronların gördüğü yere. Yakınlaştıkça ölçek değişiyor; son katta olanlar tek tek sayılıyor.' :
      bjt ? 'Parçanın sınırını geç: girişi büyüt, tepeler kırpılıyor; ya da ısıt, jonksiyon eriyor.' : 'Kapı oksidinin dayanımını aşınca ne oluyor?';
    for (const b of qa('[data-as]')) b.setAttribute('aria-pressed', String(b.dataset.as === st.asama));
    for (const el of qa('[data-grup]')) el.hidden = !el.dataset.grup!.split(' ').includes(st.asama);
    const ic = st.asama === 'ic';
    q('[data-yan]').hidden = !ic && st.asama !== 'boz';
    q('[data-hud-yer-ic]').hidden = !ic;
    q('[data-hud-yer-boz]').hidden = st.asama !== 'boz';
    egriTuval.hidden = !ic;
    kok.dataset.asama = st.asama;
  }

  // ================================================================ Döngü
  let dongu: Dongu;
  function adim(dt: number) {
    const hareketli = st.calisiyor || st.asama === 'ic' || st.asama === 'boz' || st.surukle || st.tus.yukari || st.tus.asagi || st.z !== st.zHedef;
    if (!hareketli && !st.kirli) return;
    st.kirli = false;
    if (st.asama === 'gorev' || st.asama === 'devral') {
      // Tuşlar kolu hareket ettirir
      const dv = (st.tus.yukari ? 1 : 0) - (st.tus.asagi ? 1 : 0);
      if (dv) { if (st.asama === 'devral' && !bjt) st.uK = sinirla(st.uK + dv * dt * 0.45, 0, 1); else if (st.asama === 'gorev') st.u = sinirla(st.u + dv * dt * 0.45, 0, 1); }
      if (st.calisiyor) {
        st.t += dt;
        const bit = Math.min(G.KARE - 1, Math.floor(st.t * G.ORNEK));
        for (let i = st.sonIdx + 1; i <= bit; i++) {
          const t = i / G.ORNEK;
          if (st.asama === 'gorev') st.el[i] = g.elYanit(st.u, t);
          else st.parca[i] = g.parca(t, st.uK);
        }
        st.sonIdx = bit;
        if (st.t >= G.SURE) {
          st.calisiyor = false;
          if (st.asama === 'gorev') { st.elVar = true; st.elPuan = G.sapma(st.el, st.hedef, 90); }
          else puanla();
          q('[data-baslat]').textContent = st.asama === 'gorev' ? 'Yeniden dene' : 'Tekrar oynat';
          gorevYaz(); sonucYaz();
        }
      }
      hazirla(ctx, tuval, W, H);
      gorevCiz();
      return;
    }
    if (st.asama === 'ic') {
      if (st.z !== st.zHedef) {
        const d = st.zHedef - st.z, ad = Math.min(Math.abs(d), dt * 0.32);
        st.z += Math.sign(d) * ad;
        if (Math.abs(st.zHedef - st.z) < 1e-4) st.z = st.zHedef;
        (q<HTMLInputElement>('[data-z]')).value = String(st.z);
      }
      if (st.z > 3.45) { if (bjt) { tabanAdim(dt); hudIc(); egriCiz(); } else { mosAdimDt(dt); hudMos(); egriCizM(); } }
      else { hudOlcek(); }
      hazirla(ctx, tuval, W, H);
      icCiz();
      return;
    }
    if (st.asama === 'boz') {
      if (bozMod === 'isit' && bjt) {
        const p = npn ? F.N3904 : F.N3906;
        const nk = F.bjtYuk(p, bozIsi, 24, 100);
        const tss = yandi ? 25 : F.eklemSicakligi(F.bjtGuc(nk), p.Rth);
        bozTj += (tss - bozTj) * Math.min(1, dt / 2.2);
        if (bozTj > 150 && !yandi) { yandi = true; }
        hudBoz();
      }
      if (!bjt) {
        if (!yandi && bozVg > OKSIT_SINIR) { bozCatla = Math.min(1, bozCatla + dt / 0.9); if (bozCatla >= 1) { yandi = true; } }
        else if (!yandi) bozCatla = Math.max(0, bozCatla - dt / 1.5);
        hudBoz();
      }
      hazirla(ctx, tuval, W, H);
      bozCiz();
    }
  }

  // ---- İçine in: sayılar ve eğri
  function hudOlcek() { hudYaz(kok, { aday: '—', enj: '—', kol: '—', baz: '—', beta: '—', mvd: '—' }); }
  function hudIc() {
    const b = taban.beta, h = taban.betaHata;
    hudYaz(kok, {
      vbe: `${virgul(taban.vbe * 1000, 0)} mV`,
      tepe: `${virgul(taban.tepe * 1000, 0)} meV`,
      aday: taban.nAday.toLocaleString('tr-TR'),
      enj: taban.nEnj.toLocaleString('tr-TR'),
      kol: taban.nKol.toLocaleString('tr-TR'),
      baz: taban.nBaz.toLocaleString('tr-TR'),
      beta: Number.isFinite(b) ? `${virgul(b, 0)} ± %${virgul(h * 100, 0)}` : 'sayılıyor',
      mvd: Number.isFinite(G.mvDekad(nokta)) ? `${virgul(G.mvDekad(nokta), 1)} mV/dekad` : '—',
    });
    q('[data-vbe-o]').textContent = `${virgul(taban.vbe * 1000, 0)} mV`;
    q('[data-gen-o]').textContent = `×${virgul(taban.genislik, 1)}`;
  }
  function egriCiz() {
    const c = ectx;
    hazirla(c, egriTuval, 280, 200);
    const x0 = 44, x1 = 270, y0 = 22, y1 = 150;
    c.fillStyle = 'rgba(255,255,255,0.025)'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.strokeStyle = R.cizgi; c.lineWidth = 1; c.strokeRect(x0, y0, x1 - x0, y1 - y0);
    const vx = (v: number) => lerp(x0, x1, (v - 0.5) / 0.2);
    const lo = -6, hi = 0; // log10 (geçen / aday)
    const ly = (v: number) => lerp(y1, y0, (Math.log10(Math.max(v, 1e-9)) - lo) / (hi - lo));
    yazi(c, 'tepeyi aşan / aday', x0, 13, 10.5, R.soluk);
    for (let e = lo; e <= hi; e += 2) { const y = lerp(y1, y0, (e - lo) / (hi - lo)); c.strokeStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); yazi(c, e === 0 ? '1' : `10${'⁻'}${'⁰¹²³⁴⁵⁶⁷⁸⁹'[-e]}`, x0 - 5, y + 4, 10, R.soluk, 'right'); }
    for (const v of [0.5, 0.55, 0.6, 0.65, 0.7]) yazi(c, `${Math.round(v * 1000)}`, vx(v), y1 + 14, 10, R.soluk, 'center');
    yazi(c, 'baz–emiter gerilimi (mV)', (x0 + x1) / 2, y1 + 30, 10.5, R.soluk, 'center');
    for (const [v, y] of nokta) { c.beginPath(); c.arc(vx(v), ly(y), 3.6, 0, 6.2832); c.fillStyle = R.sonuc; c.fill(); }
    const sx = vx(taban.vbe);
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(sx, y0); c.lineTo(sx, y1); c.stroke(); c.setLineDash([]);
    if (taban.nAday > 4000) { const y = taban.nEnj / taban.nAday; if (y > 0) { c.beginPath(); c.arc(sx, ly(y), 4.4, 0, 6.2832); c.strokeStyle = R.sonuc; c.lineWidth = 2; c.stroke(); } }
    if (!nokta.length) yazi(c, 'Süpür: noktalar olaylardan birikir', (x0 + x1) / 2, (y0 + y1) / 2, 10.5, R.soluk, 'center');
  }
  function hudBoz() {
    if (!bjt) {
      const e = bozVg / (G.MOS.tox * 1e8);
      hudYaz(kok, { bib: `${virgul(bozVg, 1)} V`, bic: `${virgul(e, 1)} MV/cm`, bvce: '10 MV/cm', bp: yandi ? 'büyük' : '0', btj: yandi ? 'delindi' : 'sağlam' });
      return;
    }
    const p = npn ? F.N3904 : F.N3906;
    const nk = F.bjtYuk(p, bozIsi, 24, 100);
    hudYaz(kok, { bib: g.cikisYaz(bozIsi).replace('mA', '') && `${virgul(bozIsi * 1e6, 0)} µA`, bic: `${virgul(nk.ic * 1e3, 0)} mA`, bvce: `${virgul(nk.vce, 1)} V`, bp: `${virgul(F.bjtGuc(nk) * 1e3, 0)} mW`, btj: `${virgul(bozTj, 0)} °C` });
  }

  // ================================================================ Olaylar
  function asamaDegis(a: Asama) {
    st.asama = a;
    st.calisiyor = false;
    st.surukle = false;
    if (a === 'devral') {
      st.parca.fill(NaN); st.sonIdx = -1; st.t = 0; st.parcaPuan = NaN;
      if (!bjt) st.uK = 0;
      q('[data-baslat]').textContent = 'Parça başlasın';
      if (!st.elVar) { st.el.fill(NaN); }
    }
    if (a === 'gorev') { q('[data-baslat]').textContent = st.elVar ? 'Yeniden dene' : 'Başla'; st.sonIdx = st.elVar ? G.KARE - 1 : -1; }
    if (a === 'ic') { st.kirli = true; }
    if (a === 'boz') { st.kirli = true; hudBoz(); dongu.baslat(); }
    gorevYaz(); sonucYaz();
    st.kirli = true;
    dongu.baslat();
  }
  for (const b of qa('[data-as]')) b.addEventListener('click', () => asamaDegis(b.dataset.as as Asama));

  q('[data-baslat]').addEventListener('click', () => {
    if (st.asama === 'gorev') { st.el.fill(NaN); st.u = g.baslangic; st.elVar = false; st.elPuan = NaN; }
    else { st.parca.fill(NaN); st.parcaPuan = NaN; if (!bjt) st.uK = 0; }
    st.t = 0; st.sonIdx = -1; st.calisiyor = true;
    q('[data-baslat]').textContent = 'Çalışıyor…';
    gorevYaz(); sonucYaz();
    tuval.focus({ preventScroll: true });
    dongu.baslat();
  });

  // Sürükleme: göreli, tuvalin her yerinde. 1 mantık birimi = 0,5·(kolun boyu)^-1
  let sonY = 0;
  tuval.addEventListener('pointerdown', (e) => {
    if (st.asama !== 'gorev' && st.asama !== 'devral') return;
    st.surukle = true; sonY = e.clientY; tuval.setPointerCapture(e.pointerId); st.kirli = true; dongu.baslat();
  });
  tuval.addEventListener('pointermove', (e) => {
    if (!st.surukle) return;
    const yuk = tuval.clientHeight * ((P.cikis[1] - P.cikis[0]) / H);
    const du = -(e.clientY - sonY) / yuk;
    sonY = e.clientY;
    if (st.asama === 'devral' && !bjt) st.uK = sinirla(st.uK + du, 0, 1);
    else if (st.asama === 'gorev') st.u = sinirla(st.u + du, 0, 1);
    st.kirli = true;
  });
  const birak = () => { st.surukle = false; };
  tuval.addEventListener('pointerup', birak);
  tuval.addEventListener('pointercancel', birak);
  tuval.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'w') { st.tus.yukari = true; e.preventDefault(); dongu.baslat(); }
    else if (e.key === 'ArrowDown' || e.key === 's') { st.tus.asagi = true; e.preventDefault(); dongu.baslat(); }
  });
  tuval.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'w') st.tus.yukari = false;
    else if (e.key === 'ArrowDown' || e.key === 's') st.tus.asagi = false;
  });
  tuval.addEventListener('blur', () => { st.tus.yukari = st.tus.asagi = false; });

  // İçine in kontrolleri
  const zKay = q<HTMLInputElement>('[data-z]');
  zKay.addEventListener('input', () => { st.z = st.zHedef = Number(zKay.value); st.kirli = true; dongu.baslat(); });
  q('[data-in]').addEventListener('click', () => { st.zHedef = NK - 1; if (azHareket()) st.z = st.zHedef; zKay.value = String(st.z); st.kirli = true; dongu.baslat(); });
  q('[data-cik]').addEventListener('click', () => { st.zHedef = 0; if (azHareket()) st.z = 0; zKay.value = String(st.z); st.kirli = true; dongu.baslat(); });
  const vbeKay = q<HTMLInputElement>('[data-vbe]'), genKay = q<HTMLInputElement>('[data-gen]'), hizSec = q<HTMLSelectElement>('[data-hiz]');
  vbeKay.addEventListener('input', () => {
    if (bjt) { taban.vbe = Number(vbeKay.value) / 1000; taban.sifirla(); yuruyenler.length = 0; }
    else { mos.vgs = Number(vbeKay.value); mos.sifirla(); mosNokta.length = 0; }
    st.kirli = true;
  });
  vbeKay.addEventListener('change', () => { if (bjt) kaydetNokta(); });
  genKay.addEventListener('input', () => {
    if (bjt) { taban.genislik = Number(genKay.value); taban.sifirla(); yuruyenler.length = 0; }
    else { mos.vds = Number(genKay.value); mos.sifirla(); }
    st.kirli = true;
  });
  genKay.addEventListener('change', () => { if (!bjt) mosKaydet(); });
  hizSec.addEventListener('change', () => { hiz = Number(hizSec.value); });
  function kaydetNokta() {
    if (taban.nAday < 20000) return;
    const y = taban.nEnj / taban.nAday;
    if (y <= 0) return;
    const i = nokta.findIndex(([v]) => Math.abs(v - taban.vbe) < 1e-4);
    if (i >= 0) nokta[i] = [taban.vbe, y]; else nokta.push([taban.vbe, y]);
  }
  q('[data-sifirla]').addEventListener('click', () => { taban.sifirla(); mos.sifirla(); nokta.length = 0; mosNokta.length = 0; yuruyenler.length = 0; st.kirli = true; });
  let supuruyor = false;
  q('[data-supur]').addEventListener('click', async () => {
    if (supuruyor) return;
    supuruyor = true;
    if (!bjt) {
      const eskiVds = mos.vds;
      mosNokta.length = 0;
      for (let v = 0; v <= 10.001; v += 1) {
        mos.vds = v; genKay.value = String(v); mos.sifirla(); st.kirli = true;
        await new Promise<void>((ok) => window.setTimeout(ok, 380));
        mosKaydet();
      }
      mos.vds = eskiVds; genKay.value = String(eskiVds); mos.sifirla(); supuruyor = false; st.kirli = true;
      return;
    }
    const eskiHiz = hiz, eskiVbe = taban.vbe;
    nokta.length = 0; hiz = 200; hizSec.value = '200';
    for (let v = 520; v <= 700; v += 20) {
      taban.vbe = v / 1000; vbeKay.value = String(v); taban.sifirla(); yuruyenler.length = 0;
      await new Promise<void>((ok) => { const t0 = performance.now(); const bekle = () => { if (taban.nAday > 600000 || performance.now() - t0 > 2500) ok(); else requestAnimationFrame(bekle); }; bekle(); });
      kaydetNokta();
    }
    taban.vbe = eskiVbe; vbeKay.value = String(Math.round(eskiVbe * 1000)); taban.sifirla(); hiz = eskiHiz; hizSec.value = String(eskiHiz); supuruyor = false;
  });

  // Boz kontrolleri
  qa('[data-boz]').forEach((b) => b.addEventListener('click', () => { bozMod = b.dataset.boz as 'kirp' | 'isit'; for (const x of qa('[data-boz]')) x.setAttribute('aria-pressed', String(x === b)); for (const x of qa('[data-bozgrup]')) x.hidden = x.dataset.bozgrup !== bozMod; st.kirli = true; }));
  const bozGenKay = q<HTMLInputElement>('[data-bozgen]'), bozIbKay = q<HTMLInputElement>('[data-bozib]');
  bozGenKay.addEventListener('input', () => { bozGen = Number(bozGenKay.value); q('[data-bozgen-o]').textContent = `×${virgul(bozGen, 1)}`; sesYenile(); st.kirli = true; });
  bozIbKay.addEventListener('input', () => { bozIsi = Number(bozIbKay.value) * 1e-6; q('[data-bozib-o]').textContent = `${bozIbKay.value} µA`; st.kirli = true; hudBoz(); });
  const bozVgKay = qa('[data-bozvg]')[0] as HTMLInputElement | undefined;
  bozVgKay?.addEventListener('input', () => { bozVg = Number(bozVgKay.value); q('[data-bozvg-o]').textContent = `${virgul(bozVg, 1)} V`; st.kirli = true; dongu.baslat(); hudBoz(); });
  q('[data-yeni]').addEventListener('click', () => { yandi = false; bozTj = 25; bozCatla = 0; if (!bjt && bozVgKay) { bozVg = 8; bozVgKay.value = '8'; q('[data-bozvg-o]').textContent = '8 V'; } bozIsi = 60e-6; bozIbKay.value = '60'; q('[data-bozib-o]').textContent = '60 µA'; st.kirli = true; });

  // Ses: yalnız kırpılma sahnesinde, çıkış dalgasını çalar; varsayılan kapalı
  let ac: AudioContext | null = null, kaynak: AudioBufferSourceNode | null = null, sesZaman = 0;
  const sesKutu = q<HTMLInputElement>('[data-ses]');
  function sesYenile() {
    if (!ac || !sesAcik) return;
    window.clearTimeout(sesZaman);
    sesZaman = window.setTimeout(() => {
      if (!ac || !sesAcik || !bjt) return;
      const sr = 22050, n = sr, f0 = 220, buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
      const ibq = G.BJT_DEVRE.ibQ.npn, qIc = icIb(ibq);
      for (let i = 0; i < n; i++) { const t = i / sr, x = 14e-6 * bozGen * Math.sin(2 * Math.PI * f0 * t); d[i] = ((icIb(ibq + x) - qIc) / 12e-3) * 0.22; }
      kaynak?.stop(); kaynak?.disconnect();
      kaynak = ac.createBufferSource(); kaynak.buffer = buf; kaynak.loop = true; kaynak.connect(ac.destination); kaynak.start();
    }, 120);
  }
  sesKutu.addEventListener('change', async () => {
    sesAcik = sesKutu.checked;
    if (sesAcik) { ac ??= new AudioContext(); await ac.resume(); sesYenile(); }
    else { kaynak?.stop(); kaynak?.disconnect(); kaynak = null; }
  });
  function sesDur() { kaynak?.stop(); kaynak?.disconnect(); kaynak = null; sesKutu.checked = false; sesAcik = false; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) sesDur(); });
  ayrilirkenYap(() => { sesDur(); ac?.close(); ac = null; });
  qa('[data-as]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.as !== 'boz') sesDur(); }));

  // ---- Başlat
  dongu = donguKur({ eleman: tuval, adim, otomatik: animAcik() });
  gorevYaz(); sonucYaz(); hudOlcek(); hudBoz();
  ayrilirkenYap(() => dongu.durdur());
  new ResizeObserver(() => { st.kirli = true; dongu.baslat(); }).observe(tuval);
  (kok as HTMLElement & { _tr?: unknown })._tr = { st, taban };
}
