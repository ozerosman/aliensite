// "İLK ADIM" (v0.12): her aracın üstünde, ilk kez açana yol gösteren kısa numaralı yol. Adımlar aracın
// MDX başlığından gelir (src/content/araclar/<id>.mdx → ilkAdim:); kod hiçbir aracın adımını bilmez.
//
// Bir adım:
//   metin : tek eylem ("v okunu sürükle")
//   bak   : neye bakılacak (isteğe bağlı)
//   vurgu : aracın içinde parlatılacak öğelerin CSS seçicisi (isteğe bağlı)
//   yap   : adıma girilince aracın kendi kendine yaptığı iş (isteğe bağlı)
//           ornek: örnek seçicide bu değeri seç · tikla: seçici ya da seçici listesi tıklanır ·
//           ac: aynı, ama yalnız düğme kapalıysa (aria-pressed="false") tıklanır (aç/kapa düğmeleri için) ·
//           yaz: [{ sec, deger }] girdi ya da seçiciye değer yazılır (input + change olayı gider)
//
// Kapatan bir daha kendiliğinden görmez (localStorage, anahtar uzayli-ilk-adim-<id>); "?" düğmesi yeniden açar.
// Kendiliğinden açılış: aynı araç sayfada birden fazlaysa yalnız ilkinde; adreste araç girdisi varsa hiç.
// Kendiliğinden açılınca aracın durumuna dokunulmaz: "Başla"ya basılınca ilk adımın işi yapılır.

export interface IlkAdimYap {
  ornek?: string;
  tikla?: string | string[];
  /** Seçici ya da liste: düğme kapalıysa (aria-pressed="false") tıklanıp açılır; zaten açıksa dokunulmaz. */
  ac?: string | string[];
  yaz?: { sec: string; deger: string }[];
}
export interface IlkAdim {
  metin: string;
  bak?: string;
  vurgu?: string;
  yap?: IlkAdimYap;
}

const ANAHTAR = (id: string) => `uzayli-ilk-adim-${id}`;
const oku = (id: string) => {
  try {
    return localStorage.getItem(ANAHTAR(id));
  } catch {
    return null;
  }
};
const yaz = (id: string, d: string | null) => {
  try {
    if (d === null) localStorage.removeItem(ANAHTAR(id));
    else localStorage.setItem(ANAHTAR(id), d);
  } catch {
    /* depolama yoksa hatırlanmaz */
  }
};

