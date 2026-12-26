// ERATOSTHENES sayfasının ana sahne dışındaki bölümleri (v0.49.0): her biri ayrı bileşen, ortak durum eratosthenes-durum.ts'te.
// Hesap: eratosthenes-geo.ts (testli). Tuval 2B; döngü yalnız "Günü akıt" sırasında, bölüm ekrandayken ve sekme görünürken çalışır.
import { donguKur, type Dongu } from '../sim/dongu';
import { ayrilirkenYap } from '../sayfa';
import { gunesDurumu, egiklik, yuzyil } from './uruk-geo.ts';
import {
  sehir, SEHIRLER, yerelSaat, ogleSaati, ogleZenit, meridyenUzakligi, buyukDaire, eratosthenesSonucu, hataButcesi, duzGuneYuksekligi,
  duzZenit, ucuncuSehir, kureGunesi, duzGunesi, duzGunOzeti, kuyuPenceresi, syeneDonenceFarki, syeneDonencedeYil, kendinOlc, hesaplananGolge,
  GERCEK_MERIDYEN_CEVRESI, type Sehir,
} from './eratosthenes-geo.ts';
import {
  abone, ayarla, durum, turetilen, oturumBaslat, tr, isaret, saatYazi, yazi, yaziHazir, tuvalKur, renkler, yilKutusuBagla, RAD,
} from './eratosthenes-durum.ts';

const q = <T extends Element>(kok: ParentNode, s: string) => kok.querySelector<T>(s)!;

