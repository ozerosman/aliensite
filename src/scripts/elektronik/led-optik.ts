// LED'in içindeki ışık yolu: kesit düzleminde (x–z) ışın izleme. Saf hesap; DOM ve Three yok.
//
// Model (led-geo.ts ile aynı ölçüler):
//   - Işık p-n birleşiminde doğar ve epoksiye (n ≈ 1,5) her yöne, Lambert yasasına göre (∝ cos α) yayılır.
//     Alt yarıküreye giden ışık çanağın tabanından yansıyıp yukarı döndüğü için yalnız üst yarıküre izlenir.
//   - Çanak (gümüş kaplı metal): ayna gibi yansıtır, her yansımada ışığın %8'i kaybolur.
//   - Epoksi–hava yüzeyi: Snell yasasıyla kırılır; kritik açının ötesinde tam iç yansıma olur.
//     Geçen ışığın payı (1 − R) Fresnel yansıma oranıyla azaltılır (iç yüzeyde Fresnel yansımasının kendisi izlenmez).
//   - Gövdenin altına (kenar halkasına) inen ışık soğurulur.
//
// Kesitteki bir ışın, kaynak eksen üstünde olduğu için eksen çevresinde döndürülünce bir koni çizer; bu yüzden yayılan
// akı cos α · |sin α| ile ağırlıklanır ve çıkış şiddeti, çıkış açısındaki halka alanına (sin θ) bölünerek bulunur.
// Sınırlar: tek nokta kaynak, boyutsuz çip; ışının polarizasyonu ve epoksinin dağıtıcı (diffüz) katkısı yok.
import { LED, eklemZ, tepeZ, type UcBicimi } from './led-geo.ts';

export interface Nokta {
  x: number;
  z: number;
}

export interface IsinSonuc {
  /** Işının çizgisi: başlangıç, her yansıma ve kırılma noktası (çıkışta biter). */
  yol: Nokta[];
  /** Gövdeden çıkışta: z ekseniyle açı (radyan, işaretli) ve kalan ağırlık (1 = kayıpsız). null: soğuruldu. */
  cikis: { aci: number; w: number; nokta: Nokta; yon: Nokta } | null;
}

interface Kesisim {
  t: number;
  tur: 'canak' | 'yan' | 'tepe' | 'taban';
  /** Dışa bakan birim normal. */
  nx: number;
  nz: number;
  x: number;
  z: number;
}

const EPS = 1e-7;

/** Işın (p + t d) ile doğru parçası (a → b) kesişimi. Dönen t > EPS ise vardır. */
function dogruKes(px: number, pz: number, dx: number, dz: number, ax: number, az: number, bx: number, bz: number): number {
  const ex = bx - ax;
  const ez = bz - az;
  const payda = dx * ez - dz * ex;
  if (Math.abs(payda) < 1e-12) return Infinity;
  const t = ((ax - px) * ez - (az - pz) * ex) / payda;
  const s = ((ax - px) * dz - (az - pz) * dx) / payda;
  return t > EPS && s >= -1e-9 && s <= 1 + 1e-9 ? t : Infinity;
}

/** Kubbeyle (merkez (0, zSilindir), yarıçap R) kesişimi; yalnız üst yarı (z ≥ zSilindir) sayılır. */
function kubbeKes(px: number, pz: number, dx: number, dz: number): number {
  const cx = 0;
  const cz = LED.zSilindir;
  const ox = px - cx;
  const oz = pz - cz;
  const b = ox * dx + oz * dz;
  const c = ox * ox + oz * oz - LED.R * LED.R;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const r = Math.sqrt(disc);
  for (const t of [-b - r, -b + r]) {
    if (t > EPS && pz + t * dz >= LED.zSilindir - 1e-9) return t;
  }
  return Infinity;
}

