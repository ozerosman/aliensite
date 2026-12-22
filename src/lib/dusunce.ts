// GÜNLÜK DÜŞÜNCE (v0.15): soru seçimi, geçmiş, "Claude'da tartış" mesajı ve cevap dosyası.
// Burada tarayıcıya, Astro'ya ya da saate bağlı hiçbir şey yok: her fonksiyon girdisini alıp sonucu verir.
// Böylece testlerde saati sahte vererek "23:59 ile 00:01 farklı soru" gibi durumlar denenebiliyor.

export const TURLER = ['neden', 'fermi', 'gozlem', 'mantik', 'tarih', 'etik'] as const;
export type Tur = (typeof TURLER)[number];

/** Sayfada görünen tür adları. */
export const TUR_ADLARI: Record<Tur, string> = {
  neden: 'Neden böyle?',
  fermi: 'Fermi tahmini',
  gozlem: 'Gözlem',
  mantik: 'Mantık',
  tarih: 'Tarih',
  etik: 'Etik',
};

export const ZORLUK_ADLARI = ['', 'Kolay', 'Orta', 'Zor'] as const;

/** Havuzdaki bir soru (MDX dosyasından gelir; sayfaya JSON olarak gömülür). */
export interface Soru {
  /** Dosya adı: src/content/dusunce/<id>.mdx */
  id: string;
  tur: Tur;
  /** 1 kolay, 2 orta, 3 zor */
  zorluk: number;
  /** true ise "Haftanın sorusu" havuzunda; cumartesi ve pazar çıkar */
  haftalik: boolean;
  /** Düşünme yolu: cevabı vermez, nereden başlanacağını söyler */
  ipucu: string;
  /** Soru metni (MDX gövdesi, düz yazı) */
  metin: string;
  /** Sitede ilgili sayfa: yol ("tezgah/integral") ve görünen ad */
  bak?: { yol: string; ad: string };
  /** Fermi sorularında beklenen büyüklük mertebesi */
  olcek?: string;
  /** Havuz sırası. Küçük olan önce çıkar; yeni sorular büyük sıra numarasıyla sona eklenir. */
  sira: number;
}

/** Türkiye takvimine göre bir gün. haftaGunu: 0 pazar … 6 cumartesi. */
export interface Gun {
  yil: number;
  ay: number;
  gun: number;
  haftaGunu: number;
}

const ISTANBUL = 'Europe/Istanbul';

