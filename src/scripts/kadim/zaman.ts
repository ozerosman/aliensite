// ZAMAN ÇİZGİSİ HESABI (v0.18, Kadim Dünya). DOM'a dokunmaz; konum, ölçek, etiket yerleşimi ve ¹⁴C hesabı burada, testli.
//
// Yıllar "MÖ" olarak tutulur (pozitif sayı = MÖ yıl, negatif = MS). Çizgi bugünden geriye doğru okunur: sağda bugün, solda en eski.
// "Yıl önce" = MÖ yıl + bugünün yılı (yıl 0 yok sayılıyor; bu çizgi için ±1 yıl önemsiz).

/** Bugünün yılı: çizginin sağ ucu. Güncellemeyi site her yıl bir kez değiştirir; "bugün" noktası da MS bu yıl. */
export const BUGUN = 2026;

export type Olcek = 'dogrusal' | 'log';

export interface C14 {
  /** Ölçülen konvansiyonel ¹⁴C yaşı (BP: 1950'den önce). */
  bp: number;
  /** ±1σ belirsizlik (yıl). */
  sapma: number;
}

export interface ZamanNokta {
  id: string;
  /** Çizgide görünen kısa ad. */
  kisa: string;
  /** Tam ad (bilgi kutusunda). */
  ad: string;
  /** Başlangıç, MÖ yıl (MS için negatif). Tek tarihli noktada tek değer. */
  bas: number;
  /** Aralığın sonu (MÖ, bas'tan küçük ya da eşit). Verilirse çizgide çubuk olarak durur: belirsizlik ya da süre. */
  bit?: number;
  /** bilgiEtiketleri'nden biri (site.config.ts): bulgu, yorum, spekulasyon. */
  etiket: string;
  /** Tek cümle. */
  cumle: string;
  kaynak?: string;
  kaynakUrl?: string;
  /** Ölçülmüş bir radyokarbon tarihi varsa. */
  c14?: C14;
  /** true ise bilgi kutusu açmayan, sadece konum gösteren uç nokta (ör. "Bugün"). */
  sabit?: boolean;
}

export const yilOnce = (mo: number, bugun = BUGUN) => mo + bugun;

/** Bir noktanın tek sayıyla yeri: aralıksa ortası. */
export const ortaMO = (n: ZamanNokta) => (n.bit === undefined ? n.bas : (n.bas + n.bit) / 2);

/** Logaritmik ölçekte bugüne yakın bölgeyi açan kaydırma (yıl). log(1 + yıl/Y0): bugün 0'da, doğrusal başlar, uzakta sıkışır. */
export const LOG_Y0 = 150;

/** Bir yıl-önce değerinin çizgideki yeri: 0 en eski uç (sol), 1 bugün (sağ). */
export function konum(yo: number, olcek: Olcek, enFazla: number): number {
  const t = olcek === 'dogrusal' ? yo / enFazla : Math.log1p(Math.max(0, yo) / LOG_Y0) / Math.log1p(enFazla / LOG_Y0);
  return 1 - t;
}

/** Eksendeki çentikler (yıl önce). */
export function centikler(olcek: Olcek, enFazla: number): number[] {
  if (olcek === 'dogrusal') {
    const adim = enFazla > 9000 ? 2000 : 1000;
    const l: number[] = [];
    for (let y = 0; y <= enFazla; y += adim) l.push(y);
    return l;
  }
  return [0, 100, 300, 1000, 3000, 10000].filter((y) => y <= enFazla);
}

const sayiTr = new Intl.NumberFormat('tr-TR');
export const sayi = (n: number) => sayiTr.format(Math.round(n));

/** "MÖ 9745" ya da "MS 1453". Aralıksa "MÖ 9745–9314". */
export function yilYazi(mo: number): string {
  return mo > 0 ? `MÖ ${sayi(mo)}` : `MS ${sayi(-mo)}`;
}
export function aralikYazi(bas: number, bit?: number): string {
  if (bit === undefined || bit === bas) return yilYazi(bas);
  if (bas > 0 && bit > 0) return `MÖ ${sayi(bas)}–${sayi(bit)}`;
  return `${yilYazi(bas)} – ${yilYazi(bit)}`;
}

