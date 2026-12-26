// RÖLE SAHNESİ (v0.55.0). Songle SRD-05VDC-SL-C. Hesap: ../eyleyici-fizik.ts (roleDongu).
// 1 Görev   : küçük devrenin anahtarını elinle tut, bırak; bobinin geri tepmesini diyotla yakala.
// 2 Devralma: aynı darbe, bu kez diyot (1N4007) ve 12 V Zener'li hat; iki iz üst üste, bedeli kontağın açılma süresi.
// 3 İçine in: kart → kabuk → iç yapı → sargı → tel → tane → kafes. Son katta geri tepmenin nedeni: elektronlar akmaya devam ediyor.
import { dugme, fmt, type Katman, type Ortak, type Sahne, type SahneFabrikasi, type Faz } from './cerceve';
import { telKatmanlari } from './ortak-katman';
import { izCiz, yaziYaz, bobinCiz, diyotCiz, yuvarlak, tohum } from './ortak-ciz';
import { ROLE, roleDongu, roleSureleri, roleL, roleCekmeAkimi, voltYaz, akimYaz, sinirla, type RoleDevre, type RoleSonuc } from '../eyleyici-fizik.ts';

const K = 400; // yavaşlatma: ekranda 1 s = gerçekte 2,5 ms
const VS = ROLE.Vanma;
const T_KAPA_UZUN = 0.03;
const T_SONRA = 0.014;

type Yerlesim = 'yok' | 'dogru' | 'ters';