/** Verilen anın İstanbul'daki takvim günü. Gün gece yarısı (İstanbul) değişir. */
export function istanbulGunu(an: Date): Gun {
  const parcalar = new Intl.DateTimeFormat('en-CA', { timeZone: ISTANBUL, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(an);
  const al = (t: string) => Number(parcalar.find((p) => p.type === t)!.value);
  return gunYap(al('year'), al('month'), al('day'));
}

/** Yıl, ay, gün → Gun (haftanın günüyle). */
export function gunYap(yil: number, ay: number, gun: number): Gun {
  return { yil, ay, gun, haftaGunu: haftaninGunu(gunNo({ yil, ay, gun })) };
}

/** "2026-12-23" → Gun. Biçim yanlışsa anlaşılır bir hata verir. */
export function gunOku(metin: string): Gun {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(metin);
  if (!m) throw new Error(`Tarih 2026-12-23 biçiminde olmalı: "${metin}"`);
  return gunYap(Number(m[1]), Number(m[2]), Number(m[3]));
}

/** 1970-01-01'den beri geçen gün sayısı. */
export function gunNo(g: Pick<Gun, 'yil' | 'ay' | 'gun'>): number {
  return Math.round(Date.UTC(g.yil, g.ay - 1, g.gun) / 86400000);
}

/** Gün numarasından Gun'a. */
export function gunNodan(n: number): Gun {
  const d = new Date(n * 86400000);
  return gunYap(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** 1970-01-01 perşembeydi (4). 0 pazar … 6 cumartesi. */
function haftaninGunu(n: number): number {
  return (((n + 4) % 7) + 7) % 7;
}

const hafta_sonu = (hg: number) => hg === 0 || hg === 6;

/** Sıralama: önce sira, eşitse kimlik. Yeni sorular sona eklendikçe eski günlerin sorusu değişmez. */
const sirala = <T extends SecimAlani>(l: T[]) => [...l].sort((a, b) => a.sira - b.sira || a.id.localeCompare(b.id, 'tr'));

/** Soru seçiminin ihtiyaç duyduğu alanlar (ana sayfa kartı sorunun tamamını taşımaz). */
export type SecimAlani = Pick<Soru, 'id' | 'haftalik' | 'sira'>;

/** Havuzu ikiye ayırır: hafta içi ve haftanın soruları, ikisi de sabit sırada. */
export function havuzlar<T extends SecimAlani>(sorular: T[]): { haftaIci: T[]; haftalik: T[] } {
  return { haftaIci: sirala(sorular.filter((s) => !s.haftalik)), haftalik: sirala(sorular.filter((s) => s.haftalik)) };
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** [bas, gun) aralığındaki hafta içi (pazartesi–cuma) gün sayısı. */
function haftaIciSayisi(bas: number, gun: number): number {
  let n = 0;
  for (let i = bas; i < gun; i++) if (!hafta_sonu(haftaninGunu(i))) n++;
  return n;
}

/** Başlangıçtan itibaren o gün kaçıncı "hafta sonu"? Cumartesi ve pazar aynı sıra numarasını alır. */
function haftaSonuSirasi(bas: number, gun: number): number {
  const cumartesi = haftaninGunu(gun) === 0 ? gun - 1 : gun;
  const bg = haftaninGunu(bas);
  // Başlangıcın içinde bulunduğu ya da ilk gelen hafta sonunun cumartesisi
  const ilk = bg === 0 ? bas - 1 : bas + (6 - bg);
  return Math.round((cumartesi - ilk) / 7);
}

/**
 * Bir günün sorusu. Aynı gün, aynı havuz, aynı sonuç: herkes için aynı.
 * Başlangıçtan önceki günler ilk günün sorusunu alır. Havuz bitince baştan döner.
 */
export function gununSorusu<T extends SecimAlani>(sorular: T[], gun: Gun, baslangic: Gun): T {
  const { haftaIci, haftalik } = havuzlar(sorular);
  if (haftaIci.length === 0 && haftalik.length === 0) throw new Error('Soru havuzu boş: src/content/dusunce/ altına soru ekle.');
  const bas = gunNo(baslangic);
  const g = Math.max(gunNo(gun), bas);
  const haftaSonuMu = hafta_sonu(haftaninGunu(g));
  const havuz = haftaSonuMu ? (haftalik.length ? haftalik : haftaIci) : haftaIci.length ? haftaIci : haftalik;
  const sira = haftaSonuMu ? haftaSonuSirasi(bas, g) : haftaIciSayisi(bas, g);
  return havuz[mod(sira, havuz.length)];
}

export interface GecmisSatir {
  soru: Soru;
  /** Sorunun en son çıktığı gün */
  gun: Gun;
}

/**
 * Bugüne kadar çıkmış sorular, en yeni üstte; her soru bir kez (en son çıktığı günle).
 * Geleceğin soruları yok. Başlangıçtan önce boş liste döner.
 */
export function gecmis(sorular: Soru[], bugun: Gun, baslangic: Gun): GecmisSatir[] {
  const bas = gunNo(baslangic);
  const son = gunNo(bugun);
  const gorulen = new Map<string, GecmisSatir>();
  for (let n = bas; n <= son; n++) {
    const g = gunNodan(n);
    const soru = gununSorusu(sorular, g, baslangic);
    gorulen.set(soru.id, { soru, gun: g }); // sonraki gün öncekini ezer: "en son çıktığı gün"
  }
  return [...gorulen.values()].sort((a, b) => gunNo(b.gun) - gunNo(a.gun));
}

/** Gün başlığı: "Salı, 22 Aralık 2026" (haftaGunuylaMi false ise "22 Aralık 2026") */
export function gunYaz(g: Gun, haftaGunuylaMi = true): string {
  const d = new Date(Date.UTC(g.yil, g.ay - 1, g.gun));
  const tarih = d.toLocaleDateString('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  if (!haftaGunuylaMi) return tarih;
  // Türkçe biçim gün adını sona koyuyor; başa alıyoruz
  return `${d.toLocaleDateString('tr-TR', { timeZone: 'UTC', weekday: 'long' })}, ${tarih}`;
}

// ---------------------------------------------------------------------------
// Cevap saklama (tarayıcı belleği) ve indirme
// ---------------------------------------------------------------------------

/** localStorage anahtarı: soru kimliğiyle. */
export const cevapAnahtari = (soruId: string) => `uzayli-dusunce-cevap-${soruId}`;

export interface Cevap {
  metin: string;
  /** Son yazılma anı (ISO) */
  guncelleme: string;
}

/** Saklanan metni Cevap'a çevirir; bozuksa ya da boşsa null. */
export function cevapOku(ham: string | null): Cevap | null {
  if (!ham) return null;
  try {
    const v = JSON.parse(ham);
    if (v && typeof v.metin === 'string' && v.metin.trim() !== '' && typeof v.guncelleme === 'string') return { metin: v.metin, guncelleme: v.guncelleme };
  } catch {
    /* bozuk kayıt: yok say */
  }
  return null;
}

export interface IndirmeGirdisi {
  soru: Soru;
  cevap: Cevap;
}

/**
 * "Cevaplarımı indir" dosyasının metni (Markdown). Cevabı olan sorular, yazıldıkları sırayla:
 * soru, tür, yazıldığı gün (İstanbul) ve cevap.
 */
export function cevaplarMarkdown(girdiler: IndirmeGirdisi[], indirilenAn: Date): string {
  const sirali = [...girdiler].sort((a, b) => a.cevap.guncelleme.localeCompare(b.cevap.guncelleme));
  const baslik = `# Günlük Düşünce · cevaplarım\n\nİndirildiği gün: ${gunYaz(istanbulGunu(indirilenAn), false)} · ${sirali.length} cevap\n`;
  if (sirali.length === 0) return `${baslik}\nHenüz cevap yazılmamış.\n`;
  const bolumler = sirali.map(({ soru, cevap }) => {
    const gun = gunYaz(istanbulGunu(new Date(cevap.guncelleme)), false);
    return [`## ${gun} · ${TUR_ADLARI[soru.tur]}`, '', `**Soru:** ${soru.metin.trim()}`, '', '**Cevabım:**', '', cevap.metin.trim(), ''].join('\n');
  });
  return `${baslik}\n${bolumler.join('\n')}`;
}

/** İndirilen dosyanın adı: gunluk-dusunce-cevaplar-2026-12-23.md */
export function indirmeDosyaAdi(an: Date): string {
  const g = istanbulGunu(an);
  const iki = (n: number) => String(n).padStart(2, '0');
  return `gunluk-dusunce-cevaplar-${g.yil}-${iki(g.ay)}-${iki(g.gun)}.md`;
}

// ---------------------------------------------------------------------------
// Claude'da tartış
// ---------------------------------------------------------------------------

/**
 * Claude'a gidecek tek mesaj: soru, düşünme yolu ve (varsa) yazılan cevap.
 * Mesaj Claude'dan cevabı baştan vermemesini, düşünmeye yardım etmesini ister.
 */
export function tartismaMesaji(soru: Soru, cevap: string): string {
  const satirlar = [
    `Günlük Düşünce sorusu (${TUR_ADLARI[soru.tur]}):`,
    soru.metin.trim(),
    '',
    `Düşünme yolu ipucu: ${soru.ipucu.trim()}`,
    '',
  ];
  const c = cevap.trim();
  if (c) {
    satirlar.push('Benim cevabım:', c, '', 'Cevabımı tartışalım: nerede haklıyım, neyi atlıyorum, hangi varsayımım zayıf? Doğru cevabı baştan söyleme; önce düşünce zincirime bak.');
  } else {
    satirlar.push('Henüz bir cevap yazmadım. Birlikte düşünelim: cevabı baştan verme, nereden başlayabileceğimi ve neyi tahmin edebileceğimi sor.');
  }
  return satirlar.join('\n');
}

/**
 * "Claude'da tartış" düğmesinin açtığı adres: tarayıcıda yeni bir Claude sohbeti.
 * Mesaj adrese konmuyor; düğme önce mesajı panoya kopyalıyor, kullanıcı açılan sekmede yapıştırıp kendisi gönderiyor.
 * (v0.15.0'daki claude:// masaüstü bağlantısı Osman'ın bilgisayarında açılmadı; v0.15.1'de bu yola geçildi.)
 */
export const CLAUDE_YENI_SOHBET = 'https://claude.ai/new';
