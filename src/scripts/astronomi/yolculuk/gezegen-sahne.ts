// GEZEGEN SAHNELERİ (v0.39.1): Jüpiter, Satürn, Mars.
//  gazSiviSahnesi   : gaz → sıvı geçişinin neden keskin olmadığı (P–T düzlemi + yoğunluk)
//  seyrekCekirdek   : "seyrelmiş çekirdek" bir YORUM; sert çekirdekle yan yana şema
//  metalDinamo      : sıvı metalik hidrojen ve manyetik alanın doğduğu yer (şematik)
//  helyumSahnesi    : Satürn'de helyum yağmuru (MODEL)
//  marsSahnesi      : çekirdek ± 40 km, manto, kabuğun iki yorumu
//  marsDeprem       : InSight'ın gerçek uzak depremleri ile ışın hesabı
//  gazNereden       : gaz devinde "nereden biliyoruz": sismometre yok, kütleçekim ve halka dalgaları
import type { Baglam } from './sahneler.ts';
import { RENK, type Sahne } from './gunes-sahne.ts';
import { yaz, ok, not, bos } from './dunya-sahne.ts';
import { izle, golgeBul, MARS_MODEL, type Yol } from './dalga.ts';
import type { Profil } from './profil.ts';
import { sayiTr } from './kiyas.ts';

const MADDE_RENK = ['', '', '', '', '', '#b4682a', '#6a3a1a', '#3a2c28', '#8a7fa8', '#9fb4c8', '#c9a77a'];

function kaydirici(b0: Baglam, ad: string, min: number, max: number, adim: number, ilk: number, goster: (v: number) => string, degisti: (v: number) => void): () => void {
  const kayd = document.createElement('label'); kayd.style.cssText = 'display:flex;align-items:center;gap:8px;font:11px var(--yazi-hud);color:var(--soluk)';
  const gir = document.createElement('input'); gir.type = 'range'; gir.min = String(min); gir.max = String(max); gir.step = String(adim); gir.value = String(ilk); gir.style.width = '170px';
  const deg = document.createElement('span'); deg.style.minWidth = '92px';
  const guncelle = () => { deg.textContent = goster(+gir.value); degisti(+gir.value); b0.istek(); };
  gir.addEventListener('input', guncelle); guncelle();
  kayd.append(document.createTextNode(ad + ' '), gir, deg); b0.dugmeler.append(kayd);
  return () => kayd.remove();
}
function dugme(b0: Baglam, ad: string, tikla: () => void): () => void {
  const d = document.createElement('button'); d.type = 'button'; d.className = 'dugme'; d.textContent = ad;
  d.addEventListener('click', () => { tikla(); b0.istek(); }); b0.dugmeler.append(d);
  return () => d.remove();
}

