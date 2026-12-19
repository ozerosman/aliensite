// ORTAK TERİM SÖZLÜĞÜ (v0.12). Araç panellerinde açıklamasız kalan terimlerin üstüne gelince (ya da
// klavyeyle odaklanınca) tek cümlelik açıklama çıkar. Yeni terim eklemek için TERIMLER listesine bir
// satır yazman yeterli; panelde o kelime geçiyorsa kendiliğinden işaretlenir. Hiçbir aracın koduna
// dokunulmaz.
//
// kok  : eşleşecek kelime başları (Türkçe küçük harfle). "özdeğer" → özdeğer, özdeğerler, özdeğerin…
// tam  : true ise yalnız o kelimenin kendisi eşleşir ("iz" → iz; izle, izin değil).
// acikla: tek cümle, sade dil.

export interface Terim {
  kok: string[];
  tam?: boolean;
  acikla: string;
}

export const TERIMLER: Terim[] = [
  // --- Lineer cebir
  { kok: ['determinant'], acikla: 'Matrisin alanı (3×3\'te hacmi) kaç katına çevirdiğini söyleyen sayı; eksiyse yön ters dönüyor, sıfırsa her şey bir doğruya çöküyor.' },
  { kok: ['iz'], tam: true, acikla: 'İz: köşegendeki sayıların toplamı; özdeğerlerin toplamına eşittir.' },
  { kok: ['rank'], tam: true, acikla: 'Rank: matrisin görüntüsünde kaç bağımsız yön kaldığı (2×2\'de 2 ise düzlem dolu, 1 ise doğruya çöküyor).' },
  { kok: ['özdeğer'], acikla: 'Özdeğer: matrisin bir doğruyu yerinden oynatmadan kaç kat uzattığını (λ) söyleyen sayı.' },
  { kok: ['özvektör'], acikla: 'Özvektör: matrisin döndürmeden yalnız uzatıp kısalttığı yön; Av = λv.' },
  { kok: ['çekirdek'], acikla: 'Çekirdek: matrisin sıfıra gönderdiği vektörler; det = 0 ise vardır.' },
  { kok: ['eliminasyon'], acikla: 'Eliminasyon: satırları birbirinden çıkara çıkara denklem sistemini basit hâle getirme yöntemi.' },
  { kok: ['pivot'], acikla: 'Pivot: eliminasyonda o sütunda sıfırlamaya başlanan, 1\'e çevrilen satırın baş elemanı.' },
  { kok: ['bileşke'], acikla: 'Bileşke: iki dönüşümün art arda uygulanması; matris çarpımına denk gelir.' },
  // --- Vektör analizi
  { kok: ['diverjans'], acikla: 'Diverjans: bir noktadan dışarı yayılan akışın yoğunluğu; pozitifse orada kaynak, negatifse çukur var.' },
  { kok: ['dolaşım'], acikla: 'Dolaşım: alanın kapalı bir yol boyunca ne kadar döndürdüğü; yol boyunca alan çarpı yol elemanının toplamı.' },
  { kok: ['rotasyonel'], acikla: 'Rotasyonel (curl): alanın bir noktada ne kadar döndürdüğü; oraya konan küçük bir çarkın dönüş hızı.' },
  { kok: ['gradyan'], acikla: 'Gradyan: bir fonksiyonun en hızlı arttığı yönü ve o yöndeki artış hızını gösteren vektör.' },
  { kok: ['akı'], tam: true, acikla: 'Akı: alanın bir yüzeyden ne kadar geçtiği; yüzeye dik bileşenin yüzey boyunca toplamı.' },
  { kok: ['laplasiyen'], acikla: 'Laplasiyen: bir fonksiyonun o noktada çevresindeki ortalamadan ne kadar saptığı (gradyanın diverjansı).' },
  // --- İntegral
  { kok: ['jakobiyen'], acikla: 'Jakobiyen: koordinat değiştirirken küçük bir alanın (hacmin) kaç kat büyüdüğünü söyleyen çarpan.' },
  { kok: ['hacim elemanı'], acikla: 'Hacim elemanı: koordinat ağındaki küçücük bir hücrenin hacmi; integral bunları toplar.' },
  { kok: ['riemann'], acikla: 'Riemann toplamı: alanı ince dikdörtgenlere bölüp alanlarını toplamak; bölüntü inceldikçe integrale yaklaşır.' },
  { kok: ['eylemsizlik'], acikla: 'Eylemsizlik momenti: bir cismin dönmeye karşı direnci; kütle eksenden uzaklaştıkça artar.' },
  { kok: ['kütle merkezi'], acikla: 'Kütle merkezi: cismin kütlesinin ağırlıklı ortalama konumu; cisim oradan tek noktaymış gibi davranır.' },
  // --- Seriler ve Fourier
  { kok: ['kısmi toplam'], acikla: 'Kısmi toplam: serinin ilk n teriminin toplamı; seri bu sayıların sınırıdır.' },
  { kok: ['yakınsama yarıçapı'], acikla: 'Yakınsama yarıçapı: kuvvet serisinin merkezden bu uzaklığa kadar toplanabildiği, ötesinde dağıldığı sınır.' },
  { kok: ['harmonik'], acikla: 'Harmonik: temel frekansın tam katı frekansta bir sinüs; Fourier serisi bunların toplamıdır.' },
  { kok: ['spektrum'], acikla: 'Spektrum: işaretin hangi frekanstan ne kadar içerdiğini gösteren çubuklar.' },
  { kok: ['gibbs'], acikla: 'Gibbs olayı: süreksizlik yanında kısmi toplamın hep aşan bir tümsek yapması; terim sayısı artınca daralır ama yüksekliği değişmez.' },
  // --- Karmaşık sayılar
  { kok: ['modül'], acikla: 'Modül: karmaşık sayının orijine uzaklığı, |z|.' },
  { kok: ['argüman'], acikla: 'Argüman: karmaşık sayının gerçek eksenle yaptığı açı.' },
  { kok: ['kutupsal'], acikla: 'Kutupsal gösterim: sayıyı (x, y) yerine uzaklık ve açıyla yazmak: z = r e^{iθ}.' },
  // --- Lagrange ve türev
  { kok: ['lagrange'], acikla: 'Lagrange çarpanı: kısıt altında en büyük ya da en küçük değeri bulurken gradyanları eşitleyen λ sayısı.' },
  { kok: ['kısıt'], acikla: 'Kısıt: aramayı üstünde yapmak zorunda olduğun eğri ya da yüzey (ör. g(x, y) = 0).' },
  { kok: ['teğet'], acikla: 'Teğet: eğriye o noktada değen, aynı yöne giden doğru; eğimi türevdir.' },
  { kok: ['kontur'], acikla: 'Kontur: fonksiyonun aynı değeri aldığı noktaları birleştiren eğri (harita üzerindeki eş yükselti çizgisi gibi).' },
];

