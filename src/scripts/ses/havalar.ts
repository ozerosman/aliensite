// SES HAVALARI (v0.13). Hiç ses dosyası yok: her hava Web Audio ile kodla üretilir.
// Her hava kendi içinde yavaş değişen bir döngüdür; rastgelelik yüzünden aynı hava birebir tekrar etmez.
import { ambiyansKur } from './ruhlar.ts';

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

const mf = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Yankı cevabı: gürültü darbesi, zamanla hem söner hem koyulaşır (gerçek bir oda gibi). */
function yankiCevabi(ctx: BaseAudioContext, sn: number, us: number, parlak: number): AudioBuffer {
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
function beyaz(ctx: BaseAudioContext, sn: number): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * sn);
  const t = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = t.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return t;
}

/** Kahverengi gürültü: alçak frekanslar ağır, "boşluk" sesi. */
function kahverengi(ctx: BaseAudioContext, sn: number): AudioBuffer {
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

interface Kanal {
  bus: GainNode;
  /** Bir düğümü kuru ve yankılı yola verir. */
  gonder(kaynak: AudioNode, kuru: number, islak: number): void;
}

function kanalKur(ctx: BaseAudioContext, cikis: AudioNode, sn: number, us: number, parlak: number, yankiSes: number): Kanal {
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

function sonlandir(k: Kanal, kay: AudioScheduledSourceNode[], t: number, solma: number) {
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

function osc(ctx: BaseAudioContext, tip: OscillatorType, f: number, det = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = tip;
  o.frequency.value = f;
  o.detune.value = det;
  return o;
}

/** Çok yavaş salınım: param'a ekler (taban değer + genlik·sin). */
function lfo(ctx: BaseAudioContext, hz: number, genlik: number, hedef: AudioParam, bas: number, kay: AudioScheduledSourceNode[], faz = 0) {
  const o = osc(ctx, 'sine', hz);
  const g = ctx.createGain();
  g.gain.value = genlik;
  o.connect(g);
  g.connect(hedef);
  o.start(bas + faz);
  kay.push(o);
}

// ---------------------------------------------------------------------------------------------
//  1 · Derin uzay (bugünkü hava, v0.12'den aynen)
// ---------------------------------------------------------------------------------------------

export const derinUzay: Hava = {
  id: 'uzay',
  ad: 'Derin uzay',
  seviye: 1,
  kur: (ctx, cikis, bas) => ambiyansKur(ctx, cikis, 'uzay', bas),
};

// ---------------------------------------------------------------------------------------------
//  2 · Karanlık: endüstriyel uğultu, hafif uyumsuzluk, yavaş saat tıkırtısı, metalik yankılar
// ---------------------------------------------------------------------------------------------

export const karanlik: Hava = {
  id: 'karanlik',
  ad: 'Karanlık',
  seviye: 0.2744,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 5.5, 2.0, 0.45, 1.0);
    const kay: AudioScheduledSourceNode[] = [];
    const kok = 55; // A1: alttaki sinüs; asıl kalın ses bir oktav üstünden (110 Hz) başlıyor ki küçük hoparlörde de duyulsun

    // Kalın uğultu: kök, küçük ikili (hafif uyumsuz), beşli, oktav, tritonus
    const ug = ctx.createGain();
    ug.gain.value = 0;
    ug.gain.setTargetAtTime(0.12, bas, 4);
    const nefes = ctx.createGain();
    nefes.gain.value = 0.8;
    const suz = ctx.createBiquadFilter();
    suz.type = 'lowpass';
    suz.frequency.value = 420;
    suz.Q.value = 1.4;
    const katmanlar: [number, OscillatorType, number, number][] = [
      [1, 'sine', 0.3, 0],
      [2, 'sawtooth', 0.5, -7],
      [2.1189, 'sawtooth', 0.3, 6], // küçük ikili: hafif uyumsuz
      [3, 'sawtooth', 0.16, 3],
      [4, 'triangle', 0.22, -5],
      [5.6569, 'sine', 0.08, 2], // tritonus
    ];
    for (const [oran, tip, g, det] of katmanlar) {
      const o = osc(ctx, tip, kok * oran, det);
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(suz);
      o.start(bas);
      kay.push(o);
    }
    suz.connect(nefes);
    nefes.connect(ug);
    lfo(ctx, 0.031, 150, suz.frequency, bas, kay);
    lfo(ctx, 0.053, 0.22, nefes.gain, bas, kay);

    // Makine gürültüsü: alçak, bantlı kahverengi gürültü
    const gur = ctx.createBufferSource();
    gur.buffer = kahverengi(ctx, 6);
    gur.loop = true;
    const gbp = ctx.createBiquadFilter();
    gbp.type = 'bandpass';
    gbp.frequency.value = 140;
    gbp.Q.value = 3;
    const gg = ctx.createGain();
    gg.gain.value = 0.9;
    gur.connect(gbp);
    gbp.connect(gg);
    gg.connect(ug);
    gur.start(bas);
    kay.push(gur);
    k.gonder(ug, 1, 0.5);

    // Saat tıkırtısı: tik (parlak) ve tak (kalın) sırayla, çok az düzensiz
    const tikTamponu = beyaz(ctx, 0.12);
    const tik = (t: number, tak: boolean) => {
      const s = ctx.createBufferSource();
      s.buffer = tikTamponu;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = tak ? 1300 : 2300;
      bp.Q.value = 2.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(tak ? 0.07 : 0.09, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      s.connect(bp);
      bp.connect(g);
      k.gonder(g, 0.7, 1.6);
      s.start(t);
      s.stop(t + 0.09);
      const o = osc(ctx, 'sine', tak ? 118 : 165);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.06, t + 0.004);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(og);
      k.gonder(og, 0.8, 0.8);
      o.start(t);
      o.stop(t + 0.2);
    };

    // Metalik vuruş: harmonik olmayan kısmi sesler, uzun yankı
    const metal = (t: number, f0: number, ses: number) => {
      const ort = ctx.createGain();
      ort.gain.value = ses;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3800;
      ort.connect(lp);
      const oran = [1, 2.76, 5.4, 8.93, 13.34];
      const genlik = [1, 0.55, 0.32, 0.18, 0.1];
      const omur = [7, 5, 3.2, 2, 1.2];
      oran.forEach((r, i) => {
        const o = osc(ctx, 'sine', f0 * r);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(genlik[i], t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + omur[i]);
        o.connect(g);
        g.connect(ort);
        o.start(t);
        o.stop(t + omur[i] + 0.1);
      });
      k.gonder(lp, 0.5, 1.6);
    };

    // Yavaş inilti: bir yarım ses aşağı kayan kalın ses
    const inilti = (t: number) => {
      const o = osc(ctx, 'sawtooth', kok * 2);
      o.frequency.setValueAtTime(kok * 2, t);
      o.frequency.exponentialRampToValueAtTime(kok * 2 * 0.9439, t + 10);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(320, t);
      f.frequency.exponentialRampToValueAtTime(160, t + 10);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 4);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 11);
      o.connect(f);
      f.connect(g);
      k.gonder(g, 0.8, 1.0);
      o.start(t);
      o.stop(t + 11.5);
    };

    let tikT = bas + 2.5;
    let tikNo = 0;
    let sessizSon = bas + rnd(38, 60);
    let sessizBit = 0;
    let metalT = bas + rnd(6, 10);
    let inT = bas + rnd(14, 24);
    const metalNota = [52, 53, 58, 46, 55];
    return {
      planla(b, bit) {
        while (tikT < bit) {
          if (tikT >= sessizSon && tikT >= sessizBit) {
            sessizBit = tikT + rnd(7, 14); // zaman zaman tıkırtı durur: gerilim
            sessizSon = sessizBit + rnd(35, 70);
          }
          if (tikT >= b && tikT >= sessizBit) tik(tikT + rnd(-0.007, 0.007), tikNo % 2 === 1);
          tikNo++;
          tikT += 1.3;
        }
        while (metalT < bit) {
          if (metalT >= b) metal(metalT, mf(metalNota[Math.floor(Math.random() * metalNota.length)]), 0.045);
          metalT += rnd(11, 19);
        }
        while (inT < bit) {
          if (inT >= b) inilti(inT);
          inT += rnd(22, 45);
        }
      },
      isaret(t) {
        metal(t, mf(58), 0.02);
      },
      durdur(t, solma = 0.8) {
        sonlandir(k, kay, t, solma);
      },
    };
  },
};
// ---------------------------------------------------------------------------------------------
//  4 · Darbe: alttan gelen yavaş nabız, süzülen ses, ara sıra geçen dalga
// ---------------------------------------------------------------------------------------------