// ───────────────── gaz → sıvı: P–T düzlemi ─────────────────
// H2 buhar basıncı eğrisi: ln P = a − b/T, üçlü nokta (13,8 K; 7,04 kPa) ve kritik noktadan (33,2 K; 1,3 MPa) geçen KABA eğri (kritik değerler genel laboratuvar değerleri).
const BH = Math.log(1.3e6 / 7040) / (1 / 13.8 - 1 / 33.2), AH = Math.log(7040) + BH / 13.8;
const buharP = (T: number) => Math.exp(AH - BH / T);
export function gazSiviSahnesi(b0: Baglam): Sahne {
  const p0 = b0.profil;
  const T1 = p0.ornekle(1, 'dis').T;
  let T1k = Math.round(T1);
  const yok: (() => void)[] = [];
  yok.push(kaydirici(b0, '1 bar sıcaklığı', 15, 175, 1, T1k, (v) => `${v} K${Math.abs(v - T1) < 1.5 ? ' (gerçek)' : ' (düşünce deneyi)'}`, (v) => { T1k = v; }));
  // modelin gerçek adyabatı
  const gercek: [number, number][] = [];
  for (let i = 0; i <= 160; i++) { const r = 1 - 0.7 * (i / 160) ** 1.6; const o = p0.ornekle(r, 'dis'); gercek.push([o.P, o.T]); }
  // yoğunluğun sıvı H2'nin kaynama yoğunluğunu (70,8 kg/m³) aştığı yer
  let rYog = 0.9, Pyog = 0, Tyog = 0;
  for (let i = 0; i <= 4000; i++) { const r = 1 - (0.5 * i) / 4000; const o = p0.ornekle(r, 'dis'); if (o.rho >= 70.8) { rYog = r; Pyog = o.P; Tyog = o.T; break; } }
  const derinYog = (1 - rYog) * p0.R;
  const lx = (P: number) => Math.log10(P), ly = (T: number) => Math.log10(T);
  return {
    adim() {},
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), w = Math.min(560, sag - sol - 20), h = Math.min(330, b.h - 330), x0 = sol + 40, y0 = 90;
      const X = (P: number) => x0 + ((lx(P) - 3) / (13 - 3)) * w, Y = (T: number) => y0 + h - ((ly(T) - ly(10)) / (ly(5e4) - ly(10))) * h;
      cx.fillStyle = 'rgba(8,9,26,0.82)'; cx.fillRect(x0, y0, w, h); cx.strokeStyle = 'rgba(232,236,255,0.25)'; cx.lineWidth = 1; cx.strokeRect(x0, y0, w, h);
      yaz(cx, 'BASINÇ (Pa, log)', x0 + w / 2, y0 + h + 28, RENK.soluk, 'center', 10); yaz(cx, 'T (K, log)', x0 - 6, y0 - 8, RENK.soluk, 'left', 10);
      for (const e of [3, 5, 7, 9, 11, 13]) { const x = X(10 ** e); yaz(cx, `10^${e}`, x, y0 + h + 13, RENK.soluk, 'center', 9); }
      for (const T of [10, 100, 1000, 10000]) { const y = Y(T); cx.strokeStyle = 'rgba(232,236,255,0.1)'; cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(x0 + w, y); cx.stroke(); yaz(cx, String(T), x0 - 5, y + 3, RENK.soluk, 'right', 9); }
      // sıvı bölgesi (buhar eğrisinin solunda/üstünde: yüksek P, düşük T)
      cx.strokeStyle = RENK.cam; cx.lineWidth = 2; cx.beginPath();
      for (let T = 13.8; T <= 33.2; T += 0.2) { const x = X(buharP(T)), y = Y(T); T === 13.8 ? cx.moveTo(x, y) : cx.lineTo(x, y); } cx.stroke();
      cx.fillStyle = RENK.cam; cx.beginPath(); cx.arc(X(1.3e6), Y(33.2), 4, 0, 7); cx.fill();
      yaz(cx, 'kritik nokta (≈ 33 K, ≈ 1,3 MPa)', X(1.3e6) + 8, Y(33.2) + 14, RENK.cam, 'left', 10);
      yaz(cx, 'buhar eğrisi (kaba)', X(2e4), Y(14) + 12, RENK.cam, 'left', 10);
      yaz(cx, 'SIVI', X(2e7), Y(14), RENK.soluk, 'left', 11); yaz(cx, 'GAZ', X(3e4), Y(300), RENK.soluk, 'left', 11);
      // düşünce deneyi adyabatı
      let kesti = false, Pk = 0;
      const farkli = Math.abs(T1k - T1) > 1.5;
      cx.strokeStyle = RENK.gul; cx.lineWidth = 1.6; cx.setLineDash([5, 4]); cx.beginPath();
      for (let i = 0; i <= 200 && farkli; i++) {
        const P = 1e5 * 10 ** ((i / 200) * 7.2), T = T1k * (P / 1e5) ** 0.286, x = X(P), y = Y(T);
        if (!kesti && T < 33.2 && P < 1.3e6 && P > buharP(T)) { kesti = true; Pk = P; }
        i ? cx.lineTo(x, y) : cx.moveTo(x, y);
      }
      if (farkli) cx.stroke(); cx.setLineDash([]);
      // gerçek model
      cx.strokeStyle = RENK.altin; cx.lineWidth = 2.4; cx.beginPath();
      gercek.forEach(([P, T], i) => { const x = X(P), y = Y(T); i ? cx.lineTo(x, y) : cx.moveTo(x, y); }); cx.stroke();
      yaz(cx, `${p0.ad}: model adyabatı`, X(2e9), Y(T1 * 3) + 24, RENK.altin, 'left', 10);
      if (farkli) yaz(cx, 'kesikli: 1 bar sıcaklığı kaydırıcıdaki gibi olsaydı', X(2e5), Y(T1k * 6) - 2, RENK.gul, 'left', 10);
      // yoğunluk eşiği noktası
      cx.fillStyle = '#0a0a1c'; cx.strokeStyle = RENK.altin; cx.lineWidth = 2; cx.beginPath(); cx.arc(X(Pyog), Y(Tyog), 5, 0, 7); cx.fill(); cx.stroke();
      yaz(cx, 'ρ = 70,8 kg/m³ burada', X(Pyog) + 9, Y(Tyog) + 14, RENK.altin, 'left', 10);
      // yazı
      const tx = x0 + w + 20, tw = sag - tx; let y = 100;
      const sat = (s: string, r = RENK.metin, bo = 11) => { yaz(cx, s, tx, y, r, 'left', bo); y += bo + 5; };
      if (tw > 200) {
        sat('GAZ NEREDE SIVI OLUR?', RENK.cam, 12); y += 4;
        sat(`1 bar: ${Math.round(T1)} K, kritik nokta 33 K.`, RENK.metin);
        sat('Sıcaklık kritik noktanın üstünde kalır;', RENK.metin);
        sat('eğri buhar eğrisini hiç kesmez.', RENK.metin); y += 4;
        sat('Kesmeyen yolda "kaynama" yoktur:', RENK.metin);
        sat('yoğunluk basınçla sürekli artar.', RENK.metin); y += 4;
        sat(`Yoğunluk sıvı H2 kaynama yoğunluğunu`, RENK.altin);
        sat(`${sayiTr(derinYog, 3)} km derinde (${sayiTr(Pyog / 1e5, 3)} bar, ${sayiTr(Tyog, 3)} K) aşar.`, RENK.altin);
        sat('Orada hiçbir şey olmaz (◐ MODEL).', RENK.soluk); y += 8;
        if (kesti) { sat('Düşünce deneyi:', RENK.gul, 12); sat(`1 bar'da ${T1k} K olsa, ${sayiTr(Pk / 1e5, 2)} bar`, RENK.gul); sat('dolayında eğri çizgiyi keser:', RENK.gul); sat('keskin bir sıvı yüzey olurdu.', RENK.gul); }
        else { sat('Kaydırıcıyı 20 K altına indir:', RENK.soluk); sat('eğri kaynama çizgisini keser,', RENK.soluk); sat('keskin yüzey bu durumda çıkar.', RENK.soluk); }
        y += 6; sat('Kritik nokta değerleri ve buhar eğrisi', RENK.soluk, 10); sat('kaba laboratuvar değerleri (○ TAHMİN).', RENK.soluk, 10);
      }
    },
    yokEt() { yok.forEach((f) => f()); },
  };
}

