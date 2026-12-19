// İntegral tezgâhının üç deneyi (v0.12): Fizik modu, Yuvarlanma yarışı, Monte Carlo.
// Hesap integralFizik.ts'te; burada sadece arayüz ve 2B tuval çizimi var. Bölüm kapalıyken hiçbir
// şey hesaplanmaz, çizilmez ve hiçbir animasyon çalışmaz.
import { tuvalHazirla, YAZI_HUD } from '../sim/grafik';
import { animAcik } from '../ayarlar.js';
import { katliIntegral, tanimEsit, IORNEKLER, type Kurulum } from './integral';
import {
  fizikHesapla, bolgeNoktalari, YARIS_SEKILLERI, yarisSirasi, yuvarlanmaYolu, yaricapKestir,
  mcBaslat, mcAt, mcTahmin, mcStdHata, type V3, type MCDurumu,
} from './integralFizik';

interface Renk {
  metin: string;
  soluk: string;
  cizgi: string;
  vurgu: string;
  vurgu2: string;
  sicak: string;
  zemin: string;
}
interface Ayar {
  R: Renk;
  tex: (s: string) => string;
  ornekSec: HTMLSelectElement | null;
}

const sayi = (x: number, h = 6) => (Number.isFinite(x) ? String(Number(x.toPrecision(h))) : '—');
/** Sayısal gürültüyü (1e-17 gibi) sıfır say. */
const temiz = (v: number, olcek: number) => (Math.abs(v) < 1e-9 * Math.max(1, olcek) ? 0 : v);

