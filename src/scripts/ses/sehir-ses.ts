// ŞEHİR SOKAKLARI SESİ (v0.31 Mekke, v0.31.1 Medine: iki şehir aynı kurucudan çıkar; fark seçeneklerdedir). Kodla üretilir; hazır kayıt, tilavet ya da ezan sesi yoktur (üretilmez).
// Ortam yere göre değişir: çarşıda uğultu ve tezgâh sesi, kuyuda su ve ip, kervanda çan ve ayak sesi, gece rüzgâr ve ateş çıtırtısı.
// Uğultu yalnız süzülmüş gürültüdür: ağızdan çıkan bir sesin tonu yok, anlaşılır söz olamaz.
// Çarşıdaki def ve hudâ ritmi: çalgı (def) dönemden, ezgi/ritim temsilîdir; o dönemden nota kalmamıştır. Kâbe'ye yaklaşınca ve
// ayet kartı açılınca def ritmi yumuşakça susar, ortam sesi kalır.
// Sahne her karede durum() gönderir (konumlar sahne koordinatında; dinleyici kamera): sesler geldiği yönden duyulur.
import { beyaz, kahverengi, kanalKur, osc, rnd, sonlandir, type Hava } from './ortak.ts';
import { belgeselKur, SAHNE_AGIRLIK, type BelgeselAgirlik, type BelgeselRenk } from './belgesel.ts';

export interface SehirSesDurumu {
  /** 0…1 ağırlıklar: dinleyicinin o yere yakınlığı */
  carsi: number;
  kuyu: number;
  kervan: number;
  /** 0 gündüz … 1 gece */
  gece: number;
  /** Kutsal yapıya (Mekke'de Kâbe, Medine'de Mescid-i Nebevî) yakınlık 0…1: def ve müzik susar */
  kabe: number;
  /** Hurma bahçesinin içine yakınlık 0…1 (yalnız bahçeli şehirlerde) */
  bahce?: number;
  /** Bahçe kanalı ve havuzuna yakınlık 0…1 */
  su?: number;
  /** Rüzgârın gücü 0…1 (yaprak hışırtısı bununla artar) */
  ruzgar?: number;
  /** ayet kartı açık mı (0/1) */
  ayet: number;
  /** ENU (x doğu, y kuzey, z yukarı), ileri vektörü yatay (ENU) */
  dinleyici: { x: number; y: number; z: number; fx: number; fy: number };
  carsiKonum: [number, number];
  kuyuKonum: [number, number] | null;
  kervanKonum: [number, number] | null;
  /** Bahçe sesi: en yakın kanal/havuz ve bahçe ortası (ENU) */
  suKonum?: [number, number] | null;
  bahceKonum?: [number, number] | null;
  /** Panayır: en yakın yanık ateşe yakınlık 0…1 (çıtırtı), şiir dinleme halkasına yakınlık 0…1 (çevre sessizleşir; söz yok) */
  ates?: number;
  atesKonum?: [number, number] | null;
  halka?: number;
  halkaKonum?: [number, number] | null;
}

const canli = new Map<string, (d: SehirSesDurumu) => void>();
/** Sahnenin her karede (en çok 10 Hz) çağırdığı durum bildirimi. Hava çalmıyorsa boşa gider. */
export const sehirSesDurumu = (id: string, d: SehirSesDurumu) => canli.get(id)?.(d);

export interface SehirSesAyar {
  id: string;
  ad: string;
  seviye?: number;
  /** Hurma bahçesi katmanları (yaprak hışırtısı, kuş, kanal suyu) */
  bahce?: boolean;
  /** Fon müziğinin dizisi ve bendir sıklığı; verilmezse hicaz */
  muzik?: BelgeselRenk;
  /** Fon müziğinin ortam sesine göre düzeyi (çarpan). Ölçüm: belgesel katmanı tek başına ortam seslerinden yaklaşık 15 kat gürdür; 0.08 ile ikisi yakın düzeyde durur. */
  muzikDuzey?: number;
  /** Fon müziği ağırlıkları: sahne durumundan hesaplanır */
  muzikAgirlik?: (d: SehirSesDurumu) => BelgeselAgirlik;
  /** Panayır havası: ateş çıtırtısı ve dinleme halkası katmanları; def daha güçlü ve sık (çalgı dönemden, ritim temsilî) */
  panayir?: boolean;
  defGuc?: number;
  defAralik?: [number, number];
}

