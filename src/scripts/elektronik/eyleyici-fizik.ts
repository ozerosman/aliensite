// EYLEYİCİ AİLESİNİN HESABI (v0.55.0): röle, DC motor, servo, buzzer, hoparlör. Saf sayı işi: Three.js ve DOM yok,
// testler (tests/eyleyici.test.ts) doğrudan bunu çağırır. Geometri: eyleyici.aile.ts. Veri: eyleyici.tanim.ts.
// Hepsinde aynı fikir: akım bir alan kurar, alan bir parçayı iter. Her değer SI birimindedir; "tipik" yazan sayı datasheet'te yok.
import { birimYaz, ondalik } from './direnc-fizik.ts';

export { ondalik };
export const TAU = 2 * Math.PI;
export const sinirla = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const akimYaz = (i: number) => birimYaz(i, 'A');
export const voltYaz = (v: number) => birimYaz(v, 'V');
export const saniyeYaz = (t: number) => birimYaz(t, 's');
export const wattYaz = (p: number) => birimYaz(p, 'W');
export const julYaz = (e: number) => birimYaz(e, 'J');
export const torkYaz = (t: number) => birimYaz(t, 'N·m');
export const KGFCM = 0.0980665; // 1 kgf·cm = 0,098 N·m

// ================================================================ 1. RÖLE
/**
 * Songle SRD-05VDC-SL-C (5 V bobin, 1 C kontak). Datasheet: anma gerilimi 5 V, bobin direnci 70 Ω (±%10), anma akımı 71,4 mA,
 * çekme gerilimi ≤ %75, bırakma gerilimi ≥ %10, çalışma ≤ 10 ms, bırakma ≤ 5 ms, kontak 10 A / 250 VAC ya da 30 VDC.
 * Datasheet'te OLMAYAN (tipik değer): bobin endüktansı ve armatür yolunun süresi. Endüktansı benzer bir rölenin
 * kataloğundaki orandan aldım (60 Ω'luk bobinde armatür açıkken 0,05 H, kapalıyken 0,11 H; 70 Ω'a ölçekli).
 */
export const ROLE = {
  ad: 'Songle SRD-05VDC-SL-C',
  Vanma: 5, R: 70, cekme: 0.75, birakma: 0.1,
  La: 0.058, Lk: 0.128,
  tMek: 0.0025, tMekBirak: 0.0009,
  Vf: 0.75, Vz: 12, Vkir: 45, Cp: 50e-12,
} as const;
export type RoleDevre = 'yok' | 'diyot' | 'zener';
export const ROLE_DEVRELER: { id: RoleDevre; ad: string }[] = [
  { id: 'yok', ad: 'Diyot yok' },
  { id: 'diyot', ad: 'Diyot (1N4007)' },
  { id: 'zener', ad: 'Diyot + 12 V Zener' },
];
export const roleCekmeAkimi = () => (ROLE.cekme * ROLE.Vanma) / ROLE.R;
export const roleBirakmaAkimi = () => (ROLE.birakma * ROLE.Vanma) / ROLE.R;
/** Armatür konumuna göre endüktans: x = 0 açık (hava aralığı büyük), x = 1 kapalı (demir yol kapanmış) */
export const roleL = (x: number) => ROLE.La + (ROLE.Lk - ROLE.La) * x;
/** Anahtar açılınca bobin uçlarında akımı döndüren gerilim: akım bu gerilimle düşer (L di/dt = −R i − Vc) */
export function roleKelepce(devre: RoleDevre, Vs: number): number {
  return devre === 'yok' ? Math.max(ROLE.Vkir - Vs, 0) : devre === 'diyot' ? ROLE.Vf : ROLE.Vz + ROLE.Vf;
}
/** Anahtar açıldığı anda düğüm gerilimi (transistörün ya da anahtarın gördüğü): Vs + Vc. Diyot yokken kırılma gerilimiyle sınırlı. */
export const roleDugum = (devre: RoleDevre, Vs: number) => Vs + roleKelepce(devre, Vs);
/** Kelepçe olmasaydı, yalnız parazit sığa Cp ile bobinin kurduğu salınımın tepe gerilimi: Vs + √(Vs² + L I0² / Cp) */
export const roleTeorikTepe = (Vs: number, L: number, I0: number, Cp: number) => Vs + Math.sqrt(Vs * Vs + (L * I0 * I0) / Cp);

