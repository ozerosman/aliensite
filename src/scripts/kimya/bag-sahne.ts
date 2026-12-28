// İKİ ATOM NEDEN BİRLEŞİR sahnesi: sürüklenen iki çekirdek, gerçek |ψ|² / ψ / fark bulutu,
// altta E(R) ve kinetik-potansiyel (T, V) grafiği, gerçek indirgenmiş kütleli titreşim,
// enerji basamakları (1–4 elektron) ve 2p σ/π örtüşme görünümü.
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  A0_PM,
  ATOM_ZAMANI_FS,
  H2_INDIRGENMIS_KUTLE,
  HARTREE_EV,
  enIyiZeta,
  lcaoHesap,
  molekulBasamagi,
  pOrbitalOrtustur,
  tamCozumH2Arti,
} from './bag';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const YAZI_METIN = '14px "Inter Variable", system-ui, sans-serif';
const R_MIN = 0.65;
const R_MAKS = 7.0;
const BULUT_W = 240;
const BULUT_H = 136;
const YAVAS_KATI = 1e14; // Gerçek H₂⁺ titreşim periyodu ~14 fs → 10¹⁴× yavaşlatılmış (~1,4 s/salınım)

export type BulutGorunum = 'yogunluk' | 'dalga' | 'fark' | 'p2';
export type GrafikKip = 'enerji' | 'tv';

