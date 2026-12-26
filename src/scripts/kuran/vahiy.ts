// KURAN · VAHYİN 23 YILI: sayfa orkestratörü (v0.19). Harita, Oynat, zaman çizgisi, gece şeridi ve sure çubuklarını
// birbirine bağlar. Veri VahiyHaritasi.astro'nun gömdüğü JSON'dan gelir; burada koda gömülü tarih ya da metin yok.
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { renkler } from '../sim/grafik';
import { gokZamaniAyarla } from './gok';
import { geceSeridi, saatYaz } from './gece';
import { Oynatici, type Komut } from './oynat';
import { sureZamani, type Donem, type Hiz } from './veri';
import type { Harita, HaritaOlay, YerV, YolV } from './harita';

interface OlayV {
  id: string;
  baslik: string;
  tarih: string;
  kesinlik: 'gun' | 'ay' | 'yil';
  yer: string;
  yerAd: string;
  yol: string | null;
  yil: number;
  jd: number;
  saatBelli: boolean;
}
interface SureV {
  no: number;
  ad: string;
  ayet: number;
  tur: 'mekki' | 'medeni';
  nuzul: number;
}
interface Veri {
  olaylar: OlayV[];
  yerler: YerV[];
  yollar: YolV[];
  donemler: Donem[];
  sureler: SureV[];
  ayar: { enlem0: number; sinir: [number, number, number, number]; dikeyAbarti: number; araziMeta: string | null; aralik: number; yillar: [number, number] };
}

