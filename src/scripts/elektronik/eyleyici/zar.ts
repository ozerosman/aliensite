// BUZZER VE HOPARLÖR SAHNELERİ (v0.55.0). İkisinde de görev: zarı elinle ileri geri sür, dalgayı çiz; sonra parça sürsün.
// Buzzer  : Murata PKM13EPYH4000-A0 (piezo, 4 kHz, 5,5 nF, 70 dB @ 10 cm, 1,5 V). Hoparlör: Dayton Audio CE32A-8 (Re 7,01 Ω, Fs 273,9 Hz, BL 2,2 T·m, Xmax 0,7 mm).
// Ses fiziğin kendisinden geliyorsa kullanılır: "Sesi aç" düğmesi, varsayılan kapalı; sayfadan çıkınca durur.
import { dugme, fmt, kaydirici, type Katman, type Ortak, type Sahne, type SahneFabrikasi, type Faz } from './cerceve';
import { izCiz, yaziYaz, yuvarlak, tohum } from './ortak-ciz';
import { telKatmanlari, lorentzKafes } from './ortak-katman';
import { BUZZER, buzzerGenlik, buzzerSPL, buzzerGuc, HOPARLOR, hoparlorYanit, hoparlorGuc, hoparlorDC, sinirla, TAU, voltYaz, akimYaz, wattYaz } from '../eyleyici-fizik.ts';

// ---------- ortak: elle sürme ----------
const PEN = 4; // elin izini gösterdiğimiz pencere (s)
interface Iz { t: number[]; y: number[] }
function elOlcer(tuval: HTMLCanvasElement) {
  let basili = false, y = 0; // y: −1..1 (yukarı +)
  tuval.style.touchAction = 'none';
  const al = (e: PointerEvent) => { const r = tuval.getBoundingClientRect(); y = sinirla(-((e.clientY - r.top) / r.height - 0.5) * 2 * 1.4, -1, 1); };
  tuval.addEventListener('pointerdown', (e) => { basili = true; tuval.setPointerCapture(e.pointerId); al(e); });
  tuval.addEventListener('pointermove', (e) => { if (basili) al(e); });
  const birak = () => { basili = false; };
  tuval.addEventListener('pointerup', birak); tuval.addEventListener('pointercancel', birak);
  return { get y() { return y; }, get basili() { return basili; }, sifirla: () => { y = 0; } };
}

// ---------- ses ----------
function sesKur() {
  let ac: AudioContext | null = null, osc: OscillatorNode | null = null, g: GainNode | null = null;
  return {
    ac(f: number, genlik: number) {
      if (!ac) ac = new AudioContext();
      if (!osc) { osc = ac.createOscillator(); g = ac.createGain(); g.gain.value = 0; osc.connect(g).connect(ac.destination); osc.start(); }
      osc.frequency.value = f; g!.gain.value = sinirla(genlik, 0, 0.2);
    },
    guncelle(f: number, genlik: number) { if (osc && g) { osc.frequency.value = f; g.gain.value = sinirla(genlik, 0, 0.2); } },
    kapat() { try { osc?.stop(); } catch { /* */ } osc = null; g = null; void ac?.close(); ac = null; },
    get acik() { return !!osc; },
  };
}

