// TÜREV SAHNESİ (v0.36). Çizim ve etkileşim; koreografi turevDurum.ts'te.
//
// 0 kesen · 1 yakınlaştır (eğri düzleşir, eğim teğetin eğimi) · 2 köşe (|x| düzleşmez) · 3 türev eğrisi.
// "Kendin dene": kendi fonksiyonun; x'i sürükle, yakınlaştırmayı sen ayarla, türev izini aç.
import { sahneKabugu, type SahneFabrikasi, type Baglam } from './sahneKabugu.ts';
import { Kamera, carpanYaz } from './gorunum.ts';
import { kis01 } from './zaman.ts';
import { izgaraCiz, yolCiz, egriParcalari, nokta, yazi, hudKutu, seffaf, type Renk } from './kalem.ts';
import { turevDurum, f1, df1, kesenEgim, PX, PY, SX0, HPX, KAYMA_A, KAYMA_B, SERIT_Y, SERIT_OLCEK } from './turevDurum.ts';
import { fonksiyonlariDerle, type F } from '../tezgah/fonksiyon';

const virgul = (v: number, n: number) => v.toFixed(n).replace('-', '−').replace('.', ',');
const ust = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** 0,0042 → 4,2·10⁻³. Çok küçük h'ler okunabilsin. */
function kucukYaz(v: number): string {
  if (v >= 0.001) return virgul(v, v >= 0.1 ? 3 : 4);
  const e = Math.floor(Math.log10(v));
  const m = v / 10 ** e;
  const us = String(-e)
    .split('')
    .map((d) => ust[+d])
    .join('');
  return `${virgul(m, 1)}·10⁻${us}`;
}
/** Eğim L'ye ne kadar yakınsa o kadar basamak yaz: değişim görünsün. */
const egimYaz = (m: number, L: number) => virgul(m, Math.min(9, Math.max(2, Math.ceil(-Math.log10(Math.abs(m - L) + 1e-12)) + 1)));

interface Serbest {
  f: F;
  df: F;
  x: number;
  /** Kaydırıcı 0..1000: log ölçekli büyütme. */
  zoomKay: number;
  iz: boolean;
}
const zoomDeger = (kay: number) => 0.1 * Math.pow(1e7, kay / 1000);

