// MEKKE SOKAKLARI SESİ (v0.31). Kodla üretilir; hazır kayıt, tilavet ya da ezan sesi yoktur (üretilmez).
// Ortam yere göre değişir: çarşıda uğultu ve tezgâh sesi, kuyuda su ve ip, kervanda çan ve ayak sesi, gece rüzgâr ve ateş çıtırtısı.
// Uğultu yalnız süzülmüş gürültüdür: ağızdan çıkan bir sesin tonu yok, anlaşılır söz olamaz.
// Çarşıdaki def ve hudâ ritmi: çalgı (def) dönemden, ezgi/ritim temsilîdir; o dönemden nota kalmamıştır. Kâbe'ye yaklaşınca ve
// ayet kartı açılınca def ritmi yumuşakça susar, ortam sesi kalır.
// Sahne her karede durum() gönderir (konumlar sahne koordinatında; dinleyici kamera): sesler geldiği yönden duyulur.
import { beyaz, kahverengi, kanalKur, osc, rnd, sonlandir, type Hava } from './ortak.ts';

export interface MekkeSesDurumu {
  /** 0…1 ağırlıklar: dinleyicinin o yere yakınlığı */
  carsi: number;
  kuyu: number;
  kervan: number;
  /** 0 gündüz … 1 gece */
  gece: number;
  /** Kâbe'ye yakınlık 0…1 */
  kabe: number;
  /** ayet kartı açık mı (0/1) */
  ayet: number;
  /** ENU (x doğu, y kuzey, z yukarı), ileri vektörü yatay (ENU) */
  dinleyici: { x: number; y: number; z: number; fx: number; fy: number };
  carsiKonum: [number, number];
  kuyuKonum: [number, number] | null;
  kervanKonum: [number, number] | null;
}