// ═══════════════════════════════════════════════════════════════
// GÜNÜ AKIT: düz mü küre mi
// ═══════════════════════════════════════════════════════════════
export function gunAkitKur(kok: HTMLElement) {
  oturumBaslat();
  const R = renkler(kok);
  const S = { model: 'kure' as 'kure' | 'duz', yakin: false, ucuncu: 'ankara', okuma: 0.3 };
  const sy = sehir('syene');
  const al = sehir('iskenderiye');
  const cAna = q<HTMLCanvasElement>(kok, '[data-ana]');
  const cGok = q<HTMLCanvasElement>(kok, '[data-gok]');
  const gAna = tuvalKur(cAna, 900, 540);
  const gGok = tuvalKur(cGok, 900, 340);

  function kureCiz(gx: CanvasRenderingContext2D) {
    const { cag, sapma } = turetilen();
    const W = 900, H = 540;
    gx.clearRect(0, 0, W, H);
    const cx = 360, cy = 275, Rr = 215;
    const zoom = S.yakin ? 7 : 1;
    const fm = (sy.enlem + al.enlem) / 2;
    const Pm = { x: cx + Rr * Math.cos(fm * RAD), y: cy - Rr * Math.sin(fm * RAD) };
    gx.save();
    if (zoom > 1) {
      gx.translate(W / 2 - 60, H / 2);
      gx.scale(zoom, zoom);
      gx.translate(-Pm.x, -Pm.y);
    }
    const lw = (x: number) => x / zoom;
    gx.fillStyle = 'rgba(120,170,190,.28)';
    gx.strokeStyle = R.cizgi;
    gx.lineWidth = lw(1.6);
    gx.beginPath(); gx.arc(cx, cy, Rr, 0, 2 * Math.PI); gx.fill(); gx.stroke();
    gx.strokeStyle = R.soluk; gx.lineWidth = lw(1); gx.setLineDash([lw(5), lw(4)]);
    gx.beginPath(); gx.moveTo(cx - Rr * 1.1, cy); gx.lineTo(cx + Rr * 1.1, cy); gx.stroke();
    gx.beginPath(); gx.moveTo(cx, cy - Rr * 1.1); gx.lineTo(cx, cy + Rr * 1.1); gx.stroke();
    gx.setLineDash([]);
    const eps = cag.egiklik;
    gx.strokeStyle = R.sicak; gx.setLineDash([lw(2), lw(3)]);
    const ey = cy - Rr * Math.sin(eps * RAD);
    gx.beginPath(); gx.moveTo(cx - Rr * Math.cos(eps * RAD), ey); gx.lineTo(cx + Rr * Math.cos(eps * RAD), ey); gx.stroke();
    gx.setLineDash([]);
    const u = { x: Math.cos(sapma * RAD), y: -Math.sin(sapma * RAD) };
    const n = { x: Math.sin(sapma * RAD), y: Math.cos(sapma * RAD) };
    const rad = (f: number) => ({ x: Math.cos(f * RAD), y: -Math.sin(f * RAD) });
    const P = (f: number, r = Rr) => ({ x: cx + r * Math.cos(f * RAD), y: cy - r * Math.sin(f * RAD) });
    const isin = (t: number) => ({ x: cx + u.x * Math.sqrt(Math.max(0, Rr * Rr - t * t)) + n.x * t, y: cy + u.y * Math.sqrt(Math.max(0, Rr * Rr - t * t)) + n.y * t });
    const uzak = Rr * 1.75;
    gx.strokeStyle = 'rgba(224,170,40,.55)'; gx.lineWidth = lw(1.2);
    for (let i = -5; i <= 5; i++) {
      const t = (i / 5.4) * Rr;
      const b = isin(t);
      gx.beginPath(); gx.moveTo(cx + u.x * uzak + n.x * t, cy + u.y * uzak + n.y * t); gx.lineTo(b.x, b.y); gx.stroke();
    }
    gx.fillStyle = R.sicak;
    gx.beginPath(); gx.arc(cx + u.x * uzak * 1.06, cy + u.y * uzak * 1.06, lw(13), 0, 2 * Math.PI); gx.fill();
    gx.fillStyle = R.metin; gx.font = yazi(lw(12)); gx.fillText('Güneş (çok uzakta)', cx + u.x * uzak * 1.06 - lw(50), cy + u.y * uzak * 1.06 + lw(30));
    const uc = sehir(S.ucuncu);
    const zS = (f: number) => f - sapma;
    const ciz = (s: { enlem: number }, renk: string, etiket: string, ldy: number, sol = false) => {
      const p = P(s.enlem);
      const r = rad(s.enlem);
      const T = { x: -Math.sin(s.enlem * RAD), y: -Math.cos(s.enlem * RAD) };
      const z = zS(s.enlem);
      const t = -Rr * Math.sin(z * RAD);
      gx.strokeStyle = renk; gx.lineWidth = lw(2.2);
      gx.beginPath(); gx.moveTo(cx + u.x * uzak + n.x * t, cy + u.y * uzak + n.y * t); gx.lineTo(p.x, p.y); gx.stroke();
      const L = 34 / zoom;
      const tip = { x: p.x + r.x * L, y: p.y + r.y * L };
      gx.strokeStyle = R.metin; gx.lineWidth = lw(2.4);
      gx.beginPath(); gx.moveTo(p.x, p.y); gx.lineTo(tip.x, tip.y); gx.stroke();
      const sg = Math.sign(z) || 1;
      const sl = L * Math.tan(Math.abs(z) * RAD);
      gx.strokeStyle = 'rgba(30,38,24,.85)'; gx.lineWidth = lw(3.2);
      gx.beginPath(); gx.moveTo(p.x, p.y); gx.lineTo(p.x + T.x * sg * sl, p.y + T.y * sg * sl); gx.stroke();
      gx.fillStyle = renk;
      gx.beginPath(); gx.arc(p.x, p.y, lw(5), 0, 2 * Math.PI); gx.fill();
      gx.font = yazi(lw(13)); gx.fillStyle = R.metin;
      gx.textAlign = sol ? 'right' : 'left'; gx.fillText(etiket, p.x + lw(sol ? -14 : 14), p.y + lw(ldy)); gx.textAlign = 'left';
    };
    ciz(sy, R.vurgu2, 'Syene', 22);
    ciz(al, R.vurgu, 'İskenderiye', -12, true);
    {
      const p = P(uc.enlem);
      gx.fillStyle = R.soluk; gx.beginPath(); gx.arc(p.x, p.y, lw(4), 0, 2 * Math.PI); gx.fill();
      gx.font = yazi(lw(12)); gx.textAlign = 'right'; gx.fillText(uc.ad, p.x - lw(8), p.y - lw(4)); gx.textAlign = 'left';
    }
    gx.restore();
    gx.font = yazi(12); gx.fillStyle = R.soluk;
    gx.fillText('Öğle anının kesiti: iki şehrin meridyen düzlemi. Saat değişince bu kesit değişmez, yalnız gün (Güneş sapması) değişir.', 14, 22);
    gx.fillText(zoom > 1 ? `Şehirlerin yakını, ×${zoom} büyütülmüş (gerçek oranlar)` : 'Dünya kesiti, gerçek oranlarda (iki şehir birbirine 25 piksel yakın)', 14, 40);
    gx.fillText(`Işınlar paralel; Güneş'in sapması ${tr(sapma)}° (dönencenin enlemi ${tr(egiklik(yuzyil(-durum().yil)))}°)`, 14, 58);
  }

  function duzCiz(gx: CanvasRenderingContext2D) {
    const { cag, yaz, sapma } = turetilen();
    const W = 900, H = 540;
    gx.clearRect(0, 0, W, H);
    const olcek = 0.062; // px/km
    const x = (lat: number) => 24 + (lat + 40) * 111.19 * olcek;
    const yZ = 480;
    const z1 = ogleZenit(cag, yaz, al.enlem), z2 = ogleZenit(cag, yaz, sy.enlem);
    const h = duzGuneYuksekligi(z1, z2, meridyenUzakligi(sy.enlem, al.enlem));
    const xs = x(sapma);
    const ys = yZ - h * olcek;
    gx.strokeStyle = R.cizgi; gx.lineWidth = 2;
    gx.beginPath(); gx.moveTo(10, yZ); gx.lineTo(890, yZ); gx.stroke();
    gx.fillStyle = 'rgba(120,170,100,.18)'; gx.fillRect(10, yZ, 880, 50);
    gx.fillStyle = R.sicak; gx.beginPath(); gx.arc(xs, ys, 12, 0, 2 * Math.PI); gx.fill();
    gx.fillStyle = R.metin; gx.font = yazi(12, false, true);
    gx.fillText(`Güneş: yer düzleminin ${Math.round(h).toLocaleString('tr-TR')} km üstünde (iki gölgeden bulundu)`, xs + 20, ys + 4);
    const uc = sehir(S.ucuncu);
    const liste: [Sehir, string, string][] = [[sy, R.vurgu2, 'Syene'], [al, R.vurgu, 'İskenderiye'], [uc, R.soluk, uc.ad]];
    for (const [s, renk, et] of liste) {
      const px = x(s.enlem);
      const dist = Math.abs(s.enlem - sapma) * 111.19;
      gx.strokeStyle = renk; gx.lineWidth = 2;
      gx.beginPath(); gx.moveTo(xs, ys); gx.lineTo(px, yZ); gx.stroke();
      const L = 30;
      gx.strokeStyle = R.metin; gx.lineWidth = 2.4; gx.beginPath(); gx.moveTo(px, yZ); gx.lineTo(px, yZ - L); gx.stroke();
      const sg = s.enlem >= sapma ? 1 : -1;
      gx.lineWidth = 3.2; gx.beginPath(); gx.moveTo(px, yZ); gx.lineTo(px + sg * L * dist / h, yZ); gx.stroke();
      gx.fillStyle = renk; gx.beginPath(); gx.arc(px, yZ, 5, 0, 2 * Math.PI); gx.fill();
      gx.fillStyle = R.metin; gx.font = yazi(13); gx.fillText(et, px - 18, yZ + 24);
      gx.fillStyle = R.soluk; gx.font = yazi(12, true); gx.fillText(`${tr(duzZenit(dist, h))}°`, px - 12, yZ + 40);
    }
    gx.fillStyle = R.soluk; gx.font = yazi(12);
    gx.fillText('Düz Dünya + yakın Güneş: iki gölgeyi aynı verecek kadar yakın bir Güneş seçildi (öğle anı).', 14, 22);
    gx.fillText('Yatay ölçek: 1 piksel ≈ 16 km. Üç şehrin gölge açıları altta.', 14, 40);
  }

  function gokCiz() {
    const { cag, d, yaz, sapma } = turetilen();
    const g = gGok;
    const W = 900, H = 340;
    g.clearRect(0, 0, W, H);
    const z1 = ogleZenit(cag, yaz, al.enlem), z2 = ogleZenit(cag, yaz, sy.enlem);
    const h = duzGuneYuksekligi(z1, z2, meridyenUzakligi(sy.enlem, al.enlem));
    const eot = gunesDurumu(cag, d).zamanDenklemi;
    const yerel = yerelSaat(durum().saat, al.boylam);
    const H0 = 15 * (yerel - 12) + eot;
    const ozet = duzGunOzeti(h, sapma, al.enlem);
    const paneller = [
      { x0: 10, ad: 'Küre: Güneş çok uzakta', nokta: (hh: number) => kureGunesi(cag, d, hh, al.enlem) },
      { x0: 460, ad: `Düz yer + Güneş ${Math.round(h).toLocaleString('tr-TR')} km yukarıda`, nokta: (hh: number) => duzGunesi(h, sapma, al.enlem, 15 * (hh - 12) + eot) },
    ];
    const pw = 430, ph = 250, py = 50;
    const ax = (az: number) => (az / 360) * pw;
    const ay = (alt: number) => py + ph - ((alt + 30) / 120) * ph;
    paneller.forEach((p, i) => {
      g.save(); g.translate(p.x0, 0);
      g.fillStyle = 'rgba(150,190,215,.30)'; g.fillRect(0, py, pw, ay(0) - py);
      g.fillStyle = 'rgba(110,90,60,.30)'; g.fillRect(0, ay(0), pw, py + ph - ay(0));
      g.strokeStyle = R.metin; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, ay(0)); g.lineTo(pw, ay(0)); g.stroke();
      g.fillStyle = R.soluk; g.font = yazi(11, true);
      for (const [az, et] of [[0, 'K'], [90, 'D'], [180, 'G'], [270, 'B'], [360, 'K']] as [number, string][]) g.fillText(et, Math.min(pw - 10, ax(az) + 2), ay(0) + 14);
      g.fillText('ufuk', 4, ay(0) - 4);
      g.strokeStyle = R.sicak; g.globalAlpha = 0.6; g.lineWidth = 2; g.setLineDash([3, 4]);
      let onceki: [number, number] | null = null;
      for (let hh = 0; hh <= 24.001; hh += 0.05) {
        const qn = p.nokta(hh);
        const X = ax(qn.yon), Y = ay(qn.yuk);
        if (onceki && Math.abs(X - onceki[0]) < 60) { g.beginPath(); g.moveTo(onceki[0], onceki[1]); g.lineTo(X, Y); g.stroke(); }
        onceki = [X, Y];
      }
      g.setLineDash([]); g.globalAlpha = 1;
      const qn = i === 0 ? kureGunesi(cag, d, yerel, al.enlem) : duzGunesi(h, sapma, al.enlem, H0);
      const X = ax(qn.yon), Y = ay(qn.yuk);
      g.fillStyle = R.sicak; g.beginPath(); g.arc(X, Y, 5, 0, 2 * Math.PI); g.fill();
      g.fillStyle = R.metin; g.font = yazi(13, false, true); g.fillText(p.ad, 6, py - 24);
      g.font = yazi(12, true); g.fillStyle = R.soluk;
      g.fillText(`yükseklik ${isaret(qn.yuk)}° · görünen çap ${tr(qn.cap, 2)}°`, 6, py - 8);
      const dr = (qn.cap / 2) * 40;
      g.strokeStyle = R.metin; g.fillStyle = 'rgba(255,200,60,.85)'; g.lineWidth = 1;
      g.beginPath(); g.arc(pw - 34, py + 34, Math.max(0.5, dr), 0, 2 * Math.PI); g.fill(); g.stroke();
      g.fillStyle = R.soluk; g.font = yazi(10, true); g.fillText('çap ×40', pw - 56, py + 70);
      g.restore();
    });
    g.fillStyle = R.metin; g.font = yazi(12);
    const kureMin = (() => { let m = 90; for (let s = 0; s <= 24; s += 0.1) m = Math.min(m, kureGunesi(cag, d, s, al.enlem).yuk); return m; })();
    g.fillText(`Bir günde Güneş'in en alçak yüksekliği: küre ${isaret(kureMin)}° (batıyor) · düz model ${isaret(ozet.minYuk)}° (hiç batmıyor).`, 10, 316);
    g.fillText(`Görünen çap: küre sabit, düz model ${tr(ozet.minCap, 2)}°–${tr(ozet.maxCap, 2)}° (${tr(ozet.oran, 1)} kat).`, 10, 334);
  }

  function yazilar() {
    const { cag, yaz } = turetilen();
    q(kok, '[data-saat-yazi]').textContent = `${saatYazi(durum().saat)} (İskenderiye'de ${saatYazi(((yerelSaat(durum().saat, al.boylam) % 24) + 24) % 24)})`;
    const uc = ucuncuSehir(cag, yaz, S.ucuncu, S.okuma);
    q(kok, '[data-uc-metin]').innerHTML = `<b>${uc.sehir.ad}</b> · yaz gündönümü öğlesi: küre ${tr(uc.kure, 2)}°, düz model ${tr(uc.duz, 2)}° → fark <b>${tr(uc.fark, 2)}°</b>. Güneş çapı 0,53° ve okuma payın ${tr(S.okuma, 2)}°: ${uc.ayirtEdilemez ? '<b>ikisini gölgeyle ayıramazsın.</b>' : '<b>burada ikisi gölgeyle ayrışıyor.</b>'}`;
  }
  const hepsi = () => { yazilar(); (S.model === 'kure' ? kureCiz : duzCiz)(gAna); gokCiz(); };

  const saatKay = q<HTMLInputElement>(kok, '[data-saat]');
  saatKay.value = String(durum().saat);
  saatKay.addEventListener('input', () => ayarla({ saat: +saatKay.value }));
  kok.querySelectorAll<HTMLInputElement>('[name="er-model"]').forEach((r) => r.addEventListener('change', () => { if (r.checked) { S.model = r.value as 'kure' | 'duz'; hepsi(); } }));
  q<HTMLInputElement>(kok, '[data-yakin]').addEventListener('change', (e) => { S.yakin = (e.target as HTMLInputElement).checked; hepsi(); });
  const secUc = q<HTMLSelectElement>(kok, '[data-uc]');
  secUc.innerHTML = `<optgroup label="Eratosthenes'in dünyasından">${SEHIRLER.filter((c) => c.yakin && c.id !== 'syene' && c.id !== 'iskenderiye').map((c) => `<option value="${c.id}"${c.id === S.ucuncu ? ' selected' : ''}>${c.ad}</option>`).join('')}</optgroup><optgroup label="Uzak (ancak modern bilgiyle)">${SEHIRLER.filter((c) => !c.yakin).map((c) => `<option value="${c.id}">${c.ad}</option>`).join('')}</optgroup>`;
  secUc.addEventListener('change', () => { S.ucuncu = secUc.value; hepsi(); });
  const okuma = q<HTMLInputElement>(kok, '[data-okuma]');
  okuma.addEventListener('input', () => { S.okuma = +okuma.value; q(kok, '[data-okuma-yazi]').textContent = `${tr(S.okuma, 2)}°`; hepsi(); });

  // Günü akıt
  const dugme = q<HTMLButtonElement>(kok, '[data-akit]');
  const dongu: Dongu = donguKur({
    eleman: kok,
    otomatik: false,
    adim: (dt) => {
      let s = durum().saat + dt * 3; // saniyede 3 saat
      if (s >= 24) { s = 24; dongu.durdur(); }
      saatKay.value = String(s);
      ayarla({ saat: s });
    },
    degisince: (oynuyor) => { dugme.textContent = oynuyor ? 'Durdur' : 'Günü akıt'; dugme.setAttribute('aria-pressed', String(oynuyor)); },
  });
  dugme.addEventListener('click', () => { if (!dongu.oynuyor && durum().saat >= 23.9) ayarla({ saat: 0 }); dongu.degistir(); });
  ayrilirkenYap(() => dongu.durdur());

  abone((p) => { if (p.saat !== undefined) saatKay.value = String(p.saat); hepsi(); });
  yaziHazir(hepsi);
  hepsi();
}

