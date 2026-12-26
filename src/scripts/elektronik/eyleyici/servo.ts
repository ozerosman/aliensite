// SERVO SAHNESİ (v0.55.0). TowerPro SG90 sabitleri (datasheet): tork 1,8 kgf·cm (4,8 V), hız 0,12 s/60°, darbe 0,5–2,4 ms ≈ 180°.
// 1 Görev: kolu hedef açıda elinle tut (iki yönlü sürücü: yalnız tam ileri / tam geri); yük torku arada değişiyor.
// 2 Devralma: potansiyometre açıyı ölçüyor, hata sürücüyü ayarlıyor (aynı yük, aynı başlangıç).
// 3 İçine in: kart → gövde → iç (dişli, motor, potansiyometre) → iz → karbon film → taneler (iz boyunca potansiyel düşüşü).
import { dugme, fmt, type Katman, type Ortak, type Sahne, type SahneFabrikasi, type Faz } from './cerceve';
import { izCiz, yaziYaz, yuvarlak, tohum } from './ortak-ciz';
import { SERVO, KGFCM, servoTork, servoHiz, servoOluAci, sinirla } from '../eyleyici-fizik.ts';

const K = 20; // ekranda 1 s = gerçekte 50 ms
const VCC = 4.8;
const HEDEF = 120; // derece
const T_GOREV = 14;
const TS = servoTork(VCC), WNL = servoHiz(VCC);
const OLU = (servoOluAci() * Math.PI) / 180;
/** yük torku (N·m): ekran zamanına göre. Kolun ağırlığı gibi, açıyı küçültmeye çalışır. */
const yuk = (t: number) => (t < 5 ? 0.3 : t < 9.5 ? 0.9 : 0.4) * KGFCM;

interface Durum { th: number; w: number; t: number; u: number }
const yeni = (): Durum => ({ th: (40 * Math.PI) / 180, w: 0, t: 0, u: 0 });
function adimla(d: Durum, dtEkran: number, mod: 'el' | 'servo', elU: number) {
  const n = Math.max(1, Math.ceil(dtEkran / K / 5e-4));
  const h = dtEkran / K / n;
  const hedef = (HEDEF * Math.PI) / 180;
  for (let k = 0; k < n; k++) {
    let u = 0;
    if (mod === 'el') u = elU;
    else { const e = hedef - d.th; u = Math.abs(e) <= OLU ? 0 : sinirla(SERVO.Kp * e, -1, 1); }
    d.u = u;
    const tm = sinirla(u * TS * (1 - Math.sign(u) * (d.w / WNL)), -TS, TS);
    const a = (tm - yuk(d.t) - 0.002 * d.w) / SERVO.J;
    d.w += a * h; d.th += d.w * h;
    if (d.th < 0) { d.th = 0; d.w = Math.max(d.w, 0); }
    if (d.th > Math.PI) { d.th = Math.PI; d.w = Math.min(d.w, 0); }
  }
  d.t += dtEkran;
}
const derece = (th: number) => (th * 180) / Math.PI;
function kos(): { t: number[]; aci: number[] } {
  const d = yeni(); const t: number[] = [], aci: number[] = [];
  for (let e = 0; e <= T_GOREV; e += 0.02) { t.push(e); aci.push(derece(d.th)); adimla(d, 0.02, 'servo', 0); }
  return { t, aci };
}

