// LAZER SAHNELERİNİN KABUĞU (v0.16). Her sahnede ortak olan her şey burada: ön ayar seçici, zaman kontrolü
// (yavaşlatma kaydırıcısı, durdur / adım / ileri, köşede gerçek zaman), canlı formül, HUD, kaydırıcı ve kip
// düğmeleri, tuvalin boyutu ve döngü. Sahnenin kendisi (SahneKodu) yalnız ilerlemeyi ve çizimi yazar.
//
// İşaretleme LazerSahne.astro'dan, tanımlar sahneler.ts'ten gelir.
import katex from 'katex';
import { donguKur, type Dongu } from '../sim/dongu';
import { tuvalHazirla, renkler } from '../sim/grafik';
import { animAcik } from '../ayarlar.js';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudKutusu, hudYaz, type HudSatir } from '../gorsel/hud';
import { parcaBagla, parcaDinle, bagKapsami } from '../gorsel/bag';
import { formulAyari } from '../gorsel/formul';
import { LAZERLER, lazerBul, type LazerOn } from './fizik';
import { zamanYaz, trSayi } from './bicim';
import { kis, type Cizim } from './cizim';
import { ayrilirkenYap } from '../sayfa';
import { SAHNELER, type SahneTanim } from './sahneler';

export const YAVAS_ARALIK: [number, number] = [6, 12];

/** 9 → "⁹", 9.25 → "⁹˙²⁵" */
const ustSayi = (v: number) => {
  const s = String(+v.toFixed(2));
  return s.replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).replace('.', '˙');
};

export interface Kabuk {
  kok: HTMLElement;
  tanim: SahneTanim;
  on: LazerOn;
  /** Seçili kip (kipsiz sahnede boş). */
  kip: string;
  /** Formülde üstüne gelinen parçanın kimliği. */
  vurgu: string | null;
  /** Gerçek zamanın kaç kat yavaşlatıldığı: 10^yavas. */
  yavas: number;
  oynuyor(): boolean;
  /** Kaydırıcının değeri (log ise gerçek değer). */
  deger(ad: string): number;
  /** Kaydırıcıyı koyar (log ise gerçek değer verilir); sınırlara kırpar. */
  ayarla(ad: string, v: number): void;
  hud(v: Record<string, string | number>): void;
  saat(t: number): void;
  /** Birimsiz sahnelerde köşe saatine hazır metin yazar. */
  saatMetin(s: string): void;
  formul(tex: string): void;
  cumle(s: string): void;
  /** Yavaşlatmayı bir döngünün (gerçek saniye) yaklaşık `hedefSn` duvar saniyesi sürmesine göre ayarlar. */
  yavasHedefle(donguGercekSn: number, hedefSn?: number): void;
  /** Durmuşken yeniden çiz. */
  iste(): void;
}

export interface SahneKodu {
  hudKutulari: { baslik: string; satirlar: HudSatir[]; nokta?: string }[];
  /** Bir döngünün gerçek süresi (s); yavaşlatma varsayılanı bundan seçilir. */
  dongu(k: Kabuk): number;
  /** Ön ayar ya da kip değişince: varsayılan kaydırıcıları yaz, durumu sıfırla. */
  onAyar(k: Kabuk, neden: 'ilk' | 'on' | 'kip'): void;
  /** Bir kaydırıcı oynadı: formül ve türetilmiş değerleri güncelle. */
  girdi(k: Kabuk): void;
  /** dt: gerçek (simülasyon) saniyesi. */
  ilerle(dt: number, k: Kabuk): void;
  /** Çizim. Gerçek zamanı `k.saat(t)` ile bildir. */
  ciz(c: Cizim, k: Kabuk): void;
  dugme?(ad: string, k: Kabuk): void;
  /** Kaydırıcının yanındaki çıktı yazısı. */
  bicim(ad: string, v: number, k: Kabuk): string;
}

/** "N_u" → N altında küçük u. Metinler sahneler.ts'ten geliyor, yine de HTML işaretleri kaçırılıyor. */
const altYaz = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/_([\p{L}\p{N}]+)/gu, '<sub>$1</sub>');

