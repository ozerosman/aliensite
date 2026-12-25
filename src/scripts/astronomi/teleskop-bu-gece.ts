// "BU GECE, BURADAN, BU ALETLE NE GÖRÜRÜM?" (v0.32.0). Hesap teleskop-gece.ts'te (gökyüzü hesabı gokyuzu.ts, yorunge.ts).
// Burada yalnız konum, zaman, alet seçimi; liste ve gök haritası. Görünürlük kuralı kabadır, ölçüm değil.
import { ayrilirkenYap } from '../sayfa';
import { YERLER } from '../../data/astronomi/takimyildizlar';
import { ALETLER, aletBul, type Alet } from './teleskop-optik';
import { GOK_ADLARI, KOLAYLIK_AD, bortle, geceHesapla, type DerinSatir, type Gece, type Hedef } from './teleskop-gece';
import { adresOku, adresYaz, aletOku, aletYaz, tr } from './teleskop-ortak';

const D2R = Math.PI / 180;
const RENK = ['#4a5575', '#d9a85a', '#8fd18f', '#7fe0ff']; // görünmez, zor, orta, kolay

/** Verilen anın o saat diliminde duvar saati: YYYY-MM-DDTHH:mm */
function duvarSaati(ms: number, dilim: string): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: dilim, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
/** O saat diliminde duvar saati → UTC milisaniye (bir yinelemeyle ofset düzeltmesi). */
function duvardanMs(duvar: string, dilim: string): number {
  const [d, t] = duvar.split('T'), [y, mo, g] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number);
  let tahmin = Date.UTC(y, mo - 1, g, h, mi);
  for (let i = 0; i < 2; i++) { const gor = duvarSaati(tahmin, dilim), [gd, gt] = gor.split('T'), [gy, gmo, gg] = gd.split('-').map(Number), [gh, gmi] = gt.split(':').map(Number); tahmin += Date.UTC(y, mo - 1, g, h, mi) - Date.UTC(gy, gmo - 1, gg, gh, gmi); }
  return tahmin;
}