export const servoSahnesi: SahneFabrikasi = ({ kontrol, yenile }) => {
  let faz: Faz = 'gorev';
  let d = yeni();
  let calisiyor = false, bitti = false;
  let elU = 0;
  let el = { t: [] as number[], aci: [] as number[] };
  let elSon: typeof el | null = null;
  const oto = kos();
  let devralT = 0;
  let otoD = yeni();

  function baslat() { d = yeni(); el = { t: [], aci: [] }; calisiyor = true; bitti = false; elU = 0; yenile(); }
  function kontrolKur(f: Faz) {
    kontrol.replaceChildren();
    if (f === 'gorev') {
      dugme(kontrol, 'Başla', baslat);
      const mk = (ad: string, v: number) => {
        const b = dugme(kontrol, ad, () => {}); b.classList.add('es-buyuk');
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); elU = v; });
        for (const o of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(o, () => { if (elU === v) elU = 0; });
        b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); elU = v; } });
        b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') elU = 0; });
      };
      mk('Açıyı artır (basılı tut)', 1); mk('Açıyı azalt (basılı tut)', -1);
      const t = document.createElement('div'); t.className = 'es-etiket'; t.textContent = `Hedef ${HEDEF}°. Kol yalnız tam ileri ya da tam geri sürülebiliyor, ortası yok.`; kontrol.append(t);
    } else dugme(kontrol, 'Yeniden oynat', () => { devralT = 0; otoD = yeni(); yenile(); });
  }

  function kolCiz(c: CanvasRenderingContext2D, o: Ortak, cx: number, cy: number, r: number, th: number, u: number) {
    const R = o.R;
    c.strokeStyle = o.soluk; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r, Math.PI, 0); c.stroke();
    for (let a = 0; a <= 180; a += 30) { const x = Math.cos(Math.PI - (a * Math.PI) / 180), y = Math.sin(Math.PI - (a * Math.PI) / 180); c.beginPath(); c.moveTo(cx + x * r, cy - y * r); c.lineTo(cx + x * (r + 8), cy - y * (r + 8)); c.stroke(); yaziYaz(c, o, `${a}°`, cx + x * (r + 24), cy - y * (r + 20), o.soluk, 'center', 11); }
    // hedef
    const ht = (HEDEF * Math.PI) / 180;
    c.strokeStyle = R.y; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ht) * r, cy - Math.sin(ht) * r); c.stroke(); c.setLineDash([]);
    // kol (açı 0 = sağda)
    c.strokeStyle = o.metin; c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(th) * r * 0.92, cy - Math.sin(th) * r * 0.92); c.stroke(); c.lineCap = 'butt';
    c.beginPath(); c.arc(cx, cy, 14, 0, 7); c.fillStyle = '#243049'; c.fill(); c.strokeStyle = o.metin; c.lineWidth = 2; c.stroke();
    // sürücü oku
    if (Math.abs(u) > 0.05) { c.fillStyle = R.sonuc; const s = Math.sign(u); c.beginPath(); c.arc(cx, cy, r * 0.5, -th, -th - s * Math.min(1, Math.abs(u)) * 0.7, s > 0); c.strokeStyle = R.sonuc; c.lineWidth = 4; c.stroke(); }
    // yük
    yaziYaz(c, o, `yük torku ${fmt(yuk(d.t) / KGFCM, 1)} kgf·cm (kol aşağı çekiyor)`, cx, cy + 40, o.soluk, 'center', 12);
  }

  const sahne: Sahne = {
    kontrolKutusu: kontrol,
    fazDegisti(f) {
      faz = f; devralT = 0; otoD = yeni();
      if (f === 'devral' && el.t.length) elSon = { ...el };
      if (f !== 'gorev') { calisiyor = false; elU = 0; }
      kontrolKur(f);
    },
    adim(dt) {
      if (faz === 'gorev') {
        if (calisiyor) { adimla(d, dt, 'el', elU); el.t.push(d.t); el.aci.push(derece(d.th)); if (d.t >= T_GOREV) { calisiyor = false; bitti = true; elSon = { ...el }; } }
      } else { devralT += dt; adimla(otoD, dt, 'servo', 0); if (devralT > T_GOREV + 1) { devralT = 0; otoD = yeni(); } }
    },
    ciz(c, o, f) {
      const R = o.R;
      const x = f === 'gorev' ? d : otoD;
      const r = Math.min(140, o.h * 0.3);
      kolCiz(c, o, o.w * 0.26, o.h * 0.56, r, x.th, x.u);
      const seri = f === 'gorev'
        ? [{ ad: 'ben', renk: R.x, x: el.t, y: el.aci }]
        : [{ ad: 'ben (elle)', renk: R.x, x: elSon ? elSon.t : [0], y: elSon ? elSon.aci : [0], kesik: true }, { ad: 'servo', renk: R.y, x: oto.t, y: oto.aci, ata: devralT }];
      izCiz(c, o, [o.w * 0.54, 10, o.w * 0.46 - 6, o.h - 20], [...seri, { ad: 'hedef', renk: R.sonuc, x: [0, T_GOREV], y: [HEDEF, HEDEF], kesik: true, kalin: 1 }], T_GOREV, 180, { x: 's (yavaşlatılmış)', y: 'kol açısı (°)', xBirim: 1 }, f === 'devral' ? Math.min(devralT, T_GOREV) : undefined);
    },
    katmanlar: katmanlar(() => (faz === 'gorev' ? d : otoD)),
    hud(f) {
      const x = f === 'gorev' ? d : otoD;
      const hata = HEDEF - derece(x.th);
      const ort = (s: { t: number[]; aci: number[] } | null) => (s && s.t.length ? s.aci.filter((_, i) => s.t[i] > 4).reduce((a, b) => a + Math.abs(HEDEF - b), 0) / Math.max(1, s.aci.filter((_, i) => s.t[i] > 4).length) : NaN);
      return { aci: `${fmt(derece(x.th), 1)}°`, hata: `${fmt(hata, 1)}°`, yuk: `${fmt(yuk(x.t) / KGFCM, 1)} kgf·cm`, durum: f === 'gorev' ? (calisiyor ? `${fmt(T_GOREV - x.t, 0)} s kaldı` : bitti ? `ortalama hata ${fmt(ort(el), 1)}°` : 'hazır') : `servo ortalama hata ${fmt(ort({ t: oto.t, aci: oto.aci }), 1)}°` };
    },
    not(f) {
      if (f === 'gorev') return bitti ? `Süre bitti. Yük değişince kol kaydı ve sen onu iki uçlu sürücüyle ancak çırpınarak geri getirdin; aşağıda servo aynı yükü nasıl tutuyor, bak.` : `Gerçek hız ${K} kat yavaşlatılmış: ekranda 1 s, gerçekte ${fmt(1000 / K, 0)} ms. 5. ve 9,5. saniyelerde yük değişiyor.`;
      if (f === 'devral') return 'Servo kolun açısını potansiyometreyle okuyor, hedeften farkı sürücüye çeviriyor; fark küçüldükçe sürücü de küçülüyor. Yük ağırlaşınca hafif bir fark kalıyor ve sürücü o farkla yükü tutuyor.';
      return 'Yaklaştıkça servoyu, gövdesini, içindeki dişli ve potansiyometreyi, karbon izi ve izin içindeki taneleri görüyorsun. En altta açıyı okuyan gerilimin nereden geldiği var.';
    },
  };
  return sahne;
};