// ───────────────── seyrelmiş çekirdek ─────────────────
export function seyrekCekirdekSahnesi(b0: Baglam): Sahne {
  const p0 = b0.profil;
  const e0 = p0.katmanlar[0].dis;
  let e = e0;
  const yok = [kaydirici(b0, 'çekirdeğin yayıldığı yarıçap', 0.1, 0.65, 0.01, e0, (v) => `${sayiTr(v, 2)} R`, (v) => { e = v; })];
  return {
    adim() {},
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), Rp = Math.min(130, (sag - sol) * 0.18), my = 290, mx1 = sol + Rp + 40, mx2 = mx1 + 2 * Rp + 70;
      const z = (cxm: number, ad: string, sert: boolean) => {
        const g = cx.createRadialGradient(cxm, my, 0, cxm, my, Rp);
        g.addColorStop(0, sert ? '#c9a77a' : 'rgba(190,160,235,0.95)'); g.addColorStop(sert ? 0.12 : Math.min(1, e), sert ? '#c9a77a' : 'rgba(190,160,235,0.0)');
        g.addColorStop(sert ? 0.1201 : Math.min(1, e + 0.001), sert ? 'rgba(201,167,122,0)' : 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = 'rgba(8,9,26,0.72)'; cx.beginPath(); cx.arc(cxm, my, Rp + 3, 0, 7); cx.fill();
        cx.fillStyle = 'rgba(159,180,200,0.22)'; cx.beginPath(); cx.arc(cxm, my, Rp, 0, 7); cx.fill();
        cx.fillStyle = g; cx.beginPath(); cx.arc(cxm, my, Rp, 0, 7); cx.fill();
        cx.strokeStyle = 'rgba(232,236,255,0.4)'; cx.lineWidth = 1; cx.beginPath(); cx.arc(cxm, my, Rp, 0, 7); cx.stroke();
        yaz(cx, ad, cxm, my + Rp + 22, RENK.metin, 'center', 12);
      };
      z(mx1, 'sert çekirdek (eski tablo)', true); z(mx2, 'seyrelmiş çekirdek (yorum)', false);
      yaz(cx, `ağır elementlerin yayıldığı yarıçap: ${sayiTr(e, 2)} R`, mx2, my + Rp + 38, RENK.altin, 'center', 11);
      cx.strokeStyle = RENK.altin; cx.setLineDash([4, 4]); cx.beginPath(); cx.arc(mx2, my, Math.min(1, e) * Rp, 0, 7); cx.stroke(); cx.setLineDash([]);
      const tx = mx2 + Rp + 30, y0 = 90;
      const metin = ['Ağır elementler (kaya, buz) hidrojen–helyuma', 'karışık, merkeze doğru çoğalan bir gradyan mı,', 'yoksa küçük, sert bir çekirdek mi?'];
      void tx; void y0; void metin;
      not(b, [
        [`${p0.ad}: seyrelmiş çekirdek bir YORUMDUR (◐ MODEL, ölçülen değil).`],
        ['Doğrudan ölçülen şey, uzaktan yapılan kütleçekim alanı ölçümüdür.'],
        p0.id === 'jupiter'
          ? ['Juno: kütleçekim alanının J4, J6 gibi terimleri sert, küçük çekirdekle iyi uyuşmuyor; 0,3–0,5 R yayılmış bir dağılım daha iyi uyuyor.']
          : ['Cassini: halkalardaki dalgalar gezegenin titreşim kiplerini gösteriyor; bunlar merkezde ~0,6 R’ye yayılmış, kararlı katmanlı bir bölgeye uyuyor.'],
        ['Kaydırıcı çekirdeğin ne kadar yayıldığını gösterir; gradyanın biçimi bilinmiyor, çizim şematiktir.'],
      ], 215, 78, Math.min(820, bos(b).sag - 215));
    },
    yokEt() { yok.forEach((f) => f()); },
  };
}