// ═══════════════════════════════════════════════════════════════
// HATA BÜTÇESİ
// ═══════════════════════════════════════════════════════════════
export function hataKur(kok: HTMLElement) {
  oturumBaslat();
  yilKutusuBagla(kok);
  const ciz = () => {
    const { cag, yaz } = turetilen();
    const k = hataButcesi(cag, yaz);
    q(kok, '[data-butce]').innerHTML = k.map((x) => {
      const gen = Math.min(100, (Math.abs(x.yuzde) / 20) * 100);
      return `<div class="er-b"><div class="er-b-ad">${x.ad}</div><div class="er-b-cubuk"><span class="${x.yuzde < 0 ? 'eksi' : 'arti'} ${x.ikiYonlu ? 'iki' : ''}" style="width:${gen}%"></span></div><div class="er-b-sayi">${x.ikiYonlu ? '±' : isaret(x.yuzde)}${x.ikiYonlu ? tr(Math.abs(x.yuzde)) : ''} %</div><div class="er-b-not">${x.aciklama}</div></div>`;
    }).join('');
    const t = eratosthenesSonucu();
    q(kok, '[data-sonuc]').innerHTML = `<div><b>${Math.round(t.km157).toLocaleString('tr-TR')} km</b><span>157,5 m'lik stadyonla (${isaret(t.hata157)} %)</span></div><div><b>${Math.round(t.km185).toLocaleString('tr-TR')} km</b><span>185 m'lik stadyonla (${isaret(t.hata185)} %)</span></div><div><b>${Math.round(GERCEK_MERIDYEN_CEVRESI).toLocaleString('tr-TR')} km</b><span>gerçek meridyen çevresi</span></div>`;
    q(kok, '[data-yil-yazi]').textContent = `MÖ ${durum().yil}`;
  };
  abone((p) => { if (p.yil !== undefined) ciz(); });
  ciz();
}

