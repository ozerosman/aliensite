// KARA DELİĞE İNİŞ sahnesi: ışın izlenen kara delik, sağda tutulup inilen derinlik çizgisi, iki saat kadranı,
// tıklanan noktanın ışık yolu. Hesap inis.ts, gölgelendirici inis.glsl.ts. Uzunluk ve zaman birimi M (G = c = 1).
import { donguKur } from '../sim/dongu';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { karaCisimTablosu } from '../kara-delik-renk.js';
import { DISK_IC, FOTON_R, GUNES_RG_KM, GUNES_TG_SN, M87_GUNES_KUTLESI, UFUK_R, dususOzSuresi, dususUzakSure, isinIzle, type GozlemciKipi, type IsinSonucu, type Vek3 } from './inis';
import { KOSE, PIKSEL } from './inis.glsl';

/** Sahnede bir saniye kaç M sürüyor */
const HIZ = 3, UST = 30, ALT = 0.22; // ALT: merkeze bu kadar yakında hesap duruyor
const D = Math.PI / 180;
const YARIM_FOV = 34 * D;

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


const BIRIM: [number, string, number][] = [[1e-3, ' µs', 1e6], [1, ' ms', 1e3], [120, ' sn', 1], [7200, ' dk', 1 / 60], [172800, ' saat', 1 / 3600], [Infinity, ' gün', 1 / 86400]];
const sure = (sn: number) => { const [, ad, k] = BIRIM.find((b) => Math.abs(sn) < b[0])!; return sayiTr(sn * k, 1) + ad; };
const mesafe = (km: number) => (km < 1e5 ? `${sayiTr(km, 1)} km` : km < 1e9 ? `${sayiTr(km / 1e6, 0)} milyon km` : `${sayiTr(km / 1e9, 1)} milyar km`);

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
  const sayfa = kok.closest<HTMLElement>('[data-sahne-sayfa]') ?? kok;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => sayfa.querySelector<T>(s)!;
  const tuval = $<HTMLCanvasElement>('[data-tuval]'), gl = tuval.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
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
  gl.uniform1f(U('uPoz'), 1); // paylaşılan gölgelendiricinin parlaklığı; uKose (0, 0) kalıyor


  const cumle = $('[data-cumle]'), cizgi = $('[data-cizgi]'), ben = $('[data-ben]'), benYaz = $('[data-ben-yaz]'), saat = $<HTMLCanvasElement>('[data-saat]'), sB = $('[data-saat-ben]'), sU = $('[data-saat-uzak]');
  const yan = $<HTMLCanvasElement>('[data-yan]'), yanK = $('[data-yan-kutu]'), yanY = $('[data-yan-yaz]'), nisan = $('[data-nisan]'), olcekY = $('[data-olcek]');
  let kip: GozlemciKipi = 'dur', r = 26, r0 = 26, phi = 0, yaw = 0, pitch = 0, oz = 0, uzak = 0, T = 0, m87 = true, bitti = false, engel = '', isin: IsinSonucu | null = null;
  const teta = 80 * D, acik = { bukulme: true, doppler: true, cekim: true }, bakMat = new Float32Array(9);
  let W = 1, H = 1, olcek = 1, ciz = true, donus = 0;

  // ——— Derinlik çizgisi: logaritmik, üstte uzak, altta merkez
  const oran = (q: number) => Math.log(UST / q) / Math.log(UST / ALT), yaricap = (o: number) => UST * (ALT / UST) ** Math.min(1, Math.max(0, o));
  sayfa.querySelectorAll<HTMLElement>('[data-durak]').forEach((e) => { const q = +e.dataset.durak!; e.style.top = `${oran(q) * 100}%`; e.addEventListener('click', () => git(q)); });

  function kadran() {
    const x = saat.getContext('2d')!, o = Math.min(2, devicePixelRatio || 1), w = 168, h = 74; if (saat.width !== w * o) { saat.width = w * o; saat.height = h * o; }
    x.setTransform(o, 0, 0, o, 0, 0); x.clearRect(0, 0, w, h);
    const iceride = kip === 'dus' && r <= UFUK_R;
    for (const [mx, t, renk] of [[37, oz, '#8fd0ff'], [131, uzak, '#ffc987']] as const) {
      x.strokeStyle = renk; x.globalAlpha = 0.9; x.lineWidth = 1.6; x.beginPath(); x.arc(mx, 37, 31, 0, 7); x.stroke(); x.globalAlpha = 0.6;
      for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, s = Math.sin(a), c = Math.cos(a), k = i % 3 ? 27 : 24; x.beginPath(); x.moveTo(mx + s * k, 37 - c * k); x.lineTo(mx + s * 30, 37 - c * 30); x.stroke(); }
      x.globalAlpha = 1; if (mx > 90 && iceride) { x.fillStyle = renk; x.font = '26px "Inter Variable", sans-serif'; x.textAlign = 'center'; x.fillText('∞', mx, 46); continue; }
      const kol = (p: number, l: number, w2: number) => { const a = (t / p) * 2 * Math.PI; x.lineWidth = w2; x.lineCap = 'round'; x.beginPath(); x.moveTo(mx, 37); x.lineTo(mx + Math.sin(a) * l, 37 - Math.cos(a) * l); x.stroke(); };
      kol(24, 24, 1.8); kol(24 * 12, 15, 3); // uzun kol 24 M'de bir tur
    }
    const tg = GUNES_TG_SN * (m87 ? M87_GUNES_KUTLESI : 1); sB.textContent = sure(oz * tg); sU.textContent = iceride ? 'sonsuz' : sure(uzak * tg);
  }
  function yaz() {
    const mt = m87 ? M87_GUNES_KUTLESI : 1; ben.style.top = `${oran(r) * 100}%`; benYaz.textContent = mesafe(r * GUNES_RG_KM * mt);
    ben.setAttribute('aria-valuenow', r.toFixed(2)); ben.setAttribute('aria-valuetext', `${benYaz.textContent}, ${sayiTr(r / 2, 2)} ufuk yarıçapı`);
    const s = engel || (bitti ? 'Merkeze geldin. Kütleçekimi burada sınırsız büyüyor, denklem de burada bitiyor. <button type="button" data-arkana>Arkana bak</button>.'
      : kip === 'dus' ? (r <= UFUK_R ? 'Ufku geçtin ve hiçbir şey olmadı. Ama artık her yol merkeze gidiyor. <button type="button" data-arkana>Arkana bak</button>, dışarısı hâlâ görünüyor; sen ışıktan kaçtığın için kızarmış.' : r < 6 ? 'Diskin içindeki boşluktan düşüyorsun. Uzaktakinin saati seninkinden kopuyor.' : 'Düşüyorsun. Üstünde kuvvet hissetmiyorsun, ağırlığın yok.')
      : kip === 'yorunge' ? (r < DISK_IC ? 'Bu yörünge kararsız: en küçük itişte ya düşersin ya savrulursun. Gaz da bu yüzden burada durmuyor.' : `Kendi hızınla yörüngedesin, ışık hızının %${Math.round(100 / Math.sqrt(r - 2))} kadarı. Gittiğin yön parlıyor.`)
      : r < 3 ? 'Işığın döndüğü yerin içindesin. Karanlık, gökyüzünün yarısından fazlasını kapladı.' : r < DISK_IC ? 'Diskin iç kenarını geçtin. Burada durmak için motorun durmadan yanması gerekiyor.' : 'Diskin sana doğru dönen yanı parlak. Deliğin üstündeki kemer, diskin arkada kalan parçası; ışığı bükülüp sana geliyor.');
    if (cumle.dataset.s !== s) { cumle.dataset.s = s; cumle.innerHTML = s; }
    kadran(); olcegiYaz();
  }

  /** Düşerken zaman yaklaştıkça ağırlaşıyor; yoksa ufkun içi yarım saniyede bitiyor */
  const hiz = () => (kip === 'dus' ? HIZ * Math.min(1, Math.max(0.05, r / 10)) : HIZ);

  // ——— Tıklanan noktanın ışığı, kendi düzleminde
  function yandan() {
    if (!isin?.noktalar) return; const P = isin.noktalar, x = yan.getContext('2d')!, o = Math.min(2, devicePixelRatio || 1), w = yan.clientWidth, h = yan.clientHeight; if (!w) return;
    yan.width = w * o; yan.height = h * o; x.setTransform(o, 0, 0, o, 0, 0);
    const n = (v: Vek3) => Math.hypot(...v), a = P[0].map((v) => v / n(P[0])) as Vek3; let e2: Vek3 = [0, 0, 0], en = 0;
    for (const p of P) { const c = p[0] * a[0] + p[1] * a[1] + p[2] * a[2], q = p.map((v, i) => v - c * a[i]) as Vek3; if (n(q) > en && n(p) < 60) { en = n(q); e2 = q.map((v) => v / n(q)) as Vek3; } }
    const N = P.map((p) => [p[0] * a[0] + p[1] * a[1] + p[2] * a[2], p[0] * e2[0] + p[1] * e2[1] + p[2] * e2[2]]), k = Math.min(w / (2.35 * Math.max(9, r)), h / 24), X = (v: number) => w / 2 - v * k, Y = (v: number) => h / 2 - v * k;
    x.setLineDash([3, 4]); x.strokeStyle = 'rgba(255,201,135,0.6)'; x.beginPath(); x.arc(X(0), Y(0), FOTON_R * k, 0, 7); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#000'; x.strokeStyle = '#ffc987'; x.lineWidth = 1.5; x.beginPath(); x.arc(X(0), Y(0), UFUK_R * k, 0, 7); x.fill(); x.stroke();
    x.strokeStyle = '#fff3d6'; x.lineWidth = 2; x.beginPath(); N.forEach((q, i) => (i ? x.lineTo(X(q[0]), Y(q[1])) : x.moveTo(X(q[0]), Y(q[1])))); x.stroke();
    if (isin.son === 'disk') { const q = N[N.length - 1]; x.fillStyle = '#ffb35c'; x.beginPath(); x.arc(X(q[0]), Y(q[1]), 4.5, 0, 7); x.fill(); }
    x.fillStyle = '#8fd0ff'; x.beginPath(); x.arc(X(N[0][0]), Y(N[0][1]), 5, 0, 7); x.fill();
  }
  function isinSec(cx: number, cy: number) {
    isin = isinIzle({ kip, r, teta, phi }, pikselYonu(cx, cy), { bukulme: acik.bukulme, doppler: acik.doppler, cekimKaymasi: acik.cekim, noktali: true });
    const b = kok.getBoundingClientRect(); nisan.style.transform = `translate(${cx - b.left}px, ${cy - b.top}px)`; nisan.hidden = yanK.hidden = false;
    const f = Math.round(Math.abs(isin.g - 1) * 100), tur = isin.phi / D > 200 ? ' Işık deliğin çevresini dolanıp gelmiş.' : '';
    yanY.textContent = isin.son === 'disk' ? `Bu ışık diskten çıkmış, frekansı %${f} ${isin.g > 1 ? 'arttı: maviye kaydı' : 'düştü: kırmızıya kaydı'}.${tur}` : isin.son === 'gok' ? `Bu ışık arkadaki gökyüzünden geliyor.${tur}` : 'Buradan ışık gelmiyor. Yolu geriye izleyince ufka çıkıyor.';
    yandan();
  }
  const isinKapat = () => { isin = null; nisan.hidden = yanK.hidden = true; };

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
    const m = bakisMatrisi(yaw, pitch, bakMat);
    const vx = m[0] * qx + m[3] * qy + m[6] * qz;
    const vy = m[1] * qx + m[4] * qy + m[7] * qz;
    const vz = m[2] * qx + m[5] * qy + m[8] * qz;
    const n = Math.hypot(vx, vy, vz) || 1;
    return [vx / n, vy / n, vz / n];
  }


  // ——— Hareket
  function git(q: number) {
    engel = ''; bitti = false; isinKapat();
    if (kip === 'dur' && q < 2.2) { q = 2.2; engel = 'Daha aşağıda duramazsın. Ufukta yerinde kalmak için ışıktan hızlı gitmen gerekiyor. <button type="button" data-kip="dus">Kendini bırak</button>.'; }
    if (kip === 'yorunge' && q < 3.4) { q = 3.4; engel = 'Işığın döndüğü yere geldin. Daha içeride yörünge için ışık hızı bile yetmiyor.'; }
    r = Math.min(UST, Math.max(ALT, q));
    if (kip === 'dus') { r0 = Math.max(r0, r); oz = dususOzSuresi(r0, r); uzak = r > UFUK_R ? dususUzakSure(r0, r) : uzak; bitti = r <= ALT * 1.001; }
    iste();
  }
  function kipSec(k: GozlemciKipi) {
    engel = ''; bitti = false; isinKapat(); if (kip === 'dus' && r < 3.4) { r = 12; yaw = pitch = 0; } kip = k; oz = uzak = 0; r0 = r; if (k === 'yorunge') r = Math.max(3.4, r);
    if (k === 'dus') acik.doppler = acik.cekim = acik.doppler && acik.cekim;
    sayfa.querySelectorAll('.kd-fiil [data-kip]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.kip === k))); nedenYaz(); iste();
  }
  const nedenYaz = () => sayfa.querySelectorAll<HTMLElement>('[data-neden]').forEach((b) => { const v = acik[b.dataset.neden as keyof typeof acik]; b.setAttribute('aria-pressed', String(!v)); b.textContent = v ? b.dataset.kapat! : b.dataset.ac!; });
  sayfa.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    if (b.dataset.kip) kipSec(b.dataset.kip as GozlemciKipi);
    else if (b.dataset.neden) { const n = b.dataset.neden as keyof typeof acik; acik[n] = !acik[n]; if (kip === 'dus' && n !== 'bukulme') acik.doppler = acik.cekim = acik[n]; isinKapat(); nedenYaz(); iste(); }
    else if ('arkana' in b.dataset) { donus = Math.PI; }
    else if ('kutle' in b.dataset) { m87 = !m87; b.textContent = m87 ? 'M87* kadar ağır' : 'Güneş kadar ağır'; olcegiYaz(); iste(); }
    else if ('bastan' in b.dataset) { r = 26; phi = yaw = pitch = donus = 0; acik.bukulme = acik.doppler = acik.cekim = true; kip = 'dur'; kipSec('dur'); }
  });
  const olcegiYaz = () => { const s = `Ekrandaki 1 saniye, orada ${sure(hiz() * GUNES_TG_SN * (m87 ? M87_GUNES_KUTLESI : 1))}.`; if (olcekY.textContent !== s) olcekY.textContent = s; };

  // ——— El: gökyüzünü tut, başını çevir; tıkla, ışığın yolunu gör; mavi noktayı tut, in
  let son: [number, number] | null = null, yol = 0, cizgide = false;
  tuval.addEventListener('pointerdown', (e) => { if (e.button) return; son = [e.clientX, e.clientY]; yol = 0; donus = 0; tuval.setPointerCapture(e.pointerId); tuval.focus({ preventScroll: true }); });
  tuval.addEventListener('pointermove', (e) => {
    if (!son) return; const dx = e.clientX - son[0], dy = e.clientY - son[1], k = (2 * Math.tan(YARIM_FOV)) / H; son = [e.clientX, e.clientY]; yol += Math.hypot(dx, dy); if (yol < 5) return;
    yaw = Math.atan2(Math.sin(yaw - dx * k), Math.cos(yaw - dx * k)); pitch = Math.max(-1.35, Math.min(1.35, pitch + dy * k)); isinKapat(); iste();
  });
  tuval.addEventListener('pointerup', (e) => { if (son && yol < 5) isinSec(e.clientX, e.clientY); son = null; }); tuval.addEventListener('pointercancel', () => (son = null));
  tuval.addEventListener('wheel', (e) => { e.preventDefault(); git(r * Math.exp(e.deltaY * (e.deltaMode ? 0.03 : 0.0009))); }, { passive: false });
  const cizgiden = (e: PointerEvent) => { const b = cizgi.getBoundingClientRect(); git(yaricap((e.clientY - b.top) / b.height)); };
  cizgi.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('[data-durak]')) return; e.preventDefault(); cizgide = true; cizgi.setPointerCapture(e.pointerId); ben.focus({ preventScroll: true }); cizgiden(e); });
  cizgi.addEventListener('pointermove', (e) => cizgide && cizgiden(e)); for (const t of ['pointerup', 'pointercancel']) cizgi.addEventListener(t, () => (cizgide = false));
  ben.addEventListener('keydown', (e) => { const k = { ArrowDown: 0.94, ArrowUp: 1.06, PageDown: 0.8, PageUp: 1.25 }[e.key]; if (k) { e.preventDefault(); git(r * k); } });
  tuval.addEventListener('keydown', (e) => { const a = ({ ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] } as Record<string, number[]>)[e.key]; if (a) { e.preventDefault(); yaw += a[0]; pitch = Math.max(-1.35, Math.min(1.35, pitch + a[1])); isinKapat(); iste(); } else if (e.key === '+') git(r * 0.94); else if (e.key === '-') git(r * 1.06); });

  // ——— Kare. Yavaşsa çözünürlük iniyor
  function boyutla() { W = tuval.clientWidth || 1; H = tuval.clientHeight || 1; const o = Math.min(devicePixelRatio || 1, 1.75) * olcek; tuval.width = Math.round(W * o); tuval.height = Math.round(H * o); isinKapat(); iste(); }
  const ro = new ResizeObserver(boyutla); ro.observe(tuval); void W;
  let top = 0, say = 0;
  function kare(dt: number) {
    if (Math.abs(donus) > 0.002) { const k = animAcik() ? Math.min(1, dt * 2.2) : 1; const f = donus * k; donus -= f; yaw = Math.atan2(Math.sin(yaw + f), Math.cos(yaw + f)); ciz = true; }
    if (dt > 0 && dt < 0.2 && animAcik()) {
      const d = dt * hiz(); T += d; ciz = true;
      if (!cizgide && !bitti) {
        if (kip === 'dur') { oz += d; uzak += d / Math.sqrt(1 - 2 / r); }
        else if (kip === 'yorunge') { const t = d / Math.sqrt(1 - 3 / r); oz += d; uzak += t; phi += t * r ** -1.5; }
        else { oz += d; r = Math.max(0, r0 ** 1.5 - (3 / Math.SQRT2) * oz) ** (2 / 3); if (r <= ALT) { r = ALT; bitti = true; } else if (r > UFUK_R) uzak = dususUzakSure(r0, r); if (isin) isinKapat(); }
      }
      top += dt; if (++say === 40) { if (top / 40 > 0.026 && olcek > 0.5) { olcek *= 0.82; boyutla(); } top = say = 0; }
    }
    if (!ciz) return; ciz = false;
    gl!.viewport(0, 0, tuval.width, tuval.height); gl!.uniform2f(u.res, tuval.width, tuval.height); gl!.uniform1f(u.tan, Math.tan(YARIM_FOV)); gl!.uniform1f(u.t, T % 9000);
    gl!.uniform1i(u.kip, kip === 'dur' ? 0 : kip === 'yorunge' ? 1 : 2); gl!.uniform1f(u.r, r); gl!.uniform1f(u.teta, teta); gl!.uniform1f(u.phi, phi); gl!.uniformMatrix3fv(u.bak, false, bakisMatrisi(yaw, pitch, bakMat));
    gl!.uniform1f(u.bukulme, +acik.bukulme); gl!.uniform1f(u.doppler, +acik.doppler); gl!.uniform1f(u.cekim, +acik.cekim); gl!.drawArrays(gl!.TRIANGLES, 0, 3); yaz();
  }
  function iste() { ciz = true; }
  boyutla(); olcegiYaz(); nedenYaz(); kare(0);
  const dongu = donguKur({ eleman: tuval, adim: (dt) => kare(dt), otomatik: true });
  ayarDegisince(() => { iste(); dongu.baslat(); });
  ayrilirkenYap(() => { ro.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); });
  Object.assign(kok, { __kd: () => ({ kip, r, oz, uzak, yaw, pitch, bitti, olcek, acik: { ...acik }, isin: isin?.son }) });
  return true;
}