// ───────────────── sıvı metalik hidrojen ve dinamo ─────────────────
export function metalDinamoSahnesi(b0: Baglam): Sahne {
  const p0 = b0.profil;
  const k = p0.katmanlar.find((q) => q.malzeme === 9)!;
  let t = 0;
  return {
    adim(dt) { t += dt; },
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), mx = (sol + sag) / 2, my = b.h * 0.52, Rp = Math.min(130, b.h * 0.2);
      cx.fillStyle = 'rgba(8,9,26,0.62)'; cx.beginPath(); cx.arc(mx, my, Rp, 0, 7); cx.fill();
      cx.fillStyle = 'rgba(159,180,200,0.28)'; cx.beginPath(); cx.arc(mx, my, Rp * k.dis, 0, 7); cx.moveTo(mx + Rp * k.ic, my); cx.arc(mx, my, Rp * k.ic, 0, 7, true); cx.fill('evenodd');
      cx.strokeStyle = 'rgba(232,236,255,0.4)'; cx.lineWidth = 1; cx.beginPath(); cx.arc(mx, my, Rp, 0, 7); cx.stroke();
      cx.strokeStyle = 'rgba(159,180,200,0.8)'; cx.beginPath(); cx.arc(mx, my, Rp * k.dis, 0, 7); cx.stroke(); cx.beginPath(); cx.arc(mx, my, Rp * k.ic, 0, 7); cx.stroke();
      // iletken kabuk içinde, dönme eksenine paralel akış sütunları (hızlı dönen akışkan): ok yönleri karşılıklı
      for (const f of [-1, 1].flatMap((sg) => [0.2, 0.45, 0.7, 0.92].map((q) => sg * (k.ic + (k.dis - k.ic) * q)))) {
        const x = mx + f * Rp * 1.0, rr = Rp * k.dis, yarim = Math.sqrt(Math.max(0, rr * rr - (f * Rp) ** 2));
        const yon = (Math.round(f * 100) % 2 === 0 ? 1 : -1) * Math.sign(f);
        ok(cx, x, my + yon * yarim * 0.8, x, my - yon * yarim * 0.8, yon > 0 ? RENK.altin : RENK.cam, 2.3, 8);
      }
      // şematik dipol alanı
      cx.lineWidth = 1.5;
      for (const L of [1.7, 2.5, 3.5]) for (const yon of [-1, 1]) {
        const th0 = Math.asin(Math.sqrt(1 / L)), nk = (th: number): [number, number] => { const r = L * Math.sin(th) ** 2 * Rp; return [mx + yon * r * Math.sin(th), my - r * Math.cos(th)]; };
        cx.strokeStyle = RENK.gul; cx.beginPath(); for (let th = th0; th <= Math.PI - th0 + 1e-6; th += 0.03) { const [x, y] = nk(th); th === th0 ? cx.moveTo(x, y) : cx.lineTo(x, y); } cx.stroke();
        const [x1, y1] = nk(Math.PI / 2), [x0, y0] = nk(Math.PI / 2 + 0.06); ok(cx, x0, y0, x1, y1, RENK.metin, 1.4, 7);
      }
      cx.strokeStyle = 'rgba(232,236,255,0.25)'; cx.setLineDash([3, 4]); cx.beginPath(); cx.moveTo(mx, my - Rp * 1.15 - 4); cx.lineTo(mx, my + Rp * 1.15 + 4); cx.stroke(); cx.setLineDash([]);
      yaz(cx, 'dönme ekseni', mx, my - Rp * 1.3 - 6, RENK.soluk, 'center', 10);
      yaz(cx, 'sıvı metalik hidrojen', mx, my - Rp * k.dis - 6, RENK.cam, 'center', 10); yaz(cx, 'seyrelmiş çekirdek', mx, my + 3, RENK.soluk, 'center', 10);
      not(b, [
        [`Sıvı metalik hidrojen: ~1 Mbar üstünde hidrojen elektrik iletir (◐ MODEL; sınır keskin değil).`],
        ['İletken akışkanın akışı ve gezegenin dönmesi manyetik alanı üretir (dinamo). Alan, gezegenin dışında ölçülür (● ÖLÇÜLEN).'],
        ['Akış oklarının biçimi bir model çizimi; gerçek alan dipol değildir (Juno ölçümü), çizgiler şematiktir.'],
      ], 215, 78, Math.min(820, bos(b).sag - 215));
      void t;
    },
    yokEt() {},
  };
}

