#!/usr/bin/env python3
"""Kök ağının verisini üretir (v0.26.0): her kök, kelime biçimleri (lemma) ve geçtiği yerler.

Kullanım: kok-isle.py <tanzil-uthmani-1.1.txt> <quranic-corpus-morphology-0.4.txt> <çıktı klasörü>

Çıktı: kokler.json ve Tanzil dosyasının değiştirilmemiş kopyası (tanzil-uthmani-1.1.txt, telif notu içinde).
Yerler bütün Kuran'daki kelime sırasıdır (0..77428), artan sırada ve öncekinden fark olarak yazılır.
"""
import collections, hashlib, json, os, re, shutil, sys
TANZIL_SHA = 'ac0724796cbbda0f4801470fbbd11d0f3c5802067bae0493466d0128b0c667af'
BW = dict(zip("'>&<}AbptvjHxd*rzs$SDTZEgfqklmnhwYyFNKauio`{|~^#[]", "ءأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيًٌٍَُِْٰٱآّٓٔۢۥ"))
ar = lambda s: ''.join(BW.get(c, c) for c in s)

def main(tanzil, qac, yer):
    ham = open(tanzil, 'rb').read(); assert hashlib.sha256(ham).hexdigest() == TANZIL_SHA
    ayet = [s for s in ham.decode('utf8').split('\n') if s.strip() and not s.startswith('#')]
    q = collections.OrderedDict()
    for s in open(qac, encoding='utf8'):
        if not s.startswith('('): continue
        l, f, t, o = s.rstrip('\n').split('\t'); a = tuple(map(int, l.strip('()').split(':')))
        q.setdefault(a[:2], collections.OrderedDict()).setdefault(a[2], []).append((f, t, o))
    assert len(ayet) == len(q) == 6236
    kelime, bol, kok, g = [], {}, {}, 0
    for i, ((s, a), ks) in enumerate(q.items()):
        kelime.append(len(ks)); n = len(ayet[i].split(' ')) - (4 if a == 1 and s not in (1, 9) else 0)
        if n != len(ks):  # Tanzil 1.1'in iki kelimeye ayırdığı dört yer: hangi kelime bölünmüş?
            assert n == len(ks) + 1, (s, a)
            duz = lambda x: re.sub('[^\u0621-\u064a\u0671]', '', x).replace('ٱ', 'ا')
            p = [duz(x) for x in ayet[i].split(' ')][-n:]; w = [duz(''.join(ar(f) for f, _, _ in v)) for v in ks.values()]
            bol[i] = next(j for j in range(len(w)) if p[j] != w[j] and p[j + 1] != w[min(j + 1, len(w) - 1)])
        for v in ks.values():
            for f, t, o in v:
                m = re.search(r'ROOT:([^|]+)', o)
                if m: kok.setdefault(m[1], collections.OrderedDict()).setdefault((ar(re.search(r'LEM:([^|]+)', o)[1]), re.search(r'POS:([A-Z]+)', o)[1]), []).append(g)
            g += 1
    fark = lambda y: [y[0]] + [b - a for a, b in zip(y, y[1:])]
    k = sorted(([r, ' '.join(ar(r)), [[l, p, fark(y)] for (l, p), y in sorted(b.items(), key=lambda z: -len(z[1]))]] for r, b in kok.items()), key=lambda z: -sum(len(b[2]) for b in z[2]))
    json.dump({'kaynak': 'Quranic Arabic Corpus (morphology, version 0.4), Copyright (C) 2011 Kais Dukes, GNU General Public License, http://corpus.quran.com. Bu dosya kök, lemma ve yer bilgisinden türetilmiştir. Metin: Tanzil Project, https://tanzil.net',
               'kelime': kelime, 'bol': bol, 'kok': k}, open(os.path.join(yer, 'kokler.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    shutil.copyfile(tanzil, os.path.join(yer, 'tanzil-uthmani-1.1.txt'))
    print(len(k), 'kök', g, 'kelime', bol)

main(*sys.argv[1:4])
