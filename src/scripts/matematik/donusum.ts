// DÖNÜŞÜM SAHNESİ (v0.36). Çizim ve etkileşim; koreografi ve matematik donusumDurum.ts'te.
//
// Bir matris, düzlemin tamamını nereye taşıdığını iki sütunuyla söyler: kırmızı ok e₁'in, yeşil ok e₂'nin gittiği yer.
// 0 ızgara · 1 döndür · 2 uzat · 3 kaydır · 4 oklara tutun. "Kendin dene": 2×2 kutular ve oklar; 3×3'te küre elipsoite gider.
import { sahneKabugu, type SahneFabrikasi, type Baglam } from './sahneKabugu.ts';
import { Kamera } from './gorunum.ts';
import { izgaraCiz, yolCiz, ok, yazi, hudKutu, seffaf, type Renk } from './kalem.ts';
import { donusumDurum, uygula, det2, HARF, BIRIM, det3, tekil3, type M2, type M3 } from './donusumDurum.ts';
import type { Donusum3B } from './donusum3b.ts';
import { ayrilirkenYap } from '../sayfa';

const virgul = (v: number, n: number) => {
  const s = (Math.abs(v) < 0.5 * 10 ** -n ? 0 : v).toFixed(n).replace('-', '−').replace('.', ',');
  return s;
};
const sayi = (v: number) => virgul(v, 2);
const SX = 100;
const KAT = 8;

const ONAYARLAR: Record<string, M2> = {
  birim: [1, 0, 0, 1],
  don30: [Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6), Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)],
  uzat: [1.8, 0, 0, 0.6],
  kayma: [1, 0.9, 0, 1],
  ayna: [-1, 0, 0, 1],
  izdusum: [1, 0.5, 0, 0],
  don_uzat: [1.2, -1.2, 0.6, 0.6],
  sifir: [0, 0, 0, 0],
};
const ONAYAR3: Record<string, M3> = {
  birim: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  uzat: [1.6, 0, 0, 0, 1, 0, 0, 0, 0.5],
  kayma: [1, 0.8, 0, 0, 1, 0, 0, 0, 1],
  don: [0.8, -0.6, 0, 0.6, 0.8, 0, 0, 0, 1],
  ayna: [1, 0, 0, 0, 1, 0, 0, 0, -1],
  izdusum: [1, 0, 0, 0, 1, 0, 0, 0, 0],
  genel: [1.2, 0.4, 0, -0.3, 0.9, 0.5, 0.2, 0, 1.4],
};

