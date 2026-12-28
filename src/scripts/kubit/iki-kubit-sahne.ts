// İki kübit ve dolanıklık sahnesi:
// - İki satırlık sürükle-bırak devre + yürüyen adım çizgisi
// - Yan yana iki etkileşimli 3B Bloch küresi (2B izdüşüm, sürükle-çevir)
// - Dört genlik çubuğu (boy olasılık, renk faz)
// - Tek/1000 ölçüm ve CHSH satırı.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  DER_RAD,
  HAZIR_DEVRELER,
  chsh,
  devreCalistir,
  dolaniklik,
  enBuyukChsh,
  indirgenmis,
  olc,
  tohumluRng,
  uyusmaOlasiligi,
  zxVektor,
  type DevreAdimi,
  type IkiKubitDurum,
  type KapiTur,
  type KubitNo,
  type V3,
} from './iki-kubit';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const YAZI_KAPI = 'bold 14px "JetBrains Mono Variable", ui-monospace, monospace';
const TABAN_AD = ['|00⟩', '|01⟩', '|10⟩', '|11⟩'] as const;
const EN_COK_KAPI = 12;

// Faz rengi tablosu (kare başına dize ayrılmasın)
const FAZ_ADIM = 256;
const FAZ_RENK: string[] = Array.from(
  { length: FAZ_ADIM },
  (_, i) => `hsl(${Math.round((i / FAZ_ADIM) * 360)}, 76%, 54%)`,
);

// Küre çemberleri için önceden hesaplanmış sin/cos (sıfır kare-başı ayırma)
const CEMBER_N = 64;
const CEMBER_COS = new Float64Array(CEMBER_N + 1);
const CEMBER_SIN = new Float64Array(CEMBER_N + 1);
for (let i = 0; i <= CEMBER_N; i++) {
  const t = (i / CEMBER_N) * Math.PI * 2;
  CEMBER_COS[i] = Math.cos(t);
  CEMBER_SIN[i] = Math.sin(t);
}

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function trYuzde(oran: number): string {
  return '%' + trSayi(Math.max(0, Math.min(1, oran)) * 100, 1);
}

function kapiEtiketi(a: DevreAdimi): string {
  if (a.tur === 'Rx' || a.tur === 'Ry' || a.tur === 'Rz') {
    const der = Math.round(((a.aci ?? Math.PI / 2) * 180) / Math.PI);
    return `${a.tur}(${der}°)`;
  }
  if (a.tur === 'CNOT12' || a.tur === 'CNOT21') return '⊕';
  if (a.tur === 'CZ') return 'CZ';
  if (a.tur === 'SWAP') return '×';
  return a.tur;
}

function ciftKapiMi(tur: KapiTur): boolean {
  return tur === 'CNOT12' || tur === 'CNOT21' || tur === 'CZ' || tur === 'SWAP';
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger);
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