/** "11.500 yıl önce" ya da "bugün". Yüzlere yuvarlar (yaklaşık tarihler için). */
export function yilOnceYazi(yo: number): string {
  if (yo < 50) return 'bugün';
  const yuvarla = yo >= 1000 ? Math.round(yo / 50) * 50 : Math.round(yo / 10) * 10;
  return `${sayi(yuvarla)} yıl önce`;
}

// ---------------------------------------------------------------------------------------------
// Radyokarbon (¹⁴C): çizgiye fiziğin kendi katkısı
// ---------------------------------------------------------------------------------------------

/** ¹⁴C'nin gerçek yarı ömrü (yıl). */
export const YARI_OMUR = 5730;
/** Radyokarbon laboratuvarlarının konvansiyonel yaşı için kullandığı Libby ortalama ömrü (yıl): 5568 / ln 2. */
export const LIBBY_ORTALAMA_OMUR = 5568 / Math.LN2;

/** Bir örnekte, o kadar yıl sonra kalan ¹⁴C oranı (başlangıca göre), gerçek yarı ömürle. Yalnız bozunma: atmosferin değişimi yok. */
export const c14Kalan = (yil: number) => Math.pow(0.5, yil / YARI_OMUR);

/** Konvansiyonel ¹⁴C yaşı (BP) verilen bir örnekte laboratuvarın ölçtüğü oran: modern standarda göre kalan ¹⁴C. */
export const c14Olculen = (bp: number) => Math.exp(-bp / LIBBY_ORTALAMA_OMUR);

/**
 * Bir noktanın ¹⁴C okuması. Takvim yaşı 1950'ye göre (BP) yarı ömürle bozunmadan beklenen oran: `beklenen`.
 * Ölçüm varsa `olculen` ve ikisinin oranı: atmosferde o zaman ¹⁴C bugünkü standarttan ne kadar fazlaydı (kalibrasyonun nedeni).
 */
export function c14Oku(n: ZamanNokta, bugun = BUGUN) {
  const yaslar = yilOnce(ortaMO(n), bugun) - (bugun - 1950); // 1950'ye göre takvim yaşı
  if (yaslar < 300) return null;
  const beklenen = c14Kalan(yaslar);
  const olculen = n.c14 ? c14Olculen(n.c14.bp) : undefined;
  return { takvimYasi: yaslar, beklenen, olculen, atmosferFazlasi: olculen === undefined ? undefined : olculen / beklenen - 1 };
}

// ---------------------------------------------------------------------------------------------
// Etiket yerleşimi
// ---------------------------------------------------------------------------------------------

/**
 * Çizginin üstünde etiketler üst üste binmesin diye satır atar. Girdi: etiketin merkez x'i ve genişliği (piksel).
 * Çıktı: her etiket için satır numarası (0 eksene en yakın). Etiketler konteynerin içinde kalacak şekilde kaydırılır.
 * Açgözlü: soldan sağa gider, sığdığı ilk satırı alır.
 */
export function satirlariAta(kutular: { x: number; gen: number }[], toplamGen: number, bosluk = 8): number[] {
  const sira = kutular.map((_, i) => i).sort((a, b) => kutular[a].x - kutular[b].x);
  const satirSonu: number[] = [];
  const sonuc = new Array<number>(kutular.length).fill(0);
  for (const i of sira) {
    const { x, gen } = kutular[i];
    const sol = Math.min(Math.max(0, x - gen / 2), Math.max(0, toplamGen - gen));
    let r = 0;
    while (r < satirSonu.length && satirSonu[r] + bosluk > sol) r++;
    sonuc[i] = r;
    satirSonu[r] = sol + gen;
  }
  return sonuc;
}