// ───────────────── Satürn: helyum yağmuru ─────────────────
export function helyumSahnesi(b0: Baglam): Sahne {
  const p0 = b0.profil;
  const k = p0.katmanlar.find((q) => q.malzeme === 9)!;
  const ust = p0.ornekle(k.dis, 'dis'), alt = p0.ornekle(k.ic, 'dis');
  // yukarıdan aşağı sınır ile merkez arası ∫ g dr (J/kg): damlanın batarken en çok verebileceği enerji (üst sınır)
  let E = 0; const N = 400;
  for (let i = 0; i < N; i++) { const r = k.ic + ((i + 0.5) / N) * (k.dis - k.ic); E += (p0.ornekle(r, 'dis').g ?? 0) * ((k.dis - k.ic) * p0.R * 1000) / N; }
  let t = 0;
  const damla = Array.from({ length: 34 }, (_, i) => ({ x: ((i * 0.6180339) % 1), faz: ((i * 0.37) % 1), v: 0.5 + 0.5 * ((i * 0.71) % 1) }));
  return {
    adim(dt) { t += dt; },
    ciz(b, donuk) {
      const cx = b.cx, { sol, sag } = bos(b), px = sol + 20, pw = 260, py = 90, ph = Math.min(330, b.h - 330);
      const g = cx.createLinearGradient(0, py, 0, py + ph); g.addColorStop(0, '#2a3a52'); g.addColorStop(1, '#6a5a8a');
      cx.fillStyle = g; cx.fillRect(px, py, pw, ph); cx.strokeStyle = 'rgba(232,236,255,0.3)'; cx.strokeRect(px, py, pw, ph);
      yaz(cx, 'dışa doğru (üst)', px + pw + 8, py + 10, RENK.soluk, 'left', 10); yaz(cx, 'merkeze doğru (alt)', px + pw + 8, py + ph, RENK.soluk, 'left', 10);
      const tt = donuk ? 0 : t;
      for (const d of damla) {
        const f = (d.faz + tt * 0.08 * d.v) % 1, y = py + f * ph, x = px + 14 + d.x * (pw - 28);
        const yaricap = 1.6 + 3.4 * f; // damlalar batarken birleşip büyür (şematik)
        const solma = f > 0.88 ? 1 - (f - 0.88) / 0.12 : 1;
        cx.globalAlpha = 0.9 * solma; cx.fillStyle = '#ffe9a8'; cx.beginPath(); cx.arc(x, y, yaricap, 0, 7); cx.fill(); cx.globalAlpha = 1;
        if (f < 0.4) { cx.strokeStyle = 'rgba(255,233,168,0.6)'; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(x, y - yaricap - 2); cx.lineTo(x, y - yaricap - 9); cx.stroke(); }  // düşen damlanın izi
      }
      cx.fillStyle = 'rgba(8,9,26,0.8)'; cx.fillRect(px, py + ph - 24, pw, 24); yaz(cx, 'derinde ısınınca damlalar yeniden çözünür (model)', px + pw / 2, py + ph - 8, RENK.soluk, 'center', 10);
      const tx = px + pw + 150; let y = py + 6; if (sag - tx > 250) { cx.fillStyle = RENK.zemin; cx.beginPath(); cx.roundRect(tx - 12, py - 12, Math.min(430, sag - tx + 12), 275, 8); cx.fill(); y = py + 10; } const sat = (s: string, r = RENK.metin, bo = 11) => { yaz(cx, s, tx, y, r, 'left', bo); y += bo + 5; };
      if (sag - tx > 250) {
        sat('HELYUM YAĞMURU (◐ MODEL)', RENK.cam, 12); y += 3;
        sat(`Bölge: ${sayiTr(ust.P / 1e9, 3)} – ${sayiTr(alt.P / 1e9, 3)} GPa, ${sayiTr(ust.T, 3)} – ${sayiTr(alt.T, 3)} K`, RENK.soluk, 10); y += 4;
        sat('Neden batar? Bu basınçta helyum hidrojende', RENK.metin); sat('çözünmez, damlaya ayrılır. Damla çevredeki', RENK.metin); sat('hidrojenden yoğundur, o yüzden aşağı düşer.', RENK.metin); y += 6;
        sat('Gezegen neden “fazla” sıcak?', RENK.altin, 12);
        sat('Satürn aldığı güneş ışığının kabaca 1,8 katını yayar', RENK.metin); sat('(● ÖLÇÜLEN). Yalnız soğuyarak bu ışıma, gezegenin', RENK.metin); sat('yaşıyla tutmuyor. Düşen damla çekim enerjisini', RENK.metin); sat('ısıya çevirir: önerilen açıklama bu (◐ MODEL).', RENK.metin); y += 6;
        sat(`Bölgeyi baştan sona düşen 1 kg için sınır: ${sayiTr(E / 1e6, 3)} MJ`, RENK.altin);
        sat('(∫ g dr). Gerçek ısı bundan çok daha küçük:', RENK.soluk, 10); sat('damla yalnız çevreden ne kadar yoğunsa o kadarını verir.', RENK.soluk, 10); y += 6;
        sat('Kanıt değil, tutarlı bir model: Satürn’ün', RENK.soluk, 10); sat('içinde yağmur gözlenmedi.', RENK.soluk, 10);
      }
    },
    yokEt() {},
  };
}

