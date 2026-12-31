// Pembantu murni data sekolah di sesi web: label jabatan kepala, nama sekolah, dan fitur aktif.
// Sumber nilai: respons login dan GET /api/v1/konteks (sekolahNama, bentukPendidikan, fiturAktif). Server lama, `null`,
// atau bentuk tak dikenal tidak boleh memecahkan layar: label cadangan "Kepala Sekolah", tanpa nama sekolah, fitur kosong.
// Larik fitur punya dua keadaan: DIKETAHUI (server mengirim larik, termasuk `[]` eksplisit) dan TIDAK DIKETAHUI (bidang hilang,
// null, atau bukan larik; respons parsial atau server lama). Penandanya `fiturAktifDiketahui` di state `user`. Tidak diketahui
// tidak pernah dianggap "fitur mati": gerbang tidak memblokir, dan menu memakai perilaku server lama.
// Tanpa impor apa pun, jadi aman dipakai userSlice, registri portal, menu, dan layar.

export const LABEL_KEPALA_SEKOLAH = 'Kepala Sekolah';
export const LABEL_KEPALA_MADRASAH = 'Kepala Madrasah';
export const KUNCI_FITUR_PRESENSI_PEGAWAI = 'presensi_pegawai';

// Kode bentuk pendidikan dari server: SD, MI, SMP, MTs, SMA, MA, SMK, MAK. Hanya madrasah yang memakai "Kepala Madrasah".
const BENTUK_MADRASAH = Object.freeze(['MI', 'MTs', 'MA']);

/** "Kepala Madrasah" untuk MI, MTs, dan MA; selain itu (termasuk null, huruf kecil, nilai asing) "Kepala Sekolah". */
export const labelJabatanKepala = (bentukPendidikan) => (
  typeof bentukPendidikan === 'string' && BENTUK_MADRASAH.includes(bentukPendidikan)
    ? LABEL_KEPALA_MADRASAH
    : LABEL_KEPALA_SEKOLAH
);

/** Bentuk huruf kecil untuk kalimat di tengah teks ("kepala madrasah"). */
export const labelJabatanKepalaKecil = (bentukPendidikan) => labelJabatanKepala(bentukPendidikan).toLowerCase();

/** `fiturAktif.includes(kunci)` yang aman terhadap null, undefined, dan nilai yang bukan larik. */
export const adaFiturAktif = (fiturAktif, kunci) => (
  Array.isArray(fiturAktif) && typeof kunci === 'string' && kunci !== '' && fiturAktif.includes(kunci)
);

/** Teks nama sekolah tanpa spasi tepi; kosong atau bukan teks menjadi null. */
export const normalisasiSekolahNama = (nilai) => {
  if (typeof nilai !== 'string') return null;
  const teks = nilai.trim();
  return teks === '' ? null : teks;
};

/** Kode bentuk pendidikan apa adanya (tanpa spasi tepi); kosong atau bukan teks menjadi null. */
export const normalisasiBentukPendidikan = (nilai) => normalisasiSekolahNama(nilai);

/**
 * Apakah identitas sekolah dari server BARU sudah ada di sesi: nama atau bentuk pendidikan terisi. Akun tanpa sekolah
 * (super admin, guru mandiri) menerima `null, null, []` menurut SS-1: larik fiturnya DIKETAHUI (`[]`, penanda true),
 * tetapi identitas sekolah kosong, jadi `[]` itu tidak berarti "semua fitur mati" dan gerbang tetap lolos. Server lama
 * tidak mengirim ketiganya: larik TIDAK diketahui (penanda false) dan identitas kosong, gerbang juga lolos.
 */
export const sekolahDiketahuiDiSesi = (user) => (
  normalisasiSekolahNama(user?.sekolahNama) !== null || normalisasiBentukPendidikan(user?.bentukPendidikan) !== null
);

