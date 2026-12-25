// GÖZ MERCEĞİNDEN BAKIŞ (v0.32.0). 2B tuval; hesap teleskop-optik.ts ve teleskop-gece.ts'te.
// Daire, göz merceğinin görünür alanıdır (gorunurAlan °). Gökte ne kadar yer kapladığı gerçek açısal boydan gelir:
// pikselin yay saniyesi = gerçek alan ÷ dairenin çapı. Bulanıklık = teleskobun kırınımı (Dawes) ile gökyüzü titreşiminin (seeing) toplamı.
import { ayrilirkenYap } from '../sayfa';
import { hudYaz } from '../gorsel/hud';
import { YERLER } from '../../data/astronomi/takimyildizlar';
import { ALETLER, aletBul, airy, buyutme, cikisGozbebegi, dawes, enYuksekFaydali, gercekAlan, isikToplama, nuDan, rayleigh, yuzeyParlakligi as sbrGoz, type Alet } from './teleskop-optik';
import { GOK_ADLARI, bortle, derinAd, geceHesapla, yuzeyParlakligi, type DerinSatir, type Hedef } from './teleskop-gece';
import { adresOku, adresYaz, aletOku, aletYaz, tr } from './teleskop-ortak';

const D2R = Math.PI / 180;
const R_SAT = 58232, HALKA_IC = 74658, HALKA_DIS = 136775; // km (cisimler.ts, uydular.ts ile aynı)
const GEZEGEN = ['ay', 'merkur', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptun'] as const;
type Govde = (typeof GEZEGEN)[number];
const DEMETLER = ['ay', 'merkur', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptun', 'M 42', 'M 31', 'M 13', 'M 57', 'cift'] as const;
const YASSI: Record<string, number> = { jupiter: 0.06487, saturn: 0.09796, mars: 0.00589 };
const govdeMi = (h: string): h is Govde => (GEZEGEN as readonly string[]).includes(h);
const AD: Record<string, string> = { merkur: 'Merkür', venus: 'Venüs', mars: 'Mars', uranus: 'Uranüs', neptun: 'Neptün', ay: 'Ay', jupiter: 'Jüpiter', saturn: 'Satürn', 'M 42': 'M 42 · Orion Bulutsusu', 'M 31': 'M 31 · Andromeda', 'M 13': 'M 13 · Herkül kümesi', 'M 57': 'M 57 · Halka Bulutsusu', cift: 'Çift yıldız (iki eşit yıldız)' };

interface Doku { w: number; h: number; v: Uint8ClampedArray }
const yukle = (url: string): Promise<Doku> => new Promise((ok, hata) => {
  const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0); ok({ w: im.width, h: im.height, v: x.getImageData(0, 0, im.width, im.height).data }); }; im.onerror = hata; im.src = url;
});
function ornek(t: Doku, u: number, v: number): [number, number, number, number] {
  const x = ((u % 1) + 1) % 1 * (t.w - 1), y = Math.max(0, Math.min(1, v)) * (t.h - 1), x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(t.w - 1, x0 + 1), y1 = Math.min(t.h - 1, y0 + 1), fx = x - x0, fy = y - y0;
  const o: [number, number, number, number] = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) { const a = t.v[(y0 * t.w + x0) * 4 + k], b = t.v[(y0 * t.w + x1) * 4 + k], c = t.v[(y1 * t.w + x0) * 4 + k], d = t.v[(y1 * t.w + x1) * 4 + k]; o[k] = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy; }
  return o;
}