// ───────────────── Mars: çekirdek, manto, kabuk ─────────────────
export function marsSahnesi(b0: Baglam): Sahne {
  const p0 = b0.profil;
  const m = b0.konum.katman.malzeme;
  let kabuk39 = true;
  const yok: (() => void)[] = [];
  if (m === 7) yok.push(dugme(b0, 'Kabuk yorumunu değiştir (20 / 39 km)', () => { kabuk39 = !kabuk39; }));
  return {
    adim() {},
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), Rp = Math.min(135, b.h * 0.2), mx = sol + Rp + 40, my = 235;
      const rC = p0.katmanlar[0].dis * Rp, rK = (1 - (kabuk39 ? 39 : 20) / p0.R) * Rp;
      cx.fillStyle = MADDE_RENK[7]; cx.beginPath(); cx.arc(mx, my, Rp, 0, 7); cx.fill();
      cx.fillStyle = MADDE_RENK[6]; cx.beginPath(); cx.arc(mx, my, rK, 0, 7); cx.fill();
      cx.fillStyle = MADDE_RENK[5]; cx.beginPath(); cx.arc(mx, my, rC, 0, 7); cx.fill();
      // çekirdek yarıçapı ± 40 km: belirsizlik bandı
      const bant = (40 / p0.R) * Rp;
      cx.strokeStyle = RENK.gul; cx.lineWidth = Math.max(3, bant * 2); cx.globalAlpha = 0.28; cx.beginPath(); cx.arc(mx, my, rC, 0, 7); cx.stroke(); cx.globalAlpha = 1;
      cx.strokeStyle = 'rgba(232,236,255,0.4)'; cx.lineWidth = 1; cx.beginPath(); cx.arc(mx, my, Rp, 0, 7); cx.stroke();
      yaz(cx, 'çekirdek 1830 ± 40 km', mx, my + 4, '#0a0a1c', 'center', 10);
      yaz(cx, 'manto', mx, my - rC - 12, RENK.metin, 'center', 10);
      const tx = mx + Rp + 40; let y = 100; const sat = (s: string, r = RENK.metin, bo = 11) => { yaz(cx, s, tx, y, r, 'left', bo); y += bo + 5; };
      if (sag - tx > 260) {
        cx.fillStyle = RENK.zemin; cx.beginPath(); cx.roundRect(tx - 14, 82, Math.min(440, sag - tx + 10), m === 7 ? 345 : 215, 8); cx.fill();
        if (m === 5) {
          sat('ÇEKİRDEK (● ÖLÇÜLEN)', RENK.cam, 12); y += 3;
          sat('InSight, çekirdekten yansıyan S dalgasını (ScS) kaydetti.', RENK.metin); sat('Yarıçap 1830 ± 40 km, yoğunluk 5,7–6,3 g/cm³.', RENK.metin);
          sat('Beklenenden büyük ve hafif: demirin yanında', RENK.metin); sat('kükürt gibi hafif element de olmalı.', RENK.metin); y += 6;
          sat('Çekirdeğin sıvı olduğu: S dalgasını yansıtması', RENK.soluk, 10); sat('ve gelgit ölçümleri.', RENK.soluk, 10); y += 4;
          sat('Mars’ın bugün küresel manyetik alanı yok;', RENK.soluk, 10); sat('kabuktaki kalıntı manyetizma eski bir dinamoya işaret eder.', RENK.soluk, 10);
        } else if (m === 6) {
          sat('MANTO (◐ MODEL)', RENK.cam, 12); y += 3;
          sat('Katı kaya. Hız ve yoğunluk profili InSight’tan', RENK.metin); sat('ÖNCEKİ TAYAK modelinden; çekirdek yarıçapı', RENK.metin); sat('InSight sonucuna göre kesildi (karma model).', RENK.metin); y += 6;
          sat('Sıcaklık ölçülmedi; çizdiğimiz bant kaba bir', RENK.soluk, 10); sat('aralık (○ TAHMİN).', RENK.soluk, 10);
        } else {
          sat('KABUK (● ÖLÇÜLEN, iki yorum)', RENK.cam, 12); y += 3;
          sat('InSight alıcı fonksiyonları kabuğun tabanından', RENK.metin); sat('gelen dönüşmüş dalgaları gösterdi. Kalınlık için', RENK.metin); sat('iki yorum da veriye uyuyor:', RENK.metin); y += 2;
          sat('  • 20 ± 5 km  (iki katmanlı)', kabuk39 ? RENK.soluk : RENK.altin); sat('  • 39 ± 8 km  (üç katmanlı)', kabuk39 ? RENK.altin : RENK.soluk); y += 6;
          // derinlik şeridi
          const sx = tx, sw = 70, sy = y + 6, sh = 150, scl = sh / 80;
          cx.fillStyle = MADDE_RENK[7]; cx.fillRect(sx, sy, sw, (kabuk39 ? 39 : 20) * scl); cx.fillStyle = MADDE_RENK[6]; cx.fillRect(sx, sy + (kabuk39 ? 39 : 20) * scl, sw, sh - (kabuk39 ? 39 : 20) * scl);
          cx.strokeStyle = RENK.gul; cx.lineWidth = 6; cx.globalAlpha = 0.3; const kk = kabuk39 ? 39 : 20, se = kabuk39 ? 8 : 5; cx.beginPath(); cx.moveTo(sx, sy + kk * scl); cx.lineTo(sx + sw, sy + kk * scl); cx.stroke(); cx.lineWidth = se * 2 * scl; cx.globalAlpha = 0.22; cx.stroke(); cx.globalAlpha = 1;
          yaz(cx, '0 km', sx + sw + 8, sy + 8, RENK.soluk, 'left', 10); yaz(cx, `${kk} km`, sx + sw + 8, sy + kk * scl + 3, RENK.altin, 'left', 10); yaz(cx, '80 km', sx + sw + 8, sy + sh, RENK.soluk, 'left', 10);
          y = sy + sh + 24; sat('Tek bir yerde (InSight’ın altında) ölçüldü;', RENK.soluk, 10); sat('küresel kalınlık değil.', RENK.soluk, 10);
        }
      }
    },
    yokEt() { yok.forEach((f) => f()); },
  };
}