export async function vahiyKur(kok: HTMLElement) {
  const veri = JSON.parse(kok.querySelector('#vahiy-veri')!.textContent!) as Veri;
  const q = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const qa = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];

  let kapandi = false;
  const temizler: (() => void)[] = [];
  const dinle = (el: HTMLElement | Window | Document, tur: string, fn: (e: any) => void) => {
    el.addEventListener(tur, fn);
    temizler.push(() => el.removeEventListener(tur, fn));
  };
  ayrilirkenYap(() => {
    kapandi = true;
    for (const t of temizler.splice(0)) t();
    gokZamaniAyarla(null); // başka sayfaya geçince gökyüzü yeniden "şimdi"
  });

  const olaylar = veri.olaylar;
  const n = olaylar.length;
  const oyn = new Oynatici(n);
  const harita$ = q('.vh-harita');
  const liste = q('[data-vh-liste]');
  let harita: Harita | null = null;
  const yilEl = q('[data-vh-yil]');
  const yilAdEl = q('[data-vh-yil-ad]');
  const oynaDugme = q<HTMLButtonElement>('[data-vh-oyna]');
  const imlec = q('[data-vh-imlec]');

  const donemOf = (yil: number) => veri.donemler.find((d) => yil >= d.yil[0] && yil < d.yil[1]) ?? veri.donemler[veri.donemler.length - 1];

  // ── Gece şeridi: Güneş ve Ay o gece ──────────────────────────────────────────────────────────────────────
  const geceTuval = q<HTMLCanvasElement>('[data-vh-gece-tuval]');
  const geceYazi = q('[data-vh-gece-yazi]');
  const geceNot = q('[data-vh-gece-not]');
  function geceCiz(o: OlayV) {
    const s = geceSeridi(o.jd);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, geceTuval.clientWidth);
    const h = 64;
    geceTuval.width = Math.round(w * dpr);
    geceTuval.height = Math.round(h * dpr);
    const c = geceTuval.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const N = s.gunes.length - 1;
    for (let i = 0; i <= N; i++) {
      const x0 = (i / (N + 1)) * w;
      const gy = s.gunes[i];
      // renk: gece → alacakaranlık → gündüz (Güneş'in ufuk yüksekliğine göre)
      const t = Math.max(0, Math.min(1, (gy + 18) / 18));
      const gunduz = Math.max(0, Math.min(1, (gy + 0.833) / 8));
      const r = 10 + 30 * t + 40 * gunduz;
      const g = 12 + 26 * t + 85 * gunduz;
      const b = 28 + 70 * t + 110 * gunduz;
      c.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      c.fillRect(x0, 0, w / (N + 1) + 0.6, h - 14);
      if (s.ay[i] > 0.125) {
        c.fillStyle = `rgba(244,238,222,${0.3 + 0.65 * s.aydinlik})`;
        c.fillRect(x0, 34, w / (N + 1) + 0.6, 10);
      }
    }
    const rk = renkler();
    c.font = '10px "JetBrains Mono Variable", ui-monospace, monospace';
    c.fillStyle = rk.soluk;
    c.textBaseline = 'alphabetic';
    for (const hr of [12, 15, 18, 21, 0, 3, 6, 9]) {
      const x = (((hr - 12 + 24) % 24) / 24) * w;
      c.textAlign = x < 8 ? 'left' : 'center';
      c.fillText(String(hr).padStart(2, '0'), x < 8 ? 1 : x, h - 3);
    }
    c.textAlign = 'right';
    c.fillText('12', w - 1, h - 3);
    // olayın anı
    const xo = s.olayKonumu * w;
    c.strokeStyle = rk.sicak;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(xo, 0);
    c.lineTo(xo, h - 14);
    c.stroke();

    geceYazi.textContent =
      `${o.tarih} gecesi (Mekke yerel güneş saati): Güneş ${saatYaz(s.gunesBatis)} sularında batar, ertesi sabah ${saatYaz(s.gunesDogus)} sularında doğar. ` +
      `Ay: ${s.evre.toLowerCase()}, aydınlık oran %${Math.round(s.aydinlik * 100)}; doğuşu ${saatYaz(s.ayDogus)}, batışı ${saatYaz(s.ayBatis)}. ` +
      `Altın çizgi olayın saatidir; açık şerit Ay'ın ufkun üstünde olduğu süredir (parlaklığı aydınlık orana göre).`;
    const notlar: string[] = [];
    if (!o.saatBelli) notlar.push('Bu olayın saati kaynaklarda yok; çizgi yerel saat 21:00 için konmuştur.');
    if (o.kesinlik === 'ay') notlar.push('Yalnız ay biliniyor; gün bu ayın içinde seçilmiş bir örnektir, bu yüzden Ay\u2019ın evresi gerçek olayınkini göstermez.');
    if (o.kesinlik === 'yil') notlar.push('Yalnız yıl biliniyor; gök, o yılın ortasından bir geceyi örnek gösterir. Yıldızların yeri doğrudur, Ay\u2019ın evresi gerçek olayınkini göstermez.');
    geceNot.textContent = notlar.join(' ');
  }

  // ── Seçim: tek yer, her şeyi günceller ───────────────────────────────────────────────────────────────────
  let index = -1;
  const sureEl = q('[data-vh-sureler]');
  function secimUygula(i: number, gecisSure: number, listeyiKaydir = true) {
    index = i;
    const o = olaylar[i];
    for (const li of qa('.vh-olay')) {
      const sec = li.dataset.olay === o.id;
      li.toggleAttribute('data-secili', sec);
      li.querySelector('.vh-olay-dugme')!.setAttribute('aria-expanded', String(sec));
      (li.querySelector('.vh-olay-detay') as HTMLElement).hidden = !sec;
      if (sec && listeyiKaydir) {
        const ust = (li as HTMLElement).offsetTop - liste.offsetTop - 6;
        liste.scrollTo({ top: Math.max(0, ust), behavior: animAcik() ? 'smooth' : 'auto' });
      }
    }
    for (const b of qa('.vh-cetvel-olay')) b.setAttribute('aria-current', String(b.dataset.olay === o.id));
    const y0 = veri.ayar.yillar[0];
    imlec.hidden = false;
    imlec.style.left = `${((o.yil - y0) / veri.ayar.aralik) * 100}%`;
    yilEl.textContent = String(Math.floor(o.yil));
    yilAdEl.textContent = o.baslik;
    // dönem vurgusu (cetvel, sure bantları, çubuklar)
    const d = donemOf(o.yil);
    for (const el of qa('[data-donem]')) {
      if (el.classList.contains('vh-cubuk')) el.toggleAttribute('data-vurgulu', el.dataset.donem === d.id);
      else el.toggleAttribute('data-vurgu', el.dataset.donem === d.id);
    }
    sureEl.setAttribute('data-vurgu', d.id);
    // gidilmiş yollar: yalnız Oynat sırasında birikir
    if (harita) {
      harita.gidilenYollar(oyn.oynuyor ? (olaylar.slice(0, i).map((x) => x.yol).filter(Boolean) as string[]) : []);
      harita.sec(o.id, gecisSure);
    }
    gokZamaniAyarla(o.jd);
    geceCiz(o);
    oynaArayuz();
  }

  function komutlar(k: Komut[], listeyiKaydir = true) {
    for (const c of k) {
      if (c.tur === 'git') secimUygula(c.index, c.gecisSure, listeyiKaydir);
    }
    oynaArayuz();
  }
  function oynaArayuz() {
    const sonda = oyn.index >= n - 1 && oyn.faz === 'bekle' && !oyn.oynuyor && oyn.index >= 0;
    oynaDugme.textContent = oyn.oynuyor ? '⏸ Duraklat' : sonda ? '↻ Yeniden oynat' : oyn.index >= 0 ? '▶ Devam' : '▶ Oynat';
    oynaDugme.setAttribute('aria-pressed', String(oyn.oynuyor));
  }

  // ── Oynat döngüsü: yalnız oynarken ve harita ekrandayken ilerler ─────────────────────────────────────────
  let ekranda = true;
  let tikSon = 0;
  let tikId = 0;
  function tik(t: number) {
    tikId = 0;
    if (kapandi || !oyn.oynuyor) return;
    if (ekranda && !document.hidden && tikSon) komutlar(oyn.ilerle(Math.min(0.1, (t - tikSon) / 1000)));
    tikSon = t;
    if (oyn.oynuyor) tikId = requestAnimationFrame(tik);
  }
  function tikBaslat() {
    if (!tikId) {
      tikSon = 0;
      tikId = requestAnimationFrame(tik);
    }
  }
  const io = new IntersectionObserver((l) => (ekranda = l[l.length - 1].isIntersecting), { threshold: 0.02 });
  io.observe(harita$);
  temizler.push(() => io.disconnect());

  function duraklat() {
    if (!oyn.oynuyor) return;
    komutlar(oyn.duraklat());
  }
  dinle(oynaDugme, 'click', () => {
    if (oyn.oynuyor) duraklat();
    else {
      komutlar(oyn.oyna());
      tikBaslat();
    }
    oynaArayuz();
  });
  dinle(q('[data-vh-ileri]'), 'click', () => komutlar(oyn.ileri()));
  dinle(q('[data-vh-geri]'), 'click', () => komutlar(oyn.geri()));
  for (const b of qa<HTMLButtonElement>('[data-vh-hiz]'))
    dinle(b, 'click', () => {
      oyn.hizAyarla(b.dataset.vhHiz as Hiz);
      for (const x of qa('[data-vh-hiz]')) x.setAttribute('aria-pressed', String(x === b));
    });

  // elle seçim (liste, cetvel, haritadaki işaret): Oynat durur, kamera 1,2 sn süzülür
  function elleSec(id: string, listeyiKaydir = true) {
    const i = olaylar.findIndex((o) => o.id === id);
    if (i < 0) return;
    if (oyn.oynuyor) oyn.duraklat();
    komutlar(oyn.sec(i), listeyiKaydir);
  }
  for (const b of qa('.vh-olay-dugme'))
    dinle(b, 'click', () => elleSec((b.closest('.vh-olay') as HTMLElement).dataset.olay!, false));
  for (const b of qa('.vh-cetvel-olay')) dinle(b, 'click', () => elleSec(b.dataset.olay!));

  // ── Sure çubukları ───────────────────────────────────────────────────────────────────────────────────────
  const bilgi = q('[data-vh-sure-bilgi]');
  const sureHarita = new Map(veri.sureler.map((s) => [s.no, s]));
  let sureSecili: number | null = null;
  function sureBilgi(no: number) {
    const s = sureHarita.get(no)!;
    const d = veri.donemler.find((x) => s.nuzul >= x.konum[0] && s.nuzul <= x.konum[1])!;
    let t = `${s.no}. ${s.ad} · ${s.ayet} ayet · ${s.tur === 'mekki' ? 'Mekkî' : 'Medenî'} · nüzul sırası ${s.nuzul} · dönem: ${d.ad} (yorum)`;
    if (sureEl.dataset.siralama === 'zaman') t += ` · yaklaşık ${sureZamani(s, veri.donemler).toFixed(1)} (yorum)`;
    bilgi.textContent = t;
  }
  for (const b of qa('.vh-cubuk')) {
    const no = Number(b.dataset.no);
    dinle(b, 'pointerenter', () => sureBilgi(no));
    dinle(b, 'focus', () => sureBilgi(no));
    dinle(b, 'pointerleave', () => sureSecili !== null && sureBilgi(sureSecili));
    dinle(b, 'click', () => {
      sureSecili = no;
      for (const x of qa('.vh-cubuk')) x.setAttribute('aria-current', String(x === b));
      sureBilgi(no);
    });
  }
  for (const b of qa<HTMLButtonElement>('[data-vh-siralama]'))
    dinle(b, 'click', () => {
      sureEl.dataset.siralama = b.dataset.vhSiralama;
      for (const x of qa('[data-vh-siralama]')) x.setAttribute('aria-pressed', String(x === b));
      if (sureSecili !== null) sureBilgi(sureSecili);
    });

  // ── Harita ───────────────────────────────────────────────────────────────────────────────────────────────
  try {
    const [{ haritaKur }, kiyiModul] = await Promise.all([import('./harita'), import('../../data/kuran/kiyi.json')]);
    if (kapandi) return;
    const kiyi = (kiyiModul as any).default ?? kiyiModul;
    const hOlaylar: HaritaOlay[] = olaylar.map((o) => ({ id: o.id, baslik: o.baslik, yer: o.yer, yol: o.yol ?? undefined, jd: o.jd }));
    const araziNot = q('[data-vh-arazi]');
    const araziMetin = q('[data-vh-arazi-not]');
    harita = await haritaKur({
      kap: harita$,
      yerler: veri.yerler,
      yollar: veri.yollar,
      olaylar: hOlaylar,
      kiyi,
      ayar: veri.ayar,
      olayaTikla: (id) => elleSec(id),
      serbest: () => duraklat(),
      sehreGit: (id) => q<HTMLAnchorElement>(`[data-vh-sehir="${id}"]`).click(),
      yaklasti: (id, yakin) => {
        const dugme = q(`[data-vh-sehir="${id}"]`);
        dugme.hidden = !yakin;
      },
      araziDurumu: (d, kaynak) => {
        if (d === 'yok') {
          araziNot.hidden = false;
          araziNot.textContent = 'Yükseklik verisi yok: arazi düz çizildi';
          araziMetin.textContent = 'Yükseklik verisi bu sürümde yok: arazi düz çizilir; kıyı çizgisi, yerler ve yollar gerçek koordinatlardır. Dağlar ve vadiler, veri eklenince kendiliğinden açılır.';
          q('.vh-abarti').hidden = true;
        } else {
          araziMetin.textContent = `Arazi yüksekliğe göre kabartılmıştır${kaynak ? ` (kaynak: ${kaynak})` : ''}; renk yüksekliğe ve eğime göre verilir. Deniz tabanı çizilmez. Dikey abartı kaydırıcıdadır; abartılı çizilmiş yamaçlar gerçektekinden diktir.`;
        }
      },
    });
    if (kapandi) return;
    q('[data-vh-yukleniyor]').hidden = true;
    if (index >= 0) harita.sec(olaylar[index].id, 0);
  } catch (e) {
    console.error('Harita açılamadı:', e);
    q('[data-vh-yukleniyor]').hidden = true;
    q('[data-vh-webgl]').hidden = false;
    for (const a of qa('.vh-arac-ust')) a.hidden = true;
  }

  for (const b of qa<HTMLButtonElement>('[data-vh-olcek]'))
    dinle(b, 'click', () => {
      if (oyn.oynuyor) duraklat();
      harita?.olcek(b.dataset.vhOlcek as 'bolge' | 'hicaz');
      for (const x of qa('[data-vh-olcek]')) x.setAttribute('aria-pressed', String(x === b));
    });
  const abartiGirdi = q<HTMLInputElement>('[data-vh-abarti]');
  dinle(abartiGirdi, 'input', () => {
    q('[data-vh-abarti-deger]').textContent = `${abartiGirdi.value}×`;
    harita?.abarti(Number(abartiGirdi.value));
  });
  dinle(q('[data-vh-tam]'), 'click', () => harita?.tamEkran());

  // adres çubuğundan doğrudan olay: #olay=hicret
  const m = /^#olay=([a-z0-9-]+)$/.exec(location.hash);
  if (m) elleSec(m[1]);
  // adres çubuğundan doğrudan sure: #sure=93 (sure çubuğunu seçer ve görünür yere getirir)
  const ms = /^#sure=(\d{1,3})$/.exec(location.hash);
  if (ms) {
    const cubuk = qa<HTMLElement>('.vh-cubuk').find((x) => Number(x.dataset.no) === Number(ms[1]));
    if (cubuk) {
      cubuk.click();
      cubuk.scrollIntoView({ block: 'center' });
    }
  }
  oynaArayuz();
}
