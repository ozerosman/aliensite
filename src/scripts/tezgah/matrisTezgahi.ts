// Matris aracının arayüzü. Hesap matris.ts ve mat/lineer.ts'te (saf); burada DOM ve çizim.
import { tuvalHazirla, renkler } from '../sim/grafik';
import { sozlukRenkleri } from '../gorsel/renkler';
import { hudKutusu, hudYaz, hudOlcek, hudSayi } from '../gorsel/hud';
import { kabuk, sayilarOku, sayilarYaz } from './kabuk';
import { Duzlem, type Tutamak } from './duzlem2b';
import { elemeAdimlari, type Matris, type Vektor, type EmeAdim, type EmeSonuc } from '../mat/index';
import {
  matrisDerle,
  islemUygula,
  araMatris,
  matrisIncele,
  matrisTex,
  matrisTexRenkli,
  vektorTex,
  sayiTex,
  sayiMetin,
  MORNEKLER,
  mOrnekBul,
  hacimDegisimi,
  donusumCumlesi,
  olcekParcasi,
  type Islem,
  type MOrnek,
  type MatAnaliz,
} from './matris';
import { tex, html, kis, hataMetni, parametreKurucu, listeYaz, listeOku } from './ortak';
import type { K } from '../mat/karmasik';

interface Ayar {
  ornek: string;
}
type Hucre = string[][];
const P = (x: number, y: number): K => ({ re: x, im: y });
const birimHucre = (n: number): Hucre => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? '1' : '0')));
const yeniBoyut = (m: Hucre, n: number): Hucre => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => m[i]?.[j] ?? (i === j ? '1' : '0')));
const ADLAR: Record<Islem, string> = { A: 'A', AB: 'AB', BA: 'BA', ters: 'A^{-1}', devrik: 'A^{T}', us: 'A^{n}' };

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const kab = kabuk(kok);
  const ayar = JSON.parse(kok.dataset.ayar!) as Ayar;
  const ornekSec = kok.closest('[data-arac]')?.querySelector<HTMLSelectElement>('[data-ornek]') ?? null;
  const imlecEl = $('[data-imlec]');
  const tuval3 = $<HTMLCanvasElement>('[data-tuval="3b"]');
  const ctx3 = tuval3.getContext('2d')!;
  const duz = new Duzlem($<HTMLCanvasElement>('[data-tuval="2b"]'), { cx: 0, cy: 0, s: 0.012 });
  const duzS = new Duzlem($<HTMLCanvasElement>('[data-tuval="satir"]'), { cx: 0, cy: 0, s: 0.02 });

  // v0.11 · HUD: sahnenin altında canlı kutular. Geçiş sırasında da güncellenir: matris yavaşça
  // uygulanırken det birimden hedef değere akar (determinant videosundaki "Volume = …" satırı).
  const hudYer = $('[data-hud-yer]');
  hudYer.append(
    hudKutusu('Determinant', [{ ad: 'det =', id: 'det', sonuc: true }, { ad: 'ölçek', id: 'kat' }], { nokta: 'var(--r-sonuc)', olcek: 'det' }),
    hudKutusu('Yönelim', [{ ad: 'durum', id: 'yon' }], { nokta: 'var(--r-rotasyonel)' }),
  );
  function hudGuncelle(Mt: Matris) {
    const d =
      Mt.length === 2
        ? Mt[0][0] * Mt[1][1] - Mt[0][1] * Mt[1][0]
        : Mt[0][0] * (Mt[1][1] * Mt[2][2] - Mt[1][2] * Mt[2][1]) - Mt[0][1] * (Mt[1][0] * Mt[2][2] - Mt[1][2] * Mt[2][0]) + Mt[0][2] * (Mt[1][0] * Mt[2][1] - Mt[1][1] * Mt[2][0]);
    const sifir = Math.abs(d) < 1e-9;
    hudYaz(hudYer, {
      det: d,
      kat: `${Mt.length === 2 ? 'alan' : 'hacim'} ×${hudSayi(Math.abs(d))}`,
      yon: sifir ? (Mt.length === 2 ? 'doğruya çöktü' : 'düzleme çöktü') : d < 0 ? 'ters döndü' : 'korundu',
    });
    hudOlcek(hudYer, 'det', 0.5 + 0.5 * Math.tanh(d / 2));
  }

  const D = {
    n: 2 as 2 | 3,
    A: birimHucre(2),
    B: birimHucre(2),
    islem: 'A' as Islem,
    us: 2,
    t: 1,
    p: {} as Record<string, number>,
    v: P(1, 0.6),
    bv: ['1', '1'],
    oz: true,
    vg: true,
    kolon: true,
    adim: 0,
    sekme: 'donusum' as 'donusum' | 'denklem',
  };
  // Hesaplanan durum
  const S: {
    hatalar: boolean;
    num: { A: Matris; B: Matris } | null;
    M: Matris | null;
    hata: string;
    analiz: MatAnaliz | null;
    bnum: Vektor | null;
    eme: EmeSonuc | null;
    emeHata: string;
  } = { hatalar: false, num: null, M: null, hata: '', analiz: null, bnum: null, eme: null, emeHata: '' };

  let yaw = 0.75;
  let pitch = 0.45;
  let olc3 = 60;
  let sig3 = true;
  let sigS = true;

  const params = parametreKurucu($('[data-parametreler]'), (ad, v) => {
    D.p[ad] = v;
    hesapla();
    iste();
  });

  // ------------------------------------------------------------------------------- Örnek ve adres
  function ornekYukle(o: MOrnek) {
    D.n = o.n;
    D.A = o.A.map((s) => [...s]);
    D.B = (o.B ?? birimHucre(o.n)).map((s) => [...s]);
    D.islem = o.islem ?? 'A';
    D.us = o.us ?? 2;
    D.t = 1;
    D.p = { ...(o.parametreler ?? {}) };
    D.bv = [...(o.b ?? Array(o.n).fill('1'))];
    D.adim = 0;
    D.v = P(1, 0.6);
    sig3 = sigS = true;
    hucreKur();
  }
  function adrestenOku(): boolean {
    const u = kab.oku();
    if (!u || !u.has('A')) return false;
    const n = u.get('n') === '3' ? 3 : 2;
    const a = listeOku(u.get('A'));
    if (!a || a.length !== n * n) return false;
    D.n = n;
    const mat = (l: string[]): Hucre => Array.from({ length: n }, (_, i) => l.slice(i * n, i * n + n));
    D.A = mat(a);
    const b = listeOku(u.get('B'));
    D.B = b && b.length === n * n ? mat(b) : birimHucre(n);
    const op = u.get('op') as Islem | null;
    D.islem = op && op in ADLAR ? op : 'A';
    D.us = kis(Math.round(+(u.get('us') ?? 2)) || 0, 0, 20);
    D.t = u.has('t') ? kis(+u.get('t')! || 0, 0, 1) : 1;
    const v = sayilarOku(u.get('v'), 2);
    if (v) D.v = P(v[0], v[1]);
    const bv = listeOku(u.get('b'));
    D.bv = bv && bv.length === n ? bv : Array(n).fill('0');
    D.sekme = u.get('sekme') === 'denklem' ? 'denklem' : 'donusum';
    D.p = {};
    for (const [k, x] of u) if (k.startsWith('p.') && Number.isFinite(+x)) D.p[k.slice(2)] = +x;
    hucreKur();
    return true;
  }
  function adresYaz() {
    const q = new URLSearchParams();
    q.set('n', String(D.n));
    q.set('A', listeYaz(D.A.flat()));
    if (D.islem === 'AB' || D.islem === 'BA') q.set('B', listeYaz(D.B.flat()));
    if (D.islem !== 'A') q.set('op', D.islem);
    if (D.islem === 'us') q.set('us', String(D.us));
    if (D.t !== 1) q.set('t', String(+D.t.toFixed(3)));
    if (D.n === 2) q.set('v', sayilarYaz([D.v.re, D.v.im]));
    q.set('b', listeYaz(D.bv));
    if (D.sekme === 'denklem') q.set('sekme', 'denklem');
    for (const p of Object.keys(D.p)) if (kullanilanParametreler.includes(p)) q.set('p.' + p, String(+D.p[p].toPrecision(5)));
    kab.yaz(q);
  }
  let kullanilanParametreler: string[] = [];

  // ------------------------------------------------------------------------------- Girdi kutuları
  function hucreKur() {
    const n = D.n;
    D.A = yeniBoyut(D.A, n);
    D.B = yeniBoyut(D.B, n);
    while (D.bv.length < n) D.bv.push('0');
    D.bv.length = n;
    for (const ad of ['A', 'B'] as const) {
      const yer = $(`[data-mat="${ad}"]`);
      yer.style.setProperty('--n', String(n));
      const m = D[ad];
      yer.innerHTML = m
        .flatMap((s, i) => s.map((x, j) => `<input type="text" inputmode="text" spellcheck="false" autocomplete="off" data-h="${ad}" data-i="${i}" data-j="${j}" value="${html(x)}" aria-label="${ad} matrisi, satır ${i + 1}, sütun ${j + 1}" />`))
        .join('');
    }
    $('[data-bvek]').innerHTML = D.bv.map((x, i) => `<input type="text" spellcheck="false" autocomplete="off" data-h="b" data-i="${i}" value="${html(x)}" aria-label="b vektörü, ${i + 1}. eleman" />`).join('');
    $$<HTMLButtonElement>('[data-boyut]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.boyut! === n)));
    $$<HTMLButtonElement>('[data-islem]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.islem === D.islem)));
    $<HTMLInputElement>('[data-girdi="us"]').value = String(D.us);
    $<HTMLInputElement>('[data-girdi="t"]').value = String(D.t);
    $<HTMLInputElement>('[data-sec="oz"]').checked = D.oz;
    $<HTMLInputElement>('[data-sec="v"]').checked = D.vg;
    $<HTMLInputElement>('[data-sec="axcizim"]').checked = D.kolon;
    sig3 = sigS = true;
  }
  kok.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.h) {
      const i = +t.dataset.i!;
      if (t.dataset.h === 'b') D.bv[i] = t.value;
      else D[t.dataset.h as 'A' | 'B'][i][+t.dataset.j!] = t.value;
      if (t.dataset.h === 'A' || t.dataset.h === 'b') sigS = true;
      D.adim = 0;
      sig3 = true;
      ornekIsaretle();
      hesapla();
      iste();
    } else if (t.dataset.girdi === 'us') {
      D.us = kis(Math.round(+t.value) || 0, 0, 20);
      hesapla();
      iste();
    } else if (t.dataset.girdi === 't') {
      D.t = +t.value;
      oynatDur();
      iste();
    }
  });
  kok.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.sec === 'oz') D.oz = t.checked;
    else if (t.dataset.sec === 'v') D.vg = t.checked;
    else if (t.dataset.sec === 'axcizim') {
      D.kolon = t.checked;
      sigS = true;
    } else return;
    iste();
  });
  function ornekIsaretle() {
    if (ornekSec) ornekSec.value = '';
  }
  kok.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!t) return;
    if (t.dataset.boyut) {
      const n = +t.dataset.boyut as 2 | 3;
      if (n === D.n) return;
      D.n = n;
      D.adim = 0;
      ornekIsaretle();
      hucreKur();
    } else if (t.dataset.islem) {
      D.islem = t.dataset.islem as Islem;
      $$<HTMLButtonElement>('[data-islem]').forEach((b) => b.setAttribute('aria-pressed', String(b === t)));
    } else if (t.dataset.sekmeSec) {
      sekmeAc(t.dataset.sekmeSec as 'donusum' | 'denklem');
      return;
    } else if (t.dataset.ad) {
      const N = S.eme?.adimlar.length ?? 0;
      D.adim = t.dataset.ad === 'geri' ? Math.max(0, D.adim - 1) : t.dataset.ad === 'ileri' ? Math.min(N, D.adim + 1) : N;
    } else if (t.hasAttribute('data-oynat')) {
      oynat();
      return;
    } else if (t.hasAttribute('data-sigdir')) {
      sig3 = sigS = true;
      sigdir2();
    } else return;
    hesapla();
    iste();
  });

  // ------------------------------------------------------------------------------- Hesap
  function hesapla() {
    const bm = D.bv.map((x) => [x]);
    const derli = matrisDerle(D.A, D.B);
    const derliB = matrisDerle(bm, []);
    const ad = [...new Set([...derli.parametreler, ...derliB.parametreler])];
    kullanilanParametreler = ad;
    for (const p of ad) if (!(p in D.p)) D.p[p] = 1;
    params.kur(ad, D.p);
    // Hatalı hücreleri işaretle
    $$<HTMLInputElement>('[data-h]').forEach((g) => g.classList.remove('hatali'));
    const hata = $<HTMLElement>('[data-hata]');
    const hataB = $<HTMLElement>('[data-hata-b]');
    const ilk = derli.hatalar[0];
    for (const h of derli.hatalar) $(`[data-h="${h.mat}"][data-i="${h.i}"][data-j="${h.j}"]`)?.classList.add('hatali');
    hata.hidden = !ilk;
    if (ilk) hata.textContent = `${ilk.mat} matrisi, satır ${ilk.i + 1} sütun ${ilk.j + 1}:\n${hataMetni(ilk.hata)}`;
    derliB.hatalar.forEach((h) => $(`[data-h="b"][data-i="${h.i}"]`)?.classList.add('hatali'));
    hataB.hidden = !derliB.hatalar.length;
    if (derliB.hatalar.length) hataB.textContent = `b vektörü, ${derliB.hatalar[0].i + 1}. eleman:\n${hataMetni(derliB.hatalar[0].hata)}`;

    S.num = derli.bagla(D.p);
    S.M = null;
    S.analiz = null;
    S.hata = '';
    if (S.num) {
      const r = islemUygula(D.islem, S.num.A, S.num.B, D.us);
      if (r.hata) S.hata = r.hata;
      else if (r.M.flat().every(Number.isFinite)) {
        S.M = r.M;
        S.analiz = matrisIncele(r.M);
      } else S.hata = 'Sonuç sonlu bir sayı değil.';
    }
    const bn = derliB.bagla(D.p);
    S.bnum = bn ? bn.A.map((s) => s[0]) : null;
    S.eme = null;
    S.emeHata = '';
    if (S.num && S.bnum && S.num.A.flat().every(Number.isFinite) && S.bnum.every(Number.isFinite)) {
      try {
        S.eme = elemeAdimlari(S.num.A, S.bnum);
        D.adim = Math.min(D.adim, S.eme.adimlar.length);
      } catch (e) {
        S.emeHata = e instanceof Error ? e.message : String(e);
      }
    }
    gorunumKur();
    panelYaz();
    axYaz();
  }

  function gorunumKur() {
    const n = D.n;
    const iki = n === 2;
    $<HTMLElement>('[data-tuval="2b"]').hidden = !iki;
    tuval3.hidden = iki;
    $('[data-satir-resmi]').hidden = !iki;
    $('[data-v-kutu]').hidden = !iki;
    $('[data-b-kutu]').hidden = !(D.islem === 'AB' || D.islem === 'BA');
    $('[data-us-kutu]').hidden = D.islem !== 'us';
    $$<HTMLElement>('[data-sekme]').forEach((k) => (k.hidden = k.dataset.sekme !== D.sekme));
    $$<HTMLButtonElement>('[data-sekme-sec]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sekmeSec === D.sekme)));
    $('[data-ipucu]').textContent =
      D.sekme === 'denklem'
        ? iki
          ? 'Sütun resminde b noktasını sürükle: x·sütun₁ + y·sütun₂ yolu b\'ye varır. Mercan ok sütun₁, yeşil ok sütun₂.'
          : 'Eliminasyon adımlarını ◀ ▶ ile ilerlet; b\'yi yukarıdaki kutulardan yaz.'
        : iki
          ? 'Sürükle: kaydır · Tekerlek ya da iki parmak: yakınlaştır · v noktasını sürükle: özvektör doğrusuna yaklaşınca kilitlenir.'
          : 'Sürükle: küpü döndür · Tekerlek: yakınlaştır. Kesik doğrular özvektör doğruları, kırmızı çekirdek.';
    const r = $<HTMLInputElement>('[data-girdi="t"]');
    $('[data-cikti="t"]').textContent = D.t.toFixed(2);
    r.value = String(D.t);
  }

  // ------------------------------------------------------------------------------- Sonuç paneli
  function sat(i: string) {
    return `<div class="satir">${i}</div>`;
  }
  function panelYaz() {
    const yer = $('[data-sonuc]');
    const ad = D.islem === 'us' ? `A^{${D.us}}` : ADLAR[D.islem];
    $('[data-panel-baslik]').textContent = D.islem === 'A' ? 'SAYILAR · MATRİS A' : 'SAYILAR · SONUÇ MATRİSİ';
    const bag = $<HTMLAnchorElement>('[data-bag="karmasik"]');
    bag.hidden = true;
    const ozet = $('[data-ozet]');
    $('[data-ozet-baslik]').textContent = D.islem === 'A' ? `BU MATRİS ${D.n === 2 ? 'DÜZLEMİ' : 'UZAYI'} NE YAPIYOR?` : `SONUÇ MATRİSİ ${D.n === 2 ? 'DÜZLEMİ' : 'UZAYI'} NE YAPIYOR?`;
    if (!S.num) {
      ozet.textContent = '';
      yer.innerHTML = '<p class="uyari">Bir hücrede hata var; ayrıntısı soldaki kırmızı kutuda.</p>';
      return;
    }
    if (!S.M || !S.analiz) {
      ozet.textContent = '';
      yer.innerHTML = `<p class="uyari">${html(S.hata || 'Hesaplanamadı.')}</p>`;
      return;
    }
    ozet.textContent = donusumCumlesi(S.analiz);
    const a = S.analiz;
    const M = S.M;
    const n = a.n;
    const o: string[] = [];
    o.push(sat(tex(`${ad} = ${ad === 'A' ? matrisTexRenkli(M) : matrisTex(M)}`)));
    const hacim = n === 2 ? 'alan' : 'hacim';
    // v0.12: etiketler düz metin (üstüne gelince açıklama çıksın), sayılar TeX
    o.push(sat(`determinant ${tex(`= \\renk{sonuc}{${sayiTex(a.det)}}`)} &nbsp;&nbsp; iz ${tex(`= ${sayiTex(a.iz)}`)} &nbsp;&nbsp; rank ${tex(`= ${a.rank}`)}`));
    if (!a.tersVar) {
      o.push(`<p class="uyari">det = 0: ${hacim} sıfıra çöküyor, ters yok. Çekirdek (sıfıra giden yönler): ${a.cekirdek.length ? a.cekirdek.map((v) => tex(vektorTex(v.map((x) => +x.toFixed(4))))).join(' ') : '—'}</p>`);
    } else {
      const hd = hacimDegisimi(a.det, a.tersVar);
      const Hacim = hacim[0].toUpperCase() + hacim.slice(1);
      const yonelim = a.det < 0 ? '; işaret eksi olduğu için yönelim ters dönüyor (orantılı turuncu şekil)' : '';
      o.push(`<p class="not">${hd === 'ayni' ? `${Hacim} değişmiyor (|det| = 1)` : `${Hacim} ${sayiMetin(Math.abs(a.det))} katına ${hd === 'buyur' ? 'büyüyor' : 'küçülüyor'}`}${yonelim}.</p>`);
    }
    o.push('<h4>ÖZDEĞERLER VE ÖZVEKTÖRLER</h4>');
    let karm: { re: number; im: number } | null = null;
    for (const g of a.oz) {
      const { re, im } = g.deger;
      if (im === 0) {
        const eksik = g.vektorler.length < g.katlilik;
        o.push(
          sat(
            tex(`\\lambda = ${sayiTex(re)}` + (g.katlilik > 1 ? `\\ (${g.katlilik}\\text{ kez})` : '')) +
              ' &nbsp; ' +
              (g.vektorler.length ? g.vektorler.map((v) => tex(vektorTex(v.map((x) => +x.toFixed(4))))).join(' ') : ''),
          ),
        );
        if (eksik) o.push(`<p class="not">${g.katlilik} kez kök ama yalnız ${g.vektorler.length} bağımsız özvektör yönü var.</p>`);
        else if (n === 2 && g.vektorler.length === 2) o.push('<p class="not">Her doğru özvektör: matris bu özdeğerle düpedüz ölçekliyor.</p>');
      } else if (im > 0) {
        karm = g.deger;
        const r = Math.hypot(re, im);
        const aci = (Math.atan2(im, re) * 180) / Math.PI;
        o.push(sat(tex(`\\lambda = ${sayiTex(re)} \\pm ${sayiTex(im)}\\,i`)));
        o.push(`<p class="not">Karmaşık özdeğer: gerçek bir özvektör doğrusu yok. Her uygulamada ${olcekParcasi(r).replace(/ (büyütüp|küçültüp)$/, ' ölçeklenip').replace('uzaklıkları değiştirmeden', 'ölçeklenmeden')} ${(+aci.toFixed(2)).toString().replace('-', '−')}° dönme gibi davranıyor (|λ| = ${sayiMetin(+r.toFixed(4))}, açı = ${(+aci.toFixed(2)).toString().replace('-', '−')}°).</p>`);
      }
    }
    if (a.simetrik) o.push(`<p class="iyi">Simetrik matris: farklı özdeğerlerin özvektörleri birbirine dik.</p>`);
    if (karm) {
      const base = import.meta.env.BASE_URL.replace(/\/$/, '');
      bag.href = `${base}/tezgah/karmasik/?m=sayilar&z1=${+karm.re.toFixed(4)},${+karm.im.toFixed(4)}`;
      bag.hidden = false;
    }
    // Aⁿ okuması
    if (D.islem === 'us' && n === 2 && S.num) {
      const [x, y] = [M[0][0], M[1][0]];
      const aA = matrisIncele(S.num.A);
      const baskin = aA.oz.filter((g) => g.deger.im === 0).sort((p, q) => Math.abs(q.deger.re) - Math.abs(p.deger.re))[0];
      o.push('<h4>n BÜYÜRKEN</h4>');
      o.push(sat(tex(`A^{${D.us}} e_1 = \\begin{bmatrix} ${sayiTex(x)} \\\\ ${sayiTex(y)} \\end{bmatrix}`)));
      if (x !== 0) o.push(`<p class="not">y / x = ${sayi4(y / x)}${baskin ? `; baskın özdeğer λ = ${sayi4(baskin.deger.re)} (Aⁿ'in e₁ yönünü en çok uzatan yön)` : ''}.</p>`);
    }
    // Vektör okuması
    if (D.vg && n === 2) {
      const v = [D.v.re, D.v.im];
      const Mv = [M[0][0] * v[0] + M[0][1] * v[1], M[1][0] * v[0] + M[1][1] * v[1]];
      o.push('<h4>SÜRÜKLENEN VEKTÖR</h4>');
      o.push(sat(tex(`v = ${vektorTex(v.map((x) => +x.toFixed(3)))}, \\quad ${ad}v = ${vektorTex(Mv.map((x) => +x.toFixed(3)))}`)));
      const l = ozLambda(v, Mv);
      o.push(l === null ? '<p class="not">Av, v doğrultusunda değil.</p>' : `<p class="iyi">${ad === 'A' ? 'A' : ad}v = λv, λ = ${sayi4(l)}: v özvektör doğrultusunda.</p>`);
    }
    yer.innerHTML = o.join('');
  }
  const sayi4 = (x: number) => String(+x.toPrecision(4)).replace('-', '−');
  /** Mv, v ile aynı doğrultudaysa λ, değilse null. */
  function ozLambda(v: number[], Mv: number[]): number | null {
    const lv = Math.hypot(v[0], v[1]);
    const lm = Math.hypot(Mv[0], Mv[1]);
    if (lv < 1e-9) return null;
    if (lm < 1e-9) return 0;
    const capraz = Math.abs(v[0] * Mv[1] - v[1] * Mv[0]) / (lv * lm);
    return capraz < 0.02 ? (v[0] * Mv[0] + v[1] * Mv[1]) / (lv * lv) : null;
  }

  // ------------------------------------------------------------------------------- Ax = b paneli
  const SAT = (i: number) => `S_{${i + 1}}`;
  function adimTex(a: EmeAdim): string {
    if (a.tur === 'degis') return `${SAT(a.i)} \\leftrightarrow ${SAT(a.j!)}`;
    if (a.tur === 'olcekle') return `${SAT(a.i)} \\to ${sayiTex(a.c!)}\\,${SAT(a.i)}`;
    return `${SAT(a.i)} \\to ${SAT(a.i)} ${a.c! >= 0 ? '-' : '+'} ${sayiTex(Math.abs(a.c!))}\\,${SAT(a.j!)}`;
  }
  function adimNeden(a: EmeAdim): string {
    if (a.tur === 'degis') return `Pivot için ${a.i + 1}. ve ${a.j! + 1}. satırın yerini değiştir: pivot yerinde sıfır olmasın.`;
    if (a.tur === 'olcekle') return `${a.i + 1}. satırı pivot 1 olacak kadar ölçekle.`;
    return `${a.j! + 1}. satırın katını ${a.i + 1}. satırdan çıkar: pivot sütununda ${a.i + 1}. satır sıfırlansın.`;
  }
  function axYaz() {
    const yer = $('[data-ax-sonuc]');
    const yazi = $('[data-ad-yazi]');
    if (!S.eme) {
      yer.innerHTML = `<p class="uyari">${html(S.emeHata || 'A ve b geçerli sayılar olunca eliminasyon başlar.')}</p>`;
      yazi.textContent = '';
      return;
    }
    const e = S.eme;
    const N = e.adimlar.length;
    const n = D.n;
    const mat = D.adim === 0 ? e.baslangic : e.adimlar[D.adim - 1].matris;
    yazi.textContent = `adım ${D.adim} / ${N}`;
    const o: string[] = [];
    o.push(sat(tex(matrisTex(mat, n), true)));
    if (D.adim === 0) o.push('<p class="not">Başlangıç: [A | b]. Hedef: sol yanı birim matrise getirmek; sağdaki sütun çözüm olur.</p>');
    else {
      const a = e.adimlar[D.adim - 1];
      o.push(sat(tex(`${adimTex(a)}, \\qquad E = ${matrisTex(a.E)}`)));
      o.push(`<p class="not">${adimNeden(a)} Bu işlem, önceki matrisi soldan E ile çarpmaya eşit.</p>`);
    }
    if (D.adim === N) {
      if (e.sonuc === 'tek') o.push(sat(tex(`x = ${vektorTex(e.x!.map((v) => +v.toFixed(5)))}`)) + '<p class="iyi">Tek çözüm.</p>');
      else if (e.sonuc === 'sonsuz') {
        const yon = (e.yonler ?? []).map((v, k) => `+ t_{${k + 1}} ${vektorTex(v.map((x) => +x.toFixed(5)))}`).join(' ');
        o.push(sat(tex(`x = ${vektorTex(e.x!.map((v) => +v.toFixed(5)))} ${yon}`)) + '<p class="iyi">Sonsuz çözüm: serbest değişken başına bir yön.</p>');
      } else o.push(`<p class="uyari">Çözüm yok: ${(e.tutarsiz ?? 0) + 1}. satır 0 = sıfırdan farklı bir sayı diyor.</p>`);
    }
    yer.innerHTML = o.join('');
  }

  // ------------------------------------------------------------------------------- 2B çizim
  function cokgen(d: Duzlem, pts: [number, number][], dolgu: string | null, dAlfa: number, cizgi: string | null, kal = 1.6, kesik: number[] = [], alfa = 1) {
    const c = d.ctx;
    c.save();
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(d.px(x), d.py(y)) : c.moveTo(d.px(x), d.py(y))));
    c.closePath();
    if (dolgu) {
      c.globalAlpha = dAlfa;
      c.fillStyle = dolgu;
      c.fill();
    }
    if (cizgi) {
      c.globalAlpha = alfa;
      c.strokeStyle = cizgi;
      c.lineWidth = kal;
      c.setLineDash(kesik);
      c.stroke();
    }
    c.restore();
  }
  const uyg = (M: Matris, x: number, y: number): [number, number] => [M[0][0] * x + M[0][1] * y, M[1][0] * x + M[1][1] * y];
  const kareKose = (M: Matris): [number, number][] => [uyg(M, 0, 0), uyg(M, 1, 0), uyg(M, 1, 1), uyg(M, 0, 1)];

  function sigdir2() {
    if (!S.M || D.n !== 2) return;
    const Mt = araMatris(S.M, 1);
    let m = 2.2;
    for (const [x, y] of kareKose(Mt)) m = Math.max(m, Math.abs(x) * 1.25, Math.abs(y) * 1.25);
    const en = duz.w && duz.h ? duz.h / duz.w : 0.7;
    duz.sigdir({ x0: -m / Math.min(1, en) * 0.9, x1: m / Math.min(1, en) * 0.9, y0: -m * Math.max(1, en) * 0.9, y1: m * Math.max(1, en) * 0.9 }, duz.w || 600, duz.h || 420);
  }
  let ilkSigdir = true;

  function ciz2() {
    if (!duz.hazirla()) return;
    if (ilkSigdir) {
      ilkSigdir = false;
      sigdir2();
    }
    const R = renkler();
    // Renk sözlüğü: sütunlar x ŷ ẑ renginde, det > 0 sonuç (altın), det < 0 rotasyonel, özvektör seçili, çekirdek kısıt
    const RS = sozlukRenkleri();
    duz.ctx.clearRect(0, 0, duz.w, duz.h);
    duz.eksen(R, ['x', 'y'], true, '');
    if (!S.M || !S.analiz) return;
    const a = S.analiz;
    const Mt = araMatris(S.M, D.t);
    hudGuncelle(Mt);
    const E = 60;
    const det = a.det;
    const renk = det < 0 ? RS.rotasyonel : RS.sonuc;
    const izg: number[][] = [];
    const izg2: number[][] = [];
    const zx: number[][] = [];
    const zy: number[][] = [];
    for (let k = -15; k <= 15; k++) {
      if (k === 0) {
        zx.push([...uyg(Mt, -E, 0), ...uyg(Mt, E, 0)]);
        zy.push([...uyg(Mt, 0, -E), ...uyg(Mt, 0, E)]);
        continue;
      }
      izg.push([...uyg(Mt, -E, k), ...uyg(Mt, E, k)]);
      izg2.push([...uyg(Mt, k, -E), ...uyg(Mt, k, E)]);
    }
    duz.cizgiler(izg, RS.x, 1, 0.38);
    duz.cizgiler(izg2, RS.y, 1, 0.38);
    duz.cizgiler(zx, RS.x, 1.8, 0.85);
    duz.cizgiler(zy, RS.y, 1.8, 0.85);
    // Bileşke sıralaması: önce uygulanan ve öteki sıra
    if (D.islem === 'AB' || D.islem === 'BA') {
      const ilk = D.islem === 'AB' ? S.num!.B : S.num!.A;
      const carp = (X: Matris, Y: Matris) => [[X[0][0] * Y[0][0] + X[0][1] * Y[1][0], X[0][0] * Y[0][1] + X[0][1] * Y[1][1]], [X[1][0] * Y[0][0] + X[1][1] * Y[1][0], X[1][0] * Y[0][1] + X[1][1] * Y[1][1]]];
      const sira2 = D.islem === 'AB' ? carp(S.num!.B, S.num!.A) : carp(S.num!.A, S.num!.B);
      cokgen(duz, kareKose(araMatris(sira2, D.t)), null, 0, R.soluk, 1.4, [2, 4], 0.8);
      cokgen(duz, kareKose(araMatris(ilk, D.t)), null, 0, R.metin, 1.4, [7, 5], 0.55);
      const q = uyg(araMatris(ilk, D.t), 1, 1);
      duz.etiket(D.islem === 'AB' ? 'önce B' : 'önce A', duz.px(q[0]) + 6, duz.py(q[1]) - 6, R.metin, R.zemin);
      const q2 = uyg(araMatris(sira2, D.t), 1, 1);
      duz.etiket(D.islem === 'AB' ? 'BA' : 'AB', duz.px(q2[0]) + 6, duz.py(q2[1]) + 14, R.soluk, R.zemin);
    }
    cokgen(duz, kareKose(Mt), renk, 0.2, renk, 1.8);
    // Sütunlar: e₁ ve e₂'nin görüntüsü
    const c1 = uyg(Mt, 1, 0);
    const c2 = uyg(Mt, 0, 1);
    duz.ok(P(0, 0), P(c1[0], c1[1]), RS.x, 2.6);
    duz.ok(P(0, 0), P(c2[0], c2[1]), RS.y, 2.6);
    duz.etiket('A·e₁', duz.px(c1[0]) + 6, duz.py(c1[1]) + 14, RS.x, R.zemin);
    duz.etiket('A·e₂', duz.px(c2[0]) + 6, duz.py(c2[1]) - 6, RS.y, R.zemin);
    // Özvektör doğruları ve çekirdek
    if (D.oz && !a.karmasik) {
      for (const g of a.oz) {
        if (g.vektorler.length >= 2) continue;
        for (const v of g.vektorler) {
          duz.cizgiler([[-E * v[0], -E * v[1], E * v[0], E * v[1]]], RS.secili, 1.5, 0.9, [7, 5]);
          const s = v[0] > 1e-9 || (Math.abs(v[0]) <= 1e-9 && v[1] > 0) ? 1 : -1;
          const L = 0.3 * Math.min(duz.w, duz.h) * duz.gor.s;
          const px = kis(duz.px(s * v[0] * L), 14, duz.w - 70);
          const py = kis(duz.py(s * v[1] * L), 16, duz.h - 10);
          duz.etiket(`λ = ${sayiMetin(g.deger.re)}`, px, py, RS.secili, R.zemin);
        }
      }
    }
    if (a.rank === 1 && a.cekirdek[0]) {
      const v = a.cekirdek[0];
      duz.cizgiler([[-E * v[0], -E * v[1], E * v[0], E * v[1]]], RS.kisit, 2.2, 0.95, [3, 4]);
      duz.etiket('çekirdek → 0', duz.px(1.4 * v[0]) + 6, duz.py(1.4 * v[1]) - 6, RS.kisit, R.zemin);
    } else if (a.rank === 0) duz.etiket('her şey 0\'a gidiyor', 12, 18, RS.kisit, R.zemin);
    // Sürüklenen vektör
    if (D.vg) {
      const w = uyg(Mt, D.v.re, D.v.im);
      duz.ok(P(0, 0), D.v, R.metin, 2, [], 0.9);
      duz.ok(P(0, 0), P(w[0], w[1]), RS.y, 2, [5, 3], 0.95);
      duz.nokta(D.v, R.metin, 6, false, R.zemin);
      duz.etiket('v', duz.px(D.v.re) + 8, duz.py(D.v.im) - 8, R.metin, R.zemin);
      duz.etiket('Av', duz.px(w[0]) + 8, duz.py(w[1]) + 14, RS.y, R.zemin);
      const l = ozLambda([D.v.re, D.v.im], uyg(S.M, D.v.re, D.v.im) as number[]);
      if (l !== null) duz.cember(D.v, 11 * duz.gor.s, RS.secili, 1.6);
    }
  }
  duz.etkilesim({
    tutamaklar: (): Tutamak[] => (D.vg ? [{ ad: 'v', px: duz.px(D.v.re), py: duz.py(D.v.im) }] : []),
    tasi(_ad, z, birakildi) {
      let v = z;
      if (S.analiz && !S.analiz.karmasik) {
        // özvektör doğrusuna 3° içinde kilitle
        const L = Math.hypot(v.re, v.im);
        for (const g of S.analiz.oz) {
          if (g.vektorler.length >= 2) continue;
          for (const u of g.vektorler) {
            const p = v.re * u[0] + v.im * u[1];
            const c = Math.abs(p) / (L || 1);
            if (c > Math.cos((3 * Math.PI) / 180)) v = P(Math.sign(p) * L * u[0], Math.sign(p) * L * u[1]);
          }
        }
      }
      D.v = v;
      panelYaz();
      iste(birakildi);
    },
    degisti: () => iste(false),
    imlec(z, px, py) {
      if (!z || !S.M) {
        imlecEl.hidden = true;
        return;
      }
      const w = uyg(araMatris(S.M, D.t), z.re, z.im);
      imlecEl.hidden = false;
      imlecEl.textContent = `(${sayi4(z.re)}, ${sayi4(z.im)}) → (${sayi4(w[0])}, ${sayi4(w[1])})`;
      imlecEl.style.left = Math.min(px + 12, duz.w - 190) + 'px';
      imlecEl.style.top = Math.min(py + 14, duz.h - 24) + 'px';
    },
  });

  // ------------------------------------------------------------------------------- 3B çizim
  function ciz3() {
    const [w, h] = tuvalHazirla(tuval3, ctx3);
    if (!w) return;
    const R = renkler();
    // Renk sözlüğü: sütunlar x ŷ ẑ renginde, det > 0 sonuç (altın), det < 0 rotasyonel, özvektör seçili, çekirdek kısıt
    const RS = sozlukRenkleri();
    const c = ctx3;
    c.clearRect(0, 0, w, h);
    const M = S.M;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    if (M && sig3) {
      let m = 1.8;
      for (let i = 0; i < 8; i++) {
        const p = [i & 1, (i >> 1) & 1, (i >> 2) & 1];
        m = Math.max(m, Math.hypot(...M.map((s) => s[0] * p[0] + s[1] * p[1] + s[2] * p[2])));
      }
      olc3 = (0.4 * Math.min(w, h)) / m;
      sig3 = false;
    }
    const pr = (x: number, y: number, z: number): [number, number, number] => {
      const x1 = x * cy - y * sy;
      const y1 = x * sy + y * cy;
      return [w / 2 + x1 * olc3, h / 2 - (z * cp + y1 * sp) * olc3, y1 * cp - z * sp];
    };
    const cizgi = (a: number[], b: number[], renk: string, kal: number, alfa = 1, kesik: number[] = []) => {
      const p = pr(a[0], a[1], a[2]);
      const q = pr(b[0], b[1], b[2]);
      c.save();
      c.globalAlpha = alfa;
      c.strokeStyle = renk;
      c.lineWidth = kal;
      c.setLineDash(kesik);
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(q[0], q[1]);
      c.stroke();
      c.restore();
    };
    const yaz = (m: string, p: number[], renk: string) => {
      const q = pr(p[0], p[1], p[2]);
      c.save();
      c.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
      c.fillStyle = renk;
      c.fillText(m, q[0] + 5, q[1] - 5);
      c.restore();
    };
    const L = Math.max(2, (0.46 * Math.min(w, h)) / olc3);
    for (const [i, ad] of ['x', 'y', 'z'].entries()) {
      const u = [0, 0, 0];
      u[i] = L;
      cizgi(u.map((x) => -x), u, R.soluk, 1, 0.55);
      yaz(ad, u, R.soluk);
    }
    // Özgün birim küp (soluk tel)
    const kose = (i: number) => [i & 1, (i >> 1) & 1, (i >> 2) & 1];
    const kenar: [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const [a, b] of kenar) cizgi(kose(a), kose(b), R.soluk, 1, 0.35);
    if (!M || !S.analiz) return;
    const a = S.analiz;
    const Mt = araMatris(M, D.t);
    hudGuncelle(Mt);
    const V = Array.from({ length: 8 }, (_, i) => {
      const p = kose(i);
      return Mt.map((s) => s[0] * p[0] + s[1] * p[1] + s[2] * p[2]);
    });
    const yuzler = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]];
    const sirali = yuzler.map((y) => ({ y, d: y.reduce((t, i) => t + pr(V[i][0], V[i][1], V[i][2])[2], 0) / 4 })).sort((p, q) => q.d - p.d);
    const renk = a.det < 0 ? RS.rotasyonel : RS.sonuc;
    // Çekirdek düzlemi (rank 1) en arkada
    if (a.rank === 1 && a.cekirdek.length === 2) {
      const [u, v] = a.cekirdek;
      const kb = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => pr(1.6 * (s * u[0] + t * v[0]), 1.6 * (s * u[1] + t * v[1]), 1.6 * (s * u[2] + t * v[2])));
      c.save();
      c.globalAlpha = 0.14;
      c.fillStyle = RS.kisit;
      c.beginPath();
      kb.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      c.fill();
      c.restore();
    }
    for (const { y } of sirali) {
      const pts = y.map((i) => pr(V[i][0], V[i][1], V[i][2]));
      c.save();
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      c.closePath();
      c.globalAlpha = 0.17;
      c.fillStyle = renk;
      c.fill();
      c.globalAlpha = 0.85;
      c.strokeStyle = renk;
      c.lineWidth = 1.5;
      c.stroke();
      c.restore();
    }
    // Sütunların görüntüleri
    const kol = [RS.x, RS.y, RS.z];
    for (let i = 0; i < 3; i++) {
      const u = [Mt[0][i], Mt[1][i], Mt[2][i]];
      cizgi([0, 0, 0], u, kol[i], 2.6);
      yaz(`A·e${'₁₂₃'[i]}`, u, kol[i]);
    }
    // Özvektör doğruları ve çekirdek doğrusu
    const E = 40;
    if (D.oz && !a.karmasik) {
      for (const g of a.oz) {
        if (g.vektorler.length >= 3) continue;
        for (const v of g.vektorler) {
          cizgi(v.map((x) => -E * x), v.map((x) => E * x), RS.secili, 1.5, 0.9, [7, 5]);
          yaz(`λ=${sayiMetin(g.deger.re)}`, v.map((x) => 1.3 * x), RS.secili);
        }
      }
    }
    if (a.rank === 2 && a.cekirdek[0]) {
      const v = a.cekirdek[0];
      cizgi(v.map((x) => -E * x), v.map((x) => E * x), RS.kisit, 2.2, 0.95, [3, 4]);
      yaz('çekirdek → 0', v.map((x) => 1.3 * x), RS.kisit);
    }
  }
  {
    let s: { x: number; y: number } | null = null;
    tuval3.addEventListener('pointerdown', (e) => {
      s = { x: e.clientX, y: e.clientY };
      tuval3.setPointerCapture(e.pointerId);
      tuval3.classList.add('tut');
    });
    tuval3.addEventListener('pointermove', (e) => {
      if (!s) return;
      yaw -= (e.clientX - s.x) * 0.008;
      pitch = kis(pitch + (e.clientY - s.y) * 0.008, -1.5, 1.5);
      s = { x: e.clientX, y: e.clientY };
      iste(false);
    });
    const birak = () => {
      s = null;
      tuval3.classList.remove('tut');
    };
    tuval3.addEventListener('pointerup', birak);
    tuval3.addEventListener('pointercancel', birak);
    tuval3.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        olc3 = kis(olc3 * Math.exp(-e.deltaY * 0.0015), 5, 600);
        iste(false);
      },
      { passive: false },
    );
  }

  // ------------------------------------------------------------------------------- Satır / sütun resmi (2×2)
  function cizSatir() {
    if (D.n !== 2) return;
    if (!duzS.hazirla()) return;
    const R = renkler();
    // Renk sözlüğü: sütunlar x ŷ ẑ renginde, det > 0 sonuç (altın), det < 0 rotasyonel, özvektör seçili, çekirdek kısıt
    const RS = sozlukRenkleri();
    duzS.ctx.clearRect(0, 0, duzS.w, duzS.h);
    const e = S.eme;
    const A = S.num?.A;
    const b = S.bnum;
    if (!A || !b || !e || ![...A.flat(), ...b].every(Number.isFinite)) {
      duzS.eksen(R, ['', ''], true, '');
      return;
    }
    const sol = e.x;
    if (D.kolon) {
      // Sütun resmi: b uzayında x·sütun₁ + y·sütun₂ = b
      const c1 = P(A[0][0], A[1][0]);
      const c2 = P(A[0][1], A[1][1]);
      const bb = P(b[0], b[1]);
      if (sigS) {
        const m = Math.max(2, ...[c1, c2, bb, ...(sol ? [P(sol[0] * c1.re, sol[0] * c1.im)] : [])].flatMap((q) => [Math.abs(q.re), Math.abs(q.im)])) * 1.35;
        duzS.sigdir({ x0: -m, x1: m, y0: -m, y1: m });
        sigS = false;
      }
      duzS.eksen(R, ['b₁', 'b₂'], true, '');
      if (sol) {
        const k1 = P(sol[0] * c1.re, sol[0] * c1.im);
        duzS.ok(P(0, 0), k1, RS.x, 2.4);
        duzS.ok(k1, P(k1.re + sol[1] * c2.re, k1.im + sol[1] * c2.im), RS.y, 2.4);
        duzS.etiket(`${sayi4(sol[0])}·sütun₁`, duzS.px(k1.re / 2) + 4, duzS.py(k1.im / 2) + 14, RS.x, R.zemin);
        duzS.etiket(`${sayi4(sol[1])}·sütun₂`, duzS.px(k1.re + (sol[1] * c2.re) / 2) + 4, duzS.py(k1.im + (sol[1] * c2.im) / 2) - 6, RS.y, R.zemin);
      } else {
        duzS.ok(P(0, 0), c1, RS.x, 2);
        duzS.ok(P(0, 0), c2, RS.y, 2);
      }
      duzS.cember(bb, 11 * duzS.gor.s, RS.secili, 1.4);
      duzS.nokta(bb, RS.secili, 6.5, false, R.zemin);
      duzS.etiket('b (sürükle)', duzS.px(bb.re) + 8, duzS.py(bb.im) - 8, RS.secili, R.zemin);
    } else {
      // Satır resmi: her denklem x-y düzleminde bir doğru
      if (sigS) {
        const m = sol ? Math.max(3, Math.abs(sol[0]) * 1.8, Math.abs(sol[1]) * 1.8) : 5;
        duzS.sigdir({ x0: -m, x1: m, y0: -m, y1: m });
        sigS = false;
      }
      duzS.eksen(R, ['x', 'y'], true, '');
      const E = 400;
      [RS.x, RS.y].forEach((renk, i) => {
        const [p, q] = A[i];
        const nn = p * p + q * q;
        if (nn < 1e-18) return;
        const x0 = (b[i] * p) / nn;
        const y0 = (b[i] * q) / nn;
        duzS.cizgiler([[x0 + E * -q, y0 + E * p, x0 - E * -q, y0 - E * p]], renk, 2, 0.95);
        duzS.etiket(`S${'₁₂'[i]}`, 10, 16 + i * 16, renk, R.zemin);
      });
      if (sol && e.sonuc === 'tek') duzS.nokta(P(sol[0], sol[1]), RS.secili, 6, false, R.zemin);
    }
    $('[data-satir-resmi] .etiket').textContent = D.kolon ? 'SÜTUN RESMİ · SÜTUNLARIN BİLEŞİMİ b\'Yİ VERİR' : 'SATIR RESMİ · HER DENKLEM BİR DOĞRU';
  }
  duzS.etkilesim({
    // v0.12: sütun resminde b noktası sürüklenir; b kutuları ve eliminasyon buna göre güncellenir.
    tutamaklar: (): Tutamak[] => (D.n === 2 && D.kolon && S.bnum && S.bnum.every(Number.isFinite) ? [{ ad: 'b', px: duzS.px(S.bnum[0]), py: duzS.py(S.bnum[1]) }] : []),
    tasi(_ad, z, birakildi) {
      const yuvarla = (x: number) => String(+(Math.round(x * 20) / 20).toFixed(2));
      D.bv = [yuvarla(z.re), yuvarla(z.im)];
      $$<HTMLInputElement>('[data-h="b"]').forEach((g, i) => {
        g.value = D.bv[i];
        g.classList.remove('hatali');
      });
      D.adim = 0;
      hesapla();
      iste(birakildi);
    },
    degisti: () => iste(false),
  });
  function sekmeAc(sekme: 'donusum' | 'denklem') {
    if (sekme === D.sekme) return;
    D.sekme = sekme;
    sigS = true;
    gorunumKur();
    iste();
  }

  // ------------------------------------------------------------------------------- Oynat ve çizim döngüsü
  let oynuyor = 0;
  function oynatDur() {
    if (oynuyor) cancelAnimationFrame(oynuyor);
    oynuyor = 0;
  }
  function oynat() {
    oynatDur();
    const t0 = performance.now();
    const adim = (now: number) => {
      D.t = kis((now - t0) / 1600, 0, 1);
      $('[data-cikti="t"]').textContent = D.t.toFixed(2);
      $<HTMLInputElement>('[data-girdi="t"]').value = String(D.t);
      iste(D.t >= 1);
      oynuyor = D.t < 1 ? requestAnimationFrame(adim) : 0;
    };
    oynuyor = requestAnimationFrame(adim);
  }
  let bekliyor = false;
  let adreseYaz = false;
  function iste(adres = true) {
    adreseYaz ||= adres;
    if (bekliyor) return;
    bekliyor = true;
    requestAnimationFrame(() => {
      bekliyor = false;
      $('[data-cikti="t"]').textContent = D.t.toFixed(2);
      if (D.n === 2) ciz2();
      else ciz3();
      cizSatir();
      if (adreseYaz) {
        adreseYaz = false;
        adresYaz();
      }
    });
  }
  ornekSec?.addEventListener('change', () => {
    const o = mOrnekBul(ornekSec.value);
    if (!o) {
      $<HTMLInputElement>('[data-h="A"]').focus();
      return;
    }
    ornekYukle(o);
    ilkSigdir = true;
    hesapla();
    iste();
  });
  const ro = new ResizeObserver(() => iste(false));
  ro.observe($('[data-sahne]'));
  ro.observe($('[data-satir-resmi] .tz-sahne'));

  // ------------------------------------------------------------------------------- Başlangıç
  ornekYukle(mOrnekBul(ayar.ornek) ?? MORNEKLER[0]);
  if (adrestenOku() && ornekSec) ornekSec.value = '';
  else if (ornekSec) ornekSec.value = ayar.ornek;
  hesapla();
  iste(false);
}