// ================================================================ BUZZER
export const buzzerSahnesi: SahneFabrikasi = ({ kok, kontrol, yenile }) => {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-es-tuval]')!;
  const el = elOlcer(tuval);
  const ses = sesKur();
  let faz: Faz = 'gorev';
  let f: number = BUZZER.f0, V = 5;
  let iz: Iz = { t: [], y: [] };
  let t0 = 0, simdi = 0;
  let sesAcik = false;
  const ayrilma = () => ses.kapat();
  function kontrolKur(fz: Faz) {
    kontrol.replaceChildren();
    ses.kapat(); sesAcik = false;
    if (fz === 'gorev') {
      const e = document.createElement('div'); e.className = 'es-etiket'; e.textContent = 'Tuvalde fareyi basılı tutup yukarı aşağı sür; zarı sen oynatıyorsun.'; kontrol.append(e);
      dugme(kontrol, 'İzi temizle', () => { iz = { t: [], y: [] }; t0 = simdi; yenile(); });
    } else {
      kaydirici(kontrol, 'Sürücü frekansı f', 500, 8000, 50, f, (v) => `${fmt(v, 0)} Hz`, (v) => { f = v; sesGuncelle(); yenile(); });
      kaydirici(kontrol, 'Gerilim (tepe) V', 1, 25, 0.5, V, (v) => `${fmt(v, 1)} V`, (v) => { V = v; sesGuncelle(); yenile(); });
      dugme(kontrol, 'Rezonansa getir (4 kHz)', () => { f = BUZZER.f0; kontrolKur(fz); yenile(); });
      const b = dugme(kontrol, 'Sesi aç (varsayılan kapalı)', () => { sesAcik = !sesAcik; b.setAttribute('aria-pressed', String(sesAcik)); if (sesAcik) ses.ac(f, genlik()); else ses.kapat(); });
    }
  }
  const genlik = () => 0.02 * (V / 5) * buzzerGenlik(f);
  const sesGuncelle = () => { if (sesAcik) ses.guncelle(f, genlik()); };
  const frek = () => { // elin frekansı: son pencere içindeki sıfır geçişlerinden
    const a = iz.y, tt = iz.t; let geciş = 0; for (let i = 1; i < a.length; i++) if (a[i - 1] < 0 !== a[i] < 0 && Math.abs(a[i] - a[i - 1]) < 1) geciş++;
    const sure = tt.length ? tt[tt.length - 1] - tt[0] : 0;
    return sure > 0.5 ? geciş / 2 / sure : 0;
  };
  const sahne: Sahne = {
    kontrolKutusu: kontrol,
    fazDegisti(fz) { faz = fz; kontrolKur(fz); },
    adim(dt) {
      simdi += dt;
      if (faz === 'gorev') {
        iz.t.push(simdi); iz.y.push(el.y);
        while (iz.t.length && simdi - iz.t[0] > PEN) { iz.t.shift(); iz.y.shift(); }
      }
    },
    ciz(c, o, fz) {
      const R = o.R;
      const cx = o.w * 0.22, cy = o.h * 0.5;
      // zar: yan görünüm; konum 'y' (görev) ya da sürücü
      const y = fz === 'gorev' ? el.y : Math.sin(simdi * 6) * Math.min(1, buzzerGenlik(f) * 0.9 * (V / 25) * 8);
      const rr = Math.min(o.w * 0.18, 130);
      c.strokeStyle = o.soluk; c.lineWidth = 3; c.beginPath(); c.moveTo(cx - rr * 1.2, cy + 50); c.lineTo(cx - rr * 1.2, cy - 10); c.moveTo(cx + rr * 1.2, cy + 50); c.lineTo(cx + rr * 1.2, cy - 10); c.stroke();
      c.strokeStyle = o.metin; c.lineWidth = 5; c.beginPath();
      for (let i = 0; i <= 40; i++) { const x = (i / 40 - 0.5) * 2 * rr * 1.2; const u = (i / 40 - 0.5) * 2; const dy = -y * 60 * (1 - u * u) ** 2; if (i === 0) c.moveTo(cx + x, cy + dy); else c.lineTo(cx + x, cy + dy); }
      c.stroke();
      c.fillStyle = R.sonuc; c.globalAlpha = 0.8;
      c.beginPath(); for (let i = 0; i <= 30; i++) { const u = (i / 30 - 0.5) * 2 * 0.62; const x = u * rr * 1.2; const dy = -y * 60 * (1 - u * u) ** 2; if (i === 0) c.moveTo(cx + x, cy + dy - 8); else c.lineTo(cx + x, cy + dy - 8); } c.lineTo(cx + 0.62 * rr * 1.2, cy - y * 60 * (1 - 0.62 ** 2) ** 2 + 0); c.lineWidth = 2; c.strokeStyle = R.sonuc; c.stroke(); c.globalAlpha = 1;
      yaziYaz(c, o, 'zar (pirinç plaka + seramik)', cx, cy + 74, o.soluk, 'center', 12);
      if (fz === 'gorev') {
        izCiz(c, o, [o.w * 0.45, 10, o.w * 0.55 - 6, o.h - 20], [{ ad: 'zarın konumu', renk: R.x, x: iz.t.map((v) => v - (simdi - PEN)), y: iz.y.map((v) => v) }], PEN, 1.2, { x: 's (gerçek zaman)', y: 'konum (göreli)', xBirim: 1, yAdim: 4 }, undefined, -1.2);
        if (!el.basili && !iz.t.some((v, i) => Math.abs(iz.y[i]) > 0.05)) yaziYaz(c, o, 'Fareyi tuvalde basılı tutup yukarı aşağı sür.', o.w * 0.72, o.h * 0.5, o.soluk, 'center', 13);
      } else {
        // rezonans eğrisi + şimdiki nokta
        const fs: number[] = [], gs: number[] = [];
        for (let k = 0; k <= 300; k++) { const ff = 500 + (7500 * k) / 300; fs.push(ff); gs.push(buzzerGenlik(ff)); }
        izCiz(c, o, [o.w * 0.45, 10, o.w * 0.55 - 6, o.h * 0.5 - 10], [{ ad: 'diyafram genliği (göreli)', renk: R.y, x: fs, y: gs }], 8000, 1.1, { x: 'kHz', y: 'genlik (rezonansta 1)', xBirim: 0.001, yAdim: 2 }, f, 0, 500);
        // dalga: gerçek zaman ekseni, 0,75 ms
        const dalga = (ff: number, n = 400) => { const tt: number[] = [], yy: number[] = []; for (let k = 0; k < n; k++) { const t = (k / n) * 1.5e-3; tt.push(t); yy.push(V * Math.sin(TAU * ff * t)); } return { tt, yy }; };
        const w = dalga(f);
        izCiz(c, o, [o.w * 0.45, o.h * 0.5 + 10, o.w * 0.55 - 6, o.h * 0.5 - 20], [{ ad: 'sürücü gerilimi', renk: R.z, x: w.tt, y: w.yy }, { ad: 'zarın konumu (göreli, V ile)', renk: R.sonuc, x: w.tt, y: w.tt.map((t) => V * Math.min(1, buzzerGenlik(f)) * Math.sin(TAU * f * t - 1.2)) }], 1.5e-3, V * 1.1, { x: 'ms', y: 'V', xBirim: 1000, yAdim: 2 }, undefined, -V * 1.1);
      }
    },
    katmanlar: buzzerKatmanlari(() => ({ f: faz === 'gorev' ? 2 : f, V: faz === 'gorev' ? 5 : V, t: simdi })),
    hud(fz) {
      if (fz === 'gorev') { const fe = frek(); return { f: `${fmt(fe, 1)} Hz`, spl: '—', guc: '—', durum: fe > 0 ? `4 kHz'ten ${fmt(BUZZER.f0 / Math.max(fe, 0.01), 0)} kat yavaş` : 'zarı sür' }; }
      return { f: `${fmt(f, 0)} Hz`, spl: `${fmt(buzzerSPL(f, V), 0)} dB (10 cm)`, guc: wattYaz(buzzerGuc(V, f)), durum: V > BUZZER.Vmax - 0.1 ? 'gerilim sınırında' : 'sürülüyor' };
    },
    not(fz) {
      if (fz === 'gorev') { const fe = frek(); return fe > 0 ? `Zarı saniyede ${fmt(fe, 1)} kez oynatıyorsun. Kulağın 20 Hz'in altını ses olarak duymaz; bir buzzer zarı saniyede 4000 kez oynatıyor.` : 'Zarı elinle ileri geri sür; ne kadar hızlı sürebildiğine bak.'; }
      if (fz === 'devral') return `${Math.abs(f - BUZZER.f0) < 300 ? 'Rezonanstasın: zar 4 kHz\'te en çok oynuyor.' : `${fmt(f / 1000, 2)} kHz rezonansın (4 kHz) dışında: aynı gerilimle zar çok daha az oynuyor.`} Dalga gerçek zaman ekseninde: bir periyot ${fmt(1000 / f, 2)} ms.`;
      return 'Yaklaştıkça diski, pirinç plaka ile seramiği, seramiğin içindeki taneleri ve en sonunda kristal hücrenin içinde titanyum iyonunun alanla kaydığını görüyorsun.';
    },
    temizle: ayrilma,
  };
  return sahne;
};

