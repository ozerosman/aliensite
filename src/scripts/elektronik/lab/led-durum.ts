// LED DURUMU VE PARLAKLIK (v0.73.0). Saf hesap; DOM ve Three yok.
//
// Göz ortalamayı görür: parlaklık ileri akımın tam periyotlardaki ortalamasından hesaplanır, osiloskop ayarı onu değiştirmez
// (ters akım sayılmaz). goreliParlaklik 20 mA'de 1 verir; ekrandaki parlaklık 1'de kesilir ve küçük akımlar
// seçilebilsin diye 1/2,2 gama üssü alınır.
//
// Yanma eşiği (60 mA ortalama ileri akım) bir **kabul**dür: gerçekte LED'in bozulması gövde ısınmasına ve
// aşırı akımın süresine bağlıdır.
import type { Tani } from './cozucu.ts';
import { adP, osiloskopCoz, type Iz, type Masa, type Parca } from './devre.ts';
import { AKIM_SINIR, cipBul, goreliParlaklik } from '../led-fizik.ts';
import { muhendis } from './olcu.ts';

export type LedHal = 'sonuk' | 'yaniyor' | 'fazla' | 'yanik';

/** Ortalama ileri akım yanma eşiği (A): kabul edilen sabit eşik (gerçekte ısı ve süre belirler). */
export const AKIM_YANMA = 0.06;
/** Bu eşik altındaki kaçak/gürültü akımı sönük sayılır (50 µA). */
export const AKIM_SONUK = 5e-5;
/** Küçük akımların ekranda seçilebilmesi için gama üssü (1 / 2,2). */
export const PARLAKLIK_GAMA = 1 / 2.2;

export interface LedDurum {
  /** Pencere boyunca ortalama ileri akım (A; ters akım 0 sayılır). */
  ort: number;
  /** Pencere boyunca en büyük ileri akım (A). */
  tepe: number;
  /** Ekranda gösterilecek 0…1 parlaklık (yanık, sönük ya da görünmez çipte 0). */
  parlaklik: number;
  durum: LedHal;
}

const akimYaz = (a: number): string =>
  muhendis(a, 'A', 3)
    .replace('.', ',')
    .replace(/,(\d*?)0+ /, (_x, k) => (k ? `,${k} ` : ' '));

/**
 * Bir LED için çözülen penceredeki akım örneklerinden ortalama ileri akım, tepe akımı,
 * 0…1 parlaklık ve çalışma durumunu hesaplar.
 */
export function ledDurumHesapla(
  ornekler: ArrayLike<number>,
  opts: { yanik?: boolean; gorunur?: boolean } = {},
): LedDurum {
  const gorunur = opts.gorunur !== false;
  if (opts.yanik) {
    return { ort: 0, tepe: 0, parlaklik: 0, durum: 'yanik' };
  }
  const n = ornekler.length;
  let toplam = 0;
  let tepe = 0;
  for (let i = 0; i < n; i++) {
    const a = ornekler[i];
    if (a > 0) {
      toplam += a;
      if (a > tepe) tepe = a;
    }
  }
  return ledDurumAkimdan(n > 0 ? toplam / n : 0, tepe, gorunur);
}

/** Ortalama ve tepe ileri akımdan durum ve parlaklık. */
export function ledDurumAkimdan(ort: number, tepe: number, gorunur: boolean): LedDurum {
  if (ort > AKIM_YANMA) {
    return { ort, tepe, parlaklik: 0, durum: 'yanik' };
  }
  if (ort > AKIM_SINIR) {
    return { ort, tepe, parlaklik: gorunur ? 1 : 0, durum: 'fazla' };
  }
  if (ort > AKIM_SONUK) {
    const g = Math.min(1, goreliParlaklik(ort));
    const parlaklik = gorunur ? Math.pow(g, PARLAKLIK_GAMA) : 0;
    return { ort, tepe, parlaklik, durum: 'yaniyor' };
  }
  return { ort, tepe, parlaklik: 0, durum: 'sonuk' };
}

