// DİRENÇ ARACI (v0.17.1): renk/SMD kodu, güç ve üç küçük devre. Biçim: components/elektronik/DirencAraci.astro.
// Sürekli hareket yok: yalnız bir değer değişince çizilir. Dinleyiciler öğelere bağlı, sayfa değişince onlarla gider.
import * as F from './direnc-fizik.ts';
import { hudYaz } from '../gorsel/hud';

const NS = 'http://www.w3.org/2000/svg';
const svg = (ad: string, oz: Record<string, string | number>, metin?: string) => {
  const e = document.createElementNS(NS, ad);
  for (const [k, v] of Object.entries(oz)) e.setAttribute(k, String(v));
  if (metin !== undefined) e.textContent = metin;
  return e;
};
/** "4,7k", "220", "1M", "4k7" → ohm */
export function degerOku(s: string): number {
  const t = s.replace(/\s|Ω|ohm/gi, '').replace(',', '.');
  const m = t.match(/^(\d*\.?\d*)([kKmMrR]?)(\d*)$/);
  if (!m || !(m[1] || m[3])) return NaN;
  const c = /k/i.test(m[2]) ? 1e3 : /m/i.test(m[2]) ? 1e6 : 1;
  if (m[3] && m[1].includes('.')) return NaN;
  return Number(m[3] ? `${m[1] || 0}.${m[3]}` : m[1]) * c;
}

