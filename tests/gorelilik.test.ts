import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../src/scripts/gorelilik/hesap.ts';

const yakin = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test('γ ve hızlılık', () => {
  yakin(H.gamma(0.6), 1.25); yakin(H.gamma(0), 1); yakin(H.gamma(0.8), 5 / 3);
  yakin(H.hizdan(H.hizlilik(0.37)), 0.37);
});
test('hız toplama: hızlılıklar toplanır, c aşılmaz', () => {
  yakin(H.hizTopla(0.9, 0.9), 1.8 / 1.81, 1e-12);
  yakin(H.hizTopla(1, 0.7), 1); yakin(H.hizTopla(0.5, -0.5), 0);
  yakin(H.hizTopla(0.6, 0.7), H.hizdan(H.hizlilik(0.6) + H.hizlilik(0.7)));
});
test('Lorentz: aralık korunur, ters dönüşüm geri verir, c = 1 çizgisi sabit', () => {
  for (const b of [0.1, 0.5, 0.99]) {
    const [xp, cp] = H.lorentz(3, 5, b);
    yakin(H.aralik2(xp, cp), H.aralik2(3, 5), 1e-9);
    const [x, c] = H.lorentzTers(xp, cp, b); yakin(x, 3); yakin(c, 5);
    const [a, d] = H.lorentz(2, 2, b); yakin(a, d, 1e-9); // ışık ışık kalır
  }
  const [xp, cp] = H.lorentz(3, 5, 0.5); yakin(xp, 0.5773502691896258); yakin(cp, 4.041451884327381);
});
test('Doppler: üstüne gelen, uzaklaşan, yanlamasına', () => {
  yakin(H.doppler(0.6, 1), 2); yakin(H.doppler(0.6, -1), 0.5);
  yakin(H.doppler(0.6, 0), 1 / 1.25); // gözlemcinin çerçevesinde yan
  yakin(H.dopplerKaynak(0.6, 0), 1.25); // kaynağın çerçevesinde yan: mavi
  yakin(H.doppler(0.8, 1), 3); yakin(H.doppler(0.8, -1), 1 / 3);
  // iki tanım aynı ışığı anlatır: cosA′ = sapma(cosA)
  const cosA = 0.3, b = 0.7, cosAk = (cosA - b) / (1 - b * cosA); yakin(H.doppler(b, cosA), H.dopplerKaynak(b, cosAk));
});
test('Işık sapması: 90° → cos θ′ = β; gök hareket yönüne yığılır; tersi geri verir', () => {
  yakin(H.sapma(0, 0.8), 0.8);
  for (const c of [-0.9, -0.2, 0.4, 0.95]) yakin(H.sapmaTers(H.sapma(c, 0.6), 0.6), c);
  assert.ok(H.sapma(-0.5, 0.9) > -0.5);
  // yarım küre ışık: β=0,8 → arccos 0,8 = 36,87°
  yakin(H.huzmeYariAcisi(0.8) * 180 / Math.PI, Math.acos(0.8) * 180 / Math.PI, 1e-9);
  // durgun gözlemcide β=0: değişmez
  yakin(H.huzmeYariAcisi(0), Math.PI / 2);
});
test('gecikmiş zaman: denkleme geri koyunca T çıkar, β = 0 durgun nesneyi bozmaz, ışıktan önceki çözüm', () => {
  for (const [T, A, h, b] of [[10, -30, 40, 0.8], [0, 5, 3, -0.6], [100, 12, 1, 0.99], [7, -2, 9, 0]]) {
    const t = H.gecikmisZaman(T, A, h, b), P = A + b * t;
    yakin(t + Math.hypot(P, h), T, 1e-9);
    assert.ok(t <= T);
  }
  yakin(H.gecikmisZaman(0, 3, 4, 0), -5); // durgun: yalnız ışığın yol süresi
});
test('eşzamanlılık: ön saat β L₀/c geride; ters çevrilen olay sırası', () => {
  yakin(H.saatFarki(0.8, 200) / H.C * 1e9, 533.7025523170432, 1e-9);
  // peronda aynı anda iki olay (dx = L₀/γ): tren çerçevesinde dct′ = −β L₀
  yakin(H.sira(0.8, 200 / H.gamma(0.8), 0), -0.8 * 200, 1e-9);
  // uzay benzeri: kaydırıcı sırayı çevirir; zaman benzeri: hiçbir hızda çevirmez
  assert.ok(H.uzayBenzeri(4, 1)); yakin(H.siraDonusHizi(4, 1)!, 0.25);
  assert.ok(H.sira(0.1, 4, 1) > 0 && H.sira(0.5, 4, 1) < 0);
  assert.equal(H.siraDonusHizi(1, 4), null);
  for (const b of [-0.99, -0.5, 0.5, 0.99]) assert.ok(H.sira(b, 1, 4) > 0);
});
test('ışık saati: Pisagor üçgeni ve Δt = γ Δt₀', () => {
  const k = H.isikSaati(1, 0.6);
  yakin(k.dt, 1.25 * k.dt0); yakin(k.bacak ** 2, k.d ** 2 + k.yatay ** 2);
  yakin(H.isikSaati(2, 0).dt, 4);
});
test('ikizler: yaş yolun özzamanı (β = 0,8, evde 10 yıl → 6 yıl)', () => {
  yakin(H.ozZaman(H.ikizYolu(0.8, 4)), 6); yakin(H.ozZaman([[0, 0], [0, 10]]), 10);
  const s = H.ikizSicrama(0.8, 4); yakin(s.once, 1.8); yakin(s.sonra, 8.2); yakin(s.sicrama, 6.4);
  for (const b of [0.3, 0.6, 0.9]) yakin(H.ozZaman(H.ikizYolu(b, 5)), 10 / b * 0.5 * 2 * (1 / H.gamma(b)) * b / b * 1 / 1 * 1 * 0 + (10 / b) / H.gamma(b));
});
test('ikiz sinyalleri: her yıl bir sinyal; gidişte seyrek, dönüşte sık; toplam yaşlara eşit', () => {
  const r = H.ikizSinyalleri(0.8, 4);
  assert.equal(r.gezginAldi, 10); assert.equal(r.evAldi, 6);
  yakin(r.evYasi, 10); yakin(r.gezginYasi, 6);
  // gezgin gidişte ev sinyallerinden yalnız 1 tane alır (hız 1/3), dönüşte 9 tane (hız 3)
  const al = r.sinyaller.filter((s) => s.yon === 'ev'), gid = al.filter((s) => s.varisYasi <= 3 + 1e-9).length;
  assert.equal(gid, 1); assert.equal(al.length - gid, 9);
  // ev, gezginin ilk üç sinyalini 3, 6, 9'da alır (3 kat seyrek), sonrakileri 9,33; 9,67; 10'da (3 kat sık)
  const ev = r.sinyaller.filter((s) => s.yon === 'gezgin').map((s) => s.varisYasi);
  [3, 6, 9, 9 + 1 / 3, 9 + 2 / 3, 10].forEach((v, i) => yakin(ev[i], v, 1e-9));
  yakin(H.sinyalOrani(0.8, true), 1 / 3); yakin(H.sinyalOrani(0.8, false), 3);
  // sıklık, Doppler çarpanıyla aynı sayı
  yakin(H.sinyalOrani(0.8, false), H.doppler(0.8, 1)); yakin(H.sinyalOrani(0.8, true), H.doppler(0.8, -1));
});
test('zaman ölçeği hıza bağlı değil; kaydırıcı hızlılıkla ilerler', () => {
  assert.equal(H.YAVASLATMA, 1e7);
  yakin(H.nsOlarak(H.SAHNE_ISIK_HIZI), 100, 1e-9); // 1 s sahne = 100 ns
  yakin(H.kaydiriciBeta(1), 0.99); yakin(H.kaydiriciBeta(0), 0);
  yakin(H.betaKaydirici(H.kaydiriciBeta(0.37)), 0.37, 1e-9);
  // 0,9 ile 0,99 arası kaydırıcının yarısına yakın yer tutar (düz ölçekte %9)
  assert.ok(H.betaKaydirici(0.99) - H.betaKaydirici(0.9) > 0.25);
});