// ───────────────── Mars depremi (gerçek olaylar) ─────────────────
/** Δ derece uzaklıktaki yüzey yansımalı faz (PP ya da SS) için model varış süresi (s): yarı uzaklıktaki doğrudan ışının süresinin iki katı. */
export function yansimaliSure(delta: number, w: 'P' | 'S', M = MARS_MODEL): number | null {
  const hedef = delta / 2;
  let pa = 1, pb = M.pEn[w], onceki: Yol | null = null;
  for (let i = 0; i <= 600; i++) {
    const p = pa + (pb - pa) * (i / 600), y = izle(p, w, 4, M);
    if (y.son === 'yuzey' && !y.yansima && Number.isFinite(y.delta)) {
      if (onceki && (onceki.delta - hedef) * (y.delta - hedef) <= 0) { const f = (hedef - onceki.delta) / (y.delta - onceki.delta || 1e-9); return 2 * (onceki.sure + (y.sure - onceki.sure) * f); }
      onceki = y;
    }
  }
  return null;
}
export const MARS_OLAYLAR = [
  { ad: 'S0976a', delta: 146, pay: 7, not: 'Valles Marineris dolayı; PP ≈ 1013 s okundu', pp: 1013 },
  { ad: 'S1000a', delta: 116, pay: 20, not: 'mesafe aralığı −9°/+31°; sonradan bir çarpma krateriyle (~126°) eşleştirildi', pp: 0 },
];
export function marsDepremSahnesi(b0: Baglam): Sahne {
  const M = MARS_MODEL;
  const pIsin: Yol[] = [], sIsin: Yol[] = [];
  for (let i = 1; i <= 30; i++) pIsin.push(izle((M.pEn.P * i) / 31, 'P', 6, M));
  for (let i = 1; i <= 22; i++) sIsin.push(izle((M.pEn.S * i) / 23, 'S', 6, M));
  const golge = golgeBul('P', 1500, M), golgeS = golgeBul('S', 1500, M);
  const olay = MARS_OLAYLAR.map((o) => ({ ...o, ppM: yansimaliSure(o.delta, 'P', M), ssM: yansimaliSure(o.delta, 'S', M) }));
  let sim = -1;
  const kapat = dugme(b0, 'Depremi başlat', () => { sim = 0; });
  const nokta = (y: Yol, ts: number) => { const n = y.noktalar; if (ts >= n[n.length - 1].t) return n[n.length - 1]; let i = 1; while (i < n.length - 1 && n[i].t < ts) i++; const a = n[i - 1], c = n[i], f = (ts - a.t) / Math.max(1e-9, c.t - a.t); return { r: a.r + (c.r - a.r) * f, th: a.th + (c.th - a.th) * f }; };
  return {
    adim(dt) { if (sim >= 0) sim = Math.min(sim + dt * 60, 1400); },
    ciz(b) {
      const cx = b.cx, { sol, sag } = bos(b), Rp = Math.min((b.h - 200) / 2, (sag - sol) * 0.22), mx = sol + Rp + 30, my = 78 + Rp + 10, sc = Rp / M.R;
      const P = (r: number, th: number, yon: number): [number, number] => [mx + yon * r * sc * Math.sin(th), my - r * sc * Math.cos(th)];
      for (const [r, ren] of [[M.R, MADDE_RENK[7]], [M.R - 39, MADDE_RENK[6]], [M.rCmb, MADDE_RENK[5]]] as const) { cx.fillStyle = ren; cx.beginPath(); cx.arc(mx, my, r * sc, 0, 7); cx.fill(); }
      cx.strokeStyle = 'rgba(232,236,255,0.25)'; cx.lineWidth = 1; for (const r of [M.R, M.rCmb]) { cx.beginPath(); cx.arc(mx, my, r * sc, 0, 7); cx.stroke(); }
      yaz(cx, 'sıvı çekirdek', mx, my + 4, '#0a0a1c', 'center', 10);
      const ciz1 = (yol: Yol[], yon: number, renk: string, S: boolean) => {
        cx.lineWidth = 1.2;
        for (const y of yol) {
          const bit = sim < 0 ? y.sure : Math.min(sim, y.sure);
          cx.strokeStyle = renk; cx.globalAlpha = y.yansima ? 0.25 : 0.7; cx.beginPath();
          const [x0, y0] = P(y.noktalar[0].r, y.noktalar[0].th, yon); cx.moveTo(x0, y0);
          for (let i = 1; i < y.noktalar.length; i++) { if (y.noktalar[i].t > bit) { const e = nokta(y, bit); const [x1, y1] = P(e.r, e.th, yon); cx.lineTo(x1, y1); break; } const [x1, y1] = P(y.noktalar[i].r, y.noktalar[i].th, yon); cx.lineTo(x1, y1); }
          cx.stroke(); cx.globalAlpha = 1;
          if (S && y.son === 'durdu' && sim >= y.sure) { const e = y.noktalar[y.noktalar.length - 1]; const [x1, y1] = P(e.r, e.th, yon); cx.strokeStyle = RENK.gul; cx.beginPath(); cx.moveTo(x1 - 3, y1 - 3); cx.lineTo(x1 + 3, y1 + 3); cx.moveTo(x1 + 3, y1 - 3); cx.lineTo(x1 - 3, y1 + 3); cx.stroke(); }
        }
      };
      ciz1(pIsin, 1, RENK.altin, false); ciz1(sIsin, -1, RENK.cam, true);
      const [fx, fy] = P(M.R, 0, 1); cx.fillStyle = RENK.gul; cx.beginPath(); cx.arc(fx, fy, 5, 0, 7); cx.fill(); yaz(cx, 'deprem odağı (çizimde)', fx + 10, fy - 6, RENK.gul, 'left', 11);
      const tx = mx + Rp + 40, tw = sag - tx; let y = 96; const sat = (s: string, r = RENK.metin, bo = 11) => { yaz(cx, s, tx, y, r, 'left', bo); y += bo + 5; };
      if (tw > 250) {
        sat('GERÇEK UZAK MARS DEPREMLERİ (InSight)', RENK.cam, 12);
        sat(`sağ: P, sol: S · saat: ${sim < 0 ? 'beklemede' : sayiTr(sim / 60, 3) + ' dk'}`, RENK.altin); y += 4;
        sat('Işın hesabından (◐ MODEL, karma Mars modeli):', RENK.metin);
        sat(`P gölge bölgesi ≈ ${Math.round(golge.mantleMax)}° – ${Math.round(golge.disCekirdekMin)}°`, RENK.gul);
        sat(`S doğrudan ulaşamaz: ${Math.round(golgeS.mantleMax)}° ötesi`, RENK.gul); y += 6;
        sat('İki olay, çekirdeğin öte yanından, yüzeyde', RENK.soluk, 10); sat('yansıyan fazlarla (PP, SS) kaydedildi (● ÖLÇÜLEN):', RENK.soluk, 10); y += 3;
        for (const o of olay) {
          sat(`${o.ad}: ${o.delta}° ± ${o.pay}°`, RENK.altin, 12); sat(o.not, RENK.soluk, 10);
          sat(`model PP ≈ ${o.ppM ? sayiTr(o.ppM, 4) + ' s' : '—'}, SS ≈ ${o.ssM ? sayiTr(o.ssM, 4) + ' s' : '—'}${o.pp ? ` · okunan PP: ${o.pp} s` : ''}`, RENK.metin, 11); y += 3;
        }
        sat('Karşılaştırma yalnız model uyumunu gösterir:', RENK.soluk, 10); sat('okunan süreler ve uzaklıklar yayınlardan; SS için', RENK.soluk, 10); sat('okunan süre bu sürümde yok.', RENK.soluk, 10);
      }
    },
    yokEt() { kapat(); },
  };
}

