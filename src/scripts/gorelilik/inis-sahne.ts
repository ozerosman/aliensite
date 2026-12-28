// KARA DELİĞE İNİŞ sahnesi: WebGL2 kara delik ışın izleme, yandan kesit, saatler ve uyarlanır çözünürlük.
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { karaCisimTablosu } from '../kara-delik-renk.js';
import {
  DISK_DIS,
  DISK_IC,
  FOTON_R,
  GUNES_RG_KM,
  GUNES_TG_SN,
  M87_GUNES_KUTLESI,
  UFUK_R,
  dususOzSuresi,
  dususUzakSure,
  isinIzle,
  type Gozlemci,
  type GozlemciKipi,
  type IsinSonucu,
  type Vek3,
} from './inis';
import { KOSE, PIKSEL } from './inis.glsl';

const D = Math.PI / 180;
const YARIM_FOV = 34 * D;
const MERKEZ_DUR_R = 0.22; // Merkeze çok yaklaşınca hesap durur

// uzayBuk ile aynı gökyüzü galaksileri [x°, y°, boy°, b/a, konum açısı, renk, sarmal]
const GAL = [
  [7, 3.5, 0.62, 0.8, 0.4, 0, 0],
  [-12, -6, 1.25, 0.62, 0.9, 1, 1],
  [19, -8, 0.95, 0.3, -0.5, 0.8, 0.8],
  [-21, 9, 0.7, 0.9, 0, 0, 0],
  [0.5, 12.5, 0.8, 0.45, 1.9, 1, 1.1],
  [27, 10, 0.75, 0.75, 0.3, 0.9, 1],
  [-31, -11, 0.85, 0.4, 2.2, 0.7, 0.9],
  [9, -15, 0.5, 0.85, 0, 0.1, 0],
  [-5, 5, 0.36, 0.5, 0.7, 0.9, 1],
  [15, 15, 0.4, 0.6, 2.6, 0, 0],
  [-16, 17, 0.45, 0.35, 0.2, 0.8, 0.9],
  [34, -3, 0.6, 0.8, 1, 0, 0],
  [-27, 1.5, 0.42, 0.25, 1.3, 0.6, 0],
  [2, -6.5, 0.3, 0.7, 0.1, 0.5, 1],
];

const gokYon = (x: number, y: number): Vek3 => [
  Math.sin(x * D) * Math.cos(y * D),
  Math.sin(y * D),
  -Math.cos(x * D) * Math.cos(y * D),
];
const GY = GAL.map((g) => gokYon(g[0], g[1]));

const sayiTr = (x: number, n = 2) => x.toFixed(n).replace('.', ',').replace('-', '−');

function sureYaz(saniye: number): string {
  if (!Number.isFinite(saniye)) return 'bana hiç ulaşmayacak';
  const a = Math.abs(saniye);
  if (a < 1e-3) return `${sayiTr(saniye * 1e6, 1)} µs`;
  if (a < 1) return `${sayiTr(saniye * 1e3, 2)} ms`;
  if (a < 120) return `${sayiTr(saniye, 2)} s`;
  if (a < 7200) return `${sayiTr(saniye / 60, 1)} dk`;
  if (a < 172800) return `${sayiTr(saniye / 3600, 1)} saat`;
  return `${sayiTr(saniye / 86400, 2)} gün`;
}

function uzaklikYaz(km: number): string {
  if (km < 1e5) return `${sayiTr(km, 1)} km`;
  if (km < 1e8) return `${sayiTr(km / 1e6, 2)} milyon km`;
  return `${sayiTr(km / 1e9, 2)} milyar km`;
}

/**
 * Yerel tetrad (e_r, e_θ, e_φ) içinde kamera yön matrisi (sütun sütun: sağ, yukarı, geri).
 * yaw = 0, pitch = 0 → doğrudan kara deliğe (-e_r) bakar, üst yön kuzeye (-e_θ), sağ yön +e_φ.
 */
