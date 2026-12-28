// DİYOT NE YAPAR (v0.80.0): pil, diyot, lamba. Diyotu ya da pili çevir; yalnız biri ters olunca akım durur.
import { V, akis, ampul, diyot, gecis, matYazi, pil9, say, tel, tezgah } from './kit';
import { diyotLamba } from './hesap.ts';
export function diyotYonKur(kok: HTMLElement) {
  const t = tezgah(kok, { mat: [26, 15], nokta: () => [V(-10.4, 0, 3.4), V(8.6, 0, 3.4), V(-10.4, 0, -4), V(8.6, 0, -4), V(6.8, 4.9, 0), V(0, 0, 4.6)] }), g = gecis();
  let pilDuz = true, diyotDuz = true, p = 1;
  const pil = pil9(); pil.g.position.set(-7.7, 0, 0); t.ekle(pil.g, { ad: '9 V pil', is: 'Tıkla, kutupları yer değiştirsin', yap: () => cevir('pil') });
  const d = diyot(); d.position.set(0, 0.75, -3); t.ekle(d, { ad: 'Diyot (1N4007)', is: 'Tıkla, ters dönsün', yap: () => cevir('diyot') });
  const l = ampul(); l.g.position.set(6.8, 0, 0); t.ekle(l.g);
  t.ekle(tel([V(-4.9, 0.9, -0.65), V(-4.4, 0.75, -1.6), V(-4.2, 0.5, -2.7), V(-3.2, 0.75, -3)], '#c0392f')); t.ekle(tel([V(3.2, 0.75, -3), V(5, 0.4, -3), V(6.4, 0.35, -2.4), V(6.8, 0.65, -1.2)], '#c0392f')); t.ekle(tel([V(6.8, 0.65, 1.2), V(6.4, 0.3, 2.4), V(5, 0.2, 3), V(-3, 0.2, 3), V(-4.4, 0.5, 2.2), V(-4.9, 0.9, 0.65)], '#22252b'));
  const a = akis([V(-4.9, 0.9, -0.65), V(-4.3, 0.6, -2.4), V(-3.2, 0.75, -3), V(3.2, 0.75, -3), V(5.6, 0.4, -2.9), V(6.8, 0.65, -1.2), V(6.8, 0.65, 1.2), V(5.6, 0.25, 2.9), V(-3.2, 0.22, 3), V(-4.6, 0.6, 1.9), V(-4.9, 0.9, 0.65), V(-6.4, 0.9, 0)], 40); t.sahne.add(a.o);
  const y = matYazi('çizgili uç: katot', 5, 0.75); y.o.position.set(1.4, 0.02, -1.5); t.sahne.add(y.o);
  function cevir(ne: 'pil' | 'diyot') { if (g.var) return; const o = ne === 'pil' ? pil.ic : d, e = ne === 'pil' ? 'x' : 'y', a0 = o.rotation[e], y0 = o.position.y; if (ne === 'pil') pilDuz = !pilDuz; else diyotDuz = !diyotDuz; t.soyle('…'); g.basla(0.7, (u) => { o.rotation[e] = a0 + Math.PI * u; o.position.y = y0 + (ne === 'pil' ? 1.6 : 1.9) * Math.sin(Math.PI * u); if (ne === 'diyot') y.o.position.x = 1.4 * Math.cos(o.rotation.y); if (u >= 1) yaz(); }); t.iste(); }
  function yaz() {
    const r = diyotLamba(pilDuz, diyotDuz);
    if (r.i) t.soyle('Akım geçiyor, lamba yanıyor', `Diyotun çizgili ucu pilin eksisine bakıyor. Pilin 9 V'unun ${say(r.vl, 1)} V'u lambada, ${say(r.vd, 1)} V'u diyotta.`);
    else t.soyle('Akım geçmiyor, lamba sönük', 'Çizgili uç pilin artısına bakıyor; diyot bu yönde kapalı. İkisinden birini çevirirsen açılır.');
  }
  t.her((dt) => { const h = g.adim(dt), r = g.var ? 0 : diyotLamba(pilDuz, diyotDuz).i, hd = r ? 1 : 0; p += (hd - p) * Math.min(1, dt * (hd ? 9 : 14)); if (Math.abs(hd - p) < 0.004) p = hd; l.yak(p); a.ilerle(dt, r ? 5 * (pilDuz ? 1 : -1) : 0); return h || p !== hd || r > 0; });
  kok.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-cevir]'); if (b) cevir(b.dataset.cevir as 'pil'); });
  yaz(); (kok as unknown as { __tz: unknown }).__tz = { durum: () => ({ pilDuz, diyotDuz, p }), yer: () => ({ pil: t.ekrana(pil.ic), diyot: t.ekrana(d) }) };
}