const fabrika: SahneFabrikasi = (kok, bag) => {
  const k = new Kamera();
  const zaman = bag.zaman;
  const bas = zaman.basla;
  const sureler = zaman.perdeler.map((p) => p.sure);
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;

  // Kullanıcının tuttuğu matris (hikâyenin 4. perdesinde ya da panelde)
  let kul: M2 | null = null;
  let kipSerbest = false;
  let sonDurum: ReturnType<typeof donusumDurum> | null = null;

  // ------------------------------------------------------------------------------------------
  //  Çizim
  // ------------------------------------------------------------------------------------------
  function matrisCiz(c: CanvasRenderingContext2D, r: Renk, m: M2, oklarAlfa: number, tutamakAlfa: number, halka: number) {
    const w = k.w;
    const h = k.h;
    const d = det2(m);
    const renkHarf = d < -1e-9 ? r.rotasyonel : r.sonuc;
    const X = k.X;
    const Y = k.Y;
    const dg = (x: number, y: number): [number, number] => {
      const [u, v] = uygula(m, x, y);
      return [X(u), Y(v)];
    };

    // Dönüşmüş ızgara: sabit ızgaranın nereye gittiği
    if (oklarAlfa > 0.01) {
      c.save();
      c.lineWidth = 1.3;
      c.strokeStyle = seffaf(r.secili, 0.3 * oklarAlfa);
      c.beginPath();
      for (let i = -KAT; i <= KAT; i++) {
        let [x0, y0] = dg(i, -KAT);
        let [x1, y1] = dg(i, KAT);
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        [x0, y0] = dg(-KAT, i);
        [x1, y1] = dg(KAT, i);
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
      }
      c.stroke();
      // dönüşmüş eksenler: e₁ ve e₂ doğrultuları
      c.lineWidth = 2;
      c.strokeStyle = seffaf(r.x, 0.55 * oklarAlfa);
      c.beginPath();
      let [x0, y0] = dg(-KAT, 0);
      let [x1, y1] = dg(KAT, 0);
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
      c.strokeStyle = seffaf(r.y, 0.55 * oklarAlfa);
      c.beginPath();
      [x0, y0] = dg(0, -KAT);
      [x1, y1] = dg(0, KAT);
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
      c.restore();
    }

    // Birim kare ve onun gittiği paralelkenar: alan çarpanı det
    if (oklarAlfa > 0.01) {
      const pts = [dg(0, 0), dg(1, 0), dg(1, 1), dg(0, 1)];
      c.save();
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fillStyle = seffaf(renkHarf, 0.1 * oklarAlfa);
      c.fill();
      c.setLineDash([6, 6]);
      c.strokeStyle = seffaf(renkHarf, 0.7 * oklarAlfa);
      c.lineWidth = 1.8;
      c.stroke();
      c.restore();
    }

    // Eski harf (hayalet): değişim görünsün
    const hareketli = m.some((v, i) => Math.abs(v - BIRIM[i]) > 1e-3);
    const harfYol = (mm: M2) => HARF.map(([x, y]) => [X(uygula(mm, x, y)[0]), Y(uygula(mm, x, y)[1])] as [number, number]);
    if (hareketli) {
      c.save();
      c.setLineDash([5, 6]);
      c.strokeStyle = seffaf(r.kalem, 0.32);
      c.lineWidth = 1.6;
      c.beginPath();
      harfYol(BIRIM).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.stroke();
      c.restore();
    }
    // Harf
    const harf = harfYol(m);
    c.save();
    c.beginPath();
    harf.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = seffaf(renkHarf, 0.4);
    c.fill();
    c.restore();
    yolCiz(c, [[...harf, harf[0]]], { renk: r.kalem, kalin: 3.2 });
    // Taban okları: sütunlar
    const [c1x, c1y] = uygula(m, 1, 0);
    const [c2x, c2y] = uygula(m, 0, 1);
    if (oklarAlfa > 0.01) {
      ok(c, X(0), Y(0), X(c1x), Y(c1y), r.x, 3.6, 12, oklarAlfa);
      ok(c, X(0), Y(0), X(c2x), Y(c2y), r.y, 3.6, 12, oklarAlfa);
      // Etiket okun ucunda, harfin dışına bakan yanda durur: e₁ sağ altta, e₂ sol üstte (yönler ters dönmüşse yer değişir).
      const ters = c1x * c2y - c1y * c2x < 0;
      const etiket = (ad: string, vx: number, vy: number, renk: string, yan: number) => {
        const L = Math.hypot(vx, vy) || 1;
        const nx = (yan * vy) / L, ny = (yan * vx) / L; // okun dikine, ekran yönünde (y aşağı)
        const ex = X(vx) + (vx / L) * 14 + nx * 24, ey = Y(vy) - (vy / L) * 14 + ny * 24;
        yazi(c, `${ad} → (${sayi(vx)}; ${sayi(vy)})`, ex, ey, { renk, alfa: oklarAlfa, boyut: 19, taban: 'middle', hiza: nx < -0.35 ? 'right' : 'left', arka: seffaf('#0a1a45', 0.72) });
      };
      etiket('e₁', c1x, c1y, r.x, ters ? -1 : 1);
      etiket('e₂', c2x, c2y, r.y, ters ? 1 : -1);
    }
    // Tutamaçlar: uçlardaki halka
    if (tutamakAlfa > 0.01) {
      for (const [vx, vy, renk] of [
        [c1x, c1y, r.x],
        [c2x, c2y, r.y],
      ] as const) {
        c.save();
        c.globalAlpha = tutamakAlfa;
        c.strokeStyle = renk;
        c.fillStyle = seffaf(renk, 0.25);
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(X(vx), Y(vy), 13 + 2.5 * Math.sin(halka * 3), 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();
      }
    }

    // Sayı kutusu
    const satirlar = [
      { et: 'sütun 1 (e₁)', deger: `(${sayi(m[0])}; ${sayi(m[2])})`, renk: r.x },
      { et: 'sütun 2 (e₂)', deger: `(${sayi(m[1])}; ${sayi(m[3])})`, renk: r.y },
      { et: 'det (alan çarpanı)', deger: virgul(d, 2), renk: d < -1e-9 ? r.rotasyonel : r.sonuc },
    ];
    hudKutu(c, 14, h - 16 - satirlar.length * 26 - 14, satirlar, r, oklarAlfa);
    if (oklarAlfa > 0.5 && Math.abs(d) < 0.02) yazi(c, 'det = 0: harf bir doğruya çöktü, geri dönüş yok', w / 2, 66, { renk: r.sonuc, hiza: 'center', boyut: 24 });
    else if (oklarAlfa > 0.5 && d < -0.02 && sonDurum?.perde === 4) yazi(c, 'det < 0: harf aynalandı', w / 2, 66, { renk: r.rotasyonel, hiza: 'center', boyut: 24 });
  }

  function ciz(c: CanvasRenderingContext2D, b: Baglam): boolean {
    const r = b.renk;
    const { w, h } = b;
    k.boyutla(w, h);
    k.ayarla({ ax: 0, ay: 0, fx: 0.42, fy: 0.66, sx: SX, sy: SX });
    if (kipUc) return false;
    izgaraCiz(c, k, r, { xAd: 'x', yAd: 'y' });
    const d = donusumDurum(zaman.T, bas, sureler);
    sonDurum = d;
    let m = d.m;
    let tut = d.tutamak;
    if (kul) {
      m = kul;
      tut = 1;
    }
    if (kipSerbest) {
      tut = 1;
    }
    matrisCiz(c, r, m, d.oklar, tut, zaman.T);
    return !zaman.bitti || d.perde === 4 || !!sur;
  }

  // ------------------------------------------------------------------------------------------
  //  İşaretçi: oklara tutun
  // ------------------------------------------------------------------------------------------
  function sutunlar(): { m: M2; ok: boolean } {
    if (kipSerbest && kul) return { m: kul, ok: true };
    const d = sonDurum;
    if (!d) return { m: BIRIM, ok: false };
    return { m: kul ?? d.m, ok: d.perde === 4 && d.tutamak > 0.5 };
  }
  let sur: 0 | 1 | null = null;
  const imlec = (x: number, y: number) => {
    const { m, ok: izin } = sutunlar();
    if (!izin) return 'default';
    return Math.hypot(x - k.X(m[0]), y - k.Y(m[2])) < 24 || Math.hypot(x - k.X(m[1]), y - k.Y(m[3])) < 24 ? 'grab' : 'default';
  };
  const basildi = (x: number, y: number) => {
    const { m, ok: izin } = sutunlar();
    if (!izin) return false;
    const d1 = Math.hypot(x - k.X(m[0]), y - k.Y(m[2]));
    const d2 = Math.hypot(x - k.X(m[1]), y - k.Y(m[3]));
    if (Math.min(d1, d2) > 28) return false;
    sur = d1 <= d2 ? 0 : 1;
    bag.tut();
    kul = kul ?? ([...m] as M2);
    return true;
  };
  const surukle = (x: number, y: number) => {
    if (sur === null || !kul) return;
    let u = Math.max(-4, Math.min(4, k.xTers(x)));
    let v = Math.max(-4, Math.min(4, k.yTers(y)));
    // yakındaki tam sayıya mıknatıs: birim matrise dönmek kolay olsun
    if (Math.abs(u - Math.round(u)) < 0.06) u = Math.round(u);
    if (Math.abs(v - Math.round(v)) < 0.06) v = Math.round(v);
    if (sur === 0) {
      kul = [u, kul[1], v, kul[3]];
    } else {
      kul = [kul[0], u, kul[2], v];
    }
    kutulariYaz();
  };
  const birakildi = () => {
    sur = null;
  };

  // ------------------------------------------------------------------------------------------
  //  Panel: 2×2, 3×3
  // ------------------------------------------------------------------------------------------
  const kutu2 = [...kok.querySelectorAll<HTMLInputElement>('[data-m2]')];
  const kutu3 = [...kok.querySelectorAll<HTMLInputElement>('[data-m3]')];
  const ornek2 = $<HTMLSelectElement>('select[data-ornek2]');
  const ornek3 = $<HTMLSelectElement>('select[data-ornek3]');
  const bolum2 = $('[data-bolum="2"]');
  const bolum3 = $('[data-bolum="3"]');
  const modDugme = [...kok.querySelectorAll<HTMLButtonElement>('[data-mod]')];
  const bilgi = $('[data-bilgi]');
  const hikaye = $<HTMLButtonElement>('[data-hikaye]');
  const hata = $('[data-hata]');
  const tuvalKap = $('.sahne-tuval-kap');
  let kipUc = false;
  let uc: Donusum3B | null = null;
  let ucYukleniyor = false;
  let ucHud: HTMLElement | null = null;
  let m3: M3 = [...ONAYAR3.birim] as M3;

  const oku = (e: HTMLInputElement) => +e.value.replace(',', '.');
  function kutulariYaz() {
    if (!kul) return;
    kutu2.forEach((e, i) => {
      if (document.activeElement !== e) e.value = (+kul![i].toFixed(3)).toString().replace('.', ',');
    });
    bilgiYaz();
  }
  function bilgiYaz() {
    if (!kul) return;
    const d = det2(kul);
    const t =
      Math.abs(d) < 1e-6
        ? 'det = 0: düzlem bir doğruya çöküyor, harf geri getirilemez'
        : d < 0
          ? `det = ${virgul(d, 2)}: alan ${virgul(Math.abs(d), 2)} katına çıkıyor, yön tersine döndü (ayna)`
          : `det = ${virgul(d, 2)}: alan ${virgul(d, 2)} katına çıkıyor, yön korunuyor`;
    if (bilgi.textContent !== t) bilgi.textContent = t;
  }
  function serbestAc(m: M2) {
    kul = m;
    kipSerbest = true;
    bag.tut();
    bag.cumle("Oklarının ucunu sürükle ya da kutulara sayı yaz: sütunlar e₁ ve e₂'nin gittiği yer.");
    kutulariYaz();
    bag.kirli();
  }
  kutu2.forEach((e) =>
    e.addEventListener('input', () => {
      const v = kutu2.map(oku);
      if (v.some((x) => !Number.isFinite(x))) return;
      kul = v as M2;
      serbestAc(kul);
    }),
  );
  ornek2?.addEventListener('change', () => {
    const m = ONAYARLAR[ornek2.value];
    if (m) serbestAc([...m] as M2);
  });
  hikaye?.addEventListener('click', () => {
    kul = null;
    kipSerbest = false;
    modSec(false);
    (kok as unknown as { _sahne: { git(i: number): void } })._sahne.git(0);
  });

  function ucYaz() {
    const v = kutu3.map(oku);
    if (v.some((x) => !Number.isFinite(x))) return;
    m3 = v as M3;
    if (!uc) return;
    uc.guncelle(m3);
    const s = tekil3(m3);
    const d = det3(m3);
    if (ucHud) {
      ucHud.innerHTML =
        `<div><span>det</span><b style="color:${d < -1e-9 ? 'var(--r-rotasyonel,#ff9d6b)' : 'var(--r-sonuc,#ffd166)'}">${virgul(d, 2)}</b></div>` +
        `<div><span>yarı eksenler σ₁ ≥ σ₂ ≥ σ₃</span><b>${s.map((q) => virgul(q, 2)).join(' · ')}</b></div>`;
    }
    const t =
      Math.abs(d) < 1e-6
        ? 'det = 0: küre bir düzleme (ya da daha aşağıya) çöküyor'
        : d < 0
          ? `det = ${virgul(d, 2)}: hacim ${virgul(Math.abs(d), 2)} katına çıkıyor, yön ters (ayna)`
          : `det = ${virgul(d, 2)}: hacim ${virgul(d, 2)} katına çıkıyor`;
    bilgi.textContent = t;
  }
  kutu3.forEach((e) => e.addEventListener('input', ucYaz));
  ornek3?.addEventListener('change', () => {
    const m = ONAYAR3[ornek3.value];
    if (!m) return;
    kutu3.forEach((e, i) => (e.value = String(m[i]).replace('.', ',')));
    ucYaz();
  });

  async function modSec(uc3: boolean) {
    modDugme.forEach((d) => d.setAttribute('aria-pressed', String(d.dataset.mod === (uc3 ? '3' : '2'))));
    bolum2.hidden = uc3;
    bolum3.hidden = !uc3;
    if (uc3 === kipUc) return;
    kipUc = uc3;
    const canvas = $<HTMLCanvasElement>('canvas[data-tuval]');
    canvas.style.visibility = uc3 ? 'hidden' : '';
    if (!uc3) {
      uc?.yokEt();
      uc = null;
      kok.querySelector('[data-uc-kap]')?.remove();
      ucHud = null;
      bilgi.textContent = '';
      kul ? bilgiYaz() : null;
      bag.kirli();
      return;
    }
    bag.tut();
    if (ucYukleniyor) return;
    ucYukleniyor = true;
    try {
      const { donusum3bKur } = await import('./donusum3b');
      if (!kipUc) return;
      const kap = document.createElement('div');
      kap.dataset.ucKap = '';
      Object.assign(kap.style, { position: 'absolute', inset: '0' });
      tuvalKap.appendChild(kap);
      ucHud = document.createElement('div');
      ucHud.className = 'sahne-uc-hud';
      kap.appendChild(ucHud);
      uc = donusum3bKur(kap, bag.renkler());
      bag.cumle('Birim küre, 3×3 matrisle bir elipsoite gidiyor; sürükleyerek döndür.');
      ucYaz();
    } catch (e) {
      hata.textContent = '3B sahne açılamadı (WebGL yok olabilir).';
      kipUc = false;
      modSec(false);
    } finally {
      ucYukleniyor = false;
    }
  }
  modDugme.forEach((d) => d.addEventListener('click', () => void modSec(d.dataset.mod === '3')));
  ayrilirkenYap(() => {
    uc?.yokEt();
    uc = null;
  });

  return {
    ciz,
    boyut: () => {},
    imlec,
    basildi,
    surukle,
    birakildi,
    perdeDegisti: (yeni) => {
      if (yeni !== 4) {
        kul = null;
        kipSerbest = false;
      }
    },
    yokEt: () => {
      uc?.yokEt();
      uc = null;
    },
  };
};

export function kur(kok: HTMLElement) {
  return sahneKabugu(kok, fabrika);
}
