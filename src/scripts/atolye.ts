// ATÖLYE sahnesi (v0.17.0): bir devre kartının bakır izleri. Canvas 2B.
//
// Düzen tohumlu rastgeleyle üretilir, yani her açılışta aynıdır. Izgara üstünde düğümler (ped) seçilir;
// komşu düğümler yatay/dikey/45° parçalarla bağlanır (gerçek kart izleri 90° köşe yapmaz).
// Sabit katman (izler, pedler, via'lar) bir kez ara tuvale çizilir. Her karede yalnız atımlar ve yanan pedler çizilir.
// Atım: bir yol boyunca sabit hızda yürüyen kısa, kuyruklu ışık; yolun sonundaki ped varışta yanıp söner.
// Hiçbir şey yol dışında hareket etmez: akım izden başka yerden akmaz.
import { animAcik } from './ayarlar.js';
import { ayrilirkenYap } from './sayfa';

function rastgeleUret(tohum: number) {
  let a = tohum;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Dugum {
  x: number;
  y: number;
  /** ped ya da via */
  tur: 'ped' | 'via';
  komsu: number[];
  /** son varış zamanı (sn), yanma için */
  vardi: number;
}
interface Atim {
  yol: { x: number; y: number }[];
  uzunluklar: number[];
  toplam: number;
  /** yolun başından konum (px) */
  s: number;
  hiz: number;
  son: number;
  vardiIsaret?: boolean;
}

const HUCRE = 56; // ızgara adımı (px)
const KUYRUK = 70; // atım kuyruğu (px)

export function atolyeKur(tuval: HTMLCanvasElement): void {
  const c = tuval.getContext('2d');
  if (!c) return;
  const stil = () => getComputedStyle(document.body);
  let w = 0;
  let h = 0;
  let dpr = 1;
  let dugumler: Dugum[] = [];
  let atimlar: Atim[] = [];
  let sabit: HTMLCanvasElement | null = null;
  let bakir = '#c88a4a';
  let vurgu = '#7dd3fc';
  let calisiyor = false;
  let kare = 0;
  let onceki = 0;
  let zaman = 0;
  let gorunur = true;
  let sonrakiAtim = 0;
  const rnd = rastgeleUret(4242);

  function renkleriOku() {
    const s = stil();
    bakir = s.getPropertyValue('--sicak').trim() || bakir;
    vurgu = s.getPropertyValue('--vurgu').trim() || vurgu;
  }

  function duzenKur() {
    const r = rastgeleUret(1717);
    const sut = Math.ceil(w / HUCRE) + 1;
    const sat = Math.ceil(h / HUCRE) + 1;
    const id = (i: number, j: number) => j * sut + i;
    dugumler = [];
    const var_: boolean[] = [];
    for (let j = 0; j < sat; j++) {
      for (let i = 0; i < sut; i++) {
        const varMi = r() < 0.34;
        var_.push(varMi);
        dugumler.push({ x: i * HUCRE, y: j * HUCRE, tur: r() < 0.2 ? 'via' : 'ped', komsu: [], vardi: -10 });
      }
    }
    // Bağlantılar: sağ, aşağı ve iki çapraz komşuya, rastgele uzaklığa kadar boş hücrelerden geçerek.
    const yonler: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (let j = 0; j < sat; j++) {
      for (let i = 0; i < sut; i++) {
        if (!var_[id(i, j)]) continue;
        for (const [di, dj] of yonler) {
          if (r() > 0.55) continue;
          for (let k = 1; k <= 4; k++) {
            const ii = i + di * k;
            const jj = j + dj * k;
            if (ii < 0 || jj < 0 || ii >= sut || jj >= sat) break;
            if (var_[id(ii, jj)]) {
              dugumler[id(i, j)].komsu.push(id(ii, jj));
              dugumler[id(ii, jj)].komsu.push(id(i, j));
              break;
            }
          }
        }
      }
    }
    // Kullanılmayan düğümleri ele: yalnız bağlantısı olanlar kalır.
    const kalan = dugumler.map((d) => d.komsu.length > 0);
    const yeni: number[] = [];
    let n = 0;
    dugumler.forEach((_, k) => (yeni[k] = kalan[k] ? n++ : -1));
    dugumler = dugumler.filter((_, k) => kalan[k]).map((d) => ({ ...d, komsu: d.komsu.map((q) => yeni[q]).filter((q) => q >= 0) }));
  }

  function sabitCiz() {
    sabit = document.createElement('canvas');
    sabit.width = Math.round(w * dpr);
    sabit.height = Math.round(h * dpr);
    const s = sabit.getContext('2d')!;
    s.scale(dpr, dpr);
    s.lineCap = 'round';
    // İzler
    s.strokeStyle = bakir;
    s.globalAlpha = 0.22;
    s.lineWidth = 2;
    dugumler.forEach((d, k) => {
      for (const q of d.komsu) {
        if (q < k) continue;
        const e = dugumler[q];
        s.beginPath();
        s.moveTo(d.x, d.y);
        // 45° dönüş: önce çaprazla en yakın eksene hizalan, sonra düz git (tek bir 45° köşe).
        const dx = e.x - d.x;
        const dy = e.y - d.y;
        if (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) {
          s.lineTo(e.x, e.y);
        } else {
          const m = Math.min(Math.abs(dx), Math.abs(dy));
          s.lineTo(d.x + Math.sign(dx) * m, d.y + Math.sign(dy) * m);
          s.lineTo(e.x, e.y);
        }
        s.stroke();
      }
    });
    // Pedler ve via'lar
    s.globalAlpha = 0.45;
    for (const d of dugumler) {
      s.beginPath();
      if (d.tur === 'ped') {
        s.arc(d.x, d.y, 5.5, 0, Math.PI * 2);
        s.fillStyle = bakir;
        s.fill();
        s.globalAlpha = 0.9;
        s.fillStyle = '#05080f';
        s.beginPath();
        s.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
        s.fill();
        s.globalAlpha = 0.45;
      } else {
        s.arc(d.x, d.y, 3.4, 0, Math.PI * 2);
        s.strokeStyle = bakir;
        s.lineWidth = 1.4;
        s.stroke();
      }
    }
    s.globalAlpha = 1;
  }

  /** Düğümden başlayıp izi takip eden rastgele bir yol (geri dönmeden). */
  function yolSec(): Atim | null {
    if (!dugumler.length) return null;
    let k = Math.floor(rnd() * dugumler.length);
    let onceki_ = -1;
    const yol = [{ x: dugumler[k].x, y: dugumler[k].y }];
    const adimlar = 2 + Math.floor(rnd() * 4);
    for (let a = 0; a < adimlar; a++) {
      const adaylar = dugumler[k].komsu.filter((q) => q !== onceki_);
      if (!adaylar.length) break;
      const q = adaylar[Math.floor(rnd() * adaylar.length)];
      const d = dugumler[k];
      const e = dugumler[q];
      const dx = e.x - d.x;
      const dy = e.y - d.y;
      if (!(dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy))) {
        const m = Math.min(Math.abs(dx), Math.abs(dy));
        yol.push({ x: d.x + Math.sign(dx) * m, y: d.y + Math.sign(dy) * m });
      }
      yol.push({ x: e.x, y: e.y });
      onceki_ = k;
      k = q;
    }
    if (yol.length < 2) return null;
    const uzunluklar: number[] = [];
    let toplam = 0;
    for (let i = 1; i < yol.length; i++) {
      const l = Math.hypot(yol[i].x - yol[i - 1].x, yol[i].y - yol[i - 1].y);
      uzunluklar.push(l);
      toplam += l;
    }
    return { yol, uzunluklar, toplam, s: 0, hiz: 90 + rnd() * 50, son: k };
  }

  function konum(a: Atim, s: number): { x: number; y: number } {
    let kalan = Math.max(0, Math.min(a.toplam, s));
    for (let i = 0; i < a.uzunluklar.length; i++) {
      if (kalan <= a.uzunluklar[i]) {
        const t = a.uzunluklar[i] ? kalan / a.uzunluklar[i] : 0;
        return { x: a.yol[i].x + (a.yol[i + 1].x - a.yol[i].x) * t, y: a.yol[i].y + (a.yol[i + 1].y - a.yol[i].y) * t };
      }
      kalan -= a.uzunluklar[i];
    }
    const son = a.yol[a.yol.length - 1];
    return { x: son.x, y: son.y };
  }

  function ciz(dt: number) {
    zaman += dt;
    c!.setTransform(dpr, 0, 0, dpr, 0, 0);
    c!.clearRect(0, 0, w, h);
    if (sabit) {
      c!.save();
      c!.setTransform(1, 0, 0, 1, 0, 0);
      c!.drawImage(sabit, 0, 0);
      c!.restore();
    }
    c!.lineCap = 'round';
    c!.lineJoin = 'round';
    c!.strokeStyle = vurgu;
    for (const a of atimlar) {
      a.s += a.hiz * dt;
      // Kuyruk: baştan geriye doğru kısa parçalarla, sönerek.
      const adim = 6;
      for (let o = 0; o < KUYRUK; o += adim) {
        const s0 = Math.min(a.s - o, a.toplam);
        const s1 = Math.min(a.s - o - adim, a.toplam);
        if (s0 < 0) break;
        const p0 = konum(a, s0);
        const p1 = konum(a, Math.max(0, s1));
        c!.globalAlpha = 0.85 * (1 - o / KUYRUK) * (1 - o / KUYRUK);
        c!.lineWidth = 2.2;
        c!.beginPath();
        c!.moveTo(p0.x, p0.y);
        c!.lineTo(p1.x, p1.y);
        c!.stroke();
      }
      if (!a.vardiIsaret && a.s >= a.toplam) {
        a.vardiIsaret = true;
        dugumler[a.son].vardi = zaman;
      }
    }
    atimlar = atimlar.filter((a) => a.s < a.toplam + KUYRUK);
    // Varış: ped yanar (≈ 1,2 sn'de söner). Fiziksel anlam: akım padde yük topladı.
    c!.fillStyle = vurgu;
    for (const d of dugumler) {
      const yas = zaman - d.vardi;
      if (yas < 0 || yas > 1.2) continue;
      const g = (1 - yas / 1.2) ** 2;
      c!.globalAlpha = 0.9 * g;
      c!.beginPath();
      c!.arc(d.x, d.y, d.tur === 'ped' ? 5.5 : 3.4, 0, Math.PI * 2);
      c!.fill();
    }
    c!.globalAlpha = 1;
    sonrakiAtim -= dt;
    if (sonrakiAtim <= 0 && atimlar.length < 7) {
      const a = yolSec();
      if (a) atimlar.push(a);
      sonrakiAtim = 0.6 + rnd() * 1.4;
    }
  }

  function boyutla() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    tuval.width = Math.round(w * dpr);
    tuval.height = Math.round(h * dpr);
    renkleriOku();
    duzenKur();
    sabitCiz();
    atimlar = [];
    ciz(0);
  }

  function dongu(t: number) {
    kare = 0;
    if (!calisiyor) return;
    const dt = Math.min(0.05, onceki ? (t - onceki) / 1000 : 0);
    onceki = t;
    ciz(dt);
    kare = requestAnimationFrame(dongu);
  }
  function baslat() {
    if (calisiyor || !animAcik() || document.hidden || !gorunur) return;
    calisiyor = true;
    onceki = 0;
    kare = requestAnimationFrame(dongu);
  }
  function durdur() {
    calisiyor = false;
    if (kare) cancelAnimationFrame(kare);
    kare = 0;
  }

  boyutla();
  const yeniden = () => {
    durdur();
    boyutla();
    baslat();
  };
  window.addEventListener('resize', yeniden);
  const gorunurluk = () => (document.hidden ? durdur() : baslat());
  document.addEventListener('visibilitychange', gorunurluk);
  const g = new IntersectionObserver((e) => {
    gorunur = e[e.length - 1]?.isIntersecting ?? true;
    gorunur ? baslat() : durdur();
  });
  g.observe(tuval);
  const ayarDinle = () => {
    if (animAcik()) baslat();
    else {
      durdur();
      ciz(0);
    }
  };
  window.addEventListener('uzayli:ayar', ayarDinle);
  baslat();

  ayrilirkenYap(() => {
    durdur();
    window.removeEventListener('resize', yeniden);
    document.removeEventListener('visibilitychange', gorunurluk);
    g.disconnect();
    window.removeEventListener('uzayli:ayar', ayarDinle);
  });
}
