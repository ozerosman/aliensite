// PASİF Mİ AKTİF Mİ (v0.80.0): zayıf bir kaynak lambayı yakamıyor. Araya bir parça koy; yalnız transistör, gücü ayrı pilden alıp lambayı yakıyor.
import * as THREE from 'three';
import { V, akis, ampul, bobin, direnc, diyot, dugmePil, gecis, grup, kondansator, matYazi, pil9, say, tel, tezgah, transistor } from './kit';
import { araGuc, ZAYIF, type AraParca } from './hesap.ts';
const PARCA: { id: AraParca; ad: string; sayfa?: string; yap: (k: number) => THREE.Object3D; not: string }[] = [
  { id: 'tel', ad: 'Düz tel', yap: (k) => { const g = grup(direnc(0, 0.62 * k)); g.children[0].position.y = 0.3; return g; }, not: 'Kaynağın verebildiği bu kadar.' },
  { id: 'direnc', ad: 'Direnç', sayfa: 'direnc', yap: (k) => { const g = grup(direnc(330, 0.62 * k)); g.children[0].position.y = 0.45; return g; }, not: 'Direnç gücün bir kısmını ısıya çevirdi, lambaya daha azı kaldı.' },
  { id: 'kondansator', ad: 'Kondansatör', sayfa: 'kondansator', yap: (k) => kondansator(k), not: 'Kondansatör doldu; doğru akımı artık geçirmiyor.' },
  { id: 'bobin', ad: 'Bobin', sayfa: 'bobin', yap: (k) => bobin(k), not: 'Akım sabitlenince bobin düz tel gibi davranıyor.' },
  { id: 'diyot', ad: 'Diyot', sayfa: 'diyot', yap: (k) => { const g = grup(diyot(2.7 * k)); g.children[0].position.y = 0.45; return g; }, not: 'Diyot yalnız yön seçiyor, güç eklemiyor.' },
  { id: 'transistor', ad: 'Transistör', sayfa: 'aktif-komponentler/transistor', yap: (k) => transistor(k), not: '' },
];
export function pasifAktifKur(kok: HTMLElement) {
  const t = tezgah(kok, { mat: [29, 21], egim: 0.74, nokta: () => [V(-10.2, 0, -7.4), V(9.8, 0, -4), V(-9.4, 0, 7.8), V(9.4, 0, 7.8), V(8, 4.9, 0), V(0, 0, -7.6), V(-4.8, 2.4, -7.5)] }), g = gecis(); let sec: AraParca = 'tel', p = 0;
  const kp = dugmePil(1.25); kp.position.set(-8.2, 0, 0); t.ekle(kp, { ad: 'Zayıf kaynak', is: `${ZAYIF.v} V, iç direnci 2,2 kΩ` }); const l = ampul(); l.g.position.set(8, 0, 0); t.ekle(l.g, { ad: 'Lamba', is: '3 V, 50 mA' });
  const pil = pil9(); pil.g.position.set(-2.4, 0, -6.2); t.ekle(pil.g, { ad: 'Ayrı besleme', is: '9 V pil; yalnız transistör kullanıyor' });
  // Üç vidalı yuva: sol giriş, sağ çıkış, arka besleme
  const yv = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 3.4), new THREE.MeshStandardMaterial({ color: '#111f1b', roughness: 0.6 })); yv.position.y = 0.15; const vida = (x: number, z: number) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.6, 24), new THREE.MeshStandardMaterial({ color: '#d8a94c', metalness: 1, roughness: 0.3 })); o.position.set(x, 0.5, z); return o; }; const yuva = grup(yv, vida(-2.6, 0), vida(2.6, 0), vida(0, -1.35)); t.ekle(yuva);
  const orta = new THREE.Group(); orta.position.y = 0.3; t.sahne.add(orta);
  t.ekle(tel([V(-7.2, 0.45, -0.4), V(-5.6, 0.35, -0.7), V(-4, 0.4, -0.3), V(-2.6, 0.75, 0)], '#e08a2c')); t.ekle(tel([V(2.6, 0.75, 0), V(4.4, 0.4, -0.6), V(6.6, 0.35, -1.6), V(8, 0.65, -1.2)], '#c0392f')); t.ekle(tel([V(8, 0.65, 1.2), V(7.4, 0.3, 2.3), V(5.6, 0.2, 2.8), V(-6, 0.2, 2.8), V(-7.6, 0.2, 2.2), V(-8.2, 0.2, 1.1)], '#22252b'));
  t.ekle(tel([V(0.4, 0.9, -6.85), V(1.4, 0.6, -6.6), V(1.2, 0.35, -4), V(0, 0.75, -1.35)], '#c0392f')); t.ekle(tel([V(0.4, 0.9, -5.55), V(1.9, 0.5, -5.2), V(4, 0.2, -4.6), V(10, 0.2, -3.4), V(10.6, 0.2, 0), V(9.6, 0.2, 2.2), V(7, 0.2, 2.8)], '#22252b'));
  const kucuk = akis([V(-8.2, 0.4, 0), V(-7.2, 0.45, -0.4), V(-4, 0.4, -0.3), V(-2.6, 0.75, 0), V(2.6, 0.75, 0), V(5, 0.4, -0.9), V(8, 0.65, -1.2), V(8, 0.65, 1.2), V(5.6, 0.22, 2.8), V(-6, 0.22, 2.8), V(-8.1, 0.22, 1.2)], 12, '#ffb04a'), buyuk = akis([V(0.4, 0.9, -6.85), V(1.3, 0.4, -4), V(0, 0.75, -1.35), V(2.6, 0.75, 0), V(5, 0.4, -0.9), V(8, 0.65, -1.2), V(8, 0.65, 1.2), V(7, 0.25, 2.8), V(9.6, 0.22, 2.2), V(10.6, 0.22, 0), V(10, 0.22, -3.4), V(4, 0.22, -4.6), V(0.4, 0.9, -5.55)], 34, '#ffd24a'); t.sahne.add(kucuk.o, buyuk.o);
  for (const [m, x, z, w] of [['zayıf kaynak', -8.2, 3.7, 4], ['ayrı besleme', -2.6, -4.3, 4]] as const) { const y = matYazi(m, w, 0.75); y.o.position.set(x, 0.02, z); t.sahne.add(y.o); }
  PARCA.forEach((c, i) => { const o = grup(c.yap(0.8)), x = (i - 2.5) * 3.3; o.position.set(x, 0, 5.4); t.ekle(o, { ad: c.ad, is: 'Araya koy', yap: () => koy(c.id) }); const y = matYazi(c.ad, 3, 0.72); y.o.position.set(x, 0.02, 7.1); t.sahne.add(y.o); });
  function koy(id: AraParca) { sec = id; const c = PARCA.find((q) => q.id === id)!; orta.clear(); const o = c.yap(1.05); o.traverse((x) => { x.castShadow = true; }); orta.add(o); g.basla(0.4, (u) => { orta.position.y = 0.3 + 2.4 * (1 - u); }); const a = t.q<HTMLAnchorElement>('[data-git]'); a.hidden = !c.sayfa; if (c.sayfa) { a.href = `/elektronik/${c.sayfa.includes('/') ? c.sayfa : `temel-komponentler/${c.sayfa}`}/`; a.textContent = `${c.ad} sayfası →`; } kok.querySelectorAll<HTMLElement>('[data-parca]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.parca === id)));
    const r = araGuc(id), mw = (w: number) => (w * 1000 < 0.005 ? '0' : say(w * 1000, w < 0.001 ? 2 : 0)); if (id === 'transistor') t.soyle('Lamba yandı', `Kaynak ${mw(r.giren)} mW verdi, lamba ${mw(r.lamba)} mW aldı. Fark ayrı pilden geldi; transistör yalnız vanayı açtı. Aktif parça bu.`); else t.soyle('Lamba yanmıyor', `Kaynak ${mw(r.giren)} mW verdi, lambaya ${mw(r.lamba)} mW ulaştı. ${c.not}`); t.iste(); }
  t.her((dt) => { const h = g.adim(dt), r = araGuc(sec), hd = g.var ? 0 : r.lamba / ZAYIF.tam < 0.01 ? 0 : (r.lamba / ZAYIF.tam) ** 0.5; p += (hd - p) * Math.min(1, dt * 9); if (Math.abs(hd - p) < 0.004) p = hd; l.yak(p); kucuk.ilerle(dt, r.i ? 1.2 : 0); buyuk.o.visible = sec === 'transistor'; buyuk.ilerle(dt, sec === 'transistor' ? 5 : 0); return h || p !== hd || r.i > 0; });
  kok.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-parca]'); if (b) koy(b.dataset.parca as AraParca); });
  koy('tel'); (kok as unknown as { __tz: unknown }).__tz = { durum: () => ({ sec, p }) };
}
