// GÜRÜLTÜLÜ ÇİPTE BİLGİ SAKLAMAK sahnesi (Aşama 2: sahne iskeleti):
// - Döndürülmüş yüzey kodu kafesi (d = 3, 5, 7, 9), Z ve X yüzleri, veri kübitleri,
//   sendrom ışıkları, MWPM eşleştirme çizgileri, gizli hata / kullanıcı onarımı görünümü
// - Mantıksal hata – fiziksel hata eşik grafiği (Web Worker'da hesaplanır)
// - "Neden kopyalamıyorum?" CNOT dolanıklık mini sahnesi (iki-kubit.ts ile)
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
    const pay = Math.max(44, kenar * 0.14);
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
    const { x0, y0, adim, d } = { ...kafesGeo, d: durum.d };
    // Kenar ikililerinde yarım daireyi hafifçe dışarı çek
    const mx =
      c < 0 ? x0 - adim * 0.28 : c >= d - 1 ? x0 + (d - 1) * adim + adim * 0.28 : x0 + (c + 0.5) * adim;
    const my =
      r < 0 ? y0 - adim * 0.28 : r >= d - 1 ? y0 + (d - 1) * adim + adim * 0.28 : y0 + (r + 0.5) * adim;
    return [mx, my];
  }

  function yuzSekilCiz(r: number, c: number, kubitler: number[], dolgu: string, cizgi: string) {
    const { x0, y0, adim, d } = { ...kafesGeo, d: durum.d };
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

    // X yüzleri (sıcak kehribar tonu)
    for (const yuz of yapi.xYuzler) {
      yuzSekilCiz(yuz.r, yuz.c, yuz.kubitler, 'rgba(245, 158, 11, 0.14)', 'rgba(245, 158, 11, 0.38)');
    }

    // Z yüzleri (soğuk mavi; yananlar parlak mercan)
    for (let i = 0; i < yapi.zYuzler.length; i++) {
      const yuz = yapi.zYuzler[i];
      const yandi = sendrom[i] === 1;
      yuzSekilCiz(
        yuz.r,
        yuz.c,
        yuz.kubitler,
        yandi ? 'rgba(244, 63, 94, 0.42)' : 'rgba(56, 189, 248, 0.16)',
        yandi ? '#fb7185' : 'rgba(56, 189, 248, 0.45)',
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
      } else if (durum.gizli && !durum.perdeAcik) {
        durumEl.textContent = `Gizli hata · ${yananAdet} Z yüzü yanıyor · Düzeltmek için kübitlere tıkla, sonra "Perdeyi aç"a bas.`;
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
    const xAdim = durum.kip === '2b' ? 0.03 : 0.01;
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
    for (const d of ds) {
      gCtx.fillStyle = D_RENK[d];
      gCtx.fillRect(lx, ly - 5, 12, 10);
      gCtx.fillStyle = palet.metin;
      gCtx.fillText(`d=${d}`, lx + 16, ly);
      lx += 58;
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

    const solPay = 18;
    const ustPay = 30;
    const altPay = 34;
    const ortaX = w * 0.52;
    const barAlaniH = h - ustPay - altPay;

    // Sol yarı: 4 taban olasılığı (CNOT vs imkânsız ideal kopya)
    cCtx.font = YAZI_METIN;
    cCtx.fillStyle = palet.metin;
    cCtx.textAlign = 'left';
    cCtx.textBaseline = 'top';
    cCtx.fillText('CNOT çıkışı (dolu) vs kopya olsaydı (çerçeve)', solPay, 6);

    const grupW = (ortaX - solPay - 16) / 4;
    for (let i = 0; i < 4; i++) {
      const gx = solPay + i * grupW + 6;
      const bw = Math.max(16, grupW - 14);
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
    const sagX = ortaX + 16;
    const r = Math.min(34, (w - sagX - 24) * 0.22, barAlaniH * 0.42);
    const cy = ustPay + barAlaniH * 0.52;
    const cx1 = sagX + r + 8;
    const cx2 = sagX + r * 3 + 30;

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

  const ro = new ResizeObserver(() => {
    palet = renkler(kok);
    kafesCiz();
    grafikCiz();
    klonCiz();
  });
  ro.observe(kafesTuval);
  ro.observe(grafikTuval);
  ro.observe(klonTuval);

  kafesCiz();
  grafikCiz();
  klonCiz();
  isciBaslat('2b');

  ayrilirkenYap(() => {
    ro.disconnect();
    isci.terminate();
  });
}
