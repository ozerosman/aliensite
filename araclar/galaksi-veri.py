#!/usr/bin/env python3 -I
"""Evren gezgini (v0.35) için galaksi verisini üretir. Ham katalog dosyaları depoya KONMAZ; yalnız çizim için türetilmiş küçük çıktı yazılır.

Girdiler (hepsini sen indirirsin, depoya girmezler):
  1. 2MRS ana katalog sürüm 2.5   → data/2mrs_1175_done.dat   (github.com/BrutishGuy/pyfriends)
  2. Lambert ve ark. 2020 grup kataloğu → Table1.csv, Table3.csv (github.com/TrystanScottLambert/2mrs_groupcatalog_dash)
  3. Local Volume Database (Pace) → data/dwarf_all.csv (github.com/apace7/local_volume_database, CC0)
  4. public/astronomi/derin.json (OpenNGC süzmesi, sitede zaten var)

Kullanım:
  python3 -I araclar/galaksi-veri.py 2mrs_1175_done.dat Table1.csv Table3.csv dwarf_all.csv public/astronomi

Çıktılar (public/astronomi/):
  galaksiler.bin     2MRS'ten türetilmiş sütunlar (bicim: evren.json → "bicim")
  evren.json         gruplar, adlı galaksiler, ölçülmüş uzaklıklar, kaynaklar, istatistik
  yerel-grup.json    LVDB'den 4 Mpc içindeki cüce galaksiler (CC0)
  kozmik-ag.bin      Zel'dovich yaklaşımıyla üretilmiş MODEL ağ: 800 Mpc'lik periyodik kutuda izleyici noktalar

Telif: 2MRS README'si dosyaların yeniden dağıtılmamasını ister. Burada yalnız konum (0,01° kesinlikle), kırmızıya kayma, K kadiri,
eksen oranı, tür kodu ve grup numarası var; kimlik, bibkod ve ışıkölçüm sütunları atılır. Kaynaklar: Huchra ve ark. 2012 (ApJS 199, 26),
Macri ve ark. 2019 (ApJS 245, 6), Lambert ve ark. 2020 (MNRAS 497, 1906), orijinal adres http://tdc-www.harvard.edu/2mrs/.
"""
import csv, json, math, re, struct, sys
import numpy as np

if len(sys.argv) != 6:
    sys.exit(__doc__)
DAT, T1, T3, LVDB, CIKTI = sys.argv[1:]
D2R = math.pi / 180

# ---------------------------------------------------------------- 2MRS
def ayir(satir):
    t = satir.split()
    if len(t) < 29:
        return None
    try:
        T = None  # 'type' sütunu yalnız küçük bir altkümede dolu ve metin; çizimde kullanılmıyor
        return dict(id=t[0], ra=float(t[1]), dec=float(t[2]), l=float(t[3]), b=float(t[4]), k=float(t[5]), rr=float(t[18]), ba=float(t[20]),
                    tip=None if T is None or T >= 98 else T, v=float(t[-5]), cat=t[-1])
    except (ValueError, AttributeError):
        return None

gal = [g for g in (ayir(s) for s in open(DAT) if not s.startswith('#')) if g]
print('2MRS satır:', len(gal))

# ---------------------------------------------------------------- Lambert grupları
grup1 = {}
for r in csv.DictReader(open(T1)):
    grup1[int(r['Group_ID'])] = r
uye = {}
for r in csv.DictReader(open(T3)):
    uye[r['2MASS ID'].strip()] = (int(r['Group ID']), float(r['V_cmb']))

# ---------------------------------------------------------------- CMB çatısı
# CMB dipolü: 369,82 km/s, yön l=264,021°, b=48,253° (Planck 2018 I; değerler kaynaktan yeniden okunmadı, "yaklaşık")
LD, BD, VD = 264.021 * D2R, 48.253 * D2R, 369.82
def cmb(v, l, b):
    l, b = l * D2R, b * D2R
    return v + VD * (math.sin(b) * math.sin(BD) + math.cos(b) * math.cos(BD) * math.cos(l - LD))

