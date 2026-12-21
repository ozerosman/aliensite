// v0.12'den gelen iki ruh ve onları çalan üretici (Derin uzay ve Tezgâh havalarının temeli).
// Hiç ses dosyası yok: her şey Web Audio ile kodla üretilir; localStorage ya da DOM kullanmaz.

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

