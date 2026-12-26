// EN ALT KAT: emitör–taban kavşağında elektronların neyi "gördüğü". Eğri formülden çizilmez, olaylardan birikir:
// emitördeki her elektronun ısıl enerjisi Boltzmann dağılımından çekilir (ε = −kT·ln U); engel Φb = Φ0 − Vbe.
// Engeli aşan geçer. Geçiş sayıları pencereler halinde sayılır, noktalar birikerek eğriyi kurar.
// 'cift' (op-amp giriş çifti): iki emitör aynı kuyruk akımını paylaşır; her kuyruk elektronu için iki emitörün geçiş zamanları yarışır
// (üstel bekleme süreleri, hız ∝ exp(−Φb/kT)); kazanan elektronu alır. 'tek' (karşılaştırıcı çıkışı, 555 boşaltma): tek kavşakta geçiş sayısı.
import { MONO } from './ortak.ts';
import { PHI0, engel, yaris, gecisHizi, isilEnerji, poisson as poissonOrtak } from '../entegre-fizik.ts';
import type { Bakis } from './kat.ts';

const rnd = Math.random;
const poisson = (l: number) => poissonOrtak(l, rnd);
/** Q1 (yan = 1) Vd/2 fazla, Q2 Vd/2 eksik açık; her ikisi ≈ 0,6 V civarında. */
export const phiQ = (yan: 1 | 2, vd: number) => Math.max(0, PHI0 - 0.6 - (yan === 1 ? 1 : -1) * vd / 2);

interface Kosucu { yan: 1 | 2; yas: number; e: number }
export interface Nokta { x: number; y: number }

/** Küçük yazı: Chrome tuvalinde çok küçük yazı tipi boyutu (ör. 0,019 px) çizilmiyor; bağlamı ölçekleyip normal boyutla çiz. */
function mt(c: CanvasRenderingContext2D, px: number, s: string, x: number, y: number) { c.save(); c.translate(x, y); c.scale(px, px); c.fillText(s, 0, 0); c.restore(); }

export interface KavsakAyar { mod: 'cift' | 'tek'; /** tek: olaylar dışarıdan gelir (ör. 555'te kondansatör paketleri); verilirse örnekleme yapılmaz. */ olaylar?: number; /** cift: Vd (V). tek: Vbe (V). */ v: number; /** tek, doymuş açık anahtar: Φb'yi sıfıra indirir. */ acik?: boolean; /** olay hızı üst sınırı (dış devre) */ sinir?: number; /** sağdaki Vbe–hız grafiğini çizme/biriktirme (sahne kendi grafiğini koyuyor) */ grafikYok?: boolean }

export class Kavsak {
  mod: 'cift' | 'tek';
  n1 = 0; n2 = 0; w1 = 0; w2 = 0; wt = 0;
  noktalar: Nokta[] = [];
  kosucu: Kosucu[] = [];
  gaz: { x: number; e: number }[] = [];
  olay = 0; // dışarıya: son adımda olay sayısı
  hiz = 0;
  constructor(mod: 'cift' | 'tek') {
    this.mod = mod;
    for (let i = 0; i < 90; i++) this.gaz.push({ x: rnd() * 0.42, e: isilEnerji(rnd()) });
  }
  sifirla() { this.n1 = this.n2 = this.w1 = this.w2 = this.wt = 0; this.noktalar = []; }
  phi(v: number, acik?: boolean) { return acik ? 0 : engel(v); }
  adim(dt: number, a: KavsakAyar) {
    this.olay = 0;
    for (const g of this.gaz) if (rnd() < 0.1) { g.e = Math.min(0.95, isilEnerji(rnd())); g.x = rnd() * 0.42; }
    for (const k of this.kosucu) k.yas += dt;
    this.kosucu = this.kosucu.filter((k) => k.yas < 0.8);
    if (this.mod === 'cift') {
      const lam = 400; // seyreltilmiş kuyruk akımı: olay/s (gerçekte ~10¹⁴ elektron/s)
      let n = poisson(lam * dt);
      this.olay = n;
      for (; n > 0; n--) {
        const bir = yaris(a.v, rnd(), rnd()) === 1;
        bir ? (this.n1++, this.w1++) : (this.n2++, this.w2++);
        if (this.kosucu.length < 60) this.kosucu.push({ yan: bir ? 1 : 2, yas: 0, e: phiQ(bir ? 1 : 2, a.v) + 0.03 });
      }
      if (this.w1 + this.w2 >= 160) {
        this.noktalar.push({ x: a.v * 1000, y: this.w1 / (this.w1 + this.w2) });
        if (this.noktalar.length > 160) this.noktalar.shift();
        this.w1 = this.w2 = 0;
      }
    } else {
      const fb = this.phi(a.v, a.acik);
      const hiz = gecisHizi(a.acik ? PHI0 : a.v, 2.5e5, a.sinir);
      this.hiz = hiz;
      const n = a.olaylar ?? poisson(hiz * dt);
      this.olay = n;
      this.n1 += n; this.w1 += n; this.wt += dt;
      for (let i = 0; i < Math.min(n, 40) && this.kosucu.length < 90; i++) this.kosucu.push({ yan: 1, yas: 0, e: fb + 0.03 });
      if (this.wt >= 0.6) {
        if (this.w1 > 0 && !a.grafikYok) { this.noktalar.push({ x: a.v * 1000, y: Math.log10(this.w1 / this.wt) }); if (this.noktalar.length > 160) this.noktalar.shift(); }
        this.w1 = 0; this.wt = 0;
      }
    }
  }