export interface RoleSonuc {
  t: number[]; i: number[]; x: number[]; v: number[];
  /** armatür kapanmaya başladığı an (i ≥ çekme akımı) ve tam kapandığı an; yoksa NaN */
  tCekme: number; tKapandi: number;
  /** anahtar açıldığı an ve bu andaki akım */
  tKapa: number; I0: number;
  /** armatür bırakmaya başladığı an (i < bırakma akımı) ve tam açıldığı an; yoksa NaN */
  tBirak: number; tAcildi: number;
  /** akımın en düşük olduğu çentik (armatür hareket ederken) ve değeri: λ = L·i neredeyse korunur, L artınca i düşer */
  centikI: number; centikT: number;
  /** kelepçede ısıya dönen enerji ve düğümün tepe gerilimi */
  Ekelepce: number; Vtepe: number; Edepo: number;
}
/**
 * Bobinin açma–kapama döngüsü, gerçek zamanda. Akı bağı λ = L(x)·i durumudur: dλ/dt = V − R i (anahtar kapalı),
 * dλ/dt = −R i − Vc (anahtar açık, kelepçe iletirken). Armatür i ≥ I_çekme olunca t_mek sürede kapanır, i < I_bırakma olunca t_mek_bırak sürede açılır.
 * Armatür hareket ederken L büyür, λ yaklaşık sabit kaldığı için akım küçülür: gerçek rölelerin akım izindeki çentik.
 */
export function roleDongu(Vs: number, devre: RoleDevre, tKapa: number, tSon: number, dt = 2e-6): RoleSonuc {
  const Ic = roleCekmeAkimi(), Ib = roleBirakmaAkimi(), Vc = roleKelepce(devre, Vs);
  const t: number[] = [], ii: number[] = [], xx: number[] = [], vv: number[] = [];
  let lam = 0, x = 0, hedef = 0, tHareket = -1, x0 = 0;
  let tCekme = NaN, tKapandi = NaN, tBirak = NaN, tAcildi = NaN, I0 = 0, Ek = 0, cI = Infinity, cT = NaN, Vtepe = Vs, Edepo = 0, kapandiMi = false;
  const yumus = (u: number) => u * u * (3 - 2 * u);
  const n = Math.round(tSon / dt), nk = Math.round(tKapa / dt);
  for (let k = 0; k <= n; k++) {
    const zaman = k * dt, acik = k >= nk;
    // armatür: hedef değişince o andaki konumdan hedefe kayar
    if (hedef === 1 && tHareket >= 0) x = x0 + (1 - x0) * yumus(Math.min(1, (zaman - tHareket) / ROLE.tMek));
    else if (hedef === 0 && tHareket >= 0) x = x0 * (1 - yumus(Math.min(1, (zaman - tHareket) / ROLE.tMekBirak)));
    const L = roleL(x);
    let i = lam / L;
    // anahtar açılırken akımın o ana kadarki değerini kaydet
    if (k === nk) { I0 = i; Edepo = 0.5 * L * i * i; }
    // armatür kararı
    if (hedef === 0 && i >= Ic && !(zaman > tKapa)) { hedef = 1; x0 = x; tHareket = zaman; if (Number.isNaN(tCekme)) tCekme = zaman; }
    if (hedef === 1 && x >= 0.9999 && Number.isNaN(tKapandi)) { tKapandi = zaman; kapandiMi = true; }
    if (hedef === 1 && acik && kapandiMi && i < Ib) { hedef = 0; x0 = x; tHareket = zaman; if (Number.isNaN(tBirak)) tBirak = zaman; }
    if (hedef === 0 && !Number.isNaN(tBirak) && x <= 1e-4 && Number.isNaN(tAcildi)) tAcildi = zaman;
    // armatür hareketi sırasında akımın çentiği
    if (!acik && !Number.isNaN(tCekme) && zaman >= tCekme && zaman <= tCekme + ROLE.tMek * 1.5 && i < cI) { cI = i; cT = zaman; }
    // düğüm gerilimi
    let v = 0;
    if (acik) { v = i > 0 ? Vs + Vc : Vs; if (i > 0) Vtepe = Math.max(Vtepe, Vs + Vc); }
    t.push(zaman); ii.push(Math.max(i, 0)); xx.push(x); vv.push(v);
    // bir sonraki adım
    if (!acik) lam += (Vs - ROLE.R * i) * dt;
    else if (lam > 0) { lam += (-ROLE.R * i - Vc) * dt; if (lam < 0) lam = 0; Ek += Vc * Math.max(i, 0) * dt; }
  }
  // çentik: yükselişin tepesinden sonraki en düşük akımın, çekme anındaki akıma göre düşüşü anlamlı değilse çentik yok say
  return { t, i: ii, x: xx, v: vv, tCekme, tKapandi, tKapa, I0, tBirak, tAcildi, centikI: Number.isFinite(cI) ? cI : NaN, centikT: cT, Ekelepce: Ek, Vtepe, Edepo };
}
/** Çalışma süresi: anahtar kapanınca armatürün tam kapanmasına kadar. Bırakma süresi: anahtar açılınca armatürün tam açılmasına kadar. */
export const roleSureleri = (s: RoleSonuc) => ({ calisma: s.tKapandi, birakma: s.tAcildi - s.tKapa });

