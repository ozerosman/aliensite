// KARŞILAŞTIRICI · GÖREV, DEVRALMA, YAKINLAŞMA, BOZ. Önce gürültülü sinyalde "büyük mü" diyorsun (tuş basılı = çıkış toprağa çekili),
// sonra LM393 aynı sinyale bakıyor; histerezis bandını açınca çıkış kaç kez çevriliyor.
// Hesap: ../karsilastirici-fizik.ts (esikler, rhBul, esikGecisi, yukselme, enKucukRp), ../entegre-fizik.ts (en alt kat).
import { LM393, esikler, rhBul, esikGecisi, rastgele, normal, yukselme, enKucukRp, mV, ondalik } from '../karsilastirici-fizik.ts';
import { PHI0, gecisHizi } from '../entegre-fizik.ts';
import { azHareket, arayuzKur, tuvalKur, renkleriOku, izCiz, lejant, donguKur, MONO, virgul, type Seri } from './ortak.ts';
import { yakinlasmaKur, kartCiz, paketIciCiz, type Kat } from './kat.ts';
import { Kavsak, kesitCiz } from './kavsak.ts';

const SURE = 20, FS = 100; // s, örnek/s
const VCC = 5, RP = 10e3, VREF = 1.5, RTH = 10e3, SIG = 0.06; // V, Ω, V, Ω, V (gürültü standart sapması)
const TAU = 2 * Math.PI;

/** Aynı sinyal her sahnede: sabit tohumlu, ~40 ms'lik korelasyonlu gürültü + 10 s periyotlu yavaş sinüs (tepeden başlar, eşiği 20 s'de 4 kez geçer). */
const sinyal = (() => {
  const r = rastgele(11), v: number[] = [];
  let n = 0;
  const rho = Math.exp(-1 / FS / 0.04);
  for (let i = 0; i <= SURE * FS; i++) { n = rho * n + Math.sqrt(1 - rho * rho) * SIG * normal(r); v.push(VREF + 0.4 * Math.cos((TAU * i) / FS / 10) + n); }
  return v;
})();
const zamanlar = sinyal.map((_, i) => i / FS);
const durum = (Vh: number) => {
  const e = esikler({ Vcc: VCC, Rp: RP, Vref: VREF, Rth: RTH, Rh: rhBul(Vh, { Vcc: VCC, Rp: RP, Vref: VREF, Rth: RTH }) });
  return { e, g: esikGecisi(sinyal, e.UT, e.LT, true) };
};
const Voh = VCC, Vol = esikler({ Vcc: VCC, Rp: RP, Vref: VREF, Rth: RTH, Rh: Infinity }).Vol;
const adim = (d: boolean[]) => d.map((y) => (y ? Voh : Vol));
let paylasilanEl: { t: number[]; v: number[]; gecis: number } | null = null;

