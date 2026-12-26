// Aturan murni halaman Daftar Guru: ringkasan per guru, saringan, urutan, dan pencarian. Server mengirim seluruh guru dalam
// satu permintaan (tanpa `limit`), jadi semua ini dihitung di sini tanpa permintaan tambahan.

const jumlah = (r, kunci) => Number(r?.[kunci]) || 0;

/** Total seluruh jenis milik satu guru. `ada` = yang sudah diunggah. */
export const totalRingkasan = (ringkasanJenis) => {
  const hasil = { total: 0, disetujui: 0, menunggu_validasi: 0, perlu_revisi: 0, belum_unggah: 0, terlambat: 0 };
  for (const r of Object.values(ringkasanJenis || {})) {
    for (const kunci of Object.keys(hasil)) hasil[kunci] += jumlah(r, kunci);
  }
  return { ...hasil, ada: hasil.total - hasil.belum_unggah };
};

// Server mengirim penugasan sebagai "Mapel (Kelas)": kurung terakhir adalah kelasnya.
const tanpaKelas = (teks) => String(teks).replace(/\s*\([^()]*\)$/, '');

export const siapkanGuru = (guru) => ({
  id: guru.guru_id,
  nama: guru.nama || '-',
  nip: guru.nip || '',
  penugasan: guru.mapel || [],
  mapel: [...new Set((guru.mapel || []).map(tanpaKelas))],
  persen: Math.round(Number(guru.kelengkapan_persen) || 0),
  jenis: guru.ringkasan_jenis || {},
  r: totalRingkasan(guru.ringkasan_jenis),
  // Tidak ada kuncinya = server tanpa pengingat (bukan "belum diingatkan").
  ...('diingatkan_pada' in guru ? { diingatkanPada: guru.diingatkan_pada } : {}),
});

/** Saringan rancangan (lima pertama) dan saringan halaman lama yang tidak ada di rancangan. */
export const SARINGAN = Object.freeze([
  { nilai: 'semua', label: 'Semua', cocok: () => true },
  { nilai: 'menunggu', label: 'Perlu divalidasi', cocok: (g) => g.r.menunggu_validasi > 0 },
  { nilai: 'revisi', label: 'Perlu revisi', cocok: (g) => g.r.perlu_revisi > 0 },
  { nilai: 'belum', label: 'Belum lengkap', cocok: (g) => g.r.belum_unggah > 0 },
  { nilai: 'lengkap', label: 'Lengkap', cocok: (g) => g.r.total > 0 && g.r.disetujui === g.r.total },
  { nilai: 'terlambat', label: 'Terlambat', cocok: (g) => g.r.terlambat > 0 },
  { nilai: 'disetujui', label: 'Ada yang disetujui', cocok: (g) => g.r.disetujui > 0 },
  { nilai: 'belum-terverifikasi', label: 'Belum terverifikasi', cocok: (g) => g.r.disetujui < g.r.total },
]);

// `?status=` dipakai tautan dari dashboard; nilai tak dikenal diabaikan.
const DARI_STATUS = Object.freeze({
  menunggu_validasi: 'menunggu', perlu_revisi: 'revisi', belum_unggah: 'belum', disetujui: 'disetujui', terlambat: 'terlambat',
});
export const saringanDariStatus = (status) => (Object.hasOwn(DARI_STATUS, status) ? DARI_STATUS[status] : 'semua');

export const URUTAN = Object.freeze([
  { nilai: 'rendah', label: 'Kelengkapan terendah' },
  { nilai: 'validasi', label: 'Paling banyak menunggu' },
  { nilai: 'nama', label: 'Nama A ke Z' },
  { nilai: 'tinggi', label: 'Kelengkapan tertinggi' },
]);

const banding = (a, b) => a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' }) || a.id - b.id;
const PEMBANDING = {
  rendah: (a, b) => a.persen - b.persen || banding(a, b),
  validasi: (a, b) => b.r.menunggu_validasi - a.r.menunggu_validasi || a.persen - b.persen || banding(a, b),
  nama: banding,
  tinggi: (a, b) => b.persen - a.persen || banding(a, b),
};

/** Jenis yang masih punya dokumen belum disetujui (saringan "Jenis: ..." dari dashboard, `?jenis=<kode>`). */
const jenisBelumTuntas = (g, kode) => jumlah(g.jenis[kode], 'total') > jumlah(g.jenis[kode], 'disetujui');

export const saringGuru = (daftar, { q = '', saringan = 'semua', urutan = 'rendah', jenis = '' } = {}) => {
  const kata = q.trim().toLowerCase();
  const cocok = (SARINGAN.find((s) => s.nilai === saringan) || SARINGAN[0]).cocok;
  return daftar
    .filter((g) => (!kata || [g.nama, g.nip, ...g.penugasan].join(' ').toLowerCase().includes(kata))
      && cocok(g)
      && (!jenis || jenisBelumTuntas(g, jenis)))
    .sort(PEMBANDING[urutan] || PEMBANDING.rendah);
};

export const GRUP_KARTU = Object.freeze([
  { kunci: 'menunggu_validasi', huruf: 'M', label: 'Menunggu validasi' },
  { kunci: 'perlu_revisi', huruf: 'R', label: 'Perlu revisi' },
  { kunci: 'belum_unggah', huruf: 'B', label: 'Belum diunggah' },
]);

/** Kelompok di kartu guru, masing-masing dengan jenis yang menyumbang (urutan katalog dari server). */
export const grupKartu = (guru) => GRUP_KARTU
  .filter((grup) => guru.r[grup.kunci] > 0)
  .map((grup) => ({
    ...grup,
    jumlah: guru.r[grup.kunci],
    jenis: Object.entries(guru.jenis)
      .filter(([, r]) => jumlah(r, grup.kunci) > 0)
      .map(([kode, r]) => ({ kode, jumlah: jumlah(r, grup.kunci), rincian: r })),
  }));

/** Keterangan lengkap satu jenis (dulu tooltip kolom tabel). */
export const rincianJenis = (label, r) => [
  label,
  `Disetujui: ${jumlah(r, 'disetujui')}`,
  `Menunggu validasi: ${jumlah(r, 'menunggu_validasi')}`,
  `Perlu revisi: ${jumlah(r, 'perlu_revisi')}`,
  `Belum unggah: ${jumlah(r, 'belum_unggah')}`,
  jumlah(r, 'terlambat') ? `Terlambat: ${jumlah(r, 'terlambat')}` : null,
].filter(Boolean).join(' · ');
