// Göbeklitepe kabartmalarının YÜKSEKLİK haritası: beyaz = taştan çıkıntılı, siyah = zemin. Işık bu yükseklikten gölge üretir.
// Çizimler sadeleştirilmiş; hangi figürün hangi taşta olduğu DAI'nin tariflerinden (P18: kol, eller, kuşak, tilki postu, kol altında tilki;
// P43: üstte sapa benzer üç nesne, akbaba, akrep, kuş başı, yılan, başsız insan). Ayrıntı ve tam yer benim çizimim.
export interface Figur { id: string; ad: string; metin: string; /** Kutu, 0-1: x, y (yukarıdan), en, boy */ kutu: [number, number, number, number] }
export interface Yuz { id: 'bati' | 'on' | 'akbaba'; ad: string; en: number; boy: number; figurler: Figur[] }

export const yuzler: Record<Yuz['id'], Yuz> = {
  bati: {
    id: 'bati', ad: '18, geniş yüz', en: 2.2, boy: 5.5,
    figurler: [
      { id: 'kol', ad: 'Bükülmüş kol', metin: 'Omuzdan iniyor, dirsekte bükülüp öne uzanıyor. Bu taş bir beden: üstteki yatay parça baş.', kutu: [0.27, 0.24, 0.52, 0.3] },
      { id: 'tilki', ad: 'Tilki', metin: 'Kolun altında sıçrayan bir tilki. Kazı ekibi onu koltuğunun altında taşıyormuş gibi okuyor.', kutu: [0.3, 0.55, 0.42, 0.14] },
    ],
  },
  on: {
    id: 'on', ad: '18, dar ön yüz', en: 0.5, boy: 5.5,
    figurler: [
      { id: 'eller', ad: 'İki el', metin: 'Uzun parmaklar önde buluşuyor, karnın üstünde.', kutu: [0, 0.49, 1, 0.08] },
      { id: 'kusak', ad: 'Kuşak', metin: 'Ellerin altında tokalı bir kemer.', kutu: [0, 0.61, 1, 0.05] },
      { id: 'post', ad: 'Tilki postu', metin: 'Kemerden sarkan post: arka bacaklar ve kuyruk aşağıda.', kutu: [0.1, 0.665, 0.8, 0.165] },
    ],
  },
  akbaba: {
    id: 'akbaba', ad: '43, Akbaba Taşı', en: 1.6, boy: 3.4,
    figurler: [
      { id: 'sap', ad: 'Üç kulplu nesne', metin: 'Üstleri kemerli üç dikdörtgen, her birinin yanında bir hayvan. Ne oldukları bilinmiyor.', kutu: [0.1, 0.02, 0.8, 0.09] },
      { id: 'akbabaf', ad: 'Akbaba', metin: 'Kanadını kaldırmış; kanadın üstünde bir yuvarlak duruyor.', kutu: [0.05, 0.14, 0.62, 0.23] },
      { id: 'akrep', ad: 'Akrep', metin: 'Gövdenin ortasında, kıskaçları yukarıda.', kutu: [0.28, 0.44, 0.36, 0.26] },
      { id: 'kus', ad: 'Kuş başı ve boynu', metin: 'Akrebin altında başka bir kuşun yalnız başı ve boynu.', kutu: [0.24, 0.73, 0.3, 0.2] },
      { id: 'bassiz', ad: 'Başsız insan', metin: 'Sağ altta. Göbeklitepe’de bir taşa kazınmış çok az insandan biri ve başı yok.', kutu: [0.58, 0.76, 0.2, 0.18] },
    ],
  },
};

type C = CanvasRenderingContext2D;
const cizgi = (c: C, w: number, n: [number, number][], egri = true) => {
  c.lineWidth = w; c.beginPath(); c.moveTo(...n[0]);
  if (!egri || n.length < 3) n.slice(1).forEach((p) => c.lineTo(...p));
  else { for (let i = 1; i < n.length - 1; i++) { const [a, b] = [n[i], n[i + 1]]; const son = i === n.length - 2; c.quadraticCurveTo(a[0], a[1], son ? b[0] : (a[0] + b[0]) / 2, son ? b[1] : (a[1] + b[1]) / 2); } }
  c.stroke();
};
const dolu = (c: C, n: [number, number][]) => { c.beginPath(); n.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); };
const elips = (c: C, x: number, y: number, a: number, b: number, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };

/** Hayvan ve bedenler cm cinsinden çizilir: 1 birim = 1 cm. */
function ciz(c: C, id: Yuz['id']) {
  c.lineCap = 'round'; c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = '#fff';
  if (id === 'bati') {
    // Gövde x: 47,5-172,5; baş 0-120. Ön taraf sağda.
    cizgi(c, 13, [[86, 136], [80, 200], [84, 246], [100, 262]]);
    cizgi(c, 13, [[92, 254], [120, 268], [150, 282], [172, 288]]);
    for (let i = 0; i < 4; i++) cizgi(c, 3.4, [[156, 277 + i * 6], [173, 281 + i * 6]], false);
    // Kuşak yanda da sürüyor
    c.fillRect(47, 338, 126, 3); c.fillRect(47, 357, 126, 3);
    for (let x = 58; x < 170; x += 22) { cizgi(c, 3, [[x, 343], [x, 354]], false); cizgi(c, 3, [[x + 9, 343], [x + 9, 354]], false); cizgi(c, 3, [[x, 348.5], [x + 9, 348.5]], false); }
    // Tilki: sıçrıyor, başı öne (sağa)
    c.save(); c.translate(110, 0); c.translate(0, 306); c.rotate(-0.12); c.translate(-110, -306); c.translate(0, 8);
    elips(c, 108, 300, 24, 8.5, -0.05); elips(c, 128, 296, 10, 8.5);
    dolu(c, [[131, 289], [137, 281], [150, 285], [160, 291], [150, 295], [134, 301]]); dolu(c, [[137, 283], [137, 273], [144, 283]]); dolu(c, [[143, 284], [146, 274], [150, 285]]);
    cizgi(c, 5, [[128, 302], [140, 309], [146, 318]], false); cizgi(c, 4.5, [[122, 304], [131, 312], [136, 320]], false);
    cizgi(c, 5.5, [[90, 303], [80, 311], [70, 316]], false); cizgi(c, 4.5, [[94, 306], [88, 315], [78, 321]], false);
    cizgi(c, 9, [[86, 298], [72, 290], [60, 292], [52, 300]]);
    c.restore();
  } else if (id === 'on') {
    for (let i = 0; i < 5; i++) { cizgi(c, 3.6, [[0, 280 + i * 6.4], [21.5 - Math.abs(i - 1.5) * 1.6, 281 + i * 6]], false); cizgi(c, 3.6, [[50, 280 + i * 6.4], [28.5 + Math.abs(i - 1.5) * 1.6, 281 + i * 6]], false); }
    c.save(); c.translate(0, 14);
    c.fillRect(0, 324, 50, 3); c.fillRect(0, 343, 50, 3); c.fillRect(17, 328, 16, 14); c.globalCompositeOperation = 'destination-out'; c.fillRect(21, 331.5, 8, 7); c.globalCompositeOperation = 'source-over';
    cizgi(c, 3, [[7, 330], [7, 340]], false); cizgi(c, 3, [[43, 330], [43, 340]], false);
    dolu(c, [[12, 356], [38, 356], [36, 392], [30, 402], [20, 402], [14, 392]]);
    cizgi(c, 5, [[16, 390], [12, 408], [11, 424]], false); cizgi(c, 5, [[34, 390], [38, 408], [39, 424]], false); cizgi(c, 7, [[25, 398], [25, 416], [25, 436]]);
    c.restore();
  } else {
    // Baş x: 0-160, y: 0-80; gövde x: 35-125
    for (let i = 0; i < 3; i++) { const x = 24 + i * 42; c.lineWidth = 3.2; c.strokeRect(x, 20, 22, 14); c.beginPath(); c.arc(x + 11, 20, 8, Math.PI, 0); c.stroke(); elips(c, x + 30, 16, 5, 3); cizgi(c, 2, [[x + 28, 18], [x + 27, 25]], false); cizgi(c, 2, [[x + 32, 18], [x + 33, 25]], false); elips(c, x + 35, 12.5, 2.6, 2.4); }
    c.fillRect(16, 41, 126, 2.4);
    // Akbaba
    elips(c, 62, 92, 13, 20, 0.35); cizgi(c, 7, [[68, 76], [76, 66], [80, 60]]); elips(c, 82, 58, 6.5, 6); cizgi(c, 3.6, [[87, 58], [95, 60], [95, 67]]);
    dolu(c, [[54, 84], [38, 66], [14, 58], [10, 64], [18, 76], [32, 92], [50, 102]]); dolu(c, [[70, 86], [92, 82], [106, 92], [108, 102], [92, 98], [72, 102]]);
    cizgi(c, 4, [[58, 110], [54, 121], [60, 122]], false); cizgi(c, 4, [[68, 109], [70, 121], [76, 122]], false); elips(c, 24, 50.5, 6.4, 6.4);
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 4; i++) { cizgi(c, 1.6, [[20 + i * 7, 65 + i * 4], [27 + i * 7, 78 + i * 6]], false); cizgi(c, 1.6, [[80 + i * 7, 86 + i], [81 + i * 7, 98 + i]], false); } c.globalCompositeOperation = 'source-over';
    // Yılan, sağda
    cizgi(c, 4, [[112, 116], [118, 126], [108, 136], [117, 146], [108, 156], [114, 166]]);
    // Akrep
    elips(c, 72, 186, 10, 17); elips(c, 72, 168, 8, 6.5);
    cizgi(c, 4.5, [[78, 164], [92, 158], [90, 148]]); cizgi(c, 4.5, [[66, 164], [52, 158], [54, 148]]); elips(c, 91, 152, 4.5, 7, 0.2); elips(c, 53, 152, 4.5, 7, -0.2);
    for (let i = 0; i < 4; i++) { cizgi(c, 2.6, [[80, 176 + i * 6], [92, 173 + i * 8], [98, 181 + i * 8]], false); cizgi(c, 2.6, [[64, 176 + i * 6], [52, 173 + i * 8], [46, 181 + i * 8]], false); }
    cizgi(c, 6, [[72, 202], [73, 220], [84, 232], [96, 226], [96, 216]]); dolu(c, [[92, 217], [100, 217], [97, 208]]);
    // Kuş başı ve boynu
    cizgi(c, 11, [[46, 316], [46, 290], [56, 268], [62, 262]]); elips(c, 63, 259, 9, 7.6); dolu(c, [[69, 253], [88, 261], [69, 265]]);
    // Başsız insan
    dolu(c, [[100, 270], [117, 270], [114, 294], [103, 294]]); cizgi(c, 4, [[102, 272], [95, 284], [94, 294]], false); cizgi(c, 4, [[115, 272], [121, 261], [119, 252]], false); cizgi(c, 4.8, [[105, 293], [103, 306], [101, 317]], false); cizgi(c, 4.8, [[112, 293], [114, 306], [118, 315]], false);
  }
}

/** Yükseklik haritası (0-1). Kenarlar hafif yumuşak: taş yuvarlanmış durur. */
export function yukseklikHaritasi(y: Yuz, pikselCm: number): HTMLCanvasElement {
  const t = document.createElement('canvas'); t.width = Math.round(y.en * 100 * pikselCm); t.height = Math.round(y.boy * 100 * pikselCm);
  const c = t.getContext('2d')!; c.save(); c.scale(pikselCm, pikselCm); ciz(c, y.id); c.restore();
  const s = document.createElement('canvas'); s.width = t.width; s.height = t.height; const k = s.getContext('2d')!;
  k.fillStyle = '#000'; k.fillRect(0, 0, s.width, s.height); k.filter = `blur(${0.55 * pikselCm}px)`; k.drawImage(t, 0, 0); k.filter = 'none';
  return s;
}
