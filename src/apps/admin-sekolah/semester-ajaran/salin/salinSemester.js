/**
 * Keputusan murni alat "Salin dari semester lain" (F0-E): pilihan sumber, pilihan kelas dari pratinjau, badan POST
 * tertutup, klasifikasi galat, ringkasan hasil, dan daur langkah dialog. Tanpa React/MUI/axios (diuji dengan `node --test`).
 *
 * Kontrak backend (diverifikasi pada kode backend d756b29):
 *  - GET  /api/v1/admin-sekolah/semester-ajaran/:targetId/salin/pratinjau?sumber=<uuid>  -> 200 `{ msg, data }`
 *  - POST /api/v1/admin-sekolah/semester-ajaran/:targetId/salin                          -> 201 (ada yang dibuat) / 200 (tanpa perubahan)
 *    Badan tertutup tanpa konversi tipe: `sumber_id`, `kelas_ids` (bilangan; tidak dikirim = bawaan server, `[]` ditolak),
 *    `sertakan_jadwal`, `offering_kosong_ids` (id offering SUMBER kelompok C milik kelas terpilih), `konfirmasi_lintas_tahun`.
 *  - Galat GalatSalin: `{ message, msg, kode }`; validasi 400: `{ msg, errors: [{ field, type }] }`; tak terduga 500 `{ msg }`.
 *  - Backend lama tanpa rute ini menjawab 404 `{ error: 'Endpoint not found' }` (tanpa `kode`).
 */

export const DASAR_SEMESTER = '/api/v1/admin-sekolah/semester-ajaran';

const objek = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const bilangan = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const idTeks = (v) => (v == null ? '' : String(v).trim().toLowerCase());
const urutNaik = (a, b) => a - b;

/** `sumber` dikirim huruf kecil: backend menolak UUID huruf besar pada `?sumber=` (400), sama dengan `bangunBadanSalin`. */
export const alamatPratinjauSalin = (targetId, sumberId) => (
  `${DASAR_SEMESTER}/${encodeURIComponent(targetId)}/salin/pratinjau?sumber=${encodeURIComponent(idTeks(sumberId))}`
);
export const alamatSalin = (targetId) => `${DASAR_SEMESTER}/${encodeURIComponent(targetId)}/salin`;

/**
 * Batas waktu klien untuk POST salin. Transaksi backend: `lock_timeout` 5 dtk dan `statement_timeout` 30 dtk PER PERNYATAAN
 * (puluhan pernyataan berurutan), lalu sinkron dokumen sampai 10 dtk sesudah commit. Batas axios bawaan 60 dtk dapat
 * terlampaui pada sekolah besar sementara server tetap menyimpan, jadi permintaan ini memakai batas lebih longgar.
 * Lewat batas tetap dianggap hasil belum pasti (bukan gagal).
 */
export const BATAS_WAKTU_SALIN_MS = 180000;

/** Mutasi salin: langsung dicoba walau luring (tidak dijeda lalu terkirim sendiri), tanpa percobaan ulang otomatis. */
export const OPSI_MUTASI_SALIN = Object.freeze({ networkMode: 'always', retry: 0 });

/**
 * Kueri pratinjau: tidak diulang otomatis dan tidak dimuat ulang saat fokus jendela (tidak menimpa layar). `networkMode: 'always'`:
 * saat luring permintaan langsung gagal sebagai galat jaringan (pesan + Coba Lagi), bukan terjeda diam-diam dengan putaran tanpa akhir.
 */