export function kur(kok: HTMLElement): void {
  const devreTuval = kok.querySelector<HTMLCanvasElement>('[data-devre]')!;
  const kureTuval = kok.querySelector<HTMLCanvasElement>('[data-kureler]')!;
  const cubukTuval = kok.querySelector<HTMLCanvasElement>('[data-cubuklar]')!;
  const dCtx = devreTuval.getContext('2d')!;
  const kCtx = kureTuval.getContext('2d')!;
  const cCtx = cubukTuval.getContext('2d')!;

  const aciSec = kok.querySelector<HTMLSelectElement>('[data-g="aci"]')!;
  const a1Girdi = kok.querySelector<HTMLInputElement>('[data-g="a1"]')!;
  const b1Girdi = kok.querySelector<HTMLInputElement>('[data-g="b1"]')!;
  const a1Cikti = kok.querySelector<HTMLOutputElement>('[data-o="a1"]')!;
  const b1Cikti = kok.querySelector<HTMLOutputElement>('[data-o="b1"]')!;

  const chshA1 = kok.querySelector<HTMLInputElement>('[data-c="a1"]')!;
  const chshA2 = kok.querySelector<HTMLInputElement>('[data-c="a2"]')!;
  const chshB1 = kok.querySelector<HTMLInputElement>('[data-c="b1"]')!;
  const chshB2 = kok.querySelector<HTMLInputElement>('[data-c="b2"]')!;

  const olcSonucEl = kok.querySelector<HTMLElement>('[data-s="olcum"]')!;
  const uyusmaEl = kok.querySelector<HTMLElement>('[data-s="uyusma"]')!;
  const formulEl = kok.querySelector<HTMLElement>('[data-s="formul"]')!;
  const chshEl = kok.querySelector<HTMLElement>('[data-s="chsh"]')!;
  const chshMaxEl = kok.querySelector<HTMLElement>('[data-s="chsh-max"]')!;

  const yurutBtn = kok.querySelector<HTMLButtonElement>('[data-is="yurut"]')!;
  const temizleBtn = kok.querySelector<HTMLButtonElement>('[data-is="temizle"]')!;
  const olc1Btn = kok.querySelector<HTMLButtonElement>('[data-is="olc1"]')!;
  const olc1000Btn = kok.querySelector<HTMLButtonElement>('[data-is="olc1000"]')!;
  const hazirBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hazir]')];
  const rafBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-kapi]')];

  let palet: Renkler = renkler(kok);
  let devre: DevreAdimi[] = HAZIR_DEVRELER.bell.map((x) => ({ ...x }));
  let imlec = devre.length; // 0..devre.length
  let aktifDurum: IkiKubitDurum = devreCalistir(devre, imlec);
  let r1: V3 = indirgenmis(aktifDurum, 1);
  let r2: V3 = indirgenmis(aktifDurum, 2);
  let conc = dolaniklik(aktifDurum);

  // Ölçüm sayaçları
  const rng = tohumluRng(202618);
  let toplamOlcum = 0;
  let uyusanOlcum = 0;
  let sonTek = '—';

  // Bloch küresi kamera açısı (sürükleyerek çevir)
  let bakisYaw = -0.62;
  let bakisPitch = 0.34;
  let kureSurukleId: number | null = null;
  let kureSonX = 0;
  let kureSonY = 0;

  // Devre geometri ve sürükleme durumu
  let telSol = 52;
  let telSag = 600;
  let telY1 = 40;
  let telY2 = 88;
  let sutunAdim = 64;

  interface SurukleDurum {
    kaynak: 'raf' | 'devre' | 'imlec';
    pointerId: number;
    kapi: DevreAdimi;
    eskiIndeks: number;
    basX: number;
    basY: number;
    x: number;
    y: number;
    hareketEtti: boolean;
    hedefSutun: number;
    hedefKubit: KubitNo;
    tuvalIcinde: boolean;
  }
  let surukle: SurukleDurum | null = null;
  let yurumeSayac = 0;

  function olcumSifirla() {
    toplamOlcum = 0;
    uyusanOlcum = 0;
    sonTek = '—';
  }

  function durumuYenile(olcumuSil = true) {
    imlec = Math.max(0, Math.min(devre.length, imlec));
    aktifDurum = devreCalistir(devre, imlec);
    r1 = indirgenmis(aktifDurum, 1);
    r2 = indirgenmis(aktifDurum, 2);
    conc = dolaniklik(aktifDurum);
    if (olcumuSil) olcumSifirla();
    sayilariGuncelle();
    hepsiniCiz();
  }

  function sayilariGuncelle() {
    const aDer = sinirliSayi(a1Girdi.value, -180, 180, 0);
    const bDer = sinirliSayi(b1Girdi.value, -180, 180, 60);
    a1Cikti.textContent = `${Math.round(aDer)}°`;
    b1Cikti.textContent = `${Math.round(bDer)}°`;

    const pForm = uyusmaOlasiligi(aktifDurum, zxVektor(aDer * DER_RAD), zxVektor(bDer * DER_RAD));
    formulEl.textContent = trYuzde(pForm);
    olcSonucEl.textContent = sonTek;
    uyusmaEl.textContent =
      toplamOlcum > 0 ? `${trYuzde(uyusanOlcum / toplamOlcum)} (N=${toplamOlcum})` : '—';

    const sa1 = sinirliSayi(chshA1.value, -180, 180, 0);
    const sa2 = sinirliSayi(chshA2.value, -180, 180, 90);
    const sb1 = sinirliSayi(chshB1.value, -180, 180, 45);
    const sb2 = sinirliSayi(chshB2.value, -180, 180, -45);
    const s = chsh(
      aktifDurum,
      zxVektor(sa1 * DER_RAD),
      zxVektor(sa2 * DER_RAD),
      zxVektor(sb1 * DER_RAD),
      zxVektor(sb2 * DER_RAD),
    );
    const sMax = enBuyukChsh(aktifDurum);
    chshEl.textContent = trSayi(s, 3);
    chshEl.dataset.asim = Math.abs(s) > 2.0001 ? 'evet' : 'hayir';
    chshMaxEl.textContent = trSayi(sMax, 3);
  }

  // Adım çizgisini yürütme döngüsü
  const dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (dt) => {
      if (document.documentElement.dataset.anim === 'kapali') {
        dongu.durdur();
        return;
      }
      yurumeSayac += dt;
      if (yurumeSayac >= 0.75) {
        yurumeSayac = 0;
        if (imlec < devre.length) {
          imlec++;
          durumuYenile(true);
        } else {
          dongu.durdur();
        }
      }
    },
    degisince: (oynuyor) => {
      yurutBtn.setAttribute('aria-pressed', String(oynuyor));
      yurutBtn.textContent = oynuyor ? 'Dur' : 'Yürüt';
    },
  });

  // ================================================================ 1) DEVRE ÇİZİMİ
  function devreGeometri(w: number, h: number) {
    telSol = w < 380 ? 38 : 52;
    telSag = Math.max(telSol + 80, w - 18);
    telY1 = Math.round(h * 0.34);
    telY2 = Math.round(h * 0.74);
    const slotSayisi = Math.max(4, devre.length + 1);
    sutunAdim = Math.max(42, Math.min(76, (telSag - telSol - 20) / slotSayisi));
  }

  function sutunX(i: number): number {
    return telSol + 34 + i * sutunAdim;
  }

  function imlecX(pos: number): number {
    if (pos <= 0) return telSol + 8;
    if (pos >= devre.length) return Math.min(telSag - 8, sutunX(devre.length - 1) + sutunAdim * 0.52);
    return 0.5 * (sutunX(pos - 1) + sutunX(pos));
  }

  function kapiCiz(
    ctx: CanvasRenderingContext2D,
    a: DevreAdimi,
    cx: number,
    r: Renkler,
    soluk = false,
  ) {
    ctx.save();
    if (soluk) ctx.globalAlpha = 0.5;
    const kutuW = Math.min(48, sutunAdim - 10);
    const kutuH = 28;

    if (a.tur === 'CNOT12' || a.tur === 'CNOT21') {
      const kY = a.tur === 'CNOT12' ? telY1 : telY2;
      const hY = a.tur === 'CNOT12' ? telY2 : telY1;
      ctx.strokeStyle = r.vurgu;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, kY);
      ctx.lineTo(cx, hY);
      ctx.stroke();

      // Kontrol noktası
      ctx.fillStyle = r.vurgu;
      ctx.beginPath();
      ctx.arc(cx, kY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Hedef ⊕
      ctx.fillStyle = r.zemin;
      ctx.beginPath();
      ctx.arc(cx, hY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 8, hY);
      ctx.lineTo(cx + 8, hY);
      ctx.moveTo(cx, hY - 8);
      ctx.lineTo(cx, hY + 8);
      ctx.stroke();
    } else if (a.tur === 'CZ') {
      ctx.strokeStyle = r.vurgu;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, telY1);
      ctx.lineTo(cx, telY2);
      ctx.stroke();
      ctx.fillStyle = r.vurgu;
      ctx.beginPath();
      ctx.arc(cx, telY1, 6, 0, Math.PI * 2);
      ctx.arc(cx, telY2, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.tur === 'SWAP') {
      ctx.strokeStyle = r.vurgu;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, telY1);
      ctx.lineTo(cx, telY2);
      ctx.stroke();
      for (const y of [telY1, telY2]) {
        ctx.beginPath();
        ctx.moveTo(cx - 7, y - 7);
        ctx.lineTo(cx + 7, y + 7);
        ctx.moveTo(cx + 7, y - 7);
        ctx.lineTo(cx - 7, y + 7);
        ctx.stroke();
      }
    } else {
      const cy = a.kubit === 1 ? telY1 : telY2;
      const etiket = kapiEtiketi(a);
      const gen = Math.max(kutuW, etiket.length > 3 ? 54 : 34);
      ctx.fillStyle = r.zemin;
      ctx.strokeStyle = r.vurgu;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(cx - gen * 0.5, cy - kutuH * 0.5, gen, kutuH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = r.metin;
      ctx.font = etiket.length > 3 ? YAZI : YAZI_KAPI;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(etiket, cx, cy + 0.5);
    }
    ctx.restore();
  }

  function devreCiz() {
    const [w, h] = tuvalHazirla(devreTuval, dCtx);
    if (w < 40 || h < 40) return;
    devreGeometri(w, h);
    const r = palet;

    dCtx.save();
    dCtx.font = YAZI;

    // İki kübit hattı
    dCtx.strokeStyle = r.cizgi;
    dCtx.lineWidth = 1.6;
    dCtx.beginPath();
    dCtx.moveTo(telSol, telY1);
    dCtx.lineTo(telSag, telY1);
    dCtx.moveTo(telSol, telY2);
    dCtx.lineTo(telSag, telY2);
    dCtx.stroke();

    // Sol etiketler
    dCtx.fillStyle = r.metin;
    dCtx.textAlign = 'right';
    dCtx.textBaseline = 'middle';
    dCtx.fillText('1 |0⟩', telSol - 8, telY1);
    dCtx.fillText('2 |0⟩', telSol - 8, telY2);

    // Kapılar
    for (let i = 0; i < devre.length; i++) {
      if (surukle && surukle.kaynak === 'devre' && surukle.hareketEtti && surukle.eskiIndeks === i) {
        continue;
      }
      const cx = sutunX(i);
      if (cx > telSag - 14) break;
      kapiCiz(dCtx, devre[i], cx, r, i >= imlec);
    }

    // Sürüklenen kapının bırakma önizlemesi
    if (surukle && surukle.kaynak !== 'imlec' && surukle.tuvalIcinde && surukle.hareketEtti) {
      const hedefX = sutunX(Math.min(EN_COK_KAPI - 1, surukle.hedefSutun));
      dCtx.save();
      dCtx.strokeStyle = r.sicak || r.vurgu;
      dCtx.setLineDash([4, 4]);
      dCtx.lineWidth = 1.4;
      dCtx.beginPath();
      dCtx.moveTo(hedefX, 14);
      dCtx.lineTo(hedefX, h - 10);
      dCtx.stroke();
      dCtx.restore();
      const onizleme: DevreAdimi = { ...surukle.kapi, kubit: surukle.hedefKubit };
      kapiCiz(dCtx, onizleme, Math.max(telSol + 16, Math.min(telSag - 16, surukle.x)), r, false);
    }

    // Yürüyen adım çizgisi (imleç)
    const ix = Math.round(imlecX(imlec)) + 0.5;
    dCtx.strokeStyle = r.sicak || r.vurgu;
    dCtx.lineWidth = 2.2;
    dCtx.beginPath();
    dCtx.moveTo(ix, 12);
    dCtx.lineTo(ix, h - 8);
    dCtx.stroke();

    // Üstte tutamaç üçgeni
    dCtx.fillStyle = r.sicak || r.vurgu;
    dCtx.beginPath();
    dCtx.moveTo(ix - 6, 4);
    dCtx.lineTo(ix + 6, 4);
    dCtx.lineTo(ix, 13);
    dCtx.closePath();
    dCtx.fill();

    // Sağ üst ipucu
    if (w >= 480) {
      dCtx.fillStyle = r.soluk;
      dCtx.textAlign = 'right';
      dCtx.textBaseline = 'top';
      dCtx.fillText(`Adım ${imlec}/${devre.length} · Tıkla: sil · Sürükle: taşı`, telSag, 4);
    }
    dCtx.restore();
  }

  // ================================================================ 2) BLOCH KÜRELERİ
  // 3B → 2B izdüşüm tamponu (sıfır ayırma)
  const proj = { x: 0, y: 0, z: 0 };
  function izdusum(vx: number, vy: number, vz: number, cx: number, cy: number, R: number) {
    // Fizik: z yukarı, x sağ-öne, y sola-öne; yaw z etrafında, pitch eğim
    const cyaw = Math.cos(bakisYaw);
    const syaw = Math.sin(bakisYaw);
    const cp = Math.cos(bakisPitch);
    const sp = Math.sin(bakisPitch);
    // Önce z etrafında döndür (ekranda x sağa = y*cyaw - x*syaw gibi doğal Bloch açısı)
    const x1 = -vx * syaw + vy * cyaw;
    const y1 = vx * cyaw + vy * syaw;
    const z1 = vz;
    // Sonra pitch uygula
    const sy = z1 * cp - y1 * sp;
    const depth = y1 * cp + z1 * sp;
    proj.x = cx + x1 * R;
    proj.y = cy - sy * R;
    proj.z = depth;
  }

  function cemberCiz(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    R: number,
    eksen: 'xy' | 'xz' | 'yz',
    renk: string,
    opak: number,
  ) {
    ctx.save();
    ctx.strokeStyle = renk;
    ctx.lineWidth = 1.1;
    // Arka ve ön parçaları iki geçişte çiz
    for (let on = 0; on < 2; on++) {
      ctx.globalAlpha = on === 1 ? opak : opak * 0.35;
      ctx.setLineDash(on === 1 ? [] : [3, 4]);
      ctx.beginPath();
      let acik = false;
      for (let i = 0; i <= CEMBER_N; i++) {
        const c = CEMBER_COS[i];
        const s = CEMBER_SIN[i];
        const vx = eksen === 'yz' ? 0 : c;
        const vy = eksen === 'xy' ? s : eksen === 'yz' ? c : 0;
        const vz = eksen === 'xy' ? 0 : s;
        izdusum(vx, vy, vz, cx, cy, R);
        const gorunur = on === 1 ? proj.z >= 0 : proj.z < 0;
        if (gorunur) {
          if (!acik) ctx.moveTo(proj.x, proj.y);
          else ctx.lineTo(proj.x, proj.y);
          acik = true;
        } else {
          acik = false;
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function tekKureCiz(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    R: number,
    vec: V3,
    baslik: string,
    r: Renkler,
  ) {
    ctx.save();
    ctx.font = YAZI;

    // Dış çember ve hafif dolgu
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = r.vurgu;
    ctx.globalAlpha = 0.05;
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = r.cizgi;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Ekvator ve meridyen halkaları
    cemberCiz(ctx, cx, cy, R, 'xy', r.soluk, 0.55);
    cemberCiz(ctx, cx, cy, R, 'xz', r.soluk, 0.35);
    cemberCiz(ctx, cx, cy, R, 'yz', r.soluk, 0.25);

    // Eksen çizgileri (x, y, z)
    const eksenler: ReadonlyArray<[number, number, number, string]> = [
      [1, 0, 0, 'x'],
      [0, 1, 0, 'y'],
      [0, 0, 1, ''],
    ];
    ctx.lineWidth = 1;
    for (let i = 0; i < eksenler.length; i++) {
      const [ex, ey, ez, ad] = eksenler[i];
      izdusum(-ex, -ey, -ez, cx, cy, R);
      const sx0 = proj.x;
      const sy0 = proj.y;
      izdusum(ex, ey, ez, cx, cy, R);
      ctx.strokeStyle = r.cizgi;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(proj.x, proj.y);
      ctx.stroke();
      if (ad) {
        izdusum(ex * 1.15, ey * 1.15, ez * 1.15, cx, cy, R);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = r.soluk;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ad, proj.x, proj.y);
      }
    }
    ctx.globalAlpha = 1;

    // Kutup noktaları ve |0⟩, |1⟩ etiketleri
    izdusum(0, 0, 1, cx, cy, R);
    ctx.fillStyle = r.metin;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('|0⟩', proj.x, proj.y - 6);

    izdusum(0, 0, -1, cx, cy, R);
    ctx.fillStyle = r.soluk;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.textBaseline = 'top';
    ctx.fillText('|1⟩', proj.x, proj.y + 6);

    // İndirgenmiş Bloch oku
    const boy = Math.hypot(vec[0], vec[1], vec[2]);
    // Merkez referans noktası
    ctx.fillStyle = r.soluk;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (boy > 0.03) {
      izdusum(vec[0], vec[1], vec[2], cx, cy, R);
      const ux = proj.x;
      const uy = proj.y;
      ctx.strokeStyle = r.vurgu;
      ctx.fillStyle = r.vurgu;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ux, uy);
      ctx.stroke();

      // Ok ucu
      const ang = Math.atan2(uy - cy, ux - cx);
      const uc = Math.min(11, Math.max(5, boy * 11));
      ctx.beginPath();
      ctx.moveTo(ux, uy);
      ctx.lineTo(ux - uc * Math.cos(ang - 0.42), uy - uc * Math.sin(ang - 0.42));
      ctx.lineTo(ux - uc * Math.cos(ang + 0.42), uy - uc * Math.sin(ang + 0.42));
      ctx.closePath();
      ctx.fill();
    } else {
      // Tam dolanık: ok sıfıra indi, merkezde halka göster
      ctx.strokeStyle = r.sicak || r.vurgu;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Küre altı özet: başlık ve ok boyu
    ctx.fillStyle = r.metin;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${baslik} · |r| = ${trSayi(boy, 2)}`, cx, cy + R + 24);
    ctx.restore();
  }

  function kurelerCiz() {
    const [w, h] = tuvalHazirla(kureTuval, kCtx);
    if (w < 60 || h < 60) return;
    const r = palet;

    const ustPay = 28;
    const altPay = 46;
    const R = Math.max(36, Math.min((w * 0.25) - 24, (h - ustPay - altPay) * 0.48));
    const cy = ustPay + (h - ustPay - altPay) * 0.5;
    const cx1 = w * 0.26;
    const cx2 = w * 0.74;

    tekKureCiz(kCtx, cx1, cy, R, r1, '1. kübit', r);
    tekKureCiz(kCtx, cx2, cy, R, r2, '2. kübit', r);

    // Üst ortada dolanıklık bilgisi
    kCtx.save();
    kCtx.font = YAZI;
    kCtx.textAlign = 'center';
    kCtx.textBaseline = 'top';
    kCtx.fillStyle = conc > 0.01 ? r.sicak || r.vurgu : r.soluk;
    kCtx.fillText(`Dolanıklık C = ${trSayi(conc, 2)}`, w * 0.5, 6);
    kCtx.restore();
  }

  // ================================================================ 3) GENLİK ÇUBUKLARI
  function cubuklarCiz() {
    const [w, h] = tuvalHazirla(cubukTuval, cCtx);
    if (w < 60 || h < 40) return;
    const r = palet;

    const sol = 16;
    const sag = w - 16;
    const ust = 24;
    const alt = h - 24;
    const alanH = Math.max(16, alt - ust);
    const bolme = (sag - sol) / 4;
    const barW = Math.min(72, bolme * 0.56);

    cCtx.save();
    cCtx.font = YAZI;

    // Taban çizgisi
    cCtx.strokeStyle = r.cizgi;
    cCtx.lineWidth = 1;
    cCtx.beginPath();
    cCtx.moveTo(sol, Math.round(alt) + 0.5);
    cCtx.lineTo(sag, Math.round(alt) + 0.5);
    cCtx.stroke();

    for (let i = 0; i < 4; i++) {
      const re = aktifDurum.re[i];
      const im = aktifDurum.im[i];
      const prob = re * re + im * im;
      const cx = sol + (i + 0.5) * bolme;
      const bh = Math.max(0, Math.min(1, prob)) * alanH;

      if (prob > 1e-6) {
        const faz = Math.atan2(im, re);
        const idx = Math.floor(((faz + Math.PI) / (2 * Math.PI)) * FAZ_ADIM) & (FAZ_ADIM - 1);
        cCtx.fillStyle = FAZ_RENK[idx];
        cCtx.fillRect(cx - barW * 0.5, alt - bh, barW, bh);
      }

      // Olasılık yüzdesi üstte
      cCtx.fillStyle = prob > 1e-4 ? r.metin : r.soluk;
      cCtx.textAlign = 'center';
      cCtx.textBaseline = 'bottom';
      cCtx.fillText(trYuzde(prob), cx, Math.max(ust - 2, alt - bh - 4));

      // Taban etiketi altta
      cCtx.fillStyle = r.soluk;
      cCtx.textBaseline = 'top';
      cCtx.fillText(TABAN_AD[i], cx, alt + 5);
    }
    cCtx.restore();
  }

  function hepsiniCiz() {
    devreCiz();
    kurelerCiz();
    cubuklarCiz();
  }

  // ================================================================ ETKİLEŞİM: DEVRE
  function devreKoord(e: PointerEvent): { x: number; y: number; icinde: boolean } {
    const rect = devreTuval.getBoundingClientRect();
    const sx = rect.width > 0 ? devreTuval.clientWidth / rect.width : 1;
    const sy = rect.height > 0 ? devreTuval.clientHeight / rect.height : 1;
    const x = (e.clientX - rect.left) * sx;
    const y = (e.clientY - rect.top) * sy;
    const icinde = x >= 0 && x <= devreTuval.clientWidth && y >= 0 && y <= devreTuval.clientHeight;
    return { x, y, icinde };
  }

  function hedefHesapla(x: number, y: number, maksSutun: number): { sutun: number; kubit: KubitNo } {
    const s = Math.round((x - (telSol + 34)) / Math.max(1, sutunAdim));
    const sutun = Math.max(0, Math.min(maksSutun, s));
    const kubit: KubitNo = Math.abs(y - telY1) <= Math.abs(y - telY2) ? 1 : 2;
    return { sutun, kubit };
  }

  function imlecIndeks(x: number): number {
    let enYakin = 0;
    let enKucuk = Math.abs(x - imlecX(0));
    for (let i = 1; i <= devre.length; i++) {
      const f = Math.abs(x - imlecX(i));
      if (f < enKucuk) {
        enKucuk = f;
        enYakin = i;
      }
    }
    return enYakin;
  }

  function devrePointerDown(e: PointerEvent) {
    if (surukle) return;
    const { x, y } = devreKoord(e);

    // 1) İmleç çizgisine ya da üst şeride basıldıysa imleci taşı
    const ix = imlecX(imlec);
    if (Math.abs(x - ix) < 13 || y < 18) {
      dongu.durdur();
      surukle = {
        kaynak: 'imlec',
        pointerId: e.pointerId,
        kapi: { tur: 'H', kubit: 1 },
        eskiIndeks: -1,
        basX: x,
        basY: y,
        x,
        y,
        hareketEtti: true,
        hedefSutun: imlec,
        hedefKubit: 1,
        tuvalIcinde: true,
      };
      devreTuval.setPointerCapture(e.pointerId);
      imlec = imlecIndeks(x);
      durumuYenile(true);
      return;
    }

    // 2) Mevcut bir kapıya basıldı mı?
    for (let i = 0; i < devre.length; i++) {
      const cx = sutunX(i);
      const a = devre[i];
      const yatayYakin = Math.abs(x - cx) < Math.min(28, sutunAdim * 0.45);
      if (!yatayYakin) continue;
      const dikeyYakin = ciftKapiMi(a.tur)
        ? y >= telY1 - 16 && y <= telY2 + 16
        : Math.abs(y - (a.kubit === 1 ? telY1 : telY2)) < 20;
      if (dikeyYakin) {
        dongu.durdur();
        surukle = {
          kaynak: 'devre',
          pointerId: e.pointerId,
          kapi: { ...a },
          eskiIndeks: i,
          basX: x,
          basY: y,
          x,
          y,
          hareketEtti: false,
          hedefSutun: i,
          hedefKubit: a.kubit,
          tuvalIcinde: true,
        };
        devreTuval.setPointerCapture(e.pointerId);
        return;
      }
    }

    // 3) Boş alana tıklandıysa imleci en yakın aralığa çek
    dongu.durdur();
    imlec = imlecIndeks(x);
    durumuYenile(true);
  }

  function devrePointerMove(e: PointerEvent) {
    if (!surukle || surukle.pointerId !== e.pointerId || surukle.kaynak === 'raf') return;
    const { x, y, icinde } = devreKoord(e);
    surukle.x = x;
    surukle.y = y;
    surukle.tuvalIcinde = icinde;

    if (surukle.kaynak === 'imlec') {
      const yeni = imlecIndeks(x);
      if (yeni !== imlec) {
        imlec = yeni;
        durumuYenile(true);
      }
      return;
    }

    if (!surukle.hareketEtti && Math.hypot(x - surukle.basX, y - surukle.basY) > 6) {
      surukle.hareketEtti = true;
    }
    if (surukle.hareketEtti) {
      const h = hedefHesapla(x, y, Math.max(0, devre.length - 1));
      surukle.hedefSutun = h.sutun;
      surukle.hedefKubit = h.kubit;
      devreCiz();
    }
  }

  function devrePointerUp(e: PointerEvent) {
    if (!surukle || surukle.pointerId !== e.pointerId || surukle.kaynak === 'raf') return;
    const s = surukle;
    surukle = null;
    if (devreTuval.hasPointerCapture(e.pointerId)) devreTuval.releasePointerCapture(e.pointerId);

    if (s.kaynak === 'devre') {
      if (!s.hareketEtti) {
        // Tıklama: kapıyı sil
        devre.splice(s.eskiIndeks, 1);
        imlec = Math.min(imlec, devre.length);
      } else {
        // Sürükleme: yeni yere taşı
        devre.splice(s.eskiIndeks, 1);
        const yeni: DevreAdimi = ciftKapiMi(s.kapi.tur)
          ? { ...s.kapi }
          : { ...s.kapi, kubit: s.hedefKubit };
        const hedef = Math.max(0, Math.min(devre.length, s.hedefSutun));
        devre.splice(hedef, 0, yeni);
      }
      durumuYenile(true);
    }
  }

  devreTuval.style.touchAction = 'none';
  devreTuval.addEventListener('pointerdown', devrePointerDown);
  devreTuval.addEventListener('pointermove', devrePointerMove);
  devreTuval.addEventListener('pointerup', devrePointerUp);
  devreTuval.addEventListener('pointercancel', devrePointerUp);

  // Raftan kapı sürükleme (veya tıklayıp ekleme)
  const rafDinleyiciler: Array<[HTMLButtonElement, (e: PointerEvent) => void]> = [];
  function seciliAci(): number {
    return sinirliSayi(aciSec.value, -360, 360, 45) * DER_RAD;
  }

  function rafMove(e: PointerEvent) {
    if (!surukle || surukle.kaynak !== 'raf' || surukle.pointerId !== e.pointerId) return;
    const { x, y, icinde } = devreKoord(e);
    surukle.x = x;
    surukle.y = y;
    surukle.tuvalIcinde = icinde;
    if (!surukle.hareketEtti && Math.hypot(e.clientX - surukle.basX, e.clientY - surukle.basY) > 6) {
      surukle.hareketEtti = true;
    }
    if (icinde) {
      const h = hedefHesapla(x, y, Math.min(EN_COK_KAPI - 1, devre.length));
      surukle.hedefSutun = h.sutun;
      surukle.hedefKubit = h.kubit;
    }
    devreCiz();
  }

  function rafUp(e: PointerEvent) {
    if (!surukle || surukle.kaynak !== 'raf' || surukle.pointerId !== e.pointerId) return;
    const s = surukle;
    surukle = null;
    window.removeEventListener('pointermove', rafMove);
    window.removeEventListener('pointerup', rafUp);
    window.removeEventListener('pointercancel', rafUp);

    if (devre.length >= EN_COK_KAPI) {
      devreCiz();
      return;
    }

    if (s.hareketEtti && s.tuvalIcinde) {
      const yeni: DevreAdimi = ciftKapiMi(s.kapi.tur)
        ? { ...s.kapi }
        : { ...s.kapi, kubit: s.hedefKubit };
      const idx = Math.max(0, Math.min(devre.length, s.hedefSutun));
      devre.splice(idx, 0, yeni);
      imlec = devre.length;
      durumuYenile(true);
    } else if (!s.hareketEtti) {
      // Dokunma/tıklama kısayolu: sona ekle
      devre.push({ ...s.kapi });
      imlec = devre.length;
      durumuYenile(true);
    } else {
      devreCiz();
    }
  }

  for (const btn of rafBtnler) {
    const down = (e: PointerEvent) => {
      if (surukle) return;
      dongu.durdur();
      const tur = btn.dataset.kapi as KapiTur;
      const kapi: DevreAdimi =
        tur === 'Rx' || tur === 'Ry' || tur === 'Rz'
          ? { tur, kubit: 1, aci: seciliAci() }
          : { tur, kubit: tur === 'CNOT21' ? 2 : 1 };
      const { x, y, icinde } = devreKoord(e);
      surukle = {
        kaynak: 'raf',
        pointerId: e.pointerId,
        kapi,
        eskiIndeks: -1,
        basX: e.clientX,
        basY: e.clientY,
        x,
        y,
        hareketEtti: false,
        hedefSutun: devre.length,
        hedefKubit: 1,
        tuvalIcinde: icinde,
      };
      window.addEventListener('pointermove', rafMove);
      window.addEventListener('pointerup', rafUp);
      window.addEventListener('pointercancel', rafUp);
    };
    btn.style.touchAction = 'none';
    btn.addEventListener('pointerdown', down);
    rafDinleyiciler.push([btn, down]);
  }

  // ================================================================ ETKİLEŞİM: KÜRELER
  function kureDown(e: PointerEvent) {
    if (kureSurukleId !== null) return;
    kureSurukleId = e.pointerId;
    kureSonX = e.clientX;
    kureSonY = e.clientY;
    kureTuval.setPointerCapture(e.pointerId);
  }
  function kureMove(e: PointerEvent) {
    if (e.pointerId !== kureSurukleId) return;
    const dx = e.clientX - kureSonX;
    const dy = e.clientY - kureSonY;
    kureSonX = e.clientX;
    kureSonY = e.clientY;
    bakisYaw += dx * 0.01;
    bakisPitch = Math.max(-1.2, Math.min(1.2, bakisPitch + dy * 0.01));
    kurelerCiz();
  }
  function kureUp(e: PointerEvent) {
    if (e.pointerId !== kureSurukleId) return;
    kureSurukleId = null;
    if (kureTuval.hasPointerCapture(e.pointerId)) kureTuval.releasePointerCapture(e.pointerId);
  }
  kureTuval.style.touchAction = 'none';
  kureTuval.addEventListener('pointerdown', kureDown);
  kureTuval.addEventListener('pointermove', kureMove);
  kureTuval.addEventListener('pointerup', kureUp);
  kureTuval.addEventListener('pointercancel', kureUp);

  // ================================================================ DÜĞMELER VE ÖLÇÜM
  function olcumYap(adet: number) {
    const aV = zxVektor(sinirliSayi(a1Girdi.value, -180, 180, 0) * DER_RAD);
    const bV = zxVektor(sinirliSayi(b1Girdi.value, -180, 180, 60) * DER_RAD);
    let son1: 1 | -1 = 1;
    let son2: 1 | -1 = 1;
    for (let i = 0; i < adet; i++) {
      const m1 = olc(aktifDurum, 1, aV, rng);
      const m2 = olc(m1.durum, 2, bV, rng);
      son1 = m1.sonuc;
      son2 = m2.sonuc;
      toplamOlcum++;
      if (son1 === son2) uyusanOlcum++;
    }
    const y1 = son1 > 0 ? '+1' : '−1';
    const y2 = son2 > 0 ? '+1' : '−1';
    sonTek = `${y1}, ${y2}`;
    sayilariGuncelle();
  }

  const olc1Tikla = () => olcumYap(1);
  const olc1000Tikla = () => olcumYap(1000);
  const yurutTikla = () => {
    if (document.documentElement.dataset.anim === 'kapali') {
      imlec = imlec < devre.length ? imlec + 1 : 0;
      durumuYenile(true);
      return;
    }
    if (dongu.oynuyor) {
      dongu.durdur();
      return;
    }
    if (imlec >= devre.length) imlec = 0;
    yurumeSayac = 0;
    durumuYenile(true);
    dongu.baslat();
  };
  const temizleTikla = () => {
    dongu.durdur();
    devre = [];
    imlec = 0;
    durumuYenile(true);
  };

  olc1Btn.addEventListener('click', olc1Tikla);
  olc1000Btn.addEventListener('click', olc1000Tikla);
  yurutBtn.addEventListener('click', yurutTikla);
  temizleBtn.addEventListener('click', temizleTikla);

  const hazirDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of hazirBtnler) {
    const fn = () => {
      dongu.durdur();
      const ad = btn.dataset.hazir as 'bell' | 'ayrik' | 'yarim';
      devre = HAZIR_DEVRELER[ad].map((x) => ({ ...x }));
      imlec = devre.length;
      for (const b of hazirBtnler) b.setAttribute('aria-pressed', String(b === btn));
      durumuYenile(true);
    };
    btn.addEventListener('click', fn);
    hazirDinleyiciler.push([btn, fn]);
  }

  const eksenDegis = () => {
    olcumSifirla();
    sayilariGuncelle();
  };
  const chshDegis = () => sayilariGuncelle();

  a1Girdi.addEventListener('input', eksenDegis);
  b1Girdi.addEventListener('input', eksenDegis);
  chshA1.addEventListener('input', chshDegis);
  chshA2.addEventListener('input', chshDegis);
  chshB1.addEventListener('input', chshDegis);
  chshB2.addEventListener('input', chshDegis);

  const paletGuncelle = () => {
    palet = renkler(kok);
    hepsiniCiz();
  };
  const yenidenCiz = () => hepsiniCiz();
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', paletGuncelle);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    window.removeEventListener('pointermove', rafMove);
    window.removeEventListener('pointerup', rafUp);
    window.removeEventListener('pointercancel', rafUp);
    devreTuval.removeEventListener('pointerdown', devrePointerDown);
    devreTuval.removeEventListener('pointermove', devrePointerMove);
    devreTuval.removeEventListener('pointerup', devrePointerUp);
    devreTuval.removeEventListener('pointercancel', devrePointerUp);
    kureTuval.removeEventListener('pointerdown', kureDown);
    kureTuval.removeEventListener('pointermove', kureMove);
    kureTuval.removeEventListener('pointerup', kureUp);
    kureTuval.removeEventListener('pointercancel', kureUp);
    for (const [b, fn] of rafDinleyiciler) b.removeEventListener('pointerdown', fn);
    for (const [b, fn] of hazirDinleyiciler) b.removeEventListener('click', fn);
    olc1Btn.removeEventListener('click', olc1Tikla);
    olc1000Btn.removeEventListener('click', olc1000Tikla);
    yurutBtn.removeEventListener('click', yurutTikla);
    temizleBtn.removeEventListener('click', temizleTikla);
    a1Girdi.removeEventListener('input', eksenDegis);
    b1Girdi.removeEventListener('input', eksenDegis);
    chshA1.removeEventListener('input', chshDegis);
    chshA2.removeEventListener('input', chshDegis);
    chshB1.removeEventListener('input', chshDegis);
    chshB2.removeEventListener('input', chshDegis);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  durumuYenile(true);
}
