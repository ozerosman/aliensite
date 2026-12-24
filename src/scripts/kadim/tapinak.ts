// KADİM DÜNYANIN SAHNESİ (v0.18): Harran ovasına bakan kireçtaşı sırttan güneye bakış. Canvas 2B.
//
// Fiziksel olanlar (hesabı gokyuzu.ts'te ve testli):
//  - Güneşin yeri: ziyaretçinin saatindeki anda, sahnenin konumunda (Göbeklitepe) güneşin gerçek yüksekliği ve yönü.
//    Güneye bakılıyor: solda doğu, sağda batı. Gün boyu güneş soldan sağa bir yay çizer.
//  - Gökyüzü rengi güneşin yüksekliğinden: gündüz mavi, gün batımında ufukta turuncu, alacakaranlıkta mor, gece koyu lacivert.
//  - Yıldızlar: parlak olanlar gerçek (yaklaşık J2000 konumları), soluk alan rastgele; hepsi gökküre ile gerçek hızda döner.
//    Gökyüzü kararırken önce parlak yıldızlar çıkar.
//  - Uzak tepeler ve ova ufka yaklaştıkça havanın rengine karışır (hava perspektifi): uzak = silik.
//  - Bulutlar yavaşça sürüklenir ve ovaya gölge düşürür; gölge güneşin tersi yönünde kayar, güneş alçaldıkça daha fazla kayar.
//  - Kireçtaşı bloklarının üst yüzü gökten, yan yüzü güneşten ışık alır.
// Hareketli olan tek şey bulutlar ve gölgeleri; gökyüzü ve kara 20 saniyede bir yeniden çizilir (güneş o sürede ~0,08° gider).
// Sekme gizliyken ya da animasyonlar kapalıyken çizim durur; sayfadan çıkarken döngü ve dinleyiciler temizlenir.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import {
  gunesKonumu,
  kirilma,
  gokRengi,
  yildizGorunurlugu,
  yildizlariKur,
  ufugaCevir,
  gunSayisi,
  gorunumKur,
  ekranaKoy,
  rastgele,
  sinirla,
  yumusak,
  type RGB,
  type Gorunum,
  type GokRengi,
} from './gokyuzu';

export interface TapinakAyar {
  enlem: number;
  boylam: number;
  /** Alt yazıda görünen yer adı. */
  ad: string;
}

const RAD = Math.PI / 180;
const YENILE_MS = 20000;
const KARE_MS = 1000 / 30;

const karis = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const carp = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