export function direncAraciKur(kok: HTMLElement): void {
  const q = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  ({ kod: kodKur, guc: gucKur, devre: devreKur })[kok.dataset.mod as 'kod' | 'guc' | 'devre']();

  function kodKur() {
    let bant: 4 | 5 = 4, secili = 0;
    let kod = F.degerdenKod(4700, 4, 5)!;
    const deger = q<HTMLInputElement>('[data-deger]'), smd = q<HTMLInputElement>('[data-smd]');
    const uygun = (i: number, b: F.Bant) => (i < bant - 2 ? b.basamak !== undefined && !(i === 0 && b.basamak === 0) : i === bant - 2 ? b.us !== undefined : b.tolerans !== undefined);
    function yaz(kaynak?: HTMLInputElement, not = '') {
      const { r, tolerans } = F.koddanDeger(kod);
      const g = q<SVGGElement>('[data-bantlar]');
      const yer = bant === 4 ? [150, 228, 290, 458] : [146, 216, 266, 316, 458];
      g.replaceChildren(...kod.map((id, i) => {
        const uc = i === 0 || i === bant - 1;
        const e = svg('rect', { x: yer[i], y: uc ? 36 : 47, width: 24, height: uc ? 98 : 76, fill: F.bantBul(id).renk, class: `da-bant${i === secili ? ' secili' : ''}`, tabindex: 0, role: 'button', 'aria-label': `${i + 1}. bant: ${F.bantBul(id).ad}` }) as SVGRectElement;
        const sec = () => { secili = i; yaz(); (g.children[i] as SVGElement).focus(); };
        e.addEventListener('click', sec);
        e.addEventListener('keydown', (k) => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); sec(); } });
        return e;
      }));
      kok.querySelectorAll<HTMLButtonElement>('[data-renk]').forEach((b) => { b.disabled = !uygun(secili, F.bantBul(b.dataset.renk!)); b.setAttribute('aria-pressed', String(kod[secili] === b.dataset.renk)); });
      kok.querySelectorAll<HTMLButtonElement>('[data-bant]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.bant) === bant)));
      const kodSmd = F.smdYaz(r);
      if (kaynak !== deger) deger.value = F.ohmYaz(r).replace(/ Ω$/, '').replace(/ (.)Ω$/, '$1');
      if (kaynak !== smd) smd.value = kodSmd ?? '';
      q('[data-sonuc]').textContent = `${F.ohmYaz(r)} ±%${String(tolerans).replace('.', ',')} · gerçek değer ${F.ohmYaz(r * (1 - tolerans / 100))} ile ${F.ohmYaz(r * (1 + tolerans / 100))} arasında`;
      const seri = bant === 4 ? F.E24 : F.E96, yakin = F.enYakin(r, seri);
      q('[data-not]').textContent = not || (Math.abs(yakin / r - 1) > 1e-6 ? `Bu değer ${bant === 4 ? 'E24' : 'E96'} serisinde yok; mağazada en yakını ${F.ohmYaz(yakin)}.` : kodSmd ? `SMD'de aynı direnç: ${kodSmd}` : '');
    }
    kok.querySelectorAll<HTMLButtonElement>('[data-renk]').forEach((b) => b.addEventListener('click', () => { kod[secili] = b.dataset.renk!; yaz(); }));
    kok.querySelectorAll<HTMLButtonElement>('[data-bant]').forEach((b) => b.addEventListener('click', () => {
      const { r } = F.koddanDeger(kod), yeni = Number(b.dataset.bant) as 4 | 5;
      const k = F.degerdenKod(r, yeni, yeni === 4 ? 5 : 1);
      if (!k) return yaz(undefined, 'Bu değer o bant sayısıyla yazılamıyor.');
      bant = yeni; kod = k; secili = 0; yaz();
    }));
    const al = (r: number, kaynak: HTMLInputElement) => {
      const k = Number.isFinite(r) ? F.degerdenKod(r, bant, F.bantBul(kod[bant - 1]).tolerans!) : null;
      if (!k) { q('[data-not]').textContent = kaynak === smd ? 'Bu kodu okuyamadım. Örnek: 472, 1002, 4R7.' : 'Bu değeri okuyamadım ya da renk koduyla yazılamıyor. Örnek: 220, 4,7k, 1M.'; return; }
      kod = k;
      const v = F.koddanDeger(k).r;
      yaz(kaynak, Math.abs(v / r - 1) > 1e-6 ? `${bant} bantla tam yazılamıyor; ${F.ohmYaz(v)} olarak yuvarladım.` : '');
    };
    deger.addEventListener('input', () => al(degerOku(deger.value), deger));
    smd.addEventListener('input', () => al(F.smdKod(smd.value) ?? NaN, smd));
    yaz();
  }

  function kay(id: string, yaz: (v: number) => string): () => number {
    const g = q<HTMLInputElement>(`[data-g="${id}"]`);
    return () => { q(`[data-o="${id}"]`).textContent = yaz(Number(g.value)); return Number(g.value); };
  }

  function gucKur() {
    const r = kay('r', (v) => F.ohmYaz(+(10 ** v).toPrecision(2))), v = kay('v', (x) => `${F.ondalik(x, 1)} V`);
    const X = (t: number) => 60 + 440 * Math.min(1, Math.max(0, t / 700));
    function ciz() {
      const R = +(10 ** r()).toPrecision(2), V = v(), P = (V * V) / R, T = F.govdeSicakligi(P), kat = P / F.CEYREK.anma;
      hudYaz(kok, { i: F.birimYaz(V / R, 'A'), p: F.birimYaz(P, 'W'), t: T > 700 ? '700 °C’nin üstü' : `${Math.round(T)} °C`, vmax: `${F.ondalik(Math.sqrt(F.CEYREK.anma * R), 1)} V` });
      q('[data-dolu]').setAttribute('width', String(X(T) - 60));
      const s = X(F.CEYREK.sinir);
      q('[data-sinir]').setAttribute('x1', String(s)); q('[data-sinir]').setAttribute('x2', String(s)); q('[data-sinir-yazi]').setAttribute('x', String(s));
      // Önce kaplama kavrulur (koyulaşır); ancak ≈ 525 °C'den sonra kendi ışığıyla kızarır
      const kavruk = Math.min(1, Math.max(0, (T - 160) / 200)), kor = Math.min(1, Math.max(0, (T - F.DRAPER) / 175));
      const kar = (a: number[], b: number[], u: number) => a.map((x, i) => x + (b[i] - x) * u);
      const renk = kar(kar([217, 185, 138], [48, 34, 26], kavruk), [255, 92, 30], kor);
      const g = q<SVGPathElement>('[data-govde]');
      g.style.fill = `rgb(${renk.map(Math.round).join(',')})`;
      g.style.filter = kor > 0 ? `drop-shadow(0 0 ${Math.round(24 * kor)}px #ff5a1e)` : '';
      q('[data-sonuc]').textContent = kat <= 0.5 ? `¼ W'ın %${Math.round(kat * 100)}’i: rahat.` : kat <= 1 ? `¼ W'ın %${Math.round(kat * 100)}’i: çalışır ama sıcak; yarısını geçmemek iyi olur.` : `Anma gücünün ${F.ondalik(kat, 1)} katı: ${T < 300 ? 'kaplama kararır, değeri kayar' : T < F.DRAPER ? 'kaplama kavrulup duman çıkarır' : 'gerçekte buraya varmadan yanıp kopar'}.`;
    }
    kok.querySelectorAll('input').forEach((g) => g.addEventListener('input', ciz));
    ciz();
  }

  function devreKur() {
    let tur = 'bolucu';
    const ohm = (x: number) => F.ohmYaz(+(10 ** x).toPrecision(2));
    const v = kay('v', (x) => `${F.ondalik(x, 1)} V`), r1 = kay('r1', ohm), r2 = kay('r2', ohm), ry = kay('ry', (x) => (x > 6 ? 'bağlı değil' : ohm(x)));
    const R = (x: number) => +(10 ** x).toPrecision(2);
    function ciz() {
      const V = v(), A = R(r1()), B = R(r2()), yx = ry(), Y = tur === 'bolucu' && yx <= 6 ? R(yx) : Infinity;
      const altK = Number.isFinite(Y) ? F.paralel(B, Y) : B;
      const es = tur === 'paralel' ? F.paralel(A, B) : A + altK, I = V / es;
      const V2 = tur === 'paralel' ? V : F.bolucu(V, A, B, Y), V1 = tur === 'paralel' ? V : V - V2;
      const I1 = V1 / A, I2 = V2 / B, IY = Number.isFinite(Y) ? V2 / Y : 0;
      hudYaz(kok, { es: F.ohmYaz(es), i: F.birimYaz(I, 'A'), v1: `${F.ondalik(V1, 2)} V`, v2: `${F.ondalik(V2, 2)} V` });
      q<HTMLElement>('[data-yuk]').hidden = tur !== 'bolucu';
      kok.querySelectorAll('[data-devre]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.devre === tur)));
      // Tel kalınlığı akımla (en büyük kola göre), rengi gerilimle: kaynak gerilimi turuncu, toprak mavi-gri
      const enb = Math.max(I, 1e-12), kal = (i: number) => 1.2 + 6 * (i / enb);
      const renk = (u: number) => { const k = Math.max(0, Math.min(1, u / V)); return `rgb(${Math.round(80 + 175 * k)},${Math.round(110 + 52 * k)},${Math.round(150 - 76 * k)})`; };
      const c: SVGElement[] = [];
      const tel = (d: string, u: number, i: number) => c.push(svg('path', { d, stroke: renk(u), 'stroke-width': kal(i) }));
      const dir = (x: number, y: number, yatay: boolean, ad: string, u0: number, u1: number) => {
        const gid = `dg-${ad.length}-${x}-${y}`, g = svg('linearGradient', { id: gid, x1: 0, y1: 0, x2: yatay ? 1 : 0, y2: yatay ? 0 : 1 });
        g.append(svg('stop', { offset: 0, 'stop-color': renk(u0) }), svg('stop', { offset: 1, 'stop-color': renk(u1) }));
        c.push(g, svg('rect', { x: yatay ? x - 40 : x - 12, y: yatay ? y - 12 : y - 32, width: yatay ? 80 : 24, height: yatay ? 24 : 64, rx: 4, fill: `url(#${gid})`, stroke: '#ffffff66' }));
        c.push(svg('text', { x: yatay ? x : x + 20, y: yatay ? y - 20 : y + 5, 'text-anchor': yatay ? 'middle' : 'start' }, ad));
      };
      const kaynak = () => c.push(svg('circle', { cx: 50, cy: 130, r: 22, fill: '#0b1020', stroke: renk(V), 'stroke-width': 2 }), svg('text', { x: 50, y: 135, 'text-anchor': 'middle' }, `${F.ondalik(V, 1)} V`));
      if (tur === 'seri') {
        tel('M50 108 V40 H140', V, I); tel('M220 40 H300', V2, I); tel('M380 40 H470 V220 H50 V152', 0, I);
        dir(180, 40, true, `R₁ ${F.ohmYaz(A)}`, V, V2); dir(340, 40, true, `R₂ ${F.ohmYaz(B)}`, V2, 0);
      } else if (tur === 'paralel') {
        tel('M50 108 V40 H200', V, I); tel('M200 40 V98', V, I1); tel('M200 40 H370 V98', V, I2); tel('M200 162 V220', 0, I1); tel('M370 162 V220 H200', 0, I2); tel('M200 220 H50 V152', 0, I);
        dir(200, 130, false, `R₁ ${F.ohmYaz(A)}`, V, 0); dir(370, 130, false, `R₂ ${F.ohmYaz(B)}`, V, 0);
      } else {
        tel('M50 108 V20 H200 V38', V, I); tel('M200 102 V130', V2, I); tel('M200 130 V158', V2, I2); tel('M200 222 V245 H50 V152', 0, I);
        dir(200, 70, false, `R₁ ${F.ohmYaz(A)}`, V, V2); dir(200, 190, false, `R₂ ${F.ohmYaz(B)}`, V2, 0);
        if (IY) { tel('M200 130 H390 V158', V2, IY); tel('M390 222 V245 H200', 0, IY); dir(390, 190, false, `Yük ${F.ohmYaz(Y)}`, V2, 0); }
        else tel('M200 130 H330', V2, 0);
        c.push(svg('circle', { cx: 200, cy: 130, r: 5, fill: renk(V2) }), svg('text', { x: 300, y: 120, 'text-anchor': 'middle' }, `çıkış ${F.ondalik(V2, 2)} V`));
      }
      kaynak();
      q('[data-cizim]').replaceChildren(...c);
      q('[data-sonuc]').textContent = tur === 'seri' ? `Tek yol var: iki dirençten aynı akım geçiyor, gerilim dirençle orantılı bölünüyor. Toplam ${F.ohmYaz(es)}.`
        : tur === 'paralel' ? `İki uçta aynı gerilim, akım ikiye ayrılıyor (${F.birimYaz(I1, 'A')} ve ${F.birimYaz(I2, 'A')}). Eşdeğer, küçüğünden de küçük: ${F.ohmYaz(es)}.`
        : IY ? `Yük çıkışı ${F.ondalik(F.bolucu(V, A, B), 2)} V'tan ${F.ondalik(V2, 2)} V'a çekti. Yük R₂'den en az on kat büyükse bu düşüş küçük kalır.` : 'Çıkış boşta: V·R₂/(R₁+R₂). Bir yük bağla, çıkışın düştüğünü gör.';
    }
    kok.querySelectorAll<HTMLButtonElement>('[data-devre]').forEach((b) => b.addEventListener('click', () => { tur = b.dataset.devre!; ciz(); }));
    kok.querySelectorAll('input').forEach((g) => g.addEventListener('input', ciz));
    ciz();
  }
}
