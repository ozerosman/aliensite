// MERKEZE YOLCULUK: sayfanın tüm bağlantısı. Durum (cisim, derinlik, sekme), HUD, iniş çubuğu, çizim döngüsü.
// Çizim: malzeme.ts (WebGL, gezegenin dilimine içeriden bakış) + sahneler.ts (üstüne 2B hareket çizimleri).
import { ayrilirkenYap } from '../../sayfa';
import { donguKur } from '../../sim/dongu';
import { webglVar } from '../../sahne3b/sahne';
import { PROFILLER, KAYNAKLAR, type Etiket, type Profil } from './profil.ts';
import { inisKonumu, cubukKonumu, gorusYuksekligi, type InisKonum } from './inis.ts';
import { isinimRengiHex, parlaklik } from './isinim.ts';
import { basincKiyasi, sayiTr } from './kiyas.ts';
import { malzemeKur } from './malzeme.ts';
import { sahneKur, type Baglam } from './sahneler.ts';

const ETIKET_YAZI: Record<Etiket, string> = { olculen: '● ÖLÇÜLEN', model: '◐ MODEL', tahmin: '○ TAHMİN' };
const T_MIN = 700, T_MAX = 2e7;
const logT = (T: number) => (Math.log10(Math.max(T, 1)) - Math.log10(T_MIN)) / (Math.log10(T_MAX) - Math.log10(T_MIN));
const yumusak = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function kur(kok: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const $$ = <T extends HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const tuval = $('[data-yl-tuval]');
  if (!webglVar()) { $('[data-yl-yukleniyor]').hidden = true; $('[data-yl-yok]').hidden = false; return; }

  const malz = malzemeKur(tuval);
  const ust = $<HTMLCanvasElement>('[data-yl-ust]');
  const cx = ust.getContext('2d')!;
  $('[data-yl-yukleniyor]').hidden = true;

  // ---- durum ----
  let cisimId: keyof typeof PROFILLER = 'gunes';
  let profil: Profil = PROFILLER[cisimId];
  let d = 0, dHedef = 0, yakin = 1, kayma = 0, iniyor = false, dusuk = false, sekme: 'inis' | 'karsilastir' | 'nereden' = 'inis';
  let konum: InisKonum = inisKonumu(profil, 0);
  let zaman = 0;
  const bag: Baglam = { cx, ust, kok, get profil() { return profil; }, get konum() { return konum; }, get zaman() { return zaman; }, get yakin() { return yakin; }, get kayma() { return kayma; }, get H() { return H(); }, get sekme() { return sekme; }, get cisim() { return cisimId; }, w: 1, h: 1, dpr: 1, dugmeler: $('[data-yl-dugmeler]'), istek: () => cizTek() };
  const sahneler = sahneKur(bag);

  const H = () => gorusYuksekligi(konum.katman, yakin);

  // ---- iniş çubuğu ----
  const cubuk = $('[data-yl-cubuk]');
  let imlec: HTMLElement;
  function cubukKur() {
    cubuk.replaceChildren();
    const n = profil.katmanlar.length;
    for (let i = 0; i < n; i++) {
      const k = profil.katmanlar[n - 1 - i];
      const orta = (k.ic + k.dis) / 2;
      const o = profil.ornekle(orta, 'dis');
      const dil = document.createElement('div');
      dil.className = 'yl-dilim';
      dil.style.setProperty('--ren', isinimRengiHex(o.T));
      const km = (r: number) => sayiTr((1 - r) * profil.R, 3);
      dil.innerHTML = `<span>${k.ad}<small>${km(k.dis)}–${km(k.ic)} km</small></span>`;
      cubuk.append(dil);
    }
    imlec = document.createElement('div');
    imlec.className = 'yl-imlec';
    cubuk.append(imlec);
    const not = document.createElement('p');
    not.className = 'yl-cubuk-not';
    not.textContent = 'Her katman çubukta eşit yer kaplar; gerçek derinlik sağdaki kutuda.';
    cubuk.parentElement!.querySelector('.yl-cubuk-not')?.remove();
    cubuk.after(not);
  }
  function cubukDegerSec(e: PointerEvent) {
    const b = cubuk.getBoundingClientRect();
    dHedef = Math.min(1, Math.max(0, (e.clientY - b.top) / b.height));
    iniyor = false; yaz();
  }
  cubuk.addEventListener('pointerdown', (e) => { cubuk.setPointerCapture(e.pointerId); cubukDegerSec(e); });
  cubuk.addEventListener('pointermove', (e) => { if (cubuk.hasPointerCapture(e.pointerId)) cubukDegerSec(e); });
  cubuk.addEventListener('keydown', (e) => {
    const adim = e.shiftKey ? 0.05 : 0.01;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') dHedef = Math.min(1, dHedef + adim);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') dHedef = Math.max(0, dHedef - adim);
    else if (e.key === 'Home') dHedef = 0; else if (e.key === 'End') dHedef = 1; else return;
    e.preventDefault(); iniyor = false; yaz();
  });

  // ---- HUD ----
  const hud = (ad: string, v: string) => { const el = kok.querySelector<HTMLElement>(`[data-hud="${ad}"]`); if (el && el.textContent !== v) el.textContent = v; };
  const etiket = (k: string, e: Etiket, kaynak: string) => {
    const el = kok.querySelector<HTMLElement>(`[data-yl-et="${k}"]`)!;
    el.dataset.e = e; el.textContent = `${ETIKET_YAZI[e]} · ${KAYNAKLAR[kaynak]?.kisa ?? kaynak}`;
    el.title = KAYNAKLAR[kaynak]?.tam ?? '';
  };
  function renkOlcegi() {
    const adet = 40, r: string[] = [], g: string[] = [];
    for (let i = 0; i <= adet; i++) {
      const T = Math.pow(10, Math.log10(T_MIN) + (i / adet) * (Math.log10(T_MAX) - Math.log10(T_MIN)));
      r.push(`${isinimRengiHex(T)} ${(i / adet) * 100}%`);
      const b = Math.round(255 * Math.pow(parlaklik(T), 0.5));
      g.push(`rgb(${b},${b},${b}) ${(i / adet) * 100}%`);
    }
    const tk = $('[data-yl-ticks]'); tk.replaceChildren();
    for (const [T, ad] of [[1e3, '10³'], [1e4, '10⁴'], [1e5, '10⁵'], [1e6, '10⁶'], [1e7, '10⁷ K']] as const) { const s = document.createElement('span'); s.textContent = ad; s.style.left = `${logT(T) * 100}%`; tk.append(s); }
    $('[data-yl-renk]').style.background = `linear-gradient(90deg, ${r.join(',')})`;
    $('[data-yl-parlak]').style.background = `linear-gradient(90deg, ${g.join(',')})`;
    $('[data-yl-olcek-not]').textContent = 'Üst şerit: o sıcaklıktaki cismin gerçek ışıma rengi (10 000 K\'ın üstünde mavimsi beyazda kalır). Alt şerit: sahnedeki parlaklık kodlaması, logaritmik; ölçülmüş parlaklık oranı değil.';
  }
  function hudYenile() {
    const o = profil.ornekle(konum.r, 'dis');
    hud('derinlik', konum.derinlik < 1 ? `${sayiTr(konum.derinlik * 1000, 3)} m` : `${sayiTr(konum.derinlik, 4)} km`);
    hud('yaricap', `${sayiTr(konum.r * 100, 4)}% R · ${sayiTr(konum.r * profil.R, 4)} km`);
    hud('T', o.Talt ? `${sayiTr(o.Talt, 2)} – ${sayiTr(o.Tust!, 2)} K` : `${sayiTr(o.T, 4)} K`);
    $('[data-yl-isaret]').style.left = `${logT(o.T) * 100}%`;
    const P = o.P;
    hud('P', P >= 1e12 ? `${sayiTr(P, 3)} Pa` : P >= 1e9 ? `${sayiTr(P / 1e9, 4)} GPa` : P >= 1e6 ? `${sayiTr(P / 1e6, 4)} MPa` : `${sayiTr(P, 4)} Pa`);
    $('[data-yl-kiyas]').textContent = basincKiyasi(P).metin;
    hud('rho', o.rho >= 1000 ? `${sayiTr(o.rho / 1000, 4)} g/cm³` : `${sayiTr(o.rho, 3)} kg/m³`);
    const dunya = o.g !== undefined;
    kok.querySelector<HTMLElement>('[data-yl-g]')!.hidden = !dunya;
    kok.querySelectorAll<HTMLElement>('[data-yl-dalga]').forEach((e) => (e.hidden = !dunya));
    kok.querySelector<HTMLElement>('[data-yl-c]')!.hidden = dunya;
    if (dunya) { hud('g', `${sayiTr(o.g!, 3)} m/s²`); hud('vp', `${sayiTr(o.vp!, 3)} km/s`); hud('vs', o.vs! > 0 ? `${sayiTr(o.vs!, 3)} km/s` : '0 · sıvıda yok'); }
    else hud('c', `${sayiTr((o.c ?? 0) / 1000, 4)} km/s`);
    etiket('T', o.Tetiket, cisimId === 'gunes' ? 'gunes-modelS' : 'dunya-sicaklik');
    etiket('P', o.Petiket, cisimId === 'gunes' ? 'gunes-modelS' : 'dunya-prem');
    etiket('rho', 'model', cisimId === 'gunes' ? 'gunes-modelS' : 'dunya-prem');
    const k = konum.katman;
    $('[data-yl-katman]').innerHTML = `<em>${konum.sira + 1}/${profil.katmanlar.length}</em> ${k.ad}`;
    $('[data-yl-ne]').textContent = k.ne;
    cubuk.setAttribute('aria-valuenow', String(Math.round(d * 100)));
    cubuk.setAttribute('aria-valuetext', `${k.ad}, ${sayiTr(konum.derinlik, 3)} km derinlik`);
    cubuk.querySelectorAll('.yl-dilim').forEach((e, i) => e.classList.toggle('sec', i === konum.sira));
    imlec.style.top = `${d * 100}%`;
  }
  function yaz() {
    $<HTMLInputElement>('[data-yl-derinlik]').value = String(Math.round(dHedef * 1000));
  }

  // ---- denetimler ----
  const kay = $<HTMLInputElement>('[data-yl-derinlik]');
  kay.addEventListener('input', () => { dHedef = Number(kay.value) / 1000; iniyor = false; cizTek(); });
  const yk = $<HTMLInputElement>('[data-yl-yakin]');
  const ykYazi = $('[data-yl-yakin-yazi]');
  const yakinYaz = () => { yakin = Math.pow(10, (Number(yk.value) / 100) * 1.7); ykYazi.textContent = `${sayiTr(yakin, 2)}×`; cizTek(); };
  yk.addEventListener('input', yakinYaz);
  const iniBtn = $<HTMLButtonElement>('[data-yl-ini]');
  iniBtn.addEventListener('click', () => { iniyor = !iniyor; if (iniyor && dHedef >= 0.999) dHedef = 0; iniBtn.setAttribute('aria-pressed', String(iniyor)); dongu.baslat(); });
  const kaliteBtn = $<HTMLButtonElement>('[data-yl-kalite]');
  function kaliteYaz() { kaliteBtn.textContent = `Kalite: ${dusuk ? 'düşük' : 'yüksek'}`; kaliteBtn.setAttribute('aria-pressed', String(dusuk)); malz.kalite(dusuk); cizTek(); }
  kaliteBtn.addEventListener('click', () => { dusuk = !dusuk; kaliteYaz(); });

  // tekerlek = iniş. Uçlarda sayfayı kaydırır (iniş bitince sahne yakalamasın).
  tuval.addEventListener('wheel', (e) => {
    if (sekme !== 'inis' || e.ctrlKey) return;
    const yon = Math.sign(e.deltaY);
    if ((yon < 0 && dHedef <= 0) || (yon > 0 && dHedef >= 1)) return;
    e.preventDefault();
    dHedef = Math.min(1, Math.max(0, dHedef + e.deltaY * (e.deltaMode ? 0.02 : 0.0007)));
    iniyor = false; iniBtn.setAttribute('aria-pressed', 'false'); yaz(); dongu.baslat();
  }, { passive: false });
  // sürükle = yatayda gez
  let surukle: { x: number; kayma: number } | null = null;
  tuval.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('button,input,label,.yl-cubuk,.yl-hud,select,summary')) return; surukle = { x: e.clientX, kayma }; tuval.setPointerCapture(e.pointerId); });
  tuval.addEventListener('pointermove', (e) => { if (!surukle) return; const px = (2 * H()) / (tuval.clientHeight || 1); kayma = surukle.kayma - (e.clientX - surukle.x) * px; cizTek(); });
  tuval.addEventListener('pointerup', () => (surukle = null));
  tuval.addEventListener('pointercancel', () => (surukle = null));

  // ---- cisim ve sekme ----
  function cisimSec(id: keyof typeof PROFILLER) {
    cisimId = id; profil = PROFILLER[id];
    d = dHedef = 0; kayma = 0;
    $$('[data-yl-cisim]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ylCisim === id)));
    malz.ayarla(profil); cubukKur(); renkOlcegi(); yaz();
    konum = inisKonumu(profil, d);
    sahneler.cisimDegisti();
    cizTek();
  }
  $$('[data-yl-cisim]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.hazir === '1') cisimSec(b.dataset.ylCisim as keyof typeof PROFILLER); }));
  function sekmeSec(s: typeof sekme) {
    sekme = s;
    $$('[data-yl-sekme]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.ylSekme === s)));
    kok.dataset.sekme = s;
    sahneler.sekmeDegisti();
    cizTek();
  }
  $$('[data-yl-sekme]').forEach((b) => b.addEventListener('click', () => sekmeSec(b.dataset.ylSekme as typeof sekme)));

  // ---- çizim ----
  function boyutla() {
    const w = tuval.clientWidth, h = tuval.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ust.width = Math.round(w * dpr); ust.height = Math.round(h * dpr);
    bag.w = w; bag.h = h; bag.dpr = dpr;
  }
  const izle = new ResizeObserver(() => { boyutla(); cizTek(); });
  izle.observe(tuval);
  boyutla();

  let sonYazi = '';
  function ciz(donuk: boolean) {
    konum = inisKonumu(profil, d);
    const mikro = yumusak(1.5, 12, yakin);
    malz.ciz({ r: konum.r, H: H(), zaman, kayma, kontrast: sahneler.kontrast(), mikro, donuk });
    const dpr = bag.dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, bag.w, bag.h);
    sahneler.ciz(donuk);
    const y = `${konum.sira}|${konum.derinlik.toFixed(4)}|${cisimId}`;
    if (y !== sonYazi) { sonYazi = y; hudYenile(); }
  }
  let kare = 0, sure = 0, olculdu = false;
  const dongu = donguKur({
    eleman: tuval,
    adim(dt, t) {
      zaman = t;
      if (iniyor) { dHedef = Math.min(1, dHedef + dt / 70); if (dHedef >= 1) { iniyor = false; iniBtn.setAttribute('aria-pressed', 'false'); } yaz(); }
      d += (dHedef - d) * (1 - Math.exp(-dt * 7));
      if (Math.abs(dHedef - d) < 1e-5) d = dHedef;
      sahneler.adim(dt, t);
      ciz(false);
      if (!olculdu && ++kare > 5) { sure += dt; if (kare >= 25) { olculdu = true; if (sure / 20 > 0.045) { dusuk = true; kaliteYaz(); } } }
    },
    otomatik: true,
  });
  function cizTek() {
    if (dongu.oynuyor) return; // döngü zaten çiziyor
    d += (dHedef - d); // hareketsizken doğrudan git
    ciz(true);
  }

  cisimSec('gunes');
  yakinYaz();
  dongu.baslat();

  ayrilirkenYap(() => { dongu.durdur(); izle.disconnect(); sahneler.yokEt(); malz.yokEt(); });
  void KAYNAKLAR;
}
