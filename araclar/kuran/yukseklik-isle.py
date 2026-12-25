#!/usr/bin/env python3
"""Kuran haritası için yükseklik verisini işler (v0.19).

Girdi : bir yükseklik rasteri (metre), eşdikdörtgen (EPSG:4326, enlem-boylam) ızgara.
          - GeoTIFF: `pip install rasterio numpy pillow` gerekir (SRTM, Copernicus GLO-30, GEBCO vb.)
          - .hgt / .hgt.gz: SRTM karosu (v0.31); kapsadığı kutu dosya adından okunur (N21E039 → 39–40 D, 21–22 K)
          - .npy   : float32 dizisi (satırlar kuzeyden güneye); --npy-sinir ile kapsadığı kutu verilir
Çıktı : public/kuran/arazi/ altında
          taban.png         bütün harita penceresi (varsayılan 28–64 D, 6–42 K), düşük çözünürlük
          <detay>.png       ayrıntılı döşemeler (varsayılan: Hicaz)
          meta.json         site bunu okur; dosya yoksa harita düz arazi çizer
Kodlama: Terrarium PNG, yükseklik = R·256 + G + B/256 − 32768 (metre). Her piksel hücre merkezidir.
Küçültmede kutu ortalaması (BOX) alınır: dağ zirveleri biraz yumuşar, gürültü olmaz.

Kullanım:
  python3 araclar/kuran/yukseklik-isle.py --girdi veri/gebco.tif --kaynak "GEBCO 2024"
  python3 araclar/kuran/yukseklik-isle.py --girdi sentetik.npy --npy-sinir 28 6 64 42 --kaynak "deneme"

Şehir penceresi ekleme (v0.31): taban ve Hicaz'a dokunmadan meta.json'a bir ayrıntı penceresi ekler ya da yeniler:
  python3 araclar/kuran/yukseklik-isle.py --girdi N21E039.hgt.gz --ekle mekke --sinir 39.60 21.28 39.99 21.55 --genislik 1404 --tam-metre --kaynak "SRTM 1″ (Şubat 2000), Mapzen skadi"

Not: Site yalnız karayı kabartır (deniz tabanı çizilmez); bu yüzden negatif değerler korunur ama çizimde 0 sayılır.
"""
import argparse
import gzip
import json
import math
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SINIR = (28.0, 6.0, 64.0, 42.0)  # kiyi.json ve site.config.ts → kuran.harita.sinir ile aynı olmalı
TABAN_GEN = 1024
# ad: (sinir, genişlik px). Yükseklik px = genişlik · (enlem aralığı / boylam aralığı) ; yaklaşık 1 km/px
DETAYLAR = {'hicaz': ((36.0, 18.0, 44.0, 28.0), 960)}


def oku_hgt(girdi: Path):
    """SRTM .hgt (büyük bayt sıralı int16, kare) ya da .hgt.gz. Kutu dosya adından: N21E039 → [39, 21, 40, 22]."""
    m = re.match(r'([NS])(\d{2})([EW])(\d{3})', girdi.name.split('.')[0].split('-')[-1].upper())
    if not m:
        sys.exit(f'Dosya adından karo konumu okunamadı: {girdi.name} (N21E039.hgt gibi olmalı)')
    enlem = int(m.group(2)) * (1 if m.group(1) == 'N' else -1)
    boylam = int(m.group(4)) * (1 if m.group(3) == 'E' else -1)
    ham = gzip.open(girdi, 'rb').read() if girdi.name.endswith('.gz') else girdi.read_bytes()
    n = round((len(ham) / 2) ** 0.5)
    if n * n * 2 != len(ham):
        sys.exit(f'.hgt boyutu kare değil: {len(ham)} bayt')
    veri = np.frombuffer(ham, dtype='>i2').reshape(n, n).astype('float32')
    return veri, (boylam, enlem, boylam + 1, enlem + 1), -32768.0


def oku(girdi: Path, npy_sinir):
    if girdi.name.endswith('.hgt') or girdi.name.endswith('.hgt.gz'):
        return oku_hgt(girdi)
    if girdi.suffix == '.npy':
        if not npy_sinir:
            sys.exit('--npy-sinir (boylam0 enlem0 boylam1 enlem1) gerekli')
        return np.load(girdi).astype('float32'), tuple(npy_sinir), None
    try:
        import rasterio
    except ImportError:
        sys.exit('GeoTIFF için rasterio gerekli: pip install rasterio (ya da veriyi .npy olarak ver)')
    with rasterio.open(girdi) as k:
        veri = k.read(1).astype('float32')
        b = k.bounds
        if k.crs is not None and k.crs.to_epsg() != 4326:
            sys.exit(f'Girdi EPSG:4326 olmalı, bu {k.crs}. Önce: gdalwarp -t_srs EPSG:4326 ...')
        return veri, (b.left, b.bottom, b.right, b.top), k.nodata


