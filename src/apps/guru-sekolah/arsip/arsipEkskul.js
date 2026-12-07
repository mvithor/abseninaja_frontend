// Rekap ekskul pada Arsip (kontrak backend 32.5). Aturan murni, tanpa impor store atau env.
import { labelSemesterRekap } from './arsipRekap.js';

export const URL_ARSIP_EKSKUL = '/api/v1/guru/arsip/ekskul';

export const JENIS_EKSKUL = Object.freeze([
  { kunci: 'jurnal', label: 'Jurnal' },
  { kunci: 'absensi', label: 'Absensi' },
]);

// Satu ekskul muncul sekali per semester, jadi pengenal butirnya pasangan keduanya.
const idButirEkskul = (butir) => `${butir.ekskul_id}:${butir.semester_ajaran_id}`;

// 404 tanpa `kode` pada daftar berarti rutenya belum ada; 404 tahun ajaran selalu berkode.
const ruteBelumAda = (error) => error?.response?.status === 404 && !error.response.data?.kode;

const ISI_EKSKUL = {
  jenis: JENIS_EKSKUL,
  idButir: idButirEkskul,
  judulKartu: (butir) => butir.nama_ekskul,
  sasaran: (butir) => `ekskul ${butir.nama_ekskul} semester ${labelSemesterRekap(butir.semester)}`,
  kunciUnduh: (butir, jenis) => `ekskul:${idButirEkskul(butir)}:${jenis}`,
  belumAda: ruteBelumAda,
  labelMemuat: 'Memuat daftar rekap ekskul',
  tahunKosong: 'Tidak ada rekap ekskul pada tahun ajaran ini.',
};

export const SUMBER_EKSKUL_GURU = Object.freeze({
  ...ISI_EKSKUL,
  url: URL_ARSIP_EKSKUL,
  kunciKueri: 'guru-arsip-ekskul',
  idJudul: 'judul-arsip-ekskul',
  judul: 'Rekap ekskul',
  keterangan: 'Rekap jurnal dan absensi per ekskul dan semester, dalam bentuk PDF.',
  labelTahun: 'Tahun ajaran ekskul',
  tanpaTahun: 'Belum ada rekap ekskul yang dapat diunduh.',
  // Server lama: bagian ini tidak ditampilkan, rekap mapel di atasnya tetap utuh.
  sembunyiBilaBelumAda: true,
});
