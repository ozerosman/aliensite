// BENZETİM + AVİYONİK ZAMANLAYICI. Fizik 1 ms adımla ilerler; sensörler kendi hızlarında örnek alır; kontrol döngüsü her
// `periyot`ta bir kez çalışır: oku → süz → kontrol et → yaz. Komut, işlem süresi ve motor sürücüsü kadar sonra çıkışa verilir;
// ardından servo ve motorun kendi gecikmeleri fizikte devreye girer. Her gecikme gerçekten benzetime girer, süs değildir.
import type { AracTanimi, Senaryo } from './tanim.ts';
import { Ucus, kolItkisi, kutleOzellik, G, type Sonuc } from './fizik.ts';
import { ruzgarKur } from './ruzgar.ts';
import { SensorTakimi, varsayilanAnahtarlar, type Anahtarlar, type SensorAdi } from './sensor.ts';
import { DusayKalman, YatayEKF, suzgecVarsayilan, type Tahmin } from './kalman.ts';
import { Kontrolcu, pidVarsayilan, lqrVarsayilan, type PidKazanc, type LqrAyar } from './kontrol.ts';

export type Mod = 'ben' | 'pid' | 'lqr';

export interface PilotGirdisi {
  /** Gaz kolu 0..1 (0 = kapalı). */
  lam: number;
  /** İstenen gimbal açısı (rad); yalnız eğim yardımcısı kapalıyken kullanılır. */
  delta: number;
  /** Eğim yardımcısı: açıkken yön tuşları gimbal yerine istenen EĞİMİ verir, gimbali küçük bir PD döngüsü sürer. */
  yardim: boolean;
  /** Yardımcı açıkken istenen eğim (rad). */
  thRef: number;
}

export interface SimAyar {
  arac: AracTanimi;
  senaryo: Senaryo;
  mod: Mod;
  sw?: Anahtarlar;
  /** aviyonik.donguler içindeki sıra. */
  donguIdx?: number;
  pid?: PidKazanc;
  lqr?: LqrAyar;
  /** Motor tipini senaryodan bağımsız değiştirmek için (kısılabilir / sabit). */
  motorTipi?: AracTanimi['motor']['tip'];
  tohum?: number;
  /** Ortak kontrolcü nesnesi verilirse (LQR çizelgesini yeniden hesaplamamak için) kullanılır. */
  kontrolcu?: Kontrolcu;
}

/** Kaydedilen iz: 20 Hz örneklenmiş kanallar. NaN = o anda ölçüm yok. */
export interface Iz {
  t: number[];
  h: number[];
  hBaro: number[];
  hLazer: number[];
  hHat: number[];
  sH: number[];
  v: number[];
  vHat: number[];
  vRef: number[];
  x: number[];
  xHat: number[];
  vx: number[];
  th: number[];
  thHat: number[];
  w: number[];
  T: number[];
  delta: number[];
  mp: number[];
}
const izKur = (): Iz => ({ t: [], h: [], hBaro: [], hLazer: [], hHat: [], sH: [], v: [], vHat: [], vRef: [], x: [], xHat: [], vx: [], th: [], thHat: [], w: [], T: [], delta: [], mp: [] });

export interface GecikmeKalemi {
  ad: string;
  sure: number;
}

export class Simulasyon {
  readonly a: AracTanimi;
  readonly sen: Senaryo;
  mod: Mod;
  sw: Anahtarlar;
  readonly u: Ucus;
  readonly sens: SensorTakimi;
  readonly dusey: DusayKalman;
  readonly yatay: YatayEKF;
  readonly kont: Kontrolcu | null;
  readonly pilot: PilotGirdisi = { lam: 0, delta: 0, yardim: true, thRef: 0 };
  readonly periyot: number;
  tahmin: Tahmin;
  mpTah: number;
  iz: Iz = izKur();
  /** Son tikteki veri yaşları (s) ve son döngü hesabı. */
  yas: Partial<Record<SensorAdi, number>> = {};
  tikSayisi = 0;
  /** Çıkışa o an verilen komut. */
  aktif = { T: 0, delta: 0 };
  /** Son tikte hesaplanan komut ve çıkışa geçeceği an. */
  son = { T: 0, delta: 0, tUygula: 0, vRef: 0, thRef: 0 };
  private bekleyen: { t: number; T: number; delta: number }[] = [];
  private sonTik = -1;
  private sonKayit = -1;
  private ham = { h: 0, hT: -1, v: 0, th: 0, x: 0, vx: 0, vzG: 0 };
  private hBaroSon = NaN;
  private wSon = 0;
  readonly sureT = { islem: 0 };

