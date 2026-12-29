// Parçalanan uydu ve Roche sınırı sahnesi: uzak yörünge/halka görünümü + yakın (uyduyla dönen) görünüm.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  M_GEZEGEN,
  ROCHE_HAZIRLAR,
  R_GEZEGEN,
  hillIcindekiOran,
  hillYaricapi,
  katiRoche,
  rocheAdim,
  rocheKur,
  siviRoche,
  type RocheDurum,
  type RocheHazir,
} from './roche';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const PARCA_SAYI = 320;
const D_MIN = 1.25;
const D_KAYDIRICI_MAKS = 5.5;
const YOG_MIN = 0.25;
const YOG_MAKS = 2.5;
const KESIKLI = [6, 4];
const NOKTALI = [3, 4];
const DUZ: number[] = [];

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function sinirli(x: number, alt: number, ust: number): number {
  return Math.max(alt, Math.min(ust, x));
}

export function kur(kok: HTMLElement): void {
  const uzakTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="uzak"]')!;
  const uCtx = uzakTuval.getContext('2d')!;
  const yakinTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="yakin"]')!;
  const yCtx = yakinTuval.getContext('2d')!;

  const dGirdi = kok.querySelector<HTMLInputElement>('[data-g="d"]')!;
  const dCikti = kok.querySelector<HTMLOutputElement>('[data-o="d"]')!;
  const rhoGirdi = kok.querySelector<HTMLInputElement>('[data-g="rho"]')!;
  const rhoCikti = kok.querySelector<HTMLOutputElement>('[data-o="rho"]')!;

  const durBtn = kok.querySelector<HTMLButtonElement>('[data-is="dur"]')!;
  const bastanBtn = kok.querySelector<HTMLButtonElement>('[data-is="bastan"]')!;
  const hazirBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-hazir]')];

  const siviEl = kok.querySelector<HTMLElement>('[data-s="sivi"]')!;
  const katiEl = kok.querySelector<HTMLElement>('[data-s="kati"]')!;
  const hillEl = kok.querySelector<HTMLElement>('[data-s="hill"]')!;
  const yutEl = kok.querySelector<HTMLElement>('[data-s="yut"]')!;
  const turEl = kok.querySelector<HTMLElement>('[data-s="tur"]')!;
  const bilgiEl = kok.querySelector<HTMLElement>('[data-bilgi]')!;

  let palet: Renkler = renkler(kok);
  let uzaklik = Number(dGirdi.value) || 1.8;
  // Kaydırıcı uydunun görece yoğunluğunu (ρ_m / ρ_M) verir; formüller ρ_M / ρ_m oranını kullanır
  let uyduYogunluk = Number(rhoGirdi.value) || 1.0;
  let aktifHazir: RocheHazir | null = null;
  let durdu = false;
  let surukleniyor = false;
  let surukleOlcek = 0;
  let aktifIsaretci: number | null = null;
  let zamanBirikim = 0;

  let durum: RocheDurum = rocheKur({
    sayi: PARCA_SAYI,
    uzaklik,
    yogunlukOrani: 1 / uyduYogunluk,
  });

  // Derinlik sıralaması için kare başına yeniden kullanılan indeks dizisi
  const siraIndeks = new Int32Array(PARCA_SAYI);
  for (let i = 0; i < PARCA_SAYI; i++) siraIndeks[i] = i;

  function yogunlukOrani(): number {
    return 1 / Math.max(0.05, uyduYogunluk);
  }

  function simSifirla(): void {
    durum = rocheKur({
      sayi: PARCA_SAYI,
      uzaklik,
      yogunlukOrani: yogunlukOrani(),
    });
    zamanBirikim = 0;
    bilgileriGuncelle();
    ciz();
  }

  function hazirDugmeGuncelle(): void {
    for (const btn of hazirBtnler) {
      const secili = aktifHazir !== null && btn.dataset.hazir === aktifHazir.id;
      btn.setAttribute('aria-pressed', String(secili));
    }
  }

  function bilgileriGuncelle(): void {
    const oran = yogunlukOrani();
    const rSivi = siviRoche(oran, R_GEZEGEN);
    const rKati = katiRoche(oran, R_GEZEGEN);

    dCikti.textContent = `${trSayi(uzaklik, uzaklik >= 10 ? 1 : 2)} R`;
    rhoCikti.textContent = trSayi(uyduYogunluk, 2);
    siviEl.textContent = `${trSayi(rSivi, 2)} R`;
    katiEl.textContent = `${trSayi(rKati, 2)} R`;

    const hillOran = hillIcindekiOran(durum);
    hillEl.textContent = `%${Math.round(hillOran * 100)}`;

    let yutulan = 0;
    for (let i = 0; i < durum.n; i++) yutulan += durum.yutuldu[i];
    yutEl.textContent = String(yutulan);

    const T = 2 * Math.PI * Math.pow(durum.uzaklik, 1.5);
    const tur = T > 0 ? durum.zaman / T : 0;
    turEl.textContent = trSayi(tur, 2);

    if (aktifHazir) {
      bilgiEl.textContent = aktifHazir.not;
    } else if (uzaklik < rKati) {
      bilgiEl.textContent = 'Katı sınırın da içinde: gelgit kuvveti öz çekimi açıkça aşıyor.';
    } else if (uzaklik < rSivi) {
      bilgiEl.textContent = 'Sıvı Roche sınırının içinde: yığın uzayıp iki ucundan yörüngeye dökülür.';
    } else {
      bilgiEl.textContent = 'Sıvı sınırın dışında: öz çekim uydunun bütünlüğünü korur.';
    }
  }

  function uzakOlcek(w: number, h: number): number {
    if (surukleniyor && surukleOlcek > 0) return surukleOlcek;
    const rSivi = siviRoche(yogunlukOrani(), R_GEZEGEN);
    const enUzak = Math.max(4.4, uzaklik * 1.25, rSivi * 1.25);
    return (0.45 * Math.min(w, h)) / enUzak;
  }

  function cizUzak(): void {
    const [w, h] = tuvalHazirla(uzakTuval, uCtx);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const olcek = uzakOlcek(w, h);
    const oran = yogunlukOrani();
    const rSivi = siviRoche(oran, R_GEZEGEN);
    const rKati = katiRoche(oran, R_GEZEGEN);

    const icRenk = palet.vurgu || '#5fe0e0';
    const disRenk = '#e8a848';

    // Başlangıç yörünge çemberi (silik)
    const rYorPx = durum.uzaklik * olcek;
    uCtx.save();
    uCtx.strokeStyle = palet.cizgi || 'rgba(180,195,210,0.22)';
    uCtx.lineWidth = 1;
    uCtx.setLineDash(NOKTALI);
    uCtx.beginPath();
    uCtx.arc(cx, cy, rYorPx, 0, Math.PI * 2);
    uCtx.stroke();

    // Gezegen gövdesi (çok uzak ölçekte Roche çemberini örtmesin)
    const rGezPx = Math.max(2.5, R_GEZEGEN * olcek);

    // Sıvı Roche sınırı çemberi
    const rSiviPx = Math.max(rGezPx + 3.5, rSivi * olcek);
    uCtx.strokeStyle = '#e8a848';
    uCtx.globalAlpha = 0.72;
    uCtx.lineWidth = 1.4;
    uCtx.setLineDash(KESIKLI);
    uCtx.beginPath();
    uCtx.arc(cx, cy, rSiviPx, 0, Math.PI * 2);
    uCtx.stroke();

    // Katı Roche sınırı çemberi
    const rKatiPx = Math.max(rGezPx + 1.5, rKati * olcek);
    uCtx.strokeStyle = '#d96b6b';
    uCtx.globalAlpha = 0.78;
    uCtx.lineWidth = 1.3;
    uCtx.setLineDash(NOKTALI);
    uCtx.beginPath();
    uCtx.arc(cx, cy, rKatiPx, 0, Math.PI * 2);
    uCtx.stroke();
    uCtx.setLineDash(DUZ);
    uCtx.globalAlpha = 1;

    const grad = uCtx.createRadialGradient(
      cx - rGezPx * 0.25,
      cy - rGezPx * 0.25,
      rGezPx * 0.1,
      cx,
      cy,
      rGezPx,
    );
    grad.addColorStop(0, '#c9b492');
    grad.addColorStop(0.7, '#7d6c56');
    grad.addColorStop(1, '#3d352c');
    uCtx.fillStyle = grad;
    uCtx.beginPath();
    uCtx.arc(cx, cy, rGezPx, 0, Math.PI * 2);
    uCtx.fill();
    uCtx.strokeStyle = 'rgba(255,255,255,0.22)';
    uCtx.lineWidth = 1;
    uCtx.stroke();

    // Uydu parçaları (gezegene bakan ve dışa bakan yarı renkli)
    const rNokta = sinirli(durum.rParca * olcek * 1.15, 1.8, 3.8);
    for (let i = 0; i < durum.n; i++) {
      if (durum.yutuldu[i]) continue;
      const px = cx + durum.x[i] * olcek;
      const py = cy - durum.y[i] * olcek;
      if (px < -6 || px > w + 6 || py < -6 || py > h + 6) continue;
      uCtx.fillStyle = durum.icYari[i] ? icRenk : disRenk;
      uCtx.beginPath();
      uCtx.arc(px, py, rNokta, 0, Math.PI * 2);
      uCtx.fill();
    }

    // Sürüklenebilir uydu tutamacı (referans yörünge konumu üstünde ince halka)
    const omega = Math.sqrt(M_GEZEGEN / (durum.uzaklik ** 3));
    const aci = omega * durum.zaman;
    const mx = cx + durum.uzaklik * Math.cos(aci) * olcek;
    const my = cy - durum.uzaklik * Math.sin(aci) * olcek;
    uCtx.strokeStyle = surukleniyor ? icRenk : 'rgba(255,255,255,0.45)';
    uCtx.lineWidth = surukleniyor ? 2 : 1.2;
    uCtx.beginPath();
    uCtx.arc(mx, my, Math.max(9, durum.uyduYaricap * olcek * 1.35), 0, Math.PI * 2);
    uCtx.stroke();

    // Başlık ve sınır etiketleri (≥ 14px)
    uCtx.font = YAZI;
    uCtx.textBaseline = 'top';
    uCtx.fillStyle = palet.metin;
    uCtx.fillText('Uzak görünüm · yörünge', 12, 10);

    uCtx.fillStyle = palet.soluk;
    uCtx.fillText(
      olcek < 4 ? 'Çok uzak ölçek · sınırlar merkeze yakın' : 'Uzaklığı ayarlamak için sürükle',
      12,
      30,
    );

    // Sol alt çember açıklaması
    uCtx.textBaseline = 'bottom';
    uCtx.fillStyle = '#e8a848';
    uCtx.fillText(`--- sıvı sınır (${trSayi(rSivi, 2)} R)`, 12, h - 28);
    uCtx.fillStyle = '#d96b6b';
    uCtx.fillText(`··· katı sınır (${trSayi(rKati, 2)} R)`, 12, h - 10);
    uCtx.restore();
  }

  function cizYakin(): void {
    const [w, h] = tuvalHazirla(yakinTuval, yCtx);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const rH = hillYaricapi(durum.uzaklik, durum.uyduKutle, M_GEZEGEN);
    // Yakın çerçeve: en az 5 uydu yarıçapı ya da 1,5 Hill yarıçapı sığsın
    const gorus = Math.max(durum.uyduYaricap * 4.8, rH * 1.65);
    const olcek = (0.45 * Math.min(w, h)) / gorus;

    const omega = Math.sqrt(M_GEZEGEN / (durum.uzaklik ** 3));
    const aci = omega * durum.zaman;
    const c = Math.cos(aci);
    const s = Math.sin(aci);
    const rx = durum.uzaklik * c;
    const ry = durum.uzaklik * s;

    const icRenk = palet.vurgu || '#5fe0e0';
    const disRenk = '#e8a848';

    yCtx.save();

    // Gezegen yönü ekseni (birlikte dönen çerçevede gezegen her zaman solda: -x)
    yCtx.strokeStyle = palet.cizgi || 'rgba(180,195,210,0.22)';
    yCtx.lineWidth = 1;
    yCtx.setLineDash(NOKTALI);
    yCtx.beginPath();
    yCtx.moveTo(14, cy);
    yCtx.lineTo(w - 14, cy);
    yCtx.stroke();

    // Hill küresi çemberi
    const rHPx = rH * olcek;
    yCtx.strokeStyle = palet.soluk || '#98a6b5';
    yCtx.globalAlpha = 0.65;
    yCtx.lineWidth = 1.25;
    yCtx.setLineDash(KESIKLI);
    yCtx.beginPath();
    yCtx.arc(cx, cy, rHPx, 0, Math.PI * 2);
    yCtx.stroke();
    yCtx.setLineDash(DUZ);
    yCtx.globalAlpha = 1;

    // Parçaları z'ye göre sırala (arka → ön) ve birlikte dönen çerçeveye çevir
    const zArr = durum.z;
    siraIndeks.sort((a, b) => zArr[a] - zArr[b]);
    const rParcaPx = sinirli(durum.rParca * olcek, 2.5, 9);

    for (let k = 0; k < durum.n; k++) {
      const i = siraIndeks[k];
      if (durum.yutuldu[i]) continue;
      const dx = durum.x[i] - rx;
      const dy = durum.y[i] - ry;
      // -aci döndür: +lx gezegenden dışa, -lx gezegene doğru (sol)
      const lx = dx * c + dy * s;
      const ly = -dx * s + dy * c;
      const px = cx + lx * olcek;
      const py = cy - ly * olcek;
      if (px < -12 || px > w + 12 || py < -12 || py > h + 12) continue;

      const derinlik = sinirli(0.72 + (durum.z[i] / (durum.uyduYaricap * 2)) * 0.28, 0.5, 1);
      yCtx.globalAlpha = derinlik;
      yCtx.fillStyle = durum.icYari[i] ? icRenk : disRenk;
      yCtx.beginPath();
      yCtx.arc(px, py, rParcaPx, 0, Math.PI * 2);
      yCtx.fill();
    }
    yCtx.globalAlpha = 1;

    // Başlık, gezegen yönü ve renk anahtarı (≥ 14px)
    yCtx.font = YAZI;
    yCtx.textBaseline = 'top';
    yCtx.fillStyle = palet.metin;
    yCtx.fillText('Yakın görünüm · uyduyla dönen', 12, 10);

    yCtx.fillStyle = palet.soluk;
    yCtx.fillText(`← Gezegen · Hill ${trSayi(rH, 2)} R`, 12, 30);

    // Sol alt renk anahtarı (dar ekranda iki satıra geç)
    yCtx.textBaseline = 'bottom';
    if (w < 290) {
      yCtx.fillStyle = icRenk;
      yCtx.beginPath();
      yCtx.arc(18, h - 36, 5, 0, Math.PI * 2);
      yCtx.fill();
      yCtx.fillStyle = palet.metin;
      yCtx.fillText('gezegene bakan', 28, h - 28);

      yCtx.fillStyle = disRenk;
      yCtx.beginPath();
      yCtx.arc(18, h - 16, 5, 0, Math.PI * 2);
      yCtx.fill();
      yCtx.fillStyle = palet.metin;
      yCtx.fillText('dış yarı', 28, h - 8);
    } else {
      yCtx.fillStyle = icRenk;
      yCtx.beginPath();
      yCtx.arc(18, h - 18, 5, 0, Math.PI * 2);
      yCtx.fill();
      yCtx.fillStyle = palet.metin;
      yCtx.fillText('gezegene bakan', 28, h - 10);

      const sagX = Math.max(178, w * 0.54);
      yCtx.fillStyle = disRenk;
      yCtx.beginPath();
      yCtx.arc(sagX, h - 18, 5, 0, Math.PI * 2);
      yCtx.fill();
      yCtx.fillStyle = palet.metin;
      yCtx.fillText('dış yarı', sagX + 10, h - 10);
    }

    yCtx.restore();
  }

  function ciz(): void {
    cizUzak();
    cizYakin();
  }

  function uzakliktanSurukle(e: PointerEvent): void {
    const rect = uzakTuval.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const olcek = surukleOlcek > 0 ? surukleOlcek : uzakOlcek(rect.width, rect.height);
    const r = Math.hypot(px - rect.width * 0.5, py - rect.height * 0.5) / olcek;
    const yeniD = sinirli(Math.round(r * 20) / 20, D_MIN, D_KAYDIRICI_MAKS);
    if (Math.abs(yeniD - uzaklik) >= 0.04) {
      uzaklik = yeniD;
      aktifHazir = null;
      hazirDugmeGuncelle();
      dGirdi.value = String(uzaklik);
      simSifirla();
    }
  }

  const onPointerDown = (e: PointerEvent) => {
    if (aktifIsaretci !== null) return;
    const rect = uzakTuval.getBoundingClientRect();
    surukleOlcek = rect.width > 0 && rect.height > 0 ? uzakOlcek(rect.width, rect.height) : 0;
    aktifIsaretci = e.pointerId;
    surukleniyor = true;
    uzakTuval.setPointerCapture(e.pointerId);
    uzakliktanSurukle(e);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!surukleniyor || e.pointerId !== aktifIsaretci) return;
    uzakliktanSurukle(e);
  };
  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== aktifIsaretci) return;
    surukleniyor = false;
    surukleOlcek = 0;
    aktifIsaretci = null;
    if (uzakTuval.hasPointerCapture(e.pointerId)) uzakTuval.releasePointerCapture(e.pointerId);
    ciz();
  };

  uzakTuval.addEventListener('pointerdown', onPointerDown);
  uzakTuval.addEventListener('pointermove', onPointerMove);
  uzakTuval.addEventListener('pointerup', onPointerUp);
  uzakTuval.addEventListener('pointercancel', onPointerUp);

  const onD = () => {
    uzaklik = sinirli(Number(dGirdi.value) || 2.1, D_MIN, D_KAYDIRICI_MAKS);
    aktifHazir = null;
    hazirDugmeGuncelle();
    simSifirla();
  };
  const onRho = () => {
    uyduYogunluk = sinirli(Number(rhoGirdi.value) || 1.0, YOG_MIN, YOG_MAKS);
    aktifHazir = null;
    hazirDugmeGuncelle();
    simSifirla();
  };
  const onDur = () => {
    durdu = !durdu;
    durBtn.textContent = durdu ? 'Devam' : 'Duraklat';
    durBtn.setAttribute('aria-pressed', String(durdu));
  };
  const onBastan = () => simSifirla();

  dGirdi.addEventListener('input', onD);
  rhoGirdi.addEventListener('input', onRho);
  durBtn.addEventListener('click', onDur);
  bastanBtn.addEventListener('click', onBastan);

  const hazirTemizle: Array<() => void> = [];
  for (const btn of hazirBtnler) {
    const fn = () => {
      const h = ROCHE_HAZIRLAR.find((x) => x.id === btn.dataset.hazir) ?? null;
      if (!h) return;
      aktifHazir = h;
      uzaklik = h.uzaklik;
      uyduYogunluk = sinirli(1 / h.yogunlukOrani, YOG_MIN, YOG_MAKS);
      dGirdi.value = String(sinirli(uzaklik, D_MIN, D_KAYDIRICI_MAKS));
      rhoGirdi.value = uyduYogunluk.toFixed(2);
      hazirDugmeGuncelle();
      simSifirla();
    };
    btn.addEventListener('click', fn);
    hazirTemizle.push(() => btn.removeEventListener('click', fn));
  }

  let bilgiSayac = 0;
  const dongu = donguKur({
    eleman: kok,
    adim: (dt) => {
      if (durdu || surukleniyor || document.hidden || !animAcik() || document.documentElement.dataset.anim === 'kapali') {
        return;
      }
      // Gerçek saniyede ~0,12 tur hızında ilerle (kare başına en çok 10 leapfrog adımı)
      const T = 2 * Math.PI * Math.pow(durum.uzaklik, 1.5);
      const simHiz = Math.min(T * 0.12, durum.dt * 420);
      zamanBirikim = Math.min(zamanBirikim + Math.min(dt, 0.05) * simHiz, durum.dt * 12);

      let adim = 0;
      while (zamanBirikim >= durum.dt && adim < 10) {
        rocheAdim(durum);
        zamanBirikim -= durum.dt;
        adim++;
      }
      if (adim > 0) {
        bilgiSayac++;
        if (bilgiSayac % 6 === 0) bilgileriGuncelle();
        ciz();
      }
    },
  });

  const onResize = () => ciz();
  window.addEventListener('resize', onResize);
  ayarDegisince(() => {
    palet = renkler(kok);
    ciz();
  });

  bilgileriGuncelle();
  ciz();

  ayrilirkenYap(() => {
    dongu.durdur();
    window.removeEventListener('resize', onResize);
    uzakTuval.removeEventListener('pointerdown', onPointerDown);
    uzakTuval.removeEventListener('pointermove', onPointerMove);
    uzakTuval.removeEventListener('pointerup', onPointerUp);
    uzakTuval.removeEventListener('pointercancel', onPointerUp);
    dGirdi.removeEventListener('input', onD);
    rhoGirdi.removeEventListener('input', onRho);
    durBtn.removeEventListener('click', onDur);
    bastanBtn.removeEventListener('click', onBastan);
    for (const fn of hazirTemizle) fn();
  });
}
