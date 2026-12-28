// Kristalin içi ve X ışını sahnesi:
// - Solda 3B birim hücre / 3×3×3 / değen küreler ve yarı saydam (hkl) düzlemi (WebGL yoksa 2B kısım çalışır)
// - Sağda 2B iki düzleme gelen X ışını, yol farkı 2d sinθ ve girişim dalgası
// - Altta 10°–100° toz kırınım deseni + "Hangi kristal?" tahmin oyunu
import { ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, renkler, tuvalHazirla, type Renkler } from '../sim';
import { sahneKur, THREE, webglVar, type Sahne3B } from '../sahne3b';
import {
  LAMBDA_CU,
  YAPILAR,
  braggIkiTheta,
  doluluk,
  duzlemAraligi,
  hucre,
  komsu,
  tozDeseni,
  type KirinimCizgisi,
  type YapiId,
} from './kristal';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const KESIKLI = [5, 4];
const DUZ: number[] = [];

type GorunumModu = 'hucre' | '3x3x3' | 'kureler';

interface OyunHedef {
  ad: string;
  yapi: YapiId;
  a: number;
}

const OYUN_HAVUZU: readonly OyunHedef[] = [
  { ad: 'Demir (Fe, bcc)', yapi: 'bcc', a: 2.8665 },
  { ad: 'Bakır (Cu, fcc)', yapi: 'fcc', a: 3.6149 },
  { ad: 'Kaya tuzu (NaCl)', yapi: 'nacl', a: 5.6402 },
  { ad: 'Elmas (C)', yapi: 'elmas', a: 3.567 },
  { ad: 'Alüminyum (Al, fcc)', yapi: 'fcc', a: 4.0495 },
  { ad: 'Silisyum (Si, elmas)', yapi: 'elmas', a: 5.431 },
  { ad: 'Basit kübik örnek', yapi: 'sc', a: 3.35 },
];

const DUZLEMLER: ReadonlyArray<[number, number, number]> = [
  [1, 0, 0],
  [1, 1, 0],
  [1, 1, 1],
  [2, 0, 0],
  [2, 1, 1],
  [2, 2, 0],
  [2, 2, 2],
];

// Birim küpün 12 kenarı (düzlem kesişimi için)
const KUP_KENARLARI: ReadonlyArray<[[number, number, number], [number, number, number]]> = [
  [[0, 0, 0], [1, 0, 0]],
  [[0, 1, 0], [1, 1, 0]],
  [[0, 0, 1], [1, 0, 1]],
  [[0, 1, 1], [1, 1, 1]],
  [[0, 0, 0], [0, 1, 0]],
  [[1, 0, 0], [1, 1, 0]],
  [[0, 0, 1], [0, 1, 1]],
  [[1, 0, 1], [1, 1, 1]],
  [[0, 0, 0], [0, 0, 1]],
  [[1, 0, 0], [1, 0, 1]],
  [[0, 1, 0], [0, 1, 1]],
  [[1, 1, 0], [1, 1, 1]],
];

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function sinirliSayi(deger: string, min: number, max: number, varsayilan: number): number {
  const x = Number(deger.replace(',', '.'));
  if (!Number.isFinite(x)) return varsayilan;
  return Math.max(min, Math.min(max, x));
}

