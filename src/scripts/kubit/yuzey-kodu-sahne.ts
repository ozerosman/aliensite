// GÜRÜLTÜLÜ ÇİPTE BİLGİ SAKLAMAK sahnesi (Aşama 2: sahne iskeleti):
// - Döndürülmüş yüzey kodu kafesi (d = 3, 5, 7, 9), Z ve X yüzleri, veri kübitleri,
//   sendrom ışıkları, MWPM eşleştirme çizgileri, gizli hata / kullanıcı onarımı görünümü
// - Mantıksal hata – fiziksel hata eşik grafiği (Web Worker'da hesaplanır)
// - "Neden kopyalamıyorum?" CNOT dolanıklık mini sahnesi (iki-kubit.ts ile)
import { ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  DER_RAD,
  devreCalistir,
  dolaniklik,
  indirgenmis,
  type DevreAdimi,
} from './iki-kubit';
import {
  mantiksalHataMi,
  yuzeyCoz2B,
  yuzeyKoduKur,
  zSendromHesapla,
  type CozumSonucu,
  type YuzeyKoduYapi,
} from './yuzey-kodu';
import type { EgriSonuc, EslestirmeKipi, IsciYanit } from './yuzey-kodu-isci';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const YAZI_KALIN = 'bold 14px "JetBrains Mono Variable", ui-monospace, monospace';
const YAZI_METIN = '14px "Inter Variable", system-ui, sans-serif';
const D_RENK: Record<number, string> = {
  3: '#60a5fa',
  5: '#34d399',
  7: '#fbbf24',
  9: '#f472b6',
};

