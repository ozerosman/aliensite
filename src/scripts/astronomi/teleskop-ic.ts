// TELESKOBUN İÇİ (v0.32.0). Kesiti açılan 3B gövde ve içinden geçen ışık.
// Işın hesabı teleskop-optik.ts'te (tam Snell, dalga boyuna bağlı kırma indisi). Bu dosya yalnız çizer.
// Birim mm; kök grup 0,01 ile küçültülür. Optik eksen +x, yukarı +z, ışınlar xy düzleminde, diyagonal ışığı +z'ye çıkarır.
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { sahneKur, THREE, etiket } from '../sahne3b';
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { hudYaz } from '../gorsel/hud';
import { arka, isinMalzemesi, karisim, odaIsigi } from '../optik/gorunum';
import { kadraj } from '../optik/parcalar';
import { renk } from '../optik/optik';
import { ALETLER, aletBul, demet, enIyiOdak, leke, odakUzakligi, type Iz } from './teleskop-optik';
import { aletOku, aletYaz, tr } from './teleskop-ortak';
import { govde, olcuBul, type Govde } from './teleskop-ic-govde';

const OLCEK = 0.01, YOL_HIZI = 420; // ışık yolu mm/s (gösterim hızı, ışığın hızı değil)
const DALGALAR: [number, string][] = [[486, 'mavi'], [546, 'yeşil'], [656, 'kırmızı']];

