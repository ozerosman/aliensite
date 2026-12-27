// YÜZEY YERLEŞİMİ (saf hesap): bölümleri düzlemde kümelere, kümeleri raflara dizer. Yana gidince başka konu, aşağı inince aynı konunun devamı.
export interface Ada { bolum: number; w: number; h: number }
export interface Yer { x: number; y: number }
export interface Secenek { araX: number; araY: number; /** Kümeler arası ek boşluk */ kume: number; /** Bütün düzlemin istenen en/boy oranı */ oran: number; /** Kuran: sağdan sola */ sagdanSola?: boolean }
/** Adaların merkezleri; düzlemin ortası (0,0). */
export function yerlestir(adalar: Ada[], s: Secenek): Yer[] {
  if (!adalar.length) return [];
  const bolumler = [...new Set(adalar.map((a) => a.bolum))].map((b) => adalar.map((a, i) => ({ ...a, i })).filter((a) => a.bolum === b));
  const cikti: Yer[] = adalar.map(() => ({ x: 0, y: 0 }));
  // 1) Küme içi: en çok üç satırlık sütunlar
  const kumeler = bolumler.map((k) => {
    const satir = k.length <= 3 ? k.length : Math.min(3, Math.ceil(Math.sqrt(k.length))); let x = 0, boy = 0; const yer: { i: number; x: number; y: number }[] = [];
    for (let c = 0; c * satir < k.length; c++) { const sut = k.slice(c * satir, (c + 1) * satir), en = Math.max(...sut.map((a) => a.w)); let y = 0; for (const a of sut) { yer.push({ i: a.i, x: x + en / 2, y: y + a.h / 2 }); y += a.h + s.araY; } boy = Math.max(boy, y - s.araY); x += en + s.araX; }
    return { yer, en: x - s.araX, boy };
  });
  // 2) Raflar: toplam alandan hedef genişlik
  const alan = kumeler.reduce((t, k) => t + (k.en + s.kume) * (k.boy + s.kume), 0), hedef = Math.max(Math.max(...kumeler.map((k) => k.en)), Math.sqrt(alan * s.oran));
  const raflar: { k: (typeof kumeler)[0][]; en: number; boy: number }[] = [];
  for (const k of kumeler) { const r = raflar[raflar.length - 1]; if (r && r.en + s.kume + k.en <= hedef * 1.12) { r.k.push(k); r.en += s.kume + k.en; r.boy = Math.max(r.boy, k.boy); } else raflar.push({ k: [k], en: k.en, boy: k.boy }); }
  let y = 0; const genis = Math.max(...raflar.map((r) => r.en));
  raflar.forEach((r, ri) => {
    let x = (genis - r.en) / 2;
    r.k.forEach((k, ki) => { const kay = r.k.length > 1 ? (((ki * 2 + ri) % 3) - 1) * s.araY * 0.45 : 0; for (const a of k.yer) cikti[a.i] = { x: x + a.x, y: y + a.y + (r.boy - k.boy) / 2 + kay }; x += k.en + s.kume; });
    y += r.boy + s.kume;
  });
  // 3) Ortala, gerekiyorsa aynala
  const k = kutu(adalar, cikti); for (const c of cikti) { c.x -= (k.x0 + k.x1) / 2; c.y -= (k.y0 + k.y1) / 2; if (s.sagdanSola) c.x = -c.x; }
  return cikti;
}
export function kutu(a: { w: number; h: number }[], y: Yer[]) {
  return { x0: Math.min(...y.map((p, i) => p.x - a[i].w / 2)), x1: Math.max(...y.map((p, i) => p.x + a[i].w / 2)), y0: Math.min(...y.map((p, i) => p.y - a[i].h / 2)), y1: Math.max(...y.map((p, i) => p.y + a[i].h / 2)) };
}
/** Verilen yönde en yakın ada: yöne dik sapma iki kat sayılır. Yoksa -1. */
export function komsu(y: Yer[], i: number, dx: number, dy: number): number {
  let en = Infinity, b = -1;
  y.forEach((p, j) => { if (j === i) return; const u = p.x - y[i].x, v = p.y - y[i].y, ileri = u * dx + v * dy, yan = Math.abs(u * dy) + Math.abs(v * dx); if (ileri <= 1 || yan > ileri * 1.6) return; const d = ileri + 2 * yan; if (d < en) { en = d; b = j; } });
  return b;
}
