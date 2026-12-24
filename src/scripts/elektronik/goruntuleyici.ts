// BİLEŞEN GÖRÜNTÜLEYİCİ (v0.17). Bir elektronik bileşenin gerçek ölçülerine sadık 3B modeli; kabuğu açınca içi görünür,
// Çalıştır'a basınca içinde olan fizik oynar.
//
// Ne yapar, ne yapmaz:
//   - Açma yalnız kaydırıcı ve "Aç / Kapat" düğmesiyle olur. Sayfa kaydırması sahneyi oynatmaz; tekerlek yalnız Ctrl (⌘) ile
//     ya da tam ekranda yakınlaştırır, yoksa sayfa kayar.
//   - Işık: tek anahtar spot ışık, arkadan zayıf kenar ışığı, `scene.environmentIntensity` ile yansıma.
//   - Bileşen verisi (parça adı, malzeme, açılma yönü, etiket) tanım dosyasında; geometri modelde. Burası ikisini birleştirir.
//   - Sahne ekranda değilken ya da sekme gizliyken çizim döngüsü durur; sayfa geçişinde bütün dinleyiciler ve WebGL bırakılır.
//
// Biçim (markup): src/components/elektronik/Goruntuleyici.astro. Üç boyutlu parça (≈ 600 kB) yalnız sahne ekrana
// yaklaşınca yüklenir (yakinda.ts).
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sahneKur, webglVar, gecisYap } from '../sahne3b';
import { sozlukRenkleri, type SozlukAdi } from '../gorsel/renkler';
import { hudYaz } from '../gorsel/hud';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { bilesenBul } from './bilesenler.ts';
import type { BilesenModeli, BilesenTanimi, ModelAyar, ParcaTanimi } from './tanim.ts';
import { paylasimAl, paylasimKoy, paylasimDinle } from './paylasim.ts';

/** Model yükleyicileri. Yeni bileşen: tanımı bilesenler.ts'e, yükleyicisini buraya ekle. */
const MODELLER: Record<string, () => Promise<(t: BilesenTanimi, a: ModelAyar) => BilesenModeli>> = {
  led: async () => (await import('./led.model.ts')).ledModelKur,
};

interface ParcaDurumu {
  tanim: ParcaTanimi;
  nesne: THREE.Object3D;
  taban: THREE.Vector3;
  malzemeler: { m: THREE.Material & { opacity: number }; tam: number }[];
}

