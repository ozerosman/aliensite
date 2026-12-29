// MOTOR, RÖLE, BUZZER, ZENER, 555 MASADA (v0.86.0). Saf hesap: parça → çözücü elemanları, durum cümlesi, uyarılar. Modeller raf-parcalari.ts'te.
import type { Eleman, Tani } from './cozucu.ts';
import type { Iz, Masa, Parca } from './devre.ts';
import { AKTIF_BUZZER, MOTOR, PASIF_BUZZER, ROLE, aktifBuzzerEleman, buzzerSPL, diyotEleman, motorDurum, motorEleman, ne555Eleman, pasifBuzzerEleman, roleEleman } from './raf-parcalari.ts';

export const cokBacakli = (tur: string) => tur === 'ROL' || tur === 'NE';
export const RAF_BACAK: Record<string, string[]> = { ROL: ['bobin', 'bobin', 'COM', 'NO', 'NC'], NE: ['1 GND', '2 TRIG', '3 OUT', '4 RESET', '5 CONT', '6 THRES', '7 DISCH', '8 VCC'] };
/** Yükü: 0 boş mil … 0,99 ağır yük; 1: mil elle tutuluyor */
export const milTutulu = (p: Parca) => (p.poz ?? 0) > 0.985;
/** Bobin akımı kesilince gerilim sonsuza gitmesin: sargının ve gövdenin kaybı uçlara paralel direnç (kabul). */
const KACIS = { ROL: 10e3, MOT: 1e3 };

/** ilk: bu parçanın ilk elemanının listedeki yeri (rölenin kontağı bobini oradan bulur). olcum: direnç ölçülüyor; motor dönmez. */
export function rafEleman(p: Parca, b: number[], yeni: () => number, ilk: number, olcum = false): Eleman[] {
  switch (p.tur) {
    case 'Z': return diyotEleman('1N4733A', b);
    case 'BZ': return p.renk === 'pasif' ? pasifBuzzerEleman(b) : aktifBuzzerEleman(b);
    case 'MOT': return [...motorEleman(b, yeni, p.poz ?? 0, olcum || milTutulu(p)), { t: 'R', a: b[0], b: b[1], r: KACIS.MOT }];
    case 'ROL': return [...roleEleman(b, ilk), { t: 'R', a: b[0], b: b[1], r: KACIS.ROL }];
    case 'NE': { // çıkışın ve boşaltma ucunun akımı 0,01 Ω'luk ara dirençten okunur
      const o = yeni(), d = yeni(), c = b.slice(); c[2] = o; c[6] = d;
      return [...ne555Eleman(c), { t: 'R', a: o, b: b[2], r: 0.01 }, { t: 'R', a: b[6], b: d, r: 0.01 }];
    }
    default: return [];
  }
}

export interface RafHal { cumle: string; /** motor, rad/s */ w?: number; cekili?: boolean; yuksek?: boolean; ses?: { f: number; db: number } }
const y = (x: number, n = 1) => x.toFixed(n).replace('.', ',').replace('-', '−'), mA = (i: number) => (Math.abs(i) >= 1 ? `${y(i, 2)} A` : `${y(i * 1e3, Math.abs(i) < 0.01 ? 1 : 0)} mA`);
const hz = (f: number) => (f >= 1000 ? `${y(f / 1000, 2)} kHz` : f >= 20 ? `${Math.round(f)} Hz` : `${y(f, 2)} Hz`);
/** v, akim: o anki (ya da ortalama) düğüm gerilimleri ve eleman akımları. pasif: pasif buzzer'ın ayrıca hesaplanan sesi. */
export function rafDurumlari(m: Masa, iz: Iz, v: ArrayLike<number>, akim: ArrayLike<number>, hal: (el: number) => boolean, pasif?: Map<string, { f: number; v: number }>): Map<string, RafHal> {
  const o = new Map<string, RafHal>(), K = iz.kurulum, P = iz.periyot;
  for (const p of m.parcalar) {
    const l = K.parcaEl.get(p.id); if (!l?.length) continue; const e0 = l[0];
    if (p.tur === 'MOT') { const d = motorDurum(v, akim, K.devre.el, e0), r = Math.round(d.devir / 10) * 10; o.set(p.id, { w: d.w, cumle: d.devir < 30 ? (Math.abs(d.akim) > 0.02 ? `Dönemiyor: ${mA(Math.abs(d.akim))} çekiyor.` : 'Duruyor.') : `Dakikada ${r.toLocaleString('tr-TR')} tur ${d.yon < 0 ? 'ters yönde ' : ''}dönüyor, ${mA(Math.abs(d.akim))} çekiyor.` }); }
    if (p.tur === 'ROL') { const c = hal(l[1]), i = Math.abs(akim[e0]); o.set(p.id, { cekili: c, cumle: `${c ? 'Çekili: COM ile NO bağlı.' : 'Boşta: COM ile NC bağlı.'} Bobinden ${mA(i)} geçiyor${c || i < 1e-4 ? '' : `, çekmesi için ${mA(ROLE.cek)} lazım`}.` }); }
    if (p.tur === 'Z') { const i = -akim[e0]; o.set(p.id, { cumle: i > 2e-4 ? `Gerilimi ${y(v[K.devre.el[e0].b] - v[K.devre.el[e0].a], 2)} V'ta tutuyor, içinden ${mA(i)} geçiyor.` : i < -2e-4 ? 'Düz bağlı: sıradan diyot gibi iletiyor. Zener ters bağlanır.' : 'Kapalı: gerilim 5,1 V\'a yaklaşmadı.' }); }
    if (p.tur === 'BZ') {
      if (p.renk === 'pasif') { const s = pasif?.get(p.id), db = s && s.v > 0.02 ? buzzerSPL(s.f, s.v) : 0, var_ = !!s && db > 20 && s.f > 20 && s.f < 2e4; o.set(p.id, { ses: var_ ? { f: s.f, db } : undefined, cumle: var_ ? `${hz(s.f)} ile ötüyor, 10 cm'de yaklaşık ${Math.round(db)} dB.` : 'Susuyor. Pasif buzzer değişen gerilim ister: 555 ya da sinyal üreteci.' }); }
      else { const u = v[K.devre.el[e0].a] - v[K.devre.el[e0].b], ot = u > AKTIF_BUZZER.Vesik; o.set(p.id, { ses: ot ? { f: AKTIF_BUZZER.f, db: 80 } : undefined, cumle: ot ? `Ötüyor, ${mA(akim[e0])} çekiyor.` : u < -0.5 ? 'Ters bağlı, ötmez.' : `Susuyor: ${y(u)} V geliyor, 3 V'un üstü lazım.` }); }
    }
    if (p.tur === 'NE') { const h = hal(e0); o.set(p.id, { yuksek: h, cumle: P ? `Çıkışı ${P > 1 ? `${y(P)} saniyede bir` : `saniyede ${1 / P < 20 ? y(1 / P) : Math.round(1 / P)} kez`} açılıp kapanıyor${P > 0.045 ? `. Şu an ${h ? 'yüksek' : 'düşük'}` : ''}.` : `Çıkış ${h ? 'yüksek' : 'düşük'}.` }); }
  }
  return o;
}