// ------------------------------------------------------------------------------- Eşleştirme

const kucukTr = (s: string) => s.toLocaleLowerCase('tr');
const kac = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Kayit {
  id: string;
  terim: Terim;
}
const kokHaritasi = new Map<string, Kayit>();
TERIMLER.forEach((t, i) => t.kok.forEach((k) => kokHaritasi.set(kucukTr(k), { id: `t${i}`, terim: t })));

const sirali = [...kokHaritasi.keys()].sort((a, b) => b.length - a.length);
// Kelimenin başında eşleş (önünde harf olmasın); "tam" terimlerde sonunda da harf olmasın.
const DESEN = new RegExp(
  '(?<![\\p{L}\\p{N}_])(' +
    sirali.map((k) => kac(k) + (kokHaritasi.get(k)!.terim.tam ? '(?![\\p{L}\\p{N}_])' : '')).join('|') +
    ')',
  'gu',
);

/** Metin içinde bulunan terimler: [başlangıç, uzunluk, kayıt]. Saf fonksiyon (test edilir). */
export function terimBul(metin: string): { bas: number; uzun: number; id: string; acikla: string; metin: string }[] {
  const k = kucukTr(metin);
  if (k.length !== metin.length) return [];
  const sonuc: { bas: number; uzun: number; id: string; acikla: string; metin: string }[] = [];
  DESEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = DESEN.exec(k))) {
    const kayit = kokHaritasi.get(m[1])!;
    // Kelimenin kalanını (ek) da işarete kat: "özdeğerler" tamamı altı çizili olsun.
    let son = m.index + m[1].length;
    if (!kayit.terim.tam) while (son < k.length && /[\p{L}]/u.test(k[son])) son++;
    sonuc.push({ bas: m.index, uzun: son - m.index, id: kayit.id, acikla: kayit.terim.acikla, metin: metin.slice(m.index, son) });
    DESEN.lastIndex = son;
  }
  return sonuc;
}

// ------------------------------------------------------------------------------- DOM

