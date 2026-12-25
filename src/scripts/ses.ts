// AMBİYANS SESİ (v0.12, v0.13'te havalar ve çalma listesi eklendi). Hiç ses dosyası yok: her şey
// Web Audio ile kodla üretilir.
//
// Havalar (src/scripts/ses/havalar.ts): Derin uzay, Karanlık, Darbe, Zaman organı, Sarkaç, Tezgâh;
// v0.27'de Kadim Dünya (kadim.ts: çöl rüzgârı, taş yapı, gece ateşi) ve Kuran (kuran.ts: ney, seher).
// Her dünya site.config.ts'te `ses` alanında hangi havaların hangi ağırlıkla çalacağını söyler; liste
// (src/scripts/ses/liste.ts) onları karışık sırayla uzunca çalar ve yumuşakça birinden ötekine akar.
// Ayar panelinden tek bir hava sabitlenebilir. Ses motoru modül durumunda yaşar: sayfa geçişinde
// (ClientRouter) kesilmez; yeni dünyanın listesi gelirse çalan hava listede varsa kesilmeden, yoksa
// yumuşak geçişle yeni listeye akar.
//
// Varsayılan KAPALI (Kuran dünyasında açık: site.config.ts → ses.varsayilan). Açma/kapama ve düzey Ayar panelinde; seçim tarayıcıda hatırlanır. Tarayıcılar
// ses başlatmak için dokunuş ister: kayıtlı ayar "açık" ise ilk dokunuşta/tuşta başlar.
// 9:16 kayıtta ses, hoparlörden bağımsız bir yoldan (MediaStream) kayda karışır; düzey ayarından etkilenmez.

import { RUHLAR, ambiyansKur, type Ambiyans, type Ruh } from './ses/ruhlar.ts';
import { HAVALAR } from './ses/havalar.ts';
import { listeKur, VARSAYILAN_LISTE, type Liste, type ListeAyar, type ListeOge } from './ses/liste.ts';
export { RUHLAR, ambiyansKur, HAVALAR };
export type { Ambiyans, Ruh };

/** Bir dünyanın ses ayarı (site.config.ts → dunyalar[].ses). */
export interface DunyaSes {
  havalar: { id: string; agirlik?: number; vakit?: 'gunduz' | 'gece' }[];
  /** 'acik': ziyaretçi hiç seçim yapmadıysa bu dünyada ses ilk dokunuşla başlar. */
  varsayilan?: 'acik';
  /** Her havanın çalma süresi aralığı (sn). */
  havaSn?: [number, number];
  /** Havalar arası geçiş süresi aralığı (sn). */
  gecisSn?: [number, number];
}

export const SES_ANAHTAR = 'uzayli-ses';
export const DUZEY_ANAHTAR = 'uzayli-ses-duzey';
export const HAVA_ANAHTAR = 'uzayli-ses-hava';

const oku = (a: string): string | null => {
  try {
    return localStorage.getItem(a);
  } catch {
    return null;
  }
};
const yaz = (a: string, d: string) => {
  try {
    localStorage.setItem(a, d);
  } catch {
    /* gizli sekmede hafıza kapalı olabilir */
  }
};

/** Ses açık mı? Ziyaretçinin kayıtlı seçimi; seçim yoksa dünyanın varsayılanı (yalnız Kuran'da açık). */
export const sesAcik = () => (oku(SES_ANAHTAR) ?? sayfaListesi()?.varsayilan ?? 'kapali') === 'acik';
/** Kayıtlı düzey 0–1 (varsayılan 0.4). */
export function sesDuzey(): number {
  const v = Number(oku(DUZEY_ANAHTAR));
  return oku(DUZEY_ANAHTAR) !== null && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.4;
}
/** Sayfanın dünyasının ses listesi (yoksa null: bu dünyada ses yok). Base.astro <html data-ses-liste> yazar. */
export function sayfaListesi(): DunyaSes | null {
  const ham = document.documentElement.dataset.sesListe;
  if (!ham) return null;
  try {
    const l = JSON.parse(ham) as DunyaSes;
    return l.havalar?.some((h) => HAVALAR[h.id]) ? l : null;
  } catch {
    return null;
  }
}
/** Sayfa dünyasında ses var mı? (Eski ad: v0.12'de ruhun adını verirdi; şimdi dünyanın kimliği.) */
export const sayfaRuhu = (): string | null => (sayfaListesi() ? (document.documentElement.dataset.dunya ?? 'uzay') : null);

/** Ayar panelindeki hava seçimi: 'karisik' (dünyanın listesi) ya da bir havanın kimliği. */
export function sesHavaSecimi(): string {
  const v = oku(HAVA_ANAHTAR);
  return v && HAVALAR[v] ? v : 'karisik';
}

