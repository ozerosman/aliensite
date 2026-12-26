// Galaksiler çarpışınca: yıldızlar arası boşluk. Bilinen komşu uzaklığı ve rastgele nokta alanıyla sınanır. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PC_M, GUNES_YARICAP_M, GUNES_CEVRESI_YOGUNLUK, GAMA43, enYakinKomsu, bilyeMesafeKm, capOrani, carpismaKesiti, yolBasinaCarpisma, toplamCarpisma, ortalamaAralik } from '../src/scripts/astronomi/carpisma/bosluk.ts';
import { rastgele } from '../src/scripts/astronomi/carpisma/rastgele.ts';

const yakin = (a: number, b: number, h: number, ad = '') => assert.ok(Math.abs(a - b) <= h, `${ad} ${a} ≠ ${b} ± ${h}`);

test('Γ(4/3) sabiti ve en yakın komşu formülü: 0,554 n^(−1/3)', () => {
  yakin(enYakinKomsu(1), 0.554, 0.002);
  yakin(GAMA43, 0.89298, 1e-5);
});

test('Monte Carlo: rastgele nokta alanında ortalama en yakın komşu uzaklığı formülle uyuşur', () => {
  const r = rastgele(11);
  const L = 30, n = 0.1, N = Math.round(n * L ** 3);
  const x = new Float64Array(3 * N);
  for (let i = 0; i < 3 * N; i++) x[i] = r() * L;
  let top = 0, say = 0;
  for (let i = 0; i < N; i++) {
    // kenar etkisini dışarıda bırak: yalnız ortadaki noktalar
    if ([0, 1, 2].some((k) => x[3 * i + k] < 4 || x[3 * i + k] > L - 4)) continue;
    let en = Infinity;
    for (let j = 0; j < N; j++) if (j !== i) en = Math.min(en, Math.hypot(x[3 * i] - x[3 * j], x[3 * i + 1] - x[3 * j + 1], x[3 * i + 2] - x[3 * j + 2]));
    top += en; say++;
  }
  yakin(top / say, enYakinKomsu(n), 0.045 * enYakinKomsu(n), `ortalama ${top / say}, örnek ${say}`);
});

test('ölçek: bilgi için gerçek komşu Proxima (1,30 pc) 1 cm Güneş\'te ≈ 290 km; Güneş çevresi için tipik komşu 1,19 pc ≈ 264 km', () => {
  const proxima = ((1.3012 * PC_M) / (2 * GUNES_YARICAP_M)) / 1e5;
  yakin(proxima, 288, 4);
  const tipik = bilyeMesafeKm(GUNES_CEVRESI_YOGUNLUK, 1);
  yakin(tipik, 264, 8, `tipik ${tipik}`);
  yakin(capOrani(GUNES_CEVRESI_YOGUNLUK) * 1e-5, tipik, 1e-6 * tipik, 'oran ile km uyumu');
});

test('tesir kesiti: göreli hız çok büyükse geometrik π(2R)²; hız yavaşladıkça odaklanma kesiti büyütür', () => {
  const geo = Math.PI * (2 * GUNES_YARICAP_M / PC_M) ** 2;
  yakin(carpismaKesiti(1e9) / geo, 1, 1e-9);
  yakin(carpismaKesiti(300) / geo, 1 + (617.7 / 300) ** 2, 1e-9);
});

test('Monte Carlo: silindirdeki yıldız sayısının ortalaması n σ L (Poisson)', () => {
  const r = rastgele(5);
  const n = 0.5, kutu = 30, yaricap = 0.4, uzun = 20; // pc cinsinden büyütülmüş deney
  const beklenen = n * Math.PI * yaricap ** 2 * uzun;
  let top = 0; const D = 400;
  for (let d = 0; d < D; d++) {
    const N = Math.round(n * kutu ** 2 * uzun);
    let say = 0;
    for (let i = 0; i < N; i++) {
      const x = r() * kutu, y = r() * kutu; r();
      if (Math.hypot(x - kutu / 2, y - kutu / 2) < yaricap) say++;
    }
    top += say;
  }
  const ort = (top / D) * (uzun / uzun);
  yakin(ort, n * Math.PI * yaricap ** 2 * uzun, 4 * Math.sqrt(beklenen / D), 'Poisson ortalaması');
  yakin(yolBasinaCarpisma(0.1, 1e4, 1e9), 0.1 * Math.PI * (2 * GUNES_YARICAP_M / PC_M) ** 2 * 1e4, 1e-20);
});

test('tüm çarpışma boyunca beklenen yıldız–yıldız çarpışması: 10¹¹ yıldız, 10 kpc yol, 300 km/s → birkaç mertebesinde', () => {
  const t = toplamCarpisma(1e11, GUNES_CEVRESI_YOGUNLUK, 1e4, 300);
  assert.ok(t > 1 && t < 10, `beklenen ${t}`);
  yakin(ortalamaAralik(GUNES_CEVRESI_YOGUNLUK), 2.166, 0.01);
});