/**
 * Larik fitur di sesi DIKETAHUI: berupa larik dan tidak ditandai tidak diketahui. Objek tanpa penanda `fiturAktifDiketahui`
 * (fixture dan objek uji lama) memakai semantik sebelumnya: larik berarti diketahui. Hanya `false` eksplisit yang menyatakan
 * tidak diketahui; reducer menulisnya untuk respons yang tidak membawa larik dan untuk state hasil rehidrasi (penanda tidak disimpan).
 */
export const fiturAktifDiketahui = (user) => Array.isArray(user?.fiturAktif) && user.fiturAktifDiketahui !== false;

/** Larik fitur untuk penyusun menu: larik bila diketahui, null bila tidak (menu lalu mengikuti perilaku server lama). */
export const fiturAktifUntukMenu = (user) => (fiturAktifDiketahui(user) ? user.fiturAktif : null);

/**
 * Sesi MENYATAKAN fitur `kunci` mati: data sekolah diketahui, larik fitur DIKETAHUI, dan kunci tidak ada di dalamnya.
 * Selain itu (larik hilang atau tidak diketahui, sekolah null, server lama) hasilnya false: gerbang rute tidak boleh
 * memblokir orang yang fiturnya sebenarnya menyala; server tetap memutuskan lewat 403 FITUR_TIDAK_AKTIF.
 */
export const fiturDinyatakanMati = (user, kunci) => (
  fiturAktifDiketahui(user) && sekolahDiketahuiDiSesi(user) && !adaFiturAktif(user.fiturAktif, kunci)
);

/**
 * Larik fitur TERAKHIR di sesi tidak memuat `kunci`, termasuk larik tersimpan yang belum dikonfirmasi konteks (sesudah muat
 * ulang halaman). Hanya untuk MENUNDA bacaan data; gerbang dan menu tetap memakai `fiturDinyatakanMati`.
 */
export const fiturTerakhirMati = (user, kunci) => (
  sekolahDiketahuiDiSesi(user) && Array.isArray(user?.fiturAktif) && !adaFiturAktif(user.fiturAktif, kunci)
);

/** Larik kunci fitur: hanya teks tak kosong, tanpa kembar. Bukan larik (null, undefined, objek) menjadi []. */
export const normalisasiFiturAktif = (nilai) => {
  if (!Array.isArray(nilai)) return [];
  const hasil = [];
  nilai.forEach((kunci) => {
    const teks = typeof kunci === 'string' ? kunci.trim() : '';
    if (teks !== '' && !hasil.includes(teks)) hasil.push(teks);
  });
  return hasil;
};

/** Dua larik fitur sama isi dan urutan. Dipakai agar penyegaran yang tidak berubah tidak mengganti state. */
export const fiturAktifSama = (a, b) => (
  Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((kunci, i) => kunci === b[i])
);

// Larik kosong bersama: pemilih selalu mengembalikan rujukan yang sama bila fitur belum diketahui.
const FITUR_KOSONG = Object.freeze([]);

// Pemilih state Redux. Hasilnya nilai primitif atau rujukan stabil, sehingga aman dipakai `useSelector`.
export const pilihLabelJabatanKepala = (state) => labelJabatanKepala(state?.user?.bentukPendidikan);
export const pilihLabelJabatanKepalaKecil = (state) => labelJabatanKepalaKecil(state?.user?.bentukPendidikan);
export const pilihNamaSekolah = (state) => normalisasiSekolahNama(state?.user?.sekolahNama);
export const pilihPresensiDinyatakanMati = (state) => fiturDinyatakanMati(state?.user, KUNCI_FITUR_PRESENSI_PEGAWAI);
export const pilihPresensiTerakhirMati = (state) => fiturTerakhirMati(state?.user, KUNCI_FITUR_PRESENSI_PEGAWAI);
export const pilihFiturAktif = (state) => (
  fiturAktifDiketahui(state?.user) ? state.user.fiturAktif : FITUR_KOSONG
);
export const pilihFiturAktifDiketahui = (state) => fiturAktifDiketahui(state?.user);
