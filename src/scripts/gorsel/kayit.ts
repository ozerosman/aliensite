// DİKEY VİDEO KAYDI (v0.11). Anlatıyı 9:16 kadrajda oynatıp tarayıcının kendi kayıt özelliğiyle
// video dosyası olarak indirir (Instagram gönderileri ve reels için).
//
// Nasıl: getDisplayMedia ile bu sekmenin görüntüsü istenir (tarayıcı izin sorar), görüntü
// anlatının kartına kırpılır (Region Capture: CropTarget, Chrome/Edge), MediaRecorder ile
// kaydedilir. Kırpma yoksa bütün sekme kaydedilir. Bunların hiçbiri yoksa (ör. iPhone Safari)
// 'desteksiz' döner; o zaman dikey görünüm açık kalır, telefonun ekran kaydıyla alınabilir.

import { sesKayitAkisi, sesKayitBitti } from '../ses';

export type KayitSonucu = 'tamam' | 'desteksiz' | 'iptal' | 'hata';

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tarayıcı sekme kaydını destekliyor mu? (Kırpma ayrıca kontrol edilir.) */
export const kayitDestekli = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

/** Kaydedilecek video türü: önce mp4 (Instagram doğrudan alır), yoksa webm. */
export function videoTuru(sesli = false): string {
  const adaylar = sesli
    ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  return adaylar.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? '';
}

function indir(blob: Blob, ad: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = ad;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/**
 * hedef: kaydedilecek öğe (dikey kart). oynat: anlatıyı baştan sona oynatan, bitince çözülen işlev.
 * ad: indirilen dosyanın adı (uzantısız).
 * sesli: true ise sayfanın ambiyans sesi (kodla üretilen, hoparlör düzeyinden bağımsız) videoya karışır.
 */
export async function dikeyKaydet(hedef: HTMLElement, oynat: () => Promise<void>, ad: string, sesli = false): Promise<KayitSonucu> {
  if (!kayitDestekli()) return 'desteksiz';
  let akis: MediaStream;
  try {
    akis = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 30, displaySurface: 'browser' },
      audio: false,
      // Chrome: bu sekmeyi önce önerir; seçim penceresinde kendisi görünsün
      preferCurrentTab: true,
      selfBrowserSurface: 'include',
    } as DisplayMediaStreamOptions);
  } catch {
    return 'iptal';
  }
  const [iz] = akis.getVideoTracks();
  try {
    const CT = (window as unknown as { CropTarget?: { fromElement(e: Element): Promise<unknown> } }).CropTarget;
    const kirp = (iz as unknown as { cropTo?: (h: unknown) => Promise<void> }).cropTo;
    if (CT && kirp) await kirp.call(iz, await CT.fromElement(hedef));
  } catch {
    /* kırpılamadıysa bütün sekme kaydedilir */
  }
  // Ses: bu işlev kullanıcı dokunuşundan çağrıldığı için ses bağlamı başlatılabilir.
  let sesAkisi: MediaStream | null = null;
  if (sesli) sesAkisi = await sesKayitAkisi().catch(() => null);
  const kayitAkisi = sesAkisi ? new MediaStream([...akis.getVideoTracks(), ...sesAkisi.getAudioTracks()]) : akis;
  const tur = videoTuru(!!sesAkisi);
  let kayit: MediaRecorder;
  try {
    kayit = new MediaRecorder(kayitAkisi, { ...(tur ? { mimeType: tur } : {}), videoBitsPerSecond: 8_000_000 });
  } catch {
    akis.getTracks().forEach((t) => t.stop());
    if (sesAkisi) sesKayitBitti();
    return 'hata';
  }
  const parcalar: Blob[] = [];
  kayit.ondataavailable = (e) => e.data.size && parcalar.push(e.data);
  const durdu = new Promise((r) => (kayit.onstop = r));
  kayit.start(250);
  await bekle(700); // izin penceresi kapansın, ilk kare otursun
  await oynat();
  await bekle(900);
  kayit.stop();
  await durdu;
  akis.getTracks().forEach((t) => t.stop());
  if (sesAkisi) sesKayitBitti();
  const blob = new Blob(parcalar, { type: kayit.mimeType || tur || 'video/webm' });
  indir(blob, `${ad}-9x16.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`);
  return 'tamam';
}
