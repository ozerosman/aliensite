// KÖK AĞI (v0.26.0), saf işlevler. Veri public/kuran/kokler.json (araclar/kuran/kok-isle.py). Testler: tests/kok-agi.test.ts
export type HamBicim = [ar: string, tur: string, fark: number[]];
export interface HamKok { kelime: number[]; bol: Record<string, number>; kok: [id: string, ar: string, bicim: HamBicim[]][] }
export interface Gecis { /** 0..6235 */ ayet: number; sure: number; no: number; /** ayetin içinde, 0'dan */ kelime: number; bicim: number }
export interface Bicim { ar: string; tur: string; sayi: number; /** nüzul çemberindeki ortalama yer, radyan */ aci: number }
export interface Kok { id: string; ar: string; bicimler: Bicim[]; gecisler: Gecis[]; /** sure no (1..114) → sayı */ sureler: Map<number, number> }
export interface SureB { no: number; ad: string; ayet: number; tur: 'mekki' | 'medeni'; nuzul: number }

/** Köklerde QAC'nin 'A'sı hemzedir; yazıda elif değil hemzeli elif görünmeli. */
export const kokYaz = (ar: string) => ar.replace(/ا/g, 'أ');
export function dizinKur(h: HamKok, sureler: SureB[]) {
  const sirali = [...sureler].sort((a, b) => a.no - b.no), sureBas = [0], kelBas = [0];
  for (const s of sirali) sureBas.push(sureBas[sureBas.length - 1] + s.ayet);
  for (const n of h.kelime) kelBas.push(kelBas[kelBas.length - 1] + n);
  const ara = (d: number[], x: number) => { let a = 0, b = d.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (d[m] <= x) a = m; else b = m; } return a; };
  const nuzul = new Map(sirali.map((s) => [s.no, s.nuzul]));
  const sureKelime = sirali.map((s, i) => kelBas[sureBas[i + 1]] - kelBas[sureBas[i]]);
  const aciBul = (sure: number) => ((nuzul.get(sure)! - 0.5) / 114) * 2 * Math.PI;
  return {
    sureKelime, sureBas, aciBul, toplam: kelBas[kelBas.length - 1],
    mekkePayi: sirali.reduce((t, s, i) => t + (s.tur === 'mekki' ? sureKelime[i] : 0), 0) / kelBas[kelBas.length - 1],
    ac(id: string): Kok | null {
      const k = h.kok.find((x) => x[0] === id); if (!k) return null;
      const gecisler: Gecis[] = [], sr = new Map<number, number>();
      const bicimler = k[2].map(([ar, tur, f], bi) => {
        let g = 0, x = 0, y = 0;
        for (const d of f) { g += d; const a = ara(kelBas, g), s = ara(sureBas, a) + 1; gecisler.push({ ayet: a, sure: s, no: a - sureBas[s - 1] + 1, kelime: g - kelBas[a], bicim: bi }); sr.set(s, (sr.get(s) ?? 0) + 1); x += Math.cos(aciBul(s)); y += Math.sin(aciBul(s)); }
        return { ar, tur, sayi: f.length, aci: (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI) };
      });
      gecisler.sort((a, b) => a.ayet - b.ayet || a.kelime - b.kelime);
      return { id: k[0], ar: kokYaz(k[1]), bicimler, gecisler, sureler: sr };
    },
  };
}
/** Tanzil dosyasından ayetler; surenin ilk satırındaki besmele ayrılır (1. ve 9. sure dışında). kelimeler QAC'nin kelime sırasına göre. */
export function ayetOku(metin: string) {
  const s = metin.split('\n').filter((x) => x.trim() && !x.startsWith('#'));
  return (ayet: number, no: number, sure: number, bol: Record<string, number>): string[] => {
    let p = s[ayet].split(' '); if (no === 1 && sure !== 1 && sure !== 9) p = p.slice(4);
    const b = bol[ayet]; if (b !== undefined) p = [...p.slice(0, b), `${p[b]} ${p[b + 1]}`, ...p.slice(b + 2)];
    return p;
  };
}
/** Aramada harf yerine geçen sade Latin karşılık: "klm" yazan ق ل م ve ك ل م'yi bulur. */
const LATIN: Record<string, string> = { A: 'e', b: 'b', t: 't', v: 's', j: 'c', H: 'h', x: 'h', d: 'd', '*': 'z', r: 'r', z: 'z', s: 's', $: 'ş', S: 's', D: 'd', T: 't', Z: 'z', E: 'a', g: 'g', f: 'f', q: 'k', k: 'k', l: 'l', m: 'm', n: 'n', h: 'h', w: 'v', y: 'y' };
export const latin = (id: string) => [...id].map((c) => LATIN[c] ?? c).join('-');
const sade = (x: string) => x.toLocaleLowerCase('tr').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ç/g, 'c').replace(/w/g, 'v').replace(/q/g, 'k').replace(/[aeıioöuü\s\-’'‘]/g, '');
export function kokAra(h: HamKok, yazilan: string, anlam: Record<string, string>): string[] {
  const m = yazilan.trim(); if (!m) return [];
  if (/[\u0600-\u06ff]/.test(m)) { const a = m.replace(/[^\u0621-\u064a]/g, '').replace(/[أإآء]/g, 'ا'); return h.kok.filter((k) => k[1].replace(/ /g, '').startsWith(a)).map((k) => k[0]).slice(0, 14); }
  const alt = m.toLocaleLowerCase('tr'), l = sade(m);
  const an = m.length > 2 ? Object.keys(anlam).filter((k) => anlam[k].toLocaleLowerCase('tr').includes(alt)) : [];
  return [...new Set([...an, ...(l ? h.kok.filter((k) => sade(latin(k[0])).startsWith(l)).map((k) => k[0]) : [])])].slice(0, 14);
}