  /** Çizim: yerel koordinatlarda (A × 1). */
  ciz(c: CanvasRenderingContext2D, P: Bakis, a: KavsakAyar, baslik: { sol: string; sag?: string }) {
    const { A, px, R } = P;
    c.fillStyle = '#060a14'; c.fillRect(-A / 2, -0.5, A, 1);
    const f = (n: number) => `${n}px ${MONO.split('px ')[1]}`;
    const yaz = (s: string, x: number, y: number, renk = R.soluk, n = 11, al: CanvasTextAlign = 'left') => { c.fillStyle = renk; c.font = f(n); c.textAlign = al; c.textBaseline = 'middle'; mt(c, px, s, x, y); };
    const gw = A * 0.29, gh = 0.62, gy = -0.36;
    const diyagram = (x: number, phiB: number, ad: string, renk: string, yan: 1 | 2) => {
      c.strokeStyle = R.cizgi; c.lineWidth = px; c.strokeRect(x, gy, gw, gh);
      const Y = (e: number) => gy + gh - 0.03 - (e / 0.45) * (gh - 0.08), X = (u: number) => x + u * gw;
      // eksen çentikleri
      for (const e of [0, 0.1, 0.2, 0.3, 0.4]) { c.strokeStyle = 'rgba(150,170,200,.12)'; c.beginPath(); c.moveTo(x, Y(e)); c.lineTo(x + gw, Y(e)); c.stroke(); yaz(e.toFixed(2).replace('.', ','), x - 0.012, Y(e), R.soluk, 9, 'right'); }
      // iletim bandı kenarı = engel profili
      c.strokeStyle = renk; c.lineWidth = px * 2.4; c.beginPath();
      for (let i = 0; i <= 80; i++) { const u = i / 80, e = phiB * Math.exp(-(((u - 0.5) / 0.16) ** 2)); i ? c.lineTo(X(u), Y(e)) : c.moveTo(X(u), Y(e)); }
      c.stroke();
      // gaz: emitördeki elektronlar, enerjisi Boltzmann'dan
      for (const g of this.gaz) { if (g.e > 0.44) continue; const ust = g.e > phiB; c.fillStyle = ust ? R.sonuc : 'rgba(150,200,255,.55)'; c.beginPath(); c.arc(X(g.x), Y(g.e), px * (ust ? 3.2 : 2.2), 0, 7); c.fill(); }
      // geçenler
      for (const k of this.kosucu) if (k.yan === yan) { const u = 0.42 + (k.yas / 0.8) * 0.55, e = k.yas < 0.25 ? k.e : Math.max(0.03, k.e * (1 - (k.yas - 0.25) / 0.55)); c.fillStyle = R.y; c.globalAlpha = 1 - k.yas / 0.8; c.beginPath(); c.arc(X(u), Y(e), px * 3.6, 0, 7); c.fill(); c.globalAlpha = 1; }
      c.strokeStyle = R.kisit; c.setLineDash([px * 4, px * 3]); c.beginPath(); c.moveTo(x, Y(phiB)); c.lineTo(x + gw, Y(phiB)); c.stroke(); c.setLineDash([]);
      yaz(`Φb = ${phiB.toFixed(3).replace('.', ',')} eV`, x + gw - 0.01, Y(phiB) - 0.025, R.kisit, 10, 'right');
      yaz(ad, x + 0.01, gy - 0.03, renk, 11);
      yaz('emitör', x + 0.01, gy + gh + 0.03, R.soluk, 9); yaz('taban', x + gw - 0.01, gy + gh + 0.03, R.soluk, 9, 'right');
      yaz('enerji (eV)', x - 0.012, gy - 0.03, R.soluk, 9, 'right');
    };
    if (this.mod === 'cift') {
      diyagram(-A / 2 + 0.16, phiQ(1, a.v), 'Q1 (V₊ tarafı)', R.x, 1);
      diyagram(-A / 2 + 0.16 + gw + 0.08, phiQ(2, a.v), 'Q2 (V₋ tarafı)', R.z, 2);
      const x0 = -A / 2 + 0.16;
      const tot = this.n1 + this.n2;
      yaz(`Q1'e geçen: ${this.n1}`, x0, 0.34, R.x, 11); yaz(`Q2'ye geçen: ${this.n2}`, x0 + gw + 0.08, 0.34, R.z, 11);
      yaz(`kuyruk elektronu: ${tot}  ·  her olay tek elektron (seyreltilmiş)`, x0, 0.375, R.soluk, 10);
      yaz(`V₊ − V₋ = ${(a.v * 1000).toFixed(1).replace('.', ',').replace('-', '−')} mV · her iki engel: Φb = Φ0 − Vbe, Vbe ≈ 0,6 V ± Vd/2`, x0, 0.415, R.soluk, 10);
      this.grafik(c, P, -A / 2 + 0.16 + 2 * (gw + 0.08), gy, A * 0.3 - 0.05, gh, 'Q1\'e düşen pay (olaylardan)', [-100, 100], [0, 1], 'V₊ − V₋ (mV)', 'pay');
    } else {
      const fb = this.phi(a.v, a.acik);
      diyagram(-A / 2 + 0.16, fb, baslik.sol, R.x, 1);
      const x0 = -A / 2 + 0.16;
      yaz(`geçen elektron (paket): ${this.n1}`, x0, 0.335, R.y, 11);
      yaz(baslik.sag ?? '', x0, 0.375, R.soluk, 10);
      yaz(`anlık hız ≈ ${this.hiz < 10 ? this.hiz.toFixed(2).replace('.', ',') : Math.round(this.hiz)} olay/s`, x0, 0.415, R.soluk, 10);
      if (!a.acik && !a.grafikYok) this.grafik(c, P, -A / 2 + 0.16 + gw + 0.1, gy, A * 0.4, gh, 'Geçiş hızı: Vbe\'ye göre (olaylardan)', [500, 700], [-1, 5], 'Vbe (mV)', 'log');
    }
  }