  constructor(ay: SimAyar) {
    let a = ay.arac;
    if (ay.motorTipi && ay.motorTipi !== a.motor.tip) a = { ...a, motor: { ...a.motor, tip: ay.motorTipi } };
    this.a = a;
    this.sen = ay.senaryo;
    this.mod = ay.mod;
    this.sw = ay.sw ?? varsayilanAnahtarlar();
    const tohum = ay.tohum ?? ay.senaryo.tohum;
    const ruzgar = ruzgarKur(this.sen.ruzgarOrt, this.sen.ruzgarHamle, this.sen.ruzgarYon, tohum);
    this.u = new Ucus(a, this.sen, { ruzgar, gecikenMotor: this.sw.gecikenMotor });
    this.sens = new SensorTakimi(a, tohum, this.sw);
    const hf = this.u.ayakYuksekligi();
    this.dusey = new DusayKalman(hf, this.sen.hizZ);
    this.yatay = new YatayEKF(this.sen.konumX, this.sen.hizX, this.sen.egim);
    this.mpTah = a.yakit.kutle;
    this.periyot = a.aviyonik.donguler[ay.donguIdx ?? 0] ?? a.aviyonik.donguler[0];
    const p = a.aviyonik.islem;
    this.sureT.islem = p.oku + p.suz + p.kontrol + p.yaz;
    this.kont = ay.mod === 'ben' ? null : (ay.kontrolcu ?? new Kontrolcu(a, ay.mod, ay.pid ?? pidVarsayilan(), ay.lqr ?? lqrVarsayilan()));
    if (this.kont) this.kont.tur = ay.mod === 'lqr' ? 'lqr' : 'pid';
    this.ham = { h: hf, hT: 0, v: this.sen.hizZ, th: this.sen.egim, x: this.sen.konumX, vx: this.sen.hizX, vzG: this.sen.hizZ };
    this.tahmin = this.tahminYaz();
  }

  get t(): number {
    return this.u.s.t;
  }
  get bitti(): boolean {
    return this.u.sonuc !== null;
  }
  get sonuc(): Sonuc | null {
    return this.u.sonuc;
  }

  /** Anahtarlar sonradan değişirse çağrılır. */
  anahtarlariUygula(): void {
    this.sens.sw = this.sw;
    this.u.ort.gecikenMotor = this.sw.gecikenMotor;
  }

  ilerle(sure: number, dt = 0.001): void {
    const n = Math.round(sure / dt);
    for (let i = 0; i < n && !this.u.sonuc; i++) {
      const t = this.u.s.t;
      while (this.bekleyen.length && this.bekleyen[0].t <= t + 1e-12) {
        const b = this.bekleyen.shift()!;
        this.aktif = { T: b.T, delta: b.delta };
      }
      this.u.adim(dt, this.aktif);
      this.sens.ornekle(this.u);
      const tn = this.u.s.t;
      if (this.sonTik < 0 || tn - this.sonTik >= this.periyot - 1e-9) this.tik(tn);
      if (tn - this.sonKayit >= 0.05 - 1e-9 || this.u.sonuc) this.kaydet();
    }
  }

