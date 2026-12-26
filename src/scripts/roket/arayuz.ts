// DİKEY İNİŞ ROKETİ ARAYÜZÜ: sahne, panel, klavye ve karşılaştırma. Hesap burada değil: sim.ts, fizik.ts, kontrol.ts, kalman.ts.
// Yaşam döngüsü: döngü sahne ekranda değilken ve sekme gizliyken durur (donguKur); sayfadan çıkarken dinleyiciler,
// zamanlayıcılar ve WebGL bağlamı ayrilirkenYap ile temizlenir. Klavye yalnız sahne odaktayken çalışır.
import { araclar, kartlar } from './kayit';
import { kartUygula, type AracTanimi } from './tanim.ts';
import { Simulasyon, type Mod, type Iz } from './sim.ts';
import { varsayilanAnahtarlar, type Anahtarlar, type SensorAdi } from './sensor.ts';
import { pidVarsayilan, lqrVarsayilan, lqrCizelge, type PidKazanc, type LqrAyar } from './kontrol.ts';
import { kutleOzellik, askiDurumu, itkiSiniri, kolBul, G } from './fizik.ts';
import { bolgeEgrisi, yakitHizSiniri, durmaMesafesi, basitDurmaMesafesi, type BolgeNokta } from './kurtarilamaz.ts';
import { roketSahnesi } from './sahne3';
import { yukseklikGrafigi, hataGrafigi, bolgeGrafigi, karsilastirmaGrafigi, tutumGrafigi, type KarsilastirmaSeri } from './grafikler';
import { hudKutusu, hudYaz } from '../gorsel/hud';
import { sozlukRengi } from '../gorsel/renkler';
import { donguKur } from '../sim/dongu';
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { ayrilirkenYap } from '../sayfa';

const R2D = 180 / Math.PI;
const fmt = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',').replace('-', '−') : '—');
const NEDEN: Record<string, string> = {
  yumusak: 'Yumuşak iniş',
  sert: 'Sert iniş: dikey hız sınırı aşıldı',
  egik: 'Eğik indi: eğim sınırı aşıldı',
  devrildi: 'Devrildi',
  yanal: 'Yan hızla indi: yatay hız sınırı aşıldı',
  zaman: 'Süre doldu: inemedi',
  kayboldu: 'Uzaklaştı',
};
const SENSOR_AD: Record<SensorAdi, keyof AracTanimi['kart']['bloklar']> = { jiro: 'jiro', ivme: 'ivme', baro: 'baro', gnss: 'gnss', lazer: 'lazer' };

interface Kayit {
  iz: Iz;
  imza: string;
  vz: number;
  vx: number;
  egim: number;
  mp: number;
  x: number;
  t: number;
  neden: string;
}

