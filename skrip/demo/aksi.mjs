// Memilih apa yang diklik pada satu layar, dari daftar elemen hasil pindaian. Murni.

/** Tidak diklik: mengakhiri sesi, atau hanya membuka alur tulis yang di demo tidak perlu jawaban server. */
export const BAHAYA = /keluar|log ?out|sign ?out|hapus|simpan|kirim|unggah|upload|impor\b|import\b|ganti akun|reset (sandi|password)/i;
export const UNDUH = /unduh|download|ekspor|export|cetak|templat|template|\bpdf\b|excel|xlsx|qr|kartu/i;
export const RINCIAN = /detail|rincian|lihat|riwayat|periksa|validasi|pratinjau|buka|selengkapnya|anggota|jadwal|isi (absensi|jurnal)|sesi/i;
export const UBAH = /^(ubah|edit)\b|koreksi/i;
export const TAMBAH = /^\+?\s*(tambah|buat|ajukan)\b/i;
const PAGINASI = /halaman (sebelumnya|berikutnya)|go to (next|previous|first|last) page|sebelumnya|berikutnya/i;

export const MAKS_BARIS = 3;
const MAKS = { tab: 10, tombolPilih: 8, rincianLain: 10, unduh: 6 };

/** Kunci yang tahan render ulang: label dan urutan kemunculannya. */
export function beriKunci(elemen) {
  const hitung = new Map();
  return elemen.map((e) => {
    const dasar = `${e.peran}|${e.label}`;
    const ke = hitung.get(dasar) || 0;
    hitung.set(dasar, ke + 1);
    return { ...e, kunci: `${dasar}|${ke}` };
  });
}

/**
 * `elemen`: {i, peran: 'tab'|'tombol'|'tautan'|'baris', label, baris: nomor baris tabel atau -1, terpilih, pilihan}
 * `pilihan` true untuk tombol saklar (aria-pressed) yang menyaring isi.
 */
export function rencanaAksi(elemen) {
  const berkunci = beriKunci(elemen);
  const aman = berkunci.filter((e) => !BAHAYA.test(e.label));
  const tab = aman.filter((e) => e.peran === 'tab').filter((e) => !e.terpilih).slice(0, MAKS.tab);
  const pilih = aman.filter((e) => e.peran !== 'tab' && e.pilihan && !e.terpilih).slice(0, MAKS.tombolPilih);
  const tombol = aman.filter((e) => e.peran !== 'tab' && !e.pilihan && !PAGINASI.test(e.label));

  const barisUrut = [...new Set(tombol.filter((e) => e.baris >= 0).map((e) => e.baris))].sort((a, b) => a - b).slice(0, MAKS_BARIS);
  const diBaris = tombol.filter((e) => barisUrut.includes(e.baris));
  // Baris tanpa tombol: barisnya sendiri yang diklik.
  const rincianBaris = diBaris.filter((e) => !UBAH.test(e.label) && !UNDUH.test(e.label)
    && (e.peran !== 'baris' || !diBaris.some((x) => x.baris === e.baris && x.peran !== 'baris')));

  const luar = tombol.filter((e) => e.baris < 0 && e.peran !== 'baris');
  const perLabel = new Map();
  const rincianLain = luar.filter((e) => {
    if (!RINCIAN.test(e.label) || UNDUH.test(e.label) || UBAH.test(e.label) || TAMBAH.test(e.label)) return false;
    perLabel.set(e.label, (perLabel.get(e.label) || 0) + 1);
    return perLabel.get(e.label) <= MAKS_BARIS;
  }).slice(0, MAKS.rincianLain);

  const unduh = [...luar.filter((e) => UNDUH.test(e.label)), ...diBaris.filter((e) => UNDUH.test(e.label)).slice(0, 2)]
    .slice(0, MAKS.unduh);

  // Persetujuan izin disimulasikan di demo, jadi formulirnya direkam untuk beberapa baris, bukan satu saja.
  const semuaUbah = tombol.filter((e) => UBAH.test(e.label));
  const ubah = semuaUbah.slice(0, /izin|sakit/i.test(semuaUbah[0]?.label || '') ? MAKS_BARIS : 1);

  return {
    tab: tab.map((e) => e.kunci),
    pilih: pilih.map((e) => e.kunci),
    rincian: [...rincianBaris, ...rincianLain].map((e) => e.kunci),
    ubah: ubah.map((e) => e.kunci),
    tambah: luar.find((e) => TAMBAH.test(e.label))?.kunci || null,
    unduh: unduh.map((e) => e.kunci),
  };
}

/** Pola jalur untuk membatasi rincian sejenis: id angka, UUID, dan tanggal diseragamkan. */
export const polaJalur = (jalur) => String(jalur).split('?')[0].replace(/\/+$/, '')
  .replace(/\/(\d{4}-\d{2}-\d{2}|[0-9a-f]{8}-[0-9a-f-]{27}|\d+|[A-Za-z0-9_-]{20,})(?=\/|$)/gi, '/:id');
