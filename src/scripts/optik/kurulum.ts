// Optik tezgâhının eleman kataloğu ve hazır kurulumları (v0.28.0). Kaydırıcılar buradan üretilir.
import type { Eleman, Tip } from './optik.ts';
export interface Ayar { k: string; ad: string; min?: number; max?: number; adim?: number; birim?: string; sec?: [string, string][]; bas: number | string; /** başka bir ayarın değerine bağlı görünürlük */ kosul?: [string, string] }
const RENK: Ayar[] = [{ k: 'renk', ad: 'Işık', sec: [['tek', 'Tek renk'], ['beyaz', 'Beyaz']], bas: 'tek' }, { k: 'nm', ad: 'Dalga boyu', min: 420, max: 680, adim: 1, birim: 'nm', bas: 588, kosul: ['renk', 'tek'] }];
const SAY: Ayar[] = [{ k: 'n', ad: 'Işın sayısı', min: 3, max: 21, adim: 2, bas: 9 }, { k: 'demet', ad: 'Demet', sec: [['duz', 'Masa düzleminde'], ['uc', 'Üç boyutlu']], bas: 'duz' }];
const CAM: Ayar = { k: 'cam', ad: 'Madde', sec: [['bk7', 'BK7'], ['sf11', 'SF11'], ['su', 'Su']], bas: 'bk7' };
export const TIPLER: Record<Tip, { ad: string; ayar: Ayar[] }> = {
  paralel: { ad: 'Paralel demet', ayar: [...RENK, { k: 'en', ad: 'Genişlik', min: 0.2, max: 9, adim: 0.1, birim: 'cm', bas: 4 }, ...SAY] },
  nokta: { ad: 'Nokta kaynak', ayar: [...RENK, { k: 'aci', ad: 'Yayılma', min: 2, max: 80, adim: 1, birim: '°', bas: 16 }, ...SAY] },
  nesne: { ad: 'Nesne (ok)', ayar: [{ k: 'boy', ad: 'Boy', min: 0.3, max: 4, adim: 0.1, birim: 'cm', bas: 1.5 }, ...SAY.map((a) => (a.k === 'n' ? { ...a, bas: 5 } : a))] },
  mercek: { ad: 'Mercek', ayar: [{ k: 'f', ad: 'Odak uzaklığı', min: -40, max: 40, adim: 0.5, birim: 'cm', bas: 12 }, { k: 'cap', ad: 'Çap', min: 1, max: 8, adim: 0.1, birim: 'cm', bas: 5 }, { k: 'bicim', ad: 'Biçim', sec: [['iki', 'İki yüzü eşit'], ['duz-sag', 'Düz yüzü sağda'], ['duz-sol', 'Düz yüzü solda']], bas: 'iki' }, CAM] },
  ayna: { ad: 'Düz ayna', ayar: [{ k: 'cap', ad: 'Çap', min: 0.6, max: 8, adim: 0.1, birim: 'cm', bas: 5 }] },
  cukur: { ad: 'Çukur ayna', ayar: [{ k: 'f', ad: 'Odak uzaklığı', min: 3, max: 45, adim: 0.5, birim: 'cm', bas: 15 }, { k: 'cap', ad: 'Çap', min: 1, max: 12, adim: 0.1, birim: 'cm', bas: 8 }, { k: 'yuzey', ad: 'Yüzey', sec: [['kure', 'Küre'], ['parabol', 'Parabol']], bas: 'kure' }] },
  prizma: { ad: 'Prizma', ayar: [{ k: 'kenar', ad: 'Kenar', min: 2, max: 9, adim: 0.1, birim: 'cm', bas: 6 }, { k: 'tepe', ad: 'Tepe açısı', min: 20, max: 90, adim: 1, birim: '°', bas: 60 }, { ...CAM, bas: 'sf11' }] },
  blok: { ad: 'Blok', ayar: [{ k: 'boy', ad: 'Boy', min: 1, max: 45, adim: 0.5, birim: 'cm', bas: 12 }, { k: 'en', ad: 'En', min: 0.4, max: 8, adim: 0.1, birim: 'cm', bas: 4 }, CAM] },
  damla: { ad: 'Su damlası', ayar: [{ k: 'r', ad: 'Yarıçap', min: 1, max: 5, adim: 0.1, birim: 'cm', bas: 3.5 }, { k: 'ic', ad: 'İç yansıma', min: 0, max: 2, adim: 1, bas: 1 }] },
  bolucu: { ad: 'Işın bölücü', ayar: [{ k: 'cap', ad: 'Çap', min: 1, max: 8, adim: 0.1, birim: 'cm', bas: 5 }] },
  diyafram: { ad: 'Diyafram', ayar: [{ k: 'delik', ad: 'Delik', min: 0.2, max: 6, adim: 0.1, birim: 'cm', bas: 2 }] },
  ekran: { ad: 'Ekran', ayar: [{ k: 'en', ad: 'Kenar', min: 1, max: 14, adim: 0.5, birim: 'cm', bas: 7 }] },
};
export const varsayilan = (tip: Tip): Eleman['p'] => Object.fromEntries(TIPLER[tip].ayar.map((a) => [a.k, a.bas]));
type Kisa = [Tip, number, number, number, Eleman['p']?];
export interface Kurulum { id: string; ad: string; /** aşama şeridindeki kısa ad */ kisa: string; cumle: string; el: Kisa[]; /** açılışta seçili elemanın sırası */ sec: number; kamera?: 'ust' | 'egik' | 'yuksek' }
export const KURULUMLAR: Kurulum[] = [
  { id: 'mercek', kisa: 'Mercek', ad: 'Mercekle odaklama', sec: 1, cumle: 'Paralel ışınlar odakta toplanıyor, ama hepsi aynı noktada değil. Kenardan geçenler daha önce kesişiyor.', el: [['paralel', -26, 0, 0, { en: 5, n: 13 }], ['mercek', -6, 0, 0, { f: 12, cap: 6 }], ['ekran', 6, 0, 0, { en: 4 }]] },
  { id: 'renk', kisa: 'Renk sapıncı', ad: 'Mercekte renkler ayrılıyor', sec: 1, cumle: 'Beyaz ışıkta her rengin odağı başka yerde: camın kırma indisi maviye daha büyük.', el: [['paralel', -26, 0, 0, { en: 4.4, n: 5, renk: 'beyaz' }], ['mercek', -10, 0, 0, { f: 16, cap: 5, cam: 'sf11' }], ['ekran', 6.4, 0, 0, { en: 4 }]] },
  { id: 'goruntu', kisa: 'Görüntü', ad: 'Bir okun görüntüsü', sec: 1, cumle: 'Okun ucundan çıkan ışınlar başka bir noktada yeniden buluşuyor. Görüntü ters.', el: [['nesne', -24, 0, 0, { boy: 1.6, n: 7 }], ['mercek', -6, 0, 0, { f: 8, cap: 4.4 }], ['ekran', 8.4, 0, 0, { en: 6 }]] },
  { id: 'buyutec', kisa: 'Büyüteç', ad: 'Büyüteç', sec: 1, cumle: 'Nesne odağın içinde. Işınlar hiç buluşmuyor; geriye uzatınca nesnenin arkasında, büyük ve düz bir görüntü çıkıyor.', el: [['nesne', -10, 0, 0, { boy: 1, n: 5 }], ['mercek', -4, 0, 0, { f: 10, cap: 5 }]] },
  { id: 'kepler', kisa: 'Mercekli teleskop', ad: 'Mercekli teleskop', sec: 2, cumle: 'Yeşil yıldız tam karşıda, kırmızı yıldız 1° yanda. Göz merceğinden çıkarken aradaki açı altı katına çıkıyor.', el: [['paralel', -29, 0, 0, { en: 3, n: 5, nm: 532 }], ['paralel', -29, -0.31, 1, { en: 3, n: 5, nm: 640 }], ['mercek', -11, 0, 0, { f: 30, cap: 4, bicim: 'duz-sag' }], ['mercek', 23.7, 0, 0, { f: 5, cap: 2.6 }]] },
  { id: 'newton', kisa: 'Aynalı teleskop', kamera: 'yuksek', ad: 'Aynalı teleskop', sec: 1, cumle: 'Işığı parabol ayna topluyor, küçük düz ayna yana çıkarıyor. Aynada renkler ayrılmaz.', el: [['paralel', -29, 0, 0, { en: 8, n: 11, renk: 'beyaz' }], ['cukur', 24, 0, 0, { f: 30, cap: 9, yuzey: 'parabol' }], ['ayna', 0, 0, 135, { cap: 3 }], ['mercek', 0, -10, -90, { f: 4, cap: 2.4 }]] },
  { id: 'prizma', kisa: 'Prizma', kamera: 'yuksek', ad: 'Prizmada tayf', sec: 1, cumle: 'Mavi kırmızıdan daha çok sapıyor. Prizmayı çevir: sapma bir yerde en küçük oluyor, sonra yine artıyor.', el: [['paralel', -20, -3.8, 24, { en: 0.3, n: 3, renk: 'beyaz' }], ['prizma', -7, 0, -10, { kenar: 7 }], ['ekran', 7.5, -10.7, -42, { en: 7 }]] },
  { id: 'fiber', kisa: 'Fiber', ad: 'Fiber: tam yansıma', sec: 0, cumle: 'Işık çubuğun içinde yan yüze yatık çarpıyor ve dışarı çıkamıyor. Kaynağı çevir: 62° civarında kaçmaya başlıyor.', el: [['paralel', -18.15, -0.2, 25, { en: 0.2, n: 3, nm: 620 }], ['blok', 2, 0, 0, { boy: 40, en: 1.6, cam: 'su' }]] },
  { id: 'damla', kisa: 'Gökkuşağı', kamera: 'yuksek', ad: 'Gökkuşağı: bir su damlası', sec: 1, cumle: 'Işık damlaya giriyor, arkadan yansıyıp geri çıkıyor. Renkler ayrı yönlerde yığılıyor; gökkuşağı bu yığılma.', el: [['paralel', -22, 2.6, 0, { en: 1.6, n: 9, renk: 'beyaz' }], ['damla', 6, 0, 0, { r: 3.6 }]] },
  { id: 'bos', kisa: 'Boş masa', ad: 'Boş masa', sec: 0, cumle: 'Aşağıdaki “+ Ekle”den eleman koy, masada sürükle.', el: [['paralel', -24, 0, 0]] },
];
let sayac = 1;
export const yeniEleman = (tip: Tip, x: number, y: number, a = 0, p: Eleman['p'] = {}): Eleman => ({ id: sayac++, tip, x, y, a, p: { ...varsayilan(tip), ...p } });
export const kurulumAc = (id: string): Eleman[] => (KURULUMLAR.find((k) => k.id === id) ?? KURULUMLAR[0]).el.map(([t, x, y, a, p]) => yeniEleman(t, x, y, a, p));

