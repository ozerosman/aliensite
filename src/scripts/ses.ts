// AMBİYANS SESİ (v0.12). Hiç ses dosyası yok: her şey Web Audio ile kodla üretilir.
//
// Üç katman: (1) alçak, yavaş nefes alan bir "uğultu" (birkaç sinüs + kahverengi gürültü),
// (2) seyrek, uzun yankılı tek notalar (pentatonik: hangi nota gelirse gelsin uyumlu kalır),
// (3) isteğe bağlı küçük adım işareti (anlatıda adım değişince). Hangi ruh çalacağı dünyanın
// site.config.ts'teki `ses` alanından gelir (data-ses); ruhların kendisi aşağıdaki tabloda.
//
// Varsayılan KAPALI. Açma/kapama ve düzey Ayar panelinde; seçim tarayıcıda hatırlanır. Tarayıcılar
// ses başlatmak için dokunuş ister: kayıtlı ayar "açık" ise ilk dokunuşta/tuşta başlar.
// 9:16 kayıtta ses, hoparlörden bağımsız bir yoldan (MediaStream) kayda karışır; düzey ayarından etkilenmez.

export interface Ruh {
  ad: string;
  /** Uğultunun temel frekansı (Hz) ve temele göre oranları. */
  temel: number;
  oranlar: number[];
  /** Nota frekansı = temel × 4 × 2^(yarım ses / 12); pentatonik dizi. */
  notalar: number[];
  /** İki nota arası bekleme aralığı (sn). */
  aralik: [number, number];
  /** Süzgeç tepe frekansı (Hz): büyüdükçe parlak. */
  suzgec: number;
  /** Notaların gürlüğü (0–1). */
  notaSes: number;
}

export const RUHLAR: Record<string, Ruh> = {
  // Uzay: A, koyu, geniş; seyrek ve yavaş notalar
  uzay: { ad: 'Uzay', temel: 55, oranlar: [1, 1.5, 2, 3], notalar: [0, 3, 7, 10, 14], aralik: [6, 11], suzgec: 520, notaSes: 0.05 },
  // Matematik Tezgâhı: D, biraz daha parlak ve hareketli; "düşünme" havası
  tezgah: { ad: 'Matematik Tezgâhı', temel: 73.42, oranlar: [1, 1.5, 2, 3], notalar: [0, 2, 4, 7, 9], aralik: [3.5, 7.5], suzgec: 900, notaSes: 0.06 },
};

export const SES_ANAHTAR = 'uzayli-ses';
export const DUZEY_ANAHTAR = 'uzayli-ses-duzey';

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

/** Kayıtlı ayar: ses açık mı (varsayılan kapalı)? */
export const sesAcik = () => oku(SES_ANAHTAR) === 'acik';
/** Kayıtlı düzey 0–1 (varsayılan 0.4). */
export function sesDuzey(): number {
  const v = Number(oku(DUZEY_ANAHTAR));
  return oku(DUZEY_ANAHTAR) !== null && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.4;
}
/** Sayfanın dünyasının ses ruhu (yoksa null: bu dünyada ses yok). */
export const sayfaRuhu = (): string | null => {
  const r = document.documentElement.dataset.ses;
  return r && RUHLAR[r] ? r : null;
};
export const sesVar = () => typeof AudioContext !== 'undefined' || typeof (window as any).webkitAudioContext !== 'undefined';

// ---------------------------------------------------------------------------------------------
//  Üretim (BaseAudioContext ile çalışır; testlerde OfflineAudioContext'e de kurulabilir)
// ---------------------------------------------------------------------------------------------

/** Kahverengi gürültü tamponu (alçak frekanslar ağır): hafif "boşluk" sesi. */
function gurultuTamponu(ctx: BaseAudioContext, sn: number): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * sn);
  const t = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = t.getChannelData(c);
    let son = 0;
    for (let i = 0; i < n; i++) {
      son = (son + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = son * 3.5;
    }
  }
  return t;
}

/** Yankı için kendiliğinden sönen gürültü darbesi (konvolüsyon cevabı). */
function yankiCevabi(ctx: BaseAudioContext, sn = 3.2): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * sn);
  const t = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = t.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  }
  return t;
}

export interface Ambiyans {
  /** [bas, bit) aralığındaki notaları çizelgeye yazar (gerçek zamanda her saniye az sonrası için çağrılır). */
  planla(bas: number, bit: number): void;
  /** Küçük yumuşak işaret (adım değişimi). */
  isaret(t: number): void;
  /** Sürekli kaynakları durdur. */
  durdur(t: number): void;
}

/**
 * Ambiyansı kurar ve çıkışa (cikis) bağlar. Uğultu hemen başlar; notalar planla() ile gelir.
 */