/** Sahne durumundan müzik ağırlığı: sokak taban, çarşıda ve gecede kısılır, kutsal yapı yakınında ve ayet kartında tamamen susar. */
export function muzikAgirligi(d: SehirSesDurumu): BelgeselAgirlik {
  const A = SAHNE_AGIRLIK;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const mix = (x: BelgeselAgirlik, y: BelgeselAgirlik, t: number): BelgeselAgirlik => ({ dem: lerp(x.dem, y.dem, t), yay: lerp(x.yay, y.yay, t), ney: lerp(x.ney, y.ney, t), bendir: lerp(x.bendir, y.bendir, t), usta: lerp(x.usta, y.usta, t) });
  let a = mix(A.sokak, A.carsi, smooth(d.carsi));
  a = mix(a, A.gece, d.gece);
  if (d.bahce) a = mix(a, { dem: 0.3, yay: 0.1, ney: 0.28, bendir: 0, usta: 0.45 }, smooth(d.bahce));
  return { ...a, usta: a.usta * (1 - smooth(d.kabe)) * (1 - d.ayet) };
}

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function sehirHavasi(ayar: SehirSesAyar): Hava {
 return {
  id: ayar.id, ad: ayar.ad, seviye: ayar.seviye ?? 0.5,
  kur(ctx, cikis, bas) {
    const k = kanalKur(ctx, cikis, 2.6, 2.4, 0.45, 0.3);
    const kay: AudioScheduledSourceNode[] = [];
    const S = { carsi: 0, kuyu: 0, kervan: 0, gece: 0, kabe: 0, ayet: 0, bahce: 0, ates: 0, halka: 0 };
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
    const atesY = yol();
    const halkaY = yol();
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

    // ——— Fon müziği: belgesel katmanı (dönemin müziği değil); ağırlığı sahne durumundan gelir ———
    const muzikCikis = ctx.createGain();
    muzikCikis.gain.value = ayar.muzikDuzey ?? 0.08;
    muzikCikis.connect(cikis);
    const muzik = belgeselKur(ctx, muzikCikis, bas, SAHNE_AGIRLIK.sokak, ayar.muzik);
    let sonMuzikT = -10;
    // ——— Hurma bahçesi: yaprak hışırtısı, kuş, kanal suyu (yalnız bahçeli şehir) ———
    const yaprakY = yol();
    const suY = yol();
    const kusG = ctx.createGain();
    kusG.gain.value = 0;
    k.gonder(kusG, 1, 0.3);
    if (ayar.bahce) {
      // yaprak: süzülmüş gürültü; rüzgâr gücü genliği ve süzgeç tepesini birlikte oynatır (fiziksel: güçlü rüzgâr hem yüksek hem gür)
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = 3200;
      b.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.value = 0.12;
      kaynak(gurultu).connect(b);
      b.connect(g);
      g.connect(yaprakY.g);
      for (const f of [0.17, 0.29, 0.43]) {
        const l = osc(ctx, 'sine', f);
        const lg = ctx.createGain();
        lg.gain.value = 0.05;
        l.connect(lg);
        lg.connect(g.gain);
        l.start(bas);
        kay.push(l);
      }
      // kanal: akıntı; kova boşalınca artar (sahne 'su' ağırlığını verir)
      const sb = ctx.createBiquadFilter();
      sb.type = 'bandpass';
      sb.frequency.value = 900;
      sb.Q.value = 0.9;
      const sg = ctx.createGain();
      sg.gain.value = 0.16;
      kaynak(gurultu).connect(sb);
      sb.connect(sg);
      sg.connect(suY.g);
      for (const f of [4.1, 7.3]) {
        const l = osc(ctx, 'sine', f);
        const lg = ctx.createGain();
        lg.gain.value = 0.05;
        l.connect(lg);
        lg.connect(sg.gain);
        l.start(bas);
        kay.push(l);
      }
    }

    // — Dinleme halkası: oturanların soluğu ve kumaş hışırtısı; çok kısık, alçak bantlı gürültü. Söz ve perde yok.
    if (ayar.panayir) {
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = 420;
      b.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      kaynak(kahve).connect(b);
      b.connect(g);
      g.connect(halkaY.g);
      const o = osc(ctx, 'sine', 0.23);
      const og = ctx.createGain();
      og.gain.value = 0.025;
      o.connect(og);
      og.connect(g.gain);
      o.start(bas);
      kay.push(o);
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

    const kus = (t: number, hedef: AudioNode, a: number) => {
      // kısa iki üç hece: yükselip alçalan sinüs, ince titreşimli
      const n = 2 + Math.floor(Math.random() * 3);
      let tt = t;
      const f0 = rnd(2600, 4200);
      for (let i = 0; i < n; i++) {
        const oo = osc(ctx, 'sine', f0);
        oo.frequency.setValueAtTime(f0 * rnd(0.9, 1.05), tt);
        oo.frequency.exponentialRampToValueAtTime(f0 * rnd(1.15, 1.45), tt + 0.05);
        oo.frequency.exponentialRampToValueAtTime(f0 * rnd(0.8, 1), tt + 0.12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.linearRampToValueAtTime(a, tt + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.14);
        oo.connect(g);
        g.connect(hedef);
        oo.start(tt);
        oo.stop(tt + 0.18);
        tt += rnd(0.11, 0.2);
      }
    };

    const guncelle = (d: SehirSesDurumu) => {
      const t = ctx.currentTime;
      S.carsi = d.carsi;
      S.kuyu = d.kuyu;
      S.kervan = d.kervan;
      S.gece = d.gece;
      S.kabe = d.kabe;
      S.ayet = d.ayet;
      S.bahce = d.bahce ?? 0;
      S.ates = d.ates ?? 0;
      S.halka = d.halka ?? 0;
      const tau = 0.45;
      if (ayar.bahce) {
        yaprakY.g.gain.setTargetAtTime(smooth(S.bahce) * (0.35 + 0.65 * (d.ruzgar ?? 0.4)), t, 0.9);
        suY.g.gain.setTargetAtTime(smooth(d.su ?? 0) * 0.8, t, 0.6);
        kusG.gain.setTargetAtTime(smooth(S.bahce) * (1 - d.gece) * 0.5, t, 1.5);
      }
      // fon müziği: ağırlıklar en çok 2 Hz'de tazelenir, geçiş 3–4 sn
      if (t - sonMuzikT > 0.5) {
        sonMuzikT = t;
        muzik.ayarla((ayar.muzikAgirlik ?? muzikAgirligi)(d), t, 3.5);
      }
      // halkada herkes dinler: çarşı uğultusu ve def, halkaya yaklaşınca kısılır (en çok %65)
      const sus = 1 - 0.65 * smooth(S.halka);
      carsiY.g.gain.setTargetAtTime(smooth(d.carsi) * 0.9 * sus, t, tau);
      if (ayar.panayir) {
        atesY.g.gain.setTargetAtTime(smooth(S.ates) * 0.9, t, 0.5);
        halkaY.g.gain.setTargetAtTime(smooth(S.halka) * 0.8, t, 0.8);
      }
      kuyuY.g.gain.setTargetAtTime(smooth(d.kuyu) * 0.9, t, tau);
      kervanY.g.gain.setTargetAtTime(smooth(d.kervan) * 0.95, t, tau);
      // def ritmi: çarşıdayken duyulur; Kâbe yakınında ve ayet kartı açıkken 3–4 sn'de erir
      const defAg = smooth(d.carsi) * (1 - smooth(d.kabe)) * (1 - d.ayet) * (ayar.defGuc ?? 0.55) * sus;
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
      P(suY.p, d.suKonum ?? d.kuyuKonum, 0.3);
      P(yaprakY.p, d.bahceKonum ?? null, 9);
      P(kervanY.p, d.kervanKonum, 1.2);
      P(atesY.p, d.atesKonum ?? null, 0.5);
      P(halkaY.p, d.halkaKonum ?? null, 0.8);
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
    const sonraki = { kus: bas + 1.5, tezgah: bas + 2, kuyu: bas + 3, gicirti: bas + 5, kervan: bas + 2, ayak: bas + 2.3, citirti: bas + 1, def: bas + 12 };
    const sonrakiAtes = { t: bas + 0.5 };
    let canYon = 0;
    let defTur = 0;
    canli.set(ayar.id, guncelle);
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
          if (ayar.bahce) {
            while (sonraki.kus < bit) {
              if (o(sonraki.kus) && Math.random() < 0.2 + 0.8 * S.bahce) kus(sonraki.kus, kusG, 0.05);
              sonraki.kus += rnd(1.2, 4.5);
            }
          }
          muzik.hava.planla(b, bit);
          while (sonraki.citirti < bit) {
            if (o(sonraki.citirti) && Math.random() < 0.2 + 0.8 * S.gece) citirti(sonraki.citirti, geceG, 0.13);
            sonraki.citirti += rnd(0.12, 0.5);
          }
          // ateş: odun çıtırtısı; yalnız yakındayken ve çok sık (gün boyu kor yanar, akşam alev büyür)
          while (ayar.panayir && sonrakiAtes.t < bit) {
            if (o(sonrakiAtes.t) && Math.random() < S.ates) citirti(sonrakiAtes.t, atesY.g, 0.22);
            sonrakiAtes.t += rnd(0.09, 0.4);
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
            sonraki.def = t0 + adet * 6 * sekiz + rnd(...(ayar.defAralik ?? [18, 34]));
          }
        },
        isaret: (t: number) => tin(t, carsiY.g, 0.05),
        durdur: (t: number, solma = 0.8) => {
          if (canli.get(ayar.id) === guncelle) canli.delete(ayar.id);
          muzik.hava.durdur(t, solma);
          sonlandir(k, kay, t, solma);
        },
      };
      return amb;
    }

  },
 };
}
