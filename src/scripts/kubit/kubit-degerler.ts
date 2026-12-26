// KÜBİT SAYFALARININ DEĞERLERİ VE KAYNAKLARI (v0.48.0).
// Her sayının kaynağı, yılı ve türü burada durur; sayfalar bu listeden yazar, sahnelerin varsayılanları buradan gelir.
//
// tür: 'tipik'  → yaygın cihazlarda görülen değer
//      'rekor'  → bulabildiğim en iyi yayımlanmış değer (arama tarihi: 26 Aralık 2026)
//      'sahne'  → sahnenin varsayılanı; benim seçtiğim ya da hesapladığım, kaynak değil
//      'hesap'  → kaynaktaki bağıntıdan benim hesapladığım sayı
// okuma: 'ozet'  → makalenin özet sayfasında kendim gördüm
//        'ikinci' → başka bir yayının tablosundan ya da arama parçasından; birincil kaynakta satır satır doğrulamadım
export type Tur = 'tipik' | 'rekor' | 'sahne' | 'hesap';
export type Okuma = 'ozet' | 'ikinci' | 'yok';

export interface Deger {
  id: string;
  ad: string;
  /** sayı, SI olmayan birimle (birim alanında yazılı) */
  deger: number;
  birim: string;
  tur: Tur;
  kaynak: string;
  yil: number;
  okuma: Okuma;
  /** sayfada gösterilecek kısa not */
  not?: string;
}

