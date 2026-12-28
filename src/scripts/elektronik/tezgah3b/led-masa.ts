// LED MASASI (v0.80.0). Devrede: kaynak, direnç, LED; renk ve direnç masadan seçilir. Sırayla: bütün renkler aynı kaynakta, gerilim yükselince hangisi önce yanıyor.
import * as THREE from 'three';
import { V, akis, direnc, dokuYazi, gecis, grup, kis, led, matYazi, say, tel, tezgah } from './kit';
import { DIRENCLER, ledDevre } from './hesap.ts';
import { AKIM_ANMA, CIPLER, cipBul, fotonEnerjisi } from '../led-fizik.ts';
const ohm = (r: number) => (r === 0 ? 'tel' : r >= 1000 ? `${say(r / 1000)} kΩ` : `${r} Ω`), VMAX = 12;
export function ledMasaKur(kok: HTMLElement) {
  let kip: 'devre' | 'sira' = 'devre', v = 5, r = 150, cip = 'kirmizi', yanik = false, yakan = 0, sure = 0, par = 0; const g = gecis();
  const t = tezgah(kok, { mat: [30, 21], los: 0.5, egim: 0.68, nokta: () => (kip === 'devre' ? [V(-10.5, 0, -3.6), V(9.6, 0, -3.6), V(-9.4, 0, 9), V(9.4, 0, 9), V(7, 5.8, 0), V(-8, 4, 0)] : [V(-10.6, 0, -2), V(12.8, 0, -2), V(-10.6, 0, 4), V(12.8, 0, 4), V(0, 4.4, 0)]) });
  // ---- Kaynak: ekranı ve döner düğmesi olan kutu
  const ek = dokuYazi(3.4, 1.4, (x, w, h) => { x.fillStyle = '#0b1512'; x.fillRect(0, 0, w, h); x.fillStyle = '#7dffb0'; x.font = `600 ${h * 0.66}px "JetBrains Mono Variable", monospace`; x.fillText(`${say(v, 1)} V`, w / 2, h * 0.54); }), kutuM = new THREE.MeshStandardMaterial({ color: '#c9c4b4', roughness: 0.6 }), kutu = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.6, 3), kutuM), ekran = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.4), new THREE.MeshBasicMaterial({ map: ek.t, toneMapped: false })); kutu.position.y = 1.8; ekran.position.set(0, 2.6, 1.51);
  const tus = grup(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.8, 0.7, 40), new THREE.MeshStandardMaterial({ color: '#2b2d31', roughness: 0.4 })), new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.6), new THREE.MeshStandardMaterial({ color: '#ffffff' }))); tus.children[1].position.z = -0.36; tus.rotation.x = Math.PI / 2; const tusS = grup(tus); tusS.position.set(-0.9, 1, 1.8);
  const jak = (c: string, x: number) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.5, 20), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })); o.rotation.x = Math.PI / 2; o.position.set(x, 0.9, 1.65); return o; };
  const kaynak = grup(kutu, ekran, jak('#c0392f', 0.7), jak('#17181b', 1.7)); kaynak.position.set(-8, 0, -0.4); t.ekle(kaynak); kaynak.add(tusS); t.secilir.set(tusS, { ad: 'Gerilim düğmesi', is: 'Tut, sağa sola çek', surukle: (dx) => gerilim(v + dx * 0.03) });
  // ---- Devre
  const devre = new THREE.Group(); t.sahne.add(devre); let dr = direnc(r); const drY = grup(dr); drY.position.set(0, 0.6, -3); const L = led('#ff3b30', 5.2, true); L.g.position.set(7, 0, 0); devre.add(drY, L.g, tel([V(-7.3, 0.9, 1.4), V(-6.6, 0.5, 2.2), V(-5, 0.35, 1), V(-4.4, 0.4, -1.8), V(-3.1, 0.6, -3)], '#c0392f'), tel([V(3.1, 0.6, -3), V(5.4, 0.35, -2.8), V(7.4, 0.3, -1.6), V(7.52, 0.4, -0.1)], '#c0392f'), tel([V(6.55, 0.4, 0.1), V(6.3, 0.3, 1.6), V(4.6, 0.2, 2.9), V(-3.5, 0.2, 3), V(-5.6, 0.4, 2.9), V(-6.3, 0.9, 1.4)], '#22252b'));
  const ak = akis([V(-7.3, 0.9, 1.4), V(-5.4, 0.4, 1.4), V(-4.4, 0.4, -1.8), V(-3.1, 0.6, -3), V(3.1, 0.6, -3), V(5.8, 0.35, -2.7), V(7.4, 0.35, -1.4), V(7.5, 1.6, -0.1), V(6.6, 1.6, 0), V(6.4, 0.3, 1.5), V(4.6, 0.22, 2.9), V(-3.5, 0.22, 3), V(-5.6, 0.4, 2.9), V(-6.3, 0.9, 1.4), V(-6.8, 1.2, 0.4)], 44); devre.add(ak.o);
  t.secilir.set(L.g, { ad: 'LED', is: 'Rengini öndeki sıradan seç' }); t.secilir.set(drY, { ad: 'Seri direnç', is: 'Öndeki dirençlerden biriyle değiştir' });
  // ---- Raf: renkler ve dirençler
  const raf = new THREE.Group(); t.sahne.add(raf); const sirali = [...CIPLER].filter((c) => c.id !== 'beyaz').sort((a, b) => b.dalga - a.dalga).concat(cipBul('beyaz'));
  sirali.forEach((c, i) => { const o = led(c.renk, 1.9); o.g.position.set((i - 4) * 2.05, 0, 5.6); o.yak(0.1); raf.add(o.g); t.secilir.set(o.g, { ad: c.ad, is: `${c.dalga} nm, tak`, yap: () => tak(c.id) }); });
  DIRENCLER.forEach((o, i) => { const d = direnc(o, 0.44), s = grup(d); s.position.set((i - 2.5) * 3.1, 0.3, 7.6); raf.add(s); t.secilir.set(s, { ad: o ? `${ohm(o)} direnç` : 'Düz tel, dirençsiz', is: 'Devreye tak', yap: () => dirTak(o) }); const y = matYazi(o ? ohm(o) : 'dirençsiz', 2.4, 0.7); y.o.position.set((i - 2.5) * 3.1, 0.02, 8.5); raf.add(y.o); });
  // ---- Sıra: hepsi aynı kaynakta, her birinin kendi 330 Ω'u
  const sira = new THREE.Group(); sira.visible = false; t.sahne.add(sira); const ray = (z: number, c: string) => { const o = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.16, 0.22), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })); o.position.set(4.2, 0.1, z); return o; }; sira.add(ray(-1.5, '#c0392f'), ray(1.5, '#22252b'), tel([V(-7.3, 0.9, 1.4), V(-6.4, 0.4, 2), V(-5.4, 0.3, -0.6), V(-4.4, 0.15, -1.5)], '#c0392f'), tel([V(-6.3, 0.9, 1.4), V(-5.8, 0.4, 2.2), V(-4.4, 0.15, 1.5)], '#22252b'));
  const sl = sirali.map((c, i) => { const o = led(c.renk, 3.2), x = -3.4 + i * 1.93; o.g.position.set(x, 0, 0); const k = direnc(330, 0.2); k.rotation.y = Math.PI / 2; k.position.set(x + 0.3, 0.2, -0.85); const y = matYazi('', 1.95, 0.85), y2 = matYazi(c.ad.replace(' / yakın morötesi', '').replace(' (klasik)', '').replace(' (parlak)', ' 2'), 1.95, 0.78); y.o.position.set(x, 0.02, 3.45); y2.o.position.set(x, 0.02, 2.35); sira.add(o.g, k, y.o, y2.o); t.secilir.set(o.g, { ad: c.ad, is: `${c.dalga} nm · bir foton ${say(fotonEnerjisi(c.dalga), 2)} eV` }); return { c, o, y, ilk: 0 }; });

  // ---- Durum
  function gerilim(x: number) { v = kis(x, 0, VMAX); q().value = String(v); ek.yenile(); tus.rotation.y = -(v / VMAX - 0.5) * 4.6; yaz(); t.iste(); }
  const q = () => t.q<HTMLInputElement>('[data-v]');
  function tak(id: string) { cip = id; yanik = false; sure = 0; L.renkle(cipBul(id).renk); g.basla(0.35, (u) => L.g.scale.setScalar(5.2 * (1 + 0.18 * Math.sin(Math.PI * u)))); yaz(); t.iste(); }
  function dirTak(o: number) { r = o; drY.remove(dr); dr = direnc(o); dr.traverse((x) => { x.castShadow = true; }); drY.add(dr); g.basla(0.35, (u) => { drY.position.y = 0.6 + 1.4 * (1 - u); }); yaz(); t.iste(); }
  function yaz() {
    if (kip === 'sira') { const n = sl.filter((s) => ledDevre(v, 330, s.c.id).i > 3e-4); return t.soyle(n.length ? `${n.length} LED yanıyor` : 'Gerilimi yavaşça yükselt', n.length ? 'Fotonun enerjisi büyüdükçe LED daha yüksek gerilim istiyor: önce kırmızılar, en son mavi ve mor.' : 'Her LED kendi 330 Ω\'uyla aynı kaynağa bağlı. Hangisi önce yanacak?'); }
    const c = cipBul(cip), s = ledDevre(v, r, cip), ma = s.i * 1000;
    if (yanik) return t.soyle('LED yandı', `Üstünden ${say(yakan * 1000)} mA geçti. ${s.hal === 'yanar' ? 'Önce daha büyük bir direnç seç, sonra öndeki' : 'Şimdi öndeki'} sıradan yeni bir LED tak.`);
    const top = `Kaynağın ${say(v, 1)} V'u: ${say(s.vr, 1)} V dirençte, ${say(s.vf, 1)} V LED'de.`;
    if (s.hal === 'sonuk') return t.soyle('LED yanmıyor', `${c.ad} LED yaklaşık ${say(c.vf, 1)} V istiyor, kaynak ${say(v, 1)} V veriyor.`);
    t.soyle(s.hal === 'yaniyor' ? `${say(ma, ma < 10 ? 1 : 0)} mA geçiyor` : s.hal === 'fazla' ? `${say(ma)} mA, LED'e fazla` : 'LED yanmak üzere', c.gorunur ? (s.hal === 'yaniyor' ? top : `${top} Sürekli sınır 30 mA, direnci büyüt.`) : `${top} Kızılötesi yanıyor ama göz görmüyor.`);
  }
  t.her((dt) => {
    let h = g.adim(dt); if (kip === 'sira') { sl.forEach((s) => { const i = ledDevre(v, 330, s.c.id).i, p = i > 3e-4 ? Math.min(1, i / AKIM_ANMA) ** 0.45 : 0; s.o.yak(s.c.gorunur ? p : 0); if (p && !s.ilk) { s.ilk = v; s.y.yaz(`${say(v, 1)} V`); } }); return h; }
    const s = ledDevre(v, r, cip); if (!yanik && s.hal === 'yanar') { sure += dt; h = true; if (sure > 0.7) { yanik = true; yakan = s.i; yaz(); } } else if (!yanik) sure = 0;
    const hd = yanik || !cipBul(cip).gorunur ? 0 : Math.min(1.25, s.i / AKIM_ANMA) ** 0.45; par += (hd - par) * Math.min(1, dt * 12); if (Math.abs(hd - par) < 0.003) par = hd; L.yak(par); if (yanik) L.boz(true); const hz = yanik ? 0 : Math.min(9, 1100 * s.i ** 0.5 * 0.035); ak.ilerle(dt, hz); return h || par !== hd || hz > 0;
  });
  function kipSec(k: string) { const kab = k === 'kabuk'; kok.dataset.kip = k; t.q('[data-kabuk]').hidden = !kab; kok.querySelectorAll<HTMLElement>('[data-kipsec]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kipsec === k))); if (kab) return; kip = k as typeof kip; devre.visible = raf.visible = kip === 'devre'; sira.visible = kip === 'sira'; sl.forEach((s) => { s.ilk = 0; s.y.yaz(''); }); gerilim(kip === 'sira' ? 0 : 5); t.yeniKadraj(); }
  kok.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-kipsec]'); if (b) kipSec(b.dataset.kipsec!); }); q().addEventListener('input', () => gerilim(Number(q().value)));
  raf.traverse((x) => { x.castShadow = !x.userData.golgesiz; }); devre.traverse((x) => { x.castShadow = !x.userData.golgesiz; }); kipSec('devre');
  (kok as unknown as { __tz: unknown }).__tz = { durum: () => ({ kip, v, r, cip, yanik, par, yanan: sl.filter((s) => s.ilk).map((s) => [s.c.id, s.ilk]) }), yer: () => ({ tus: t.ekrana(tusS), raf: raf.children.filter((o) => t.secilir.has(o)).map((o) => [t.secilir.get(o)!.ad, ...t.ekrana(o)]) }) };
}