export function ambiyansKur(ctx: BaseAudioContext, cikis: AudioNode, ruhId: string, baslangic = 0): Ambiyans {
  const r = RUHLAR[ruhId] ?? RUHLAR.uzay;
  const bus = ctx.createGain();
  bus.gain.value = 1;
  const suzgec = ctx.createBiquadFilter();
  suzgec.type = 'lowpass';
  suzgec.frequency.value = r.suzgec;
  suzgec.Q.value = 0.4;
  bus.connect(cikis);

  // Yankı kolu (notalar buradan geçer)
  const konv = ctx.createConvolver();
  konv.buffer = yankiCevabi(ctx);
  const yankiSes = ctx.createGain();
  yankiSes.gain.value = 0.9;
  konv.connect(yankiSes);
  yankiSes.connect(bus);

  // (1) Uğultu: her oran için iki hafif ayarsız sinüs → yavaş "çırpınma"
  const ugultu = ctx.createGain();
  ugultu.gain.value = 0;
  ugultu.gain.setTargetAtTime(0.05, baslangic, 3); // 3 sn'de yumuşakça gelir
  const kaynaklar: AudioScheduledSourceNode[] = [];
  r.oranlar.forEach((oran, i) => {
    for (const ayar of [-4, 5]) {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'triangle' : 'sine';
      o.frequency.value = r.temel * oran;
      o.detune.value = ayar;
      const g = ctx.createGain();
      g.gain.value = (i === 0 ? 0.55 : 0.4) / (1 + i * 0.5);
      o.connect(g);
      g.connect(suzgec);
      o.start(baslangic);
      kaynaklar.push(o);
    }
  });
  suzgec.connect(ugultu);
  ugultu.connect(bus);
  // Süzgecin yavaş nefesi (çok yavaş LFO)
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.045;
  const lfoDerinlik = ctx.createGain();
  lfoDerinlik.gain.value = r.suzgec * 0.35;
  lfo.connect(lfoDerinlik);
  lfoDerinlik.connect(suzgec.frequency);
  lfo.start(baslangic);
  kaynaklar.push(lfo);

  // Gürültü tabanı
  const gur = ctx.createBufferSource();
  gur.buffer = gurultuTamponu(ctx, 6);
  gur.loop = true;
  const gurSuz = ctx.createBiquadFilter();
  gurSuz.type = 'lowpass';
  gurSuz.frequency.value = 220;
  const gurSes = ctx.createGain();
  gurSes.gain.value = 0.35;
  gur.connect(gurSuz);
  gurSuz.connect(gurSes);
  gurSes.connect(ugultu);
  gur.start(baslangic);
  kaynaklar.push(gur);

  // (2) Notalar
  let sonNota = baslangic + 1.5 + Math.random() * 2;
  let sonIndeks = -1;
  const nota = (t: number, frekans: number, ses: number, uzun = 1) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = frekans;
    const o2 = ctx.createOscillator(); // yarım oktav üstü ince bir ton: çan gibi
    o2.type = 'sine';
    o2.frequency.value = frekans * 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(ses, t + 1.1 * uzun);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 6 * uzun);
    const g2 = ctx.createGain();
    g2.gain.value = 0.18;
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(konv);
    const kuru = ctx.createGain();
    kuru.gain.value = 0.25;
    g.connect(kuru);
    kuru.connect(bus);
    o.start(t);
    o2.start(t);
    o.stop(t + 6.2 * uzun);
    o2.stop(t + 6.2 * uzun);
  };

  return {
    planla(bas, bit) {
      while (sonNota < bit) {
        if (sonNota >= bas) {
          // Aynı notayı arka arkaya çalma
          let i = Math.floor(Math.random() * r.notalar.length);
          if (i === sonIndeks) i = (i + 1) % r.notalar.length;
          sonIndeks = i;
          nota(sonNota, r.temel * 4 * Math.pow(2, r.notalar[i] / 12), r.notaSes);
        }
        sonNota += r.aralik[0] + Math.random() * (r.aralik[1] - r.aralik[0]);
      }
    },
    isaret(t) {
      const f = r.temel * 8 * Math.pow(2, r.notalar[2] / 12);
      nota(t, f, r.notaSes * 0.7, 0.35);
    },
    durdur(t) {
      ugultu.gain.cancelScheduledValues(t);
      ugultu.gain.setTargetAtTime(0, t, 0.4);
      for (const k of kaynaklar) {
        try {
          k.stop(t + 2);
        } catch {
          /* zaten durmuş */
        }
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
//  Sayfadaki çalıcı (tek örnek)
// ---------------------------------------------------------------------------------------------

let ctx: AudioContext | null = null;
let hoparlor: GainNode | null = null;
let kayitHedefi: MediaStreamAudioDestinationNode | null = null;
let ambi: Ambiyans | null = null;
let zamanlayici = 0;
let kayitKullanimi = 0;
let dinlemede = false;

/** Hoparlör düzeyi: açıksa kayıtlı düzey, kapalıysa 0. Kayıt yolu bundan etkilenmez. */
const hoparlorDuzeyi = () => (sesAcik() ? sesDuzey() ** 2 * 1.1 : 0);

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
  ambi = ambiyansKur(ctx, yol, ruh, ctx.currentTime);
  zamanlayici = window.setInterval(() => {
    if (ctx && ctx.state === 'running') ambi?.planla(ctx.currentTime, ctx.currentTime + 14);
  }, 1000);
  return true;
}

function sustur() {
  if (!ctx) return;
  window.clearInterval(zamanlayici);
  ambi?.durdur(ctx.currentTime);
  const c = ctx;
  setTimeout(() => c.close().catch(() => {}), 2600);
  ctx = null;
  hoparlor = null;
  kayitHedefi = null;
  ambi = null;
}

function duzeyiUygula() {
  if (ctx && hoparlor) hoparlor.gain.setTargetAtTime(hoparlorDuzeyi(), ctx.currentTime, 0.25);
}

/** Dokunuşla çağrılmalı: sesi başlatır (açık ayarında). */
export async function sesBaslat(): Promise<boolean> {
  if (!bagla() || !ctx) return false;
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  duzeyiUygula();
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
  if (!ctx || ctx.state !== 'running' || !ambi || !sesAcik()) return;
  ambi.isaret(ctx.currentTime + 0.02);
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