  private tahminYaz(): Tahmin {
    const d = this.dusey;
    const y = this.yatay;
    if (this.sw.kalman) {
      return { h: d.x[0], v: d.x[1], ba: d.x[2], bb: d.x[3], x: y.x[0], vx: y.x[1], th: y.x[2], bg: y.x[3], w: this.wSon, sH: Math.sqrt(d.P[0][0]), sV: Math.sqrt(d.P[1][1]), sX: Math.sqrt(y.P[0][0]), sTh: Math.sqrt(y.P[2][2]) };
    }
    const r = this.ham;
    return { h: r.h, v: r.v, ba: 0, bb: 0, x: r.x, vx: r.vx, th: r.th, bg: 0, w: this.wSon, sH: 0, sV: 0, sX: 0, sTh: 0 };
  }

  private tik(t: number): void {
    const dt = this.sonTik < 0 ? this.periyot : t - this.sonTik;
    this.sonTik = t;
    this.tikSayisi++;
    const a = this.a;
    const sn = a.sensorler;
    const iv = this.sens.oku('ivme', t);
    const ji = this.sens.oku('jiro', t);
    const fU = iv ? iv.d[0] : 0;
    const fN = iv ? iv.d[1] : 0;
    const w = ji ? ji.d[0] : 0;
    this.yas = { ivme: iv ? t - iv.t : undefined, jiro: ji ? t - ji.t : undefined };
    this.wSon = w - (this.sw.kalman ? this.yatay.x[3] : 0);
    const bar = this.sens.yeniOrnekler('baro', t);
    const laz = this.sens.yeniOrnekler('lazer', t);
    const gn = this.sens.yeniOrnekler('gnss', t);
    const yas = (ad: SensorAdi, o?: { t: number }) => {
      if (o) this.yas[ad] = t - o.t;
    };
    yas('baro', bar[bar.length - 1]);
    yas('lazer', laz[laz.length - 1]);
    yas('gnss', gn[gn.length - 1]);
    for (const o of bar) this.hBaroSon = o.d[0];

    if (this.sw.kalman) {
      const q = suzgecVarsayilan;
      const th = this.yatay.x[2];
      this.dusey.tahmin(fU * Math.cos(th) - fN * Math.sin(th), dt, q);
      this.yatay.tahmin(w, fU, fN, dt, q);
      for (const o of bar) this.dusey.baro(o.d[0], sn.baro.sigma ** 2);
      for (const o of laz) this.dusey.lazer(o.d[0] * Math.cos(this.yatay.x[2]), sn.lazer.sigma ** 2 + 1e-4);
      for (const o of gn) {
        this.yatay.konum(o.d[0], sn.gnss.sigma ** 2);
        this.yatay.hiz(o.d[1], sn.gnss.sigmaHiz ** 2);
        this.dusey.hiz(o.d[2], sn.gnss.sigmaHiz ** 2);
      }
      this.tahmin = this.tahminYaz();
    } else {
      // ham yol: süzgeç yok. Yükseklik: lazer varsa lazer, yoksa barometre; hız: GNSS düşey hızı (yoksa yükseklik farkı)
      const r = this.ham;
      r.th += w * dt;
      const yeniH = laz.length ? laz[laz.length - 1].d[0] * Math.cos(r.th) : bar.length ? bar[bar.length - 1].d[0] : NaN;
      const ts = laz.length ? laz[laz.length - 1].t : bar.length ? bar[bar.length - 1].t : -1;
      if (!Number.isNaN(yeniH)) {
        if (!gn.length && r.hT >= 0 && ts > r.hT) r.v = (yeniH - r.h) / (ts - r.hT);
        r.h = yeniH;
        r.hT = ts;
      }
      if (gn.length) {
        const g = gn[gn.length - 1];
        r.x = g.d[0];
        r.vx = g.d[1];
        r.v = g.d[2];
      }
      this.tahmin = this.tahminYaz();
    }

    // komut
    let T: number;
    let delta: number;
    if (this.kont) {
      const k = this.kont.adim(this.tahmin, this.mpTah, dt, t, this.sw.gecikenMotor);
      T = k.T;
      delta = k.delta;
      this.son.vRef = k.vRef;
      this.son.thRef = k.thRef;
    } else {
      T = kolItkisi(a, this.pilot.lam);
      const gm = a.gimbal;
      if (this.pilot.yardim && gm) {
        // Eğim yardımcısı: ters sarkaç saniyede birkaç kat büyür (zaman sabiti ~0,2 s); klavyeyle bu hızda sürülmez.
        // Yardımcı yalnız eğimi tutar; gazı ve nereye eğileceğini yine pilot seçer.
        const m = kutleOzellik(a, this.mpTah).m;
        let d = 1.6 * (this.tahmin.th - this.pilot.thRef) + 0.38 * this.tahmin.w;
        d = T > 1 ? d * Math.min(1.5, Math.max(0.3, (m * G) / T)) : 0;
        delta = Math.min(gm.maks, Math.max(-gm.maks, d));
      } else delta = this.pilot.delta;
    }
    this.mpTah = Math.max(0, this.mpTah - (T / (a.motor.isp * G)) * dt);
    const tU = t + this.sureT.islem + a.aviyonik.surucu;
    this.bekleyen.push({ t: tU, T, delta });
    this.son.T = T;
    this.son.delta = delta;
    this.son.tUygula = tU;
  }