// ═══════════════════════════════════════════════════════════════
// KUYU PENCERESİ + dönence grafiği
// ═══════════════════════════════════════════════════════════════
export function kuyuPenceresiKur(kok: HTMLElement) {
  oturumBaslat();
  yilKutusuBagla(kok);
  const R = renkler(kok);
  const sy = sehir('syene');
  const cDon = q<HTMLCanvasElement>(kok, '[data-donence]');
  const W = 560, H = 260;
  const g = tuvalKur(cDon, W, H);
  const kw = q<HTMLInputElement>(kok, '[data-kuyu-w]');
  const kd = q<HTMLInputElement>(kok, '[data-kuyu-d]');
  kw.value = String(durum().kuyuW);
  kd.value = String(durum().kuyuD);

  function donenceCiz() {
    g.clearRect(0, 0, W, H);
    const y0 = 5000, y1 = 1;
    const sol = 62, sag = 20, ust = 30, alt = 44;
    const X = (yil: number) => sol + ((y0 - yil) / (y0 - y1)) * (W - sol - sag);
    const fmin = -0.6, fmax = 0.9;
    const Y = (f: number) => ust + ((fmax - f) / (fmax - fmin)) * (H - ust - alt);
    // ızgara ve eksen çizgileri
    g.lineWidth = 1;
    for (const f of [-0.5, 0, 0.5]) {
      g.strokeStyle = f === 0 ? R.soluk : 'rgba(120,130,110,.25)';
      g.beginPath(); g.moveTo(sol, Y(f)); g.lineTo(W - sag, Y(f)); g.stroke();
      g.fillStyle = R.soluk; g.font = yazi(11, true); g.textAlign = 'right';
      g.fillText(`${f > 0 ? '+' : f < 0 ? '−' : ''}${tr(Math.abs(f))}°`, sol - 6, Y(f) + 4);
    }
    g.textAlign = 'center';
    for (const yil of [5000, 4000, 3000, 2000, 1000, 1]) {
      g.strokeStyle = 'rgba(120,130,110,.35)';
      g.beginPath(); g.moveTo(X(yil), H - alt); g.lineTo(X(yil), H - alt + 4); g.stroke();
      g.fillStyle = R.soluk; g.font = yazi(11, true);
      g.fillText(`MÖ ${yil}`, Math.min(W - sag - 16, Math.max(sol + 14, X(yil))), H - alt + 18);
    }
    g.textAlign = 'left';
    // eğri
    g.strokeStyle = R.vurgu; g.lineWidth = 2; g.beginPath();
    for (let yil = y0; yil >= y1; yil -= 10) {
      const f = syeneDonenceFarki(-yil);
      if (yil === y0) g.moveTo(X(yil), Y(f)); else g.lineTo(X(yil), Y(f));
    }
    g.stroke();
    g.fillStyle = R.metin; g.font = yazi(12, false, true);
    g.fillText("Syene'nin enlemi − dönencenin enlemi (derece)", sol, 16);
    // Syene tam dönencede olduğu yıl: dikey çizgi ve etiket
    const ydon = syeneDonencedeYil(-5000, -240);
    if (ydon !== null) {
      const yy = -ydon;
      g.strokeStyle = R.sicak; g.lineWidth = 1.6; g.setLineDash([4, 3]);
      g.beginPath(); g.moveTo(X(yy), ust); g.lineTo(X(yy), H - alt); g.stroke(); g.setLineDash([]);
      g.fillStyle = R.sicak; g.font = yazi(11, true);
      g.fillText(`MÖ ${Math.round(yy / 10) * 10}: Syene tam dönencede`, X(yy) + 6, ust + 14);
    }
    // seçili yıl
    const f = syeneDonenceFarki(-durum().yil);
    g.fillStyle = R.metin; g.beginPath(); g.arc(X(durum().yil), Y(f), 5, 0, 2 * Math.PI); g.fill();
    g.font = yazi(11, true); g.fillStyle = R.metin;
    const etiketYazi = `MÖ ${durum().yil}: ${isaret(f, 2)}°`;
    const etW = g.measureText(etiketYazi).width;
    const etX = X(durum().yil) + 8 + etW > W - 4 ? X(durum().yil) - 8 - etW : X(durum().yil) + 8;
    g.fillText(etiketYazi, etX, Y(f) - 8);
  }

  function yazilar() {
    const { cag } = turetilen();
    const { kuyuW, kuyuD, yil } = durum();
    q(kok, '[data-kuyu-w-yazi]').textContent = `${tr(kuyuW)} m`;
    q(kok, '[data-kuyu-d-yazi]').textContent = `${tr(kuyuD, 0)} m`;
    q(kok, '[data-yil-yazi]').textContent = `MÖ ${yil}`;
    const kp = kuyuPenceresi(cag, sy.enlem, kuyuW, kuyuD);
    q(kok, '[data-kuyu-sonuc]').innerHTML = kp.aralik
      ? `Dibin ortası, öğle anında yılda yaklaşık <b>${tr(kp.gun, 0)} gün</b> aydınlanıyor (gündönümünden ${isaret(kp.aralik[0], 0)} ile ${isaret(kp.aralik[1], 0)} gün arası). Eşik: Güneş'in zenit uzaklığı ${tr(kp.esik, 2)}° (arctan(genişlik/2 ÷ derinlik) + disk yarıçapı).`
      : `Bu kuyuda dibin ortası hiç aydınlanmıyor: eşik ${tr(kp.esik, 2)}°, Güneş'in en yüksek konumu bile bunu aşıyor.`;
    const ydon = syeneDonencedeYil(-5000, -240);
    const fark = syeneDonenceFarki(-yil);
    q(kok, '[data-donence-metin]').innerHTML = `MÖ ${yil}'de Syene dönencenin <b>${isaret(fark, 2)}°</b> ${fark >= 0 ? 'kuzeyinde' : 'güneyinde'}. ${ydon !== null ? `Eğiklik Syene'nin enlemine eşitken (modelime göre MÖ yaklaşık ${Math.round(-ydon / 10) * 10}) Güneş yılda bir gün tam tepedeydi.` : ''}`;
  }
  const hepsi = () => { yazilar(); donenceCiz(); };
  kw.addEventListener('input', () => ayarla({ kuyuW: +kw.value }));
  kd.addEventListener('input', () => ayarla({ kuyuD: +kd.value }));
  abone((p) => {
    if (p.kuyuW !== undefined && document.activeElement !== kw) kw.value = String(p.kuyuW);
    if (p.kuyuD !== undefined && document.activeElement !== kd) kd.value = String(p.kuyuD);
    if (p.yil !== undefined || p.kuyuW !== undefined || p.kuyuD !== undefined) hepsi();
  });
  yaziHazir(hepsi);
  hepsi();
}