// ================================================================ 2. DC MOTOR
/**
 * Mabuchi FA-130RA-2270 (datasheet, 1,5 V anma): boştaki hız 9100 rpm, boşta akım 0,20 A, en verimli noktada 6990 rpm, 0,66 A, 0,59 mN·m,
 * 0,43 W, duruş (stall) torku 2,55 mN·m, duruş akımı 2,20 A. Çalışma aralığı 1,5–3,0 V.
 * Bu ikisinden: sargı direnci R = V/I_duruş; geri-EMK sabiti ke = (V − I0 R)/ω0 ve SI'da kt = ke; sürtünme torku T_s = kt·I0.
 * Rotor eylemsizliği datasheet'te yok: J ≈ 1·10⁻⁷ kg·m² (tipik 130 boyu motor için büyüklük mertebesi).
 */
export const MOTOR = {
  ad: 'Mabuchi FA-130RA-2270',
  Vn: 1.5, rpm0: 9100, I0: 0.2, Idur: 2.2, Tdur: 2.55e-3,
  rpmV: 6990, IV: 0.66, TV: 0.59e-3, PV: 0.43,
  J: 1e-7, Vmin: 1.5, Vmax: 3,
} as const;
export const motorSabit = () => {
  const R = MOTOR.Vn / MOTOR.Idur, w0 = (MOTOR.rpm0 * TAU) / 60, ke = (MOTOR.Vn - MOTOR.I0 * R) / w0;
  return { R, w0, ke, kt: ke, Ts: ke * MOTOR.I0 };
};
export const rpmden = (w: number) => (w * 60) / TAU;
export interface MotorDurgun { w: number; i: number; Tmil: number; Pcikis: number; Pgiris: number; verim: number; emk: number; durdu: boolean; Tdurus: number; Pisi: number }
/** Dengede: yük torku T_y (mil üzerinde). Çıkış torku kt·i − T_sürtünme. Duruş torkunu aşan yükte mil durur ve akım V/R olur. */
export function motorDurgun(V: number, Ty: number): MotorDurgun {
  const { R, ke, kt, Ts } = motorSabit();
  const Tdurus = kt * (V / R) - Ts; // gerilim altında milin verebileceği en büyük tork
  const durdu = Ty >= Tdurus || V <= 0;
  const i = durdu ? V / R : (Ty + Ts) / kt;
  const w = durdu ? 0 : Math.max(0, (V - R * i) / ke);
  const Pc = Ty * w, Pg = V * i;
  return { w, i, Tmil: durdu ? Math.max(Tdurus, 0) : Ty, Pcikis: Pc, Pgiris: Pg, verim: Pg > 0 ? Pc / Pg : 0, emk: ke * w, durdu, Tdurus, Pisi: i * i * R };
}
/** Kalkış: sabit yük torkunda ω(t) = ω_dengede·(1 − e^{−t/τm}), τm = J·R/(ke·kt); akım i = (V − ke ω)/R. Eylemsizlik çarpanı k ile (rotor + yük). */
export function motorKalkis(V: number, Ty: number, k: number, t: number): { w: number; i: number; wDeng: number; tau: number; iDeng: number } {
  const { R, ke, kt, Ts } = motorSabit();
  const wD = Math.max(0, (V - (R * (Ty + Ts)) / kt) / ke);
  const tau = (MOTOR.J * k * R) / (ke * kt);
  const w = wD * (1 - Math.exp(-t / tau));
  return { w, i: (V - ke * w) / R, wDeng: wD, tau, iDeng: wD > 0 ? (V - ke * wD) / R : V / R };
}