export function gorevKur(kok: HTMLElement, bolum: 'gorev' | 'devral' = 'gorev') {
  const R = renkleriOku(kok), U = arayuzKur(kok), T = tuvalKur(U.tuval());
  T.cv.style.height = '480px';
  T.cv.setAttribute('aria-label', 'Gürültülü sinyal, eşik çizgisi ve çıkışın zamanla değişimi');
  let mod: 'el' | 'parca' = bolum === 'devral' ? 'parca' : 'el';
  let faz: 'hazir' | 'kosuyor' | 'bitti' = 'hazir';
  let t = 0, basili = false, Vh = 0;
  let el: { t: number[]; v: number[]; gecis: number } | null = paylasilanEl;
  const cur = { t: [] as number[], v: [] as number[], gecis: 0 };
  let son: boolean | null = null; // çıkışın son durumu; ilk örnek sayılmaz
  const noktalar: { x: number; y: number; ben?: boolean }[] = [];
  const sEl = U.sonuc('Elle: çıkışı kaç kez çevirdin');
  const sIdeal = U.sonuc('Sinyal eşiği geçti');
  const sKar = U.sonuc('LM393: çıkış çevrilme sayısı');
  const sBant = U.sonuc('Eşikler (UT / LT)');
  const not = U.not();
  sIdeal.yaz('4 kez');
  const bGo = U.dugme('Başla (20 s)', () => basla('el'));
  const bOp = U.dugme('Karşılaştırıcı baksın', () => basla('parca'));
  bOp.disabled = !el && bolum !== 'devral';
  if (bolum === 'devral') {
    U.kaydirici('Histerezis bandı Vh', 0, 400, 5, 0, (v) => `${v} mV`, (v) => { Vh = v / 1000; basla('parca'); });
    U.dugme('Bu bandı işaretle', () => { const d = durum(Vh); noktalar.push({ x: Vh * 1000, y: d.g.gecis }); });
    U.dugme('Bütün bantları tara', () => { noktalar.length = 0; for (let b = 0; b <= 400; b += 10) noktalar.push({ x: b, y: durum(b / 1000).g.gecis }); });
    U.dugme('İşaretleri sil', () => { noktalar.length = 0; });
  }
  const yaz = () => {
    const d = durum(Vh);
    sBant.yaz(`${virgul(d.e.UT, 3)} V / ${virgul(d.e.LT, 3)} V`);
    return d;
  };
  yaz();
  function basla(m: 'el' | 'parca') {
    mod = m; faz = 'kosuyor'; t = 0; cur.t = []; cur.v = []; cur.gecis = 0; son = null;
    if (m === 'parca' && paylasilanEl && !el) el = paylasilanEl;
    if (m === 'el') { Vh = 0; bGo.disabled = true; setTimeout(() => (bGo.disabled = false), 400); }
    const d = yaz();
    if (m === 'parca') { const gk = d.g.gecis; sKar.yaz(`${gk}`, gk > 4 ? 'uyari' : 'parca'); }
    not.textContent = m === 'el' ? 'Sinyal eşiğin üstündeyken Boşluk ya da fare tuşunu basılı tut (çıkışı toprağa çekmiş olursun); altındayken bırak.' : `Karşılaştırıcı aynı sinyale bakıyor. Bant ${virgul(Vh * 1000, 0)} mV: eşikler ${virgul(d.e.LT, 3)} V ve ${virgul(d.e.UT, 3)} V.`;
  }
  const tus = (e: KeyboardEvent, a: boolean) => { if (e.code === 'Space' && mod === 'el' && faz === 'kosuyor') { basili = a; e.preventDefault(); } };
  T.cv.addEventListener('keydown', (e) => tus(e, true)); T.cv.addEventListener('keyup', (e) => tus(e, false));
  T.cv.addEventListener('pointerdown', (e) => { if (mod === 'el' && faz === 'kosuyor') { basili = true; T.cv.setPointerCapture(e.pointerId); } });
  T.cv.addEventListener('pointerup', () => { basili = false; });
  if (bolum === 'devral' && !azHareket()) basla('parca');
  not.textContent = bolum === 'devral' ? not.textContent : 'Başla\'ya bas. Sinyal (V₋ girişi) eşiğin (V₊) üstündeyken basılı tut; altına inince bırak.';

  const bitir = () => {
    faz = 'bitti';
    if (mod === 'el') { el = paylasilanEl = { t: cur.t, v: cur.v, gecis: cur.gecis }; sEl.yaz(`${cur.gecis}`, 'el'); bOp.disabled = false; not.textContent = `Çıkışı ${cur.gecis} kez çevirdin; sinyal eşiği 4 kez geçti. Şimdi aynı sinyale karşılaştırıcı baksın.`; }
  };
  donguKur({
    eleman: kok, otomatik: true,
    adim(dt) {
      if (faz === 'kosuyor') {
        const h = Math.min(dt, 0.05);
        const i0 = Math.floor(t * FS);
        t += h;
        const i1 = Math.min(Math.floor(t * FS), SURE * FS);
        for (let i = i0 + 1; i <= i1; i++) {
          let y: boolean;
          if (mod === 'el') y = !basili; else { const d = durum(Vh); y = d.g.durum[i]; }
          if (son !== null && y !== son) cur.gecis++;
          son = y;
          cur.t.push(i / FS); cur.v.push(y ? Voh : Vol);
        }
        if (t >= SURE) bitir();
      }
      ciz();
    },
  });

  function ciz() {
    const { c, w, h } = T;
    c.clearRect(0, 0, w, h);
    const d = durum(Vh);
    const k = Math.min(Math.floor(t * FS), SURE * FS);
    // --- sol: devre ve (devralmada) band–çevrilme grafiği
    c.save(); c.translate(30, 36); c.font = MONO; c.lineWidth = 1.8; c.strokeStyle = R.metin; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(130, 0); c.lineTo(130, 120); c.lineTo(250, 60); c.closePath(); c.stroke();
    c.fillStyle = R.metin; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('+', 136, 25); c.fillText('−', 136, 95);
    c.strokeStyle = R.x; c.beginPath(); c.moveTo(60, 95); c.lineTo(130, 95); c.stroke();
    c.fillStyle = R.z; c.fillText(`sinyal ${virgul(faz === 'hazir' ? sinyal[0] : sinyal[k], 2)} V`, 0, 82);
    c.strokeStyle = R.z; c.beginPath(); c.moveTo(30, 25); c.lineTo(130, 25); c.stroke();
    c.fillStyle = R.z; c.fillText(`eşik ≈ ${virgul(Vh > 0 ? (d.e.UT + d.e.LT) / 2 : VREF, 2)} V`, 0, 12);
    c.strokeStyle = R.sonuc; c.beginPath(); c.moveTo(250, 60); c.lineTo(330, 60); c.stroke();
    // açık toplayıcı: Rp yukarı, transistör aşağı
    const alt = faz === 'hazir' ? true : (cur.v.length ? cur.v[cur.v.length - 1] > 1 : true);
    c.strokeStyle = R.metin; c.beginPath(); c.moveTo(320, 60); c.lineTo(320, 0); c.moveTo(320, 60); c.lineTo(320, 130); c.stroke();
    c.fillStyle = 'rgba(8,12,24,.9)'; c.fillRect(304, 12, 32, 20); c.strokeRect(304, 12, 32, 20); c.fillStyle = R.metin; c.fillText('Rp', 311, 23);
    c.fillStyle = R.kisit; c.fillText(`+${VCC} V`, 296, -6);
    c.beginPath(); c.arc(320, 105, 14, 0, TAU); c.fillStyle = alt ? 'rgba(8,12,24,.9)' : R.sonuc; c.fill(); c.stroke();
    c.fillStyle = alt ? R.soluk : '#000'; c.fillText(alt ? 'kapalı' : 'açık', 290, 128 + 8);
    c.strokeStyle = R.metin; c.beginPath(); c.moveTo(320, 119); c.lineTo(320, 150); c.stroke();
    // akım noktaları: yalnızca transistör açıkken Rp üzerinden akar
    if (!alt) { c.fillStyle = R.sonuc; for (let i = 0; i < 6; i++) { const u = (i / 6 + t * 0.7) % 1; c.beginPath(); c.arc(320, 3 + u * 140, 3, 0, TAU); c.fill(); } }
    c.fillStyle = R.sonuc; c.textAlign = 'left'; c.fillText(`Vout ≈ ${virgul(alt ? Voh : Vol, 2)} V`, 120, 150);
    c.fillStyle = R.soluk; c.fillText(`I(Rp) = ${alt ? '≈ 0' : virgul(((VCC - Vol) / RP) * 1000, 2) + ' mA'}`, 120, 172);
    c.restore();
    if (bolum === 'devral') {
      const gs: Seri[] = [{ ad: 'sonuç', renk: R.sonuc, t: noktalar.map((n) => n.x), v: noktalar.map((n) => n.y) }];
      void gs;
      // nokta bulutu: çizgi değil, noktalar
      const X = 60, Y = 300, W = 330, H = 140, ymax = 40;
      c.fillStyle = 'rgba(8,12,24,.55)'; c.fillRect(X, Y, W, H); c.strokeStyle = R.cizgi; c.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);
      c.font = MONO; c.fillStyle = R.soluk; c.textAlign = 'left'; c.fillText('Çevrilme sayısı, banda göre (koşulardan)', X, Y - 8);
      c.textAlign = 'right'; for (const v of [0, 10, 20, 30, 40]) c.fillText(String(v), X - 5, Y + H - (v / ymax) * H); c.textAlign = 'center';
      for (const b of [0, 100, 200, 300, 400]) c.fillText(String(b), X + (b / 400) * W, Y + H + 14);
      c.textAlign = 'right'; c.fillText('Vh (mV)', X + W, Y + H + 30);
      c.strokeStyle = R.gradyan; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(X, Y + H - (4 / ymax) * H); c.lineTo(X + W, Y + H - (4 / ymax) * H); c.stroke(); c.setLineDash([]);
      c.fillStyle = R.gradyan; c.textAlign = 'right'; c.fillText('4 = sinyalin gerçek geçişi', X + W - 4, Y + H - (4 / ymax) * H - 12);
      c.fillStyle = R.sonuc; for (const n of noktalar) { c.beginPath(); c.arc(X + (n.x / 400) * W, Y + H - (Math.min(n.y, ymax) / ymax) * H, 3.5, 0, TAU); c.fill(); }
      if (!noktalar.length) { c.fillStyle = R.soluk; c.textAlign = 'center'; c.fillText('bandı kaydır, “işaretle”ye bas ya da “tara”', X + W / 2, Y + H / 2); }
    }
    // --- sağ: iki grafik
    const gx = 470, gw = Math.max(200, w - gx - 60);
    const sert: Seri[] = [{ ad: 'sinyal', renk: R.x, t: zamanlar.slice(0, k + 1), v: sinyal.slice(0, k + 1) }];
    izCiz(c, R, { x: gx, y: 52, w: gw, h: 200, t0: 0, t1: SURE, v0: 0.8, v1: 2.2, birim: 'V', baslik: 'GİRİŞ: sinyal (gürültülü) ve eşikler', basamak: 4,
      cizgiler: Vh > 0.001 ? [{ v: d.e.UT, ad: 'üst eşik', renk: R.kisit }, { v: d.e.LT, ad: 'alt eşik', renk: R.kisit }] : [{ v: VREF, ad: 'eşik', renk: R.kisit }] }, sert);
    lejant(c, gx + gw, 40, [{ ad: 'sinyal', renk: R.x }]);
    const o: Seri[] = [];
    if (el) o.push({ ad: 'elle', renk: R.y, t: el.t, v: el.v, soluk: mod === 'parca' });
    if (mod === 'el' && faz !== 'hazir') o.length = 0;
    if (mod === 'el' && faz !== 'hazir') o.push({ ad: 'elle', renk: R.y, t: cur.t, v: cur.v });
    if (mod === 'parca') o.push({ ad: 'LM393', renk: R.sonuc, t: cur.t, v: cur.v, kalin: 2.5 });
    izCiz(c, R, { x: gx, y: 306, w: gw, h: 120, t0: 0, t1: SURE, v0: 0, v1: 5, birim: 'V', baslik: 'ÇIKIŞ', basamak: 5 }, o);
    lejant(c, gx + gw, 294, [{ ad: 'elle', renk: R.y }, { ad: 'LM393', renk: R.sonuc }]);
    c.fillStyle = R.soluk; c.font = MONO; c.textAlign = 'right'; c.fillText(`${virgul(Math.min(t, SURE), 1)} / ${SURE} s`, gx + gw, 446);
    if (mod === 'parca' && faz !== 'hazir') { sKar.yaz(String(cur.gecis), cur.gecis > 4 ? 'uyari' : 'parca'); }
  }
  return {};
}

