// UFUKTAN ÇIKAN IŞIMA Web Worker'ı:
// - Tek paket benzetimi: N=2048, dt=0,22 ile kare dizisini önceden hesaplayıp sahneye aktarır.
// - Çoklu frekans ölçümü ("Ölç"): birkaç ω₀ değerinde |β|² karışma oranlarını sırayla gönderir.
import { K_MAKS, ufukBenzetimi, type KareVerisi } from './ufuk-isima';

export type IsciIstek =
  | { tip: 'paket'; isId: number; kappa: number; omega0: number; K: number; sure: number }
  | { tip: 'olc'; isId: number; kappa: number; K: number; frekanslar: number[] };

export interface PaketYanit {
  tip: 'paket-bitti';
  isId: number;
  kappa: number;
  omega0: number;
  K: number;
  betaKare: number;
  korunumOrani: number;
  kareX: Float32Array;
  kareU: Float32Array;
  kareler: KareVerisi[];
}

export interface IlerlemeYanit {
  tip: 'ilerleme';
  isId: number;
  oran: number;
}

export interface OlcumNoktaYanit {
  tip: 'olc-nokta';
  isId: number;
  omega0: number;
  betaKare: number;
  korunumOrani: number;
  sira: number;
  toplam: number;
}

export interface OlcumBittiYanit {
  tip: 'olc-bitti';
  isId: number;
}

export type IsciYanit = PaketYanit | IlerlemeYanit | OlcumNoktaYanit | OlcumBittiYanit;

// Etkileşimli oynatım için RK4 dt=0,22: dt=0,06 ile ±5e-5 uyumlu, ~4× daha hızlı.
const WORKER_DT = 0.22;

self.onmessage = (e: MessageEvent<IsciIstek>) => {
  const m = e.data;
  if (m.tip === 'paket') {
    const K = Math.min(K_MAKS, Math.max(0.25, m.K));
    const sonuc = ufukBenzetimi(
      { kappa: m.kappa, omega0: m.omega0, K, sure: m.sure, dt: WORKER_DT },
      {
        kareSayisi: 72,
        kareNokta: 320,
        ilerleme: (oran) => {
          self.postMessage({ tip: 'ilerleme', isId: m.isId, oran } satisfies IlerlemeYanit);
        },
      },
    );

    const yanit: PaketYanit = {
      tip: 'paket-bitti',
      isId: m.isId,
      kappa: m.kappa,
      omega0: m.omega0,
      K,
      betaKare: sonuc.sonNorm.betaKare,
      korunumOrani: sonuc.sonNorm.korunumOrani,
      kareX: sonuc.kareX,
      kareU: sonuc.kareU,
      kareler: sonuc.kareler,
    };
    const transfer: Transferable[] = [sonuc.kareX.buffer, sonuc.kareU.buffer];
    for (const k of sonuc.kareler) {
      transfer.push(k.artiZarf.buffer, k.eksiZarf.buffer, k.reToplam.buffer);
    }
    self.postMessage(yanit, { transfer });
  } else if (m.tip === 'olc') {
    const K = Math.min(K_MAKS, Math.max(0.25, m.K));
    const toplam = m.frekanslar.length;
    for (let i = 0; i < toplam; i++) {
      const om = m.frekanslar[i];
      const sure = m.kappa <= 0.14 ? 1100 : 1000;
      const sonuc = ufukBenzetimi({ kappa: m.kappa, omega0: om, K, sure, dt: WORKER_DT });
      const yanit: OlcumNoktaYanit = {
        tip: 'olc-nokta',
        isId: m.isId,
        omega0: om,
        betaKare: sonuc.sonNorm.betaKare,
        korunumOrani: sonuc.sonNorm.korunumOrani,
        sira: i + 1,
        toplam,
      };
      self.postMessage(yanit);
    }
    self.postMessage({ tip: 'olc-bitti', isId: m.isId } satisfies OlcumBittiYanit);
  }
};