/**
 * Bir sahne kendi havasını çaldırabilir (Mekke sokakları: konuma göre değişen ortam sesi). Ayar panelindeki hava
 * seçimini değiştirmez, kaydetmez; sahne sayfadan çıkınca sesSahneHavasi(null) ile bırakılır. Açma/kapama ve düzey yine sitenin ayarıdır.
 */
let sahneHavasi: string | null = null;
export function sesSahneHavasi(id: string | null) {
  sahneHavasi = id && HAVALAR[id] ? id : null;
  liste?.yeniListe(ogeler(), sahneHavasi ? 4 : 8, ctx?.currentTime);
}
/** Çalınacak liste: sabitlenmiş hava varsa tek hava, yoksa dünyanın karışık listesi. */
function ogeler(): ListeOge[] {
  if (sahneHavasi) return [{ id: sahneHavasi, agirlik: 1 }];
  const sec = sesHavaSecimi();
  const l = sayfaListesi();
  // Sabitlenen hava bu dünyanın listesinde yoksa (başka dünyadan kalmış) Karışık çalar; panel de öyle gösterir
  if (sec !== 'karisik' && (!l || l.havalar.some((h) => h.id === sec))) return [{ id: sec, agirlik: 1 }];
  const vakit = document.documentElement.dataset.vakit; // sahnesi güneşli dünyalarda 'gunduz' ya da 'gece'
  const uygun = (l?.havalar ?? [{ id: 'uzay' } as DunyaSes['havalar'][number]]).filter((h) => HAVALAR[h.id] && (!h.vakit || !vakit || h.vakit === vakit));
  return uygun.map((h) => ({ id: h.id, agirlik: h.agirlik ?? 1 }));
}
function listeAyari(): ListeAyar {
  const l = sayfaListesi();
  return { havaSn: l?.havaSn ?? VARSAYILAN_LISTE.havaSn, gecisSn: l?.gecisSn ?? VARSAYILAN_LISTE.gecisSn };
}
export const sesVar = () => typeof AudioContext !== 'undefined' || typeof (window as any).webkitAudioContext !== 'undefined';

// ---------------------------------------------------------------------------------------------
//  Sayfadaki çalıcı (tek örnek)
// ---------------------------------------------------------------------------------------------

let ctx: AudioContext | null = null;
let hoparlor: GainNode | null = null;
let kayitHedefi: MediaStreamAudioDestinationNode | null = null;
let liste: Liste | null = null;
let zamanlayici = 0;
let kayitKullanimi = 0;
let dinlemede = false;

/** Araç sesi çalarken ambiyansı kısma çarpanı (1 = kısma yok). Yalnız hoparlörü etkiler, kayıt yolunu değil. */
let kisma = 1;

/** Hoparlör düzeyi: açıksa kayıtlı düzey, kapalıysa 0. Kayıt yolu bundan etkilenmez. */
const hoparlorDuzeyi = () => (sesAcik() ? sesDuzey() ** 2 * 1.1 * kisma : 0);

function bagla(): boolean {
  if (ctx) return true;
  const Ctor = window.AudioContext ?? (window as any).webkitAudioContext;
  const ruh = sayfaRuhu();
  if (!Ctor || !ruh) return false;
  ctx = new Ctor() as AudioContext;
  hoparlor = ctx.createGain();
  hoparlor.gain.value = 0;
  hoparlor.connect(ctx.destination);
  kayitHedefi = ctx.createMediaStreamDestination();
  const yol = ctx.createGain();
  yol.gain.value = 1;
  yol.connect(hoparlor);
  yol.connect(kayitHedefi);
  liste = listeKur(ctx, yol, HAVALAR, ogeler(), listeAyari(), ctx.currentTime);
  zamanlayici = window.setInterval(() => {
    if (ctx && ctx.state === 'running') liste?.planla(ctx.currentTime);
  }, 1000);
  ctx.addEventListener('statechange', durumHaber);
  return true;
}

function sustur() {
  if (!ctx) return;
  window.clearInterval(zamanlayici);
  liste?.durdur(ctx.currentTime, 2);
  const c = ctx;
  setTimeout(() => c.close().catch(() => {}), 2600);
  ctx = null;
  hoparlor = null;
  kayitHedefi = null;
  liste = null;
  durumHaber();
}

/** Ses durumu değişince panel haberdar olsun (ipucu satırı, düğmeler). */
function durumHaber() {
  window.dispatchEvent(new Event('uzayli:ses-durum'));
}
/** Ses şu an gerçekten çalıyor mu (bağlam çalışıyor mu)? */
export const sesCaliyor = () => !!ctx && ctx.state === 'running';