  grafik(c: CanvasRenderingContext2D, P: Bakis, x: number, y: number, w: number, h: number, ad: string, xr: [number, number], yr: [number, number], xad: string, tur: 'pay' | 'log') {
    const { px, R } = P;
    const f = (n: number) => `${n}px ${MONO.split('px ')[1]}`;
    c.strokeStyle = R.cizgi; c.lineWidth = px; c.strokeRect(x, y, w, h);
    const X = (v: number) => x + ((v - xr[0]) / (xr[1] - xr[0])) * w, Y = (v: number) => y + h - ((v - yr[0]) / (yr[1] - yr[0])) * h;
    c.font = f(9); c.fillStyle = R.soluk; c.textBaseline = 'middle';
    const ys = tur === 'pay' ? [0, 0.5, 1] : [-1, 1, 3, 5];
    for (const v of ys) { c.textAlign = 'right'; mt(c, px, tur === 'pay' ? String(v).replace('.', ',') : `10^${v}`, x - 0.01, Y(v)); c.strokeStyle = 'rgba(150,170,200,.12)'; c.beginPath(); c.moveTo(x, Y(v)); c.lineTo(x + w, Y(v)); c.stroke(); }
    const xs = tur === 'pay' ? [-100, -50, 0, 50, 100] : [500, 550, 600, 650, 700];
    for (const v of xs) { c.textAlign = 'center'; mt(c, px, String(v), X(v), y + h + 0.025); }
    c.textAlign = 'left'; c.fillStyle = R.soluk; c.font = f(10); mt(c, px, ad, x, y - 0.03); c.textAlign = 'right'; mt(c, px, xad, x + w, y + h + 0.06);
    c.fillStyle = R.sonuc;
    for (const n of this.noktalar) { c.beginPath(); c.arc(X(Math.max(xr[0], Math.min(xr[1], n.x))), Y(Math.max(yr[0], Math.min(yr[1], n.y))), px * 3, 0, 7); c.fill(); }
    if (!this.noktalar.length) { c.fillStyle = R.soluk; c.font = f(10); c.textAlign = 'center'; mt(c, px, 'kaydırıcıyı gezdir: noktalar birikir', x + w / 2, y + h / 2); }
  }
}

