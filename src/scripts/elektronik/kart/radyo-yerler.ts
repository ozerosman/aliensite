// RADYONUN YERLERİ (veri, v0.64): kartta gezilen parçaların hepsi. Her parça bir sayfaya ait; o sayfada açılır, ötekilerde yerinde durur ve
// küçük etiketi kendi sayfasına götürür. Metin MDX'te: <Yer id="r1"> … </Yer>. Yeni parça: buraya bir satır, sayfasına bir <Yer>.
export interface RadyoYeri {
  sayfa: 'direnc' | 'kondansator' | 'bobin'; kod: string; ad: string; is: string; x: number; y: number; r: number;
  z?: number; ex?: number; ey?: number; az?: number; yuk?: number; kot?: number; don?: number; tepe?: number; alan?: number; bilesen?: string;
  /** Açılmadan önce karttaki sade hâli görünür (kart-parcalar.ts) */ vekil?: 'r1';
}
export const RADYO_YERLERI: Record<string, RadyoYeri> = {
  // Direnç
  r1: { sayfa: 'direnc', kod: 'R1', ad: 'R1', is: 'ışığın akımı', x: -64, y: -50, z: 1.8, r: 40, az: -66, yuk: 34, kot: 1.7, tepe: 4, alan: 7, bilesen: 'karbon-film', vekil: 'r1' },
  r2: { sayfa: 'direnc', kod: 'R2', ad: 'R2', is: 'dolmayı yumuşatır', x: -52, y: -24, z: 4.4, r: 72, az: -66, yuk: 34, kot: 4.6, tepe: 10, alan: 7, bilesen: 'telli' },
  r3: { sayfa: 'direnc', kod: 'R3', ad: 'R3', is: 'ölçüyü doğru tutar', x: 2, y: 59, z: 1.7, r: 40, az: -66, yuk: 34, kot: 1.7, tepe: 4, alan: 6, bilesen: 'metal-film' },
  r4: { sayfa: 'direnc', kod: 'R4', ad: 'R4', is: 'hattı boşta bırakmaz', x: 28, y: 13, z: 0.4, r: 14, az: -66, yuk: 42, kot: 0.08, tepe: 2, alan: 4, bilesen: 'smd' },
  p1: { sayfa: 'direnc', kod: 'P1', ad: 'P1', is: 'ses düğmesi', x: 4, y: -49, z: 7, r: 72, az: -66, yuk: 38, kot: 0.2, tepe: 21, alan: 10, bilesen: 'potansiyometre' },
  ntc: { sayfa: 'direnc', kod: 'NTC', ad: 'NTC', is: 'sıcaklığı ölçer', x: 18, y: 59, z: 5, r: 34, az: -66, yuk: 28, kot: 5.4, tepe: 11, alan: 5, bilesen: 'termistor' },
  ldr: { sayfa: 'direnc', kod: 'LDR', ad: 'LDR', is: 'ekranı karanlıkta kısar', x: 32, y: 59, z: 3, r: 32, az: -66, yuk: 40, kot: 2.4, tepe: 7, alan: 5, bilesen: 'ldr' },
  mov: { sayfa: 'direnc', kod: 'MOV', ad: 'Varistör', is: 'şebekedeki darbeyi yutar', x: -192, y: 12, z: 8, r: 74, az: -66, yuk: 28, kot: 7.5, tepe: 18, alan: 12, bilesen: 'varistor' },
  // Kondansatör
  c1: { sayfa: 'kondansator', kod: 'C1', ad: 'C1', is: 'dalgayı düzler', x: -50, y: -6, z: 7, r: 62, az: -62, yuk: 36, tepe: 17, alan: 8, bilesen: 'elektrolitik' },
  c2: { sayfa: 'kondansator', kod: 'C2', ad: 'C2', is: 'cızırtıyı yutar', x: -84, y: 26, z: 5, r: 34, az: -60, yuk: 26, kot: 6.2, tepe: 11, alan: 6, bilesen: 'seramik-disk' },
  c3: { sayfa: 'kondansator', kod: 'C3', ad: 'C3', is: "5 V'u tutar", x: -10, y: -14, z: 1.6, r: 19, az: -66, yuk: 34, kot: 1, tepe: 3, alan: 6, bilesen: 'tantal' },
  c4: { sayfa: 'kondansator', kod: 'C4', ad: 'C4', is: 'çipin dibinde', x: 18, y: 5, z: 1.2, r: 17, az: -68, yuk: 36, kot: 0.92, tepe: 3, alan: 5, bilesen: 'mlcc' },
  c5: { sayfa: 'kondansator', kod: 'C5', ad: 'C5', is: 'fişsiz saat', x: -14, y: 44, z: 7, r: 66, az: -66, yuk: 34, tepe: 17, alan: 8, bilesen: 'super' },
  c6: { sayfa: 'kondansator', kod: 'C6', ad: 'C6', is: 'istasyon seçer', x: 73, y: 27, z: 27, r: 165, az: -62, yuk: 30, kot: 26.5, tepe: 54, alan: 26, bilesen: 'ayarli' },
  c7: { sayfa: 'kondansator', kod: 'C7', ad: 'C7', is: 'sesi geçirir', x: 48, y: -46, z: 7, r: 54, az: -66, yuk: 32, kot: 0.9, tepe: 16, alan: 9, bilesen: 'film' },
  // Bobin
  l1: { sayfa: 'bobin', kod: 'L1', ad: 'L1', is: 'radyonun kulağı', x: 76, y: 58, z: 6, r: 96, az: -66, yuk: 36, kot: 6, tepe: 13, alan: 13, bilesen: 'ferrit-cubuk' },
  l2: { sayfa: 'bobin', kod: 'L2', ad: 'L2', is: 'beslemeyi süzer', x: -51, y: 24, z: 5, r: 84, az: -66, yuk: 40, kot: 5.6, tepe: 12, alan: 14, bilesen: 'toroid' },
  l3: { sayfa: 'bobin', kod: 'L3', ad: 'L3', is: "3,3 V'u yapar", x: -20, y: 29, z: 2, r: 32, az: -66, yuk: 36, kot: 2, tepe: 5, alan: 5, bilesen: 'smd-guc' },
  l4: { sayfa: 'bobin', kod: 'L4', ad: 'L4', is: 'hoparlör yolunda', x: 50, y: -60, z: 6, r: 62, az: -66, yuk: 34, kot: 6.3, tepe: 13, alan: 9, bilesen: 'hava-cekirdekli' },
  t1: { sayfa: 'bobin', kod: 'T1', ad: 'Trafo', is: "230 V'u 9 V'a indirir", x: -235, y: 0, z: 18, r: 185, az: -66, yuk: 30, kot: 20, tepe: 48, alan: 30, bilesen: 'trafo' },
};