export const darbe: Hava = {
  id: 'darbe',
  ad: 'Darbe',
  seviye: 0.231,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 4.2, 2.0, 0.55, 0.9);
    const kay: AudioScheduledSourceNode[] = [];

    // Her darbede yatak hafifçe çekilip geri geliyor (nabızla nefes alıyor)
    const pump = ctx.createGain();
    pump.gain.value = 1;
    k.gonder(pump, 1, 0.9);

    const taban = ctx.createGain();
    taban.gain.value = 0;
    taban.gain.setTargetAtTime(0.06, bas, 3);
    for (const [f, g] of [
      [110, 0.5],
      [164.81, 0.22],
      [220, 0.1],
    ]) {
      const o = osc(ctx, 'sine', f);
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(taban);
      o.start(bas);
      kay.push(o);
    }
    taban.connect(pump);

    // Süzülen ses: iki osilatör, notadan notaya kayıyor
    const sf = ctx.createBiquadFilter();
    sf.type = 'lowpass';
    sf.frequency.value = 900;
    sf.Q.value = 0.7;
    const sg = ctx.createGain();
    sg.gain.value = 0;
    sg.gain.setTargetAtTime(0.055, bas, 3);
    const so1 = osc(ctx, 'sine', 220, -5);
    const so2 = osc(ctx, 'triangle', 220, 6);
    const g1 = ctx.createGain();
    g1.gain.value = 0.5;
    const g2 = ctx.createGain();
    g2.gain.value = 0.3;
    so1.connect(g1);
    so2.connect(g2);
    g1.connect(sf);
    g2.connect(sf);
    sf.connect(sg);
    sg.connect(pump);
    so1.start(bas);
    so2.start(bas);
    kay.push(so1, so2);
    let sFreq = 220;
    const sNota = [57, 60, 62, 64, 67, 69, 72];
    const suz = (t: number) => {
      let f = sFreq;
      while (Math.abs(f - sFreq) < 1) f = mf(sNota[Math.floor(Math.random() * sNota.length)]);
      const dur = rnd(2.5, 4.5);
      for (const o of [so1, so2]) {
        o.frequency.setValueAtTime(sFreq, t);
        o.frequency.exponentialRampToValueAtTime(f, t + dur);
      }
      sFreq = f;
    };

    const tikTamponu = beyaz(ctx, 0.08);
    const vur = (t: number, genlik: number) => {
      // Gövde: 130 Hz'den 46 Hz'e düşen sinüs; üstüne ikinci harmonik ve kısa bir tok tık
      // (küçük hoparlör 50 Hz'i çalamaz, 100-250 Hz bandı nabzı taşır)
      for (const [carp, a, tc] of [
        [1, 1, 0.15],
        [2, 0.4, 0.07],
      ]) {
        const o = osc(ctx, carp === 1 ? 'sine' : 'triangle', 130 * carp);
        o.frequency.setValueAtTime(130 * carp, t);
        o.frequency.exponentialRampToValueAtTime(46 * carp, t + 0.25);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(genlik * a, t + 0.012);
        g.gain.setTargetAtTime(0, t + 0.012, tc);
        o.connect(g);
        k.gonder(g, 1, 0.25);
        o.start(t);
        o.stop(t + 1.4);
      }
      const s = ctx.createBufferSource();
      s.buffer = tikTamponu;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 320;
      bp.Q.value = 1.2;
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(genlik * 0.5, t);
      tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      s.connect(bp);
      bp.connect(tg);
      k.gonder(tg, 1, 0.2);
      s.start(t);
      s.stop(t + 0.07);
      pump.gain.setValueAtTime(1, t);
      pump.gain.setTargetAtTime(0.5, t, 0.015);
      pump.gain.setTargetAtTime(1, t + 0.1, 0.3);
    };

    // Ara sıra geçen dalga: bantlı gürültü yavaşça yükseliyor
    const dalga = beyaz(ctx, 14);
    const sup = (t: number) => {
      const s = ctx.createBufferSource();
      s.buffer = dalga;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 4;
      bp.frequency.setValueAtTime(180, t);
      bp.frequency.exponentialRampToValueAtTime(2200, t + 12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.03, t + 5);
      g.gain.linearRampToValueAtTime(0.0001, t + 12);
      s.connect(bp);
      bp.connect(g);
      k.gonder(g, 0.4, 1.2);
      s.start(t);
      s.stop(t + 12.2);
    };

    let vurT = bas + 1;
    let suzT = bas + rnd(4, 7);
    let supT = bas + rnd(14, 24);
    return {
      planla(b, bit) {
        while (vurT < bit) {
          // Aralık yavaşça 1,67 ile 2,23 sn arasında gidip geliyor; genlik de
          const dur = 1.95 + 0.28 * Math.sin(vurT / 41);
          if (vurT >= b) vur(vurT, 0.3 + 0.12 * Math.sin(vurT / 23 + 1));
          vurT += dur;
        }
        while (suzT < bit) {
          if (suzT >= b) suz(suzT);
          suzT += rnd(7, 12);
        }
        while (supT < bit) {
          if (supT >= b) sup(supT);
          supT += rnd(24, 40);
        }
      },
      isaret(t) {
        vur(t, 0.12);
      },
      durdur(t, solma = 0.8) {
        sonlandir(k, kay, t, solma);
      },
    };
  },
};