// ======================= İÇİNE İN =======================
export function yakinKur(kok: HTMLElement) {
  const kv = new Kavsak('tek');
  let vbe = 0.6, sup = false, supT = 0;
  let kvd: { ayarla(v: number): void } | null = null;
  const YH = { cx: -0.12, cy: 0.02, s: 0.2 };
  const yonga = (c: CanvasRenderingContext2D, P: { px: number; A: number; R: ReturnType<typeof renkleriOku> }) => {
    const { A, px, R } = P;
    c.fillStyle = '#080c16'; c.fillRect(-A / 2, -0.5, A, 1);
    c.fillStyle = '#243a5e'; c.fillRect(-0.5, -0.31, 1, 0.62); c.strokeStyle = '#7fa0d6'; c.lineWidth = px * 1.5; c.strokeRect(-0.5, -0.31, 1, 0.62);
    const b = (x: number, y: number, w: number, h: number, ad: string, renk: string) => { c.fillStyle = renk; c.globalAlpha = 0.55; c.fillRect(x, y, w, h); c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = px; c.strokeRect(x, y, w, h); c.fillStyle = '#fff'; c.font = `${px * 12}px ui-monospace, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ad, x + w / 2, y + h / 2); };
    b(-0.46, -0.25, 0.3, 0.2, 'giriş çifti', '#5b7a3c'); b(-0.46, 0.05, 0.3, 0.2, 'referans', '#6f4f8a'); b(0.05, -0.25, 0.42, 0.5, 'ikinci kat', '#8a6a3a');
    c.strokeStyle = R.sonuc; c.lineWidth = px * 2; c.setLineDash([px * 6, px * 4]); c.strokeRect(YH.cx - (YH.s * A) / 2, YH.cy - YH.s / 2, YH.s * A, YH.s); c.setLineDash([]);
    c.fillStyle = R.soluk; c.font = `${px * 11}px ui-monospace, monospace`; c.textAlign = 'left'; c.fillText('LM393 yongası: tipik blok düzeni, kabası', -0.5, -0.36);
    c.fillStyle = R.sonuc; c.fillText('çıkış transistörü (açık toplayıcı)', YH.cx + 0.1 * A * 0.3, YH.cy - 0.12);
  };
  const cikis = (c: CanvasRenderingContext2D, P: { px: number; A: number; t: number; R: ReturnType<typeof renkleriOku> }) => {
    const { A, px, R } = P;
    c.fillStyle = '#0a1020'; c.fillRect(-A / 2, -0.5, A, 1);
    const f = (n: number) => `${px * n}px ui-monospace, monospace`;
    const yaz = (s: string, x: number, y: number, renk = R.soluk, al: CanvasTextAlign = 'center', n = 12) => { c.fillStyle = renk; c.font = f(n); c.textAlign = al; c.textBaseline = 'middle'; c.fillText(s, x, y); };
    c.strokeStyle = R.metin; c.lineWidth = px * 2;
    // çıkış transistörü + Rp + hat
    c.beginPath(); c.arc(0, 0, 0.17, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(-0.04, -0.09); c.lineTo(-0.04, 0.09); c.moveTo(-0.04, -0.045); c.lineTo(0.07, -0.13); c.moveTo(-0.04, 0.045); c.lineTo(0.07, 0.13); c.moveTo(0.07, -0.13); c.lineTo(0.07, -0.34); c.moveTo(0.07, 0.13); c.lineTo(0.07, 0.3); c.moveTo(-0.3, 0); c.lineTo(-0.04, 0); c.stroke();
    c.strokeRect(0.02, -0.46, 0.1, 0.1); yaz('Rp', 0.07, -0.41, R.metin, 'center', 12); yaz(`+${VCC} V`, 0.07, -0.5, R.kisit, 'center', 11);
    yaz('baz sürüşü (diferansiyel kattan)', -0.3, -0.04, R.x, 'left', 11);
    yaz(`Vbe = ${virgul(vbe * 1000, 0)} mV`, -0.3, 0.06, R.sonuc, 'left', 12);
    yaz('toprak', 0.07, 0.36, R.soluk, 'center', 11);
    const hiz = gecisHizi(vbe, 2.5e5, 0.5e5); const n = Math.min(22, Math.round(Math.log10(1 + hiz) * 4.5));
    c.fillStyle = R.y; for (let i = 0; i < n; i++) { const u = (i / Math.max(1, n) + P.t * 0.5) % 1; c.beginPath(); c.arc(0.07, 0.3 - u * 0.64, px * 3, 0, 7); c.fill(); }
    yaz('Vbe artınca akım 60 mV başına 10 kat büyür; kapalıyken sızıntı: 0,1 nA', 0, 0.46, R.soluk, 'center', 11);
  };
  const katlar: Kat[] = [
    { ad: 'kart', yukseklik: '30 mm', cubuk: { yerel: 10 / 30, ad: '1 cm' }, hedef: { cx: 0, cy: 0, s: 8 / 30 }, ciz: (c, P) => kartCiz(c, P, 'LM393', ['1OUT', '1IN−', '1IN+', 'GND', '2IN+', '2IN−', '2OUT', 'VCC'], 'karsi') },
    { ad: 'paketin içi', yukseklik: '8 mm', cubuk: { yerel: 1 / 8, ad: '1 mm' }, hedef: { cx: 0, cy: 0, s: 1.6 / 8 }, ciz: (c, P) => paketIciCiz(c, P, 'LM393') },
    { ad: 'yonga', yukseklik: '1,6 mm', cubuk: { yerel: 0.1 / 1.6, ad: '100 µm' }, hedef: YH, ciz: (c, P) => yonga(c, P) },
    { ad: 'çıkış transistörü', yukseklik: '320 µm', cubuk: { yerel: 100 / 320, ad: '100 µm' }, hedef: { cx: 0, cy: 0, s: 20 / 320 }, ciz: (c, P) => cikis(c, P) },
    { ad: 'transistörün kesiti', yukseklik: '20 µm', cubuk: { yerel: 5 / 20, ad: '5 µm' }, hedef: { cx: -0.02, cy: -0.2, s: 0.025 }, ciz: (c, P) => kesitCiz(c, P, 'çıkış') },
    { ad: 'emitör–taban kavşağı', yukseklik: '500 nm', cubuk: { yerel: 0.2, ad: '100 nm' }, ciz: (c, P) => kv.ciz(c, P, { mod: 'tek', v: vbe, sinir: 0.5e5 }, { sol: 'çıkış transistörü', sag: 'Vbe\'yi kaydır: geçiş hızı üstel değişir' }) },
  ];
  yakinlasmaKur(kok, {
    ad: 'LM393', katlar,
    adim(dt) { if (sup) { supT += dt; const u = (supT / 30) % 1; vbe = 0.5 + 0.2 * (u < 0.5 ? 2 * u : 2 - 2 * u); kvd?.ayarla(Math.round(vbe * 1000)); } kv.adim(dt, { mod: 'tek', v: vbe, sinir: 0.5e5 }); },
    kontrol: (U) => {
      kvd = U.kaydirici('Baz–emitör gerilimi Vbe', 500, 700, 1, 600, (v) => `${v} mV`, (v) => { vbe = v / 1000; sup = false; });
      U.dugme('Süpür: eğriyi olaylar çizsin', (b) => { sup = !sup; supT = 0; b.setAttribute('aria-pressed', String(sup)); }, true);
      U.dugme('Noktaları sil', () => kv.sifirla());
    },
  });
}

// ======================= BOZ =======================
/** Açık toplayıcıda iki sınır: çekme direnci küçülünce çıkış akımı I_OL'yi aşar; büyüyünce (ya da yük sığası artınca) yükselme süresi sinyale yetişemez. */
export function bozKur(kok: HTMLElement) {
  const R = renkleriOku(kok), U = arayuzKur(kok), T = tuvalKur(U.tuval());
  T.cv.style.height = '420px';
  T.cv.setAttribute('aria-label', 'Giriş kare dalgası ve açık toplayıcı çıkışı; yükselme RC ile yavaşlıyor');
  let rp = 10e3, cl = 100e-12, f = 20e3, vcc = 5;
  const sI = U.sonuc('Çıkış akımı (düşükken)'), sVol = U.sonuc('Düşük çıkış gerilimi'), sYuk = U.sonuc('Yükselme süresi 10–90 %'), sDurum = U.sonuc('Durum');
  const not = U.not();
  let dalga = { t: [] as number[], g: [] as number[], y: [] as number[] };
  const hesapla = () => {
    const T0 = 1 / f, N = 1200, dt = (2 * T0) / N, tau = rp * cl, tauF = LM393.Ron * cl;
    dalga = { t: [], g: [], y: [] };
    let y = 0;
    for (let n = 0; n <= N; n++) {
      const t = n * dt, g = Math.floor((t * 2) / T0) % 2 === 0 ? 1 : 0; // giriş: 0/1 kare dalga
      // çıkış transistörü giriş 1 olunca (tpd sonra) açılır, 0 olunca kapanır; kapalıyken Rp üstünden RC ile Vcc'ye
      const gec = t - LM393.tpd, ga = gec < 0 ? 0 : Math.floor((gec * 2) / T0) % 2 === 0 ? 1 : 0;
      const hedef = ga ? Math.min(y, 0) + 0 : vcc;
      const vol = Math.max(0, (vcc * LM393.Ron) / (LM393.Ron + rp));
      const taus = ga ? tauF : tau;
      y = (ga ? vol : hedef) + (y - (ga ? vol : hedef)) * Math.exp(-dt / taus);
      dalga.t.push(t); dalga.g.push(g); dalga.y.push(y);
    }
    const I = (vcc - ((vcc * LM393.Ron) / (LM393.Ron + rp))) / rp, vol = (vcc * LM393.Ron) / (LM393.Ron + rp);
    const tr = yukselme(rp, cl);
    const asim = I > LM393.IolMin, yavas = tr > T0 / 2, tamam = Math.max(...dalga.y.slice(Math.floor(N * 0.4))) < vcc * 0.9;
    sI.yaz(`${virgul(I * 1000, 2)} mA`, asim ? 'uyari' : undefined);
    sVol.yaz(`${virgul(vol, 2)} V`, vol > 0.4 ? 'uyari' : undefined);
    sYuk.yaz(tr < 1e-6 ? `${virgul(tr * 1e9, 0)} ns` : `${virgul(tr * 1e6, 1)} µs`, yavas ? 'uyari' : undefined);
    sDurum.yaz(asim ? 'akım garanti dışı' : tamam ? 'çıkış tam yükselemiyor' : 'sınırlar içinde', asim || tamam ? 'uyari' : undefined);
    not.textContent = asim ? `Çekme direnci çok küçük: düşük çıkışta ${virgul(I * 1000, 1)} mA akıyor, datasheet en az 6 mA'ye kadar garanti veriyor (${virgul(enKucukRp(vcc) / 1000, 2)} kΩ'un altında). Ötesi sayfada ölçüsüz.`
      : tamam ? `Çıkış yükselmeye vakit bulamıyor: ${virgul(rp / 1000, 1)} kΩ ve ${virgul(cl * 1e12, 0)} pF ile yükselme ${virgul(tr * 1e6, 1)} µs, yarım periyot ${virgul((T0 / 2) * 1e6, 1)} µs.`
      : 'İki sınırın da içindesin. Çekme direncini küçült ya da yük sığasını ve frekansı artır.';
  };
  const log = (v: number) => Math.pow(10, v);
  U.kaydirici('Çekme direnci Rp', 2, 6, 0.01, 4, (v) => (log(v) >= 1e3 ? `${virgul(log(v) / 1e3, 1)} kΩ` : `${Math.round(log(v))} Ω`), (v) => { rp = log(v); hesapla(); });
  U.kaydirici('Yük sığası CL', -11, -8, 0.01, -10, (v) => `${virgul(log(v) * 1e12, 0)} pF`, (v) => { cl = log(v); hesapla(); });
  U.kaydirici('Giriş frekansı', 3, 5.7, 0.01, Math.log10(20e3), (v) => (log(v) >= 1e3 ? `${virgul(log(v) / 1e3, 1)} kHz` : `${Math.round(log(v))} Hz`), (v) => { f = log(v); hesapla(); });
  U.kaydirici('Besleme Vcc', 3, 16, 0.5, vcc, (v) => `${virgul(v, 1)} V`, (v) => { vcc = v; hesapla(); });
  U.dugme('Yenisini tak', () => { const d = [4, -10, Math.log10(20e3), 5]; kok.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((i, k) => { i.value = String(d[k]); i.dispatchEvent(new Event('input')); }); });
  hesapla();
  donguKur({ eleman: kok, otomatik: true, adim() {
    const { c, w, h } = T; c.clearRect(0, 0, w, h);
    const T2 = (2 / f), bir = T2 < 2e-3 ? 1e6 : 1e3, bs = T2 < 2e-3 ? 'µs' : 'ms';
    const t = dalga.t.map((x) => x * bir);
    izCiz(c, R, { x: 60, y: 60, w: w - 150, h: h - 110, t0: 0, t1: T2 * bir, v0: 0, v1: Math.ceil(vcc / 2) * 2, birim: 'V', baslik: `ÇIKIŞ (iki giriş periyodu · zaman ${bs})`, basamak: 4, cizgiler: [{ v: vcc * 0.9, ad: '%90', renk: R.kisit }, { v: vcc * 0.1, ad: '%10', renk: R.kisit }] },
      [{ ad: 'giriş', renk: R.soluk, t, v: dalga.g.map((g) => g * vcc), kesik: true, kalin: 1.5 }, { ad: 'çıkış', renk: R.sonuc, t, v: dalga.y, kalin: 2.5 }]);
    lejant(c, w - 90, 40, [{ ad: 'giriş (0/1)', renk: R.soluk, kesik: true }, { ad: 'LM393 çıkışı', renk: R.sonuc }]);
  } });
  void ondalik; void mV; void PHI0; void MONO;
}
