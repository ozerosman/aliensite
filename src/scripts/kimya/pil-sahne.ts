// Elektrokimyasal pil sahnesi: iki kap + çubuk + tuz köprüsü + ampul/voltmetre,
// elektrot yüzeyi yakın bakışı, 7 metal gerilim merdiveni ve E(t) gerilim eğrisi.
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';
import { Eksen, donguKur, renkler, tuvalHazirla, type Renkler } from '../sim';
import {
  METALLER,
  metalBilgi,
  pilAdim,
  pilKur,
  pilOlc,
  type MetalId,
  type PilDurum,
} from './pil';

const YAZI = '14px "JetBrains Mono Variable", ui-monospace, monospace';
const HIZ_CARPAN = 15000; // "Kullan" kipinde gerçek zamana göre hızlandırma katsayısı
const E_ELEKTRON = 1.602176634e-19; // C
const EN_COK_NOKTA = 360;
const UST_RAKAM = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
const KESIKLI = [5, 4];
const DUZ: number[] = [];

function ustYaz(n: number): string {
  const s = String(Math.abs(n));
  let out = n < 0 ? '⁻' : '';
  for (let i = 0; i < s.length; i++) out += UST_RAKAM[s.charCodeAt(i) - 48] ?? s[i];
  return out;
}

