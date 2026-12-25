// BELGESEL FON MÜZİĞİ (v0.31; v0.31.1'de Mekke ve Medine sahnesine bağlandı: ses/sehir-ses.ts).
// Ağır, geniş, sözsüz. Dönemin müziği değildir; belgesel havasında, bana ait bir kompozisyondur.
// Katmanlar: dem (sürekli zemin tonu) · ney (ana ezgi) · yavaş yaylı ped · seyrek, derin, uzak bendir · büyük salon yankısı.
// Ezgi hicaz dizisinden, koma aralıklarıyla (12 eşit perde değil); cümleler her seferinde yeniden kurulur, kısa döngü yok.
import { beyaz, kanalKur, mf, osc, rnd, sonlandir, type Ambiyans, type Hava } from './ortak.ts';

void mf;
// Hicaz (Arel-Ezgi-Uzdilek koma değerleri), karar D (≈146.83 Hz). Ney iki sekizli yukarıda çalar.
const HICAZ = [0, 5, 17, 22, 31, 39, 44, 53, 58, 70, 75];
const KARAR_D = 146.83;

/** Müziğin rengi: dizi (53 koma), karar perdesi (Hz) ve bendir aralığı (sn). Verilmezse hicaz. */
export interface BelgeselRenk {
  dizi: number[];
  karar: number;
  bendirAralik: [number, number];
}
// Rast (Arel-Ezgi-Uzdilek): 0, 9, 17, 22, 31, 40, 48, 53 …; hicazdan daha parlak, daha açık. Karar G (≈196 Hz).
export const RAST_G: BelgeselRenk = { dizi: [0, 9, 17, 22, 31, 40, 48, 53, 62, 70, 75], karar: 146.83 * 2 ** (22 / 53), bendirAralik: [14, 26] };

/** Sahne durumuna göre katman ağırlıkları (0…1). Sahneye bağlanırken her karede güncellenir, geçişler 3–4 sn'de yumuşar. */
export interface BelgeselAgirlik {
  dem: number;
  yay: number;
  ney: number;
  bendir: number;
  /** tüm müzik için üst çarpan (Kâbe yakını ve ayet kartı: 0'a iner) */
  usta: number;
}
export const SAHNE_AGIRLIK: Record<'inis' | 'sokak' | 'carsi' | 'kusbakisi' | 'gece' | 'kabe' | 'medine', BelgeselAgirlik> = {
  inis: { dem: 1, yay: 1, ney: 1, bendir: 0.5, usta: 1 },
  sokak: { dem: 0.5, yay: 0.2, ney: 0.35, bendir: 0, usta: 1 },
  carsi: { dem: 0.18, yay: 0.1, ney: 0.08, bendir: 0, usta: 0.7 },
  kusbakisi: { dem: 1, yay: 1, ney: 1, bendir: 0.7, usta: 1 },
  gece: { dem: 0.8, yay: 0, ney: 0.8, bendir: 0, usta: 1 },
  kabe: { dem: 0, yay: 0, ney: 0, bendir: 0, usta: 0 },
  medine: { dem: 0.6, yay: 0.5, ney: 0.8, bendir: 0.15, usta: 1 },
};

export interface BelgeselKatmanlari {
  hava: Ambiyans;
  /** hedef ağırlıklara 'sure' saniyede geçer */
  ayarla(a: Partial<BelgeselAgirlik>, t: number, sure?: number): void;
}