export function deneyKur(kok: HTMLElement, { R, tex, ornekSec }: Ayar) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const kutu = (ad: string) => $<HTMLDetailsElement>(`[data-deney="${ad}"]`);
  const fizikKutu = kutu('fizik');
  const yarisKutu = kutu('yaris');
  const mcKutu = kutu('mc');

  let k: Kurulum | null = null;
  let katlilikOnce = 0;
  const kirli = { fizik: true, yaris: true, mc: true };

  // =========================================================================================
  //  Fizik modu
  // =========================================================================================
  let eksen: 'x' | 'y' | 'z' = 'z';
  let merkezden = false;
  let don = true;
  let fz: { kutle: number; km: V3; I: number } | null = null;
  let noktalar: { p: V3; f: number }[] = [];
  let aci = 0.6;
  let fzCerceve = 0;
  const fzTuval = $<HTMLCanvasElement>('[data-fz-tuval]');
  const fzSonuc = $('[data-fz-sonuc]');
  const eksenVec = (): V3 => (eksen === 'x' ? [1, 0, 0] : eksen === 'y' ? [0, 1, 0] : [0, 0, 1]);

  function fizikYenile() {
    if (!fizikKutu.open) return;
    if (!k) {
      fzSonuc.innerHTML = '<span class="uyari">Önce integraldeki hatayı düzelt.</span>';
      return;
    }
    if (kirli.fizik) {
      noktalar = bolgeNoktalari(k, 900);
      kirli.fizik = false;
    }
    fz = fizikHesapla(k, eksenVec(), merkezden);
    const { kutle, km, I } = fz;
    if (!(kutle > 0)) {
      fzSonuc.innerHTML = '<span class="uyari">Kütle sıfır ya da eksi çıktı: yoğunluk (f) bölgede eksi değerler alıyor olabilir.</span>';
      fizikCiz();
      return;
    }
    const e = eksenVec();
    const ek = km[0] * e[0] + km[1] * e[1] + km[2] * e[2];
    const d2 = Math.max(0, km[0] ** 2 + km[1] ** 2 + km[2] ** 2 - ek * ek); // orijinden geçen eksene merkezin uzaklığının karesi
    const L = k.katlilik;
    const buyuk = Math.max(Math.abs(km[0]), Math.abs(km[1]), Math.abs(km[2]));
    for (let i = 0; i < 3; i++) km[i] = temiz(km[i], buyuk);
    const merkezYazi = L === 1 ? `(${sayi(km[0])})` : L === 2 ? `(${sayi(km[0])}, ${sayi(km[1])})` : `(${sayi(km[0])}, ${sayi(km[1])}, ${sayi(km[2])})`;
    const IKm = merkezden ? I : I - kutle * d2;
    const IOr = merkezden ? I + kutle * d2 : I;
    const satirlar = [
      `kütle ${tex(`M = ${sayi(kutle)}`)}`,
      `kütle merkezi ${tex(`\\bar{r} = ${merkezYazi.replace(/^\(/, '\\left(').replace(/\)$/, '\\right)')}`)}`,
      `eylemsizlik momenti, ${eksen} ekseni${merkezden ? ' (merkezden)' : ' (orijinden)'}: ${tex(`I = ${sayi(I)}`)} &nbsp; ${tex(`I/M = ${sayi(I / kutle)}`)}`,
    ];
    if (d2 > 1e-10) {
      satirlar.push(
        `paralel eksen: ${tex(`I_{\\text{orijin}} = I_{\\text{merkez}} + M d^2`)} ${tex(`\\;\\Rightarrow\\; ${sayi(IOr)} = ${sayi(IKm)} + ${sayi(kutle)}\\cdot ${sayi(d2)}`)}`,
      );
    }
    fzSonuc.innerHTML = satirlar.map((s) => `<div>${s}</div>`).join('');
    fizikCiz();
  }

  function fizikCiz() {
    const x = fzTuval.getContext('2d');
    if (!x || !fzTuval.clientWidth) return;
    const [w, h] = tuvalHazirla(fzTuval, x);
    if (!fz || !noktalar.length) return;
    const e = eksenVec();
    const o: V3 = merkezden ? fz.km : [0, 0, 0];
    const yardimci: V3 = Math.abs(e[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    // r0 = yardımcı × e (birime çekilmiş), d = e × r0
    const r0: V3 = [yardimci[1] * e[2] - yardimci[2] * e[1], yardimci[2] * e[0] - yardimci[0] * e[2], yardimci[0] * e[1] - yardimci[1] * e[0]];
    const rn = Math.hypot(...r0);
    r0[0] /= rn;
    r0[1] /= rn;
    r0[2] /= rn;
    const dv: V3 = [e[1] * r0[2] - e[2] * r0[1], e[2] * r0[0] - e[0] * r0[2], e[0] * r0[1] - e[1] * r0[0]];
    const nok = (p: V3) => {
      const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
      return [q[0] * e[0] + q[1] * e[1] + q[2] * e[2], q[0] * r0[0] + q[1] * r0[1] + q[2] * r0[2], q[0] * dv[0] + q[1] * dv[1] + q[2] * dv[2]];
    };
    let en = 1e-9;
    const yerel = noktalar.map((n) => nok(n.p));
    for (const q of yerel) en = Math.max(en, Math.hypot(q[0], q[1], q[2]));
    const km = nok(fz.km);
    en = Math.max(en, Math.hypot(km[0], km[1], km[2]));
    const A = 0.45;
    const olcek = (0.42 * Math.min(w, h)) / en;
    const cx = w / 2;
    const cy = h / 2;
    const ekr = (a: number, b: number, c: number): [number, number, number] => {
      const b2 = b * Math.cos(aci) - c * Math.sin(aci);
      const c2 = b * Math.sin(aci) + c * Math.cos(aci);
      return [cx + b2 * olcek, cy - (a * Math.cos(A) - c2 * Math.sin(A)) * olcek, c2];
    };
    // eksen
    x.strokeStyle = R.vurgu;
    x.lineWidth = 1.4;
    x.setLineDash([6, 4]);
    x.beginPath();
    const u1 = ekr(-en * 1.05, 0, 0);
    const u2 = ekr(en * 1.05, 0, 0);
    x.moveTo(u1[0], u1[1]);
    x.lineTo(u2[0], u2[1]);
    x.stroke();
    x.setLineDash([]);
    let fLo = Infinity;
    let fHi = -Infinity;
    for (const n of noktalar) {
      fLo = Math.min(fLo, n.f);
      fHi = Math.max(fHi, n.f);
    }
    x.fillStyle = R.sicak;
    noktalar.forEach((n, i) => {
      const [sx, sy, derin] = ekr(yerel[i][0], yerel[i][1], yerel[i][2]);
      const t = fHi > fLo ? (n.f - fLo) / (fHi - fLo) : 0.6;
      x.globalAlpha = Math.max(0.12, Math.min(0.9, 0.18 + 0.55 * t + 0.25 * (derin / en)));
      x.fillRect(sx - 1, sy - 1, 2.2, 2.2);
    });
    x.globalAlpha = 1;
    // kütle merkezi
    const c = ekr(km[0], km[1], km[2]);
    x.strokeStyle = R.vurgu2;
    x.lineWidth = 2;
    x.beginPath();
    x.arc(c[0], c[1], 6, 0, Math.PI * 2);
    x.moveTo(c[0] - 9, c[1]);
    x.lineTo(c[0] + 9, c[1]);
    x.moveTo(c[0], c[1] - 9);
    x.lineTo(c[0], c[1] + 9);
    x.stroke();
    x.font = YAZI_HUD;
    x.fillStyle = R.vurgu2;
    x.textAlign = 'left';
    x.fillText('kütle merkezi', c[0] + 11, c[1] - 8);
    x.fillStyle = R.vurgu;
    x.fillText(`${eksen} ekseni${merkezden ? ' · merkezden' : ''}`, 8, 14);
  }

  function fizikDon() {
    cancelAnimationFrame(fzCerceve);
    if (!fizikKutu.open || !don || !animAcik()) return;
    let son = performance.now();
    const adim = (t: number) => {
      aci += (t - son) * 0.0012;
      son = t;
      fizikCiz();
      fzCerceve = requestAnimationFrame(adim);
    };
    fzCerceve = requestAnimationFrame(adim);
  }

  fizikKutu.addEventListener('toggle', () => {
    fizikYenile();
    fizikDon();
  });
  $$('[data-fz-eksen]').forEach((d) =>
    d.addEventListener('click', () => {
      eksen = d.dataset.fzEksen as 'x' | 'y' | 'z';
      $$('[data-fz-eksen]').forEach((b) => b.setAttribute('aria-pressed', String(b === d)));
      fizikYenile();
    }),
  );
  const merkezDugme = $<HTMLButtonElement>('[data-fz-merkez]');
  merkezDugme.addEventListener('click', () => {
    merkezden = !merkezden;
    merkezDugme.setAttribute('aria-pressed', String(merkezden));
    fizikYenile();
  });
  const donDugme = $<HTMLButtonElement>('[data-fz-don]');
  donDugme.addEventListener('click', () => {
    don = !don;
    donDugme.setAttribute('aria-pressed', String(don));
    fizikDon();
    if (!don) fizikCiz();
  });

  // =========================================================================================
  //  Yuvarlanma yarışı
  // =========================================================================================
  interface Serit {
    id: string;
    ad: string;
    k: number;
    tex: string;
    ozel?: boolean;
  }
  let seritler: Serit[] = YARIS_SEKILLERI.map((s) => ({ ...s }));
  let ozelNot = '';
  let tahmin: string | null = null;
  const YOL = 1.2;
  let yrCerceve = 0;
  let yrT0 = 0;
  let yrKosuyor = false;
  let yrBitti = false;
  const yrTuval = $<HTMLCanvasElement>('[data-yr-tuval]');
  const yrSonuc = $('[data-yr-sonuc]');
  const yrAci = $<HTMLInputElement>('[data-yr-aci]');
  const yrAciCikti = $('[data-yr-aci-cikti]');
  const radyan = () => (Number(yrAci.value) * Math.PI) / 180;
  const KISA: Record<string, string> = { disk: 'dolu disk', halka: 'ince halka', kure: 'dolu küre', kabuk: 'boş küre' };

  function seritleriKur() {
    seritler = YARIS_SEKILLERI.map((s) => ({ ...s }));
    ozelNot = '';
    if (k && k.katlilik >= 2) {
      const s = fizikHesapla(k, [0, 0, 1], true);
      const Ry = yaricapKestir(k, s.km);
      const kc = s.I / (s.kutle * Ry * Ry);
      if (s.kutle > 0 && Ry > 0 && Number.isFinite(kc) && kc > 0) {
        seritler.push({ id: 'ozel', ad: 'Senin cismin', k: kc, tex: sayi(kc, 3), ozel: true });
        ozelNot = `Senin cismin: yoğunluğu f olan cisim, z ekseni etrafında yuvarlanıyor; kütle merkezinden en uzak noktası yarıçap sayıldı (R ≈ ${sayi(Ry, 3)}).`;
      }
    }
    if (tahmin && !seritler.some((s) => s.id === tahmin)) tahmin = null;
    const kap = $('[data-yr-tahmin]');
    kap.innerHTML = '';
    for (const s of seritler) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dugme';
      b.dataset.yrSec = s.id;
      b.setAttribute('aria-pressed', String(tahmin === s.id));
      b.textContent = s.ad === 'Senin cismin' ? s.ad : (KISA[s.id] ?? s.ad);
      b.addEventListener('click', () => {
        if (yrKosuyor) return;
        tahmin = s.id;
        kap.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      });
      kap.append(b);
    }
  }

  function yarisYenile() {
    if (!yarisKutu.open) return;
    if (kirli.yaris) {
      seritleriKur();
      kirli.yaris = false;
      yrSifirla();
    } else yarisCiz(0);
    yrAciCikti.textContent = `${yrAci.value}°`;
  }

  function yarisCiz(t: number) {
    const x = yrTuval.getContext('2d');
    if (!x || !yrTuval.clientWidth) return;
    const [w, h] = tuvalHazirla(yrTuval, x);
    const n = seritler.length;
    const a = radyan();
    const kenar = 6;
    const yer = (w - 2 * kenar) / n;
    const ust = 24;
    const alt = h - 26;
    const r = Math.min(yer * 0.3, 20);
    const yol = alt - ust - 2 * r;
    x.font = YAZI_HUD;
    x.textAlign = 'center';
    x.lineWidth = 1;
    // çizgiler
    x.strokeStyle = R.cizgi;
    x.fillStyle = R.soluk;
    x.globalAlpha = 0.5;
    for (let i = 0; i <= n; i++) {
      x.beginPath();
      x.moveTo(kenar + i * yer, ust);
      x.lineTo(kenar + i * yer, alt);
      x.stroke();
    }
    x.globalAlpha = 1;
    x.strokeStyle = R.vurgu2;
    x.beginPath();
    x.moveTo(kenar, alt);
    x.lineTo(w - kenar, alt);
    x.stroke();
    seritler.forEach((s, i) => {
      const cx = kenar + (i + 0.5) * yer;
      const yolu = yuvarlanmaYolu(s.k, a, YOL, t);
      const cy = ust + r + yol * (yolu / YOL);
      const donme = (yolu / YOL) * (yol / r);
      const renk = s.ozel ? R.sicak : R.vurgu;
      x.strokeStyle = renk;
      x.fillStyle = renk;
      x.lineWidth = s.id === 'halka' ? 4 : s.id === 'kabuk' ? 2.6 : 1.8;
      x.setLineDash(s.ozel ? [4, 3] : []);
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      if (s.id === 'disk' || s.id === 'kure' || s.ozel) {
        x.globalAlpha = s.id === 'kure' ? 0.45 : 0.22;
        x.fill();
        x.globalAlpha = 1;
      }
      x.stroke();
      x.setLineDash([]);
      x.lineWidth = 1.4;
      x.beginPath();
      x.moveTo(cx, cy);
      x.lineTo(cx + r * Math.cos(donme), cy + r * Math.sin(donme));
      if (s.id !== 'kure') {
        x.moveTo(cx, cy);
        x.lineTo(cx - r * Math.cos(donme), cy - r * Math.sin(donme));
      }
      x.stroke();
      x.fillStyle = R.metin;
      x.fillText(s.ozel ? 'senin' : (KISA[s.id] ?? s.ad), cx, 14);
      const bitti = bitisler.get(s.id);
      if (bitti !== undefined && t >= bitti) {
        x.fillStyle = R.sicak;
        x.fillText(`${sayi(bitti, 3)} s`, cx, h - 8);
      }
    });
  }
  let bitisler = new Map<string, number>();

  function yrSifirla() {
    cancelAnimationFrame(yrCerceve);
    yrKosuyor = false;
    yrBitti = false;
    bitisler = new Map();
    yrSonuc.innerHTML = '';
    yarisCiz(0);
  }

  function yrBasla() {
    if (yrKosuyor) return;
    if (!tahmin) {
      yrSonuc.innerHTML = '<span class="uyari">Önce hangisinin önce varacağını seç.</span>';
      return;
    }
    const a = radyan();
    const sira = yarisSirasi(seritler, a, YOL);
    bitisler = new Map(sira.map((s) => [s.id, s.sure]));
    yrSonuc.innerHTML = '';
    yrBitti = false;
    if (!animAcik()) {
      yrSonucYaz(sira);
      yarisCiz(sira[sira.length - 1].sure + 1);
      return;
    }
    yrKosuyor = true;
    yrT0 = performance.now();
    const adim = (now: number) => {
      const t = (now - yrT0) / 1000;
      yarisCiz(t);
      if (t < sira[sira.length - 1].sure + 0.15) yrCerceve = requestAnimationFrame(adim);
      else {
        yrKosuyor = false;
        yrSonucYaz(sira);
      }
    };
    yrCerceve = requestAnimationFrame(adim);
  }

  function yrSonucYaz(sira: { id: string; sure: number }[]) {
    yrBitti = true;
    const ad = (id: string) => seritler.find((s) => s.id === id)!;
    const kazanan = sira[0];
    const tuttu = tahmin === kazanan.id;
    const a = radyan();
    const satir = sira
      .map((s, i) => `<div>${i + 1}. ${ad(s.id).ozel ? 'senin cismin' : (KISA[s.id] ?? ad(s.id).ad)} &nbsp; ${tex(`k = ${ad(s.id).tex}`)} &nbsp; ${tex(`t = ${sayi(s.sure, 4)}\\,\\text{s}`)}</div>`)
      .join('');
    yrSonuc.innerHTML =
      `<div><b>${tuttu ? 'Tahmin tuttu.' : `Tahmin tutmadı: kazanan ${ad(kazanan.id).ozel ? 'senin cismin' : (KISA[kazanan.id] ?? ad(kazanan.id).ad)}.`}</b></div>` +
      satir +
      `<div class="soluk">${tex(`a = \\dfrac{g\\sin\\theta}{1+k}`)} &nbsp; ${tex(`\\theta = ${yrAci.value}^\\circ`)}. k küçüldükçe dönme kinetik enerjisine daha az pay gidiyor, cisim daha çok öteleniyor.</div>` +
      (ozelNot && seritler.some((s) => s.ozel) ? `<div class="soluk">${ozelNot}</div>` : '');
    void a;
  }

  yarisKutu.addEventListener('toggle', yarisYenile);
  yrAci.addEventListener('input', () => {
    yrAciCikti.textContent = `${yrAci.value}°`;
    if (!yrKosuyor) yrSifirla();
  });
  $('[data-yr-basla]').addEventListener('click', () => {
    if (yrBitti) yrSifirla();
    yrBasla();
  });
  $('[data-yr-sifirla]').addEventListener('click', yrSifirla);

  // =========================================================================================
  //  Monte Carlo
  // =========================================================================================
  const mcDart = $<HTMLCanvasElement>('[data-mc-dart]');
  const mcHata = $<HTMLCanvasElement>('[data-mc-hata]');
  const mcSonuc = $('[data-mc-sonuc]');
  const mcDugmeler = $$<HTMLButtonElement>('[data-mc-at], [data-mc-pi]');
  let mc: MCDurumu | null = null;
  let kesin = NaN;
  let dartlar: { x: number; y: number; ic: boolean }[] = [];
  let kayit: { n: number; hata: number }[] = [];
  let sinirlar = { x0: 0, x1: 1, y0: 0, y1: 1 };
  let mcAtiliyor = false;
  let piBekliyor = false;
  const DART_TUTULAN = 2500;

  function mcSifirla() {
    mcAtiliyor = false;
    dartlar = [];
    kayit = [];
    mc = k ? mcBaslat(k, 1) : null;
    kesin = NaN;
    kirli.mc = true;
    if (mcKutu.open) mcYenile();
  }

  function mcSinirlar() {
    if (!k || !mc) return;
    const kt = mc.kutu;
    const d = k.adlar.length;
    const q = new Array(d).fill(0);
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    const adet = 6;
    const yinele = (j: number) => {
      if (j === d) {
        const p = k!.kartezyen(q, [0, 0, 0]);
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        y0 = Math.min(y0, k!.katlilik === 1 ? 0 : p[1]);
        y1 = Math.max(y1, k!.katlilik === 1 ? 1 : p[1]);
        return;
      }
      for (let i = 0; i < adet; i++) {
        q[j] = kt.alt[j] + ((kt.ust[j] - kt.alt[j]) * i) / (adet - 1);
        yinele(j + 1);
      }
    };
    yinele(0);
    const px = (x1 - x0) * 0.05 || 0.5;
    const py = (y1 - y0) * 0.05 || 0.5;
    sinirlar = { x0: x0 - px, x1: x1 + px, y0: y0 - py, y1: y1 + py };
  }

  function mcYenile() {
    if (!mcKutu.open) return;
    if (!k || !mc) {
      mcSonuc.innerHTML = '<span class="uyari">Önce integraldeki hatayı düzelt.</span>';
      return;
    }
    if (kirli.mc) {
      kesin = katliIntegral(k).deger;
      mcSinirlar();
      kirli.mc = false;
    }
    mcCiz();
    if (piBekliyor) {
      piBekliyor = false;
      mcAtAdet(10000);
    }
  }

  function mcCiz() {
    mcDartCiz();
    mcHataCiz();
    mcYaz();
  }

  function mcYaz() {
    if (!k || !mc) return;
    if (!mc.n) {
      mcSonuc.innerHTML = `<span class="soluk">Henüz dart yok. Kesin değer: ${tex(`I = ${sayi(kesin)}`)}</span>`;
      return;
    }
    const t = mcTahmin(mc);
    const s = mcStdHata(mc);
    let yazi =
      `<div>${tex(`N = ${mc.n}`)} &nbsp; tahmin ${tex(`I \\approx ${sayi(t)} \\pm ${sayi(s, 2)}`)}</div>` +
      `<div>kesin ${tex(`I = ${sayi(kesin)}`)} &nbsp; gerçek hata ${tex(`${sayi(Math.abs(t - kesin), 3)}`)}</div>`;
    const ceyrek = IORNEKLER.find((o) => o.id === 'ceyrek-daire')!;
    if (tanimEsit(k.tanim, ceyrek.tanim)) {
      yazi += `<div>dört katı ${tex(`4I \\approx ${sayi(4 * t, 5)}`)} &nbsp; ${tex(`\\pi = ${Math.PI.toFixed(5)}`)}</div>`;
    }
    mcSonuc.innerHTML = yazi;
  }

  function mcDartCiz() {
    const x = mcDart.getContext('2d');
    if (!x || !mcDart.clientWidth || !k || !mc) return;
    const [w, h] = tuvalHazirla(mcDart, x);
    const { x0, x1, y0, y1 } = sinirlar;
    const ol = Math.min((w - 16) / (x1 - x0), (h - 16) / (y1 - y0));
    const ox = (w - ol * (x1 - x0)) / 2;
    const oy = (h - ol * (y1 - y0)) / 2;
    const px = (v: number) => ox + (v - x0) * ol;
    const py = (v: number) => h - oy - (v - y0) * ol;
    x.strokeStyle = R.cizgi;
    x.lineWidth = 1;
    x.strokeRect(px(x0), py(y1), (x1 - x0) * ol, (y1 - y0) * ol);
    for (const d of dartlar) {
      x.fillStyle = d.ic ? R.vurgu2 : R.soluk;
      x.globalAlpha = d.ic ? 0.85 : 0.35;
      x.fillRect(px(d.x) - 1, py(d.y) - 1, 2, 2);
    }
    x.globalAlpha = 1;
    x.font = YAZI_HUD;
    x.fillStyle = R.vurgu2;
    x.textAlign = 'left';
    x.fillText('içine düşen', 8, 14);
    x.fillStyle = R.soluk;
    x.fillText('düşmeyen', 8, 28);
  }

  function mcHataCiz() {
    const x = mcHata.getContext('2d');
    if (!x || !mcHata.clientWidth) return;
    const [w, h] = tuvalHazirla(mcHata, x);
    const sol = 40;
    const sag = w - 10;
    const ust = 10;
    const alt = h - 22;
    x.font = YAZI_HUD;
    x.fillStyle = R.soluk;
    x.strokeStyle = R.cizgi;
    x.lineWidth = 1;
    if (!mc || kayit.length < 1 || !mc.n) {
      x.textAlign = 'left';
      x.fillText('dart attıkça hata eğrisi çizilir', sol, h / 2);
      return;
    }
    const nMax = Math.max(100, mc.n);
    const lx1 = Math.ceil(Math.log10(nMax));
    const c = mcStdHata(mc) * Math.sqrt(mc.n);
    const hataLog = kayit.filter((p) => p.hata > 0).map((p) => Math.log10(p.hata));
    const kLog = (n: number) => Math.log10(c) - 0.5 * Math.log10(n);
    let ly0 = Math.min(kLog(nMax), ...hataLog) - 0.3;
    let ly1 = Math.max(kLog(1), ...hataLog, -0.5) + 0.1;
    if (!(ly1 > ly0)) {
      ly0 = -3;
      ly1 = 0;
    }
    ly0 = Math.floor(Math.max(ly0, kLog(nMax) - 1.5));
    if (!(ly1 > ly0)) ly1 = ly0 + 1;
    ly1 = Math.ceil(ly1);
    const X = (n: number) => sol + (Math.log10(n) / lx1) * (sag - sol);
    const Y = (e: number) => alt - ((Math.log10(e) - ly0) / (ly1 - ly0)) * (alt - ust);
    x.textAlign = 'center';
    for (let i = 0; i <= lx1; i++) {
      const px = sol + (i / lx1) * (sag - sol);
      x.globalAlpha = 0.4;
      x.beginPath();
      x.moveTo(px, ust);
      x.lineTo(px, alt);
      x.stroke();
      x.globalAlpha = 1;
      x.fillText(i === 0 ? '1' : i === 1 ? '10' : `10^${i}`, px, h - 8);
    }
    x.textAlign = 'right';
    for (let j = ly0; j <= ly1; j++) {
      const py = alt - ((j - ly0) / (ly1 - ly0)) * (alt - ust);
      x.globalAlpha = 0.4;
      x.beginPath();
      x.moveTo(sol, py);
      x.lineTo(sag, py);
      x.stroke();
      x.globalAlpha = 1;
      x.fillText(`10^${j}`, sol - 4, py + 3);
    }
    // 1/√N eğrisi: σ/√N
    x.strokeStyle = R.vurgu2;
    x.lineWidth = 1.6;
    x.setLineDash([5, 4]);
    x.beginPath();
    x.moveTo(X(1), Y(c));
    x.lineTo(X(nMax), Y(c / Math.sqrt(nMax)));
    x.stroke();
    x.setLineDash([]);
    // gerçek hatalar
    x.strokeStyle = R.sicak;
    x.fillStyle = R.sicak;
    x.lineWidth = 1.4;
    x.beginPath();
    let ilk = true;
    for (const p of kayit) {
      if (!(p.hata > 0)) continue;
      const a = X(p.n);
      const b = Math.min(alt, Y(p.hata));
      if (ilk) x.moveTo(a, b);
      else x.lineTo(a, b);
      ilk = false;
    }
    x.stroke();
    for (const p of kayit) if (p.hata > 0) x.fillRect(X(p.n) - 1.5, Math.min(alt, Y(p.hata)) - 1.5, 3, 3);
    x.textAlign = 'left';
    x.fillStyle = R.sicak;
    x.fillText('gerçek hata', sol + 6, ust + 8);
    x.fillStyle = R.vurgu2;
    x.fillText('σ/√N', sol + 6 + x.measureText('gerçek hata').width + 12, ust + 8);
  }

  /** Dartları parça parça at: büyük sayılarda arayüz donmasın. */
  function mcAtAdet(adet: number) {
    if (!k || !mc || mcAtiliyor) return;
    mcAtiliyor = true;
    mcDugmeler.forEach((b) => (b.disabled = true));
    const hedef = mc.n + adet;
    const ilkK = k;
    const parca = () => {
      if (!k || k !== ilkK || !mc || !mcAtiliyor) {
        mcDugmeler.forEach((b) => (b.disabled = false));
        return;
      }
      const kalan = hedef - mc.n;
      const bu = Math.min(kalan, 25000);
      const son = mcAt(k, mc, bu, Math.min(bu, 400));
      for (const d of son) {
        const p = k.kartezyen(d.q, [0, 0, 0]);
        dartlar.push({ x: p[0], y: k.katlilik === 1 ? ((dartlar.length * 0.6180339) % 1) : p[1], ic: d.icinde });
      }
      if (dartlar.length > DART_TUTULAN) dartlar.splice(0, dartlar.length - DART_TUTULAN);
      const sonKayit = kayit[kayit.length - 1];
      if (!sonKayit || mc.n >= sonKayit.n * 1.15 || mc.n >= hedef) kayit.push({ n: mc.n, hata: Math.abs(mcTahmin(mc) - kesin) });
      mcCiz();
      if (mc.n < hedef) setTimeout(parca, 0);
      else {
        mcAtiliyor = false;
        mcDugmeler.forEach((b) => (b.disabled = false));
      }
    };
    parca();
  }

  mcKutu.addEventListener('toggle', mcYenile);
  $$('[data-mc-at]').forEach((d) => d.addEventListener('click', () => mcAtAdet(Number(d.dataset.mcAt))));
  $('[data-mc-sifirla]').addEventListener('click', mcSifirla);
  $('[data-mc-pi]').addEventListener('click', () => {
    piBekliyor = true;
    mcKutu.open = true;
    if (ornekSec && ornekSec.value !== 'ceyrek-daire') {
      ornekSec.value = 'ceyrek-daire';
      ornekSec.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      mcSifirla();
    }
  });

  // =========================================================================================
  return {
    /** Tezgâh yeniden hesapladığında: kurulum (hata varsa null). */
    guncelle(yeni: Kurulum | null) {
      k = yeni;
      if (yeni && yeni.katlilik !== katlilikOnce) {
        katlilikOnce = yeni.katlilik;
        eksen = yeni.katlilik === 1 ? 'y' : 'z';
        $$('[data-fz-eksen]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fzEksen === eksen)));
      }
      kirli.fizik = true;
      kirli.yaris = true;
      kirli.mc = true;
      mcAtiliyor = false;
      mcDugmeler.forEach((b) => (b.disabled = false));
      dartlar = [];
      kayit = [];
      mc = yeni ? mcBaslat(yeni, 1) : null;
      fizikYenile();
      yarisYenile();
      mcYenile();
    },
  };
}
