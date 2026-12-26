// ROKET ARAÇ TANIMI (v0.47.0). Çekirdek (fizik, sensör, süzgeç, kontrol, aviyonik) hiçbir aracı bilmez; her şeyi buradaki şemadan okur.
// Yeni araç = `araclar/<ad>.tanim.ts` dosyası (varsayılan dışa aktarım AracTanimi). Dosya kendiliğinden listelenir (kayit.ts).
// Yeni kart profili = `kartlar/<ad>.kart.ts` (KartProfili): aviyonik kutularının adları, gerekirse sensör ve süre değerleri.
// Birimler: m, kg, s, N, rad. Boyuna konumlar kuyruktan (motor ucundan) burna doğru ölçülür.

export type KontrolTuru = 'gimbal' | 'kanatcik' | 'yok';
export type InisTuru = 'motorlu' | 'parasut';
export type MotorTipi = 'kisilabilir' | 'sabit' | 'egri';

export interface Senaryo {
  id: string;
  ad: string;
  aciklama: string;
  /** Başlangıçta ayak düzleminin yerden yüksekliği. */
  irtifa: number;
  /** Başlangıç düşey hız (aşağı eksi). */
  hizZ: number;
  hizX: number;
  /** Başlangıç eğimi (rad; pozitif = burun +x yönüne). */
  egim: number;
  /** Başlangıçta pad merkezine göre yatay konum. */
  konumX: number;
  ruzgarOrt: number;
  ruzgarHamle: number;
  /** Rüzgârın yönü: +1 → +x, -1 → -x. */
  ruzgarYon: 1 | -1;
  tohum: number;
}

export interface SensorAyar {
  hz: number;
  /** Örnek başına beyaz gürültü (1σ). */
  sigma: number;
  /** Sabit sapma büyüklüğü (işareti tohumdan gelir). */
  sapma: number;
  /** Ölçümün gerçek değere göre gecikmesi (s): süzgeç, dönüşüm, çıkış. */
  gecikme: number;
  /** Sensörden işlemciye kadar veri yolunda geçen süre (s). */
  yol: number;
}

export interface AracTanimi {
  id: string;
  ad: string;
  /** true ise sayfada "örnek değerler" yazar. */
  ornek: boolean;
  not?: string;
  kontrolTuru: KontrolTuru;
  inisTuru: InisTuru;
  govde: {
    boy: number;
    cap: number;
    kuruKutle: number;
    /** Kuru gövdenin kütle merkezi (kuyruktan). */
    kuruKm: number;
    /** Kuru gövdenin kendi kütle merkezine göre eylemsizlik momenti; yazılmazsa düzgün çubuk. */
    kuruI?: number;
    /** Basınç merkezi (kuyruktan). Kütle merkezinin gerisindeyse gövde rüzgâra burnunu çevirir. */
    cp: number;
    /** Sürükleme alanı Cd·A (m²): gövde ekseni boyunca ve yandan. */
    eksenCdA: number;
    yanCdA: number;
    /** Ayakların kuyruğun altına uzanışı ve yarı açıklığı. */
    bacakBoy: number;
    bacakAciklik: number;
  };
  yakit: { kutle: number; tankBas: number; tankBoy: number };
  motor: {
    tip: MotorTipi;
    itkiMaks: number;
    /** Kısılabilir motorda açıkken inilebilecek en düşük itkinin en büyüğe oranı. */
    kismaAlt: number;
    isp: number;
    /** İtkinin uygulandığı nokta (kuyruktan). */
    konum: number;
    /** Normal çalışmada itkinin birinci derece gecikmesi (s) ve ölü zaman (s). */
    tau: number;
    oluZaman: number;
    /** "Geciken motor" anahtarı açıkken. */
    gecikenTau: number;
    gecikenOluZaman: number;
    /** Tip 'egri' ise (zaman, itki) noktaları. */
    egri?: [number, number][];
  };
  gimbal?: { maks: number; hiz: number; tau: number };
  /** Kanatçıkla kararlı araçlar için; çekirdek şimdilik basınç merkezini kullanır. */
  kanatcik?: { alan: number; kol: number; clAlfa: number };
  parasut?: { cdA: number; acilmaIrtifa: number };
  sensorler: { ivme: SensorAyar; jiro: SensorAyar; baro: SensorAyar; gnss: SensorAyar & { sigmaHiz: number }; lazer: SensorAyar & { menzil: number } };
  aviyonik: {
    /** Seçilebilecek döngü periyotları (s); ilki varsayılan. */
    donguler: number[];
    /** İşlemci adımları (s). */
    islem: { oku: number; suz: number; kontrol: number; yaz: number };
    /** Motor sürücüsünün komutu işleyip çıkışa vermesi (s). */
    surucu: number;
  };
  kart: KartProfili;
  senaryolar: Senaryo[];
  inis: { maxDikey: number; maxYatay: number; maxEgim: number };
  /** Kontrolcülerin ortak iniş profili. */
  profil: { vSeyir: number; vTemas: number; aFren: number };
}

