// KURAN BÖLÜMÜNÜN HAVALARI (v0.27): Ney (zemin tonu, nefesli ezgi, seyrek bendir) ve Seher (yalnız zemin ve hafif rüzgâr).
// Kıraat kaydı kullanılmaz. Ezgiler hazır bir eserden değil: dizi üstünde, karara inen kısa cümleler rastgele kurulur.
import { beyaz, kanalKur, kahverengi, lfo, osc, rnd, sonlandir, type Hava, type Kanal } from './ortak.ts';

/** Diziler koma ile (1 sekizli = 53 koma), Arel-Ezgi-Uzdilek kuramındaki aralıklarla. Piyano perdelerine yuvarlanmaz. */
export const MAKAMLAR: Record<string, { ad: string; koma: number[]; /** güçlü perdenin dizideki yeri */ guclu: number }> = {
  ussak: { ad: 'Uşşak', koma: [0, 8, 13, 22, 31, 35, 44, 53], guclu: 3 },
  hicaz: { ad: 'Hicaz', koma: [0, 5, 17, 22, 31, 39, 44, 53], guclu: 3 },
  saba: { ad: 'Saba', koma: [0, 8, 13, 18, 30, 35, 44], guclu: 2 },
};
export const KARAR = 220;
export const perde = (koma: number) => KARAR * 2 ** (koma / 53);

/** Bir cümlenin perdeleri: güçlü çevresinde başlar, adım adım dolaşır, inerek kararda ya da güçlüde kalır. Saf. */
export function cumleKur(makam: string, kararda: boolean, rast: () => number = Math.random): number[] {
  const { koma, guclu } = MAKAMLAR[makam], n = 4 + Math.floor(rast() * 4), son = kararda ? 0 : guclu;
  let i = Math.min(koma.length - 1, guclu + Math.floor(rast() * 3)); const o = [i];
  while (o.length < n) { i += (rast() < 0.6 ? Math.sign(son - i) || 1 : -Math.sign(son - i) || 1) * (rast() < 0.15 ? 2 : 1); i = Math.max(0, Math.min(koma.length - 1, i)); if (i !== o[o.length - 1]) o.push(i); }
  while (o[o.length - 1] !== son) o.push(o[o.length - 1] + Math.sign(son - o[o.length - 1]));
  return o;
}

/** Zemin tonu (dem): karar perdesi ve alt sekizlisi, çok yavaş soluk alır */
function dem(ctx: BaseAudioContext, k: Kanal, bas: number, kay: AudioScheduledSourceNode[], ses: number) {
  const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(ses, bas, 3.5);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.Q.value = 0.5; const nefes = ctx.createGain(); nefes.gain.value = 0.8;
  for (const [c, a, d] of [[0.5, 0.7, -3], [0.5, 0.5, 4], [1, 0.36, -4], [1, 0.3, 3], [1.5, 0.05, 0], [2, 0.08, 2]]) { const o = osc(ctx, c < 1 ? 'triangle' : 'sine', KARAR * c, d), og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(f); o.start(bas); kay.push(o); }
  f.connect(nefes); nefes.connect(g); lfo(ctx, 0.047, 0.16, nefes.gain, bas, kay); lfo(ctx, 0.029, 160, f.frequency, bas, kay); k.gonder(g, 0.8, 0.7);
}

