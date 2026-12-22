// GÜNLÜK DÜŞÜNCE sayfasının tarayıcı betiği (v0.15).
// Bugünün sorusunu İstanbul gününe göre seçer, cevabı yazdıkça tarayıcıda saklar, "Claude'da tartış" bağlantısını
// ve Kopyala mesajını günceller, geçmiş listesini kurar, cevapları tek .md dosyası olarak indirir.
// Seçim ve metin mantığı src/lib/dusunce.ts'te (testli); burası sadece sayfaya bağlar.
import { sayfada, ayrilirkenYap } from './sayfa';
import {
  TUR_ADLARI,
  ZORLUK_ADLARI,
  istanbulGunu,
  gunOku,
  gununSorusu,
  gecmis,
  gunYaz,
  gunNo,
  cevapAnahtari,
  cevapOku,
  cevaplarMarkdown,
  indirmeDosyaAdi,
  tartismaMesaji,
  CLAUDE_YENI_SOHBET,
  type Soru,
  type Gun,
  type IndirmeGirdisi,
} from '../lib/dusunce';

interface Veri {
  baslangic: string;
  /** Sitenin taban adresi (BASE_URL), "Sitede:" bağlantıları için */
  taban: string;
  sorular: Soru[];
}

const $ = <T extends Element>(kok: ParentNode, sec: string) => kok.querySelector<T>(sec);

function depoOku(anahtar: string): string | null {
  try {
    return localStorage.getItem(anahtar);
  } catch {
    return null;
  }
}
function depoYaz(anahtar: string, deger: string | null) {
  try {
    if (deger === null) localStorage.removeItem(anahtar);
    else localStorage.setItem(anahtar, deger);
  } catch {
    /* gizli sekmede hafıza kapalı olabilir; cevap sayfada kalır, indirme dosyası yedek */
  }
}

