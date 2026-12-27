// Eğim alanı tezgâhı: ifade kutusu, eşit boylu eğim çizgileri, akan çözüm eğrileri ve Euler karşılaştırması.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, guzelAdim, renkler, tuvalHazirla } from '../sim';
import {
  HAZIR_DENKLEMLER,
  denklemDerle,
  ikiYonluCozum,
  type CozumSinir,
  type EgimFonksiyonu,
  type Nokta,
} from './egimAlani';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const EN_COK_EGRI = 12;

interface EgriKaydi {
  x0: number;
  y0: number;
  sol: Nokta[];
  sag: Nokta[];
  eulerSol: Nokta[];
  eulerSag: Nokta[];
  ilerleme: number; // 0..1 arası akış animasyonu
}

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

/** Eğim büyüklüğüne göre renk (yatay -> soğuk/mavi, dik -> sıcak/turuncu). */
function egimRengi(m: number): string {
  const u = Math.atan(Math.abs(m)) / (Math.PI * 0.5); // 0..1
  const h = 205 - u * 175; // 205 (mavi) -> 30 (turuncu)
  const s = 65 + u * 20;
  const l = 58 + u * 8;
  return `hsl(${h.toFixed(0)}, ${s.toFixed(0)}%, ${l.toFixed(0)}%)`;
}

