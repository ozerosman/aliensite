// FORMÜL PARÇALARI (v0.11). KaTeX formülünün parçalarını renk sözlüğüyle boyar ve kimlik verir;
// sahne o kimlikle formüle bağlanır. Hem derlemede (Formul.astro, Adim.astro) hem tarayıcıda
// (araç panelleri) aynı ayarla çalışır.
//
// Yazım:
//   \parca{kimlik}{renk}{içerik}   → işaretli parça: üstüne gelince sahnede karşılığı parlar.
//                                     renk sözlükten: x y z sonuc secili gradyan rotasyonel aki sinir kisit
//                                     (boş bırakılabilir: \parca{dr}{}{dr})
//   \renk{renk}{içerik}            → sadece boyar.
// Örnek: dV = \parca{jak}{sonuc}{r^2\sin\theta}\,\parca{dr}{x}{dr}\,\parca{dt}{y}{d\theta}\,\parca{dp}{z}{d\varphi}
import katex from 'katex';

export const FORMUL_MAKROLARI: Record<string, string> = {
  '\\parca': '\\htmlData{parca=#1}{\\htmlClass{r-#2}{#3}}',
  '\\renk': '\\htmlClass{r-#1}{#2}',
};

/** KaTeX'in yalnız bu iki HTML komutuna izin verir (başka hiçbir şeye güvenmez). */
const guven = (b: { command?: string }) => b.command === '\\htmlData' || b.command === '\\htmlClass';

export function formulAyari(gosterim = true) {
  // KaTeX makro nesnesini değiştirebiliyor; her çağrıda kopya ver.
  return { displayMode: gosterim, throwOnError: false, strict: false as const, trust: guven, macros: { ...FORMUL_MAKROLARI } };
}

/** TeX → HTML. Parçalar data-parca ve r-<renk> sınıfı taşır. */
export function formulHtml(tex: string, gosterim = true): string {
  return katex.renderToString(tex, formulAyari(gosterim));
}

/** Bir TeX'teki parça kimlikleri, yazıldıkları sırayla (test ve denetim için). */
export function parcaKimlikleri(tex: string): string[] {
  return [...tex.matchAll(/\\parca\{([^}]*)\}/g)].map((m) => m[1]);
}