export function roketKur(kok: HTMLElement): void {
  const q = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const qa = <T extends Element = HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const sahneEl = q('[data-sahne]');
  const taban = araclar[0];
  const ayar = {
    mod: 'ben' as Mod,
    senIdx: 0,
    tohum: taban.senaryolar[0].tohum,
    motor: taban.motor.tip,
    hiz: 1,
    takip: true,
    donguIdx: 0,
    kartId: taban.kart.id,
    yakin: false,
    yardim: true,
    sw: varsayilanAnahtarlar(),
    pid: pidVarsayilan(),
    lqr: lqrVarsayilan(),
  };
  const etkinArac = (): AracTanimi => {
    const k = kartlar.find((x) => x.id === ayar.kartId) ?? taban.kart;
    const a = kartUygula(taban, k);
    return { ...a, motor: { ...a.motor, tip: ayar.motor } };
  };
  let arac = etkinArac();
  const senaryo = () => ({ ...arac.senaryolar[ayar.senIdx], tohum: ayar.tohum });
  const imza = () => JSON.stringify([ayar.senIdx, ayar.tohum, ayar.motor, ayar.donguIdx, ayar.kartId, ayar.sw, ayar.pid, ayar.lqr]);

  q('[data-arac-ad]').textContent = `${taban.ad}${taban.ornek ? ' · örnek değerler: takımın roketi değil' : ''}`;
  q('[data-ornek]').hidden = !taban.ornek;

  // ---------- sahne ----------
  const R3 = roketSahnesi(sahneEl, arac);
  const hudYer = q('[data-hud-yer]');
  const kUcus = hudKutusu('Uçuş', [{ ad: 'Yükseklik (ayak)', id: 'h' }, { ad: 'Düşey hız', id: 'vz' }, { ad: 'Yatay hız', id: 'vx' }, { ad: 'Eğim θ', id: 'th' }], { nokta: 'z' });
  const kMotor = hudKutusu('Motor ve kütle', [{ ad: 'Gaz / itki', id: 'T' }, { ad: 'İtki yönü δ', id: 'dl' }, { ad: 'Kütle', id: 'm' }, { ad: 'Kalan yakıt', id: 'mp' }, { ad: 'İtki / ağırlık', id: 'tw' }], { nokta: 'sonuc' });
  const kBolge = hudKutusu('Kurtarılamaz sınır', [{ ad: 'Sayısal', id: 'bs' }, { ad: 'v²/(2a)', id: 'bb' }, { ad: 'Fark', id: 'bf', sonuc: true }, { ad: 'Marj (h − sınır)', id: 'bm', sonuc: true }], { nokta: 'kisit' });
  const kIniş = hudKutusu('İniş ölçümü', [{ ad: 'İniş hızı', id: 'iv', sonuc: true }, { ad: 'Eğim', id: 'ie', sonuc: true }, { ad: 'Kalan yakıt', id: 'iy', sonuc: true }], { nokta: 'sonuc' });
  hudYer.append(kUcus, kMotor, kBolge, kIniş);

  // ---------- durum ----------
  let sim: Simulasyon;
  const kayitlar: Partial<Record<Mod, Kayit>> = {};
  const pilot = { lam: 0, sol: false, sag: false, art: false, eks: false };
  const tus = new Set<string>();
  let bolge = { egri: [] as BolgeNokta[], yakitV: 40, sayisal: NaN, basit: NaN, sonT: -1 };
  let lazerAcilis = -1;
  let hesapId = 0;
  let sonGrafik = 0;
  let iptal = false;
  let basladi = false; // BEN modunda uçuş, pilot bir tuşa basana (ya da Oynat'a) kadar bekler: elinde komut yokken roket düşmesin

  function yeniUcus(odak = true) {
    arac = etkinArac();
    hesapId++;
    sim = new Simulasyon({ arac: taban, senaryo: senaryo(), mod: ayar.mod, sw: ayar.sw, donguIdx: ayar.donguIdx, motorTipi: ayar.motor, pid: ayar.pid, lqr: ayar.lqr });
    // kart profili etkin aracın aviyonik/sensör değerlerini değiştirebilir: yeni nesneye geçir
    (sim as { a: AracTanimi }).a = arac;
    pilot.lam = 0;
    basladi = ayar.mod !== 'ben';
    lazerAcilis = -1;
    bolge.sonT = -1;
    q('[data-sonuc]').hidden = true;
    kok.dataset.bitti = '0';
    ciz(true);
    if (odak) sahneEl.focus({ preventScroll: true });
  }

  // ---------- paneller ----------
  const secSen = q<HTMLSelectElement>('[data-sen]');
  taban.senaryolar.forEach((s, i) => secSen.append(new Option(`${s.ad}: ${s.aciklama}`, String(i))));
  const girTohum = q<HTMLInputElement>('[data-tohum]');
  girTohum.value = String(ayar.tohum);
  q<HTMLSelectElement>('[data-motor]').value = ayar.motor;
  const secKart = q<HTMLSelectElement>('[data-kart]');
  kartlar.forEach((k) => secKart.append(new Option(k.ad, k.id)));
  secKart.value = ayar.kartId;
  const secDongu = q<HTMLSelectElement>('[data-dongu]');
  taban.aviyonik.donguler.forEach((d, i) => secDongu.append(new Option(`${fmt(d * 1000, d < 0.01 ? 1 : 0)} ms (${fmt(1 / d, 0)} Hz)`, String(i))));

  function yeniKosul() {
    // Yeni senaryo/tohum/motor/döngü: kayıtlı uçuşlar artık aynı koşulda değil; tablo bunu "farklı koşul" diye gösterir.
    yeniUcus();
    tabloYaz();
  }
  secSen.addEventListener('change', () => {
    ayar.senIdx = Number(secSen.value);
    ayar.tohum = taban.senaryolar[ayar.senIdx].tohum;
    girTohum.value = String(ayar.tohum);
    yeniKosul();
  });
  girTohum.addEventListener('change', () => {
    ayar.tohum = Math.max(1, Math.min(9999, Math.round(Number(girTohum.value) || 1)));
    girTohum.value = String(ayar.tohum);
    yeniKosul();
  });
  q<HTMLSelectElement>('[data-motor]').addEventListener('change', (e) => {
    ayar.motor = (e.target as HTMLSelectElement).value as AracTanimi['motor']['tip'];
    yeniKosul();
  });
  q<HTMLSelectElement>('[data-hiz]').addEventListener('change', (e) => (ayar.hiz = Number((e.target as HTMLSelectElement).value)));
  q<HTMLSelectElement>('[data-kamera]').addEventListener('change', (e) => ((ayar.takip = (e.target as HTMLSelectElement).value === 'takip'), ciz(true)));
  secKart.addEventListener('change', () => ((ayar.kartId = secKart.value), yeniKosul()));
  secDongu.addEventListener('change', () => ((ayar.donguIdx = Number(secDongu.value)), yeniKosul()));
  q<HTMLInputElement>('[data-yardim]').addEventListener('change', (e) => ((ayar.yardim = (e.target as HTMLInputElement).checked), yeniUcus()));
  q<HTMLInputElement>('[data-yakin]').addEventListener('change', (e) => ((ayar.yakin = (e.target as HTMLInputElement).checked), ciz(true)));
  qa('[data-mod]').forEach((b) =>
    b.addEventListener('click', () => {
      ayar.mod = b.dataset.mod as Mod;
      q('.rk-yardim').hidden = ayar.mod !== 'ben';
      qa('[data-mod]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      yeniUcus();
    }),
  );

  // anahtarlar
  const ANAHTAR: { id: keyof Anahtarlar; ad: string }[] = [
    { id: 'ivmeGurultu', ad: 'İvmeölçer gürültüsü ve sapması' },
    { id: 'jiroGurultu', ad: 'Jiroskop gürültüsü ve sapması' },
    { id: 'baroHata', ad: 'Barometre hatası (sapma + gürültü)' },
    { id: 'gecikenMotor', ad: 'Geciken motor (ölü zaman + yavaş yanıt)' },
    { id: 'gnss', ad: 'GNSS (5 Hz): yatay konum ve hız' },
    { id: 'lazer', ad: 'Aşağı bakan lazer mesafe ölçer' },
    { id: 'kalman', ad: 'Kalman süzgeci' },
  ];
  const anahtarYer = q('[data-anahtarlar]');
  for (const a of ANAHTAR) {
    const l = document.createElement('label');
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.checked = ayar.sw[a.id];
    c.dataset.sw = a.id;
    c.addEventListener('change', () => {
      ayar.sw[a.id] = c.checked;
      yeniKosul(); // anahtar değişince aynı tohumla baştan: üç uçuş hep aynı koşulda kıyaslanır
    });
    l.append(c, document.createTextNode(a.ad));
    anahtarYer.append(l);
  }

  // kaydırıcılar
  interface Kay {
    ad: string;
    id: string;
    min: number;
    max: number;
    adim: number;
    log?: boolean;
    d: number;
  }
  function kaydiricilar(yer: HTMLElement, tanimlar: Kay[], oku: (id: string) => number, yaz: (id: string, v: number) => void, degisti: () => void) {
    yer.textContent = '';
    for (const t of tanimlar) {
      const s = document.createElement('div');
      s.className = 'rk-satir';
      const ad = document.createElement('span');
      ad.textContent = t.ad;
      const r = document.createElement('input');
      r.type = 'range';
      r.min = String(t.min);
      r.max = String(t.max);
      r.step = String(t.adim);
      const o = document.createElement('output');
      const goster = (v: number) => (o.textContent = fmt(v, v >= 100 ? 0 : 2));
      r.value = String(t.log ? Math.log10(oku(t.id)) : oku(t.id));
      goster(oku(t.id));
      r.addEventListener('input', () => {
        const v = t.log ? 10 ** Number(r.value) : Number(r.value);
        yaz(t.id, v);
        goster(v);
        degisti();
      });
      s.append(ad, r, o);
      yer.append(s);
    }
  }
  const PID_T: Kay[] = [
    { ad: 'Eğim Kp', id: 'Kth', min: -1, max: 1, adim: 0.01, log: true, d: 1.6 },
    { ad: 'Eğim Kd', id: 'Kdth', min: 0, max: 1.5, adim: 0.01, d: 0.38 },
    { ad: 'Eğim Ki', id: 'Kith', min: 0, max: 2, adim: 0.01, d: 0.3 },
    { ad: 'Konum → hız', id: 'Kpx', min: 0, max: 1, adim: 0.01, d: 0.22 },
    { ad: 'Hız → ivme (yat.)', id: 'Kvx', min: 0, max: 3, adim: 0.01, d: 0.9 },
    { ad: 'Düşey Kp', id: 'Kpv', min: 0.2, max: 6, adim: 0.05, d: 1.6 },
    { ad: 'Düşey Ki', id: 'Kiv', min: 0, max: 2, adim: 0.01, d: 0.5 },
  ];
  const LQR_T: Kay[] = [
    { ad: 'qθ (eğim)', id: 'qth', min: -1, max: 3, adim: 0.02, log: true, d: 20 },
    { ad: 'qω (dönme hızı)', id: 'qw', min: -2, max: 2, adim: 0.02, log: true, d: 2 },
    { ad: 'qx (konum)', id: 'qx', min: -2, max: 2, adim: 0.02, log: true, d: 0.4 },
    { ad: 'qv (yatay hız)', id: 'qv', min: -2, max: 2, adim: 0.02, log: true, d: 2 },
    { ad: 'R (gimbal)', id: 'r', min: 1, max: 5, adim: 0.02, log: true, d: 4000 },
  ];
  let lqrZaman = 0;
  const pidYer = q('[data-pid-yer]');
  const lqrYer = q('[data-lqr-yer]');
  // Kth log kaydırıcı: 0.1…10 aralığı için log10 değeri kullanılır
  const pidKur = () =>
    kaydiricilar(pidYer, PID_T, (id) => (ayar.pid as unknown as Record<string, number>)[id], (id, v) => ((ayar.pid as unknown as Record<string, number>)[id] = v), () => yeniKosulGecikmeli());
  const lqrKur = () =>
    kaydiricilar(lqrYer, LQR_T, (id) => (ayar.lqr as unknown as Record<string, number>)[id], (id, v) => ((ayar.lqr as unknown as Record<string, number>)[id] = v), () => {
      ayar.lqr.Kmanuel = undefined;
      q<HTMLInputElement>('[data-elle]').checked = false;
      yeniKosulGecikmeli();
    });
  pidKur();
  lqrKur();
  q('[data-pid-sifirla]').addEventListener('click', () => ((ayar.pid = pidVarsayilan()), pidKur(), yeniKosul()));
  q('[data-lqr-sifirla]').addEventListener('click', () => ((ayar.lqr = lqrVarsayilan()), lqrKur(), kGoster(), yeniKosul()));
  let gecikme = 0;
  function yeniKosulGecikmeli() {
    window.clearTimeout(gecikme);
    gecikme = window.setTimeout(() => {
      yeniKosul();
      kGoster();
    }, 180);
  }

  // LQR K görüntüsü ve elle girişi
  const kYer = q('[data-k-yer]');
  const KAD = ['∫x', 'x', 'vₓ', 'θ', 'ω'];
  const kGir: HTMLInputElement[] = KAD.map((ad, i) => {
    const l = document.createElement('label');
    const s = document.createElement('span');
    s.textContent = `K${i + 1} (${ad})`;
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.step = '0.001';
    inp.disabled = true;
    inp.addEventListener('change', () => {
      ayar.lqr.Kmanuel = kGir.map((x) => Number(x.value));
      yeniKosul();
    });
    l.append(s, inp);
    kYer.append(l);
    return inp;
  });
  function kGoster() {
    const mid = lqrCizelge(arac, ayar.lqr, 3)[1];
    const K = ayar.lqr.Kmanuel ?? mid.K;
    kGir.forEach((inp, i) => (inp.value = String(+K[i].toFixed(4))));
  }
  q<HTMLInputElement>('[data-elle]').addEventListener('change', (e) => {
    const acik = (e.target as HTMLInputElement).checked;
    kGir.forEach((i) => (i.disabled = !acik));
    if (acik) ayar.lqr.Kmanuel = kGir.map((x) => Number(x.value));
    else {
      ayar.lqr.Kmanuel = undefined;
      kGoster();
    }
    yeniKosul();
  });
  kGoster();

  // ---------- klavye: yalnız sahne odaktayken ----------
  const TUS: Record<string, string> = { ArrowUp: 'art', w: 'art', W: 'art', ArrowDown: 'eks', s: 'eks', S: 'eks', ArrowLeft: 'sol', a: 'sol', A: 'sol', ArrowRight: 'sag', d: 'sag', D: 'sag' };
  sahneEl.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if ((TUS[k] || k === ' ' || k === 'Enter') && !basladi) {
      basladi = true; // ilk tuş uçuşu başlatır (animasyonlar kapalıysa döngüyü de)
      if (!dongu.oynuyor) dongu.baslat();
    }
    if (TUS[k]) {
      tus.add(TUS[k]);
      e.preventDefault();
    } else if (k === ' ' || k === 'Spacebar') {
      pilot.lam = 0; tus.add('kes');
      e.preventDefault();
    } else if (k === 'r' || k === 'R') {
      yeniUcus();
      e.preventDefault();
    } else if (k === 'p' || k === 'P') {
      dongu.degistir();
      e.preventDefault();
    }
  });
  sahneEl.addEventListener('keyup', (e) => {
    if (TUS[e.key]) tus.delete(TUS[e.key]); else if (e.key === ' ' || e.key === 'Spacebar') tus.delete('kes');
  });
  sahneEl.addEventListener('blur', () => tus.clear());
  sahneEl.addEventListener('pointerdown', () => sahneEl.focus({ preventScroll: true }));
  // Tam ekran: yalnız düğmeler ve sahne; sahne ekranı dolduruyor
  const tam = q<HTMLButtonElement>('[data-tam]'), tamKap = q('[data-tamkap]');
  tam.hidden = !document.fullscreenEnabled;
  tam.addEventListener('click', async () => { if (document.fullscreenElement) await document.exitFullscreen(); else { await tamKap.requestFullscreen(); sahneEl.focus({ preventScroll: true }); } });
  const tamDegisti = () => { const a = document.fullscreenElement === tamKap; tam.textContent = a ? 'Küçült' : 'Tam ekran'; tam.setAttribute('aria-pressed', String(a)); };
  document.addEventListener('fullscreenchange', tamDegisti);
  ayrilirkenYap(() => document.removeEventListener('fullscreenchange', tamDegisti));
  q('[data-ayrinti]').addEventListener('click', (e) => (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(kok.classList.toggle('rk-acik'))));
  q('[data-ic]').addEventListener('toggle', () => ciz(true));

  /** Uçarken ne yapılacağını söyleyen tek cümle. Hedef hız yükseklikle azalıyor; "tam gaz" sınırı sayısal durma mesafesinden. */
  function koc(h: number, vDown: number): [string, '' | 'acil' | 'iyi'] {
    const s = sim.u.s, hedef = hedefHiz(h);
    if (sim.bitti) return ['', ''];
    if (ayar.mod !== 'ben') return [`${ayar.mod.toUpperCase()} uçuruyor. Hedef hız yükseklikle azalıyor, gazı ona göre ayarlıyor.`, ''];
    if (!basladi) return ['Roketi yavaşça indir. Başlamak için ↑', ''];
    if (s.mp <= 0) return ['Yakıt bitti.', 'acil'];
    if (Number.isFinite(bolge.sayisal) && vDown > 2 && h < bolge.sayisal * 1.35 + 1) return ['Şimdi yavaşla: ↑ basılı tut', 'acil'];
    if (Math.abs(s.vx) > 1 && h < 60) return [s.vx > 0 ? 'Sağa kayıyorsun: ←' : 'Sola kayıyorsun: →', ''];
    if (vDown > hedef * 1.2 + 0.3) return ['Hızlısın: ↑ basılı tut', ''];
    if (s.vz > 0.3) return ['Yükseliyorsun: ↓ basılı tut', ''];
    if (vDown < hedef * 0.6 - 0.2) return ['Çok yavaşsın, yakıt gidiyor: ↓ bas', ''];
    return ['İyi, bırak böyle insin', 'iyi'];
  }
  function hedefHiz(h: number) { return Math.max(1.2, Math.min(10, 1 + 0.16 * h)); }

  // ---------- döngü ----------
  const oynat = q('[data-oynat]');
  const dongu = donguKur({
    eleman: kok,
    enBuyukDt: 0.05,
    adim: (dt) => {
      kare(dt);
    },
    degisince: (o) => {
      oynat.textContent = o ? 'Duraklat' : 'Oynat';
      oynat.setAttribute('aria-pressed', String(o));
    },
  });
  oynat.addEventListener('click', () => ((basladi = true), dongu.degistir()));
  oynat.textContent = dongu.oynuyor ? 'Duraklat' : 'Oynat';
  oynat.setAttribute('aria-pressed', String(dongu.oynuyor));
  q('[data-bas]').addEventListener('click', () => yeniUcus());

  function kare(dt: number) {
    if (!sim.bitti && basladi) {
      if (ayar.mod === 'ben') {
        const hizL = 0.55;
        if (ayar.yardim && arac.motor.tip === 'kisilabilir') {
          // Gaz yardımcısı: bırakınca itki = ağırlık (hız sabit kalır); ↑ ağırlığın 1,5 katı (yavaşlatır), ↓ 0,55 katı (hızlandırır)
          const kat = tus.has('art') ? 1.5 : tus.has('eks') ? 0.55 : 1, sn2 = itkiSiniri(arac), ag = kutleOzellik(arac, sim.u.s.mp).m * G;
          pilot.lam = tus.has('kes') ? 0 : kolBul(arac, Math.max(sn2.alt, Math.min(sn2.ust, kat * ag)));
        } else if (tus.has('art')) pilot.lam = Math.min(1, pilot.lam + hizL * dt + (pilot.lam === 0 ? 0.05 : 0));
        else if (tus.has('eks')) pilot.lam = Math.max(0, pilot.lam - hizL * dt);
        const gm = arac.gimbal;
        const yon = (tus.has('sag') ? 1 : 0) - (tus.has('sol') ? 1 : 0);
        sim.pilot.lam = pilot.lam;
        sim.pilot.yardim = ayar.yardim;
        // yardımcı açıkken → : burun +x tarafına eğilir (itki yönü o yana döner); kapalıyken → : gimbali çevirir
        sim.pilot.thRef = yon * ((8 * Math.PI) / 180);
        sim.pilot.delta = gm ? yon * gm.maks : 0;
      }
      sim.ilerle(dt * ayar.hiz);
      if (sim.bitti) bitti();
    }
    ciz(false);
  }

  function bitti() {
    const s = sim.sonuc!;
    kayitlar[ayar.mod] = { iz: sim.iz, imza: imza(), vz: s.vz, vx: s.vx, egim: s.egim, mp: s.mp, x: s.x, t: s.t, neden: s.neden };
    const b = q('[data-sonuc]');
    b.hidden = false;
    b.textContent = `${NEDEN[s.neden] ?? s.neden}: ${fmt(-s.vz, 2)} m/s aşağı, ${fmt(Math.abs(s.egim) * R2D, 1)}° eğim, ${fmt(s.mp, 2)} kg yakıt kaldı. R: yeniden.`;
    kok.dataset.bitti = '1';
    tabloYaz();
    kontrolculeriUcur();
  }

  // ---------- karşılaştırma ----------
  q('[data-hesapla]').addEventListener('click', () => kontrolculeriUcur());
  function kontrolculeriUcur() {
    const id = ++hesapId;
    const not = q('[data-karsi-not]');
    const kosul = imza();
    // Pilot uçuşu yalnız elle yapılır; denetleyiciler aynı koşulda henüz uçmadıysa uçurulur.
    const isler: Mod[] = (['pid', 'lqr'] as Mod[]).filter((m) => m !== ayar.mod && kayitlar[m]?.imza !== kosul);
    let i = 0;
    let cur: Simulasyon | null = null;
    const adim = () => {
      if (id !== hesapId || iptal) return;
      const t0 = performance.now();
      while (performance.now() - t0 < 10) {
        if (!cur) {
          if (i >= isler.length) {
            not.textContent = 'Üç uçuş aynı senaryo, tohum ve anahtarlarla çizildi.';
            tabloYaz();
            ciz(true);
            return;
          }
          cur = new Simulasyon({ arac: taban, senaryo: senaryo(), mod: isler[i], sw: { ...ayar.sw }, donguIdx: ayar.donguIdx, motorTipi: ayar.motor, pid: ayar.pid, lqr: ayar.lqr });
          (cur as { a: AracTanimi }).a = arac;
        }
        cur.ilerle(0.05);
        if (cur.bitti || cur.t > 80) {
          const s = cur.sonuc ?? { vz: 0, vx: 0, egim: 0, mp: cur.u.s.mp, x: cur.u.s.x, t: cur.t, neden: 'zaman' };
          kayitlar[isler[i]] = { iz: cur.iz, imza: kosul, vz: s.vz, vx: s.vx, egim: s.egim, mp: s.mp, x: s.x, t: s.t, neden: s.neden };
          cur = null;
          i++;
        }
      }
      not.textContent = `Kontrolcüler uçuruluyor… ${Math.round(((i + (cur ? cur.t / 22 : 0)) / isler.length) * 100)}%`;
      setTimeout(adim, 0);
    };
    adim();
  }

  const MODAD: Record<Mod, string> = { ben: 'Ben', pid: 'PID', lqr: 'LQR' };
  function tabloYaz() {
    const g = qa('[data-tablo] tbody')[0];
    g.textContent = '';
    const simdi = imza();
    for (const m of ['ben', 'pid', 'lqr'] as Mod[]) {
      const k = kayitlar[m];
      const tr = document.createElement('tr');
      const hucre = (m2: string, sonuc = false) => {
        const td = document.createElement('td');
        td.textContent = m2;
        if (sonuc) td.className = 'sonuc';
        tr.append(td);
      };
      hucre(MODAD[m]);
      if (!k) {
        for (let i = 0; i < 7; i++) hucre('—');
      } else {
        hucre(`${fmt(-k.vz, 2)} m/s`, true);
        hucre(`${fmt(Math.abs(k.vx), 2)} m/s`, true);
        hucre(`${fmt(Math.abs(k.egim) * R2D, 1)}°`, true);
        hucre(`${fmt(k.mp, 2)} kg`, true);
        hucre(`${fmt(Math.abs(k.x), 1)} m`, true);
        hucre(`${fmt(k.t, 1)} s`);
        hucre(k.imza === simdi ? (NEDEN[k.neden] ?? k.neden) : `${NEDEN[k.neden] ?? k.neden} · farklı koşul`);
      }
      g.append(tr);
    }
  }
  tabloYaz();

  // ---------- çizim ----------
  const cv = (ad: string) => q<HTMLCanvasElement>(`[data-g="${ad}"]`);
  const idxT = (iz: Iz, t: number) => {
    let a = 0;
    let b = iz.t.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      iz.t[m] <= t ? (a = m) : (b = m);
    }
    return Math.max(0, Math.min(iz.t.length - 1, a));
  };

  function ciz(zorla: boolean) {
    const s = sim.u.s;
    const km = kutleOzellik(arac, s.mp);
    const h = Math.max(sim.u.ayakYuksekligi(), 0);
    const vDown = Math.max(-s.vz, 0);
    // kurtarılamaz sınır: 0,25 s'de bir sayısal yenile
    if (zorla || sim.t - bolge.sonT >= 0.25) {
      bolge.sonT = sim.t;
      bolge.egri = bolgeEgrisi(arac, s.mp, 40, sim.sw.gecikenMotor, 24);
      bolge.yakitV = yakitHizSiniri(arac, s.mp, sim.sw.gecikenMotor);
      bolge.sayisal = durmaMesafesi(arac, s.mp, vDown, sim.sw.gecikenMotor);
      bolge.basit = basitDurmaMesafesi(arac, s.mp, vDown);
    }
    const alt = Number.isFinite(bolge.sayisal) && vDown > 1.5 && bolge.sayisal > 2 && !sim.bitti ? bolge.sayisal : NaN;
    // hayalet: öteki uçuşun aynı andaki konumu
    const oteki = ayar.mod === 'ben' ? (kayitlar.pid ?? kayitlar.lqr) : kayitlar.ben;
    let hayalet = null as { x: number; z: number; th: number } | null;
    if (oteki && oteki.iz.t.length) {
      const i = idxT(oteki.iz, sim.t);
      hayalet = { x: oteki.iz.x[i], z: oteki.iz.h[i] + 0.9, th: oteki.iz.th[i] };
    }
    const iz = sim.iz;
    R3.guncelle(sim, { bolgeH: alt, hayalet, takip: ayar.takip, rotaIzi: { x: iz.x, z: iz.h.map((v) => v + 0.9) } });

    // HUD
    const w = km.m * G;
    const aski = askiDurumu(arac, s.mp);
    const sn = itkiSiniri(arac);
    hudYaz(hudYer, {
      h: `${fmt(h, 1)} m`,
      vz: `${fmt(s.vz, 2)} m/s`,
      vx: `${fmt(s.vx, 2)} m/s`,
      th: `${fmt(s.th * R2D, 1)}°`,
      T: ayar.mod === 'ben' && arac.motor.tip === 'kisilabilir' ? `${fmt(s.Ta, 0)} N · kol ${fmt(pilot.lam * 100, 0)}%` : `${fmt(s.Ta, 0)} N`,
      dl: `${fmt(s.dl * R2D, 1)}°`,
      m: `${fmt(km.m, 2)} kg`,
      mp: `${fmt(s.mp, 2)} kg`,
      tw: fmt(s.Ta / w, 2),
      bs: Number.isFinite(alt) ? `${fmt(bolge.sayisal, 1)} m` : '—',
      bb: Number.isFinite(bolge.basit) && vDown > 0.5 ? `${fmt(bolge.basit, 1)} m` : '—',
      bf: Number.isFinite(alt) && Number.isFinite(bolge.basit) ? `${fmt(bolge.sayisal - bolge.basit, 1)} m` : '—',
      bm: Number.isFinite(alt) ? `${fmt(h - bolge.sayisal, 1)} m` : '—',
      iv: sim.bitti ? `${fmt(-sim.sonuc!.vz, 2)} m/s` : h < 30 ? `≈ ${fmt(Math.sqrt(vDown * vDown + 2 * G * h), 1)} m/s (kesilirse)` : '—',
      ie: `${fmt(Math.abs(s.th) * R2D, 1)}°`,
      iy: `${fmt(s.mp, 2)} kg`,
    });
    { const hedef = hedefHiz(h), hizlar = q('[data-b-hiz]'), yk = Math.max(0, s.mp / arac.yakit.kutle), [soz, ton] = koc(h, vDown), kc = q('[data-koc]');
      q('[data-b="h"]').textContent = `${fmt(h, h < 20 ? 1 : 0)} m`; q('[data-b="v"]').textContent = `${fmt(-s.vz, 1)} m/s`; q('[data-b="hedef"]').textContent = `şu an hedef ${fmt(hedef, 1)} · yere 2'nin altında`;
      q('[data-b="y"]').textContent = `%${fmt(yk * 100, 0)}`; q('[data-b="yc"]').style.width = `${yk * 100}%`; hizlar.dataset.durum = vDown > hedef * 1.2 + 0.3 ? 'hizli' : vDown < hedef * 0.6 - 0.2 ? 'yavas' : 'iyi';
      if (kc.textContent !== soz) kc.textContent = soz; kc.dataset.ton = ton; kc.hidden = !soz; }
    const uyari = q('[data-asili]');
    const metin: string[] = [];
    if (aski === 'fazlaGuclu') metin.push(`ASILI DURAMAZ: en düşük itki ${fmt(sn.alt, 0)} N, ağırlık ${fmt(w, 0)} N. Motor açılırsa roket yükselir.`);
    if (aski === 'yetersiz') metin.push(`ASILI DURAMAZ: en büyük itki ${fmt(sn.ust, 0)} N, ağırlık ${fmt(w, 0)} N.`);
    if (Number.isFinite(alt) && h < bolge.sayisal && !sim.bitti) metin.push(`KURTARILAMAZ: ${fmt(vDown, 1)} m/s ile ${fmt(h, 0)} m'de tam itki bile yetmez (sınır ${fmt(bolge.sayisal, 0)} m).`);
    uyari.hidden = metin.length === 0 || !kok.classList.contains('rk-acik');
    uyari.textContent = metin.join(' ');

    // grafikler: ~15 Hz
    const simdi = performance.now();
    if (zorla || simdi - sonGrafik > 66) {
      sonGrafik = simdi;
      if (lazerAcilis < 0) {
        const i = iz.hLazer.findIndex((v) => Number.isFinite(v));
        if (i >= 0) lazerAcilis = iz.t[i];
      }
      yukseklikGrafigi(cv('yuk'), iz, ayar.yakin, lazerAcilis);
      hataGrafigi(cv('hata'), iz, lazerAcilis);
      bolgeGrafigi(cv('bolge'), bolge.egri, iz, s.vz, h, bolge.yakitV, 40);
      tutumGrafigi(cv('tutum'), iz);
      const seriler: KarsilastirmaSeri[] = [];
      const renk: Record<Mod, string> = { ben: renkler(cv('yuk')).metin, pid: sozlukRengi('aki'), lqr: sozlukRengi('aki') };
      for (const m of ['ben', 'pid', 'lqr'] as Mod[]) {
        const k = m === ayar.mod && !sim.bitti ? { iz: sim.iz } : kayitlar[m];
        if (k && k.iz.t.length) seriler.push({ ad: MODAD[m], renk: renk[m], kesikli: m === 'lqr', iz: k.iz });
      }
      if (!seriler.length) seriler.push({ ad: MODAD[ayar.mod], renk: renk[ayar.mod], kesikli: ayar.mod === 'lqr', iz: sim.iz });
      (['h', 'x', 'th'] as const).forEach((k) => karsilastirmaGrafigi(q<HTMLCanvasElement>(`[data-k="${k}"]`), seriler, k));
      aviyonikCiz();
      yiginCiz();
      q('[data-sayac]').textContent = `${fmt(sim.t, 1)} s`;
      q('[data-bolge-not]').textContent = Number.isFinite(bolge.yakitV) ? `yakıt sınırı ${fmt(bolge.yakitV, 0)} m/s` : '';
      if (ayar.mod !== 'lqr') for (const i of kGir) i.parentElement!.style.opacity = '0.55';
      else for (const i of kGir) i.parentElement!.style.opacity = '1';
      if (ayar.mod === 'lqr' && sim.kont && !ayar.lqr.Kmanuel) kGir.forEach((inp, i) => document.activeElement !== inp && (inp.value = String(+sim.kont!.Ketkin[i].toFixed(4))));
    }
  }

  // ---------- aviyonik panel ----------
  const paketler: { x0: number; y0: number; x1: number; y1: number; t0: number; renk: string }[] = [];
  const son: Record<string, number> = {};
  const parla: Record<string, number> = {};
  function kutuCiz(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ad: string, alt: string, renk: string, ani: number) {
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.03)';
    c.strokeStyle = renk;
    c.globalAlpha = 0.5 + 0.5 * ani;
    c.lineWidth = 1 + ani;
    c.beginPath();
    c.roundRect(x, y, w, h, 6);
    c.fill();
    c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = renk;
    c.font = '600 11px "JetBrains Mono Variable", ui-monospace, monospace';
    c.textAlign = 'left';
    c.fillText(ad, x + 7, y + 15);
    c.fillStyle = renkler(cv('yuk')).soluk;
    c.font = YAZI_HUD;
    c.fillText(alt, x + 7, y + 30);
    c.restore();
  }
  function aviyonikCiz() {
    const cvA = q<HTMLCanvasElement>('[data-av]');
    const c = cvA.getContext('2d')!;
    const [W, H] = tuvalHazirla(cvA, c);
    const r = renkler(cvA);
    const bl = arac.kart.bloklar;
    const simdi = performance.now();
    const aki = sozlukRengi('aki');
    const sonuc = sozlukRengi('sonuc');
    const sensorler: { id: SensorAdi; ad: string; hz: number }[] = [
      { id: 'jiro', ad: bl.jiro, hz: arac.sensorler.jiro.hz },
      { id: 'ivme', ad: bl.ivme, hz: arac.sensorler.ivme.hz },
      { id: 'baro', ad: bl.baro, hz: arac.sensorler.baro.hz },
      { id: 'gnss', ad: bl.gnss, hz: arac.sensorler.gnss.hz },
      { id: 'lazer', ad: bl.lazer, hz: arac.sensorler.lazer.hz },
    ];
    const bh = Math.min(52, (H - 12) / 5 - 6);
    const sw = W * 0.27;
    const px = W * 0.4;
    const pw = W * 0.24;
    const ph = H - 24;
    const proc = { x: px, y: 12, w: pw, h: ph };
    const sur = { x: W * 0.7, y: H * 0.38, w: W * 0.12, h: 56 };
    const act = [
      { ad: 'SERVO', alt: `τ ${fmt((arac.gimbal?.tau ?? 0) * 1000, 0)} ms`, x: W * 0.87, y: H * 0.12, w: W * 0.12, h: 52 },
      { ad: 'MOTOR', alt: `ölü ${fmt((sim.sw.gecikenMotor ? arac.motor.gecikenOluZaman : arac.motor.oluZaman) * 1000, 0)} ms`, x: W * 0.87, y: H * 0.62, w: W * 0.12, h: 52 },
    ];
    // oklar
    c.save();
    c.strokeStyle = r.cizgi;
    c.lineWidth = 1;
    const ok = (x0: number, y0: number, x1: number, y1: number) => {
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    };
    sensorler.forEach((s, i) => ok(12 + sw, 12 + i * (bh + 6) + bh / 2, proc.x, proc.y + 60 + i * 24));
    ok(proc.x + proc.w, proc.y + ph / 2, sur.x, sur.y + sur.h / 2);
    act.forEach((a) => ok(sur.x + sur.w, sur.y + sur.h / 2, a.x, a.y + a.h / 2));
    c.restore();
    // sensör kutuları
    sensorler.forEach((s, i) => {
      const y = 12 + i * (bh + 6);
      const o = sim.sens.kayit[s.id];
      let dur = `${fmt(s.hz, 0)} Hz`;
      const yas = sim.yas[s.id];
      let aktif = true;
      if (s.id === 'gnss' && !sim.sw.gnss) (aktif = false), (dur = 'kapalı');
      else if (s.id === 'lazer') {
        if (!sim.sw.lazer) (aktif = false), (dur = 'kapalı');
        else if (!o || sim.t - o.t > 0.25) (aktif = false), (dur = `menzil dışı (> ${fmt(arac.sensorler.lazer.menzil, 0)} m)`);
      }
      if (aktif && yas !== undefined) dur += ` · yaş ${fmt(yas * 1000, 1)} ms`;
      if (o && son[s.id] !== o.t) {
        son[s.id] = o.t;
        if (simdi - (parla[`p${s.id}`] ?? 0) > 130) {
          parla[`p${s.id}`] = simdi;
          paketler.push({ x0: 12 + sw, y0: y + bh / 2, x1: proc.x, y1: proc.y + 60 + i * 24, t0: simdi, renk: aki });
        }
        parla[s.id] = simdi;
      }
      kutuCiz(c, 12, y, sw, bh, s.ad, dur, aktif ? aki : r.soluk, Math.max(0, 1 - (simdi - (parla[s.id] ?? 0)) / 260));
    });
    // işlemci
    const islem = sim.sureT.islem;
    kutuCiz(c, proc.x, proc.y, proc.w, proc.h, bl.islemci, `döngü ${fmt(sim.periyot * 1000, sim.periyot < 0.01 ? 1 : 0)} ms · işlem ${fmt(islem * 1e6, 0)} µs`, sonuc, Math.max(0, 1 - (simdi - (parla.proc ?? 0)) / 260));
    c.save();
    c.font = YAZI_HUD;
    c.fillStyle = r.metin;
    c.textAlign = 'left';
    c.fillText(sim.sw.kalman ? 'süzgeç: Kalman + EKF' : 'süzgeç yok: ham ölçüm', proc.x + 7, proc.y + 46);
    c.fillStyle = r.soluk;
    c.fillText(ayar.mod === 'ben' ? 'komut: pilot' : ayar.mod === 'pid' ? 'kontrol: PID' : 'kontrol: LQR', proc.x + 7, proc.y + proc.h - 12);
    c.restore();
    kutuCiz(c, sur.x, sur.y, sur.w, sur.h, bl.surucu, `${fmt(arac.aviyonik.surucu * 1000, 1)} ms`, sonuc, Math.max(0, 1 - (simdi - (parla.sur ?? 0)) / 260));
    act.forEach((a) => kutuCiz(c, a.x, a.y, a.w, a.h, a.ad, a.alt, sonuc, 0));
    if (son.tik !== sim.tikSayisi) {
      son.tik = sim.tikSayisi;
      if (simdi - (parla.tik ?? 0) > 130) {
        parla.tik = simdi;
        parla.proc = simdi;
        paketler.push({ x0: proc.x + proc.w, y0: proc.y + ph / 2, x1: sur.x, y1: sur.y + sur.h / 2, t0: simdi, renk: sonuc });
        for (const a of act) paketler.push({ x0: sur.x + sur.w, y0: sur.y + sur.h / 2, x1: a.x, y1: a.y + a.h / 2, t0: simdi + 120, renk: sonuc });
        parla.sur = simdi + 120;
      }
    }
    // paketler (gösterim için 0,4 s'ye yayılmış)
    for (let i = paketler.length - 1; i >= 0; i--) {
      const p = paketler[i];
      const u = (simdi - p.t0) / 400;
      if (u > 1) {
        paketler.splice(i, 1);
        continue;
      }
      if (u < 0) continue;
      c.fillStyle = p.renk;
      c.beginPath();
      c.arc(p.x0 + (p.x1 - p.x0) * u, p.y0 + (p.y1 - p.y0) * u, 3, 0, Math.PI * 2);
      c.fill();
    }
  }

  function yiginCiz() {
    const cvY = q<HTMLCanvasElement>('[data-yigin]');
    const c = cvY.getContext('2d')!;
    const [W, H] = tuvalHazirla(cvY, c);
    const r = renkler(cvY);
    const renkSira = [sozlukRengi('aki'), sozlukRengi('secili'), sozlukRengi('gradyan'), sozlukRengi('kisit'), sozlukRengi('sonuc'), sozlukRengi('x'), sozlukRengi('y')];
    const yollar: ('tutum' | 'itki')[] = ['tutum', 'itki'];
    const dizi = yollar.map((y) => sim.gecikmeYigini(y));
    const enBuyuk = Math.max(...dizi.map((d) => d.reduce((s, k) => s + k.sure, 0)));
    const bw = W - 16;
    c.save();
    c.font = YAZI_HUD;
    let y = 8;
    dizi.forEach((kalemler, yi) => {
      const toplam = kalemler.reduce((s, k) => s + k.sure, 0);
      c.fillStyle = r.metin;
      c.textAlign = 'left';
      c.fillText(yollar[yi] === 'tutum' ? `${arac.kart.bloklar.jiro} → gimbal` : `${arac.kart.bloklar.baro} → itki`, 8, y + 10);
      c.textAlign = 'right';
      c.fillStyle = sozlukRengi('sonuc');
      c.fillText(`toplam ${fmt(toplam * 1000, 1)} ms`, W - 8, y + 10);
      let x = 8;
      kalemler.forEach((k, i) => {
        const w = (k.sure / enBuyuk) * bw;
        c.fillStyle = renkSira[i % renkSira.length];
        c.globalAlpha = 0.85;
        c.fillRect(x, y + 16, Math.max(w - 1, 1), 16);
        x += w;
      });
      c.globalAlpha = 1;
      c.textAlign = 'left';
      kalemler.forEach((k, i) => {
        c.fillStyle = renkSira[i % renkSira.length];
        c.fillRect(8, y + 50 + i * 13 - 8, 8, 8);
        c.fillStyle = r.soluk;
        c.fillText(`${k.ad}: ${fmt(k.sure * 1000, 2)} ms`, 22, y + 50 + i * 13);
      });
      y += 56 + kalemler.length * 13 + 8;
    });
    c.restore();
  }

  // ---------- başlat ve temizle ----------
  const ro = new ResizeObserver(() => {
    R3.boyutla();
    ciz(true);
  });
  ro.observe(kok);
  yeniUcus(false);
  ayrilirkenYap(() => {
    iptal = true;
    hesapId++;
    window.clearTimeout(gecikme);
    ro.disconnect();
    dongu.durdur();
    tus.clear();
    R3.yokEt();
  });
}