export function rafTanilari(m: Masa, iz: Iz, bagliMi: (d: string) => boolean): Tani[] {
  const o: Tani[] = [], K = iz.kurulum, N = iz.kareler.length, ort = (a: number, b: number) => iz.kareler.reduce((t, k) => t + k.v[a] - k.v[b], 0) / Math.max(1, N), ad = (p: Parca) => ({ MOT: 'M', ROL: 'K', NE: 'U', BZ: 'BZ', Z: 'D' } as Record<string, string>)[p.tur] + p.id.replace(/\D+/g, '');
  for (const p of m.parcalar) {
    const d = p.bacak.map((x) => K.dugum(x)!); if (!N || d.some((x) => x === undefined)) continue;
    if (p.tur === 'MOT' && Math.abs(ort(d[0], d[1])) > MOTOR.Vmax * 1.1) o.push({ tur: 'uyari', metin: `${ad(p)}: ${y(Math.abs(ort(d[0], d[1])))} V geliyor. Bu motor en çok 3 V için; uzun sürerse ısınır.` });
    if (p.tur === 'Z') { const e = K.parcaEl.get(p.id)?.[0]; if (e !== undefined) { const i = -iz.kareler.reduce((t, k) => t + k.akim[e], 0) / N; if (i > 0.178) o.push({ tur: 'uyari', metin: `${ad(p)}: ${mA(i)} geçiyor, sınırı 178 mA (1 W). Önüne direnç koy.` }); } }
    if (p.tur === 'BZ' && p.renk === 'pasif' && Math.abs(ort(d[0], d[1])) > PASIF_BUZZER.Vmax) o.push({ tur: 'uyari', metin: `${ad(p)}: 25 V'tan fazlası buna fazla.` });
    if (p.tur === 'ROL' || p.tur === 'MOT') {
      const surucu = m.parcalar.some((q) => (q.tur === 'Q' || q.tur === 'M') && q.bacak.some((x) => K.dugum(x) === d[0] || K.dugum(x) === d[1])), diyot = m.parcalar.some((q) => q.tur === 'D' && new Set([K.dugum(q.bacak[0]), K.dugum(q.bacak[1]), d[0], d[1]]).size === 2);
      if (surucu && !diyot) o.push({ tur: 'uyari', metin: `${ad(p)}: uçlarına ters bir diyot koy (çizgili ucu artıya). Yoksa akım kesilince bobin yüksek gerilim üretir, gerçekte transistör bozulur.` });
    }
    if (p.tur === 'NE') {
      const u = ort(d[7], d[0]); if (!bagliMi(p.bacak[7]) || !bagliMi(p.bacak[0])) o.push({ tur: 'bilgi', metin: `${ad(p)}: önce 8'i artıya, 1'i eksiye bağla.` });
      else if (u < 4.5) o.push({ tur: 'uyari', metin: `${ad(p)}: ${y(u)} V geliyor, en az 4,5 V ister.` }); else if (u > 16) o.push({ tur: 'uyari', metin: `${ad(p)}: ${y(u)} V geliyor, en çok 16 V kaldırır.` });
      else if (!bagliMi(p.bacak[3])) o.push({ tur: 'bilgi', metin: `${ad(p)}: 4 (RESET) boşta. Artıya bağla, yoksa çıkış hep düşük kalır.` });
    }
  }
  return o;
}
