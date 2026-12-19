// Animasyon ayarı. Tarayıcının hafızasında (localStorage) saklanır.
// Diğer bileşenler (yıldız alanı, kara delik, simülasyonlar) animasyon durumunu buradan öğrenir.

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

  // Telefon menüsü
  const ac = document.querySelector('.menu-ac');
  const menu = document.querySelector('.menu');
  ac?.addEventListener('click', () => {
    const acik = menu.classList.toggle('acik');
    ac.setAttribute('aria-expanded', String(acik));
  });
}
