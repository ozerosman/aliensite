#!/usr/bin/env python3
"""v0.33 Samanyolu verisi. İki dosya üretir (public/astronomi/):
  yakin.json   HYG v4.1'den 10 pc içindeki, gokyuzu.json'da olmayan (6,5 kadirden sönük) yıldızlar. CC BY-SA 4.0.
  nesneler.json  elle derlenmiş küme, bulutsu ve uydu galaksi tablosu; konumlar OpenNGC'den (CC BY-SA 4.0), uzaklıklar tablodaki kaynaklardan.
Kullanım: python3 araclar/samanyolu-veri.py HYG_CSV OPENNGC_CSV
HYG: github.com/astronexus/HYG-Database (hyg/CURRENT/hygdata_v41.csv), OpenNGC: github.com/mattiaverga/OpenNGC (database_files/NGC.csv)
"""
import csv, json, sys, pathlib

hyg_yolu, ngc_yolu = sys.argv[1], sys.argv[2]
cikis = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'astronomi'

# ---------- Yakın yıldızlar ----------
def renk_tahmini(tayf: str) -> float:
    """B−V boşsa tayf harfinden kaba değer (yalnız renk için; uzaklık ve parlaklık etkilenmez)."""
    t = (tayf or '').strip()
    if t.startswith('D'): return 0.0
    return {'O': -0.3, 'B': -0.15, 'A': 0.1, 'F': 0.4, 'G': 0.65, 'K': 1.0, 'M': 1.6}.get(t[:1], 1.5)

yildiz, ad = [], {}
for r in csv.DictReader(open(hyg_yolu)):
    if not r['dist'] or r['proper'] == 'Sol': continue
    d = float(r['dist'])
    if not (0 < d <= 10) or float(r['mag']) <= 6.5: continue
    ci = float(r['ci']) if r['ci'] else renk_tahmini(r['spect'])
    i = len(yildiz) // 5
    yildiz += [round(float(r['ra']) * 15 * 1000), round(float(r['dec']) * 1000), round(float(r['mag']) * 100), round(ci * 100), round(d * 1000)]
    ad_ = r['proper'] or ((r['gl'] if r['gl'].startswith(('Gl ', 'GJ ')) else 'Gl ' + r['gl']) if r['gl'] else '') or (f"HIP {r['hip']}" if r['hip'] else '') or (f"HD {r['hd']}" if r['hd'] else '')
    if ad_: ad[i] = ad_