export async function goruntuleyiciKur(kok: HTMLElement): Promise<void> {
  const q = <T extends HTMLElement>(sec: string) => kok.querySelector<T>(sec);
  const tanim = bilesenBul(kok.dataset.bilesen ?? '');
  const sahneKap = q('[data-g-sahne]')!;
  if (!webglVar()) {
    kok.classList.add('g-yedek');
    return;
  }
  const modelFab = await MODELLER[tanim.id]();

  const sozluk = sozlukRenkleri(kok);
  const renkTHREE = (ad: SozlukAdi) => new THREE.Color(sozluk[ad]);

  // ---------- Sahne, ışık, ortam ----------
  const s = sahneKur(sahneKap, {
    kamera: { konum: tanim.kamera.konum, hedef: tanim.kamera.hedef, gorusAcisi: 32 },
    yakinlik: tanim.kamera.yakinlik,
  });
  for (const o of [...s.sahne.children]) if ((o as THREE.Light).isLight) s.sahne.remove(o); // ortak 3B stili ışıkları yerine kendi düzenimiz
  s.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  s.renderer.toneMappingExposure = 1.05;
  const pmrem = new THREE.PMREMGenerator(s.renderer);
  const ortam = pmrem.fromScene(new RoomEnvironment(), 0.04);
  s.sahne.environment = ortam.texture;
  s.sahne.environmentIntensity = 0.7;
  pmrem.dispose();
  const anahtarIsik = new THREE.SpotLight(0xffffff, 3200, 0, 0.6, 0.8, 2);
  anahtarIsik.position.set(10, -22, 26);
  anahtarIsik.target.position.set(...tanim.kamera.hedef);
  const kenarIsik = new THREE.DirectionalLight(0x9fb8ff, 1.2);
  kenarIsik.position.set(-12, 16, 9);
  s.sahne.add(anahtarIsik, anahtarIsik.target, kenarIsik);
  s.kontrol.enableZoom = false; // tekerleği biz yönetiyoruz (aşağıda)

  // ---------- Model ----------
  const secenekler: Record<string, string> = {};
  for (const sc of tanim.secenekler ?? []) secenekler[sc.id] = sc.paylasim ? paylasimAl(sc.paylasim, sc.varsayilan) : sc.varsayilan;
  const model = modelFab(tanim, { secenekler, aki: sozluk.aki });
  s.sahne.add(model.kok);

  const parcalar: ParcaDurumu[] = [];
  for (const p of tanim.parcalar) {
    const nesne = model.parcalar.get(p.id);
    if (!nesne) throw new Error(`Model "${tanim.id}" parçası yok: ${p.id}`);
    const malzemeler: ParcaDurumu['malzemeler'] = [];
    nesne.traverse((o) => {
      const mt = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const m of mt ? (Array.isArray(mt) ? mt : [mt]) : []) {
        if (!malzemeler.some((x) => x.m === m)) malzemeler.push({ m: m as THREE.Material & { opacity: number }, tam: m.opacity });
      }
    });
    parcalar.push({ tanim: p, nesne, taban: nesne.position.clone(), malzemeler });
  }
  const parcaBul = (id: string) => parcalar.find((p) => p.tanim.id === id);

  // ---------- Etiketler ----------
  const etiketler = new Map<string, { grup: THREE.Group; el: HTMLElement; cizgi: THREE.Line }>();
  for (const { tanim: p } of parcalar) {
    if (!p.etiket) continue;
    const bas = new THREE.Vector3(...p.etiket.nokta);
    const son = bas.clone().add(new THREE.Vector3(...p.etiket.ofset));
    const grup = new THREE.Group();
    const cizgi = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([bas, son]),
      new THREE.LineBasicMaterial({ color: renkTHREE(p.renk), transparent: true, opacity: 0.7, depthTest: false }),
    );
    cizgi.renderOrder = 10;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'g-etiket';
    el.style.setProperty('--renk', sozluk[p.renk]);
    el.innerHTML = '<i></i><span></span>';
    el.querySelector('span')!.textContent = p.ad;
    el.addEventListener('click', () => sec(p.id));
    const o = new CSS2DObject(el);
    o.position.copy(son);
    o.center.set(p.etiket.ofset[0] < 0 ? 1 : 0, 0.5);
    grup.add(cizgi, o);
    s.sahne.add(grup);
    etiketler.set(p.id, { grup, el, cizgi });
  }

  // ---------- Açma ----------
  const acKaydirici = q<HTMLInputElement>('[data-g-ac]')!;
  const acDugme = q<HTMLButtonElement>('[data-g-ac-dugme]')!;
  const etiketDugme = q<HTMLButtonElement>('[data-g-etiket-dugme]');
  let ac = 0;
  let etiketAcik = true;
  let secili: ParcaDurumu | null = null;
  let seciliKutu: THREE.BoxHelper | null = null;

  const smooth = (a: number, b: number, x: number) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };

  function uygula(u: number) {
    ac = u;
    for (const p of parcalar) {
      const a = p.tanim.acilma;
      if (!a) continue;
      const d = new THREE.Vector3(...a.yon).normalize().multiplyScalar(a.mesafe * u);
      p.nesne.position.copy(p.taban).add(d);
      const e = etiketler.get(p.tanim.id);
      if (e) e.grup.position.copy(d);
      if (a.opaklikAcik !== undefined) {
        for (const mm of p.malzemeler) {
          const hedef = mm.tam + (a.opaklikAcik - mm.tam) * u;
          mm.m.opacity = hedef;
          mm.m.transparent = true;
          mm.m.depthWrite = hedef >= 0.99;
        }
      }
    }
    // Etiketler kabuk ayrıldıktan sonra belirir
    const g = etiketAcik ? smooth(0.25, 0.7, u) : 0;
    for (const e of etiketler.values()) {
      e.el.style.opacity = String(g);
      e.el.style.pointerEvents = g > 0.5 ? 'auto' : 'none';
      (e.cizgi.material as THREE.LineBasicMaterial).opacity = 0.7 * g;
    }
    seciliKutu?.update();
    acKaydirici.value = String(u);
    acDugme.textContent = u > 0.5 ? 'Kapat' : 'Aç';
    acDugme.setAttribute('aria-pressed', String(u > 0.5));
    s.iste();
  }

  let acGecis: { bitir(): void } | null = null;
  function acGit(hedef: number) {
    acGecis?.bitir();
    const bas = ac;
    const g = gecisYap(0.9, (u) => uygula(bas + (hedef - bas) * u));
    acGecis = g;
    s.gecisEkle(g);
  }
  acKaydirici.addEventListener('input', () => {
    acGecis?.bitir();
    uygula(Number(acKaydirici.value));
  });
  acDugme.addEventListener('click', () => acGit(ac > 0.5 ? 0 : 1));
  etiketDugme?.addEventListener('click', () => {
    etiketAcik = !etiketAcik;
    etiketDugme.setAttribute('aria-pressed', String(etiketAcik));
    uygula(ac);
  });

  // ---------- Parça seçimi ----------
  const cumleKutu = q('[data-g-cumle]');
  const listeDugmeleri = [...kok.querySelectorAll<HTMLButtonElement>('[data-g-parca]')];

  function sec(id: string | null) {
    const p = id ? (parcaBul(id) ?? null) : null;
    secili = p && secili?.tanim.id !== p.tanim.id ? p : null;
    if (seciliKutu) {
      s.sahne.remove(seciliKutu);
      seciliKutu.dispose();
      seciliKutu = null;
    }
    for (const b of listeDugmeleri) b.setAttribute('aria-pressed', String(b.dataset.gParca === secili?.tanim.id));
    for (const [k, e] of etiketler) e.el.classList.toggle('secili', k === secili?.tanim.id);
    if (secili) {
      seciliKutu = new THREE.BoxHelper(secili.nesne, renkTHREE('secili'));
      s.sahne.add(seciliKutu);
      if (cumleKutu) cumleKutu.textContent = `${secili.tanim.ad}: ${secili.tanim.cumle}`;
      // İç parçaysa kabuğu aç, küçük parçaysa yaklaş
      if (!secili.tanim.acilma && ac < 0.6) acGit(1);
      const b = secili.tanim.bakis;
      if (b) {
        const yon = s.kamera.position.clone().sub(s.kontrol.target).normalize();
        if (b.yukselti != null) {
          const e = (b.yukselti * Math.PI) / 180;
          const yatay = Math.hypot(yon.x, yon.y) || 1;
          yon.set((yon.x / yatay) * Math.cos(e), (yon.y / yatay) * Math.cos(e), Math.sin(e));
        }
        const hedef = new THREE.Vector3(...b.hedef);
        const k = hedef.clone().addScaledVector(yon, b.uzaklik);
        s.kameraGit([k.x, k.y, k.z], b.hedef, 0.9);
      }
    } else if (cumleKutu) {
      cumleKutu.textContent = cumleKutu.dataset.varsayilan ?? '';
    }
    s.iste();
  }
  for (const b of listeDugmeleri) b.addEventListener('click', () => sec(b.dataset.gParca ?? null));

  // ---------- Yakınlaştırma, sıfırlama, ölçek çubuğu ----------
  function yakinlastir(carpan: number) {
    const o = s.kamera.position.clone().sub(s.kontrol.target);
    const r = Math.min(tanim.kamera.yakinlik[1], Math.max(tanim.kamera.yakinlik[0], o.length() * carpan));
    s.kamera.position.copy(s.kontrol.target).add(o.setLength(r));
    s.kontrol.update();
    s.iste();
  }
  const tekerlek = (e: WheelEvent) => {
    if (!(e.ctrlKey || e.metaKey || tamEkran())) return; // yoksa sayfa kayar
    e.preventDefault();
    yakinlastir(Math.exp(e.deltaY * 0.0015));
  };
  s.renderer.domElement.addEventListener('wheel', tekerlek, { passive: false });
  q('[data-g-yakin-art]')?.addEventListener('click', () => yakinlastir(0.8));
  q('[data-g-yakin-eks]')?.addEventListener('click', () => yakinlastir(1.25));
  q('[data-g-sifirla]')?.addEventListener('click', () => {
    sec(null);
    s.kameraGit(tanim.kamera.konum, tanim.kamera.hedef, 0.9);
  });

  const olcekCubuk = q('[data-g-olcek]');
  function olcekGuncelle() {
    if (!olcekCubuk) return;
    const h = sahneKap.clientHeight;
    if (!h) return;
    const d = s.kamera.position.distanceTo(s.kontrol.target);
    const pxMm = h / (2 * d * Math.tan((s.kamera.fov * Math.PI) / 360));
    olcekCubuk.style.setProperty('--olcek-px', `${(tanim.olcek.mm * pxMm).toFixed(1)}px`);
  }
  s.kontrol.addEventListener('change', olcekGuncelle);
  const olcekGozcu = new ResizeObserver(olcekGuncelle);
  olcekGozcu.observe(sahneKap);
  olcekGuncelle();

  // ---------- Tam ekran ----------
  const tamDugme = q<HTMLButtonElement>('[data-g-tam]');
  const tamEkran = () => document.fullscreenElement === kok || kok.classList.contains('g-tam');
  function tamGuncelle() {
    tamDugme?.setAttribute('aria-pressed', String(tamEkran()));
    if (tamDugme) tamDugme.textContent = tamEkran() ? 'Tam ekrandan çık' : 'Tam ekran';
    s.iste();
  }
  async function tamDegistir() {
    if (tamEkran()) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      kok.classList.remove('g-tam');
    } else {
      try {
        await kok.requestFullscreen();
      } catch {
        kok.classList.add('g-tam'); // tarayıcı tam ekranı vermezse sayfayı kaplayan görünüm
      }
    }
    tamGuncelle();
  }
  tamDugme?.addEventListener('click', tamDegistir);
  const tamEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && kok.classList.contains('g-tam')) {
      kok.classList.remove('g-tam');
      tamGuncelle();
    }
  };
  document.addEventListener('keydown', tamEsc);
  document.addEventListener('fullscreenchange', tamGuncelle);

  // ---------- Seçenekler (renk, uç biçimi, bağlantı yönü) ----------
  const hudKok = q('[data-g-hud]');
  const hudGuncelle = () => hudYaz(kok, model.hud());
  function secenekDegisti(id: string, deger: string, paylas = true) {
    secenekler[id] = deger;
    model.secenek(id, deger);
    const paylasim = tanim.secenekler?.find((x) => x.id === id)?.paylasim;
    if (paylasim && paylas) paylasimKoy(paylasim, deger);
    // Arayüzdeki karşılığı
    const el = kok.querySelector<HTMLElement>(`[data-g-secenek="${id}"]`);
    if (el instanceof HTMLSelectElement) el.value = deger;
    else el?.querySelectorAll<HTMLButtonElement>('[data-deger]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.deger === deger)));
    if (id === 'yon') {
      const cc = q('[data-g-calistir-cumle]');
      if (cc) cc.textContent = (deger === 'ters' && tanim.calistir.cumleTers) || tanim.calistir.cumle;
    }
    hudGuncelle();
    seciliKutu?.update();
    s.iste();
  }
  const dinlemeleri: (() => void)[] = [];
  for (const sc of tanim.secenekler ?? []) {
    const el = kok.querySelector<HTMLElement>(`[data-g-secenek="${sc.id}"]`);
    if (!el) continue;
    if (el instanceof HTMLSelectElement) el.addEventListener('change', () => secenekDegisti(sc.id, el.value));
    else el.querySelectorAll<HTMLButtonElement>('[data-deger]').forEach((b) => b.addEventListener('click', () => secenekDegisti(sc.id, b.dataset.deger!)));
    if (sc.paylasim) dinlemeleri.push(paylasimDinle(sc.paylasim, (v) => v !== secenekler[sc.id] && secenekDegisti(sc.id, v, false)));
    secenekDegisti(sc.id, secenekler[sc.id], false); // arayüzü başlangıç değerine getir
  }

  // ---------- Çalıştır ve çizim döngüsü ----------
  const calistirDugme = q<HTMLButtonElement>('[data-g-calistir]')!;
  const calistirCumle = q('[data-g-calistir-cumle]');
  const cumleGuncelle = () => {
    if (calistirCumle) calistirCumle.textContent = (secenekler.yon === 'ters' && tanim.calistir.cumleTers) || tanim.calistir.cumle;
  };
  let calisiyor = false;
  let gorunur = false;
  let kare = 0;
  let onceki = 0;

  const calismali = () => calisiyor && gorunur && !document.hidden && animAcik();
  function dongu(simdi: number) {
    const dt = Math.max(0, Math.min(0.05, (simdi - onceki) / 1000));
    onceki = simdi;
    kare = calismali() ? requestAnimationFrame(dongu) : 0; // adim hata verse de sonraki kare istensin
    model.adim(dt);
    s.iste();
  }
  function uyandir() {
    if (calismali() && !kare) {
      onceki = performance.now();
      kare = requestAnimationFrame(dongu);
    } else if (!calismali() && kare) {
      cancelAnimationFrame(kare);
      kare = 0;
    }
  }
  const gozcu = new IntersectionObserver((g) => {
    gorunur = g[g.length - 1].isIntersecting;
    uyandir();
  });
  gozcu.observe(kok);
  document.addEventListener('visibilitychange', uyandir);
  window.addEventListener('uzayli:ayar', uyandir);

  calistirDugme.addEventListener('click', () => {
    calisiyor = !calisiyor;
    calistirDugme.textContent = calisiyor ? tanim.calistir.kapat : tanim.calistir.ac;
    calistirDugme.setAttribute('aria-pressed', String(calisiyor));
    model.calistir(calisiyor);
    if (hudKok) hudKok.hidden = !calisiyor;
    if (calistirCumle) calistirCumle.hidden = !calisiyor;
    cumleGuncelle();
    hudGuncelle();
    // Animasyon kapalıysa hareketsiz tek kare: ışınlar ve akım yolu görünür, kayan nokta yok
    if (calisiyor && !animAcik()) model.adim(0.8);
    uyandir();
    s.iste();
  });
  if (hudKok) hudKok.hidden = true;
  if (calistirCumle) calistirCumle.hidden = true;

  uygula(0);

  ayrilirkenYap(() => {
    if (kare) cancelAnimationFrame(kare);
    gozcu.disconnect();
    olcekGozcu.disconnect();
    document.removeEventListener('visibilitychange', uyandir);
    document.removeEventListener('keydown', tamEsc);
    document.removeEventListener('fullscreenchange', tamGuncelle);
    window.removeEventListener('uzayli:ayar', uyandir);
    s.renderer.domElement.removeEventListener('wheel', tekerlek);
    for (const f of dinlemeleri) f();
    if (document.fullscreenElement === kok) void document.exitFullscreen().catch(() => {});
    ortam.dispose();
    model.yokEt();
    s.yokEt();
  });
}