function enYakin(uc: UcBicimi, px: number, pz: number, dx: number, dz: number): Kesisim | null {
  const { canak, R, halka } = LED;
  let en: Kesisim | null = null;
  const dene = (t: number, tur: Kesisim['tur'], nx: number, nz: number) => {
    if (t < (en?.t ?? Infinity)) en = { t, tur, nx, nz, x: px + t * dx, z: pz + t * dz };
  };
  // Çanak duvarları (normal: çanağın içine, yani eksene ve yukarı bakar) ve taban
  for (const s of [1, -1]) {
    const t = dogruKes(px, pz, dx, dz, s * canak.rTaban, canak.zTaban, s * canak.rUst, canak.zUst);
    // Doğru parçasının (s·Δr, Δz) yönüne dik birim normal: (−s·Δz, Δr). Yansıma formülü normalin işaretinden bağımsız.
    const nx = -s * (canak.zUst - canak.zTaban);
    const nz = canak.rUst - canak.rTaban;
    const u = Math.hypot(nx, nz);
    dene(t, 'canak', nx / u, nz / u);
  }
  dene(dogruKes(px, pz, dx, dz, -canak.rTaban, canak.zTaban, canak.rTaban, canak.zTaban), 'canak', 0, 1);

  const zYan = uc === 'yuvarlak' ? LED.zSilindir : LED.zDuz;
  // Yan duvarlar
  dene(dogruKes(px, pz, dx, dz, R, halka.kalinlik, R, zYan), 'yan', 1, 0);
  dene(dogruKes(px, pz, dx, dz, -R, halka.kalinlik, -R, zYan), 'yan', -1, 0);
  // Tepe
  if (uc === 'yuvarlak') {
    const t = kubbeKes(px, pz, dx, dz);
    if (t < Infinity) {
      const x = px + t * dx;
      const z = pz + t * dz;
      dene(t, 'tepe', x / R, (z - LED.zSilindir) / R);
    }
  } else {
    dene(dogruKes(px, pz, dx, dz, -R, LED.zDuz, R, LED.zDuz), 'tepe', 0, 1);
  }
  // Taban (kenar halkası): ışık burada soğurulur
  dene(dogruKes(px, pz, dx, dz, -R, halka.kalinlik, R, halka.kalinlik), 'taban', 0, -1);
  return en;
}

/** Fresnel yansıma oranı (polarize olmamış ışık). n1 → n2, cosi gelme açısının kosinüsü. */
export function fresnel(n1: number, n2: number, cosi: number): number {
  const sini2 = 1 - cosi * cosi;
  const sint2 = ((n1 / n2) ** 2) * sini2;
  if (sint2 >= 1) return 1;
  const cost = Math.sqrt(1 - sint2);
  const rs = ((n1 * cosi - n2 * cost) / (n1 * cosi + n2 * cost)) ** 2;
  const rp = ((n1 * cost - n2 * cosi) / (n1 * cost + n2 * cosi)) ** 2;
  return (rs + rp) / 2;
}

/**
 * Bir ışını izler. alfa: z ekseninden yayılma açısı (radyan, işaretli; 0 = dik yukarı).
 * cikisUzunluk: çıkıştan sonra çizilecek ışının boyu (yalnız yol çizimi için).
 */
export function isinIzle(uc: UcBicimi, alfa: number, cikisUzunluk = 0): IsinSonuc {
  let px = 0;
  let pz = eklemZ;
  let dx = Math.sin(alfa);
  let dz = Math.cos(alfa);
  let w = 1;
  const yol: Nokta[] = [{ x: px, z: pz }];
  for (let k = 0; k < 12; k++) {
    const h = enYakin(uc, px, pz, dx, dz);
    if (!h) return { yol, cikis: null };
    px = h.x;
    pz = h.z;
    yol.push({ x: px, z: pz });
    if (h.tur === 'taban') return { yol, cikis: null };
    const dn = dx * h.nx + dz * h.nz;
    if (h.tur === 'canak') {
      // Ayna: d' = d − 2 (d·N) N
      dx -= 2 * dn * h.nx;
      dz -= 2 * dn * h.nz;
      w *= LED.canak.yansitma;
      // Çanak yüzeyinden hemen ayrılmak için küçük bir ilerleme
      px += dx * 1e-6;
      pz += dz * 1e-6;
      continue;
    }
    // Epoksi → hava
    const cosi = dn;
    if (cosi <= 0) return { yol, cikis: null }; // dışarıdan gelen ışın olmaz; güvenlik
    const sinT = LED.n * Math.sqrt(Math.max(0, 1 - cosi * cosi));
    if (sinT >= 1) {
      dx -= 2 * dn * h.nx;
      dz -= 2 * dn * h.nz;
      px += dx * 1e-6;
      pz += dz * 1e-6;
      continue; // tam iç yansıma
    }
    const cosT = Math.sqrt(1 - sinT * sinT);
    const k2 = cosT - LED.n * cosi;
    dx = LED.n * dx + k2 * h.nx;
    dz = LED.n * dz + k2 * h.nz;
    w *= 1 - fresnel(LED.n, 1, cosi);
    const aci = Math.atan2(dx, dz);
    if (cikisUzunluk > 0) yol.push({ x: px + dx * cikisUzunluk, z: pz + dz * cikisUzunluk });
    return { yol, cikis: { aci, w, nokta: { x: px, z: pz }, yon: { x: dx, z: dz } } };
  }
  return { yol, cikis: null };
}

