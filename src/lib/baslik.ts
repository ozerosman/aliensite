// İki yazı tipli başlık (v0.11): başlığın içindeki bir kelime eğik serifle yazılır.
// baslikHtml('Küresel hacim elemanı', 'elemanı') → 'Küresel hacim <em>elemanı</em>'
// Kelime başlıkta yoksa başlık olduğu gibi döner. Metin HTML'e kaçırılır.

const kacir = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function baslikHtml(baslik: string, egik?: string): string {
  const b = kacir(baslik);
  if (!egik) return b;
  const e = kacir(egik);
  const i = b.lastIndexOf(e);
  if (i < 0) return b;
  return `${b.slice(0, i)}<em>${e}</em>${b.slice(i + e.length)}`;
}
