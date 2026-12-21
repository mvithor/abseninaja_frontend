// Contoh blok sebagian jam digantikan dari payload nyata laporan uji PB8/PB9 (id disingkat). Hanya diimpor berkas uji.
export const PIHAK = { pegawai_id: 2, nama: 'Bayu Nugraha, S.Pd.' };
export const GANTI = { peran: 'DIGANTIKAN', kelompok_id: 'k1', pihak_lain: PIHAK };
export const jam = (n, lain = {}) => ({
  jadwal_id: `j${n}`, jam_ke: n, absensi_sudah_diisi: false, jurnal_id: null, jurnal_lengkap: false,
  bisa_diisi: true, bisa_diisi_absensi: true, bisa_diisi_jurnal: true, ...lain,
});
export const jamGanti = (n, lain = {}) => jam(n, {
  bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false, penggantian: GANTI, ...lain,
});
// Blok nyata: J1 milik guru asal, hanya J2 digantikan.
export const blokNyata = (lain = {}) => ({
  id: 'j1', jam_mulai: '13:30', jam_selesai: '14:30', mapel: 'Ilmu Pengetahuan Sosial', kelas: 'VII A', jumlah_jam: 2,
  absensi_sudah_diisi: false, jurnal_sudah_diisi: false, keadaan: 'dapat_diisi', izin_guru: false, jadwal_ids: ['j1', 'j2'], jurnal_id: null,
  jam: [jam(1), jamGanti(2)], penggantian: { ...GANTI, jadwal_ids: ['j2'] }, ...lain,
});