// ───────────────── gaz devlerinde "nereden biliyoruz" ─────────────────
export function gazNeredenSahnesi(b0: Baglam): Sahne {
  void b0;
  return {
    adim() {},
    ciz(b) {
      const cx = b.cx, p = b.profil;
      const juno = p.id === 'jupiter';
      not(b, [
        [`${p.ad}: iç yapı nereden biliniyor?`, RENK.cam],
        ['Yüzeyi olmadığı için sismometre koyacak yer yok; deprem dalgası yok (Mars ve Ay’dan fark bu).'],
        juno ? ['Juno, çok yakından uçarak kütleçekim alanını ölçtü (● ÖLÇÜLEN). Alanın terimleri (J2, J4, J6…) kütlenin merkeze göre dağılımını kısıtlar.']
          : ['Cassini, halkalardaki dalgaları ölçtü (● ÖLÇÜLEN). Halkalar gezegenin titreşimini hissediyor; titreşim kipleri iç yapıyı kısıtlar (ring sismolojisi).'],
        ['Bu ölçümlerden iç yapıya varmak model ister (◐ MODEL); aynı veriye birden çok iç yapı uyabilir.'],
        ['Bu yüzden “seyrelmiş çekirdek” ve “helyum yağmuru” kesin sonuç değil, yorum olarak etiketli.'],
      ], 215, 90, Math.min(820, bos(b).sag - 215));
      void cx;
    },
    yokEt() {},
  };
}

export type { Profil };
