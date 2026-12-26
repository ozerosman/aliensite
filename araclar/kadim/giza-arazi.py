#!/usr/bin/env python3
"""Giza arazisi: iki SRTM karosundan (N29E031, N30E031; 1 yay saniyesi) bir pencere keser, temizler, Terrarium PNG yazar.

  python3 araclar/kadim/giza-arazi.py N29E031.hgt.gz N30E031.hgt.gz

Pencere: 31,00–31,30 D × 29,90–30,06 K (1080×576 piksel; yaklaşık 26,8 m × 30,9 m).
Çıktı: public/kadim/giza/arazi.png (Terrarium: yükseklik = R·256 + G + B/256 − 32768) ve meta.json.

Bilinmesi gerekenler (sayfada da yazıyor):
  * SRTM bir YÜZEY modeli (DSM, 2000): piramitler, yapılar, ağaçlar içinde. Piramit ucunu yakalayamıyor (Hufu'nun ucu 108 m okunuyor).
    Bu yüzden her piramidin tabanı çevresindeki arazinin ortancasına düzleştirilir; piramit yüksekliği veriden ALINMAZ.
  * 30 m piksel Sfenks'i, mastabaları, ocak çukurlarını çözmez; yakın zemin ayrıntısı sahnede "tamamlama".
  * Vadi (≈ 45 m altı) hafifçe yumuşatılır: kentin ve tarlaların gürültüsünü süpürür, yükseklik düzenini bozmaz.
Ham .hgt dosyaları depoya girmez; yalnız bu çıktı girer.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'kuran'))
import importlib.util
_s = importlib.util.spec_from_file_location('yukseklik_isle', Path(__file__).resolve().parent.parent / 'kuran' / 'yukseklik-isle.py')
_m = importlib.util.module_from_spec(_s)
_s.loader.exec_module(_m)  # type: ignore
oku_hgt, terrarium = _m.oku_hgt, _m.terrarium

D0, D1, K0, K1 = 31.00, 31.30, 29.90, 30.06
N = 3600
GEN = round((D1 - D0) * N)  # 1080
YUK = round((K1 - K0) * N)  # 576

# Yaklaşık konumlar (metre doğruluğu iddia edilmez; sahnede "tamamlama"): enlem, boylam, taban kenarı (m), temizleme yarıçapı (m)
PIRAMITLER = {
    'hufu': (29.97917, 31.13417, 230.33),
    'hafre': (29.97611, 31.13083, 215.25),
    'menkaure': (29.97250, 31.12833, 105.5),
}
SFENKS = (29.97556, 31.13750)


def karo(yol: Path):
    v, sinir, _ = oku_hgt(yol)
    return v, sinir


def mozaik(a: Path, b: Path):
    (v1, s1), (v2, s2) = karo(a), karo(b)
    guney, kuzey = (v1, v2) if s1[1] < s2[1] else (v2, v1)
    # satır 0 = karonun kuzey kenarı
    c0, c1 = round((D0 - 31) * N), round((D1 - 31) * N)
    r_kuz0 = round((31 - K1) * N)           # kuzey karosunda pencerenin üstü
    kuz = kuzey[r_kuz0:N, c0:c1]            # 30,06 → 30,00 (üstteki satır dahil)
    gun = guney[1:round((30 - K0) * N) + 1, c0:c1]  # 30,00 satırı kuzeyle ortak: bir atla
    h = np.vstack([kuz, gun])[:YUK, :GEN].astype('float32')
    return h


def pikselMetre():
    ort = math.radians((K0 + K1) / 2)
    return (D1 - D0) / GEN * 111320 * math.cos(ort), (K1 - K0) / YUK * 110950


def piksel(enlem, boylam):
    return (boylam - D0) / (D1 - D0) * GEN, (K1 - enlem) / (K1 - K0) * YUK


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    h = mozaik(Path(sys.argv[1]), Path(sys.argv[2]))
    assert h.shape == (YUK, GEN), h.shape
    ham = h.copy()
    mx, my = pikselMetre()
    # vadiyi yumuşat
    yum = gaussian_filter(h, 1.6)
    w = np.clip((h - 38) / 14, 0, 1)
    h = (1 - w) * yum + w * h
    # piramit tabanlarını düzleştir
    zemin = {}
    yy, xx = np.mgrid[0:YUK, 0:GEN]
    for ad, (f, l, taban) in PIRAMITLER.items():
        cx, cy = piksel(f, l)
        r = taban / math.sqrt(2) * 1.2 + 25
        d = np.hypot((xx - cx) * mx, (yy - cy) * my)
        halka = (d > r + 20) & (d < r + 90)
        z = float(np.median(ham[halka]))
        # kenara doğru yumuşak geçiş
        k = np.clip((r + 20 - d) / 20, 0, 1)
        h = h * (1 - k) + z * k
        zemin[ad] = round(z, 1)
    cx, cy = piksel(*SFENKS)
    zemin['sfenks'] = round(float(ham[int(cy) - 2:int(cy) + 3, int(cx) - 2:int(cx) + 3].mean()), 1)
    # Nil tohumu: nehir şeridinin en alçak pikselleri
    x0, x1 = piksel(30.0, 31.19)[0], piksel(30.0, 31.25)[0]
    y0, y1 = piksel(30.05, 31.2)[1], piksel(29.95, 31.2)[1]
    seri = ham[int(y0):int(y1), int(x0):int(x1)]
    iy, ix = np.unravel_index(np.argmin(gaussian_filter(seri, 2)), seri.shape)
    seed = [int(x0) + int(ix), int(y0) + int(iy)]
    h = np.clip(h, -50, 600)
    out = Path(__file__).resolve().parent.parent.parent / 'public' / 'kadim' / 'giza'
    out.mkdir(parents=True, exist_ok=True)
    Image.fromarray(terrarium(h.astype('float32')), 'RGB').save(out / 'arazi.png', optimize=False)
    meta = {
        'sinir': [D0, K0, D1, K1], 'genislik': GEN, 'yukseklik': YUK, 'pikselM': [round(mx, 2), round(my, 2)],
        'zemin': zemin, 'nilTohumu': seed, 'nilTohumuYuk': round(float(ham[seed[1], seed[0]]), 1),
        'enAlcak': round(float(h.min()), 1), 'enYuksek': round(float(h.max()), 1),
        'kaynak': 'SRTM 1 yay saniyesi (N29E031, N30E031), yüzey modeli; piramit tabanları düzleştirilmiş, vadi yumuşatılmış',
    }
    (out / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print(json.dumps(meta, ensure_ascii=False))


main()
