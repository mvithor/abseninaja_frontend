// Rekap ekskul pada Arsip guru dan halaman admin sekolah (kontrak backend 32.5). Aturan murni, tanpa impor store
// atau env.
import { bersihkanNamaBerkas } from '../../../utils/berkas.js';
import { labelSemesterRekap } from './arsipRekap.js';

export const URL_ARSIP_EKSKUL = '/api/v1/guru/arsip/ekskul';
export const URL_ARSIP_EKSKUL_ADMIN = '/api/v1/admin-sekolah/ekskul/arsip-rekap';

export const JENIS_EKSKUL = Object.freeze([
  { kunci: 'jurnal', label: 'Jurnal' },
  { kunci: 'absensi', label: 'Absensi' },
]);

// Satu ekskul muncul sekali per semester, jadi pengenal butirnya pasangan keduanya.
const idButirEkskul = (butir) => `${butir.ekskul_id}:${butir.semester_ajaran_id}`;

// 404 tanpa `kode` pada daftar berarti rutenya belum ada; 404 tahun ajaran selalu berkode.
const ruteBelumAda = (error) => error?.response?.status === 404 && !error.response.data?.kode;

const labelJenis = (jenis) => JENIS_EKSKUL.find((j) => j.kunci === jenis)?.label ?? 'Rekap';

/** Jalur unduhan di bawah alamat daftar: `<alamat>/<ekskul>/<semester>/<jenis>`. */
export const jalurUnduhEkskul = (alamat, butir, jenis) => (
  [alamat, ...[butir.ekskul_id, butir.semester_ajaran_id, jenis].map(encodeURIComponent)].join('/')
);

export function namaCadanganEkskul(jenis, butir) {
  const pangkal = [labelJenis(jenis), 'Ekskul', butir.nama_ekskul, labelSemesterRekap(butir.semester)]
    .filter(Boolean)
    .join('_')
    .replace(/\s+/g, '_');
  return bersihkanNamaBerkas(`${pangkal}.pdf`);
}

const ISI_EKSKUL = {
  jenis: JENIS_EKSKUL,
  idButir: idButirEkskul,
  judulKartu: (butir) => butir.nama_ekskul,
  sasaran: (butir) => `ekskul ${butir.nama_ekskul} semester ${labelSemesterRekap(butir.semester)}`,
  kunciUnduh: (butir, jenis) => `ekskul:${idButirEkskul(butir)}:${jenis}`,
  belumAda: ruteBelumAda,
  judulUnduh: (jenis, butir) => (
    `${labelJenis(jenis)} ekskul ${butir.nama_ekskul} (${labelSemesterRekap(butir.semester)})`
  ),
  namaCadangan: namaCadanganEkskul,
  saranHilang: 'Data ekskul mungkin sudah berubah; muat ulang halaman.',
  labelMemuat: 'Memuat daftar rekap ekskul',
  tahunKosong: 'Tidak ada rekap ekskul pada tahun ajaran ini.',
};

export const SUMBER_EKSKUL_GURU = Object.freeze({
  ...ISI_EKSKUL,
  url: URL_ARSIP_EKSKUL,
  jalurUnduh: (butir, jenis) => jalurUnduhEkskul(URL_ARSIP_EKSKUL, butir, jenis),
  kunciKueri: 'guru-arsip-ekskul',
  idJudul: 'judul-arsip-ekskul',
  judul: 'Rekap ekskul',
  keterangan: 'Rekap jurnal dan absensi per ekskul dan semester, dalam bentuk PDF.',
  labelTahun: 'Tahun ajaran ekskul',
  tanpaTahun: 'Belum ada rekap ekskul yang dapat diunduh.',
  // Server lama: bagian ini tidak ditampilkan, rekap mapel di atasnya tetap utuh.
  sembunyiBilaBelumAda: true,
});

export const SUMBER_EKSKUL_ADMIN = Object.freeze({
  ...ISI_EKSKUL,
  url: URL_ARSIP_EKSKUL_ADMIN,
  jalurUnduh: (butir, jenis) => jalurUnduhEkskul(URL_ARSIP_EKSKUL_ADMIN, butir, jenis),
  kunciKueri: 'admin-ekskul-arsip-rekap',
  idJudul: 'judul-rekap-ekskul-admin',
  judul: 'Unduh rekap',
  keterangan: 'Rekap jurnal dan absensi per ekskul dan semester dalam bentuk PDF, antara lain untuk dibagikan kepada '
    + 'pembina yang tidak dapat masuk web.',
  labelTahun: 'Tahun ajaran',
  tanpaTahun: 'Belum ada ekskul yang punya pembina, kegiatan, atau anggota, jadi belum ada rekap.',
  // Server lama membaca "arsip-rekap" sebagai id pada rute detail ekskul dan menjawab 400 tanpa `kode`; 400 berkode
  // (mis. PARAMETER_ID_TIDAK_VALID) adalah galat sah yang pesannya tetap ditampilkan.
  belumAda: (error) => (
    (error?.response?.status === 400 && !error.response.data?.kode) || ruteBelumAda(error)
  ),
});
