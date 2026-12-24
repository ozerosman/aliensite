// Sayfadaki iki araç aynı seçimi paylaşacaksa (ör. LED'in rengi hem görüntüleyicide hem renk–gerilim aracında)
// seçimi burada tutarlar. Modül tek örnek olduğundan aynı sayfadaki bütün bileşenler aynı değeri görür.
const degerler = new Map<string, string>();
const dinleyiciler = new Map<string, Set<(deger: string) => void>>();

export function paylasimAl(anahtar: string, varsayilan: string): string {
  return degerler.get(anahtar) ?? varsayilan;
}

/** Değeri yazar ve (değiştiyse) dinleyenlere haber verir. */
export function paylasimKoy(anahtar: string, deger: string): void {
  if (degerler.get(anahtar) === deger) return;
  degerler.set(anahtar, deger);
  dinleyiciler.get(anahtar)?.forEach((f) => f(deger));
}

/** Değişince çağrılır; dönen işlev dinlemeyi bırakır. */
export function paylasimDinle(anahtar: string, f: (deger: string) => void): () => void {
  let kume = dinleyiciler.get(anahtar);
  if (!kume) dinleyiciler.set(anahtar, (kume = new Set()));
  kume.add(f);
  return () => kume!.delete(f);
}
