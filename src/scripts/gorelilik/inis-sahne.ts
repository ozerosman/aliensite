// KARA DELİĞE İNİŞ sahnesi: ışın izlenen kara delik, sağda tutulup inilen derinlik çizgisi, iki saat kadranı,
// tıklanan noktanın ışık yolu. Hesap inis.ts, gölgelendirici inis.glsl.ts. Uzunluk ve zaman birimi M (G = c = 1).
import { donguKur } from '../sim/dongu';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { TABLO_T_MAX, TABLO_T_MIN, karaCisimTablosu } from '../kara-delik-renk.js';
import { DISK_IC, FOTON_R, GUNES_RG_KM, GUNES_TG_SN, M87_GUNES_KUTLESI, UFUK_R, isinIzle, type GozlemciKipi, type IsinSonucu, type Vek3 } from './inis';
import { R0, TAU_SON, TAU_UFUK, gGelen, gGiden, gorunenT, gorunenTau, rTau, tauR, varis } from './inis-zaman';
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
const sure = (sn: number) => { if (sn < 1e-12) return '0'; const [, ad, k] = BIRIM.find((b) => Math.abs(sn) < b[0])!; return sayiTr(sn * k, 1) + ad; };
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
    kose: U('uKose'),
    poz: U('uPoz'),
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


  const cumle = $('[data-cumle]'), cizgi = $('[data-cizgi]'), ben = $('[data-ben]'), benYaz = $('[data-ben-yaz]'), saat = $<HTMLCanvasElement>('[data-saat]'), sB = $('[data-saat-ben]'), sU = $('[data-saat-uzak]');
  const yan = $<HTMLCanvasElement>('[data-yan]'), yanK = $('[data-yan-kutu]'), yanY = $('[data-yan-yaz]'), nisan = $('[data-nisan]'), olcekY = $('[data-olcek]');
  let kip: GozlemciKipi = 'dus', r = R0, phi = 0, yaw = 0, pitch = 0, oz = 0, uzak = 0, T = 0, m87 = true, bitti = false, engel = '', isin: IsinSonucu | null = null;
  const teta = 80 * D, acik = { bukulme: true, doppler: true, cekim: true }, bakMat = new Float32Array(9);
  let W = 1, H = 1, olcek = 1, ciz = true, donus = 0;

  // ——— Derinlik çizgisi: logaritmik, üstte uzak, altta merkez
  const oran = (q: number) => Math.log(UST / q) / Math.log(UST / ALT), yaricap = (o: number) => UST * (ALT / UST) ** Math.min(1, Math.max(0, o));
  sayfa.querySelectorAll<HTMLElement>('[data-durak]').forEach((e) => { const q = +e.dataset.durak!; e.style.top = `${oran(q) * 100}%`; e.addEventListener('click', () => git(q)); });

  /** Saat yüzü. Uzun kol 24 M'de bir tur. t = null: sonsuz */
  function yuz(x: CanvasRenderingContext2D, mx: number, my: number, R: number, t: number | null, renk: string) {
    x.strokeStyle = x.fillStyle = renk; x.lineCap = 'round'; x.lineWidth = 1.6; x.beginPath(); x.arc(mx, my, R, 0, 7); x.stroke();
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, s = Math.sin(a), c = Math.cos(a), k = R * (i % 3 ? 0.87 : 0.77); x.beginPath(); x.moveTo(mx + s * k, my - c * k); x.lineTo(mx + s * R * 0.96, my - c * R * 0.96); x.stroke(); }
    if (t === null) { x.font = `${R * 0.85}px "Inter Variable", sans-serif`; x.textAlign = 'center'; x.fillText('∞', mx, my + R * 0.3); return; }
    for (const [p, l, w] of [[24, 0.77, 1.8], [288, 0.48, 3]]) { const a = (t / p) * 2 * Math.PI; x.lineWidth = w; x.beginPath(); x.moveTo(mx, my); x.lineTo(mx + Math.sin(a) * l * R, my - Math.cos(a) * l * R); x.stroke(); }
  }
  const tuvalAc = (c: HTMLCanvasElement, w: number, h: number) => { const o = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d')!; if (c.width !== Math.round(w * o) || c.height !== Math.round(h * o)) { c.width = Math.round(w * o); c.height = Math.round(h * o); } x.setTransform(o, 0, 0, o, 0, 0); x.clearRect(0, 0, w, h); return x; };
  const birimSn = () => GUNES_TG_SN * (m87 ? M87_GUNES_KUTLESI : 1);
  function kadran() {
    const x = tuvalAc(saat, 168, 74); yuz(x, 37, 37, 31, oz, '#8fd0ff'); yuz(x, 131, 37, 31, uzak, '#ffc987');
    sB.textContent = sure(oz * birimSn()); sU.textContent = sure(uzak * birimSn());
  }

  // ——— Düşüş: iki göz, iki şerit. surucu: zaman kimin saatiyle akıyor
  const BANT = 250, HIS = 80, ADIM = 1, MAVI = '#8fd0ff', SARI = '#ffc987';
  const seritler = $<HTMLCanvasElement>('[data-seritler]'), gBen = $('[data-goz-ben]'), gO = $('[data-goz-o]'), dBen = $<HTMLCanvasElement>('[data-kadran-ben]'), dO = $<HTMLCanvasElement>('[data-kadran-o]'), hayal = $<HTMLCanvasElement>('[data-hayal]'), hayalO = $<HTMLCanvasElement>('[data-hayal-o]'), oynatD = $('[data-oynat]'), hizY = $('[data-hiz-yaz]');
  let tau = 0, tO = 0, surucu: 'ben' | 'o' = 'ben', oynuyor = false, carpan = 1, seritte = false;
  const renkler = karaCisimTablosu(256) as Uint8Array;
  /** 6500 K beyaz bir lambanın g kadar kaymış rengi */
  const kaymis = (g: number, a: number) => { const o = Math.min(255, Math.max(0, Math.round((255 * Math.log((6500 * Math.max(g, 0.01)) / TABLO_T_MIN)) / Math.log(TABLO_T_MAX / TABLO_T_MIN)))) * 4; return `rgba(${renkler[o]},${renkler[o + 1]},${renkler[o + 2]},${a})`; };
  const mx = (t: number) => 26 + (t / TAU_SON) * (W - 78), ox = (t: number) => 26 + (Math.min(t, HIS) / HIS) * (W - 78);
  const Y1 = 62, Y2 = 186;
  function an(t: number, kim: 'ben' | 'o') {
    surucu = kim; isinKapat();
    if (kim === 'ben') { tau = Math.min(TAU_SON - 0.02, Math.max(0, t)); tO = varis(tau); } else { tO = Math.min(HIS, Math.max(0, t)); tau = gorunenTau(tO); }
    r = Math.max(ALT, rTau(tau)); bitti = kim === 'ben' ? tau >= TAU_SON - 0.021 : tO >= HIS; if (bitti) oynat(false); iste();
  }
  function oynat(v: boolean) { oynuyor = v && animAcik(); oynatD.textContent = oynuyor ? 'Durdur' : 'Oynat'; oynatD.setAttribute('aria-pressed', String(oynuyor)); iste(); }
  function seritCiz() {
    const x = tuvalAc(seritler, W, BANT), gecti = tau >= TAU_UFUK; x.font = '15px "Inter Variable", sans-serif'; x.lineCap = 'round';
    // Işıklar: her çakış benim şeridimden onunkine
    for (let i = 0; i * ADIM < TAU_SON; i++) {
      const t = i * ADIM, v = varis(t), a = mx(t), oldu = t <= tau + 1e-9;
      if (v === Infinity) { x.strokeStyle = oldu ? '#ff6b3d' : 'rgba(255,107,61,0.4)'; x.lineWidth = 2; x.beginPath(); x.moveTo(a, Y1); x.quadraticCurveTo(a + 2, Y1 + 22, mx(TAU_SON), Y1 + 30); x.stroke(); continue; }
      x.strokeStyle = kaymis(Math.max(0.17, gGiden(rTau(t))), oldu ? 0.85 : 0.22); x.lineWidth = oldu ? 1.7 : 1; x.beginPath(); x.moveTo(a, Y1); x.lineTo(ox(v), Y2); x.stroke();
      x.fillStyle = MAVI; x.globalAlpha = oldu ? 1 : 0.45; x.beginPath(); x.arc(a, Y1, 3, 0, 7); x.fill(); x.fillStyle = SARI; x.beginPath(); x.arc(ox(v), Y2, 3, 0, 7); x.fill(); x.globalAlpha = 1;
    }
    if (gecti) { x.fillStyle = '#ff9a76'; x.textAlign = 'right'; x.fillText('bu ışık dışarı çıkamıyor', W - 8, Y1 + 52); }
    // Şeritler, gün (ya da 10 µs) çentikleri
    const c = (m87 ? 86400 : 1e-5) / birimSn();
    for (const [y, son, f, renk] of [[Y1, TAU_SON, mx, MAVI], [Y2, HIS, ox, SARI]] as const) {
      x.strokeStyle = renk; x.lineWidth = 3; x.beginPath(); x.moveTo(26, y); x.lineTo(W - 52, y); x.stroke(); x.lineWidth = 1.5;
      const yon = y === Y1 ? -1 : 1; for (let t = 0; t <= son; t += c) { x.beginPath(); x.moveTo(f(t), y + yon * 5); x.lineTo(f(t), y + yon * 11); x.stroke(); }
    }
    x.strokeStyle = SARI; x.lineWidth = 3; x.setLineDash([2, 8]); x.beginPath(); x.moveTo(W - 46, Y2); x.lineTo(W - 8, Y2); x.stroke(); x.setLineDash([]);
    x.fillStyle = 'rgba(255,107,61,0.55)'; x.fillRect(mx(TAU_UFUK), Y1 - 2, mx(TAU_SON) - mx(TAU_UFUK), 4);
    x.fillStyle = '#f3e4cd'; x.textAlign = 'center'; for (const [q, ad] of [[6, 'diskin iç kenarı'], [2, 'ufuk']] as const) { const a = mx(tauR(q)); x.fillText(ad, a, Y1 - 24); x.fillRect(a - 1, Y1 - 19, 2, 17); } x.textAlign = 'right'; x.fillText('merkez', W - 8, Y1 - 24); x.fillRect(mx(TAU_SON) - 1, Y1 - 19, 2, 17);
    // Şu an: senin anın, ondan çıkan ışık, onun anı
    const a = mx(tau), b = ox(tO); if (!gecti) { x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(a, Y1); if (tO > HIS) { const o = HIS / tO; x.lineTo(a + (W - 52 - a) * Math.min(1, o + 0.2), Y1 + (Y2 - Y1) * Math.min(0.92, o + 0.1)); } else x.lineTo(b, Y2); x.stroke(); }
    for (const [q, y, renk, sen] of [[a, Y1, MAVI, true], [gecti || tO > HIS ? W - 14 : b, Y2, SARI, false]] as const) { x.fillStyle = '#000'; x.beginPath(); x.arc(q, y, 13, 0, 7); x.fill(); x.fillStyle = renk; x.beginPath(); x.arc(q, y, 9, 0, 7); x.fill(); if ((surucu === 'ben') === sen) { x.strokeStyle = renk; x.lineWidth = 2; x.beginPath(); x.arc(q, y, 13, 0, 7); x.stroke(); } }
    seritler.setAttribute('aria-valuetext', `Senin saatin ${sure(tau * birimSn())}, arkadaşının saati ${tO > HIS ? 'sonsuza gidiyor' : sure(tO * birimSn())}`); seritler.setAttribute('aria-valuenow', tau.toFixed(1));
  }
  function gozler() {
    const g = gGiden(r), gb = gGelen(r), gecti = tau >= TAU_UFUK, w = W / 2, h = H - BANT, s = birimSn(), y = (v: number) => `yüzde ${Math.round(v * 100)}`;
    const k1 = tuvalAc(dBen, 62, 62), k2 = tuvalAc(dO, 62, 62); yuz(k1, 31, 31, 28, tau, MAVI); yuz(k2, 31, 31, 28, gecti ? null : tO, SARI);
    $('[data-t-ben]').textContent = sure(tau * s); $('[data-t-o]').textContent = gecti ? 'sonsuz' : tO > 1e4 ? 'çok sonra' : sure(tO * s);
    // Arkadaşımın gördüğü ben: gölgenin önünde, benim saatimle
    const P = Math.min(108, h * 0.3), par = gecti ? 0.1 : 0.16 + 0.84 * Math.min(1, g / 0.5), x = tuvalAc(hayal, P, P); hayal.style.width = hayal.style.height = `${P}px`; x.globalAlpha = par; x.fillStyle = 'rgba(0,0,0,0.75)'; x.beginPath(); x.arc(P / 2, P / 2, P / 2 - 2, 0, 7); x.fill(); yuz(x, P / 2, P / 2, P / 2 - 4, Math.min(tau, TAU_UFUK), kaymis(gecti ? 0.17 : Math.max(0.17, g), 1)); x.globalAlpha = 1;
    // Arkama bakınca arkadaşım: tam dışarı yönünde (e_r)
    const m = bakisMatrisi(yaw, pitch, bakMat), z = m[6], tan = Math.tan(YARIM_FOV), hx = w / 2 + ((m[0] / -z / tan) * h) / 2, hy = h / 2 - ((m[3] / -z / tan) * h) / 2, var2 = z < -0.05 && hx > 40 && hx < w - 40 && hy > 90 && hy < h - 40; hayalO.hidden = !var2;
    if (var2) { const x3 = tuvalAc(hayalO, 84, 84); x3.fillStyle = 'rgba(0,0,0,0.7)'; x3.beginPath(); x3.arc(42, 42, 40, 0, 7); x3.fill(); yuz(x3, 42, 42, 38, gorunenT(tau), kaymis(gb, 1)); hayalO.style.transform = `translate(${hx - 42}px, ${hy - 42}px)`; }
    const arka = '<button type="button" data-arkana>Arkana bak</button>', gorT = sure(gorunenT(tau) * s);
    const b1 = bitti && surucu === 'ben' ? `Merkez. Denklem burada bitiyor. Buraya kadar arkadaşının saatinde ancak <b>${gorT}</b> geçtiğini gördün, evrenin sonunu değil.`
      : gecti ? `Ufku geçtin, hiçbir şey olmadı. Işık artık dışarı çıkamıyor ama içeri giriyor: ${var2 ? 'arkadaşını' : `${arka}, arkadaşını`} hâlâ görüyorsun, saati <b>${gorT}</b> diyor.`
      : var2 ? `Arkadaşın orada. Saati sana ${y(gb)} hızla işliyor görünüyor: <b>${gorT}</b>.` : r < 6 ? `Diskin içindeki boşluktasın. ${arka}, arkadaşının saatini gör.` : `Düşüyorsun, ağırlığın yok. Saatin sana her zamanki gibi işliyor.`;
    const b2 = gecti ? 'Seni ufku geçerken hiç görmeyecek. Buradan yolladığın ışık ona varmıyor. Onda kalan, ufkun önünde donmuş ve sönmüş bir görüntü.'
      : g < 0.12 ? `Seni ufkun önünde takılmış görüyor. Saatin <b>${sure(TAU_UFUK * s)}</b> olmaya çalışıyor ama hiç olamıyor.` : `Senin saatini ${y(g)} hızla işliyor görüyor. ${g < 0.45 ? 'Işığın kızarıp sönüyor.' : 'Işığın kızarmaya başladı.'}`;
    for (const [e, q] of [[gBen, b1], [gO, b2]] as const) if (e.dataset.s !== q) { e.dataset.s = q; e.innerHTML = q; }
    benYaz.textContent = mesafe(r * GUNES_RG_KM * (m87 ? M87_GUNES_KUTLESI : 1)); $('[data-r-ben]').textContent = `merkeze ${benYaz.textContent}`;
    hizY.textContent = `Zaman ${surucu === 'ben' ? 'senin' : 'arkadaşının'} saatiyle akıyor, 1 saniyede ${sure((surucu === 'ben' ? 1 : 4) * carpan * s)}.`;
    seritCiz();
  }
  // Şeridi tut: üstteki senin zamanın, alttaki onunki
  const seritten = (e: PointerEvent, kim: 'ben' | 'o') => { const b = seritler.getBoundingClientRect(), o = (e.clientX - b.left - 26) / (W - 78); an(o * (kim === 'ben' ? TAU_SON : HIS), kim); };
  seritler.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); seritte = true; seritler.setPointerCapture(e.pointerId); seritler.focus({ preventScroll: true }); seritten(e, e.clientY - seritler.getBoundingClientRect().top < (Y1 + Y2) / 2 ? 'ben' : 'o'); });
  seritler.addEventListener('pointermove', (e) => seritte && seritten(e, surucu)); for (const t of ['pointerup', 'pointercancel']) seritler.addEventListener(t, () => (seritte = false));
  seritler.addEventListener('keydown', (e) => { const k = { ArrowLeft: -0.25, ArrowRight: 0.25 }[e.key]; if (k) { e.preventDefault(); an((surucu === 'ben' ? tau : tO) + k * (surucu === 'ben' ? 1 : 4), surucu); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); surucu = e.key === 'ArrowUp' ? 'ben' : 'o'; an(surucu === 'ben' ? tau : tO, surucu); } });
  kok.addEventListener('keydown', (e) => { if (e.key === ' ' && kip === 'dus' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); basOynat(); } });
  function basOynat() { if (bitti) an(0, surucu); oynat(!oynuyor); }

  function yaz() {
    if (kip === 'dus') return gozler();
    const mt = m87 ? M87_GUNES_KUTLESI : 1; ben.style.top = `${oran(r) * 100}%`; benYaz.textContent = mesafe(r * GUNES_RG_KM * mt);
    ben.setAttribute('aria-valuenow', r.toFixed(2)); ben.setAttribute('aria-valuetext', `${benYaz.textContent}, ${sayiTr(r / 2, 2)} ufuk yarıçapı`);
    const s = engel || (kip === 'yorunge' ? (r < DISK_IC ? 'Bu yörünge kararsız: en küçük itişte ya düşersin ya savrulursun. Gaz da bu yüzden burada durmuyor.' : `Kendi hızınla yörüngedesin, ışık hızının yüzde ${Math.round(100 / Math.sqrt(r - 2))} kadarı. Gittiğin yön parlıyor.`)
      : r < 3 ? 'Işığın döndüğü yerin içindesin. Karanlık, gökyüzünün yarısından fazlasını kapladı.' : r < DISK_IC ? 'Diskin iç kenarını geçtin. Burada durmak için motorun durmadan yanması gerekiyor.' : 'Diskin sana doğru dönen yanı parlak. Deliğin üstündeki kemer, diskin arkada kalan parçası; ışığı bükülüp sana geliyor.');
    if (cumle.dataset.s !== s) { cumle.dataset.s = s; cumle.innerHTML = s; }
    kadran(); olcegiYaz();
  }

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
    yanY.textContent = isin.son === 'disk' ? `Bu ışık diskten çıkmış, frekansı yüzde ${f} ${isin.g > 1 ? 'arttı: maviye kaydı' : 'düştü: kırmızıya kaydı'}.${tur}` : isin.son === 'gok' ? `Bu ışık arkadaki gökyüzünden geliyor.${tur}` : 'Buradan ışık gelmiyor. Yolu geriye izleyince ufka çıkıyor.';
    yandan();
  }
  const isinKapat = () => { isin = null; nisan.hidden = yanK.hidden = true; };

  /** Ekran (CSS piksel) → yerel tetrad bakış yönü (d_r, d_θ, d_φ). */
  function pikselYonu(cx: number, cy: number): Vek3 {
    const b = tuval.getBoundingClientRect();
    const bw = (kip === 'dus' ? W / 2 : W) || 1;
    const bh = (kip === 'dus' ? H - BANT : H) || 1;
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
    if (kip === 'dus') { oynat(false); an(tauR(Math.min(R0, Math.max(0, q))), 'ben'); return; }
    engel = ''; bitti = false; isinKapat();
    if (kip === 'dur' && q < 2.2) { q = 2.2; engel = 'Daha aşağıda duramazsın. Ufukta yerinde kalmak için ışıktan hızlı gitmen gerekiyor. <button type="button" data-kip="dus">Kendini bırak</button>.'; }
    if (kip === 'yorunge' && q < 3.4) { q = 3.4; engel = 'Işığın döndüğü yere geldin. Daha içeride yörünge için ışık hızı bile yetmiyor.'; }
    r = Math.min(UST, Math.max(ALT, q));
    iste();
  }
  function kipSec(k: GozlemciKipi) {
    engel = ''; bitti = false; isinKapat(); const eski = kip; kip = k; oz = uzak = 0; kok.dataset.kip = k;
    if (k === 'dus') { yaw = pitch = donus = 0; acik.doppler = acik.cekim = acik.doppler && acik.cekim; an(0, 'ben'); } else { oynat(false); if (eski === 'dus') { r = 12; yaw = pitch = donus = 0; } if (k === 'yorunge') r = Math.max(3.4, r); }
    sayfa.querySelectorAll('.kd-fiil [data-kip]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.kip === k))); nedenYaz(); iste();
  }
  const nedenYaz = () => sayfa.querySelectorAll<HTMLElement>('[data-neden]').forEach((b) => { const v = acik[b.dataset.neden as keyof typeof acik]; b.setAttribute('aria-pressed', String(!v)); b.textContent = v ? b.dataset.kapat! : b.dataset.ac!; });
  sayfa.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    if (b.dataset.kip) kipSec(b.dataset.kip as GozlemciKipi);
    else if (b.dataset.neden) { const n = b.dataset.neden as keyof typeof acik; acik[n] = !acik[n]; if (kip === 'dus' && n !== 'bukulme') acik.doppler = acik.cekim = acik[n]; isinKapat(); nedenYaz(); iste(); }
    else if ('arkana' in b.dataset) { donus = Math.PI; }
    else if ('kutle' in b.dataset) { m87 = !m87; b.textContent = m87 ? 'M87* kadar ağır' : 'Güneş kadar ağır'; sayfa.querySelectorAll('[data-kutle]').forEach((q) => (q.textContent = b.textContent)); olcegiYaz(); iste(); }
    else if ('oynat' in b.dataset) basOynat();
    else if (b.dataset.carpan) { carpan = +b.dataset.carpan; sayfa.querySelectorAll<HTMLElement>('[data-carpan]').forEach((q) => q.setAttribute('aria-pressed', String(q === b))); iste(); }
    else if ('bastan' in b.dataset) { phi = 0; acik.bukulme = acik.doppler = acik.cekim = true; oynat(false); kipSec('dus'); }
  });
  const olcegiYaz = () => { const s = `Ekrandaki 1 saniye, orada ${sure(HIZ * GUNES_TG_SN * (m87 ? M87_GUNES_KUTLESI : 1))}.`; if (olcekY.textContent !== s) olcekY.textContent = s; };

  // ——— El: gökyüzünü tut, başını çevir; tıkla, ışığın yolunu gör; mavi noktayı tut, in
  let son: [number, number] | null = null, yol = 0, cizgide = false;
  tuval.addEventListener('pointerdown', (e) => { if (e.button || (kip === 'dus' && e.offsetX > W / 2)) return; son = [e.clientX, e.clientY]; yol = 0; donus = 0; tuval.setPointerCapture(e.pointerId); tuval.focus({ preventScroll: true }); });
  tuval.addEventListener('pointermove', (e) => {
    if (!son) return; const dx = e.clientX - son[0], dy = e.clientY - son[1], k = (2 * Math.tan(YARIM_FOV)) / (kip === 'dus' ? H - BANT : H); son = [e.clientX, e.clientY]; yol += Math.hypot(dx, dy); if (yol < 5) return;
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
  const ro = new ResizeObserver(boyutla); ro.observe(tuval);
  let top = 0, say = 0;
  function kare(dt: number) {
    if (Math.abs(donus) > 0.002) { const k = animAcik() ? Math.min(1, dt * 2.2) : 1; const f = donus * k; donus -= f; yaw = Math.atan2(Math.sin(yaw + f), Math.cos(yaw + f)); ciz = true; }
    if (dt > 0 && dt < 0.2 && animAcik()) {
      if (kip !== 'dus') {
        const d = dt * HIZ; T += d; ciz = true;
        if (!cizgide && kip === 'dur') { oz += d; uzak += d / Math.sqrt(1 - 2 / r); }
        else if (!cizgide) { const t = d / Math.sqrt(1 - 3 / r); oz += d; uzak += t; phi += t * r ** -1.5; }
      } else if (oynuyor && !seritte) an(surucu === 'ben' ? tau + dt * carpan : tO + dt * 4 * carpan, surucu);
      if (kip !== 'dus' || oynuyor) top += dt; else top = say = 0; if (++say === 40) { if (top / 40 > 0.026 && olcek > 0.5) { olcek *= 0.82; boyutla(); } top = say = 0; }
    }
    if (!ciz) return; ciz = false;
    const o = tuval.width / W, dus = kip === 'dus';
    gl!.uniform1f(u.teta, teta); gl!.uniform1f(u.phi, phi); gl!.uniform1f(u.bukulme, +acik.bukulme); gl!.uniform1f(u.doppler, +acik.doppler); gl!.uniform1f(u.cekim, +acik.cekim);
    const bolge = (x: number, w: number, k: number, q: number, t: number, tan: number, y: number, p: number, poz = 1) => {
      const h = dus ? H - BANT : H, X = Math.round(x * o), Y = Math.round((H - h) * o), A = Math.round(w * o), B = Math.round(h * o);
      gl!.viewport(X, Y, A, B); gl!.uniform1f(u.poz, poz); gl!.uniform2f(u.kose, X, Y); gl!.uniform2f(u.res, A, B); gl!.uniform1f(u.tan, tan); gl!.uniform1f(u.t, t % 9000); gl!.uniform1i(u.kip, k); gl!.uniform1f(u.r, q); gl!.uniformMatrix3fv(u.bak, false, bakisMatrisi(y, p, bakMat)); gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    };
    if (dus) { bolge(0, W / 2, 2, r, tau, Math.tan(YARIM_FOV), yaw, pitch, (1 + Math.sqrt(2 / r) * Math.cos(yaw) * Math.cos(pitch)) ** -3.2 || 1); bolge(W / 2, W / 2, 0, 30, Math.min(tO, HIS), Math.tan(17 * D), 0, 0); } else bolge(0, W, kip === 'dur' ? 0 : 1, r, T, Math.tan(YARIM_FOV), yaw, pitch);
    yaz();
  }
  function iste() { ciz = true; }
  kok.dataset.kip = 'dus'; boyutla(); olcegiYaz(); nedenYaz(); an(0, 'ben'); kare(0); oynat(true);
  const dongu = donguKur({ eleman: tuval, adim: (dt) => kare(dt), otomatik: true });
  ayarDegisince(() => { if (!animAcik()) oynat(false); iste(); dongu.baslat(); });
  ayrilirkenYap(() => { ro.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); });
  Object.assign(kok, { __kd: () => ({ kip, r, oz, uzak, yaw, pitch, bitti, olcek, acik: { ...acik }, isin: isin?.son, tau, tO, surucu, oynuyor }) });
  return true;
}