// ---------------------------------------------------------------------------------------------
//  6 · Zaman organı (uzay filmlerinin tınısı: org, yükselen arpej, uzaktan saat tıkırtısı; özgün besteler)
// ---------------------------------------------------------------------------------------------

interface OrgAkor {
  bas: number;
  notalar: number[];
}
const ZAMAN_AKORLARI: OrgAkor[] = [
  { bas: 33, notalar: [57, 60, 64, 69] }, // La minör
  { bas: 29, notalar: [53, 57, 60, 65] }, // Fa
  { bas: 36, notalar: [55, 60, 64, 67] }, // Do
  { bas: 31, notalar: [50, 55, 59, 62] }, // Sol
];

/** Sekiz akorluk turda arpejin gücü: ilk akor yalnız org, sonra giderek yükselir */
const ARP_GUCU = [0, 0.3, 0.5, 0.7, 1, 1, 0.75, 0.4];

export const zaman: Hava = {
  id: 'zaman',
  ad: 'Zaman organı',
  seviye: 0.148,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 7.5, 1.7, 0.8, 1.15);
    const kay: AudioScheduledSourceNode[] = [];
    const AKOR_SN = 16;
    const BIRIM = [1, 2, 3, 4, 6, 8];
    const AGIRLIK = [1, 0.55, 0.3, 0.38, 0.14, 0.08];

    // Org: üst üste bindirilmiş harmonikler, yavaş şişen ve sönen; üzerinde hafif titreşim
    const orgAkoru = (t0: number, a: OrgAkor) => {
      const kat = ctx.createGain();
      kat.gain.setValueAtTime(0.0001, t0);
      kat.gain.setTargetAtTime(1, t0, 2.6);
      kat.gain.setTargetAtTime(0, t0 + AKOR_SN, 3.4);
      lfo(ctx, 5.1, 0.05, kat.gain, t0, kay);
      const suz = ctx.createBiquadFilter();
      suz.type = 'lowpass';
      suz.Q.value = 0.4;
      suz.frequency.setValueAtTime(700, t0);
      suz.frequency.exponentialRampToValueAtTime(3200, t0 + AKOR_SN);
      suz.connect(kat);
      const son = t0 + AKOR_SN + 14;
      const notalar = [a.bas, a.bas + 12, ...a.notalar];
      for (const n of notalar) {
        const f = mf(n);
        const taban = n === a.bas ? 0.06 : 0.025;
        BIRIM.forEach((b, i) => {
          if (f * b > 5200) return;
          const o = osc(ctx, 'sine', f * b, i === 0 ? rnd(-3, 3) : 0);
          const g = ctx.createGain();
          g.gain.value = taban * AGIRLIK[i] * 0.5;
          o.connect(g);
          g.connect(suz);
          o.start(t0);
          o.stop(son);
        });
      }
      k.gonder(kat, 0.7, 1.0);
    };

    // Arpej: tek tek yumuşak çalınan, yukarı doğru dönen figür
    const arpNota = (t: number, midi: number, ses: number, pan: number) => {
      const f = mf(midi);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(ses, t + 0.02);
      g.gain.setTargetAtTime(0, t + 0.02, 0.32);
      const o1 = osc(ctx, 'triangle', f);
      const o2 = osc(ctx, 'sine', f * 2);
      const g2 = ctx.createGain();
      g2.gain.value = 0.25;
      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(p);
      k.gonder(p, 0.6, 0.9);
      o1.start(t);
      o2.start(t);
      o1.stop(t + 2.2);
      o2.stop(t + 2.2);
    };

    // Uzaktan saat tıkırtısı: çok kısık, kendiliğinden belirip kaybolur
    const tik = beyaz(ctx, 0.05);
    const tikAt = (t: number, ses: number, pan: number) => {
      const s = ctx.createBufferSource();
      s.buffer = tik;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2600;
      f.Q.value = 2.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(ses, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      s.connect(f);
      f.connect(g);
      g.connect(p);
      k.gonder(p, 0.5, 0.35);
      s.start(t);
    };

    const akorlar: { t0: number; no: number; tonlar: number[] }[] = [];
    let akorT = bas;
    let akorNo = 0;
    let arpT = bas;
    let arpI = 0;
    let tikT = bas + 3;
    const arpTonlari = (a: OrgAkor) => {
      const s = new Set<number>();
      for (const n of a.notalar) for (const o of [12, 24]) if (n + o >= 64 && n + o <= 91) s.add(n + o);
      return [...s].sort((x, y) => x - y);
    };
    return {
      planla(b, bit) {
        while (akorT < bit) {
          const a = ZAMAN_AKORLARI[akorNo % ZAMAN_AKORLARI.length];
          if (akorT + AKOR_SN > b) orgAkoru(akorT, a);
          akorlar.push({ t0: akorT, no: akorNo, tonlar: arpTonlari(a) });
          akorT += AKOR_SN;
          akorNo++;
        }
        // Arpej: ilk akordan sonra (16. saniyeden) belirir, sekiz akorluk tur boyunca güçlenip son akorda geri çekilir
        while (arpT < bit) {
          const a = akorlar.find((x) => arpT >= x.t0 && arpT < x.t0 + AKOR_SN);
          if (a && ARP_GUCU[a.no % 8] > 0 && arpT >= b) {
            const guc = ARP_GUCU[a.no % 8];
            const t = a.tonlar;
            const n = t[(arpI * 2 + (arpI % 2)) % t.length];
            arpNota(arpT, n, 0.03 * guc * rnd(0.8, 1), Math.sin(arpT * 0.4) * 0.5);
          }
          arpI++;
          arpT += 0.46;
        }
        while (tikT < bit) {
          const yog = Math.sin((tikT / 95) * Math.PI * 2);
          if (yog > 0.15 && tikT >= b) tikAt(tikT, 0.05 * yog, Math.sin(tikT * 0.23) * 0.7);
          tikT += 1.0;
        }
        while (akorlar.length > 6) akorlar.shift();
      },
      isaret(t) {
        arpNota(t, 79, 0.03, 0);
      },
      durdur(t, solma = 0.8) {
        sonlandir(k, kay, t, solma);
      },
    };
  },
};