export const roleSahnesi: SahneFabrikasi = ({ kontrol, yenile, ortak }) => {
  // ---------- durum ----------
  let yerlesim: Yerlesim = 'yok';
  let basili = false;
  let yandi = false;
  let tReal = 0; // gerçek zaman (s), 0 = bastığım an
  let tBirak = -1; // bıraktığım gerçek an
  let sonuc: RoleSonuc | null = null;
  let tutulanVeri: { yerlesim: Yerlesim; sonuc: RoleSonuc; tr: number } | null = null; // son denememin izi
  let oynat = true;
  let devralT = 0;
  let icDevre: RoleDevre = 'yok';
  let faz: Faz = 'gorev';
  const uzun = roleDongu(VS, 'yok', T_KAPA_UZUN, T_KAPA_UZUN);
  const cache = new Map<string, RoleSonuc>();
  const sim = (d: RoleDevre) => {
    const k = d;
    if (!cache.has(k)) cache.set(k, roleDongu(VS, d, 6e-3, 16e-3));
    return cache.get(k)!;
  };
  const devreOf = (y: Yerlesim): RoleDevre => (y === 'dogru' ? 'diyot' : 'yok');
  const idx = (t: number) => Math.max(0, Math.min(uzun.t.length - 1, Math.round(t / 2e-6)));

  // ---------- kontroller ----------
  const kutu = kontrol;
  let tus: HTMLButtonElement | null = null;
  const yerBtn: Partial<Record<Yerlesim, HTMLButtonElement>> = {};
  const devBtn: Partial<Record<RoleDevre, HTMLButtonElement>> = {};
  function kontrolKur(f: Faz) {
    kutu.replaceChildren();
    tus = null;
    if (f === 'gorev') {
      const t = dugme(kutu, 'Anahtarı basılı tut (Boşluk)', () => {});
      t.classList.add('es-buyuk');
      tus = t;
      const bas = (e: Event) => { e.preventDefault(); bas1(); };
      const birak = (e: Event) => { e.preventDefault(); birak1(); };
      t.addEventListener('pointerdown', bas);
      t.addEventListener('pointerup', birak);
      t.addEventListener('pointerleave', () => { if (basili) birak1(); });
      t.addEventListener('pointercancel', () => { if (basili) birak1(); });
      t.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) bas1(); } });
      t.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); birak1(); } });
      const etiket = document.createElement('div');
      etiket.className = 'es-etiket';
      etiket.textContent = 'Diyodu nereye takarsın?';
      kutu.append(etiket);
      for (const [y, ad] of [['yok', 'Diyot yok'], ['dogru', 'Bobine paralel, çizgi + uçta'], ['ters', 'Bobine paralel, çizgi toprak uçta']] as [Yerlesim, string][]) {
        yerBtn[y] = dugme(kutu, ad, () => { if (basili) return; yerlesim = y; sifirla(); yenile(); });
      }
      dugme(kutu, 'Yenisini tak', () => { yandi = false; sifirla(); yenile(); }, { ad: 'yeni' });
    } else if (f === 'devral') {
      for (const [d, ad] of [['diyot', '1N4007'], ['zener', '1N4007 + 12 V Zener']] as [RoleDevre, string][]) { devBtn[d] = dugme(kutu, ad, () => {}); devBtn[d]!.style.display = 'none'; }
      dugme(kutu, 'Yeniden oynat', () => { devralT = 0; oynat = true; yenile(); });
    } else {
      for (const [d, ad] of [['yok', 'Diyot yok'], ['diyot', '1N4007'], ['zener', 'Zener 12 V']] as [RoleDevre, string][]) {
        devBtn[d] = dugme(kutu, ad, () => { icDevre = d; devralT = 0; yenile(); });
      }
    }
    guncelleDugme();
  }
  function guncelleDugme() {
    for (const [y, b] of Object.entries(yerBtn)) b!.setAttribute('aria-pressed', String(y === yerlesim));
    for (const [d, b] of Object.entries(devBtn)) b!.setAttribute('aria-pressed', String(d === icDevre));
    const yeni = kutu.querySelector<HTMLButtonElement>('[data-ad="yeni"]');
    if (yeni) yeni.hidden = !yandi;
    if (tus) tus.disabled = yandi;
  }
  function sifirla() {
    basili = false; tReal = 0; tBirak = -1; sonuc = null; devralT = 0;
    guncelleDugme();
  }
  function bas1() {
    if (yandi || basili || (sonuc && tReal < tBirak + T_SONRA)) return;
    sifirla(); basili = true; tReal = 0; oynat = true;
    if (!animKapali()) { /* süre adim'da ilerler */ }
    yenile();
  }
  function birak1() {
    if (!basili) return;
    basili = false;
    tBirak = Math.max(tReal, 0.5e-3);
    if (animKapali()) tBirak = 4e-3;
    const d = yerlesim === 'dogru' ? 'diyot' : 'yok';
    sonuc = roleDongu(VS, d, tBirak, tBirak + T_SONRA);
    tReal = tBirak;
    if (animKapali()) { tReal = tBirak + T_SONRA; }
    bitti();
    yenile();
  }
  const animKapali = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function bitti() {
    if (!sonuc) return;
    tutulanVeri = { yerlesim, sonuc, tr: tBirak };
    if (sonuc.Vtepe >= ROLE.Vkir - 0.5 && tReal >= tBirak + T_SONRA - 1e-9) yandi = yandi || false;
  }
  const yanmaKontrol = () => { if (sonuc && tReal > tBirak + 1.5e-3 && sonuc.Vtepe >= ROLE.Vkir - 0.5 && !yandi) { yandi = true; guncelleDugme(); } };

  // ---------- anlık değerler ----------
  function an(): { t: number; i: number; v: number; x: number; kaynakKisa: boolean } {
    if (faz === 'gorev') {
      if (basili) { const k = idx(tReal); return { t: tReal, i: uzun.i[k], v: 0, x: uzun.x[k], kaynakKisa: yerlesim === 'ters' }; }
      if (sonuc) { const t = tReal - 0; const k = Math.max(0, Math.min(sonuc.t.length - 1, Math.round(t / 2e-6))); return { t, i: sonuc.i[k], v: sonuc.v[k], x: sonuc.x[k], kaynakKisa: false }; }
      return { t: 0, i: 0, v: 0, x: 0, kaynakKisa: false };
    }
    const s = sim(faz === 'ic' ? icDevre : 'diyot');
    const k = Math.max(0, Math.min(s.t.length - 1, Math.round(devralT / 2e-6)));
    return { t: devralT, i: s.i[k], v: s.v[k], x: s.x[k], kaynakKisa: false };
  }

  // ---------- çizim: devre ----------
  function devreCiz(c: CanvasRenderingContext2D, o: Ortak, f: Faz) {
    const { R, w } = o;
    const a = an();
    const xB = w * 0.16, xBob = w * 0.4, xD = w * 0.58, xSag = w * 0.7;
    const yUst = 60, yAlt = 270, ySw = 190;
    c.lineWidth = 2; c.lineJoin = 'round';
    const tel = (x1: number, y1: number, x2: number, y2: number, ak = 0) => {
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
      c.strokeStyle = ak > 0.05 ? R.aki : o.soluk; c.lineWidth = 2; c.globalAlpha = ak > 0.05 ? 0.35 + 0.65 * Math.min(1, ak) : 1; c.stroke(); c.globalAlpha = 1;
    };
    const ak = a.i / roleCekmeAkimi();
    // küçük devre
    tel(xB, yUst, xBob, yUst, ak); tel(xBob, yUst, xSag, yUst, ak > 0 ? 0 : 0);
    tel(xB, yUst, xB, 100, ak); tel(xB, 130, xB, yAlt, ak);
    tel(xB, yAlt, xSag, yAlt, ak);
    c.strokeStyle = o.soluk; c.beginPath(); c.moveTo(xB - 14, 100); c.lineTo(xB + 14, 100); c.stroke(); c.beginPath(); c.moveTo(xB - 8, 130); c.lineTo(xB + 8, 130); c.stroke();
    yaziYaz(c, o, `${VS} V`, xB + 20, 115, R.gradyan);
    // bobin
    tel(xBob, yUst, xBob, 100, ak); tel(xBob, 195, xBob, yAlt - 80, ak);
    bobinCiz(c, xBob, 90, 200, R.rotasyonel, 5);
    yaziYaz(c, o, 'bobin 70 Ω, ≈ 0,06–0,13 H', xBob + 24, 145, R.rotasyonel);
    // anahtar (BC547)
    const yS1 = yAlt - 80, yS2 = yAlt;
    tel(xBob, 200, xBob, yS1, ak);
    const kapali = basili || (!sonuc ? false : tReal < tBirak);
    c.strokeStyle = yandi ? R.sonuc : o.metin; c.lineWidth = 3;
    c.beginPath(); c.moveTo(xBob, yS1); c.lineTo(xBob, yS1 + 14); c.stroke();
    c.beginPath(); c.moveTo(xBob, yS2); c.lineTo(xBob, yS2 - 14); c.stroke();
    c.beginPath(); c.moveTo(xBob, yS1 + 14); c.lineTo(kapali ? xBob : xBob + 22, kapali ? yS2 - 14 : yS2 - 34); c.stroke();
    c.fillStyle = o.metin; c.beginPath(); c.arc(xBob, yS1 + 14, 3, 0, 7); c.arc(xBob, yS2 - 14, 3, 0, 7); c.fill();
    yaziYaz(c, o, yandi ? 'BC547 yandı' : 'BC547 (anahtar)', xBob + 28, yS1 + 28, yandi ? R.sonuc : o.soluk);
    // diyot
    if (yerlesim !== 'yok' && f === 'gorev') {
      tel(xBob, yUst, xD, yUst); tel(xD, yUst, xD, 130); tel(xD, 170, xD, yS1 + 14 + 0, 0); tel(xD, yS1 + 14, xBob, yS1 + 14);
      diyotCiz(c, xD, 150, yerlesim === 'dogru' ? -1 : 1, yerlesim === 'dogru' ? R.y : R.x, 12);
      yaziYaz(c, o, yerlesim === 'dogru' ? '1N4007' : 'ters takılı', xD + 22, 150, yerlesim === 'dogru' ? R.y : R.x);
    } else if (f !== 'gorev') {
      tel(xBob, yUst, xD, yUst); tel(xD, yUst, xD, 130); tel(xD, 170, xD, yS1 + 14); tel(xD, yS1 + 14, xBob, yS1 + 14);
      diyotCiz(c, xD, 150, -1, R.y, 12);
    }
    // düğüm gerilimi etiketi
    yaziYaz(c, o, `düğüm: ${voltYaz(Math.max(a.v, a.i > 1e-4 && !basili && sonuc ? 0 : 0))}`, xBob - 20, yS1 - 12, R.secili, 'right');
    // büyük devre: kontak ve lamba
    const xs = w * 0.76, xe = w - 54;
    yaziYaz(c, o, 'büyük devre', xs, 30, o.soluk);
    const kap = a.x > 0.98;
    c.strokeStyle = o.soluk; c.lineWidth = 2;
    c.beginPath(); c.moveTo(xs, 60); c.lineTo(xs, 100); c.stroke();
    c.beginPath(); c.moveTo(xs, 170); c.lineTo(xs, yAlt); c.lineTo(xe, yAlt); c.lineTo(xe, 190); c.stroke();
    c.beginPath(); c.moveTo(xe, 60); c.lineTo(xs, 60); c.stroke();
    // kontak
    c.strokeStyle = kap ? R.sonuc : o.metin; c.lineWidth = 3;
    c.beginPath(); c.moveTo(xs, 100); c.lineTo(xs, 110); c.stroke();
    c.beginPath(); c.moveTo(xs, 110); c.lineTo(xs + 28 * (1 - 0.88 * a.x) * 0.0 + (kap ? 0 : 26), kap ? 150 : 118 + (1 - a.x) * 0); c.stroke();
    c.beginPath(); c.moveTo(xs, 150); c.lineTo(xs, 170); c.stroke();
    yaziYaz(c, o, 'kontak', xs + 14, 175, o.soluk);
    // lamba
    c.strokeStyle = o.soluk; c.lineWidth = 2;
    c.beginPath(); c.moveTo(xe, 60); c.lineTo(xe, 100); c.stroke();
    const parla = kap ? 1 : 0;
    c.beginPath(); c.arc(xe, 145, 22, 0, 7);
    if (parla) { const g = c.createRadialGradient(xe, 145, 2, xe, 145, 46); g.addColorStop(0, R.sonuc); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(xe - 50, 95, 100, 100); }
    c.strokeStyle = parla ? R.sonuc : o.soluk; c.stroke();
    c.beginPath(); c.moveTo(xe - 15, 130); c.lineTo(xe + 15, 160); c.moveTo(xe + 15, 130); c.lineTo(xe - 15, 160); c.stroke();
    yaziYaz(c, o, '30 V lamba', xe, 38, o.soluk, 'center');
    if (a.kaynakKisa && basili) { yaziYaz(c, o, 'Diyot ters: 5 V doğrudan toprağa akıyor, kaynak kısa devre.', w * 0.5, 305, R.x, 'center', 12); }
  }

  function izler(c: CanvasRenderingContext2D, o: Ortak, kutuY: number, f: Faz) {
    const { R } = o;
    if (f !== 'gorev') return;
    const s = sonuc;
    const sv = [] as { ad: string; renk: string; x: number[]; y: number[]; ata?: number }[];
    const si = [] as { ad: string; renk: string; x: number[]; y: number[]; ata?: number }[];
    if (basili) si.push({ ad: 'bobin akımı', renk: R.aki, x: uzun.t, y: uzun.i.map((v) => v * 1000), ata: tReal });
    if (s) {
      sv.push({ ad: 'düğüm gerilimi', renk: R.z, x: s.t, y: s.v, ata: tReal });
      si.push({ ad: 'bobin akımı', renk: R.aki, x: s.t, y: s.i.map((v) => v * 1000), ata: tReal });
    }
    const xMax = basili ? 0.02 : Math.max(0.012, s ? s.t[s.t.length - 1] : 0.012);
    const h = o.h - kutuY - 4;
    izCiz(c, o, [0, kutuY, o.w * 0.5, h], sv, xMax, 55, { x: 'ms', y: 'düğüm gerilimi (V)', xBirim: 1000 });
    izCiz(c, o, [o.w * 0.5, kutuY, o.w * 0.5, h], si, xMax, 80, { x: 'ms', y: 'bobin akımı (mA)', xBirim: 1000 });
    if (!basili && !s) yaziYaz(c, o, 'Anahtarı basılı tut, sonra bırak: izler burada çizilecek.', o.w * 0.5, kutuY + h * 0.5, o.soluk, 'center', 13);
  }

  // ---------- 2. faz: üst üste iki iz ----------
  function devralCiz(c: CanvasRenderingContext2D, o: Ortak) {
    const { R, w } = o;
    const a = sim('yok'), b = sim('diyot'), z = sim('zener');
    const el = tutulanVeri ? tutulanVeri.sonuc : a;
    const elAd = tutulanVeri ? (tutulanVeri.yerlesim === 'dogru' ? 'benim diyodum' : tutulanVeri.yerlesim === 'ters' ? 'benim (ters takılı)' : 'benim (diyotsuz)') : 'diyotsuz';
    const elT = tutulanVeri ? tutulanVeri.tr : 6e-3;
    // el izinin zamanını kapama anına göre kaydır: karşılaştırma için 6 ms'e hizalanır
    const kaydir = 6e-3 - elT;
    const seri = [
      { ad: elAd, renk: R.x, x: el.t.map((t) => t + kaydir), y: el.v, kesik: true, ata: devralT },
      { ad: '1N4007', renk: R.y, x: b.t, y: b.v, ata: devralT },
      { ad: '+ 12 V Zener', renk: R.kisit, x: z.t, y: z.v, ata: devralT },
    ];
    izCiz(c, o, [0, 0, w * 0.6, 270], seri, 0.016, 55, { x: 'ms', y: 'düğüm gerilimi (V)', xBirim: 1000 }, Math.min(devralT, 0.016));
    // kontak
    const seri2 = [
      { ad: elAd, renk: R.x, x: el.t.map((t) => t + kaydir), y: el.x.map((x) => x * 100), kesik: true, ata: devralT },
      { ad: '1N4007', renk: R.y, x: b.t, y: b.x.map((x) => x * 100), ata: devralT },
      { ad: '+ Zener', renk: R.kisit, x: z.t, y: z.x.map((x) => x * 100), ata: devralT },
    ];
    izCiz(c, o, [w * 0.6 + 10, 0, w * 0.4 - 10, 270], seri2, 0.016, 100, { x: 'ms', y: 'kontağın kapalılığı (%)', xBirim: 1000 }, Math.min(devralT, 0.016));
    // alt satır: sonuçlar
    const sA = roleSureleri(a), sB = roleSureleri(b), sZ = roleSureleri(z);
    const y0 = 305;
    const sat = (ad: string, s: ReturnType<typeof roleSureleri>, r: RoleSonuc, renk: string, i: number) => {
      const y = y0 + i * 40;
      c.fillStyle = renk; c.fillRect(14, y - 5, 14, 3);
      yaziYaz(c, o, ad, 36, y - 4, renk, 'left', 12);
      yaziYaz(c, o, `en yüksek düğüm gerilimi ${voltYaz(r.Vtepe)}  ·  kontak ${fmt(s.birakma * 1000, 2)} ms'de açıldı`, 36, y + 14, o.metin, 'left', 12);
    };
    sat(elAd, sA, el, R.x, 0);
    sat('1N4007', sB, b, R.y, 1);
    sat('1N4007 + 12 V Zener', sZ, z, R.kisit, 2);
    yaziYaz(c, o, `Yavaşlatma ×${K}: ekranda 1 s, gerçekte ${fmt(1000 / K, 1)} ms.`, o.w - 14, o.h - 14, o.soluk, 'right', 11);
  }

  const sahne: Sahne = {
    kontrolKutusu: kutu,
    fazDegisti(f) {
      faz = f;
      if (f !== 'gorev') { oynat = true; devralT = 0; basili = false; }
      kontrolKur(f);
    },
    adim(dt) {
      if (faz === 'gorev') {
        if (basili) { tReal += dt / K; if (tReal > T_KAPA_UZUN - 1e-3) birak1(); }
        else if (sonuc && tReal < tBirak + T_SONRA) { tReal += dt / K; if (tReal >= tBirak + T_SONRA) { tReal = tBirak + T_SONRA - 1e-9; bitti(); } yanmaKontrol(); }
        else yanmaKontrol();
      } else if (oynat) {
        devralT += dt / K;
        if (devralT > 0.016 + 0.0035) devralT = faz === 'ic' ? 0 : 0.016;
      }
    },
    ciz(c, o, f) {
      if (f === 'gorev') { devreCiz(c, o, f); izler(c, o, 312, f); }
      else { devralCiz(c, o); }
    },
    katmanlar: katmanlar(() => ({ ...an(), devre: icDevre, sim: sim(icDevre), t: devralT }), () => (faz === 'ic' ? icDevre : 'diyot')),
    hud(f) {
      if (f === 'gorev') {
        const a = an();
        const s = sonuc;
        return {
          i: akimYaz(a.i), v: voltYaz(a.v), tepe: s ? voltYaz(Math.max(...s.v.slice(0, Math.round(Math.min(tReal, s.t[s.t.length - 1]) / 2e-6)))) : '—',
          durum: yandi ? 'BC547 yandı: V_CEO 45 V aşıldı' : basili ? 'bobin dolıyor' : s ? 'bıraktım' : 'hazır',
          kontak: a.x > 0.98 ? 'kapalı' : a.x > 0.02 ? 'hareket ediyor' : 'açık',
        };
      }
      const a = an();
      return { i: akimYaz(a.i), v: voltYaz(a.v), tepe: '—', durum: faz === 'ic' ? { yok: 'diyot yok', diyot: '1N4007', zener: '1N4007 + Zener 12 V' }[icDevre] : 'iki iz üst üste', kontak: a.x > 0.98 ? 'kapalı' : a.x > 0.02 ? 'hareket ediyor' : 'açık' };
    },
    not(f) {
      if (f === 'gorev') {
        if (yandi) return 'Anahtar transistörü 45 V\'tan fazlasını görünce yandı. "Yenisini tak"a bas ve diyodu çizgisi + uçta olacak biçimde bobine paralel tak.';
        if (basili) return `Bobine ${VS} V uygulanıyor; akım ${fmt(roleCekmeAkimi() * 1000, 0)} mA'e gelince armatür çekiliyor, kontak kapanıyor ve lamba yanıyor. Bırakınca ne olacağını düşün.`;
        if (sonuc) return `Bobin akımı kesilemedi: düğüm gerilimi ${voltYaz(sonuc.Vtepe)}'a çıktı. ${sonuc.Vtepe < 10 ? 'Diyot akımı bobinin içinde döndürdü.' : 'Akımın gidecek yeri yoktu, düğüm yükseldi, kıran yer sınırı aştı.'}`;
        return 'Anahtarı basılı tut, sonra bırak. Bobin akımı bir anda sıfıra inmeyi sevmez.';
      }
      if (f === 'devral') return `Aynı ${fmt(6, 0)} ms'lik darbe, bu kez diyot yakalıyor. Bedel: bobin akımı daha yavaş söndüğü için kontak daha geç açılıyor.`;
      return 'Yaklaştıkça önce kartı, sonra rölenin kabuğunu ve iç yapısını, en sonunda telin içindeki elektronları görüyorsun.';
    },
    temizle() { /* dinleyiciler düğmelerle birlikte sayfadan gider */ },
  };
  return sahne;
};