function duzeyiUygula() {
  if (ctx && hoparlor) hoparlor.gain.setTargetAtTime(hoparlorDuzeyi(), ctx.currentTime, 0.25);
}

/**
 * Bir araç kendi sesini çalarken (ör. Fourier'de "Sesi aç") arka plandaki havayı kısar (ducking);
 * araç sesi kapanınca sesKis(1) ile yumuşakça geri gelir. İki ses üst üste binmez.
 */
export function sesKis(carpan: number) {
  kisma = Math.min(1, Math.max(0, carpan));
  duzeyiUygula();
}

/** Dokunuşla çağrılmalı: sesi başlatır (açık ayarında). */
export async function sesBaslat(): Promise<boolean> {
  if (!bagla() || !ctx) return false;
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  duzeyiUygula();
  durumHaber();
  return ctx.state === 'running';
}

/** Ayar paneli: aç/kapa. Dokunuşun içinde çağrılır. */
export async function sesAyarla(acik: boolean) {
  yaz(SES_ANAHTAR, acik ? 'acik' : 'kapali');
  if (acik) await sesBaslat();
  else if (kayitKullanimi === 0) sustur();
  else duzeyiUygula();
}

/** Ayar paneli: düzey 0–1. */
export function sesDuzeyAyarla(v: number) {
  yaz(DUZEY_ANAHTAR, String(Math.min(1, Math.max(0, v))));
  duzeyiUygula();
}

/** Kayıtlı ayar açıksa ilk dokunuşta ya da tuşta sesi başlatır (tarayıcı kuralı). */
export function sesIlkDokunus() {
  if (!sesAcik() || !sayfaRuhu() || dinlemede) return;
  dinlemede = true;
  const bas = () => {
    removeEventListener('pointerdown', bas, true);
    removeEventListener('keydown', bas, true);
    dinlemede = false;
    if (sesAcik()) void sesBaslat();
  };
  addEventListener('pointerdown', bas, true);
  addEventListener('keydown', bas, true);
}

/** Küçük adım işareti: yalnız ses açıkken çalar. */
export function sesIsareti() {
  if (!ctx || ctx.state !== 'running' || !liste || !sesAcik()) return;
  liste.isaret(ctx.currentTime + 0.02);
}

/** Ayar panelinden hava seçimi: 'karisik' ya da bir hava kimliği. Çalıyorsa 6 sn'de yumuşakça geçer. */
export function sesHavaAyarla(id: string) {
  yaz(HAVA_ANAHTAR, id !== 'karisik' && HAVALAR[id] ? id : 'karisik');
  liste?.yeniListe(ogeler(), 6, ctx?.currentTime);
}

/** Sahnede gün doğunca ya da batınca liste değişir (Kadim Dünya: gündüz rüzgâr, gece ateş). Dinleyici modülle bir kez kurulur. */
if (typeof window !== 'undefined') window.addEventListener('uzayli:vakit', () => liste?.yeniListe(ogeler(), 12, ctx?.currentTime));

/**
 * Her sayfa girişinde (ClientRouter) çağrılır. Ses motoru sayfalar arasında yaşar; burada yalnız
 * yeni dünyaya uyarız: listesi varsa çalan hava listede kalıyorsa kesilmez, kalmıyorsa yumuşakça akar;
 * dünyada ses yoksa yumuşakça kapanır; ses açık ama henüz çalmıyorsa (ilk giriş ya da yeni açılış)
 * başlatmayı dener.
 */
export function sesSayfaGirdi() {
  const var_ = !!sayfaRuhu();
  if (ctx) {
    if (!var_ || (!sesAcik() && kayitKullanimi === 0)) sustur();
    else liste?.yeniListe(ogeler(), 8, ctx.currentTime);
    return;
  }
  if (!var_ || !sesAcik()) return;
  // Kullanıcı bu belgede zaten dokunmuşsa tarayıcı sessiz başlatmaya izin verir
  if ((navigator as any).userActivation?.hasBeenActive) void sesBaslat();
  else sesIlkDokunus();
}

/**
 * 9:16 kaydı için: sesi (açık değilse hoparlöre vermeden) çalıştırıp kayıt akışını döndürür.
 * Dokunuşun içinde çağrılmalı. Bitince sesKayitBitti().
 */
export async function sesKayitAkisi(): Promise<MediaStream | null> {
  if (!bagla() || !ctx || !kayitHedefi) return null;
  kayitKullanimi++;
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  duzeyiUygula();
  return kayitHedefi.stream;
}

export function sesKayitBitti() {
  kayitKullanimi = Math.max(0, kayitKullanimi - 1);
  if (kayitKullanimi === 0 && !sesAcik()) sustur();
}
