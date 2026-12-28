// Dalga paketi ve tünel sahnesi: |ψ|² faz rengiyle dolu alan, V(x) potansiyeli,
// fareyle duvar çizme ve paketi değiştirmeyen konum ölçümleri.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla } from '../sim';
import {
  adim,
  bolgeOlasilik,
  durumKur,
  gecme,
  hazirPotansiyel,
  konumOlc,
  paketBaslat,
  potansiyelGuncelle,
  type HazirDuvar,
} from './dalga-paketi';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const GORUNUR_YARI = 15;
const TAMPON = 6;
const X_MIN = -(GORUNUR_YARI + TAMPON);
const X_MAX = GORUNUR_YARI + TAMPON;
const IZGARA_N = 421; // dx = 0,1
const SABIT_DT = 0.025;
const ZAMAN_HIZI = 2.4; // simülasyon zamanı / gerçek saniye
const V_TAVAN = 5.0; // tuvalde gösterilen en yüksek potansiyel
const EN_COK_OLCUM = 600;

// Faz açısı [0, 2π) → HSL renk tablosu (kare başına dize ayrılmasın)
const FAZ_ADIM = 256;
const FAZ_RENK: string[] = Array.from(
  { length: FAZ_ADIM },
  (_, i) => `hsl(${Math.round((i / FAZ_ADIM) * 360)}, 76%, 54%)`,
);

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function trYuzde(oran: number): string {
  const s = (Math.max(0, Math.min(1, oran)) * 100).toFixed(1).replace('.', ',');
  return '%' + s;
}

