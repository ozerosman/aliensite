// Sayfa geçişi (ClientRouter) için ortak yardımcılar.
//
// Astro'nun paketlenmiş <script> blokları sayfa geçişinde yeniden çalışmaz; yeni sayfanın gövdesi gelir ama
// betik zaten yüklüdür. Bu yüzden her bileşen betiği `sayfada(() => { ... })` içine yazılır: kod ilk açılışta
// ve her sayfa geçişinden sonra (astro:page-load) çalışır. Ses motoru modül durumunda yaşadığı için geçişte kesilmez.
//
// Temizlik: sayfadan çıkarken (astro:before-swap) eski sayfanın animasyon döngüleri durdurulur ve WebGL
// bağlamları bırakılır; böylece araçları açıp kapatınca döngü ve sahne sayısı büyümez.

const bekleyenler = new Set<number>();
const ayrilirken: (() => void)[] = [];
let sarildi = false;

function dongulerSar() {
  if (sarildi || typeof window === 'undefined') return;
  sarildi = true;
  const raf = window.requestAnimationFrame.bind(window);
  const iptal = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    const id = raf((t) => {
      bekleyenler.delete(id);
      cb(t);
    });
    bekleyenler.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id: number) => {
    bekleyenler.delete(id);
    iptal(id);
  };
}
dongulerSar();

/** Şu an bekleyen animasyon döngüsü sayısı (testler ve hata ayıklama için). */
export const bekleyenDonguSayisi = () => bekleyenler.size;

/** Sayfadan çıkarken çalışacak temizlik. */
export function ayrilirkenYap(fn: () => void) {
  ayrilirken.push(fn);
}

function temizle() {
  for (const fn of ayrilirken.splice(0)) {
    try {
      fn();
    } catch (e) {
      console.error(e);
    }
  }
  const iptal = window.cancelAnimationFrame.bind(window);
  for (const id of [...bekleyenler]) iptal(id);
  bekleyenler.clear();
  // WebGL bağlamları: tarayıcının bağlam sınırına takılmamak için eski sayfanın tuvallerini bırak
  document.querySelectorAll('canvas').forEach((c) => {
    try {
      const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      /* 2B bağlamı olan tuvalde getContext('webgl') null döner; sorun yok */
    }
  });
}
if (typeof document !== 'undefined') document.addEventListener('astro:before-swap', temizle);

/** fn'i ilk açılışta ve her sayfa geçişinden sonra çalıştırır. */
export function sayfada(fn: () => void) {
  document.addEventListener('astro:page-load', fn);
}