export const DEGERLER: Deger[] = [
  // ---- frekans
  { id: 'f-tipik', ad: 'Kübit frekansı (IBM Heron)', deger: 4.8, birim: 'GHz', tur: 'tipik', kaynak: 'IBM Quantum Learning, Heron işlemcileri (4,68–4,85 GHz aralığı)', yil: 2025, okuma: 'ikinci', not: 'Tipik kübitler 3–6 GHz arasında.' },
  { id: 'f-sahne', ad: 'Sahnedeki transmon frekansı', deger: 4.97, birim: 'GHz', tur: 'hesap', kaynak: 'C = 85 fF ve I_c = 30 nA için köşegenleştirme (Koch ve ark., PRA 76, 042319)', yil: 2007, okuma: 'yok', not: 'Belirli bir çip değil; tipik bir aralıktaki örnek devre.' },
  { id: 'f-rekor', ad: 'En uzun T1 ölçülen kübitin frekansı', deger: 1.33, birim: 'GHz', tur: 'rekor', kaynak: 'Bahrami ve ark., arXiv 2612.10217', yil: 2026, okuma: 'ozet', not: 'Özet 1,3 GHz yazıyor; 1,33 GHz makalenin gövdesinden. Rekor kübitler düşük frekanslıdır.' },
  // ---- T1, T2
  { id: 't1-tipik', ad: 'T1, medyan (ibm_fez)', deger: 145.2, birim: 'µs', tur: 'tipik', kaynak: 'ibm_fez kalibrasyonu, 13 Ara 2025; arXiv 2602.21253\'ün tablosundan', yil: 2025, okuma: 'ikinci' },
  { id: 't2-tipik', ad: 'T2, medyan (ibm_fez)', deger: 102.7, birim: 'µs', tur: 'tipik', kaynak: 'ibm_fez kalibrasyonu, 13 Ara 2025; arXiv 2602.21253\'ün tablosundan', yil: 2025, okuma: 'ikinci', not: 'IBM\'in "T2" ölçüsünün yöntemini (Ramsey ya da yankı) tablodan ayıramadım.' },
  { id: 't1-tipik2', ad: 'T1, medyan (ibm_boston, Haziran 2026)', deger: 272, birim: 'µs', tur: 'tipik', kaynak: 'arXiv 2511.22158\'in kalibrasyon tablosu', yil: 2026, okuma: 'ikinci' },
  { id: 't2-tipik2', ad: 'T2, medyan (ibm_boston, Haziran 2026)', deger: 326, birim: 'µs', tur: 'tipik', kaynak: 'arXiv 2511.22158\'in kalibrasyon tablosu', yil: 2026, okuma: 'ikinci' },
  { id: 't1-rekor', ad: 'T1, en yüksek', deger: 4580, birim: 'µs', tur: 'rekor', kaynak: 'Bahrami ve ark., arXiv 2612.10217 (özet: "up to 4.58 ms")', yil: 2026, okuma: 'ozet' },
  { id: 't2-rekor', ad: 'T2 yankı, en yüksek', deger: 4600, birim: 'µs', tur: 'rekor', kaynak: 'Bahrami ve ark., arXiv 2612.10217 (özet: "up to 4.60 ms")', yil: 2026, okuma: 'ozet' },
  { id: 't1-onceki', ad: 'T1, önceki rekor', deger: 1680, birim: 'µs', tur: 'rekor', kaynak: 'Bland ve ark., Nature 647, 343', yil: 2025, okuma: 'ikinci' },
  // ---- sıcaklık
  { id: 'sic-taban', ad: 'Seyreltme buzdolabının tabanı (yüksüz)', deger: 10, birim: 'mK', tur: 'tipik', kaynak: 'seyreltme buzdolapları üzerine derleme, arXiv 2605.12285', yil: 2026, okuma: 'ikinci' },
  { id: 'sic-sahne', ad: 'Sahnenin varsayılan sıcaklığı', deger: 20, birim: 'mK', tur: 'sahne', kaynak: 'Seçtiğim değer; çip ortamlarında 10–25 mK yaygın', yil: 2026, okuma: 'yok' },
  { id: 'sic-etkin', ad: 'Kübitin etkin sıcaklığı (35 mK\'in altında doyuyor)', deger: 35, birim: 'mK', tur: 'tipik', kaynak: 'Jin ve ark., Phys. Rev. Lett. 114, 240501: 35–150 mK\'de Maxwell–Boltzmann, altında |1⟩ payı yaklaşık %0,1', yil: 2015, okuma: 'ozet', not: 'Aynı makale, daha önceki raporlarda etkin sıcaklığın 50–130 mK çıktığını söylüyor.' },
  { id: 'sic-etkin-ust', ad: 'Etkin sıcaklık, bir başka çip (taban 20 mK)', deger: 70, birim: 'mK', tur: 'tipik', kaynak: 'arXiv 1807.11342, ek: transmonlar için ≈ 60–80 mK', yil: 2018, okuma: 'ikinci', not: 'Yazarlar nedenini kalan mikrodalga gürültüsüne bağlıyor.' },
  { id: 'sic-rekor', ad: 'Ticari buzdolabı tabanı (iddia)', deger: 5, birim: 'mK', tur: 'rekor', kaynak: 'Oxford Instruments, Proteox 5 mK duyurusu (üretici açıklaması)', yil: 2020, okuma: 'ikinci', not: '"5 mK altı" bir üretici iddiası; hakemli ölçüm değil.' },
  { id: 'al-tc', ad: 'Alüminyumun süperiletken geçiş sıcaklığı', deger: 1.2, birim: 'K', tur: 'tipik', kaynak: 'arXiv 2611.40907 ve cond-mat/0605532\'nin metin parçalarında Tc ≈ 1,2 K; Δ ≈ 180 µeV', yil: 2006, okuma: 'ikinci' },
  // ---- sahne devresi
  { id: 'c-sahne', ad: 'Kondansatör', deger: 85, birim: 'fF', tur: 'sahne', kaynak: 'Seçtiğim değer; mm boyutlu pedlerle birkaç yüz fF bir aralıkta', yil: 2026, okuma: 'yok' },
  { id: 'ic-sahne', ad: 'Eklemin kritik akımı', deger: 30, birim: 'nA', tur: 'sahne', kaynak: 'Seçtiğim değer; E_J/E_C ≈ 65 vermesi için', yil: 2026, okuma: 'yok' },
  { id: 'om-sahne', ad: 'Rabi frekansı Ω/2π', deger: 15, birim: 'MHz', tur: 'sahne', kaynak: 'Seçtiğim değer; π darbesi yaklaşık 33 ns', yil: 2026, okuma: 'yok' },
  { id: 'sigma-sahne', ad: 'Yavaş frekans gürültüsü σ/2π', deger: 3, birim: 'kHz', tur: 'sahne', kaynak: 'Seçtiğim değer; T2* ≈ 75 µs verir', yil: 2026, okuma: 'yok' },
];

export const deger = (id: string): Deger => {
  const d = DEGERLER.find((x) => x.id === id);
  if (!d) throw new Error(`kubit-degerler: ${id} yok`);
  return d;
};