// ---------- Adres: kurulum bağlantıyla taşınır ----------
const TIP_SIRA = Object.keys(TIPLER) as Tip[];
export const yaz = (el: Eleman[]) => el.map((e) => [TIP_SIRA.indexOf(e.tip), +e.x.toFixed(2), +e.y.toFixed(2), +e.a.toFixed(1), ...TIPLER[e.tip].ayar.map((a) => (a.sec ? a.sec.findIndex((s) => s[0] === e.p[a.k]) : +Number(e.p[a.k]).toFixed(2)))].join('_')).join('~');
export function oku(s: string | null): Eleman[] | null {
  if (!s || s.length > 3000) return null;
  try { const o = s.split('~').slice(0, 24).map((q) => { const v = q.split('_').map(Number), tip = TIP_SIRA[v[0]], ay = TIPLER[tip].ayar; if (v.length !== 4 + ay.length || !v.every(Number.isFinite)) throw 0; return yeniEleman(tip, Math.max(-30, Math.min(30, v[1])), Math.max(-15, Math.min(15, v[2])), v[3], Object.fromEntries(ay.map((a, i) => [a.k, a.sec ? a.sec[v[4 + i]][0] : Math.max(a.min!, Math.min(a.max!, v[4 + i]))]))); }); return o.length ? o : null; } catch { return null; }
}
