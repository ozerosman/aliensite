// IŞIK SAATİ (v0.46.0): zaman genişlemesi bir dik üçgenden çıkar. Birim: ayna aralığı d = 1, c = 1.
import katex from 'katex';
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { tuvalHazirla, YAZI_HUD } from '../sim/grafik';
import * as H from './hesap';

const MAVI = '#8fb8ff', ALTIN = '#f0bd6a', MERCAN = '#ff8f6b', SOLUK = '#9aa6c0', PIRINC = '#d79a3c';
const f = (x: number, b = 2) => x.toFixed(b).replace('.', ',').replace('-', '−');
const T = (s: string) => katex.renderToString(s, { throwOnError: false });
const ADIMLAR: { baslik: string; ne: string; neden: string }[] = [
  { baslik: 'Durgun saat', ne: `Saatin kendisine bakıyorum: ışık alt aynadan üst aynaya gidip dönüyor, bu bir tik. Yol ${T('2d')}, hız ${T('c')}.`, neden: `Tikin süresini en kolay saatin kendi çerçevesinde bulurum: ${T('\\Delta t_0 = \\dfrac{2d}{c}')}. Bu, saatle birlikte giden kişinin saydığı süre.` },
  { baslik: 'Saat hareket ediyor', ne: 'Aynı tiki şimdi saat önümden v hızıyla geçerken, perondan izliyorum. Işık yukarı çıkarken saat de yana kayıyor, yolu eğik bir çizgi.', neden: `Aynalar arasındaki ${T('d')} hareket yönüne dik, o yüzden değişmez (boy kısalması yalnız hareket yönünde olur). Işığın eğik yol alması kaçınılmaz: yol uzadı.` },
  { baslik: 'Dik üçgen', ne: `Işık üst aynaya vardığında, yani tikin yarısında bir dik üçgen çiziyorum. Dik kenar ${T('d')}. Yatay kenar ${T('v\\,\\Delta t/2')}: saat bu sürede bu kadar gitti. Hipotenüs ${T('c\\,\\Delta t/2')}: ışık bu sürede bu kadar yol aldı.`, neden: `Üç kenar da perondan ölçülen aynı ${T('\\Delta t')} süresine bağlı. Işığın hızı perondan bakınca da ${T('c')} (görelilik ilkesi: ışık hızı her gözlemcide aynı), o yüzden hipotenüsü ${T('c\\,\\Delta t/2')} diye yazabilirim.` },
  { baslik: 'Pisagor', ne: `Pisagor'u yazıyorum: ${T('\\left(\\dfrac{c\\,\\Delta t}{2}\\right)^2 = d^2 + \\left(\\dfrac{v\\,\\Delta t}{2}\\right)^2')}. ${T('\\Delta t')} bir tarafta toplansın diye ${T('\\left(\\dfrac{v\\,\\Delta t}{2}\\right)^2')}'yi sola atıyorum: ${T('\\dfrac{(c^2 - v^2)\\,\\Delta t^2}{4} = d^2')}.`, neden: `Bilinmeyenim ${T('\\Delta t')}. İki kenarı da ${T('\\Delta t')} içerdiği için ortak parantezine alıp ${T('d')}'yi tek başına bırakıyorum. Son adımda ${T('d = c\\,\\Delta t_0/2')} koyacağım, çünkü ${T('\\Delta t_0')} durgun saatin tiki.` },
  { baslik: 'Sonuç', ne: `${T('d = c\\,\\Delta t_0/2')} koyuyorum ve ${T('c^2 - v^2')} ile bölüp karekök alıyorum: ${T('\\Delta t = \\dfrac{\\Delta t_0}{\\sqrt{1 - v^2/c^2}} = \\gamma\\,\\Delta t_0')}.`, neden: 'Perondan bakan, hareketli saatin tikini durgun saatinkinden γ kat uzun görüyor: hareketli saat yavaş işliyor. Çizimin sağ altındaki sayaç aynı süre içinde bunu sayıyor.' },
];