export async function kur(kok: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const tuval = $<HTMLCanvasElement>('[data-goruntu]'), cx = tuval.getContext('2d')!;
  const airyTuval = $<HTMLCanvasElement>('[data-airy]'), ax = airyTuval.getContext('2d')!;
  const dokuYolu = kok.dataset.doku!, veriYolu = kok.dataset.veri!;
  const dokular: Record<string, Doku> = {}; const hamlar = await Promise.all([...GEZEGEN.map((g) => yukle(`${dokuYolu}${g}.jpg`)), yukle(`${dokuYolu}saturn-halka.png`)]);
  GEZEGEN.forEach((g, i) => { dokular[g] = hamlar[i]; }); const dHalka = hamlar[GEZEGEN.length];
  const katalog = await fetch(veriYolu).then((r) => r.json() as Promise<DerinSatir[]>);
  const ankara = YERLER.find((y) => y.id === 'ankara')!;

  let a: Alet = aletOku(), fe = Number(adresOku('fe')) || a.gozler[0] || 25, barlow = 1, hedef = (DEMETLER as readonly string[]).includes(adresOku('hedef') ?? '') || katalog.some((q) => q[0] === adresOku('hedef') || derinAd(q) === adresOku('hedef')) ? adresOku('hedef')! : 'ay', seeing = 2, B = Number(adresOku('bortle')) || 7, ayrik = 1.5;
  let gece: Hedef[] = [];
  const hesaplaGece = () => { gece = geceHesapla(Date.now(), ankara, a, B, katalog).satirlar; };

  // ---------- Hesaplar ----------
  function sayilar() {
    const M = buyutme(a, fe, barlow), alan = gercekAlan(a.gorunurAlan, M), gb = cikisGozbebegi(a.D, M), sbr = sbrGoz(a.D, M);
    const dw = dawes(a.D), rl = rayleigh(a.D), fwhm = Math.hypot(dw, seeing);
    return { M, alan, gb, sbr, dw, rl, fwhm, alt: a.D / 7, ust: enYuksekFaydali(a.D), isik: isikToplama(a.D, a.engel) };
  }

  // ---------- Hedef çizimi: N×N piksel tamponu ----------
  let N = 760; // tamponun çapı (piksel); ana daire 760, büyüteç 380
  const tampon = document.createElement('canvas'); tampon.width = tampon.height = N; const tx = tampon.getContext('2d', { willReadFrequently: true })!;
  const bulanik = document.createElement('canvas'); bulanik.width = bulanik.height = N; const bx = bulanik.getContext('2d')!;
  const FILTRE = typeof (bx as { filter?: unknown }).filter === 'string'; // Safari'nin eski sürümlerinde yok
  const yay_px = (alan: number) => (alan * 3600) / N; // yay saniyesi / piksel (N'in o anki değeriyle)

  function kureCiz(id: Govde, capPx: number, hedefSatir: Hedef | undefined, img: ImageData) {
    const d = img.data, r = capPx / 2, halkaR = id === 'saturn' ? capPx / 2 : 0;
    const pr = id === 'saturn' ? halkaR * (R_SAT / HALKA_DIS) : r; // gezegenin ekvator yarıçapı (piksel)
    const dikey = 1 - (YASSI[id] ?? 0);
    const beta = (hedefSatir?.ekstra?.halka ?? 10) * D2R, sb = Math.max(0.012, Math.abs(Math.sin(beta))), cb = Math.cos(beta);
    const faz = id === 'ay' ? { al: Math.abs(180 - (hedefSatir?.ekstra?.uzama ?? 120)), sag: (hedefSatir?.ekstra?.uzama ?? 120) < 180 } : (id === 'merkur' || id === 'venus' || id === 'mars') && hedefSatir?.ekstra ? { al: hedefSatir.ekstra.faz, sag: hedefSatir.ekstra.dogu === 1 } : null;
    const tex = dokular[id];
    const alfa = faz ? faz.al * D2R : 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const X = (i - N / 2 + 0.5) / pr, Y = -(j - N / 2 + 0.5) / pr; // gezegen yarıçapı birimi, yukarı +
      let R = 0, G = 0, Bm = 0, A = 0;
      const halkaYeri = id === 'saturn' ? halkaOrnek(X, Y, sb, beta) : null;
      const u = X, v = Y / dikey, rr = u * u + v * v;
      const gezOn = rr <= 1;
      const gezegen = () => {
        const z = Math.sqrt(1 - rr);
        let yn = v, zp = z;
        if (id === 'saturn') { yn = v * cb + z * Math.sin(beta); zp = -v * Math.sin(beta) + z * cb; }
        const lat = Math.asin(Math.max(-1, Math.min(1, yn))), lon = Math.atan2(u, zp);
        const t = ornek(tex, 0.5 + lon / (2 * Math.PI), 0.5 - lat / Math.PI);
        let k = faz ? 0 : 0.35 + 0.65 * z; // kenar kararması (gaz devleri); Ay'da faz gölgesi
        if (faz) { const L = [Math.sin(alfa) * (faz.sag ? 1 : -1), 0, Math.cos(alfa)], m0 = u * L[0] + v * L[1] + z * L[2]; k = m0 > 0 ? Math.min(1, m0 / (m0 + z + 1e-6) * 1.5) : 0; } // Lommel–Seeliger: dolunayda merkez 0,75; doku zaten Ay'ın gerçek albedosu, çarpan taşırmasın
        return [t[0] * k, t[1] * k, t[2] * k] as const;
      };
      if (halkaYeri && halkaYeri.arka && !gezOn) { [R, G, Bm] = halkaYeri.renk; A = halkaYeri.alfa * 255; }
      if (gezOn) { const c = gezegen(); R = c[0]; G = c[1]; Bm = c[2]; A = 255; }
      if (halkaYeri && !halkaYeri.arka) { const a1 = halkaYeri.alfa; R = R * (1 - a1) + halkaYeri.renk[0] * a1; G = G * (1 - a1) + halkaYeri.renk[1] * a1; Bm = Bm * (1 - a1) + halkaYeri.renk[2] * a1; A = Math.max(A, a1 * 255); }
      const o = (j * N + i) * 4; d[o] = R; d[o + 1] = G; d[o + 2] = Bm; d[o + 3] = A;
    }
  }
  /** Halka düzleminde (X, Y) ekran noktasının halka rengi. arka: halkanın gezegenin arkasından geçen yarısı. */
  function halkaOrnek(X: number, Y: number, sb: number, beta: number) {
    const Yr = Y / sb, rr = Math.hypot(X, Yr), ic = HALKA_IC / R_SAT, dis = HALKA_DIS / R_SAT;
    if (rr < ic || rr > dis) return null;
    const t = ornek(dHalka, (rr - ic) / (dis - ic), 0.5);
    return { renk: [t[0], t[1], t[2]] as [number, number, number], alfa: (t[3] / 255) * 0.95, arka: beta >= 0 ? Y > 0 : Y < 0 };
  }

  const KONTRAST = 4; // ekran gözün karanlığa alışmasını veremediği için derin gökyüzü kontrastı 4 kat abartılıyor (sayfada yazılı)
  function derinCiz(satir: DerinSatir, capA: number, img: ImageData, pxA: number) {
    const a1 = (satir[6] ?? 5) * 60 / pxA / 2, b1 = (satir[7] ?? satir[6] ?? 5) * 60 / pxA / 2; // yarı eksenler (piksel)
    const sb = yuzeyParlakligi(satir) ?? 22, sqm = bortle(B).sqm, C = 10 ** (-0.4 * (sb - sqm)); // nesne / gökyüzü parlaklık oranı (ortalama)
    const gok = 0.02 + 0.011 * (B - 1), d = img.data;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i - N / 2 + 0.5, y = j - N / 2 + 0.5, p2 = (x / a1) ** 2 + (y / b1) ** 2, prof = Math.exp(-2.5 * p2), Ce = C * prof, g = gok + 0.55 * (Ce * KONTRAST / (1 + Ce * KONTRAST)), o = (j * N + i) * 4;
      const v = Math.min(1, g) * 255; d[o] = v; d[o + 1] = v; d[o + 2] = v * 1.02; d[o + 3] = 255;
    }
    void capA;
  }

  function yildizlar(img: ImageData, pxA: number, sigmaPx: number, ayrikA: number) {
    const d = img.data, ayr = ayrikA / pxA / 2, s2 = 2 * sigmaPx * sigmaPx;
    const merkezler = [[-ayr, 0], [ayr, 0]];
    const gok = 8 + 3 * (B - 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i - N / 2 + 0.5, y = j - N / 2 + 0.5; let I = 0;
      for (const [mx, my] of merkezler) I += Math.exp(-((x - mx) ** 2 + (y - my) ** 2) / s2);
      const o = (j * N + i) * 4, v = Math.min(255, gok + 250 * Math.min(1, I));
      d[o] = v; d[o + 1] = v; d[o + 2] = v; d[o + 3] = 255;
    }
  }

  /** n×n pikselde, alanDeg derecelik bir gök parçasını çizip bulanıklaştırır; sonuç `bulanik` tamponunda. */
  const boyBul = (satir?: Hedef) => (satir?.boyDk ?? (hedef === 'ay' ? 31 : hedef === 'saturn' ? 0.7 : 0.3)) * 60;
  function render(n: number, alanDeg: number) {
    N = n; tampon.width = tampon.height = bulanik.width = bulanik.height = n;
    const s = sayilar(), pxA = yay_px(alanDeg), sigmaPx = s.fwhm / 2.355 / pxA;
    tx.clearRect(0, 0, N, N);
    const img = tx.createImageData(N, N);
    const satir = gece.find((h) => h.id === (hedef === 'ay' ? 'ay' : hedef));
    let tur: 'yuzey' | 'cift' = 'yuzey', yazi = '';
    if (govdeMi(hedef)) {
      const boyA = boyBul(satir); // yay saniyesi
      kureCiz(hedef, boyA / pxA, satir, img); yazi = `${AD[hedef]}: ${boyA >= 120 ? `${tr(boyA / 60, 3)}′` : `${tr(boyA, 3)}″`}${hedef === 'saturn' ? ' (halkalarla)' : ''}${hedef === 'mars' ? ' · doku: bazı yerler ölçüm değil, uydurma arazi' : ''}`;
    } else if (hedef === 'cift') { yildizlar(img, pxA, sigmaPx, ayrik); tur = 'cift'; yazi = `ayrıklık ${tr(ayrik, 3)}″`; }
    else {
      const sat = katalog.find((q) => derinAd(q) === hedef || q[0] === hedef);
      if (sat) derinCiz(sat, 0, img, pxA); yazi = `${AD[hedef] ?? (sat ? derinAd(sat) : hedef)}: ${tr(sat?.[6] ?? 0, 3)}′ × ${tr(sat?.[7] ?? sat?.[6] ?? 0, 3)}′ (katalog) · kontrast ${KONTRAST}× abartılı: ekran gözün karanlığa alışmasını veremiyor`;
    }
    tx.putImageData(img, 0, 0);
    // bulanıklık: Gauss
    bx.clearRect(0, 0, N, N);
    if (tur === 'yuzey' && sigmaPx > 0.3) {
      if (FILTRE) { bx.filter = `blur(${sigmaPx.toFixed(2)}px)`; bx.drawImage(tampon, 0, 0); bx.filter = 'none'; }
      else { const k = Math.max(2, Math.round(sigmaPx * 1.5)), kc = document.createElement('canvas'); kc.width = kc.height = Math.ceil(N / k); kc.getContext('2d')!.drawImage(tampon, 0, 0, kc.width, kc.height); bx.imageSmoothingEnabled = true; bx.drawImage(kc, 0, 0, N, N); }
    } else bx.drawImage(tampon, 0, 0);
    return { tur, yazi, pxA, boyA: govdeMi(hedef) ? boyBul(satir) : 0 };
  }

  function ciz() {
    const s = sayilar(), { yazi } = render(760, s.alan);
    // ekrana: göz merceğinden bakış. Alan durdurucusunun keskin kenarı daireyi çizer; dışı gövdenin karanlığıdır.
    const W = tuval.width, H = tuval.height, R = Math.min(W, H) / 2 * 0.8, mx = W / 2, my = H / 2;
    cx.setTransform(1, 0, 0, 1, 0, 0);
    const kar = cx.createRadialGradient(mx, my, R * 0.9, mx, my, Math.min(W, H) * 0.72); kar.addColorStop(0, '#05070d'); kar.addColorStop(1, '#000');
    cx.fillStyle = kar; cx.fillRect(0, 0, W, H);
    cx.save(); cx.beginPath(); cx.arc(mx, my, R, 0, 2 * Math.PI); cx.clip();
    cx.fillStyle = '#02040a'; cx.fillRect(0, 0, W, H);
    const aydinlik = govdeMi(hedef) ? Math.max(0.55, s.sbr ** 0.25) : 1;
    cx.globalAlpha = aydinlik; cx.drawImage(bulanik, mx - R, my - R, 2 * R, 2 * R); cx.globalAlpha = 1;
    // göz merceği kenarında hafif ışık kaybı (vinyet): alan durdurucusuna yaklaştıkça ışınların bir kısmı gövdeye çarpar
    const vin = cx.createRadialGradient(mx, my, R * 0.78, mx, my, R); vin.addColorStop(0, 'rgba(0,0,0,0)'); vin.addColorStop(1, 'rgba(0,0,0,0.38)');
    cx.fillStyle = vin; cx.fillRect(mx - R, my - R, 2 * R, 2 * R);
    cx.restore();
    // alan durdurucunun ince metal kenarı ve gövde halkaları (göz merceği namlusunun içinden görünen)
    const halka = (r0: number, r1: number, c0: string, c1: string) => { const g = cx.createRadialGradient(mx, my, r0, mx, my, r1); g.addColorStop(0, c0); g.addColorStop(1, c1); cx.fillStyle = g; cx.beginPath(); cx.arc(mx, my, r1, 0, 2 * Math.PI); cx.arc(mx, my, r0, 0, 2 * Math.PI, true); cx.fill(); };
    halka(R, R * 1.02, '#9aa6bf', '#262d3d'); halka(R * 1.02, R * 1.07, '#10131c', '#07090f'); halka(R * 1.07, R * 1.075, '#3a4258', '#3a4258');
    halka(R * 1.075, R * 1.2, '#07090f', '#000');
    // ölçek çubuğu: dairenin yatay kesitinden güzel bir açı
    const toplamA = s.alan * 3600, secenek = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1200, 1800, 3600], hedefA = toplamA * 0.22, cubuk = secenek.reduce((p, q) => (Math.abs(q - hedefA) < Math.abs(p - hedefA) ? q : p));
    const cubukPx = (cubuk / toplamA) * 2 * R, y0 = H / 2 + R * 0.86;
    cx.strokeStyle = '#8fa2c8'; cx.fillStyle = '#8fa2c8'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(W / 2 - cubukPx / 2, y0); cx.lineTo(W / 2 + cubukPx / 2, y0); cx.stroke();
    cx.font = `${Math.round(R * 0.045)}px ui-monospace, monospace`; cx.textAlign = 'center'; cx.fillText(cubuk >= 60 ? `${tr(cubuk / 60, 3)}′` : `${tr(cubuk, 3)}″`, W / 2, y0 + R * 0.06);
    $('[data-goz-yazi]').textContent = yazi;
    return s;
  }

  // ---------- Büyüteç: aynı hedef, aynı bulanıklık, daha küçük bir alan ----------
  const bu = $<HTMLCanvasElement>('[data-buyutec]'), bux = bu.getContext('2d')!;
  function buyutec() {
    const goster = govdeMi(hedef) || hedef === 'cift';
    $('[data-buyutec-kutu]').hidden = !goster; if (!goster) return;
    const s = sayilar(), boyA = boyBul(gece.find((h) => h.id === hedef));
    const alanA = hedef === 'ay' ? boyA / 3 : hedef === 'cift' ? Math.max(ayrik, s.fwhm) * 5 : boyA * 1.5;
    render(380, alanA / 3600);
    bux.clearRect(0, 0, bu.width, bu.height); bux.fillStyle = '#02040a'; bux.fillRect(0, 0, bu.width, bu.height); bux.drawImage(bulanik, 0, 0, bu.width, bu.height);
    $('[data-buyutec-yazi]').textContent = `Dairenin ortasından ${alanA >= 120 ? `${tr(alanA / 60, 3)}′` : `${tr(alanA, 3)}″`} genişliğinde bir pencere. Bulanıklık aynı: ${tr(s.fwhm, 3)}″.`;
  }

  // ---------- Airy deseni (çift yıldız): yalnız kırınım ----------
  function airyCiz() {
    const s = sayilar(), eps = a.engel / a.D, W = airyTuval.width, H = airyTuval.height;
    ax.fillStyle = '#04060c'; ax.fillRect(0, 0, W, H);
    const span = Math.max(3.2 * rayleigh(a.D), ayrik * 1.5), pad = 8, gx = (t: number) => W / 2 + (t / span) * (W / 2 - pad);
    const prof = (t: number) => airy(nuDan(Math.abs(t), a.D), eps);
    // 2B desen (üstte) ve kesit (altta)
    const ph = Math.round(H * 0.5), pw = Math.min(W, ph * 2);
    const im = ax.createImageData(pw, ph), tops = (span * 2) / pw;
    for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
      const x = (i - pw / 2) * tops, y = (j - ph / 2) * tops;
      const I = prof(Math.hypot(x - ayrik / 2, y)) + prof(Math.hypot(x + ayrik / 2, y)), v = Math.min(255, 255 * Math.pow(Math.min(1, I), 0.4)), o = (j * pw + i) * 4;
      im.data[o] = v; im.data[o + 1] = v * 0.96; im.data[o + 2] = v * 0.85; im.data[o + 3] = 255;
    }
    ax.putImageData(im, (W - pw) / 2, 0);
    const yb = H - 10, ys = H - 16 - (H - ph - 28);
    ax.strokeStyle = '#39445f'; ax.beginPath(); ax.moveTo(0, yb); ax.lineTo(W, yb); ax.stroke();
    const eğri = (m: number, renk: string) => { ax.strokeStyle = renk; ax.beginPath(); for (let i = 0; i <= 240; i++) { const t = -span + (2 * span * i) / 240, I = m === 2 ? prof(t - ayrik / 2) + prof(t + ayrik / 2) : prof(t - ayrik / 2); const y = yb - Math.min(1.25, I) * (yb - ph - 14) / 1.25; i ? ax.lineTo(gx(t), y) : ax.moveTo(gx(t), y); } ax.stroke(); };
    ax.lineWidth = 1; eğri(1, '#5a6a92'); ax.lineWidth = 1.6; eğri(2, '#ffe3a6');
    ax.fillStyle = '#9aa6c0'; ax.font = '11px ui-monospace, monospace'; ax.textAlign = 'left';
    ax.fillText(`aralık ${tr(ayrik, 3)}″ · Rayleigh ${tr(rayleigh(a.D), 3)}″ · Dawes ${tr(dawes(a.D), 3)}″`, 8, ph + 12);
    void ys; void s;
  }

  // ---------- Yazı ve etkileşim ----------
  function yaz(s: ReturnType<typeof sayilar>) {
    const uyari = s.M > s.ust * 1.0 ? 'boş büyütme: ayrıntı artmıyor, görüntü bulanıklaşıyor' : s.M < s.alt ? 'çıkış gözbebeği 7 mm’den büyük: ışığın bir kısmı göze girmiyor' : s.gb < 0.5 ? 'çok yüksek büyütme: görüntü çok sönük' : 'faydalı aralıkta';
    hudYaz(kok, {
      buy: `${tr(s.M, 4)}×`, alan: `${tr(s.alan, 3)}° (${tr(s.alan * 60, 3)}′)`, gozb: `${tr(s.gb, 3)} mm`, parl: `%${tr(s.sbr * 100, 3)}`,
      dawes: `${tr(s.dw, 3)}″`, rayl: `${tr(s.rl, 3)}″`, fwhm: `${tr(s.fwhm, 3)}″`, aralik: `${tr(s.alt, 3)}× – ${tr(s.ust, 3)}×`, isik: `×${tr(s.isik, 4)}`, uyari,
    });
    kok.querySelector('[data-hud="uyari"]')?.classList.toggle('uy', uyari !== 'faydalı aralıkta');
  }
  function yenile() {
    const s = ciz()!; yaz(s); buyutec();
    const cift = hedef === 'cift'; $('[data-airy-kutu]').hidden = !cift; $('[data-ayrik-satir]').hidden = !cift;
    if (cift) { airyBoyut(); airyCiz(); }
    $('[data-aletad]').textContent = a.ad; $('[data-fe-sayi]').textContent = `${tr(fe, 3)} mm`; feD.value = String(fe);
    kok.querySelectorAll<HTMLElement>('[data-alet]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.alet === a.id)));
    kok.querySelectorAll<HTMLElement>('[data-goz]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.goz) === fe && !a.sabitM)));
    kok.querySelectorAll<HTMLElement>('[data-barlow]').forEach((b) => b.setAttribute('aria-pressed', String(barlow === 2)));
    const sel = $<HTMLSelectElement>('[data-hedef]'); if (![...sel.options].some((o) => o.value === hedef)) { const o = document.createElement('option'); o.value = hedef; const q = katalog.find((r) => r[0] === hedef || derinAd(r) === hedef); o.textContent = q ? `${derinAd(q)}${q[10] ? ' · ' + q[10] : ''}` : hedef; sel.append(o); } sel.value = hedef;
    $<HTMLElement>('[data-goz-grup]').hidden = !!a.sabitM;
    $('[data-bortle-ad]').textContent = `${B} · ${GOK_ADLARI[B - 1]}`;
  }
  function airyBoyut() { const w = Math.max(240, Math.round(airyTuval.clientWidth * Math.min(devicePixelRatio || 1, 2))); if (airyTuval.width !== w) { airyTuval.width = w; airyTuval.height = Math.round(w * 0.78); } }
  function boyutla() { const w = Math.max(240, Math.round(tuval.clientWidth * Math.min(devicePixelRatio || 1, 2))); if (tuval.width !== w) { tuval.width = tuval.height = w; } yenile(); }

  kok.querySelectorAll<HTMLElement>('[data-alet]').forEach((b) => b.addEventListener('click', () => { a = aletBul(b.dataset.alet!); fe = a.gozler[0] ?? fe; aletYaz(a.id); hesaplaGece(); yenile(); }));
  kok.querySelectorAll<HTMLElement>('[data-goz]').forEach((b) => b.addEventListener('click', () => { fe = Number(b.dataset.goz); adresYaz('fe', String(fe)); (feD.value = String(fe)); yenile(); }));
  const feD = $<HTMLInputElement>('[data-fe]'); feD.value = String(fe);
  feD.addEventListener('input', () => { fe = Number(feD.value); adresYaz('fe', String(fe)); yenile(); });
  kok.querySelectorAll<HTMLElement>('[data-barlow]').forEach((b) => b.addEventListener('click', () => { barlow = barlow === 1 ? 2 : 1; yenile(); }));
  $<HTMLSelectElement>('[data-hedef]').addEventListener('change', (e) => { hedef = (e.target as HTMLSelectElement).value; adresYaz('hedef', hedef); yenile(); });
  const seeD = $<HTMLInputElement>('[data-seeing]'); seeD.addEventListener('input', () => { seeing = Number(seeD.value); $('[data-seeing-sayi]').textContent = `${tr(seeing, 2)}″`; yenile(); });
  const bD = $<HTMLInputElement>('[data-bortle]'); bD.value = String(B); bD.addEventListener('input', () => { B = Number(bD.value); adresYaz('bortle', String(B)); yenile(); });
  const ayD = $<HTMLInputElement>('[data-ayrik]'); ayD.addEventListener('input', () => { ayrik = Number(ayD.value); $('[data-ayrik-sayi]').textContent = `${tr(ayrik, 3)}″`; yenile(); });
  const ro = new ResizeObserver(() => boyutla()); ro.observe(tuval);
  ayrilirkenYap(() => ro.disconnect());
  if (a.tur === 'durbun' && !a.sabitM) a = ALETLER[0];
  hesaplaGece(); boyutla();
  $('[data-seeing-sayi]').textContent = `${tr(seeing, 2)}″`; $('[data-ayrik-sayi]').textContent = `${tr(ayrik, 3)}″`;
}