export function belgeselKur(ctx: BaseAudioContext, cikis: AudioNode, bas: number, ilk: BelgeselAgirlik = SAHNE_AGIRLIK.inis, renk?: BelgeselRenk): BelgeselKatmanlari {
  const kay: AudioScheduledSourceNode[] = [];
  const DIZI = renk?.dizi ?? HICAZ;
  const KARAR = renk?.karar ?? KARAR_D;
  const BENDIR_ARALIK = renk?.bendirAralik ?? [7, 13];
  const perde = (koma: number, sekizli = 0) => KARAR * 2 ** (koma / 53 + sekizli);
  const k = kanalKur(ctx, cikis, 7.5, 1.6, 0.22, 0.9);
  const gurultu = beyaz(ctx, 4);
  const katman = (v: number) => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };
  const usta = katman(ilk.usta);
  const demG = katman(ilk.dem);
  const yayG = katman(ilk.yay);
  const neyG = katman(ilk.ney);
  const bendirG = katman(ilk.bendir);
  for (const g of [demG, yayG, neyG, bendirG]) g.connect(usta);
  k.gonder(usta, 0.45, 0.95);

  // ——— dem: karar perdesi ve alt sekizlisi, beşli sezdirilir; çok yavaş soluk alır ———
  {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.connect(demG);
    for (const [c, a, d, tip] of [
      [0.5, 0.42, -3, 'triangle'],
      [0.5, 0.3, 4, 'sine'],
      [1, 0.2, -5, 'triangle'],
      [1, 0.14, 4, 'sine'],
      [1.5, 0.045, 0, 'sine'],
    ] as const) {
      const o = osc(ctx, tip, KARAR * c, d);
      const g = katman(a);
      o.connect(g);
      g.connect(lp);
      o.start(bas);
      kay.push(o);
      const l = osc(ctx, 'sine', rnd(0.035, 0.07));
      const lg = katman(a * 0.3);
      l.connect(lg);
      lg.connect(g.gain);
      l.start(bas);
      kay.push(l);
    }
    const l2 = osc(ctx, 'sine', 0.045);
    const lg2 = katman(110);
    l2.connect(lg2);
    lg2.connect(lp.frequency);
    l2.start(bas);
    kay.push(l2);
  }

  // ——— yaylı ped: üç-dört sesli, testere + süzgeç, çok yavaş el değiştirir ———
  const yayNota = (t: number, sure: number, f: number, a: number) => {
    const gain = katman(0);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    lp.Q.value = 0.5;
    lp.connect(gain);
    gain.connect(yayG);
    for (const d of [-9, 0, 8]) {
      const o = osc(ctx, 'sawtooth', f, d);
      o.connect(lp);
      o.start(t);
      o.stop(t + sure + 2);
      const v = osc(ctx, 'sine', rnd(4.6, 5.4));
      const vg = katman(f * 0.0012);
      v.connect(vg);
      vg.connect(o.frequency);
      v.start(t);
      v.stop(t + sure + 2);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(a, t + sure * 0.45);
    gain.gain.linearRampToValueAtTime(a * 0.8, t + sure * 0.75);
    gain.gain.linearRampToValueAtTime(0.0001, t + sure + 1.5);
  };

  // ——— ney: tek solukta cümle; perdeler arasında kayarak; nefes ve üfleme başlangıcı ayrı katman ———
  const neyNota = (t: number, bitis: number, f: number, oncekiF: number | null, a: number) => {
    const sure = bitis - t;
    const o1 = osc(ctx, 'sine', f);
    const o2 = osc(ctx, 'sine', f * 2);
    const o3 = osc(ctx, 'sine', f * 3);
    const g1 = katman(1);
    const g2 = katman(0.2);
    const g3 = katman(0.05);
    const zarf = katman(0);
    o1.connect(g1);
    o2.connect(g2);
    o3.connect(g3);
    g1.connect(zarf);
    g2.connect(zarf);
    g3.connect(zarf);
    // kayış: önceki perdeden gelir (legato) ya da yeni solukta doğrudan başlar
    for (const o of [o1, o2, o3]) {
      const m = o === o1 ? 1 : o === o2 ? 2 : 3;
      if (oncekiF) {
        o.frequency.setValueAtTime(oncekiF * m, t);
        o.frequency.exponentialRampToValueAtTime(f * m, t + Math.min(0.22, sure * 0.3));
      } else o.frequency.setValueAtTime(f * m, t);
    }
    // ince titreşim: ilk yarım saniye yok, sonra yavaşça gelir (cent mertebesi)
    const vib = osc(ctx, 'sine', rnd(4.6, 5.6));
    const vg = katman(0);
    vg.gain.setValueAtTime(0, t);
    vg.gain.setValueAtTime(0, t + 0.5);
    vg.gain.linearRampToValueAtTime(f * 0.0042, t + Math.min(1.8, sure * 0.8));
    vib.connect(vg);
    vg.connect(o1.frequency);
    const vg2 = katman(0);
    vg2.gain.setValueAtTime(0, t + 0.5);
    vg2.gain.linearRampToValueAtTime(f * 0.0084, t + Math.min(1.8, sure * 0.8));
    vib.connect(vg2);
    vg2.connect(o2.frequency);
    // zarf: nefesle yükselir, ortada hafif kabarır, bırakırken solar
    zarf.gain.setValueAtTime(0.0001, t);
    zarf.gain.linearRampToValueAtTime(a * 0.8, t + 0.14);
    zarf.gain.linearRampToValueAtTime(a, t + Math.min(0.9, sure * 0.5));
    zarf.gain.setValueAtTime(a * 0.95, Math.max(t + 0.3, bitis - 0.25));
    zarf.gain.linearRampToValueAtTime(0.0001, bitis + 0.18);
    // gövde: ney tonu biraz boğuk, üst armonikler yumuşak
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = f * 5.2;
    lp.Q.value = 0.3;
    zarf.connect(lp);
    lp.connect(neyG);
    // nefes: perdeyle birlikte kayan dar bant gürültü + üstünde geniş hava
    const sn = ctx.createBufferSource();
    sn.buffer = gurultu;
    const b1 = ctx.createBiquadFilter();
    b1.type = 'bandpass';
    b1.frequency.setValueAtTime(oncekiF ? oncekiF * 2 : f * 2, t);
    b1.frequency.exponentialRampToValueAtTime(f * 2, t + 0.25);
    b1.Q.value = 3.2;
    const ng = katman(0);
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(a * 0.34, t + 0.1);
    ng.gain.linearRampToValueAtTime(a * 0.2, t + sure * 0.6);
    ng.gain.linearRampToValueAtTime(0.0001, bitis + 0.15);
    const b2 = ctx.createBiquadFilter();
    b2.type = 'bandpass';
    b2.frequency.value = 3800;
    b2.Q.value = 0.7;
    const ng2 = katman(0);
    ng2.gain.setValueAtTime(0.0001, t);
    ng2.gain.linearRampToValueAtTime(a * 0.06, t + 0.1);
    ng2.gain.linearRampToValueAtTime(0.0001, bitis + 0.1);
    sn.connect(b1);
    b1.connect(ng);
    ng.connect(neyG);
    sn.connect(b2);
    b2.connect(ng2);
    ng2.connect(neyG);
    // üfleme başlangıcı: kısa, tiz, "tşh"; yalnız yeni solukta belirgin
    if (!oncekiF) {
      const on = ctx.createBufferSource();
      on.buffer = gurultu;
      const bo = ctx.createBiquadFilter();
      bo.type = 'bandpass';
      bo.frequency.value = f * 3.2;
      bo.Q.value = 2.2;
      const og = katman(0);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime(a * 0.55, t + 0.015);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      on.connect(bo);
      bo.connect(og);
      og.connect(neyG);
      on.start(t, Math.random() * 3);
      on.stop(t + 0.2);
    }
    sn.start(t, Math.random() * 3);
    sn.stop(bitis + 0.3);
    for (const o of [o1, o2, o3, vib]) {
      o.start(t);
      o.stop(bitis + 0.3);
    }
  };

  // Bir cümle: motiflerden kurulur, her seferinde farklı sıra ve süre. Dönüş: bitiş anı.
  // Motifler (hicaz dizisinde derece, süre çarpanı): iniş, güçlüye yükseliş, karara dönüş.
  const MOTIFLER: [number, number][][] = [
    [[7, 2.6], [6, 1.0], [4, 1.5], [3, 2.8]],
    [[4, 1.8], [5, 0.7], [6, 1.2], [7, 3.2]],
    [[3, 1.4], [4, 2.2], [3, 0.8], [2, 1.0], [1, 1.2], [0, 3.8]],
    [[7, 1.2], [8, 2.4], [7, 0.8], [6, 1.6], [4, 3.4]],
    [[4, 2.6], [3, 1.1], [2, 1.4], [1, 0.9], [0, 4.2]],
  ];
  let sonMotif = -1;
  const cumle = (t: number, a: number): number => {
    let m = Math.floor(Math.random() * MOTIFLER.length);
    if (m === sonMotif) m = (m + 1) % MOTIFLER.length;
    sonMotif = m;
    const notalar = MOTIFLER[m].map(([d, u]) => [d, u * rnd(0.85, 1.25)] as [number, number]);
    if (Math.random() < 0.4) notalar.unshift([Math.min(10, notalar[0][0] + 1), rnd(0.6, 1.0)]);
    let ti = t;
    let onceki: number | null = null;
    for (const [d, u] of notalar) {
      const f = perde(DIZI[d], 1);
      // nota arasında bazen kısa soluk boşluğu (kayış yok), çoğu zaman legato
      const legato = onceki !== null && Math.random() < 0.8;
      neyNota(ti, ti + u, f, legato ? onceki : null, a * rnd(0.85, 1));
      onceki = f;
      ti += u - (legato ? 0.05 : 0);
      if (!legato && onceki) onceki = null;
    }
    return ti;
  };

  // ——— bendir: seyrek, derin, uzak ———
  const bendir = (t: number, a: number) => {
    const o = osc(ctx, 'sine', 92);
    o.frequency.setValueAtTime(96, t);
    o.frequency.exponentialRampToValueAtTime(58, t + 0.35);
    const g = katman(0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(a, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    o.connect(g);
    g.connect(lp);
    lp.connect(bendirG);
    o.start(t);
    o.stop(t + 1.6);
    const n = ctx.createBufferSource();
    n.buffer = gurultu;
    const nb = ctx.createBiquadFilter();
    nb.type = 'lowpass';
    nb.frequency.value = 650;
    const ng = katman(0);
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(a * 0.5, t + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    n.connect(nb);
    nb.connect(ng);
    ng.connect(bendirG);
    n.start(t, Math.random() * 3);
    n.stop(t + 0.3);
  };

  let neyT = bas + 11;
  let yayT = bas + 2;
  let bendirT = bas + 9;
  let yayDerece = [0, 31];
  const hava: Ambiyans = {
    planla(b, bit) {
      while (yayT < bit) {
        if (yayT >= b) {
          const sure = rnd(11, 16);
          const alt = [[0, 31], [0, 22], [5, 31], [0, 31], [17, 44]][Math.floor(Math.random() * 5)];
          yayDerece = alt;
          // üç ses: iki perde ve üstte sekizli yukarı; beşli ve dördün arasında yavaş el değiştirir
          for (const koma of [alt[0], alt[1], alt[0] + 53]) yayNota(yayT, sure, perde(koma, 1) * 0.5, 0.07);
          yayNota(yayT, sure, perde(alt[1], 1), 0.025);
        }
        yayT += rnd(10, 14);
      }
      void yayDerece;
      while (neyT < bit) {
        if (neyT >= b) neyT = cumle(neyT, 0.22) + rnd(3.5, 7.5);
        else neyT += 1;
      }
      while (bendirT < bit) {
        if (bendirT >= b) {
          bendir(bendirT, 0.9);
          if (Math.random() < 0.35) bendir(bendirT + rnd(0.9, 1.4), 0.5);
        }
        bendirT += rnd(BENDIR_ARALIK[0], BENDIR_ARALIK[1]);
      }
    },
    isaret() {},
    durdur(t, solma = 3) {
      sonlandir(k, kay, t, solma);
    },
  };
  return {
    hava,
    ayarla(a, t, sure = 3.5) {
      const hedef = (g: GainNode, v: number | undefined) => {
        if (v === undefined) return;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(v, t + sure);
      };
      hedef(demG, a.dem);
      hedef(yayG, a.yay);
      hedef(neyG, a.ney);
      hedef(bendirG, a.bendir);
      hedef(usta, a.usta);
    },
  };
}

export const belgesel: Hava = {
  id: 'belgesel', ad: 'Belgesel fon müziği', seviye: 0.6,
  kur(ctx, cikis, bas) {
    return belgeselKur(ctx, cikis, bas).hava;
  },
};
