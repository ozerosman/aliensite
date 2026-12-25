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
import { DIRENC_AILESI } from './direnc.tanim.ts';
import { KONDANSATOR_AILESI } from './kondansator.tanim.ts';
import { BOBIN_AILESI } from './bobin.tanim.ts';
import type { BilesenModeli, BilesenTanimi, Egri, ModelAyar, ParcaTanimi } from './tanim.ts';
import { paylasimAl, paylasimKoy, paylasimDinle } from './paylasim.ts';

/** Model yükleyicileri. Yeni bileşen: tanımı bilesenler.ts'e, yükleyicisini buraya ekle. */
const MODELLER: Record<string, () => Promise<(t: BilesenTanimi, a: ModelAyar) => BilesenModeli>> = {
  led: async () => (await import('./led.model.ts')).ledModelKur,
  ...Object.fromEntries(DIRENC_AILESI.map((t) => [t.id, async () => (await import('./direnc.model.ts')).AILE_MODELLERI[t.id]])),
  ...Object.fromEntries(KONDANSATOR_AILESI.map((t) => [t.id, async () => (await import('./kondansator.aile.ts')).AILE_MODELLERI[t.id]])),
  ...Object.fromEntries(BOBIN_AILESI.map((t) => [t.id, async () => (await import('./bobin.aile.ts')).AILE_MODELLERI[t.id]])),
};

interface ParcaDurumu {
  tanim: ParcaTanimi;
  nesne: THREE.Object3D;
  taban: THREE.Vector3;
  malzemeler: { m: THREE.Material & { opacity: number }; tam: number }[];
}