// ================================================================ 3. SERVO
/**
 * TowerPro SG90 (datasheet ve satıcı sayfaları): 4,8–6 V, tork 1,8 kgf·cm (4,8 V) ve 2,4 kgf·cm (6 V), hız 0,12 s/60° (4,8 V) ve 0,10 s/60° (6 V),
 * darbe periyodu ≈ 20 ms, darbe genişliği 0,5–2,4 ms ≈ 180°, ölü bant 10 µs. Kaynaklar arasında tork 1,2–1,8 ve hız 0,10–0,12 arasında farklı yazıyor;
 * burada 4,8 V için 1,8 kgf·cm ve 0,12 s/60° aldım. Denetleyici kazancı ve mil eylemsizliği datasheet'te yok (tipik).
 */
export const SERVO = {
  ad: 'TowerPro SG90',
  wMin: 0.5e-3, wMax: 2.4e-3, aralik: 180, periyot: 20e-3, olu: 10e-6,
  Kp: 11.5, J: 3e-5,
} as const;
export const servoTork = (V: number) => (1.8 + ((sinirla(V, 4.8, 6) - 4.8) / 1.2) * 0.6) * KGFCM;
export const servoHiz = (V: number) => (Math.PI / 3) / (0.12 + ((sinirla(V, 4.8, 6) - 4.8) / 1.2) * (0.1 - 0.12));
/** Darbe genişliğinden hedef açı (derece) ve tersi */
export const darbedenAci = (w: number) => sinirla(((w - SERVO.wMin) / (SERVO.wMax - SERVO.wMin)) * SERVO.aralik, 0, SERVO.aralik);
export const acidanDarbe = (a: number) => SERVO.wMin + (a / SERVO.aralik) * (SERVO.wMax - SERVO.wMin);
export const servoOluAci = () => (SERVO.olu / (SERVO.wMax - SERVO.wMin)) * SERVO.aralik;
export interface ServoSonuc { t: number[]; aci: number[]; tork: number[]; hedef: number; son: number; hata: number; tOturma: number; yetmedi: boolean }
/**
 * Tek eksenli servo: potansiyometre açıyı ölçer, hata Kp ile sürücüye çevrilir (|u| ≤ 1), motor tork–hız doğrusu üzerinde çalışır:
 * τ = u·τ_duruş·(1 − sgn(u)·ω/ω_boş). Mil torku J θ'' = τ − T_yük, yük torku açıyı küçültmeye çalışır (örneğin kolun ağırlığı).
 */
