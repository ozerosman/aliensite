// KÖK AĞI, çizim ve arayüz (v0.26.0). Hesap kok-veri.ts'te. 2B tuval; yalnız bir şey değişince çizilir.
// Dış çember: 114 sure, 1924 Kahire iniş sırasıyla, tepeden saat yönünde. Dışa uzayan çubuk: o surede kaç geçiş var.
// Biçimler, geçtikleri surelerin ortalama yönüne göre sıralanır; böylece aynı dönemde konuşulan biçimler yan yana düşer.
import { ayetOku, dizinKur, kokAra, kokYaz, latin, type HamKok, type Kok, type SureB } from './kok-veri';
import { hudYaz } from '../gorsel/hud';
import { renkler } from '../sim/grafik';
import { gecisYap, type Gecis } from '../sahne3b/gecis';
import { ayrilirkenYap } from '../sayfa';

const P2 = 2 * Math.PI, AR = "'Amiri Quran', serif", HUDY = '"JetBrains Mono Variable", ui-monospace, monospace';
const TUR: Record<string, string> = { N: 'isim', V: 'fiil', PN: 'özel isim', ADJ: 'sıfat', LOC: 'yer', T: 'zaman', INTG: 'soru', COND: 'şart', IMPN: 'emir ismi' };
const yuzde = (x: number) => `%${(100 * x).toFixed(x < 0.1 ? 1 : 0).replace('.', ',')}`;
const HIZLI = ['qrA', 'Elm', 'qlm', 'rHm', 'nwr', 'Sbr', '$ms', 'smw'];