export function trSayi(x: number, bas = 2): string {
  const s = x.toFixed(bas).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

export function trYuzde(x: number, bas = 1): string {
  return '%' + trSayi(Math.max(0, Math.min(1, x)) * 100, bas);
}

interface KafesGeometri {
  w: number;
  h: number;
  adim: number;
  x0: number;
  y0: number;
}

export interface YuzeySahneDurum {
  d: number;
  yapi: YuzeyKoduYapi;
  hata: Uint8Array;
  kullaniciDuzeltme: Uint8Array;
  gizli: boolean;
  onarimKipi: boolean;
  perdeAcik: boolean;
  cozucuGoster: boolean;
  zincirGoster: boolean;
  kip: EslestirmeKipi;
  seciliP: number;
  klonAciDer: number;
  skorSenKurtardi: number;
  skorSenToplam: number;
  skorCozucuKurtardi: number;
  skorCozucuToplam: number;
  sonucMesaj: string;
}

export function kur(kok: HTMLElement): void {
  const kafesTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="kafes"]')!;
  const kCtx = kafesTuval.getContext('2d')!;
  const grafikTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="grafik"]')!;
  const gCtx = grafikTuval.getContext('2d')!;
  const klonTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="klon"]')!;
  const cCtx = klonTuval.getContext('2d')!;

  const durumEl = kok.querySelector<HTMLElement>('[data-durum]');
  const skorSenEl = kok.querySelector<HTMLElement>('[data-skor="sen"]');
  const skorCozEl = kok.querySelector<HTMLElement>('[data-skor="cozucu"]');
  const esikDurumEl = kok.querySelector<HTMLElement>('[data-esik-durum]');
  const klonBilgiEl = kok.querySelector<HTMLElement>('[data-klon-bilgi]');

  let palet: Renkler = renkler(kok);
  let kafesGeo: KafesGeometri = { w: 420, h: 420, adim: 60, x0: 80, y0: 80 };

  const dBas = 5;
  const durum: YuzeySahneDurum = {
    d: dBas,
    yapi: yuzeyKoduKur(dBas),
    hata: new Uint8Array(dBas * dBas),
    kullaniciDuzeltme: new Uint8Array(dBas * dBas),
    gizli: false,
    onarimKipi: false,
    perdeAcik: true,
    cozucuGoster: true,
    zincirGoster: false,
    kip: '2b',
    seciliP: 0.06,
    klonAciDer: 90,
    skorSenKurtardi: 0,
    skorSenToplam: 0,
    skorCozucuKurtardi: 0,
    skorCozucuToplam: 0,
    sonucMesaj: 'Kübide tıkla, X hatası koy; yanan Z yüzleri sendromu gösterir.',
  };

  // Başlangıçta örnek iki hata göster ki sahne açılır açılmaz dolu ve okunaklı olsun
  durum.hata[6] = 1;
  durum.hata[13] = 1;

  const egriler2B = new Map<number, EgriSonuc>();
  const egriler3B = new Map<number, EgriSonuc>();
  let aktifIsId = 0;
  let hesapSuruyor = false;

  const isci = new Worker(new URL('./yuzey-kodu-isci.ts', import.meta.url), { type: 'module' });

  function isciBaslat(kip: EslestirmeKipi) {
    aktifIsId++;
    hesapSuruyor = true;
    if (esikDurumEl) {
      esikDurumEl.textContent =
        kip === '2b'
          ? '2B eşik eğrileri Worker’da hesaplanıyor…'
          : '3B (ölçüm hatalı) eğriler Worker’da hesaplanıyor…';
    }
    isci.postMessage({ tip: 'hesapla', isId: aktifIsId, kip });
  }

  isci.onmessage = (e: MessageEvent<IsciYanit>) => {
    const m = e.data;
    if (m.isId !== aktifIsId) return;
    const hedef = m.kip === '2b' ? egriler2B : egriler3B;
    if (m.tip === 'egri' && m.egri) {
      hedef.set(m.egri.d, m.egri);
      grafikCiz();
    } else if (m.tip === 'bitti') {
      hesapSuruyor = false;
      grafikCiz();
      if (esikDurumEl) {
        esikDurumEl.textContent =
          m.kip === '2b'
            ? 'Hatasız ölçüm eşiği ≈ %10,3 · p sürüklenebilir'
            : 'Ölçüm hatalı (d tur) eşik ≈ %2,9 · p sürüklenebilir';
      }
    }
  };

  function kafesOlc(): void {
    const [w, h] = tuvalHazirla(kafesTuval, kCtx);
    const kenar = Math.min(w, h);
    const pay = durum.d >= 7 ? Math.max(36, kenar * 0.115) : Math.max(44, kenar * 0.14);
    const adim = (kenar - 2 * pay) / Math.max(1, durum.d - 1);
    const x0 = (w - adim * (durum.d - 1)) * 0.5;
    const y0 = (h - adim * (durum.d - 1)) * 0.5;
    kafesGeo = { w, h, adim, x0, y0 };
  }

  function kubitKonum(q: number): [number, number] {
    const r = Math.floor(q / durum.d);
    const c = q % durum.d;
    return [kafesGeo.x0 + c * kafesGeo.adim, kafesGeo.y0 + r * kafesGeo.adim];
  }

  function yuzMerkez(r: number, c: number): [number, number] {
    const { x0, y0, adim } = kafesGeo;
    const d = durum.d;
    // Kenar ikililerinde yarım daireyi hafifçe dışarı çek
    const mx =
      c < 0 ? x0 - adim * 0.28 : c >= d - 1 ? x0 + (d - 1) * adim + adim * 0.28 : x0 + (c + 0.5) * adim;
    const my =
      r < 0 ? y0 - adim * 0.28 : r >= d - 1 ? y0 + (d - 1) * adim + adim * 0.28 : y0 + (r + 0.5) * adim;
    return [mx, my];
  }

  function yuzSekilCiz(r: number, c: number, kubitler: number[], dolgu: string, cizgi: string) {
    const { x0, y0, adim } = kafesGeo;
    const d = durum.d;
    kCtx.beginPath();
    if (kubitler.length === 4) {
      kCtx.rect(x0 + c * adim, y0 + r * adim, adim, adim);
    } else if (c < 0) {
      // Sol kenar yarım daire
      const cy = y0 + (r + 0.5) * adim;
      kCtx.arc(x0, cy, adim * 0.5, Math.PI * 0.5, Math.PI * 1.5, false);
      kCtx.closePath();
    } else if (c >= d - 1) {
      // Sağ kenar yarım daire
      const cy = y0 + (r + 0.5) * adim;
      kCtx.arc(x0 + (d - 1) * adim, cy, adim * 0.5, -Math.PI * 0.5, Math.PI * 0.5, false);
      kCtx.closePath();
    } else if (r < 0) {
      // Üst kenar yarım daire
      const cx = x0 + (c + 0.5) * adim;
      kCtx.arc(cx, y0, adim * 0.5, Math.PI, 0, false);
      kCtx.closePath();
    } else {
      // Alt kenar yarım daire
      const cx = x0 + (c + 0.5) * adim;
      kCtx.arc(cx, y0 + (d - 1) * adim, adim * 0.5, 0, Math.PI, false);
      kCtx.closePath();
    }
    kCtx.fillStyle = dolgu;
    kCtx.fill();
    kCtx.strokeStyle = cizgi;
    kCtx.lineWidth = 1.25;
    kCtx.stroke();
  }

  function kafesCiz(): void {
    kafesOlc();
    const { w, h, adim, x0, y0 } = kafesGeo;
    const { yapi, d } = durum;
    kCtx.clearRect(0, 0, w, h);

    // Üst ve alt Z_L sınır vurguları
    const ustY = y0 - adim * 0.44;
    const altY = y0 + (d - 1) * adim + adim * 0.44;
    kCtx.save();
    kCtx.strokeStyle = palet.vurgu;
    kCtx.globalAlpha = 0.45;
    kCtx.lineWidth = 2;
    kCtx.setLineDash([6, 4]);
    kCtx.beginPath();
    kCtx.moveTo(x0 - adim * 0.3, ustY);
    kCtx.lineTo(x0 + (d - 1) * adim + adim * 0.3, ustY);
    kCtx.moveTo(x0 - adim * 0.3, altY);
    kCtx.lineTo(x0 + (d - 1) * adim + adim * 0.3, altY);
    kCtx.stroke();
    kCtx.restore();

    kCtx.font = YAZI;
    kCtx.fillStyle = palet.soluk;
    kCtx.textAlign = 'center';
    kCtx.textBaseline = 'bottom';
    kCtx.fillText('Üst sınır (Z_L)', w * 0.5, ustY - 4);
    kCtx.textBaseline = 'top';
    kCtx.fillText('Alt sınır', w * 0.5, altY + 4);

    // Sendrom ve çözücü
    const sendrom = zSendromHesapla(yapi, durum.hata);
    const cozum: CozumSonucu = yuzeyCoz2B(yapi, sendrom, true);
    const onarimAktif = durum.gizli && !durum.perdeAcik;
    let kalanSendrom = sendrom;
    if (onarimAktif) {
      const birlesik = new Uint8Array(yapi.nVeri);
      for (let q = 0; q < yapi.nVeri; q++) birlesik[q] = durum.hata[q] ^ durum.kullaniciDuzeltme[q];
      kalanSendrom = zSendromHesapla(yapi, birlesik);
    }

    // X yüzleri (sıcak kehribar tonu)
    for (const yuz of yapi.xYuzler) {
      yuzSekilCiz(yuz.r, yuz.c, yuz.kubitler, 'rgba(245, 158, 11, 0.14)', 'rgba(245, 158, 11, 0.38)');
    }

    // Z yüzleri (soğuk mavi; yananlar parlak mercan, onarımda söndürülenler kehribar çizgi)
    for (let i = 0; i < yapi.zYuzler.length; i++) {
      const yuz = yapi.zYuzler[i];
      const yandi = onarimAktif ? kalanSendrom[i] === 1 : sendrom[i] === 1;
      const sonduruldu = onarimAktif && sendrom[i] === 1 && kalanSendrom[i] === 0;
      yuzSekilCiz(
        yuz.r,
        yuz.c,
        yuz.kubitler,
        yandi
          ? 'rgba(244, 63, 94, 0.42)'
          : sonduruldu
            ? 'rgba(52, 211, 153, 0.24)'
            : 'rgba(56, 189, 248, 0.16)',
        yandi ? '#fb7185' : sonduruldu ? '#34d399' : 'rgba(56, 189, 248, 0.45)',
      );
      if (yandi) {
        const [mx, my] = yuzMerkez(yuz.r, yuz.c);
        kCtx.beginPath();
        kCtx.arc(mx, my, Math.max(5, adim * 0.14), 0, Math.PI * 2);
        kCtx.fillStyle = '#fb7185';
        kCtx.fill();
      }
    }

    // Çözücünün eşleştirme çizgileri
    if (durum.cozucuGoster && (!durum.gizli || durum.perdeAcik)) {
      kCtx.save();
      kCtx.strokeStyle = '#34d399';
      kCtx.lineWidth = 3;
      kCtx.lineCap = 'round';
      for (const [f1, f2] of cozum.ciftYuzler) {
        const [x1, y1] = yuzMerkez(yapi.zYuzler[f1].r, yapi.zYuzler[f1].c);
        const [x2, y2] = yuzMerkez(yapi.zYuzler[f2].r, yapi.zYuzler[f2].c);
        kCtx.beginPath();
        kCtx.moveTo(x1, y1);
        kCtx.lineTo(x2, y2);
        kCtx.stroke();
      }
      for (const s of cozum.sinirYuzler) {
        const yuz = yapi.zYuzler[s.yuz];
        const [x1, y1] = yuzMerkez(yuz.r, yuz.c);
        const sy = s.sinir === 'ust' ? ustY : altY;
        kCtx.beginPath();
        kCtx.moveTo(x1, y1);
        kCtx.lineTo(x1, sy);
        kCtx.stroke();
      }
      kCtx.restore();
    }

    // Boydan boya zincir vurgusu (sendrom 0 iken Z_L dönüyor)
    if (durum.zincirGoster) {
      const ortaC = Math.floor(d / 2);
      kCtx.save();
      kCtx.strokeStyle = '#f97316';
      kCtx.lineWidth = 4;
      kCtx.setLineDash([8, 5]);
      const [sx, sy] = kubitKonum(ortaC);
      const [ex, ey] = kubitKonum((d - 1) * d + ortaC);
      kCtx.beginPath();
      kCtx.moveTo(sx, sy - adim * 0.35);
      kCtx.lineTo(ex, ey + adim * 0.35);
      kCtx.stroke();
      kCtx.restore();
    }

    // Veri kübitleri
    const rKubit = Math.max(8, Math.min(16, adim * 0.24));
    const gercekGorunur = !durum.gizli || durum.perdeAcik;
    for (let q = 0; q < yapi.nVeri; q++) {
      const [qx, qy] = kubitKonum(q);
      const xVar = durum.hata[q] === 1;
      const senVar = durum.kullaniciDuzeltme[q] === 1;
      const cozVar = durum.cozucuGoster && gercekGorunur && cozum.duzeltme[q] === 1;

      kCtx.beginPath();
      kCtx.arc(qx, qy, rKubit, 0, Math.PI * 2);
      if (gercekGorunur && xVar) {
        kCtx.fillStyle = '#f43f5e';
      } else {
        kCtx.fillStyle = palet.zemin;
      }
      kCtx.fill();
      kCtx.lineWidth = senVar ? 3 : 1.75;
      kCtx.strokeStyle = senVar ? '#fbbf24' : cozVar ? '#34d399' : palet.metin;
      kCtx.stroke();

      if (gercekGorunur && xVar) {
        kCtx.font = YAZI_KALIN;
        kCtx.fillStyle = '#ffffff';
        kCtx.textAlign = 'center';
        kCtx.textBaseline = 'middle';
        kCtx.fillText('X', qx, qy + 0.5);
      } else if (senVar) {
        kCtx.font = YAZI_KALIN;
        kCtx.fillStyle = '#fbbf24';
        kCtx.textAlign = 'center';
        kCtx.textBaseline = 'middle';
        kCtx.fillText('✓', qx, qy + 0.5);
      }
    }

    // Kısa açıklama şeridi
    if (durumEl) {
      let yananAdet = 0;
      for (let i = 0; i < sendrom.length; i++) yananAdet += sendrom[i];
      if (durum.zincirGoster && yananAdet === 0) {
        durumEl.textContent =
          `Boydan boya X zinciri (${d} kübit): her Z yüzüne çift kez dokunduğu için 0 sendrom yanıyor ama Z_L döndü!`;
      } else if (onarimAktif) {
        let kalanYanan = 0;
        for (let i = 0; i < kalanSendrom.length; i++) kalanYanan += kalanSendrom[i];
        durumEl.textContent =
          kalanYanan === 0
            ? 'Gizli hata · Tüm sendromlar söndü! "Perdeyi aç" ile sonucu gör.'
            : `Gizli hata · ${kalanYanan}/${yananAdet} Z yüzü hâlâ yanıyor · Kübitlere tıklayıp söndür, sonra "Perdeyi aç"a bas.`;
      } else {
        const kalan = new Uint8Array(yapi.nVeri);
        for (let q = 0; q < yapi.nVeri; q++) kalan[q] = durum.hata[q] ^ cozum.duzeltme[q];
        const cozBozuldu = mantiksalHataMi(d, kalan);
        durumEl.textContent = `${durum.sonucMesaj} · Yanan Z yüzü: ${yananAdet} · Çözücü: ${
          cozBozuldu ? 'mantıksal bit döndü' : 'kurtardı'
        }`;
      }
    }

    if (skorSenEl) {
      skorSenEl.textContent = `${durum.skorSenKurtardi}/${durum.skorSenToplam}`;
    }
    if (skorCozEl) {
      skorCozEl.textContent = `${durum.skorCozucuKurtardi}/${durum.skorCozucuToplam}`;
    }
  }

  function grafikCiz(): void {
    const [w, h] = tuvalHazirla(grafikTuval, gCtx);
    gCtx.clearRect(0, 0, w, h);

    const pMaks = durum.kip === '2b' ? 0.18 : 0.055;
    const pEsik = durum.kip === '2b' ? 0.103 : 0.029;
    const sol = 58;
    const sag = 20;
    const ust = 28;
    const alt = 44;
    const gw = Math.max(40, w - sol - sag);
    const gh = Math.max(40, h - ust - alt);
    const px = (x: number) => sol + (x / pMaks) * gw;
    const py = (y: number) => ust + (1 - y / 0.5) * gh;

    // Izgara ve eksen çizgileri
    gCtx.strokeStyle = palet.cizgi;
    gCtx.lineWidth = 1;
    for (let y = 0; y <= 0.501; y += 0.1) {
      const yy = py(y);
      gCtx.beginPath();
      gCtx.moveTo(sol, yy);
      gCtx.lineTo(w - sag, yy);
      gCtx.stroke();
    }

    // Eşik düşey çizgisi
    const xEsik = px(pEsik);
    gCtx.save();
    gCtx.strokeStyle = palet.soluk;
    gCtx.setLineDash([5, 4]);
    gCtx.lineWidth = 1.5;
    gCtx.beginPath();
    gCtx.moveTo(xEsik, ust);
    gCtx.lineTo(xEsik, h - alt);
    gCtx.stroke();
    gCtx.restore();

    gCtx.font = YAZI;
    gCtx.fillStyle = palet.soluk;
    gCtx.textAlign = 'center';
    gCtx.textBaseline = 'bottom';
    gCtx.fillText(`eşik ≈ ${trYuzde(pEsik, 1)}`, xEsik, ust - 4);

    // Eğriler
    const kaynak = durum.kip === '2b' ? egriler2B : egriler3B;
    const ds = [3, 5, 7, 9];
    for (const d of ds) {
      const eg = kaynak.get(d);
      if (!eg) continue;
      gCtx.strokeStyle = D_RENK[d];
      gCtx.lineWidth = d === durum.d ? 3 : 2;
      gCtx.beginPath();
      for (let i = 0; i < eg.pDegerler.length; i++) {
        const xx = px(eg.pDegerler[i]);
        const yy = py(Math.min(0.5, eg.hataOranlari[i]));
        if (i === 0) gCtx.moveTo(xx, yy);
        else gCtx.lineTo(xx, yy);
      }
      gCtx.stroke();
    }

    // Kullanıcının sürüklediği p çizgisi
    const pxSec = px(Math.min(pMaks, Math.max(0, durum.seciliP)));
    gCtx.save();
    gCtx.strokeStyle = palet.vurgu;
    gCtx.lineWidth = 2;
    gCtx.beginPath();
    gCtx.moveTo(pxSec, ust);
    gCtx.lineTo(pxSec, h - alt);
    gCtx.stroke();
    gCtx.fillStyle = palet.vurgu;
    gCtx.beginPath();
    gCtx.arc(pxSec, ust + 8, 6, 0, Math.PI * 2);
    gCtx.fill();
    gCtx.restore();

    // Eksen etiketleri
    gCtx.font = YAZI;
    gCtx.fillStyle = palet.soluk;
    gCtx.textAlign = 'right';
    gCtx.textBaseline = 'middle';
    for (let y = 0; y <= 0.501; y += 0.1) {
      gCtx.fillText(trYuzde(y, 0), sol - 8, py(y));
    }
    gCtx.textAlign = 'center';
    gCtx.textBaseline = 'top';
    const xAdim = durum.kip === '2b' ? (gw < 250 ? 0.06 : 0.03) : gw < 250 ? 0.02 : 0.01;
    for (let x = 0; x <= pMaks + 1e-6; x += xAdim) {
      gCtx.fillText(trYuzde(x, 0), px(x), h - alt + 6);
    }
    gCtx.fillStyle = palet.metin;
    gCtx.font = YAZI_METIN;
    gCtx.fillText(
      `Fiziksel hata p (seçili: ${trYuzde(durum.seciliP, 1)})`,
      sol + gw * 0.5,
      h - 18,
    );

    // Lejant
    let lx = sol + 10;
    const ly = ust + 14;
    gCtx.font = YAZI;
    gCtx.textAlign = 'left';
    gCtx.textBaseline = 'middle';
    const lejAdim = gw < 260 ? 50 : 58;
    for (const d of ds) {
      gCtx.fillStyle = D_RENK[d];
      gCtx.fillRect(lx, ly - 5, 12, 10);
      gCtx.fillStyle = palet.metin;
      gCtx.fillText(`d=${d}`, lx + 16, ly);
      lx += lejAdim;
    }

    if (hesapSuruyor && kaynak.size === 0) {
      gCtx.fillStyle = palet.soluk;
      gCtx.textAlign = 'center';
      gCtx.fillText('Eğriler hesaplanıyor…', w * 0.5, h * 0.5);
    }
  }

  function klonCiz(): void {
    const [w, h] = tuvalHazirla(klonTuval, cCtx);
    cCtx.clearRect(0, 0, w, h);

    const teta = durum.klonAciDer * DER_RAD;
    const devre: DevreAdimi[] = [
      { tur: 'Ry', kubit: 1, aci: teta },
      { tur: 'CNOT12', kubit: 1 },
    ];
    const dSon = devreCalistir(devre);
    const cVal = dolaniklik(dSon);
    const b1 = indirgenmis(dSon, 1);
    const b2 = indirgenmis(dSon, 2);

    // İdeal kopya: |ψ⟩⊗|ψ⟩ = (α|0⟩+β|1⟩)⊗(α|0⟩+β|1⟩)
    const alpha = Math.cos(teta * 0.5);
    const beta = Math.sin(teta * 0.5);
    const kopyaOlas = [
      (alpha * alpha) ** 2,
      (alpha * beta) ** 2,
      (alpha * beta) ** 2,
      (beta * beta) ** 2,
    ];
    const cnotOlas = [0, 1, 2, 3].map((i) => dSon.re[i] ** 2 + dSon.im[i] ** 2);
    const etiketler = ['|00⟩', '|01⟩', '|10⟩', '|11⟩'];

    const solPay = 14;
    const ustPay = 30;
    const altPay = 34;
    const ortaX = w * 0.52;
    const barAlaniH = h - ustPay - altPay;

    // Sol yarı: 4 taban olasılığı (CNOT vs imkânsız ideal kopya)
    cCtx.font = YAZI_METIN;
    cCtx.fillStyle = palet.metin;
    cCtx.textAlign = 'left';
    cCtx.textBaseline = 'top';
    cCtx.fillText(
      w < 460 ? 'CNOT (dolu) · Kopya (kesikli)' : 'CNOT çıkışı (dolu) vs kopya olsaydı (çerçeve)',
      solPay,
      6,
    );

    const grupW = (ortaX - solPay - 12) / 4;
    for (let i = 0; i < 4; i++) {
      const gx = solPay + i * grupW + 4;
      const bw = Math.max(12, grupW - 10);
      const yTaban = ustPay + barAlaniH;

      // CNOT dolu çubuk
      const hCnot = cnotOlas[i] * (barAlaniH - 8);
      cCtx.fillStyle = '#38bdf8';
      cCtx.fillRect(gx, yTaban - hCnot, bw, hCnot);

      // İdeal kopya kesikli çerçeve
      const hKop = kopyaOlas[i] * (barAlaniH - 8);
      cCtx.save();
      cCtx.strokeStyle = '#fbbf24';
      cCtx.lineWidth = 2;
      cCtx.setLineDash([4, 3]);
      cCtx.strokeRect(gx - 2, yTaban - hKop, bw + 4, hKop);
      cCtx.restore();

      cCtx.font = YAZI;
      cCtx.fillStyle = palet.soluk;
      cCtx.textAlign = 'center';
      cCtx.textBaseline = 'top';
      cCtx.fillText(etiketler[i], gx + bw * 0.5, yTaban + 6);
    }

    // Sağ yarı: indirgenmiş tek-kübit ok boyları ve dolanıklık C
    const sagBas = ortaX + 10;
    const sagGen = Math.max(80, w - sagBas - 10);
    const r = Math.max(16, Math.min(34, sagGen * 0.2, barAlaniH * 0.42));
    const cy = ustPay + barAlaniH * 0.52;
    const cx1 = sagBas + sagGen * 0.27;
    const cx2 = sagBas + sagGen * 0.73;

    for (const [cx, vec, ad] of [
      [cx1, b1, '1. kübit'],
      [cx2, b2, '2. kübit'],
    ] as const) {
      cCtx.beginPath();
      cCtx.arc(cx, cy, r, 0, Math.PI * 2);
      cCtx.strokeStyle = palet.cizgi;
      cCtx.lineWidth = 1.5;
      cCtx.stroke();

      // x-z kesitinde indirgenmiş Bloch vektörü
      const vx = vec[0] * r;
      const vz = -vec[2] * r;
      cCtx.strokeStyle = '#f472b6';
      cCtx.lineWidth = 3;
      cCtx.beginPath();
      cCtx.moveTo(cx, cy);
      cCtx.lineTo(cx + vx, cy + vz);
      cCtx.stroke();

      cCtx.beginPath();
      cCtx.arc(cx + vx, cy + vz, 4, 0, Math.PI * 2);
      cCtx.fillStyle = '#f472b6';
      cCtx.fill();

      cCtx.font = YAZI;
      cCtx.fillStyle = palet.soluk;
      cCtx.textAlign = 'center';
      cCtx.textBaseline = 'top';
      cCtx.fillText(ad, cx, cy + r + 6);
    }

    if (klonBilgiEl) {
      const okBoy = Math.hypot(b1[0], b1[1], b1[2]);
      const durumYazi =
        cVal < 0.02
          ? 'Taban durumunda (|0⟩ veya |1⟩) CNOT kopyalar.'
          : 'Üst üste binmede CNOT kopyalamıyor, iki kübiti dolanıklaştırıyor (|01⟩ ve |10⟩ eksik).';
      klonBilgiEl.textContent = `θ = ${durum.klonAciDer}° · Dolanıklık C = ${trSayi(cVal, 2)} · Tek kübit ok boyu = ${trSayi(okBoy, 2)} · ${durumYazi}`;
    }
  }

  // ---------------------------------------------------------------- etkileşimler
  const perdeBtn = kok.querySelector<HTMLButtonElement>('[data-is="perde"]');
  const gizliBtn = kok.querySelector<HTMLButtonElement>('[data-is="gizli"]');
  const zincirBtn = kok.querySelector<HTMLButtonElement>('[data-is="zincir"]');
  const cozucuBtn = kok.querySelector<HTMLButtonElement>('[data-is="cozucu"]');
  const dButonlar = Array.from(kok.querySelectorAll<HTMLButtonElement>('[data-d]'));
  const kipButonlar = Array.from(kok.querySelectorAll<HTMLButtonElement>('[data-kip]'));
  const klonGirdi = kok.querySelector<HTMLInputElement>('[data-klon-aci]');
  const klonCikti = kok.querySelector<HTMLOutputElement>('[data-klon-aci-cikti]');

  let turPuanlandi = false;

  function dugmeDurumGuncelle() {
    for (const b of dButonlar) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.d) === durum.d));
    }
    for (const b of kipButonlar) {
      b.setAttribute('aria-pressed', String(b.dataset.kip === durum.kip));
    }
    if (gizliBtn) gizliBtn.setAttribute('aria-pressed', String(durum.onarimKipi));
    if (zincirBtn) zincirBtn.setAttribute('aria-pressed', String(durum.zincirGoster));
    if (cozucuBtn) cozucuBtn.setAttribute('aria-pressed', String(durum.cozucuGoster));
    if (perdeBtn) {
      perdeBtn.hidden = !durum.onarimKipi;
      perdeBtn.textContent = durum.perdeAcik ? 'Yeni gizli hata' : 'Perdeyi aç';
    }
  }

  function rastgeleHataUret(gizliOlsun: boolean) {
    durum.zincirGoster = false;
    durum.kullaniciDuzeltme.fill(0);
    const n = durum.yapi.nVeri;
    const pKullan = gizliOlsun ? Math.max(0.05, Math.min(0.14, durum.seciliP)) : Math.max(0.02, durum.seciliP);
    let deneme = 0;
    do {
      durum.hata.fill(0);
      for (let q = 0; q < n; q++) {
        if (Math.random() < pKullan) durum.hata[q] = 1;
      }
      deneme++;
      const s = zSendromHesapla(durum.yapi, durum.hata);
      let yanan = 0;
      for (let i = 0; i < s.length; i++) yanan += s[i];
      if (yanan > 0) break;
    } while (deneme < 30);

    // Çok düşük p'de hiç sendrom yanmadıysa tek bir rastgele hata koy
    const sSon = zSendromHesapla(durum.yapi, durum.hata);
    let yananSon = 0;
    for (let i = 0; i < sSon.length; i++) yananSon += sSon[i];
    if (yananSon === 0) {
      durum.hata[Math.floor(Math.random() * n)] = 1;
    }

    durum.gizli = gizliOlsun;
    durum.perdeAcik = !gizliOlsun;
    turPuanlandi = false;
    durum.sonucMesaj = gizliOlsun
      ? 'Gizli hata kondu: yalnız yanan yüzlere bakıp kübitlere tıkla.'
      : `p = ${trYuzde(pKullan, 1)} ile rastgele X hataları yerleştirildi.`;
    dugmeDurumGuncelle();
    kafesCiz();
  }

  function perdeyiAc() {
    if (!durum.onarimKipi) return;
    if (durum.perdeAcik) {
      rastgeleHataUret(true);
      return;
    }
    durum.perdeAcik = true;
    const { yapi, d } = durum;
    const sendrom = zSendromHesapla(yapi, durum.hata);
    const coz = yuzeyCoz2B(yapi, sendrom, true);

    const kalanKullanici = new Uint8Array(yapi.nVeri);
    const kalanCozucu = new Uint8Array(yapi.nVeri);
    for (let q = 0; q < yapi.nVeri; q++) {
      kalanKullanici[q] = durum.hata[q] ^ durum.kullaniciDuzeltme[q];
      kalanCozucu[q] = durum.hata[q] ^ coz.duzeltme[q];
    }
    const kalanSendrom = zSendromHesapla(yapi, kalanKullanici);
    let sonmeyen = 0;
    for (let i = 0; i < kalanSendrom.length; i++) sonmeyen += kalanSendrom[i];

    const senKurtardi = sonmeyen === 0 && !mantiksalHataMi(d, kalanKullanici);
    const cozKurtardi = !mantiksalHataMi(d, kalanCozucu);

    if (!turPuanlandi) {
      durum.skorSenToplam++;
      if (senKurtardi) durum.skorSenKurtardi++;
      durum.skorCozucuToplam++;
      if (cozKurtardi) durum.skorCozucuKurtardi++;
      turPuanlandi = true;
    }

    if (senKurtardi) {
      durum.sonucMesaj = 'Perde açıldı: kurtardın!';
    } else if (sonmeyen > 0) {
      durum.sonucMesaj = `Perde açıldı: ${sonmeyen} sendrom sönmedi (durum bozuldu).`;
    } else {
      durum.sonucMesaj = 'Perde açıldı: sendrom söndü ama mantıksal bit döndü!';
    }
    dugmeDurumGuncelle();
    kafesCiz();
  }

  function dDegistir(yeniD: number) {
    if (yeniD === durum.d) return;
    durum.d = yeniD;
    durum.yapi = yuzeyKoduKur(yeniD);
    durum.hata = new Uint8Array(yeniD * yeniD);
    durum.kullaniciDuzeltme = new Uint8Array(yeniD * yeniD);
    durum.zincirGoster = false;
    durum.onarimKipi = false;
    durum.gizli = false;
    durum.perdeAcik = true;
    turPuanlandi = false;
    // Yeni boyutta ortada küçük bir örnek hata koy
    const orta = Math.floor((yeniD * yeniD) / 2);
    durum.hata[orta] = 1;
    durum.sonucMesaj = `d = ${yeniD} (${yeniD * yeniD} veri kübiti) seçildi.`;
    dugmeDurumGuncelle();
    kafesCiz();
    grafikCiz();
  }

  function pGuncelleGrafikten(clientX: number) {
    const rect = grafikTuval.getBoundingClientRect();
    const x = clientX - rect.left;
    const sol = 58;
    const sag = 20;
    const gw = Math.max(40, rect.width - sol - sag);
    const pMaks = durum.kip === '2b' ? 0.18 : 0.055;
    const t = Math.max(0, Math.min(1, (x - sol) / gw));
    durum.seciliP = Math.round(t * pMaks * 1000) / 1000;
    grafikCiz();

    // Seçili p'de her d için aradeğerlemeli okuma
    if (esikDurumEl) {
      const kaynak = durum.kip === '2b' ? egriler2B : egriler3B;
      const parcalar: string[] = [];
      for (const d of [3, 5, 7, 9]) {
        const eg = kaynak.get(d);
        if (!eg || eg.pDegerler.length < 2) continue;
        const ps = eg.pDegerler;
        const hs = eg.hataOranlari;
        let val = hs[hs.length - 1];
        if (durum.seciliP <= ps[0]) {
          val = (durum.seciliP / ps[0]) * hs[0];
        } else {
          for (let i = 0; i < ps.length - 1; i++) {
            if (durum.seciliP >= ps[i] && durum.seciliP <= ps[i + 1]) {
              const f = (durum.seciliP - ps[i]) / (ps[i + 1] - ps[i]);
              val = hs[i] * (1 - f) + hs[i + 1] * f;
              break;
            }
          }
        }
        parcalar.push(`d=${d}: ${trYuzde(val, 1)}`);
      }
      if (parcalar.length > 0) {
        esikDurumEl.textContent = `p = ${trYuzde(durum.seciliP, 1)} → ${parcalar.join(' · ')}`;
      }
    }
  }

  // Kafeste kübite tıklama
  const onKafesTikla = (e: PointerEvent) => {
    const rect = kafesTuval.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const esik2 = (kafesGeo.adim * 0.44) ** 2;
    let enYakin = -1;
    let enMes2 = esik2;
    for (let q = 0; q < durum.yapi.nVeri; q++) {
      const [qx, qy] = kubitKonum(q);
      const d2 = (mx - qx) ** 2 + (my - qy) ** 2;
      if (d2 < enMes2) {
        enMes2 = d2;
        enYakin = q;
      }
    }
    if (enYakin < 0) return;

    if (durum.onarimKipi && !durum.perdeAcik) {
      durum.kullaniciDuzeltme[enYakin] ^= 1;
    } else {
      durum.zincirGoster = false;
      durum.hata[enYakin] ^= 1;
      durum.kullaniciDuzeltme.fill(0);
      durum.sonucMesaj = `Kübit ${enYakin + 1} ${durum.hata[enYakin] ? 'bozuldu (X)' : 'temizlendi'}.`;
    }
    dugmeDurumGuncelle();
    kafesCiz();
  };
  kafesTuval.addEventListener('pointerdown', onKafesTikla);

  // Grafik üzerinde p sürükleme
  let surukleniyorP = false;
  const onGrafikBas = (e: PointerEvent) => {
    surukleniyorP = true;
    grafikTuval.setPointerCapture(e.pointerId);
    pGuncelleGrafikten(e.clientX);
  };
  const onGrafikHareket = (e: PointerEvent) => {
    if (!surukleniyorP) return;
    pGuncelleGrafikten(e.clientX);
  };
  const onGrafikBirak = (e: PointerEvent) => {
    if (!surukleniyorP) return;
    surukleniyorP = false;
    if (grafikTuval.hasPointerCapture(e.pointerId)) {
      grafikTuval.releasePointerCapture(e.pointerId);
    }
  };
  grafikTuval.addEventListener('pointerdown', onGrafikBas);
  grafikTuval.addEventListener('pointermove', onGrafikHareket);
  grafikTuval.addEventListener('pointerup', onGrafikBirak);
  grafikTuval.addEventListener('pointercancel', onGrafikBirak);

  // Üst çubuk düğmeleri
  const onKokTikla = (e: MouseEvent) => {
    const hedef = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!hedef) return;

    if (hedef.dataset.d) {
      dDegistir(Number(hedef.dataset.d));
      return;
    }

    if (hedef.dataset.kip === '2b' || hedef.dataset.kip === '3b') {
      const yeniKip: EslestirmeKipi = hedef.dataset.kip;
      if (yeniKip !== durum.kip) {
        durum.kip = yeniKip;
        durum.seciliP = yeniKip === '2b' ? 0.06 : 0.02;
        dugmeDurumGuncelle();
        grafikCiz();
        isciBaslat(yeniKip);
      }
      return;
    }

    const islem = hedef.dataset.is;
    if (islem === 'rastgele') {
      rastgeleHataUret(durum.onarimKipi);
    } else if (islem === 'gizli') {
      durum.onarimKipi = !durum.onarimKipi;
      if (durum.onarimKipi) {
        rastgeleHataUret(true);
      } else {
        durum.gizli = false;
        durum.perdeAcik = true;
        durum.kullaniciDuzeltme.fill(0);
        durum.sonucMesaj = 'Serbest düzenleme kipi: kübitlere tıklayarak X hatası koy.';
        dugmeDurumGuncelle();
        kafesCiz();
      }
    } else if (islem === 'perde') {
      perdeyiAc();
    } else if (islem === 'zincir') {
      durum.zincirGoster = !durum.zincirGoster;
      durum.onarimKipi = false;
      durum.gizli = false;
      durum.perdeAcik = true;
      durum.kullaniciDuzeltme.fill(0);
      durum.hata.fill(0);
      if (durum.zincirGoster) {
        const ortaC = Math.floor(durum.d / 2);
        for (let r = 0; r < durum.d; r++) durum.hata[r * durum.d + ortaC] = 1;
      }
      dugmeDurumGuncelle();
      kafesCiz();
    } else if (islem === 'cozucu') {
      durum.cozucuGoster = !durum.cozucuGoster;
      dugmeDurumGuncelle();
      kafesCiz();
    } else if (islem === 'temizle') {
      durum.hata.fill(0);
      durum.kullaniciDuzeltme.fill(0);
      durum.zincirGoster = false;
      durum.onarimKipi = false;
      durum.gizli = false;
      durum.perdeAcik = true;
      turPuanlandi = false;
      durum.sonucMesaj = 'Kafes temizlendi.';
      dugmeDurumGuncelle();
      kafesCiz();
    }
  };
  kok.addEventListener('click', onKokTikla);

  // "Neden kopyalamıyorum?" açı kaydırıcısı
  const onKlonGirdi = () => {
    if (!klonGirdi) return;
    durum.klonAciDer = Number(klonGirdi.value) || 0;
    if (klonCikti) klonCikti.textContent = `${durum.klonAciDer}°`;
    klonCiz();
  };
  klonGirdi?.addEventListener('input', onKlonGirdi);

  const temaKapat = ayarDegisince(() => {
    palet = renkler(kok);
    kafesCiz();
    grafikCiz();
    klonCiz();
  });

  const ro = new ResizeObserver(() => {
    palet = renkler(kok);
    kafesCiz();
    grafikCiz();
    klonCiz();
  });
  ro.observe(kafesTuval);
  ro.observe(grafikTuval);
  ro.observe(klonTuval);

  dugmeDurumGuncelle();
  kafesCiz();
  grafikCiz();
  klonCiz();
  isciBaslat('2b');

  ayrilirkenYap(() => {
    kafesTuval.removeEventListener('pointerdown', onKafesTikla);
    grafikTuval.removeEventListener('pointerdown', onGrafikBas);
    grafikTuval.removeEventListener('pointermove', onGrafikHareket);
    grafikTuval.removeEventListener('pointerup', onGrafikBirak);
    grafikTuval.removeEventListener('pointercancel', onGrafikBirak);
    kok.removeEventListener('click', onKokTikla);
    klonGirdi?.removeEventListener('input', onKlonGirdi);
    temaKapat();
    ro.disconnect();
    isci.terminate();
  });
}