(cikis / 'yakin.json').write_text(json.dumps({'yildiz': yildiz, 'ad': ad}, ensure_ascii=False, separators=(',', ':')))
print('yakin.json', len(yildiz) // 5, 'yıldız')

# ---------- Küme, bulutsu, uydu galaksi ----------
ngc = {r['Name']: r for r in csv.DictReader(open(ngc_yolu), delimiter=';')}
def konum(ad_):
    r = ngc[ad_]
    h, m, s = r['RA'].split(':'); d, dm, ds = r['Dec'].split(':')
    ra = (float(h) + float(m) / 60 + float(s) / 3600) * 15
    isaret = -1 if d.startswith('-') else 1
    dec = isaret * (abs(float(d)) + float(dm) / 60 + float(ds) / 3600)
    return round(ra, 3), round(dec, 3), float(r['MajAx'] or 0) / 60  # derece
BV21 = 'Baumgardt ve Vasiliev 2021 (Gaia EDR3, HST), yaklaşık'
GAIA = 'Gaia DR2 küme çalışmaları, yaklaşık'
# kimlik, ad, tür, ngc_adı | (ra, dec, açısal çap derece), uzaklık pc, ±pc, yaş, yarıçap pc (None: açısal çapın yarısı), kaynak, bilgi
T = [
 ('hyades', 'Hyades', 'açık küme', None, (66.75, 15.87, 0), 47.5, 1, '~650 milyon yıl', 10, 'Lodieu ve ark. 2019 (Gaia DR2), yaklaşık', "Dünya'ya en yakın açık küme; Boğa'nın V biçimini o çizer. Aldebaran kümeye ait değil, önünde duran bir yıldız."),
 ('pleiades', 'Pleiades (M45)', 'açık küme', None, (56.75, 24.12, 0), 136, 2, '~100 milyon yıl', 8, GAIA, 'Genç ve sıcak yıldızlar; çıplak gözle altı yedi tanesi seçilir. Yıldızların arasındaki mavi sis kümenin kendi gazı değil, geçtiği bir toz bulutu.'),
 ('praesepe', 'Praesepe (M44)', 'açık küme', 'NGC2632', None, 187, 3, '~700 milyon yıl', 8, GAIA, 'Yengeç takımyıldızında, karanlık gökte çıplak gözle sisli bir leke.'),
 ('comaber', 'Berenikes Saçı kümesi (Mel 111)', 'açık küme', None, (186.0, 25.85, 0), 86, 2, '~700 milyon yıl', 7, GAIA, 'Dağınık ve yakın; çoğu yıldızı çıplak gözle görülür.'),
 ('alfaper', 'Alfa Persei kümesi (Mel 20)', 'açık küme', None, (51.08, 49.86, 0), 175, 3, '~60 milyon yıl', 12, GAIA, "Perseus'ta, Mirfak çevresinde gevşek ve genç bir küme."),
 ('ic2602', 'IC 2602 (Güney Ülker)', 'açık küme', 'IC2602', None, 150, 3, '~45 milyon yıl', 8, GAIA, 'Güney gökyüzünün Ülker benzeri; teta Carinae kümeye ait.'),
 ('m7', 'M7 (Batlamyus kümesi)', 'açık küme', 'NGC6475', None, 285, 10, '~220 milyon yıl', 8, GAIA, "Akrep'in kuyruğunda; Batlamyus MS 2. yüzyılda kaydetmiş."),
 ('m6', 'M6 (Kelebek)', 'açık küme', 'NGC6405', None, 490, 20, '~95 milyon yıl', 8, GAIA, "Akrep'te, kanat gibi açılmış yıldız dizileriyle."),
 ('m67', 'M67', 'açık küme', 'NGC2682', None, 880, 30, '~4 milyar yıl', 10, GAIA, 'Açık kümeler genelde dağılır; M67 çok yaşlı olduğu halde dağılmamış, Güneş yaşına yakın.'),
 ('m35', 'M35', 'açık küme', 'NGC2168', None, 860, 40, '~150 milyon yıl', 10, GAIA, "İkizler'de, çıplak gözle zor görülen zengin bir küme."),
 ('ngc869', 'h Persei (NGC 869)', 'açık küme', 'NGC0869', None, 2300, 150, '~14 milyon yıl', 10, GAIA, 'Çift Küme. Bir arada oluşmuş iki genç küme.'),
 ('ngc884', 'Khi Persei (NGC 884)', 'açık küme', 'NGC0884', None, 2300, 150, '~14 milyon yıl', 10, GAIA, 'Çift Küme. Bir arada oluşmuş iki genç küme.'),
 ('m11', 'M11 (Yaban Ördeği)', 'açık küme', 'NGC6705', None, 1900, 100, '~250 milyon yıl', 8, GAIA, "Kalkan takımyıldızında; bin kadar yıldızıyla en yoğun açık kümelerden biri."),
 ('m37', 'M37', 'açık küme', 'NGC2099', None, 1400, 100, '~500 milyon yıl', 8, GAIA, "Arabacı'da; üç zengin açık kümenin en kalabalığı."),
 ('ngc4755', 'Mücevher Kutusu (NGC 4755)', 'açık küme', 'NGC4755', None, 2300, 200, '~16 milyon yıl', 6, GAIA, "Güney Haçı'nın hemen yanında; birkaç kırmızı dev ve mavi yıldızın renk farkıyla bilinir."),
 ('omegacen', 'Omega Centauri (NGC 5139)', 'küresel küme', 'NGC5139', None, 5430, 50, '11–13 milyar yıl', None, BV21, "Samanyolu'nun bilinen en büyük küresel kümesi; muhtemelen bir cüce galaksinin çekirdeği."),
 ('tuc47', '47 Tucanae (NGC 104)', 'küresel küme', 'NGC0104', None, 4520, 50, '~12 milyar yıl', None, BV21, "Küçük Macellan Bulutu'nun yanında görünür, ama ondan çok daha yakındır."),
 ('m4', 'M4 (NGC 6121)', 'küresel küme', 'NGC6121', None, 1850, 20, '~12 milyar yıl', None, BV21, 'Bilinen en yakın küresel kümelerden biri.'),
 ('m13', 'M13 (Herkül)', 'küresel küme', 'NGC6205', None, 7400, 200, '~12 milyar yıl', None, BV21, "Herkül'ün çıplak gözle sis gibi görünen kümesi."),
 ('m22', 'M22 (NGC 6656)', 'küresel küme', 'NGC6656', None, 3200, 100, '~12 milyar yıl', None, BV21, "Yay takımyıldızında, Samanyolu'nun merkezine bakan yönde."),
 ('m3', 'M3 (NGC 5272)', 'küresel küme', 'NGC5272', None, 10200, 200, '~11 milyar yıl', None, BV21, 'Av Köpekleri takımyıldızında, yaklaşık yarım milyon yıldız.'),
 ('m15', 'M15 (NGC 7078)', 'küresel küme', 'NGC7078', None, 10700, 200, '~12 milyar yıl', None, BV21, 'Çekirdeği çok yoğun; çekirdekte bir gezegenimsi bulutsu da bilinir.'),
 ('m92', 'M92 (NGC 6341)', 'küresel küme', 'NGC6341', None, 8400, 300, '~13 milyar yıl', None, BV21, "Herkül'de; en yaşlı kümelerden biri."),
 ('ngc6397', 'NGC 6397', 'küresel küme', 'NGC6397', None, 2480, 30, '~13 milyar yıl', None, BV21, 'En yakın iki küresel kümeden biri; çekirdeği çökmüş.'),
 ('m42', 'Orion Bulutsusu (M42)', 'bulutsu', 'NGC1976', None, 390, 20, 'yıldızlar ~2 milyon yıl', None, 'Kounkel ve ark. 2017 (VLBA ve Gaia), yaklaşık', 'Çıplak gözle görülen, yıldız oluşan en yakın büyük bölge. Yeni doğan yıldızları ve gezegen oluşturan diskleri var.'),
 ('m8', 'Lagün Bulutsusu (M8)', 'bulutsu', 'NGC6523', None, 1300, 100, 'yıldızlar birkaç milyon yıl', None, 'Gaia çalışmaları, yaklaşık', 'Yay takımyıldızında, çıplak gözle sisli leke.'),
 ('m16', 'Kartal Bulutsusu (M16)', 'bulutsu', 'NGC6611', None, 1700, 100, 'yıldızlar ~2 milyon yıl', None, 'Gaia çalışmaları, yaklaşık', "\"Yaratılış Sütunları\"nın bulunduğu yıldız doğum bölgesi."),
 ('m17', 'Omega Bulutsusu (M17)', 'bulutsu', 'NGC6618', None, 2000, 100, 'yıldızlar birkaç milyon yıl', None, 'Xu ve ark. 2011 (maser paralaksı), yaklaşık', "Samanyolu'nun en parlak yıldız oluşum bölgelerinden biri."),
 ('rosette', 'Rozet Bulutsusu (NGC 2237)', 'bulutsu', 'NGC2237', None, 1500, 100, 'yıldızlar ~4 milyon yıl', None, 'Gaia çalışmaları, yaklaşık', 'Ortasındaki NGC 2244 kümesinin sıcak yıldızları çevredeki gazı aydınlatıyor.'),
 ('ngc7000', 'Kuzey Amerika Bulutsusu (NGC 7000)', 'bulutsu', 'NGC7000', None, 800, 100, '—', None, 'Zucker ve ark. 2020 (toz haritası), yaklaşık', "Kuğu'da; Deneb'in yanında."),
 ('carina', 'Karina Bulutsusu (NGC 3372)', 'bulutsu', 'NGC3372', None, 2350, 50, 'yıldızlar birkaç milyon yıl', None, 'Shull ve ark. 2021 (Gaia), yaklaşık', "Orion Bulutsusu'ndan çok büyük ve parlak; içinde Eta Carinae gibi kütleli yıldızlar var."),
 ('veil', 'Peçe Bulutsusu (Cygnus Loop)', 'süpernova kalıntısı', 'NGC6992', None, 735, 25, '~20 bin yıl', 20, 'Fesen ve ark. 2018 (Gaia), yaklaşık', "Kuğu'da; çok eski bir süpernovanın genişleyen kabuğu."),
 ('helix', 'Helis Bulutsusu (NGC 7293)', 'gezegenimsi bulutsu', 'NGC7293', None, 200, 5, '—', None, 'Gaia çalışmaları, yaklaşık', "Güneş benzeri bir yıldızın son evresinde attığı kabuk; Güneş'in de gelecekte yapacağı şey."),
 ('crab', 'Yengeç Bulutsusu (M1)', 'süpernova kalıntısı', 'NGC1952', None, 2000, 300, 'MS 1054 süpernovası', None, 'Kaplan ve ark. 2008, yaklaşık', "MS 1054'te Çinli gözlemcilerin kaydettiği süpernovanın kalıntısı; ortasında bir atarca var."),
 ('coalsack', 'Kömür Çuvalı', 'karanlık bulut', None, (192.0, -63.0, 7.0), 180, 20, '—', 8, 'Yaklaşık, literatür aralığı 170–200 pc', "Güney Haçı'nın yanındaki karanlık leke; arkadaki yıldızları örten soğuk toz."),
 ('sgra', 'Galaksinin merkezi (Sgr A*)', 'kara delik', None, (266.417, -29.008, 0), 8150, 150, '—', 0.001, 'Reid ve ark. 2019, R0 = 8,15 ± 0,15 kpc; GRAVITY 2021\'in 8,275 ± 0,034 kpc ölçümüyle hata payı içinde uyumlu', "Samanyolu'nun merkezindeki kara delik, yaklaşık 4 milyon Güneş kütlesinde. Konumu model merkezi olarak alındı: S2 yıldızının yörüngesinden doğrudan ölçülmüş (GRAVITY, 8,275 kpc), ama kol modelinin kendi ölçeği 8,15 kpc."),
 ('lmc', 'Büyük Macellan Bulutu', 'uydu galaksi', None, (80.894, -69.756, 10.0), 49600, 500, '—', 4500, 'Pietrzyński ve ark. 2019 (tutulma çiftleri)', "Samanyolu'nun en büyük uydusu; güney yarımkürede çıplak gözle görülür."),
 ('smc', 'Küçük Macellan Bulutu', 'uydu galaksi', None, (13.187, -72.829, 5.0), 62400, 1600, '—', 2500, 'Graczyk ve ark. 2020 (tutulma çiftleri)', "Samanyolu'nun uydusu; Macellan Bulutları'na Magellan'ın seferinde Avrupalılar ad vermiş."),
]
nesne = []
for kimlik, ad_, tur, ngcad, el, d, dh, yas, yar, kaynak, bilgi in T:
    if ngcad:
        ra, dec, cap = konum(ngcad)
    else:
        ra, dec, cap = el
    # yarıçap: verilmişse o; yoksa görünür açısal çapın yarısı × uzaklık
    r_pc = yar if yar is not None else max(0.5, round(d * (cap * 3.14159265 / 180) / 2, 2))
    nesne.append({'id': kimlik, 'ad': ad_, 'tur': tur, 'ra': ra, 'dec': dec, 'pc': d, 'dpc': dh, 'yas': yas, 'r': r_pc, 'kaynak': kaynak, 'bilgi': bilgi})
(cikis / 'nesneler.json').write_text(json.dumps(nesne, ensure_ascii=False, indent=1))
print('nesneler.json', len(nesne), 'nesne')