function trSayi(x: number, basamak = 2): string {
  const s = x.toFixed(basamak).replace('.', ',');
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

function trTam(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function derisimYaz(c: number): string {
  if (c >= 0.1) return `${trSayi(c, 2)} M`;
  if (c >= 0.001) return `${trSayi(c, 3)} M`;
  if (c >= 1e-6) return `${trSayi(c * 1e6, 1)} µM`;
  return '< 10⁻⁶ M';
}

function bilimsel(x: number): string {
  if (!(x > 0) || !Number.isFinite(x)) return '0';
  const us = Math.floor(Math.log10(x));
  const kats = x / 10 ** us;
  return `${trSayi(kats, 1)} × 10${ustYaz(us)}`;
}

/** Logaritmik kaydırıcı [-3, 0.301] → derişim [0,001 M, 2,0 M]. */
function kaydiricidanM(v: number): number {
  return Math.max(0.001, Math.min(2.0, 10 ** v));
}

function mdenKaydirici(c: number): number {
  return Math.max(-3, Math.min(0.301, Math.log10(Math.max(0.001, c))));
}

interface Kutu {
  x: number;
  y: number;
  w: number;
  h: number;
}

function kutuIcinde(px: number, py: number, k: Kutu): boolean {
  return px >= k.x && px <= k.x + k.w && py >= k.y && py <= k.y + k.h;
}

export function kur(kok: HTMLElement): void {
  const hucreTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="hucre"]')!;
  const hCtx = hucreTuval.getContext('2d')!;
  const yuzeyTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="yuzey"]')!;
  const yCtx = yuzeyTuval.getContext('2d')!;
  const merdivenTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="merdiven"]')!;
  const mCtx = merdivenTuval.getContext('2d')!;
  const egriTuval = kok.querySelector<HTMLCanvasElement>('[data-tuval="egri"]')!;
  const eCtx = egriTuval.getContext('2d')!;

  const solSec = kok.querySelector<HTMLSelectElement>('[data-m="sol"]')!;
  const sagSec = kok.querySelector<HTMLSelectElement>('[data-m="sag"]')!;
  const solCGirdi = kok.querySelector<HTMLInputElement>('[data-g="cSol"]')!;
  const sagCGirdi = kok.querySelector<HTMLInputElement>('[data-g="cSag"]')!;
  const solCCikti = kok.querySelector<HTMLOutputElement>('[data-o="cSol"]')!;
  const sagCCikti = kok.querySelector<HTMLOutputElement>('[data-o="cSag"]')!;

  const kopruBtn = kok.querySelector<HTMLButtonElement>('[data-is="kopru"]')!;
  const kullanBtn = kok.querySelector<HTMLButtonElement>('[data-is="kullan"]')!;
  const bastanBtn = kok.querySelector<HTMLButtonElement>('[data-is="bastan"]')!;

  const eEl = kok.querySelector<HTMLElement>('[data-s="E"]')!;
  const iEl = kok.querySelector<HTMLElement>('[data-s="I"]')!;
  const dgEl = kok.querySelector<HTMLElement>('[data-s="dG"]')!;
  const qEl = kok.querySelector<HTMLElement>('[data-s="Q"]')!;
  const tEl = kok.querySelector<HTMLElement>('[data-s="t"]')!;
  const uyariEl = kok.querySelector<HTMLElement>('[data-uyari]')!;

  let palet: Renkler = renkler(kok);
  let kullaniliyor = false;
  let faz = 0; // tel, tuz köprüsü ve yüzey parçacık animasyon fazı (akımla orantılı)

  // Tıklanabilir bölgeler (her çizimde güncellenir)
  let solCubukKutu: Kutu = { x: 0, y: 0, w: 0, h: 0 };
  let sagCubukKutu: Kutu = { x: 0, y: 0, w: 0, h: 0 };
  let kopruKutu: Kutu = { x: 0, y: 0, w: 0, h: 0 };
  let ustunde: 'sol' | 'sag' | 'kopru' | null = null;

  let durum: PilDurum = pilKur({
    solMetal: (solSec.value as MetalId) || 'Zn',
    sagMetal: (sagSec.value as MetalId) || 'Cu',
    solDerisim: kaydiricidanM(Number(solCGirdi.value)),
    sagDerisim: kaydiricidanM(Number(sagCGirdi.value)),
    disDirenc: 2.0,
    icDirenc: 0.5,
    kopruTakili: true,
  });

  // Gerilim-zaman geçmişi (saat cinsinden)
  let gecmisSaat: number[] = [0];
  let gecmisE: number[] = [pilOlc(durum).gerilimV];
  let sonKayitSaat = 0;
  const eEksen = new Eksen({ x: [0, 24], y: [0, 3.4], bosluk: [28, 14, 28, 46] });

  function bastanKur(koruKopru = true): void {
    const kopru = koruKopru ? durum.kopruTakili : true;
    durum = pilKur({
      solMetal: (solSec.value as MetalId) || 'Zn',
      sagMetal: (sagSec.value as MetalId) || 'Cu',
      solDerisim: kaydiricidanM(Number(solCGirdi.value)),
      sagDerisim: kaydiricidanM(Number(sagCGirdi.value)),
      disDirenc: 2.0,
      icDirenc: 0.5,
      kopruTakili: kopru,
    });
    gecmisSaat = [0];
    gecmisE = [pilOlc(durum).gerilimV];
    sonKayitSaat = 0;
    bilgileriGuncelle();
    ciz();
  }

  function bilgileriGuncelle(): void {
    const o = pilOlc(durum);
    solCCikti.textContent = derisimYaz(durum.solDerisim);
    sagCCikti.textContent = derisimYaz(durum.sagDerisim);
    eEl.textContent = `${trSayi(o.gerilimV, 4)} V`;
    iEl.textContent = `${trSayi(o.akimA, 3)} A`;
    dgEl.textContent = `${trSayi(o.deltaGKj, 1)} kJ/mol`;
    qEl.textContent = `${trSayi(durum.toplamYukC / 3600, 2)} Ah`;

    const saat = durum.zamanS / 3600;
    tEl.textContent = saat >= 1 ? `${trSayi(saat, 1)} sa` : `${trTam(durum.zamanS / 60)} dk`;

    kopruBtn.textContent = durum.kopruTakili ? 'Tuz köprüsü: takılı' : 'Tuz köprüsü: çıkarıldı';
    kopruBtn.setAttribute('aria-pressed', String(durum.kopruTakili));
    kullanBtn.textContent = kullaniliyor ? `Durdur (${trTam(HIZ_CARPAN)}×)` : `Kullan (${trTam(HIZ_CARPAN)}×)`;
    kullanBtn.setAttribute('aria-pressed', String(kullaniliyor));

    const mgVar = durum.solMetal === 'Mg' || durum.sagMetal === 'Mg';
    if (!durum.kopruTakili) {
      uyariEl.textContent = 'Tuz köprüsü kaldırıldı: akım durdu — kaplarda yük birikir.';
      uyariEl.hidden = false;
    } else if (o.gerilimV < 1e-4 && durum.zamanS > 0) {
      uyariEl.textContent = 'Pil tükendi: iki yarı hücre dengeye ulaştı, gerilim sıfıra indi.';
      uyariEl.hidden = false;
    } else if (mgVar) {
      uyariEl.textContent = 'Not: Magnezyum gerçekte suyla da tepkimeye girer; bu ideal hesapta su tepkimesi yok.';
      uyariEl.hidden = false;
    } else {
      uyariEl.hidden = true;
    }
  }

  function cozelRengi(id: MetalId, derisimM: number): string {
    const m = metalBilgi(id);
    if (!m.iyonRenk) return 'rgba(195, 215, 232, 0.09)';
    const [r, g, b] = m.iyonRenk;
    // Beer–Lambert benzeri doygunluk: 0,001 M neredeyse renksiz, 1 M belirgin
    const a = 0.05 + 0.56 * (1 - Math.exp(-1.15 * Math.max(0, derisimM)));
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
  }

  function cizHucre(): void {
    const [w, h] = tuvalHazirla(hucreTuval, hCtx);
    const o = pilOlc(durum);
    const mSol = metalBilgi(durum.solMetal);
    const mSag = metalBilgi(durum.sagMetal);

    const kapG = Math.min(180, w * 0.32);
    const kapY = Math.min(138, h * 0.52);
    const kapAlt = h - 34;
    const kapUst = kapAlt - kapY;
    const solKapX = w * 0.25 - kapG * 0.5;
    const sagKapX = w * 0.75 - kapG * 0.5;
    const siviUst = kapUst + kapY * 0.22;

    // 1. Çözeltiler (yalnız gerçekte renkli iyonlarda renk, koyuluk derişimle)
    hCtx.save();
    hCtx.fillStyle = cozelRengi(durum.solMetal, durum.solDerisim);
    hCtx.fillRect(solKapX + 2, siviUst, kapG - 4, kapAlt - siviUst - 2);
    hCtx.fillStyle = cozelRengi(durum.sagMetal, durum.sagDerisim);
    hCtx.fillRect(sagKapX + 2, siviUst, kapG - 4, kapAlt - siviUst - 2);

    // 2. Elektrot çubukları (kütleye bağlı incelip kalınlaşır, tıklayınca metal değişir)
    const temelCubukG = Math.max(16, Math.min(26, kapG * 0.16));
    const solOran = Math.max(0.32, Math.min(1.65, durum.solKutleG / Math.max(1, durum.solBasKutleG)));
    const sagOran = Math.max(0.32, Math.min(1.65, durum.sagKutleG / Math.max(1, durum.sagBasKutleG)));
    const solG = temelCubukG * solOran;
    const sagG = temelCubukG * sagOran;
    const cubukUst = kapUst - 24;
    const cubukAlt = kapAlt - 14;
    const solCubukX = solKapX + kapG * 0.34 - solG * 0.5;
    const sagCubukX = sagKapX + kapG * 0.66 - sagG * 0.5;

    solCubukKutu = { x: solCubukX - 10, y: cubukUst - 6, w: solG + 20, h: cubukAlt - cubukUst + 12 };
    sagCubukKutu = { x: sagCubukX - 10, y: cubukUst - 6, w: sagG + 20, h: cubukAlt - cubukUst + 12 };

    const cubukCiz = (x: number, g: number, renk: string, vurgulu: boolean) => {
      const gr = hCtx.createLinearGradient(x, 0, x + g, 0);
      gr.addColorStop(0, renk);
      gr.addColorStop(0.35, '#ffffff38');
      gr.addColorStop(1, renk);
      hCtx.fillStyle = renk;
      hCtx.fillRect(x, cubukUst, g, cubukAlt - cubukUst);
      hCtx.fillStyle = gr;
      hCtx.fillRect(x, cubukUst, g, cubukAlt - cubukUst);
      hCtx.strokeStyle = vurgulu ? palet.vurgu : 'rgba(255,255,255,0.35)';
      hCtx.lineWidth = vurgulu ? 2 : 1;
      hCtx.strokeRect(x, cubukUst, g, cubukAlt - cubukUst);
    };
    cubukCiz(solCubukX, solG, mSol.cubukRenk, ustunde === 'sol');
    cubukCiz(sagCubukX, sagG, mSag.cubukRenk, ustunde === 'sag');

    // 3. Cam kap çerçeveleri
    const kapCiz = (x: number) => {
      hCtx.strokeStyle = palet.soluk || '#9aa8b8';
      hCtx.lineWidth = 2;
      hCtx.beginPath();
      hCtx.moveTo(x, kapUst);
      hCtx.lineTo(x, kapAlt);
      hCtx.lineTo(x + kapG, kapAlt);
      hCtx.lineTo(x + kapG, kapUst);
      hCtx.stroke();

      // Sıvı yüzeyi çizgisi
      hCtx.strokeStyle = 'rgba(220,235,248,0.35)';
      hCtx.lineWidth = 1;
      hCtx.beginPath();
      hCtx.moveTo(x + 2, siviUst);
      hCtx.lineTo(x + kapG - 2, siviUst);
      hCtx.stroke();
    };
    kapCiz(solKapX);
    kapCiz(sagKapX);

    // 4. Tuz köprüsü (U-tüpü: takılıysa iki kaba dalar, kaldırılınca yukarıda silik)
    const kopruSolX = solKapX + kapG * 0.76;
    const kopruSagX = sagKapX + kapG * 0.24;
    const kopruTepeY = kapUst - (durum.kopruTakili ? 12 : 34);
    const kopruDalY = durum.kopruTakili ? siviUst + 36 : kapUst - 6;
    kopruKutu = {
      x: kopruSolX - 14,
      y: kopruTepeY - 12,
      w: kopruSagX - kopruSolX + 28,
      h: Math.max(40, kopruDalY - kopruTepeY + 18),
    };

    hCtx.save();
    hCtx.globalAlpha = durum.kopruTakili ? 0.92 : 0.32;
    hCtx.strokeStyle = ustunde === 'kopru' ? palet.vurgu : '#cfd3d7';
    hCtx.lineWidth = 14;
    hCtx.lineCap = 'round';
    hCtx.lineJoin = 'round';
    hCtx.beginPath();
    hCtx.moveTo(kopruSolX, kopruDalY);
    hCtx.lineTo(kopruSolX, kopruTepeY);
    hCtx.lineTo(kopruSagX, kopruTepeY);
    hCtx.lineTo(kopruSagX, kopruDalY);
    hCtx.stroke();

    hCtx.strokeStyle = 'rgba(28, 36, 44, 0.72)';
    hCtx.lineWidth = 9;
    hCtx.stroke();

    // Köprü içindeki iyon hareketi (katyon katota, anyon anota)
    if (durum.kopruTakili && o.akimA > 1e-4) {
      const yonKatot = o.katot === 'sag' ? 1 : -1;
      const gen = kopruSagX - kopruSolX;
      for (let k = 0; k < 4; k++) {
        const uKat = (((faz * 0.45 * yonKatot + k / 4) % 1) + 1) % 1;
        const uAny = (((-faz * 0.45 * yonKatot + (k + 0.5) / 4) % 1) + 1) % 1;
        hCtx.fillStyle = '#e8a848'; // K⁺ → katot
        hCtx.beginPath();
        hCtx.arc(kopruSolX + uKat * gen, kopruTepeY - 2, 3, 0, Math.PI * 2);
        hCtx.fill();
        hCtx.fillStyle = '#5fe0e0'; // NO₃⁻ → anot
        hCtx.beginPath();
        hCtx.arc(kopruSolX + uAny * gen, kopruTepeY + 2, 3, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
    hCtx.restore();

    // 5. Dış tel, ampul ve voltmetre (elektronik/lab sıcak amber-bakır-metal dili)
    const solTelX = solCubukX + solG * 0.5;
    const sagTelX = sagCubukX + sagG * 0.5;
    const telY = Math.max(30, cubukUst - 38);
    const ortaX = (solTelX + sagTelX) * 0.5;

    hCtx.strokeStyle = '#aeb4ba';
    hCtx.lineWidth = 2.6;
    hCtx.beginPath();
    hCtx.moveTo(solTelX, cubukUst);
    hCtx.lineTo(solTelX, telY);
    hCtx.lineTo(ortaX - 24, telY);
    hCtx.moveTo(ortaX + 24, telY);
    hCtx.lineTo(sagTelX, telY);
    hCtx.lineTo(sagTelX, cubukUst);
    hCtx.stroke();

    // Teldeki elektron akışı (anottan katota)
    if (o.akimA > 1e-4) {
      const yon = o.katot === 'sag' ? 1 : -1;
      const eSayi = 8;
      hCtx.fillStyle = palet.vurgu || '#5fe0e0';
      for (let k = 0; k < eSayi; k++) {
        const u = (((faz * yon + k / eSayi) % 1) + 1) % 1;
        const ex = solTelX + u * (sagTelX - solTelX);
        if (Math.abs(ex - ortaX) < 25) continue;
        hCtx.beginPath();
        hCtx.arc(ex, telY, 3.6, 0, Math.PI * 2);
        hCtx.fill();
      }
    }

    // Ortada ampul + voltmetre halkası (parlaklık güçle orantılı)
    const guc = o.ucGerilimV * o.akimA;
    const parlak = Math.min(1, guc / 0.8);
    if (parlak > 0.02) {
      const glow = hCtx.createRadialGradient(ortaX, telY, 3, ortaX, telY, 26 + parlak * 16);
      glow.addColorStop(0, `rgba(240, 178, 56, ${(0.55 * parlak).toFixed(2)})`);
      glow.addColorStop(1, 'rgba(240, 178, 56, 0)');
      hCtx.fillStyle = glow;
      hCtx.beginPath();
      hCtx.arc(ortaX, telY, 26 + parlak * 16, 0, Math.PI * 2);
      hCtx.fill();
    }
    hCtx.fillStyle = parlak > 0.04 ? `rgba(245, 204, 92, ${(0.25 + 0.7 * parlak).toFixed(2)})` : 'rgba(180,190,200,0.14)';
    hCtx.strokeStyle = parlak > 0.04 ? '#e9a23a' : '#8a95a2';
    hCtx.lineWidth = 1.8;
    hCtx.beginPath();
    hCtx.arc(ortaX, telY, 17, 0, Math.PI * 2);
    hCtx.fill();
    hCtx.stroke();

    // Filament çizgisi
    hCtx.strokeStyle = parlak > 0.04 ? '#fff3c4' : '#7b838a';
    hCtx.lineWidth = 1.6;
    hCtx.beginPath();
    hCtx.moveTo(ortaX - 7, telY + 5);
    hCtx.lineTo(ortaX - 3, telY - 4);
    hCtx.lineTo(ortaX + 3, telY - 4);
    hCtx.lineTo(ortaX + 7, telY + 5);
    hCtx.stroke();

    // 6. Etiketler (≥ 14px)
    hCtx.font = YAZI;
    hCtx.textAlign = 'center';
    hCtx.textBaseline = 'bottom';
    hCtx.fillStyle = palet.metin;
    hCtx.fillText(`${trSayi(o.gerilimV, 2)} V · ${o.akimA > 1e-4 ? (o.katot === 'sag' ? 'e⁻ →' : '← e⁻') : 'akım yok'}`, ortaX, telY - 20);

    // Anot / Katot ve çubuk kütle farkı
    const solRol = o.gerilimV < 1e-5 ? 'denge' : o.anot === 'sol' ? 'anot (−)' : 'katot (+)';
    const sagRol = o.gerilimV < 1e-5 ? 'denge' : o.anot === 'sag' ? 'anot (−)' : 'katot (+)';
    const solDm = durum.solKutleG - durum.solBasKutleG;
    const sagDm = durum.sagKutleG - durum.sagBasKutleG;

    hCtx.textBaseline = 'top';
    hCtx.fillStyle = palet.metin;
    hCtx.fillText(`${mSol.id} · ${solRol}`, solKapX + kapG * 0.5, kapAlt + 6);
    hCtx.fillText(`${mSag.id} · ${sagRol}`, sagKapX + kapG * 0.5, kapAlt + 6);

    hCtx.textBaseline = 'bottom';
    hCtx.fillStyle = palet.soluk;
    const solDmYazi = Math.abs(solDm) >= 0.05 ? ` (${solDm >= 0 ? '+' : ''}${trSayi(solDm, 1)} g)` : '';
    const sagDmYazi = Math.abs(sagDm) >= 0.05 ? ` (${sagDm >= 0 ? '+' : ''}${trSayi(sagDm, 1)} g)` : '';
    hCtx.fillText(`${mSol.iyonAd}${solDmYazi}`, solKapX + kapG * 0.5, kapAlt - 6);
    hCtx.fillText(`${mSag.iyonAd}${sagDmYazi}`, sagKapX + kapG * 0.5, kapAlt - 6);

    // Tuz köprüsü etiketi
    hCtx.textBaseline = 'top';
    hCtx.fillStyle = palet.soluk;
    hCtx.fillText(durum.kopruTakili ? 'tuz köprüsü' : 'köprü çıkarıldı', (kopruSolX + kopruSagX) * 0.5, kopruTepeY + 10);

    hCtx.restore();
  }

  function cizYuzey(): void {
    const [w, h] = tuvalHazirla(yuzeyTuval, yCtx);
    const o = pilOlc(durum);
    const mAno = metalBilgi(o.anot === 'sol' ? durum.solMetal : durum.sagMetal);
    const mKat = metalBilgi(o.katot === 'sol' ? durum.solMetal : durum.sagMetal);
    const cAno = o.anot === 'sol' ? durum.solDerisim : durum.sagDerisim;
    const cKat = o.katot === 'sol' ? durum.solDerisim : durum.sagDerisim;

    const yari = w * 0.5;
    const sinirXSol = yari * 0.36;
    const sinirXSag = yari + yari * 0.64;

    yCtx.save();

    // Sol yarı: ANOT yüzeyi (metal solda, çözelti sağda — atom e⁻ bırakıp çözeltiye geçer)
    yCtx.fillStyle = cozelRengi(mAno.id, cAno);
    yCtx.fillRect(sinirXSol, 30, yari - sinirXSol - 4, h - 54);
    yCtx.fillStyle = mAno.cubukRenk;
    yCtx.globalAlpha = 0.85;
    yCtx.fillRect(8, 30, sinirXSol - 8, h - 54);
    yCtx.globalAlpha = 1;

    // Sağ yarı: KATOT yüzeyi (çözelti solda, metal sağda — iyon e⁻ alıp çubuğa oturur)
    yCtx.fillStyle = cozelRengi(mKat.id, cKat);
    yCtx.fillRect(yari + 4, 30, sinirXSag - (yari + 4), h - 54);
    yCtx.fillStyle = mKat.cubukRenk;
    yCtx.globalAlpha = 0.85;
    yCtx.fillRect(sinirXSag, 30, w - sinirXSag - 8, h - 54);
    yCtx.globalAlpha = 1;

    // Orta ayırıcı
    yCtx.strokeStyle = palet.cizgi;
    yCtx.lineWidth = 1;
    yCtx.beginPath();
    yCtx.moveTo(yari, 8);
    yCtx.lineTo(yari, h - 24);
    yCtx.stroke();

    // Metal kafes atomları (sabit sıra)
    const kafesCiz = (xBas: number, xBit: number, renk: string) => {
      yCtx.fillStyle = renk;
      yCtx.strokeStyle = 'rgba(0,0,0,0.35)';
      yCtx.lineWidth = 1;
      for (let yy = 44; yy < h - 34; yy += 18) {
        for (let xx = xBas + 10; xx < xBit - 6; xx += 18) {
          yCtx.beginPath();
          yCtx.arc(xx, yy, 5.5, 0, Math.PI * 2);
          yCtx.fill();
          yCtx.stroke();
        }
      }
    };
    kafesCiz(8, sinirXSol, mAno.cubukRenk);
    kafesCiz(sinirXSag, w - 8, mKat.cubukRenk);

    // Hareketli atom/iyon ve elektron parçacıkları (hız akımla orantılı; akım yoksa durur)
    const etkin = o.akimA > 1e-4;
    const taneSayi = 4;
    for (let k = 0; k < taneSayi; k++) {
      const u = etkin ? (faz * 0.75 + k / taneSayi) % 1 : (k + 0.3) / taneSayi;
      const satirY = 46 + ((k * 23) % Math.max(24, h - 86));

      // Anot: yüzeyden kopup çözeltiye açılan iyon + çubuktan yukarı çıkan elektron
      const anoIyonX = sinirXSol + u * (yari - sinirXSol - 18);
      yCtx.fillStyle = '#e8a848';
      yCtx.beginPath();
      yCtx.arc(anoIyonX, satirY, 5, 0, Math.PI * 2);
      yCtx.fill();

      const anoEX = sinirXSol - 12;
      const anoEY = satirY - u * (satirY - 34);
      yCtx.fillStyle = palet.vurgu || '#5fe0e0';
      yCtx.beginPath();
      yCtx.arc(anoEX, anoEY, 3, 0, Math.PI * 2);
      yCtx.fill();

      // Katot: çözeltiden yüzeye yürüyen iyon + yukarıdan inen elektron
      const katIyonX = yari + 14 + u * (sinirXSag - yari - 18);
      yCtx.fillStyle = '#e8a848';
      yCtx.beginPath();
      yCtx.arc(katIyonX, satirY, 5, 0, Math.PI * 2);
      yCtx.fill();

      const katEX = sinirXSag + 12;
      const katEY = 34 + u * (satirY - 34);
      yCtx.fillStyle = palet.vurgu || '#5fe0e0';
      yCtx.beginPath();
      yCtx.arc(katEX, katEY, 3, 0, Math.PI * 2);
      yCtx.fill();
    }

    // Başlıklar ve ölçek notu (≥ 14px; dar tuvalde kısa yazım)
    yCtx.font = YAZI;
    yCtx.textBaseline = 'top';
    yCtx.fillStyle = palet.metin;
    const dar = yari < 235;
    if (o.gerilimV < 1e-5) {
      yCtx.fillText(`Sol (${mAno.id} · denge)`, 10, 8);
      yCtx.fillText(`Sağ (${mKat.id} · denge)`, yari + 10, 8);
    } else {
      yCtx.fillText(
        dar ? `Anot: ${mAno.id} → ${mAno.iyonAd}` : `Anot (${mAno.id} → ${mAno.iyonAd} + ${mAno.n}e⁻)`,
        10,
        8,
      );
      yCtx.fillText(
        dar ? `Katot: ${mKat.iyonAd} → ${mKat.id}` : `Katot (${mKat.iyonAd} + ${mKat.n}e⁻ → ${mKat.id})`,
        yari + 10,
        8,
      );
    }

    // Gördüğün her tane kaç gerçek iyon?
    yCtx.textBaseline = 'bottom';
    yCtx.fillStyle = palet.soluk;
    if (etkin) {
      const cizilenHiz = Math.max(0.25, 0.75 * taneSayi * (0.45 + 1.8 * o.akimA));
      const gercekIyonSn = o.akimA / (mAno.n * E_ELEKTRON);
      const taneBasina = gercekIyonSn / cizilenHiz;
      yCtx.fillText(
        w < 460
          ? `1 tane ≈ ${bilimsel(taneBasina)} iyon`
          : `Yakın bakış: gördüğün her tane ≈ ${bilimsel(taneBasina)} iyon`,
        10,
        h - 4,
      );
    } else {
      yCtx.fillText('Yakın bakış: akım yok (net geçiş durdu)', 10, h - 4);
    }
    yCtx.restore();
  }

  function cizMerdiven(): void {
    const [w, h] = tuvalHazirla(merdivenTuval, mCtx);
    const o = pilOlc(durum);
    const ust = 50;
    const alt = h - 14;
    const eMin = -2.6;
    const eMax = 1.05;
    const py = (e: number) => alt - ((e - eMin) / (eMax - eMin)) * (alt - ust);

    const eksenX = Math.min(72, w * 0.28);

    mCtx.save();
    mCtx.font = YAZI;
    mCtx.textBaseline = 'top';
    mCtx.fillStyle = palet.metin;
    mCtx.fillText('Gerilim merdiveni (E°)', 10, 8);

    // Basamak farkı özeti başlığın hemen altında (Mg ile hiç çakışmaz)
    mCtx.fillStyle = palet.vurgu || '#5fe0e0';
    const nernstFark = Math.abs(o.gerilimV - o.e0V) > 0.004;
    mCtx.fillText(
      nernstFark ? `ΔE°=${trSayi(o.e0V, 2)} V · E=${trSayi(o.gerilimV, 2)} V` : `ΔE° = ${trSayi(o.e0V, 3)} V`,
      10,
      26,
    );

    // Dikey omurga ve 0 V çizgisi
    mCtx.strokeStyle = palet.cizgi;
    mCtx.lineWidth = 1.5;
    mCtx.beginPath();
    mCtx.moveTo(eksenX, ust);
    mCtx.lineTo(eksenX, alt);
    mCtx.stroke();

    const ySifir = py(0);
    mCtx.setLineDash(KESIKLI);
    mCtx.beginPath();
    mCtx.moveTo(eksenX - 10, ySifir);
    mCtx.lineTo(w - 10, ySifir);
    mCtx.stroke();
    mCtx.setLineDash(DUZ);

    // İki seçili metal arasındaki basamak farkı oku
    const mSol = metalBilgi(durum.solMetal);
    const mSag = metalBilgi(durum.sagMetal);
    const y1 = py(mSol.e0);
    const y2 = py(mSag.e0);
    const okX = Math.max(18, eksenX - 20);
    if (Math.abs(y2 - y1) > 4) {
      mCtx.strokeStyle = palet.vurgu || '#5fe0e0';
      mCtx.lineWidth = 2.5;
      mCtx.beginPath();
      mCtx.moveTo(okX, y1);
      mCtx.lineTo(okX, y2);
      mCtx.stroke();
      mCtx.fillStyle = palet.vurgu || '#5fe0e0';
      mCtx.fillRect(okX - 5, y1 - 1, 10, 2);
      mCtx.fillRect(okX - 5, y2 - 1, 10, 2);
    }

    // 7 metal basamağı (etiket çakışmasını önlemek için küçük itme)
    const konumlar = METALLER.map((m) => ({ m, y: py(m.e0), ey: py(m.e0) }));
    for (let k = konumlar.length - 2; k >= 0; k--) {
      if (konumlar[k].ey - konumlar[k + 1].ey < 17) {
        konumlar[k].ey = Math.min(alt - 4, konumlar[k + 1].ey + 17);
      }
    }

    mCtx.textBaseline = 'middle';
    for (const k of konumlar) {
      const secSol = k.m.id === durum.solMetal;
      const secSag = k.m.id === durum.sagMetal;
      const secili = secSol || secSag;
      mCtx.strokeStyle = secili ? (palet.vurgu || '#5fe0e0') : palet.soluk;
      mCtx.lineWidth = secili ? 2.5 : 1.2;
      mCtx.beginPath();
      mCtx.moveTo(eksenX - 6, k.y);
      mCtx.lineTo(eksenX + 10, k.y);
      mCtx.stroke();

      mCtx.fillStyle = secili ? palet.metin : palet.soluk;
      const isaret = secSol && secSag ? ' (×2)' : secSol ? ' · sol' : secSag ? ' · sağ' : '';
      const vStr = `${k.m.e0 >= 0 ? '+' : ''}${trSayi(k.m.e0, 2)} V`;
      mCtx.fillText(`${k.m.id} ${vStr}${isaret}`, eksenX + 14, k.ey);
    }

    mCtx.restore();
  }

  function cizEgri(): void {
    const [w, h] = tuvalHazirla(egriTuval, eCtx);
    const sonSaat = gecmisSaat[gecmisSaat.length - 1] ?? 0;
    const xUst = sonSaat > 0 ? Math.max(0.25, sonSaat * 1.15) : 12;
    let yUst = 1.6;
    for (let i = 0; i < gecmisE.length; i++) {
      if (gecmisE[i] > yUst - 0.2) yUst = Math.ceil((gecmisE[i] + 0.3) * 2) / 2;
    }

    eEksen.x = [0, xUst];
    eEksen.y = [0, yUst];
    eEksen.boyut(w, h);

    eCtx.save();
    // Yatay kılavuz ve eksen
    eCtx.strokeStyle = palet.cizgi;
    eCtx.lineWidth = 1;
    eCtx.beginPath();
    eCtx.moveTo(eEksen.sol, eEksen.ust);
    eCtx.lineTo(eEksen.sol, eEksen.alt);
    eCtx.lineTo(eEksen.sag, eEksen.alt);
    eCtx.stroke();

    eCtx.font = YAZI;
    eCtx.fillStyle = palet.metin;
    eCtx.textBaseline = 'top';
    eCtx.fillText(`Gerilim E(t) · ${trTam(HIZ_CARPAN)}× hızlı`, eEksen.sol, 6);

    // Y ekseni işaretleri
    eCtx.fillStyle = palet.soluk;
    eCtx.textAlign = 'right';
    eCtx.textBaseline = 'middle';
    eCtx.fillText('0 V', eEksen.sol - 6, eEksen.alt);
    eCtx.fillText(`${trSayi(yUst, 1)} V`, eEksen.sol - 6, eEksen.ust + 4);

    // X ekseni son süre etiketi (dakika veya saat)
    eCtx.textAlign = 'right';
    eCtx.textBaseline = 'top';
    const xEtiket = xUst < 1 ? `${trTam(xUst * 60)} dk` : `${trSayi(xUst, xUst < 10 ? 1 : 0)} sa`;
    eCtx.fillText(xEtiket, eEksen.sag, eEksen.alt + 4);

    // Eğri çizimi
    if (gecmisSaat.length >= 2) {
      eCtx.strokeStyle = palet.vurgu || '#5fe0e0';
      eCtx.lineWidth = 2.2;
      eCtx.beginPath();
      for (let i = 0; i < gecmisSaat.length; i++) {
        const px = eEksen.px(gecmisSaat[i]);
        const py = eEksen.py(gecmisE[i]);
        if (i === 0) eCtx.moveTo(px, py);
        else eCtx.lineTo(px, py);
      }
      eCtx.stroke();
    } else if (gecmisSaat.length === 1) {
      eCtx.fillStyle = palet.vurgu || '#5fe0e0';
      eCtx.beginPath();
      eCtx.arc(eEksen.px(0), eEksen.py(gecmisE[0]), 4, 0, Math.PI * 2);
      eCtx.fill();
    }

    eCtx.restore();
  }

  function ciz(): void {
    cizHucre();
    cizYuzey();
    cizMerdiven();
    cizEgri();
  }

  function sonrakiMetal(id: MetalId): MetalId {
    const idx = METALLER.findIndex((m) => m.id === id);
    return METALLER[(idx + 1) % METALLER.length].id;
  }

  function tuvalKonum(e: PointerEvent): [number, number] {
    const r = hucreTuval.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  const onPointerMove = (e: PointerEvent) => {
    const [px, py] = tuvalKonum(e);
    const yeni: 'sol' | 'sag' | 'kopru' | null = kutuIcinde(px, py, solCubukKutu)
      ? 'sol'
      : kutuIcinde(px, py, sagCubukKutu)
        ? 'sag'
        : kutuIcinde(px, py, kopruKutu)
          ? 'kopru'
          : null;
    if (yeni !== ustunde) {
      ustunde = yeni;
      hucreTuval.style.cursor = yeni ? 'pointer' : 'default';
      cizHucre();
    }
  };

  const onPointerLeave = () => {
    if (ustunde !== null) {
      ustunde = null;
      hucreTuval.style.cursor = 'default';
      cizHucre();
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    const [px, py] = tuvalKonum(e);
    if (kutuIcinde(px, py, solCubukKutu)) {
      solSec.value = sonrakiMetal(durum.solMetal);
      bastanKur();
    } else if (kutuIcinde(px, py, sagCubukKutu)) {
      sagSec.value = sonrakiMetal(durum.sagMetal);
      bastanKur();
    } else if (kutuIcinde(px, py, kopruKutu)) {
      durum.kopruTakili = !durum.kopruTakili;
      bilgileriGuncelle();
      ciz();
    }
  };

  hucreTuval.addEventListener('pointermove', onPointerMove);
  hucreTuval.addEventListener('pointerleave', onPointerLeave);
  hucreTuval.addEventListener('pointerdown', onPointerDown);

  const onMetalDegis = () => bastanKur();
  const onDeriDegis = () => bastanKur();
  const onKopru = () => {
    durum.kopruTakili = !durum.kopruTakili;
    bilgileriGuncelle();
    ciz();
  };
  const onKullan = () => {
    if (!kullaniliyor && pilOlc(durum).gerilimV < 1e-5) return;
    kullaniliyor = !kullaniliyor;
    bilgileriGuncelle();
  };
  const onBastan = () => {
    kullaniliyor = false;
    solCGirdi.value = String(mdenKaydirici(1.0));
    sagCGirdi.value = String(mdenKaydirici(1.0));
    bastanKur(false);
  };

  solSec.addEventListener('change', onMetalDegis);
  sagSec.addEventListener('change', onMetalDegis);
  solCGirdi.addEventListener('input', onDeriDegis);
  sagCGirdi.addEventListener('input', onDeriDegis);
  kopruBtn.addEventListener('click', onKopru);
  kullanBtn.addEventListener('click', onKullan);
  bastanBtn.addEventListener('click', onBastan);

  const dongu = donguKur({
    eleman: kok,
    adim: (dt) => {
      if (document.hidden || !animAcik() || document.documentElement.dataset.anim === 'kapali') return;
      const adimDt = Math.min(dt, 0.05);
      let o = pilOlc(durum);

      if (kullaniliyor && durum.kopruTakili && o.akimA > 1e-6) {
        o = pilAdim(durum, adimDt * HIZ_CARPAN);
        const saat = durum.zamanS / 3600;
        if (saat - sonKayitSaat >= Math.max(0.02, saat * 0.015) || o.gerilimV < 1e-4) {
          gecmisSaat.push(saat);
          gecmisE.push(o.gerilimV);
          sonKayitSaat = saat;
          if (gecmisSaat.length > EN_COK_NOKTA) {
            gecmisSaat = gecmisSaat.filter((_, idx) => idx % 2 === 0 || idx === gecmisSaat.length - 1);
            gecmisE = gecmisE.filter((_, idx) => idx % 2 === 0 || idx === gecmisE.length - 1);
          }
        }
        if (o.gerilimV < 1e-5) {
          kullaniliyor = false;
        }
        bilgileriGuncelle();
      }

      if (o.akimA > 1e-4) {
        faz = (faz + adimDt * (0.45 + 1.8 * o.akimA)) % 1000;
        ciz();
      } else if (kullaniliyor) {
        ciz();
      }
    },
  });

  const onResize = () => ciz();
  window.addEventListener('resize', onResize);
  ayarDegisince(() => {
    palet = renkler(kok);
    ciz();
  });

  bilgileriGuncelle();
  ciz();

  ayrilirkenYap(() => {
    dongu.durdur();
    window.removeEventListener('resize', onResize);
    hucreTuval.removeEventListener('pointermove', onPointerMove);
    hucreTuval.removeEventListener('pointerleave', onPointerLeave);
    hucreTuval.removeEventListener('pointerdown', onPointerDown);
    solSec.removeEventListener('change', onMetalDegis);
    sagSec.removeEventListener('change', onMetalDegis);
    solCGirdi.removeEventListener('input', onDeriDegis);
    sagCGirdi.removeEventListener('input', onDeriDegis);
    kopruBtn.removeEventListener('click', onKopru);
    kullanBtn.removeEventListener('click', onKullan);
    bastanBtn.removeEventListener('click', onBastan);
  });
}
