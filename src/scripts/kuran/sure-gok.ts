// SURE GÖKYÜZÜ PANELİ (v0.40): sayfanın üstüne yapışan gökyüzü sahnesi; okunan ayete göre sahne değişir.
// Sahne ayarları koda gömülü değildir: src/data/kuran/sure/<no>-sahne.json (ayet numarası → sahne).
// Çizim: sure-gok-ciz.ts. Konumlar: astro.ts. Bu dosya yalnız panelin davranışını yönetir.
import { animAcik } from '../ayarlar.js';
import { sayfada, ayrilirkenYap } from '../sayfa';
import { donguKur } from '../sim/dongu';
import { dogusBatis, evreAdi, gokDurumu, julyenGun, MEKKE } from './astro.ts';
import { CAP_BUYUTME, ciz, jdYerel, ornekYildizSifirla, type Durum, type Iz, type Onbellek } from './sure-gok-ciz.ts';

export interface SahneVeri {
  baslik: string;
  saat: number;
  bak: [number, number];
  fov: number;
  goster: ('gunes' | 'ay' | 'yildiz')[];
  vurgu?: 'gunes' | 'ay' | 'yildiz';
  /** Kamera bu cismin azimutunu izler (kaydırıcıyla gökte yükselirken kadrajdan çıkmasın). */
  takip?: 'gunes' | 'ay';
  gun?: [number, number, number];
  izler?: Iz[];
  kontrol?: { tur: 'saat' | 'gun'; aralik: [number, number]; ad?: string };
  /** Panelde bu sahnenin altına yazılan kısa, kaynağı belli olmayan bilgi içermeyen açıklama (yalnız ne çizildiği). */
  yazi?: string;
}
export interface SureSahne {
  sure: string;
  ad: string;
  gun: [number, number, number];
  baslangic: string;
  sahneler: Record<string, SahneVeri>;
}

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const f1 = (x: number) => x.toFixed(1).replace('.', ',');
const saatYaz = (s: number) => {
  const dk = Math.round(s * 60);
  return `${String(Math.floor(dk / 60) % 24).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`;
};
const aci = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

/** Sahne verisi + kaydırıcı değeri → çizim durumu. Saf işlev: testlidir. */
export function sahneDurumu(s: SahneVeri, sureGun: [number, number, number], deger?: number): Durum {
  let gun: [number, number, number] = s.gun ?? sureGun;
  let saat = s.saat;
  if (s.kontrol && deger !== undefined) {
    if (s.kontrol.tur === 'saat') saat = deger;
    else gun = [gun[0], gun[1], deger];
  }
  const jd = jdYerel(gun, saat);
  let [az0, al0] = s.bak;
  if (s.takip) {
    const d = gokDurumu(jd, MEKKE);
    const o = s.takip === 'gunes' ? d.gunes : d.ay;
    az0 = o.azimut;
    al0 = s.takip === 'ay' ? Math.max(s.bak[1], o.yukseklik * 0.45 + 3) : Math.max(s.bak[1], Math.min(55, o.yukseklik * 0.6 + 6));
  }
  return {
    jd,
    gun,
    az0,
    al0,
    fov: s.fov,
    goster: { gunes: s.goster.includes('gunes'), ay: s.goster.includes('ay'), yildiz: s.goster.includes('yildiz') },
    vurgu: s.vurgu ?? null,
    izler: s.izler ?? [],
  };
}

/** "Güneş battıktan sonra Ay ne kadar sonra batıyor": dakika; Ay Güneş battığında ufkun altındaysa null. */
export function ayBatisFarki(gun: [number, number, number]): number | null {
  const yerelGece = julyenGun(gun[0], gun[1], gun[2], 'jul') - MEKKE.boylam / 15 / 24;
  const g = dogusBatis((jd) => gokDurumu(jd, MEKKE).gunes.yukseklik, yerelGece + 0.5, -0.833).batis;
  if (g === null) return null;
  if (gokDurumu(g, MEKKE).ay.yukseklik < 0.125) return null;
  const a = dogusBatis((jd) => gokDurumu(jd, MEKKE).ay.yukseklik, g, 0.125).batis;
  return a === null ? null : (a - g) * 1440;
}

