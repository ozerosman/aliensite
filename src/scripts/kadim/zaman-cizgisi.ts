// ZAMAN ÇİZGİSİ ARACI (v0.18, Kadim Dünya). Bileşen: src/components/kadim/ZamanCizgisi.astro; hesap: ./zaman.ts (testli).
// Bugünden geriye tek yatay çizgi; doğrusal ve logaritmik ölçek; bir noktaya tıklayınca tarihi, tek cümlesi, etiketi,
// kaynağı ve ¹⁴C okuması (kendi fikrim: tarihin dayandığı fizik) görünür. Veri sayfanın MDX'inden gelir, koda gömülü değil.
import { ayrilirkenYap } from '../sayfa';
import {
  konum,
  centikler,
  satirlariAta,
  yilOnce,
  ortaMO,
  aralikYazi,
  yilOnceYazi,
  c14Oku,
  sayi,
  LOG_Y0,
  YARI_OMUR,
  type ZamanNokta,
  type Olcek,
} from './zaman';

interface Veri {
  noktalar: ZamanNokta[];
  araliklar: { ad: string; a: string; b: string }[];
  enFazla: number;
  etiketler: { id: string; ad: string; kisa: string; renk: string }[];
}

const ETIKET_HARF = 6.8; // etiket yazısında bir karakterin yaklaşık genişliği (px, 11,5 px mono)
const SATIR_YUK = 27;

const el = <K extends keyof HTMLElementTagNameMap>(ad: K, sinif?: string, metin?: string) => {
  const e = document.createElement(ad);
  if (sinif) e.className = sinif;
  if (metin !== undefined) e.textContent = metin;
  return e;
};

