/** Nama tanpa gelar di belakang koma, seperti rancangan: "Lina Marlina, M.Psi." menjadi "Lina Marlina". */
export const namaPendek = (nama) => String(nama || '').replace(/,.*$/, '').trim();

export const jumlahMurid = (kelas) => kelas.reduce((n, k) => n + (k.jumlah_siswa || 0), 0);

/** Saringan daftar anggota: kata kunci (nama, NIP, email, atau kelas) dan status. */
export const saringAnggota = (anggota, cari, status) => {
  const q = cari.trim().toLowerCase();
  return anggota
    .filter((a) => status === 'semua' || Boolean(a.aktif) === (status === 'aktif'))
    .filter((a) => !q || [a.pegawai?.nama, a.pegawai?.nip, a.pegawai?.email, ...(a.kelas || []).map((k) => k.nama)]
      .some((v) => String(v || '').toLowerCase().includes(q)));
};