  private kaydet(): void {
    const s = this.u.s;
    const z = this.iz;
    this.sonKayit = s.t;
    const hf = this.u.ayakYuksekligi();
    z.t.push(s.t);
    z.h.push(hf);
    z.hBaro.push(this.hBaroSon);
    z.hLazer.push(this.sens.kayit.lazer && s.t - this.sens.kayit.lazer.t < 0.1 ? this.sens.kayit.lazer.d[0] * Math.cos(s.th) : NaN);
    z.hHat.push(this.tahmin.h);
    z.sH.push(this.tahmin.sH);
    z.v.push(s.vz);
    z.vHat.push(this.tahmin.v);
    z.vRef.push(this.kont ? this.son.vRef : NaN);
    z.x.push(s.x);
    z.xHat.push(this.tahmin.x);
    z.vx.push(s.vx);
    z.th.push(s.th);
    z.thHat.push(this.tahmin.th);
    z.w.push(s.w);
    z.T.push(s.Ta);
    z.delta.push(s.dl);
    z.mp.push(s.mp);
  }

  /** Şu anki kütle özellikleri (HUD için). */
  kutle() {
    return kutleOzellik(this.a, this.u.s.mp);
  }

  /** Sensörden itkiye gecikme yığını (s): panelde canlı gösterilir. */
  gecikmeYigini(yol: 'tutum' | 'itki'): GecikmeKalemi[] {
    const a = this.a;
    const sn = a.sensorler;
    const g = this.sw.gecikenMotor;
    const kal: GecikmeKalemi[] = [];
    if (yol === 'tutum') {
      kal.push({ ad: 'örnekleme (ort.)', sure: 0.5 / sn.jiro.hz }, { ad: 'dönüşüm + veri yolu', sure: sn.jiro.gecikme + sn.jiro.yol });
    } else {
      kal.push({ ad: 'örnekleme (ort.)', sure: 0.5 / sn.baro.hz }, { ad: 'dönüşüm + veri yolu', sure: sn.baro.gecikme + sn.baro.yol });
    }
    kal.push({ ad: 'döngüyü bekleme (ort.)', sure: this.periyot / 2 });
    kal.push({ ad: 'işlemci', sure: this.sureT.islem });
    kal.push({ ad: 'motor sürücü', sure: a.aviyonik.surucu });
    if (yol === 'tutum') kal.push({ ad: 'servo', sure: a.gimbal?.tau ?? 0 });
    else kal.push({ ad: g ? 'motor ölü zaman (geciken)' : 'motor ölü zaman', sure: g ? a.motor.gecikenOluZaman : a.motor.oluZaman }, { ad: g ? 'itki gecikmesi (geciken)' : 'itki gecikmesi', sure: g ? a.motor.gecikenTau : a.motor.tau });
    return kal;
  }

  /** Aynı senaryoda sonuç tablosu satırı. */
  olcum() {
    const s = this.u.sonuc;
    return s ? { vz: s.vz, vx: s.vx, egim: s.egim, mp: s.mp, neden: s.neden, t: s.t, basari: s.basari } : null;
  }
}
