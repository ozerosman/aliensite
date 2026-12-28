// Titreşen levha sahnesi: 2B tuvalde ImageData ile yükseklik rengi + eğim gölgesi,
// hafif eğik üstten görünüm, parmakla vurma/sürükleme, sürekli titretme, sürüklenen
// sürme noktası, Chladni kumu, isteğe bağlı 220 Hz ses ve 60 kare/s için 97'ye uyarlama.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { sesKis } from '../ses';
import { donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  DAIRE_MODLAR,
  KARE_MODLAR,
  adim,
  kumAdim,
  kumSerp,
  levhaKur,
  maskeKur,
  ozFrekans,
  sustur,
  vur,
  type ItmeAyar,
  type LevhaDurum,
  type ZarSekli,
} from './levha';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const SES_TABAN_HZ = 220; // 1 birim frekans = 220 Hz
const F_MIN = 0.5;
const F_MAX = 2.4;
const HIZ = 1.4; // zar zamanı / gerçek saniye
const KUM_HZ = 60; // kum adımı / saniye
const EN_COK_ADIM = 24;

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger);
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

export function kur(kok: HTMLElement): void {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-tuval]')!;
  const ctx = tuval.getContext('2d')!;

  const frekGirdi = kok.querySelector<HTMLInputElement>('[data-g="frek"]')!;
  const frekCikti = kok.querySelector<HTMLOutputElement>('[data-o="frek"]')!;
  const isaretKap = kok.querySelector<HTMLElement>('[data-isaretler]')!;
  const izgaraBilgi = kok.querySelector<HTMLElement>('[data-s="izgara"]')!;

  const titretBtn = kok.querySelector<HTMLButtonElement>('[data-is="titret"]')!;
  const kumBtn = kok.querySelector<HTMLButtonElement>('[data-is="kum"]')!;
  const susturBtn = kok.querySelector<HTMLButtonElement>('[data-is="sustur"]')!;
  const sesBtn = kok.querySelector<HTMLButtonElement>('[data-is="ses"]')!;
  const sekilBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-sekil]')];

  let palet: Renkler = renkler(kok);
  let durum: LevhaDurum = levhaKur({ n: 129, sonum: 0.14, sekil: 'kare', kumSayisi: 6000, tohum: 2101 });
  let surekliTitret = true;
  let sesAcik = false;

  // Sürekli itme nesnesi (kare başına yeni nesne ayrılmaz)
  const itme: ItmeAyar = {
    x: 0.25,
    y: 0.25,
    frekans: sinirliSayi(frekGirdi.value, F_MIN, F_MAX, ozFrekans(2, 2)),
    guc: 28,
    yaricap: 0.024,
  };

  // Offscreen ImageData tamponu (ızgara boyutu değişmedikçe bir kez ayrılır)
  const araTuval = document.createElement('canvas');
  let araCtx = araTuval.getContext('2d')!;
  let imgData!: ImageData;
  let piksel!: Uint8ClampedArray;

  function araTamponKur(n: number) {
    araTuval.width = n;
    araTuval.height = n;
    araCtx = araTuval.getContext('2d')!;
    imgData = araCtx.createImageData(n, n);
    piksel = imgData.data;
    izgaraBilgi.textContent = `${n}×${n}`;
  }
  araTamponKur(durum.n);

  // 60 kare/s hedefi için kare süresi ölçümü
  let zarBirikim = 0;
  let kumBirikim = 0;
  let kareSureToplam = 0;
  let kareSayac = 0;

  // Tuval üzerinde hafif eğik levha yerleşimi
  let pSol = 40;
  let pUst = 26;
  let pGen = 360;
  let pYuk = 300; // hafif eğik üstten görünüm (y ekseni ~%84 daraltılmış)

  // Etkileşim durumu (parmakla vur/sürükle ya da sürme noktasını taşı)
  let aktifPointerId: number | null = null;
  let modSurukle: 'vur' | 'surme' = 'vur';

  // İsteğe bağlı Web Audio osilatörü (varsayılan kapalı, çıkınca susar)
  let sesCtx: AudioContext | null = null;
  let sesOsc: OscillatorNode | null = null;
  let sesKazanc: GainNode | null = null;

  function sesiGuncelle() {
    if (!sesAcik) return;
    if (!sesCtx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      sesCtx = new Ctor();
      sesOsc = sesCtx.createOscillator();
      sesOsc.type = 'sine';
      sesKazanc = sesCtx.createGain();
      sesKazanc.gain.value = 0;
      sesOsc.connect(sesKazanc);
      sesKazanc.connect(sesCtx.destination);
      sesOsc.start();
    }
    if (sesCtx.state === 'suspended') void sesCtx.resume();
    if (sesOsc && sesKazanc) {
      const hedefHz = itme.frekans * SES_TABAN_HZ;
      const hedefKazanc = surekliTitret && !document.hidden ? 0.11 : 0.0;
      sesOsc.frequency.setTargetAtTime(hedefHz, sesCtx.currentTime, 0.03);
      sesKazanc.gain.setTargetAtTime(hedefKazanc, sesCtx.currentTime, 0.04);
    }
  }

  function sesiKapat() {
    sesAcik = false;
    sesBtn.setAttribute('aria-pressed', 'false');
    sesBtn.textContent = 'Ses: kapalı';
    if (sesKazanc && sesCtx) {
      sesKazanc.gain.setTargetAtTime(0, sesCtx.currentTime, 0.03);
    }
    sesKis(1);
  }

  function ciktiGuncelle() {
    const hz = itme.frekans * SES_TABAN_HZ;
    frekCikti.textContent = `${trSayi(itme.frekans, 3)} (${Math.round(hz)} Hz)`;
  }

  // Öz frekans işaretlerini kaydırıcının altında kur (yakın modlar ikinci satıra kayar, çakışmaz)
  const isaretDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  function isaretleriKur() {
    for (const [b, fn] of isaretDinleyiciler) b.removeEventListener('click', fn);
    isaretDinleyiciler.length = 0;
    isaretKap.replaceChildren();

    const liste = durum.sekil === 'kare' ? KARE_MODLAR : DAIRE_MODLAR;
    let sonUstOran = -100;
    for (const m of liste) {
      if (m.f < F_MIN || m.f > F_MAX) continue;
      const oran = ((m.f - F_MIN) / (F_MAX - F_MIN)) * 100;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lv-isaret';
      if (oran - sonUstOran < 11) {
        btn.classList.add('lv-alt-satir');
      } else {
        sonUstOran = oran;
      }
      btn.style.left = `${oran.toFixed(2)}%`;
      btn.title = `${m.ad}: ${trSayi(m.f, 3)}`;
      btn.textContent = m.ad;
      const fn = () => {
        itme.frekans = m.f;
        frekGirdi.value = m.f.toFixed(3);
        surekliTitret = true;
        titretBtn.setAttribute('aria-pressed', 'true');
        ciktiGuncelle();
        sesiGuncelle();
        if (document.documentElement.dataset.anim !== 'kapali') dongu.baslat();
        ciz();
      };
      btn.addEventListener('click', fn);
      isaretDinleyiciler.push([btn, fn]);
      isaretKap.appendChild(btn);
    }
  }

  function dokuyuDoldur() {
    const { n, u, maske } = durum;
    const olcek = durum.tepeGenlik > 0.25 ? 1.5 / Math.min(2.2, durum.tepeGenlik) : 3.2;

    for (let j = 0; j < n; j++) {
      const satir = j * n;
      const jUst = j > 0 ? satir - n : satir;
      const jAlt = j < n - 1 ? satir + n : satir;
      for (let i = 0; i < n; i++) {
        const idx = satir + i;
        const p4 = idx << 2;

        if (maske[idx] === 0) {
          if (durum.sekil === 'daire') {
            const kenar =
              (i > 0 && maske[idx - 1] === 1) ||
              (i < n - 1 && maske[idx + 1] === 1) ||
              (j > 0 && maske[idx - n] === 1) ||
              (j < n - 1 && maske[idx + n] === 1);
            if (kenar) {
              piksel[p4] = 120;
              piksel[p4 + 1] = 140;
              piksel[p4 + 2] = 165;
              piksel[p4 + 3] = 220;
            } else {
              piksel[p4 + 3] = 0;
            }
          } else {
            piksel[p4] = 95;
            piksel[p4 + 1] = 112;
            piksel[p4 + 2] = 135;
            piksel[p4 + 3] = 255;
          }
          continue;
        }

        const iSol = i > 0 ? i - 1 : i;
        const iSag = i < n - 1 ? i + 1 : i;
        const ham = u[idx] * olcek;
        // Hızlı yumuşak doyma (Math.tanh yerine kare başına ~5× hızlı)
        const h = ham / (1 + Math.abs(ham));
        const gx = (u[satir + iSag] - u[satir + iSol]) * olcek * 2.4;
        const gy = (u[jAlt + i] - u[jUst + i]) * olcek * 2.4;
        const golge = Math.max(0.55, Math.min(1.45, 1.0 - gx * 0.42 - gy * 0.48));

        let rC = 28;
        let gC = 36;
        let bC = 48;
        if (h >= 0) {
          rC += h * 175;
          gC += h * 98;
          bC += h * 26;
        } else {
          const e = -h;
          rC += e * 14;
          gC += e * 120;
          bC += e * 165;
        }
        piksel[p4] = Math.min(255, Math.max(0, (rC * golge) | 0));
        piksel[p4 + 1] = Math.min(255, Math.max(0, (gC * golge) | 0));
        piksel[p4 + 2] = Math.min(255, Math.max(0, (bC * golge) | 0));
        piksel[p4 + 3] = 255;
      }
    }
    araCtx.putImageData(imgData, 0, 0);
  }

  function ciz() {
    const [w, h] = tuvalHazirla(tuval, ctx);
    if (w < 60 || h < 60) return;
    const r = palet;

    const ustPay = 28;
    const altPay = 24;
    const yanPay = 20;
    const maksGen = Math.max(80, w - 2 * yanPay);
    const maksYuk = Math.max(80, h - ustPay - altPay);
    pGen = Math.min(maksGen, maksYuk / 0.84);
    pYuk = pGen * 0.84;
    pSol = Math.round((w - pGen) * 0.5);
    pUst = Math.round(ustPay + (maksYuk - pYuk) * 0.5);

    dokuyuDoldur();

    ctx.save();
    ctx.font = YAZI;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    if (durum.sekil === 'daire') {
      ctx.beginPath();
      ctx.ellipse(pSol + pGen * 0.5, pUst + pYuk * 0.5 + 10, pGen * 0.5, pYuk * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(pSol + 4, pUst + pYuk, pGen, 9);
    }

    ctx.drawImage(araTuval, pSol, pUst, pGen, pYuk);

    ctx.fillStyle = '#f6ead0';
    const { kumSayisi, kumX, kumY } = durum;
    for (let k = 0; k < kumSayisi; k++) {
      const px = pSol + kumX[k] * pGen;
      const py = pUst + kumY[k] * pYuk;
      ctx.fillRect(px - 0.8, py - 0.8, 1.7, 1.7);
    }

    const sx = pSol + itme.x * pGen;
    const sy = pUst + itme.y * pYuk;
    ctx.strokeStyle = surekliTitret ? r.sicak || '#ffd08a' : r.soluk;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = surekliTitret ? r.sicak || '#ffd08a' : r.soluk;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Üst köşe bilgileri (genişliğe göre kısalt, birbirine binmesin)
    ctx.fillStyle = r.soluk;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(durum.sekil === 'kare' ? 'Kare zar' : 'Daire zar (yaklaşık)', 12, 6);
    if (w >= 660) {
      ctx.textAlign = 'right';
      ctx.fillText('Tıkla/sürükle: vur · Halkayı sürükle: titretme noktası', w - 12, 6);
    } else if (w >= 430) {
      ctx.textAlign = 'right';
      ctx.fillText('Tıkla: vur · Halkayı sürükle', w - 12, 6);
    }

    ctx.restore();
  }

  const dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    adim: (gecen) => {
      if (document.documentElement.dataset.anim === 'kapali') {
        dongu.durdur();
        return;
      }
      const bas = performance.now();
      const aktifItme = surekliTitret ? itme : null;
      // Ekran 60 da olsa 144 Hz de olsa zar aynı hızda titresin
      zarBirikim = Math.min(zarBirikim + gecen * HIZ, EN_COK_ADIM * durum.dt);
      while (zarBirikim >= durum.dt) {
        adim(durum, aktifItme);
        zarBirikim -= durum.dt;
      }
      kumBirikim = Math.min(kumBirikim + gecen * KUM_HZ, 4);
      while (kumBirikim >= 1) {
        if (durum.tepeGenlik > 1e-4) kumAdim(durum, 0.02);
        kumBirikim -= 1;
      }
      ciz();
      const sureMs = performance.now() - bas;

      if (durum.n > 97) {
        kareSureToplam += sureMs;
        kareSayac++;
        if (kareSayac >= 20) {
          const ort = kareSureToplam / kareSayac;
          kareSureToplam = 0;
          kareSayac = 0;
          if (ort > 13) {
            const eskiSekil = durum.sekil;
            durum = levhaKur({ n: 97, sonum: durum.sonum, sekil: eskiSekil, kumSayisi: 6000, tohum: 2101 });
            araTamponKur(97);
          }
        }
      }

      if (!surekliTitret && durum.tepeGenlik < 1e-5) {
        dongu.durdur();
      }
    },
  });

  // ================================================================ ETKİLEŞİM
  function surmeKonumKoy(u: number, v: number) {
    if (durum.sekil === 'daire') {
      const dx0 = u - 0.5;
      const dy0 = v - 0.5;
      const r = Math.hypot(dx0, dy0);
      if (r > 0.44) {
        itme.x = 0.5 + (dx0 / r) * 0.44;
        itme.y = 0.5 + (dy0 / r) * 0.44;
        return;
      }
    }
    itme.x = u;
    itme.y = v;
  }

  function tuvalKoord(e: PointerEvent): { u: number; v: number; px: number; py: number; icinde: boolean } {
    const rect = tuval.getBoundingClientRect();
    const px = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * tuval.clientWidth : 0;
    const py = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * tuval.clientHeight : 0;
    const hamU = (px - pSol) / Math.max(1, pGen);
    const hamV = (py - pUst) / Math.max(1, pYuk);
    const icinde =
      durum.sekil === 'daire'
        ? Math.hypot(hamU - 0.5, hamV - 0.5) <= 0.5
        : hamU >= 0 && hamU <= 1 && hamV >= 0 && hamV <= 1;
    const u = Math.max(0.04, Math.min(0.96, hamU));
    const v = Math.max(0.04, Math.min(0.96, hamV));
    return { u, v, px, py, icinde };
  }

  function pointerDown(e: PointerEvent) {
    if (aktifPointerId !== null) return;
    const { u, v, px, py, icinde } = tuvalKoord(e);
    const sx = pSol + itme.x * pGen;
    const sy = pUst + itme.y * pYuk;

    if (Math.hypot(px - sx, py - sy) < 18) {
      modSurukle = 'surme';
      surmeKonumKoy(u, v);
    } else if (icinde) {
      modSurukle = 'vur';
      vur(durum, u, v, 0.75, 0.045);
    } else {
      return;
    }
    aktifPointerId = e.pointerId;
    tuval.setPointerCapture(e.pointerId);
    if (document.documentElement.dataset.anim !== 'kapali') dongu.baslat();
    ciz();
  }

  function pointerMove(e: PointerEvent) {
    if (e.pointerId !== aktifPointerId) return;
    const { u, v, icinde } = tuvalKoord(e);
    if (modSurukle === 'surme') {
      surmeKonumKoy(u, v);
    } else if (icinde) {
      vur(durum, u, v, 0.35, 0.04);
    }
    ciz();
  }

  function pointerUp(e: PointerEvent) {
    if (e.pointerId !== aktifPointerId) return;
    aktifPointerId = null;
    if (tuval.hasPointerCapture(e.pointerId)) tuval.releasePointerCapture(e.pointerId);
  }

  tuval.style.touchAction = 'none';
  tuval.addEventListener('pointerdown', pointerDown);
  tuval.addEventListener('pointermove', pointerMove);
  tuval.addEventListener('pointerup', pointerUp);
  tuval.addEventListener('pointercancel', pointerUp);

  const frekDegis = () => {
    itme.frekans = sinirliSayi(frekGirdi.value, F_MIN, F_MAX, ozFrekans(2, 2));
    ciktiGuncelle();
    sesiGuncelle();
  };
  const titretTikla = () => {
    surekliTitret = !surekliTitret;
    titretBtn.setAttribute('aria-pressed', String(surekliTitret));
    sesiGuncelle();
    if (surekliTitret && document.documentElement.dataset.anim !== 'kapali') dongu.baslat();
    ciz();
  };
  const kumTikla = () => {
    kumSerp(durum);
    ciz();
  };
  const susturTikla = () => {
    surekliTitret = false;
    titretBtn.setAttribute('aria-pressed', 'false');
    sustur(durum);
    sesiGuncelle();
    dongu.durdur();
    ciz();
  };
  const sesTikla = () => {
    if (sesAcik) {
      sesiKapat();
    } else {
      sesAcik = true;
      sesBtn.setAttribute('aria-pressed', 'true');
      sesBtn.textContent = 'Ses: açık';
      sesKis(0.2);
      sesiGuncelle();
    }
  };

  frekGirdi.addEventListener('input', frekDegis);
  titretBtn.addEventListener('click', titretTikla);
  kumBtn.addEventListener('click', kumTikla);
  susturBtn.addEventListener('click', susturTikla);
  sesBtn.addEventListener('click', sesTikla);

  const sekilDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of sekilBtnler) {
    const fn = () => {
      const yeniSekil = btn.dataset.sekil as ZarSekli;
      maskeKur(durum, yeniSekil);
      sustur(durum);
      kumSerp(durum);
      if (yeniSekil === 'daire') {
        const dx0 = itme.x - 0.5;
        const dy0 = itme.y - 0.5;
        const r = Math.hypot(dx0, dy0);
        if (r > 0.42) {
          itme.x = 0.5 + (dx0 / r) * 0.35;
          itme.y = 0.5 + (dy0 / r) * 0.35;
        }
      }
      for (const b of sekilBtnler) b.setAttribute('aria-pressed', String(b === btn));
      isaretleriKur();
      if (surekliTitret && document.documentElement.dataset.anim !== 'kapali') dongu.baslat();
      ciz();
    };
    btn.addEventListener('click', fn);
    sekilDinleyiciler.push([btn, fn]);
  }

  const gorunurlukDegis = () => sesiGuncelle();
  const paletGuncelle = () => {
    palet = renkler(kok);
    ciz();
  };
  const yenidenCiz = () => ciz();
  document.addEventListener('visibilitychange', gorunurlukDegis);
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', paletGuncelle);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    dongu.durdur();
    sesiKapat();
    if (sesOsc) {
      try {
        sesOsc.stop();
      } catch {
        /* zaten durmuş */
      }
      sesOsc.disconnect();
      sesOsc = null;
    }
    if (sesKazanc) {
      sesKazanc.disconnect();
      sesKazanc = null;
    }
    if (sesCtx) {
      void sesCtx.close().catch(() => {});
      sesCtx = null;
    }
    document.removeEventListener('visibilitychange', gorunurlukDegis);
    tuval.removeEventListener('pointerdown', pointerDown);
    tuval.removeEventListener('pointermove', pointerMove);
    tuval.removeEventListener('pointerup', pointerUp);
    tuval.removeEventListener('pointercancel', pointerUp);
    frekGirdi.removeEventListener('input', frekDegis);
    titretBtn.removeEventListener('click', titretTikla);
    kumBtn.removeEventListener('click', kumTikla);
    susturBtn.removeEventListener('click', susturTikla);
    sesBtn.removeEventListener('click', sesTikla);
    for (const [b, fn] of sekilDinleyiciler) b.removeEventListener('click', fn);
    for (const [b, fn] of isaretDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  ciktiGuncelle();
  isaretleriKur();
  ciz();
}
