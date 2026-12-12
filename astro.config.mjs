// Astro ana yapılandırma dosyası. Site Vercel'de, kök adreste yayınlanır.
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

export default defineConfig({
  // Kendi domain'ini bağlayınca burayı 'https://alanadin.com' yap.
  site: 'https://aliensite.vercel.app',
  integrations: [mdx()],
  markdown: {
    // $...$ ve $$...$$ içindeki LaTeX'i KaTeX ile çizer.
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    shikiConfig: { theme: 'github-dark-dimmed' },
  },
});