export function kur(kok: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const sahneEl = $('[data-sahne]');
  const S3 = sahneKur(sahneEl, { kamera: { konum: [2, -9, 3], hedef: [2, 0, 0], gorusAcisi: 38 }, yakinlik: [0.05, 30] });
  S3.renderer.localClippingEnabled = true;
  const oda = odaIsigi(S3.renderer, S3.sahne), arkaT = arka(); S3.sahne.background = arkaT;
  const kes = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); // y < 0 (kameraya bakan yarı) kesilir; ışınlar y = 0'a dizili
  const kokG = new THREE.Group(); kokG.scale.setScalar(OLCEK); S3.sahne.add(kokG);
  const lm = isinMalzemesi(4.5); karisim(lm, true); lm.uniforms.uP.value = 60; // dalga cephesi her 60 mm yolda bir parlar
  let lg = new LineSegmentsGeometry(); const cizgi = new LineSegments2(lg, lm); cizgi.frustumCulled = false; cizgi.renderOrder = 5; kokG.add(cizgi);

  let a = aletOku(), fe = a.gozler[0] ?? 25, aci = 0, ayri = true, kesik = true, akis = true, uT = animAcik() ? 0 : 1e5, enUzun = 1500;
  if (a.tur === 'durbun') a = ALETLER[0];
  let gov: Govde | null = null, etkBilgi: { ad: string; nesne: THREE.Object3D[] }[] = [], malz: THREE.Material[] = [], sabitM: THREE.Material[] = [], etk: THREE.Object3D[] = [];
  const yok = (o: THREE.Object3D) => o.traverse((n) => { const q = n as THREE.Mesh; q.geometry?.dispose(); });
  const yokMalz = () => { malz.forEach((m) => m.dispose()); sabitM.forEach((m) => m.dispose()); malz = []; sabitM = []; };

  function govdeKur() {
    if (gov) { kokG.remove(gov.grup); yok(gov.grup); yokMalz(); }
    etk.forEach((e) => { kokG.remove(e); yok(e); (e as unknown as { element?: HTMLElement }).element?.remove(); (e as THREE.LineSegments).material && ((e as THREE.LineSegments).material as THREE.Material).dispose(); }); etk = []; etkBilgi = [];
    gov = govde(a, fe, malz, sabitM); kokG.add(gov.grup);
    for (const e of gov.etiketler) { // kısa parça adı ve parçaya inen ince çizgi
      const o = etiket(e.ad, [e.x, 0, e.z], { duz: true, renk: '#ffe3a6', boyut: 0.7 }); kokG.add(o); etk.push(o);
      const ln = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(e.x, 0, e.z + (e.z > e.hz ? -4 : 4)), new THREE.Vector3(e.hx, 0, e.hz)]), new THREE.LineBasicMaterial({ color: '#ffe3a6', transparent: true, opacity: 0.45 })); kokG.add(ln); etk.push(ln); etkBilgi.push({ ad: e.ad, nesne: [o, ln] });
    }
    for (const m of malz) m.clippingPlanes = kesik ? [kes] : [];
    gov.kesit.visible = kesik;
  }

  function isinKur() {
    const izler: { iz: Iz; nm: number; zayif: number }[] = [];
    for (const [nm] of ayri ? DALGALAR : [[546, '']] as [number, string][]) {
      for (const iz of demet(a, 0, nm, fe, 'yelpaze', 9, 'xz')) izler.push({ iz, nm, zayif: 1 });
      if (aci > 0) for (const iz of demet(a, aci, nm, fe, 'yelpaze', 7, 'xz')) izler.push({ iz, nm, zayif: 0.8 });
    }
    const p: number[] = [], c: number[] = [], z: number[] = [], k = ayri ? 0.5 : 0.85; enUzun = 0;
    for (const { iz, nm, zayif } of izler) {
      const [r, gg, b] = renk(nm), n = iz.parcalar.length;
      iz.parcalar.forEach((q, i) => {
        const son = i === n - 1 && !iz.ekran, w = k * zayif;
        p.push(...q.a, ...q.b); c.push(r * w, gg * w, b * w, ...(son ? [0, 0, 0] : [r * w, gg * w, b * w])); z.push(q.s0, q.s1);
        enUzun = Math.max(enUzun, q.s1);
      });
    }
    lg.dispose(); lg = new LineSegmentsGeometry(); lg.setPositions(p); lg.setColors(c);
    lg.setAttribute('instanceS', new THREE.InstancedBufferAttribute(new Float32Array(z), 2)); cizgi.geometry = lg;
    S3.iste();
  }

  function hesapYaz() {
    const F = odakUzakligi(a), en = enIyiOdak(a, 546, aci), pay = leke(a, aci, 546, en.kayma).pay, ayrik = a.tur === 'mercekli' ? enIyiOdak(a, 486, aci).kayma - enIyiOdak(a, 656, aci).kayma : 0;
    hudYaz(kok, {
      acik: `${tr(a.D, 4)} mm`, odak: `${tr(F, 4)} mm`, oran: `f/${tr(F / a.D, 3)}`,
      engel: a.engel ? `${tr(a.engel, 3)} mm (%${tr(100 * a.engel / a.D, 2)})` : 'yok',
      gecen: `%${tr(pay * 100, 3)}`, leke: !Number.isFinite(en.rms) ? 'ışık odağa ulaşmıyor' : en.rms * 1000 < 0.01 ? '< 0,01 µm (ideal odak)' : `${tr(en.rms * 1000, 3)} µm`, airy: `${tr((1.2197 * 546e-6 * F) / a.D * 1000, 3)} µm`,
      renkfark: a.tur === 'mercekli' ? `${tr(Math.abs(ayrik), 3)} mm` : 'yok (aynada renk ayrılmaz)',
    });
  }

  /** Odak görünümünde yalnız odak düzlemi ve göz merceği etiketleri kalır; ışık oraya varmış başlar */
  function etiketGoster(odak: boolean) { for (const e of etkBilgi) for (const o of e.nesne) o.visible = !odak || e.ad.startsWith('alan durdurucu') || e.ad.startsWith('göz merceği'); }
  function kameraKur(bak: 'yan' | 'ust' | 'egik' | 'odak', hizli = false) {
    const ol = olcuBul(a, fe), sure = hizli ? 0.01 : 1.1, O = OLCEK;
    etiketGoster(bak === 'odak'); lm.linewidth = bak === 'odak' ? 7 : 4.5;
    if (bak === 'odak') { // diyagonalden odak düzlemine ve göz merceğine: ışığın toplanışı ve merceğe girişi
      const yar = Math.max(40, (fe + 66) / 2), zc = ol.dY + fe / 2 - 8;
      kadraj(S3, [0.03, -1, 0.02], [ol.xd * O, 0, zc * O], yar * 0.6 * O, yar * O, sure);
      if (akis && animAcik()) { uT = Math.max(0, enUzun - 520); zamanYaz(); } // ışık odak bölgesine yakın bir yerden akmaya başlasın
      return;
    }
    const xa = -135, xb = ol.xSon + 78, xm = (xa + xb) / 2, zm = (ol.zUst + ol.zAlt) / 2;
    if (bak === 'ust') { kadraj(S3, [0, -0.001, 1], [xm * O, 0, 0], ((xb - xa) / 2) * 1.06 * O, ol.yayilim * 1.06 * O, sure); return; }
    const yon: [number, number, number] = bak === 'yan' ? [0, -1, 0] : [0.08, -1, 0.3];
    kadraj(S3, yon, [xm * O, 0, zm * O], ((xb - xa) / 2) * (bak === 'yan' ? 1.05 : 1.14) * O, ((ol.zUst - ol.zAlt) / 2) * 1.1 * O, sure);
  }

  function hepsiniKur(hizli = false) {
    govdeKur(); isinKur(); hesapYaz(); yenidenYolla(); kameraKur('egik', hizli);
    $('[data-aletad]').textContent = a.ad; $('[data-cumle]').textContent = a.cumle;
    $('[data-tahmini]').textContent = a.tahmini.join('; ');
    $('[data-kaynakli]').textContent = a.kaynak.length ? a.kaynak.join('; ') : 'bu alet derste gösterilen bir örnek; ürün değeri iddia edilmiyor';
    kok.querySelectorAll<HTMLElement>('[data-alet]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.alet === a.id)));
    kok.querySelectorAll<HTMLElement>('[data-goz]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.goz) === fe)));
    S3.iste();
  }
  function yenidenYolla() { uT = animAcik() ? -20 : 1e5; zamanYaz(); }
  function zamanYaz() { lm.uniforms.uT.value = uT; S3.iste(); }

  const dongu = donguKur({ eleman: sahneEl, adim: (dt) => { if (!akis || !animAcik()) return; uT += dt * YOL_HIZI; if (uT > enUzun + 140 + 700) uT = -30; /* ışık varınca bir süre tam çizili kalır */ zamanYaz(); } });

  const akisD = $<HTMLButtonElement>('[data-akis]');
  kok.querySelectorAll<HTMLElement>('[data-alet]').forEach((b) => b.addEventListener('click', () => { a = aletBul(b.dataset.alet!); fe = a.gozler[0] ?? 25; aletYaz(a.id); hepsiniKur(); }));
  kok.querySelectorAll<HTMLElement>('[data-goz]').forEach((b) => b.addEventListener('click', () => { fe = Number(b.dataset.goz); hepsiniKur(true); }));
  kok.querySelectorAll<HTMLElement>('[data-bak]').forEach((b) => b.addEventListener('click', () => kameraKur(b.dataset.bak as 'yan' | 'ust' | 'egik' | 'odak')));
  $('[data-yolla]').addEventListener('click', () => { akis = true; akisD.setAttribute('aria-pressed', 'true'); yenidenYolla(); });
  akisD.addEventListener('click', () => { akis = !akis; akisD.setAttribute('aria-pressed', String(akis)); });
  const kesitD = $<HTMLButtonElement>('[data-kesit]'); kesitD.addEventListener('click', () => { kesik = !kesik; kesitD.setAttribute('aria-pressed', String(kesik)); for (const m of malz) m.clippingPlanes = kesik ? [kes] : []; if (gov) gov.kesit.visible = kesik; S3.iste(); });
  const ayriD = $<HTMLInputElement>('[data-ayri]'); ayriD.addEventListener('change', () => { ayri = ayriD.checked; isinKur(); yenidenYolla(); });
  const aciD = $<HTMLInputElement>('[data-aci]'), aciO = $('[data-aci-sayi]');
  aciD.addEventListener('input', () => { aci = Number(aciD.value); aciO.textContent = `${tr(aci, 2)}°`; isinKur(); hesapYaz(); });

  hepsiniKur(true);
  ayrilirkenYap(() => { dongu.durdur(); if (gov) yok(gov.grup); yokMalz(); etk.forEach((e) => yok(e)); lg.dispose(); lm.dispose(); oda(); arkaT.dispose(); S3.yokEt(); });
}
