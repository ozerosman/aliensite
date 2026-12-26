// KESİNTİSİZ YAKINLAŞMA (v0.54.0). Katlar tek bir dünyada iç içe durur: her katın çizimi, bir sonraki katın yerini gösteren
// bir dikdörtgen taşır. Kamera katın tamamından o dikdörtgene logaritmik olarak iner; kesme yok, yeni kat dikdörtgenin
// içinde belirir. Her katta ölçek çubuğu ve gerçek ölçü yazılıdır. Yerel koordinat: x ∈ [−A/2, A/2], y ∈ [−1/2, 1/2], birim = katın yüksekliği.
import { donguKur, tuvalKur, arayuzKur, renkleriOku, azHareket, MONO, type Renkler, type Arayuz } from './ortak.ts';

export interface Bakis { px: number; A: number; t: number; R: Renkler }
export interface Kat {
  ad: string;
  /** Katın tamamının gerçek yüksekliği, ölçek yazısı için ("30 mm"). */
  yukseklik: string;
  /** Ölçek çubuğu: yerel uzunluk ve yazısı. */
  cubuk: { yerel: number; ad: string };
  /** Bir sonraki katın bu katta durduğu yer: merkez (cx, cy) ve oran s (alt katın yüksekliği / bu katın yüksekliği). */
  hedef?: { cx: number; cy: number; s: number; ad?: string };
  ciz(c: CanvasRenderingContext2D, P: Bakis): void;
}

const yumus = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

export interface YakinAyar {
  katlar: Kat[];
  adim?: (dt: number, t: number) => void;
  kontrol?: (U: Arayuz, git: (z: number) => void) => void;
  ad: string;
  baslangic?: number;
}

