// DC MOTOR SAHNESİ (v0.55.0). Mabuchi FA-130RA-2270 sabitleri (datasheet): R, ke = kt, sürtünme; eylemsizlik tipik değer.
// Model: tek halkalı, iki kutuplu rotor (gerçek motor 3 kutuplu). Halkanın düzlemi B ile θ açısı yapar; bağlanma g = s·cosθ,
//   i = (V − ke ω g)/R,  τ = kt g i − T_s·işaret(ω),  J dω/dt = τ.
// 1 Görev: komütatör sensin: halka B'ye dik düzleme gelince akımın yönünü çevir.  2 Devralma: komütatör bunu kendi yapıyor.
// 3 İçine in: kart → gövde → iç (rotor, mıknatıs, fırça) → sargı → tel → tane → kafes (Lorentz kuvveti, elektronlardan tele).
import { dugme, fmt, type Katman, type Ortak, type Sahne, type SahneFabrikasi, type Faz } from './cerceve';
import { izCiz, yaziYaz, yuvarlak, tohum } from './ortak-ciz';
import { telKatmanlari, lorentzKafes } from './ortak-katman';
import { MOTOR, motorSabit, rpmden, akimYaz, sinirla, TAU } from '../eyleyici-fizik.ts';

const K = 300; // yavaşlatma: ekranda 1 s = gerçekte 3,3 ms
const V = 1.5;
const T_GOREV = 14; // ekran saniyesi
const SABIT = motorSabit();

interface Durum { th: number; w: number; s: 1 | -1; t: number }
const bas = (th = 0.5): Durum => ({ th, w: 0, s: 1, t: 0 });
function ilerle(d: Durum, dtEkran: number, otomatik: boolean) {
  const n = Math.max(1, Math.ceil(dtEkran / 0.004));
  const h = dtEkran / K / n;
  for (let k = 0; k < n; k++) {
    if (otomatik) d.s = Math.cos(d.th) >= 0 ? 1 : -1;
    const g = d.s * Math.cos(d.th);
    const i = (V - SABIT.ke * d.w * g) / SABIT.R;
    const surucu = SABIT.kt * g * i;
    let tork = surucu - SABIT.Ts * Math.sign(d.w);
    if (Math.abs(d.w) < 1 && Math.abs(surucu) <= SABIT.Ts) { tork = 0; d.w = 0; }
    d.w += (tork / MOTOR.J) * h;
    d.th += d.w * h;
  }
  d.t += dtEkran;
}
const anAkim = (d: Durum) => (V - SABIT.ke * d.w * d.s * Math.cos(d.th)) / SABIT.R;

/** Bir koşuyu baştan sona hesaplar (devralma fazındaki izler için). */
function kos(mod: 'komutator' | 'sabit', dtEkran = 0.02): { t: number[]; rpm: number[] } {
  const d = bas();
  const t: number[] = [], rpm: number[] = [];
  for (let e = 0; e <= T_GOREV; e += dtEkran) {
    t.push(e); rpm.push(rpmden(d.w));
    ilerle(d, dtEkran, mod === 'komutator');
    if (mod === 'sabit') d.s = 1;
  }
  return { t, rpm };
}

