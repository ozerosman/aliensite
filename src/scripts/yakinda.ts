// Ağır parçayı (Three.js, görsel) ancak gerektiğinde yüklemek için: öğe ekrana yaklaşınca VE
// kapalı bir "Neden böyle?" (<details>) bölümünün içinde değilse fn bir kez çalışır.
// Bölüm kapalıyken içindeki 3B türetme sayfayı ağırlaştırmaz; açılınca yüklenir.
export function yakindaCalistir(el: HTMLElement, fn: () => void, rootMargin = '300px 0px'): IntersectionObserver {
  let yakin = false;
  let calisti = false;
  const kapali = () => {
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) if (!d.open) return true;
    return false;
  };
  const dene = () => {
    if (calisti || !yakin || kapali()) return;
    calisti = true;
    gozcu.disconnect();
    fn();
  };
  const gozcu = new IntersectionObserver(
    (g) => {
      yakin = g[g.length - 1].isIntersecting;
      dene();
    },
    { rootMargin },
  );
  gozcu.observe(el);
  for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null)
    d.addEventListener('toggle', () => requestAnimationFrame(dene));
  return gozcu;
}