export const ney: Hava = {
  id: 'ney', ad: 'Ney', seviye: 0.29,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 5.2, 2.0, 0.5, 0.95), kay: AudioScheduledSourceNode[] = [];
    dem(ctx, k, bas, kay, 0.1);
    const hava = beyaz(ctx, 5);
    /** Bir cümle tek solukta: perdeler arasında kayarak geçilir, ses kesilmez. Dönüş: bitiş anı. */
    const ufle = (t0: number, makam: string, dizi: number[]) => {
      const sure = dizi.map((_, i) => (i === dizi.length - 1 ? rnd(2.8, 4.4) : rnd(0.55, 1.7))), top = sure.reduce((a, b) => a + b, 0), f = dizi.map((i) => perde(MAKAMLAR[makam].koma[i]));
      const g = ctx.createGain(), ton = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = rnd(-0.15, 0.15);
      g.gain.setValueAtTime(0.0001, t0); g.gain.setTargetAtTime(0.1, t0, 0.13);
      const vib = osc(ctx, 'sine', rnd(4.6, 5.3)), vg = ctx.createGain(); vg.gain.setValueAtTime(0, t0); vib.connect(vg); vib.start(t0); vib.stop(t0 + top + 1.5);
      // Neyin sesinde ikinci ve üçüncü kısmi güçlüdür; üstler nefesle birlikte açılır
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t0); lp.Q.value = 0.4;
      for (const [c, a] of [[1, 0.62], [2, 0.4], [3, 0.2], [4, 0.07], [5, 0.04]]) {
        const o = osc(ctx, 'sine', f[0] * c), og = ctx.createGain(); og.gain.value = a; vg.connect(o.detune); o.connect(og); og.connect(lp);
        o.frequency.setValueAtTime(f[0] * c * 0.972, t0); o.frequency.setTargetAtTime(f[0] * c, t0, 0.06); // alttan sokularak girer
        let t = t0; sure.forEach((s, i) => { t += s; if (i < f.length - 1) o.frequency.setTargetAtTime(f[i + 1] * c, t, 0.035); });
        o.start(t0); o.stop(t0 + top + 1.5);
      }
      lp.connect(ton);
      // Nefes: perdeyle birlikte kayan dar bant gürültü ve üstünde geniş, tiz hava
      const s = ctx.createBufferSource(); s.buffer = hava; s.loop = true; const nf = ctx.createBiquadFilter(), ng = ctx.createGain(); nf.type = 'bandpass'; nf.Q.value = 5; nf.frequency.setValueAtTime(f[0] * 2, t0); ng.gain.setValueAtTime(1.1, t0); ng.gain.setTargetAtTime(0.42, t0 + 0.1, 0.18);
      const uf = ctx.createBiquadFilter(), ug = ctx.createGain(); uf.type = 'highpass'; uf.frequency.value = 2600; ug.gain.value = 0.022;
      s.connect(nf); nf.connect(ng); ng.connect(ton); s.connect(uf); uf.connect(ug); ug.connect(ton); s.start(t0, Math.random() * 3); s.stop(t0 + top + 1.5);
      let t = t0;
      sure.forEach((u, i) => { // her perdede ses hafifçe kabarır; uzun perdede titreşim sonradan gelir
        const gu = i === f.length - 1 ? 0.115 : rnd(0.085, 0.13); g.gain.setTargetAtTime(gu, t + 0.05, 0.22); lp.frequency.setTargetAtTime(900 + gu * 9000, t, 0.3); nf.frequency.setTargetAtTime(f[i] * 2, t, 0.04);
        vg.gain.setTargetAtTime(0, t, 0.05); if (u > 1.1) vg.gain.setTargetAtTime(rnd(9, 17), t + 0.55, 0.45); t += u;
      });
      g.gain.setTargetAtTime(0, t - 0.9, 0.42); ton.connect(g); g.connect(p); k.gonder(p, 0.55, 0.8);
      return t;
    };
    /** Bendir: derinin alçak vuruşu ve zilli telinin kısa hışırtısı */
    const bendir = (t: number, ses: number) => {
      for (const [f, a, u] of [[88, 1, 0.5], [141, 0.35, 0.28], [203, 0.16, 0.16]]) { const o = osc(ctx, 'sine', f * 1.25), g = ctx.createGain(); o.frequency.setValueAtTime(f * 1.25, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ses * a, t + 0.006); g.gain.setTargetAtTime(0, t + 0.01, u / 2); o.connect(g); k.gonder(g, 0.7, 0.7); o.start(t); o.stop(t + 2); }
      const s = ctx.createBufferSource(); s.buffer = hava; const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8; g.gain.setValueAtTime(ses * 0.14, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); s.connect(f); f.connect(g); k.gonder(g, 0.6, 0.6); s.start(t); s.stop(t + 0.4);
    };
    const adlar = Object.keys(MAKAMLAR); let makam = adlar[Math.floor(Math.random() * adlar.length)], kalan = 5, nT = bas + 5, bT = bas + rnd(16, 24);
    return {
      planla(b, bit) {
        while (nT < bit) {
          const kararda = kalan <= 1 || Math.random() < 0.4, bitis = nT >= b ? ufle(nT, makam, cumleKur(makam, kararda)) : nT + 8;
          nT = bitis + rnd(4, 10);
          if (--kalan <= 0) { const once = makam; while (makam === once) makam = adlar[Math.floor(Math.random() * adlar.length)]; kalan = 4 + Math.floor(rnd(0, 4)); nT += rnd(8, 14); } // makam değişmeden önce uzun es
        }
        while (bT < bit) { if (bT >= b) { bendir(bT, 0.13); if (Math.random() < 0.5) bendir(bT + 1.6, 0.07); } bT += rnd(14, 30); }
      },
      isaret: (t) => bendir(t, 0.07),
      durdur: (t, solma = 0.8) => sonlandir(k, kay, t, solma),
    };
  },
};

export const seher: Hava = {
  id: 'seher', ad: 'Seher', seviye: 0.27,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 5.5, 2.0, 0.45, 0.9), kay: AudioScheduledSourceNode[] = [];
    dem(ctx, k, bas, kay, 0.11);
    const r = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); r.buffer = kahverengi(ctx, 11); r.loop = true; f.type = 'bandpass'; f.frequency.value = 330; f.Q.value = 0.7; g.gain.value = 0.06; r.connect(f); f.connect(g); lfo(ctx, 0.051, 0.035, g.gain, bas, kay); lfo(ctx, 0.037, 90, f.frequency, bas, kay); k.gonder(g, 0.9, 0.3); r.start(bas); kay.push(r);
    // Çok seyrek, yumuşak çınlama: karar, güçlü ya da sekizli
    const cin = (t: number, fr: number) => { for (const [c, a, u] of [[1, 1, 3.4], [2, 0.3, 2], [3, 0.1, 1]]) { const o = osc(ctx, 'sine', fr * c), og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(0.035 * a, t + 0.5); og.gain.setTargetAtTime(0, t + 0.6, u / 2); o.connect(og); k.gonder(og, 0.3, 1.1); o.start(t); o.stop(t + 9); } };
    let cT = bas + rnd(6, 12);
    return {
      planla(b, bit) { while (cT < bit) { if (cT >= b) cin(cT, perde([0, 22, 53, 31][Math.floor(Math.random() * 4)])); cT += rnd(9, 18); } },
      isaret: (t) => cin(t, perde(53)),
      durdur: (t, solma = 0.8) => sonlandir(k, kay, t, solma),
    };
  },
};