// ---------------------------------------------------------------------------------------------
//  7 · Sarkaç (loş, kuzey ışığı gibi soğuk; seyrek piyano, rüzgâr, uzaktan kapı gibi gümbürtü; özgün besteler)
// ---------------------------------------------------------------------------------------------

const SARKAC_GAMI = [62, 64, 65, 67, 69, 70, 72, 74]; // Re doğal minör (re4–re5)

export const sarkac: Hava = {
  id: 'sarkac',
  ad: 'Sarkaç',
  seviye: 0.164,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 6.2, 1.6, 0.55, 1.2);
    const kay: AudioScheduledSourceNode[] = [];

    // Alt yatak: re ve beşlisi, çok yavaş soluyor
    const yatak = ctx.createGain();
    yatak.gain.value = 0.0001;
    yatak.gain.setTargetAtTime(1, bas, 3);
    const suz = ctx.createBiquadFilter();
    suz.type = 'lowpass';
    suz.frequency.value = 420;
    suz.Q.value = 0.7;
    lfo(ctx, 0.04, 160, suz.frequency, bas, kay);
    suz.connect(yatak);
    for (const [n, ses, tip] of [
      [38, 0.07, 'sawtooth'],
      [38, 0.08, 'sine'],
      [45, 0.04, 'sawtooth'],
      [50, 0.025, 'sawtooth'],
    ] as [number, number, OscillatorType][]) {
      for (const det of [-6, 6]) {
        const o = osc(ctx, tip, mf(n), det);
        const g = ctx.createGain();
        g.gain.value = ses / 2;
        o.connect(g);
        g.connect(suz);
        o.start(bas);
        kay.push(o);
      }
    }
    k.gonder(yatak, 0.8, 0.6);

    // Rüzgâr: kahverengi gürültü, süzgeci ve gürlüğü ağır ağır dolaşıyor
    const ruz = ctx.createBufferSource();
    ruz.buffer = kahverengi(ctx, 12);
    ruz.loop = true;
    const rf = ctx.createBiquadFilter();
    rf.type = 'bandpass';
    rf.frequency.value = 520;
    rf.Q.value = 0.9;
    lfo(ctx, 0.05, 260, rf.frequency, bas, kay, 3);
    const rg = ctx.createGain();
    rg.gain.value = 0.045;
    lfo(ctx, 0.07, 0.03, rg.gain, bas, kay, 1);
    ruz.connect(rf);
    rf.connect(rg);
    k.gonder(rg, 0.6, 0.6);
    ruz.start(bas);
    kay.push(ruz);

    // Piyano notası: yumuşak, uzun sönümlü, loş
    const piyano = (t: number, midi: number, ses: number, pan: number) => {
      const f = mf(midi);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(ses, t + 0.006);
      g.gain.setTargetAtTime(0, t + 0.006, 1.3);
      const sz = ctx.createBiquadFilter();
      sz.type = 'lowpass';
      sz.frequency.setValueAtTime(3200, t);
      sz.frequency.exponentialRampToValueAtTime(700, t + 2.5);
      for (const [c, a] of [[1, 1], [2, 0.38], [3, 0.14], [4, 0.05]] as [number, number][]) {
        const o = osc(ctx, 'sine', f * c, c === 1 ? rnd(-2, 2) : 0);
        const og = ctx.createGain();
        og.gain.value = a;
        o.connect(og);
        og.connect(sz);
        o.start(t);
        o.stop(t + 7);
      }
      sz.connect(g);
      g.connect(p);
      k.gonder(p, 0.55, 1.0);
    };

    // Uzaktan kapı: önce içe çekilen bir süpürme, sonra alçak bir gümbürtü
    const kapi = (t: number) => {
      const s = ctx.createBufferSource();
      s.buffer = beyaz(ctx, 7);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 3;
      f.frequency.setValueAtTime(180, t);
      f.frequency.exponentialRampToValueAtTime(1500, t + 5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 5);
      g.gain.linearRampToValueAtTime(0, t + 5.4);
      s.connect(f);
      f.connect(g);
      k.gonder(g, 0.4, 0.9);
      s.start(t);
      s.stop(t + 7);
      const o = osc(ctx, 'sine', 62);
      o.frequency.setValueAtTime(62, t + 5.3);
      o.frequency.exponentialRampToValueAtTime(30, t + 7.6);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t + 5.3);
      og.gain.linearRampToValueAtTime(0.16, t + 5.35);
      og.gain.setTargetAtTime(0, t + 5.35, 0.9);
      o.connect(og);
      k.gonder(og, 0.9, 0.5);
      o.start(t + 5.3);
      o.stop(t + 9);
    };

    let cumleT = bas + 4;
    let kapiT = bas + rnd(24, 40);
    let son = 5; // melodinin gamdaki yeri
    return {
      planla(b, bit) {
        while (cumleT < bit) {
          // Bir tümce: üç ile beş nota, çoğunlukla aşağı doğru
          const adet = Math.floor(rnd(3, 6));
          let t = cumleT;
          for (let i = 0; i < adet; i++) {
            son = Math.max(0, Math.min(SARKAC_GAMI.length - 1, son + (Math.random() < 0.68 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1)));
            if (t >= b) piyano(t, SARKAC_GAMI[son], rnd(0.06, 0.1), rnd(-0.35, 0.35));
            t += rnd(1.25, 2.3);
          }
          if (Math.random() < 0.5 && t >= b) piyano(t - 0.2, 38 + 12, 0.07, 0);
          cumleT = t + rnd(7, 13);
          if (son < 2) son = 6;
        }
        while (kapiT < bit) {
          if (kapiT >= b) kapi(kapiT);
          kapiT += rnd(36, 60);
        }
      },
      isaret(t) {
        piyano(t, 74, 0.05, 0);
      },
      durdur(t, solma = 0.8) {
        sonlandir(k, kay, t, solma);
      },
    };
  },
};

/** Matematik Tezgâhı'nın v0.12'deki havası: D tabanlı, biraz daha hareketli "düşünme" havası. */
export const tezgah: Hava = {
  id: 'tezgah',
  ad: 'Tezgâh',
  seviye: 1,
  kur: (ctx, cikis, bas) => ambiyansKur(ctx, cikis, 'tezgah', bas),
};

/** Sitedeki bütün havalar. Hangi dünyada hangilerinin çalacağı site.config.ts'te (dunyalar[].ses). */
export const HAVALAR: Record<string, Hava> = {
  uzay: derinUzay,
  karanlik,
  darbe,
  zaman,
  sarkac,
  tezgah,
};
