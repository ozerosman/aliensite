// Çizim döngüsü: requestAnimationFrame ile her karede `adim(dt, t)` çağırır.
// Kendi kendine durur: sekme gizliyken, bileşen ekranda değilken ya da kullanıcı
// animasyonları kapattıysa (Ayar paneli) çalışmaz. Böylece her simülasyon bunu tek tek yazmaz.
import { animAcik, ayarDegisince } from '../ayarlar.js';

export interface DonguAyar {
  /** Görünürlüğü izlenecek eleman (genelde simülasyonun dış kutusu). */
  eleman: Element;
  /** Her karede çağrılır. dt: geçen süre (s), t: döngünün toplam süresi (s). */
  adim: (dt: number, t: number) => void;
  /** Oynat/durdur değişince çağrılır (düğme yazısını güncellemek için). */
  degisince?: (oynuyor: boolean) => void;
  /** Başlangıçta oynasın mı? Varsayılan: animasyonlar açıksa evet. */
  otomatik?: boolean;
  /** Bir karede en fazla bu kadar saniye ilerle (sekme dönüşünde büyük zıplamayı önler). */
  enBuyukDt?: number;
}

export interface Dongu {
  baslat(): void;
  durdur(): void;
  /** Oynuyorsa durdurur, duruyorsa başlatır. */
  degistir(): void;
  readonly oynuyor: boolean;
  /** Döngünün saydığı toplam süreyi sıfırlar. */
  sifirla(): void;
}

export function donguKur({ eleman, adim, degisince, otomatik = animAcik(), enBuyukDt = 0.05 }: DonguAyar): Dongu {
  let istenen = otomatik; // kullanıcı oynat dedi mi
  let gorunur = false;
  let kareId = 0;
  let onceki = 0;
  let t = 0;

  const calismali = () => istenen && gorunur && !document.hidden;

  function kare(simdi: number) {
    const dt = Math.min(enBuyukDt, (simdi - onceki) / 1000);
    onceki = simdi;
    t += dt;
    adim(dt, t);
    kareId = calismali() ? requestAnimationFrame(kare) : 0;
  }

  function uyandir() {
    if (calismali() && !kareId) {
      onceki = performance.now();
      kareId = requestAnimationFrame(kare);
    } else if (!calismali() && kareId) {
      cancelAnimationFrame(kareId);
      kareId = 0;
    }
  }

  new IntersectionObserver((g) => {
    gorunur = g[0].isIntersecting;
    uyandir();
  }).observe(eleman);
  document.addEventListener('visibilitychange', uyandir);
  // Ayar panelinden animasyon kapatılırsa dur; açılırsa kullanıcının son isteğine dön.
  ayarDegisince(() => {
    if (!animAcik() && istenen) {
      istenen = false;
      degisince?.(false);
    }
    uyandir();
  });

  const dongu: Dongu = {
    baslat() {
      istenen = true;
      degisince?.(true);
      uyandir();
    },
    durdur() {
      istenen = false;
      degisince?.(false);
      uyandir();
    },
    degistir() {
      istenen ? dongu.durdur() : dongu.baslat();
    },
    get oynuyor() {
      return istenen;
    },
    sifirla() {
      t = 0;
    },
  };
  degisince?.(istenen);
  return dongu;
}
