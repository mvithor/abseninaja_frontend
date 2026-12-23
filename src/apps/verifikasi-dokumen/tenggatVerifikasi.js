// Tenggat `Retry-After` untuk SATU endpoint (verifikasi dokumen publik). Hanya di memori modul: tidak ada penyimpanan
// peramban, redux, atau cache bersama. Tidak ada sesi masuk di halaman ini, jadi tidak ada yang perlu diakhiri.
// Cakupan per endpoint: 429 di sini tidak menahan endpoint lain, dan sebaliknya.

let sampaiMs = 0;

export const tenggatVerifikasi = {
  /** Mencatat tunggu `detik`; tenggat yang lebih jauh menang. */
  catat(detik, kini = Date.now()) {
    sampaiMs = Math.max(sampaiMs, kini + detik * 1000);
  },
  /** Batas absolut tenggat (ms sejak epoch); 0 bila tidak ada. */
  sampai() {
    return sampaiMs;
  },
  /** Sisa milidetik; 0 bila tidak ada tenggat. */
  sisaMs(kini = Date.now()) {
    return Math.max(0, sampaiMs - kini);
  },
  /** Sisa detik (dibulatkan ke atas); 0 bila tidak ada tenggat. */
  sisaDetik(kini = Date.now()) {
    return Math.max(0, Math.ceil((sampaiMs - kini) / 1000));
  },
  bersihkan() {
    sampaiMs = 0;
  },
};