/** 5. kat için ortak: NPN kesiti. Çerçeve 20 µm. */
export function kesitCiz(c: CanvasRenderingContext2D, P: Bakis, ad: string) {
  const { A, px, R } = P;
  c.fillStyle = '#0c0f18'; c.fillRect(-A / 2, -0.5, A, 1);
  const f = (n: number) => `${n}px ${MONO.split('px ')[1]}`;
  const yaz = (s: string, x: number, y: number, renk = R.soluk, al: CanvasTextAlign = 'left', n = 12) => { c.fillStyle = renk; c.font = f(n); c.textAlign = al; c.textBaseline = 'middle'; mt(c, px, s, x, y); };
  const x0 = -0.55, w = 1.1;
  c.fillStyle = '#243049'; c.fillRect(x0 - 0.35, 0.05, w + 0.7, 0.45); // alttaş (p)
  c.fillStyle = '#35507a'; c.fillRect(x0, -0.3, w, 0.35); // toplayıcı (n)
  c.fillStyle = '#7a5a35'; c.fillRect(x0 + 0.15, -0.3, w - 0.3, 0.2); // taban (p)
  c.fillStyle = '#4f7fbf'; c.fillRect(x0 + 0.33, -0.3, 0.4, 0.1); // emitör (n⁺)
  c.strokeStyle = R.sonuc; c.lineWidth = px * 2.2; c.setLineDash([px * 5, px * 3]); c.strokeRect(x0 + 0.33, -0.3, 0.4, 0.1); c.setLineDash([]);
  // kontaklar
  c.fillStyle = '#c9a36a'; c.fillRect(x0 + 0.38, -0.36, 0.3, 0.05); c.fillRect(x0 + 0.17, -0.34, 0.1, 0.04); c.fillRect(x0 + w - 0.12, -0.34, 0.1, 0.04);
  yaz('E', x0 + 0.53, -0.4, R.metin, 'center'); yaz('B', x0 + 0.22, -0.39, R.metin, 'center'); yaz('C', x0 + w - 0.07, -0.39, R.metin, 'center');
  yaz('emitör (n⁺)', x0 + 0.53, -0.25, '#fff', 'center', 11); yaz('taban (p), ince', x0 + 0.5, -0.145, '#fff', 'center', 11);
  yaz('toplayıcı (n)', x0 + 0.5, -0.02, '#fff', 'center', 12); yaz('alttaş (p)', x0 + 0.5, 0.25, R.soluk, 'center', 12);
  yaz(`${ad}: emitör–taban kavşağı (kesikli çerçeve) · bir sonraki kat bu çerçevenin içi`, x0 - 0.3, 0.43, R.soluk, 'left', 11);
  // elektron akışı: emitörden tabana, oradan toplayıcıya (zamanla)
  const t = P.t;
  c.fillStyle = R.y;
  for (let i = 0; i < 9; i++) { const u = (i / 9 + t * 0.35) % 1; c.beginPath(); c.arc(x0 + 0.53 + Math.sin(i * 7) * 0.12, -0.28 + u * 0.55, px * 2.6, 0, 7); c.fill(); }
  c.strokeStyle = R.cizgi; c.lineWidth = px; c.beginPath(); c.moveTo(x0 + 0.33, 0.12); c.lineTo(x0 + 0.73, 0.12); c.stroke();
  yaz('emitör ≈ 8 µm geniş', x0 + 0.53, 0.16, R.soluk, 'center', 10);
}