export function sureGokKur(kok: HTMLElement) {
  const veriEl = kok.querySelector<HTMLScriptElement>('[data-sg-veri]');
  const tuvalAday = kok.querySelector<HTMLCanvasElement>('[data-sg-tuval]');
  if (!veriEl || !tuvalAday) return;
  const tuval: HTMLCanvasElement = tuvalAday;
  const sureler: SureSahne[] = JSON.parse(veriEl.textContent!);
  const ctx = tuval.getContext('2d');
  if (!ctx) return;
  const c = ctx;
  const baslikEl = kok.querySelector<HTMLElement>('[data-sg-baslik]')!;
  const okuEl = kok.querySelector<HTMLElement>('[data-sg-oku]')!;
  const yaziEl = kok.querySelector<HTMLElement>('[data-sg-yazi]')!;
  const gunNotu = kok.querySelector<HTMLElement>('[data-sg-gun]')!;
  const kontrolKutu = kok.querySelector<HTMLElement>('[data-sg-kontrol]')!;
  const aralik = kok.querySelector<HTMLInputElement>('[data-sg-aralik]')!;
  const kontrolAd = kok.querySelector<HTMLElement>('[data-sg-kontrol-ad]')!;
  const oynatDugme = kok.querySelector<HTMLButtonElement>('[data-sg-oynat]')!;
  const kucultDugme = kok.querySelector<HTMLButtonElement>('[data-sg-kucult]')!;

  const hedefSahne = (sure: string, no: string) => sureler.find((x) => x.sure === sure)?.sahneler[no];
  const ilkSure = sureler[0];
  let aktif: { sure: SureSahne; no: string; sahne: SahneVeri } = { sure: ilkSure, no: ilkSure.baslangic, sahne: ilkSure.sahneler[ilkSure.baslangic] };
  let deger: number | undefined;
  let dinlen = false;
  let hedef: Durum = sahneDurumu(aktif.sahne, aktif.sure.gun);
  let simdi: Durum = { ...hedef };
  let kirli = true;
  const ob: Onbellek = {};

  function kontrolKur() {
    const k = aktif.sahne.kontrol;
    kontrolKutu.hidden = !k || dinlen;
    if (!k) return;
    const bas = k.tur === 'saat' ? aktif.sahne.saat : (aktif.sahne.gun ?? aktif.sure.gun)[2];
    deger = Math.max(k.aralik[0], Math.min(k.aralik[1], bas));
    aralik.min = String(k.aralik[0]);
    aralik.max = String(k.aralik[1]);
    aralik.step = k.tur === 'saat' ? '0.05' : '1';
    aralik.value = String(deger);
    kontrolAd.textContent = k.ad ?? (k.tur === 'saat' ? 'Saat' : 'Gün');
    oynatDugme.hidden = k.tur !== 'gun';
  }

  function sahneyeGec(sure: SureSahne, no: string, sahne: SahneVeri | undefined) {
    if (!sahne) {
      // Bu ayet göğe bakmıyor: sahne bırakılır, soluklaşır
      dinlen = true;
      kok.dataset.dinlen = '1';
      baslikEl.textContent = `${sure.ad} ${no}: bu ayet göğe bakmıyor`;
      yaziEl.textContent = 'Sahne dinleniyor; bir sonraki gök ayetinde geri döner.';
      kontrolKutu.hidden = true;
      kok.dispatchEvent(new Event('sg:degisti'));
      return;
    }
    dinlen = false;
    delete kok.dataset.dinlen;
    aktif = { sure, no, sahne };
    ornekYildizSifirla();
    kontrolKur();
    hedef = sahneDurumu(sahne, sure.gun, deger);
    if (!animAcik()) simdi = { ...hedef };
    baslikEl.textContent = `${sure.ad} ${no}: ${sahne.baslik}`;
    yaziEl.textContent = sahne.yazi ?? '';
    kirli = true;
    kok.dispatchEvent(new Event('sg:degisti'));
  }

  function guncelleHedef() {
    hedef = sahneDurumu(aktif.sahne, aktif.sure.gun, deger);
    kirli = true;
  }

  aralik.addEventListener('input', () => {
    deger = Number(aralik.value);
    guncelleHedef();
    simdi = { ...hedef, az0: simdi.az0, al0: simdi.al0, fov: simdi.fov }; // zaman doğrudan izlenir, kamera yumuşar
    aralik.setAttribute('aria-valuetext', aktif.sahne.kontrol?.tur === 'saat' ? saatYaz(deger) + ' yerel güneş saati' : `${simdi.gun[2]} ${AYLAR[simdi.gun[1] - 1]}`);
  });

  // Gün kaydırıcısını oynat: her yarım saniyede bir gün; sonda başa sarmaz, durur
  let oynuyor = false;
  let oynatZ = 0;
  function oynatDurdur() {
    oynuyor = false;
    oynatDugme.textContent = 'Oynat';
    oynatDugme.setAttribute('aria-pressed', 'false');
  }
  oynatDugme.addEventListener('click', () => {
    if (oynuyor) return oynatDurdur();
    if (!animAcik()) return; // hareket kapalıyken oynatma yok; kaydırıcı elle kullanılır
    if (Number(aralik.value) >= Number(aralik.max)) { aralik.value = aralik.min; deger = Number(aralik.min); guncelleHedef(); }
    oynuyor = true;
    oynatZ = 0;
    oynatDugme.textContent = 'Durdur';
    oynatDugme.setAttribute('aria-pressed', 'true');
  });

  // Küçült / büyüt
  const KAYIT = 'aliensite:sg-kucuk';
  const oku = () => { try { return localStorage.getItem(KAYIT) === '1'; } catch { return false; } };
  const yaz = (v: boolean) => { try { localStorage.setItem(KAYIT, v ? '1' : '0'); } catch { /* depolama kapalı olabilir */ } };
  function kucukAyarla(k: boolean) {
    kok.classList.toggle('sg-kucuk', k);
    kucultDugme.textContent = k ? 'Gökyüzünü aç' : 'Küçült';
    kucultDugme.setAttribute('aria-expanded', String(!k));
    kirli = true;
  }
  kucukAyarla(oku());
  kucultDugme.addEventListener('click', () => { const k = !kok.classList.contains('sg-kucuk'); yaz(k); kucukAyarla(k); });

  // Üst menünün yüksekliği panelin yapışma yeri olur
  const ust = document.querySelector<HTMLElement>('header.ust');
  const ustYuk = () => { kok.style.setProperty('--sg-ust', `${ust ? ust.offsetHeight : 0}px`); };
  ustYuk();

  // Canvas boyutu
  const olcer = new ResizeObserver(() => { kirli = true; });
  olcer.observe(tuval);

  // Okunan ayet → sahne. Gözlem bandı: panelin altındaki görünür alanın %30'unda, 24 piksel inceliğinde bir çizgi; çizgiden geçen ayet okunan ayettir. Her ayet için son gelen haber geçerli.
  const ayetler = [...document.querySelectorAll<HTMLElement>('article.ayet[data-sure]')];
  const bantta = new Set<HTMLElement>();
  let gozlemci: IntersectionObserver | null = null;
  function gozlemciKur() {
    gozlemci?.disconnect();
    bantta.clear();
    if (!ayetler.length) return;
    const yanYana = kok.closest('.sd-cift'), panelAlt = yanYana ? kok.getBoundingClientRect().top : (ust?.offsetHeight ?? 0) + kok.offsetHeight; // sahne düzeninde ayetler yanda, altta değil
    const ust0 = panelAlt + Math.round(0.3 * Math.max(0, window.innerHeight - panelAlt)); // okuma çizgisi: panelin altındaki alanın %30'u
    const alt = Math.max(0, window.innerHeight - ust0 - 24);
    gozlemci = new IntersectionObserver(
      (g) => {
        for (const e of g) (e.isIntersecting ? bantta.add(e.target as HTMLElement) : bantta.delete(e.target as HTMLElement));
        const sira = ayetler.find((a) => bantta.has(a));
        if (!sira) return;
        const sureNo = sira.dataset.sure!, no = sira.id.replace('ayet-', '');
        const sure = sureler.find((x) => x.sure === sureNo);
        if (sure && !(aktif.sure.sure === sureNo && aktif.no === no && !dinlen)) sahneyeGec(sure, no, hedefSahne(sureNo, no));
      },
      { rootMargin: `-${ust0}px 0px -${alt}px 0px` },
    );
    ayetler.forEach((a) => gozlemci!.observe(a));
  }
  gozlemciKur();
  const yenidenKur = () => gozlemciKur();
  window.addEventListener('resize', yenidenKur);
  kucultDugme.addEventListener('click', () => window.setTimeout(gozlemciKur, 50));
  sahneyeGec(ilkSure, ilkSure.baslangic, ilkSure.sahneler[ilkSure.baslangic]);

  function okumaYaz(d: Durum, b: ReturnType<typeof ciz>) {
    const g = b.durum;
    const p: string[] = [];
    p.push(b.gunesGor >= 0 ? `Güneş ufkun ${f1(b.gunesGor)}° üstünde` : `Güneş ufkun ${f1(-b.gunesGor)}° altında`);
    if (d.goster.ay) {
      p.push(b.ayGor >= 0 ? `Ay ${f1(b.ayGor)}° yüksekte` : 'Ay ufkun altında');
      p.push(`${evreAdi(g.elongasyon)}, aydınlık %${Math.round(g.aydinlik * 100)}`);
      {
        const el = Math.round(g.elongasyon <= 180 ? g.elongasyon : g.elongasyon - 360);
        p.push(el >= 0 ? `Ay Güneş’in ${el}° doğusunda` : `Ay Güneş’in ${-el}° batısında`);
      }
    }
    if (aktif.sahne.kontrol?.tur === 'gun') {
      const fark = ayBatisFarki(d.gun);
      p.push(fark === null ? 'Güneş batarken Ay ufkun altında' : `Ay, Güneş’ten ${Math.round(fark)} dk sonra batıyor`);
    }
    okuEl.textContent = p.join(' · ');
    gunNotu.textContent = `Örnek gün: ${d.gun[2]} ${AYLAR[d.gun[1] - 1]} ${d.gun[0]} (Jülyen), yerel güneş saati ${saatYaz(((d.jd - julyenGun(d.gun[0], d.gun[1], d.gun[2], 'jul')) * 24 + MEKKE.boylam / 15 + 24) % 24)}. Örnek gün, iniş günü değil.`;
  }

  function kare(dt: number) {
    if (oynuyor && animAcik() && aktif.sahne.kontrol?.tur === 'gun') {
      oynatZ += dt;
      if (oynatZ >= 0.5) {
        oynatZ = 0;
        const yeni = Number(aralik.value) + 1;
        if (yeni > Number(aralik.max)) oynatDurdur();
        else { aralik.value = String(yeni); deger = yeni; guncelleHedef(); simdi = { ...hedef, az0: simdi.az0, al0: simdi.al0, fov: simdi.fov }; }
      }
    }
    // Kamera ve zaman hedefe doğru yumuşar; hareket azaltılmışsa doğrudan atlar
    if (kirli || hedef.jd !== simdi.jd || hedef.az0 !== simdi.az0 || hedef.al0 !== simdi.al0 || hedef.fov !== simdi.fov) {
      const k = animAcik() ? 1 - Math.exp(-dt * 6) : 1;
      const yaklas = (a: number, b: number) => (Math.abs(b - a) < 1e-4 ? b : a + (b - a) * k);
      simdi = {
        ...hedef,
        jd: yaklas(simdi.jd, hedef.jd),
        az0: simdi.az0 + aci(hedef.az0 - simdi.az0) * (Math.abs(aci(hedef.az0 - simdi.az0)) < 1e-3 ? 1 : k),
        al0: yaklas(simdi.al0, hedef.al0),
        fov: yaklas(simdi.fov, hedef.fov),
      };
      kirli = true;
    }
    if (!kirli || kok.classList.contains('sg-kucuk')) return;
    kirli = false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = tuval.clientWidth, h = tuval.clientHeight;
    if (!w || !h) return;
    if (tuval.width !== Math.round(w * dpr) || tuval.height !== Math.round(h * dpr)) { tuval.width = Math.round(w * dpr); tuval.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = ciz(c, w, h, simdi, ob);
    okumaYaz(simdi, b);
    // Hedefe varılmadıysa bir sonraki kare de çizilsin
    if (hedef.jd !== simdi.jd || hedef.az0 !== simdi.az0 || hedef.al0 !== simdi.al0 || hedef.fov !== simdi.fov) kirli = true;
  }

  const dongu = donguKur({ eleman: kok, adim: (dt) => { ustYuk(); kare(dt); }, otomatik: true, enBuyukDt: 0.1 });
  void dongu;
  // Hareket kapalıyken döngü çalışmaz: tek kare çiz, kaydırıcı ve ayet değişince de çiz
  const tekKare = () => { if (!animAcik() || !dongu.oynuyor) kare(1); };
  aralik.addEventListener('input', tekKare);
  window.addEventListener('resize', tekKare);
  kok.addEventListener('sg:degisti', tekKare);
  requestAnimationFrame(() => kare(1));

  ayrilirkenYap(() => {
    gozlemci?.disconnect();
    olcer.disconnect();
    window.removeEventListener('resize', tekKare);
    window.removeEventListener('resize', yenidenKur);
    oynuyor = false;
  });
}

sayfada(() => {
  document.querySelectorAll<HTMLElement>('[data-sg]').forEach(sureGokKur);
});
export const NOT_CAP = CAP_BUYUTME;