export async function kur(kok: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const katalog = await fetch(kok.dataset.veri!).then((r) => r.json() as Promise<DerinSatir[]>);
  const goz = kok.dataset.goz!;
  const tuval = $<HTMLCanvasElement>('[data-harita]'), cx = tuval.getContext('2d')!;
  const tarayiciDilimi = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  let a: Alet = aletOku(), yerId = adresOku('yer') ?? 'ankara', enlem = 39.93, boylam = 32.86, dilim = 'Europe/Istanbul', B = Number(adresOku('bortle')) || 7, ufuk = Number(adresOku('ufuk')) || 15, ms = Date.now(), tumu = false, secili = adresOku('hedef') ?? '';
  const kayitli = YERLER.find((y) => y.id === yerId); if (kayitli) { enlem = kayitli.enlem; boylam = kayitli.boylam; dilim = kayitli.dilim; } else yerId = 'ankara';
  let gece: Gece | null = null, satirlar: Hedef[] = [];

  const yerD = $<HTMLSelectElement>('[data-yer]'), enD = $<HTMLInputElement>('[data-enlem]'), boD = $<HTMLInputElement>('[data-boylam]'), zD = $<HTMLInputElement>('[data-zaman]'), bD = $<HTMLInputElement>('[data-bortle]'), uD = $<HTMLInputElement>('[data-ufuk]');

  function hesapla() {
    gece = geceHesapla(ms, { enlem, boylam }, a, B, katalog, ufuk); satirlar = gece.satirlar;
    yaz();
  }
  function ozet() {
    const g = gece!, durumYazi = g.durum === 'gunduz' ? 'Güneş ufkun üstünde' : g.durum === 'alacakaranlik' ? 'alacakaranlık' : 'gece';
    $('[data-durum]').textContent = `${durumYazi} · Güneş ${tr(g.gunesYuk, 3)}° · Ay ${g.ayYuk > 0 ? `${tr(g.ayYuk, 3)}° yüksekte, %${Math.round(g.ayAydinlik * 100)} aydınlık` : 'ufkun altında'} · aletin sınır kadiri ${tr(g.sinir, 3)} (çıplak göz ${tr(bortle(B).nelm, 2)})`;
    const uy = $('[data-uyari]'); uy.hidden = g.durum !== 'gunduz';
  }
  function yaz() {
    ozet();
    const govde = $('[data-satirlar]'); govde.textContent = '';
    const liste = satirlar.filter((s) => tumu || s.kolay > 0).slice(0, tumu ? 120 : 45);
    for (const s of liste) {
      const tr_ = document.createElement('tr'); if (s.id === secili) tr_.className = 'sec';
      const ac = s.oneri ? (s.oneri.fe ? `${s.oneri.fe} mm → ${tr(s.oneri.M, 3)}×` : `${tr(s.oneri.M, 3)}× (sabit)`) : '—';
      const hedefId = s.tur === 'ay' ? 'ay' : s.tur === 'gezegen' ? s.id : s.id;
      const q = new URLSearchParams({ alet: a.id, hedef: hedefId, bortle: String(B) }); if (s.oneri?.fe) q.set('fe', String(s.oneri.fe));
      tr_.innerHTML = `<td><i class="nk k${s.kolay}"></i>${esc(s.ad)}<small>${esc(s.altTur)}</small></td><td>${tr(s.yuk, 3)}° ${esc(s.yon)}</td><td>${s.kadir == null ? '—' : tr(s.kadir, 3)}</td><td>${s.boyDk >= 1 ? tr(s.boyDk, 3) + '′' : tr(s.boyDk * 60, 3) + '″'}</td><td>${KOLAYLIK_AD[s.kolay]}${s.neden ? `<small>${esc(s.neden)}</small>` : ''}</td><td>${s.oneri?.fe || a.sabitM ? ac : '—'}</td><td><a class="dugme" href="${goz}?${q}" data-satir="${esc(s.id)}">Bak →</a></td>`;
      tr_.addEventListener('click', () => { secili = s.id; harita(); govde.querySelectorAll('tr').forEach((r) => r.classList.toggle('sec', r === tr_)); });
      govde.append(tr_);
    }
    if (!liste.length) govde.innerHTML = `<tr><td colspan="7">${gece && gece.durum === 'gunduz' ? 'Güneş ufkun üstünde; gökyüzü aydınlık olduğu için hiçbir şey kolay görünmüyor. “Bu akşam” düğmesiyle geceye geç ya da “Görünmeyenleri de göster”i aç.' : 'Bu koşullarda listelenecek bir şey yok.'}</td></tr>`;
    $('[data-sayi]').textContent = `${satirlar.filter((s) => s.kolay > 0).length} görünür, ${satirlar.length} cisim denetlendi`;
    harita();
  }
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

  // ---------- Gök haritası: zenit ortada, kuzey üstte, doğu solda (gökyüzüne bakar gibi) ----------
  function harita() {
    const W = tuval.width, H = tuval.height, R = Math.min(W, H) / 2 - 22, cxp = W / 2, cyp = H / 2;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#04070f'; cx.fillRect(0, 0, W, H);
    const kon = (yuk: number, az: number): [number, number] => { const r = ((90 - yuk) / 90) * R, t = az * D2R; return [cxp - r * Math.sin(t), cyp - r * Math.cos(t)]; };
    cx.strokeStyle = '#243049'; cx.lineWidth = 1; cx.fillStyle = '#7f8db0'; cx.font = `${Math.round(R * 0.055)}px ui-monospace, monospace`; cx.textAlign = 'center';
    for (const y of [0, 30, 60]) { cx.beginPath(); cx.arc(cxp, cyp, ((90 - y) / 90) * R, 0, 2 * Math.PI); cx.stroke(); }
    cx.strokeStyle = '#5b4220'; cx.setLineDash([5, 5]); cx.beginPath(); cx.arc(cxp, cyp, ((90 - ufuk) / 90) * R, 0, 2 * Math.PI); cx.stroke(); cx.setLineDash([]);
    for (const [ad, az] of [['K', 0], ['D', 90], ['G', 180], ['B', 270]] as [string, number][]) { const [x, y] = kon(-6, az); cx.fillText(ad, x, y + 4); }
    if (!gece) return;
    const goster = satirlar.filter((s) => s.yuk > 0);
    const etk: { ad: string; x: number; y: number; r: number; sec: boolean; ay: boolean }[] = [];
    for (const s of goster) {
      const [x, y] = kon(s.yuk, s.az), r = (s.tur === 'derin' ? 3 : s.tur === 'ay' ? 9 : 5.5) * (R / 260);
      cx.fillStyle = RENK[s.kolay]; cx.globalAlpha = s.kolay ? 1 : 0.45; cx.beginPath(); cx.arc(x, y, r, 0, 2 * Math.PI); cx.fill(); cx.globalAlpha = 1;
      if (s.id === secili || s.tur !== 'derin' || (s.kolay >= 2 && s.ad.startsWith('M '))) etk.push({ ad: s.ad, x, y, r, sec: s.id === secili, ay: s.tur !== 'derin' });
    }
    // Etiket yerleştirme: gezegen ve seçili önce; her etiket için sağ, sol, üst, alt ve çapraz adaylardan hiçbir şeye değmeyeni seç.
    // Hiçbiri boş değilse en az çakışanı alır ve noktaya ince bir çizgiyle bağlar. Noktalar da engeldir.
    etk.sort((p, q) => Number(q.sec) - Number(p.sec) || Number(q.ay) - Number(p.ay));
    const yaz_ = Math.round(R * 0.055), dolu: { x0: number; y0: number; x1: number; y1: number }[] = goster.map((s) => { const [x, y] = kon(s.yuk, s.az); return { x0: x - 3, y0: y - 3, x1: x + 3, y1: y + 3 }; });
    const kes = (p: { x0: number; y0: number; x1: number; y1: number }, q: { x0: number; y0: number; x1: number; y1: number }) => Math.max(0, Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0)) * Math.max(0, Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0));
    cx.font = `${yaz_}px ui-monospace, monospace`;
    for (const e of etk) {
      const w = cx.measureText(e.ad).width, h = yaz_ + 2, g = e.r + 5;
      const adaylar: [number, number][] = [[g, 0], [-g - w, 0], [-w / 2, -g - h / 2], [-w / 2, g + h / 2], [g, -h], [g, h], [-g - w, -h], [-g - w, h], [g + 10, -2 * h], [g + 10, 2 * h], [-g - w - 10, -2 * h], [-g - w - 10, 2 * h], [-w / 2, -g - 2.2 * h], [-w / 2, g + 2.2 * h]];
      let en = adaylar[0], enCak = Infinity;
      for (const [dx, dy] of adaylar) {
        const k = { x0: e.x + dx, y0: e.y + dy - h / 2, x1: e.x + dx + w, y1: e.y + dy + h / 2 };
        let c = 0; for (const d of dolu) { if (d.x0 === e.x - 3 && d.y0 === e.y - 3) continue; c += kes(k, d); }
        const dis = Math.hypot(k.x0 + w / 2 - cxp, k.y0 + h / 2 - cyp) + Math.max(w, h) / 2 > R + 14 ? 1e4 : 0; // çerçevenin dışına taşma
        if (c + dis < enCak) { enCak = c + dis; en = [dx, dy]; if (enCak === 0) break; }
      }
      const k = { x0: e.x + en[0], y0: e.y + en[1] - h / 2, x1: e.x + en[0] + w, y1: e.y + en[1] + h / 2 };
      dolu.push(k);
      if (Math.hypot(en[0] + (en[0] < 0 ? w : 0), en[1]) > g + 14) { cx.strokeStyle = '#3a4768'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(e.x, e.y); cx.lineTo(Math.max(k.x0, Math.min(e.x, k.x1)), Math.max(k.y0, Math.min(e.y, k.y1))); cx.stroke(); }
      cx.fillStyle = e.sec ? '#fff' : '#b9c4de'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(e.ad, k.x0, (k.y0 + k.y1) / 2); cx.textBaseline = 'alphabetic';
    }
  }

  // ---------- Ayarlar ----------
  function zamanYaz() { zD.value = duvarSaati(ms, dilim); }
  function yerYaz() { enD.value = String(enlem); boD.value = String(boylam); yerD.value = YERLER.some((y) => y.id === yerId) ? yerId : ''; $('[data-dilim]').textContent = dilim; }
  yerD.innerHTML = YERLER.filter((y) => !y.id.includes('kutb') && y.id !== 'kuzey' && y.id !== 'guney').map((y) => `<option value="${y.id}">${y.ad}</option>`).join('') + '<option value="">Kendi konumum</option>';
  yerD.addEventListener('change', () => { const y = YERLER.find((q) => q.id === yerD.value); if (!y) return; yerId = y.id; enlem = y.enlem; boylam = y.boylam; dilim = y.dilim; adresYaz('yer', yerId); yerYaz(); zamanYaz(); hesapla(); });
  const elle = () => { const e = Number(enD.value), b = Number(boD.value); if (!Number.isFinite(e) || !Number.isFinite(b) || Math.abs(e) > 90 || Math.abs(b) > 180) return; enlem = e; boylam = b; yerId = ''; dilim = tarayiciDilimi; yerD.value = ''; $('[data-dilim]').textContent = dilim; adresYaz('yer', null); zamanYaz(); hesapla(); };
  enD.addEventListener('change', elle); boD.addEventListener('change', elle);
  $('[data-konum]').addEventListener('click', () => {
    const m = $('[data-konum-not]'); if (!navigator.geolocation) { m.textContent = 'Bu tarayıcı konum vermiyor.'; return; }
    m.textContent = 'Konum isteniyor…';
    navigator.geolocation.getCurrentPosition((p) => { enlem = +p.coords.latitude.toFixed(3); boylam = +p.coords.longitude.toFixed(3); yerId = ''; dilim = tarayiciDilimi; yerYaz(); zamanYaz(); m.textContent = 'Konumun yalnız bu sayfada, hesap için kullanıldı; hiçbir yere gönderilmiyor.'; hesapla(); }, () => { m.textContent = 'Konum alınamadı; şehir listesinden seçebilir ya da enlem ve boylamı yazabilirsin.'; });
  });
  zD.addEventListener('change', () => { if (zD.value) { ms = duvardanMs(zD.value, dilim); hesapla(); } });
  $('[data-simdi]').addEventListener('click', () => { ms = Date.now(); zamanYaz(); hesapla(); });
  // Seçilen yerde bu akşamın 22:00'si (yer gündüzse liste boş görünmesin diye).
  const aksam = () => { const [gun, saat] = duvarSaati(Date.now(), dilim).split('T'); return duvardanMs(Number(saat.slice(0, 2)) >= 22 || Number(saat.slice(0, 2)) < 5 ? `${gun}T${saat}` : `${gun}T22:00`, dilim); };
  $('[data-aksam]').addEventListener('click', () => { ms = aksam(); zamanYaz(); hesapla(); });
  kok.querySelectorAll<HTMLElement>('[data-saat]').forEach((b) => b.addEventListener('click', () => { ms += Number(b.dataset.saat) * 3600e3; zamanYaz(); hesapla(); }));
  kok.querySelectorAll<HTMLElement>('[data-alet]').forEach((b) => b.addEventListener('click', () => { a = aletBul(b.dataset.alet!); aletYaz(a.id); kok.querySelectorAll<HTMLElement>('[data-alet]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.alet === a.id))); hesapla(); }));
  bD.value = String(B); bD.addEventListener('input', () => { B = Number(bD.value); adresYaz('bortle', String(B)); $('[data-bortle-ad]').textContent = `${B} · ${GOK_ADLARI[B - 1]}`; hesapla(); });
  uD.value = String(ufuk); uD.addEventListener('input', () => { ufuk = Number(uD.value); adresYaz('ufuk', String(ufuk)); $('[data-ufuk-sayi]').textContent = `${ufuk}°`; hesapla(); });
  const tumuD = $<HTMLInputElement>('[data-tumu]'); tumuD.addEventListener('change', () => { tumu = tumuD.checked; yaz(); });
  tuval.addEventListener('click', (e) => {
    const r = tuval.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * tuval.width, y = ((e.clientY - r.top) / r.height) * tuval.height, R = Math.min(tuval.width, tuval.height) / 2 - 22;
    let en: Hedef | null = null, ed = 22 * (tuval.width / r.width);
    for (const s of satirlar) { if (s.yuk <= 0) continue; const rr = ((90 - s.yuk) / 90) * R, t = s.az * D2R, px = tuval.width / 2 - rr * Math.sin(t), py = tuval.height / 2 - rr * Math.cos(t), d = Math.hypot(px - x, py - y); if (d < ed) { ed = d; en = s; } }
    if (en) { secili = en.id; yaz(); kok.querySelector('tr.sec')?.scrollIntoView({ block: 'nearest' }); }
  });
  function boyutla() { const w = Math.max(280, Math.round(tuval.clientWidth * Math.min(devicePixelRatio || 1, 2))); if (tuval.width !== w) { tuval.width = tuval.height = w; harita(); } }
  const ro = new ResizeObserver(boyutla); ro.observe(tuval); ayrilirkenYap(() => ro.disconnect());

  kok.querySelectorAll<HTMLElement>('[data-alet]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.alet === a.id)));
  $('[data-bortle-ad]').textContent = `${B} · ${GOK_ADLARI[B - 1]}`; $('[data-ufuk-sayi]').textContent = `${ufuk}°`;
  if (!ALETLER.includes(a)) a = ALETLER[0];
  yerYaz(); zamanYaz(); boyutla(); hesapla();
  // Sayfa gündüz açıldıysa liste boş kalır; o durumda ilk bakışı bu akşama kaydır ve nedenini yaz.
  if ((gece as Gece | null)?.durum === 'gunduz') { ms = aksam(); zamanYaz(); hesapla(); $('[data-konum-not]').textContent = 'Şu an Güneş ufkun üstünde olduğundan bu akşamın 22:00’sini gösteriyorum; “Şimdi” ile şu ana dönebilirsin.'; }
}