// ═══════════════════════════════════════════════════════════════
// KENDİN ÖLÇ
// ═══════════════════════════════════════════════════════════════
export function kendinOlcKur(kok: HTMLElement) {
  oturumBaslat();
  const ol = {
    a: q<HTMLSelectElement>(kok, '[data-ol-a]'),
    b: q<HTMLSelectElement>(kok, '[data-ol-b]'),
    ca: q<HTMLInputElement>(kok, '[data-ol-ca]'),
    ga: q<HTMLInputElement>(kok, '[data-ol-ga]'),
    cb: q<HTMLInputElement>(kok, '[data-ol-cb]'),
    gb: q<HTMLInputElement>(kok, '[data-ol-gb]'),
    u: q<HTMLInputElement>(kok, '[data-ol-u]'),
    etiket: q<HTMLElement>(kok, '[data-ol-etiket]'),
    sonuc: q<HTMLElement>(kok, '[data-ol-sonuc]'),
  };
  let hesaplanmis = false; // kutular boş başlar; "Modelden doldur" ile dolarsa true olur
  const num = (e: HTMLInputElement) => parseFloat(e.value.replace(',', '.'));
  const sec = (s: HTMLSelectElement, secili: string) => { s.innerHTML = SEHIRLER.map((c) => `<option value="${c.id}"${c.id === secili ? ' selected' : ''}>${c.ad}</option>`).join(''); };
  sec(ol.a, 'ankara'); sec(ol.b, 'syene');

  function uzaklikDoldur() {
    ol.u.value = String(Math.round(buyukDaire(sehir(ol.a.value), sehir(ol.b.value))));
    hesapla();
  }
  function modeldenDoldur() {
    const { cag, d } = turetilen();
    const A = sehir(ol.a.value), B = sehir(ol.b.value);
    const ga = hesaplananGolge(cag, d, A.enlem, 100), gb = hesaplananGolge(cag, d, B.enlem, 100);
    ol.ca.value = '100'; ol.cb.value = '100';
    ol.ga.value = ga === null ? '' : (Math.round(ga * 10) / 10).toString();
    ol.gb.value = gb === null ? '' : (Math.round(gb * 10) / 10).toString();
    ol.u.value = String(Math.round(buyukDaire(A, B)));
    hesaplanmis = true;
    hesapla();
  }
  function hesapla() {
    const bos = [ol.ca, ol.ga, ol.cb, ol.gb, ol.u].every((e) => e.value.trim() === '');
    if (bos) {
      ol.etiket.textContent = 'Kutular boş: kendi ölçümünü gir ya da "Modelden doldur"a bas.';
      ol.etiket.dataset.tur = 'bos';
      ol.sonuc.innerHTML = '';
      return;
    }
    ol.etiket.textContent = hesaplanmis ? 'Bu değerler ölçülmedi, modelden hesaplandı (seçili yıl ve gün için, yerel öğle).' : 'Bu değerler senin girdiğin ölçümler.';
    ol.etiket.dataset.tur = hesaplanmis ? 'hesap' : 'olcum';
    const g = { cubuk1: num(ol.ca), golge1: num(ol.ga), cubuk2: num(ol.cb), golge2: num(ol.gb), uzaklik: num(ol.u) };
    const s = kendinOlc(g);
    if (!s) { ol.sonuc.innerHTML = 'Sonuç için çubuk boylarını, iki gölgeyi ve uzaklığı gir: iki şehrin açıları en az 0,05° farklı olmalı.'; return; }
    const payi = 0.5; // cm
    const s1 = kendinOlc({ ...g, golge1: g.golge1 + payi, golge2: g.golge2 - payi });
    const s2 = kendinOlc({ ...g, golge1: g.golge1 - payi, golge2: g.golge2 + payi });
    const aralik = s1 && s2 ? Math.abs(s1.cevre - s2.cevre) / 2 : NaN;
    ol.sonuc.innerHTML = `Açılar ${tr(s.aci1, 2)}° ve ${tr(s.aci2, 2)}° → fark <b>${tr(s.fark, 2)}°</b>. Çevre = 360° / ${tr(s.fark, 2)}° × ${Math.round(g.uzaklik).toLocaleString('tr-TR')} km = <b>${Math.round(s.cevre).toLocaleString('tr-TR')} km</b> (gerçek meridyen çevresine göre ${isaret(s.hata)} %).${Number.isFinite(aralik) ? ` Gölgede her biri ±0,5 cm okuma payı çevreyi yaklaşık ±${Math.round(aralik).toLocaleString('tr-TR')} km oynatır.` : ''} Uzaklık büyük daire olarak alındı; şehirler aynı meridyende değilse bu, çevreyi şişirir.`;
  }
  for (const e of [ol.ca, ol.ga, ol.cb, ol.gb]) e.addEventListener('input', () => { hesaplanmis = false; hesapla(); });
  ol.u.addEventListener('input', hesapla);
  for (const e of [ol.a, ol.b]) e.addEventListener('change', () => { if (ol.u.value.trim() !== '') uzaklikDoldur(); });
  q(kok, '[data-ol-doldur]').addEventListener('click', modeldenDoldur);
  q(kok, '[data-ol-uzaklik]').addEventListener('click', uzaklikDoldur);
  q(kok, '[data-ol-temizle]').addEventListener('click', () => { for (const e of [ol.ca, ol.ga, ol.cb, ol.gb, ol.u]) e.value = ''; hesaplanmis = false; hesapla(); });
  abone((p) => { if (hesaplanmis && (p.yil !== undefined || p.gun !== undefined)) modeldenDoldur(); });
  void ogleSaati;
  hesapla();
}