/** Yan paneldeki küçük grafik: eğri, eksen uçları ve o anki nokta. */
function egriCiz(t: HTMLCanvasElement, e: Egri, renk: Record<SozlukAdi, string>): void {
  const w = t.clientWidth, h = t.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  t.width = Math.round(w * dpr);
  t.height = Math.round(h * dpr);
  const c = t.getContext('2d')!;
  c.scale(dpr, dpr);
  const st = getComputedStyle(t);
  const f = (v: number) => (e.logY ? Math.log10(Math.max(v, 1e-30)) : v);
  const ys = e.noktalar.map((p) => p[1]);
  const [x0, x1] = e.x ?? [e.noktalar[0][0], e.noktalar[e.noktalar.length - 1][0]];
  const yr = e.y ?? [Math.min(...ys), Math.max(...ys)];
  const [y0, y1] = [f(yr[0]), f(yr[1])];
  const sol = 10, sag = 10, ust = 22, alt = 32;
  const px = (x: number) => sol + ((x - x0) / (x1 - x0)) * (w - sol - sag);
  const py = (y: number) => h - alt - Math.min(1, Math.max(0, (f(y) - y0) / (y1 - y0 || 1))) * (h - ust - alt);
  const xYaz = e.xYaz ?? ((v: number) => String(Math.round(v)));
  const yYaz = e.yYaz ?? ((v: number) => String(+v.toPrecision(2)).replace('.', ','));
  c.font = '11px "JetBrains Mono Variable", ui-monospace, monospace';
  c.strokeStyle = st.getPropertyValue('--cizgi-parlak') || '#456';
  c.beginPath();
  c.moveTo(sol, ust);
  c.lineTo(sol, h - alt);
  c.lineTo(w - sag, h - alt);
  c.stroke();
  c.fillStyle = st.getPropertyValue('--soluk') || '#8e9bb8';
  if (e.ek) {
    // İki çizgi: başlıkta her birinin adı kendi renginde
    const bas = `${e.yAd} `;
    c.fillStyle = renk[e.renk ?? 'sonuc'];
    c.fillText(bas, sol, 13);
    c.fillStyle = renk[e.ek.renk];
    c.fillText(`· ${e.ek.yAd}`, sol + c.measureText(bas).width, 13);
    c.fillStyle = st.getPropertyValue('--soluk') || '#8e9bb8';
  } else c.fillText(`${e.yAd}${e.logY ? ', logaritmik' : ''} · en çok ${yYaz(yr[1])}`, sol, 13);
  c.fillText(xYaz(x0), sol, h - alt + 13);
  c.textAlign = 'right';
  c.fillText(xYaz(x1), w - sag, h - alt + 13);
  c.textAlign = 'center';
  c.fillText(e.xAd, w / 2, h - 5);
  const cizgi = (nk: [number, number][], simdi: [number, number], ad: SozlukAdi) => {
    c.strokeStyle = renk[ad];
    c.lineWidth = 2;
    c.beginPath();
    nk.forEach(([x, y], i) => (i ? c.lineTo(px(x), py(y)) : c.moveTo(px(x), py(y))));
    c.stroke();
    // iki çizgi varsa nokta kendi çizgisinin renginde, tek çizgide sözlükteki 'secili'
    c.fillStyle = e.ek ? renk[ad] : renk.secili;
    c.beginPath();
    c.arc(Math.min(w - sag, Math.max(sol, px(simdi[0]))), py(simdi[1]), 5, 0, 2 * Math.PI);
    c.fill();
  };
  cizgi(e.noktalar, e.simdi, e.renk ?? 'sonuc');
  if (e.ek) cizgi(e.ek.noktalar, e.ek.simdi, e.ek.renk);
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
  s.kamera.far = 2000; // büyük parçalarda (trafo) kadraj 200 mm'den uzağı ister; ortak sahnenin uzak sınırı 200 mm
  s.kamera.updateProjectionMatrix();
  for (const o of [...s.sahne.children]) if ((o as THREE.Light).isLight) s.sahne.remove(o); // ortak 3B stili ışıkları yerine kendi düzenimiz
  s.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  s.renderer.toneMappingExposure = 1.05;
  const pmrem = new THREE.PMREMGenerator(s.renderer);
  const ortam = pmrem.fromScene(new RoomEnvironment(), 0.04);
  s.sahne.environment = ortam.texture;
  s.sahne.environmentIntensity = 0.7;
  pmrem.dispose();
  const anahtarIsik = new THREE.SpotLight(0xffffff, 3200 * (tanim.isik ?? 1), 0, 0.6, 0.8, 2);
  anahtarIsik.position.set(10, -22, 26);
  anahtarIsik.target.position.set(...tanim.kamera.hedef);
  const kenarIsik = new THREE.DirectionalLight(0x9fb8ff, 1.2);
  kenarIsik.position.set(-12, 16, 9);
  s.sahne.add(anahtarIsik, anahtarIsik.target, kenarIsik);
  s.kontrol.enableZoom = false; // tekerleği biz yönetiyoruz (aşağıda)

  // ---------- Tezgâh görünümü (v0.34): optik tezgâhının dili ----------
  // Koyu eloksal tabla, pirinç kenar, ortası aydınlık arka plan. Parçaların kendi ışığı yukarıdaki düzenden gelir.
  const tezgahAtiklar: { dispose(): void }[] = [];
  if (tanim.gorunum === 'tezgah') {
    const og = await import('../optik/gorunum');
    const T = tanim.tabla ?? { z: 0, en: 70, boy: 44 };
    const arkaT = og.arka(), tablaT = og.tabla();
    s.sahne.background = arkaT;
    const tab = new THREE.Mesh(new THREE.BoxGeometry(T.en, T.boy, 1), new THREE.MeshBasicMaterial({ map: tablaT }));
    tab.position.set(0, 0, T.z - 0.5);
    s.sahne.add(tab);
    const kenarlar: [number, number, number, number][] = [[T.en + 0.9, 0.45, 0, -T.boy / 2], [T.en + 0.9, 0.45, 0, T.boy / 2], [0.45, T.boy, -T.en / 2, 0], [0.45, T.boy, T.en / 2, 0]];
    const pir = og.pirinc(true);
    for (const [w, h, x, y] of kenarlar) {
      const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.2), pir);
      k.position.set(x, y, T.z - 0.5);
      s.sahne.add(k);
    }
    tezgahAtiklar.push(arkaT, tablaT, tab.geometry, tab.material as THREE.Material, pir);
  }

  // ---------- Model ----------
  const secenekler: Record<string, string> = {};
  for (const sc of tanim.secenekler ?? []) secenekler[sc.id] = sc.paylasim ? paylasimAl(sc.paylasim, sc.varsayilan) : sc.varsayilan;
  for (const k of tanim.kaydiricilar ?? []) secenekler[k.id] = String(k.varsayilan);
  const model = modelFab(tanim, { secenekler, aki: sozluk.aki, renkler: sozluk });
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
    etiketYerles();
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
  // Tezgâh görünümünde kadraj parçanın sınır kutusundan hesaplanır (aşağıda); öbürlerinde tanımdaki sabit değerler.
  let kadrajKonum: [number, number, number] = tanim.kamera.konum;
  let kadrajHedef: [number, number, number] = tanim.kamera.hedef;
  let yak: [number, number] = tanim.kamera.yakinlik;
  let elleDokunuldu = false;
  function yakinlastir(carpan: number) {
    const o = s.kamera.position.clone().sub(s.kontrol.target);
    const r = Math.min(yak[1], Math.max(yak[0], o.length() * carpan));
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
    elleDokunuldu = false;
    const k = kadrajHesapla();
    if (k) {
      kadrajKonum = k.konum;
      kadrajHedef = k.hedef;
    }
    s.kameraGit(kadrajKonum, kadrajHedef, 0.9);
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
  const egriTuval = q<HTMLCanvasElement>('[data-g-egri]');
  const hudGuncelle = () => {
    hudYaz(kok, model.hud());
    if (egriTuval && model.egri) egriCiz(egriTuval, model.egri(), sozluk);
  };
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

  for (const kt of tanim.kaydiricilar ?? []) {
    const el = q<HTMLInputElement>(`[data-g-kaydirici="${kt.id}"]`);
    if (!el) continue;
    const yaz = () => {
      q(`[data-g-kay-deger="${kt.id}"]`)!.textContent = kt.yaz(Number(el.value));
      el.setAttribute('aria-valuetext', kt.yaz(Number(el.value)));
    };
    el.value = String(kt.varsayilan); // tarayıcı eski değeri hatırlarsa model ile ayrışmasın
    yaz();
    el.addEventListener('input', () => {
      yaz();
      secenekler[kt.id] = el.value;
      model.secenek(kt.id, el.value);
      hudGuncelle();
      s.iste();
    });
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
  let hudSayac = 0;

  const calismali = () => calisiyor && gorunur && !document.hidden && animAcik();
  function dongu(simdi: number) {
    const dt = Math.max(0, Math.min(0.05, (simdi - onceki) / 1000));
    onceki = simdi;
    kare = calismali() ? requestAnimationFrame(dongu) : 0; // adim hata verse de sonraki kare istensin
    model.adim(dt);
    if (tanim.canliHud && ++hudSayac % 4 === 0) hudGuncelle();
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
    if (hudKok) hudKok.hidden = !calisiyor && !tanim.hudHep;
    if (calistirCumle) calistirCumle.hidden = !calisiyor;
    cumleGuncelle();
    hudGuncelle();
    // Animasyon kapalıysa hareketsiz tek kare: ışınlar ve akım yolu görünür, kayan nokta yok
    if (calisiyor && !animAcik()) model.adim(0.8);
    uyandir();
    s.iste();
  });
  if (hudKok) hudKok.hidden = !tanim.hudHep;
  hudGuncelle();
  if (calistirCumle) calistirCumle.hidden = true;

  // ---------- Kadraj: parçanın sınır kutusundan (kapalı ve açık hâl, bacaklar dahil) ----------
  // Bakış yönü tanımdaki gibi kalır; uzaklık, sınır kutusunun sekiz köşesi de görüntüye sığana kadar ayarlanır.
  function sinirKutusu(): THREE.Box3 {
    const kutu = new THREE.Box3();
    const gecici = new THREE.Box3();
    const kok_ = model.kok;
    const olc = () => {
      kok_.updateMatrixWorld(true);
      kok_.traverseVisible((o) => {
        const m = o as THREE.Mesh;
        if (!m.geometry || o.userData.kadrajDisi) return;
        gecici.setFromObject(o, false);
        if (!gecici.isEmpty()) kutu.union(gecici);
      });
    };
    const uclar = (tanim.kaydiricilar ?? []).filter((k) => k.kadrajaKat);
    for (const u of [0, 1]) {
      uygula(u);
      olc();
    }
    // Açılan parçalar (örn. folyo şeridi) kaydırıcının belirtilen oranında da kadraja girer
    for (const k of uclar) {
      model.secenek(k.id, String(k.min + (k.max - k.min) * (k.kadrajaKat ?? 1)));
      uygula(1);
      olc();
      model.secenek(k.id, String(secenekler[k.id] ?? k.varsayilan));
    }
    return kutu;
  }
  function kadrajHesapla(): { konum: [number, number, number]; hedef: [number, number, number]; uzaklik: number } | null {
    if (tanim.gorunum !== 'tezgah') return null;
    const w = sahneKap.clientWidth, h = sahneKap.clientHeight;
    if (!w || !h) return null;
    const eskiAc = ac;
    const kutu = sinirKutusu();
    uygula(eskiAc);
    if (kutu.isEmpty()) return null;
    const merkez = kutu.getCenter(new THREE.Vector3());
    const yon = new THREE.Vector3(...tanim.kamera.konum).sub(new THREE.Vector3(...tanim.kamera.hedef)).normalize();
    const kose: THREE.Vector3[] = [];
    for (const x of [kutu.min.x, kutu.max.x]) for (const y of [kutu.min.y, kutu.max.y]) for (const z of [kutu.min.z, kutu.max.z]) kose.push(new THREE.Vector3(x, y, z));
    const kam = new THREE.PerspectiveCamera(s.kamera.fov, w / h, 0.05, 1000);
    kam.up.copy(s.kamera.up);
    const sigiyor = (d: number) => {
      kam.position.copy(merkez).addScaledVector(yon, d);
      kam.lookAt(merkez);
      kam.updateMatrixWorld(true);
      return kose.every((c) => {
        const p = c.clone().project(kam);
        return p.z < 1 && Math.abs(p.x) <= 0.9 && p.y <= 0.9 && p.y >= -0.84;
      });
    };
    let a = 1, b = 800;
    for (let i = 0; i < 40; i++) {
      const m = (a + b) / 2;
      if (sigiyor(m)) b = m; else a = m;
    }
    const d = b;
    const k = merkez.clone().addScaledVector(yon, d);
    return { konum: [k.x, k.y, k.z], hedef: [merkez.x, merkez.y, merkez.z], uzaklik: d };
  }
  function kadrajUygula() {
    const k = kadrajHesapla();
    if (!k) return;
    kadrajKonum = k.konum;
    kadrajHedef = k.hedef;
    yak = [k.uzaklik * 0.1, k.uzaklik * 2];
    s.kontrol.minDistance = yak[0];
    s.kontrol.maxDistance = yak[1];
    s.kontrol.target.set(...k.hedef);
    s.kamera.position.set(...k.konum);
    s.kamera.lookAt(s.kontrol.target);
    anahtarIsik.target.position.set(...k.hedef);
    // Büyük parçalarda (trafo, çubuk) anahtar ışık da parçayla birlikte uzaklaşsın ve gücü uzaklığın karesiyle büyüsün
    const olc = k.uzaklik > 120 ? k.uzaklik / 120 : 1;
    anahtarIsik.position.set(k.hedef[0] + 10 * olc, k.hedef[1] - 22 * olc, k.hedef[2] + 26 * olc);
    anahtarIsik.intensity = 3200 * (tanim.isik ?? 1) * olc * olc;
    s.kontrol.update();
    olcekGuncelle();
    etiketYerles();
    s.iste();
  }
  s.kontrol.addEventListener('start', () => (elleDokunuldu = true));

  // ---------- Etiket yerleşimi (tezgâh görünümü): ekranda kalır, parçaya yakın durur, üst üste binmez ----------
  const etiketOlcu = new Map<string, [number, number]>();
  const YONLER: [number, number][] = [[1, -0.6], [1, 0.6], [1, 0], [-1, -0.6], [-1, 0.6], [-1, 0], [0, -1], [0, 1]];
  function etiketYerles() {
    if (tanim.gorunum !== 'tezgah' || !etiketler.size) return;
    const W = sahneKap.clientWidth, H = sahneKap.clientHeight;
    if (!W || !H) return;
    s.kamera.updateMatrixWorld(true);
    type Kutu = { x0: number; y0: number; x1: number; y1: number };
    const yerlesen: Kutu[] = [];
    const kapa: { id: string; sx: number; sy: number; z: number; bas: THREE.Vector3; e: NonNullable<ReturnType<typeof etiketler.get>>; sag: boolean }[] = [];
    for (const p of parcalar) {
      const e = etiketler.get(p.tanim.id);
      if (!e || !p.tanim.etiket || Number(e.el.style.opacity || 0) < 0.02) continue;
      const bas = new THREE.Vector3(...p.tanim.etiket.nokta);
      const n = bas.clone().add(e.grup.position).project(s.kamera);
      if (n.z >= 1) continue;
      kapa.push({ id: p.tanim.id, sx: (n.x * 0.5 + 0.5) * W, sy: (-n.y * 0.5 + 0.5) * H, z: n.z, bas, e, sag: p.tanim.etiket.ofset[0] >= 0 });
    }
    kapa.sort((a, b) => a.sy - b.sy);
    let olcuEksik = false;
    const kesisir = (a: Kutu, b: Kutu, pay: number) => a.x0 < b.x1 + pay && a.x1 > b.x0 - pay && a.y0 < b.y1 + pay && a.y1 > b.y0 - pay;
    for (const k of kapa) {
      let ol = etiketOlcu.get(k.id);
      if (!ol || !ol[0]) {
        ol = [k.e.el.offsetWidth, k.e.el.offsetHeight];
        etiketOlcu.set(k.id, ol);
      }
      const [bw, bh] = ol;
      if (!bw) olcuEksik = true;
      const sinir: Kutu = { x0: 6, y0: 6, x1: W - 6, y1: H - 34 };
      let en: Kutu | null = null;
      let enUygun = Infinity;
      const yonler = k.sag ? YONLER : [...YONLER.slice(3, 6), ...YONLER.slice(0, 3), ...YONLER.slice(6)];
      adaylar: for (const L of [26, 48, 76, 110]) {
        for (const [dx, dy] of yonler) {
          const ex = k.sx + dx * L, ey = k.sy + dy * L;
          const x0 = dx > 0.3 ? ex : dx < -0.3 ? ex - bw : ex - bw / 2;
          const y0 = Math.abs(dx) > 0.3 ? ey - bh / 2 : dy < 0 ? ey - bh : ey;
          const kutu: Kutu = { x0, y0, x1: x0 + bw, y1: y0 + bh };
          let ceza = 0;
          if (kutu.x0 < sinir.x0 || kutu.y0 < sinir.y0 || kutu.x1 > sinir.x1 || kutu.y1 > sinir.y1) ceza += 1000;
          for (const y of yerlesen) if (kesisir(kutu, y, 4)) ceza += 500;
          for (const o of kapa) if (o !== k && o.sx > kutu.x0 - 8 && o.sx < kutu.x1 + 8 && o.sy > kutu.y0 - 8 && o.sy < kutu.y1 + 8) ceza += 300;
          ceza += L * 0.1;
          if (ceza < enUygun) { enUygun = ceza; en = kutu; }
          if (ceza < 40) break adaylar;
        }
      }
      const kt = en!;
      const dx = Math.max(sinir.x0 - kt.x0, Math.min(0, sinir.x1 - kt.x1));
      const dy = Math.max(sinir.y0 - kt.y0, Math.min(0, sinir.y1 - kt.y1));
      kt.x0 += dx; kt.x1 += dx; kt.y0 += dy; kt.y1 += dy;
      yerlesen.push(kt);
      // Kılavuz çizgisi, kutunun parçaya en yakın noktasına gider
      const px = Math.max(kt.x0, Math.min(kt.x1, k.sx)), py = Math.max(kt.y0, Math.min(kt.y1, k.sy));
      const dunya = new THREE.Vector3((px / W) * 2 - 1, -((py / H) * 2 - 1), k.z).unproject(s.kamera).sub(k.e.grup.position);
      const o = k.e.grup.children.find((c) => (c as any).isCSS2DObject) as CSS2DObject;
      o.position.copy(dunya);
      o.center.set((px - kt.x0) / bw, (py - kt.y0) / bh);
      const pos = k.e.cizgi.geometry.getAttribute('position') as THREE.BufferAttribute;
      pos.setXYZ(0, k.bas.x, k.bas.y, k.bas.z);
      pos.setXYZ(1, dunya.x, dunya.y, dunya.z);
      pos.needsUpdate = true;
      k.e.cizgi.frustumCulled = false;
    }
    // Kutular henüz DOM'a girmediyse (ilk çizim, gizli sekme) ölçü sıfır gelir: kısa süre sonra yeniden yerleştir
    if (olcuEksik && ++olcuDeneme < 30) window.setTimeout(() => { etiketOlcu.clear(); etiketYerles(); s.iste(); }, 80);
    else if (!olcuEksik) olcuDeneme = 0;
  }
  let olcuDeneme = 0;
  s.kontrol.addEventListener('change', etiketYerles);
  const kadrajGozcu = new ResizeObserver(() => {
    etiketOlcu.clear();
    if (!elleDokunuldu) kadrajUygula(); else etiketYerles();
  });
  kadrajGozcu.observe(sahneKap);

  uygula(0);
  kadrajUygula();
  // Etiket kutuları ilk çizimde DOM'a girer; boyutları ondan sonra ölçülür (yazı tipi yüklenince de)
  const yenidenYerles = () => { etiketOlcu.clear(); etiketYerles(); s.iste(); };
  const yerlesZamani = window.setTimeout(yenidenYerles, 250);
  void document.fonts?.ready.then(yenidenYerles);

  ayrilirkenYap(() => {
    if (kare) cancelAnimationFrame(kare);
    gozcu.disconnect();
    olcekGozcu.disconnect();
    kadrajGozcu.disconnect();
    clearTimeout(yerlesZamani);
    document.removeEventListener('visibilitychange', uyandir);
    document.removeEventListener('keydown', tamEsc);
    document.removeEventListener('fullscreenchange', tamGuncelle);
    window.removeEventListener('uzayli:ayar', uyandir);
    s.renderer.domElement.removeEventListener('wheel', tekerlek);
    for (const f of dinlemeleri) f();
    if (document.fullscreenElement === kok) void document.exitFullscreen().catch(() => {});
    ortam.dispose();
    for (const a of tezgahAtiklar) a.dispose();
    model.yokEt();
    s.yokEt();
  });
}
