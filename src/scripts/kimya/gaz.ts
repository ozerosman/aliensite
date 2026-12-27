// İki boyutlu sert disk gazı ve çarpışma kaynaklı A + A → B + B tepkimesi.
// Birimler: m = 1, k_B = 1. İki boyutta sıcaklık T = ortalama kinetik enerji = <v²/2>.

export interface GazAyar {
  sayi?: number;
  genislik?: number;
  yukseklik?: number;
  yaricap?: number;
  sicaklik?: number;
  esik?: number;
  tohum?: number;
  duvar?: boolean;
  tepkimeAcik?: boolean;
  ayniHiz?: boolean;
}

export interface Parlama {
  x: number;
  y: number;
  omur: number;
}

export function mulberry32(tohum: number): () => number {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2B Maxwell–Boltzmann hız olasılık yoğunluğu: f(v) = (v / T) * exp(-v² / (2T)). */
export function hizYogunlugu(v: number, T: number): number {
  if (v < 0 || T <= 0) return 0;
  return (v / T) * Math.exp(-(v * v) / (2 * T));
}

/** Eşik üstü çarpışma oranı kuramsal değeri: exp(-Ea / T). */
export function beklenenGecisOrani(Ea: number, T: number): number {
  if (T <= 0) return 0;
  return Math.exp(-Math.max(0, Ea) / T);
}

const SON_PENCERE = 1000;

export class GazKutusu {
  readonly n: number;
  readonly genislik: number;
  readonly yukseklik: number;
  readonly r: number;
  readonly duvar: boolean;

  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly vx: Float64Array;
  readonly vy: Float64Array;
  /** 0 = A, 1 = B */
  readonly tur: Uint8Array;

  esik: number;
  tepkimeAcik: boolean;

  toplamCarpisma = 0;
  esigiGecen = 0;
  kalanA: number;
  zaman = 0;
  parlamalar: Parlama[] = [];

  // Son 1000 çarpışmanın eşik geçişleri (halka tampon)
  private readonly sonHalka = new Uint8Array(SON_PENCERE);
  private sonIndeks = 0;
  private sonDoluluk = 0;
  private sonGecenToplam = 0;

  // Uzaysal ızgara (yeniden kullanılan diziler, GC yok)
  private readonly nx: number;
  private readonly ny: number;
  private readonly hucreX: number;
  private readonly hucreY: number;
  private readonly bas: Int32Array;
  private readonly sonraki: Int32Array;

  constructor(ayar: GazAyar = {}) {
    this.n = ayar.sayi ?? 400;
    this.genislik = ayar.genislik ?? 100;
    this.yukseklik = ayar.yukseklik ?? 75;
    this.r = ayar.yaricap ?? 0.9;
    this.duvar = ayar.duvar ?? true;
    this.esik = ayar.esik ?? 3;
    this.tepkimeAcik = ayar.tepkimeAcik ?? true;
    this.kalanA = this.n;

    this.x = new Float64Array(this.n);
    this.y = new Float64Array(this.n);
    this.vx = new Float64Array(this.n);
    this.vy = new Float64Array(this.n);
    this.tur = new Uint8Array(this.n);

    // Hücre boyu en az 2r olacak şekilde tam bölme
    const cap = 2 * this.r;
    this.nx = Math.max(1, Math.floor(this.genislik / cap));
    this.ny = Math.max(1, Math.floor(this.yukseklik / cap));
    this.hucreX = this.genislik / this.nx;
    this.hucreY = this.yukseklik / this.ny;
    this.bas = new Int32Array(this.nx * this.ny);
    this.sonraki = new Int32Array(this.n);

    this.baslat(ayar.sicaklik ?? 1, ayar.tohum ?? 42, ayar.ayniHiz ?? false);
  }

  private baslat(T: number, tohum: number, ayniHiz: boolean): void {
    const rng = mulberry32(tohum);
    const oran = this.genislik / this.yukseklik;
    const sutun = Math.ceil(Math.sqrt(this.n * oran));
    const satir = Math.ceil(this.n / sutun);
    const pay = this.duvar ? this.r * 1.15 : 0;
    const dx = (this.genislik - 2 * pay) / sutun;
    const dy = (this.yukseklik - 2 * pay) / satir;
    const titremeX = Math.max(0, dx * 0.5 - this.r * 1.05);
    const titremeY = Math.max(0, dy * 0.5 - this.r * 1.05);

    let k = 0;
    for (let j = 0; j < satir && k < this.n; j++) {
      for (let i = 0; i < sutun && k < this.n; i++) {
        this.x[k] = pay + (i + 0.5) * dx + (rng() * 2 - 1) * titremeX;
        this.y[k] = pay + (j + 0.5) * dy + (rng() * 2 - 1) * titremeY;
        const aci = rng() * Math.PI * 2;
        let v: number;
        if (ayniHiz) {
          v = Math.sqrt(2 * T);
        } else {
          // 2B Maxwell–Boltzmann örneklemi: v = sqrt(-2T ln(u))
          const u = Math.max(1e-12, 1 - rng());
          v = Math.sqrt(-2 * T * Math.log(u));
        }
        this.vx[k] = v * Math.cos(aci);
        this.vy[k] = v * Math.sin(aci);
        this.tur[k] = 0;
        k++;
      }
    }

    // Duvar yokken (sarmal) toplam momentumu sıfırla, sonra tam T sıcaklığına ölçekle
    if (!this.duvar) {
      let mx = 0;
      let my = 0;
      for (let i = 0; i < this.n; i++) {
        mx += this.vx[i];
        my += this.vy[i];
      }
      mx /= this.n;
      my /= this.n;
      for (let i = 0; i < this.n; i++) {
        this.vx[i] -= mx;
        this.vy[i] -= my;
      }
    }
    this.sicaklikYap(T);
  }

  /** Toplam kinetik enerji (m = 1). */
  toplamEnerji(): number {
    let e = 0;
    for (let i = 0; i < this.n; i++) {
      e += 0.5 * (this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i]);
    }
    return e;
  }

  /** Anlık sıcaklık T = ortalama kinetik enerji. */
  sicaklik(): number {
    return this.toplamEnerji() / this.n;
  }

  /** Toplam momentum [px, py]. */
  toplamMomentum(): [number, number] {
    let px = 0;
    let py = 0;
    for (let i = 0; i < this.n; i++) {
      px += this.vx[i];
      py += this.vy[i];
    }
    return [px, py];
  }

  /** Bütün hızları tek bir çarpanla ölçekleyerek sıcaklığı T yapar. */
  sicaklikYap(T: number): void {
    const hedef = Math.max(1e-6, T);
    const simdi = this.sicaklik();
    if (simdi <= 0) return;
    const carpan = Math.sqrt(hedef / simdi);
    for (let i = 0; i < this.n; i++) {
      this.vx[i] *= carpan;
      this.vy[i] *= carpan;
    }
  }

  /** Sıcaklık ya da eşik değişince eski çarpışmalar yeni beklentiyle karışmasın. */
  pencereSifirla(): void {
    this.sonIndeks = 0;
    this.sonDoluluk = 0;
    this.sonGecenToplam = 0;
  }

  /** Son 1000 (veya daha azsa mevcut) çarpışma istatistiği. */
  sonPencere(): { toplam: number; gecen: number } {
    return { toplam: this.sonDoluluk, gecen: this.sonGecenToplam };
  }

  /** Tek zaman adımı ilerler: konum, duvar/sarmal, ızgara çarpışmaları. */
  adim(dt: number, parlamaKaydet = false): void {
    const n = this.n;
    const W = this.genislik;
    const H = this.yukseklik;
    const r = this.r;
    const cap = 2 * r;
    const cap2 = cap * cap;

    // 1. Konum güncelle ve sınırları uygula
    if (this.duvar) {
      const sag = W - r;
      const alt = H - r;
      for (let i = 0; i < n; i++) {
        let nx = this.x[i] + this.vx[i] * dt;
        let ny = this.y[i] + this.vy[i] * dt;
        if (nx < r) {
          nx = 2 * r - nx;
          if (nx < r) nx = r;
          this.vx[i] = Math.abs(this.vx[i]);
        } else if (nx > sag) {
          nx = 2 * sag - nx;
          if (nx > sag) nx = sag;
          this.vx[i] = -Math.abs(this.vx[i]);
        }
        if (ny < r) {
          ny = 2 * r - ny;
          if (ny < r) ny = r;
          this.vy[i] = Math.abs(this.vy[i]);
        } else if (ny > alt) {
          ny = 2 * alt - ny;
          if (ny > alt) ny = alt;
          this.vy[i] = -Math.abs(this.vy[i]);
        }
        this.x[i] = nx;
        this.y[i] = ny;
      }
    } else {
      for (let i = 0; i < n; i++) {
        let nx = (this.x[i] + this.vx[i] * dt) % W;
        let ny = (this.y[i] + this.vy[i] * dt) % H;
        if (nx < 0) nx += W;
        if (ny < 0) ny += H;
        this.x[i] = nx;
        this.y[i] = ny;
      }
    }

    // 2. Uzaysal ızgarayı doldur
    this.bas.fill(-1);
    const gNx = this.nx;
    const gNy = this.ny;
    const invX = 1 / this.hucreX;
    const invY = 1 / this.hucreY;
    for (let i = 0; i < n; i++) {
      let cx = Math.floor(this.x[i] * invX);
      let cy = Math.floor(this.y[i] * invY);
      if (cx < 0) cx = 0;
      else if (cx >= gNx) cx = gNx - 1;
      if (cy < 0) cy = 0;
      else if (cy >= gNy) cy = gNy - 1;
      const hucre = cy * gNx + cx;
      this.sonraki[i] = this.bas[hucre];
      this.bas[hucre] = i;
    }

    // 3. Yalnız aynı hücre ve ileri 4 komşu hücreyle çarpışma kontrolü (her çift en çok 1 kez)
    const yarimW = W * 0.5;
    const yarimH = H * 0.5;
    const komsular: readonly [number, number][] = [
      [1, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
    ];

    const ciftKontrol = (i: number, j: number) => {
      let dx = this.x[j] - this.x[i];
      let dy = this.y[j] - this.y[i];
      if (!this.duvar) {
        if (dx > yarimW) dx -= W;
        else if (dx < -yarimW) dx += W;
        if (dy > yarimH) dy -= H;
        else if (dy < -yarimH) dy += H;
      }
      const d2 = dx * dx + dy * dy;
      if (d2 >= cap2 || d2 < 1e-18) return;

      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;

      // Yaklaşma hızı: (v_i - v_j) · n > 0 ise birbirine yaklaşıyorlar
      const vn = (this.vx[i] - this.vx[j]) * nx + (this.vy[i] - this.vy[j]) * ny;
      if (vn > 0) {
        // Esnek çarpışma (eş kütleler)
        this.vx[i] -= vn * nx;
        this.vy[i] -= vn * ny;
        this.vx[j] += vn * nx;
        this.vy[j] += vn * ny;

        this.toplamCarpisma++;
        const En = 0.25 * vn * vn;
        const gecti = En > this.esik;

        // Son 1000 çarpışma halkasını güncelle
        if (this.sonDoluluk < SON_PENCERE) {
          this.sonDoluluk++;
        } else {
          this.sonGecenToplam -= this.sonHalka[this.sonIndeks];
        }
        const bayrak = gecti ? 1 : 0;
        this.sonHalka[this.sonIndeks] = bayrak;
        this.sonGecenToplam += bayrak;
        this.sonIndeks = (this.sonIndeks + 1) % SON_PENCERE;

        if (gecti) {
          this.esigiGecen++;
          if (parlamaKaydet) {
            this.parlamalar.push({
              x: this.x[i] + dx * 0.5,
              y: this.y[i] + dy * 0.5,
              omur: 1,
            });
          }
          if (this.tepkimeAcik && this.tur[i] === 0 && this.tur[j] === 0) {
            this.tur[i] = 1;
            this.tur[j] = 1;
            this.kalanA -= 2;
          }
        }
      }

      // Üst üste binmeyi hızları değiştirmeden ayır
      const itme = 0.5 * (cap - d);
      let xi = this.x[i] - itme * nx;
      let yi = this.y[i] - itme * ny;
      let xj = this.x[j] + itme * nx;
      let yj = this.y[j] + itme * ny;
      if (this.duvar) {
        xi = Math.min(W - r, Math.max(r, xi));
        yi = Math.min(H - r, Math.max(r, yi));
        xj = Math.min(W - r, Math.max(r, xj));
        yj = Math.min(H - r, Math.max(r, yj));
      } else {
        xi = ((xi % W) + W) % W;
        yi = ((yi % H) + H) % H;
        xj = ((xj % W) + W) % W;
        yj = ((yj % H) + H) % H;
      }
      this.x[i] = xi;
      this.y[i] = yi;
      this.x[j] = xj;
      this.y[j] = yj;
    };

    for (let cy = 0; cy < gNy; cy++) {
      for (let cx = 0; cx < gNx; cx++) {
        const h1 = cy * gNx + cx;
        // Aynı hücre içi çiftler
        for (let i = this.bas[h1]; i !== -1; i = this.sonraki[i]) {
          for (let j = this.sonraki[i]; j !== -1; j = this.sonraki[j]) {
            ciftKontrol(i, j);
          }
        }
        // 4 ileri komşu hücre
        for (const [ox, oy] of komsular) {
          let kx = cx + ox;
          let ky = cy + oy;
          if (this.duvar) {
            if (kx < 0 || kx >= gNx || ky < 0 || ky >= gNy) continue;
          } else {
            if (kx < 0) kx += gNx;
            else if (kx >= gNx) kx -= gNx;
            if (ky < 0) ky += gNy;
            else if (ky >= gNy) ky -= gNy;
            if (kx === cx && ky === cy) continue;
          }
          const h2 = ky * gNx + kx;
          for (let i = this.bas[h1]; i !== -1; i = this.sonraki[i]) {
            for (let j = this.bas[h2]; j !== -1; j = this.sonraki[j]) {
              ciftKontrol(i, j);
            }
          }
        }
      }
    }

    // Parlama ömürlerini kısalt
    if (this.parlamalar.length > 0) {
      let yaz = 0;
      for (let i = 0; i < this.parlamalar.length; i++) {
        const p = this.parlamalar[i];
        p.omur -= dt * 2.5;
        if (p.omur > 0) this.parlamalar[yaz++] = p;
      }
      this.parlamalar.length = yaz;
    }

    this.zaman += dt;
  }

  /** Kinetik enerjisi E'den büyük moleküllerin oranı. */
  enerjiUstuOran(E: number): number {
    const v2Esik = 2 * E;
    let sayac = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i] > v2Esik) sayac++;
    }
    return sayac / this.n;
  }

  /** Hız histogramı: [0, vMax] aralığını `kutu` sütuna böler, yoğunluk olarak döndürür. */
  hizHistogrami(vMax: number, kutu = 20): Float64Array {
    const sayim = new Float64Array(kutu);
    const dv = vMax / kutu;
    for (let i = 0; i < this.n; i++) {
      const v = Math.hypot(this.vx[i], this.vy[i]);
      const idx = Math.floor(v / dv);
      if (idx >= 0 && idx < kutu) sayim[idx]++;
    }
    const norm = this.n * dv;
    for (let k = 0; k < kutu; k++) sayim[k] /= norm;
    return sayim;
  }
}