export function kur(kok: HTMLElement): void {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const ctx = tuval.getContext('2d')!;

  const k0Girdi = kok.querySelector<HTMLInputElement>('[data-g="k0"]')!;
  const sigmaGirdi = kok.querySelector<HTMLInputElement>('[data-g="sigma"]')!;
  const v0Girdi = kok.querySelector<HTMLInputElement>('[data-g="v0"]')!;
  const enGirdi = kok.querySelector<HTMLInputElement>('[data-g="en"]')!;

  const k0Cikti = kok.querySelector<HTMLOutputElement>('[data-o="k0"]')!;
  const sigmaCikti = kok.querySelector<HTMLOutputElement>('[data-o="sigma"]')!;
  const v0Cikti = kok.querySelector<HTMLOutputElement>('[data-o="v0"]')!;
  const enCikti = kok.querySelector<HTMLOutputElement>('[data-o="en"]')!;

  const solSayi = kok.querySelector<HTMLElement>('[data-s="sol"]')!;
  const sagSayi = kok.querySelector<HTMLElement>('[data-s="sag"]')!;
  const formulSayi = kok.querySelector<HTMLElement>('[data-s="formul"]')!;
  const olcumSayi = kok.querySelector<HTMLElement>('[data-s="olcum"]')!;

  const firlatBtn = kok.querySelector<HTMLButtonElement>('[data-is="firlat"]')!;
  const durBtn = kok.querySelector<HTMLButtonElement>('[data-is="dur"]')!;
  const olcBtn = kok.querySelector<HTMLButtonElement>('[data-is="olc"]')!;
  const duvarSilBtn = kok.querySelector<HTMLButtonElement>('[data-is="duvar-sil"]')!;
  const hazirBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-duvar]')];

  const durum = durumKur({
    n: IZGARA_N,
    xMin: X_MIN,
    xMax: X_MAX,
    dt: SABIT_DT,
    sogurucu: true,
    tampon: TAMPON,
    sogurucuGuc: 3.5,
  });

  let aktifDuvar: HazirDuvar | 'elle' = 'tek';
  let k0 = Number(k0Girdi.value);
  let sigma = Number(sigmaGirdi.value);
  let v0 = Number(v0Girdi.value);
  let en = Number(enGirdi.value);
  let birikim = 0;

  // Ölçüm noktaları (sabit tampon, kare başına dizi ayrılmaz)
  const olcumX = new Float64Array(EN_COK_OLCUM);
  const olcumY = new Float64Array(EN_COK_OLCUM); // tuvalde üst üste binmesin diye [0,1] ofset
  let olcumAdet = 0;
  let olcumYaz = 0;

  // Çizim geometrisi (fareyle potansiyel çizimi için önbellek)
  let cSol = 48;
  let cSag = 600;
  let cUst = 28;
  let cAlt = 300;
  let ciziliyor = false;
  let aktifIsaretci: number | null = null;
  let oncekiIndeks = -1;
  let oncekiV = 0;

  function baslangicX(): number {
    if (aktifDuvar === 'yay') return -4.5;
    if (aktifDuvar === 'kuyu') return -1.5;
    // Paketin sol kanadı ekrana sığsın, engelin solunda kalsın
    return Math.max(-11.5, Math.min(-5.5, -(en * 0.5 + 2.8 * sigma + 1.2)));
  }

  function olcumTemizle() {
    olcumAdet = 0;
    olcumYaz = 0;
    olcumSayi.textContent = '0';
  }

  function ciktiGuncelle() {
    k0Cikti.textContent = trSayi(k0, 2);
    sigmaCikti.textContent = trSayi(sigma, 2);
    v0Cikti.textContent = trSayi(v0, 2);
    enCikti.textContent = trSayi(en, 2);
  }

  function hazirDugmeGuncelle() {
    for (const b of hazirBtnler) {
      b.setAttribute('aria-pressed', String(b.dataset.duvar === aktifDuvar));
    }
  }

  function paketiKur() {
    birikim = 0;
    olcumTemizle();
    paketBaslat(durum, baslangicX(), k0, sigma);
  }

  function duvariKur(tur: HazirDuvar) {
    aktifDuvar = tur;
    hazirPotansiyel(durum, tur, v0, en);
    hazirDugmeGuncelle();
  }

  function sayilariGuncelle() {
    const bol = aktifDuvar === 'tek' ? en * 0.5 : 0;
    const { sol, sag } = bolgeOlasilik(durum, bol, true);
    solSayi.textContent = trYuzde(sol);
    sagSayi.textContent = trYuzde(sag);
    if (aktifDuvar === 'tek') {
      const E = 0.5 * k0 * k0;
      formulSayi.textContent = trYuzde(gecme(E, v0, en));
    } else {
      formulSayi.textContent = '—';
    }
  }

  function dugmeDurumu(oynuyor: boolean) {
    firlatBtn.setAttribute('aria-pressed', String(oynuyor));
    durBtn.setAttribute('aria-pressed', String(!oynuyor));
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    adim: (dt) => {
      if (document.documentElement.dataset.anim === 'kapali') {
        dongu.durdur();
        return;
      }
      birikim += dt * ZAMAN_HIZI;
      let sayac = 0;
      while (birikim >= SABIT_DT && sayac < 14) {
        adim(durum);
        birikim -= SABIT_DT;
        sayac++;
      }
      if (birikim > SABIT_DT * 14) birikim = 0;
      ciz();
    },
    degisince: dugmeDurumu,
  });

  function xPiksel(xv: number): number {
    return cSol + ((xv + GORUNUR_YARI) / (2 * GORUNUR_YARI)) * (cSag - cSol);
  }

  function vPiksel(vv: number): number {
    const oran = Math.max(0, Math.min(1, vv / V_TAVAN));
    return cAlt - oran * (cAlt - cUst);
  }

  function ciz() {
    const [w, h] = tuvalHazirla(tuval, ctx);
    if (w < 40 || h < 40) return;
    const r = renkler(kok);

    cSol = 46;
    cSag = Math.max(cSol + 20, w - 16);
    cUst = 28;
    cAlt = Math.max(cUst + 30, h - 38);
    const alanW = cSag - cSol;
    const alanH = cAlt - cUst;

    const { gorunurBas, gorunurSon, x, re, im, v } = durum;

    // 1) Yatay enerji ızgarası
    ctx.save();
    ctx.font = YAZI;
    ctx.lineWidth = 1;
    for (let ev = 0; ev <= V_TAVAN; ev += 1) {
      const py = Math.round(vPiksel(ev)) + 0.5;
      ctx.strokeStyle = r.cizgi;
      ctx.globalAlpha = ev === 0 ? 0.9 : 0.35;
      ctx.beginPath();
      ctx.moveTo(cSol, py);
      ctx.lineTo(cSag, py);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (ev === 0 || ev === 2 || ev === 4 || (alanH > 220 && ev % 1 === 0)) {
        ctx.fillStyle = r.soluk;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(ev), cSol - 8, py);
      }
    }

    // Dikey merkez çizgisi (x = 0)
    const px0 = Math.round(xPiksel(0)) + 0.5;
    ctx.strokeStyle = r.cizgi;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(px0, cUst);
    ctx.lineTo(px0, cAlt);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 2) Potansiyel V(x) dolgusu ve sınırı
    ctx.beginPath();
    ctx.moveTo(xPiksel(x[gorunurBas]), cAlt);
    for (let i = gorunurBas; i <= gorunurSon; i++) {
      ctx.lineTo(xPiksel(x[i]), vPiksel(v[i]));
    }
    ctx.lineTo(xPiksel(x[gorunurSon]), cAlt);
    ctx.closePath();
    ctx.fillStyle = r.soluk;
    ctx.globalAlpha = 0.16;
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = r.soluk;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = gorunurBas; i <= gorunurSon; i++) {
      const px = xPiksel(x[i]);
      const py = vPiksel(v[i]);
      if (i === gorunurBas) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 3) Ortalama enerji seviyesi E = k0²/2 (kesikli çizgi)
    const E = 0.5 * k0 * k0;
    if (E > 0 && E <= V_TAVAN) {
      const pyE = Math.round(vPiksel(E)) + 0.5;
      ctx.strokeStyle = r.sicak || r.vurgu;
      ctx.globalAlpha = 0.55;
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cSol, pyE);
      ctx.lineTo(cSag, pyE);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (w >= 340) {
        ctx.fillStyle = r.sicak || r.vurgu;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`E = ${trSayi(E, 2)}`, cSol + 6, Math.max(cUst + 16, pyE - 3));
      }
    }

    // 4) |ψ(x)|² faz rengiyle dolu alan
    // Ölçek sabit: başlangıç paketinin tepesine göre orantılı, böylece yayılma ve tünel kıyaslanır
    const pOlcek = Math.max(0.45, 0.9 / Math.max(0.5, sigma));
    const sutunW = Math.max(1.5, alanW / (gorunurSon - gorunurBas) + 0.6);

    for (let i = gorunurBas; i <= gorunurSon; i++) {
      const ri = re[i];
      const mi = im[i];
      const p = ri * ri + mi * mi;
      if (p < 1e-6) continue;
      const yuk = Math.min(alanH * 0.94, (p / pOlcek) * alanH * 0.84);
      const px = xPiksel(x[i]);
      const faz = Math.atan2(mi, ri); // (−π, π]
      const idx = Math.floor(((faz + Math.PI) / (2 * Math.PI)) * FAZ_ADIM) & (FAZ_ADIM - 1);
      ctx.fillStyle = FAZ_RENK[idx];
      ctx.fillRect(px - sutunW * 0.5, cAlt - yuk, sutunW, yuk);
    }

    // |ψ(x)|² üst kenar çizgisi
    ctx.strokeStyle = r.metin;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = gorunurBas; i <= gorunurSon; i++) {
      const p = re[i] * re[i] + im[i] * im[i];
      const yuk = Math.min(alanH * 0.94, (p / pOlcek) * alanH * 0.84);
      const px = xPiksel(x[i]);
      const py = cAlt - yuk;
      if (i === gorunurBas) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // 5) Ölçüm noktaları (paketi değiştirmeden dağıtımı doldurur)
    if (olcumAdet > 0) {
      ctx.fillStyle = r.sicak || r.vurgu;
      const seritAlt = cAlt + 12;
      const seritYuk = 14;
      for (let i = 0; i < olcumAdet; i++) {
        const px = xPiksel(olcumX[i]);
        const py = seritAlt + olcumY[i] * seritYuk;
        ctx.beginPath();
        ctx.arc(px, py, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6) Eksen etiketleri (en az 14 px, çakışmasız)
    ctx.fillStyle = r.soluk;
    ctx.textBaseline = 'top';
    const xEtiketler = w < 380 ? [-10, 0, 10] : [-15, -10, -5, 0, 5, 10, 15];
    for (const xv of xEtiketler) {
      const px = xPiksel(xv);
      if (px < cSol + 10 || px > cSag - 10) continue;
      ctx.textAlign = 'center';
      ctx.fillText(xv < 0 ? '−' + Math.abs(xv) : String(xv), px, cAlt + 6);
    }

    // Üst köşe bilgileri
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = r.soluk;
    ctx.fillText('V(x) · |ψ|²', cSol + 4, 6);
    if (w >= 420) {
      ctx.textAlign = 'right';
      ctx.fillText('Duvarı fareyle çizebilirsin', cSag, 6);
    }

    ctx.restore();
    sayilariGuncelle();
  }

  // Fare/dokunmatik ile V(x) çizimi
  function konumaV(e: PointerEvent): { idx: number; val: number } {
    const rect = tuval.getBoundingClientRect();
    const px = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * tuval.clientWidth : 0;
    const py = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * tuval.clientHeight : 0;
    const oranX = Math.max(0, Math.min(1, (px - cSol) / Math.max(1, cSag - cSol)));
    const xv = -GORUNUR_YARI + oranX * (2 * GORUNUR_YARI);
    const idx = Math.max(
      durum.gorunurBas,
      Math.min(durum.gorunurSon, Math.round((xv - X_MIN) / durum.dx)),
    );
    const oranY = (cAlt - py) / Math.max(1, cAlt - cUst);
    const val = oranY < 0.03 ? 0 : Math.max(0, Math.min(V_TAVAN, oranY * V_TAVAN));
    return { idx, val };
  }

  function boyaAralik(i0: number, v0Y: number, i1: number, v1Y: number) {
    const bas = Math.min(i0, i1);
    const son = Math.max(i0, i1);
    const fark = son - bas;
    for (let i = bas; i <= son; i++) {
      const s = fark === 0 ? 1 : (i - i0) / (i1 - i0);
      const vv = v0Y + s * (v1Y - v0Y);
      durum.v[i] = vv;
      // Fırçayı hafifçe kalınlaştır ki ince sürüklemede delik kalmasın
      if (fark === 0) {
        if (i - 1 >= durum.gorunurBas) durum.v[i - 1] = Math.max(durum.v[i - 1], vv * 0.85);
        if (i + 1 <= durum.gorunurSon) durum.v[i + 1] = Math.max(durum.v[i + 1], vv * 0.85);
      }
    }
    potansiyelGuncelle(durum);
  }

  function pointerDown(e: PointerEvent) {
    if (aktifIsaretci !== null) return;
    aktifIsaretci = e.pointerId;
    ciziliyor = true;
    tuval.setPointerCapture(e.pointerId);
    aktifDuvar = 'elle';
    hazirDugmeGuncelle();
    const { idx, val } = konumaV(e);
    oncekiIndeks = idx;
    oncekiV = val;
    boyaAralik(idx, val, idx, val);
    ciz();
  }

  function pointerMove(e: PointerEvent) {
    if (!ciziliyor || e.pointerId !== aktifIsaretci) return;
    const { idx, val } = konumaV(e);
    boyaAralik(oncekiIndeks, oncekiV, idx, val);
    oncekiIndeks = idx;
    oncekiV = val;
    ciz();
  }

  function pointerUp(e: PointerEvent) {
    if (e.pointerId !== aktifIsaretci) return;
    ciziliyor = false;
    aktifIsaretci = null;
    if (tuval.hasPointerCapture(e.pointerId)) tuval.releasePointerCapture(e.pointerId);
  }

  tuval.style.touchAction = 'none';
  tuval.addEventListener('pointerdown', pointerDown);
  tuval.addEventListener('pointermove', pointerMove);
  tuval.addEventListener('pointerup', pointerUp);
  tuval.addEventListener('pointercancel', pointerUp);

  const k0Degis = () => {
    k0 = Number(k0Girdi.value);
    ciktiGuncelle();
    paketiKur();
    ciz();
  };
  const sigmaDegis = () => {
    sigma = Number(sigmaGirdi.value);
    ciktiGuncelle();
    paketiKur();
    ciz();
  };
  const v0Degis = () => {
    v0 = Number(v0Girdi.value);
    ciktiGuncelle();
    if (aktifDuvar !== 'elle') duvariKur(aktifDuvar);
    ciz();
  };
  const enDegis = () => {
    en = Number(enGirdi.value);
    ciktiGuncelle();
    if (aktifDuvar !== 'elle') duvariKur(aktifDuvar);
    ciz();
  };

  k0Girdi.addEventListener('input', k0Degis);
  sigmaGirdi.addEventListener('input', sigmaDegis);
  v0Girdi.addEventListener('input', v0Degis);
  enGirdi.addEventListener('input', enDegis);

  const firlatTikla = () => {
    paketiKur();
    ciz();
    if (document.documentElement.dataset.anim === 'kapali') return;
    dongu.baslat();
  };
  const durTikla = () => {
    dongu.durdur();
  };
  const olcTikla = () => {
    const xSec = konumOlc(durum, Math.random());
    olcumX[olcumYaz] = xSec;
    // Deterministik altın oranlı dikey dağıtım, noktalar üst üste binmesin
    olcumY[olcumYaz] = ((olcumYaz * 0.6180339887) % 1);
    olcumYaz = (olcumYaz + 1) % EN_COK_OLCUM;
    if (olcumAdet < EN_COK_OLCUM) olcumAdet++;
    olcumSayi.textContent = String(olcumAdet);
    ciz();
  };
  const duvarSilTikla = () => {
    aktifDuvar = 'elle';
    hazirDugmeGuncelle();
    durum.v.fill(0);
    potansiyelGuncelle(durum);
    ciz();
  };

  firlatBtn.addEventListener('click', firlatTikla);
  durBtn.addEventListener('click', durTikla);
  olcBtn.addEventListener('click', olcTikla);
  duvarSilBtn.addEventListener('click', duvarSilTikla);

  const hazirDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of hazirBtnler) {
    const fn = () => {
      const tur = btn.dataset.duvar as HazirDuvar;
      duvariKur(tur);
      paketiKur();
      ciz();
    };
    btn.addEventListener('click', fn);
    hazirDinleyiciler.push([btn, fn]);
  }

  const yenidenCiz = () => ciz();
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', yenidenCiz);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    tuval.removeEventListener('pointerdown', pointerDown);
    tuval.removeEventListener('pointermove', pointerMove);
    tuval.removeEventListener('pointerup', pointerUp);
    tuval.removeEventListener('pointercancel', pointerUp);
    k0Girdi.removeEventListener('input', k0Degis);
    sigmaGirdi.removeEventListener('input', sigmaDegis);
    v0Girdi.removeEventListener('input', v0Degis);
    enGirdi.removeEventListener('input', enDegis);
    firlatBtn.removeEventListener('click', firlatTikla);
    durBtn.removeEventListener('click', durTikla);
    olcBtn.removeEventListener('click', olcTikla);
    duvarSilBtn.removeEventListener('click', duvarSilTikla);
    for (const [b, fn] of hazirDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', yenidenCiz);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  ciktiGuncelle();
  duvariKur('tek');
  paketiKur();
  ciz();
}