def pencere(veri, sinir, hedef_sinir, gen, yuk):
    """Kaynak rasterinin `hedef_sinir` penceresini gen×yuk piksele indirger (kutu ortalaması / çift doğrusal)."""
    h, w = veri.shape
    b0, e0, b1, e1 = sinir
    x0 = (hedef_sinir[0] - b0) / (b1 - b0) * w
    x1 = (hedef_sinir[2] - b0) / (b1 - b0) * w
    y0 = (e1 - hedef_sinir[3]) / (e1 - e0) * h
    y1 = (e1 - hedef_sinir[1]) / (e1 - e0) * h
    if x0 < -1e-6 or y0 < -1e-6 or x1 > w + 1e-6 or y1 > h + 1e-6:
        sys.exit(f'Veri {hedef_sinir} penceresini kapsamıyor (veri kutusu {sinir})')
    img = Image.fromarray(veri, mode='F')
    kucultme = (x1 - x0) > gen or (y1 - y0) > yuk
    return np.asarray(img.resize((gen, yuk), Image.BOX if kucultme else Image.BILINEAR, box=(x0, y0, x1, y1)))


def terrarium(h: np.ndarray, tam_metre=False) -> np.ndarray:
    v = np.clip(h, -11000, 9000).astype('float64') + 32768.0
    if tam_metre:
        v = np.rint(v)
    r = np.floor(v / 256.0)
    g = np.floor(v - r * 256.0)
    b = np.floor((v - np.floor(v)) * 256.0)
    return np.stack([r, g, b], axis=-1).astype('uint8')


def yaz(dizin: Path, ad: str, veri, sinir, hedef_sinir, gen, kaynak_nodata, tam_metre=False):
    yuk = round(gen * (hedef_sinir[3] - hedef_sinir[1]) / ((hedef_sinir[2] - hedef_sinir[0])))
    h = pencere(veri, sinir, hedef_sinir, gen, yuk)
    if kaynak_nodata is not None:
        h = np.where(h <= kaynak_nodata + 1, 0.0, h)
    h = np.nan_to_num(h, nan=0.0)
    Image.fromarray(terrarium(h, tam_metre), 'RGB').save(dizin / f'{ad}.png')
    return {'dosya': f'{ad}.png', 'sinir': list(hedef_sinir), 'genislik': gen, 'yukseklik': yuk,
            'enAlcak': float(h.min()), 'enYuksek': float(h.max())}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--girdi', required=True, type=Path)
    ap.add_argument('--npy-sinir', nargs=4, type=float)
    ap.add_argument('--kaynak', default='', help="haritada gösterilecek kaynak adı (ör. 'GEBCO 2024')")
    ap.add_argument('--olcek', type=float, default=1.0, help='çıktı genişliklerini bu oranla küçültür (kaba kaynakta 0.5 yeter)')
    ap.add_argument('--tam-metre', action='store_true', help='yüksekliği tam metreye yuvarlar (dosya çok küçülür)')
    ap.add_argument('--cikti', type=Path, default=Path('public/kuran/arazi'))
    ap.add_argument('--ekle', metavar='AD', help='yalnız bu adla bir ayrıntı penceresi ekler/yeniler (taban ve öteki pencerelere dokunmaz)')
    ap.add_argument('--sinir', nargs=4, type=float, metavar=('B0', 'E0', 'B1', 'E1'), help='--ekle penceresinin kutusu (boylam0 enlem0 boylam1 enlem1)')
    ap.add_argument('--genislik', type=int, help='--ekle penceresinin piksel genişliği')
    a = ap.parse_args()

    veri, sinir, nodata = oku(a.girdi, a.npy_sinir)
    a.cikti.mkdir(parents=True, exist_ok=True)
    if a.ekle:
        if not (a.sinir and a.genislik):
            sys.exit('--ekle için --sinir ve --genislik gerekli')
        yol = a.cikti / 'meta.json'
        meta = json.loads(yol.read_text()) if yol.exists() else {'kaynak': '', 'kodlama': 'terrarium', 'detay': []}
        d = yaz(a.cikti, a.ekle, veri, sinir, tuple(a.sinir), a.genislik, nodata, a.tam_metre)
        d['id'] = a.ekle
        d['kaynak'] = a.kaynak
        meta['detay'] = [x for x in meta.get('detay', []) if x.get('id') != a.ekle] + [d]
        yol.write_text(json.dumps(meta, ensure_ascii=False, indent=1))
        print(f"eklendi: {a.ekle}  {d['genislik']}x{d['yukseklik']} (yükseklik {d['enAlcak']:.0f}…{d['enYuksek']:.0f} m)")
        return
    meta = {'kaynak': a.kaynak, 'kodlama': 'terrarium'}
    t = yaz(a.cikti, 'taban', veri, sinir, SINIR, round(TABAN_GEN * a.olcek), nodata, a.tam_metre)
    meta['taban'] = t
    meta['detay'] = []
    for ad, (s, gen) in DETAYLAR.items():
        d = yaz(a.cikti, ad, veri, sinir, s, round(gen * a.olcek), nodata, a.tam_metre)
        d['id'] = ad
        meta['detay'].append(d)
    (a.cikti / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print(f"yazıldı: {a.cikti}  taban {t['genislik']}x{t['yukseklik']} (yükseklik {t['enAlcak']:.0f}…{t['enYuksek']:.0f} m)")
    for d in meta['detay']:
        print(f"  {d['id']}: {d['genislik']}x{d['yukseklik']}")


if __name__ == '__main__':
    main()