# ---------------------------------------------------------------- LVDB: ölçülmüş uzaklıklar
lv = list(csv.DictReader(open(LVDB)))
def fl(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None
yer_cuce = [(fl(x['ra']), fl(x['dec']), fl(x['distance']), x['key'], x['name']) for x in lv if fl(x['distance']) and fl(x['ra']) is not None]
# ev sahibi galaksi anahtarı → uydularının uzaklık medyanı (ev sahibinin kendi ölçümü değil)
uydu = {}
for x in lv:
    h = x['host']
    d = fl(x['distance'])
    if h and d and x['host'] not in ('mw', 'lmc', 'lg_ism'):
        uydu.setdefault(h, []).append(d)
host_d = {h: float(np.median(v)) for h, v in uydu.items() if len(v) >= 3}
def anahtar(cat):
    c = cat.lower()
    c = re.sub(r'^messier_0*(\d+)([a-z]?)$', lambda m: f'm_{int(m.group(1)):03d}' + (m.group(2) or ''), c)
    return c
EL = {'MESSIER_031': (785.0, 'McConnachie ve ark. 2005 (TRGB)'), 'MESSIER_033': (809.0, 'McConnachie ve ark. 2005 (TRGB)')}  # kpc; makaleden doğrulandı

# ---------------------------------------------------------------- derin.json eşleme (teleskop görünürlüğü için)
derin = json.load(open(CIKTI + '/derin.json'))
dra = np.array([r[2] for r in derin]); ddec = np.array([r[3] for r in derin]); dtur = [r[1] for r in derin]
def derin_bul(ra, dec):
    dd = np.hypot((dra - ra) * math.cos(dec * D2R), ddec - dec)
    i = int(np.argmin(dd))
    return i if dd[i] * 60 < 1.5 and dtur[i] in ('G', 'GPair', 'GTrpl', 'GGroup') else None

# ---------------------------------------------------------------- sütunlar
N = len(gal)
cz = np.zeros(N, np.int32); ra = np.zeros(N, np.uint16); dec = np.zeros(N, np.int16); K = np.zeros(N, np.int16)
rr = np.zeros(N, np.int16); gr = np.zeros(N, np.uint16); dr = np.full(N, 65535, np.uint16); ba = np.zeros(N, np.uint8); tp = np.full(N, 127, np.int8)
olc = {}   # indeks → [kpc, kaynak kodu]
adlar = {}
istat = dict(toplam=N, olculen_uzaklik=0, grup_uyesi=0)
dis_derin = 0
for i, g in enumerate(gal):
    u = uye.get(g['id'])
    v = u[1] if u else cmb(g['v'], g['l'], g['b'])
    cz[i] = int(round(v)); ra[i] = int(round(g['ra'] * 100)) % 36000; dec[i] = int(round(g['dec'] * 100)); K[i] = int(round(g['k'] * 100))
    rr[i] = int(round(g['rr'] * 100)); ba[i] = int(round(max(0, min(1, g['ba'])) * 100)); tp[i] = 127 if g['tip'] is None else max(-9, min(30, g['tip']))
    gr[i] = u[0] if u else 0
    if u: istat['grup_uyesi'] += 1
    j = derin_bul(g['ra'], g['dec'])
    if j is not None: dr[i] = j
    # ölçülmüş uzaklık: önce elle (M31, M33), sonra LVDB cücesi (konum 3′ içinde), sonra ev sahibi uydu medyanı
    if g['cat'] in EL:
        olc[i] = [EL[g['cat']][0], 1]
    else:
        en = None
        for (r_, d_, dist, key, name) in yer_cuce:
            if abs(r_ - g['ra']) < 0.2 and abs(d_ - g['dec']) < 0.1:
                s = math.hypot((r_ - g['ra']) * math.cos(g['dec'] * D2R), d_ - g['dec']) * 60
                if s < 3 and (en is None or s < en[0]): en = (s, dist)
        if en: olc[i] = [round(en[1], 1), 2]
        else:
            h = host_d.get(anahtar(g['cat']))
            if h: olc[i] = [round(h, 1), 3]
    if re.match(r'^(MESSIER|NGC|IC|UGC|PGC)_', g['cat']) and g['k'] < 8.6:
        adlar[i] = g['cat'].replace('_', ' ').replace('MESSIER ', 'M ').lstrip()
istat['olculen_uzaklik'] = len(olc)

import os
with open(CIKTI + '/galaksiler.bin', 'wb') as f:
    for a in (cz, ra, dec, K, rr, gr, dr, ba, tp):
        f.write(a.tobytes())

gruplar = []
for gid, r in grup1.items():
    gruplar.append([gid, float(r['Ra']), float(r['Dec']), int(r['V_cmb']), int(r['Nmem']), int(r['Dispersion']), float(r['R200']), r['Other Names'].strip().replace('_', ' ') if r['Other Names'].strip() not in ('-', '') else ''])
gruplar.sort(key=lambda x: x[0])

evren = dict(
    n=N,
    bicim=['cz_cmb Int32 km/s', 'ra Uint16 (0,01°)', 'dec Int16 (0,01°)', 'K Int16 (0,01 mag)', 'log10 r_iso Int16 (0,01; r yay saniyesi, K=20 eşyoğunluk yarıçapı)', 'grup Uint16 (0 yok)', 'derin Uint16 (derin.json satırı, 65535 yok)', 'b/a Uint8 (0,01)', 'tür Int8 (ZCAT, 127 bilinmiyor)'],
    gruplar_bicim=['id', 'ra°', 'dec°', 'V_cmb km/s', 'üye sayısı', 'hız dağılımı km/s', 'R200 Mpc', 'ad'],
    gruplar=gruplar, adlar=adlar, olculen={str(k): v for k, v in olc.items()},
    olculen_kod={'1': 'McConnachie ve ark. 2005 (TRGB; M31 785 kpc, M33 809 kpc)', '2': 'Local Volume Database (Pace 2025, CC0)', '3': 'Local Volume Database: ev sahibinin uydularının uzaklık medyanı'},
    istatistik=istat,
    kaynaklar=['Huchra ve ark. 2012, ApJS 199, 26 (2MRS)', 'Macri ve ark. 2019, ApJS 245, 6 (2MRS sürüm 2.x)', 'Lambert ve ark. 2020, MNRAS 497, 1906 (grup kataloğu)', 'Pace 2025, OJAp 8 (Local Volume Database)', 'OpenNGC, Verga, CC BY-SA 4.0'],
    adres='http://tdc-www.harvard.edu/2mrs/',
)
json.dump(evren, open(CIKTI + '/evren.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# ---------------------------------------------------------------- Yerel Grup cüceleri (LVDB, CC0)
yg = []
for x in lv:
    d = fl(x['distance'])
    if d and d < 4000 and fl(x['ra']) is not None:
        yg.append([x['key'], x['name'], round(fl(x['ra']), 4), round(fl(x['dec']), 4), round(d, 1), round(fl(x['M_V']), 2) if fl(x['M_V']) is not None else None,
                   round(fl(x['rhalf']), 2) if fl(x['rhalf']) is not None else None, round(fl(x['ellipticity']), 2) if fl(x['ellipticity']) is not None else None,
                   round(fl(x['position_angle']), 0) if fl(x['position_angle']) is not None else None, x['host'], x['ref_distance']])
json.dump(dict(bicim=['anahtar', 'ad', 'ra°', 'dec°', 'uzaklık kpc', 'M_V', 'yarı ışık yarıçapı ′', 'basıklık', 'konum açısı °', 'ev sahibi', 'uzaklık kaynağı'], kaynak='Local Volume Database, Pace 2025, CC0 (github.com/apace7/local_volume_database)', satirlar=yg),
          open(CIKTI + '/yerel-grup.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('Yerel Grup cüce:', len(yg))

# ---------------------------------------------------------------- Zel'dovich ağı (MODEL)
rng = np.random.default_rng(20261225)
NG, L = 128, 800.0
h, Om, Ob, ns, s8 = 0.674, 0.315, 0.0224 / 0.674 ** 2, 0.965, 0.811   # H0, Ωm, σ8: Planck 2018 VI özeti; ns ve Ωb h² yaklaşık (tablodan doğrulanmadı)
k1 = 2 * np.pi * np.fft.fftfreq(NG, d=L / NG)
kx, ky, kz = np.meshgrid(k1, k1, k1[: NG // 2 + 1], indexing='ij')
kk = np.sqrt(kx ** 2 + ky ** 2 + kz ** 2); kk[0, 0, 0] = 1
G = Om * h * math.exp(-Ob * (1 + math.sqrt(2 * h) / Om))
q = kk / (G * h)    # BBKS
T = np.log(1 + 2.34 * q) / (2.34 * q) * (1 + 3.89 * q + (16.1 * q) ** 2 + (5.46 * q) ** 3 + (6.71 * q) ** 4) ** -0.25
P = kk ** ns * T ** 2
# σ8 normalizasyonu
ks = np.logspace(-4, 1, 4000); qs = ks / (G * h); Ts = np.log(1 + 2.34 * qs) / (2.34 * qs) * (1 + 3.89 * qs + (16.1 * qs) ** 2 + (5.46 * qs) ** 3 + (6.71 * qs) ** 4) ** -0.25
x = ks * 8 / h; W = 3 * (np.sin(x) - x * np.cos(x)) / x ** 3
sig2 = np.trapezoid(ks ** 2 * ks ** ns * Ts ** 2 * W ** 2 / (2 * np.pi ** 2), ks)
P *= s8 ** 2 / sig2
P[0, 0, 0] = 0
Rs = 4.0   # Mpc yumuşatma: kabuk kesişimi olmasın
ruzun = np.fft.rfftn(rng.standard_normal((NG, NG, NG)))
dk = ruzun * np.sqrt(P / (L / NG) ** 3) * np.exp(-0.5 * (kk * Rs) ** 2)
dk[0, 0, 0] = 0
psi = [np.fft.irfftn(1j * kc / kk ** 2 * dk, s=(NG, NG, NG)) for kc in (kx, ky, kz)]
g1 = (np.arange(NG) + 0.5) * L / NG
qx, qy, qz = np.meshgrid(g1, g1, g1, indexing='ij')
pos = np.stack([(qx + psi[0]) % L, (qy + psi[1]) % L, (qz + psi[2]) % L], -1).reshape(-1, 3)
idx = np.floor(pos / L * NG).astype(int) % NG
yog = np.zeros((NG, NG, NG)); np.add.at(yog, (idx[:, 0], idx[:, 1], idx[:, 2]), 1)
w = yog[idx[:, 0], idx[:, 1], idx[:, 2]] ** 1.4
w /= w.sum()
SEC = 7000
pick = rng.choice(len(pos), size=SEC, replace=False, p=w)
izl = pos[pick] + rng.uniform(-L / NG / 2, L / NG / 2, (SEC, 3))
# gözlemciyi orta yoğunlukta bir yere koy: kutu merkezi, yoğunluğu ortalamaya yakın hücre
ort = yog.mean(); cand = np.argwhere((yog > 0.8 * ort) & (yog < 2.0 * ort))
o = (cand[len(cand) // 2] + 0.5) * L / NG
izl = ((izl - o + L / 2) % L) - L / 2
open(CIKTI + '/kozmik-ag.bin', 'wb').write(izl.astype(np.float32).tobytes())
json.dump(dict(L=L, n=SEC, birim='Mpc', yontem="Zel'dovich yaklaşımı, BBKS aktarım fonksiyonu, σ8=0,811; Gauss yumuşatma 4 Mpc; izleyiciler yoğunluk^1,4 ağırlıklı seçilmiş", tohum=20261225), open(CIKTI + '/kozmik-ag.json', 'w'))
print('ağ izleyici:', SEC, 'ağ rms δ ~', float(np.std(yog / ort - 1)))
print(istat, 'derin eşleşen:', int((dr != 65535).sum()))