export function zamanCizgisiKur(kok: HTMLElement) {
  const veriEl = kok.querySelector<HTMLScriptElement>('script[data-zc-veri]');
  const sahneEl = kok.querySelector<HTMLElement>('[data-zc-sahne]');
  const okuEl = kok.querySelector<HTMLElement>('[data-zc-oku]');
  const olcekAciklama = kok.querySelector<HTMLElement>('[data-zc-olcek-aciklama]');
  if (!veriEl || !sahneEl || !okuEl) return;
  // Kapanışların içinde de null olmadığı bilinsin diye ayrı sabitler (tür denetimi).
  const sahne: HTMLElement = sahneEl;
  const oku: HTMLElement = okuEl;
  const veri: Veri = JSON.parse(veriEl.textContent || '{}');
  const etiketBul = (id: string) => veri.etiketler.find((e) => e.id === id);
  const bul = (id: string) => veri.noktalar.find((n) => n.id === id);

  let olcek: Olcek = 'dogrusal';
  let secili = '';

  // Katman iskeleti (bir kez kurulur; konumlar her yerleşimde güncellenir)
  const eksen = el('div', 'zc-eksen');
  sahne.append(eksen);
  const ogeler = veri.noktalar.map((n) => {
    const renk = n.sabit ? 'var(--soluk)' : (etiketBul(n.etiket)?.renk ?? 'var(--vurgu)');
    const cubuk = el('div', 'zc-cubuk');
    const cizgi = el('span', 'zc-cizgi');
    const isaret = el('span', 'zc-isaret');
    const etiket = el('button', 'zc-etiket', n.kisa);
    etiket.type = 'button';
    etiket.dataset.id = n.id;
    etiket.setAttribute('aria-pressed', 'false');
    if (n.sabit) etiket.classList.add('sabit');
    for (const e of [cubuk, cizgi, isaret, etiket]) e.style.setProperty('--e', renk);
    // Çubuk ve işaret de tıklanır (fare); klavye ve ekran okuyucu için etiket düğmesi yeter
    isaret.setAttribute('aria-hidden', 'true');
    isaret.addEventListener('click', () => sec(n.id, false));
    cubuk.addEventListener('click', () => sec(n.id, false));
    sahne.append(cubuk, cizgi, isaret, etiket);
    return { n, cubuk, cizgi, isaret, etiket };
  });
  const centikEls: HTMLElement[] = [];
  const aralikEls = veri.araliklar.map((a) => {
    const kutu = el('div', 'zc-aralik');
    const yazi = el('span', 'zc-aralik-yazi');
    kutu.append(yazi);
    sahne.append(kutu);
    return { a, kutu, yazi };
  });

  const x = (mo: number, W: number) => konum(yilOnce(mo), olcek, veri.enFazla) * W;

  function yerlestir() {
    const W = sahne.clientWidth;
    if (W < 50) return;
    const kenar = 6; // işaretlerin kenara yapışmaması için
    const IW = W - 2 * kenar;
    const px = (mo: number) => kenar + x(mo, IW);

    // Etiket satırları
    const kutular = ogeler.map((o) => ({ x: px(ortaMO(o.n)), gen: o.n.kisa.length * ETIKET_HARF + 22 }));
    const satir = satirlariAta(kutular, W, 6);
    const satirSayisi = Math.max(...satir) + 1;
    const eksenY = 14 + satirSayisi * SATIR_YUK + 14;
    sahne.style.height = `${eksenY + 96}px`;
    eksen.style.top = `${eksenY}px`;

    ogeler.forEach((o, i) => {
      const bas = px(o.n.bas);
      const bit = px(o.n.bit ?? o.n.bas);
      const orta = kutular[i].x;
      o.cubuk.style.left = `${Math.min(bas, bit)}px`;
      o.cubuk.style.width = `${Math.max(Math.abs(bit - bas), 0)}px`;
      o.cubuk.style.top = `${eksenY - 4}px`;
      o.cubuk.hidden = o.n.bit === undefined;
      o.isaret.style.left = `${orta}px`;
      o.isaret.style.top = `${eksenY}px`;
      // Etiket: satır ne kadar yukarıdaysa o kadar yüksek; kutu içinde kalacak şekilde kaydırılır
      const gen = kutular[i].gen;
      const sol = Math.min(Math.max(0, orta - gen / 2), Math.max(0, W - gen));
      const ust = 14 + (satirSayisi - 1 - satir[i]) * SATIR_YUK;
      o.etiket.style.left = `${sol}px`;
      o.etiket.style.top = `${ust}px`;
      o.etiket.style.width = `${gen}px`;
      o.cizgi.style.left = `${orta}px`;
      o.cizgi.style.top = `${ust + 22}px`;
      o.cizgi.style.height = `${Math.max(0, eksenY - ust - 22)}px`;
    });

    // Çentikler
    for (const c of centikEls) c.remove();
    centikEls.length = 0;
    for (const y of centikler(olcek, veri.enFazla)) {
      const xc = kenar + konum(y, olcek, veri.enFazla) * IW;
      const c = el('span', 'zc-centik');
      c.style.left = `${xc}px`;
      c.style.top = `${eksenY}px`;
      const yazi = el('span', 'zc-centik-yazi', y === 0 ? 'bugün' : y >= 1000 ? `${sayi(y / 1000)} bin` : `${sayi(y)}`);
      c.append(yazi);
      sahne.append(c);
      centikEls.push(c);
    }

    // Boşluk ayraçları (iki nokta arası kaç yıl)
    aralikEls.forEach(({ a, kutu, yazi }, i) => {
      const na = bul(a.a);
      const nb = bul(a.b);
      if (!na || !nb) return;
      const xa = px(ortaMO(na));
      const xb = px(ortaMO(nb));
      kutu.style.left = `${Math.min(xa, xb)}px`;
      kutu.style.width = `${Math.abs(xb - xa)}px`;
      // Yazı ayraçtan geniş olabilir: ortalayıp kutunun içinde kalacak şekilde kaydır
      const yil0 = Math.abs(ortaMO(na) - ortaMO(nb));
      const yaziGen = `${a.ad}: ${sayi(Math.round(yil0 / 10) * 10)} yıl`.length * 6.6;
      const orta = (Math.min(xa, xb) + Math.max(xa, xb)) / 2;
      const solUc = Math.min(Math.max(orta - yaziGen / 2, 0), Math.max(0, W - yaziGen));
      kutu.dataset.kayma = String(Math.round(solUc + yaziGen / 2 - orta));
      kutu.style.top = `${eksenY + 40 + (i % 2) * 24}px`;
      const yil = Math.abs(ortaMO(na) - ortaMO(nb));
      yazi.textContent = `${a.ad}: ${sayi(Math.round(yil / 10) * 10)} yıl`;
      yazi.style.left = `calc(50% + ${kutu.dataset.kayma ?? 0}px)`;
    });
    if (olcekAciklama) {
      olcekAciklama.textContent =
        olcek === 'dogrusal'
          ? 'Doğrusal ölçek: aynı uzunluk her yerde aynı yıl sayısı. Eski dönemler çizgiyi kaplıyor, yakın tarih sağ uca sıkışıyor.'
          : `Logaritmik ölçek: bugüne yakın yıllar açılıyor, uzak yıllar sıkışıyor (bugünden ${LOG_Y0} yıl öteleyerek). Aralık çubukları daha az yer kaplıyor, sıra aynı.`;
    }
  }

  function okuYaz(n: ZamanNokta) {
    oku.replaceChildren();
    const e = etiketBul(n.etiket);
    const bas = el('div', 'zc-oku-bas');
    if (!n.sabit && e) {
      const r = el('span', 'zc-rozet', e.kisa);
      r.style.setProperty('--e', e.renk);
      r.title = e.ad;
      bas.append(r);
    }
    bas.append(el('strong', undefined, n.ad));
    const yo = yilOnce(ortaMO(n));
    bas.append(el('span', 'zc-tarih', `${aralikYazi(n.bas, n.bit)} · ${yilOnceYazi(yo)}`));
    oku.append(bas);
    if (n.cumle) oku.append(el('p', 'zc-cumle', n.cumle));

    const c = c14Oku(n);
    if (c && !n.sabit) {
      const p = el('p', 'zc-c14');
      const yuzde = (v: number) => `%${(v * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;
      const yas = `${sayi(Math.round(c.takvimYasi / 50) * 50)}`;
      if (n.c14 && c.olculen !== undefined && c.atmosferFazlasi !== undefined) {
        p.append(
          el('b', undefined, '¹⁴C okuması · '),
          document.createTextNode(
            `Laboratuvar ${sayi(n.c14.bp)} ± ${sayi(n.c14.sapma)} BP ölçtü: modern standardın ${yuzde(c.olculen)}'i kadar ¹⁴C kalmış. ` +
              `Takvim yaşı (~${yas} yıl) ve ¹⁴C'nin yarı ömrü (${sayi(YARI_OMUR)} yıl) tek başına ${yuzde(c.beklenen)} bekletirdi. ` +
              `Fark, o zaman atmosferin bugünkü standarttan yaklaşık %${Math.round(c.atmosferFazlasi * 100)} daha fazla ¹⁴C taşımasından geliyor; kalibrasyon bunu düzeltiyor.`,
          ),
        );
      } else {
        p.append(
          el('b', undefined, '¹⁴C okuması · '),
          document.createTextNode(
            `Bu yaştaki (~${yas} yıl) bir örnekte başlangıçtaki ¹⁴C'nin yaklaşık ${yuzde(c.beklenen)}'i kalır (yarı ömür ${sayi(YARI_OMUR)} yıl).`,
          ),
        );
      }
      oku.append(p);
    }
    if (n.kaynak) {
      const k = el('p', 'zc-kaynak');
      k.append(document.createTextNode('Kaynak: '));
      if (n.kaynakUrl) {
        const a = el('a', undefined, n.kaynak);
        a.href = n.kaynakUrl;
        a.rel = 'noopener noreferrer';
        a.target = '_blank';
        k.append(a);
      } else k.append(document.createTextNode(n.kaynak));
      oku.append(k);
    }
  }

  function sec(id: string, odakla: boolean) {
    const o = ogeler.find((q) => q.n.id === id);
    if (!o) return;
    secili = id;
    for (const q of ogeler) {
      const acik = q.n.id === id;
      q.etiket.setAttribute('aria-pressed', String(acik));
      q.isaret.classList.toggle('sec', acik);
      q.cubuk.classList.toggle('sec', acik);
      q.cizgi.classList.toggle('sec', acik);
    }
    okuYaz(o.n);
    if (odakla) o.etiket.focus();
  }

  // Düğmeler
  kok.querySelectorAll<HTMLButtonElement>('[data-zc-olcek]').forEach((b) => {
    b.addEventListener('click', () => {
      olcek = b.dataset.zcOlcek === 'log' ? 'log' : 'dogrusal';
      kok.querySelectorAll<HTMLButtonElement>('[data-zc-olcek]').forEach((d) => d.setAttribute('aria-pressed', String(d === b)));
      yerlestir();
    });
  });
  // Etiketler: tıklayınca seç; sol-sağ oklar çizgi boyunca gezdirir
  const sirali = [...ogeler].filter((o) => !o.n.sabit).sort((a, b) => ortaMO(b.n) - ortaMO(a.n));
  for (const o of ogeler) {
    o.etiket.addEventListener('click', () => sec(o.n.id, false));
    o.etiket.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      const i = sirali.findIndex((q) => q.n.id === o.n.id);
      const hedef = sirali[i + (ev.key === 'ArrowRight' ? 1 : -1)];
      if (hedef) {
        ev.preventDefault();
        sec(hedef.n.id, true);
      }
    });
  }

  yerlestir();
  const ilk = veri.noktalar.find((n) => !n.sabit);
  if (ilk) sec(ilk.id, false);
  kok.dataset.hazir = '';

  // Boyut değişince yeniden yerleş (pencere, yan panel, yazı tipi yüklenmesi)
  let bekle = 0;
  const gozlem = new ResizeObserver(() => {
    clearTimeout(bekle);
    bekle = window.setTimeout(yerlestir, 60);
  });
  gozlem.observe(sahne);
  ayrilirkenYap(() => {
    gozlem.disconnect();
    clearTimeout(bekle);
  });
  void secili;
}
