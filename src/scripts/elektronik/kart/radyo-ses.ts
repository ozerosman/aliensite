// RADYONUN SESİ: cızırtı ve uydurma bir istasyon (kodla üretilen ezgi). İkisinin oranı ayarlı devrenin yanıtından gelir. Yalnız düğmeyle başlar.
export function radyoSesi() {
  const c = new AudioContext(), cikis = c.createGain(), alt = c.createBiquadFilter(), ustF = c.createBiquadFilter(); cikis.gain.value = 0; alt.type = 'highpass'; alt.frequency.value = 280; ustF.type = 'lowpass'; ustF.frequency.value = 3400; alt.connect(ustF).connect(cikis).connect(c.destination);
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const g = c.createBufferSource(), gg = c.createGain(), eg = c.createGain(); g.buffer = b; g.loop = true; gg.gain.value = 0.1; eg.gain.value = 0; g.connect(gg).connect(alt); eg.connect(alt); g.start();
  const dizi = [220, 247, 277, 330, 370, 440, 494, 554]; let k = 3, t = c.currentTime + 0.15, son = 0;
  const nota = (f: number, z: number, s: number, h: number) => { const o = c.createOscillator(), a = c.createGain(); o.type = 'triangle'; o.frequency.value = f; a.gain.setValueAtTime(0, z); a.gain.linearRampToValueAtTime(h, z + 0.02); a.gain.exponentialRampToValueAtTime(0.0008, z + s); o.connect(a).connect(eg); o.start(z); o.stop(z + s + 0.05); };
  const kur = () => { while (t < c.currentTime + 0.8) { k = Math.min(7, Math.max(0, k + Math.floor(Math.random() * 5) - 2)); const s = son++ % 4 === 3 ? 0.6 : 0.3; nota(dizi[k], t, s * 2.2, 0.3); if (son % 4 === 1) nota(dizi[0] / 2, t, 1.6, 0.26); t += s; } };
  kur(); const z = setInterval(kur, 250); cikis.gain.linearRampToValueAtTime(0.5, c.currentTime + 0.3);
  return { oran(s: number) { const n = c.currentTime; eg.gain.setTargetAtTime(s ** 1.5, n, 0.05); gg.gain.setTargetAtTime(0.012 + 0.1 * (1 - s), n, 0.05); }, kapat() { clearInterval(z); cikis.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(() => void c.close(), 300); } };
}