function kur() {
  const bulunan = document.querySelector<HTMLElement>('[data-dusunce]');
  const veriEl = document.getElementById('dusunce-veri');
  if (!bulunan || !veriEl) return;
  const kok: HTMLElement = bulunan;
  const veri: Veri = JSON.parse(veriEl.textContent || '{}');
  const baslangic = gunOku(veri.baslangic);

  const el = {
    etiket: $<HTMLElement>(kok, '[data-etiket]')!,
    tur: $<HTMLElement>(kok, '[data-tur]')!,
    zorluk: $<HTMLElement>(kok, '[data-zorluk]')!,
    haftalik: $<HTMLElement>(kok, '[data-haftalik]')!,
    tarih: $<HTMLElement>(kok, '[data-tarih]')!,
    metin: $<HTMLElement>(kok, '[data-soru-metin]')!,
    bak: $<HTMLElement>(kok, '[data-bak]')!,
    ipucu: $<HTMLDetailsElement>(kok, '[data-ipucu-kutu]')!,
    ipucuMetin: $<HTMLElement>(kok, '[data-ipucu]')!,
    olcekKutu: $<HTMLDetailsElement>(kok, '[data-olcek-kutu]')!,
    olcek: $<HTMLElement>(kok, '[data-olcek]')!,
    cevap: $<HTMLTextAreaElement>(kok, '[data-cevap]')!,
    durum: $<HTMLElement>(kok, '[data-cevap-durum]')!,
    tartis: $<HTMLAnchorElement>(kok, '[data-tartis]')!,
    kopyala: $<HTMLButtonElement>(kok, '[data-kopyala]')!,
    kopyaDurum: $<HTMLElement>(kok, '[data-kopya-durum]')!,
    indir: $<HTMLButtonElement>(kok, '[data-indir]')!,
    bugunDon: $<HTMLButtonElement>(kok, '[data-bugune-don]')!,
    liste: $<HTMLElement>(kok, '[data-gecmis]')!,
    gecmisSayi: $<HTMLElement>(kok, '[data-gecmis-sayi]')!,
  };

  let bugun: Gun = istanbulGunu(new Date());
  let bugununSorusu: Soru = gununSorusu(veri.sorular, bugun, baslangic);
  let gosterilen: Soru = bugununSorusu;
  let gosterilenGun: Gun = bugun;

  const cevapMetni = (s: Soru) => cevapOku(depoOku(cevapAnahtari(s.id)))?.metin ?? '';

  /** Mesajı ve bağlantıyı yazılı cevaba göre günceller. */
  function tartismaGuncelle() {
    el.tartis.href = CLAUDE_YENI_SOHBET;
  }

  function soruGoster(soru: Soru, gun: Gun) {
    gosterilen = soru;
    gosterilenGun = gun;
    const bugunMu = soru.id === bugununSorusu.id && gunNo(gun) === gunNo(bugun);
    el.etiket.textContent = soru.haftalik ? 'HAFTANIN SORUSU' : bugunMu ? 'BUGÜNÜN SORUSU' : 'ESKİ SORU';
    el.tur.textContent = TUR_ADLARI[soru.tur];
    el.zorluk.textContent = ZORLUK_ADLARI[soru.zorluk] ?? '';
    el.haftalik.hidden = !soru.haftalik;
    el.tarih.textContent = bugunMu ? gunYaz(bugun) : `En son çıktığı gün: ${gunYaz(gun, false)}`;
    el.metin.textContent = soru.metin.trim();
    el.ipucuMetin.textContent = soru.ipucu.trim();
    el.ipucu.open = false;
    if (soru.olcek) {
      el.olcek.textContent = soru.olcek;
      el.olcekKutu.hidden = false;
      el.olcekKutu.open = false;
    } else {
      el.olcekKutu.hidden = true;
    }
    if (soru.bak) {
      const a = document.createElement('a');
      a.href = veri.taban.replace(/\/$/, '') + '/' + soru.bak.yol.replace(/^\/+|\/+$/g, '') + '/';
      a.textContent = soru.bak.ad;
      el.bak.replaceChildren('Sitede: ', a);
      el.bak.hidden = false;
    } else {
      el.bak.hidden = true;
    }
    el.cevap.value = cevapMetni(soru);
    el.durum.textContent = el.cevap.value ? 'Bu tarayıcıda kayıtlı' : 'Yazdıkça bu tarayıcıda saklanır';
    el.kopyaDurum.textContent = '';
    el.bugunDon.hidden = bugunMu;
    tartismaGuncelle();
    listeCiz();
  }

  function listeCiz() {
    const satirlar = gecmis(veri.sorular, bugun, baslangic);
    el.gecmisSayi.textContent = satirlar.length ? `${satirlar.length} soru` : '';
    const ogeler = satirlar.map(({ soru, gun }) => {
      const li = document.createElement('li');
      const dugme = document.createElement('button');
      dugme.type = 'button';
      dugme.className = 'gecmis-oge';
      dugme.dataset.soru = soru.id;
      if (soru.id === gosterilen.id) dugme.setAttribute('aria-current', 'true');
      const cevapli = cevapMetni(soru) !== '';
      const iz = document.createElement('span');
      iz.className = 'gecmis-iz' + (cevapli ? ' dolu' : '');
      iz.title = cevapli ? 'Cevap yazdın' : 'Cevap yazılmadı';
      iz.setAttribute('aria-label', iz.title);
      const gv = document.createElement('span');
      gv.className = 'gecmis-gun etiket soluk';
      gv.textContent = gunYaz(gun, false) + ' · ' + TUR_ADLARI[soru.tur] + (soru.haftalik ? ' · haftanın sorusu' : '');
      const m = document.createElement('span');
      m.className = 'gecmis-metin';
      m.textContent = soru.metin.trim();
      dugme.append(iz, gv, m);
      dugme.addEventListener('click', () => {
        soruGoster(soru, gun);
        kok.scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.replaceState(null, '', '#' + soru.id);
      });
      li.append(dugme);
      return li;
    });
    el.liste.replaceChildren(...ogeler);
  }

  // ---- Cevap saklama ----
  let zamanlayici = 0;
  function cevapKaydet() {
    window.clearTimeout(zamanlayici);
    const m = el.cevap.value;
    if (m.trim() === '') depoYaz(cevapAnahtari(gosterilen.id), null);
    else depoYaz(cevapAnahtari(gosterilen.id), JSON.stringify({ metin: m, guncelleme: new Date().toISOString() }));
    el.durum.textContent = m.trim() === '' ? 'Yazdıkça bu tarayıcıda saklanır' : 'Kaydedildi · bu tarayıcıda';
    listeCiz();
  }
  el.cevap.addEventListener('input', () => {
    tartismaGuncelle();
    el.durum.textContent = 'Yazıyorsun…';
    window.clearTimeout(zamanlayici);
    zamanlayici = window.setTimeout(cevapKaydet, 350);
  });
  el.cevap.addEventListener('blur', cevapKaydet);
  const kapanirken = () => {
    if (zamanlayici) cevapKaydet();
  };
  window.addEventListener('pagehide', kapanirken);

  // ---- Claude'da tartış ----
  async function panoyaKopyala(metin: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(metin);
      return true;
    } catch {
      const t = document.createElement('textarea');
      t.value = metin;
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.append(t);
      t.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      t.remove();
      return ok;
    }
  }
  // Tartış: önce mesaj panoya, sonra bağlantı kendi işini yapıp yeni sekmede Claude'u açar.
  el.tartis.addEventListener('click', () => {
    void panoyaKopyala(tartismaMesaji(gosterilen, el.cevap.value)).then((ok) => {
      el.kopyaDurum.textContent = ok
        ? 'Mesaj panoya kopyalandı. Açılan Claude sekmesinde mesaj kutusuna yapıştır (⌘V) ve gönder.'
        : 'Kopyalanamadı; tarayıcı izin vermedi. Önce "Kopyala"yı dene.';
    });
  });
  el.kopyala.addEventListener('click', async () => {
    const ok = await panoyaKopyala(tartismaMesaji(gosterilen, el.cevap.value));
    el.kopyaDurum.textContent = ok ? 'Mesaj panoya kopyalandı; Claude\u2019a yapıştırabilirsin.' : 'Kopyalanamadı; tarayıcı izin vermedi.';
  });

  // ---- Cevaplarımı indir ----
  el.indir.addEventListener('click', () => {
    cevapKaydet();
    const girdiler: IndirmeGirdisi[] = [];
    for (const soru of veri.sorular) {
      const c = cevapOku(depoOku(cevapAnahtari(soru.id)));
      if (c) girdiler.push({ soru, cevap: c });
    }
    const simdi = new Date();
    const blob = new Blob([cevaplarMarkdown(girdiler, simdi)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = indirmeDosyaAdi(simdi);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  el.bugunDon.addEventListener('click', () => {
    soruGoster(bugununSorusu, bugun);
    history.replaceState(null, '', location.pathname + location.search);
  });

  // ---- Gece yarısı (İstanbul) sayfa açıkken geçerse bugünün sorusunu yenile ----
  const gunKontrol = window.setInterval(() => {
    const yeni = istanbulGunu(new Date());
    if (gunNo(yeni) === gunNo(bugun)) return;
    const bugunGoruluyordu = gosterilen.id === bugununSorusu.id && gunNo(gosterilenGun) === gunNo(bugun);
    bugun = yeni;
    bugununSorusu = gununSorusu(veri.sorular, bugun, baslangic);
    if (bugunGoruluyordu) soruGoster(bugununSorusu, bugun);
    else listeCiz();
  }, 30000);

  ayrilirkenYap(() => {
    kapanirken();
    window.clearInterval(gunKontrol);
    window.clearTimeout(zamanlayici);
    window.removeEventListener('pagehide', kapanirken);
  });

  // ---- İlk gösterim: adres #<soru kimliği> ise ve o soru çıkmışsa (geleceğin sorusu açılmaz) onu göster ----
  const istenen = decodeURIComponent(location.hash.replace(/^#/, ''));
  const gecmisSatir = istenen ? gecmis(veri.sorular, bugun, baslangic).find((s) => s.soru.id === istenen) : undefined;
  if (gecmisSatir) soruGoster(gecmisSatir.soru, gecmisSatir.gun);
  else soruGoster(bugununSorusu, bugun);
  kok.dataset.hazir = '';
}

sayfada(kur);