export function yakinlasmaKur(kok: HTMLElement, a: YakinAyar) {
  const R = renkleriOku(kok), U = arayuzKur(kok), T = tuvalKur(U.tuval());
  T.cv.style.height = '520px';
  T.cv.setAttribute('aria-label', `${a.ad}: kartın üstünden en alt kata kesintisiz yakınlaşma`);
  const L = a.katlar.length;
  let z = a.baslangic ?? 0, hedefZ = z, t = 0;
  const bz = U.kaydirici('Yakınlık', 0, L - 1, 0.001, z, () => `${Math.max(1, Math.min(L, Math.floor(z) + 1))}. kat`, (v) => { z = hedefZ = v; });
  const git = (v: number) => { hedefZ = Math.max(0, Math.min(L - 1, v)); };
  const bIn = U.dugme('İçine in ▶', () => git(hedefZ >= L - 1 - 1e-3 ? 0 : L - 1));
  U.dugme('Bir kat yaklaş', () => git(Math.floor(z + 1e-6) + 1));
  U.dugme('Bir kat uzaklaş', () => git(Math.ceil(z - 1e-6) - 1));
  a.kontrol?.(U, git);
  const kat = U.sonuc('Şu an');
  const ol = U.sonuc('Bu katın boyu');
  const not = U.not();

  T.cv.addEventListener('keydown', (e) => {
    if (e.key === '+' || e.key === 'ArrowUp') { git(Math.floor(z + 1e-6) + 1); e.preventDefault(); }
    if (e.key === '-' || e.key === 'ArrowDown') { git(Math.ceil(z - 1e-6) - 1); e.preventDefault(); }
  });
  let tut = 0;
  T.cv.addEventListener('pointerdown', (e) => { tut = e.clientY; T.cv.setPointerCapture(e.pointerId); });
  T.cv.addEventListener('pointermove', (e) => { if (e.buttons) { z = hedefZ = Math.max(0, Math.min(L - 1, z + (tut - e.clientY) / 260)); tut = e.clientY; bz.ayarla(z); } });

  const matris = (k: number) => {
    // katın kendi çerçevesinde kamera: (m, tx, ty) → ekran = (tx,ty) + m·yerel
    const u = z - k, s = a.katlar[k].hedef?.s ?? 1, h = a.katlar[k].hedef ?? { cx: 0, cy: 0, s: 1 };
    const Z = Math.pow(s, -u), o = Math.abs(1 - s) < 1e-9 ? 0 : (1 - Math.pow(s, u)) / (1 - s);
    const m = T.h * Z;
    return { m, tx: T.w / 2 - h.cx * o * m, ty: T.h / 2 - h.cy * o * m, u };
  };

  const ciz = () => {
    const { c, w, h } = T, A = w / h;
    c.clearRect(0, 0, w, h);
    const k = Math.max(0, Math.min(L - 2, Math.floor(z)));
    const base = matris(k);
    const R2 = R;
    const derin = (j: number, m: number) => {
      const kt = a.katlar[j];
      c.save();
      kt.ciz(c, { px: 1 / m, A, t, R });
      const hd = kt.hedef;
      const al = j + 1 < L ? yumus((z - j) / 0.55) : 0;
      if (hd && hd.s * m > 3) {
        c.strokeStyle = R2.sonuc; c.lineWidth = (1 / m) * 2; c.setLineDash([6 / m, 4 / m]); c.globalAlpha = 1 - al;
        c.strokeRect(hd.cx - (hd.s * A) / 2, hd.cy - hd.s / 2, hd.s * A, hd.s); c.setLineDash([]); c.globalAlpha = 1;
      }
      if (hd && al > 0.001 && hd.s * m > 3) {
        c.save();
        c.beginPath(); c.rect(hd.cx - (hd.s * A) / 2, hd.cy - hd.s / 2, hd.s * A, hd.s); c.clip();
        c.globalAlpha = al; c.fillStyle = '#050911'; c.fillRect(hd.cx - hd.s * A, hd.cy - hd.s, 2 * hd.s * A, 2 * hd.s);
        c.translate(hd.cx, hd.cy); c.scale(hd.s, hd.s);
        derin(j + 1, m * hd.s);
        c.restore();
      }
      c.restore();
    };
    c.save(); c.translate(base.tx, base.ty); c.scale(base.m, base.m);
    derin(k, base.m);
    c.restore();
    // --- ekran üstü: kat adı ve ölçek çubuğu, iki katın geçişinde çapraz solar
    const m2 = base.m * (a.katlar[k].hedef?.s ?? 1);
    const f = yumus(z - k);
    const yaz = (j: number, m: number, al: number) => {
      if (al < 0.02) return;
      const kt = a.katlar[j];
      c.save(); c.globalAlpha = al; c.font = MONO; c.textBaseline = 'alphabetic';
      c.fillStyle = 'rgba(5,9,17,.72)'; c.fillRect(10, 10, 340, 26);
      c.fillStyle = R.vurgu; c.textAlign = 'left'; c.fillText(`${j + 1}/${L} · ${kt.ad} · boy ${kt.yukseklik}`, 18, 28);
      const bw = Math.min(kt.cubuk.yerel * m, w * 0.45);
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(18, h - 24); c.lineTo(18 + bw, h - 24); c.moveTo(18, h - 30); c.lineTo(18, h - 18); c.moveTo(18 + bw, h - 30); c.lineTo(18 + bw, h - 18); c.stroke();
      c.fillStyle = '#fff'; c.fillText(kt.cubuk.ad, 18 + bw + 10, h - 20);
      c.restore();
    };
    yaz(k, base.m, 1 - f);
    yaz(k + 1, m2, f);
    const dk = Math.round(z);
    kat.yaz(`${dk + 1}. kat: ${a.katlar[dk].ad}`);
    ol.yaz(a.katlar[dk].yukseklik);
    void not;
    void bIn;
  };

  const d = donguKur({
    eleman: kok,
    otomatik: true,
    adim(dt) {
      t += dt;
      if (Math.abs(hedefZ - z) > 1e-4) {
        const v = azHareket() ? 99 : 0.55 * dt; // saniyede yarım kat: gözün izleyebileceği hız; azaltılmış harekette anında
        z += Math.sign(hedefZ - z) * Math.min(v, Math.abs(hedefZ - z));
        bz.ayarla(z);
      }
      a.adim?.(dt, t);
      ciz();
    },
  });
  void d;
  return { U, T, R, git, not };
}