export const OPSI_KUERI_PRATINJAU = Object.freeze({
  networkMode: 'always',
  staleTime: 0,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

/**
 * Kunci kueri pratinjau. `sesi` naik setiap kali pratinjau WAJIB dimuat ulang (Lihat Pratinjau, salin ditolak, periksa hasil belum
 * pasti), sehingga data pratinjau lama di cache tidak pernah terbaca untuk sesi baru: yang tampil selalu jawaban permintaan sesi itu.
 */
export const kunciKueriPratinjau = (targetId, sumberId, sesi = 0) => [
  'salin-semester', 'pratinjau', idTeks(targetId), idTeks(sumberId), Number.isInteger(sesi) ? sesi : 0,
];

/** Kunci mutasi salin per target: dipakai untuk mendeteksi penyalinan yang masih berjalan saat dialog dibuka lagi. */
export const kunciMutasiSalin = (targetId) => ['salin-semester', 'salin', idTeks(targetId)];

export const KODE_SALIN = Object.freeze({
  SEMESTER_TIDAK_DITEMUKAN: 'SEMESTER_TIDAK_DITEMUKAN',
  SUMBER_SAMA_DENGAN_TARGET: 'SUMBER_SAMA_DENGAN_TARGET',
  TARGET_TERKUNCI: 'TARGET_TERKUNCI',
  KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN: 'KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN',
  KELAS_TIDAK_VALID: 'KELAS_TIDAK_VALID',
  TIDAK_ADA_KELAS_DIPILIH: 'TIDAK_ADA_KELAS_DIPILIH',
  OFFERING_KOSONG_TIDAK_VALID: 'OFFERING_KOSONG_TIDAK_VALID',
  SALIN_SEDANG_DIPROSES: 'SALIN_SEDANG_DIPROSES',
  SALIN_DATA_BERUBAH: 'SALIN_DATA_BERUBAH',
});

export const PESAN_GALAT_SALIN = Object.freeze({
  SEMESTER_TIDAK_DITEMUKAN: 'Semester sumber atau tujuan tidak ditemukan. Muat ulang daftar semester lalu coba lagi.',
  SUMBER_SAMA_DENGAN_TARGET: 'Semester sumber dan semester tujuan tidak boleh sama.',
  TARGET_TERKUNCI: 'Semester tujuan atau tahun ajarannya terkunci. Buka kuncinya lebih dulu lewat Ubah Semester; alat salin tidak membuka kunci.',
  KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN: 'Semester sumber berada di tahun ajaran lain. Centang konfirmasi lintas tahun ajaran lebih dulu.',
  KELAS_TIDAK_VALID: 'Ada kelas terpilih yang tidak lagi tersedia. Pratinjau dimuat ulang; periksa pilihan kelas lalu salin lagi.',
  TIDAK_ADA_KELAS_DIPILIH: 'Pilih setidaknya satu kelas untuk disalin.',
  OFFERING_KOSONG_TIDAK_VALID: 'Ada mata pelajaran tanpa jadwal yang tidak lagi tersedia. Pratinjau dimuat ulang; periksa pilihan lalu salin lagi.',
  SALIN_SEDANG_DIPROSES: 'Semester sekolah ini sedang diproses (penyalinan atau perubahan lain). Coba lagi sebentar.',
  SALIN_DATA_BERUBAH: 'Data berubah selama penyalinan, sehingga tidak ada yang disimpan. Pratinjau dimuat ulang; periksa lalu salin lagi.',
});

export const PESAN_BELUM_TERSEDIA = 'Alat salin semester belum tersedia di sistem sekolah ini. Fitur ini dapat dipakai sesudah sistem diperbarui.';
export const PESAN_HASIL_TIDAK_PASTI = (
  'Hasil penyalinan belum dapat dipastikan karena koneksi terputus atau sistem tidak menjawab tepat waktu. '
  + 'Salinannya mungkin sudah tersimpan. Periksa lewat pratinjau ulang sebelum menyalin lagi: kelas yang sudah tersalin tampil berstatus "Sudah ada".'
);
export const PESAN_SALIN_BERJALAN = (
  'Penyalinan ke semester ini yang dimulai sebelumnya masih berjalan. Tunggu sampai selesai; hasilnya tampil di sini.'
);
export const PESAN_SALIN_LAIN_TANPA_HASIL = (
  'Penyalinan sebelumnya sudah selesai, tetapi hasilnya tidak tersedia di layar ini. Periksa lewat pratinjau sebelum menyalin lagi.'
);
export const PESAN_PRATINJAU_JARINGAN = 'Pratinjau belum dapat dimuat karena koneksi bermasalah. Periksa koneksi lalu coba lagi.';
export const PESAN_GALAT_BAWAAN = 'Terjadi kesalahan pada alat salin semester. Coba lagi.';
export const PESAN_VALIDASI = 'Permintaan salin tidak valid. Muat ulang pratinjau lalu coba lagi.';

/** Teks ramah alasan baris jadwal ditolak (`jadwal_ditolak[].kode`). */
export const TEKS_ALASAN_JADWAL = Object.freeze({
  GURU_TIDAK_ADA: 'Jadwal tanpa guru',
  GURU_TIDAK_VALID: 'Guru pada jadwal bukan pengampu mata pelajaran ini',
  GURU_NONAKTIF: 'Guru sudah nonaktif',
  WAKTU_TIDAK_VALID: 'Jam pelajaran sudah tidak ada atau harinya berubah',
  KATEGORI_WAKTU_TIDAK_SESUAI: 'Jenis jam tidak sesuai (jam pelajaran dan kegiatan non-KBM tertukar)',
  BENTROK_NON_KBM: 'Bentrok dengan kegiatan non-KBM pada jam yang sama',
  BENTROK_KELAS: 'Bentrok dengan jadwal lain di kelas yang sama',
  BENTROK_GURU: 'Guru sudah mengajar di kelas lain pada jam yang sama',
  RUJUKAN_TIDAK_SAH: 'Mata pelajaran jadwal tidak ditemukan',
});
export const TEKS_ALASAN_LAIN = 'Alasan lain';

/** Batas baris `jadwal_ditolak[]` pada pratinjau DAN hasil salin (`BATAS_DAFTAR_DITOLAK`, respons.js d756b29). */
export const BATAS_BARIS_DITOLAK = 200;
export const CATATAN_BATAS_DITOLAK_PRATINJAU = (
  `Daftar rincian di hasil salin juga dibatasi ${BATAS_BARIS_DITOLAK} baris; jumlah per alasan di hasil salin dihitung lengkap.`
);

/** Teks ramah tanda offering (`offering_ditandai[].alasan`). */
export const TEKS_ALASAN_TANDA = Object.freeze({
  BELUM_DIJADWALKAN: 'Punya guru pengampu tetapi belum dijadwalkan',
  TANPA_PENGAMPU_AKTIF: 'Belum punya guru pengampu aktif',
});

/** Teks ramah status kelas (`kelas[].status`, `per_kelas[].status`). */
export const TEKS_STATUS_KELAS = Object.freeze({
  BARU: 'Baru',
  SEBAGIAN: 'Sebagian sudah ada',
  SUDAH_ADA: 'Sudah ada',
  HANYA_KOSONG: 'Hanya mata pelajaran tanpa jadwal',
  ADOPSI: 'Melengkapi mata pelajaran yang sudah ada',
});

export const teksAlasanJadwal = (kode) => TEKS_ALASAN_JADWAL[kode] ?? TEKS_ALASAN_LAIN;
export const teksAlasanTanda = (kode) => TEKS_ALASAN_TANDA[kode] ?? TEKS_ALASAN_LAIN;
export const teksStatusKelas = (kode) => (kode == null ? '-' : TEKS_STATUS_KELAS[kode] ?? '-');

export const PERINGATAN_TANPA_JADWAL = (
  'Bila disalin tanpa jadwal, mata pelajarannya dianggap sudah terisi: menyalin ulang dengan jadwal nanti TIDAK menambah jadwal. '
  + 'Jadwal harus ditambahkan manual.'
);
export const TEKS_KONFIRMASI_LINTAS = 'Kenaikan kelas dan penempatan murid tahun ajaran ini sudah selesai';

// ---------------------------------------------------------------- sumber dan target

const huruf = (t) => (typeof t === 'string' && t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

/** "Ganjil 2026/2027". */
export function labelSemester(baris) {
  const bagian = [huruf(baris?.semester), baris?.TahunAjaran?.tahun_ajaran].filter(Boolean);
  return bagian.length > 0 ? bagian.join(' ') : 'Semester';
}

const tahunAjaranId = (baris) => idTeks(baris?.tahun_ajaran_id || baris?.TahunAjaran?.id);

/** Target boleh disalini bila semester dan tahun ajarannya tidak terkunci (sama dengan penolakan TARGET_TERKUNCI). */
export function bolehSalinKe(baris) {
  return Boolean(baris?.id) && baris.is_locked !== true && baris?.TahunAjaran?.is_locked !== true;
}

/** Lintas tahun ajaran: kedua tahun ajaran diketahui dan berbeda (server tetap menghitung sendiri). */
export function lintasTahunAjaran(target, sumber) {
  const a = tahunAjaranId(target);
  const b = tahunAjaranId(sumber);
  return Boolean(a && b && a !== b);
}

/** Opsi sumber: semua semester sekolah selain target (sumber terkunci boleh), tahun ajaran yang sama lebih dulu. */
export function opsiSumberSalin(daftar, target) {
  const idTarget = idTeks(target?.id);
  return (Array.isArray(daftar) ? daftar : [])
    .filter((b) => b?.id && idTeks(b.id) !== idTarget)
    .map((b, urutan) => ({
      id: String(b.id),
      label: labelSemester(b),
      aktif: b.is_aktif === true,
      terkunci: b.is_locked === true || b?.TahunAjaran?.is_locked === true,
      lintasTahun: lintasTahunAjaran(target, b),
      urutan,
    }))
    .sort((a, b) => Number(a.lintasTahun) - Number(b.lintasTahun) || a.urutan - b.urutan)
    .map((o) => ({
      id: o.id, label: o.label, aktif: o.aktif, terkunci: o.terkunci, lintasTahun: o.lintasTahun,
    }));
}

// ---------------------------------------------------------------- pratinjau dan pilihan

/** Pratinjau milik sumber terpilih saat ini (jawaban untuk sumber lain tidak boleh tampil). */
export function pratinjauSesuai(pratinjau, sumberId) {
  return objek(pratinjau) && Boolean(sumberId) && idTeks(pratinjau.sumber_id) === idTeks(sumberId);
}

const daftarKelas = (pratinjau) => (Array.isArray(pratinjau?.kelas) ? pratinjau.kelas.filter((k) => objek(k) && k.id != null) : []);

/** Pilihan bawaan dari pratinjau: kelas `dipilih_bawaan`, salin jadwal hidup, offering kosong tidak dicentang. */
export function pilihanAwal(pratinjau) {
  return {
    kelasIds: daftarKelas(pratinjau).filter((k) => k.dipilih_bawaan === true).map((k) => Number(k.id)).sort(urutNaik),
    sertakanJadwal: true,
    kosongIds: [],
  };
}

/** Peta id offering kosong (sumber) -> id kelas, dari pratinjau. */
const petaKosong = (pratinjau) => {
  const peta = new Map();
  for (const k of daftarKelas(pratinjau)) {
    for (const o of Array.isArray(k.offering_kosong) ? k.offering_kosong : []) {
      if (o?.id != null) peta.set(String(o.id), Number(k.id));
    }
  }
  return peta;
};

/**
 * Pilihan efektif terhadap pratinjau terbaru: pilihan pengguna (bila ada) dipertahankan sejauh kelas dan offering
 * kosongnya masih ada; offering kosong hanya untuk kelas terpilih (selain itu server menolak OFFERING_KOSONG_TIDAK_VALID).
 */
export function pilihanEfektif(pilihanPengguna, pratinjau) {
  if (!objek(pilihanPengguna)) return pilihanAwal(pratinjau);
  const adaKelas = new Set(daftarKelas(pratinjau).map((k) => Number(k.id)));
  const kelasIds = [...new Set((pilihanPengguna.kelasIds || []).map(Number))].filter((id) => adaKelas.has(id)).sort(urutNaik);
  const terpilih = new Set(kelasIds);
  const kosong = petaKosong(pratinjau);
  const kosongIds = [...new Set((pilihanPengguna.kosongIds || []).map(String))]
    .filter((id) => kosong.has(id) && terpilih.has(kosong.get(id)));
  return { kelasIds, sertakanJadwal: pilihanPengguna.sertakanJadwal !== false, kosongIds };
}

export function ubahKelas(pilihan, kelasId, dipilih) {
  const id = Number(kelasId);
  const set = new Set(pilihan.kelasIds);
  if (dipilih) set.add(id); else set.delete(id);
  return { ...pilihan, kelasIds: [...set].sort(urutNaik) };
}

export function ubahSemuaKelas(pilihan, pratinjau, dipilih) {
  return { ...pilihan, kelasIds: dipilih ? daftarKelas(pratinjau).map((k) => Number(k.id)).sort(urutNaik) : [] };
}

export function ubahKosong(pilihan, offeringId, dipilih) {
  const set = new Set(pilihan.kosongIds);
  if (dipilih) set.add(String(offeringId)); else set.delete(String(offeringId));
  return { ...pilihan, kosongIds: [...set] };
}

export const ubahSertakanJadwal = (pilihan, nilai) => ({ ...pilihan, sertakanJadwal: nilai === true });

/**
 * Angka perkiraan SATU kelas sesuai pilihan yang akan dikirim. Pratinjau backend dihitung untuk semua kelas, `sertakan_jadwal`
 * true, dan TANPA offering kosong yang dicentang (layanan-pratinjau d756b29), jadi angkanya disesuaikan di sini hanya sejauh
 * aturan backend (rencana.js, aturan.js) memastikannya:
 *  - offering kosong (kelompok C) yang dicentang: tiap id menambah tepat 1 mapel dibuat, tanpa pengampu dan tanpa jadwal;
 *    status kelas SUDAH_ADA menjadi SEBAGIAN (`tentukanStatusKelas`), status lain tidak berubah;
 *  - salin jadwal dimatikan: jadwal dibuat dan ditolak 0 (tidak ada jadwal yang dicoba). Mapel dibuat dan pengampu tidak berubah.
 *    Mapel dilengkapi (adopsi) hanya tersisa bila mendapat pengampu baru, dan pratinjau tidak merinci per offering, sehingga
 *    angkanya batas atas (`diadopsiBatasAtas`) dan statusnya tidak pasti (`statusPasti: false`).
 */
export function ringkasKelasPratinjau(kelas, pilihan) {
  const k = objek(kelas) ? kelas : {};
  const sertakanJadwal = pilihan?.sertakanJadwal !== false;
  const dicentang = new Set((pilihan?.kosongIds || []).map(String));
  const kosongDipilih = (Array.isArray(k.offering_kosong) ? k.offering_kosong : [])
    .filter((o) => o?.id != null && dicentang.has(String(o.id))).length;
  const diadopsi = bilangan(k.offering_akan_diadopsi);
  const statusKode = k.status === 'SUDAH_ADA' && kosongDipilih > 0 ? 'SEBAGIAN' : k.status ?? null;
  return {
    offeringDibuat: bilangan(k.offering_akan_dibuat) + kosongDipilih,
    kosongDipilih,
    offeringDiadopsi: diadopsi,
    diadopsiBatasAtas: !sertakanJadwal && diadopsi > 0,
    pengampuDibuat: bilangan(k.pengampu_akan_dibuat),
    jadwalDisalin: sertakanJadwal,
    jadwalDibuat: sertakanJadwal ? bilangan(k.jadwal_akan_dibuat) : 0,
    jadwalDitolak: sertakanJadwal ? bilangan(k.jadwal_akan_ditolak) : 0,
    statusKode,
    statusPasti: !(!sertakanJadwal && diadopsi > 0),
  };
}

/** Ringkasan angka pratinjau (semuanya PERKIRAAN) untuk kelas terpilih, sesuai pilihan yang akan dikirim. */
export function ringkasPratinjau(pratinjau, pilihan) {
  const terpilih = new Set(pilihan?.kelasIds || []);
  const sertakanJadwal = pilihan?.sertakanJadwal !== false;
  const total = {
    kelas: 0,
    murid: 0,
    offering: 0,
    jadwalSumber: 0,
    offeringDibuat: 0,
    kosongDipilih: 0,
    offeringDiadopsi: 0,
    pengampuDibuat: 0,
    jadwalDibuat: 0,
    jadwalDitolak: 0,
  };
  for (const k of daftarKelas(pratinjau)) {
    if (!terpilih.has(Number(k.id))) continue;
    const o = objek(k.offering) ? k.offering : {};
    const r = ringkasKelasPratinjau(k, pilihan);
    total.kelas += 1;
    total.murid += bilangan(k.murid_aktif);
    total.offering += bilangan(o.A) + bilangan(o.B) + bilangan(o.C) + bilangan(o.D_berisi) + bilangan(o.D_kosong);
    total.jadwalSumber += bilangan(k.jadwal_sumber);
    total.offeringDibuat += r.offeringDibuat;
    total.kosongDipilih += r.kosongDipilih;
    total.offeringDiadopsi += r.offeringDiadopsi;
    total.pengampuDibuat += r.pengampuDibuat;
    total.jadwalDibuat += r.jadwalDibuat;
    total.jadwalDitolak += r.jadwalDitolak;
  }
  const nonKbm = objek(pratinjau?.non_kbm) ? pratinjau.non_kbm : {};
  return {
    perkiraan: pratinjau?.perkiraan !== false,
    jadwalDisalin: sertakanJadwal,
    diadopsiBatasAtas: !sertakanJadwal && total.offeringDiadopsi > 0,
    ...total,
    // non-KBM disalin sekali tanpa bergantung pada kelas, dan hanya bila jadwal disalin
    nonKbm: {
      diSumber: bilangan(nonKbm.di_sumber),
      akanDibuat: sertakanJadwal ? bilangan(nonKbm.akan_dibuat) : 0,
      sudahAda: sertakanJadwal ? bilangan(nonKbm.sudah_ada) : 0,
      ditolak: sertakanJadwal ? bilangan(nonKbm.ditolak) : 0,
    },
  };
}

/**
 * Daftar "perkiraan jadwal ditolak" untuk kelas terpilih. Total = ditolak per kelas terpilih + baris tanpa kelas (non-KBM dan
 * rujukan tidak sah, dihitung dari `ringkasan.jadwal.ditolak` dikurangi jumlah per kelas, karena pratinjau memakai semua kelas).
 * Hitungan per alasan memakai `ringkasan.ditolak_per_kode` bila semua kelas dipilih (angkanya lengkap walau daftar terpotong).
 * Salin jadwal dimatikan: tidak ada jadwal yang ditolak.
 */
export function ditolakPratinjau(pratinjau, pilihan) {
  const kosong = { kelompok: [], tampil: 0, total: 0, terpotong: false };
  if (!objek(pratinjau) || pilihan?.sertakanJadwal === false) return kosong;
  const kelasIds = (pilihan?.kelasIds || []).map(Number);
  const terpilih = new Set(kelasIds);
  const semuaKelas = daftarKelas(pratinjau);
  const barisSemua = Array.isArray(pratinjau.jadwal_ditolak) ? pratinjau.jadwal_ditolak.filter(objek) : [];
  const baris = ditolakUntukKelas(barisSemua, kelasIds);
  const ditolakSemuaKelas = semuaKelas.reduce((n, k) => n + bilangan(k.jadwal_akan_ditolak), 0);
  const ditolakTerpilih = semuaKelas.filter((k) => terpilih.has(Number(k.id))).reduce((n, k) => n + bilangan(k.jadwal_akan_ditolak), 0);
  const ringkasJadwal = objek(pratinjau.ringkasan?.jadwal) ? pratinjau.ringkasan.jadwal : null;
  const tanpaKelas = ringkasJadwal
    ? Math.max(0, bilangan(ringkasJadwal.ditolak) - ditolakSemuaKelas)
    : barisSemua.filter((d) => d.kelas_id == null).length;
  const total = Math.max(ditolakTerpilih + tanpaKelas, baris.length);
  const semuaDipilih = semuaKelas.length > 0 && semuaKelas.every((k) => terpilih.has(Number(k.id)));
  let kelompok = kelompokkanDitolak(baris, petaNamaKelas(semuaKelas));
  if (semuaDipilih) kelompok = gabungDitolakPerKode(kelompok, pratinjau.ringkasan?.ditolak_per_kode);
  return { kelompok, tampil: baris.length, total, terpotong: baris.length < total };
}

/**
 * Tampilan blok daftar ditolak. Judulnya tampil selama totalnya lebih dari 0, walau tidak ada baris yang bisa ditampilkan
 * (200 baris potongan dapat seluruhnya milik kelas yang tidak dipilih). `keterangan` kosong bila daftarnya utuh; bila
 * terpotong, disebut juga apakah hitungan per alasan sudah lengkap (jumlah hitungan kelompok mencapai total).
 */
export function tampilanDitolak({ kelompok = [], terpotong = false, tampil = 0, total = 0 } = {}) {
  const adaBlok = total > 0 || kelompok.length > 0;
  if (!terpotong || tampil >= total) return { adaBlok, keterangan: '' };
  const baris = tampil > 0
    ? `Hanya ${tampil} dari ${total} baris yang ditampilkan karena daftar rincian dibatasi ${BATAS_BARIS_DITOLAK} baris.`
    : `Rincian ${total} baris yang ditolak tidak ditampilkan karena daftar rincian dibatasi ${BATAS_BARIS_DITOLAK} baris.`;
  let perAlasan = 'Jumlah per alasan sudah lengkap.';
  if (kelompok.reduce((n, g) => n + bilangan(g?.jumlah), 0) < total) {
    perAlasan = kelompok.length > 0
      ? 'Jumlah per alasan belum lengkap: hanya menghitung baris yang ditampilkan.'
      : 'Jumlah per alasan belum tersedia untuk pilihan kelas ini.';
  }
  return { adaBlok, keterangan: `${baris} ${perAlasan}` };
}

/** Kotak konfirmasi lintas tahun ajaran wajib: menurut daftar semester atau menurut jawaban pratinjau. */
export const perluKonfirmasiLintas = (sumber, pratinjau) => sumber?.lintasTahun === true || pratinjau?.lintas_tahun === true;

/**
 * Status pratinjau yang boleh dipakai untuk menyalin, dari keadaan kueri sesi saat ini.
 * `siap` hanya bila permintaan terakhir sesi ini BERHASIL untuk sumber terpilih: tanpa galat, tidak terjeda (luring), tidak sedang
 * memuat. Karena kunci kueri berganti tiap sesi (`kunciKueriPratinjau`), pratinjau sebelum penolakan atau hasil belum pasti tidak
 * pernah ada di sesi baru. Terjeda (luring) diperlakukan sebagai galat jaringan dengan tombol Coba Lagi.
 */
export function statusPratinjau({ data, status, fetchStatus, error, sumberId } = {}) {
  const berhasil = status === 'success' && pratinjauSesuai(data, sumberId);
  const luring = fetchStatus === 'paused';
  let galat = null;
  if (luring) galat = { jenis: 'JARINGAN', kode: null, status: null, pesan: PESAN_PRATINJAU_JARINGAN };
  else if (status === 'error' && fetchStatus === 'idle') galat = klasifikasiGalatPratinjau(error);
  return {
    pratinjau: berhasil ? data : null,
    siap: berhasil && fetchStatus === 'idle',
    memuat: fetchStatus === 'fetching',
    galat,
  };
}

/**
 * Galat yang ditampilkan di atas isi dialog. Layar belum pasti punya peringatannya sendiri. Di langkah pratinjau, penolakan
 * salin yang pesannya sama dengan galat pratinjau yang SEDANG tampil tidak diulang (yang tersisa punya tombol Coba Lagi).
 */
export function galatDiAtasDialog(state, { galat = null, memuat = false } = {}) {
  if (!state?.galat || state.langkah === 'tidakPasti') return null;
  if (state.langkah === 'pratinjau' && !memuat && galat?.pesan === state.galat.pesan) return null;
  return state.galat;
}

// ---------------------------------------------------------------- kirim

/**
 * Pemeriksaan sebelum POST; mengembalikan pesan atau null. Daftar kelas kosong tidak pernah dikirim (server menolak `[]`).
 */
export function periksaSebelumSalin({ pilihan, lintasTahun = false, konfirmasiLintasTahun = false, pratinjauSiap = false } = {}) {
  if (!pratinjauSiap) return 'Tunggu pratinjau terbaru selesai dimuat.';
  if (!pilihan || !Array.isArray(pilihan.kelasIds) || pilihan.kelasIds.length === 0) return PESAN_GALAT_SALIN.TIDAK_ADA_KELAS_DIPILIH;
  if (lintasTahun && konfirmasiLintasTahun !== true) return PESAN_GALAT_SALIN.KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN;
  return null;
}

/**
 * Badan POST salin: TEPAT lima kunci, tipe JSON ketat (bilangan, boolean, larik string). `kelas_ids` selalu dikirim karena
 * pengguna memilih sendiri dari pratinjau; `offering_kosong_ids` hanya milik kelas terpilih.
 */
export function bangunBadanSalin({ sumberId, pilihan, pratinjau, konfirmasiLintasTahun = false }) {
  const efektif = pilihanEfektif(pilihan, pratinjau);
  return {
    sumber_id: idTeks(sumberId),
    kelas_ids: efektif.kelasIds.map(Number).filter((n) => Number.isInteger(n) && n > 0),
    sertakan_jadwal: efektif.sertakanJadwal === true,
    offering_kosong_ids: efektif.kosongIds.map((id) => idTeks(id)),
    konfirmasi_lintas_tahun: konfirmasiLintasTahun === true,
  };
}

/**
 * Satu keputusan untuk tombol Salin dan isi POST: `masalah` (tombol mati, pesan) atau `badan`. Konfirmasi lintas tahun hanya
 * dikirim true bila sumber memang lintas tahun DAN kotak konfirmasi dicentang pengguna pada dialog ini.
 */
export function siapkanKirimSalin({ state, pratinjau = null, siap = false, lintasTahun = false } = {}) {
  const pilihan = objek(pratinjau) ? pilihanEfektif(state?.pilihan, pratinjau) : null;
  const konfirmasi = state?.konfirmasiLintas === true;
  const masalah = periksaSebelumSalin({
    pilihan,
    lintasTahun,
    konfirmasiLintasTahun: konfirmasi,
    pratinjauSiap: siap === true && state?.langkah === 'pratinjau',
  });
  if (masalah) return { masalah, badan: null };
  return {
    masalah: null,
    badan: bangunBadanSalin({
      sumberId: state.sumberId, pilihan, pratinjau, konfirmasiLintasTahun: lintasTahun === true && konfirmasi,
    }),
  };
}

// ---------------------------------------------------------------- galat

const teks = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/** Pesan dari backend hanya bila bukan 5xx dan bukan pesan teknis (mis. "Internal Server Error"); selain itu pesan bawaan. */
const pesanBackend = (data, status) => {
  if (status !== null && status >= 500) return PESAN_GALAT_BAWAAN;
  const pesan = teks(data?.msg) ?? teks(data?.message);
  return pesan && !/server/i.test(pesan) ? pesan : PESAN_GALAT_BAWAAN;
};

const bacaGalat = (galat) => {
  const respons = galat?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;
  const data = objek(respons?.data) ? respons.data : null;
  return { respons, status, data, kode: teks(data?.kode) };
};

const JENIS_PER_KODE = Object.freeze({
  SEMESTER_TIDAK_DITEMUKAN: 'TIDAK_DITEMUKAN',
  SUMBER_SAMA_DENGAN_TARGET: 'PILIH_SUMBER',
  TARGET_TERKUNCI: 'TARGET_TERKUNCI',
  KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN: 'PERLU_KONFIRMASI_LINTAS',
  KELAS_TIDAK_VALID: 'PRATINJAU_ULANG',
  TIDAK_ADA_KELAS_DIPILIH: 'PILIHAN',
  OFFERING_KOSONG_TIDAK_VALID: 'PRATINJAU_ULANG',
  SALIN_SEDANG_DIPROSES: 'SEDANG_DIPROSES',
  SALIN_DATA_BERUBAH: 'PRATINJAU_ULANG',
});

/**
 * Galat POST salin:
 *  - tanpa respons (luring, batas waktu, putus) atau 5xx apa pun: `TIDAK_PASTI` (jangan nyatakan gagal, jangan kirim ulang);
 *  - 404 tanpa `kode`: `BELUM_TERSEDIA` (backend lama tanpa rute);
 *  - kode GalatSalin: jenis per kode dengan teks ramah (bukan kode mentah);
 *  - 400 validasi `{ msg, errors }`: `VALIDASI`;
 *  - lainnya: `GALAT` dengan `msg` lalu `message`.
 */
export function klasifikasiGalatSalin(galat) {
  const { respons, status, data, kode } = bacaGalat(galat);
  if (!respons || (status !== null && status >= 500)) {
    return { jenis: 'TIDAK_PASTI', kode, status, pesan: PESAN_HASIL_TIDAK_PASTI };
  }
  if (status === 404 && !kode) return { jenis: 'BELUM_TERSEDIA', kode, status, pesan: PESAN_BELUM_TERSEDIA };
  if (kode && Object.prototype.hasOwnProperty.call(JENIS_PER_KODE, kode)) {
    return { jenis: JENIS_PER_KODE[kode], kode, status, pesan: PESAN_GALAT_SALIN[kode] };
  }
  if (status === 400 && Array.isArray(data?.errors)) return { jenis: 'VALIDASI', kode, status, pesan: PESAN_VALIDASI };
  return { jenis: 'GALAT', kode, status, pesan: pesanBackend(data, status) };
}

/** Galat GET pratinjau (hanya membaca, jadi putus jaringan bukan "belum pasti", cukup coba lagi). */
export function klasifikasiGalatPratinjau(galat) {
  const { respons, status, data, kode } = bacaGalat(galat);
  if (!respons) return { jenis: 'JARINGAN', kode, status, pesan: PESAN_PRATINJAU_JARINGAN };
  if (status === 404 && !kode) return { jenis: 'BELUM_TERSEDIA', kode, status, pesan: PESAN_BELUM_TERSEDIA };
  if (kode && Object.prototype.hasOwnProperty.call(JENIS_PER_KODE, kode)) {
    return { jenis: JENIS_PER_KODE[kode], kode, status, pesan: PESAN_GALAT_SALIN[kode] };
  }
  if (status === 400 && Array.isArray(data?.errors)) return { jenis: 'VALIDASI', kode, status, pesan: PESAN_VALIDASI };
  return { jenis: 'GALAT', kode, status, pesan: pesanBackend(data, status) };
}

// ---------------------------------------------------------------- daftar ditolak, ditandai, hasil

/** Kelompokkan `jadwal_ditolak[]` per kode (urut jumlah terbanyak), dengan nama kelas dari peta id -> nama. */
export function kelompokkanDitolak(baris, namaKelas = new Map()) {
  const grup = new Map();
  for (const d of Array.isArray(baris) ? baris : []) {
    if (!objek(d)) continue;
    const kode = teks(d.kode) ?? 'LAIN';
    if (!grup.has(kode)) grup.set(kode, { kode, teks: teksAlasanJadwal(kode), jumlah: 0, baris: [] });
    const kelas = d.kelas_id == null ? null : namaKelas.get(Number(d.kelas_id)) ?? null;
    const g = grup.get(kode);
    g.baris.push({
      id: String(d.jadwal_sumber_id ?? `${kode}-${g.baris.length}`),
      mapel: teks(d.nama_mapel) ?? (d.offering_sumber_id == null ? 'Kegiatan non-KBM' : 'Mata pelajaran'),
      kelas,
    });
    g.jumlah = g.baris.length;
  }
  return urutKelompok([...grup.values()]);
}

const urutKelompok = (daftar) => daftar.sort((a, b) => b.jumlah - a.jumlah || a.kode.localeCompare(b.kode));

/**
 * Hitungan per alasan dari `ringkasan.ditolak_per_kode` (lengkap) menggantikan hitungan baris (daftar dipotong 200 baris);
 * alasan yang barisnya terpotong seluruhnya tetap tampil dengan jumlah aslinya.
 */
export function gabungDitolakPerKode(kelompok, perKode) {
  const daftar = (Array.isArray(kelompok) ? kelompok : []).map((g) => ({ ...g }));
  if (!objek(perKode)) return urutKelompok(daftar);
  const peta = new Map(daftar.map((g) => [g.kode, g]));
  for (const [kode, n] of Object.entries(perKode)) {
    const jumlah = bilangan(n);
    if (jumlah <= 0) continue;
    if (peta.has(kode)) peta.get(kode).jumlah = Math.max(jumlah, peta.get(kode).baris.length);
    else daftar.push({ kode, teks: teksAlasanJadwal(kode), jumlah, baris: [] });
  }
  return urutKelompok(daftar);
}

/** Baris ditolak yang relevan untuk kelas terpilih (baris tanpa kelas, mis. non-KBM, selalu ikut). */
export function ditolakUntukKelas(baris, kelasIds) {
  const terpilih = new Set((kelasIds || []).map(Number));
  return (Array.isArray(baris) ? baris : []).filter((d) => objek(d) && (d.kelas_id == null || terpilih.has(Number(d.kelas_id))));
}

/** Kelompokkan `offering_ditandai[]` per alasan (satu offering boleh punya dua alasan). */
export function kelompokkanDitandai(baris) {
  const hitung = new Map();
  for (const o of Array.isArray(baris) ? baris : []) {
    for (const a of Array.isArray(o?.alasan) ? o.alasan : []) hitung.set(a, (hitung.get(a) || 0) + 1);
  }
  return [...hitung.entries()].map(([kode, jumlah]) => ({ kode, teks: teksAlasanTanda(kode), jumlah }));
}

export const petaNamaKelas = (daftar, kunciId = 'id') => new Map(
  (Array.isArray(daftar) ? daftar : []).filter(objek).map((k) => [Number(k[kunciId]), teks(k.nama_kelas) ?? `Kelas ${k[kunciId]}`]),
);

/** Teks status dokumen perangkat ajar sesudah salin (`dokumen.disinkronkan`). */
export function teksDokumen(disinkronkan) {
  if (disinkronkan === true) return 'Dokumen perangkat ajar sudah disiapkan untuk semester ini.';
  if (disinkronkan === false) return 'Dokumen perangkat ajar akan dibuat saat guru membuka Perangkat Ajar.';
  return '';
}

/** Model tampilan hasil POST salin (201 atau 200). */
export function ringkasHasilSalin(data, status) {
  const d = objek(data) ? data : {};
  const r = objek(d.ringkasan) ? d.ringkasan : {};
  const o = objek(r.offering) ? r.offering : {};
  const p = objek(r.pengampu) ? r.pengampu : {};
  const j = objek(r.jadwal) ? r.jadwal : {};
  const perKelas = (Array.isArray(d.per_kelas) ? d.per_kelas : []).filter(objek);
  const nama = petaNamaKelas(perKelas, 'kelas_id');
  const daftarDitolak = Array.isArray(d.jadwal_ditolak) ? d.jadwal_ditolak : [];
  const totalDitolak = bilangan(j.ditolak);
  return {
    adaPerubahan: status === 201,
    offering: {
      dibuat: bilangan(o.dibuat), diadopsi: bilangan(o.diadopsi), sudahAda: bilangan(o.dilewati_sudah_ada), kosongDilewati: bilangan(o.dilewati_kosong),
    },
    pengampu: { dibuat: bilangan(p.dibuat), nonaktifDilewati: bilangan(p.dilewati_nonaktif) },
    jadwal: {
      dibuat: bilangan(j.dibuat), sudahAda: bilangan(j.dilewati_sudah_ada), diLuarPilihan: bilangan(j.dilewati_di_luar_pilihan), ditolak: totalDitolak,
    },
    sertakanJadwal: d.sertakan_jadwal !== false,
    perKelas: perKelas.map((k) => ({
      kelasId: Number(k.kelas_id),
      nama: nama.get(Number(k.kelas_id)),
      status: teksStatusKelas(k.status),
      offeringDibuat: bilangan(k.offering_dibuat),
      offeringDiadopsi: bilangan(k.offering_diadopsi),
      pengampuDibuat: bilangan(k.pengampu_dibuat),
      jadwalDibuat: bilangan(k.jadwal_dibuat),
      jadwalDitolak: bilangan(k.jadwal_ditolak),
    })),
    ditolak: gabungDitolakPerKode(kelompokkanDitolak(daftarDitolak, nama), r.ditolak_per_kode),
    ditolakTerpotong: d.jadwal_ditolak_terpotong === true || daftarDitolak.length < totalDitolak,
    ditolakTampil: daftarDitolak.length,
    totalDitolak: Math.max(totalDitolak, daftarDitolak.length),
    ditandai: kelompokkanDitandai(d.offering_ditandai),
    dokumen: teksDokumen(d.dokumen?.disinkronkan),
  };
}

// ---------------------------------------------------------------- daur langkah dialog

/**
 * Langkah: `sumber` -> `pratinjau` -> `menyalin` -> `hasil`; atau `tidakPasti` (putus jaringan/5xx saat menyalin); atau
 * `berjalanLain` (dialog dibuka saat penyalinan ke target ini yang dimulai sebelumnya masih berjalan).
 * `sesiPratinjau` naik setiap kali pratinjau wajib dimuat ulang: Lihat Pratinjau (juga sesudah Kembali), salin ditolak, dan
 * periksa hasil belum pasti. Kunci kueri memuat sesi ini, sehingga tombol Salin hanya memakai pratinjau sesudah kejadian itu.
 */
export const KEADAAN_AWAL_SALIN = Object.freeze({
  langkah: 'sumber',
  sumberId: '',
  konfirmasiLintas: false,
  pilihan: null,
  galat: null,
  sesiPratinjau: 0,
  hasil: null,
});

/** Keadaan awal dialog: bila penyalinan sebelumnya ke target ini masih berjalan, tunggu hasilnya lebih dulu. */
export const keadaanAwalSalin = (adaSalinBerjalan) => (
  adaSalinBerjalan === true ? { ...KEADAAN_AWAL_SALIN, langkah: 'berjalanLain' } : KEADAAN_AWAL_SALIN
);

/** Lanjut ke pratinjau: sumber dipilih, dan bila lintas tahun ajaran, kotak konfirmasi sudah dicentang. */
export function bolehLanjutKePratinjau(state, lintasTahun) {
  return state.langkah === 'sumber' && Boolean(state.sumberId) && (!lintasTahun || state.konfirmasiLintas === true);
}

const sesiBaru = (state) => (Number.isInteger(state.sesiPratinjau) ? state.sesiPratinjau : 0) + 1;

/** Sumber yang sah untuk pratinjau: id opsi yang cocok (bila daftar opsi diberikan), atau `''` bila tidak ada. */
const sumberUntukPratinjau = (sumberId, opsiSumber) => {
  if (!idTeks(sumberId)) return '';
  if (!Array.isArray(opsiSumber)) return sumberId;
  return opsiSumber.find((o) => idTeks(o?.id) === idTeks(sumberId))?.id ?? '';
};

export function reducerSalin(state, aksi) {
  switch (aksi?.type) {
    case 'PILIH_SUMBER':
      if (state.langkah !== 'sumber') return state;
      return { ...KEADAAN_AWAL_SALIN, sumberId: String(aksi.sumberId ?? ''), sesiPratinjau: state.sesiPratinjau ?? 0 };
    case 'SETUJU_LINTAS':
      if (state.langkah !== 'sumber' && state.langkah !== 'pratinjau') return state;
      return { ...state, konfirmasiLintas: aksi.nilai === true, galat: null };
    case 'KE_PRATINJAU':
      if (!bolehLanjutKePratinjau(state, aksi.lintasTahun === true)) return state;
      return { ...state, langkah: 'pratinjau', galat: null, sesiPratinjau: sesiBaru(state) };
    case 'KEMBALI':
      if (state.langkah !== 'pratinjau') return state;
      return { ...state, langkah: 'sumber', galat: null };
    case 'UBAH_PILIHAN':
      if (state.langkah !== 'pratinjau') return state;
      return { ...state, pilihan: aksi.pilihan, galat: null };
    case 'MULAI_SALIN':
      if (state.langkah !== 'pratinjau') return state;
      return { ...state, langkah: 'menyalin', galat: null };
    case 'SALIN_BERHASIL':
      if (state.langkah !== 'menyalin') return state;
      return { ...state, langkah: 'hasil', hasil: { data: aksi.data, status: aksi.status } };
    case 'SALIN_GAGAL': {
      if (state.langkah !== 'menyalin') return state;
      const info = aksi.info || {};
      if (info.jenis === 'TIDAK_PASTI') return { ...state, langkah: 'tidakPasti', galat: info };
      if (info.jenis === 'PERLU_KONFIRMASI_LINTAS' || info.jenis === 'PILIH_SUMBER') {
        return { ...state, langkah: 'sumber', konfirmasiLintas: false, galat: info };
      }
      // penolakan apa pun: pratinjau sebelum penolakan tidak boleh dipakai lagi
      return { ...state, langkah: 'pratinjau', galat: info, sesiPratinjau: sesiBaru(state) };
    }
    case 'PERIKSA_ULANG': {
      // dari hasil belum pasti: kembali ke pratinjau dan wajib menunggu pratinjau sesi baru
      if (state.langkah !== 'tidakPasti') return state;
      const sumberId = sumberUntukPratinjau(state.sumberId, aksi.opsiSumber);
      // pratinjau tanpa sumber tidak pernah memuat apa pun: pengguna memilih sumbernya lagi, peringatan tetap tampil
      if (!sumberId) return { ...state, langkah: 'sumber', sumberId: '', konfirmasiLintas: false, pilihan: null };
      return { ...state, langkah: 'pratinjau', sumberId, galat: null, sesiPratinjau: sesiBaru(state) };
    }
    case 'LAIN_SELESAI': {
      // penyalinan sebelumnya selesai: tampilkan hasilnya, atau kembali ke pemilihan sumber dengan pesan
      if (state.langkah !== 'berjalanLain') return state;
      const r = aksi.ringkasan;
      if (r?.jenis === 'BERHASIL') return { ...state, langkah: 'hasil', hasil: { data: r.data, status: r.status } };
      if (r?.jenis === 'GAGAL' && r.info?.jenis === 'TIDAK_PASTI') {
        return { ...state, langkah: 'tidakPasti', sumberId: r.sumberId ?? '', galat: r.info };
      }
      const galat = r?.jenis === 'GAGAL' && r.info
        ? r.info
        : { jenis: 'TANPA_HASIL', kode: null, status: null, pesan: PESAN_SALIN_LAIN_TANPA_HASIL };
      return { ...state, langkah: 'sumber', galat };
    }
    default:
      return state;
  }
}

/** Dialog tidak boleh ditutup selama menyalin. */
export const bolehTutupDialog = (state) => state.langkah !== 'menyalin';

/**
 * Ringkasan mutasi salin TERAKHIR untuk target (dari cache mutasi TanStack, `mutation.state`), dipakai saat dialog dibuka ulang
 * ketika penyalinan sebelumnya masih berjalan lalu selesai. `null` bila tidak ada yang selesai. Pada galat, `sumberId` diambil
 * dari badan yang dikirim, supaya hasil belum pasti dapat diperiksa lewat pratinjau dari sumber yang sama.
 */
export function ringkasMutasiTerakhir(daftarMutasi) {
  const selesai = (Array.isArray(daftarMutasi) ? daftarMutasi : [])
    .filter((m) => objek(m?.state) && (m.state.status === 'success' || m.state.status === 'error'))
    .sort((a, b) => bilangan(a.state.submittedAt) - bilangan(b.state.submittedAt) || bilangan(a.mutationId) - bilangan(b.mutationId));
  const m = selesai[selesai.length - 1];
  if (!m) return null;
  if (m.state.status === 'success') {
    const d = objek(m.state.data) ? m.state.data : {};
    return { jenis: 'BERHASIL', status: d.status, data: d.data ?? null };
  }
  return {
    jenis: 'GAGAL', info: klasifikasiGalatSalin(m.state.error), sumberId: idTeks(m.state.variables?.badan?.sumber_id),
  };
}

/**
 * Target dialog salin di halaman daftar: dari klik aksi (`idDialog`) atau dari `?salin=<id>` (arahan form tambah/ubah).
 * `peringatan` bila parameter URL menunjuk semester yang tidak ada atau terkunci (dialog tidak dibuka).
 */
export function targetDialogSalin({ idDialog = null, idUrl = null, daftar = [], memuat = false } = {}) {
  const id = idDialog || idUrl || '';
  if (!id) return { target: null, peringatan: '' };
  const target = (Array.isArray(daftar) ? daftar : []).find((b) => idTeks(b?.id) === idTeks(id)) ?? null;
  if (target && bolehSalinKe(target)) return { target, peringatan: '' };
  if (memuat) return { target: null, peringatan: '' };
  return {
    target: null,
    peringatan: target
      ? 'Semester tujuan atau tahun ajarannya terkunci, jadi alat salin tidak dapat dipakai. Buka kuncinya lewat Ubah Semester.'
      : 'Semester tujuan untuk disalin tidak ditemukan. Pilih semester dari daftar.',
  };
}

/**
 * Langkah untuk `?salin=<id>` di halaman daftar: `tunggu` (daftar masih dimuat), `buka` (target boleh disalini), `peringatan`
 * (terkunci atau tidak ada), atau `abaikan` (tanpa parameter). Pada `buka` dan `peringatan` parameter dibuang dari URL dengan
 * `replace`, sehingga Kembali dari halaman lain tidak membuka dialog lagi.
 */
export function keputusanUrlSalin({ idUrl = null, daftar = [], memuat = false } = {}) {
  if (!idUrl) return { aksi: 'abaikan', target: null, peringatan: '' };
  const { target, peringatan } = targetDialogSalin({ idUrl, daftar, memuat });
  if (target) return { aksi: 'buka', target, peringatan: '' };
  if (peringatan) return { aksi: 'peringatan', target: null, peringatan };
  return { aksi: 'tunggu', target: null, peringatan: '' };
}