/** Bir adımın işini aracın üzerinde yapar. Tarayıcı olaylarıyla çalışır: araç kendi dinleyicisiyle tepki verir. */
export function adimiUygula(arac: HTMLElement, yap: IlkAdimYap | undefined) {
  if (!yap) return;
  if (yap.ornek !== undefined) {
    const sec = arac.querySelector<HTMLSelectElement>('select[data-ornek]');
    if (sec) {
      sec.value = yap.ornek;
      sec.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  for (const s of [yap.tikla ?? []].flat()) arac.querySelector<HTMLElement>(s)?.click();
  for (const s of [yap.ac ?? []].flat()) {
    const d = arac.querySelector<HTMLElement>(s);
    // <details> ya da onun <summary>'si verilmişse açık olana dokunulmaz
    const ayrinti = d?.matches('details') ? (d as HTMLDetailsElement) : d?.closest('details');
    if (d && ayrinti && d.matches('details, summary')) {
      if (!ayrinti.open) ayrinti.open = true;
    } else if (d && d.getAttribute('aria-pressed') !== 'true') d.click();
  }
  for (const { sec, deger } of yap.yaz ?? []) {
    const el = arac.querySelector<HTMLInputElement | HTMLSelectElement>(sec);
    if (!el) continue;
    el.value = deger;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

export function kur(arac: HTMLElement) {
  const id = arac.dataset.arac!;
  const kutuAday = arac.querySelector<HTMLElement>('[data-ia-kutu]');
  const dugmeAday = arac.querySelector<HTMLButtonElement>('[data-ia-ac]');
  if (!kutuAday || !dugmeAday) return;
  const kutu: HTMLElement = kutuAday;
  const dugme: HTMLButtonElement = dugmeAday;
  const adimlar = JSON.parse(kutu.dataset.adimlar ?? '[]') as IlkAdim[];
  if (!adimlar.length) return;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => kutu.querySelector<T>(s)!;
  const sayac = $('[data-ia-sayac]');
  const metin = $('[data-ia-metin]');
  const bak = $('[data-ia-bak]');
  const geri = $<HTMLButtonElement>('[data-ia="geri"]');
  const ileri = $<HTMLButtonElement>('[data-ia="ileri"]');
  const basla = $<HTMLButtonElement>('[data-ia="basla"]');
  const kapat = $<HTMLButtonElement>('[data-ia="kapat"]');
  const giris = $('[data-ia-giris]');
  const govde = $('[data-ia-govde]');
  const cubuk = $('[data-ia-cubuk]');
  cubuk.innerHTML = adimlar.map((_, i) => `<span data-nokta="${i}"></span>`).join('');
  let n = 0;
  let vurgulu: HTMLElement[] = [];

  function vurguTemizle() {
    vurgulu.forEach((e) => e.classList.remove('ia-vurgu'));
    vurgulu = [];
  }
  function goster(i: number, uygula: boolean) {
    n = Math.max(0, Math.min(adimlar.length - 1, i));
    const a = adimlar[n];
    giris.hidden = true;
    govde.hidden = false;
    sayac.textContent = `İLK ADIM · ${n + 1} / ${adimlar.length}`;
    metin.textContent = a.metin;
    bak.textContent = a.bak ?? '';
    bak.hidden = !a.bak;
    geri.disabled = n === 0;
    ileri.textContent = n === adimlar.length - 1 ? 'Bitir ✓' : 'İleri →';
    cubuk.querySelectorAll<HTMLElement>('[data-nokta]').forEach((d, k) => d.classList.toggle('simdiki', k === n));
    if (uygula) adimiUygula(arac, a.yap);
    vurguTemizle();
    if (a.vurgu) {
      vurgulu = [...arac.querySelectorAll<HTMLElement>(a.vurgu)].filter((e) => !e.closest('[hidden]'));
      vurgulu.forEach((e) => e.classList.add('ia-vurgu'));
    }
  }
  function ac(basaDon: boolean) {
    kutu.hidden = false;
    dugme.setAttribute('aria-expanded', 'true');
    if (basaDon) goster(0, true);
  }
  function kapa(hatirla: boolean) {
    kutu.hidden = true;
    vurguTemizle();
    dugme.setAttribute('aria-expanded', 'false');
    if (hatirla) yaz(id, 'kapali');
  }

  basla.addEventListener('click', () => goster(0, true));
  geri.addEventListener('click', () => goster(n - 1, true));
  ileri.addEventListener('click', () => (n === adimlar.length - 1 ? kapa(true) : goster(n + 1, true)));
  kapat.addEventListener('click', () => kapa(true));
  dugme.addEventListener('click', () => (kutu.hidden ? ac(true) : kapa(false)));
  kutu.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && !govde.hidden) ileri.click();
    else if (e.key === 'ArrowLeft' && !govde.hidden && !geri.disabled) geri.click();
  });

  // Kendiliğinden açılış: ilk ziyaret, sayfadaki ilk örnek, adreste araç girdisi yok
  const ilkOrnek = document.querySelector(`[data-arac="${id}"]`) === arac;
  const adresDolu = arac.hasAttribute('data-tek') && location.search.length > 1;
  if (oku(id) !== 'kapali' && ilkOrnek && !adresDolu) {
    kutu.hidden = false;
    dugme.setAttribute('aria-expanded', 'true');
    giris.hidden = false;
    govde.hidden = true;
  }
}