const fabrika: SahneFabrikasi = (kok, bag) => {
  const k = new Kamera();
  const zaman = bag.zaman;
  const bas = zaman.basla;
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;

  let serbest: Serbest | null = null;
  let kaymaKul: number | null = null;
  let sonDurum: ReturnType<typeof turevDurum> | null = null;

  // ------------------------------------------------------------------------------------------
  //  Çizim parçaları
  // ------------------------------------------------------------------------------------------
  function dogru(c: CanvasRenderingContext2D, px: number, py: number, egim: number, renk: string, kalin: number, alfa: number, kesik?: number[], yari?: number) {
    if (alfa <= 0 || !Number.isFinite(egim)) return;
    const w = k.w;
    const x0 = yari === undefined ? -20 : px - yari;
    const x1 = yari === undefined ? w + 20 : px + yari;
    c.save();
    c.globalAlpha = alfa;
    c.strokeStyle = renk;
    c.lineWidth = kalin;
    c.lineCap = 'round';
    if (kesik) c.setLineDash(kesik);
    c.beginPath();
    c.moveTo(x0, py - egim * (x0 - px));
    c.lineTo(x1, py - egim * (x1 - px));
    c.stroke();
    c.restore();
  }

  function olcekEtiketi(c: CanvasRenderingContext2D, r: Renk, z: number) {
    if (z < 3) return;
    const alfa = kis01((z - 3) / 3);
    const s = `büyütme: ×${carpanYaz(z).replace('×', '')}`;
    c.save();
    c.font = '17px "Patrick Hand", sans-serif';
    const wT = c.measureText(s).width;
    c.globalAlpha = alfa;
    c.fillStyle = 'rgba(6,16,50,0.82)';
    c.strokeStyle = 'rgba(206,220,255,0.28)';
    c.beginPath();
    c.roundRect(14, 14, wT + 22, 32, 6);
    c.fill();
    c.stroke();
    c.fillStyle = r.kalem;
    c.textBaseline = 'middle';
    c.fillText(s, 25, 31);
    c.restore();
  }

  /** Türev şeridi: x ekseni üst grafikle ortak, f′ ayrı ölçekte. */
  function seritCiz(c: CanvasRenderingContext2D, r: Renk, alfa: number, x: number, df: (x: number) => number, a: number, bb: number, yb: number, olcek: number) {
    const w = k.w;
    const h = k.h;
    c.save();
    c.globalAlpha = alfa;
    c.fillStyle = 'rgba(8,22,62,0.97)';
    c.fillRect(0, yb - 150, w, h - (yb - 150));
    c.strokeStyle = 'rgba(206,220,255,0.3)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(0, yb - 150);
    c.lineTo(w, yb - 150);
    c.stroke();
    // sıfır çizgisi
    c.strokeStyle = seffaf(r.kalem, 0.55);
    c.beginPath();
    c.moveTo(0, yb);
    c.lineTo(w, yb);
    c.stroke();
    c.restore();
    yazi(c, "f′(x) = eğim", 16, yb - 126, { renk: r.gradyan, alfa, boyut: 19 });
    yazi(c, '0', 12, yb + 17, { renk: r.soluk, alfa, boyut: 15, sayi: true });
    // iz: a'dan x'e
    const n = 140;
    const parca: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = a + ((x - a) * i) / n;
      parca.push([k.X(t), yb - df(t) * olcek]);
    }
    if (parca.length > 1) yolCiz(c, [parca], { renk: r.gradyan, kalin: 3.4, alfa });
    const px = k.X(x);
    const py = yb - df(x) * olcek;
    // P'den şeride iniş: aynı x
    c.save();
    c.globalAlpha = 0.5 * alfa;
    c.setLineDash([4, 6]);
    c.strokeStyle = r.soluk;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(px, 0);
    c.lineTo(px, py);
    c.stroke();
    c.restore();
    nokta(c, px, py, 7, r.gradyan, r, false, alfa);
    void bb;
  }

  // ------------------------------------------------------------------------------------------
  //  Hikâye çizimi
  // ------------------------------------------------------------------------------------------
  function ciz(c: CanvasRenderingContext2D, b: Baglam): boolean {
    const r = b.renk;
    const { w, h } = b;
    k.boyutla(w, h);
    if (serbest) return cizSerbest(c, b);
    const T = zaman.T;
    const d = turevDurum(T, bas, w, h);
    sonDurum = d;
    k.ayarla(d.kam);
    const sx = k.d.sx;

    izgaraCiz(c, k, r, { xAd: 'x', yAd: 'y' });

    const yb = h * SERIT_Y;
    const kayX = kaymaKul ?? d.kayma.x;

    // Şerit altında kalan kısımda eğri kesilsin (perde 3)
    c.save();
    if (d.perde === 3 && d.kayma.serit > 0) {
      c.beginPath();
      c.rect(0, 0, w, (yb - 150) * 1 + (1 - d.kayma.serit) * (h - (yb - 150)));
      c.clip();
    }
    if (d.kub.alfa > 0.005) yolCiz(c, egriParcalari(f1, k), { renk: r.kalem, kalin: 3.4, ilerleme: d.kub.kalem, alfa: d.kub.alfa, uc: d.kub.kalem < 1 });
    if (d.mut.alfa > 0.005) {
      yolCiz(c, egriParcalari(Math.abs, k), { renk: r.kalem, kalin: 3.4, alfa: d.mut.alfa });
      if (d.kose.alfa > 0.01) {
        yolCiz(c, egriParcalari((x) => (x < 0 ? -x : NaN), k), { renk: r.gradyan, kalin: 4.4, alfa: d.kose.alfa });
        yolCiz(c, egriParcalari((x) => (x > 0 ? x : NaN), k), { renk: r.secili, kalin: 4.4, alfa: d.kose.alfa });
      }
    }
    c.restore();

    // P (perde 0–2'de sabit nokta)
    const xP = k.X(PX);
    const yP = k.Y(PY);
    // teğet ve kesen
    if (d.teget > 0.01) {
      dogru(c, xP, yP, df1(PX), r.sonuc, 7, 0.28 * d.teget);
      dogru(c, xP, yP, df1(PX), r.sonuc, 2.4, d.teget, [9, 7]);
    }
    if (d.kesen.alfa > 0.01) {
      const hm = d.kesen.h;
      const m = kesenEgim(hm);
      dogru(c, xP, yP, m, r.gradyan, 3, d.kesen.alfa);
      // Q: x ekseninde h kadar sağda, eğri üzerinde
      const qx = k.X(PX + hm);
      const qy = yP - m * (qx - xP);
      nokta(c, qx, qy, 6.5, r.secili, r, false, d.kesen.alfa);
      yazi(c, 'Q', qx + 14, qy + 24, { renk: r.secili, alfa: d.kesen.alfa });
      // h: P ile Q arasındaki yatay boy
      c.save();
      c.globalAlpha = 0.8 * d.kesen.alfa;
      c.strokeStyle = r.soluk;
      c.lineWidth = 1.6;
      c.setLineDash([3, 5]);
      c.beginPath();
      c.moveTo(xP, yP);
      c.lineTo(qx, yP);
      c.lineTo(qx, qy);
      c.stroke();
      c.restore();
    }
    if (d.p.alfa > 0.01 && (T < bas[2] || d.kub.alfa > 0.01) && d.perde !== 3) {
      nokta(c, xP, yP, 7.5, r.kalem, r, false, d.p.alfa * (d.perde === 2 ? d.kub.alfa : 1));
      yazi(c, 'P', xP + 14, yP + 28, { renk: r.kalem, alfa: d.p.alfa * (d.perde === 2 ? d.kub.alfa : 1) });
    }

    // köşe: iki yandan iki nokta
    if (d.kose.alfa > 0.01 && d.perde === 2) {
      const o = k.X(0);
      const oy = k.Y(0);
      nokta(c, o - d.kose.hpx, oy - d.kose.hpx, 6.5, r.gradyan, r, false, d.kose.alfa);
      nokta(c, o + d.kose.hpx, oy - d.kose.hpx, 6.5, r.secili, r, false, d.kose.alfa);
      nokta(c, o, oy, 7.5, r.kalem, r, false, d.kose.alfa);
      yazi(c, 'soldan eğim −1', o - d.kose.hpx - 22, oy - d.kose.hpx + 40, { renk: r.gradyan, alfa: d.kose.alfa, hiza: 'right' });
      yazi(c, 'sağdan eğim +1', o + d.kose.hpx + 22, oy - d.kose.hpx + 40, { renk: r.secili, alfa: d.kose.alfa });
      yazi(c, 'iki yan farklı: tek bir eğim yok, türev yok', w / 2, h - 36, { renk: r.rotasyonel, hiza: 'center', alfa: d.kose.yok, boyut: 24 });
    }

    // perde 3: P kayar, teğet döner, eğimler iz bırakır
    if (d.perde === 3 && d.kayma.alfa > 0.01) {
      const a = d.kayma.alfa;
      const x = kayX;
      const px = k.X(x);
      const py = k.Y(f1(x));
      const m = df1(x);
      c.save();
      c.beginPath();
      c.rect(0, 0, w, yb - 150);
      c.clip();
      dogru(c, px, py, m, r.sonuc, 3.4, a, undefined, 130);
      c.restore();
      nokta(c, px, py, 7.5, r.kalem, r, false, a);
      seritCiz(c, r, d.kayma.serit, x, df1, KAYMA_A, KAYMA_B, yb, SERIT_OLCEK);
      hudKutu(
        c,
        14,
        h - 14 - 3 * 26 - 16 + 0,
        [
          { et: 'x', deger: virgul(x, 2), renk: r.kalem },
          { et: 'eğim f′(x)', deger: virgul(m, 2), renk: r.gradyan },
        ],
        r,
        d.kayma.serit,
      );
    }

    // HUD: kesen
    if (d.kesen.alfa > 0.05 && d.perde < 2) {
      const L = df1(PX);
      const m = kesenEgim(d.kesen.h);
      const satirlar = [
        { et: 'h (P ile Q arası)', deger: kucukYaz(d.kesen.h), renk: r.kalem },
        { et: 'kesenin eğimi', deger: egimYaz(m, L), renk: r.gradyan },
      ];
      if (d.teget > 0.05) satirlar.push({ et: 'teğetin eğimi', deger: virgul(L, 2), renk: r.sonuc });
      hudKutu(c, 14, h - 16 - satirlar.length * 26 - 14, satirlar, r, d.kesen.alfa);
    }

    olcekEtiketi(c, r, d.zoom);
    void sx;
    void HPX;
    void SX0;
    return !zaman.bitti || d.perde === 3 || !!sur;
  }

  // ------------------------------------------------------------------------------------------
  //  Serbest kip (Kendin dene)
  // ------------------------------------------------------------------------------------------
  function egimler(s: Serbest, e: number) {
    const f0 = s.f(s.x);
    const sol = (f0 - s.f(s.x - e)) / e;
    const sag = (s.f(s.x + e) - f0) / e;
    return { sol, sag };
  }

  function cizSerbest(c: CanvasRenderingContext2D, b: Baglam): boolean {
    const s = serbest!;
    const r = b.renk;
    const { w, h } = b;
    const z = zoomDeger(s.zoomKay);
    const sx = SX0 * z;
    const fy = s.iz ? 0.34 : 0.5;
    const y0 = s.f(s.x);
    k.ayarla({ ax: s.x, ay: Number.isFinite(y0) ? y0 : 0, fx: 0.5, fy, sx, sy: sx });
    izgaraCiz(c, k, r, { xAd: 'x', yAd: 'y' });
    const yb = h * SERIT_Y;
    c.save();
    if (s.iz) {
      c.beginPath();
      c.rect(0, 0, w, yb - 150);
      c.clip();
    }
    yolCiz(c, egriParcalari(s.f, k), { renk: r.kalem, kalin: 3.4 });
    const xP = k.X(s.x);
    const yP = k.Y(y0);
    const m = s.df(s.x);
    if (Number.isFinite(y0)) {
      if (Number.isFinite(m)) {
        dogru(c, xP, yP, m, r.sonuc, 7, 0.28);
        dogru(c, xP, yP, m, r.sonuc, 2.4, 1, [9, 7]);
      }
      const hm = 48 / sx;
      const q = s.f(s.x + hm);
      if (Number.isFinite(q)) {
        const mk = (q - y0) / hm;
        dogru(c, xP, yP, mk, r.gradyan, 3, 1);
        nokta(c, k.X(s.x + hm), k.Y(q), 6.5, r.secili, r, false);
      }
      nokta(c, xP, yP, 7.5, r.kalem, r);
    }
    c.restore();
    if (s.iz) {
      const olcek = 12;
      const df = (x: number) => {
        const v = s.df(x);
        return Number.isFinite(v) ? Math.max(-14, Math.min(14, v)) : NaN;
      };
      seritCiz(c, r, 1, s.x, df, k.xTers(-40), s.x, yb, olcek);
    }
    // bilgi
    const e = Math.max(1e-9, 1e-6 * (1 + Math.abs(s.x)));
    const { sol, sag } = egimler(s, e);
    const kose = Number.isFinite(sol) && Number.isFinite(sag) && Math.abs(sol - sag) > 1e-3 * (1 + Math.abs(sol));
    olcekEtiketi(c, r, z);
    const satir = [
      { et: 'x', deger: virgul(s.x, 4), renk: r.kalem },
      { et: 'f(x)', deger: Number.isFinite(y0) ? virgul(y0, 4) : '—', renk: r.kalem },
      { et: 'eğim f′(x)', deger: Number.isFinite(m) ? virgul(m, 4) : '—', renk: r.sonuc },
    ];
    hudKutu(c, 14, h - 16 - satir.length * 26 - 14, satir, r);
    const bilgi = !Number.isFinite(y0) ? 'Bu x değerinde f tanımsız.' : kose ? `soldan eğim ${virgul(sol, 3)}, sağdan ${virgul(sag, 3)}: iki yan farklı, türev yok` : Number.isFinite(m) ? `f′(x) = ${virgul(m, 4)}: yeterince yakınlaşınca eğri bu doğruya yapışıyor` : '';
    if (bilgiEl && bilgiEl.textContent !== bilgi) bilgiEl.textContent = bilgi;
    return !!sur;
  }

  // ------------------------------------------------------------------------------------------
  //  İşaretçi
  // ------------------------------------------------------------------------------------------
  let sur: 'p' | 'x' | null = null;
  let x0 = 0;
  let px0 = 0;
  function pKonum() {
    const d = sonDurum;
    if (serbest || !d || d.perde !== 3 || d.kayma.alfa < 0.5) return null;
    const x = kaymaKul ?? d.kayma.x;
    return [k.X(x), k.Y(f1(x))] as const;
  }
  const imlec = (x: number, y: number) => {
    if (serbest) return 'ew-resize';
    const p = pKonum();
    if (p && Math.hypot(x - p[0], y - p[1]) < 26) return 'ew-resize';
    return 'default';
  };
  const basildi = (x: number, y: number) => {
    if (serbest) {
      sur = 'x';
      x0 = serbest.x;
      px0 = x;
      return true;
    }
    const p = pKonum();
    if (p && Math.hypot(x - p[0], y - p[1]) < 30) {
      sur = 'p';
      bag.tut();
      kaymaKul = kaymaKul ?? sonDurum!.kayma.x;
      return true;
    }
    return false;
  };
  const surukle = (x: number) => {
    if (sur === 'x' && serbest) {
      serbest.x = x0 - (x - px0) / k.d.sx;
      xCikti();
    } else if (sur === 'p') {
      kaymaKul = Math.min(KAYMA_B + 0.3, Math.max(KAYMA_A - 0.3, k.xTers(x)));
    }
  };
  const birakildi = () => {
    sur = null;
  };

  // ------------------------------------------------------------------------------------------
  //  Kendin dene paneli
  // ------------------------------------------------------------------------------------------
  const fGiris = $<HTMLInputElement>('[data-f]');
  const xGiris = $<HTMLInputElement>('[data-x]');
  const zoomKay = $<HTMLInputElement>('[data-zoom]');
  const zoomCikti = $('[data-zoom-cikti]');
  const izKutu = $<HTMLInputElement>('[data-iz]');
  const ornekSec = $<HTMLSelectElement>('[data-ornek]');
  const bilgiEl = $('[data-bilgi]');
  const hataEl = $('[data-hata]');
  const hikaye = $<HTMLButtonElement>('[data-hikaye]');

  function xCikti() {
    if (serbest && xGiris && document.activeElement !== xGiris) xGiris.value = serbest.x.toFixed(4).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
  }
  function zoomYaz() {
    const z = zoomDeger(+zoomKay.value);
    zoomCikti.textContent = `×${carpanYaz(z).replace('×', '')}`;
  }
  function serbestGuncelle() {
    const kaynak = fGiris.value.trim();
    const x = +xGiris.value.replace(',', '.');
    if (!kaynak || !Number.isFinite(x)) return;
    const der = fonksiyonlariDerle({ f: kaynak });
    const fd = der.fonksiyonlar.f;
    if (!fd) {
      hataEl.textContent = der.hatalar.f?.goster?.() ?? 'Bu ifadeyi okuyamadım.';
      return;
    }
    if (fd.parametreler.length) {
      hataEl.textContent = `Parametre (${fd.parametreler.join(', ')}) burada yok: yalnız x.`;
      return;
    }
    hataEl.textContent = '';
    serbest = { f: fd.bagla({}), df: fd.turev.bagla({}), x, zoomKay: +zoomKay.value, iz: izKutu.checked };
    zoomYaz();
    bag.tut();
    bag.cumle('Kendi eğrin: sahnede sürükleyerek P\'yi kaydır, büyütmeyi panelden ayarla.');
    bag.kirli();
  }
  fGiris?.addEventListener('input', serbestGuncelle);
  xGiris?.addEventListener('input', serbestGuncelle);
  zoomKay?.addEventListener('input', () => {
    zoomYaz();
    if (!serbest) serbestGuncelle();
    else {
      serbest.zoomKay = +zoomKay.value;
      bag.kirli();
    }
  });
  izKutu?.addEventListener('change', () => {
    if (!serbest) serbestGuncelle();
    else {
      serbest.iz = izKutu.checked;
      bag.kirli();
    }
  });
  ornekSec?.addEventListener('change', () => {
    const [f, x] = ornekSec.value.split('|');
    if (!f) return;
    fGiris.value = f;
    xGiris.value = x;
    serbestGuncelle();
  });
  hikaye?.addEventListener('click', () => {
    serbest = null;
    kaymaKul = null;
    (kok as unknown as { _sahne: { git(i: number): void } })._sahne.git(0);
  });
  zoomYaz();

  return {
    ciz,
    boyut: () => {},
    imlec,
    basildi,
    surukle,
    birakildi,
    perdeDegisti: (yeni) => {
      if (yeni !== 3) kaymaKul = null;
    },
  };
};

export function kur(kok: HTMLElement) {
  return sahneKabugu(kok, fabrika);
}