export interface Demet {
  /** Çıkış açısı kutuları: her biri `kutu` derece genişliğinde, merkezleri 0 < θ < 90. */
  aci: number[];
  /** Kutudaki göreli ışık şiddeti (en büyüğü 1). Birim katı açı başına. */
  siddet: number[];
  /** Yarı şiddet açısı θ½ (derece, eksenden); görüş açısı 2θ½. */
  yariAci: number;
  /** Gövdeden çıkabilen ışığın payı (kayıplar: çanak yansıması, Fresnel, soğurma). */
  verim: number;
  /** Gövdenin yan duvarından (|θ| > 60°) sızan payı. */
  yanaSizan: number;
}

/** Işın demetinin çıkış şiddeti dağılımı. N: izlenen ışın sayısı (eşit aralıklı, deterministik). */
export function demetHesapla(uc: UcBicimi, N = 4000, kutu = 2): Demet {
  const kutuSayisi = Math.floor(90 / kutu);
  const toplam = new Array<number>(kutuSayisi).fill(0);
  let yayilan = 0;
  let cikan = 0;
  let yana = 0;
  for (let i = 0; i < N; i++) {
    const alfa = (-0.5 * Math.PI) + ((i + 0.5) / N) * Math.PI; // −90° … +90°
    // Kaynak eksende: z ekseni etrafında dönünce halka akısı ∝ cos α |sin α| dα
    const a = Math.cos(alfa) * Math.abs(Math.sin(alfa));
    yayilan += a;
    const s = isinIzle(uc, alfa);
    if (!s.cikis) continue;
    cikan += a * s.cikis.w;
    const teta = Math.abs(s.cikis.aci) * (180 / Math.PI);
    if (teta > 60) yana += a * s.cikis.w;
    const k = Math.min(kutuSayisi - 1, Math.floor(teta / kutu));
    if (teta < 90) toplam[k] += a * s.cikis.w;
  }
  const aci = toplam.map((_, k) => (k + 0.5) * kutu);
  // Halka alanına böl (2π sin θ dθ); eksene yakın kutularda sin θ küçük, o yüzden kutunun ortasını kullanıyoruz.
  const ham = toplam.map((v, k) => v / Math.sin((aci[k] * Math.PI) / 180));
  // Üç kutuluk yumuşatma (dizinin uçlarında tek taraflı)
  const duz = ham.map((_, k) => {
    const a = Math.max(0, k - 1);
    const b = Math.min(ham.length - 1, k + 1);
    let s = 0;
    for (let j = a; j <= b; j++) s += ham[j];
    return s / (b - a + 1);
  });
  const enb = Math.max(...duz, 1e-30);
  const siddet = duz.map((v) => v / enb);
  // Yarı şiddet açısı: tepenin ötesinde ilk kez 0,5'in altına inen yer (doğrusal ara değerle)
  const tepe = siddet.indexOf(1);
  let yariAci = 90;
  for (let k = tepe; k < siddet.length - 1; k++) {
    if (siddet[k] >= 0.5 && siddet[k + 1] < 0.5) {
      const u = (siddet[k] - 0.5) / (siddet[k] - siddet[k + 1]);
      yariAci = aci[k] + u * (aci[k + 1] - aci[k]);
      break;
    }
  }
  return { aci, siddet, yariAci, verim: yayilan > 0 ? cikan / yayilan : 0, yanaSizan: cikan > 0 ? yana / cikan : 0 };
}

/** Çizim için: eksen çevresinde dağılmış `adet` ışın (−maks … +maks derece), çıkış sonrası `uzunluk` mm uzatılmış. */
export function cizimIsinlari(uc: UcBicimi, adet = 21, maksDerece = 80, uzunluk = 14): IsinSonuc[] {
  const sonuc: IsinSonuc[] = [];
  for (let i = 0; i < adet; i++) {
    const t = adet === 1 ? 0.5 : i / (adet - 1);
    const alfa = ((-maksDerece + 2 * maksDerece * t) * Math.PI) / 180;
    if (Math.abs(alfa) < 1e-6) continue; // tam eksendeki ışının çanakla işi yok, ayrıca çizilir
    sonuc.push(isinIzle(uc, alfa, uzunluk));
  }
  return sonuc;
}

export { tepeZ };