export async function kur(kok: HTMLElement): Promise<void> {
  const $ = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const { sureler, anlam, adresler, hazir, donemler } = JSON.parse($('[data-veri]').textContent!) as { sureler: SureB[]; anlam: Record<string, string>; adresler: Record<number, string>; hazir: Record<number, number[]>; donemler: { ad: string; konum: [number, number]; renk: string }[] };
  const cumle = $('[data-cumle]');
  let ayrildi = false; ayrilirkenYap(() => { ayrildi = true; });
  let ham: HamKok;
  try { const r = await fetch(kok.dataset.kokler!); if (!r.ok) throw 0; ham = await r.json(); } catch { cumle.textContent = 'Kök verisi yüklenemedi. Sayfayı yenile.'; return; }
  if (ayrildi) return;
  const D = dizinKur(ham, sureler), sure = new Map(sureler.map((s) => [s.no, s])), sirada = [...sureler].sort((a, b) => a.nuzul - b.nuzul);
  let al: ReturnType<typeof ayetOku> | null = null;
  const istenen = new URLSearchParams(location.search).get('kok');
  let k: Kok = D.ac(istenen ?? '') ?? D.ac(kok.dataset.kokAgi!)!, bic = -1, sr = -1, ustB = -1, ustS = -1, oran = false, acilis = 1, gecis: Gecis | null = null, seciliAyet = '';

  // ---------- Yerleşim ----------
  const tv = $<HTMLCanvasElement>('[data-tuval]'), c = tv.getContext('2d')!, ip = $('[data-ipucu]');
  let W = 0, H = 0, cx = 0, cy = 0, R = 0, dugum: { x: number; y: number; r: number; a: number }[] = [];
  const nokta = (a: number, r: number): [number, number] => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  function yerles() {
    const n = k.bicimler.length, sira = k.bicimler.map((b, i) => ({ i, a: b.aci })).sort((x, y) => x.a - y.a), en = Math.max(...k.bicimler.map((b) => b.sayi));
    // Eşit aralıklı yerler, hepsi birden dönerek ortalama yönlere en yakın hale gelir
    let sx = 0, sy = 0; sira.forEach((s, j) => { const f = s.a - (j / n) * P2; sx += Math.cos(f); sy += Math.sin(f); });
    const kay = Math.atan2(sy, sx); dugum = [];
    sira.forEach((s, j) => { const a = kay + (j / n) * P2, ic = n > 12 && j % 2 ? 0.42 : 0.53, [x, y] = nokta(a, R * (n === 1 ? 0.45 : ic)); dugum[s.i] = { x, y, a, r: 7 + 20 * Math.sqrt(k.bicimler[s.i].sayi / en) }; });
  }
  /** Seçime uyan geçişler */
  const suzulu = () => k.gecisler.filter((g) => (bic < 0 || g.bicim === bic) && (sr < 0 || g.sure === sr));

  function ciz() {
    const dpr = Math.min(devicePixelRatio || 1, 2); W = tv.clientWidth; H = tv.clientHeight; if (!W) return;
    if (tv.width !== Math.round(W * dpr) || tv.height !== Math.round(H * dpr)) { tv.width = Math.round(W * dpr); tv.height = Math.round(H * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const r = renkler(), MEK = r.vurgu, MED = r.vurgu2; cx = W / 2; cy = H / 2; R = Math.min(W * 0.84, H) / 2 * 0.74; yerles();
    const renk = (s: SureB) => (s.tur === 'mekki' ? MEK : MED), aktifB = ustB >= 0 ? ustB : bic, aktifS = ustS >= 0 ? ustS : sr;
    // Bağlar: biçim → sure
    const bag = new Map<string, number>(); for (const g of k.gecisler) { const x = `${g.bicim}|${g.sure}`; bag.set(x, (bag.get(x) ?? 0) + 1); }
    for (const [x, n] of bag) {
      const [b, s] = x.split('|').map(Number), vurgulu = (aktifB < 0 || aktifB === b) && (aktifS < 0 || aktifS === s), d = dugum[b], a = D.aciBul(s), [x2, y2] = nokta(a, R * (0.5 + 0.5 * acilis)), [kx, ky] = nokta(a, R * 0.72);
      c.strokeStyle = renk(sure.get(s)!); c.globalAlpha = (vurgulu ? (aktifB >= 0 || aktifS >= 0 ? 0.75 : 0.3) : 0.05) * acilis; c.lineWidth = Math.min(5, 0.7 + 0.45 * Math.sqrt(n)); c.beginPath(); c.moveTo(d.x, d.y); c.quadraticCurveTo(kx, ky, x2, y2); c.stroke();
    }
    c.globalAlpha = 1;
    // Merkezden biçimlere
    for (let i = 0; i < dugum.length; i++) { c.strokeStyle = r.metin; c.globalAlpha = aktifB < 0 || aktifB === i ? 0.4 : 0.1; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(dugum[i].x, dugum[i].y); c.stroke(); }
    c.globalAlpha = 1;
    // Sure çemberi ve çubuklar
    const say = new Map<number, number>(); for (const g of k.gecisler) if (aktifB < 0 || g.bicim === aktifB) say.set(g.sure, (say.get(g.sure) ?? 0) + 1);
    const deger = (s: number) => { const n = say.get(s) ?? 0; return oran ? (1000 * n) / Math.max(40, D.sureKelime[s - 1]) : n; }, en = Math.max(...sureler.map((s) => deger(s.no)), 1e-9), yay = (P2 / 114) * 0.78, uz = Math.min(W * 0.84, H) / 2 - R - 26;
    let sonAci = -9, basamak = 0; // yan yana iki ad çakışmasın diye ikincisi bir satır aşağı
    for (const s of sirada) {
      const a = D.aciBul(s.no), v = deger(s.no), v0 = a - Math.PI / 2;
      c.strokeStyle = renk(s); c.globalAlpha = v ? 0.9 : 0.22; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, R + 4, v0 - yay / 2, v0 + yay / 2); c.stroke();
      if (v) { c.globalAlpha = aktifS < 0 || aktifS === s.no ? 0.95 : 0.3; const [x1, y1] = nokta(a, R + 8), [x2, y2] = nokta(a, R + 8 + uz * (v / en) * acilis); c.lineWidth = Math.max(2, R * yay * 0.72); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
      if (s.no === aktifS || (v && say.size <= 8)) { const [x, y] = nokta(a, R + 14 + uz * (v / en)); basamak = a - sonAci < 0.12 ? basamak + 1 : 0; sonAci = a; c.globalAlpha = 1; c.fillStyle = r.metin; c.font = `${s.no === aktifS ? 600 : 400} 12px ${HUDY}`; c.textAlign = Math.sin(a) >= 0 ? 'left' : 'right'; c.fillText(s.ad, x + (Math.sin(a) >= 0 ? 6 : -6), y + 4 + 15 * basamak); }
    }
    c.globalAlpha = 1;
    // Dönem sınırları: çemberin içinde ince çentik ve ad
    c.font = `11px ${HUDY}`; c.textAlign = 'center';
    for (const d of donemler) { const a0 = ((d.konum[0] - 1) / 114) * P2, am = (((d.konum[0] - 1 + d.konum[1]) / 2) / 114) * P2, [x1, y1] = nokta(a0, R - 10), [x2, y2] = nokta(a0, R + 12), [x, y] = nokta(am, R - 20); c.strokeStyle = r.metin; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.lineWidth = 4; c.strokeStyle = r.zemin; c.strokeText(d.ad, x, y); c.fillStyle = r.soluk; c.fillText(d.ad, x, y); }
    { const [x, y] = nokta(0, R - 20); c.fillStyle = r.soluk; c.textAlign = 'center'; c.fillText('ilk inen ↻', x, y); }
    // Biçim düğümleri
    const cok = k.bicimler.length > 16 ? k.bicimler[15].sayi : 0;
    k.bicimler.forEach((b, i) => {
      const d = dugum[i], on = aktifB < 0 || aktifB === i; c.globalAlpha = on ? 1 : 0.35; c.fillStyle = r.zemin; c.strokeStyle = i === bic ? r.vurgu : r.metin; c.lineWidth = i === aktifB ? 2.4 : 1.2; c.beginPath(); c.arc(d.x, d.y, d.r * acilis, 0, P2); c.fill(); c.stroke();
      if (b.sayi >= cok || i === aktifB) { c.fillStyle = r.metin; c.textAlign = 'center'; c.font = `${i === aktifB ? 21 : 17}px ${AR}`; c.lineWidth = 5; c.strokeStyle = r.zemin; c.strokeText(b.ar, d.x, d.y + 5); c.fillText(b.ar, d.x, d.y + 5); c.font = `10px ${HUDY}`; c.fillStyle = r.soluk; c.strokeText(String(b.sayi), d.x, d.y + d.r + 13); c.fillText(String(b.sayi), d.x, d.y + d.r + 13); }
      c.globalAlpha = 1;
    });
    c.fillStyle = r.zemin; c.strokeStyle = r.vurgu; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R * 0.13, 0, P2); c.fill(); c.stroke();
    c.font = `${Math.round(R * 0.095)}px ${AR}`; c.fillStyle = r.vurgu; c.textAlign = 'center'; c.fillText(k.ar, cx, cy + R * 0.03);
  }

  // ---------- Panel ----------
  const e = (ad: string, metin = '', ar = false) => { const x = document.createElement(ad); x.textContent = metin; if (ar) { x.lang = 'ar'; x.dir = 'rtl'; } return x; };
  const kokDugme = (id: string) => { const h = ham.kok.find((x) => x[0] === id); if (!h) return null; const b = e('button') as HTMLButtonElement; b.type = 'button'; b.dataset.k = id; b.append(e('span', kokYaz(h[1]), true), latin(id)); b.setAttribute('aria-pressed', String(id === k.id)); if (anlam[id]) b.title = anlam[id]; return b; };
  function sonuclar(ids: string[]) { $('[data-sonuc]').replaceChildren(...(ids.map(kokDugme).filter(Boolean) as HTMLElement[])); if (!ids.length) $('[data-sonuc]').append(e('small', 'Bulamadım. Kökün ünsüzlerini yaz: k-l-m gibi.')); }
  function panel() {
    const sz = suzulu(), n = k.gecisler.length, mek = k.gecisler.filter((g) => sure.get(g.sure)!.tur === 'mekki').length / n;
    $('[data-kokar]').textContent = k.ar; $('[data-kokanlam]').textContent = anlam[k.id] ?? `${latin(k.id)} · anlamını henüz yazmadım`;
    hudYaz(kok, { n: n.toLocaleString('tr-TR'), b: String(k.bicimler.length), s: `${k.sureler.size} / 114`, m: yuzde(mek) });
    const f = mek - D.mekkePayi, ad = (i: number) => k.bicimler[i].ar;
    cumle.textContent = '';
    if (n < 12) cumle.append(`Az geçen bir kök; dönem hakkında bir şey söylemeye yetmez.`);
    else cumle.append(`Kuran kelimelerinin ${yuzde(D.mekkePayi)} kadarı Mekke surelerinde. Bu kökün ${yuzde(mek)} kadarı orada: ${Math.abs(f) < 0.05 ? 'iki dönemde de aşağı yukarı eşit sıklıkta' : f > 0 ? 'Mekke surelerinde beklenenden sık' : 'Medine surelerinde beklenenden sık'}.`);
    const lb = $('[data-listebas]'), li = $('[data-liste]'); li.replaceChildren();
    if (bic < 0 && sr < 0) {
      lb.textContent = 'KELİME BİÇİMLERİ'; k.bicimler.forEach((b, i) => { const d = e('button') as HTMLButtonElement; d.type = 'button'; d.dataset.b = String(i); d.append(e('span', b.ar, true), `${TUR[b.tur] ?? b.tur} · ${b.sayi}`); li.append(d); });
    } else {
      lb.textContent = `${sz.length} GEÇİŞ${sr > 0 ? ` · ${sure.get(sr)!.ad}` : ''}${bic >= 0 ? '' : ''}`;
      const geri = e('button', '← hepsi') as HTMLButtonElement; geri.type = 'button'; geri.dataset.geri = ''; li.append(geri);
      if (bic >= 0) li.append(e('span', ad(bic), true));
      const gr = new Map<string, typeof sz>(); for (const g of sz) { const x = `${g.sure}:${g.no}`; gr.set(x, [...(gr.get(x) ?? []), g]); }
      let i = 0; for (const [x, gs] of gr) { if (i++ >= 90) { li.append(e('small', `ve ${gr.size - 90} ayet daha; çemberden bir sure seç.`)); break; } const d = e('button', `${sr > 0 ? gs[0].no : `${sure.get(gs[0].sure)!.ad} ${gs[0].no}`}${gs.length > 1 ? ` ×${gs.length}` : ''}`) as HTMLButtonElement; d.type = 'button'; d.dataset.a = x; d.setAttribute('aria-pressed', String(x === seciliAyet)); li.append(d); }
    }
  }
  async function ayetAc(x: string) {
    seciliAyet = x; const [s, no] = x.split(':').map(Number), gs = k.gecisler.filter((g) => g.sure === s && g.no === no), kt = $('[data-ayet]'); if (!gs.length) return;
    kt.hidden = false; panel();
    if (!al) { kt.replaceChildren(e('p', 'Metin iniyor…')); try { const r = await fetch(kok.dataset.metin!); if (!r.ok) throw 0; al = ayetOku(await r.text()); } catch { kt.replaceChildren(e('p', 'Metin yüklenemedi.')); return; } if (ayrildi || seciliAyet !== x) return; }
    const p = e('p', '', true); p.className = 'ar';
    al(gs[0].ayet, no, s, ham.bol).forEach((w, i) => { p.append(gs.some((g) => g.kelime === i) ? e('mark', w) : w, ' '); });
    const b = sure.get(s)!, alt = e('p', `${b.ad} ${s}/${no} · ${b.tur === 'mekki' ? 'Mekke' : 'Medine'} · iniş sırası ${b.nuzul}. `), m = e('a', 'Mealleri quran.com’da oku') as HTMLAnchorElement; m.href = `https://quran.com/tr/${s}/${no}`; m.target = '_blank'; m.rel = 'noopener noreferrer'; alt.append(m);
    if (adresler[s] && hazir[s]?.includes(no)) { const y = e('a', 'kelime kelime bak') as HTMLAnchorElement; y.href = `${adresler[s]}#ayet-${no}`; alt.append(' · ', y); }
    kt.replaceChildren(p, alt); kt.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Girdi ----------
  let kare = 0; const iste = () => { if (!kare) kare = requestAnimationFrame(dongu); };
  function dongu(t: number) { kare = 0; if (gecis && !gecis.ilerle(t)) gecis = null; ciz(); if (gecis) iste(); }
  function ac(id: string) { const y = D.ac(id); if (!y) return; k = y; bic = sr = ustB = ustS = -1; seciliAyet = ''; $('[data-ayet]').hidden = true; const u = new URL(location.href); u.searchParams.set('kok', id); history.replaceState(history.state, '', u); acilis = 0; gecis = gecisYap(0.7, (v) => { acilis = v; }); panel(); kok.querySelectorAll<HTMLElement>('[data-sonuc] button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === id))); iste(); }
  const secim = (b: number, s: number) => { bic = b; sr = s; seciliAyet = ''; $('[data-ayet]').hidden = true; panel(); iste(); };
  $('[data-ara]').addEventListener('input', (o) => { const v = (o.target as HTMLInputElement).value; sonuclar(v.trim() ? kokAra(ham, v, anlam) : HIZLI); });
  $('[data-ara]').addEventListener('keydown', (o) => { if ((o as KeyboardEvent).key === 'Enter') kok.querySelector<HTMLButtonElement>('[data-sonuc] button')?.click(); });
  const tam = $<HTMLButtonElement>('[data-tam]'); tam.hidden = !document.fullscreenEnabled;
  const tamD = () => { const a = document.fullscreenElement === kok; tam.setAttribute('aria-pressed', String(a)); tam.textContent = a ? 'Tam ekrandan çık' : 'Tam ekran'; iste(); };
  document.addEventListener('fullscreenchange', tamD);
  kok.addEventListener('click', (o) => {
    const b = (o.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b) return;
    if (b.dataset.k) ac(b.dataset.k); else if (b.dataset.b) secim(Number(b.dataset.b), -1); else if (b.dataset.a) void ayetAc(b.dataset.a); else if ('geri' in b.dataset) secim(-1, -1);
    else if (b.hasAttribute('data-oran')) { oran = !oran; b.setAttribute('aria-pressed', String(oran)); iste(); }
    else if (b === tam) { if (document.fullscreenElement) void document.exitFullscreen(); else void kok.requestFullscreen(); }
  });
  function altinda(o: PointerEvent | MouseEvent): [number, number] {
    const q = tv.getBoundingClientRect(), x = o.clientX - q.left, y = o.clientY - q.top; let b = -1, en = 1e9;
    dugum.forEach((d, i) => { const u = Math.hypot(d.x - x, d.y - y); if (u < Math.max(16, d.r + 3) && u < en) { en = u; b = i; } }); if (b >= 0) return [b, -1];
    const r = Math.hypot(x - cx, y - cy); if (r < R - 8 || r > R + 90) return [-1, -1];
    const a = (Math.atan2(x - cx, cy - y) + P2) % P2, s = sirada[Math.min(113, Math.floor((a / P2) * 114))]; return [-1, s.no];
  }
  tv.addEventListener('pointermove', (o) => {
    const [b, s] = altinda(o), varS = s > 0 ? k.gecisler.filter((g) => g.sure === s && (bic < 0 || g.bicim === bic)).length : 0;
    const q = tv.getBoundingClientRect(); ip.hidden = b < 0 && s < 0; tv.style.cursor = b >= 0 || varS ? 'pointer' : '';
    if (!ip.hidden) { const z = s > 0 ? sure.get(s)! : null; ip.textContent = z ? `${z.ad} · ${z.nuzul}. inen · ${z.tur === 'mekki' ? 'Mekke' : 'Medine'} · ${varS} kez` : `${TUR[k.bicimler[b].tur] ?? ''} · ${k.bicimler[b].sayi} kez`; ip.style.left = `${Math.min(o.clientX - q.left + 14, W - 270)}px`; ip.style.top = `${Math.max(2, o.clientY - q.top - 32)}px`; }
    const s2 = varS ? s : -1; if (b !== ustB || s2 !== ustS) { ustB = b; ustS = s2; iste(); }
  });
  tv.addEventListener('pointerleave', () => { ip.hidden = true; ustB = ustS = -1; iste(); });
  tv.addEventListener('click', (o) => { const [b, s] = altinda(o); if (b >= 0) secim(b === bic ? -1 : b, -1); else if (s > 0 && k.gecisler.some((g) => g.sure === s && (bic < 0 || g.bicim === bic))) secim(bic, s === sr ? -1 : s); else secim(-1, -1); });
  tv.addEventListener('keydown', (o) => { if (o.key === 'Escape') secim(-1, -1); });
  const boyut = new ResizeObserver(iste); boyut.observe(tv);
  ayrilirkenYap(() => { cancelAnimationFrame(kare); gecis = null; boyut.disconnect(); document.removeEventListener('fullscreenchange', tamD); });
  void document.fonts?.load(`17px ${AR}`, 'ق').then(() => { if (!ayrildi) iste(); });
  sonuclar(HIZLI); panel(); iste();
}
