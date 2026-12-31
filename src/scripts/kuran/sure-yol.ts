// SURE YOL PANELİ (v0.44): yolculuk surelerinin sayfa üstüne yapışan sahnesi; okunan ayete göre harita ya da at sahnesi değişir.
// Sahne ayarları koda gömülü değildir: src/data/kuran/sure/<no>-yol.json. Çizim: sure-yol-ciz.ts. Bu dosya yalnız panelin davranışını yönetir.
import { animAcik } from '../ayarlar.js';
import { sayfada, ayrilirkenYap } from '../sayfa';
import { donguKur } from '../sim/dongu';
import { kabartmaKur } from './sure-yol-kabartma.ts';
import kiyi from '../../data/kuran/kiyi.json';
import iklim from '../../data/kuran/iklim.json';
import yolYerleri from '../../data/kuran/yol-yerler.json';
import {
  ADIM_SURESI, atCiz, grafikCiz, gunBilgisi, gunDonumleri, haritaCiz, kameraSinirla, VERI_SINIR, mevsimParlakligi, sahneKamerasi,
  type AtDurum, type Istasyon, type Kutu, type YolDurum, type YerV,
} from './sure-yol-ciz.ts';

export interface YolSahne {
  baslik: string;
  yazi?: string;
  yanyana?: { kim: string; ne: string }[];
  yanyanaBaslik?: string;
  // harita
  kamera?: Kutu;
  kameraYaz?: Kutu;
  akis?: string[];
  sabit?: string[];
  mevsim?: boolean;
  grafik?: boolean;
  // at
  hS?: number; toz?: number; kivilcim?: boolean; numara?: boolean; cokme?: number;
}
export interface SureYolVeri {
  sure: string;
  ad: string;
  tur: 'harita' | 'at';
  baslangic: string;
  yerler?: string[];
  yollar?: { id: string; ad: string; noktalar: string[]; renk: string }[];
  sahneler: Record<string, YolSahne>;
}

const f1 = (x: number) => x.toFixed(1).replace('.', ',');
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const yerMap = new Map<string, YerV>((yolYerleri as YerV[]).map((y) => [y.id, y]));

