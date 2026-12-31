// Judul halaman detail kelas. Backend hanya mengirim `nama_kelas` bila kelas punya murid, sehingga kelas
// kosong tidak boleh menampilkan "Tidak Diketahui": nama diambil dari respons, lalu dari daftar kelas yang
// sudah ada di cache (tanpa permintaan baru), dan terakhir judul netral.

const bersih = (nilai) => (typeof nilai === 'string' ? nilai.trim() : '');

/** Nama kelas dari respons detail, lalu dari daftar kelas di cache; '' bila keduanya tidak memuatnya. */
export function tentukanNamaKelas({ namaDariRespons, daftarKelas, id }) {
  const dariRespons = bersih(namaDariRespons);
  if (dariRespons) return dariRespons;
  if (!Array.isArray(daftarKelas)) return '';
  const cocok = daftarKelas.find((kelas) => String(kelas?.id) === String(id));
  return bersih(cocok?.nama_kelas);
}

/** Judul kartu: "Detail Kelas: X" bila nama diketahui, selain itu "Detail Kelas". */
export function judulDetailKelas(namaKelas) {
  const nama = bersih(namaKelas);
  return nama ? `Detail Kelas: ${nama}` : 'Detail Kelas';
}
