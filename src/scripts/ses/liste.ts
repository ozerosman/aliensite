// KARIŞIK ÇALMA LİSTESİ (v0.13): bir dünyanın havaları uzunca çalar, sonra yumuşakça sıradakine akar.
// Sıra her ziyarette karışık, aynı hava arka arkaya gelmez. Her sayfada ya da birkaç saniyede bir değişmez.
import type { Ambiyans, Hava } from './havalar.ts';

export interface ListeOge {
  id: string;
  /** Ağırlık: büyüdükçe o hava listede daha sık gelir. */
  agirlik: number;
}

export interface ListeAyar {
  /** Her havanın çalma süresi (sn), aralıktan rastgele. */
  havaSn: [number, number];
  /** Havalar arası yumuşak geçiş süresi (sn). */
  gecisSn: [number, number];
}

export const VARSAYILAN_LISTE: ListeAyar = { havaSn: [240, 360], gecisSn: [20, 30] };

export interface Liste {
  /** Her saniye çağrılır: geçişe karar verir, çalan havaların olaylarını şimdi + 14 sn'ye kadar yazar. */
  planla(simdi: number): void;
  /** Dünya değişince: yeni listeye `gecisSn` saniyede akar (çalan hava yeni listede varsa kesilmez). */
  yeniListe(oge: ListeOge[], gecisSn?: number, simdi?: number): void;
  isaret(t: number): void;
  durdur(t: number, solma?: number): void;
  /** Şu an çalan havanın kimliği. */
  anlik(): string;
  /** Çalan havaların kimlikleri (geçiş sırasında ikisi). */
  calanlar(): string[];
}

interface Calan {
  id: string;
  ambi: Ambiyans;
  kanal: GainNode;
  seviye: number;
  /** Bu havanın başladığı an. */
  t0: number;
  /** Sıradaki havaya geçişin başlayacağı an. */
  gecisBas: number;
  /** Bu hava tamamen söndüğünde (yalnız geçiş başlayınca bilinir). */
  son: number;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Eşit güçlü çapraz geçiş eğrileri: toplam gürlük geçiş boyunca sabit kalır. */
function egri(giris: boolean, seviye: number): Float32Array {
  const n = 128;
  const e = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    e[i] = (giris ? Math.sin((x * Math.PI) / 2) : Math.cos((x * Math.PI) / 2)) * seviye;
  }
  return e;
}

export function listeKur(
  ctx: BaseAudioContext,
  cikis: AudioNode,
  havalar: Record<string, Hava>,
  oge: ListeOge[],
  ayar: ListeAyar = VARSAYILAN_LISTE,
  bas = ctx.currentTime,
): Liste {
  let secim = oge.filter((o) => havalar[o.id] && o.agirlik > 0);
  if (!secim.length) throw new Error('Liste boş');
  let aktif!: Calan;
  const eskiler: Calan[] = [];
  let zorla: { gecis: number } | null = null;

  /** Ağırlıklı seçim; aynı hava arka arkaya gelmez (tek seçenek varsa o). */
  const sec = (onceki?: string): string => {
    const adaylar = secim.length > 1 ? secim.filter((o) => o.id !== onceki) : secim;
    const toplam = adaylar.reduce((s, o) => s + o.agirlik, 0);
    let x = Math.random() * toplam;
    for (const o of adaylar) {
      x -= o.agirlik;
      if (x <= 0) return o.id;
    }
    return adaylar[adaylar.length - 1].id;
  };

  const baslat = (id: string, t: number, gecis: number | null): Calan => {
    const h = havalar[id];
    const kanal = ctx.createGain();
    kanal.connect(cikis);
    if (gecis === null) {
      kanal.gain.value = h.seviye;
    } else {
      kanal.gain.setValueAtTime(0, t);
      kanal.gain.setValueCurveAtTime(egri(true, h.seviye), t, gecis);
    }
    const ambi = h.kur(ctx, kanal, t);
    // Tek havalık listede hiç geçiş olmaz
    const sure = secim.length > 1 ? rnd(...ayar.havaSn) : Infinity;
    return { id, ambi, kanal, seviye: h.seviye, t0: t, gecisBas: t + sure, son: Infinity };
  };

  aktif = baslat(sec(), bas, null);

  /** Çalan havadan sıradakine, `gecis` saniyelik yumuşak geçişle akar. */
  const gec = (t: number, gecis: number) => {
    const eski = aktif;
    const yeniId = sec(eski.id);
    aktif = baslat(yeniId, t, gecis);
    eski.kanal.gain.cancelScheduledValues(t);
    eski.kanal.gain.setValueAtTime(eski.seviye, t);
    eski.kanal.gain.setValueCurveAtTime(egri(false, eski.seviye), t, gecis);
    eski.ambi.durdur(t + gecis, 0.4);
    eski.son = t + gecis + 0.5;
    eskiler.push(eski);
  };

  return {
    planla(simdi) {
      const bit = simdi + 14;
      if (zorla) {
        gec(simdi + 0.05, zorla.gecis);
        zorla = null;
      } else if (bit >= aktif.gecisBas) {
        const gecis = rnd(...ayar.gecisSn);
        gec(Math.max(aktif.gecisBas, simdi + 0.05), gecis);
      }
      aktif.ambi.planla(simdi, bit);
      for (let i = eskiler.length - 1; i >= 0; i--) {
        const e = eskiler[i];
        if (e.son < simdi) eskiler.splice(i, 1);
        else e.ambi.planla(simdi, Math.min(bit, e.son));
      }
    },
    yeniListe(yeni, gecisSn = 8, simdi = ctx.currentTime) {
      const s = yeni.filter((o) => havalar[o.id] && o.agirlik > 0);
      if (!s.length) return;
      secim = s;
      if (!secim.some((o) => o.id === aktif.id)) zorla = { gecis: gecisSn };
      else if (secim.length === 1) aktif.gecisBas = Infinity;
      else if (!Number.isFinite(aktif.gecisBas)) aktif.gecisBas = simdi + rnd(...ayar.havaSn);
    },
    isaret(t) {
      aktif.ambi.isaret(t);
    },
    durdur(t, solma = 1) {
      for (const c of [aktif, ...eskiler]) c.ambi.durdur(t, solma);
    },
    anlik: () => aktif.id,
    calanlar: () => [aktif.id, ...eskiler.map((e) => e.id)],
  };
}
