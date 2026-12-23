// SAHNE: Terslemeyi bozan süreçler (v0.16.2 · Araç 3). Gaz lazeri tipi (en üst seviye üst lazer seviyesi). Kip "tuzak":
// ışınım tuzaklanması alt seviyenin boşalmasını yavaşlatır (etkin γ_l0 → γ_l0 (1 − p)). Kip "carpisma": elektron çarpışmaları
// u ile l'yi ısıl dengeye çeker; oran e^{−ΔE/kT}'ye yaklaşır. Aynı motor ve diyagram "seviye" sahnesindeki gibi.
import { kabukKur, type SahneKodu, type Kabuk } from './kabuk';
import { motorKur, motorIlerle, motorCiz, motorKararli, type Motor } from './motor';
import { sistemKur, type Sistem, type SistemPar } from './fizik';
import { trSayi } from './bicim';
import { rozet } from './cizim';
import { ENERJI, ADLAR, ETIK } from './seviye';

const EK_ETIK = [...ETIK.gaz, { id: 'ke', ad: 'k↓' }, { id: 'ke', ad: 'k↑ = k↓ e^(−ΔE/kT)' }];
const S = { m: null as unknown as Motor, s: null as unknown as Sistem };

const par = (k: Kabuk): SistemPar => ({
  pompa: k.deger('pompa'),
  oran: k.deger('gl0'),
  tuzak: k.kip === 'tuzak' ? k.deger('tuz') : 0,
  carpisma: k.kip === 'carpisma' ? k.deger('ke') : 0,
  ekUL: k.deger('ekul'),
});

function yeniden(k: Kabuk) {
  S.s = sistemKur('gaz', par(k));
  S.m = motorKur(S.s);
}

const kod: SahneKodu = {
  hudKutulari: [
    { baslik: 'Alt seviyenin boşalması', nokta: 'kisit', satirlar: [{ ad: 'γ_l0 / γ_ul (temiz)', id: 'temiz' }, { ad: 'etkin γ_l0 / γ_ul', id: 'etkin', sonuc: true }] },
    { baslik: 'Kararlı hâl', nokta: 'secili', satirlar: [{ ad: 'N_u / N_l', id: 'r', sonuc: true }, { ad: 'durum', id: 'durum' }] },
    { baslik: 'Isıl denge sınırı', nokta: 'gradyan', satirlar: [{ ad: 'e^(−ΔE_ul / kT)', id: 'denge' }, { ad: 'çarpışma hızı k', id: 'ke' }] },
  ],
  dongu: () => 4,
  onAyar(k) {
    k.ayarla('pompa', 5);
    k.ayarla('gl0', 10);
    k.ayarla('tuz', k.kip === 'tuzak' ? 0.8 : 0);
    k.ayarla('ke', 30);
    k.ayarla('ekul', 3);
    yeniden(k);
  },
  girdi(k) {
    S.s = sistemKur('gaz', par(k));
    k.formul(
      k.kip === 'tuzak'
        ? `\\dfrac{N_u}{N_l} = \\dfrac{\\gamma_{l0}\\,(1 - \\parca{p}{gradyan}{p})}{\\parca{gul}{sonuc}{\\gamma_{ul}}} \\;\\Rightarrow\\; p \\to 1 \\text{ olunca alt seviye boşalmıyor, tersleme kayboluyor}`
        : `\\dfrac{N_u}{N_l} \\;\\xrightarrow{\\;k \\to \\infty\\;}\\; e^{-\\Delta E_{ul}/kT} < 1 \\quad (\\text{elektron çarpışmaları } u \\text{ ile } l\\text{'yi ısıl dengeye çeker})`,
    );
    const x = motorKararli(S.s);
    const r = x[S.s.u] / Math.max(x[S.s.l], 1e-12);
    const p = par(k);
    k.hud({
      temiz: trSayi(p.oran, 3),
      etkin: trSayi(p.oran * (1 - (p.tuzak ?? 0)), 3),
      r: trSayi(r, 3),
      durum: r > 1 ? 'tersleme var' : 'tersleme yok',
      denge: trSayi(Math.exp(-(p.ekUL ?? 1)), 3),
      ke: k.kip === 'carpisma' ? trSayi(p.carpisma ?? 0, 3) : '—',
    });
  },
  ilerle(dt, k) {
    motorIlerle(S.m, S.s, dt, (i) => ENERJI.gaz[i]);
    k.saatMetin(`t = ${trSayi(S.m.t, 3)} / γ_ul`);
  },
  ciz(c, k) {
    if (!S.s) return;
    const etik = k.kip === 'carpisma' ? EK_ETIK : ETIK.gaz;
    motorCiz(c, S.m, S.s, ENERJI.gaz, etik, k.vurgu, ADLAR.gaz);
    const x = motorKararli(S.s);
    const r = x[S.s.u] / Math.max(x[S.s.l], 1e-12);
    rozet(c.x, r > 1 ? 'tersleme var' : 'tersleme bozuldu', c.W - 8, 16, r > 1 ? c.C.sonuc : c.C.gradyan, c.R.zemin, { hiza: 'right' });
    if (k.kip === 'tuzak') {
      const p = k.deger('tuz');
        rozet(c.x, `alt seviyeden çıkan foton %${trSayi(p * 100, 3)} olasılıkla geri yutuluyor`, 40, c.H - 18, c.C.kisit, c.R.zemin, { boyut: 10 });
    }
  },
  dugme(ad, k) {
    if (ad === 'bastan') yeniden(k);
  },
  bicim(ad, v) {
    if (ad === 'tuz') return `%${trSayi(v * 100, 3)}`;
    if (ad === 'ekul') return `${trSayi(v, 3)} kT`;
    return trSayi(v, 3);
  },
};

export const kur = (kok: HTMLElement) => kabukKur(kok, kod);