export function kur(kok: HTMLElement) {
  const $ = <E extends Element = HTMLElement>(s: string) => kok.querySelector<E>(s)!;
  const tv = $<HTMLCanvasElement>('[data-isik]'), c = tv.getContext('2d')!, bet = $<HTMLInputElement>('[data-beta]'), yazi = $('[data-yazi]');
  const D = { b: 0.8, adim: 0, t: 0.7 };
  const nokta = (x: number, y: number, r: number, renk: string) => { c.fillStyle = renk; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const cizgi = (a: [number, number], b: [number, number], renk: string, k = 2, kes: number[] = []) => { c.strokeStyle = renk; c.lineWidth = k; c.setLineDash(kes); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]); };
  const yz = (s: string, x: number, y: number, renk = SOLUK, h: CanvasTextAlign = 'center') => { c.fillStyle = renk; c.textAlign = h; c.fillText(s, x, y); };
  const ayna = (x: number, y: number, w: number) => { const g = c.createLinearGradient(x - w / 2, y, x + w / 2, y); g.addColorStop(0, '#8a5a1e'); g.addColorStop(0.5, '#ffd88a'); g.addColorStop(1, '#8a5a1e'); c.fillStyle = g; c.fillRect(x - w / 2, y - 3, w, 6); };

  function ciz() {
    const [W, Hh] = tuvalHazirla(tv, c); if (!W) return; c.clearRect(0, 0, W, Hh); c.font = YAZI_HUD; c.textBaseline = 'middle';
    const b = D.b, g = H.gamma(b), Tm = 2 * g, a = D.adim, tt = D.t, sol = W * 0.3, yuk = Hh - 90, paneR = W * 0.7 - 40, yatay = 2 * b * g + 1.6;
    const s = Math.min(150, (Hh - 110) / 1.25, paneR / yatay), y0 = Hh - 56, y1 = y0 - s, ymid = y0 - s / 2; void yuk;
    // --- durgun saat ---
    const cx = sol / 2; yz('DURGUN SAAT', cx, 20, MAVI); yz('saatle birlikte giden', cx, 38);
    ayna(cx, y0, 56); ayna(cx, y1, 56); const ph = (tt % 2) / 2, yy = y0 - s * (ph < 0.5 ? ph * 2 : 2 - ph * 2); nokta(cx, yy, 5, '#fff');
    cizgi([cx, y0], [cx, y1], 'rgba(255,255,255,0.35)', 1.2, [4, 4]); yz(`d`, cx + 16, ymid, MAVI, 'left');
    if (a === 0 || a === 4) yz(`tik: Δt₀ = 2d/c = 2`, cx, y0 + 26, MAVI);
    yz(`${Math.floor(tt / 2)} tik`, cx, y0 + 44, '#fff');
    c.strokeStyle = 'rgba(154,166,192,0.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(sol + 6, 14); c.lineTo(sol + 6, Hh - 12); c.stroke();
    // --- hareketli saat (perondan) ---
    const x0 = sol + 34, k = Math.floor(tt / Tm), ti = tt - k * Tm, xc = x0 + b * ti * s;
    yz('HAREKETLİ SAAT (perondan bakış)', sol + 34, 20, ALTIN, 'left'); yz(`v = ${f(b, 2)} c, γ = ${f(g, 2)}`, sol + 34, 38, SOLUK, 'left');
    if (a >= 1) {
      const yol = [[x0, y0], [x0 + b * g * s, y1], [x0 + 2 * b * g * s, y0]] as [number, number][];
      cizgi(yol[0], yol[1], a >= 2 ? ALTIN : 'rgba(240,189,106,0.35)', a >= 2 ? 3 : 1.6); cizgi(yol[1], yol[2], a >= 2 ? ALTIN : 'rgba(240,189,106,0.35)', a >= 2 ? 3 : 1.6);
      for (const p of [yol[0], yol[2]]) { ayna(p[0], y0, 40); ayna(p[0], y1, 40); c.globalAlpha = 0.25; cizgi([p[0], y0], [p[0], y1], '#fff', 1, [3, 4]); c.globalAlpha = 1; }
      if (a >= 2) { const m = yol[1]; ayna(m[0], y0, 40); ayna(m[0], y1, 40); }
    }
    // saat
    ayna(xc, y0, 40); ayna(xc, y1, 40); const ph2 = ti / Tm, yh = y0 - s * (ph2 < 0.5 ? ph2 * 2 : 2 - ph2 * 2), xf = x0 + b * ti * s; nokta(xf, yh, 5, '#fff');
    if (a >= 2) {
      const mx = x0 + b * g * s;
      cizgi([x0, y0], [mx, y0], MERCAN, 2.4); cizgi([mx, y0], [mx, y1], MAVI, 2.4); cizgi([x0, y0], [mx, y1], ALTIN, 2.4);
      yz('v Δt/2', (x0 + mx) / 2, y0 + 16, MERCAN); yz('d', mx + 12, ymid, MAVI, 'left'); yz('c Δt/2', (x0 + mx) / 2 - 8, ymid - 8, ALTIN, 'right');
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1; c.strokeRect(mx - 9, y0 - 9, 9, 9);
    }
    if (a >= 3) yz('(c Δt/2)² = d² + (v Δt/2)²', x0 + b * g * s, y1 - 22, '#fff');
    if (a === 4 || a === 1) yz(`tik: Δt = γ Δt₀ = ${f(Tm, 2)}`, x0 + b * g * s, y0 + 36, ALTIN);
    // sayaçlar
    yz(`Perondan sayılan: durgun saat ${Math.floor(tt / 2)} tik, hareketli saat ${Math.floor(tt / Tm)} tik`, W - 14, Hh - 12, a === 4 ? '#fff' : SOLUK, 'right');
  }
  const yaz = () => {
    const A = ADIMLAR[D.adim]; yazi.innerHTML = `<p class="gl-adim-bas"><b>${D.adim + 1}. ${A.baslik}</b></p><p><span class="gl-ne">Ne yapıyorum:</span> ${A.ne}</p><p><span class="gl-ne">Neden:</span> ${A.neden}</p>`;
    kok.querySelectorAll('[data-adim]').forEach((e) => e.setAttribute('aria-pressed', String(Number((e as HTMLElement).dataset.adim) === D.adim)));
    $('[data-betayaz]').textContent = `v = ${f(D.b, 2)} c · γ = ${f(H.gamma(D.b), 3)}`;
  };
  kok.addEventListener('click', (o) => { const t = (o.target as HTMLElement).closest<HTMLElement>('[data-adim]'); if (t) { D.adim = Number(t.dataset.adim); yaz(); ciz(); } });
  kok.addEventListener('input', (o) => { if (o.target === bet) { D.b = Number(bet.value) / 100; D.t = 0; yaz(); ciz(); } });
  const dongu = donguKur({ eleman: kok, otomatik: animAcik(), adim: (dt) => { D.t += dt * 0.9; if (D.t > 40) D.t = 0; ciz(); } });
  const boy = new ResizeObserver(() => ciz()); boy.observe(tv);
  ayrilirkenYap(() => { dongu.durdur(); boy.disconnect(); });
  bet.value = String(Math.round(D.b * 100)); yaz(); ciz();
}
