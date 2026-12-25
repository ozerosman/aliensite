// KADİM DÜNYA HAVALARI (v0.27): çöl rüzgârı, taş yapının içi, gece ateşi. Hepsi kodla üretilir, dosya yok.
// Nota ve ezgi yok; o dönemin müziğini bilmediğimiz için yalnız doğa ve mekân sesi var.
import { beyaz, kahverengi, kanalKur, lfo, osc, rnd, sonlandir, type Hava } from './ortak.ts';

/** Sürekli dönen gürültü kaynağı */
function surekli(ctx: BaseAudioContext, t: AudioBuffer, bas: number, kay: AudioScheduledSourceNode[]) { const s = ctx.createBufferSource(); s.buffer = t; s.loop = true; s.start(bas, Math.random() * 2); kay.push(s); return s; }
const suzgec = (ctx: BaseAudioContext, tip: BiquadFilterType, f: number, q: number) => { const b = ctx.createBiquadFilter(); b.type = tip; b.frequency.value = f; b.Q.value = q; return b; };
const kazanc = (ctx: BaseAudioContext, v: number) => { const g = ctx.createGain(); g.gain.value = v; return g; };

export const col: Hava = {
  id: 'col', ad: 'Çöl rüzgârı', seviye: 0.19,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 2.5, 2.4, 0.4, 0.5), kay: AudioScheduledSourceNode[] = [];
    // Gövde: alçak uğultu; esinti: orta bant, rüzgârın hızıyla hem gürleşir hem tizleşir; kum: tiz fısıltı
    const govde = surekli(ctx, kahverengi(ctx, 11), bas, kay), gf = suzgec(ctx, 'lowpass', 260, 0.5), gg = kazanc(ctx, 0.5);
    govde.connect(gf); gf.connect(gg); k.gonder(gg, 1, 0.2); lfo(ctx, 0.043, 0.16, gg.gain, bas, kay);
    const g1 = surekli(ctx, beyaz(ctx, 9), bas, kay), f1 = suzgec(ctx, 'bandpass', 420, 0.9), e1 = kazanc(ctx, 0.03);
    g1.connect(f1); f1.connect(e1); k.gonder(e1, 0.9, 0.5);
    const g2 = surekli(ctx, beyaz(ctx, 7), bas, kay), f2 = suzgec(ctx, 'bandpass', 4200, 0.7), e2 = kazanc(ctx, 0.0015);
    g2.connect(f2); f2.connect(e2); k.gonder(e2, 0.8, 0.1);
    // Taşın kenarında ıslık: dar bant, çok hafif
    const g3 = surekli(ctx, beyaz(ctx, 8), bas, kay), f3 = suzgec(ctx, 'bandpass', 640, 22), e3 = kazanc(ctx, 0.004);
    g3.connect(f3); f3.connect(e3); k.gonder(e3, 0.5, 0.9);
    let t0 = bas + 1;
    return {
      planla(b, bit) {
        while (t0 < bit) { // bir esinti: yavaş kabarır, daha yavaş iner
          const guc = rnd(0.25, 1) ** 1.3, kab = rnd(2.5, 5), iner = rnd(3, 6);
          if (t0 >= b) {
            e1.gain.setTargetAtTime(0.03 + 0.11 * guc, t0, kab / 3); f1.frequency.setTargetAtTime(340 + 420 * guc, t0, kab / 3);
            e2.gain.setTargetAtTime(0.0015 + 0.013 * guc * guc, t0 + 0.6, kab / 3);
            e3.gain.setTargetAtTime(0.004 + 0.03 * guc * guc, t0 + 0.4, kab / 3); f3.frequency.setTargetAtTime(560 + 260 * guc, t0, kab / 2);
            const t1 = t0 + kab;
            e1.gain.setTargetAtTime(0.03, t1, iner / 2.5); f1.frequency.setTargetAtTime(380, t1, iner / 2.5); e2.gain.setTargetAtTime(0.0015, t1, iner / 3); e3.gain.setTargetAtTime(0.004, t1, iner / 3); f3.frequency.setTargetAtTime(600, t1, iner / 2.5);
          }
          t0 += kab + iner + rnd(1, 6);
        }
      },
      isaret(t) { e2.gain.setTargetAtTime(0.02, t, 0.05); e2.gain.setTargetAtTime(0.0015, t + 0.25, 0.2); },
      durdur: (t, solma = 0.8) => sonlandir(k, kay, t, solma),
    };
  },
};