export function kabukKur(kok: HTMLElement, kod: SahneKodu): Kabuk {
  const id = kok.dataset.sahne ?? '';
  const tanim = SAHNELER[id];
  if (!tanim) throw new Error(`Lazer sahnesi yok: ${id}`);
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-lz-tuval]')!;
  const cx = tuval.getContext('2d')!;
  const hudYer = kok.querySelector<HTMLElement>('[data-lz-hud]')!;
  const saatEl = kok.querySelector<HTMLElement>('[data-lz-saat]')!;
  const formulEl = kok.querySelector<HTMLElement>('[data-lz-formul]')!;
  const cumleEl = kok.querySelector<HTMLElement>('[data-lz-cumle]');
  const yavasEl = kok.querySelector<HTMLInputElement>('[data-lz-yavas]')!;
  const yavasCikti = kok.querySelector<HTMLElement>('[data-lz-yavas-cikti]')!;
  const oynatEl = kok.querySelector<HTMLButtonElement>('[data-lz-oynat]')!;
  const onEl = kok.querySelector<HTMLSelectElement>('[data-lz-on]');
  const girisler = new Map<string, HTMLInputElement>();
  kok.querySelectorAll<HTMLInputElement>('[data-k]').forEach((g) => girisler.set(g.dataset.k!, g));

  let simdikiFormul = '';
  let kapaliAnim = false;
  const aralik = tanim.yavas ?? YAVAS_ARALIK;
  yavasEl.min = String(aralik[0]);
  yavasEl.max = String(aralik[1]);
  const mesafe = { yavas: +yavasEl.value };

  const k: Kabuk = {
    kok,
    tanim,
    on: lazerBul(onEl?.value ?? LAZERLER[0].id),
    kip: tanim.kipler?.[0]?.id ?? '',
    vurgu: null,
    get yavas() {
      return mesafe.yavas;
    },
    set yavas(v: number) {
      mesafe.yavas = kis(v, +yavasEl.min, +yavasEl.max);
      yavasEl.value = String(mesafe.yavas);
      yavasCikti.textContent = tanim.birimsiz ? `saniyede ${trSayi(10 ** -mesafe.yavas, 2)} zaman birimi` : `gerçeğin 10${ustSayi(mesafe.yavas)} katı yavaş`;
    },
    oynuyor: () => dongu.oynuyor,
    deger(ad) {
      const g = girisler.get(ad);
      if (!g) return NaN;
      return g.dataset.log ? 10 ** +g.value : +g.value;
    },
    ayarla(ad, v) {
      const g = girisler.get(ad);
      if (!g) return;
      const ham = g.dataset.log ? Math.log10(v) : v;
      g.value = String(kis(ham, +g.min, +g.max));
      cikti(ad);
    },
    hud(v) {
      hudYaz(hudYer, v);
    },
    saat(t) {
      saatEl.textContent = `t = ${zamanYaz(t)}`;
    },
    saatMetin(s) {
      saatEl.innerHTML = altYaz(s);
    },
    formul(tex) {
      if (tex === simdikiFormul) return;
      simdikiFormul = tex;
      formulEl.innerHTML = katex.renderToString(tex, formulAyari(true));
    },
    cumle(s) {
      if (cumleEl) cumleEl.innerHTML = altYaz(s);
    },
    yavasHedefle(donguSn, hedefSn = 4) {
      k.yavas = Math.round(Math.log10(hedefSn / Math.max(donguSn, 1e-18)) * 4) / 4;
    },
    iste() {
      if (!dongu.oynuyor) cizBir();
    },
  };

  function cikti(ad: string) {
    const o = kok.querySelector<HTMLElement>(`[data-c="${ad}"]`);
    if (o) o.innerHTML = altYaz(kod.bicim(ad, k.deger(ad), k));
  }
  function tumCikti() {
    girisler.forEach((_, ad) => cikti(ad));
  }

  // Kaydırıcıların kipe göre görünürlüğü
  function gorunurluk() {
    kok.querySelectorAll<HTMLElement>('[data-modlar]').forEach((el) => {
      const m = el.dataset.modlar!.split(' ');
      el.hidden = !!k.kip && !m.includes(k.kip);
    });
  }

  // HUD kutuları
  for (const kt of kod.hudKutulari) hudYer.append(hudKutusu(kt.baslik, kt.satirlar, { nokta: kt.nokta ? `var(--r-${kt.nokta})` : undefined }));

  hudYer.querySelectorAll<HTMLElement>('*').forEach((e) => { if (!e.children.length && /_[\p{L}\p{N}]/u.test(e.textContent ?? '')) e.innerHTML = altYaz(e.textContent!); });

  function cizBir() {
    const [W, H] = tuvalHazirla(tuval, cx);
    if (!W || !H) return;
    // Geniş tuvalde yazılar ve çizgiler birlikte büyür
    const b = W > 700 ? 1.3 : 1;
    cx.save();
    cx.scale(b, b);
    kod.ciz({ x: cx, W: W / b, H: H / b, C: sozlukRenkleri(kok), R: renkler() }, k);
    cx.restore();
  }

  const dongu: Dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    enBuyukDt: 0.05,
    degisince(oynuyor) {
      oynatEl.textContent = oynuyor ? 'Durdur' : 'Oynat';
      oynatEl.setAttribute('aria-pressed', String(oynuyor));
    },
    adim(dt) {
      kod.ilerle(dt * 10 ** -k.yavas, k);
      cizBir();
    },
  });

  function yenidenKur(neden: 'ilk' | 'on' | 'kip') {
    kod.onAyar(k, neden);
    k.yavasHedefle(kod.dongu(k));
    kod.girdi(k);
    tumCikti();
    gorunurluk();
    k.iste();
  }

  // --- olaylar ---
  onEl?.addEventListener('change', () => {
    k.on = lazerBul(onEl.value);
    yenidenKur('on');
  });
  kok.querySelectorAll<HTMLButtonElement>('[data-lz-kip]').forEach((b) =>
    b.addEventListener('click', () => {
      k.kip = b.dataset.lzKip!;
      kok.querySelectorAll<HTMLButtonElement>('[data-lz-kip]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      const kp = tanim.kipler?.find((x) => x.id === k.kip);
      if (kp) k.cumle(kp.cumle);
      yenidenKur('kip');
    }),
  );
  girisler.forEach((g, ad) =>
    g.addEventListener('input', () => {
      cikti(ad);
      kod.girdi(k);
      k.iste();
    }),
  );
  yavasEl.addEventListener('input', () => {
    k.yavas = +yavasEl.value;
    k.iste();
  });
  oynatEl.addEventListener('click', () => dongu.degistir());
  kok.querySelector('[data-lz-adim]')?.addEventListener('click', () => {
    dongu.durdur();
    kod.ilerle((1 / 30) * 10 ** -k.yavas, k);
    cizBir();
  });
  kok.querySelectorAll<HTMLButtonElement>('[data-lz-dugme]').forEach((b) =>
    b.addEventListener('click', () => {
      kod.dugme?.(b.dataset.lzDugme!, k);
      kod.girdi(k);
      k.iste();
    }),
  );

  // Formül parçası ↔ sahne
  const kapsam = bagKapsami(kok);
  parcaBagla(kapsam);
  parcaDinle(kapsam, (pid) => {
    k.vurgu = pid;
    k.iste();
  });

  // Tam ekran: tarayıcı tam ekranı; yoksa sayfayı kaplayan görünüm. Esc ile çıkılır.
  const tamD = kok.querySelector<HTMLButtonElement>('[data-lz-tam]');
  const tamGercek = () => document.fullscreenElement === kok;
  const tamYaz = () => {
    const tam = kok.classList.contains('tam');
    if (tamD) {
      tamD.textContent = tam ? 'Tam ekrandan çık' : 'Tam ekran';
      tamD.setAttribute('aria-pressed', String(tam));
    }
    document.documentElement.style.overflow = tam && !tamGercek() ? 'hidden' : '';
    requestAnimationFrame(() => k.iste());
  };
  const tamAc = async () => {
    kok.classList.add('tam');
    if (kok.requestFullscreen && document.fullscreenEnabled) {
      try {
        await kok.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        /* izin yoksa sayfayı kaplayan görünümde kal */
      }
    }
    tamYaz();
  };
  const tamKapat = () => {
    kok.classList.remove('tam');
    if (tamGercek()) document.exitFullscreen().catch(() => {});
    tamYaz();
  };
  const tamDegisti = () => {
    if (!document.fullscreenElement && kok.classList.contains('tam')) tamKapat();
  };
  const tamTus = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && kok.classList.contains('tam') && !tamGercek()) tamKapat();
  };
  if (tamD) {
    tamD.hidden = false;
    tamD.addEventListener('click', () => (kok.classList.contains('tam') ? tamKapat() : tamAc()));
  }
  document.addEventListener('fullscreenchange', tamDegisti);
  window.addEventListener('keydown', tamTus);

  // Boyut ve palet değişince, ayrıca sekme/ayrıntı açılınca yeniden çiz
  const boyutIzle = new ResizeObserver(() => k.iste());
  boyutIzle.observe(tuval);
  const paletDegisti = () => k.iste();
  const ayarDegisti = () => {
    const kapali = !animAcik();
    if (kapali !== kapaliAnim) {
      kapaliAnim = kapali;
      k.iste();
    }
  };
  window.addEventListener('uzayli:palet', paletDegisti);
  window.addEventListener('uzayli:ayar', ayarDegisti);
  // Sayfa değişince (ClientRouter) döngü dursun, dinleyiciler kalmasın
  ayrilirkenYap(() => {
    dongu.durdur();
    boyutIzle.disconnect();
    document.removeEventListener('fullscreenchange', tamDegisti);
    window.removeEventListener('keydown', tamTus);
    document.documentElement.style.overflow = '';
    window.removeEventListener('uzayli:palet', paletDegisti);
    window.removeEventListener('uzayli:ayar', ayarDegisti);
  });

  // Başlangıç
  const ilkKip = tanim.kipler?.find((x) => x.id === k.kip);
  if (ilkKip) {
    k.cumle(ilkKip.cumle);
    kok.querySelector(`[data-lz-kip="${k.kip}"]`)?.setAttribute('aria-pressed', 'true');
  }
  k.yavas = +yavasEl.value;
  kod.onAyar(k, 'ilk');
  k.yavasHedefle(kod.dongu(k));
  kod.girdi(k);
  tumCikti();
  gorunurluk();
  cizBir();
  return k;
}