/** h·x + k·y + l·z = c düzleminin [0,1]³ birim küpüyle kesişim çokgenini (merkezlenmiş [-0,5, 0,5]³) üretir. */
function duzlemCokgeni(h: number, k: number, l: number, c: number): THREE.Vector3[] {
  const noktalar: THREE.Vector3[] = [];
  for (let i = 0; i < KUP_KENARLARI.length; i++) {
    const [p0, p1] = KUP_KENARLARI[i];
    const f0 = h * p0[0] + k * p0[1] + l * p0[2] - c;
    const f1 = h * p1[0] + k * p1[1] + l * p1[2] - c;
    if (Math.abs(f0) < 1e-9 && Math.abs(f1) < 1e-9) {
      noktalar.push(new THREE.Vector3(p0[0] - 0.5, p0[1] - 0.5, p0[2] - 0.5));
      noktalar.push(new THREE.Vector3(p1[0] - 0.5, p1[1] - 0.5, p1[2] - 0.5));
    } else if (f0 * f1 <= 1e-12 && Math.abs(f1 - f0) > 1e-9) {
      const t = -f0 / (f1 - f0);
      if (t >= -1e-6 && t <= 1 + 1e-6) {
        const tc = Math.max(0, Math.min(1, t));
        noktalar.push(
          new THREE.Vector3(
            p0[0] + tc * (p1[0] - p0[0]) - 0.5,
            p0[1] + tc * (p1[1] - p0[1]) - 0.5,
            p0[2] + tc * (p1[2] - p0[2]) - 0.5,
          ),
        );
      }
    }
  }
  // Çakışan noktaları ayıkla
  const tekil: THREE.Vector3[] = [];
  for (const p of noktalar) {
    if (!tekil.some((q) => q.distanceToSquared(p) < 1e-8)) tekil.push(p);
  }
  if (tekil.length < 3) return [];

  // Düzlem içi döngüsel sıralama
  const merkez = new THREE.Vector3();
  for (const p of tekil) merkez.add(p);
  merkez.multiplyScalar(1 / tekil.length);

  const normal = new THREE.Vector3(h, k, l).normalize();
  const yardimci = Math.abs(normal.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const uEksen = new THREE.Vector3().crossVectors(normal, yardimci).normalize();
  const vEksen = new THREE.Vector3().crossVectors(normal, uEksen).normalize();

  tekil.sort((a, b) => {
    const da = a.clone().sub(merkez);
    const db = b.clone().sub(merkez);
    return Math.atan2(da.dot(vEksen), da.dot(uEksen)) - Math.atan2(db.dot(vEksen), db.dot(uEksen));
  });
  return tekil;
}

export function kur(kok: HTMLElement): void {
  const sahneKap = kok.querySelector<HTMLElement>('[data-sahne3b]')!;
  const sahneUyari = kok.querySelector<HTMLElement>('[data-webgl-uyari]')!;
  const oyunPerde = kok.querySelector<HTMLElement>('[data-oyun-perde]')!;
  const braggTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="bragg"]')!;
  const bCtx = braggTuval.getContext('2d')!;
  const tozTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="toz"]')!;
  const tCtx = tozTuval.getContext('2d')!;

  const yapiBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-yapi]')];
  const gorunumBtnler = [...kok.querySelectorAll<HTMLButtonElement>('[data-gorunum]')];
  const duzlemSec = kok.querySelector<HTMLSelectElement>('[data-g="hkl"]')!;
  const aGirdi = kok.querySelector<HTMLInputElement>('[data-g="a"]')!;
  const aCikti = kok.querySelector<HTMLOutputElement>('[data-o="a"]')!;
  const aciGirdi = kok.querySelector<HTMLInputElement>('[data-g="aci"]')!;
  const aciCikti = kok.querySelector<HTMLOutputElement>('[data-o="aci"]')!;

  const ozetEl = kok.querySelector<HTMLElement>('[data-s="ozet"]')!;
  const oyunBtn = kok.querySelector<HTMLButtonElement>('[data-is="oyun"]')!;
  const oyunPanel = kok.querySelector<HTMLElement>('[data-oyun-panel]')!;
  const tahminYapi = kok.querySelector<HTMLSelectElement>('[data-tahmin="yapi"]')!;
  const tahminA = kok.querySelector<HTMLInputElement>('[data-tahmin="a"]')!;
  const kontrolBtn = kok.querySelector<HTMLButtonElement>('[data-is="kontrol"]')!;
  const cevapBtn = kok.querySelector<HTMLButtonElement>('[data-is="cevap"]')!;
  const yeniSoruBtn = kok.querySelector<HTMLButtonElement>('[data-is="yeni-soru"]')!;
  const oyunSonucEl = kok.querySelector<HTMLElement>('[data-oyun-sonuc]')!;

  let palet: Renkler = renkler(kok);
  let yapi: YapiId = 'nacl';
  let gorunum: GorunumModu = 'hucre';
  let aSabiti = 5.6402;
  let seciliDuzlem: [number, number, number] = [2, 0, 0];
  let ikiTheta = 31.7;

  // "Hangi kristal?" oyunu durumu
  let oyunAktif = false;
  let oyunAciklandi = false;
  let oyunIndex = 0;
  let hedef: OyunHedef = OYUN_HAVUZU[0];

  let aktifDesen: KirinimCizgisi[] = [];

  // ================================================================ 3B SAHNE (WebGL varsa)
  let sahne3b: Sahne3B | null = null;
  let kristalGrup: THREE.Group | null = null;
  const eskiGeo: THREE.BufferGeometry[] = [];
  const eskiMat: THREE.Material[] = [];
  const eskiInst: THREE.InstancedMesh[] = [];

  if (webglVar()) {
    sahneUyari.hidden = true;
    sahne3b = sahneKur(sahneKap, {
      kamera: { konum: [2.4, -2.6, 1.9], hedef: [0, 0, 0], gorusAcisi: 38 },
      yakinlik: [1.5, 14],
    });
    kristalGrup = new THREE.Group();
    sahne3b.sahne.add(kristalGrup);
  } else {
    sahneUyari.hidden = false;
  }

  function ucBGrupTemizle() {
    if (!kristalGrup) return;
    while (kristalGrup.children.length > 0) kristalGrup.remove(kristalGrup.children[0]);
    for (const inst of eskiInst) inst.dispose();
    for (const g of eskiGeo) g.dispose();
    for (const m of eskiMat) m.dispose();
    eskiInst.length = 0;
    eskiGeo.length = 0;
    eskiMat.length = 0;
  }

  function ucBGuncelle() {
    if (!sahne3b || !kristalGrup) return;
    ucBGrupTemizle();
    if (oyunAktif && !oyunAciklandi) {
      sahne3b.iste();
      return;
    }

    const taban = hucre(yapi);
    const kBilgi = komsu(yapi);
    const olcek3x = gorunum === '3x3x3';
    const kureYaricap = gorunum === 'kureler' ? kBilgi.uzaklik * 0.5 : olcek3x ? 0.13 : 0.15;
    const bolum = olcek3x ? 14 : 24;

    const kureGeo = new THREE.SphereGeometry(kureYaricap, bolum, bolum);
    eskiGeo.push(kureGeo);

    const mat0 = new THREE.MeshStandardMaterial({
      color: yapi === 'nacl' ? 0x9b82ff : 0x5fe0e0,
      roughness: 0.35,
      metalness: yapi === 'bcc' || yapi === 'fcc' ? 0.35 : 0.1,
    });
    const mat1 = new THREE.MeshStandardMaterial({
      color: 0x62e69c,
      roughness: 0.35,
      metalness: 0.1,
    });
    eskiMat.push(mat0, mat1);

    // Birim hücrede periyodik köşe/yüzey atomlarını da göster ki birim hücre tam algılansın
    const konumlar0: [number, number, number][] = [];
    const konumlar1: [number, number, number][] = [];

    if (olcek3x) {
      for (let ix = -1; ix <= 1; ix++) {
        for (let iy = -1; iy <= 1; iy++) {
          for (let iz = -1; iz <= 1; iz++) {
            for (const at of taban) {
              const p: [number, number, number] = [ix + at.x - 0.5, iy + at.y - 0.5, iz + at.z - 0.5];
              (at.tur === 0 ? konumlar0 : konumlar1).push(p);
            }
          }
        }
      }
      sahne3b.kamera.position.setLength(Math.max(6.2, sahne3b.kamera.position.length()));
    } else {
      if (sahne3b.kamera.position.length() > 5.0) {
        sahne3b.kamera.position.setLength(3.8);
      }
      const ekleEgerYok = (liste: [number, number, number][], x: number, y: number, z: number) => {
        if (!liste.some((q) => Math.abs(q[0] - x) < 1e-4 && Math.abs(q[1] - y) < 1e-4 && Math.abs(q[2] - z) < 1e-4)) {
          liste.push([x, y, z]);
        }
      };
      for (const at of taban) {
        const hedefListe = at.tur === 0 ? konumlar0 : konumlar1;
        const xs = at.x === 0 ? [0, 1] : [at.x];
        const ys = at.y === 0 ? [0, 1] : [at.y];
        const zs = at.z === 0 ? [0, 1] : [at.z];
        for (const x of xs) {
          for (const y of ys) {
            for (const z of zs) {
              ekleEgerYok(hedefListe, x - 0.5, y - 0.5, z - 0.5);
            }
          }
        }
      }
    }

    const m4 = new THREE.Matrix4();
    if (konumlar0.length > 0) {
      const inst0 = new THREE.InstancedMesh(kureGeo, mat0, konumlar0.length);
      for (let i = 0; i < konumlar0.length; i++) {
        m4.makeTranslation(konumlar0[i][0], konumlar0[i][1], konumlar0[i][2]);
        inst0.setMatrixAt(i, m4);
      }
      eskiInst.push(inst0);
      kristalGrup.add(inst0);
    }
    if (konumlar1.length > 0) {
      const inst1 = new THREE.InstancedMesh(kureGeo, mat1, konumlar1.length);
      for (let i = 0; i < konumlar1.length; i++) {
        m4.makeTranslation(konumlar1[i][0], konumlar1[i][1], konumlar1[i][2]);
        inst1.setMatrixAt(i, m4);
      }
      eskiInst.push(inst1);
      kristalGrup.add(inst1);
    }

    // Birim hücre tel kafesi
    const kutuGeo = new THREE.BoxGeometry(1, 1, 1);
    const kenarGeo = new THREE.EdgesGeometry(kutuGeo);
    kutuGeo.dispose();
    const kenarMat = new THREE.LineBasicMaterial({ color: 0x9ab0c8, transparent: true, opacity: 0.55 });
    eskiGeo.push(kenarGeo);
    eskiMat.push(kenarMat);
    kristalGrup.add(new THREE.LineSegments(kenarGeo, kenarMat));

    // Seçili (hkl) düzlemleri (yarı saydam)
    const [h, k, l] = seciliDuzlem;
    const cMaks = h + k + l;
    const duzlemMat = new THREE.MeshBasicMaterial({
      color: 0xffc66d,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    eskiMat.push(duzlemMat);
    // Küpün içinden geçen en fazla 3 paralel (hkl) düzlemi çiz
    const cList = cMaks <= 3 ? [1, 2] : [1, 2, 3];
    for (const c of cList) {
      if (c >= cMaks && c > 1) continue;
      const cokgen = duzlemCokgeni(h, k, l, c);
      if (cokgen.length < 3) continue;
      const verts: number[] = [];
      for (let i = 1; i < cokgen.length - 1; i++) {
        verts.push(
          cokgen[0].x, cokgen[0].y, cokgen[0].z,
          cokgen[i].x, cokgen[i].y, cokgen[i].z,
          cokgen[i + 1].x, cokgen[i + 1].y, cokgen[i + 1].z,
        );
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      eskiGeo.push(pGeo);
      kristalGrup.add(new THREE.Mesh(pGeo, duzlemMat));
    }

    sahne3b.iste();
  }

  // ================================================================ 2B BRAGG ÇİZİMİ
  function etkinYapi(): { yapi: YapiId; a: number } {
    return oyunAktif ? { yapi: hedef.yapi, a: hedef.a } : { yapi, a: aSabiti };
  }

  function braggCiz() {
    const [w, h] = tuvalHazirla(braggTuval, bCtx);
    if (w < 120 || h < 100) return;

    const e = etkinYapi();
    const [mh, mk, ml] = seciliDuzlem;
    const d = oyunAktif && !oyunAciklandi
      ? LAMBDA_CU / (2 * Math.sin(((ikiTheta * 0.5) * Math.PI) / 180))
      : duzlemAraligi(e.a, mh, mk, ml);
    const thetaRad = ((ikiTheta * 0.5) * Math.PI) / 180;
    const yolFarki = 2 * d * Math.sin(thetaRad);
    const oran = yolFarki / LAMBDA_CU;
    const yakinTam = Math.round(oran);
    const fazFarki = 2 * Math.PI * oran;
    const braggUyum = yakinTam >= 1 && Math.abs(oran - yakinTam) < 0.045;

    bCtx.save();
    bCtx.font = YAZI;

    const yUst = h * 0.40;
    const yAlt = h * 0.72;
    const dPx = yAlt - yUst;
    const cx = w * 0.44;

    // İki atom düzlemi ve atom noktaları
    bCtx.strokeStyle = palet.cizgi;
    bCtx.lineWidth = 1.4;
    bCtx.beginPath();
    bCtx.moveTo(16, yUst);
    bCtx.lineTo(w - 16, yUst);
    bCtx.moveTo(16, yAlt);
    bCtx.lineTo(w - 16, yAlt);
    bCtx.stroke();

    bCtx.fillStyle = palet.vurgu2 || '#8fa8ff';
    for (let x = 28; x <= w - 28; x += 38) {
      bCtx.beginPath();
      bCtx.arc(x, yUst, 4.5, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.beginPath();
      bCtx.arc(x, yAlt, 4.5, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Düzlem aralığı d oku
    bCtx.strokeStyle = palet.soluk;
    bCtx.lineWidth = 1;
    bCtx.beginPath();
    bCtx.moveTo(22, yUst);
    bCtx.lineTo(22, yAlt);
    bCtx.stroke();
    bCtx.fillStyle = palet.soluk;
    bCtx.textAlign = 'left';
    bCtx.textBaseline = 'middle';
    bCtx.fillText(`d = ${trSayi(d, 2)} Å`, 28, (yUst + yAlt) * 0.5);

    // Gelen ve yansıyan iki ışın (üst düzlemde cx, alt düzlemde cx)
    const cosT = Math.cos(thetaRad);
    const sinT = Math.sin(thetaRad);
    const uzun = Math.min(w * 0.34, (yUst - 24) / Math.max(0.18, sinT));
    const dx = uzun * cosT;
    const dy = uzun * sinT;

    // Üst ışın (gelen + yansıyan)
    bCtx.strokeStyle = palet.vurgu || '#66d9ef';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(cx - dx, yUst - dy);
    bCtx.lineTo(cx, yUst);
    bCtx.lineTo(cx + dx, yUst - dy);
    bCtx.stroke();

    // Alt ışın: üst düzlemdeki dik düşümlerle fazladan 2 d sinθ yolunu vurgula
    const eYol = dPx * sinT; // dik düşüm uzaklığı
    const pSolX = cx - eYol * cosT;
    const pSolY = yAlt - eYol * sinT;
    const pSagX = cx + eYol * cosT;
    const pSagY = yAlt - eYol * sinT;

    bCtx.strokeStyle = palet.vurgu || '#66d9ef';
    bCtx.globalAlpha = 0.7;
    bCtx.beginPath();
    bCtx.moveTo(pSolX - dx * 0.7, pSolY - dy * 0.7);
    bCtx.lineTo(pSolX, pSolY);
    bCtx.moveTo(pSagX, pSagY);
    bCtx.lineTo(pSagX + dx * 0.7, pSagY - dy * 0.7);
    bCtx.stroke();
    bCtx.globalAlpha = 1;

    // Fazladan 2d sinθ yolu (sıcak renkte)
    bCtx.strokeStyle = braggUyum ? '#7cf5b6' : palet.sicak || '#ffb86c';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.moveTo(pSolX, pSolY);
    bCtx.lineTo(cx, yAlt);
    bCtx.lineTo(pSagX, pSagY);
    bCtx.stroke();

    // Dik düşüm kesikli çizgileri
    bCtx.strokeStyle = palet.soluk;
    bCtx.lineWidth = 1;
    bCtx.setLineDash(KESIKLI);
    bCtx.beginPath();
    bCtx.moveTo(cx, yUst);
    bCtx.lineTo(pSolX, pSolY);
    bCtx.moveTo(cx, yUst);
    bCtx.lineTo(pSagX, pSagY);
    bCtx.stroke();
    bCtx.setLineDash(DUZ);

    // Sağ üstte iki yansıyan dalganın toplamı (girişim önizlemesi)
    const gx0 = w * 0.68;
    const gx1 = w - 14;
    const gy0 = 46;
    const gGen = gx1 - gx0;
    if (gGen > 60) {
      // Dalga 1 + Dalga 2 (soluk) ve toplamları (parlak)
      bCtx.lineWidth = 1.2;
      bCtx.strokeStyle = 'rgba(130, 190, 255, 0.45)';
      bCtx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const x = gx0 + t * gGen;
        const y = gy0 - Math.sin(t * 4 * Math.PI) * 10;
        if (i === 0) bCtx.moveTo(x, y);
        else bCtx.lineTo(x, y);
      }
      bCtx.stroke();

      bCtx.strokeStyle = 'rgba(255, 190, 110, 0.45)';
      bCtx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const x = gx0 + t * gGen;
        const y = gy0 - Math.sin(t * 4 * Math.PI + fazFarki) * 10;
        if (i === 0) bCtx.moveTo(x, y);
        else bCtx.lineTo(x, y);
      }
      bCtx.stroke();

      bCtx.strokeStyle = braggUyum ? '#7cf5b6' : palet.metin;
      bCtx.lineWidth = 2.2;
      bCtx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const x = gx0 + t * gGen;
        const toplam = Math.sin(t * 4 * Math.PI) + Math.sin(t * 4 * Math.PI + fazFarki);
        const y = gy0 - toplam * 9;
        if (i === 0) bCtx.moveTo(x, y);
        else bCtx.lineTo(x, y);
      }
      bCtx.stroke();
    }

    // Üst bilgi satırı (14 px)
    bCtx.textBaseline = 'top';
    bCtx.textAlign = 'left';
    bCtx.fillStyle = palet.metin;
    if (oyunAktif && !oyunAciklandi) {
      bCtx.fillText(`2θ = ${trSayi(ikiTheta, 2)}° → d = ${trSayi(d, 3)} Å`, 10, 6);
    } else {
      bCtx.fillText(`(${mh}${mk}${ml}) · 2d sinθ = ${trSayi(oran, 2)} λ`, 10, 6);
    }
    bCtx.textAlign = 'left';
    bCtx.textBaseline = 'bottom';
    bCtx.fillStyle = braggUyum ? '#7cf5b6' : palet.soluk;
    const altMetin =
      oyunAktif && !oyunAciklandi
        ? w >= 380
          ? 'Toz desenindeki piklere tıklayıp d değerlerini ölç'
          : 'Piklere tıklayıp d ölç'
        : braggUyum
          ? w >= 380
            ? `Tam kat (${yakinTam}λ): dalgalar birleşti`
            : `Tam kat (${yakinTam}λ)`
          : w >= 380
            ? 'Açıyı çevirip 2d sinθ = nλ katını yakala'
            : '2d sinθ = nλ katını yakala';
    bCtx.fillText(altMetin, 10, h - 6);

    bCtx.restore();
  }

  // ================================================================ TOZ DESENİ (10°–100°)
  const tozEksen = new Eksen({ x: [10, 100], y: [0, 112], bosluk: [26, 16, 30, 44] });
  const TOZ_X_ISARET = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const TOZ_Y_ISARET = [0, 50, 100];

  function tozCiz() {
    const [w, h] = tuvalHazirla(tozTuval, tCtx);
    if (w < 120 || h < 80) return;
    tozEksen.boyut(w, h);

    tCtx.save();
    tCtx.font = YAZI;
    tCtx.lineWidth = 1;

    const xAdim = w < 460 ? 2 : 1;
    for (let i = 0; i < TOZ_X_ISARET.length; i += xAdim) {
      const v = TOZ_X_ISARET[i];
      const px = Math.round(tozEksen.px(v)) + 0.5;
      tCtx.strokeStyle = palet.cizgi;
      tCtx.globalAlpha = 0.4;
      tCtx.beginPath();
      tCtx.moveTo(px, tozEksen.ust);
      tCtx.lineTo(px, tozEksen.alt);
      tCtx.stroke();
      tCtx.globalAlpha = 1;
      tCtx.fillStyle = palet.soluk;
      tCtx.textAlign = i === 0 ? 'left' : i >= TOZ_X_ISARET.length - xAdim ? 'right' : 'center';
      tCtx.textBaseline = 'top';
      tCtx.fillText(`${v}°`, px, tozEksen.alt + 6);
    }
    for (let i = 0; i < TOZ_Y_ISARET.length; i++) {
      const v = TOZ_Y_ISARET[i];
      const py = Math.round(tozEksen.py(v)) + 0.5;
      tCtx.strokeStyle = palet.cizgi;
      tCtx.globalAlpha = 0.4;
      tCtx.beginPath();
      tCtx.moveTo(tozEksen.sol, py);
      tCtx.lineTo(tozEksen.sag, py);
      tCtx.stroke();
      tCtx.globalAlpha = 1;
      tCtx.fillStyle = palet.soluk;
      tCtx.textAlign = 'right';
      tCtx.textBaseline = 'middle';
      tCtx.fillText(String(v), tozEksen.sol - 6, py);
    }

    tCtx.strokeStyle = palet.soluk;
    tCtx.beginPath();
    tCtx.moveTo(tozEksen.sol, Math.round(tozEksen.alt) + 0.5);
    tCtx.lineTo(tozEksen.sag, Math.round(tozEksen.alt) + 0.5);
    tCtx.moveTo(Math.round(tozEksen.sol) + 0.5, tozEksen.ust);
    tCtx.lineTo(Math.round(tozEksen.sol) + 0.5, tozEksen.alt);
    tCtx.stroke();

    // Kırınım çizgileri
    let sonEtiketPx = -100;
    const etiketGoster = !oyunAktif || oyunAciklandi;
    for (let i = 0; i < aktifDesen.length; i++) {
      const c = aktifDesen[i];
      const px = tozEksen.px(c.ikiTheta);
      const py = tozEksen.py(c.siddet);
      const seciliMi =
        etiketGoster && c.h === seciliDuzlem[0] && c.k === seciliDuzlem[1] && c.l === seciliDuzlem[2];

      tCtx.strokeStyle = seciliMi ? palet.sicak || '#ffb86c' : palet.vurgu || '#66d9ef';
      tCtx.lineWidth = seciliMi ? 3 : 2;
      tCtx.beginPath();
      tCtx.moveTo(px, tozEksen.alt);
      tCtx.lineTo(px, py);
      tCtx.stroke();

      // Etiketler çakışmasın
      if (etiketGoster && c.siddet >= 6 && px - sonEtiketPx >= 36) {
        tCtx.fillStyle = seciliMi ? palet.sicak || '#ffb86c' : palet.metin;
        tCtx.textAlign = 'center';
        tCtx.textBaseline = 'bottom';
        tCtx.fillText(c.etiket, px, Math.max(tozEksen.ust + 14, py - 3));
        sonEtiketPx = px;
      }
    }

    // Seçili 2θ dikey imleç çizgisi
    const imlecPx = tozEksen.px(ikiTheta);
    tCtx.strokeStyle = '#7cf5b6';
    tCtx.lineWidth = 1.6;
    tCtx.setLineDash(KESIKLI);
    tCtx.beginPath();
    tCtx.moveTo(imlecPx, tozEksen.ust);
    tCtx.lineTo(imlecPx, tozEksen.alt);
    tCtx.stroke();
    tCtx.setLineDash(DUZ);

    tCtx.fillStyle = palet.metin;
    tCtx.textAlign = 'left';
    tCtx.textBaseline = 'top';
    tCtx.fillText('Toz kırınım deseni (şiddet)', tozEksen.sol + 4, 4);
    if (w >= 400) {
      tCtx.textAlign = 'right';
      tCtx.fillStyle = palet.soluk;
      tCtx.fillText('2θ (derece) · tıkla/sürükle', tozEksen.sag, 4);
    }
    tCtx.restore();
  }

  function yenileHepsi(ucBDe = true) {
    const e = etkinYapi();
    aktifDesen = tozDeseni(e.yapi, e.a, LAMBDA_CU, 10, 100);

    aCikti.textContent = `${trSayi(aSabiti, 3)} Å`;
    aciCikti.textContent = `${trSayi(ikiTheta, 1)}°`;
    aciGirdi.value = ikiTheta.toFixed(1);

    if (oyunAktif && !oyunAciklandi) {
      ozetEl.textContent = 'Gizli kristal · Piklere tıklayıp 2θ ve d değerlerini okuyarak yapıyı ve a sabitini tahmin et.';
    } else {
      const k = komsu(e.yapi);
      const dol = doluluk(e.yapi) * 100;
      const bilgi = YAPILAR.find((y) => y.id === e.yapi)!;
      ozetEl.textContent = `${bilgi.ad} · Komşu: ${k.sayi} (${trSayi(k.uzaklik, 3)} a) · Doluluk: %${trSayi(dol, 1)}`;
    }

    oyunPerde.hidden = !(oyunAktif && !oyunAciklandi);
    if (ucBDe) ucBGuncelle();
    braggCiz();
    tozCiz();
  }

  function yapiSec(yeniYapi: YapiId) {
    yapi = yeniYapi;
    const bilgi = YAPILAR.find((y) => y.id === yeniYapi)!;
    aSabiti = bilgi.varsayilanA;
    aGirdi.value = aSabiti.toFixed(3);

    // O yapıda ilk güçlü izinli çizgiyi otomatik seç
    const desen = tozDeseni(yapi, aSabiti, LAMBDA_CU, 10, 100);
    const ilk = desen[0];
    if (ilk) {
      seciliDuzlem = [ilk.h, ilk.k, ilk.l];
      const kod = `${ilk.h}${ilk.k}${ilk.l}`;
      if ([...duzlemSec.options].some((o) => o.value === kod)) {
        duzlemSec.value = kod;
      }
      ikiTheta = ilk.ikiTheta;
    }

    for (const b of yapiBtnler) b.setAttribute('aria-pressed', String(b.dataset.yapi === yeniYapi));
    yenileHepsi(true);
  }

  // ================================================================ ETKİLEŞİM
  const aDegis = () => {
    aSabiti = sinirliSayi(aGirdi.value, 2.2, 6.5, 4.0);
    yenileHepsi(false);
  };
  const aciDegis = () => {
    ikiTheta = sinirliSayi(aciGirdi.value, 10, 100, 31.7);
    aciCikti.textContent = `${trSayi(ikiTheta, 1)}°`;
    braggCiz();
    tozCiz();
  };
  const duzlemDegis = () => {
    const v = duzlemSec.value;
    const h = Number(v[0]) || 1;
    const k = Number(v[1]) || 0;
    const l = Number(v[2]) || 0;
    seciliDuzlem = [h, k, l];
    const bragg = braggIkiTheta(duzlemAraligi(aSabiti, h, k, l), LAMBDA_CU);
    if (bragg !== null && bragg >= 10 && bragg <= 100) {
      ikiTheta = bragg;
    }
    yenileHepsi(true);
  };

  // Toz deseninde tıklama/sürükleme ile 2θ seçimi
  let tozPointerId: number | null = null;
  function tozSecUygula(e: PointerEvent) {
    const rect = tozTuval.getBoundingClientRect();
    const px = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * tozTuval.clientWidth : 0;
    const hamAci = Math.max(10, Math.min(100, tozEksen.veriX(px)));
    // Bir çizgiye 1,5° içinde yakınsa ona kilitle
    let enYakin: KirinimCizgisi | null = null;
    let enFark = 1.5;
    for (const c of aktifDesen) {
      const f = Math.abs(c.ikiTheta - hamAci);
      if (f < enFark) {
        enFark = f;
        enYakin = c;
      }
    }
    if (enYakin) {
      ikiTheta = enYakin.ikiTheta;
      if (!oyunAktif || oyunAciklandi) {
        seciliDuzlem = [enYakin.h, enYakin.k, enYakin.l];
        const kod = `${enYakin.h}${enYakin.k}${enYakin.l}`;
        if ([...duzlemSec.options].some((o) => o.value === kod)) duzlemSec.value = kod;
        ucBGuncelle();
      }
    } else {
      ikiTheta = hamAci;
    }
    aciGirdi.value = ikiTheta.toFixed(1);
    aciCikti.textContent = `${trSayi(ikiTheta, 1)}°`;
    braggCiz();
    tozCiz();
  }

  const tozDown = (e: PointerEvent) => {
    tozPointerId = e.pointerId;
    tozTuval.setPointerCapture(e.pointerId);
    tozSecUygula(e);
  };
  const tozMove = (e: PointerEvent) => {
    if (e.pointerId !== tozPointerId) return;
    tozSecUygula(e);
  };
  const tozUp = (e: PointerEvent) => {
    if (e.pointerId !== tozPointerId) return;
    tozPointerId = null;
    if (tozTuval.hasPointerCapture(e.pointerId)) tozTuval.releasePointerCapture(e.pointerId);
  };

  // Bragg tuvalinde yatay/düşey sürükleme ile açıyı çevir
  let braggPointerId: number | null = null;
  function braggSurukle(e: PointerEvent) {
    const rect = braggTuval.getBoundingClientRect();
    const u = rect.width > 0 ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0.5;
    ikiTheta = 10 + u * 90;
    aciGirdi.value = ikiTheta.toFixed(1);
    aciCikti.textContent = `${trSayi(ikiTheta, 1)}°`;
    braggCiz();
    tozCiz();
  }
  const braggDown = (e: PointerEvent) => {
    braggPointerId = e.pointerId;
    braggTuval.setPointerCapture(e.pointerId);
    braggSurukle(e);
  };
  const braggMove = (e: PointerEvent) => {
    if (e.pointerId !== braggPointerId) return;
    braggSurukle(e);
  };
  const braggUp = (e: PointerEvent) => {
    if (e.pointerId !== braggPointerId) return;
    braggPointerId = null;
    if (braggTuval.hasPointerCapture(e.pointerId)) braggTuval.releasePointerCapture(e.pointerId);
  };

  // "Hangi kristal?" oyunu
  function yeniOyunBaslat() {
    hedef = OYUN_HAVUZU[oyunIndex % OYUN_HAVUZU.length];
    oyunIndex++;
    oyunAciklandi = false;
    oyunSonucEl.textContent = '';
    const desen = tozDeseni(hedef.yapi, hedef.a, LAMBDA_CU, 10, 100);
    if (desen[0]) ikiTheta = desen[0].ikiTheta;
    yenileHepsi(true);
  }

  function oyunKontrolEsitle() {
    aGirdi.value = aSabiti.toFixed(3);
    for (const b of yapiBtnler) b.setAttribute('aria-pressed', String(b.dataset.yapi === yapi));
  }

  const oyunTikla = () => {
    oyunAktif = !oyunAktif;
    oyunBtn.setAttribute('aria-pressed', String(oyunAktif));
    oyunPanel.hidden = !oyunAktif;
    for (const b of yapiBtnler) b.disabled = oyunAktif;
    aGirdi.disabled = oyunAktif;
    duzlemSec.disabled = oyunAktif;
    if (oyunAktif) {
      yeniOyunBaslat();
    } else {
      oyunAciklandi = false;
      oyunSonucEl.textContent = '';
      oyunKontrolEsitle();
      yenileHepsi(true);
    }
  };

  const kontrolTikla = () => {
    if (!oyunAktif) return;
    const secilenYapi = tahminYapi.value as YapiId;
    const girilenA = Number(tahminA.value.replace(',', '.'));
    if (!Number.isFinite(girilenA) || girilenA <= 0) {
      oyunSonucEl.textContent = 'Geçerli bir a (Å) sayısı yaz.';
      return;
    }
    const yapiDogru = secilenYapi === hedef.yapi;
    const sapmaYuzde = (Math.abs(girilenA - hedef.a) / hedef.a) * 100;
    if (yapiDogru && sapmaYuzde <= 3) {
      oyunAciklandi = true;
      yapi = hedef.yapi;
      aSabiti = hedef.a;
      oyunKontrolEsitle();
      oyunSonucEl.textContent = `Doğru! ${hedef.ad}, a = ${trSayi(hedef.a, 4)} Å (fark %${trSayi(sapmaYuzde, 1)}).`;
      yenileHepsi(true);
    } else {
      const yapiNot = yapiDogru ? 'Yapı doğru' : 'Yapı tutmadı';
      oyunSonucEl.textContent = `${yapiNot}; a tahmini %${trSayi(sapmaYuzde, 1)} uzakta. Tekrar dene ya da cevabı aç.`;
    }
  };

  const cevapTikla = () => {
    if (!oyunAktif) return;
    oyunAciklandi = true;
    yapi = hedef.yapi;
    aSabiti = hedef.a;
    oyunKontrolEsitle();
    oyunSonucEl.textContent = `Cevap: ${hedef.ad}, a = ${trSayi(hedef.a, 4)} Å.`;
    yenileHepsi(true);
  };

  tozTuval.style.touchAction = 'none';
  braggTuval.style.touchAction = 'none';
  tozTuval.addEventListener('pointerdown', tozDown);
  tozTuval.addEventListener('pointermove', tozMove);
  tozTuval.addEventListener('pointerup', tozUp);
  tozTuval.addEventListener('pointercancel', tozUp);
  braggTuval.addEventListener('pointerdown', braggDown);
  braggTuval.addEventListener('pointermove', braggMove);
  braggTuval.addEventListener('pointerup', braggUp);
  braggTuval.addEventListener('pointercancel', braggUp);

  aGirdi.addEventListener('input', aDegis);
  aciGirdi.addEventListener('input', aciDegis);
  duzlemSec.addEventListener('change', duzlemDegis);
  oyunBtn.addEventListener('click', oyunTikla);
  kontrolBtn.addEventListener('click', kontrolTikla);
  cevapBtn.addEventListener('click', cevapTikla);
  yeniSoruBtn.addEventListener('click', yeniOyunBaslat);

  const yapiDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of yapiBtnler) {
    const fn = () => yapiSec(btn.dataset.yapi as YapiId);
    btn.addEventListener('click', fn);
    yapiDinleyiciler.push([btn, fn]);
  }
  const gorunumDinleyiciler: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of gorunumBtnler) {
    const fn = () => {
      gorunum = btn.dataset.gorunum as GorunumModu;
      for (const b of gorunumBtnler) b.setAttribute('aria-pressed', String(b === btn));
      ucBGuncelle();
    };
    btn.addEventListener('click', fn);
    gorunumDinleyiciler.push([btn, fn]);
  }

  // Seçim kutusunu doldur
  duzlemSec.replaceChildren();
  for (const [h, k, l] of DUZLEMLER) {
    const opt = document.createElement('option');
    opt.value = `${h}${k}${l}`;
    opt.textContent = `(${h}${k}${l})`;
    duzlemSec.appendChild(opt);
  }

  const paletGuncelle = () => {
    palet = renkler(kok);
    braggCiz();
    tozCiz();
  };
  const yenidenCiz = () => {
    braggCiz();
    tozCiz();
  };
  window.addEventListener('resize', yenidenCiz);
  window.addEventListener('uzayli:palet', paletGuncelle);
  ayarDegisince(yenidenCiz);

  ayrilirkenYap(() => {
    ucBGrupTemizle();
    sahne3b?.yokEt();
    tozTuval.removeEventListener('pointerdown', tozDown);
    tozTuval.removeEventListener('pointermove', tozMove);
    tozTuval.removeEventListener('pointerup', tozUp);
    tozTuval.removeEventListener('pointercancel', tozUp);
    braggTuval.removeEventListener('pointerdown', braggDown);
    braggTuval.removeEventListener('pointermove', braggMove);
    braggTuval.removeEventListener('pointerup', braggUp);
    braggTuval.removeEventListener('pointercancel', braggUp);
    aGirdi.removeEventListener('input', aDegis);
    aciGirdi.removeEventListener('input', aciDegis);
    duzlemSec.removeEventListener('change', duzlemDegis);
    oyunBtn.removeEventListener('click', oyunTikla);
    kontrolBtn.removeEventListener('click', kontrolTikla);
    cevapBtn.removeEventListener('click', cevapTikla);
    yeniSoruBtn.removeEventListener('click', yeniOyunBaslat);
    for (const [b, fn] of yapiDinleyiciler) b.removeEventListener('click', fn);
    for (const [b, fn] of gorunumDinleyiciler) b.removeEventListener('click', fn);
    window.removeEventListener('resize', yenidenCiz);
    window.removeEventListener('uzayli:palet', paletGuncelle);
    window.removeEventListener('uzayli:ayar', yenidenCiz);
  });

  yapiSec('nacl');
}