export interface KartProfili {
  id: string;
  ad: string;
  /** Aviyonik panelindeki kutuların adları. */
  bloklar: { jiro: string; ivme: string; baro: string; gnss: string; lazer: string; islemci: string; surucu: string };
  foto?: string;
  /** Kendi kartının ölçülmüş değerleri: yalnız yazılanlar örnek değerin yerine geçer. */
  sensorler?: Partial<{ [K in keyof AracTanimi['sensorler']]: Partial<AracTanimi['sensorler'][K]> }>;
  aviyonik?: Partial<AracTanimi['aviyonik']>;
}

export function kartUygula(a: AracTanimi, k: KartProfili): AracTanimi {
  const s: any = {};
  for (const ad of Object.keys(a.sensorler) as (keyof AracTanimi['sensorler'])[]) s[ad] = { ...a.sensorler[ad], ...(k.sensorler?.[ad] ?? {}) };
  return { ...a, kart: k, sensorler: s, aviyonik: { ...a.aviyonik, ...(k.aviyonik ?? {}), islem: { ...a.aviyonik.islem, ...(k.aviyonik?.islem ?? {}) } } };
}

/** Tanım dosyasının tutarlılığını denetler; sorunları metin olarak döndürür (boş liste = tamam). */
export function dogrula(a: AracTanimi): string[] {
  const h: string[] = [];
  const g = a.govde;
  if (!(g.kuruKutle > 0 && g.boy > 0 && g.cap > 0)) h.push('gövde ölçüleri pozitif olmalı');
  if (g.kuruKm <= 0 || g.kuruKm >= g.boy) h.push('kuru kütle merkezi gövdenin içinde olmalı');
  if (g.cp < 0 || g.cp > g.boy) h.push('basınç merkezi gövdenin içinde olmalı');
  if (a.yakit.kutle < 0 || a.yakit.tankBas < 0 || a.yakit.tankBas + a.yakit.tankBoy > g.boy) h.push('tank gövdenin içine sığmalı');
  if (a.kontrolTuru === 'gimbal' && !a.gimbal) h.push('kontrol türü gimbal ise gimbal alanı gerekli');
  if (a.inisTuru === 'parasut' && !a.parasut) h.push('iniş türü paraşüt ise parasut alanı gerekli');
  if (a.motor.tip === 'egri' && !(a.motor.egri && a.motor.egri.length >= 2)) h.push('eğri motorda egri noktaları gerekli');
  if (!(a.motor.itkiMaks > 0 && a.motor.isp > 0)) h.push('motor itkisi ve Isp pozitif olmalı');
  if (a.motor.kismaAlt < 0 || a.motor.kismaAlt > 1) h.push('kısma alt sınırı 0 ile 1 arasında olmalı');
  if (!a.senaryolar.length) h.push('en az bir senaryo gerekli');
  const ids = a.senaryolar.map((s) => s.id);
  if (new Set(ids).size !== ids.length) h.push('senaryo kimlikleri tek olmalı');
  if (!a.aviyonik.donguler.length) h.push('en az bir döngü periyodu gerekli');
  const p = a.aviyonik.islem;
  if (a.aviyonik.donguler.some((d) => d <= p.oku + p.suz + p.kontrol + p.yaz)) h.push('döngü periyodu işlem süresinden uzun olmalı');
  return h;
}
