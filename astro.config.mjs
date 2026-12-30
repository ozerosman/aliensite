// Astro ana yapılandırma dosyası. Site Vercel'de, kök adreste yayınlanır.
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { surumKontrol } from './src/lib/surum-kontrol.mjs';

export default defineConfig({
  // Kendi domain'ini bağlayınca burayı 'https://alanadin.com' yap.
  site: 'https://aliensite.vercel.app',
  // surumKontrol: package.json sürümü en yeni Güncellemeler kaydıyla aynı değilse derleme durur.
  integrations: [surumKontrol(), mdx()],
  // taşınan sayfalar
  redirects: { '/elektronik/laboratuvar/masa-3b': '/elektronik/laboratuvar/masa/', '/fizik/genel-gorelilik/kara-deligin-cevresinde': '/fizik/genel-gorelilik/kara-delige-inis/' },
  vite: {
    // 3B görsellerin parçası (Three.js + KaTeX) ~800 kB; sadece 3B kullanan sayfada, ekrana
    // yaklaşınca yükleniyor. Uyarı sınırı buna göre.
    build: { chunkSizeWarningLimit: 1200 },
  },
  markdown: {
    // $...$ ve $$...$$ içindeki LaTeX'i KaTeX ile çizer.
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    shikiConfig: { theme: 'github-dark-dimmed' },
  },
});