function buzzerKatmanlari(an: () => { f: number; V: number; t: number }): Katman[] {
  const faz = (t: number) => Math.sin(t * 2.2); // yavaşlatılmış sürücü işareti (−1..1)
  const kart: Katman = { ad: 'kart', fov: 0.08, ciz(c, u, t, o) { const p = u / 0.08; c.fillStyle = '#0c1a16'; yuvarlak(c, -0.037 * p, -0.024 * p, 0.074 * p, 0.048 * p, 4); c.fill(); c.strokeStyle = o.cizgi; c.stroke(); c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(0, 0, 0.0065 * p, 0, 7); c.fill(); c.strokeStyle = o.metin; c.lineWidth = 1.5; c.stroke(); yaziYaz(c, o, 'buzzer', 0, 0, o.metin, 'center', 12); yaziYaz(c, o, 'baskı devre kartı (örnek yerleşim)', 0, -0.0275 * p, o.soluk, 'center', 11); } };
  const kabuk: Katman = { ad: 'kabuk', fov: 0.03, ciz(c, u, t, o) { const p = u / 0.03; c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(0, 0, 0.0065 * p, 0, 7); c.fill(); c.strokeStyle = o.metin; c.lineWidth = 2; c.stroke(); c.fillStyle = '#0c1a16'; c.beginPath(); c.arc(0, 0, 0.0014 * p, 0, 7); c.fill(); yaziYaz(c, o, 'ses çıkış deliği', 0, 0.0035 * p, o.soluk, 'center', 11); yaziYaz(c, o, 'Murata PKM13EPYH4000-A0 · ø 12,6 mm', 0, 0.0095 * p, o.soluk, 'center', 11); } };
  const ic: Katman = {
    ad: 'iç yapı', fov: 0.016,
    ciz(c, u, t, o) {
      const p = u / 0.016, R = o.R, a = an(), y = faz(t) * Math.min(1, buzzerGenlik(a.f) * (a.V / 25) * 8) * 0.0007 * p * 12;
      c.strokeStyle = o.metin; c.lineWidth = 3; c.strokeRect(-0.0066 * p, -0.0028 * p, 0.0132 * p, 0.0056 * p);
      c.strokeStyle = '#d79a3c'; c.lineWidth = 0.0004 * p + 2; c.beginPath(); for (let i = 0; i <= 40; i++) { const u2 = (i / 40 - 0.5) * 2; const x = u2 * 0.0062 * p; const yy = -y * (1 - u2 * u2) ** 2; if (i === 0) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke();
      c.strokeStyle = '#d8d8d8'; c.lineWidth = 0.0003 * p + 3; c.beginPath(); for (let i = 0; i <= 30; i++) { const u2 = (i / 30 - 0.5) * 2 * 0.62; const x = u2 * 0.0062 * p; const yy = -y * (1 - u2 * u2) ** 2 - 4; if (i === 0) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke();
      yaziYaz(c, o, 'pirinç plaka', -0.0058 * p, 0.0013 * p, '#d79a3c', 'left', 11); yaziYaz(c, o, 'piezo seramik (gümüş yüzeyli)', 0, -0.0033 * p, '#d8d8d8', 'center', 11);
      yaziYaz(c, o, 'bükülme çok abartılı; gerçekte ≈ µm', 0, 0.0036 * p, R.sonuc, 'center', 11);
    },
  };
  const seramik: Katman = {
    ad: 'seramik kesiti', fov: 6e-4,
    ciz(c, u, t, o) {
      const R = o.R, a = an(), s = faz(t) * Math.min(1, a.V / 25 * 1.2 + 0.2);
      const H = u * 0.22, y0 = -H / 2;
      c.fillStyle = '#cfd3da'; c.fillRect(-u / 2, y0 - 8, u, 8); c.fillStyle = '#cfd3da'; c.fillRect(-u / 2, y0 + H, u, 8);
      c.fillStyle = '#5a4f66'; c.fillRect(-u / 2, y0, u, H);
      const rnd = tohum(9); c.strokeStyle = 'rgba(255,255,255,0.15)'; for (let k = 0; k < 60; k++) { c.beginPath(); c.arc((rnd() - 0.5) * u, y0 + rnd() * H, 6 + rnd() * 8, 0, 7); c.stroke(); }
      c.fillStyle = s >= 0 ? R.x : R.z; c.fillRect(-u / 2, y0 - 10, u, 3); c.fillStyle = s >= 0 ? R.z : R.x; c.fillRect(-u / 2, y0 + H + 7, u, 3);
      c.strokeStyle = R.rotasyonel; c.lineWidth = 2;
      for (let k = -3; k <= 3; k++) { const x = k * u * 0.12; const d = Math.sign(s) * Math.min(1, Math.abs(s)) * H * 0.35; c.beginPath(); c.moveTo(x, -d); c.lineTo(x, d); if (Math.abs(d) > 4) { c.lineTo(x - 5, d - Math.sign(d) * 8); c.moveTo(x, d); c.lineTo(x + 5, d - Math.sign(d) * 8); } c.stroke(); }
      yaziYaz(c, o, 'yüzey elektrodu', -u * 0.3, y0 - 24, o.soluk, 'center', 11); yaziYaz(c, o, 'seramik ≈ 100 µm', 0, y0 + H + 36, '#fff', 'center', 11); yaziYaz(c, o, 'oklar: elektrik alan', u * 0.32, y0 - 24, R.rotasyonel, 'center', 11);
    },
  };
  const domain: Katman = {
    ad: 'taneler', fov: 2.5e-5,
    ciz(c, u, t, o) {
      const R = o.R, a = an(), s = faz(t) * Math.min(1, a.V / 25 * 1.2 + 0.2);
      const rnd = tohum(14);
      for (let k = 0; k < 14; k++) {
        const cx = (rnd() - 0.5) * u, cy = (rnd() - 0.5) * u, r = u * (0.12 + rnd() * 0.1);
        c.fillStyle = `hsl(${260 + rnd() * 30}, 18%, ${22 + rnd() * 10}%)`; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.6)'; c.stroke();
        const yon = (rnd() < 0.5 ? -1 : 1) * Math.PI / 2; // başlangıç polarizasyonu
        const hiza = Math.max(0, Math.sign(s) === Math.sign(Math.cos(yon + Math.PI / 2 * 0)) ? 0 : 0);
        const aci = yon + (s * (rnd() - 0.5) * 0.0) - s * 0.6 * 0; void hiza;
        c.strokeStyle = R.rotasyonel; c.lineWidth = 2; for (let j = -1; j <= 1; j++) { const x = cx + j * r * 0.4, b = r * 0.35; c.beginPath(); c.moveTo(x - Math.cos(aci) * b, cy - Math.sin(aci) * b); c.lineTo(x + Math.cos(aci) * b, cy + Math.sin(aci) * b); c.stroke(); }
      }
      yaziYaz(c, o, 'taneler (≈ µm); içlerinde kutuplanmış bölgeler (oklar = elektrik dipol yönü)', 0, u * 0.46, '#fff', 'center', 11);
      yaziYaz(c, o, `alan ${s >= 0 ? 'yukarı' : 'aşağı'}: ona yakın bölgeler büyüyor`, 0, -u * 0.46, R.sonuc, 'center', 11);
    },
  };
  const alanlar: Katman = {
    ad: 'kutuplanmış bölgeler', fov: 1.2e-6,
    ciz(c, u, t, o) {
      const R = o.R, a = an(), s = faz(t) * Math.min(1, a.V / 25 * 1.2 + 0.2);
      const n = 6, wd = u / n; const hizali = 0.5 + 0.35 * s; // alana yakın bölgeler büyür
      for (let k = 0; k < n; k++) {
        const yukari = k % 2 === 0; const gen = wd * (yukari ? 2 * hizali : 2 * (1 - hizali));
        void gen;
      }
      let x = -u / 2; let k = 0;
      while (x < u / 2) { const yukari = k % 2 === 0; const g = wd * 2 * (yukari ? hizali : 1 - hizali); c.fillStyle = yukari ? 'rgba(224,102,102,0.25)' : 'rgba(102,150,224,0.25)'; c.fillRect(x, -u / 2, g, u); c.strokeStyle = R.rotasyonel; c.lineWidth = 2; for (let j = -2; j <= 2; j++) { const yy = j * u * 0.16, d = (yukari ? -1 : 1) * u * 0.05; c.beginPath(); c.moveTo(x + g / 2, yy - d); c.lineTo(x + g / 2, yy + d); c.moveTo(x + g / 2 - 5, yy + d - Math.sign(d) * 8); c.lineTo(x + g / 2, yy + d); c.lineTo(x + g / 2 + 5, yy + d - Math.sign(d) * 8); c.stroke(); } x += g; k++; }
      yaziYaz(c, o, 'bir tanenin içi: oklar = bölgenin kutupluluğu; alanla aynı yöndekiler genişliyor, duvarlar kayıyor', 0, u * 0.46, '#fff', 'center', 11);
      yaziYaz(c, o, `alan ${s >= 0 ? 'yukarı' : 'aşağı'}`, 0, -u * 0.46, R.sonuc, 'center', 11);
    },
  };
  const kristal: Katman = { ad: 'kristal', fov: 6e-8, ciz(c, u, t, o) { const R = o.R, a = an(), s = faz(t) * Math.min(1, a.V / 25 * 1.2 + 0.2); const aa = u * 0.12; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = i * aa, y = j * aa; c.fillStyle = '#9a8cc0'; c.beginPath(); c.arc(x - aa / 2, y - aa / 2, aa * 0.1, 0, 7); c.fill(); c.fillStyle = R.sonuc; c.beginPath(); c.arc(x, y - s * aa * 0.15, aa * 0.07, 0, 7); c.fill(); } yaziYaz(c, o, 'kurşun / zirkonyum-titanyum hücreleri; sarı nokta = Ti iyonu', 0, u * 0.46, '#fff', 'center', 11); } };
  const hucre: Katman = {
    ad: 'kristal hücresi', fov: 3e-9,
    ciz(c, u, t, o) {
      const R = o.R, a = an(), s = faz(t) * Math.min(1, a.V / 25 * 1.2 + 0.2);
      const L = u * 0.5, st = 1 + s * 0.06; // gerilme: gösterim için ×10⁴ abartılı
      const x0 = -L / 2, y0 = -L * st / 2;
      c.strokeStyle = o.soluk; c.lineWidth = 2; c.strokeRect(x0, y0, L, L * st);
      for (const [px, py] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { c.fillStyle = '#9a8cc0'; c.beginPath(); c.arc(x0 + px * L, y0 + py * L * st, u * 0.03, 0, 7); c.fill(); }
      c.fillStyle = '#e06666'; for (const [px, py] of [[0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]]) { c.beginPath(); c.arc(x0 + px * L, y0 + py * L * st, u * 0.022, 0, 7); c.fill(); }
      c.fillStyle = R.sonuc; c.beginPath(); c.arc(0, -s * L * 0.12, u * 0.035, 0, 7); c.fill();
      yaziYaz(c, o, 'Ti iyonu alanla kayıyor: hücre uzuyor ve kısalıyor', 0, y0 - 20, R.sonuc, 'center', 12);
      yaziYaz(c, o, 'kayma gerçekte ≈ 10⁻⁶ oranında; burada ≈ 10⁴ kat abartılı', 0, -y0 + 24, o.soluk, 'center', 11);
      yaziYaz(c, o, 'bir hücre ≈ 0,4 nm', 0, -y0 + 46, o.soluk, 'center', 11);
    },
  };
  return [kart, kabuk, ic, seramik, domain, alanlar, kristal, hucre];
}

// ================================================================ HOPARLÖR
export const hoparlorSahnesi: SahneFabrikasi = ({ kok, kontrol, yenile }) => {
  const tuval = kok.querySelector<HTMLCanvasElement>('[data-es-tuval]')!;
  const el = elOlcer(tuval);
  const ses = sesKur();
  const KH = 250; // yavaşlatma: görevdeki hedef 200 Hz'in ekranda 0,8 Hz'e inmiş hâli
  const F_G = 200, A_G = 0.5e-3; // görev: 200 Hz, ±0,5 mm
  let faz: Faz = 'gorev';
  let f = 200, V = 3;
  let simdi = 0, calis = false, bitti = false, gt = 0;
  let hata = { s: 0, n: 0 };
  let iz: Iz = { t: [], y: [] }, hedef: Iz = { t: [], y: [] }, elSon: Iz | null = null;
  let sesAcik = false;
  const GOREV_S = 10;
  const hedefY = (t: number) => (A_G / HOPARLOR.Xmax) * Math.sin(TAU * (F_G / KH) * t);
  function baslat() { iz = { t: [], y: [] }; hedef = { t: [], y: [] }; hata = { s: 0, n: 0 }; gt = 0; calis = true; bitti = false; yenile(); }
  function kontrolKur(fz: Faz) {
    kontrol.replaceChildren(); ses.kapat(); sesAcik = false;
    if (fz === 'gorev') {
      dugme(kontrol, 'Başla', baslat);
      const e = document.createElement('div'); e.className = 'es-etiket'; e.textContent = 'Fareyi tuvalde basılı tut ve noktayı izle; zarı yukarı aşağı sürüyorsun.'; kontrol.append(e);
    } else {
      kaydirici(kontrol, 'Frekans f', 50, 1000, 10, f, (v) => `${fmt(v, 0)} Hz`, (v) => { f = v; sesGuncelle(); yenile(); });
      kaydirici(kontrol, 'Gerilim (tepe) V', 0.5, 8, 0.25, V, (v) => `${fmt(v, 2)} V`, (v) => { V = v; sesGuncelle(); yenile(); });
      dugme(kontrol, 'Fs (273,9 Hz) rezonansı', () => { f = 270; kontrolKur(fz); yenile(); });
      const b = dugme(kontrol, 'Sesi aç (varsayılan kapalı)', () => { sesAcik = !sesAcik; b.setAttribute('aria-pressed', String(sesAcik)); if (sesAcik) ses.ac(f, gen()); else ses.kapat(); });
    }
  }
  const yan = () => hoparlorYanit(f, V);
  const gen = () => 0.03 * Math.min(1, (yan().x / HOPARLOR.Xmax) * 0.8);
  const sesGuncelle = () => { if (sesAcik) ses.guncelle(f, gen()); };
  const sahne: Sahne = {
    kontrolKutusu: kontrol,
    fazDegisti(fz) { faz = fz; if (fz === 'devral' && iz.t.length) elSon = { ...iz }; if (fz !== 'gorev') calis = false; kontrolKur(fz); },
    adim(dt) {
      simdi += dt;
      if (faz === 'gorev' && calis) {
        gt += dt; const h = hedefY(gt);
        iz.t.push(gt); iz.y.push(el.y * 0.7); hedef.t.push(gt); hedef.y.push(h);
        hata.s += (el.y * 0.7 - h) ** 2; hata.n++;
        if (gt >= GOREV_S) { calis = false; bitti = true; elSon = { ...iz }; }
      }
    },
    ciz(c, o, fz) {
      const R = o.R;
      const cx = o.w * 0.2, cy = o.h * 0.5, rr = Math.min(o.w * 0.15, 110);
      const y = fz === 'gorev' ? el.y * 0.7 : (() => { const r = yan(); const xx = r.x * Math.sin(simdi * 5); return sinirla(xx / HOPARLOR.Xmax, -1.6, 1.6); })();
      // koni yan görünüm
      c.strokeStyle = o.soluk; c.lineWidth = 3; c.beginPath(); c.moveTo(cx - rr * 1.3, cy - 70); c.lineTo(cx - rr * 1.3, cy + 70); c.stroke();
      c.strokeStyle = o.metin; c.lineWidth = 5; c.beginPath(); c.moveTo(cx - rr, cy - y * 38 - 20); c.lineTo(cx - rr * 0.2, cy - y * 38 + 10); c.lineTo(cx + rr * 0.2, cy - y * 38 + 10); c.lineTo(cx + rr, cy - y * 38 - 20); c.stroke();
      c.strokeStyle = R.sonuc; c.lineWidth = 7; c.beginPath(); c.moveTo(cx - rr * 0.2, cy - y * 38 + 10); c.lineTo(cx - rr * 0.2, cy - y * 38 + 50); c.moveTo(cx + rr * 0.2, cy - y * 38 + 10); c.lineTo(cx + rr * 0.2, cy - y * 38 + 50); c.stroke();
      c.fillStyle = R.x; c.globalAlpha = 0.35; c.fillRect(cx - rr * 0.5, cy + 32, rr, 40); c.globalAlpha = 1; yaziYaz(c, o, 'mıknatıs', cx, cy + 52, R.x, 'center', 11);
      yaziYaz(c, o, 'konik zar (koni) ve bobin', cx, cy - 100, o.soluk, 'center', 12);
      if (fz === 'gorev') {
        const a = (v: number[]) => v;
        const tPen = Math.max(0, gt - GOREV_S);
        void tPen;
        izCiz(c, o, [o.w * 0.42, 10, o.w * 0.58 - 6, o.h - 20], [{ ad: 'hedef', renk: R.z, x: hedef.t, y: a(hedef.y), kesik: true }, { ad: 'ben', renk: R.x, x: iz.t, y: iz.y }], GOREV_S, 1.2, { x: 's (yavaşlatılmış)', y: 'zar konumu (Xmax = 1)', xBirim: 1, yAdim: 4 }, undefined, -1.2);
      } else {
        const r = yan();
        const tt: number[] = [], xx: number[] = [], xc: number[] = [];
        const per = 1 / f, N = 400;
        for (let k = 0; k < N; k++) { const t = (k / N) * 3 * per; tt.push(t); const x = (r.x / HOPARLOR.Xmax) * Math.sin(TAU * f * t); xx.push(x); xc.push(Math.tanh(x / 1.1) * 1.1); }
        const seri = [{ ad: 'zar konumu', renk: R.y, x: tt, y: xc }, { ad: 'Xmax', renk: R.x, x: [0, 3 * per], y: [1, 1], kesik: true, kalin: 1 }, { ad: '−Xmax', renk: R.x, x: [0, 3 * per], y: [-1, -1], kesik: true, kalin: 1 }];
        izCiz(c, o, [o.w * 0.42, 10, o.w * 0.58 - 6, o.h - 20], seri, 3 * per, 1.6, { x: 'ms', y: 'zar konumu (Xmax = 1)', xBirim: 1000, yAdim: 4 }, undefined, -1.6);
        if (r.x > HOPARLOR.Xmax) yaziYaz(c, o, 'bobin boşluktan çıkıyor: bozulma', o.w * 0.72, o.h - 40, R.x, 'center', 12);
      }
    },
    katmanlar: hoparlorKatmanlari(() => { const r = faz === 'gorev' ? { i: 0.2, x: 0.5e-3 } : yan(); return { f: faz === 'gorev' ? 200 : f, V, i: r.i, x: r.x, t: simdi }; }),
    hud(fz) {
      if (fz === 'gorev') { const e = hata.n ? Math.sqrt(hata.s / hata.n) : NaN; return { x: '—', i: '—', p: '—', durum: calis ? `${fmt(GOREV_S - gt, 0)} s kaldı` : bitti ? `hata (rms) Xmax'ın %${fmt(e * 100, 0)}'i` : 'hazır' }; }
      const r = yan();
      return { x: `${fmt(r.x * 1000, 2)} mm`, i: akimYaz(r.i), p: wattYaz(hoparlorGuc(f, V / Math.SQRT2)), durum: r.x > HOPARLOR.Xmax ? 'Xmax aşıldı' : `|Z| = ${fmt(r.Z, 1)} Ω` };
    },
    not(fz) {
      if (fz === 'gorev') { if (bitti) { const e = Math.sqrt(hata.s / Math.max(1, hata.n)); return `Süre bitti: hedeften ortalama sapman Xmax'ın %${fmt(e * 100, 0)}'i. Gerçekte bu hareket ${F_G} Hz'ti; sen onu ${KH} kat yavaşlatılmış izledin.`; } return `Noktanın gittiği yöne fareyle sürerek zarı oynat. Gerçek hız ${KH} kat yavaşlatılmış: hedef ${F_G} Hz, ekranda ${fmt(F_G / KH, 1)} Hz.`; }
      if (fz === 'devral') return `Ses bobininden geçen akım ${fmt(yan().i * 1000, 0)} mA, bobinin alandaki kuvveti BL·i = ${fmt(yan().F, 2)} N. Gerilimi artırınca zar Xmax = 0,7 mm'yi geçer ve bobin boşluktan çıkmaya başlar.`;
      return 'Yaklaştıkça hoparlörü, konik zarı, ses bobinini, bobinin teline ve tel içindeki elektronlara iniyorsun. En altta kuvvetin telin içinden geldiğini görüyorsun.';
    },
    temizle: () => ses.kapat(),
  };
  void hoparlorDC;
  return sahne;
};

function hoparlorKatmanlari(an: () => { f: number; V: number; i: number; x: number; t: number }): Katman[] {
  const kart: Katman = { ad: 'kart', fov: 0.08, ciz(c, u, t, o) { const p = u / 0.08; c.fillStyle = '#0c1a16'; yuvarlak(c, -0.037 * p, -0.024 * p, 0.074 * p, 0.048 * p, 4); c.fill(); c.strokeStyle = o.cizgi; c.stroke(); c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(0, 0, 0.016 * p, 0, 7); c.fill(); c.strokeStyle = o.metin; c.lineWidth = 1.5; c.stroke(); c.beginPath(); c.arc(0, 0, 0.007 * p, 0, 7); c.stroke(); yaziYaz(c, o, 'hoparlör', 0, 0, o.metin, 'center', 12); yaziYaz(c, o, 'baskı devre kartı (örnek yerleşim)', 0, -0.0275 * p, o.soluk, 'center', 11); } };
  const kabuk: Katman = { ad: 'kabuk', fov: 0.045, ciz(c, u, t, o) { const p = u / 0.045, R = o.R; c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(0, 0, 0.016 * p, 0, 7); c.fill(); c.strokeStyle = o.metin; c.lineWidth = 2; c.stroke(); c.strokeStyle = o.soluk; c.beginPath(); c.arc(0, 0, 0.0127 * p, 0, 7); c.stroke(); c.fillStyle = '#2a2d36'; c.beginPath(); c.arc(0, 0, 0.0055 * p, 0, 7); c.fill(); c.fillStyle = R.sonuc; c.fillRect(0.0165 * p, -0.003 * p, 0.003 * p, 0.0015 * p); c.fillStyle = R.z; c.fillRect(0.0165 * p, 0.0015 * p, 0.003 * p, 0.0015 * p); yaziYaz(c, o, 'koni', 0, 0.0085 * p, o.soluk, 'center', 11); yaziYaz(c, o, 'Dayton Audio CE32A-8 · ø 32 mm (1,25")', 0, 0.0215 * p, o.soluk, 'center', 11); } };
  const ic: Katman = {
    ad: 'iç yapı', fov: 0.03,
    ciz(c, u, t, o) {
      const p = u / 0.03, R = o.R, a = an();
      const xx = Math.sin(t * 2.2) * Math.min(1.6, a.x / HOPARLOR.Xmax) * 0.0018 * p * 6;
      c.fillStyle = R.x; c.globalAlpha = 0.35; c.fillRect(-0.0085 * p, 0.003 * p, 0.017 * p, 0.0055 * p); c.globalAlpha = 1; c.strokeStyle = R.x; c.lineWidth = 2; c.strokeRect(-0.0085 * p, 0.003 * p, 0.017 * p, 0.0055 * p);
      c.fillStyle = '#586079'; c.fillRect(-0.0022 * p, 0.0004 * p, 0.0044 * p, 0.0026 * p);
      c.strokeStyle = o.metin; c.lineWidth = 4; c.beginPath(); c.moveTo(-0.0115 * p, -0.003 * p - xx); c.lineTo(-0.0025 * p, -0.0015 * p - xx); c.lineTo(0.0025 * p, -0.0015 * p - xx); c.lineTo(0.0115 * p, -0.003 * p - xx); c.stroke();
      c.strokeStyle = R.sonuc; c.lineWidth = 7; c.beginPath(); c.moveTo(-0.0025 * p, -0.0015 * p - xx); c.lineTo(-0.0025 * p, 0.0022 * p - xx); c.moveTo(0.0025 * p, -0.0015 * p - xx); c.lineTo(0.0025 * p, 0.0022 * p - xx); c.stroke();
      yaziYaz(c, o, 'mıknatıs', 0, 0.0095 * p, R.x, 'center', 11); yaziYaz(c, o, 'kutup parçası', 0, 0.0017 * p, '#dde5f4', 'center', 10); yaziYaz(c, o, 'ses bobini (boşlukta)', 0.0065 * p, 0.0004 * p - xx, R.sonuc, 'left', 11); yaziYaz(c, o, 'koni', 0, -0.0055 * p, o.soluk, 'center', 11);
      yaziYaz(c, o, 'hareket abartılı (×6)', 0, 0.0125 * p, o.soluk, 'center', 11);
    },
  };
  const bosluk: Katman = {
    ad: 'bobin boşluğu', fov: 4e-3,
    ciz(c, u, t, o) {
      const R = o.R, a = an(), k = sinirla(a.i / 0.5, -1, 1);
      c.fillStyle = R.x; c.globalAlpha = 0.25; c.fillRect(-u / 2, -u * 0.5, u * 0.16, u); c.fillRect(u * 0.34, -u * 0.5, u * 0.16, u); c.globalAlpha = 1;
      c.strokeStyle = R.rotasyonel; c.fillStyle = R.rotasyonel; c.lineWidth = 2; for (let j = -3; j <= 3; j++) { const y = j * u * 0.12; c.beginPath(); c.moveTo(-u * 0.34, y); c.lineTo(u * 0.34, y); c.stroke(); c.beginPath(); c.moveTo(u * 0.34, y); c.lineTo(u * 0.34 - 8, y - 4); c.lineTo(u * 0.34 - 8, y + 4); c.fill(); }
      for (let j = -2; j <= 2; j++) { const y = j * u * 0.11; c.fillStyle = '#b87333'; c.beginPath(); c.arc(0, y, u * 0.045, 0, 7); c.fill(); c.fillStyle = k >= 0 ? R.aki : R.aki; if (k > 0.05) { c.beginPath(); c.arc(0, y, u * 0.012, 0, 7); c.fill(); } else if (k < -0.05) { c.strokeStyle = R.aki; c.lineWidth = 2; c.beginPath(); c.moveTo(-5, y - 5); c.lineTo(5, y + 5); c.moveTo(5, y - 5); c.lineTo(-5, y + 5); c.stroke(); } }
      const F = k * u * 0.25; c.strokeStyle = R.sonuc; c.fillStyle = R.sonuc; c.lineWidth = 4; c.beginPath(); c.moveTo(u * 0.1, 0); c.lineTo(u * 0.1, -F); c.stroke(); if (Math.abs(F) > 6) { c.beginPath(); c.moveTo(u * 0.1, -F); c.lineTo(u * 0.1 - 7, -F + Math.sign(F) * 12); c.lineTo(u * 0.1 + 7, -F + Math.sign(F) * 12); c.fill(); }
      yaziYaz(c, o, 'B radyal, tele dik: kuvvet F = B·ℓ·i bobini ileri geri itiyor', 0, -u * 0.46, '#fff', 'center', 11);
      yaziYaz(c, o, 'bobin kesiti (tellerin sayfayı kestiği yer)', 0, u * 0.46, o.soluk, 'center', 11);
    },
  };
  const [sargi, tel, tane] = telKatmanlari(() => { const a = an(); return { i: a.i, imax: 0.5, ad: 'bobin teli' }; });
  const kafes = lorentzKafes(() => an().i / 0.5);
  return [kart, kabuk, ic, bosluk, sargi, tel, tane, kafes];
}
void voltYaz;
