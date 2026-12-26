// SAHNE KABUĞU (v0.36 · Matematik: yeni araçlar). Limit, türev ve dönüşüm sahnelerinin ortak iskeleti.
//
// Bir sahne: ekranı dolduran bir tuval, altında tek cümle, perde noktaları ve birkaç düğme. Kendiliğinden
// başlar ve perde perde ilerler; "Kendin dene" fonksiyon kutularını ve ayarları sağdan açar.
// Her sahne modülü yalnızca durumunu çizer (`ciz`) ve işaretçiyi işler; zaman, cümle, noktalar, tam ekran,
// tuval boyutu, durma (ekranda değilken, sekme gizliyken, animasyon kapalıyken) ve temizlik burada.
import { donguKur, type Dongu } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { sozlukRenkleri } from '../gorsel/renkler';
import { Cizelge, type Perde } from './zaman.ts';
import { type Renk } from './kalem.ts';

export interface Baglam {
  w: number;
  h: number;
  dt: number;
  zaman: Cizelge;
  renk: Renk;
  /** Hareket bitse bile bir kare daha çizilsin (işaretçi, kaydırıcı). */
  kirli(): void;
  /** Kullanıcı bu perdeyle oynuyor: zaman dursun. */
  tut(): void;
  /** Perde cümlesi yerine bu cümleyi göster (null: perdenin kendisi). */
  cumle(s: string | null): void;
  /** Animasyon kapalı (adımlayarak ilerleme) mı? */
  sakin(): boolean;
}

export interface SahneModul {
  /** Her kare. true: hareket sürüyor (bir sonraki kare de çizilsin). */
  ciz(c: CanvasRenderingContext2D, b: Baglam): boolean | void;
  boyut?(w: number, h: number): void;
  imlec?(x: number, y: number): string;
  basildi?(x: number, y: number, e: PointerEvent): boolean;
  surukle?(x: number, y: number, e: PointerEvent): void;
  birakildi?(): void;
  tekerlek?(dy: number, x: number, y: number): boolean;
  tus?(e: KeyboardEvent): boolean;
  /** Zaman perde değiştirince (kullanıcı atlayınca ya da kendiliğinden). */
  perdeDegisti?(yeni: number, eski: number): void;
  /** Kendin dene paneli açıldı ya da kapandı. */
  panel?(acik: boolean): void;
  yokEt?(): void;
}

export type SahneFabrikasi = (kok: HTMLElement, b: { zaman: Cizelge; kirli(): void; tut(): void; cumle(s: string | null): void; renkler(): Renk; sakin(): boolean }) => SahneModul;

function renkOku(kok: HTMLElement): Renk {
  const d = sozlukRenkleri();
  const s = getComputedStyle(kok);
  const v = (ad: string, yedek: string) => s.getPropertyValue(ad).trim() || yedek;
  return {
    kalem: v('--kalem', '#f3f6ff'),
    soluk: v('--defter-soluk', '#b9c7ee'),
    zemin: v('--defter-zemin', '#0b1b46'),
    x: d.x,
    y: d.y,
    z: d.z,
    sonuc: d.sonuc,
    secili: d.secili,
    gradyan: d.gradyan,
    rotasyonel: d.rotasyonel,
    kisit: d.kisit,
  };
}

