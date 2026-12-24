// Animasyon ayarı. Tarayıcının hafızasında (localStorage) saklanır.
// Diğer bileşenler (yıldız alanı, kara delik, simülasyonlar) animasyon durumunu buradan öğrenir.

import { sesAcik, sesDuzey, sesAyarla, sesDuzeyAyarla, sesIlkDokunus, sesVar, sesHavaAyarla, sesHavaSecimi, sesCaliyor, sesSayfaGirdi } from './ses';

const kok = document.documentElement;

/** Animasyonlar açık mı? */
export function animAcik() {
  return kok.dataset.anim !== 'kapali';
}

/** Ayar değişince haber almak için: ayarDegisince(() => { ... }) */
export function ayarDegisince(fn) {
  window.addEventListener('uzayli:ayar', fn);
}

function kaydet(anahtar, deger) {
  try {
    localStorage.setItem(anahtar, deger);
  } catch {
    /* gizli sekmede hafıza kapalı olabilir; sorun değil */
  }
}

export function animAyarla(durum) {
  kok.dataset.anim = durum;
  kaydet('uzayli-anim', durum);
  window.dispatchEvent(new CustomEvent('uzayli:ayar'));
}

/**
 * Renk havasını değiştirir (sadece dünyanın izin verdiği paletler). CSS renkleri anında değişir;
 * 'uzayli:palet' olayıyla anlatılar sahnelerini o adımda yeniden kurar. Sayfada çalışmaya başlamış
 * bir 3B araç varsa (data-renk-yenile) sayfa aynı adresle yeniden yüklenir: araç sayfalarında
 * girdi adreste durduğu için kaybolmaz.
 */
export function paletAyarla(id) {
  const izin = (kok.dataset.paletler || '').split(' ');
  if (!izin.includes(id) || kok.dataset.palet === id) return;
  kok.dataset.palet = id;
  kaydet('uzayli-palet-' + kok.dataset.dunya, id);
  if (document.querySelector('[data-renk-yenile]')) return location.reload();
  window.dispatchEvent(new CustomEvent('uzayli:palet', { detail: id }));
}

/** Ayar panelindeki düğmeleri bağlar. */
export function ayarPaneliKur() {
  const guncelle = () => {
    document.querySelectorAll('[data-anim-sec]').forEach((d) => {
      d.setAttribute('aria-pressed', String(d.dataset.animSec === (kok.dataset.anim || 'acik')));
    });
  };
  document.querySelectorAll('[data-anim-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      animAyarla(d.dataset.animSec);
      guncelle();
    }),
  );
  guncelle();

  const paletGuncelle = () =>
    document.querySelectorAll('[data-palet-sec]').forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.paletSec === kok.dataset.palet)));
  document.querySelectorAll('[data-palet-sec]').forEach((d) =>
    d.addEventListener('click', () => {
      paletAyarla(d.dataset.paletSec);
      paletGuncelle();
    }),
  );
  paletGuncelle();

  // Ses (v0.12): kodla üretilen ambiyans; varsayılan kapalı
  const sesKutu = document.querySelector('[data-ses-ayar]');
  if (sesKutu) {
    if (!sesVar()) sesKutu.hidden = true;
    const duzey = sesKutu.querySelector('[data-ses-duzey]');
    const sesGuncelle = () => {
      sesKutu.querySelectorAll('[data-ses-sec]').forEach((d) => d.setAttribute('aria-pressed', String((d.dataset.sesSec === 'acik') === sesAcik())));
      duzey.disabled = !sesAcik();
    };
    duzey.value = String(sesDuzey());
    sesKutu.querySelectorAll('[data-ses-sec]').forEach((d) =>
      d.addEventListener('click', async () => {
        await sesAyarla(d.dataset.sesSec === 'acik');
        sesGuncelle();
        ipucuGuncelle();
      }),
    );
    duzey.addEventListener('input', () => sesDuzeyAyarla(Number(duzey.value)));
    // Hava seçici: 'Karışık' ya da tek bir hava; seçim bu dünyanın listesinde yoksa Karışık'a döner
    const hava = sesKutu.querySelector('[data-ses-hava]');
    const ipucu = sesKutu.querySelector('[data-ses-ipucu]');
    const secim = sesHavaSecimi();
    hava.value = [...hava.options].some((o) => o.value === secim) ? secim : 'karisik';
    hava.addEventListener('change', () => sesHavaAyarla(hava.value));
    const ipucuGuncelle = () => {
      ipucu.hidden = !(sesAcik() && !sesCaliyor());
    };
    // Panel her sayfa girişinde yeniden kurulur: eski sayfanın dinleyicisini bırak
    if (window.__sesIpucu) window.removeEventListener('uzayli:ses-durum', window.__sesIpucu);
    window.__sesIpucu = ipucuGuncelle;
    window.addEventListener('uzayli:ses-durum', ipucuGuncelle);
    sesGuncelle();
    ipucuGuncelle();
    sesSayfaGirdi();
  }

  // Üst menüdeki açılır kutular (Diğer, Ayar): dışarı tıklayınca, Esc'te ya da öbürü açılınca kapanır. Dinleyici bir kez kurulur.
  if (!window.__ustAcilir) {
    window.__ustAcilir = true;
    const kapat = (haric) =>
      document.querySelectorAll('details[data-ust-acilir][open]').forEach((d) => {
        if (d !== haric) d.open = false;
      });
    document.addEventListener('click', (e) => kapat(e.target instanceof Element ? e.target.closest('details[data-ust-acilir]') : null));
    document.addEventListener('keydown', (e) => e.key === 'Escape' && kapat(null));
  }

  // Telefon menüsü
  const ac = document.querySelector('.menu-ac');
  const menu = document.querySelector('.menu');
  ac?.addEventListener('click', () => {
    const acik = menu.classList.toggle('acik');
    ac.setAttribute('aria-expanded', String(acik));
  });
}