const ATLA = 'script, style, canvas, svg, input, select, textarea, button, option, summary, a, .katex, .terim, .hud-kutular, .ia, .arac-bas, [data-terimsiz]';

/** Aracın içindeki düz metinde her terimin ilk geçtiği yeri işaretler (zaten işaretliyse dokunmaz). */
export function terimlendir(kok: HTMLElement) {
  const var_ = new Set([...kok.querySelectorAll<HTMLElement>('.terim')].map((e) => e.dataset.t!));
  const yuru = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const ata = n.parentElement;
      if (!ata || !n.nodeValue || n.nodeValue.trim().length < 2) return NodeFilter.FILTER_REJECT;
      return ata.closest(ATLA) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  const dugumler: Text[] = [];
  while (yuru.nextNode()) dugumler.push(yuru.currentNode as Text);
  for (const d of dugumler) {
    const bul = terimBul(d.nodeValue!).filter((b) => !var_.has(b.id));
    if (!bul.length) continue;
    // Aynı düğümde aynı terim iki kez geçerse ilkini al
    const secilen: typeof bul = [];
    for (const b of bul) if (!secilen.some((s) => s.id === b.id) && !var_.has(b.id)) secilen.push(b);
    const parca = document.createDocumentFragment();
    let imlec = 0;
    const metin = d.nodeValue!;
    for (const b of secilen) {
      if (b.bas > imlec) parca.append(metin.slice(imlec, b.bas));
      const s = document.createElement('span');
      s.className = 'terim';
      s.tabIndex = 0;
      s.dataset.t = b.id;
      s.dataset.aciklama = b.acikla;
      s.textContent = b.metin;
      parca.append(s);
      var_.add(b.id);
      imlec = b.bas + b.uzun;
    }
    if (imlec < metin.length) parca.append(metin.slice(imlec));
    d.replaceWith(parca);
  }
}

let ipucu: HTMLElement | null = null;
function ipucuGoster(el: HTMLElement) {
  if (!ipucu) {
    ipucu = document.createElement('div');
    ipucu.className = 'terim-ipucu';
    ipucu.setAttribute('role', 'tooltip');
    ipucu.hidden = true;
    document.body.append(ipucu);
  }
  ipucu.textContent = el.dataset.aciklama ?? '';
  ipucu.hidden = false;
  const r = el.getBoundingClientRect();
  const w = Math.min(320, window.innerWidth - 16);
  ipucu.style.maxWidth = w + 'px';
  const h = ipucu.offsetHeight;
  const sol = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
  const ust = r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8;
  ipucu.style.left = sol + 'px';
  ipucu.style.top = ust + 'px';
}
function ipucuGizle() {
  if (ipucu) ipucu.hidden = true;
}

let olayKuruldu = false;
function olaylariKur() {
  if (olayKuruldu) return;
  olayKuruldu = true;
  const bul = (e: Event) => ((e.target as Element | null)?.closest?.('.terim') as HTMLElement | null) ?? null;
  document.addEventListener('pointerover', (e) => {
    const t = bul(e);
    if (t) ipucuGoster(t);
  });
  document.addEventListener('pointerout', (e) => {
    if (bul(e)) ipucuGizle();
  });
  document.addEventListener('focusin', (e) => {
    const t = bul(e);
    if (t) ipucuGoster(t);
  });
  document.addEventListener('focusout', (e) => {
    if (bul(e)) ipucuGizle();
  });
  window.addEventListener('scroll', ipucuGizle, { passive: true });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && ipucuGizle());
}

/** Aracın paneli yeniden yazıldıkça (innerHTML) terimleri yeniden işaretler. */
export function terimIzle(kok: HTMLElement) {
  olaylariKur();
  let bekliyor = false;
  const calistir = () => {
    bekliyor = false;
    gozlem.disconnect();
    try {
      terimlendir(kok);
    } finally {
      gozlem.observe(kok, { childList: true, subtree: true, characterData: true });
    }
  };
  const gozlem = new MutationObserver((kayitlar) => {
    if (bekliyor) return;
    // Yalnız terim işaretlemesinden doğan değişikliklerle döngüye girme
    if (kayitlar.every((k) => [...k.addedNodes].every((n) => n.nodeType === 1 && (n as HTMLElement).classList?.contains('terim')))) return;
    bekliyor = true;
    setTimeout(calistir, 120);
  });
  terimlendir(kok);
  gozlem.observe(kok, { childList: true, subtree: true, characterData: true });
}