export const motorSahnesi: SahneFabrikasi = ({ kontrol, yenile }) => {
  let faz: Faz = 'gorev';
  let calisiyor = false;
  let bitti = false;
  let d = bas();
  let el: { t: number[]; rpm: number[] } = { t: [], rpm: [] };
  let elSon: { t: number[]; rpm: number[] } | null = null;
  let devralT = 0;
  const hazir = { kom: kos('komutator'), sabit: kos('sabit') };
  let oto = { d: bas(), t: 0 };
  let flipSayisi = 0;

  function baslat() { d = bas(); el = { t: [], rpm: [] }; calisiyor = true; bitti = false; flipSayisi = 0; yenile(); }
  function cevir() { if (!calisiyor) return; d.s = d.s === 1 ? -1 : 1; flipSayisi++; }
  function kontrolKur(f: Faz) {
    kontrol.replaceChildren();
    if (f === 'gorev') {
      dugme(kontrol, 'Başla (halka dönmeye hazır)', baslat);
      const c = dugme(kontrol, 'Akımın yönünü çevir (Boşluk)', cevir);
      c.classList.add('es-buyuk');
      c.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) cevir(); } });
      const t = document.createElement('div'); t.className = 'es-etiket'; t.textContent = 'Halka B\'ye dik düzleme geldiği anda çevir; halka kırmızı halkayı geçerken.'; kontrol.append(t);
    } else if (f === 'devral') {
      dugme(kontrol, 'Yeniden oynat', () => { devralT = 0; yenile(); });
    } else {
      dugme(kontrol, 'Yeniden in', () => { devralT = 0; yenile(); });
    }
  }

  function motorCiz(c: CanvasRenderingContext2D, o: Ortak, merkezX: number, merkezY: number, r: number, durum: Durum, etiketler: boolean) {
    const R = o.R;
    // mıknatıslar: sol N, sağ S (uç görünüm)
    c.lineWidth = 2;
    c.fillStyle = R.x; c.globalAlpha = 0.25; yuvarlak(c, merkezX - r * 1.55, merkezY - r * 0.7, r * 0.45, r * 1.4, 6); c.fill(); c.globalAlpha = 1; c.strokeStyle = R.x; c.stroke();
    c.fillStyle = R.z; c.globalAlpha = 0.25; yuvarlak(c, merkezX + r * 1.1, merkezY - r * 0.7, r * 0.45, r * 1.4, 6); c.fill(); c.globalAlpha = 1; c.strokeStyle = R.z; c.stroke();
    yaziYaz(c, o, 'N', merkezX - r * 1.33, merkezY, R.x, 'center', 16);
    yaziYaz(c, o, 'S', merkezX + r * 1.33, merkezY, R.z, 'center', 16);
    // B okları (N → S)
    c.strokeStyle = R.rotasyonel; c.fillStyle = R.rotasyonel; c.lineWidth = 1.5;
    for (const dy of [-0.5, 0, 0.5]) {
      const y = merkezY + dy * r * 1.4;
      c.beginPath(); c.moveTo(merkezX - r * 1.05, y); c.lineTo(merkezX + r * 1.05, y); c.stroke();
      c.beginPath(); c.moveTo(merkezX + r * 1.05, y); c.lineTo(merkezX + r * 1.05 - 8, y - 4); c.lineTo(merkezX + r * 1.05 - 8, y + 4); c.fill();
    }
    yaziYaz(c, o, 'B', merkezX + r * 0.6, merkezY - r * 0.82, R.rotasyonel, 'center', 12);
    // rotor: halka düzlemi B ile θ açısı yapar
    const th = durum.th, cx = Math.cos(th), sx = Math.sin(th);
    const g = durum.s * cx;
    const ax = merkezX + r * 0.8 * cx, ay = merkezY - r * 0.8 * sx;
    const bx = merkezX - r * 0.8 * cx, by = merkezY + r * 0.8 * sx;
    c.strokeStyle = o.metin; c.lineWidth = 3;
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    c.beginPath(); c.arc(merkezX, merkezY, 5, 0, 7); c.fillStyle = o.metin; c.fill();
    // iki iletken kenar: akım içeri (×) ve dışarı (•)
    const iyon = durum.s;
    for (const [px, py, isr] of [[ax, ay, iyon], [bx, by, -iyon]] as [number, number, number][]) {
      c.beginPath(); c.arc(px, py, 11, 0, 7); c.fillStyle = '#122030'; c.fill(); c.strokeStyle = R.aki; c.lineWidth = 2; c.stroke();
      c.fillStyle = R.aki;
      if (isr > 0) { c.beginPath(); c.arc(px, py, 3, 0, 7); c.fill(); } else { c.beginPath(); c.moveTo(px - 5, py - 5); c.lineTo(px + 5, py + 5); c.moveTo(px + 5, py - 5); c.lineTo(px - 5, py + 5); c.stroke(); }
      // kuvvet oku: F = I L × B (burada ±y), iletkenlerde zıt yönde
      const fy = (isr > 0 ? -1 : 1) * 0; void fy;
    }
    // kuvvet okları: üst/alt yönü akıma göre; boyu cosθ ile orantılı
    const kuvvet = (px: number, py: number, isr: number) => {
      const F = isr * 38; // yukarı/aşağı
      c.strokeStyle = R.sonuc; c.fillStyle = R.sonuc; c.lineWidth = 3;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - F); c.stroke();
      c.beginPath(); c.moveTo(px, py - F); c.lineTo(px - 5, py - F + Math.sign(F) * 9); c.lineTo(px + 5, py - F - 0 + Math.sign(F) * 9); c.fill();
    };
    kuvvet(ax, ay, iyon); kuvvet(bx, by, -iyon);
    // nötr çizgi: halka B'ye dik olduğunda (θ = 90°, 270°)
    c.strokeStyle = R.x; c.setLineDash([4, 4]); c.lineWidth = 1.5; c.beginPath(); c.arc(merkezX, merkezY, r * 0.8, 0, TAU); c.stroke(); c.setLineDash([]);
    for (const a of [Math.PI / 2, (3 * Math.PI) / 2]) { c.fillStyle = R.x; c.beginPath(); c.arc(merkezX + r * 0.8 * Math.cos(a), merkezY - r * 0.8 * Math.sin(a), 6, 0, 7); c.fill(); }
    if (etiketler) {
      yaziYaz(c, o, 'nötr nokta: halka B\'ye dik', merkezX, merkezY - r * 0.8 - 26, R.x, 'center', 11);
      yaziYaz(c, o, `bağlanma g = s·cosθ = ${fmt(g, 2)}`, merkezX, merkezY + r * 1.35, g >= 0 ? o.metin : R.x, 'center', 12);
    }
  }

  function gorevCiz(c: CanvasRenderingContext2D, o: Ortak) {
    const sol = o.w * 0.3, r = Math.min(120, o.h * 0.28);
    motorCiz(c, o, sol, o.h * 0.42, r, d, true);
    yaziYaz(c, o, calisiyor ? 'Halka dönüyor: yönü çevirmezsen yavaşlar.' : bitti ? 'Süre bitti.' : '"Başla"ya bas.', sol, o.h - 26, o.soluk, 'center', 12);
    const seri = [{ ad: 'ben', renk: o.R.x, x: el.t, y: el.rpm, kalin: 2 }];
    izCiz(c, o, [o.w * 0.58, 10, o.w * 0.42 - 6, o.h - 20], seri, T_GOREV, 10000, { x: 's (yavaşlatılmış)', y: 'hız (rpm, gerçek)', xBirim: 1 });
  }
  function devralCiz(c: CanvasRenderingContext2D, o: Ortak) {
    const sol = o.w * 0.3, r = Math.min(120, o.h * 0.28);
    motorCiz(c, o, sol, o.h * 0.42, r, oto.d, true);
    const R = o.R;
    const seri = [
      { ad: elSon ? 'ben (elle)' : 'ben (denemedim)', renk: R.x, x: elSon ? elSon.t : [0], y: elSon ? elSon.rpm : [0], kesik: true },
      { ad: 'komütatör', renk: R.y, x: hazir.kom.t, y: hazir.kom.rpm, ata: devralT },
      { ad: 'komütatörsüz (hep aynı yön)', renk: R.kisit, x: hazir.sabit.t, y: hazir.sabit.rpm, ata: devralT },
    ];
    izCiz(c, o, [o.w * 0.58, 10, o.w * 0.42 - 6, o.h - 20], seri, T_GOREV, 10000, { x: 's (yavaşlatılmış)', y: 'hız (rpm, gerçek)', xBirim: 1 }, Math.min(devralT, T_GOREV));
  }

  const sahne: Sahne = {
    kontrolKutusu: kontrol,
    fazDegisti(f) {
      faz = f; devralT = 0; oto = { d: bas(), t: 0 };
      if (f === 'devral' && el.t.length) elSon = { ...el };
      if (f !== 'gorev') calisiyor = false;
      kontrolKur(f);
    },
    adim(dt) {
      if (faz === 'gorev') {
        if (calisiyor) {
          ilerle(d, dt, false);
          el.t.push(d.t); el.rpm.push(rpmden(d.w));
          if (d.t >= T_GOREV) { calisiyor = false; bitti = true; elSon = { ...el }; }
        }
      } else {
        devralT += dt;
        ilerle(oto.d, dt, true);
        if (devralT > T_GOREV + 1.5) { devralT = 0; oto = { d: bas(), t: 0 }; }
      }
    },
    ciz(c, o, f) { if (f === 'gorev') gorevCiz(c, o); else devralCiz(c, o); },
    katmanlar: katmanlar(() => (faz === 'gorev' ? d : oto.d)),
    hud(f) {
      const x = f === 'gorev' ? d : oto.d;
      const son = el.rpm.slice(-Math.round(3 / 0.0167)).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(el.rpm.length, Math.round(3 / 0.0167)));
      return {
        hiz: `${fmt(rpmden(x.w), 0)} rpm`, akim: akimYaz(anAkim(x)),
        yon: f === 'gorev' ? (x.s > 0 ? '+' : '−') : x.s > 0 ? '+ (komütatör)' : '− (komütatör)',
        durum: f === 'gorev' ? (calisiyor ? `${fmt(T_GOREV - x.t, 0)} s kaldı · ${flipSayisi} çevirme` : bitti ? `son 3 s ortalaması ${fmt(son, 0)} rpm` : 'hazır') : 'iki iz üst üste',
      };
    },
    not(f) {
      if (f === 'gorev') return bitti ? `Süre bitti. Komütatör aynı işi ${fmt(hazir.kom.rpm[hazir.kom.rpm.length - 1], 0)} rpm'e çıkarak yaptı; sen ${fmt(el.rpm[el.rpm.length - 1] ?? 0, 0)} rpm'e çıkabildin.` : `Gerçek hızın ${K} kat yavaşlatılmış hâlini görüyorsun: ekranda 1 s, gerçekte ${fmt(1000 / K, 1)} ms. Halka B'ye dik düzleme geldiği anda yönü çevirmezsen kuvvetler onu geri çeker.`;
      if (f === 'devral') return 'Fırçaların komütatör dilimleri arasında geçtiği an, halka nötr noktayı geçerken akımın yönünü kendisi çeviriyor. Yönü hiç çevirmezsen halka 90°\'de durur, akım V/R olur ve sargı ısınır.';
      return 'Yaklaştıkça kartı, motorun gövdesini, rotor ile mıknatısı, sargıyı, telin içini ve en sonunda elektronların yanal itildiği yeri görüyorsun.';
    },
  };
  return sahne;
};