/** CSS rengini (#hex, rgb(), rgba()) [r,g,b]'ye çevirir. */
function renkOku(s: string, yedek: RGB): RGB {
  const t = s.trim();
  let m = t.match(/^#([0-9a-f]{6})$/i);
  if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
  m = t.match(/^#([0-9a-f]{3})$/i);
  if (m) return [...m[1]].map((h) => parseInt(h + h, 16)) as RGB;
  m = t.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i);
  if (m) return [+m[1], +m[2], +m[3]];
  return yedek;
}

interface Bulut {
  /** 0–1: yatayda başlangıç konumu. */
  x0: number;
  /** Bulutun yüksekliği (derece): gökyüzünde nerede durduğu. */
  yuk: number;
  /** Genişlik (ekran genişliğinin oranı). */
  gen: number;
  /** Sürüklenme hızı (piksel/sn). */
  hiz: number;
  /** Bulutun ovadaki gölgesinin yeri: 0 uzak, 1 yakın. */
  yakin: number;
  puflar: { dx: number; dy: number; r: number }[];
  sprite: HTMLCanvasElement | null;
  spW: number;
  spH: number;
}

export function tapinakKur(tuval: HTMLCanvasElement, ayar: TapinakAyar, yazi?: HTMLElement | null) {
  const ctx = tuval.getContext('2d');
  if (!ctx) return;
  const kok = document.documentElement;
  const telefon = matchMedia('(max-width: 720px)').matches;
  const yildizlar = yildizlariKur(telefon ? 260 : 420);

  const yeniTuval = () => document.createElement('canvas');
  const gokK = yeniTuval(); // gökyüzü, yıldızlar, güneş
  const uzakK = yeniTuval(); // uzak tepeler ve ova
  const yakinK = yeniTuval(); // yakındaki kireçtaşı sırt

  let gen = 0;
  let yuk = 0;
  let dpr = 1;
  let gorunum: Gorunum = gorunumKur(1, 1);
  let sonKurma = -1e9;
  let sonZamanAnahtari = '';
  let sonKare = 0;
  let kareId = 0;
  let oldu = false;
  let gunesYuk = 20;
  let gunesYon = 180;
  let renk: GokRengi = gokRengi(20);
  let bulutlar: Bulut[] = [];

  // Zaman: normalde ziyaretçinin saati. `data-gok-zaman="2026-06-21T09:00:00Z"` verilirse o an (denetim ve deneme için).
  const zamanMs = () => {
    const o = kok.dataset.gokZaman;
    if (o) {
      const v = Date.parse(o);
      if (!Number.isNaN(v)) return v;
    }
    return Date.now();
  };

  // Palet renkleri (CSS değişkenlerinden): tema koda gömülmüyor, palet değişirse sahne de değişir.
  let taban: RGB = [150, 130, 92];
  let vurgu: RGB = [46, 122, 60];
  let toprak: RGB = [154, 91, 42];
  function paletiOku() {
    const st = getComputedStyle(kok);
    const zemin = renkOku(st.getPropertyValue('--zemin'), [239, 234, 219]);
    vurgu = renkOku(st.getPropertyValue('--vurgu'), vurgu);
    toprak = renkOku(st.getPropertyValue('--vurgu-2'), toprak);
    // Kireçtaşı: güneşte ağarmış taş (zemin) ile pişmiş toprak ve yaprak yeşilinin soluk karışımı
    taban = karis(karis(vurgu, toprak, 0.55), zemin, 0.5);
  }

  /** Kara yüzeylerinin o anki rengi: gündüz taban renk, gece koyu mavimsi; alçak güneşte sıcak. */
  function karaRengi(parlaklik = 1): RGB {
    const gece: RGB = [26, 34, 56];
    const gunduz = carp(taban, parlaklik);
    const sicak = renk.parilti;
    const isikli = karis(gunduz, [Math.min(255, gunduz[0] * 1.12), gunduz[1] * 0.96, gunduz[2] * 0.82], sicak);
    return karis(gece, isikli, 0.12 + 0.88 * renk.isik);
  }

  function boyutla() {
    dpr = Math.min(window.devicePixelRatio || 1, telefon ? 1.5 : 1.75);
    gen = window.innerWidth;
    yuk = window.innerHeight;
    for (const c of [tuval, gokK, uzakK, yakinK]) {
      c.width = Math.round(gen * dpr);
      c.height = Math.round(yuk * dpr);
    }
    gorunum = gorunumKur(gen, yuk);
    bulutlariKur();
    sonKurma = -1e9; // katmanlar yeniden çizilsin
  }

  // ---------------------------------------------------------------------------------------------
  // Katmanlar
  // ---------------------------------------------------------------------------------------------

  function gokCiz(c: CanvasRenderingContext2D, ms: number) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, gen, yuk);
    const u = gorunum.ufukY;
    // Gökyüzü: tepeden ufka. Ufka yakın katman daha açık (hava yolu uzun, mavi saçılıp azalıyor).
    const g = c.createLinearGradient(0, 0, 0, u);
    g.addColorStop(0, css(renk.tepe));
    g.addColorStop(0.55, css(karis(renk.tepe, renk.ufuk, 0.3)));
    g.addColorStop(1, css(renk.ufuk));
    c.fillStyle = g;
    c.fillRect(0, 0, gen, u + 2);
    c.fillStyle = css(renk.ufuk);
    c.fillRect(0, u, gen, yuk - u);

    // Yıldızlar (güneş ufkun yakınında ya da altındayken)
    if (gunesYuk < 0) {
      const n = gunSayisi(ms);
      for (const y of yildizlar) {
        const gor = yildizGorunurlugu(gunesYuk, y.kadir);
        if (gor <= 0.01) continue;
        const p = ufugaCevir(y.ra, y.dec, n, ayar.enlem, ayar.boylam);
        if (p.yuk < 0.5) continue;
        const kon = ekranaKoy({ yuk: p.yuk + kirilma(p.yuk), yon: p.yon }, gorunum);
        if (kon.x < -4 || kon.x > gen + 4 || kon.y < -4 || kon.y > u) continue;
        // Ufka yakın yıldız daha çok soluyor: ışığı kalın hava tabakasından geçiyor (sönüm)
        const sonum = 0.3 + 0.7 * yumusak(0, 14, p.yuk);
        const parlak = sinirla(0.28 + (5.9 - y.kadir) * 0.17, 0.2, 1);
        const r = 0.45 + Math.max(0, 5.4 - y.kadir) * 0.3;
        c.globalAlpha = gor * sonum * parlak;
        c.fillStyle = y.kadir < 1.2 ? 'rgb(255,248,232)' : 'rgb(235,240,255)';
        c.beginPath();
        c.arc(kon.x, kon.y, r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }

    // Güneşin çevresindeki aydınlık (aerosollerin ileri saçılması): ufka yakınken geniş ve turuncu
    const gor = gunesYuk + kirilma(gunesYuk);
    const s = ekranaKoy({ yuk: gor, yon: gunesYon }, gorunum);
    const guc = (0.18 + 0.82 * renk.parilti) * (0.35 + 0.65 * yumusak(-14, 6, gunesYuk));
    if (gunesYuk > -16) {
      const sicak = karis([255, 214, 150], [255, 150, 80], renk.parilti);
      const yaricap = yuk * (0.3 + 0.35 * renk.parilti);
      const hale = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, yaricap);
      hale.addColorStop(0, css(sicak, 0.62 * guc));
      hale.addColorStop(0.35, css(sicak, 0.2 * guc));
      hale.addColorStop(1, css(sicak, 0));
      c.fillStyle = hale;
      c.fillRect(0, 0, gen, u + 2);
    }
    // Güneşin kendisi: 0,53° açısal çap kadar disk + gözü kamaştıran çekirdek
    if (gor > -0.6) {
      const r = Math.max(2.2, 0.265 * gorunum.pikselDerece);
      const cekirdek = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, 3.2 * gorunum.pikselDerece);
      const gk = karis([255, 252, 238], [255, 214, 150], renk.parilti);
      cekirdek.addColorStop(0, css(gk, 0.95));
      cekirdek.addColorStop(0.25, css(gk, 0.4));
      cekirdek.addColorStop(1, css(gk, 0));
      c.fillStyle = cekirdek;
      c.beginPath();
      c.arc(s.x, s.y, 3.2 * gorunum.pikselDerece, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = css(karis([255, 255, 246], [255, 238, 200], renk.parilti));
      c.beginPath();
      c.arc(s.x, s.y, r, 0, Math.PI * 2);
      c.fill();
    }
    // Ufuk yakınında hava kalınlaşıyor: sis şeridi
    const sis = c.createLinearGradient(0, u - yuk * 0.1, 0, u);
    sis.addColorStop(0, css(renk.ufuk, 0));
    sis.addColorStop(1, css(renk.ufuk, 0.55));
    c.fillStyle = sis;
    c.fillRect(0, u - yuk * 0.1, gen, yuk * 0.1);
  }

  /** Sabit tohumlu tepe çizgisi: birkaç sinüsün toplamı. */
  function tepeCizgisi(tohum: number, genlik: number): (x: number) => number {
    const r = rastgele(tohum);
    const dalgalar = Array.from({ length: 4 }, (_, i) => ({ f: 1.3 + i * 1.9 + r() * 1.2, p: r() * 6.28, a: genlik / (1 + i * 0.9) }));
    return (x) => dalgalar.reduce((t, d) => t + d.a * Math.sin((x / gen) * Math.PI * 2 * d.f + d.p), 0);
  }

  function uzakCiz(c: CanvasRenderingContext2D) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, gen, yuk);
    const u = gorunum.ufukY;
    const ovaH = yuk * 0.16;
    // Ova: ufukta havanın rengine karışır, yaklaştıkça toprağın rengi
    const kara = karaRengi(1);
    const ova = c.createLinearGradient(0, u, 0, u + ovaH);
    ova.addColorStop(0, css(karis(kara, renk.ufuk, 0.7)));
    ova.addColorStop(1, css(karis(kara, renk.ufuk, 0.08)));
    c.fillStyle = ova;
    c.fillRect(0, u, gen, ovaH + 2);
    // Tarlalar: perspektifte ince şeritler (uzakta sık, yakında seyrek)
    const r = rastgele(77);
    for (let i = 0; i < 14; i++) {
      const t0 = Math.pow(i / 14, 1.7);
      const t1 = Math.pow((i + 1) / 14, 1.7);
      const ton = r();
      const tarla = karis(karis(kara, vurgu, 0.18 + 0.25 * ton), renk.ufuk, 0.5 * (1 - t0));
      c.fillStyle = css(tarla, 0.32 + 0.2 * ton);
      c.fillRect(0, u + t0 * ovaH, gen, Math.max(1, (t1 - t0) * ovaH - 1));
    }
    // Uzak tepeler: üç katman, uzaklaştıkça havaya karışıyor (hava perspektifi)
    const katmanlar = [
      { h: 0.075, g: 0.016, haze: 0.74, tohum: 3 },
      { h: 0.052, g: 0.014, haze: 0.56, tohum: 9 },
      { h: 0.03, g: 0.01, haze: 0.38, tohum: 21 },
    ];
    for (const k of katmanlar) {
      const f = tepeCizgisi(k.tohum, yuk * k.g);
      const renkT = karis(karaRengi(0.92), renk.ufuk, k.haze);
      c.fillStyle = css(renkT);
      c.beginPath();
      c.moveTo(0, u + 2);
      for (let x = 0; x <= gen + 6; x += 6) c.lineTo(x, u - yuk * k.h + f(x));
      c.lineTo(gen, u + 2);
      c.closePath();
      c.fill();
    }
  }

  function yakinCiz(c: CanvasRenderingContext2D) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, gen, yuk);
    const r = rastgele(5);
    const ust = yuk * 0.86;
    const f = tepeCizgisi(41, yuk * 0.018);
    const yakinRenk = karaRengi(0.9);
    // Işık: üst yüzler gökten (güneşin yüksekliğiyle), yan yüzler güneşten (yönle) alıyor
    const sinH = Math.sin(Math.max(0, gunesYuk) * RAD);
    const goreli = ((gunesYon - 180 + 540) % 360) - 180; // −180…180, doğu −, batı +
    const yanKuvvet = renk.isik * sinH * 0.5;
    const ambiyans = 0.38 + 0.4 * renk.isik;
    const ustParlak = ambiyans + 0.5 * sinH * renk.isik + 0.12;
    const solYuz = ambiyans + yanKuvvet * sinterle(-goreli);
    const sagYuz = ambiyans + yanKuvvet * sinterle(goreli);

    // Sırt gövdesi
    c.fillStyle = css(carp(yakinRenk, ambiyans * 0.9));
    c.beginPath();
    c.moveTo(0, yuk);
    for (let x = 0; x <= gen + 8; x += 8) c.lineTo(x, ust + f(x));
    c.lineTo(gen, yuk);
    c.closePath();
    c.fill();

    // Kireçtaşı blokları: üst yüzü açık, yan yüzleri güneşe göre
    const blokSayisi = Math.round(gen / 70);
    for (let i = 0; i < blokSayisi; i++) {
      const bx = (i / blokSayisi) * gen + (r() - 0.5) * 50;
      const bw = 50 + r() * 90;
      const bh = 16 + r() * 34;
      const by = ust + f(bx) + 6 + r() * (yuk - ust) * 0.55;
      const e = bh * 0.55;
      // üst yüz
      c.fillStyle = css(carp(yakinRenk, ustParlak));
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(bx + bw, by);
      c.lineTo(bx + bw - e * 0.5, by - e * 0.55);
      c.lineTo(bx + e * 0.4, by - e * 0.55);
      c.closePath();
      c.fill();
      // ön yüz (güneşe dönük yan, ortalama aydınlık)
      c.fillStyle = css(carp(yakinRenk, (solYuz + sagYuz) * 0.5 * (0.9 + r() * 0.15)));
      c.fillRect(bx, by, bw, bh);
      // katman çizgileri: kireçtaşının tabakalanması
      c.strokeStyle = css(carp(yakinRenk, 0.55), 0.35);
      c.lineWidth = 1;
      for (let j = 1; j < 3; j++) {
        c.beginPath();
        c.moveTo(bx + 1, by + (bh * j) / 3 + (r() - 0.5) * 2);
        c.lineTo(bx + bw - 1, by + (bh * j) / 3 + (r() - 0.5) * 2);
        c.stroke();
      }
      // güneşe bakan yan yüz
      const sol = goreli < 0; // güneş solda (doğuda) ise bloğun sol yanı aydınlık
      c.fillStyle = css(carp(yakinRenk, sol ? solYuz : sagYuz));
      c.beginPath();
      if (sol) {
        c.moveTo(bx, by);
        c.lineTo(bx + e * 0.4, by - e * 0.55);
        c.lineTo(bx + e * 0.4, by - e * 0.55 + bh);
        c.lineTo(bx, by + bh);
      } else {
        c.moveTo(bx + bw, by);
        c.lineTo(bx + bw - e * 0.5, by - e * 0.55);
        c.lineTo(bx + bw - e * 0.5, by - e * 0.55 + bh);
        c.lineTo(bx + bw, by + bh);
      }
      c.closePath();
      c.fill();
    }
    // Sırtın üst kenarı güneşe doğru parlıyor
    c.strokeStyle = css(karis(carp(yakinRenk, ustParlak), [255, 236, 190], renk.parilti * 0.7), 0.7);
    c.lineWidth = 1.5;
    c.beginPath();
    for (let x = 0; x <= gen + 8; x += 8) (x === 0 ? c.moveTo : c.lineTo).call(c, x, ust + f(x));
    c.stroke();
  }

  /** −1…1 arası bir yönü 0…1 aydınlığa çevirir (güneşe dönük yüz 1). */
  function sinterle(goreliDerece: number) {
    return sinirla(0.5 + 0.5 * Math.sin(goreliDerece * RAD * 0.8), 0, 1);
  }

  // ---------------------------------------------------------------------------------------------
  // Bulutlar ve gölgeleri (her karede)
  // ---------------------------------------------------------------------------------------------

  function bulutlariKur() {
    const r = rastgele(31);
    const adet = telefon ? 5 : 8;
    bulutlar = Array.from({ length: adet }, (_, i) => {
      const gn = 0.12 + r() * 0.16;
      const puf = Array.from({ length: 7 }, (_, j) => ({
        // Tüm değerler resmin genişliğine oran; puf resmin kenarından taşmasın diye aralıklar dar tutuldu
        dx: (j / 6 - 0.5) * 0.5 + (r() - 0.5) * 0.1,
        dy: -Math.sin((j / 6) * Math.PI) * 0.1 * r() - r() * 0.02,
        r: 0.07 + r() * 0.06 + Math.sin((j / 6) * Math.PI) * 0.05,
      }));
      return { x0: (i + r() * 0.6) / adet, yuk: 14 + r() * 36, gen: gn, hiz: 4 + r() * 8, yakin: r(), puflar: puf, sprite: null, spW: 0, spH: 0 };
    });
  }

  /** Bulut resimlerini güncel ışığa göre bir kez çizer (karelerde sadece yerleştirilir). */
  function bulutResimleri() {
    const gunduzAlfa = 0.05 + 0.8 * renk.isik;
    const beyaz = karis([248, 248, 244], renk.ufuk, renk.parilti * 0.55);
    const golge = karis(carp(beyaz, 0.72), renk.tepe, 0.25);
    for (const b of bulutlar) {
      const w = Math.max(110, b.gen * gen * 1.45);
      const h = w * 0.62;
      b.spW = w;
      b.spH = h;
      const sp = b.sprite ?? yeniTuval();
      sp.width = Math.ceil(w * dpr);
      sp.height = Math.ceil(h * dpr);
      const c = sp.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      for (const p of b.puflar) {
        const cx = w * (0.5 + p.dx);
        const cy = h * 0.58 + w * p.dy;
        const rr = w * p.r;
        const g = c.createRadialGradient(cx, cy - rr * 0.25, 0, cx, cy, rr);
        g.addColorStop(0, css(beyaz, 0.9 * gunduzAlfa));
        g.addColorStop(0.6, css(karis(beyaz, golge, 0.5), 0.6 * gunduzAlfa));
        g.addColorStop(1, css(golge, 0));
        c.fillStyle = g;
        c.beginPath();
        c.arc(cx, cy, rr, 0, Math.PI * 2);
        c.fill();
      }
      b.sprite = sp;
    }
  }

  function buluttaCiz(t: number) {
    const m = 200;
    const gec = gen + 2 * m;
    for (const b of bulutlar) {
      if (!b.sprite) continue;
      const x = ((b.x0 * gec + t * b.hiz) % gec) - m - b.spW / 2;
      const y = gorunum.ufukY - b.yuk * gorunum.pikselDerece - b.spH / 2;
      ctx!.drawImage(b.sprite, x, y, b.spW, b.spH);
    }
  }

  function golgeCiz(t: number) {
    if (gunesYuk < 3 || renk.isik < 0.2) return;
    const u = gorunum.ufukY;
    const ovaH = yuk * 0.16;
    const goreli = ((gunesYon - 180 + 540) % 360) - 180;
    // Gölge güneşin tersine düşer; güneş alçaldıkça uzar (1/tan yüksekliği)
    const kayma = -Math.sin(goreli * RAD) * Math.min(3.5, 1 / Math.tan(Math.max(gunesYuk, 8) * RAD)) * gen * 0.05;
    const alfa = 0.17 * Math.sin(gunesYuk * RAD) * renk.isik;
    const m = 200;
    const gec = gen + 2 * m;
    ctx!.save();
    ctx!.beginPath();
    ctx!.rect(0, u, gen, ovaH);
    ctx!.clip();
    for (const b of bulutlar) {
      const x = ((b.x0 * gec + t * b.hiz) % gec) - m + kayma;
      // Yakındaki bulutun gölgesi ekranda aşağıda ve daha büyük (perspektif)
      const d = 0.15 + 0.85 * b.yakin;
      const y = u + ovaH * d;
      const w = b.spW * (0.5 + 0.9 * d);
      const h = ovaH * (0.12 + 0.3 * d);
      const g = ctx!.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(20,28,16,${alfa})`);
      g.addColorStop(0.7, `rgba(20,28,16,${alfa * 0.5})`);
      g.addColorStop(1, 'rgba(20,28,16,0)');
      ctx!.save();
      ctx!.translate(x, y);
      ctx!.scale(w / 2, h / 2);
      ctx!.fillStyle = g;
      ctx!.beginPath();
      ctx!.arc(0, 0, 1, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.restore();
    }
    ctx!.restore();
  }

  // ---------------------------------------------------------------------------------------------
  // Güncelleme ve çizim
  // ---------------------------------------------------------------------------------------------

  function etiketleVeYazi() {
    const durum = renk.isik > 0.7 ? 'gunduz' : renk.isik > 0.12 ? 'alacakaranlik' : 'gece';
    kok.dataset.gok = durum;
    if (yazi) {
      const yonAd = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'][Math.round(gunesYon / 45) % 8];
      yazi.textContent =
        gunesYuk > -0.8
          ? `${ayar.ad} · şu an güneş ufkun ${Math.round(gunesYuk)}° üstünde, yön ${Math.round(gunesYon)}° (${yonAd})`
          : `${ayar.ad} · şu an güneş ufkun ${Math.round(-gunesYuk)}° altında`;
    }
  }

  function katmanlariKur(ms: number) {
    paletiOku();
    const k = gunesKonumu(ms, ayar.enlem, ayar.boylam);
    gunesYuk = k.yuk;
    gunesYon = k.yon;
    renk = gokRengi(gunesYuk);
    etiketleVeYazi();
    gokCiz(gokK.getContext('2d')!, ms);
    uzakCiz(uzakK.getContext('2d')!);
    yakinCiz(yakinK.getContext('2d')!);
    bulutResimleri();
    sonKurma = performance.now();
  }

  function tazele(t: number) {
    const ms = zamanMs();
    const anahtar = kok.dataset.gokZaman ?? '';
    if (performance.now() - sonKurma > YENILE_MS || anahtar !== sonZamanAnahtari) {
      sonZamanAnahtari = anahtar;
      katmanlariKur(ms);
    }
    const c = ctx!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, tuval.width, tuval.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.drawImage(gokK, 0, 0, gen, yuk);
    buluttaCiz(t);
    c.drawImage(uzakK, 0, 0, gen, yuk);
    golgeCiz(t);
    c.drawImage(yakinK, 0, 0, gen, yuk);
  }

  const calismali = () => animAcik() && !document.hidden && !oldu;
  const baslangic = performance.now();
  // Animasyon kapalıyken çizilen tek karede bulutlar hoş bir yerde dursun
  const DURAN_T = 60;

  function kare(simdi: number) {
    kareId = calismali() ? requestAnimationFrame(kare) : 0;
    if (simdi - sonKare < KARE_MS) return;
    sonKare = simdi;
    tazele((performance.now() - baslangic) / 1000);
  }

  function uyandir() {
    if (oldu) return;
    if (calismali()) {
      if (!kareId) kareId = requestAnimationFrame(kare);
    } else {
      if (kareId) cancelAnimationFrame(kareId);
      kareId = 0;
      // Durmuş sahne de güncel olsun (animasyon kapalıysa tek kare)
      if (!document.hidden) tazele(DURAN_T);
    }
  }

  let yenidenBoyut = 0;
  const boyutDinle = () => {
    clearTimeout(yenidenBoyut);
    yenidenBoyut = window.setTimeout(() => {
      boyutla();
      uyandir();
      if (!kareId && !oldu) tazele(DURAN_T);
    }, 120);
  };
  const gorunurluk = () => uyandir();
  window.addEventListener('resize', boyutDinle);
  document.addEventListener('visibilitychange', gorunurluk);
  ayarDegisince(gorunurluk);

  boyutla();
  katmanlariKur(zamanMs());
  tazele(DURAN_T);
  uyandir();

  ayrilirkenYap(() => {
    oldu = true;
    if (kareId) cancelAnimationFrame(kareId);
    kareId = 0;
    clearTimeout(yenidenBoyut);
    window.removeEventListener('resize', boyutDinle);
    document.removeEventListener('visibilitychange', gorunurluk);
    window.removeEventListener('uzayli:ayar', gorunurluk);
    delete kok.dataset.gok;
  });
}