// ---- ortak kat çizimleri (üç parçanın katları aynı DIP-8 gövdesinden başlar) ----
export const mm = (x: number, yuk: number) => x / yuk;

/** 1. kat: kart. Çerçeve yüksekliği 30 mm. DIP-8 gövde 9,81 × 6,35 mm, pim aralığı 2,54 mm, sıra aralığı 7,62 mm. */
export function kartCiz(c: CanvasRenderingContext2D, P: Bakis, ad: string, pinler: string[], digerleri: 'op' | 'karsi' | '555') {
  const { A, px, R } = P, F = 30; // mm
  c.fillStyle = '#0b2418'; c.fillRect(-A / 2, -0.5, A, 1);
  // bakır yollar ve çevre parçalar: bağlam
  c.strokeStyle = '#2f6b4a'; c.lineWidth = 0.7 / F; c.lineCap = 'round';
  for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(-A / 2, i * 0.13); c.lineTo(-0.3, i * 0.13 + 0.03 * Math.sign(i)); c.moveTo(0.3, i * 0.13 + 0.03 * Math.sign(i)); c.lineTo(A / 2, i * 0.13); c.stroke(); }
  const dir = (x: number, y: number, w: number, hh: number, et: string) => { c.fillStyle = '#1c1f26'; c.fillRect(x, y, w, hh); c.strokeStyle = '#555'; c.lineWidth = px; c.strokeRect(x, y, w, hh); c.fillStyle = R.soluk; c.font = `${px * 11}px ${MONO.split('px ')[1]}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(et, x + w / 2, y + hh / 2); };
  void dir;
  const dR = (x: number, y: number, et: string) => { c.fillStyle = '#c9a36a'; c.fillRect(x, y, 5 / F, 1.9 / F); c.fillStyle = R.soluk; c.font = `${px * 11}px ui-monospace, monospace`; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(et, x + 2.5 / F, y + 2.4 / F); };
  if (digerleri === 'op') { dR(-0.85, -0.25, 'Rg'); dR(-0.85, 0.2, 'Rf'); dR(0.55, 0.1, 'C'); }
  if (digerleri === 'karsi') { dR(-0.85, -0.25, 'Rp'); dR(-0.85, 0.2, 'Rh'); dR(0.55, 0.1, 'R'); }
  if (digerleri === '555') { dR(-0.85, -0.25, 'Ra'); dR(-0.85, 0.2, 'Rb'); dR(0.55, 0.1, 'C'); }
  // gövde
  const bw = 9.81 / F, bh = 6.35 / F;
  c.fillStyle = '#16181d'; c.beginPath(); c.roundRect(-bw / 2, -bh / 2, bw, bh, 0.3 / F); c.fill();
  c.strokeStyle = '#3a3f4a'; c.lineWidth = px * 1.2; c.stroke();
  c.fillStyle = '#0b0c10'; c.beginPath(); c.arc(-bw / 2, 0, 0.9 / F, -Math.PI / 2, Math.PI / 2); c.fill(); // çentik
  c.fillStyle = '#9aa0ac'; c.beginPath(); c.arc(-bw / 2 + 1.5 / F, bh / 2 - 1.3 / F, 0.35 / F, 0, 7); c.fill(); // pin 1 noktası
  c.fillStyle = '#d7dbe3'; c.font = `${Math.min(1.7 / F, P.px * 26)}px ui-monospace, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ad, 0.3 / F, -0.7 / F);
  c.font = `${Math.min(0.9 / F, P.px * 12)}px ui-monospace, monospace`; c.fillStyle = '#7d8493'; c.fillText('DIP-8 · 9,81 × 6,35 mm', 0.3 / F, 1.4 / F);
  // pimler: alt sıra 1–4 soldan sağa, üst sıra 8–5 soldan sağa
  for (let i = 0; i < 4; i++) {
    const x = (-3.81 + i * 2.54) / F;
    for (const [y0, no] of [[bh / 2, i + 1], [-bh / 2, 8 - i]] as [number, number][]) {
      const alt = y0 > 0;
      c.fillStyle = '#b9bdc6'; c.fillRect(x - 0.25 / F, alt ? y0 : y0 - 1.6 / F, 0.5 / F, 1.6 / F);
      c.fillStyle = R.metin; c.font = `${Math.min(0.8 / F, P.px * 12)}px ui-monospace, monospace`; c.textAlign = 'center'; c.textBaseline = alt ? 'top' : 'bottom';
      c.fillText(`${no} ${pinler[no - 1]}`, x, alt ? y0 + 1.9 / F : y0 - 1.9 / F);
    }
  }
}