function bakisMatrisi(yaw: number, pitch: number, hedef: Float32Array): Float32Array {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  // İleri yön (d_r, d_θ, d_φ): yaw=0, pitch=0 → (-1, 0, 0)
  const fx = -cp * cy;
  const fy = -sp;
  const fz = cp * sy;
  // Sağ yön (pitch'ten bağımsız yatay sağ): yaw=0 → (0, 0, 1)
  const rx = sy;
  const ry = 0;
  const rz = cy;
  // Yukarı yön = sağ × ileri (sağ-elli: (0,0,1) × (-1,0,0) = (0,-1,0) = -e_θ, yani +z kuzey)
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;
  // Sütun 0: sağ, Sütun 1: yukarı, Sütun 2: geri (-ileri)
  hedef[0] = rx; hedef[1] = ry; hedef[2] = rz;
  hedef[3] = ux; hedef[4] = uy; hedef[5] = uz;
  hedef[6] = -fx; hedef[7] = -fy; hedef[8] = -fz;
  return hedef;
}

export function kur(kok: HTMLElement): boolean {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const tuval = $<HTMLCanvasElement>('[data-tuval]');
  const gl = tuval.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return false;

  const derle = (t: number, s: string) => {
    const o = gl.createShader(t)!;
    gl.shaderSource(o, s);
    gl.compileShader(o);
    return o;
  };
  const prog = gl.createProgram()!;
  const vs = derle(gl.VERTEX_SHADER, KOSE);
  const fs = derle(gl.FRAGMENT_SHADER, PIKSEL);
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('Kara deliğe iniş shader:', gl.getShaderInfoLog(fs), gl.getProgramInfoLog(prog));
    return false;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const locA = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(locA);
  gl.vertexAttribPointer(locA, 2, gl.FLOAT, false, 0, 0);

  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = {
    res: U('uRes'),
    tan: U('uTan'),
    t: U('uT'),
    kip: U('uKip'),
    r: U('uR'),
    teta: U('uTeta'),
    phi: U('uPhi'),
    bak: U('uBak'),
    bukulme: U('uBukulme'),
    doppler: U('uDoppler'),
    cekim: U('uCekim'),
    g: U('uG'),
    h: U('uH'),
    kara: U('uKara'),
  };

  gl.uniform4fv(u.g, new Float32Array(GAL.flatMap((g, i) => [...GY[i], g[2] * D])));
  gl.uniform4fv(u.h, new Float32Array(GAL.flatMap((g) => g.slice(3))));

  // Kara cisim renk tablosu dokusu (256×1 RGBA)
  const karaDoku = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, karaDoku);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, karaCisimTablosu(256));
  gl.uniform1i(u.kara, 0);

  const yan = $<HTMLCanvasElement>('[data-yan]');
  const x2 = yan.getContext('2d')!;
  const yanY = $('[data-yan-yaz]');
  const cumle = $('[data-cumle]');
  const saatBen = $('[data-saat-ben]');
  const saatUzak = $('[data-saat-uzak]');
  const rYaz = $('[data-r-yaz]');

  // Durum
  const durum = {
    kip: 'dur' as GozlemciKipi,
    r: 18,
    rBaslangic: 18,
    teta: 78 * D, // Diskin biraz üstünden bakış: önü ve arkası net görünür
    phi: 0,
    yaw: 0,
    pitch: 0,
    bukulme: true,
    doppler: true,
    cekimKaymasi: true,
    kutleMod: 'gunes' as 'gunes' | 'm87',
    ozSure: 0,
    uzakSure: 0,
    merkezdeDurdu: false,
    t: 0,
    seciliYon: [-0.93, 0.25, 0.27] as Vek3,
    seciliIsin: null as IsinSonucu | null,
    ciz: true,
    saatKirli: true,
  };

  const bakMat = new Float32Array(9);
  let W = 1;
  let H = 1;
  let olcek = 1;
  let sureTop = 0;
  let kareSay = 0;
  let sonYanAnahtar = '';
  let tekKareId = 0;

  const gozlemciNesnesi = (): Gozlemci => ({
    kip: durum.kip,
    r: durum.r,
    teta: durum.teta,
    phi: durum.phi,
  });

  function saatVeYaziGuncelle() {
    const carpanM = durum.kutleMod === 'm87' ? M87_GUNES_KUTLESI : 1;
    const km = durum.r * GUNES_RG_KM * carpanM;
    const tg = GUNES_TG_SN * carpanM;
    rYaz.textContent = `r = ${sayiTr(durum.r, 2)} M (${uzaklikYaz(km)})`;
    saatBen.textContent = sureYaz(durum.ozSure * tg);

    if (durum.kip === 'dus' && durum.r <= UFUK_R) {
      saatUzak.textContent = 'bana hiç ulaşmayacak';
    } else {
      saatUzak.textContent = sureYaz(durum.uzakSure * tg);
    }

    let mesaj = '';
    if (durum.merkezdeDurdu) {
      mesaj = 'Merkeze çok yaklaştın (r ≈ 0,22 M): bu model burada biter.';
    } else if (durum.kip === 'dus') {
      mesaj =
        durum.r <= UFUK_R
          ? 'Düşüyorsun; ufuk çizgisi diye bir duvar yok. Yalnız uzaktaki saat senden bir daha haber alamayacak.'
          : 'Serbest düşüş: Painlevé–Gullstrand çerçevesi. Ufku geçerken görüntüde sıçrama olmaz.';
    } else if (durum.kip === 'yorunge') {
      mesaj = 'Dairesel yörüngedesin: hızın nedeniyle sapma ve Doppler kayması dörtlüden kendiliğinden çıkıyor.';
    } else {
      mesaj = 'Duran gözlemci. Diskin sana doğru dönen yanı parlak ve mavi, uzaklaşan yanı sönük; arkası üstten ve alttan bükülüp görünüyor.';
    }
    if (cumle.textContent !== mesaj) cumle.textContent = mesaj;
    durum.saatKirli = false;
  }

  function yandanCiz() {
    const anahtar = `${durum.r.toFixed(2)}|${durum.teta.toFixed(2)}|${durum.kip}|${durum.bukulme}|${durum.seciliIsin?.phi.toFixed(3) ?? ''}|${yan.clientWidth}|${yan.clientHeight}`;
    if (anahtar === sonYanAnahtar) return;
    sonYanAnahtar = anahtar;

    const w = yan.clientWidth;
    const h = yan.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (yan.width !== Math.round(w * dpr) || yan.height !== Math.round(h * dpr)) {
      yan.width = Math.round(w * dpr);
      yan.height = Math.round(h * dpr);
    }
    x2.setTransform(dpr, 0, 0, dpr, 0, 0);
    x2.clearRect(0, 0, w, h);

    const gRho = durum.r * Math.sin(durum.teta);
    const gZ = durum.r * Math.cos(durum.teta);
    const kapsamR = Math.max(DISK_DIS + 3, durum.r * 1.15);
    const olc = Math.min((w - 24) / (2 * kapsamR), (h - 30) / (2 * Math.max(14, Math.abs(gZ) * 1.4 + 10)));
    const cx = w * 0.5;
    const cy = h * 0.56;
    const X = (rho: number) => cx + rho * olc;
    const Y = (z: number) => cy - z * olc;

    // İnce disk (6 ≤ r ≤ 20, z = 0)
    x2.strokeStyle = 'rgba(255, 196, 118, 0.85)';
    x2.lineWidth = 3;
    x2.beginPath();
    x2.moveTo(X(-DISK_DIS), Y(0));
    x2.lineTo(X(-DISK_IC), Y(0));
    x2.moveTo(X(DISK_IC), Y(0));
    x2.lineTo(X(DISK_DIS), Y(0));
    x2.stroke();

    // Foton küresi r = 3 ve ufuk r = 2
    x2.setLineDash([3, 3]);
    x2.strokeStyle = 'rgba(240, 189, 106, 0.55)';
    x2.lineWidth = 1;
    x2.beginPath();
    x2.arc(cx, cy, FOTON_R * olc, 0, Math.PI * 2);
    x2.stroke();
    x2.setLineDash([]);

    x2.fillStyle = '#000';
    x2.strokeStyle = '#f0bd6a';
    x2.lineWidth = 1.4;
    x2.beginPath();
    x2.arc(cx, cy, Math.max(3, UFUK_R * olc), 0, Math.PI * 2);
    x2.fill();
    x2.stroke();

    // Seçili ışının yolu
    if (durum.seciliIsin?.noktalar && durum.seciliIsin.noktalar.length > 1) {
      const cp = Math.cos(durum.phi);
      const sp = Math.sin(durum.phi);
      x2.strokeStyle = '#ffd27a';
      x2.lineWidth = 1.9;
      x2.beginPath();
      durum.seciliIsin.noktalar.forEach(([px, py, pz], idx) => {
        const rho = px * cp + py * sp;
        if (idx === 0) x2.moveTo(X(rho), Y(pz));
        else x2.lineTo(X(rho), Y(pz));
      });
      x2.stroke();
    }

    // Gözlemci noktası
    x2.fillStyle = '#8fd0ff';
    x2.beginPath();
    x2.arc(X(gRho), Y(gZ), 4, 0, Math.PI * 2);
    x2.fill();

    // Etiketler (en az 14 px, üst üste binmeden)
    x2.font = '14px "Inter Variable", system-ui, sans-serif';
    x2.fillStyle = 'rgba(232, 238, 250, 0.85)';
    x2.textAlign = 'left';
    x2.fillText('ufuk (2M)', 8, 17);
    x2.textAlign = 'right';
    x2.fillText('disk 6–20M', w - 8, 17);
  }

  function boyutla() {
    W = tuval.clientWidth || 1;
    H = tuval.clientHeight || 1;
    const dpr = Math.min(devicePixelRatio || 1, 1.75) * olcek;
    tuval.width = Math.max(1, Math.round(W * dpr));
    tuval.height = Math.max(1, Math.round(H * dpr));
    durum.ciz = true;
    sonYanAnahtar = '';
  }

  const ro = new ResizeObserver(() => {
    boyutla();
    iste();
  });
  ro.observe(tuval);

  function kare(dt: number) {
    const hareketli = animAcik() && (durum.kip === 'yorunge' || (durum.kip === 'dus' && !durum.merkezdeDurdu));
    const diskDoner = animAcik() && !durum.merkezdeDurdu;

    if (dt > 0 && dt < 0.2) {
      if (diskDoner) durum.t += dt;

      if (hareketli) {
        const dTau = dt * 2.0;
        if (durum.kip === 'yorunge') {
          durum.ozSure += dTau;
          const dCoordT = dTau / Math.sqrt(Math.max(1e-6, 1 - 3 / durum.r));
          durum.uzakSure += dCoordT;
          durum.phi += Math.pow(durum.r, -1.5) * dCoordT;
          durum.ciz = true;
          durum.saatKirli = true;
        } else if (durum.kip === 'dus') {
          durum.ozSure += dTau;
          const yeniR = Math.pow(
            Math.max(0, Math.pow(durum.rBaslangic, 1.5) - (3 / Math.SQRT2) * durum.ozSure),
            2 / 3,
          );
          if (yeniR <= MERKEZ_DUR_R) {
            durum.r = MERKEZ_DUR_R;
            durum.merkezdeDurdu = true;
          } else {
            durum.r = yeniR;
            durum.uzakSure = dususUzakSure(durum.rBaslangic, durum.r);
          }
          durum.ciz = true;
          durum.saatKirli = true;
        }
      } else if (durum.kip === 'dur' && animAcik()) {
        const dTau = dt * 2.0;
        durum.ozSure += dTau;
        durum.uzakSure += dTau / Math.sqrt(Math.max(1e-6, 1 - 2 / durum.r));
        durum.saatKirli = true;
      }

      // 60 kare/s için çözünürlük uyarlaması; hareket yokken tam çözünürlük
      if (diskDoner) {
        sureTop += dt;
        if (++kareSay === 30) {
          const ort = sureTop / 30;
          if (ort > 0.02 && olcek > 0.45) {
            olcek = Math.max(0.45, olcek * 0.82);
            boyutla();
          } else if (ort < 0.013 && olcek < 1) {
            olcek = Math.min(1, olcek * 1.12);
            boyutla();
          }
          sureTop = 0;
          kareSay = 0;
        }
      } else if (olcek < 1) {
        olcek = 1;
        boyutla();
      }
    }

    if (durum.ciz || diskDoner) {
      gl!.viewport(0, 0, tuval.width, tuval.height);
      gl!.uniform2f(u.res, tuval.width, tuval.height);
      gl!.uniform1f(u.tan, Math.tan(YARIM_FOV));
      gl!.uniform1f(u.t, durum.t % 10000);
      gl!.uniform1i(u.kip, durum.kip === 'dur' ? 0 : durum.kip === 'yorunge' ? 1 : 2);
      gl!.uniform1f(u.r, durum.r);
      gl!.uniform1f(u.teta, durum.teta);
      gl!.uniform1f(u.phi, durum.phi);
      gl!.uniformMatrix3fv(u.bak, false, bakisMatrisi(durum.yaw, durum.pitch, bakMat));
      gl!.uniform1f(u.bukulme, durum.bukulme ? 1 : 0);
      gl!.uniform1f(u.doppler, durum.doppler ? 1 : 0);
      gl!.uniform1f(u.cekim, durum.cekimKaymasi ? 1 : 0);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
      durum.ciz = false;
    }

    if (durum.saatKirli) saatVeYaziGuncelle();
    yandanCiz();
  }

  const uzaklikKay = $<HTMLInputElement>('[data-uzaklik]');
  const defter = $('[data-defter]');

  let dongu: ReturnType<typeof donguKur> | null = null;
  function iste() {
    durum.ciz = true;
    if (!dongu?.oynuyor && !tekKareId) {
      tekKareId = requestAnimationFrame(() => {
        tekKareId = 0;
        kare(0);
      });
    }
  }

  /** Ekran (CSS piksel) → yerel tetrad bakış yönü (d_r, d_θ, d_φ). */
  function pikselYonu(cx: number, cy: number): Vek3 {
    const b = tuval.getBoundingClientRect();
    const bw = b.width || 1;
    const bh = b.height || 1;
    const x = cx - b.left;
    const y = cy - b.top;
    const tan = Math.tan(YARIM_FOV);
    const qx = ((x * 2 - bw) / bh) * tan;
    const qy = (1 - (y * 2) / bh) * tan;
    const qz = -1;
    const m = bakisMatrisi(durum.yaw, durum.pitch, bakMat);
    const vx = m[0] * qx + m[3] * qy + m[6] * qz;
    const vy = m[1] * qx + m[4] * qy + m[7] * qz;
    const vz = m[2] * qx + m[5] * qy + m[8] * qz;
    const n = Math.hypot(vx, vy, vz) || 1;
    return [vx / n, vy / n, vz / n];
  }

  function isinSec(dYerel: Vek3) {
    durum.seciliYon = dYerel;
    const sonuc = isinIzle(gozlemciNesnesi(), dYerel, {
      bukulme: durum.bukulme,
      doppler: durum.doppler,
      cekimKaymasi: durum.cekimKaymasi,
      noktali: true,
    });
    durum.seciliIsin = sonuc;
    sonYanAnahtar = '';
    if (sonuc.son === 'disk') {
      const kayma = sonuc.g > 1.03 ? 'maviye' : sonuc.g < 0.97 ? 'kırmızıya' : 'neredeyse nötr';
      yanY.textContent = `Işın diskin r = ${sayiTr(sonuc.diskR, 1)} M noktasından geliyor (g = ${sayiTr(sonuc.g, 2)}, ${kayma}; Δφ = ${sayiTr(sonuc.phi / D, 0)}°).`;
    } else if (sonuc.son === 'gok') {
      yanY.textContent = `Işın arka gökyüzünden geldi (toplam açı Δφ = ${sayiTr(sonuc.phi / D, 0)}°, g = ${sayiTr(sonuc.g, 2)}).`;
    } else {
      yanY.textContent = 'Bu yönden dışarıdan ışık gelmiyor: ışın geriye izlenince ufka düşüyor.';
    }
    yandanCiz();
  }

  function yaricapAyarla(yeniR: number) {
    if (!Number.isFinite(yeniR)) return;
    const enKucuk = durum.kip === 'yorunge' ? 3.4 : durum.kip === 'dur' ? 2.2 : MERKEZ_DUR_R;
    durum.r = Math.max(enKucuk, Math.min(32, yeniR));
    uzaklikKay.value = String(durum.r);
    durum.merkezdeDurdu = durum.kip === 'dus' && durum.r <= MERKEZ_DUR_R;
    if (durum.kip === 'dus') {
      if (durum.r > durum.rBaslangic) {
        durum.rBaslangic = durum.r;
        durum.ozSure = 0;
        durum.uzakSure = 0;
      } else {
        durum.ozSure = dususOzSuresi(durum.rBaslangic, durum.r);
        durum.uzakSure = dususUzakSure(durum.rBaslangic, durum.r);
      }
    }
    durum.saatKirli = true;
    sonYanAnahtar = '';
    saatVeYaziGuncelle();
    iste();
  }

  function kipAyarla(yeni: GozlemciKipi) {
    durum.kip = yeni;
    durum.merkezdeDurdu = false;
    durum.ozSure = 0;
    durum.uzakSure = 0;
    if (yeni === 'dur') {
      if (durum.r < 2.2) durum.r = 6;
      uzaklikKay.min = '2.2';
    } else if (yeni === 'yorunge') {
      if (durum.r < 3.4) durum.r = 6;
      uzaklikKay.min = '3.4';
    } else {
      if (durum.r < 2.4) durum.r = 12;
      durum.rBaslangic = durum.r;
      uzaklikKay.min = '0.3';
    }
    uzaklikKay.value = String(durum.r);
    kok.querySelectorAll<HTMLButtonElement>('[data-kip]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.kip === yeni));
    });
    durum.saatKirli = true;
    sonYanAnahtar = '';
    saatVeYaziGuncelle();
    iste();
  }

  function bastan() {
    durum.r = 18;
    durum.rBaslangic = 18;
    durum.teta = 78 * D;
    durum.phi = 0;
    durum.yaw = 0;
    durum.pitch = 0;
    durum.bukulme = true;
    durum.doppler = true;
    durum.cekimKaymasi = true;
    kok.querySelectorAll<HTMLButtonElement>('[data-neden]').forEach((b) => b.setAttribute('aria-pressed', 'true'));
    kipAyarla('dur');
    isinSec([-0.93, 0.25, 0.27]);
  }

  // Fare / dokunmatik: sürükleyince başı çevir, tıklayınca o pikselin ışınını çiz
  let surukle = false;
  let basX = 0;
  let basY = 0;
  let sonX = 0;
  let sonY = 0;
  let suruklendi = false;

  tuval.addEventListener('pointerdown', (e) => {
    surukle = true;
    suruklendi = false;
    basX = sonX = e.clientX;
    basY = sonY = e.clientY;
    tuval.setPointerCapture(e.pointerId);
    tuval.focus({ preventScroll: true });
  });

  tuval.addEventListener('pointermove', (e) => {
    if (!surukle) return;
    const dx = e.clientX - sonX;
    const dy = e.clientY - sonY;
    sonX = e.clientX;
    sonY = e.clientY;
    if (Math.hypot(e.clientX - basX, e.clientY - basY) > 4) suruklendi = true;
    const b = tuval.getBoundingClientRect();
    const duyar = (2 * YARIM_FOV) / Math.max(1, b.height);
    durum.yaw = ((durum.yaw - dx * duyar + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    durum.pitch = Math.max(-1.35, Math.min(1.35, durum.pitch + dy * duyar));
    iste();
  });

  const birak = (e: PointerEvent) => {
    if (!surukle) return;
    surukle = false;
    if (!suruklendi) {
      isinSec(pikselYonu(e.clientX, e.clientY));
    }
  };
  tuval.addEventListener('pointerup', birak);
  tuval.addEventListener('pointercancel', () => {
    surukle = false;
  });

  uzaklikKay.addEventListener('input', () => yaricapAyarla(Number(uzaklikKay.value)));

  kok.querySelectorAll<HTMLButtonElement>('[data-kip]').forEach((b) => {
    b.addEventListener('click', () => kipAyarla(b.dataset.kip as GozlemciKipi));
  });

  kok.querySelectorAll<HTMLButtonElement>('[data-neden]').forEach((b) => {
    b.addEventListener('click', () => {
      const ad = b.dataset.neden;
      if (ad === 'bukulme') durum.bukulme = !durum.bukulme;
      else if (ad === 'doppler') durum.doppler = !durum.doppler;
      else if (ad === 'cekim') durum.cekimKaymasi = !durum.cekimKaymasi;
      const acik = ad === 'bukulme' ? durum.bukulme : ad === 'doppler' ? durum.doppler : durum.cekimKaymasi;
      b.setAttribute('aria-pressed', String(acik));
      isinSec(durum.seciliYon);
      iste();
    });
  });

  kok.querySelectorAll<HTMLButtonElement>('[data-kutle-sec]').forEach((b) => {
    b.addEventListener('click', () => {
      durum.kutleMod = b.dataset.kutleSec === 'm87' ? 'm87' : 'gunes';
      kok.querySelectorAll<HTMLButtonElement>('[data-kutle-sec]').forEach((d) => {
        d.setAttribute('aria-pressed', String(d.dataset.kutleSec === durum.kutleMod));
      });
      saatVeYaziGuncelle();
    });
  });

  $('[data-bastan]').addEventListener('click', bastan);

  const defterAyarla = (acik: boolean) => {
    kok.toggleAttribute('data-defter-acik', acik);
    defter.inert = !acik;
    $('[data-defter-ac]').setAttribute('aria-expanded', String(acik));
    if (acik) $('[data-defter-kapat]').focus();
  };
  defterAyarla(false);
  $('[data-defter-ac]').addEventListener('click', () => defterAyarla(!kok.hasAttribute('data-defter-acik')));
  $('[data-defter-kapat]').addEventListener('click', () => {
    defterAyarla(false);
    $('[data-defter-ac]').focus();
  });

  tuval.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); durum.yaw -= 0.08; iste(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); durum.yaw += 0.08; iste(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); durum.pitch = Math.min(1.35, durum.pitch + 0.06); iste(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); durum.pitch = Math.max(-1.35, durum.pitch - 0.06); iste(); }
    else if (e.key === '+' || e.key === '=') { yaricapAyarla(durum.r - 0.5); }
    else if (e.key === '-') { yaricapAyarla(durum.r + 0.5); }
  });

  kok.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && kok.hasAttribute('data-defter-acik')) defterAyarla(false);
  });

  isinSec(durum.seciliYon);

  document.documentElement.toggleAttribute('data-yuzey', true);
  boyutla();
  kare(0);

  dongu = donguKur({
    eleman: tuval,
    adim: (dt) => {
      kare(dt);
      if (durum.kip === 'dus' && !surukle) {
        uzaklikKay.value = String(durum.r);
      }
    },
    otomatik: animAcik(),
  });

  const ayarDinle = () => {
    if (!animAcik()) {
      if (olcek < 1) {
        olcek = 1;
        boyutla();
      }
      dongu?.durdur();
      iste();
    } else {
      dongu?.baslat();
    }
  };
  window.addEventListener('uzayli:ayar', ayarDinle);

  ayrilirkenYap(() => {
    dongu?.durdur();
    if (tekKareId) cancelAnimationFrame(tekKareId);
    window.removeEventListener('uzayli:ayar', ayarDinle);
    ro.disconnect();
    document.documentElement.removeAttribute('data-yuzey');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  });

  return true;
}
