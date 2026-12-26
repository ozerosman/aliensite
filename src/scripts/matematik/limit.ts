// LİMİT SAHNESİ (v0.36). Çizim ve etkileşim; koreografi limitDurum.ts'te.
//
// 0 delik · 1 iki yandan yürüyüş · 2 deliğe dalış · 3 f(0)'ı sen koy · 4 sıçrama · 5 ε–δ oyunu.
// "Kendin dene": kendi fonksiyonun ve noktan için aynı çizim (serbest kip).
import { sahneKabugu, type SahneFabrikasi, type Baglam } from './sahneKabugu.ts';
import { Kamera, kameraKaristir, carpanYaz, sayiYaz, aralikKamera } from './gorunum.ts';
import { dilim, yumusak, logYaklas, kis01 } from './zaman.ts';
import { izgaraCiz, yolCiz, egriParcalari, nokta, yazi, hudKutu, seffaf, ok, type Renk } from './kalem.ts';
import { limitDurum, oyunKamera, sinc, isaret, R0 } from './limitDurum.ts';
import { fonksiyonlariDerle, deltaBul, limitBul, type F } from '../tezgah/fonksiyon';

const virgul = (v: number, n: number) => v.toFixed(n).replace('-', '−').replace('.', ',');
/** 1'e yakın sayılarda gerekli basamak: farkın ilk anlamlı basamağından iki fazla. */
const basamakGerek = (v: number, L: number) => Math.min(11, Math.max(4, Math.ceil(-Math.log10(Math.abs(v - L) + 1e-16)) + 2));

interface Serbest {
  f: F;
  a: number;
  d: number;
  eps: number;
  hata: string;
}