// ================================================================ KATMANLAR
function katmanlar(durum: () => Durum): Katman[] {
  const mm = (fov: number, u: number) => u / fov;
  const kart: Katman = {
    ad: 'kart', fov: 0.08,
    ciz(c, u, t, o) {
      const p = mm(0.08, u);
      c.fillStyle = '#0c1a16'; yuvarlak(c, -0.037 * p, -0.024 * p, 0.074 * p, 0.048 * p, 4); c.fill(); c.strokeStyle = o.cizgi; c.stroke();
      c.fillStyle = '#7e8798'; yuvarlak(c, -0.0126 * p, -0.0077 * p, 0.0251 * p, 0.0154 * p, 0.003 * p); c.fill();
      c.strokeStyle = o.metin; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#d8d8d8'; c.fillRect(0.0126 * p, -0.0006 * p, 0.0085 * p, 0.0012 * p);
      yaziYaz(c, o, 'motor', 0, 0, '#0c1a16', 'center', 13);
      yaziYaz(c, o, 'baskı devre kartı (örnek yerleşim)', 0, -0.0275 * p, o.soluk, 'center', 11);
    },
  };
  const govde: Katman = {
    ad: 'gövde', fov: 0.03,
    ciz(c, u, t, o) {
      const p = mm(0.03, u), R = o.R;
      c.fillStyle = '#7e8798'; yuvarlak(c, -0.0126 * p, -0.0077 * p, 0.0251 * p, 0.0154 * p, 0.004 * p); c.fill(); c.strokeStyle = o.metin; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#d8d8d8'; c.fillRect(0.0126 * p, -0.0006 * p, 0.0085 * p, 0.0012 * p);
      c.fillStyle = R.sonuc; c.fillRect(-0.0126 * p - 0.0025 * p, -0.0035 * p, 0.0025 * p, 0.0007 * p); c.fillRect(-0.0126 * p - 0.0025 * p, 0.0028 * p, 0.0025 * p, 0.0007 * p);
      yaziYaz(c, o, 'FA-130RA-2270', -0.0005 * p, -0.001 * p, '#0c1a16', 'center', 13);
      yaziYaz(c, o, 'mil', 0.0165 * p, -0.0028 * p, o.soluk, 'center', 11);
      yaziYaz(c, o, 'kutuplar (+ / −)', -0.0165 * p, -0.0058 * p, o.soluk, 'center', 11);
      yaziYaz(c, o, '25,1 × 20,1 × 15,4 mm (tipik gövde)', 0, 0.0125 * p, o.soluk, 'center', 11);
    },
  };
  const ic: Katman = {
    ad: 'iç yapı', fov: 0.018,
    ciz(c, u, t, o) {
      const d = durum();
      const p = mm(0.018, u), R = o.R, r = 0.0062 * p;
      c.strokeStyle = o.metin; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r * 1.5, 0, TAU); c.stroke();
      // iki yay biçimli mıknatıs
      c.lineWidth = r * 0.28;
      c.strokeStyle = R.x; c.beginPath(); c.arc(0, 0, r * 1.18, Math.PI * 0.72, Math.PI * 1.28); c.stroke();
      c.strokeStyle = R.z; c.beginPath(); c.arc(0, 0, r * 1.18, -Math.PI * 0.28, Math.PI * 0.28); c.stroke();
      yaziYaz(c, o, 'N', -r * 1.5, 0, R.x, 'center', 14); yaziYaz(c, o, 'S', r * 1.5, 0, R.z, 'center', 14);
      // rotor demiri + sargı (halka düzlemi θ)
      c.save(); c.rotate(-d.th);
      c.fillStyle = '#586079'; c.fillRect(-r * 0.95, -r * 0.18, r * 1.9, r * 0.36);
      c.fillStyle = '#b87333'; c.fillRect(-r * 0.95, -r * 0.18, r * 0.25, r * 0.36); c.fillRect(r * 0.7, -r * 0.18, r * 0.25, r * 0.36);
      c.restore();
      // komütatör: iki dilim + iki fırça
      c.save(); c.rotate(-d.th);
      c.lineWidth = r * 0.16; c.strokeStyle = '#d79a3c'; c.beginPath(); c.arc(0, 0, r * 0.3, 0.1, Math.PI - 0.1); c.stroke(); c.strokeStyle = '#b8801f'; c.beginPath(); c.arc(0, 0, r * 0.3, Math.PI + 0.1, TAU - 0.1); c.stroke();
      c.restore();
      c.fillStyle = R.sonuc; c.fillRect(-r * 0.12, -r * 0.55, r * 0.24, r * 0.2); c.fillRect(-r * 0.12, r * 0.35, r * 0.24, r * 0.2);
      c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fillStyle = o.metin; c.fill();
      yaziYaz(c, o, 'mıknatıs', 0, -r * 1.65, o.soluk, 'center', 11);
      yaziYaz(c, o, 'fırça', r * 0.5, -r * 0.55, R.sonuc, 'left', 11);
      yaziYaz(c, o, 'komütatör', r * 0.5, r * 0.5, '#d79a3c', 'left', 11);
      yaziYaz(c, o, 'rotor (demir + sargı)', 0, r * 1.7, o.soluk, 'center', 11);
    },
  };
  const [sargi, tel, tane] = telKatmanlari(() => ({ i: anAkim(durum()), imax: MOTOR.Idur, ad: 'rotor teli' }));
  const kafes = lorentzKafes(() => anAkim(durum()) / MOTOR.Idur);
  return [kart, govde, ic, sargi, tel, tane, kafes];
}