export function kur(kok: HTMLElement): void {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const ctx = tuval.getContext('2d')!;
  const ifadeInput = kok.querySelector<HTMLInputElement>('[data-ifade]')!;
  const hataEl = kok.querySelector<HTMLElement>('[data-hata]')!;
  const eulerBtn = kok.querySelector<HTMLButtonElement>('[data-is="euler"]')!;
  const eulerSatir = kok.querySelector<HTMLElement>('[data-euler-satir]')!;
  const hInput = kok.querySelector<HTMLInputElement>('[data-giris="h"]')!;
  const hOut = kok.querySelector<HTMLElement>('[data-cikti="h"]')!;
  const temizleBtn = kok.querySelector<HTMLButtonElement>('[data-is="temizle"]')!;
  const hazirBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hazir]')];

  let aktifF: EgimFonksiyonu = denklemDerle('x - y').f;
  let gor: CozumSinir = { xMin: -3, xMax: 5, yMin: -3, yMax: 5 };
  let eulerAcik = false;
  let eulerH = Number(hInput.value);
  let egriler: EgriKaydi[] = [];

  // Geometri önbelleği
  let w = 600;
  let h = 450;
  let suruklenenIndeks: number | null = null;
  let aktifIsaretci: number | null = null;

  const px = (x: number) => ((x - gor.xMin) / (gor.xMax - gor.xMin)) * w;
  const py = (y: number) => h - ((y - gor.yMin) / (gor.yMax - gor.yMin)) * h;
  const veriX = (p: number) => gor.xMin + (p / w) * (gor.xMax - gor.xMin);
  const veriY = (p: number) => gor.yMin + ((h - p) / h) * (gor.yMax - gor.yMin);

  function cozumSiniri(): CozumSinir {
    const yPay = (gor.yMax - gor.yMin) * 1.5;
    return {
      xMin: gor.xMin,
      xMax: gor.xMax,
      yMin: gor.yMin - yPay,
      yMax: gor.yMax + yPay,
    };
  }

  function egriHesapla(x0: number, y0: number, hemen = false): EgriKaydi {
    const sinir = cozumSiniri();
    const rk4H = Math.min(0.02, (gor.xMax - gor.xMin) / 420);
    const rk = ikiYonluCozum(aktifF, x0, y0, rk4H, sinir, 'rk4');
    const eu = eulerAcik ? ikiYonluCozum(aktifF, x0, y0, eulerH, sinir, 'euler') : { sol: [], sag: [] };
    const animKapali = !animAcik() || document.documentElement.dataset.anim === 'kapali';
    return {
      x0,
      y0,
      sol: rk.sol,
      sag: rk.sag,
      eulerSol: eu.sol,
      eulerSag: eu.sag,
      ilerleme: hemen || animKapali ? 1 : 0,
    };
  }

  function tumunuYenidenHesapla(hemen = true) {
    egriler = egriler.map((e) => egriHesapla(e.x0, e.y0, hemen));
    ciz();
  }

  function ifadeUygula(kaynak: string, hazirMi = false) {
    try {
      const derli = denklemDerle(kaynak);
      aktifF = derli.f;
      hataEl.hidden = true;
      hataEl.textContent = '';
      if (!hazirMi) {
        for (const b of hazirBtnler) b.setAttribute('aria-pressed', String(b.dataset.hazir === kaynak.trim()));
      }
      tumunuYenidenHesapla(true);
    } catch (err) {
      // Hatalı ifadede eski alan kalır, yalnız hata yazılır
      hataEl.hidden = false;
      hataEl.textContent = err instanceof Error ? err.message : 'Geçersiz ifade.';
    }
  }

  function parcaCiz(noktalar: Nokta[], oran: number, renk: string, kalinlik: number, kesikli = false) {
    if (noktalar.length < 2) return;
    const sonIndeks = Math.max(1, Math.min(noktalar.length - 1, Math.floor((noktalar.length - 1) * oran)));
    ctx.save();
    ctx.strokeStyle = renk;
    ctx.lineWidth = kalinlik;
    if (kesikli) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(px(noktalar[0].x), py(noktalar[0].y));
    for (let i = 1; i <= sonIndeks; i++) {
      ctx.lineTo(px(noktalar[i].x), py(noktalar[i].y));
    }
    ctx.stroke();
    ctx.restore();
  }

  function ciz() {
    const r = renkler(kok);
    [w, h] = tuvalHazirla(tuval, ctx);

    ctx.fillStyle = r.zemin || '#080d18';
    ctx.fillRect(0, 0, w, h);

    // 1. Izgara ve eksenler (>=14px etiketler)
    const dx = guzelAdim(gor.xMax - gor.xMin, 7);
    const dy = guzelAdim(gor.yMax - gor.yMin, 5);
    const basX = Math.max(0, -Math.floor(Math.log10(dx)));
    const basY = Math.max(0, -Math.floor(Math.log10(dy)));

    ctx.save();
    ctx.font = YAZI;
    ctx.lineWidth = 1;

    // Izgara çizgileri
    ctx.strokeStyle = r.cizgi;
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    for (let x = Math.ceil(gor.xMin / dx) * dx; x <= gor.xMax + 1e-9; x += dx) {
      const p = Math.round(px(x)) + 0.5;
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
    }
    for (let y = Math.ceil(gor.yMin / dy) * dy; y <= gor.yMax + 1e-9; y += dy) {
      const p = Math.round(py(y)) + 0.5;
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Eksen çizgileri
    const ex = Math.round(Math.min(w - 1, Math.max(0, px(0)))) + 0.5;
    const ey = Math.round(Math.min(h - 1, Math.max(0, py(0)))) + 0.5;
    ctx.strokeStyle = r.soluk;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(0, ey);
    ctx.lineTo(w, ey);
    ctx.moveTo(ex, 0);
    ctx.lineTo(ex, h);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 2. Eşit boyda eğim çizgileri
    const sutun = Math.max(14, Math.min(28, Math.round(w / 32)));
    const satir = Math.max(10, Math.min(20, Math.round(h / 32)));
    const yariBoy = Math.min(w / sutun, h / satir) * 0.34;
    const olcekX = w / (gor.xMax - gor.xMin);
    const olcekY = h / (gor.yMax - gor.yMin);

    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.72;
    for (let j = 0; j < satir; j++) {
      const y = gor.yMin + ((j + 0.5) / satir) * (gor.yMax - gor.yMin);
      const cy = py(y);
      for (let i = 0; i < sutun; i++) {
        const x = gor.xMin + ((i + 0.5) / sutun) * (gor.xMax - gor.xMin);
        const m = aktifF(x, y);
        if (!Number.isFinite(m)) continue;
        // Piksel uzayında yön vektörü: (1 * olcekX, -m * olcekY)
        const vx = olcekX;
        const vy = -m * olcekY;
        const boy = Math.hypot(vx, vy);
        if (boy < 1e-12) continue;
        const ux = (vx / boy) * yariBoy;
        const uy = (vy / boy) * yariBoy;
        const cx = px(x);

        ctx.strokeStyle = egimRengi(m);
        ctx.beginPath();
        ctx.moveTo(cx - ux, cy - uy);
        ctx.lineTo(cx + ux, cy + uy);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Eksen sayıları (çakışmasız)
    ctx.fillStyle = r.metin;
    ctx.strokeStyle = r.zemin || '#080d18';
    ctx.lineWidth = 5;
    const sayiYaz = (t: string, x: number, y: number) => { ctx.strokeText(t, x, y); ctx.fillText(t, x, y); };
    const xYaziY = ey > h - 22 ? ey - 8 : ey + 17;
    ctx.textAlign = 'center';
    for (let x = Math.ceil(gor.xMin / dx) * dx; x <= gor.xMax + 1e-9; x += dx) {
      if (Math.abs(x) < dx * 0.25) continue;
      const p = px(x);
      if (p < 28 || p > w - 28) continue;
      sayiYaz(trSayi(x, basX), p, xYaziY);
    }
    const ySagda = ex < 44;
    ctx.textAlign = ySagda ? 'left' : 'right';
    const yYaziX = ySagda ? ex + 7 : ex - 7;
    for (let y = Math.ceil(gor.yMin / dy) * dy; y <= gor.yMax + 1e-9; y += dy) {
      if (Math.abs(y) < dy * 0.25) continue;
      const p = py(y);
      if (p < 22 || p > h - 22) continue;
      sayiYaz(trSayi(y, basY), yYaziX, p + 5);
    }

    // 3. Çözüm eğrileri (RK4 ve açıksa Euler)
    for (const e of egriler) {
      if (eulerAcik) {
        parcaCiz(e.eulerSol, e.ilerleme, r.sicak || '#f59e0b', 2, true);
        parcaCiz(e.eulerSag, e.ilerleme, r.sicak || '#f59e0b', 2, true);
      }
      parcaCiz(e.sol, e.ilerleme, r.vurgu, 2.5, false);
      parcaCiz(e.sag, e.ilerleme, r.vurgu, 2.5, false);

      // Bırakılan başlangıç noktası (sürüklenebilir tutamak)
      const nx = px(e.x0);
      const ny = py(e.y0);
      ctx.fillStyle = r.metin;
      ctx.beginPath();
      ctx.arc(nx, ny, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = r.vurgu;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Alt köşe kısa ipucu (yalnız boşken)
    if (egriler.length === 0) {
      ctx.fillStyle = r.soluk;
      ctx.textAlign = 'left';
      ctx.fillText('Bir noktaya tıkla; eğri iki yana aksın', 12, h - 12);
    }
    ctx.restore();
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (dt) => {
      let devam = false;
      for (const e of egriler) {
        if (e.ilerleme < 1) {
          e.ilerleme = Math.min(1, e.ilerleme + dt * 1.4);
          if (e.ilerleme < 1) devam = true;
        }
      }
      ciz();
      if (!devam) dongu.durdur();
    },
  });

  function tuvalKonum(e: PointerEvent): [number, number] {
    const rect = tuval.getBoundingClientRect();
    const sx = rect.width > 0 ? tuval.clientWidth / rect.width : 1;
    const sy = rect.height > 0 ? tuval.clientHeight / rect.height : 1;
    return [(e.clientX - rect.left) * sx, (e.clientY - rect.top) * sy];
  }

  function pointerDown(e: PointerEvent) {
    if (aktifIsaretci !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const [ex, ey] = tuvalKonum(e);

    // Önce mevcut bir başlangıç noktasının yakınına mı tıklandı bak
    let bulunan: number | null = null;
    let enYakin = 18;
    for (let i = 0; i < egriler.length; i++) {
      const d = Math.hypot(ex - px(egriler[i].x0), ey - py(egriler[i].y0));
      if (d < enYakin) {
        enYakin = d;
        bulunan = i;
      }
    }

    aktifIsaretci = e.pointerId;
    tuval.setPointerCapture(e.pointerId);
    e.preventDefault();

    if (bulunan !== null) {
      suruklenenIndeks = bulunan;
      return;
    }

    // Yeni nokta bırak
    const x0 = veriX(ex);
    const y0 = veriY(ey);
    if (egriler.length >= EN_COK_EGRI) egriler.shift();
    const yeni = egriHesapla(x0, y0, false);
    egriler.push(yeni);
    suruklenenIndeks = egriler.length - 1;
    ciz();
    if (yeni.ilerleme < 1) dongu.baslat();
  }

  function pointerMove(e: PointerEvent) {
    if (aktifIsaretci !== e.pointerId || suruklenenIndeks === null) return;
    const [ex, ey] = tuvalKonum(e);
    const x0 = veriX(ex);
    const y0 = veriY(ey);
    egriler[suruklenenIndeks] = egriHesapla(x0, y0, true);
    ciz();
  }

  function pointerUp(e: PointerEvent) {
    if (aktifIsaretci !== e.pointerId) return;
    aktifIsaretci = null;
    suruklenenIndeks = null;
  }

  tuval.style.touchAction = 'none';
  tuval.addEventListener('pointerdown', pointerDown);
  tuval.addEventListener('pointermove', pointerMove);
  tuval.addEventListener('pointerup', pointerUp);
  tuval.addEventListener('pointercancel', pointerUp);

  const ifadeDin = () => ifadeUygula(ifadeInput.value);
  ifadeInput.addEventListener('input', ifadeDin);

  const hazirDin: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of hazirBtnler) {
    const fn = () => {
      const ifade = btn.dataset.hazir!;
      const ornek = HAZIR_DENKLEMLER.find((o) => o.ifade === ifade);
      if (ornek) {
        gor = { xMin: ornek.gorunum[0], xMax: ornek.gorunum[1], yMin: ornek.gorunum[2], yMax: ornek.gorunum[3] };
      }
      ifadeInput.value = ifade;
      for (const b of hazirBtnler) b.setAttribute('aria-pressed', String(b === btn));
      ifadeUygula(ifade, true);
      if (ornek) {
        egriler = [egriHesapla(ornek.baslangic[0], ornek.baslangic[1], false)];
        ciz();
        if (egriler[0].ilerleme < 1) dongu.baslat();
      }
    };
    btn.addEventListener('click', fn);
    hazirDin.push([btn, fn]);
  }

  const eulerTikla = () => {
    eulerAcik = !eulerAcik;
    eulerBtn.setAttribute('aria-pressed', String(eulerAcik));
    eulerSatir.hidden = !eulerAcik;
    tumunuYenidenHesapla(true);
  };
  const hDegisti = () => {
    eulerH = Number(hInput.value);
    hOut.textContent = trSayi(eulerH, 2);
    tumunuYenidenHesapla(true);
  };
  const temizleTikla = () => {
    egriler = [];
    ciz();
  };
  const yenidenCiz = () => ciz();

  eulerBtn.addEventListener('click', eulerTikla);
  hInput.addEventListener('input', hDegisti);
  temizleBtn.addEventListener('click', temizleTikla);
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', yenidenCiz);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    tuval.removeEventListener('pointerdown', pointerDown);
    tuval.removeEventListener('pointermove', pointerMove);
    tuval.removeEventListener('pointerup', pointerUp);
    tuval.removeEventListener('pointercancel', pointerUp);
    ifadeInput.removeEventListener('input', ifadeDin);
    for (const [b, fn] of hazirDin) b.removeEventListener('click', fn);
    eulerBtn.removeEventListener('click', eulerTikla);
    hInput.removeEventListener('input', hDegisti);
    temizleBtn.removeEventListener('click', temizleTikla);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', yenidenCiz);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  // Başlangıç durumu: x - y ve (0, 1) eğrisi
  hOut.textContent = trSayi(eulerH, 2);
  egriler = [egriHesapla(0, 1, true)];
  ciz();
}
