"""gokyuzu-hiz.json üretir: gokyuzu.json'daki her yıldızın öz hareketi ve görüş doğrultusu hızı, aynı sırayla.
Çalıştır: python3 araclar/gokyuzu-hiz.py hygdata_v41.csv
Girdi: HYG v4.1, https://github.com/astronexus/HYG-Database (hyg/CURRENT/hygdata_v41.csv), CC BY-SA 4.0. Ham dosya depoda yok.
Yıldız başına üç tam sayı: öz hareket doğuya (cos dec içinde) ve kuzeye, mas/yıl; görüş doğrultusu hızı, 0,1 km/s (artı: uzaklaşıyor).
"""
import csv, json, math, sys
G = json.load(open('public/astronomi/gokyuzu.json'))['yildiz']
kova = {}
for r in csv.DictReader(open(sys.argv[1], encoding='utf8')):
    if r['id'] == '0' or float(r['mag']) > 7: continue
    ra, dec = float(r['ra']) * 15, float(r['dec'])
    kova.setdefault(math.floor(dec), []).append((ra, dec, r))
cik, kotu, rvsiz = [], 0, 0
for i in range(0, len(G), 6):
    ra, dec, m = G[i] / 1000, G[i + 1] / 1000, G[i + 2]
    k0 = math.floor(dec)
    aday = [(math.hypot(((a - ra + 180) % 360 - 180) * math.cos(math.radians(dec)), d - dec), abs(float(x['mag']) * 100 - m), x) for k in (k0 - 1, k0, k0 + 1) for a, d, x in kova.get(k, [])]
    u, dm, r = min((z for z in aday if z[0] < 0.003), key=lambda z: (z[1], z[0]), default=(9, 9, None))
    if r is None or dm > 1.01: kotu += 1; print('eşleşmedi', i // 6, G[i:i + 6], u, dm); continue
    rv = float(r['rv'] or 0); rvsiz += rv == 0
    cik += [round(float(r['pmra'])), round(float(r['pmdec'])), round(rv * 10)]
print('yıldız', len(cik) // 3, 'eşleşmeyen', kotu, 'görüş hızı 0 olan', rvsiz)
assert kotu == 0
json.dump({'hiz': cik}, open('public/astronomi/gokyuzu-hiz.json', 'w'), separators=(',', ':'))