function katmanlar(durum: () => Durum): Katman[] {
  const kart: Katman = {
    ad: 'kart', fov: 0.08,
    ciz(c, u, t, o) {
      const p = u / 0.08, d = durum();
      c.fillStyle = '#0c1a16'; yuvarlak(c, -0.037 * p, -0.024 * p, 0.074 * p, 0.048 * p, 4); c.fill(); c.strokeStyle = o.cizgi; c.stroke();
      c.fillStyle = '#2d6cb5'; c.fillRect(-0.0114 * p, -0.0061 * p, 0.0228 * p, 0.0122 * p); c.strokeStyle = o.metin; c.lineWidth = 1.5; c.strokeRect(-0.0114 * p, -0.0061 * p, 0.0228 * p, 0.0122 * p);
      c.strokeStyle = '#e8e8e8'; c.lineWidth = 0.003 * p; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.0044 * p, 0); c.lineTo(-0.0044 * p + Math.cos(d.th) * 0.012 * p, -Math.sin(d.th) * 0.012 * p); c.stroke(); c.lineCap = 'butt';
      yaziYaz(c, o, 'SG90', 0.003 * p, 0, '#fff', 'center', 12);
      yaziYaz(c, o, 'baskı devre kartı (örnek yerleşim)', 0, -0.0275 * p, o.soluk, 'center', 11);
    },
  };
  const govde: Katman = {
    ad: 'gövde', fov: 0.03,
    ciz(c, u, t, o) {
      const p = u / 0.03, d = durum(), R = o.R;
      c.fillStyle = '#2d6cb5'; yuvarlak(c, -0.0114 * p, -0.0061 * p, 0.0228 * p, 0.0122 * p, 5); c.fill(); c.strokeStyle = o.metin; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#2d6cb5'; c.fillRect(-0.0165 * p, -0.0012 * p, 0.0051 * p, 0.0024 * p); c.fillRect(0.0114 * p, -0.0012 * p, 0.0051 * p, 0.0024 * p);
      c.fillStyle = '#e8e8e8'; c.beginPath(); c.arc(-0.0044 * p, 0, 0.0018 * p, 0, 7); c.fill();
      c.strokeStyle = '#e8e8e8'; c.lineWidth = 0.0028 * p; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.0044 * p, 0); c.lineTo(-0.0044 * p + Math.cos(d.th) * 0.0135 * p, -Math.sin(d.th) * 0.0135 * p); c.stroke(); c.lineCap = 'butt';
      yaziYaz(c, o, 'SG90 · 22,8 × 12,2 mm', 0.004 * p, 0.0095 * p, o.soluk, 'center', 11);
      yaziYaz(c, o, 'çıkış mili + kol', -0.0044 * p, -0.0105 * p, R.sonuc, 'center', 11);
      yaziYaz(c, o, '3 kablo: V_cc · GND · sinyal', 0.004 * p, 0.0125 * p, o.soluk, 'center', 11);
    },
  };
  const ic: Katman = {
    ad: 'iç yapı', fov: 0.02,
    ciz(c, u, t, o) {
      const p = u / 0.02, d = durum(), R = o.R;
      c.strokeStyle = o.metin; c.lineWidth = 2; yuvarlak(c, -0.0114 * p, -0.0061 * p, 0.0228 * p, 0.0122 * p, 5); c.stroke();
      // motor (sağda), dişliler, çıkış mili (solda) ve potansiyometre (milin altında)
      c.fillStyle = '#7e8798'; yuvarlak(c, 0.0035 * p, -0.0035 * p, 0.0065 * p, 0.0035 * p, 4); c.fill(); yaziYaz(c, o, 'DC motor', 0.0067 * p, -0.0016 * p, '#0c1a16', 'center', 11);
      const dis = (x: number, y: number, r: number, a: number, renk: string) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = renk; c.beginPath(); for (let k = 0; k < 16; k++) { const aa = (k / 16) * TAU2; c.lineTo(Math.cos(aa) * r * (k % 2 ? 0.86 : 1), Math.sin(aa) * r * (k % 2 ? 0.86 : 1)); } c.closePath(); c.fill(); c.restore(); };
      const th = d.th;
      dis(0.0028 * p, 0.0015 * p, 0.0022 * p, -th * 5, '#cbb06b'); dis(0.0004 * p, 0.0012 * p, 0.0028 * p, th * 3.5, '#b99a52'); dis(-0.0044 * p, 0, 0.0032 * p, -th, '#e8e8e8');
      yaziYaz(c, o, 'dişli takımı (motor hızlı, mil yavaş)', 0.0008 * p, -0.0045 * p, o.soluk, 'center', 11);
      // potansiyometre: milin üstünde iz ve fırça
      c.strokeStyle = R.aki; c.lineWidth = 0.0009 * p; c.beginPath(); c.arc(-0.0044 * p, 0, 0.0047 * p, Math.PI * 0.9, Math.PI * 0.1 + Math.PI * 2 * 0 , true); c.stroke();
      c.strokeStyle = R.sonuc; c.lineWidth = 3; c.beginPath(); c.moveTo(-0.0044 * p, 0); c.lineTo(-0.0044 * p + Math.cos(th) * 0.0052 * p, -Math.sin(th) * 0.0052 * p); c.stroke();
      yaziYaz(c, o, 'potansiyometre izi + fırça', -0.0075 * p, 0.0055 * p, R.sonuc, 'center', 11);
      yaziYaz(c, o, 'kontrol kartı', 0.0075 * p, 0.0048 * p, o.soluk, 'center', 11);
    },
  };
  const TAU2 = Math.PI * 2;
  const iz: Katman = {
    ad: 'karbon iz', fov: 3e-3,
    ciz(c, u, t, o) {
      const p = u / 3e-3, d = durum(), R = o.R;
      const frac = sinirla(d.th / Math.PI, 0, 1);
      // iz: yatay şerit, soldan sağa potansiyel V_cc → GND (renk)
      const W = u * 0.92, X0 = -W / 2, H = u * 0.16;
      for (let k = 0; k < 80; k++) { c.fillStyle = `hsl(${30 + 15 * (1 - k / 79)}, 70%, ${18 + 40 * (1 - k / 79)}%)`; c.fillRect(X0 + (k / 80) * W, -H / 2, W / 80 + 1, H); }
      c.strokeStyle = o.metin; c.lineWidth = 1; c.strokeRect(X0, -H / 2, W, H);
      const xf = X0 + frac * W;
      c.strokeStyle = R.sonuc; c.lineWidth = 4; c.beginPath(); c.moveTo(xf, -H / 2 - 40); c.lineTo(xf, -H / 2 + 2); c.stroke();
      yaziYaz(c, o, `fırça: açı ${fmt(derece(d.th), 0)}° → ${fmt(VCC * (1 - frac), 2)} V`, xf, -H / 2 - 52, R.sonuc, 'center', 12);
      yaziYaz(c, o, `${VCC} V`, X0, H / 2 + 14, o.soluk, 'left', 11); yaziYaz(c, o, '0 V', X0 + W, H / 2 + 14, o.soluk, 'right', 11);
      yaziYaz(c, o, 'iz boyunca gerilim düzgün düşüyor; fırça hangi noktaya dokunursa o gerilimi okuyor', 0, H / 2 + 40, '#fff', 'center', 11);
      void p;
    },
  };
  const film: Katman = {
    ad: 'film kesiti', fov: 2e-4,
    ciz(c, u, t, o) {
      const rnd = tohum(21);
      const R = o.R;
      c.fillStyle = '#3a3f4f'; c.fillRect(-u / 2, 0.05 * u, u, u * 0.45);
      c.fillStyle = '#1b1b1b'; c.fillRect(-u / 2, -0.1 * u, u, 0.15 * u);
      for (let k = 0; k < 150; k++) { const g0 = 40 + ((rnd() * 40) | 0); c.fillStyle = `rgb(${g0},${g0},${g0 + 6})`; c.beginPath(); c.arc((rnd() - 0.5) * u, -0.1 * u + rnd() * 0.15 * u, 4 + rnd() * 5, 0, 7); c.fill(); }
      c.fillStyle = R.sonuc; c.beginPath(); c.moveTo(0, -0.1 * u); c.lineTo(-18, -0.3 * u); c.lineTo(18, -0.3 * u); c.closePath(); c.fill();
      yaziYaz(c, o, 'fırça ucu', 0, -0.33 * u, R.sonuc, 'center', 11);
      yaziYaz(c, o, 'karbon film (≈ 10 µm)', -u * 0.3, -0.18 * u + 80, '#fff', 'center', 11);
      yaziYaz(c, o, 'taban (yalıtkan)', -u * 0.3, 0.28 * u, o.soluk, 'center', 11);
    },
  };
  const tane: Katman = {
    ad: 'karbon taneleri', fov: 3e-5,
    ciz(c, u, t, o) {
      const rnd = tohum(33);
      const R = o.R;
      const n = 90;
      const gr: { x: number; y: number; r: number }[] = [];
      for (let k = 0; k < n; k++) gr.push({ x: (rnd() - 0.5) * u * 1.1, y: (rnd() - 0.5) * u * 1.1, r: u * (0.03 + rnd() * 0.035) });
      // potansiyel: sol uç yüksek, sağ uç alçak (iz boyunca doğrusal)
      for (const g of gr) { const v = 0.5 - g.x / (u * 1.1); c.fillStyle = `hsl(${30 + 15 * v}, 60%, ${16 + 40 * v}%)`; c.beginPath(); c.arc(g.x, g.y, g.r, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.stroke(); }
      // elektronlar alanın tersine akar: tanelerin arasından sağdan sola atlıyor
      c.fillStyle = R.aki;
      for (let k = 0; k < 60; k++) { const ph = (t * 0.25 + rnd()) % 1; const x = u * 0.5 - ph * u; const y = (rnd() - 0.5) * u + Math.sin(ph * 14 + k) * 8; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
      c.strokeStyle = R.sonuc; c.lineWidth = 3; c.beginPath(); c.moveTo(u * 0.3, u * 0.46); c.lineTo(-u * 0.3, u * 0.46); c.stroke();
      yaziYaz(c, o, 'alan: yüksek → alçak potansiyel', 0, u * 0.40, R.sonuc, 'center', 11);
      yaziYaz(c, o, 'elektronlar tanelerin arasından atlayarak alana karşı akıyor; her sıçrama enerji harcıyor = direnç', 0, -u * 0.46, '#fff', 'center', 11);
    },
  };
  return [kart, govde, ic, iz, film, tane];
}
