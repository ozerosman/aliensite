// Ses havalarının ortak yapı taşları: yankı, gürültü tamponları, yavaş salınım, kapanış (v0.13; v0.27'de ayrı dosyaya alındı).

export interface Ambiyans {
  /** [bas, bit) aralığındaki olayları çizelgeye yazar (gerçek zamanda her saniye bit = şimdi + 14 ile çağrılır). */
  planla(bas: number, bit: number): void;
  /** Küçük yumuşak işaret (anlatıda adım değişimi). */
  isaret(t: number): void;
  /** Havayı t anından başlayıp `solma` saniyede kapatır, sürekli kaynakları durdurur. */
  durdur(t: number, solma?: number): void;
}

export interface Hava {
  id: string;
  ad: string;
  /** Havaların algılanan gürlüğünü eşitleyen çarpan (ölçümle belirlendi). */
  seviye: number;
  /** Uğultu gibi sürekli kaynaklar `bas` anında başlar; aralıklı olaylar planla() ile gelir. */
  kur(ctx: BaseAudioContext, cikis: AudioNode, bas: number): Ambiyans;
}

// ---------------------------------------------------------------------------------------------
//  Ortak araçlar
// ---------------------------------------------------------------------------------------------

export const mf = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Yankı cevabı: gürültü darbesi, zamanla hem söner hem koyulaşır (gerçek bir oda gibi). */
export function yankiCevabi(ctx: BaseAudioContext, sn: number, us: number, parlak: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * sn);
  const t = ctx.createBuffer(2, n, sr);
  const on = Math.floor(sr * 0.015);
  for (let c = 0; c < 2; c++) {
    const d = t.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const k = Math.min(1, 0.06 + 0.9 * parlak * (1 - x) * (1 - x));
      lp += (Math.random() * 2 - 1 - lp) * k;
      d[i] = lp * Math.pow(1 - x, us) * (i < on ? i / on : 1);
    }
  }
  return t;
}

/** Kısa beyaz gürültü (tıkırtı, süpürme için). */
export function beyaz(ctx: BaseAudioContext, sn: number): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * sn);
  const t = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = t.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return t;
}

/** Kahverengi gürültü: alçak frekanslar ağır, "boşluk" sesi. */
export function kahverengi(ctx: BaseAudioContext, sn: number): AudioBuffer {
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

export interface Kanal {
  bus: GainNode;
  /** Bir düğümü kuru ve yankılı yola verir. */
  gonder(kaynak: AudioNode, kuru: number, islak: number): void;
}

export function kanalKur(ctx: BaseAudioContext, cikis: AudioNode, sn: number, us: number, parlak: number, yankiSes: number): Kanal {
  const bus = ctx.createGain();
  bus.gain.value = 1;
  bus.connect(cikis);
  const konv = ctx.createConvolver();
  konv.buffer = yankiCevabi(ctx, sn, us, parlak);
  const yg = ctx.createGain();
  yg.gain.value = yankiSes;
  konv.connect(yg);
  yg.connect(bus);
  return {
    bus,
    gonder(kaynak, kuru, islak) {
      if (kuru > 0) {
        const k = ctx.createGain();
        k.gain.value = kuru;
        kaynak.connect(k);
        k.connect(bus);
      }
      if (islak > 0) {
        const s = ctx.createGain();
        s.gain.value = islak;
        kaynak.connect(s);
        s.connect(konv);
      }
    },
  };
}

export function sonlandir(k: Kanal, kay: AudioScheduledSourceNode[], t: number, solma: number) {
  k.bus.gain.cancelScheduledValues(t);
  k.bus.gain.setTargetAtTime(0, t, solma / 4);
  for (const o of kay) {
    try {
      o.stop(t + solma + 0.5);
    } catch {
      /* zaten durmuş */
    }
  }
}

export function osc(ctx: BaseAudioContext, tip: OscillatorType, f: number, det = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = tip;
  o.frequency.value = f;
  o.detune.value = det;
  return o;
}

/** Çok yavaş salınım: param'a ekler (taban değer + genlik·sin). */
export function lfo(ctx: BaseAudioContext, hz: number, genlik: number, hedef: AudioParam, bas: number, kay: AudioScheduledSourceNode[], faz = 0) {
  const o = osc(ctx, 'sine', hz);
  const g = ctx.createGain();
  g.gain.value = genlik;
  o.connect(g);
  g.connect(hedef);
  o.start(bas + faz);
  kay.push(o);
}
