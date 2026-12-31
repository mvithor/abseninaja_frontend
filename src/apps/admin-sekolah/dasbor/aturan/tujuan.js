// Ke mana tombol panel dan blok kosong mengarah. Rute persis seperti di Router. Tanpa React.
//
// Sebagian langkah punya dua tujuan ("tahun ajaran dulu, sesudahnya semester"). Penentunya dibaca HANYA saat tombol
// ditekan, paling banyak dua permintaan, jadi memuat dasbor tidak menambah permintaan apa pun.
import { JALUR_TINGKAT } from '../../opsiDropdown.js';

const AKAR = '/dashboard/admin-sekolah';

export const RUTE = Object.freeze({
  identitas: `${AKAR}/identitas-sekolah`,
  tahunAjaran: `${AKAR}/tahun-ajaran`,
  semester: `${AKAR}/semester-ajaran`,
  jamSekolah: `${AKAR}/pengaturan-jam`,
  hari: `${AKAR}/hari`,
  tingkat: `${AKAR}/tingkat`,
  kelas: `${AKAR}/kelas`,
  jurusan: `${AKAR}/jurusan`,
  murid: `${AKAR}/siswa`,
  // Impor Excel ada di halaman tambah (tab "Import Excel"); daftar tidak punya tombol impor.
  imporMurid: `${AKAR}/siswa/tambah`,
  cetakKartu: `${AKAR}/generate-student-card`,
  guru: `${AKAR}/pegawai/guru`,
  imporGuru: `${AKAR}/pegawai/guru/tambah-guru`,
  waliKelas: `${AKAR}/wali-kelas`,
  mataPelajaran: `${AKAR}/mata-pelajaran`,
  guruMapel: `${AKAR}/guru-mapel`,
  kategoriWaktu: `${AKAR}/kategori-waktu`,
  waktu: `${AKAR}/waktu`,
  jadwal: `${AKAR}/jadwal-mapel`,
  waliMurid: `${AKAR}/wali-siswa`,
  agenda: `${AKAR}/agenda-akademik`,
});

/** Tujuan "Ubah" untuk langkah yang sudah selesai. */
export const RUTE_UBAH = Object.freeze({
  1: RUTE.identitas,
  2: RUTE.semester,
  3: RUTE.jamSekolah,
  4: RUTE.kelas,
  5: RUTE.murid,
  6: RUTE.guru,
  7: RUTE.guruMapel,
  8: RUTE.jadwal,
});

/** Tautan tambahan pada langkah yang sudah selesai. */
export const TAUTAN_LANJUTAN = Object.freeze({
  5: Object.freeze({ label: 'Cetak kartu', ke: RUTE.cetakKartu }),
  6: Object.freeze({ label: 'Atur wali kelas', ke: RUTE.waliKelas }),
});

/** Langkah dengan satu tujuan: digambar sebagai tautan biasa (bisa dibuka di tab baru). */
export const RUTE_TETAP = Object.freeze({ 1: RUTE.identitas, 5: RUTE.imporMurid, 6: RUTE.imporGuru });

const API = '/api/v1/admin-sekolah';

const daftar = async (klien, jalur, opsi) => {
  const data = (await klien.get(jalur, opsi)).data?.data;
  if (!Array.isArray(data)) throw new Error('Jawaban server tidak dikenali.');
  return data;
};

const jamTerisi = (jam) => ['jam_masuk', 'jam_terlambat', 'jam_alpa', 'jam_pulang'].every((bidang) => Boolean(jam?.[bidang]));

const PILIH = Object.freeze({
  2: {
    bawaan: RUTE.tahunAjaran,
    pilih: async (klien) => ((await daftar(klien, `${API}/tahun-ajaran`)).length ? RUTE.semester : RUTE.tahunAjaran),
  },
  3: {
    bawaan: RUTE.jamSekolah,
    pilih: async (klien) => (jamTerisi((await klien.get(`${API}/pengaturan-jam`)).data?.data) ? RUTE.hari : RUTE.jamSekolah),
  },
  4: {
    bawaan: RUTE.kelas,
    pilih: async (klien, { smk, jurusanAktif }) => {
      if ((await daftar(klien, JALUR_TINGKAT)).length === 0) return RUTE.tingkat;
      // Jurusan digerbangi status fitur yang sama dengan menu dan rutenya.
      if (smk && jurusanAktif && (await daftar(klien, `${API}/jurusan`)).length === 0) return RUTE.jurusan;
      return RUTE.kelas;
    },
  },
  7: {
    bawaan: RUTE.mataPelajaran,
    pilih: async (klien) => ((await daftar(klien, `${API}/mata-pelajaran`)).length ? RUTE.guruMapel : RUTE.mataPelajaran),
  },
  8: {
    bawaan: RUTE.jadwal,
    pilih: async (klien) => {
      if ((await daftar(klien, `${API}/waktu`, { params: { page: 1, limit: 1 } })).length) return RUTE.jadwal;
      return (await daftar(klien, `${API}/dropdown/kategori-waktu`)).length ? RUTE.waktu : RUTE.kategoriWaktu;
    },
  },
});

/** Tujuan tombol langkah `n`. Penentu yang gagal dibaca tidak menghalangi: dipakai tujuan bawaan langkah itu. */
export async function tujuanLangkah(klien, n, konteks = {}) {
  if (RUTE_TETAP[n]) return RUTE_TETAP[n];
  const { bawaan, pilih } = PILIH[n];
  try {
    return await pilih(klien, konteks);
  } catch {
    return bawaan;
  }
}