test('renk kayması: parlaklık D⁴ yalnız tayftan gelir, ikinci kez çarpılmaz', () => {
  // Herhangi bir tayfın kaymışının toplamı tam D⁴ katıdır
  const I0 = (nu: number) => Math.exp(-0.5 * ((Math.log(nu) - Math.log(5.5e14)) / 0.35) ** 2) / nu; // görünür civarında bir tepe
  const T0 = H.tayfToplam(I0);
  for (const D of [0.3, 0.5, 2, 3]) yakin(H.tayfToplam(H.kaymisTayf(I0, D)) / T0, D ** 4, 5e-3);
  // Siyah cisim: D³·B(ν/D, T) = B(ν, D T) birebir (D⁴ da bundan çıkar: σ T⁴)
  for (const [D, T] of [[2, 3000], [0.4, 6000], [3, 2800]]) for (const nu of [2e14, 6e14, 1.2e15]) yakin(H.kaymisTayf((n) => H.planck(n, T), D)(nu), H.planck(nu, D * T), 1e-9);
  yakin(H.tayfToplam((n) => H.planck(n, 6000)) / H.tayfToplam((n) => H.planck(n, 3000)), 16, 2e-2);
});
test('renk tablosu: D = 1 satırı 1, yaklaşan mavi + parlak, uzaklaşan kırmızı + sönük', () => {
  const t = H.renkTablosu([2800, 5600], 40);
  const al = (s: number, D: number) => { const i = Math.round(Math.log(D / t.dMin) / Math.log(t.dMax / t.dMin) * (t.nD - 1)); return Array.from(t.veri.slice((s * t.nD + i) * 4, (s * t.nD + i) * 4 + 3)); };
  const bir = al(1, 1); const lum = 0.3 * bir[0] + 0.6 * bir[1] + 0.1 * bir[2]; assert.ok(lum > 0.6 && lum < 1.6, String(lum)); // en yakın ızgara noktası D = 1 değil
  const yak = al(0, 3), uz = al(0, 1 / 3), dur = al(0, 1);
  assert.ok(yak[2] / yak[0] > dur[2] / dur[0]); assert.ok(uz[2] / uz[0] < dur[2] / dur[0]);
  assert.ok(yak[1] > 10 * dur[1]); assert.ok(uz[1] < 0.1 * dur[1]);
  assert.ok(al(1, 14)[1] > 0 && Number.isFinite(al(1, 14)[1]));
});