export function servoBasamak(a0: number, aHedef: number, V: number, Tyuk: number, tSon = 1, dt = 1e-4): ServoSonuc {
  const ts = servoTork(V), wnl = servoHiz(V), hedef = (aHedef * Math.PI) / 180, olu = (servoOluAci() * Math.PI) / 180;
  let th = (a0 * Math.PI) / 180, w = 0;
  const t: number[] = [], aci: number[] = [], tork: number[] = [];
  const n = Math.round(tSon / dt);
  for (let k = 0; k <= n; k++) {
    const e = hedef - th;
    const u = Math.abs(e) <= olu ? 0 : sinirla(SERVO.Kp * e, -1, 1);
    const tm = u * ts * (1 - Math.sign(u) * (w / wnl));
    const tmS = sinirla(tm, -ts, ts);
    const a = (tmS - Tyuk - 0.002 * w) / SERVO.J; // 0,002 N·m·s/rad: dişli sürtünmesi (tipik)
    if (k % 10 === 0) { t.push(k * dt); aci.push((th * 180) / Math.PI); tork.push(tmS); }
    w += a * dt; th += w * dt;
    if (th < 0) { th = 0; w = Math.max(w, 0); }
    if (th > Math.PI) { th = Math.PI; w = Math.min(w, 0); }
  }
  const son = aci[aci.length - 1], hata = aHedef - son;
  let tO = NaN;
  for (let k = aci.length - 1; k >= 0; k--) if (Math.abs(aci[k] - son) > 2) { tO = t[Math.min(k + 1, t.length - 1)]; break; }
  if (Number.isNaN(tO)) tO = 0;
  return { t, aci, tork, hedef: aHedef, son, hata, tOturma: tO, yetmedi: Math.abs(hata) > 10 };
}
/** Yükün altında çalışma noktası: sürücü doyunca (u = 1) tutabileceği en büyük tork duruş torkudur */
export const servoTutar = (V: number, Tyuk: number) => Tyuk < servoTork(V);

// ================================================================ 4. BUZZER (piezo, dışarıdan sürülen)
/**
 * Murata PKM13EPYH4000-A0: ø12,6 mm, 4 kHz rezonans, sığa 5,5 nF, 70 dB (10 cm'de, 1,5 V zero-peak sinyalle), dışarıdan sürülen (pasif).
 * Rezonansın keskinliği (Q) datasheet'te sayı olarak yok: Q = 8 temsilî bir değerdir. Gerilim sınırı kaynaklarda 25–30 V arası.
 */
export const BUZZER = { ad: 'Murata PKM13EPYH4000-A0', f0: 4000, C: 5.5e-9, SPL0: 70, V0: 1.5, uzak: 0.1, Q: 8, Vmax: 25 } as const;
/** Diyafram genliği, rezonansta 1 olacak biçimde: (1/Q) / √((1 − r²)² + (r/Q)²), r = f/f0 */
export function buzzerGenlik(f: number, Q: number = BUZZER.Q): number {
  const r = f / BUZZER.f0;
  return 1 / Q / Math.sqrt((1 - r * r) ** 2 + (r / Q) ** 2);
}
/** Ses basıncı yaklaşığı: rezonansta datasheet değeri, gerilimle 20·log(V/1,5), frekansla diyafram genliğiyle orantılı varsayılır */
export const buzzerSPL = (f: number, Vtepe: number, Q: number = BUZZER.Q) => BUZZER.SPL0 + 20 * Math.log10(Vtepe / BUZZER.V0) + 20 * Math.log10(buzzerGenlik(f, Q));
/** Kare dalgayla sürülürken sığayı her periyotta şarj–deşarj etmenin gücü: P = C V² f */
export const buzzerGuc = (V: number, f: number) => BUZZER.C * V * V * f;
/** Sığa akımının tepesi, kaynak direnci Rk ile: I = V/Rk (kare dalganın kenarında) */
export const buzzerTepeAkim = (V: number, Rk: number) => V / Rk;