let canli: ((d: MekkeSesDurumu) => void) | null = null;
/** Sahnenin her karede (en çok 10 Hz) çağırdığı durum bildirimi. Hava çalmıyorsa boşa gider. */
export const mekkeSesDurumu = (d: MekkeSesDurumu) => canli?.(d);

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export const mekke: Hava = {
  id: 'mekke', ad: 'Mekke sokakları', seviye: 0.5,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 2.6, 2.4, 0.45, 0.3);
    const kay: AudioScheduledSourceNode[] = [];
    const S = { carsi: 0, kuyu: 0, kervan: 0, gece: 0, kabe: 0, ayet: 0 };
    const gurultu = beyaz(ctx, 4);
    const kahve = kahverengi(ctx, 9);
    const L = ctx.listener;

    /** Konumlu bir yol: gain → panner (geldiği yönden) → kanal. Mesafe sönümü yok; ağırlığı sahne verir. */
    const yol = () => {
      const g = ctx.createGain();
      g.gain.value = 0;
      const p = ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'linear';
      p.rolloffFactor = 0;
      g.connect(p);
      k.gonder(p, 1, 0.35);
      return { g, p };
    };
    const carsiY = yol();
    const kuyuY = yol();
    const kervanY = yol();
    const defY = yol();
    const geceG = ctx.createGain();
    geceG.gain.value = 0;
    k.gonder(geceG, 1, 0.5);
    const gunduzRuzgar = ctx.createGain();
    gunduzRuzgar.gain.value = 0;
    k.gonder(gunduzRuzgar, 1, 0.4);

    const kaynak = (buf: AudioBuffer, loop = true) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = loop;
      s.start(bas, Math.random() * (buf.duration - 0.1));
      kay.push(s);
      return s;
    };

    // — Çarşı uğultusu: dört bant, her birinin genliği hece hızında (2–7 Hz) rastgele kıpırdar. Perde yok, söz yok.
    {
      const toplam = ctx.createGain();
      toplam.gain.value = 0.55;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3000;
      toplam.connect(lp);
      lp.connect(carsiY.g);
      for (const [f, qq, a] of [[360, 2.2, 1], [760, 2, 0.9], [1350, 1.8, 0.6], [2300, 1.4, 0.3]] as const) {
        const b = ctx.createBiquadFilter();
        b.type = 'bandpass';
        b.frequency.value = f;
        b.Q.value = qq;
        const gn = ctx.createGain();
        gn.gain.value = 0.5 * a;
        kaynak(gurultu).connect(b);
        b.connect(gn);
        gn.connect(toplam);
        for (let i = 0; i < 3; i++) {
          const o = osc(ctx, 'sine', rnd(1.8, 6.8));
          const og = ctx.createGain();
          og.gain.value = 0.3 * a * rnd(0.5, 1);
          o.connect(og);
          og.connect(gn.gain);
          o.start(bas);
          kay.push(o);
        }
        // çok yavaş kabarma: kalabalığın yoğunluğu
        const yav = osc(ctx, 'sine', rnd(0.05, 0.13));
        const yg = ctx.createGain();
        yg.gain.value = 0.16 * a;
        yav.connect(yg);
        yg.connect(gn.gain);
        yav.start(bas);
        kay.push(yav);
      }
    }
    // — Kuyu: akıntı (süzülmüş gürültü, kabarcık kıpırtısı)
    {
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = 1900;
      b.Q.value = 1.1;
      const g = ctx.createGain();
      g.gain.value = 0.1;
      kaynak(gurultu).connect(b);
      b.connect(g);
      g.connect(kuyuY.g);
      for (const f of [6.3, 9.1, 13.7]) {
        const o = osc(ctx, 'sine', f);
        const og = ctx.createGain();
        og.gain.value = 0.035;
        o.connect(og);
        og.connect(g.gain);
        o.start(bas);
        kay.push(o);
      }
    }
    // — Rüzgâr (gündüz hafif, gece daha çok): kahverengi gürültü, yavaş süzgeç
    {
      const mk = (hedef: AudioNode, seviye: number) => {
        const s = kaynak(kahve);
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 300;
        f.Q.value = 0.6;
        const g = ctx.createGain();
        g.gain.value = seviye;
        s.connect(f);
        f.connect(g);
        g.connect(hedef);
        const o = osc(ctx, 'sine', rnd(0.04, 0.08));
        const og = ctx.createGain();
        og.gain.value = 110;
        o.connect(og);
        og.connect(f.frequency);
        const o2 = osc(ctx, 'sine', rnd(0.03, 0.06));
        const og2 = ctx.createGain();
        og2.gain.value = seviye * 0.5;
        o2.connect(og2);
        og2.connect(g.gain);
        o.start(bas);
        o2.start(bas);
        kay.push(o, o2);
      };
      mk(gunduzRuzgar, 0.5);
      mk(geceG, 0.9);
    }

    // ——— Olaylar ———
    const patla = (t: number, hedef: AudioNode, sure: number, tip: BiquadFilterType, f: number, qq: number, a: number) => {
      const s = ctx.createBufferSource();
      s.buffer = gurultu;
      const b = ctx.createBiquadFilter();
      b.type = tip;
      b.frequency.value = f;
      b.Q.value = qq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(a, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
      s.connect(b);
      b.connect(g);
      g.connect(hedef);
      s.start(t, Math.random() * 3);
      s.stop(t + sure + 0.05);
    };
    const tok = (t: number, hedef: AudioNode, a: number) => {
      // ahşap: kısa alçak sinüs düşüşü + tık
      const o = osc(ctx, 'sine', 210 * rnd(0.85, 1.2));
      o.frequency.setValueAtTime(o.frequency.value, t);
      o.frequency.exponentialRampToValueAtTime(95, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(a, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g);
      g.connect(hedef);
      o.start(t);
      o.stop(t + 0.25);
      patla(t, hedef, 0.04, 'bandpass', 1400, 1.5, a * 0.5);
    };
    const tin = (t: number, hedef: AudioNode, a: number) => {
      // pirinç ağırlık / kefe: uyumsuz üç kısmî
      const f0 = rnd(1500, 2400);
      for (const [c, aa, u] of [[1, 1, 0.5], [2.76, 0.5, 0.3], [5.4, 0.25, 0.18]] as const) {
        const o = osc(ctx, 'sine', f0 * c);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(a * aa, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + u);
        o.connect(g);
        g.connect(hedef);
        o.start(t);
        o.stop(t + u + 0.05);
      }
    };
    const kumas = (t: number, hedef: AudioNode, a: number) => patla(t, hedef, 0.32, 'bandpass', 2800, 0.6, a);
    const cevir = (t: number, hedef: AudioNode, a: number) => {
      const r = Math.random();
      if (r < 0.4) tok(t, hedef, a * 0.9);
      else if (r < 0.75) tin(t, hedef, a * 0.4);
      else if (r < 0.9) kumas(t, hedef, a * 0.5);
      else for (let i = 0; i < 3; i++) tin(t + i * 0.09, hedef, a * 0.28);
    };
    const gicirti = (t: number, hedef: AudioNode) => {
      // makara: testere dişi, bandgeçiren süpürme + 5 Hz titreme
      const o = osc(ctx, 'sawtooth', 62);
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.Q.value = 9;
      b.frequency.setValueAtTime(480, t);
      b.frequency.linearRampToValueAtTime(900, t + 2.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.4);
      g.gain.setValueAtTime(0.06, t + 2.2);
      g.gain.linearRampToValueAtTime(0.0001, t + 2.9);
      const tr = osc(ctx, 'sine', 5.2);
      const tg = ctx.createGain();
      tg.gain.value = 0.03;
      tr.connect(tg);
      tg.connect(g.gain);
      o.connect(b);
      b.connect(g);
      g.connect(hedef);
      o.start(t);
      tr.start(t);
      o.stop(t + 3);
      tr.stop(t + 3);
    };
    const sicra = (t: number, hedef: AudioNode) => {
      patla(t, hedef, 0.7, 'lowpass', 900, 0.5, 0.22);
      for (let i = 0; i < 4; i++) damla(t + 0.2 + i * rnd(0.12, 0.3), hedef, 0.05);
    };
    const damla = (t: number, hedef: AudioNode, a: number) => {
      const o = osc(ctx, 'sine', rnd(700, 1100));
      o.frequency.setValueAtTime(o.frequency.value, t);
      o.frequency.exponentialRampToValueAtTime(o.frequency.value * 1.8, t + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(a, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g);
      g.connect(hedef);
      o.start(t);
      o.stop(t + 0.12);
    };
    const can = (t: number, hedef: AudioNode, f0: number, a: number) => {
      // bakır deve çanı: uyumsuz kısmîler, uzun sönüm
      for (const [c, aa, u] of [[1, 1, 1.4], [1.62, 0.55, 0.9], [2.31, 0.35, 0.6], [3.4, 0.18, 0.35]] as const) {
        const o = osc(ctx, 'sine', f0 * c * rnd(0.998, 1.002));
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(a * aa, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + u);
        o.connect(g);
        g.connect(hedef);
        o.start(t);
        o.stop(t + u + 0.05);
      }
    };
    const ayak = (t: number, hedef: AudioNode, a: number) => {
      const o = osc(ctx, 'sine', 80);
      o.frequency.setValueAtTime(95, t);
      o.frequency.exponentialRampToValueAtTime(52, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(a, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g);
      g.connect(hedef);
      o.start(t);
      o.stop(t + 0.3);
      patla(t, hedef, 0.12, 'lowpass', 420, 0.6, a * 0.55);
    };
    const citirti = (t: number, hedef: AudioNode, a: number) => {
      const n = 1 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) patla(t + i * rnd(0.01, 0.05), hedef, rnd(0.004, 0.016), 'highpass', rnd(1500, 3500), 0.7, a * rnd(0.3, 1));
      if (Math.random() < 0.12) {
        const o = osc(ctx, 'sine', rnd(110, 170));
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(a * 1.2, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        o.connect(g);
        g.connect(hedef);
        o.start(t);
        o.stop(t + 0.15);
      }
    };
    // def: derin vuruş (dum), kenar (tek), zil hışırtısı
    const dum = (t: number, hedef: AudioNode, a: number) => {
      const o = osc(ctx, 'sine', 118);
      o.frequency.setValueAtTime(118, t);
      o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(a, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      o.connect(g);
      g.connect(hedef);
      o.start(t);
      o.stop(t + 0.5);
      patla(t, hedef, 0.06, 'lowpass', 600, 0.5, a * 0.4);
    };
    const tek = (t: number, hedef: AudioNode, a: number) => {
      patla(t, hedef, 0.07, 'bandpass', 2700, 1.2, a);
      patla(t + 0.004, hedef, 0.35, 'highpass', 6200, 0.6, a * 0.18); // zillerin hışırtısı
    };

    const guncelle = (d: MekkeSesDurumu) => {
      const t = ctx.currentTime;
      S.carsi = d.carsi;
      S.kuyu = d.kuyu;
      S.kervan = d.kervan;
      S.gece = d.gece;
      S.kabe = d.kabe;
      S.ayet = d.ayet;
      const tau = 0.45;
      carsiY.g.gain.setTargetAtTime(smooth(d.carsi) * 0.9, t, tau);
      kuyuY.g.gain.setTargetAtTime(smooth(d.kuyu) * 0.9, t, tau);
      kervanY.g.gain.setTargetAtTime(smooth(d.kervan) * 0.95, t, tau);
      // def ritmi: çarşıdayken duyulur; Kâbe yakınında ve ayet kartı açıkken 3–4 sn'de erir
      const defAg = smooth(d.carsi) * (1 - smooth(d.kabe)) * (1 - d.ayet) * 0.55;
      defY.g.gain.setTargetAtTime(defAg, t, 1.2);
      geceG.gain.setTargetAtTime(d.gece * 0.9, t, 1.5);
      gunduzRuzgar.gain.setTargetAtTime((1 - d.gece) * 0.5, t, 1.5);
      const P = (p: PannerNode, xy: [number, number] | null, z: number) => {
        if (!xy) return;
        p.positionX.value = xy[0];
        p.positionY.value = z;
        p.positionZ.value = -xy[1];
      };
      P(carsiY.p, d.carsiKonum, 1.5);
      P(defY.p, d.carsiKonum, 1.5);
      P(kuyuY.p, d.kuyuKonum, 1);
      P(kervanY.p, d.kervanKonum, 1.2);
      L.positionX.value = d.dinleyici.x;
      L.positionY.value = d.dinleyici.z;
      L.positionZ.value = -d.dinleyici.y;
      L.forwardX.value = d.dinleyici.fx;
      L.forwardY.value = 0;
      L.forwardZ.value = -d.dinleyici.fy;
      L.upX.value = 0;
      L.upY.value = 1;
      L.upZ.value = 0;
    };

    // ——— Çizelge ———
    const sonraki = { tezgah: bas + 2, kuyu: bas + 3, gicirti: bas + 5, kervan: bas + 2, ayak: bas + 2.3, citirti: bas + 1, def: bas + 12 };
    let canYon = 0;
    let defTur = 0;
    canli = guncelle;
    {
      const amb = {
        planla(b: number, bit: number) {
          const o = (t: number) => t >= b;
          while (sonraki.tezgah < bit) {
            if (o(sonraki.tezgah) && Math.random() < 0.15 + 0.85 * S.carsi) cevir(sonraki.tezgah, carsiY.g, 0.2);
            sonraki.tezgah += rnd(0.7, 2.4);
          }
          while (sonraki.kuyu < bit) {
            if (o(sonraki.kuyu) && Math.random() < 0.2 + 0.8 * S.kuyu) damla(sonraki.kuyu, kuyuY.g, 0.16);
            sonraki.kuyu += rnd(0.5, 2.2);
          }
          while (sonraki.gicirti < bit) {
            if (o(sonraki.gicirti) && Math.random() < 0.15 + 0.85 * S.kuyu) {
              gicirti(sonraki.gicirti, kuyuY.g);
              sicra(sonraki.gicirti + 3.1, kuyuY.g);
            }
            sonraki.gicirti += rnd(8, 12);
          }
          while (sonraki.kervan < bit) {
            if (o(sonraki.kervan)) {
              canYon ^= 1;
              can(sonraki.kervan, kervanY.g, canYon ? 760 : 905, 0.12);
            }
            sonraki.kervan += rnd(0.8, 1.5);
          }
          while (sonraki.ayak < bit) {
            if (o(sonraki.ayak)) {
              ayak(sonraki.ayak, kervanY.g, 0.18);
              ayak(sonraki.ayak + 0.34, kervanY.g, 0.1);
            }
            sonraki.ayak += rnd(0.95, 1.1);
          }
          while (sonraki.citirti < bit) {
            if (o(sonraki.citirti) && Math.random() < 0.2 + 0.8 * S.gece) citirti(sonraki.citirti, geceG, 0.13);
            sonraki.citirti += rnd(0.12, 0.5);
          }
          // hudâ ritmi: deve adımına uyan 6/8 benzeri sade bir kalıp; fraz fraz, uzun aralarla. Ezgi yok, yalnız def.
          while (sonraki.def < bit) {
            const t0 = sonraki.def;
            const bpm = 66 + Math.floor(Math.random() * 10);
            const sekiz = 60 / bpm / 2; // sekizlik
            defTur ^= 1;
            const olcu = defTur ? ['d', '.', '.', 't', '.', 't'] : ['d', '.', 't', 'd', '.', '.'];
            const adet = 4 + Math.floor(Math.random() * 3);
            for (let m = 0; m < adet; m++) {
              olcu.forEach((v, i) => {
                const t = t0 + (m * 6 + i) * sekiz;
                if (t < b) return;
                if (v === 'd') dum(t, defY.g, 0.6);
                else if (v === 't') tek(t, defY.g, 0.38 + Math.random() * 0.1);
              });
            }
            sonraki.def = t0 + adet * 6 * sekiz + rnd(18, 34);
          }
        },
        isaret: (t: number) => tin(t, carsiY.g, 0.05),
        durdur: (t: number, solma = 0.8) => {
          if (canli === guncelle) canli = null;
          sonlandir(k, kay, t, solma);
        },
      };
      return amb;
    }

  },
};