export function sureYolKur(kok: HTMLElement) {
  const veriEl = kok.querySelector<HTMLScriptElement>('[data-sy-veri]');
  const tuvalAday = kok.querySelector<HTMLCanvasElement>('[data-sy-tuval]');
  if (!veriEl || !tuvalAday) return;
  const tuval: HTMLCanvasElement = tuvalAday;
  const veri: SureYolVeri = JSON.parse(veriEl.textContent!);
  const ctx = tuval.getContext('2d');
  if (!ctx) return;
  const c = ctx;
  let kabartma: HTMLCanvasElement | null = null;
  const baslikEl = kok.querySelector<HTMLElement>('[data-sy-baslik]')!;
  const okuEl = kok.querySelector<HTMLElement>('[data-sy-oku]')!;
  const yaziEl = kok.querySelector<HTMLElement>('[data-sy-yazi]')!;
  const yanyanaEl = kok.querySelector<HTMLElement>('[data-sy-yanyana]')!;
  const yanEl = kok.querySelector<HTMLElement>('[data-sy-yan]')!;
  const yanBaslik = kok.querySelector<HTMLElement>('[data-sy-yan-baslik]')!;
  const kontrolKutu = kok.querySelector<HTMLElement>('[data-sy-kontrol]')!;
  const aralik = kok.querySelector<HTMLInputElement>('[data-sy-aralik]')!;
  const kontrolAd = kok.querySelector<HTMLElement>('[data-sy-kontrol-ad]')!;
  const oynatDugme = kok.querySelector<HTMLButtonElement>('[data-sy-oynat]')!;
  const kucultDugme = kok.querySelector<HTMLButtonElement>('[data-sy-kucult]')!;

  const donum = veri.tur === 'harita' ? gunDonumleri(612) : null;
  const gunes = new Map<string, [number, number]>();
  if (donum) {
    for (const id of ['mekke', 'necran', 'sana', 'sam']) {
      const y = yerMap.get(id);
      if (y) gunes.set(y.ad, [gunBilgisi(y.enlem, y.boylam, donum.kis).ogle, gunBilgisi(y.enlem, y.boylam, donum.yaz).ogle]);
    }
  }

  let aktif: YolSahne = veri.sahneler[veri.baslangic];
  let aktifNo = veri.baslangic;
  let dinlen = false;
  let mevsim = 0;      // 0 kış, 1 yaz
  let mevsimHedef = 0;
  let faz = 0.35;      // at sahnesinde adım evresi (0–1)
  let sahneT = faz * ADIM_SURESI;
  let oynuyor = veri.tur === 'at' && animAcik();
  let zaman = 0;
  let kamera: Kutu | null = null;
  let grafikOran = 0;
  let kirli = true;

  const sahneyiKur = (no: string, s: YolSahne | undefined) => {
    if (!s) {
      dinlen = true;
      kok.dataset.dinlen = '1';
      baslikEl.textContent = `${veri.ad} ${no}: bu ayet ${veri.tur === 'at' ? 'at sahnesine' : 'yola'} bakmıyor`;
      yaziEl.textContent = 'Sahne dinleniyor; sahneli bir ayete gelince geri döner.';
      yanyanaEl.replaceChildren();
      yanEl.hidden = true;
      kontrolKutu.hidden = true;
      kirli = true;
      kok.dispatchEvent(new Event('sy:degisti'));
      return;
    }
    dinlen = false;
    delete kok.dataset.dinlen;
    aktif = s; aktifNo = no;
    baslikEl.textContent = `${veri.ad} ${no}: ${s.baslik}`;
    yaziEl.textContent = s.yazi ?? '';
    yanyanaEl.replaceChildren();
    for (const y of s.yanyana ?? []) {
      const li = document.createElement('li');
      const b = document.createElement('b'); b.textContent = y.kim + ': ';
      li.append(b, document.createTextNode(y.ne));
      yanyanaEl.append(li);
    }
    yanEl.hidden = !(s.yanyana?.length);
    kok.classList.toggle('sy-yanli', !yanEl.hidden);
    yanBaslik.textContent = s.yanyanaBaslik ?? 'Anlatılar yan yana';
    const kontrolVar = veri.tur === 'at' || !!s.mevsim;
    kontrolKutu.hidden = !kontrolVar;
    if (veri.tur === 'at') {
      kontrolAd.textContent = 'Adım evresi';
      aralik.min = '0'; aralik.max = '1'; aralik.step = '0.01'; aralik.value = String(faz);
      oynatDugme.hidden = false;
      oynatDugme.textContent = oynuyor ? 'Durdur' : 'Oynat';
      oynatDugme.setAttribute('aria-pressed', String(oynuyor));
    } else if (s.mevsim) {
      kontrolAd.textContent = 'Mevsim: kış ↔ yaz';
      aralik.min = '0'; aralik.max = '1'; aralik.step = '0.01'; aralik.value = String(mevsimHedef);
      oynatDugme.hidden = true;
    }
    kirli = true;
    kok.dispatchEvent(new Event('sy:degisti'));
  };

  aralik.addEventListener('input', () => {
    const v = Number(aralik.value);
    if (veri.tur === 'at') { oynuyor = false; oynatDugme.textContent = 'Oynat'; oynatDugme.setAttribute('aria-pressed', 'false'); faz = v; sahneT = Math.floor(sahneT / ADIM_SURESI) * ADIM_SURESI + v * ADIM_SURESI; }
    else mevsimHedef = v;
    aralik.setAttribute('aria-valuetext', veri.tur === 'at' ? `adımın yüzde ${Math.round(v * 100)}'i` : v < 0.34 ? 'kış' : v > 0.66 ? 'yaz' : 'kış ile yaz arası');
    kirli = true;
  });
  oynatDugme.addEventListener('click', () => {
    if (!animAcik()) return; // hareket kapalıyken oynatma yok; kaydırıcı elle kullanılır
    oynuyor = !oynuyor;
    oynatDugme.textContent = oynuyor ? 'Durdur' : 'Oynat';
    oynatDugme.setAttribute('aria-pressed', String(oynuyor));
  });

  // Küçült / aç
  const KAYIT = 'aliensite:sy-kucuk';
  const oku = () => { try { return localStorage.getItem(KAYIT) === '1'; } catch { return false; } };
  const yaz = (v: boolean) => { try { localStorage.setItem(KAYIT, v ? '1' : '0'); } catch { /* depolama kapalı olabilir */ } };
  const kucukAyarla = (k: boolean) => {
    kok.classList.toggle('sy-kucuk', k);
    kucultDugme.textContent = k ? 'Yolu aç' : 'Küçült';
    kucultDugme.setAttribute('aria-expanded', String(!k));
    kirli = true;
  };
  kucukAyarla(oku());
  kucultDugme.addEventListener('click', () => { const k = !kok.classList.contains('sy-kucuk'); yaz(k); kucukAyarla(k); window.setTimeout(gozlemciKur, 50); });

  const ust = document.querySelector<HTMLElement>('header.ust');
  const ustYuk = () => { kok.style.setProperty('--sy-ust', `${ust ? ust.offsetHeight : 0}px`); };
  ustYuk();
  const olcer = new ResizeObserver(() => { kirli = true; });
  olcer.observe(tuval);

  // Okunan ayet → sahne (sure-gok.ts ile aynı gözlem bandı)
  const ayetler = [...document.querySelectorAll<HTMLElement>(`article.ayet[data-sure="${veri.sure}"]`)];
  const bantta = new Set<HTMLElement>();
  let gozlemci: IntersectionObserver | null = null;
  function gozlemciKur() {
    gozlemci?.disconnect();
    bantta.clear();
    if (!ayetler.length) return;
    const yanYana = kok.closest('.sd-cift'), panelAlt = yanYana ? kok.getBoundingClientRect().top : (ust?.offsetHeight ?? 0) + kok.offsetHeight; // sahne düzeninde ayetler yanda, altta değil
    const ust0 = panelAlt + Math.round(0.3 * Math.max(0, window.innerHeight - panelAlt));
    const alt = Math.max(0, window.innerHeight - ust0 - 24);
    gozlemci = new IntersectionObserver(
      (g) => {
        for (const e of g) (e.isIntersecting ? bantta.add(e.target as HTMLElement) : bantta.delete(e.target as HTMLElement));
        const sira = ayetler.find((a) => bantta.has(a));
        if (!sira) return;
        const no = sira.id.replace('ayet-', '');
        if (no !== aktifNo || dinlen) sahneyiKur(no, veri.sahneler[no]);
      },
      { rootMargin: `-${ust0}px 0px -${alt}px 0px` },
    );
    ayetler.forEach((a) => gozlemci!.observe(a));
  }
  gozlemciKur();
  window.addEventListener('resize', gozlemciKur);
  sahneyiKur(veri.baslangic, aktif);

  const istasyonlar = iklim.istasyonlar as Istasyon[];
  const yolDurumu = (s: YolSahne): YolDurum[] => {
    if (!veri.yollar) return [];
    const m = mevsimParlakligi(mevsim);
    return veri.yollar.map((y) => {
      const nok = y.noktalar.map((id) => yerMap.get(id)!).map((p) => [p.boylam, p.enlem] as [number, number]);
      let parlak = 0.45, stil: 'akis' | 'sabit' = 'sabit';
      if (dinlen) { parlak = 0.45; }
      else if (s.mevsim) { parlak = y.id === 'guney' ? m.guney : m.kuzey; stil = 'akis'; }
      else if (s.akis?.includes(y.id)) { parlak = 1; stil = 'akis'; }
      else if (s.sabit?.includes(y.id)) { parlak = 0.9; stil = 'sabit'; }
      return { id: y.id, noktalar: nok, stil, parlak, renk: y.renk, ad: y.ad };
    });
  };

  function okumaYaz() {
    if (veri.tur === 'at') {
      okuEl.textContent = `Ağır çekim · adım evresi %${Math.round(((sahneT / ADIM_SURESI) % 1) * 100)} · yere basma sırası: arka iz, arka öncü, ön iz, ön öncü`;
      return;
    }
    if (aktif.mevsim && donum) {
      const k = mevsim < 0.5;
      const idx = k ? 0 : 1;
      const t = [...gunes].map(([ad, v]) => `${ad} ${f1(v[idx])}°`).join(' · ');
      const g = k ? donum.kis : donum.yaz;
      okuEl.textContent = `${k ? 'Kış' : 'Yaz'} gündönümünde (Jülyen ${g[2]} ${AYLAR[g[1] - 1]} ${g[0]}) öğle Güneşi: ${t}.`;
    } else if (Object.values(veri.sahneler).some((x: any) => x.grafik)) okuEl.textContent = 'Sıcaklıklar bugünün (1991–2020) normalleridir, 7. yüzyıl ölçümü değil.';
    else okuEl.textContent = 'Çizgiler şematiktir; yerler yaklaşık, yollar gerçek güzergâh değildir.';
  }

  function kare(dt: number) {
    zaman += dt;
    if (veri.tur === 'at') {
      if (oynuyor && animAcik() && !dinlen) { sahneT += dt; aralik.value = String(((sahneT / ADIM_SURESI) % 1).toFixed(3)); kirli = true; }
    } else {
      const k = animAcik() ? 1 - Math.exp(-dt * 5) : 1;
      if (Math.abs(mevsimHedef - mevsim) > 1e-3) { mevsim += (mevsimHedef - mevsim) * k; kirli = true; } else if (mevsim !== mevsimHedef) { mevsim = mevsimHedef; kirli = true; }
      const gh = !dinlen && aktif.grafik ? 1 : 0;
      if (Math.abs(gh - grafikOran) > 1e-3) { grafikOran += (gh - grafikOran) * k; kirli = true; } else if (grafikOran !== gh) { grafikOran = gh; kirli = true; }
      if (animAcik() && !dinlen && (aktif.akis?.length || aktif.mevsim)) kirli = true; // akan ışık her karede
    }
    if (!kirli || kok.classList.contains('sy-kucuk')) return;
    kirli = false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = tuval.clientWidth, h = tuval.clientHeight;
    if (!w || !h) return;
    if (tuval.width !== Math.round(w * dpr) || tuval.height !== Math.round(h * dpr)) { tuval.width = Math.round(w * dpr); tuval.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (veri.tur === 'at') {
      const s = aktif;
      const d: AtDurum = { t: sahneT, hS: s.hS ?? 10, toz: dinlen ? 0.2 : s.toz ?? 0, kivilcim: !dinlen && !!s.kivilcim, numara: !dinlen && !!s.numara, cokme: s.cokme ?? 0 };
      atCiz(c, w, h, d);
    } else {
      const s = aktif;
      const gW = Math.round(grafikOran * Math.min(w * 0.46, 560));
      const hedefKutu = sahneKamerasi(s.kamera ? s : veri.sahneler[veri.baslangic], mevsim);
      // İstenen kutu veri sınırının en fazla bu orana kadar genişlikte gösterilebilir; fazlası yan panele verilir
      const cosL = Math.cos(((hedefKutu[1] + hedefKutu[3]) / 2) * Math.PI / 180);
      const oranMax = ((VERI_SINIR[2] - VERI_SINIR[0]) * cosL) / (hedefKutu[3] - hedefKutu[1]);
      let yanW = 0;
      if (!yanEl.hidden && gW < 8 && !kok.closest('.sd-cift')) {
        yanW = w > 700 ? Math.round(Math.max(Math.min(w * 0.44, 540), w - h * oranMax)) : 0;
        yanEl.style.width = yanW ? `${yanW}px` : '';
        if (yanW) kok.style.setProperty('--yan-w', `${yanW}px`); else kok.style.removeProperty('--yan-w');
      }
      const mR = { x: 0, y: 0, w: w - gW - yanW, h };
      const ist = kameraSinirla(hedefKutu, mR.w / mR.h);
      if (!kamera) kamera = ist;
      else {
        const k = animAcik() ? 1 - Math.exp(-dt * 5) : 1;
        kamera = kamera.map((v, i) => v + (ist[i] - v) * k) as Kutu;
        if (kamera.some((v, i) => Math.abs(v - ist[i]) > 1e-3)) kirli = true;
      }
      const yerler = (veri.yerler ?? []).map((id) => yerMap.get(id)!).map((y) => ({ ...y, vurgu: false }));
      const ornekler = grafikOran > 0.02 ? istasyonlar.filter((x) => x.rol !== 'durak').map((x) => ({ ad: x.ad, enlem: x.enlem, boylam: x.boylam })) : [];
      haritaCiz(c, mR, { kamera, yerler, yollar: yolDurumu(s), ornekler, zaman: dinlen ? 0 : zaman, etiketler: [], kabartma }, kiyi as any);
      if (gW > 8) grafikCiz(c, { x: w - gW, y: 0, w: gW, h }, {
        istasyonlar, uyari: iklim.uyari, donem: iklim.donem, mevsim, bulunamayan: iklim.bulunamayan, gunes: Object.fromEntries(gunes),
      });
    }
    okumaYaz();
  }

  const dongu = donguKur({ eleman: kok, adim: (dt) => { ustYuk(); kare(dt); }, otomatik: true, enBuyukDt: 0.1 });
  const tekKare = () => { if (!animAcik() || !dongu.oynuyor) kare(0.016); };
  aralik.addEventListener('input', tekKare);
  window.addEventListener('resize', tekKare);
  kok.addEventListener('sy:degisti', tekKare);
  requestAnimationFrame(() => kare(0.016));
  if (kok.dataset.arazi) void kabartmaKur(kok.dataset.arazi).then((k) => { kabartma = k; kirli = true; tekKare(); });

  ayrilirkenYap(() => {
    gozlemci?.disconnect();
    olcer.disconnect();
    window.removeEventListener('resize', tekKare);
    window.removeEventListener('resize', gozlemciKur);
    oynuyor = false;
  });
}

sayfada(() => {
  document.querySelectorAll<HTMLElement>('[data-sy]').forEach(sureYolKur);
});
