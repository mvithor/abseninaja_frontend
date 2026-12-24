// SATU tempat yang menyatakan apa yang tampil bila layar Admin Sekolah dibuka lewat portal Waka Kurikulum: penuh,
// terbatas (semua kecuali `tanpa`), atau baca saja (tidak ada aksi kecuali `boleh`). Tanpa React dan tanpa impor.
// Pagar akses tetap di server; berkas ini hanya menentukan tampilan dan alamat.

export const PORTAL_ADMIN = 'admin-sekolah';
export const PORTAL_WAKA = 'waka-kurikulum';

const AKAR = Object.freeze({
  [PORTAL_ADMIN]: '/dashboard/admin-sekolah',
  [PORTAL_WAKA]: '/dashboard/waka-kurikulum',
});

const penuh = () => ({ tingkat: 'penuh' });
const terbatas = (lain) => ({ tingkat: 'terbatas', ...lain });
const baca = (lain) => ({ tingkat: 'baca', ...lain });

/**
 * Kunci = ruas pertama alamat layar, sama di kedua portal. `disembunyikan` = bidang yang dikosongkan server untuk Waka:
 * layar menuliskannya sebagai disembunyikan, bukan kosong atau tidak ada.
 */
export const AKSES_WAKA = Object.freeze({
  'jadwal-mapel': penuh(),
  'guru-mapel': penuh(),
  // Hapus mata pelajaran kelas dibuka untuk Waka (kontrak butir 8); server lama menjawab 403, yang ditampilkan sebagai pesan.
  'mata-pelajaran': penuh(),
  waktu: terbatas({ tanpa: ['hapus'] }),
  'agenda-akademik': terbatas({ tanpa: ['ubah-lampau'] }),
  'guru-piket': penuh(),
  'guru-pengganti': terbatas({ disembunyikan: ['alasan'] }),
  sesi: baca({ boleh: ['ingatkan'], disembunyikan: ['tidak-hadir', 'catatan-jurnal'] }),
  kelas: baca(),
  tingkat: baca(),
  jurusan: baca(),
  'wali-kelas': baca({ disembunyikan: ['nomor-telepon'] }),
  hari: baca(),
  'kategori-waktu': baca(),
  'tahun-ajaran': baca(),
  'semester-ajaran': baca({ boleh: ['pratinjau-salin'] }),
  'perizinan-pegawai': baca({ disembunyikan: ['alasan', 'lampiran', 'catatan-admin', 'email'] }),
});

/**
 * Layar yang rute dan menunya DIBUKA di portal Waka. Sebuah layar masuk daftar ini hanya sesudah aksi yang tidak boleh
 * dipakai Waka disaring di layarnya; layar yang belum lolos tinjauan cukup dikeluarkan dari sini.
 */
export const LAYAR_WAKA_SIAP = Object.freeze([
  'jadwal-mapel', 'guru-mapel', 'mata-pelajaran', 'waktu', 'agenda-akademik', 'guru-piket', 'guru-pengganti',
  'sesi', 'kelas', 'tingkat', 'jurusan', 'wali-kelas', 'hari', 'kategori-waktu', 'tahun-ajaran', 'semester-ajaran',
  'perizinan-pegawai',
]);

const dasarPortal = (portal) => {
  const waka = portal === PORTAL_WAKA;
  const akar = AKAR[waka ? PORTAL_WAKA : PORTAL_ADMIN];
  return {
    waka,
    akar,
    /** Alamat layar pada portal yang sedang dibuka; `sisa` = jalur di bawah akar portal. */
    alamat: (sisa) => `${akar}/${sisa}`,
    /** Apakah layar lain bisa dituju dari sini (tautan ke layar yang belum dibuka disembunyikan). */
    ada: (layar) => !waka || LAYAR_WAKA_SIAP.includes(layar),
  };
};

const susun = (portal, layar) => {
  const dasar = dasarPortal(portal);
  // Layar yang tidak terdaftar ditutup, bukan dibuka.
  const aturan = dasar.waka ? (AKSES_WAKA[layar] ?? baca()) : penuh();
  return Object.freeze({
    ...dasar,
    bacaSaja: aturan.tingkat === 'baca',
    boleh: (aksi) => {
      if (aturan.tingkat === 'penuh') return true;
      if (aturan.tingkat === 'terbatas') return !aturan.tanpa?.includes(aksi);
      return Boolean(aturan.boleh?.includes(aksi));
    },
    disembunyikan: (bidang) => Boolean(aturan.disembunyikan?.includes(bidang)),
  });
};

// Objeknya disimpan supaya rujukannya tetap (aman dipakai di daftar dependensi hook).
const simpanan = new Map();

/** `layar` boleh kosong bila yang dibutuhkan hanya alamat. Portal tak dikenal dianggap Admin Sekolah. */
export function aksesLayar(portal, layar = '') {
  const nyata = portal === PORTAL_WAKA ? PORTAL_WAKA : PORTAL_ADMIN;
  const kunci = `${nyata}|${layar}`;
  if (!simpanan.has(kunci)) simpanan.set(kunci, susun(nyata, layar));
  return simpanan.get(kunci);
}

export const TEKS_DISEMBUNYIKAN = 'Disembunyikan';