// ================================================================ 5. HOPARLÖR
/**
 * Dayton Audio CE32A-8 (spec sheet, 5/2023): Re 7,01 Ω, Le 0,29 mH, Fs 273,9 Hz, Qms 2,84, Qes 1,25, Qts 0,87, Mms 0,49 g, Cms 0,68 mm/N,
 * Sd 3,917 cm², BL 2,2 T·m, Xmax 0,7 mm, 2 W RMS, 4 W en çok, SPL ≈ 77,9 dB. Mekanik direnç Rms, Qms'ten çıkar: Rms = √(Mms/Cms)/Qms.
 */
export const HOPARLOR = { ad: 'Dayton Audio CE32A-8', Re: 7.01, Le: 0.29e-3, Fs: 273.9, Qms: 2.84, Qes: 1.25, Mms: 0.49e-3, Cms: 0.68e-3, Sd: 3.917e-4, BL: 2.2, Xmax: 0.7e-3, Prms: 2, SPL: 77.9 } as const;
export const hoparlorRms = () => Math.sqrt(HOPARLOR.Mms / HOPARLOR.Cms) / HOPARLOR.Qms;
interface Kar { re: number; im: number }
const kBol = (a: Kar, b: Kar): Kar => { const d = b.re * b.re + b.im * b.im; return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d }; };
const kBuyuk = (a: Kar) => Math.hypot(a.re, a.im);
/** Mekanik empedans Zm = Rms + jωMms + 1/(jωCms) (N·s/m) */
const Zm = (f: number): Kar => { const w = TAU * f; return { re: hoparlorRms(), im: w * HOPARLOR.Mms - 1 / (w * HOPARLOR.Cms) }; };
/** Giriş empedansı: Z = Re + jωLe + BL²/Zm. Mekanik rezonans, elektrik tarafında bir tepe olarak görünür. */
export function hoparlorZ(f: number): Kar {
  const w = TAU * f, b = kBol({ re: HOPARLOR.BL ** 2, im: 0 }, Zm(f));
  return { re: HOPARLOR.Re + b.re, im: w * HOPARLOR.Le + b.im };
}
export const hoparlorZbuyukluk = (f: number) => kBuyuk(hoparlorZ(f));
/** V (tepe) uygulanınca: akım, kuvvet BL·i ve koninin hız ve yer değiştirme genlikleri (tepe değerler) */
export function hoparlorYanit(f: number, Vtepe: number): { i: number; F: number; v: number; x: number; Z: number; faz: number } {
  const z = hoparlorZ(f), Zb = kBuyuk(z), i = Vtepe / Zb, F = HOPARLOR.BL * i, v = F / kBuyuk(Zm(f));
  return { i, F, v, x: v / (TAU * f), Z: Zb, faz: Math.atan2(z.im, z.re) };
}
/** Ortalama elektrik gücü (V etkin): P = V²·Re{Z}/|Z|² */
export function hoparlorGuc(f: number, Vetkin: number): number {
  const z = hoparlorZ(f);
  return (Vetkin * Vetkin * z.re) / (z.re * z.re + z.im * z.im);
}
/** Doğru akımda: i = V/Re, bobin hep ısınır, koni statik olarak x = BL·i·Cms kadar kayar ve orada kalır */
export const hoparlorDC = (V: number) => ({ i: V / HOPARLOR.Re, isi: (V * V) / HOPARLOR.Re, x: (HOPARLOR.BL * (V / HOPARLOR.Re)) * HOPARLOR.Cms });
export const rezonansHz = () => 1 / (TAU * Math.sqrt(HOPARLOR.Mms * HOPARLOR.Cms));