export function sahneKabugu(kok: HTMLElement, fabrika: SahneFabrikasi) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const tuval = $<HTMLCanvasElement>('[data-tuval]');
  const c = tuval.getContext('2d')!;
  const cumleEl = $('[data-cumle]');
  const noktaYer = $('[data-noktalar]');
  const perdeler = JSON.parse(kok.dataset.perdeler!) as Perde[];
  const zaman = new Cizelge(perdeler);
  let renk = renkOku(kok);
  let cumleOzel: string | null = null;
  let cumleYazili = '';
  let cumleZaman = 0;
  let son = zaman.perde;
  let w = 0;
  let h = 0;

  const cumleYaz = () => {
    const s = cumleOzel ?? perdeler[zaman.perde].metin;
    if (s === cumleYazili) return;
    cumleYazili = s;
    clearTimeout(cumleZaman);
    if (!animAcik()) {
      cumleEl.textContent = s;
      return;
    }
    cumleEl.style.opacity = '0';
    cumleZaman = window.setTimeout(() => {
      cumleEl.textContent = s;
      cumleEl.style.opacity = '1';
    }, 160);
  };

  // Perde noktaları
  const noktalar = perdeler.map((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sahne-nokta';
    b.setAttribute('aria-label', `${i + 1}. perde: ${p.ad}`);
    b.title = p.ad;
    b.innerHTML = '<i></i>';
    b.addEventListener('click', () => git(i));
    noktaYer.appendChild(b);
    return b;
  });
  const noktaGuncelle = () => {
    const i = zaman.perde;
    noktalar.forEach((n, k) => {
      n.toggleAttribute('data-simdi', k === i);
      n.toggleAttribute('data-gecti', k < i);
      if (k === i) n.style.setProperty('--u', String(zaman.tutuk ? 1 : zaman.u));
      else n.style.removeProperty('--u');
      if (k === i) n.setAttribute('aria-current', 'step');
      else n.removeAttribute('aria-current');
    });
  };

  const b: Baglam = {
    get w() {
      return w;
    },
    get h() {
      return h;
    },
    dt: 0,
    zaman,
    get renk() {
      return renk;
    },
    kirli: () => {
      if (!dongu.oynuyor) cizTek();
    },
    tut: () => {
      zaman.tutuk = true;
    },
    cumle: (s) => {
      cumleOzel = s;
    },
    sakin: () => !animAcik(),
  };

  const oynatDugme = $<HTMLButtonElement>('[data-sah="oynat"]');
  const mod = fabrika(kok, { zaman, kirli: b.kirli, tut: b.tut, cumle: b.cumle, renkler: () => renk, sakin: b.sakin });

  function boyutla() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = tuval.clientWidth;
    const ch = tuval.clientHeight;
    if (!cw || !ch) return false;
    if (tuval.width !== Math.round(cw * dpr) || tuval.height !== Math.round(ch * dpr)) {
      tuval.width = Math.round(cw * dpr);
      tuval.height = Math.round(ch * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (cw !== w || ch !== h) {
      w = cw;
      h = ch;
      mod.boyut?.(w, h);
    }
    return true;
  }

  function cizKare(dt: number) {
    if (!boyutla()) return;
    b.dt = dt;
    c.clearRect(0, 0, w, h);
    const hareket = mod.ciz(c, b);
    void hareket;
    cumleYaz();
    noktaGuncelle();
  }
  function cizTek() {
    cizKare(0);
  }

  const dongu: Dongu = donguKur({
    eleman: kok,
    otomatik: animAcik(),
    adim: (dt) => {
      if (!zaman.tutuk && zaman.ilerle(dt)) perdeDegis();
      // Son perdede beklerken ve kullanıcı dokunmuyorsa çizim gerekmez: ama boşta hareketler (nefes) olabilir
      cizKare(dt);
    },
    degisince: (oynuyor) => {
      oynatDugme.setAttribute('aria-pressed', String(!oynuyor));
      oynatDugme.textContent = oynuyor ? '❚❚' : '▶';
      oynatDugme.title = oynuyor ? 'Duraklat' : 'Oynat';
    },
  });

  function perdeBildir(yeni: number, eski: number) {
    cumleOzel = null;
    mod.perdeDegisti?.(yeni, eski);
    son = yeni;
  }
  function perdeDegis() {
    const yeni = zaman.perde;
    if (yeni !== son) perdeBildir(yeni, son);
  }
  function git(i: number) {
    const k = Math.max(0, Math.min(perdeler.length - 1, i));
    const eski = zaman.perde;
    if (b.sakin()) zaman.sonaGit(k);
    else zaman.git(k);
    perdeBildir(zaman.perde, eski);
    if (!b.sakin()) dongu.baslat();
    cizTek();
  }

  // ---- Düğmeler
  $<HTMLButtonElement>('[data-sah="onceki"]').addEventListener('click', () => {
    const i = zaman.perde;
    if (!b.sakin() && zaman.T - zaman.basla[i] > 1.2 && !zaman.tutuk) git(i);
    else git(Math.max(0, i - 1));
  });
  $<HTMLButtonElement>('[data-sah="sonraki"]').addEventListener('click', () => git(Math.min(perdeler.length - 1, zaman.perde + 1)));
  oynatDugme.addEventListener('click', () => {
    if (dongu.oynuyor) dongu.durdur();
    else {
      if (zaman.tutuk) zaman.tutuk = false;
      if (zaman.bitti) git(0);
      else dongu.baslat();
    }
  });
  $<HTMLButtonElement>('[data-sah="bas"]').addEventListener('click', () => git(0));

  const panelDugme = kok.querySelector<HTMLButtonElement>('[data-sah="panel"]');
  panelDugme?.addEventListener('click', () => {
    const acik = !kok.hasAttribute('data-panel-acik');
    kok.toggleAttribute('data-panel-acik', acik);
    panelDugme.setAttribute('aria-expanded', String(acik));
    mod.panel?.(acik);
    // Düzen değişti: tuval boyutu bir kare sonra oturur
    requestAnimationFrame(() => {
      boyutla();
      cizTek();
    });
  });

  const tamDugme = kok.querySelector<HTMLButtonElement>('[data-sah="tam"]');
  const tamDegisti = () => {
    const tam = document.fullscreenElement === kok || kok.classList.contains('sahne-tam');
    tamDugme?.setAttribute('aria-pressed', String(tam));
    requestAnimationFrame(() => {
      boyutla();
      cizTek();
    });
  };
  tamDugme?.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === kok) await document.exitFullscreen();
      else if (kok.requestFullscreen) await kok.requestFullscreen();
      else kok.classList.toggle('sahne-tam');
    } catch {
      kok.classList.toggle('sahne-tam');
    }
    tamDegisti();
  });
  document.addEventListener('fullscreenchange', tamDegisti);

  // ---- İşaretçi
  const konum = (e: MouseEvent): [number, number] => {
    const r = tuval.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  let tutulan = false;
  tuval.addEventListener('pointerdown', (e) => {
    const [x, y] = konum(e);
    if (mod.basildi?.(x, y, e)) {
      tutulan = true;
      tuval.setPointerCapture(e.pointerId);
      e.preventDefault();
      b.kirli();
    }
  });
  tuval.addEventListener('pointermove', (e) => {
    const [x, y] = konum(e);
    if (tutulan) {
      mod.surukle?.(x, y, e);
      b.kirli();
    } else if (mod.imlec) tuval.style.cursor = mod.imlec(x, y);
  });
  const birak = () => {
    if (!tutulan) return;
    tutulan = false;
    mod.birakildi?.();
    b.kirli();
  };
  tuval.addEventListener('pointerup', birak);
  tuval.addEventListener('pointercancel', birak);
  tuval.addEventListener(
    'wheel',
    (e) => {
      const [x, y] = konum(e);
      if (mod.tekerlek?.(e.deltaY, x, y)) {
        e.preventDefault();
        b.kirli();
      }
    },
    { passive: false },
  );

  // ---- Klavye (tuval ya da kutu odaktayken)
  kok.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [data-panel]')) return;
    if (mod.tus?.(e)) {
      e.preventDefault();
      b.kirli();
      return;
    }
    if (t.tagName === 'BUTTON') return;
    if (e.key === 'ArrowRight') git(Math.min(perdeler.length - 1, zaman.perde + 1));
    else if (e.key === 'ArrowLeft') git(Math.max(0, zaman.perde - 1));
    else if (e.key === ' ') oynatDugme.click();
    else return;
    e.preventDefault();
  });

  // ---- Boyut, palet, temizlik
  const ro = new ResizeObserver(() => {
    if (boyutla()) cizTek();
  });
  ro.observe(tuval);
  const paletDegisti = () => {
    renk = renkOku(kok);
    b.kirli();
  };
  window.addEventListener('uzayli:palet', paletDegisti);
  // El yazısı yazı tipi yüklenince bir kez daha çiz
  document.fonts?.load('18px "Patrick Hand"').then(() => b.kirli()).catch(() => {});

  ayrilirkenYap(() => {
    dongu.durdur();
    ro.disconnect();
    window.removeEventListener('uzayli:palet', paletDegisti);
    document.removeEventListener('fullscreenchange', tamDegisti);
    clearTimeout(cumleZaman);
    mod.yokEt?.();
  });

  // Animasyon kapalıysa ya da kullanıcı sahneyi başka yoldan durdurduysa perdenin sonunu göster
  if (!animAcik()) zaman.sonaGit(0);
  boyutla();
  cumleYazili = '';
  cumleYaz();
  cumleEl.style.opacity = '1';
  cumleEl.textContent = cumleOzel ?? perdeler[zaman.perde].metin;
  cizTek();
  // Sahne görünürken kendiliğinden başlar (donguKur görünürlüğü izler)
  if (animAcik()) dongu.baslat();
  // Test ve denetim kancası: zamanı T'ye koyar, perde değiştiyse bildirir, bir kare çizer.
  function kare(T: number) {
    zaman.T = Math.max(0, Math.min(zaman.toplam, T));
    zaman.tutuk = false;
    const yeni = zaman.perde;
    if (yeni !== son) perdeBildir(yeni, son);
    cizKare(0);
  }
  (kok as unknown as { _sahne: unknown })._sahne = { zaman, mod, git, dongu, kare };
  return { zaman, mod, git, dongu };
}