// ================================================================ KATMANLAR
interface An { t: number; i: number; v: number; x: number; devre: RoleDevre; sim: RoleSonuc }

function katmanlar(durum: () => An, _d: () => RoleDevre): Katman[] {
  const mm = (fov: number, u: number) => u / fov; // px/m
  const kart: Katman = {
    ad: 'kart', fov: 0.08,
    ciz(c, u, t, o) {
      const p = mm(0.08, u);
      const R = o.R;
      c.fillStyle = '#0c1a16'; yuvarlak(c, -0.037 * p, -0.024 * p, 0.074 * p, 0.048 * p, 4); c.fill();
      c.strokeStyle = o.cizgi; c.lineWidth = 1; c.stroke();
      // izler
      c.strokeStyle = R.aki; c.globalAlpha *= 0.5; c.lineWidth = Math.max(1.5, 0.0007 * p);
      c.beginPath(); c.moveTo(-0.03 * p, -0.012 * p); c.lineTo(-0.0095 * p, -0.012 * p); c.moveTo(-0.03 * p, 0.012 * p); c.lineTo(-0.0095 * p, 0.012 * p); c.moveTo(0.0095 * p, -0.006 * p); c.lineTo(0.03 * p, -0.006 * p); c.moveTo(0.0095 * p, 0.006 * p); c.lineTo(0.03 * p, 0.006 * p); c.stroke();
      c.globalAlpha *= 2;
      // röle gövdesi 19 x 15,5 mm
      c.fillStyle = '#243049'; c.fillRect(-0.0095 * p, -0.00775 * p, 0.019 * p, 0.0155 * p);
      c.strokeStyle = o.metin; c.lineWidth = 1.5; c.strokeRect(-0.0095 * p, -0.00775 * p, 0.019 * p, 0.0155 * p);
      // BC547 (TO-92, ≈ 4,8 mm)
      c.fillStyle = '#10151f'; c.beginPath(); c.arc(-0.024 * p, 0.0, 0.0024 * p, 0, 7); c.fill(); c.strokeStyle = o.soluk; c.stroke();
      // 1N4007 (axial, ≈ 5 x 2,7 mm)
      c.fillStyle = '#1b1b1b'; c.fillRect(0.016 * p, 0.016 * p, 0.005 * p, 0.0027 * p);
      c.fillStyle = o.metin; c.fillRect(0.0204 * p, 0.016 * p, 0.0006 * p, 0.0027 * p);
      yaziYaz(c, o, 'röle', 0, 0, o.metin, 'center', 13);
      yaziYaz(c, o, 'BC547', -0.024 * p, 0.0085 * p, o.soluk, 'center', 11);
      yaziYaz(c, o, '1N4007', 0.0185 * p, 0.0225 * p, o.soluk, 'center', 11);
      yaziYaz(c, o, 'baskı devre kartı (örnek yerleşim)', 0, -0.0275 * p, o.soluk, 'center', 11);
    },
  };
  const kabuk: Katman = {
    ad: 'kabuk', fov: 0.028,
    ciz(c, u, t, o) {
      const p = mm(0.028, u);
      const R = o.R;
      const W = 0.019 * p, H = 0.0155 * p;
      c.fillStyle = '#243049'; yuvarlak(c, -W / 2, -H / 2, W, H, 4); c.fill();
      c.strokeStyle = o.metin; c.lineWidth = 2; c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(-W / 2 + 6, -H / 2 + 6, W - 12, H - 12);
      yaziYaz(c, o, 'SRD-05VDC-SL-C', 0, -0.0025 * p, o.metin, 'center', 14);
      yaziYaz(c, o, '10A 250VAC · 10A 30VDC', 0, 0.0008 * p, o.soluk, 'center', 11);
      yaziYaz(c, o, '5 V bobin · 70 Ω', 0, 0.0035 * p, o.soluk, 'center', 11);
      // bacaklar
      const pin = (x: number, y: number, ad: string) => { c.fillStyle = R.sonuc; c.fillRect(x - 3, y - 3, 6, 6); yaziYaz(c, o, ad, x, y + (y > 0 ? 14 : -14), o.soluk, 'center', 11); };
      pin(-0.0075 * p, H / 2 + 8, 'A1'); pin(0.0075 * p, H / 2 + 8, 'A2');
      pin(-0.006 * p, -H / 2 - 8, 'NC'); pin(0.0, -H / 2 - 8, 'COM'); pin(0.006 * p, -H / 2 - 8, 'NO');
      yaziYaz(c, o, '19 × 15,5 mm gövde', 0, H / 2 + 36, o.soluk, 'center', 11);
    },
  };
  const ic: Katman = {
    ad: 'iç yapı', fov: 0.018,
    ciz(c, u, t, o) {
      const d = durum();
      const p = mm(0.018, u);
      const R = o.R;
      const b = sinirla((roleL(d.x) * d.i) / (ROLE.Lk * ROLE.Vanma / ROLE.R * 1.0), 0, 1.3);
      // taban
      c.fillStyle = '#18202f'; c.fillRect(-0.0095 * p, -0.0077 * p, 0.019 * p, 0.0155 * p);
      // sargı: x boyunca
      const sx0 = -0.0075 * p, sx1 = 0.0005 * p, sy = 0.0042 * p;
      c.fillStyle = '#b87333';
      c.fillRect(sx0, -sy, sx1 - sx0, 2 * sy);
      c.strokeStyle = '#6b3f12'; c.lineWidth = 1;
      for (let k = 0; k <= 22; k++) { const x = sx0 + (k / 22) * (sx1 - sx0); c.beginPath(); c.moveTo(x, -sy); c.lineTo(x, sy); c.stroke(); }
      // çekirdek (demir)
      c.fillStyle = '#7d8aa5'; c.fillRect(-0.0082 * p, -0.0011 * p, 0.0152 * p, 0.0022 * p);
      // boşluk ve armatür
      const aralik = (1 - d.x) * 0.0012 * p + 0.0002 * p;
      const ax = 0.0068 * p + aralik;
      c.fillStyle = '#9aa7c2'; c.fillRect(ax, -0.0058 * p, 0.0012 * p, 0.0116 * p);
      // manyetik akı: çekirdek → boşluk → armatür → dönüş
      c.strokeStyle = R.rotasyonel; c.lineWidth = 2; c.globalAlpha *= 0.15 + 0.85 * Math.min(1, b);
      for (const m of [1, 2]) {
        const yy = 0.0075 * p * (m / 2) + 0.0035 * p;
        c.beginPath(); c.moveTo(0.0068 * p, -0.0004 * p * m); c.lineTo(ax, -0.0004 * p * m); c.lineTo(ax + 0.0006 * p, -yy); c.lineTo(-0.0079 * p, -yy); c.lineTo(-0.0079 * p, -0.0011 * p); c.stroke();
        c.beginPath(); c.moveTo(0.0068 * p, 0.0004 * p * m); c.lineTo(ax, 0.0004 * p * m); c.lineTo(ax + 0.0006 * p, yy); c.lineTo(-0.0079 * p, yy); c.lineTo(-0.0079 * p, 0.0011 * p); c.stroke();
      }
      c.globalAlpha = 1;
      // kontak lamel + NO / NC
      const lx = ax + 0.0012 * p;
      c.strokeStyle = d.x > 0.98 ? R.sonuc : o.metin; c.lineWidth = 3;
      c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx + 0.0035 * p, 0); c.stroke();
      c.fillStyle = R.sonuc; c.fillRect(lx + 0.0025 * p, -0.0016 * p, 0.0012 * p, 0.0012 * p);
      yaziYaz(c, o, 'sargı (bakır)', (sx0 + sx1) / 2, -sy - 12, R.aki, 'center', 11);
      yaziYaz(c, o, 'demir çekirdek', -0.0012 * p, 0.0011 * p + 22, R.rotasyonel, 'center', 11);
      yaziYaz(c, o, 'armatür', ax + 0.0006 * p, -0.0058 * p - 12, R.sonuc, 'center', 11);
      yaziYaz(c, o, `hava aralığı ≈ ${fmt((1 - d.x) * 0.5 + 0.1, 2)} mm`, ax - 20, 0.0062 * p + 8, o.soluk, 'center', 11);
      yaziYaz(c, o, 'akı ∝ L(x)·i', 0.0, 0.0072 * p, R.rotasyonel, 'center', 11);
    },
  };
  const [sargi, tel, tane] = telKatmanlari(() => ({ i: durum().i, imax: ROLE.Vanma / ROLE.R, ad: 'bobin teli' }));
  const kafes: Katman = {
    ad: 'kafes', fov: 1.2e-8,
    ciz(c, u, t, o) {
      const d = durum();
      const R = o.R;
      const a = 0.36e-9 / 1.2e-8 * u; // örgü aralığı (Cu: 0,361 nm)
      const n = Math.ceil(u / a) + 2;
      const duvarX = u * 0.34; // telin ucu
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const x = i * a, y = j * a;
        if (x > duvarX || Math.abs(x) > u * 0.5 || Math.abs(y) > u * 0.5) continue;
        c.fillStyle = '#9a6a35'; c.globalAlpha = 0.85; c.beginPath(); c.arc(x, y, a * 0.2, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      // serbest elektronlar (örgü başına bir): yer değiştirmiş küçük noktalar
      const rnd = tohum(3);
      const surukle = (d.i / 0.07) * 0.5 * a;
      const yigin = sinirla(d.v / 50, 0, 1);
      const serbest = Math.min(900, Math.ceil(u / a) ** 2);
      c.fillStyle = R.aki;
      for (let k = 0; k < serbest; k++) {
        const x = (rnd() - 0.5) * (duvarX * 2 + u * 0.3) - u * 0.15, y = (rnd() - 0.5) * u * 0.98;
        const nx = Math.min(duvarX - 3, x + surukle * Math.sin(t * 2 + k)), ny = y + Math.cos(t * 3 + k) * 2;
        if (nx > duvarX || nx < -u / 2) continue;
        c.beginPath(); c.arc(nx + a * 0.5, ny + a * 0.5, 3, 0, 7); c.fill();
      }
      // telin ucunda yığılan yük
      const adet = Math.round(yigin * 40);
      for (let k = 0; k < adet; k++) {
        const col = Math.floor(k / 20);
        c.fillStyle = R.sonuc; c.beginPath(); c.arc(duvarX + 6 + col * 6, -u * 0.45 + (k % 20) * u * 0.045 + 4, 3, 0, 7); c.fill();
      }
      // açık aralık
      c.strokeStyle = o.soluk; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(duvarX + 2, -u / 2); c.lineTo(duvarX + 2, u / 2); c.stroke(); c.setLineDash([]);
      yaziYaz(c, o, `telin ucu: ${d.v > 0.5 ? 'yük yığıldı, ' + fmt(d.v, 1) + ' V' : 'yük yok'}`, duvarX - 8, -u * 0.47, R.sonuc, 'right', 11);
      yaziYaz(c, o, 'bakır örgüsü, Cu: 0,36 nm', -u * 0.3, u * 0.46, '#fff', 'center', 11);
      void yaziYaz;
    },
  };
  return [kart, kabuk, ic, sargi, tel, tane, kafes];
}
