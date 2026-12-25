// CİSİMLERİN İÇ YAPISI (v0.20.1). Yalnız veri. `r`: katmanın DIŞ yarıçapı / cismin yarıçapı, içten dışa.
// `tahmin: true`: sınır ölçülmedi ya da hesaplar birbirinden belirgin ayrılıyor; ekranda "tahmini" yazar.
// Değerler yuvarlanmış; dayanağı `kaynak` alanında.
import type { CisimId } from './cisimler.ts';

export interface Katman { ad: string; r: number; renk: string; ne: string; tahmin?: boolean }
export interface IcYapi { katmanlar: Katman[]; nasil: string; kaynak: string }

export const IC_YAPI: Record<CisimId, IcYapi> = {
  gunes: {
    katmanlar: [
      { ad: 'Çekirdek', r: 0.25, renk: '#fff6d8', ne: 'Yaklaşık 15 milyon derece. Hidrojen burada helyuma dönüşür; Güneş’in ışığı buradan başlar.' },
      { ad: 'Işınım bölgesi', r: 0.713, renk: '#ffc34d', ne: 'Enerji ışıkla taşınır; fotonlar sürekli saçıldığı için dışarı çıkmaları çok uzun sürer.' },
      { ad: 'Taşınım bölgesi', r: 1, renk: '#f0762a', ne: 'Sıcak plazma kabarır, soğuyan batar: kaynayan su gibi. Yüzeydeki taneli görünüm bunun üst ucu.' },
    ],
    nasil: 'Güneş’in yüzeyi titreşir; titreşimlerin hızı içeriyi ele verir (helyosismoloji).',
    kaynak: 'Taşınım bölgesinin tabanı 0,713 R: Christensen-Dalsgaard ve ark. 1991',
  },
  merkur: {
    katmanlar: [
      { ad: 'Katı iç çekirdek', r: 0.41, renk: '#ffe0a3', ne: 'Demir. Boyu hâlâ tartışmalı.', tahmin: true },
      { ad: 'Sıvı dış çekirdek', r: 0.83, renk: '#e59a45', ne: 'Yaklaşık 2020 km yarıçap: gezegenin neredeyse tamamı çekirdek.' },
      { ad: 'Manto ve kabuk', r: 1, renk: '#8c7768', ne: 'Yalnız 420 km kalınlığında bir kaya örtüsü.' },
    ],
    nasil: 'MESSENGER uzay aracının ölçtüğü kütleçekim ve gezegenin dönüşündeki küçük sallanma.',
    kaynak: 'Hauck ve ark. 2013; Genova ve ark. 2019',
  },
  venus: {
    katmanlar: [
      { ad: 'Çekirdek', r: 0.53, renk: '#ffcf7d', ne: 'Yaklaşık 3200 km. Katı mı sıvı mı bilmiyoruz.', tahmin: true },
      { ad: 'Manto', r: 0.995, renk: '#c4703d', ne: 'Dünya’nınkine benzediği düşünülüyor.', tahmin: true },
      { ad: 'Kabuk', r: 1, renk: '#e8cf9a', ne: 'Tek parça; Dünya’daki gibi kayan levhalar görünmüyor.', tahmin: true },
    ],
    nasil: 'Venüs’te uzun süre çalışan bir deprem ölçer hiç olmadı; bunlar yoğunluktan ve Dünya’ya benzetmeden geliyor.',
    kaynak: 'NASA Venus Fact Sheet; Margot ve ark. 2021',
  },
  dunya: {
    katmanlar: [
      { ad: 'Katı iç çekirdek', r: 1221 / 6371, renk: '#fff3c9', ne: 'Demir–nikel. Çok sıcak ama basınç onu katı tutuyor.' },
      { ad: 'Sıvı dış çekirdek', r: 3480 / 6371, renk: '#f5a63d', ne: 'Akan erimiş demir. Dünya’nın manyetik alanı burada üretiliyor.' },
      { ad: 'Alt manto', r: 5701 / 6371, renk: '#c5522f', ne: 'Katı kaya; milyonlarca yılda yavaşça akıyor.' },
      { ad: 'Üst manto', r: 0.995, renk: '#8f3f2c', ne: 'Üstündeki levhalar yılda birkaç santimetre kayıyor.' },
      { ad: 'Kabuk', r: 1, renk: '#6fa06b', ne: 'Okyanus altında yaklaşık 7 km, kıtalarda 35 km. Çizgi kadar ince.' },
    ],
    nasil: 'Deprem dalgaları: S dalgaları sıvıdan geçemez, dış çekirdeğin sıvı olduğunu buradan biliyoruz.',
    kaynak: 'PREM, Dziewonski ve Anderson 1981',
  },
  ay: {
    katmanlar: [
      { ad: 'Katı iç çekirdek', r: 240 / 1737.4, renk: '#fff0c4', ne: 'Yaklaşık 240 km.', tahmin: true },
      { ad: 'Sıvı dış çekirdek', r: 330 / 1737.4, renk: '#e99a42', ne: 'Yaklaşık 330 km’ye kadar.', tahmin: true },
      { ad: 'Kısmen erimiş kuşak', r: 480 / 1737.4, renk: '#a4553a', ne: 'Yaklaşık 480 km’ye kadar.', tahmin: true },
      { ad: 'Manto', r: 0.977, renk: '#74685f', ne: 'Eski magma okyanusunun kristalleşmiş hali.' },
      { ad: 'Kabuk', r: 1, renk: '#c9c6c1', ne: 'Yaklaşık 40 km; arka yüzde daha kalın.' },
    ],
    nasil: 'Apollo astronotlarının bıraktığı deprem ölçerlerin kayıtları 2011’de yeniden işlendi.',
    kaynak: 'Weber ve ark. 2011',
  },
  mars: {
    katmanlar: [
      { ad: 'Çekirdek', r: 1675 / 3389.5, renk: '#f0a94c', ne: 'Hesaplar 1650 ile 1830 km arasında; hafif elementlerce zengin.', tahmin: true },
      { ad: 'Manto', r: 0.985, renk: '#a9502f', ne: 'Dünya’nınkinden çok daha ince ve soğuk.' },
      { ad: 'Kabuk', r: 1, renk: '#d98a5f', ne: 'Ortalama yaklaşık 50 km.' },
    ],
    nasil: 'InSight aracının 2018–2022 arasında dinlediği Mars depremleri.',
    kaynak: 'Stähler ve ark. 2021; Khan ve ark. 2023; Samuel ve ark. 2023',
  },
  jupiter: {
    katmanlar: [
      { ad: 'Dağınık çekirdek', r: 0.45, renk: '#d9c7a0', ne: 'Kaya ve buz, hidrojene karışmış; keskin bir sınırı yok.', tahmin: true },
      { ad: 'Metalik hidrojen', r: 0.85, renk: '#7e8fb8', ne: 'Basınç hidrojeni elektrik ileten bir sıvıya çevirir. Dev manyetik alan buradan.', tahmin: true },
      { ad: 'Moleküler hidrojen', r: 1, renk: '#d8a878', ne: 'Bastığın bir yüzey yok: gaz derinleştikçe sıvılaşır.' },
    ],
    nasil: 'Juno uzay aracı kütleçekimini çok duyarlı ölçtü; küçük, katı bir çekirdek veriye uymadı.',
    kaynak: 'Wahl ve ark. 2017; Debras ve Chabrier 2019',
  },
  saturn: {
    katmanlar: [
      { ad: 'Dağınık çekirdek', r: 0.6, renk: '#8e84a6', ne: 'Kaya, buz ve metalik hidrojen iç içe; yarıçapın yaklaşık %60’ına uzanıyor.', tahmin: true },
      { ad: 'Hidrojen ve helyum', r: 1, renk: '#e3c98c', ne: 'Dışa doğru sıvıdan gaza yumuşak geçiş.' },
    ],
    nasil: 'Gezegenin titreşimleri halkalarında dalga açıyor; Satürn’ün içi halkalarından okundu.',
    kaynak: 'Mankovich ve Fuller 2021',
  },
  uranus: {
    katmanlar: [
      { ad: 'Kayalık çekirdek', r: 0.2, renk: '#d8b98a', ne: 'Olduğu bile kesin değil.', tahmin: true },
      { ad: 'Buzlu manto', r: 0.75, renk: '#4f86b8', ne: '“Buz” denir ama sıcak ve yoğun bir su, amonyak, metan akışkanıdır.', tahmin: true },
      { ad: 'Hidrojen ve helyum', r: 1, renk: '#a8e6e8', ne: 'Mavi–yeşil rengi metan verir: kırmızıyı soğurur.' },
    ],
    nasil: 'Yanından yalnız Voyager 2 geçti (1986). Aynı veriye uyan, birbirinden çok farklı modeller var.',
    kaynak: 'Helled ve ark. 2011 ve 2020',
  },
  neptun: {
    katmanlar: [
      { ad: 'Kayalık çekirdek', r: 0.25, renk: '#d8b98a', ne: 'Olduğu bile kesin değil.', tahmin: true },
      { ad: 'Buzlu manto', r: 0.8, renk: '#3a62b8', ne: 'Sıcak, yoğun su–amonyak–metan akışkanı.', tahmin: true },
      { ad: 'Hidrojen ve helyum', r: 1, renk: '#7f9dff', ne: 'Güneş Sistemi’nin en hızlı rüzgârları burada.' },
    ],
    nasil: 'Yanından yalnız Voyager 2 geçti (1989).',
    kaynak: 'Helled ve ark. 2011 ve 2020',
  },
  pluton: {
    katmanlar: [
      { ad: 'Kayalık çekirdek', r: 0.72, renk: '#8b6f5a', ne: 'Yoğunluğundan: kütlesinin çoğu kaya.', tahmin: true },
      { ad: 'Su buzu', r: 1, renk: '#d8dde6', ne: 'Altında sıvı bir okyanus kalmış olabilir.', tahmin: true },
    ],
    nasil: 'New Horizons 2015’te yanından geçerken yarıçapını ve yoğunluğunu ölçtü.',
    kaynak: 'Nimmo ve ark. 2017; McKinnon ve ark. 2017',
  },
};
