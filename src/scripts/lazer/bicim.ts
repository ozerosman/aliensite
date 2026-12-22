// Lazer sahnelerinin sayı yazımı (v0.16): Türkçe ondalık virgül, 6,5×10⁻²³ gibi bilimsel gösterim,
// gerçek zaman için SI önekleri. DOM yok.

const UST = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** 23 → "²³", -23 → "⁻²³" */
export function ustYaz(n: number): string {
  const s = String(Math.abs(Math.round(n)))
    .split('')
    .map((c) => UST[+c])
    .join('');
  return (n < 0 ? '⁻' : '') + s;
}

/** Anlamlı basamakla sayı, ondalık virgüllü, eksi işareti gerçek eksi: trSayi(0.1523, 2) → "0,15" */
export function trSayi(x: number, anlamli = 3): string {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? '—' : x > 0 ? '∞' : '−∞';
  if (x === 0) return '0';
  const bas = Math.floor(Math.log10(Math.abs(x))) + 1;
  const s = x.toFixed(Math.max(0, anlamli - bas));
  const t = s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
  return t.replace('.', ',').replace('-', '−');
}

/** Bilimsel: bilimsel(6.5e-23) → "6,5×10⁻²³". 0,01 ile 10000 arası düz yazılır. */
export function bilimsel(x: number, anlamli = 2): string {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? '—' : x > 0 ? '∞' : '−∞';
  if (x === 0) return '0';
  const m = Math.abs(x);
  if (m >= 0.01 && m < 1e4) return trSayi(x, anlamli);
  let us = Math.floor(Math.log10(m));
  let c = x / 10 ** us;
  if (Math.abs(+c.toPrecision(anlamli)) >= 10) {
    c /= 10;
    us += 1;
  }
  return `${trSayi(c, anlamli)}×10${ustYaz(us)}`;
}

/** TeX için: bilimselTex(6.5e-23) → "6{,}5\times 10^{-23}" */
export function bilimselTex(x: number, anlamli = 2): string {
  if (!Number.isFinite(x)) return '\\text{—}';
  if (x === 0) return '0';
  const m = Math.abs(x);
  const virgul = (s: string) => s.replace('.', '{,}').replace('-', '-');
  if (m >= 0.01 && m < 1e4) return virgul(String(+x.toPrecision(anlamli)));
  let us = Math.floor(Math.log10(m));
  let c = x / 10 ** us;
  if (Math.abs(+c.toPrecision(anlamli)) >= 10) {
    c /= 10;
    us += 1;
  }
  return `${virgul(String(+c.toPrecision(anlamli)))}\\times 10^{${us}}`;
}

const ONEK: [number, string][] = [
  [1, 's'],
  [1e-3, 'ms'],
  [1e-6, 'µs'],
  [1e-9, 'ns'],
  [1e-12, 'ps'],
  [1e-15, 'fs'],
];

/** Gerçek zaman: zamanYaz(3.2e-9) → "3,2 ns" */
export function zamanYaz(s: number, anlamli = 2): string {
  if (!Number.isFinite(s)) return '—';
  if (s === 0) return '0 s';
  const m = Math.abs(s);
  const [c, b] = ONEK.find(([k]) => m >= k * 0.9995) ?? ONEK[ONEK.length - 1];
  return `${trSayi(s / c, anlamli)} ${b}`;
}

/** Uzunluk: uzunlukYaz(0.2) → "20 cm", uzunlukYaz(80) → "80 m" */
export function uzunlukYaz(m: number, anlamli = 2): string {
  const a = Math.abs(m);
  if (a >= 1000) return `${trSayi(m / 1000, anlamli)} km`;
  if (a >= 1) return `${trSayi(m, anlamli)} m`;
  if (a >= 1e-2) return `${trSayi(m * 100, anlamli)} cm`;
  if (a >= 1e-3) return `${trSayi(m * 1e3, anlamli)} mm`;
  return `${trSayi(m * 1e6, anlamli)} µm`;
}

/** Dalga boyu: nm ya da µm. */
export const dalgaYaz = (lambda: number) => (lambda >= 1e-6 ? `${trSayi(lambda * 1e6, 4)} µm` : `${trSayi(lambda * 1e9, 4)} nm`);

/** Açı (radyan) → mrad ya da derece. */
export const aciYaz = (rad: number) => (rad < 0.05 ? `${trSayi(rad * 1e3, 2)} mrad` : `${trSayi((rad * 180) / Math.PI, 2)}°`);