/** 2. kat: paketin içi. Çerçeve yüksekliği 8 mm. Kurşun çerçeve, yonga yastığı, bağlantı telleri (gerçekte 25 µm; burada okunsun diye kalın). */
export function paketIciCiz(c: CanvasRenderingContext2D, P: Bakis, ad: string) {
  const { A, px, R } = P, F = 8;
  c.fillStyle = '#10131a'; c.fillRect(-A / 2, -0.5, A, 1);
  const bw = 9.81 / F, bh = 6.35 / F;
  c.fillStyle = 'rgba(70,60,45,.35)'; c.beginPath(); c.roundRect(-bw / 2, -bh / 2, bw, bh, 0.25 / F); c.fill();
  c.strokeStyle = '#6d6252'; c.lineWidth = px * 1.4; c.stroke();
  // kurşun çerçeve: bakır
  c.fillStyle = '#c28a52';
  for (let i = 0; i < 4; i++) {
    const x = (-3.81 + i * 2.54) / F;
    for (const alt of [true, false]) {
      const y = alt ? bh / 2 : -bh / 2;
      c.fillRect(x - 0.25 / F, alt ? y - 1.9 / F : y - 0.6 / F, 0.5 / F, 2.5 / F); // dışa uzanan pim + içeri girinti
      c.fillRect(x - 0.5 / F, alt ? y - 1.9 / F : y + 1.3 / F, 1 / F, 0.6 / F); // tel yastığı
    }
  }
  c.fillStyle = '#a97a49'; c.fillRect(-1.1 / F, -0.9 / F, 2.2 / F, 1.8 / F); // yonga yastığı
  // yonga
  c.fillStyle = '#35507a'; c.fillRect(-0.8 / F, -0.5 / F, 1.6 / F, 1.0 / F);
  c.strokeStyle = '#7fa0d6'; c.lineWidth = px; c.strokeRect(-0.8 / F, -0.5 / F, 1.6 / F, 1.0 / F);
  // bağlantı telleri (8): yonga kenarından tel yastıklarına
  c.strokeStyle = '#ffd27a'; c.lineWidth = Math.max(px * 1.5, 0.05 / F);
  for (let i = 0; i < 4; i++) {
    const x = (-3.81 + i * 2.54) / F, xd = (-0.6 + i * 0.4) / F;
    c.beginPath(); c.moveTo(xd, 0.5 / F); c.quadraticCurveTo((x + xd) / 2, 0.2 / F, x, bh / 2 - 1.6 / F); c.stroke();
    c.beginPath(); c.moveTo(xd, -0.5 / F); c.quadraticCurveTo((x + xd) / 2, -0.2 / F, x, -bh / 2 + 1.6 / F); c.stroke();
  }
  c.fillStyle = R.soluk; c.font = `${Math.min(0.38 / F, P.px * 12)}px ui-monospace, monospace`; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillText('epoksi gövde', -bw / 2 + 0.3 / F, -bh / 2 + 0.4 / F);
  c.fillText('bakır kurşun çerçeve', -3.8 / F, bh / 2 - 0.5 / F);
  c.fillStyle = '#ffd27a'; c.fillText('bağlantı teli (gerçekte 25 µm, burada kalın çizildi)', 0.5 / F, -0.95 / F - 0.9 / F);
  c.fillStyle = '#9fc0ff'; c.fillText(`${ad} yongası ≈ 1,6 × 1,0 mm`, 0.95 / F, 0.0);
}
