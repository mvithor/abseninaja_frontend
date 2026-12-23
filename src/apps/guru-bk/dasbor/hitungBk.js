// Hitungan murni dasbor Guru BK, dipisah dari komponen supaya bisa diuji dengan node --test.

const LANGKAH = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

/**
 * Skala sumbu Y grafik dimensi: empat garis (0, s, 2s, 3s) dengan langkah bulat terkecil
 * yang masih memuat nilai terbesar, supaya label sumbu rapi dan batang tidak mepet atas.
 */
export const skalaSumbu = (maks) => {
  const nilai = Math.max(1, Number(maks) || 0);
  const langkah = LANGKAH.find((s) => s * 3 >= nilai) || Math.ceil(nilai / 3);
  return { langkah, puncak: langkah * 3 };
};

/** "HH:mm" → menit sejak tengah malam. Mengembalikan null bila formatnya tidak dikenal. */
export const keMenit = (jam) => {
  const cocok = /^(\d{1,2}):(\d{2})/.exec(String(jam || ''));
  if (!cocok) return null;
  return Number(cocok[1]) * 60 + Number(cocok[2]);
};

/** "07:30" → "07.30", penulisan jam pada rancangan. */
export const jamTitik = (jam) => String(jam || '').slice(0, 5).replace(':', '.');

/** Sisa waktu menuju sesi berikutnya dalam bahasa manusia. */
export const selisihTeks = (menit) => {
  if (menit <= 0) return 'sekarang';
  if (menit < 60) return `${menit} menit lagi`;
  const sisa = menit % 60;
  return `${Math.floor(menit / 60)} jam ${sisa ? `${sisa} menit ` : ''}lagi`;
};

/**
 * Selisih hari antara tanggal tindak lanjut dan hari ini di sekolah ("YYYY-MM-DD").
 * Positif berarti sudah terlambat sekian hari.
 */
export const telatHari = (tanggal, hariIni) => {
  const a = Date.parse(`${tanggal}T00:00:00Z`);
  const b = Date.parse(`${hariIni}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
};

/**
 * Belum ada satu pun isian pemetaan pada lingkup ini. Server selalu mengirim kelima dimensi, jadi yang diperiksa isi
 * kategorinya. Ekskul dikecualikan: tanpa isian pun muridnya dihitung "tidak ikut", bukan "belum diisi".
 */
export const belumDipetakanDari = (ringkasan) => {
  if (!(ringkasan?.total_siswa > 0)) return false;
  if (!ringkasan.dimensi?.length) return true;
  const isian = ringkasan.dimensi.filter((d) => d.kode !== 'ekskul' && d.kategori);
  return isian.length > 0 && isian.every((d) => d.kategori.every((k) => k.kode === 'belum_diisi' || !k.jumlah));
};

/**
 * Keadaan satu kueri untuk panel pemiliknya: angka nol dan daftar kosong hanya sah setelah respons sukses.
 * `galat` berarti tidak ada data untuk ditampilkan; `usang` berarti data lama masih tampil karena pembaruannya
 * gagal. Penolakan akses (403/404) membuang data lama, bukan menampilkannya.
 */
export const keadaanKueri = ({ data, isError, error }, pesanBawaan) => {
  const ditolak = isError && [403, 404].includes(error?.response?.status);
  const isi = ditolak ? undefined : data;
  return {
    data: isi,
    memuat: !isError && isi === undefined,
    galat: isError && isi === undefined ? error?.response?.data?.msg || pesanBawaan : null,
    usang: Boolean(isError) && isi !== undefined,
  };
};

/**
 * Baris jurnal tanpa isi rahasia, supaya cache dasbor hanya memegang metadata; isinya diambil dialog rincian
 * lewat GET /jurnal/:id. Aturannya sama dengan `tanpaIsiRahasia` portal jurnal (components/jurnal-bk/aksesBk.js).
 */
export const tanpaIsiRahasia = (entri) =>
  entri.isi_di_detail || (entri.rahasia && !entri.terbatas)
    ? {
        ...entri,
        uraian: null,
        tindakan: null,
        hasil: null,
        tindak_lanjut: entri.tindak_lanjut ? { ...entri.tindak_lanjut, rencana: null } : entri.tindak_lanjut,
        isi_di_detail: true,
      }
    : entri;
