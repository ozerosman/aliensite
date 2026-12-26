#!/usr/bin/env python3
"""Bir surenin ayet sayfası verisini üretir (v0.19.1).

Kullanım: ayet-isle.py <tanzil-uthmani-1.1.txt> <quranic-corpus-morphology-0.4.txt> <sure no> <çıktı.json> [son ayet] [ilk ayet]
İlk ayet verilirse (ör. Yâsîn 37–40: son 40, ilk 37) yalnız o aralık yazılır; besmele yalnız 1. ayet dahilse eklenir.

Metin Tanzil'den harfi harfine alınır (sha256 aşağıda denetlenir), kelime bölütleri ve kökler Quranic Arabic Corpus'tan.
Kaynak dosyalar depoda durmaz; ikisi de yeniden dağıtımda değiştirilmemeyi, kaynak adı ve bağlantı ister.
"""
import collections, hashlib, json, re, sys

TANZIL_SHA = 'ac0724796cbbda0f4801470fbbd11d0f3c5802067bae0493466d0128b0c667af'  # tanzil.net, Uthmani 1.1
BW = dict(zip("'>&<}AbptvjHxd*rzs$SDTZEgfqklmnhwYyFNKauio`{|~^#[]", "ءأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيًٌٍَُِْٰٱآّٓٔۢۥ"))
ar = lambda s: ''.join(BW.get(c, c) for c in s)

def main(tanzil, qac, sure, cikti, son=None, ilk=None):
    ham = open(tanzil, 'rb').read()
    assert hashlib.sha256(ham).hexdigest() == TANZIL_SHA, 'Tanzil dosyası beklenen sürüm değil'
    ayetler = [s for s in ham.decode('utf8').split('\n') if s.strip() and not s.startswith('#')]
    assert len(ayetler) == 6236
    satir = [s.rstrip('\n').split('\t') for s in open(qac, encoding='utf8') if s.startswith('(')]
    kok = collections.Counter(); kelime = collections.OrderedDict(); sayac = collections.Counter()
    for yer, form, tag, oz in satir:
        s, a, k, _ = map(int, yer.strip('()').split(':'))
        if a not in sayac or True: sayac[s] = max(sayac[s], a)
        m = re.search(r'ROOT:([^|]+)', oz)
        if m: kok[m[1]] += 1
        if s == sure: kelime.setdefault((a, k), []).append((form, tag, oz))
    bas = sum(sayac[i] for i in range(1, sure))
    out, besmele = [], None
    for a in range(ilk or 1, (son or sayac[sure]) + 1):
        metin_a = ayetler[bas + a - 1]
        if a == 1 and sure not in (1, 9):  # Tanzil dosyasında besmele ilk ayetin satırında durur
            p4 = metin_a.split(' '); besmele, metin_a = ' '.join(p4[:4]), ' '.join(p4[4:])
        parca = metin_a.split(' ')
        ks = [v for (x, _), v in kelime.items() if x == a]
        assert len(parca) == len(ks), (a, len(parca), len(ks))
        w = []
        for metin, bol in zip(parca, ks):
            r = next((m[1] for _, _, oz in bol if (m := re.search(r'ROOT:([^|]+)', oz))), None)
            w.append({'ar': metin, 'bolut': [{'ar': ar(f), 'tur': t, 'oz': oz.split('|')[1:]} for f, t, oz in bol],
                      **({'kok': ' '.join(ar(r)), 'kokId': r, 'kokSayi': kok[r]} if r else {})})
        out.append({'no': a, 'ar': metin_a, 'kelimeler': w})
    json.dump({'sure': sure, **({'besmele': besmele} if besmele else {}), **({'toplam': sayac[sure]} if (son or ilk) else {}),
               'kaynak': {'metin': 'Tanzil Quran Text (Uthmani, Version 1.1), © 2007-2026 Tanzil Project, CC BY 3.0, https://tanzil.net. Metin değiştirilemez.',
                          'bicim': 'Quranic Arabic Corpus (morphology, version 0.4), © 2011 Kais Dukes, GNU GPL, http://corpus.quran.com. Burada yalnız bu surenin bölütleri ve kök sayıları var.'},
               'ayetler': out}, open(cikti, 'w'), ensure_ascii=False, indent=1)

main(sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], int(sys.argv[5]) if len(sys.argv) > 5 else None, int(sys.argv[6]) if len(sys.argv) > 6 else None)