/** Çözülmüş izden masadaki her LED'in durumunu hesaplar. LED yoksa boş harita döner. */
export function ledDurumlari(m: Masa, iz: Iz): Map<string, LedDurum> {
  const sonuc = new Map<string, LedDurum>();
  for (const p of m.parcalar) {
    if (p.tur !== 'LED') continue;
    const cip = cipBul(p.renk ?? 'kirmizi');
    if (p.yanik) {
      sonuc.set(p.id, { ort: 0, tepe: 0, parlaklik: 0, durum: 'yanik' });
      continue;
    }
    const elIdx = iz.kurulum.parcaEl.get(p.id)?.[0];
    if (elIdx === undefined || !iz.ileri.ort.length) {
      sonuc.set(p.id, { ort: 0, tepe: 0, parlaklik: 0, durum: 'sonuk' });
      continue;
    }
    sonuc.set(p.id, ledDurumAkimdan(iz.ileri.ort[elIdx], iz.ileri.tepe[elIdx], cip.gorunur));
  }
  return sonuc;
}

/** Fazla akım ya da yanık LED için Türkçe tanı iletileri. */
export function ledTanilari(
  m: Masa,
  durumlar: Map<string, LedDurum>,
  yeniYananAkim?: Map<string, number>,
): Tani[] {
  const o: Tani[] = [];
  for (const p of m.parcalar) {
    if (p.tur !== 'LED') continue;
    const d = durumlar.get(p.id);
    if (!d) continue;
    const ad = adP(p);
    if (d.durum === 'fazla') {
      o.push({
        tur: 'uyari',
        metin: `${ad}: ${akimYaz(d.ort)} geçiyor, sınır 30 mA. Seri dirençle azalt.`,
      });
    } else if (d.durum === 'yanik') {
      const yananI = yeniYananAkim?.get(p.id) ?? (d.ort > AKIM_YANMA ? d.ort : 0);
      const metin = yananI > 0
        ? `${ad} yandı: ${akimYaz(yananI)} geçti (kabul edilen sınır 60 mA; gerçekte ısı ve süre belirler). Parçaya tıklayıp "Yenisini tak" ile değiştir.`
        : `${ad} yanık: açık devre (kabul edilen yanma sınırı 60 mA; gerçekte ısı ve süre belirler). Parçaya tıklayıp "Yenisini tak" ile değiştir.`;
      o.push({ tur: 'hata', metin });
    }
  }
  return o;
}

export interface LedCozum {
  iz: Iz;
  durumlar: Map<string, LedDurum>;
  tani: Tani[];
  yeniYanan: Parca[];
}

/**
 * Devreyi osiloskopCoz ile çözer; LED varsa akımlarına bakar.
 * Yeni yanan LED olursa kalıcı olarak `p.yanik = true` işaretler ve devreyi açık devre hâliyle
 * en fazla bir kez daha çözer (döngüye girmez). LED'siz devrelerde ek iş yapmaz.
 */
export function devreLedIleCoz(m: Masa): LedCozum {
  let iz = osiloskopCoz(m);
  if (!m.parcalar.some((p) => p.tur === 'LED')) {
    return { iz, durumlar: new Map(), tani: [], yeniYanan: [] };
  }
  let durumlar = ledDurumlari(m, iz);
  const yeniYanan: Parca[] = [];
  const yeniYananAkim = new Map<string, number>();
  for (const p of m.parcalar) {
    if (p.tur !== 'LED' || p.yanik) continue;
    const d = durumlar.get(p.id);
    if (d && d.durum === 'yanik') {
      p.yanik = true;
      yeniYanan.push(p);
      yeniYananAkim.set(p.id, d.ort);
    }
  }
  if (yeniYanan.length) {
    iz = osiloskopCoz(m);
    durumlar = ledDurumlari(m, iz);
  }
  return { iz, durumlar, tani: ledTanilari(m, durumlar, yeniYananAkim), yeniYanan };
}