function trSayi(x: number, bas = 2): string {
  const s = x.toFixed(bas).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

export function kur(kok: HTMLElement): void {
  const bulutTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="bulut"]')!;
  const bCtx = bulutTuval.getContext('2d')!;
  const egriTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="egri"]')!;
  const eCtx = egriTuval.getContext('2d')!;
  const bilgiEl = kok.querySelector<HTMLElement>('[data-bilgi]')!;
  const basamakEl = kok.querySelector<HTMLElement>('[data-basamak]')!;

  let palet: Renkler = renkler(kok);
  let R = 2.0;
  let vR = 0;
  let titresiyor = false;
  let karsiBag = false;
  let zetaSerbest = true;
  let gorunum: BulutGorunum = 'yogunluk';
  let grafikKip: GrafikKip = 'enerji';
  let elektronSay = 1;

  const EGRI_N = 120;
  const egriR = new Float64Array(EGRI_N);
  const egriEp = new Float64Array(EGRI_N);
  const egriEm = new Float64Array(EGRI_N);
  const egriTp = new Float64Array(EGRI_N);
  const egriVp = new Float64Array(EGRI_N);

  function egrileriKur() {
    for (let i = 0; i < EGRI_N; i++) {
      const r = R_MIN + ((R_MAKS - R_MIN) * i) / (EGRI_N - 1);
      const s = zetaSerbest ? enIyiZeta(r) : lcaoHesap(r, 1);
      egriR[i] = r;
      egriEp[i] = s.EArti;
      egriEm[i] = s.EEksi;
      egriTp[i] = s.TArti;
      egriVp[i] = s.VArti;
    }
  }
  egrileriKur();

  const tamRef = tamCozumH2Arti(2.0, 44, 62);

  const araTuval = document.createElement('canvas');
  araTuval.width = BULUT_W;
  araTuval.height = BULUT_H;
  const araCtx = araTuval.getContext('2d')!;
  const imgData = araCtx.createImageData(BULUT_W, BULUT_H);
  const piksel = imgData.data;

  const egriEks = new Eksen({ x: [R_MIN, R_MAKS], y: [-0.7, 0.35], bosluk: [24, 16, 34, 52] });
  const tvEks = new Eksen({ x: [R_MIN, R_MAKS], y: [-1.8, 1.5], bosluk: [24, 16, 34, 52] });

  function anlikHesap() {
    return zetaSerbest ? enIyiZeta(R) : lcaoHesap(R, 1);
  }

  function kuvvetR(r: number): number {
    const h = 0.01;
    const a = zetaSerbest ? enIyiZeta(Math.max(R_MIN * 0.8, r - h)) : lcaoHesap(Math.max(R_MIN * 0.8, r - h), 1);
    const b = zetaSerbest ? enIyiZeta(r + h) : lcaoHesap(r + h, 1);
    const ea = karsiBag ? a.EEksi : a.EArti;
    const eb = karsiBag ? b.EEksi : b.EArti;
    return -(eb - ea) / (2 * h);
  }

  function bulutCiz() {
    const [w, h] = tuvalHazirla(bulutTuval, bCtx);
    if (w < 80 || h < 60) return;

    const sonuc = anlikHesap();
    const zeta = sonuc.zeta;
    const gorZ = 5.4;
    const gorRho = gorZ * (BULUT_H / BULUT_W);
    const yariR = 0.5 * R;
    const norm1s = Math.sqrt((zeta * zeta * zeta) / Math.PI);
    const norm1 = Math.sqrt(1 / Math.PI);
    const bol = Math.sqrt(Math.max(1e-12, 2 * (karsiBag ? 1 - sonuc.S : 1 + sonuc.S)));

    for (let py = 0; py < BULUT_H; py++) {
      const rho = ((py / (BULUT_H - 1)) * 2 - 1) * gorRho;
      const rho2 = rho * rho;
      for (let px = 0; px < BULUT_W; px++) {
        const z = ((px / (BULUT_W - 1)) * 2 - 1) * gorZ;
        const p = (py * BULUT_W + px) * 4;
        const za = z + yariR;
        const zb = z - yariR;
        const ra = Math.sqrt(rho2 + za * za);
        const rb = Math.sqrt(rho2 + zb * zb);

        let r = 8;
        let g = 12;
        let b = 22;

        if (gorunum === 'p2') {
          const val = !karsiBag
            ? za * Math.exp(-0.5 * ra) - zb * Math.exp(-0.5 * rb)
            : rho * (Math.exp(-0.5 * ra) + Math.exp(-0.5 * rb));
          const s = Math.max(-1, Math.min(1, val * 1.45));
          if (s >= 0) {
            r = Math.round(12 + 235 * s);
            g = Math.round(18 + 150 * s);
            b = Math.round(30 + 60 * s);
          } else {
            const a = -s;
            r = Math.round(12 + 60 * a);
            g = Math.round(18 + 165 * a);
            b = Math.round(30 + 220 * a);
          }
        } else {
          const phiA = norm1s * Math.exp(-zeta * ra);
          const phiB = norm1s * Math.exp(-zeta * rb);
          const psi = (karsiBag ? phiA - phiB : phiA + phiB) / bol;
          const yog = psi * psi;
          if (gorunum === 'yogunluk') {
            const s = Math.min(1, Math.pow(yog * 6.5, 0.52));
            r = Math.round(9 + 115 * s + 130 * s * s);
            g = Math.round(13 + 178 * s + 55 * s * s);
            b = Math.round(24 + 225 * Math.pow(s, 0.85));
          } else if (gorunum === 'dalga') {
            const s = Math.max(-1, Math.min(1, psi * 2.1));
            if (s >= 0) {
              r = Math.round(10 + 235 * s);
              g = Math.round(16 + 155 * s);
              b = Math.round(28 + 65 * s);
            } else {
              const a = -s;
              r = Math.round(10 + 55 * a);
              g = Math.round(16 + 160 * a);
              b = Math.round(28 + 222 * a);
            }
          } else {
            const a1 = norm1 * Math.exp(-ra);
            const a2 = norm1 * Math.exp(-rb);
            const fark = yog - 0.5 * (a1 * a1 + a2 * a2);
            const s = Math.max(-1, Math.min(1, fark * 18));
            if (s >= 0) {
              r = Math.round(12 + 238 * s);
              g = Math.round(16 + 165 * s);
              b = Math.round(26 + 50 * s);
            } else {
              const a = -s;
              r = Math.round(12 + 45 * a);
              g = Math.round(16 + 135 * a);
              b = Math.round(26 + 225 * a);
            }
          }
        }
        piksel[p] = r;
        piksel[p + 1] = g;
        piksel[p + 2] = b;
        piksel[p + 3] = 255;
      }
    }

    araCtx.putImageData(imgData, 0, 0);
    bCtx.imageSmoothingEnabled = true;
    bCtx.drawImage(araTuval, 0, 0, w, h);

    // Çekirdek konumları (sürüklenebilir iki proton)
    const xA = w * (0.5 - (0.5 * R) / gorZ * 0.5);
    const xB = w * (0.5 + (0.5 * R) / gorZ * 0.5);
    const yC = h * 0.5;

    // Karşı-bağlayıcıda düğüm düzlemi çizgisi
    if (karsiBag && gorunum !== 'p2') {
      bCtx.setLineDash([5, 4]);
      bCtx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      bCtx.lineWidth = 1.4;
      bCtx.beginPath();
      bCtx.moveTo(w * 0.5, 10);
      bCtx.lineTo(w * 0.5, h - 10);
      bCtx.stroke();
      bCtx.setLineDash([]);
    }

    for (const [cx, ad] of [
      [xA, '+'],
      [xB, '+'],
    ] as const) {
      bCtx.fillStyle = '#ff8f6b';
      bCtx.strokeStyle = '#fff';
      bCtx.lineWidth = 2;
      bCtx.beginPath();
      bCtx.arc(cx, yC, 9, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.stroke();
      bCtx.font = YAZI;
      bCtx.fillStyle = '#070b14';
      bCtx.textAlign = 'center';
      bCtx.textBaseline = 'middle';
      bCtx.fillText(ad, cx, yC + 0.5);
    }

    bCtx.textBaseline = 'alphabetic';
    bCtx.font = YAZI_METIN;
    bCtx.fillStyle = 'rgba(235, 242, 255, 0.92)';
    bCtx.textAlign = 'left';
    const ustMetin =
      gorunum === 'p2'
        ? `2p ${karsiBag ? 'π' : 'σ'} örtüşmesi: S = ${trSayi(
            karsiBag ? pOrbitalOrtustur(R, 1, 36, 48).pi : pOrbitalOrtustur(R, 1, 36, 48).sigma,
            3,
          )}`
        : w >= 480
          ? `R = ${trSayi(R, 2)} a₀ (${trSayi(R * A0_PM, 1)} pm) · ${karsiBag ? 'Çıkar' : 'Topla'} · sürükle`
          : `R = ${trSayi(R, 2)} a₀ · ${karsiBag ? 'Çıkar' : 'Topla'}`;
    bCtx.fillText(ustMetin, 12, 22);

    if (w >= 430) {
      bCtx.textAlign = 'right';
      bCtx.fillStyle = 'rgba(210, 224, 248, 0.8)';
      bCtx.fillText('10¹⁴× yavaş', w - 12, 22);
    }

    const eGuncel = karsiBag ? sonuc.EEksi : sonuc.EArti;
    const tGuncel = karsiBag ? sonuc.TEksi : sonuc.TArti;
    const vGuncel = karsiBag ? sonuc.VEksi : sonuc.VArti;
    bilgiEl.textContent =
      `E = ${trSayi(eGuncel, 4)} Ha (${trSayi((eGuncel + 0.5) * HARTREE_EV, 2)} eV ayrık H'ye göre) · ` +
      `T = ${trSayi(tGuncel, 3)} Ha · V = ${trSayi(vGuncel, 3)} Ha · ζ = ${trSayi(sonuc.zeta, 3)} · ` +
      `Tam(R=2): ${trSayi(tamRef.E, 4)} Ha`;
  }

  function egriCiz() {
    const [w, h] = tuvalHazirla(egriTuval, eCtx);
    if (w < 80 || h < 60) return;
    const sonuc = anlikHesap();

    if (grafikKip === 'enerji') {
      egriEks.boyut(w, h);
      egriEks.ciz(eCtx, palet, { izgara: true, etiket: true, xAd: 'R (a₀)', yAd: 'E (Ha)' });

      // Ayrık H + p⁺ eşiği (E = -0,5 Ha)
      eCtx.setLineDash([4, 4]);
      eCtx.strokeStyle = 'rgba(255,255,255,0.35)';
      eCtx.beginPath();
      eCtx.moveTo(egriEks.sol, egriEks.py(-0.5));
      eCtx.lineTo(egriEks.sag, egriEks.py(-0.5));
      eCtx.stroke();
      eCtx.setLineDash([]);

      // E_+ (bağlayıcı) ve E_- (karşı-bağlayıcı)
      const ciz = (veri: Float64Array, renk: string, kalin: number) => {
        eCtx.strokeStyle = renk;
        eCtx.lineWidth = kalin;
        eCtx.beginPath();
        let acik = false;
        for (let i = 0; i < EGRI_N; i++) {
          const yv = veri[i];
          if (yv < -0.7 || yv > 0.35) {
            acik = false;
            continue;
          }
          const px = egriEks.px(egriR[i]);
          const py = egriEks.py(yv);
          acik ? eCtx.lineTo(px, py) : eCtx.moveTo(px, py);
          acik = true;
        }
        eCtx.stroke();
      };
      ciz(egriEp, '#7ee8fa', karsiBag ? 1.5 : 2.6);
      ciz(egriEm, '#ff8f6b', karsiBag ? 2.6 : 1.5);

      // Tam çözüm dibi noktası (R=2)
      egriEks.nokta(eCtx, 2.0, tamRef.E, '#ffd27a', 4.5);

      // Anlık konum noktası
      const eAn = karsiBag ? sonuc.EEksi : sonuc.EArti;
      if (eAn >= -0.7 && eAn <= 0.35) {
        egriEks.nokta(eCtx, R, eAn, '#ffffff', 5.5);
      }

      eCtx.font = YAZI;
      eCtx.textAlign = 'right';
      eCtx.fillStyle = '#7ee8fa';
      eCtx.fillText('— E+ (topla)', w - 12, 16);
      eCtx.fillStyle = '#ff8f6b';
      eCtx.fillText('— E− (çıkar)', w - 135, 16);
      eCtx.fillStyle = '#ffd27a';
      eCtx.fillText('● tam R=2', w - 255, 16);
    } else {
      // Kinetik T(R) ve potansiyel V(R) payları (ayrık H'ye göre ΔT = T - 0,5, ΔV = V + 1,0)
      tvEks.boyut(w, h);
      tvEks.ciz(eCtx, palet, { izgara: true, etiket: true, xAd: 'R (a₀)', yAd: 'Ha' });

      const cizTV = (veri: Float64Array, ofset: number, renk: string) => {
        eCtx.strokeStyle = renk;
        eCtx.lineWidth = 2.2;
        eCtx.beginPath();
        let acik = false;
        for (let i = 0; i < EGRI_N; i++) {
          const yv = veri[i] + ofset;
          if (yv < -1.8 || yv > 1.5) {
            acik = false;
            continue;
          }
          const px = tvEks.px(egriR[i]);
          const py = tvEks.py(yv);
          acik ? eCtx.lineTo(px, py) : eCtx.moveTo(px, py);
          acik = true;
        }
        eCtx.stroke();
      };
      cizTV(egriTp, -0.5, '#ff8f6b'); // ΔT = T - 0,5 (yaklaşınca önce düşer, dipten önce fırlar!)
      cizTV(egriVp, 1.0, '#7ee8fa'); // ΔV = V + 1,0 (dipte potansiyel düşer, kinetik yükselir!)
      cizTV(egriEp, 0.5, '#ffd27a'); // ΔE = ΔT + ΔV

      tvEks.nokta(eCtx, R, sonuc.TArti - 0.5, '#ff8f6b', 4.5);
      tvEks.nokta(eCtx, R, sonuc.VArti + 1.0, '#7ee8fa', 4.5);
      tvEks.nokta(eCtx, R, sonuc.EArti + 0.5, '#ffd27a', 4.5);

      eCtx.font = YAZI;
      eCtx.textAlign = 'right';
      eCtx.fillStyle = '#ff8f6b';
      eCtx.fillText('— ΔT (kinetik)', w - 12, 16);
      eCtx.fillStyle = '#7ee8fa';
      eCtx.fillText('— ΔV (potansiyel)', w - 145, 16);
      eCtx.fillStyle = '#ffd27a';
      eCtx.fillText('— ΔE', w - 300, 16);
    }
  }

  function basamakGuncelle() {
    const b = molekulBasamagi(elektronSay);
    const ok = (kac: number) => (kac === 0 ? '—' : kac === 1 ? '↑' : '↑↓');
    basamakEl.innerHTML =
      `<span><b>${b.ad}</b> (${elektronSay} e⁻) · bağ derecesi: <b>${trSayi(b.bagDerecesi, b.bagDerecesi % 1 ? 1 : 0)}</b></span>` +
      `<span>σ* (karşı-bağ): <code>${ok(b.karsiElektron)}</code> · σ (bağlayıcı): <code>${ok(b.bagElektron)}</code></span>`;
  }

  function hepsiniCiz() {
    palet = renkler(kok);
    bulutCiz();
    egriCiz();
    basamakGuncelle();
  }

  const rGirdi = kok.querySelector<HTMLInputElement>('[data-g="R"]')!;
  const rCikti = kok.querySelector<HTMLOutputElement>('[data-o="R"]')!;
  const birlesimBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-birlesim]')];
  const gorBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-gor]')];
  const grafikBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-grafik]')];
  const zetaBtn = kok.querySelector<HTMLButtonElement>('[data-zeta]')!;
  const birakBtn = kok.querySelector<HTMLButtonElement>('[data-birak]')!;
  const eBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-e]')];

  function rGuncelle() {
    rGirdi.value = String(R);
    rCikti.textContent = `${trSayi(R, 2)} a₀`;
  }

  let dongu: ReturnType<typeof donguKur> | null = null;
  function titresimBaslat() {
    if (!animAcik()) return;
    titresiyor = true;
    vR = 0;
    dongu?.baslat();
  }
  function titresimDurdur() {
    titresiyor = false;
    vR = 0;
    dongu?.durdur();
  }

  // 1) İki çekirdeği sürükle; bırakınca E(R) eğrisinde kayıp titreşir
  let bulutSurukle = false;
  const gorZ = 5.4;
  function buluttanROku(e: PointerEvent) {
    const rect = bulutTuval.getBoundingClientRect();
    const xN = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1; // [-1, 1]
    const yeniR = Math.abs(xN) * gorZ * 2;
    R = Math.max(R_MIN, Math.min(R_MAKS, yeniR));
    rGuncelle();
    bulutCiz();
    egriCiz();
  }
  bulutTuval.addEventListener('pointerdown', (e) => {
    bulutSurukle = true;
    titresimDurdur();
    bulutTuval.setPointerCapture(e.pointerId);
    buluttanROku(e);
  });
  bulutTuval.addEventListener('pointermove', (e) => {
    if (!bulutSurukle) return;
    buluttanROku(e);
  });
  const bulutBirak = () => {
    if (!bulutSurukle) return;
    bulutSurukle = false;
    titresimBaslat();
  };
  bulutTuval.addEventListener('pointerup', bulutBirak);
  bulutTuval.addEventListener('pointercancel', () => {
    bulutSurukle = false;
  });

  // 2) E(R) grafiği üstünde sürükleme
  let egriSurukle = false;
  function egridenROku(e: PointerEvent) {
    const rect = egriTuval.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const eks = grafikKip === 'enerji' ? egriEks : tvEks;
    R = Math.max(R_MIN, Math.min(R_MAKS, eks.veriX(px)));
    rGuncelle();
    bulutCiz();
    egriCiz();
  }
  egriTuval.addEventListener('pointerdown', (e) => {
    egriSurukle = true;
    titresimDurdur();
    egriTuval.setPointerCapture(e.pointerId);
    egridenROku(e);
  });
  egriTuval.addEventListener('pointermove', (e) => {
    if (!egriSurukle) return;
    egridenROku(e);
  });
  const egriBirak = () => {
    if (!egriSurukle) return;
    egriSurukle = false;
    titresimBaslat();
  };
  egriTuval.addEventListener('pointerup', egriBirak);
  egriTuval.addEventListener('pointercancel', () => {
    egriSurukle = false;
  });

  // 3) Kaydırıcı ve düğmeler
  rGirdi.addEventListener('input', () => {
    const x = Number(rGirdi.value);
    if (!Number.isFinite(x)) return;
    titresimDurdur();
    R = Math.max(R_MIN, Math.min(R_MAKS, x));
    rGuncelle();
    bulutCiz();
    egriCiz();
  });

  birlesimBtnler.forEach((b) => {
    b.addEventListener('click', () => {
      karsiBag = b.dataset.birlesim === 'cikar';
      birlesimBtnler.forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      hepsiniCiz();
    });
  });

  gorBtnler.forEach((b) => {
    b.addEventListener('click', () => {
      gorunum = b.dataset.gor as BulutGorunum;
      gorBtnler.forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      bulutCiz();
    });
  });

  grafikBtnler.forEach((b) => {
    b.addEventListener('click', () => {
      grafikKip = b.dataset.grafik as GrafikKip;
      grafikBtnler.forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      egriCiz();
    });
  });

  zetaBtn.addEventListener('click', () => {
    zetaSerbest = !zetaSerbest;
    zetaBtn.setAttribute('aria-pressed', String(zetaSerbest));
    zetaBtn.textContent = zetaSerbest ? 'ζ serbest' : 'ζ = 1 sabit';
    egrileriKur();
    hepsiniCiz();
  });

  birakBtn.addEventListener('click', () => {
    if (!karsiBag && Math.abs(R - 2.0) < 0.25) {
      R = 3.2;
      rGuncelle();
    }
    titresimBaslat();
  });

  eBtnler.forEach((b) => {
    b.addEventListener('click', () => {
      elektronSay = Number(b.dataset.e) || 1;
      eBtnler.forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      basamakGuncelle();
    });
  });

  const paletDinle = () => hepsiniCiz();
  window.addEventListener('uzayli:palet', paletDinle);

  rGuncelle();
  hepsiniCiz();

  const ro = new ResizeObserver(hepsiniCiz);
  ro.observe(bulutTuval);
  ro.observe(egriTuval);

  dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (dt) => {
      if (!titresiyor || !animAcik()) return;
      const dtAu = (dt * 1e15) / YAVAS_KATI / ATOM_ZAMANI_FS;
      const altAdim = 12;
      const h = dtAu / altAdim;
      for (let k = 0; k < altAdim; k++) {
        const a1 = kuvvetR(R) / H2_INDIRGENMIS_KUTLE;
        vR += 0.5 * h * a1;
        R += h * vR;
        if (R < R_MIN) {
          R = R_MIN;
          vR = Math.abs(vR) * 0.85;
        } else if (R > R_MAKS) {
          R = R_MAKS;
          vR = 0;
          titresiyor = false;
          dongu?.durdur();
          break;
        }
        const a2 = kuvvetR(R) / H2_INDIRGENMIS_KUTLE;
        vR += 0.5 * h * a2;
        vR *= 0.9994;
      }
      if (Math.abs(vR) < 1e-5 && Math.abs(kuvvetR(R)) < 2e-4) {
        titresiyor = false;
        dongu?.durdur();
      }
      rGuncelle();
      bulutCiz();
      egriCiz();
    },
  });

  ayrilirkenYap(() => {
    dongu?.durdur();
    ro.disconnect();
    window.removeEventListener('uzayli:palet', paletDinle);
  });
}