export const tas: Hava = {
  id: 'tas', ad: 'Taş yapı', seviye: 0.43,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 6.5, 1.9, 0.5, 1.2), kay: AudioScheduledSourceNode[] = [];
    // Odanın kendi uğultusu: üç rezonans (taş duvarlar arasında duran dalgalar)
    const oda = surekli(ctx, kahverengi(ctx, 10), bas, kay);
    [[92, 9, 0.5], [147, 12, 0.32], [231, 14, 0.2]].forEach(([f, q, g], i) => { const b = suzgec(ctx, 'bandpass', f, q), kz = kazanc(ctx, g); oda.connect(b); b.connect(kz); lfo(ctx, 0.03 + 0.013 * i, g * 0.45, kz.gain, bas, kay); k.gonder(kz, 0.8, 0.5); });
    // Damla: suya düşen damlanın kabarcığı, tonu hızla yükselen kısa sinüs
    const damla = (t: number, f: number, ses: number, pan: number) => {
      const p = ctx.createStereoPanner(); p.pan.value = pan; const o = osc(ctx, 'sine', f), g = ctx.createGain();
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.07);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(ses, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g); g.connect(p); k.gonder(p, 0.35, 1.3); o.start(t); o.stop(t + 0.14);
    };
    // Uzakta taşın taşa sürtmesi: alçak, boğuk
    const surt = (t: number) => { const s = ctx.createBufferSource(); s.buffer = kahverengi(ctx, 3); const f = suzgec(ctx, 'bandpass', rnd(160, 260), 2.5), g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.7); g.gain.linearRampToValueAtTime(0.18, t + 1.2); g.gain.linearRampToValueAtTime(0.0001, t + 2.4); s.connect(f); f.connect(g); k.gonder(g, 0.2, 1.1); s.start(t); s.stop(t + 2.6); };
    // İki sızıntı yeri: her birinin kendi tonu ve ritmi var
    const yer = [0, 1].map((i) => ({ t: bas + 2 + 2 * i, ara: rnd(3.2, 5.2) + i, f: rnd(700, 1050) * (1 + 0.45 * i), pan: i ? 0.45 : -0.4 }));
    let sT = bas + rnd(25, 45);
    return {
      planla(b, bit) {
        for (const y of yer) while (y.t < bit) { if (y.t >= b) { damla(y.t, y.f * rnd(0.96, 1.04), rnd(0.09, 0.17), y.pan); if (Math.random() < 0.22) damla(y.t + rnd(0.13, 0.26), y.f * 1.25, 0.05, y.pan); } y.t += y.ara * rnd(0.65, 1.5); }
        while (sT < bit) { if (sT >= b) surt(sT); sT += rnd(45, 90); }
      },
      isaret: (t) => damla(t, 1200, 0.08, 0),
      durdur: (t, solma = 0.8) => sonlandir(k, kay, t, solma),
    };
  },
};

export const ates: Hava = {
  id: 'ates', ad: 'Gece ateşi', seviye: 0.23,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 1.4, 2.6, 0.35, 0.35), kay: AudioScheduledSourceNode[] = [];
    // Alevin soluğu
    const a = surekli(ctx, kahverengi(ctx, 9), bas, kay), af = suzgec(ctx, 'lowpass', 480, 0.4), ag = kazanc(ctx, 0.42);
    a.connect(af); af.connect(ag); k.gonder(ag, 1, 0.2); lfo(ctx, 0.31, 0.09, ag.gain, bas, kay); lfo(ctx, 0.83, 0.05, ag.gain, bas, kay); lfo(ctx, 0.11, 120, af.frequency, bas, kay);
    const h = surekli(ctx, beyaz(ctx, 6), bas, kay), hf = suzgec(ctx, 'bandpass', 1500, 0.6), hg = kazanc(ctx, 0.007);
    h.connect(hf); hf.connect(hg); k.gonder(hg, 1, 0.1); lfo(ctx, 0.47, 0.003, hg.gain, bas, kay);
    // Çıtırtı: odunun içindeki gazın patlaması; rastgele, bazen öbek öbek
    const cit = beyaz(ctx, 0.05), citY = ctx.createGain(); k.gonder(citY, 1, 0.5); // çıtırtılar tek yoldan gider, her biri için ayrı yankı kolu açılmaz
    const citla = (t: number, ses: number) => { const s = ctx.createBufferSource(); s.buffer = cit; const f = suzgec(ctx, 'bandpass', rnd(900, 4200), rnd(1, 4)), g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = rnd(-0.35, 0.35); const u = rnd(0.006, 0.03); g.gain.setValueAtTime(ses, t); g.gain.exponentialRampToValueAtTime(0.0001, t + u); s.connect(f); f.connect(g); g.connect(p); p.connect(citY); s.start(t); s.stop(t + 0.05); };
    // Uzakta cırcır böceği: hızlı darbeli tek ton
    const circir = (t: number) => { const o = osc(ctx, 'sine', rnd(4100, 4500)), g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = Math.random() < 0.5 ? -0.7 : 0.7; g.gain.setValueAtTime(0, t); const n = 3 + Math.floor(rnd(0, 3)); for (let i = 0; i < n; i++) { const u = t + i * 0.055; g.gain.setValueAtTime(0, u); g.gain.linearRampToValueAtTime(0.006, u + 0.012); g.gain.linearRampToValueAtTime(0, u + 0.038); } o.connect(g); g.connect(p); k.gonder(p, 0.6, 0.8); o.start(t); o.stop(t + n * 0.055 + 0.05); };
    let cT = bas + 0.6, bT = bas + rnd(6, 12);
    return {
      planla(b, bit) {
        while (cT < bit) { if (cT >= b) { citla(cT, rnd(0.04, 0.3) ** 1.2); if (Math.random() < 0.12) for (let i = 0, u = cT; i < 7; i++) citla((u += rnd(0.02, 0.13)), rnd(0.03, 0.2)); } cT += -Math.log(1 - Math.random()) * 0.42 + 0.03; }
        while (bT < bit) { if (bT >= b) for (let i = 0; i < 4 + Math.floor(rnd(0, 5)); i++) circir(bT + i * 0.62); bT += rnd(9, 20); }
      },
      isaret: (t) => citla(t, 0.2),
      durdur: (t, solma = 0.8) => sonlandir(k, kay, t, solma),
    };
  },
};
