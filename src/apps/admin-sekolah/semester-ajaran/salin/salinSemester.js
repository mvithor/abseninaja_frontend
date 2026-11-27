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

export const alamatPratinjauSalin = (targetId, sumberId) => (
  `${DASAR_SEMESTER}/${encodeURIComponent(targetId)}/salin/pratinjau?sumber=${encodeURIComponent(sumberId)}`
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

/** Kueri pratinjau: tidak diulang otomatis dan tidak dimuat ulang saat fokus jendela (tidak menimpa layar). */
export const OPSI_KUERI_PRATINJAU = Object.freeze({
  staleTime: 0,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

export const kunciKueriPratinjau = (targetId, sumberId) => ['salin-semester', 'pratinjau', String(targetId), String(sumberId)];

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

export const PESAN_BELUM_TERSEDIA = 'Alat salin semester belum tersedia di server. Fitur ini dapat dipakai sesudah server diperbarui.';
export const PESAN_HASIL_TIDAK_PASTI = (
  'Hasil penyalinan belum dapat dipastikan karena koneksi terputus atau server tidak menjawab tepat waktu. '
  + 'Server mungkin sudah menyimpan salinannya. Periksa lewat pratinjau ulang sebelum menyalin lagi: kelas yang sudah tersalin tampil berstatus "Sudah ada".'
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

const objek = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const bilangan = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const idTeks = (v) => (v == null ? '' : String(v).trim().toLowerCase());
const urutNaik = (a, b) => a - b;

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

/** Ringkasan angka pratinjau (semuanya PERKIRAAN) untuk kelas terpilih. */
export function ringkasPratinjau(pratinjau, pilihan) {
  const terpilih = new Set(pilihan?.kelasIds || []);
  const total = {
    kelas: 0, murid: 0, offering: 0, jadwalSumber: 0, offeringDibuat: 0, offeringDiadopsi: 0, pengampuDibuat: 0, jadwalDibuat: 0, jadwalDitolak: 0,
  };
  for (const k of daftarKelas(pratinjau)) {
    if (!terpilih.has(Number(k.id))) continue;
    const o = objek(k.offering) ? k.offering : {};
    total.kelas += 1;
    total.murid += bilangan(k.murid_aktif);
    total.offering += bilangan(o.A) + bilangan(o.B) + bilangan(o.C) + bilangan(o.D_berisi) + bilangan(o.D_kosong);
    total.jadwalSumber += bilangan(k.jadwal_sumber);
    total.offeringDibuat += bilangan(k.offering_akan_dibuat);
    total.offeringDiadopsi += bilangan(k.offering_akan_diadopsi);
    total.pengampuDibuat += bilangan(k.pengampu_akan_dibuat);
    total.jadwalDibuat += bilangan(k.jadwal_akan_dibuat);
    total.jadwalDitolak += bilangan(k.jadwal_akan_ditolak);
  }
  const nonKbm = objek(pratinjau?.non_kbm) ? pratinjau.non_kbm : {};
  return {
    perkiraan: pratinjau?.perkiraan !== false,
    ...total,
    nonKbm: {
      diSumber: bilangan(nonKbm.di_sumber),
      akanDibuat: bilangan(nonKbm.akan_dibuat),
      sudahAda: bilangan(nonKbm.sudah_ada),
      ditolak: bilangan(nonKbm.ditolak),
    },
  };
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

// ---------------------------------------------------------------- galat

const teks = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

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
  return { jenis: 'GALAT', kode, status, pesan: teks(data?.msg) ?? teks(data?.message) ?? PESAN_GALAT_BAWAAN };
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
  return { jenis: 'GALAT', kode, status, pesan: teks(data?.msg) ?? teks(data?.message) ?? PESAN_GALAT_BAWAAN };
}

// ---------------------------------------------------------------- daftar ditolak, ditandai, hasil

/** Kelompokkan `jadwal_ditolak[]` per kode (urut jumlah terbanyak), dengan nama kelas dari peta id -> nama. */
export function kelompokkanDitolak(baris, namaKelas = new Map()) {
  const grup = new Map();
  for (const d of Array.isArray(baris) ? baris : []) {
    if (!objek(d)) continue;
    const kode = teks(d.kode) ?? 'LAIN';
    if (!grup.has(kode)) grup.set(kode, { kode, teks: teksAlasanJadwal(kode), baris: [] });
    const kelas = d.kelas_id == null ? null : namaKelas.get(Number(d.kelas_id)) ?? null;
    grup.get(kode).baris.push({
      id: String(d.jadwal_sumber_id ?? `${kode}-${grup.get(kode).baris.length}`),
      mapel: teks(d.nama_mapel) ?? (d.offering_sumber_id == null ? 'Kegiatan non-KBM' : 'Mata pelajaran'),
      kelas,
    });
  }
  return [...grup.values()].sort((a, b) => b.baris.length - a.baris.length || a.kode.localeCompare(b.kode));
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
    ditolak: kelompokkanDitolak(daftarDitolak, nama),
    ditolakTerpotong: d.jadwal_ditolak_terpotong === true,
    ditolakTampil: daftarDitolak.length,
    totalDitolak,
    ditandai: kelompokkanDitandai(d.offering_ditandai),
    dokumen: teksDokumen(d.dokumen?.disinkronkan),
  };
}

// ---------------------------------------------------------------- daur langkah dialog

/**
 * Langkah: `sumber` -> `pratinjau` -> `menyalin` -> `hasil`; atau `tidakPasti` (putus jaringan/5xx saat menyalin).
 * `versiDitolak`: `dataUpdatedAt` pratinjau saat salin ditolak karena data berubah; tombol Salin baru aktif lagi sesudah
 * pratinjau yang lebih baru tiba (lihat `perluPratinjauUlang`).
 */
export const KEADAAN_AWAL_SALIN = Object.freeze({
  langkah: 'sumber',
  sumberId: '',
  konfirmasiLintas: false,
  pilihan: null,
  galat: null,
  versiDitolak: null,
  hasil: null,
});

/** Lanjut ke pratinjau: sumber dipilih, dan bila lintas tahun ajaran, kotak konfirmasi sudah dicentang. */
export function bolehLanjutKePratinjau(state, lintasTahun) {
  return state.langkah === 'sumber' && Boolean(state.sumberId) && (!lintasTahun || state.konfirmasiLintas === true);
}

export function reducerSalin(state, aksi) {
  switch (aksi?.type) {
    case 'PILIH_SUMBER':
      if (state.langkah !== 'sumber') return state;
      return { ...KEADAAN_AWAL_SALIN, sumberId: String(aksi.sumberId ?? '') };
    case 'SETUJU_LINTAS':
      if (state.langkah !== 'sumber' && state.langkah !== 'pratinjau') return state;
      return { ...state, konfirmasiLintas: aksi.nilai === true, galat: null };
    case 'KE_PRATINJAU':
      if (!bolehLanjutKePratinjau(state, aksi.lintasTahun === true)) return state;
      return { ...state, langkah: 'pratinjau', galat: null };
    case 'KEMBALI':
      if (state.langkah !== 'pratinjau') return state;
      return { ...state, langkah: 'sumber', galat: null, versiDitolak: null };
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
      if (info.jenis === 'PRATINJAU_ULANG') {
        return { ...state, langkah: 'pratinjau', galat: info, versiDitolak: aksi.versiPratinjau ?? 0 };
      }
      return { ...state, langkah: 'pratinjau', galat: info };
    }
    case 'PERIKSA_ULANG':
      // dari hasil belum pasti: kembali ke pratinjau dan wajib menunggu pratinjau yang lebih baru
      if (state.langkah !== 'tidakPasti') return state;
      return { ...state, langkah: 'pratinjau', versiDitolak: aksi.versiPratinjau ?? 0 };
    default:
      return state;
  }
}

/** Dialog tidak boleh ditutup selama menyalin. */
export const bolehTutupDialog = (state) => state.langkah !== 'menyalin';

/** Pratinjau yang tampil sudah lebih baru dari saat salin ditolak atau hasilnya belum pasti. */
export function perluPratinjauUlang(state, versiPratinjau) {
  return state.versiDitolak !== null && !(bilangan(versiPratinjau) > state.versiDitolak);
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
