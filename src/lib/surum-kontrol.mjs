// Sürüm kontrolü (Astro eklentisi).
// package.json içindeki "version" ile src/content/guncellemeler/ altındaki en yeni kaydın
// `surum` alanı aynı olmak zorunda. Aynı değilse yayın derlemesi (npm run build) durur;
// geliştirme sunucusunda (npm run dev) sadece uyarı yazar.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** "0.10.2" ile "0.9.0" gibi sürümleri sayı sayı karşılaştırır. a > b ise pozitif. */
export function surumKarsilastir(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map(Number);
  const pb = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const fark = (pa[i] || 0) - (pb[i] || 0);
    if (fark) return fark;
  }
  return 0;
}

/** Güncelleme kayıtlarındaki sürümleri dosyalardan okur (Astro koleksiyonu kurulmadan önce de çalışsın diye). */
function kayitSurumleri(kok) {
  const klasor = join(kok, 'src/content/guncellemeler');
  let dosyalar = [];
  try {
    dosyalar = readdirSync(klasor).filter((d) => /\.mdx?$/.test(d));
  } catch {
    return [];
  }
  return dosyalar.map((d) => {
    const metin = readFileSync(join(klasor, d), 'utf8');
    const m = metin.match(/^---[\s\S]*?^surum:\s*['"]?([0-9]+\.[0-9]+\.[0-9]+)['"]?\s*$/m);
    if (!m) throw new Error(`src/content/guncellemeler/${d}: "surum:" alanı yok ya da 0.2.0 biçiminde değil.`);
    return { dosya: d, surum: m[1] };
  });
}

export function surumKontrol() {
  return {
    name: 'uzayli-surum-kontrol',
    hooks: {
      'astro:config:setup': ({ config, command, logger }) => {
        const kok = new URL('.', config.root).pathname;
        const paket = JSON.parse(readFileSync(join(kok, 'package.json'), 'utf8')).version;
        const kayitlar = kayitSurumleri(kok);
        const enYeni = kayitlar.map((k) => k.surum).sort(surumKarsilastir).at(-1);
        if (paket === enYeni) {
          logger.info(`Sürüm v${paket} (package.json ve Güncellemeler aynı).`);
          return;
        }
        const mesaj =
          `Sürüm uyuşmuyor: package.json "${paket}", en yeni güncelleme kaydı "${enYeni ?? 'yok'}". ` +
          `İkisini aynı yap (ya package.json'daki "version" değerini değiştir ya da src/content/guncellemeler/ altına yeni kayıt ekle).`;
        if (command === 'build') throw new Error(mesaj);
        logger.warn(mesaj);
      },
    },
  };
}
