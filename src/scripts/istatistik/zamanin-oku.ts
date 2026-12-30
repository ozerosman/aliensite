// ZAMANIN OKU: 1 film ileri mi geri mi · 2 tam geri sarma ve bir topu dürtme · 3 dizilişleri sayma. Gaz: gaz.ts (tam sayılı, geri sarılabilir).
import { ARK, type Adim, KOR, type Nokta, type Ortam, SEN, SOLUK, anlatimKur, kis } from '../anlatim/temel';
import { BIR, BOY, DT, EN, Gaz, bekleyis, binom } from './gaz';

const SAYI = [2, 5, 20, 80, 250], capi = (n: number) => (n <= 5 ? 0.075 : n <= 20 ? 0.06 : n <= 80 ? 0.042 : 0.027), YER = 0.5, HIZ = 1.7;

export function kur(kok: HTMLElement): boolean {
  const $ = <T extends HTMLElement = HTMLButtonElement>(s: string) => kok.querySelector<T>(s)!;
  let tohum = 1 + Math.floor(Math.random() * 1e6), birik = 0;
  /** Gerçek süreye göre adım sayısı (gölgede kalan pay sonraki kareye) */
  const kac = (dt: number, h = HIZ) => { birik += (dt * h) / DT; const k = Math.min(60, Math.floor(birik)); birik = Math.min(birik - k, 1); return k; };
  // 1
  const TF = 1750; let i1 = 0, film: { g: Gaz; geri: boolean; k: number } | null = null, soyledi: boolean | null = null; const skor = SAYI.map(() => [0, 0]);
  function yeniFilm(son = false) { const n = SAYI[i1], g = new Gaz(n, capi(n), n === 2 ? EN : n === 5 ? 0.75 : YER, tohum++), geri = Math.random() < 0.5; if (geri) { for (let i = 0; i < TF; i++) g.adim(); g.geri(); } film = { g, geri, k: 0 }; soyledi = null; if (son) while (film.k < TF / 2) { g.adim(); film.k++; } dugme(); }
  function soyle(geri: boolean) { if (!film || soyledi !== null) return; soyledi = geri; skor[i1][1]++; if (geri === film.geri) skor[i1][0]++; dugme(); }
  // 2
  const N2 = 200; let g2 = new Gaz(N2, 0.03, YER, 11), faz: 'hazir' | 'yayil' | 'geri' | 'bitti' = 'hazir', k2 = 0, don = 0, durttu = false, iz: number[] = [];
  const bas2 = () => { g2 = new Gaz(N2, 0.03, YER, 11); faz = 'hazir'; k2 = don = 0; durttu = false; iz = []; dugme(); };
  const sar = (d: boolean) => { if (faz !== 'yayil') return; durttu = d; if (d) g2.durt(7); g2.geri(); don = k2; faz = 'geri'; dugme(); };
  const TOP = 2600; const ilerlet2 = () => { g2.adim(faz === 'hazir' ? YER : EN); if (faz === 'hazir') return; k2++; if (k2 % 12 === 0) iz.push(g2.solda(YER)); if (faz === 'geri' && k2 >= 2 * don) { faz = 'bitti'; dugme(); } };
  // 3
  let n3 = 4, g3 = new Gaz(4, 0.06, EN, 5), hist = new Float64Array(5), bak = 0, hep = 0, sol3 = 0, sayac3 = 0;
  const yeni3 = (n: number) => { n3 = n; g3 = new Gaz(n, n < 12 ? 0.06 : n < 50 ? 0.04 : 0.032, EN, tohum++); hist = new Float64Array(n + 1); bak = hep = 0; sol3 = g3.solda(EN / 2); };

  const o = anlatimKur(kok, (o: Ortam): Adim[] => {
    let bx = 0, by = 0, u = 1; const kutu = (alt: number) => { u = Math.min((o.en - 90) / EN, o.boy - alt - 60); bx = o.sol + (o.en - u * EN) / 2; by = o.ust + 58; };
    const cizKutu = (g: Gaz, renk: (i: number) => string = () => SEN) => { o.x.fillStyle = 'rgba(14,24,48,.75)'; o.x.fillRect(bx, by, EN * u, BOY * u); o.cizgi([[bx, by], [bx + EN * u, by], [bx + EN * u, by + BOY * u], [bx, by + BOY * u], [bx, by]], '#b9c8e6', 2.5); const R = (g.cap / 2) * u; for (let i = 0; i < g.n; i++) o.daire(bx + (g.x[i] / BIR) * u, by + (g.y[i] / BIR) * u, R, renk(i)); };
    const orta = () => bx + (EN * u) / 2;
    return [
      { // 1 · Film
        imlec: 'ew-resize', ac(h) { yeniFilm(!h); },
        ciz(dt) {
          kutu(230); if (!film) return; if (dt && film.k < TF) for (let i = kac(dt); i > 0 && film.k < TF; i--) { film.g.adim(); film.k++; } cizKutu(film.g); const p = film.k / TF, y = by + BOY * u + 26; o.cizgi([[bx, y], [bx + EN * u, y]], '#ffffff33', 4); o.cizgi([[bx, y], [bx + EN * u * p, y]], '#ffffffcc', 4);
          const dogru = soyledi === film.geri, s = soyledi === null ? (film.k < TF ? 'Bu film düz mü oynuyor, ters mi?' : 'Film bitti. Düz müydü, ters mi?') : `${dogru ? 'Bildin.' : 'Bilemedin.'} Film ${film.geri ? 'ters' : 'düz'} oynuyordu.`; o.yaz(s, orta(), y + 44, { h: 'center', b: 22, k: 600, r: soyledi === null ? '#fff' : dogru ? '#9be3b0' : KOR });
          const a = o.rayA, b = o.rayB; o.cizgi([[a, o.rayY], [b, o.rayY]], '#ffffff44', 3); SAYI.forEach((q, i) => { const px = a + ((b - a) * i) / (SAYI.length - 1), h = i === 0 ? 'left' : i === SAYI.length - 1 ? 'right' : 'center'; o.daire(px, o.rayY, i === i1 ? 11 : 6, i === i1 ? '#fff' : '#8b96ad'); o.yaz(`${q} top`, px, o.rayY - 22, { h, b: 16, r: i === i1 ? '#fff' : SOLUK }); if (skor[i][1]) o.yaz(`${skor[i][1]} filmde ${skor[i][0]} doğru`, px, o.rayY + 34, { h, b: 14, r: ARK }); }); },
        neyi: (_x, py) => (o.rayda(py) ? 'n' : ''), surukle(_a, px) { const i = Math.round(o.rayO(px) * (SAYI.length - 1)); if (i !== i1) { i1 = i; yeniFilm(); } }, tus(d) { i1 = kis(i1 + d, 0, SAYI.length - 1); yeniFilm(); } },
      { // 2 · Geri sar
        ac(h) { bas2(); if (!h) { faz = 'yayil'; for (let i = 0; i < 1900; i++) ilerlet2(); dugme(); } },
        ciz(dt) {
          kutu(250); if (dt && faz !== 'bitti' && !(faz === 'yayil' && k2 >= TOP)) for (let i = kac(dt, faz === 'geri' ? 2.2 : HIZ); i > 0 && faz !== ('bitti' as string); i--) ilerlet2(); cizKutu(g2, (i) => (durttu && i === 7 ? KOR : SEN)); if (durttu) { const px = bx + (g2.x[7] / BIR) * u, py = by + (g2.y[7] / BIR) * u; o.daire(px, py, 15, null, KOR, 2); }
          const w = bx + YER * u; faz === 'hazir' ? o.cizgi([[w, by], [w, by + BOY * u]], '#fff', 5) : o.cizgi([[w, by], [w, by + BOY * u]], '#ffffff55', 1.5, [6, 7]);
          // Solda kalanların zamana göre eğrisi
          const gy = by + BOY * u + 62, gh = 88, son = faz === 'geri' || faz === 'bitti' ? 2 * don : Math.max(TOP, k2), X = (k: number) => bx + (k / son) * EN * u, Y = (s: number) => gy + gh * (1 - s / N2); o.yaz('ilk bölmedeki top sayısı', bx, gy - 16, { b: 15, r: SOLUK }); o.cizgi([[bx, gy], [bx, gy + gh], [bx + EN * u, gy + gh]], '#ffffff55', 1.5); o.yaz('200', bx - 10, gy + 6, { h: 'right', b: 14, r: SOLUK }); o.yaz('0', bx - 10, gy + gh + 4, { h: 'right', b: 14, r: SOLUK }); if (faz === 'yayil' || don) { const p: Nokta[] = [[X(0), Y(N2)]]; iz.forEach((s, i) => p.push([X((i + 1) * 12), Y(s)])); o.cizgi(p, SEN, 2.8); if (p.length > 1) o.daire(...p[p.length - 1], 5, '#fff'); } if (don) { o.cizgi([[X(don), gy - 8], [X(don), gy + gh]], KOR, 1.6, [5, 6]); o.yaz('geri sardın', X(don), gy + gh + 22, { h: 'center', b: 14, r: KOR }); }
          const s = g2.solda(YER); o.yaz(faz === 'bitti' ? (durttu ? `Dönemediler: ilk bölmede yalnız ${s} top var.` : s === N2 ? '200 topun 200’ü de çıktığı yere döndü.' : `${s} top döndü.`) : `ilk bölmede ${s} top`, orta(), by - 16, { h: 'center', b: 20, k: 600, r: faz === 'bitti' ? (durttu ? KOR : '#9be3b0') : '#fff' }); } },
      { // 3 · Say
        imlec: 'ew-resize', ac(h) { yeni3(n3); if (!h) for (let j = 0; j < 400; j++) { for (let i = 0; i < 40; i++) g3.adim(); say3(); } },
        ciz(dt) {
          kutu(330); if (dt) for (let i = kac(dt, n3 < 13 ? 5 : 2.5); i > 0; i--) { g3.adim(); if (++sayac3 % 90 === 0) say3(); } cizKutu(g3, (i) => (g3.x[i] < (EN / 2) * BIR ? SEN : ARK)); o.cizgi([[orta(), by], [orta(), by + BOY * u]], '#ffffff77', 1.6, [6, 7]); o.yaz(`${g3.solda(EN / 2)} solda`, bx, by - 16, { b: 18, r: SEN, k: 600 }); o.yaz(`${n3 - g3.solda(EN / 2)} sağda`, bx + EN * u, by - 16, { h: 'right', b: 18, r: ARK, k: 600 });
          const gy = by + BOY * u + 28, gh = 118, w = (EN * u) / (n3 + 1); let en = 0; for (let k = 0; k <= n3; k++) en = Math.max(en, binom(n3, k), bak ? hist[k] / bak : 0); for (let k = 0; k <= n3; k++) { const a = bx + k * w, h = (binom(n3, k) / en) * gh, c = bak ? (hist[k] / bak / en) * gh : 0; o.x.fillStyle = k === n3 ? '#ff8a45' : 'rgba(143,208,255,.75)'; o.x.fillRect(a + w * 0.12, gy + gh - c, w * 0.76, c); o.cizgi([[a + w * 0.05, gy + gh - h], [a + w * 0.95, gy + gh - h]], '#fff', 2); }
          o.cizgi([[bx, gy + gh], [bx + EN * u, gy + gh]], '#ffffff55', 1.5); o.yaz('0 solda', bx, gy + gh + 21, { b: 14, r: SOLUK }); o.yaz('hepsi solda', bx + EN * u, gy + gh + 21, { h: 'right', b: 14, r: KOR }); o.yaz('yarı yarıya', orta(), gy + gh + 21, { h: 'center', b: 14, r: SOLUK });
          o.ray(((n3 - 2) / 98) ** (1 / 1.6), `${n3} top`); o.yaz(hep ? `hepsi solda: ${bak} bakışta ${hep} kez` : bak < 8 ? 'sayıyor…' : `hepsi solda: henüz hiç. Saniyede bir baksan ortalama bekleyiş ${bekleyis(n3)}`, o.rayB, o.rayY - 24, { h: 'right', b: 18, k: 600, r: hep ? '#fff' : KOR }); },
        neyi: (_x, py) => (o.rayda(py) ? 'n' : ''), surukle(_a, px) { const n = Math.round(2 + o.rayO(px) ** 1.6 * 98); if (n !== n3) yeni3(n); }, tus(d) { yeni3(kis(n3 + d * (n3 < 12 ? 1 : 5), 2, 100)); } },
    ];
  });
  function say3() { sol3 = g3.solda(EN / 2); hist[sol3]++; bak++; if (sol3 === n3) hep++; }
  function dugme() { const h = soyledi !== null; $('[data-duz]').disabled = $('[data-ters]').disabled = h; $('[data-yeni]').hidden = !h; $('[data-kaldir]').hidden = faz !== 'hazir'; $('[data-sar]').hidden = $('[data-durt]').hidden = faz !== 'yayil'; $('[data-bas]').hidden = faz !== 'bitti'; }
  if (!o) return false; const bagla = (s: string, f: () => void) => $(s).addEventListener('click', () => { f(); o.ciz = true; });
  bagla('[data-duz]', () => soyle(false)); bagla('[data-ters]', () => soyle(true)); bagla('[data-yeni]', () => yeniFilm()); bagla('[data-kaldir]', () => { faz = 'yayil'; dugme(); }); bagla('[data-sar]', () => sar(false)); bagla('[data-durt]', () => sar(true)); bagla('[data-bas]', bas2);
  Object.assign(kok, { __do: () => ({ n: o.n + 1, i1, film: film && [film.geri, film.k], soyledi, skor, faz, k2, don, s: g2.solda(YER), n3, bak, hep }) }); return true;
}