const fabrika: SahneFabrikasi = (kok, bag) => {
  const k = new Kamera();
  const zaman = bag.zaman;
  const bas = zaman.basla;
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;

  // ---- oyun (ε–δ)
  const D = 6;
  const refEps = 0.5;
  const refDelta = deltaBul(sinc, 0, 1, refEps, D).delta;
  const EPS_MIN = 1e-5;
  const EPS_MAX = 1.2;
  let epsKul: number | null = null; // kullanıcı bandı tuttuktan sonra
  let epsGoster = 0.8;
  let deltaOnb: { eps: number; delta: number; sinirda: boolean } | null = null;
  let tutamak: { y0: number; e0: number } | null = null;
  const deltaAl = (f: F, a: number, L: number, eps: number, d: number) => {
    if (deltaOnb && Math.abs(deltaOnb.eps - eps) < eps * 1e-7) return deltaOnb;
    const r = deltaBul(f, a, L, eps, d);
    deltaOnb = { eps, delta: r.delta, sinirda: r.sinirda };
    return deltaOnb;
  };
  // δ(ε) eğrisi: küçük grafik için bir kez hesaplanır
  const egriDE = Array.from({ length: 36 }, (_, i) => {
    const e = EPS_MIN * 10 ** ((i / 35) * Math.log10(EPS_MAX / EPS_MIN));
    return [e, deltaBul(sinc, 0, 1, e, D).delta] as [number, number];
  });

  // ---- f(0) noktası
  let f0Kul: number | null = null;

  // ---- serbest kip
  let serbest: Serbest | null = null;

  let sonDurum: ReturnType<typeof limitDurum> | null = null;

  function oyunDurumu(dt: number, d: ReturnType<typeof limitDurum>) {
    const hedef = epsKul ?? d.epsDemo;
    if (bag.sakin() || dt === 0) epsGoster = hedef;
    else epsGoster = logYaklas(epsGoster, hedef, dt, 0.09);
    const r = deltaAl(sinc, 0, 1, epsGoster, D);
    return { eps: epsGoster, delta: r.delta, sinirda: r.sinirda };
  }

  // ------------------------------------------------------------------------------------------
  //  Çizim parçaları
  // ------------------------------------------------------------------------------------------
  function hedefYazi(c: CanvasRenderingContext2D, _r: Renk, a: number, s: string, x: number, y: number, renk: string, hiza: CanvasTextAlign = 'left', boyut = 19) {
    yazi(c, s, x, y, { renk, hiza, boyut, alfa: a });
  }

  function dikeyDelta(c: CanvasRenderingContext2D, r: Renk, a: number, L: number, eps: number, delta: number, alfa: number, f: F, sinirda: boolean) {
    const w = k.w;
    const h = k.h;
    const yUst = k.Y(L + eps);
    const yAlt = k.Y(L - eps);
    const xSol = k.X(a - delta);
    const xSag = k.X(a + delta);
    c.save();
    // ε bandı (yatay)
    c.fillStyle = seffaf(r.sonuc, 0.12 * alfa);
    c.fillRect(0, yUst, w, yAlt - yUst);
    c.strokeStyle = seffaf(r.sonuc, 0.85 * alfa);
    c.lineWidth = 1.8;
    c.setLineDash([7, 6]);
    c.beginPath();
    c.moveTo(0, yUst);
    c.lineTo(w, yUst);
    c.moveTo(0, yAlt);
    c.lineTo(w, yAlt);
    c.stroke();
    // δ bandı (dikey)
    if (!sinirda) {
      c.fillStyle = seffaf(r.secili, 0.1 * alfa);
      c.fillRect(xSol, 0, xSag - xSol, h);
      c.strokeStyle = seffaf(r.secili, 0.85 * alfa);
      c.beginPath();
      c.moveTo(xSol, 0);
      c.lineTo(xSol, h);
      c.moveTo(xSag, 0);
      c.lineTo(xSag, h);
      c.stroke();
    }
    c.setLineDash([]);
    // Kutu içindeki eğri parçası altın kalınlıkta
    if (!sinirda && xSag > xSol) {
      c.save();
      c.beginPath();
      c.rect(xSol, 0, xSag - xSol, h);
      c.clip();
      yolCiz(c, egriParcalari(f, k), { renk: r.sonuc, kalin: 4.6, alfa: alfa });
      c.restore();
      // kutunun kendisi
      c.strokeStyle = seffaf(r.kalem, 0.55 * alfa);
      c.lineWidth = 1.6;
      c.strokeRect(xSol, yUst, xSag - xSol, yAlt - yUst);
    }
    c.restore();
    // Etiketler
    const sag = w - 150;
    if (yUst > 22) hedefYazi(c, r, alfa, 'L + ε', 14, Math.max(18, yUst - 8), r.sonuc);
    if (yAlt < h - 24) hedefYazi(c, r, alfa, 'L − ε', 14, Math.min(h - 8, yAlt + 22), r.sonuc);
    if (!sinirda) {
      const yy = h - 34;
      if (xSol > 30) hedefYazi(c, r, alfa, 'a − δ', xSol - 6, yy, r.secili, 'right');
      if (xSag < w - 30) hedefYazi(c, r, alfa, 'a + δ', xSag + 6, yy, r.secili, 'left');
    }
    void sag;
  }

  function tutamakCiz(c: CanvasRenderingContext2D, r: Renk, a: number, eps: number, nefes: number) {
    const x = k.w - 64;
    const y = k.Y(1 + eps);
    c.save();
    c.globalAlpha = a;
    // nefes alan halka: "tut ve sürükle"
    if (nefes > 0) {
      c.strokeStyle = seffaf(r.sonuc, 0.5 * nefes);
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 16 + 10 * (1 - nefes), 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = r.zemin;
    c.strokeStyle = r.sonuc;
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(x, y, 14, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // iki yönlü ok: yukarı genişlet, aşağı daralt
    c.strokeStyle = r.sonuc;
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y - 7);
    c.lineTo(x, y + 7);
    c.moveTo(x - 4, y - 3);
    c.lineTo(x, y - 7.5);
    c.lineTo(x + 4, y - 3);
    c.moveTo(x - 4, y + 3);
    c.lineTo(x, y + 7.5);
    c.lineTo(x + 4, y + 3);
    c.stroke();
    c.restore();
  }

  function kucukDE(c: CanvasRenderingContext2D, r: Renk, a: number, eps: number, delta: number) {
    const gw = Math.min(200, k.w * 0.28);
    const gh = Math.min(132, k.h * 0.26);
    const x0 = k.w - gw - 18;
    const y0 = k.h - gh - 30;
    c.save();
    c.globalAlpha = a;
    c.fillStyle = 'rgba(6,16,50,0.82)';
    c.strokeStyle = 'rgba(206,220,255,0.28)';
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect(x0 - 30, y0 - 22, gw + 44, gh + 56, 6);
    c.fill();
    c.stroke();
    const X = (e: number) => x0 + (e / EPS_MAX) * gw;
    const Y = (d: number) => y0 + gh - (d / D) * gh * 1.0;
    // eksenler
    c.strokeStyle = seffaf(r.kalem, 0.5);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x0, y0 + gh);
    c.lineTo(x0 + gw, y0 + gh);
    c.stroke();
    // eğri δ(ε)
    c.strokeStyle = seffaf(r.secili, 0.95);
    c.lineWidth = 2.4;
    c.lineJoin = 'round';
    c.beginPath();
    egriDE.forEach(([e, d], i) => (i ? c.lineTo(X(e), Y(Math.min(d, D))) : c.moveTo(X(e), Y(Math.min(d, D)))));
    c.stroke();
    // şimdiki nokta ve izdüşümleri
    const px = X(eps);
    const py = Y(Math.min(delta, D));
    c.setLineDash([4, 4]);
    c.strokeStyle = seffaf(r.sonuc, 0.7);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(px, y0 + gh);
    c.lineTo(px, py);
    c.lineTo(x0, py);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = r.sonuc;
    c.beginPath();
    c.arc(px, py, 5, 0, Math.PI * 2);
    c.fill();
    c.restore();
    yazi(c, 'ε', x0 + gw, y0 + gh + 18, { renk: r.soluk, boyut: 17, hiza: 'right', alfa: a });
    yazi(c, 'δ', x0 - 10, y0 + 10, { renk: r.soluk, boyut: 17, hiza: 'right', alfa: a });
    yazi(c, 'ε küçülünce δ da küçülür', x0 - 22, y0 - 6, { renk: r.soluk, boyut: 15, alfa: a });
  }

  function olcekEtiketi(c: CanvasRenderingContext2D, r: Renk, zx: number, zy: number) {
    const buyuk = Math.max(zx, zy);
    if (buyuk < 3) return;
    const alfa = kis01((buyuk - 3) / 2);
    const s = `büyütme: x ${carpanYaz(zx)} · y ${carpanYaz(zy)}`;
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

  // ------------------------------------------------------------------------------------------
  //  Ana çizim
  // ------------------------------------------------------------------------------------------
  function ciz(c: CanvasRenderingContext2D, b: Baglam): boolean {
    const r = b.renk;
    const { w, h, dt } = b;
    k.boyutla(w, h);
    if (serbest) return cizSerbest(c, b);
    const T = zaman.T;
    const d = limitDurum(T, bas, w, h);
    sonDurum = d;
    let oyun: { eps: number; delta: number; sinirda: boolean } | null = null;
    let kamEff = d.kam;
    if (T >= bas[5]) {
      oyun = oyunDurumu(dt, d);
      const og = oyunKamera(w, h, 0, 1, oyun.eps, oyun.sinirda ? refDelta : oyun.delta, refEps, refDelta);
      kamEff = kameraKaristir(d.kamOnce, og, d.oyunKarisim, w, h);
    } else epsGoster = d.epsDemo;
    k.ayarla(kamEff);
    const zx = k.d.sx / (w / (2 * R0));
    const zy = k.d.sy / (w / (2 * R0));

    izgaraCiz(c, k, r, { xAd: 'x', yAd: 'y' });

    // limit çizgisi y = 1
    if (d.limitCizgisi > 0.01) {
      const y = k.Y(1);
      c.save();
      c.strokeStyle = seffaf(r.sonuc, 0.75 * d.limitCizgisi);
      c.setLineDash([9, 7]);
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
      c.restore();
      yazi(c, 'limit = 1', w - 14, y - 9, { renk: r.sonuc, hiza: 'right', alfa: d.limitCizgisi });
    }

    // oyun bandları eğrinin altında
    if (oyun && d.oyun > 0.01) dikeyDelta(c, r, 0, 1, oyun.eps, oyun.delta, d.oyun, sinc, oyun.sinirda);

    // sin x / x
    if (d.sinc.alfa > 0.005) yolCiz(c, egriParcalari(sinc, k), { renk: r.kalem, kalin: 3.4, ilerleme: d.sinc.kalem, alfa: d.sinc.alfa, uc: true });
    // işaret fonksiyonu
    if (d.isaret.alfa > 0.005) {
      const parca = egriParcalari((x) => (x === 0 ? NaN : isaret(x)), k, 1.6, 0.2);
      yolCiz(c, parca, { renk: r.kalem, kalin: 3.4, ilerleme: d.isaret.kalem, alfa: d.isaret.alfa, uc: true });
      if (d.isaret.kalem > 0.97) {
        // sıçramadaki uçlar: boş daireler, ortada sign(0) = 0
        nokta(c, k.X(0), k.Y(1), 6.5, r.kalem, r, true, d.isaret.alfa);
        nokta(c, k.X(0), k.Y(-1), 6.5, r.kalem, r, true, d.isaret.alfa);
        nokta(c, k.X(0), k.Y(0), 5.5, r.kalem, r, false, d.isaret.alfa);
      }
    }

    // delik
    if (d.delik > 0.01) {
      nokta(c, k.X(0), k.Y(1), 8, r.kalem, r, true, d.delik);
      if (T < bas[3] + 1)
        yazi(c, 'f(0) yok: 0/0', k.X(0) + 16, k.Y(1) - 16, { renk: r.soluk, alfa: d.delik * (1 - yumusak(dilim(T, bas[1] + 2.5, bas[1] + 3.5))), boyut: 19 });
    }

    // yürüyen noktalar
    if (d.nokta.alfa > 0.01) {
      const f = d.nokta.mod === 'sinc' ? sinc : isaret;
      const a = d.nokta.a;
      const yl = f(-a);
      const yr = f(a);
      const L = d.nokta.mod === 'sinc' ? 1 : 0;
      for (const [x, y, renk] of [
        [-a, yl, r.gradyan],
        [a, yr, r.secili],
      ] as [number, number, string][]) {
        const px = k.X(x);
        const py = k.Y(y);
        // dikeyden y eksenine yatay iz: değerin ne olduğunu gösterir
        c.save();
        c.globalAlpha = d.nokta.alfa * 0.8;
        c.setLineDash([5, 5]);
        c.strokeStyle = renk;
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(k.X(0), py);
        c.stroke();
        c.restore();
        nokta(c, k.X(0), py, 4, renk, r, false, d.nokta.alfa);
        nokta(c, px, py, 9, renk, r, false, d.nokta.alfa);
      }
      void L;
      // HUD
      const n = d.nokta.mod === 'sinc' ? basamakGerek(yr, 1) : 0;
      const af = Math.max(2, Math.min(9, Math.ceil(-Math.log10(a)) + 1));
      hudKutu(
        c,
        14,
        h - 112,
        [
          { et: 'a', deger: virgul(a, af), renk: r.kalem },
          { et: 'soldan  f(−a)', deger: d.nokta.mod === 'sinc' ? virgul(yl, n) : virgul(yl, 0), renk: r.gradyan },
          { et: 'sağdan  f(a)', deger: d.nokta.mod === 'sinc' ? virgul(yr, n) : '+' + virgul(yr, 0), renk: r.secili },
        ],
        r,
        d.nokta.alfa,
      );
    }

    // "limit yok"
    if (d.yok > 0.01) {
      const x = k.X(0) + 40;
      ok(c, x, k.Y(-0.95), x, k.Y(0.95), r.rotasyonel, 2.6, 10, d.yok);
      ok(c, x, k.Y(0.95), x, k.Y(-0.95), r.rotasyonel, 2.6, 10, d.yok);
      yazi(c, 'iki yan farklı yere varıyor:', x + 16, k.Y(0.25), { renk: r.soluk, alfa: d.yok, boyut: 19 });
      yazi(c, 'limit yok', x + 16, k.Y(-0.1), { renk: r.rotasyonel, alfa: d.yok, boyut: 30 });
    }

    // f(0) noktası
    if (d.f0.alfa > 0.01) {
      const c0 = f0Kul ?? d.f0.c;
      const dolu = Math.abs(c0 - 1) < 1e-6;
      const px = k.X(0);
      const py = k.Y(c0);
      if (!dolu) {
        c.save();
        c.globalAlpha = d.f0.alfa * 0.8;
        c.setLineDash([4, 5]);
        c.strokeStyle = seffaf(r.secili, 0.8);
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px, k.Y(1));
        c.stroke();
        c.restore();
      }
      nokta(c, px, py, 10, dolu ? r.sonuc : r.secili, r, false, d.f0.alfa);
      yazi(c, `f(0) = ${virgul(c0, 2)}`, px + 18, py + 6, { renk: dolu ? r.sonuc : r.secili, alfa: d.f0.alfa, boyut: 21 });
      // sürüklenebilir olduğunu söyleyen nefes
      if (f0Kul === null && T >= bas[3] + 8) {
        const ph = 0.5 + 0.5 * Math.sin(T * 3.2);
        c.save();
        c.strokeStyle = seffaf(r.secili, 0.45 * ph);
        c.lineWidth = 2;
        c.beginPath();
        c.arc(px, py, 16 + 6 * ph, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      if (d.f0.alfa > 0.8 && zaman.perde === 3) bag.cumle(dolu ? 'f(0) = 1 olunca delik doluyor ve f bu noktada sürekli.' : null);
      yazi(c, `limit hep 1`, k.X(0) - 20, k.Y(1) - 14, { renk: r.sonuc, hiza: 'right', alfa: d.f0.alfa * d.limitCizgisi, boyut: 19 });
    } else if (zaman.perde === 3) bag.cumle(null);

    // oyun katmanı: formül, tutamak, küçük grafik, HUD
    if (oyun && d.oyun > 0.01) {
      yazi(c, '0 < |x| < δ   ⇒   |f(x) − 1| < ε', w / 2, 42, { renk: r.kalem, hiza: 'center', alfa: d.oyun, boyut: 24 });
      const nefes = epsKul === null && T >= bas[5] + 5.8 ? 0.5 + 0.5 * Math.sin(T * 3.4) : 0;
      tutamakCiz(c, r, d.oyun, oyun.eps, nefes);
      if (nefes > 0) yazi(c, 'bandı tut, sürükle', w - 64, k.Y(1 + oyun.eps) - 26, { renk: r.sonuc, hiza: 'center', alfa: d.oyun * nefes, boyut: 18 });
      hudKutu(
        c,
        14,
        h - 86,
        [
          { et: 'ε', deger: oyun.eps.toPrecision(3).replace('.', ','), renk: r.sonuc },
          { et: 'δ', deger: oyun.sinirda ? '—' : oyun.delta.toPrecision(3).replace('.', ','), renk: r.secili },
        ],
        r,
        d.oyun,
      );
      kucukDE(c, r, d.oyun, oyun.eps, oyun.delta);
      // iki nokta aynı bantta: eşleşen ε ve δ
      nokta(c, k.X(0), k.Y(1), 8, r.kalem, r, true, d.oyun);
    }

    // HUD büyütme etiketi
    olcekEtiketi(c, r, zx, zy);

    // bu karede hâlâ hareket var mı?
    const oyundaHareket = T >= bas[5] && (Math.abs(Math.log(epsGoster / (epsKul ?? d.epsDemo))) > 1e-3 || epsKul === null);
    return !zaman.bitti || oyundaHareket || zaman.perde === 3 || !!tutamak;
  }

  // ------------------------------------------------------------------------------------------
  //  Serbest kip (Kendin dene)
  // ------------------------------------------------------------------------------------------
  function cizSerbest(c: CanvasRenderingContext2D, b: Baglam): boolean {
    const s = serbest!;
    const r = b.renk;
    const { w, h } = b;
    const info = limitBul(s.f, s.a);
    const Lf = info.sonuc.tur === 'sayi' ? info.sonuc.L : NaN;
    const yl = s.f(s.a - s.d);
    const yr = s.f(s.a + s.d);
    let yc = Number.isFinite(Lf) ? Lf : [yl, yr].filter(Number.isFinite).reduce((u, v, _, a) => u + v / a.length, 0) || 0;
    if (!Number.isFinite(yc)) yc = 0;
    const hx = 3 * s.d;
    k.ayarla(aralikKamera(w, h, s.a, yc, hx, hx * h / w));
    izgaraCiz(c, k, r, { xAd: 'x', yAd: 'y' });
    let delta = NaN;
    let sinirda = true;
    if (Number.isFinite(Lf)) {
      const rr = deltaBul(s.f, s.a, Lf, s.eps, Math.max(hx * 1.1, 1e-9));
      delta = rr.delta;
      sinirda = rr.sinirda;
      dikeyDelta(c, r, s.a, Lf, s.eps, delta, 1, s.f, sinirda);
      const y = k.Y(Lf);
      c.save();
      c.setLineDash([9, 7]);
      c.strokeStyle = seffaf(r.sonuc, 0.6);
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
      c.restore();
    }
    // a'daki dikey kılavuz
    const xa = k.X(s.a);
    c.save();
    c.setLineDash([4, 6]);
    c.strokeStyle = seffaf(r.kalem, 0.4);
    c.beginPath();
    c.moveTo(xa, 0);
    c.lineTo(xa, h);
    c.stroke();
    c.restore();
    yolCiz(c, egriParcalari(s.f, k, 1.6, 0.6), { renk: r.kalem, kalin: 3.4 });
    const fa = s.f(s.a);
    if (!Number.isFinite(fa) && Number.isFinite(Lf)) nokta(c, xa, k.Y(Lf), 8, r.kalem, r, true);
    for (const [x, y, renk] of [
      [s.a - s.d, yl, r.gradyan],
      [s.a + s.d, yr, r.secili],
    ] as [number, number, string][]) {
      if (!Number.isFinite(y)) continue;
      nokta(c, k.X(x), k.Y(y), 9, renk, r, false);
    }
    const n = Number.isFinite(Lf) ? basamakGerek(yr, Lf) : 4;
    hudKutu(
      c,
      14,
      h - (Number.isFinite(Lf) ? 138 : 112),
      [
        { et: 'd', deger: s.d.toPrecision(3).replace('.', ','), renk: r.kalem },
        { et: 'soldan  f(a−d)', deger: Number.isFinite(yl) ? virgul(yl, n) : '—', renk: r.gradyan },
        { et: 'sağdan  f(a+d)', deger: Number.isFinite(yr) ? virgul(yr, n) : '—', renk: r.secili },
        ...(Number.isFinite(Lf)
          ? [
              { et: 'ε', deger: s.eps.toPrecision(3).replace('.', ','), renk: r.sonuc },
              { et: 'δ', deger: sinirda ? '—' : delta.toPrecision(3).replace('.', ','), renk: r.secili },
            ]
          : []),
      ],
      r,
    );
    bilgiYaz(info);
    return false;
  }

  // ------------------------------------------------------------------------------------------
  //  İşaretçi
  // ------------------------------------------------------------------------------------------
  function tutamakKonum() {
    if (serbest || !sonDurum || zaman.T < bas[5] + 1) return null;
    return [k.w - 64, k.Y(1 + epsGoster)] as const;
  }
  function f0Konum() {
    const d = sonDurum;
    if (serbest || !d || d.f0.alfa < 0.5 || zaman.perde !== 3) return null;
    return [k.X(0), k.Y(f0Kul ?? d.f0.c)] as const;
  }

  const imlec = (x: number, y: number) => {
    const t = tutamakKonum();
    if (t && Math.hypot(x - t[0], y - t[1]) < 26) return 'ns-resize';
    const p = f0Konum();
    if (p && Math.hypot(x - p[0], y - p[1]) < 24) return 'ns-resize';
    return 'default';
  };
  let sur: 'eps' | 'f0' | null = null;
  const basildi = (x: number, y: number) => {
    const t = tutamakKonum();
    if (t && Math.hypot(x - t[0], y - t[1]) < 28) {
      sur = 'eps';
      tutamak = { y0: y, e0: epsKul ?? epsGoster };
      epsKul = epsKul ?? epsGoster;
      deltaOnb = null;
      return true;
    }
    const p = f0Konum();
    if (p && Math.hypot(x - p[0], y - p[1]) < 26) {
      sur = 'f0';
      bag.tut();
      f0Kul = f0Kul ?? sonDurum!.f0.c;
      return true;
    }
    return false;
  };
  const surukle = (_x: number, y: number) => {
    if (sur === 'eps' && tutamak) {
      // Aşağı çekmek bandı daraltır: yukarı genişletir
      epsKul = Math.min(EPS_MAX, Math.max(EPS_MIN, tutamak.e0 * Math.exp(-(y - tutamak.y0) / 110)));
    } else if (sur === 'f0') {
      let c0 = k.yTers(y);
      c0 = Math.min(2.6, Math.max(-0.6, c0));
      if (Math.abs(k.Y(c0) - k.Y(1)) < 9) c0 = 1; // mıknatıs: delik dolar
      f0Kul = c0;
    }
  };
  const birakildi = () => {
    sur = null;
    tutamak = null;
  };

  // ------------------------------------------------------------------------------------------
  //  Kendin dene paneli
  // ------------------------------------------------------------------------------------------
  const fGiris = $<HTMLInputElement>('[data-f]');
  const aGiris = $<HTMLInputElement>('[data-a]');
  const dKay = $<HTMLInputElement>('[data-d]');
  const eKay = $<HTMLInputElement>('[data-eps]');
  const ornekSec = $<HTMLSelectElement>('[data-ornek]');
  const bilgiEl = $('[data-bilgi]');
  const hataEl = $('[data-hata]');
  const hikaye = $<HTMLButtonElement>('[data-hikaye]');
  const dCikti = $('[data-d-cikti]');
  const eCikti = $('[data-eps-cikti]');

  const logDeger = (el: HTMLInputElement, lo: number, hi: number) => lo * Math.pow(hi / lo, +el.value / 1000);
  function bilgiYaz(info: ReturnType<typeof limitBul>) {
    if (!bilgiEl) return;
    const sn = (u: typeof info.sonuc) => (u.tur === 'sayi' ? sayiYaz(u.L, 1e-6).replace(/,?0+$/, '') : u.tur === 'arti-sonsuz' ? '+∞' : u.tur === 'eksi-sonsuz' ? '−∞' : 'yok');
    let t = '';
    if (info.durum === 'var') t = `limit = ${sn(info.sonuc)}`;
    else if (info.durum === 'farkli') t = `soldan ${sn(info.sol!.sonuc)}, sağdan ${sn(info.sag!.sonuc)}: limit yok (sıçrama)`;
    else if (info.durum === 'sonsuz') t = `iki yandan ${sn(info.sonuc)}: sonsuza gidiyor`;
    else t = 'değerler bir sayıya oturmuyor: limit yok';
    if (info.sureklilik === 'delik') t += ' · f(a) tanımsız: delik';
    else if (info.sureklilik === 'surekli') t += ' · f(a) = limit: sürekli';
    else if (info.sureklilik === 'kaldirilabilir') t += ' · f(a) ≠ limit: kaldırılabilir süreksizlik';
    if (bilgiEl.textContent !== t) bilgiEl.textContent = t;
  }
  function serbestGuncelle() {
    if (!fGiris) return;
    const kaynak = fGiris.value.trim();
    const a = +aGiris.value.replace(',', '.');
    if (!kaynak || !Number.isFinite(a)) return;
    const der = fonksiyonlariDerle({ f: kaynak });
    const fd = der.fonksiyonlar.f;
    if (!fd) {
      hataEl.textContent = der.hatalar.f?.goster?.() ?? 'Bu ifadeyi okuyamadım.';
      return;
    }
    hataEl.textContent = '';
    if (fd.parametreler.length) {
      hataEl.textContent = `Parametre (${fd.parametreler.join(', ')}) burada yok: yalnız x.`;
      return;
    }
    const d = logDeger(dKay, 1e-5, 6);
    const eps = logDeger(eKay, 1e-4, 2);
    serbest = { f: fd.bagla({}), a, d, eps, hata: '' };
    deltaOnb = null;
    dCikti.textContent = d.toPrecision(2).replace('.', ',');
    eCikti.textContent = eps.toPrecision(2).replace('.', ',');
    bag.tut();
    bag.cumle("Kendi fonksiyonun: a'ya iki yandan yaklaşan noktalar; d ve ε kaydırıcıları panelde.");
    bag.kirli();
  }
  const kayDegisti = () => {
    if (!serbest) {
      serbestGuncelle();
      return;
    }
    serbest.d = logDeger(dKay, 1e-5, 6);
    serbest.eps = logDeger(eKay, 1e-4, 2);
    dCikti.textContent = serbest.d.toPrecision(2).replace('.', ',');
    eCikti.textContent = serbest.eps.toPrecision(2).replace('.', ',');
    bag.kirli();
  };
  fGiris?.addEventListener('input', serbestGuncelle);
  aGiris?.addEventListener('input', serbestGuncelle);
  dKay?.addEventListener('input', kayDegisti);
  eKay?.addEventListener('input', kayDegisti);
  ornekSec?.addEventListener('change', () => {
    const [f, a] = ornekSec.value.split('|');
    if (!f) return;
    fGiris.value = f;
    aGiris.value = a;
    serbestGuncelle();
  });
  hikaye?.addEventListener('click', () => {
    serbest = null;
    epsKul = null;
    f0Kul = null;
    (kok as unknown as { _sahne: { git(i: number): void } })._sahne.git(0);
  });
  // Panel kapanınca serbest kip kapansın mı? Hayır: kullanıcı panel kapalıyken de kendi eğrisini görebilir.

  return {
    ciz,
    boyut: () => {},
    imlec,
    basildi,
    surukle,
    birakildi,
    tus: (e) => {
      if (serbest || zaman.perde !== 5) return false;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        epsKul = Math.min(EPS_MAX, Math.max(EPS_MIN, (epsKul ?? epsGoster) * Math.exp(e.key === 'ArrowUp' ? 0.18 : -0.18)));
        return true;
      }
      return false;
    },
    perdeDegisti: (yeni) => {
      if (yeni !== 3) f0Kul = null;
      if (yeni !== 5) epsKul = null;
      if (yeni === 5) epsGoster = 0.8;
      if (yeni < 5) serbest = serbest; // serbest kip hikâye düğmesiyle kapanır
    },
  };
};

export function kur(kok: HTMLElement) {
  return sahneKabugu(kok, fabrika);
}
