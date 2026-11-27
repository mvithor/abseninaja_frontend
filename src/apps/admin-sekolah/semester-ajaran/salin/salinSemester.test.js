import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_WAKTU_SALIN_MS,
  KEADAAN_AWAL_SALIN,
  OPSI_KUERI_PRATINJAU,
  OPSI_MUTASI_SALIN,
  PESAN_BELUM_TERSEDIA,
  PESAN_GALAT_SALIN,
  PESAN_HASIL_TIDAK_PASTI,
  TEKS_ALASAN_JADWAL,
  TEKS_ALASAN_LAIN,
  alamatPratinjauSalin,
  alamatSalin,
  bangunBadanSalin,
  bolehLanjutKePratinjau,
  bolehSalinKe,
  bolehTutupDialog,
  kelompokkanDitandai,
  kelompokkanDitolak,
  klasifikasiGalatPratinjau,
  klasifikasiGalatSalin,
  kunciKueriPratinjau,
  labelSemester,
  lintasTahunAjaran,
  opsiSumberSalin,
  periksaSebelumSalin,
  pilihanAwal,
  pilihanEfektif,
  pratinjauSesuai,
  reducerSalin,
  ringkasHasilSalin,
  ringkasPratinjau,
  teksDokumen,
  teksStatusKelas,
  ubahKelas,
  ubahKosong,
  ubahSemuaKelas,
  ubahSertakanJadwal,
} from './salinSemester.js';

const TA1 = '11111111-1111-4111-8111-111111111111';
const TA2 = '22222222-2222-4222-8222-222222222222';
const S_GANJIL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S_GENAP = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const S_LAMA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OK1 = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
const OK2 = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2';

const baris = (id, semester, ta, tahun, lain = {}) => ({
  id, semester, tahun_ajaran_id: ta, is_aktif: false, is_locked: false,
  TahunAjaran: { id: ta, tahun_ajaran: tahun, is_aktif: false, is_locked: false }, ...lain,
});
const GENAP = baris(S_GENAP, 'genap', TA1, '2026/2027');
const GANJIL = baris(S_GANJIL, 'ganjil', TA1, '2026/2027', { is_aktif: true });
const LAMA = baris(S_LAMA, 'genap', TA2, '2025/2026', { is_locked: true });

const PRATINJAU = {
  perkiraan: true,
  sumber_id: S_GANJIL,
  lintas_tahun: false,
  sertakan_jadwal: true,
  kelas: [
    {
      id: 7, nama_kelas: 'X IPA 1', tingkat_id: 1, murid_aktif: 30, tanda: [], dipilih_bawaan: true,
      offering: { A: 3, B: 1, C: 1, D_berisi: 0, D_kosong: 0 }, jadwal_sumber: 12,
      offering_kosong: [{ id: OK1, mata_pelajaran_id: 9, nama_mapel: 'Seni' }],
      offering_akan_dibuat: 5, offering_akan_diadopsi: 0, pengampu_akan_dibuat: 4, jadwal_akan_dibuat: 11, jadwal_akan_ditolak: 1, status: 'BARU',
    },
    {
      id: 3, nama_kelas: 'X IPA 2', tingkat_id: 1, murid_aktif: 0, tanda: ['TANPA_MURID'], dipilih_bawaan: false,
      offering: { A: 1, B: 0, C: 1, D_berisi: 0, D_kosong: 0 }, jadwal_sumber: 2,
      offering_kosong: [{ id: OK2, mata_pelajaran_id: 9, nama_mapel: 'Seni' }],
      offering_akan_dibuat: 1, offering_akan_diadopsi: 0, pengampu_akan_dibuat: 1, jadwal_akan_dibuat: 2, jadwal_akan_ditolak: 0, status: 'BARU',
    },
  ],
  non_kbm: { di_sumber: 4, akan_dibuat: 3, sudah_ada: 0, ditolak: 1 },
  ringkasan: {},
  jadwal_ditolak: [],
  jadwal_ditolak_terpotong: false,
  offering_ditandai: [],
};

const galatHttp = (status, data) => Object.assign(new Error('x'), { response: { status, data } });

describe('alamat dan opsi permintaan', () => {
  it('rute sesuai backend d756b29 dan id disandikan', () => {
    assert.equal(alamatPratinjauSalin(S_GENAP, S_GANJIL), `/api/v1/admin-sekolah/semester-ajaran/${S_GENAP}/salin/pratinjau?sumber=${S_GANJIL}`);
    assert.equal(alamatSalin('a/b'), '/api/v1/admin-sekolah/semester-ajaran/a%2Fb/salin');
    assert.deepEqual(kunciKueriPratinjau(S_GENAP, S_GANJIL, 3), ['salin-semester', 'pratinjau', S_GENAP, S_GANJIL, 3]);
    assert.notDeepEqual(kunciKueriPratinjau(S_GENAP, S_GANJIL, 1), kunciKueriPratinjau(S_GENAP, S_GANJIL, 2), 'sesi baru = kunci baru');
    assert.equal(
      alamatPratinjauSalin(S_GENAP, S_GANJIL.toUpperCase()),
      `/api/v1/admin-sekolah/semester-ajaran/${S_GENAP}/salin/pratinjau?sumber=${S_GANJIL}`,
      'sumber huruf kecil (backend menolak UUID huruf besar)',
    );
  });
  it('batas waktu salin lebih longgar dari axios 60 dtk; mutasi tanpa retry dan tidak dijeda luring', () => {
    assert.ok(BATAS_WAKTU_SALIN_MS > 60000);
    assert.deepEqual({ ...OPSI_MUTASI_SALIN }, { networkMode: 'always', retry: 0 });
    assert.equal(OPSI_KUERI_PRATINJAU.refetchOnWindowFocus, false);
    assert.equal(OPSI_KUERI_PRATINJAU.retry, false);
    assert.equal(OPSI_KUERI_PRATINJAU.networkMode, 'always', 'luring langsung galat, bukan terjeda tanpa akhir');
  });
});

describe('sumber dan target', () => {
  it('label semester', () => {
    assert.equal(labelSemester(GANJIL), 'Ganjil 2026/2027');
    assert.equal(labelSemester({}), 'Semester');
  });
  it('aksi salin hanya untuk target yang semester dan tahun ajarannya tidak terkunci', () => {
    assert.equal(bolehSalinKe(GENAP), true);
    assert.equal(bolehSalinKe(LAMA), false);
    assert.equal(bolehSalinKe({ ...GENAP, TahunAjaran: { ...GENAP.TahunAjaran, is_locked: true } }), false);
    assert.equal(bolehSalinKe(null), false);
  });
  it('opsi sumber: tanpa target, sumber terkunci boleh, tahun ajaran sama lebih dulu, tanda lintas tahun', () => {
    const opsi = opsiSumberSalin([LAMA, GENAP, GANJIL], GENAP);
    assert.deepEqual(opsi.map((o) => o.id), [S_GANJIL, S_LAMA]);
    assert.equal(opsi[0].lintasTahun, false);
    assert.equal(opsi[0].aktif, true);
    assert.equal(opsi[1].lintasTahun, true);
    assert.equal(opsi[1].terkunci, true);
    assert.equal(lintasTahunAjaran(GENAP, { id: 'x' }), false, 'tahun ajaran tidak diketahui: server yang menentukan');
  });
});

describe('pratinjau: jawaban lama tidak menimpa pilihan sumber terkini', () => {
  it('pratinjauSesuai membandingkan sumber_id dengan sumber terpilih', () => {
    assert.equal(pratinjauSesuai(PRATINJAU, S_GANJIL), true);
    assert.equal(pratinjauSesuai(PRATINJAU, S_GANJIL.toUpperCase()), true);
    assert.equal(pratinjauSesuai(PRATINJAU, S_LAMA), false);
    assert.equal(pratinjauSesuai(undefined, S_GANJIL), false);
    assert.equal(pratinjauSesuai(PRATINJAU, ''), false);
  });

  it('urutan balapan: pilih A, ganti ke B, jawaban A tiba belakangan -> tidak tampil', () => {
    let s = reducerSalin(KEADAAN_AWAL_SALIN, { type: 'PILIH_SUMBER', sumberId: S_GANJIL });
    s = reducerSalin(s, { type: 'PILIH_SUMBER', sumberId: S_LAMA });
    const jawabanA = PRATINJAU; // sumber_id = S_GANJIL
    assert.equal(pratinjauSesuai(jawabanA, s.sumberId), false);
  });
});

describe('pilihan kelas dan offering kosong', () => {
  it('bawaan: dipilih_bawaan, salin jadwal hidup, offering kosong tidak dicentang', () => {
    assert.deepEqual(pilihanAwal(PRATINJAU), { kelasIds: [7], sertakanJadwal: true, kosongIds: [] });
  });

  it('pilihan pengguna dipertahankan pada pratinjau baru sejauh kelasnya masih ada', () => {
    let p = pilihanEfektif(null, PRATINJAU);
    p = ubahKelas(p, 3, true);
    p = ubahKosong(p, OK2, true);
    p = ubahSertakanJadwal(p, false);
    const baru = { ...PRATINJAU, kelas: [PRATINJAU.kelas[1]] };
    assert.deepEqual(pilihanEfektif(p, baru), { kelasIds: [3], sertakanJadwal: false, kosongIds: [OK2] });
  });

  it('offering kosong milik kelas yang tidak dipilih dibuang (mencegah OFFERING_KOSONG_TIDAK_VALID)', () => {
    let p = pilihanEfektif(null, PRATINJAU);
    p = ubahKosong(p, OK2, true); // milik kelas 3, belum dipilih
    p = ubahKosong(p, OK1, true);
    assert.deepEqual(pilihanEfektif(p, PRATINJAU).kosongIds, [OK1]);
    p = ubahKosong(p, OK1, false);
    assert.deepEqual(pilihanEfektif(p, PRATINJAU).kosongIds, []);
  });

  it('pilih semua dan kosongkan semua', () => {
    const p = pilihanEfektif(null, PRATINJAU);
    assert.deepEqual(ubahSemuaKelas(p, PRATINJAU, true).kelasIds, [3, 7]);
    assert.deepEqual(ubahSemuaKelas(p, PRATINJAU, false).kelasIds, []);
  });

  it('ringkasan pratinjau menjumlahkan kelas terpilih dan menandai perkiraan', () => {
    const r = ringkasPratinjau(PRATINJAU, { kelasIds: [7, 3] });
    assert.equal(r.perkiraan, true);
    assert.equal(r.kelas, 2);
    assert.equal(r.murid, 30);
    assert.equal(r.offering, 7);
    assert.equal(r.jadwalDibuat, 13);
    assert.equal(r.jadwalDitolak, 1);
    assert.deepEqual(r.nonKbm, { diSumber: 4, akanDibuat: 3, sudahAda: 0, ditolak: 1 });
    assert.equal(ringkasPratinjau(PRATINJAU, { kelasIds: [] }).kelas, 0);
  });
});

describe('badan POST salin tertutup tanpa konversi tipe', () => {
  it('tepat lima kunci dengan tipe JSON ketat', () => {
    const pilihan = ubahKosong(ubahKelas(pilihanAwal(PRATINJAU), 3, true), OK1, true);
    const badan = bangunBadanSalin({
      sumberId: S_GANJIL.toUpperCase(), pilihan, pratinjau: PRATINJAU, konfirmasiLintasTahun: true,
    });
    assert.deepEqual(Object.keys(badan).sort(), [
      'kelas_ids', 'konfirmasi_lintas_tahun', 'offering_kosong_ids', 'sertakan_jadwal', 'sumber_id',
    ]);
    assert.deepEqual(badan, {
      sumber_id: S_GANJIL,
      kelas_ids: [3, 7],
      sertakan_jadwal: true,
      offering_kosong_ids: [OK1],
      konfirmasi_lintas_tahun: true,
    });
    assert.ok(badan.kelas_ids.every((n) => typeof n === 'number'));
  });

  it('konfirmasi lintas tahun hanya true bila benar-benar true', () => {
    const badan = bangunBadanSalin({ sumberId: S_GANJIL, pilihan: null, pratinjau: PRATINJAU, konfirmasiLintasTahun: 'true' });
    assert.equal(badan.konfirmasi_lintas_tahun, false);
    assert.equal(badan.sertakan_jadwal, true);
  });

  it('kelas kosong, lintas tahun tanpa centang, atau pratinjau belum siap tidak dikirim', () => {
    const pilihan = { kelasIds: [7], sertakanJadwal: true, kosongIds: [] };
    assert.equal(periksaSebelumSalin({ pilihan, pratinjauSiap: true }), null);
    assert.equal(periksaSebelumSalin({ pilihan: { ...pilihan, kelasIds: [] }, pratinjauSiap: true }), PESAN_GALAT_SALIN.TIDAK_ADA_KELAS_DIPILIH);
    assert.equal(
      periksaSebelumSalin({ pilihan, lintasTahun: true, konfirmasiLintasTahun: false, pratinjauSiap: true }),
      PESAN_GALAT_SALIN.KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN,
    );
    assert.equal(periksaSebelumSalin({ pilihan, lintasTahun: true, konfirmasiLintasTahun: true, pratinjauSiap: true }), null);
    assert.match(periksaSebelumSalin({ pilihan, pratinjauSiap: false }), /pratinjau/i);
  });
});

describe('klasifikasi galat salin', () => {
  it('putus jaringan, batas waktu, dan semua 5xx: hasil belum pasti', () => {
    assert.equal(klasifikasiGalatSalin(new Error('Network Error')).jenis, 'TIDAK_PASTI');
    assert.equal(klasifikasiGalatSalin(Object.assign(new Error('timeout'), { code: 'ECONNABORTED' })).jenis, 'TIDAK_PASTI');
    assert.equal(klasifikasiGalatSalin(galatHttp(500, { msg: 'Internal Server Error' })).jenis, 'TIDAK_PASTI');
    assert.equal(klasifikasiGalatSalin(galatHttp(504, '<html>')).pesan, PESAN_HASIL_TIDAK_PASTI);
  });

  it('backend lama 404 tanpa kode: belum tersedia; 404 berkode: semester tidak ditemukan', () => {
    assert.equal(klasifikasiGalatSalin(galatHttp(404, { error: 'Endpoint not found' })).jenis, 'BELUM_TERSEDIA');
    assert.equal(klasifikasiGalatSalin(galatHttp(404, '<pre>Cannot POST</pre>')).pesan, PESAN_BELUM_TERSEDIA);
    const r = klasifikasiGalatSalin(galatHttp(404, { msg: 'Semester tidak ditemukan.', kode: 'SEMESTER_TIDAK_DITEMUKAN' }));
    assert.equal(r.jenis, 'TIDAK_DITEMUKAN');
  });

  it('setiap kode GalatSalin dipetakan ke teks ramah (bukan kode mentah)', () => {
    const harapan = {
      SEMESTER_TIDAK_DITEMUKAN: [404, 'TIDAK_DITEMUKAN'],
      SUMBER_SAMA_DENGAN_TARGET: [400, 'PILIH_SUMBER'],
      TARGET_TERKUNCI: [409, 'TARGET_TERKUNCI'],
      KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN: [409, 'PERLU_KONFIRMASI_LINTAS'],
      KELAS_TIDAK_VALID: [400, 'PRATINJAU_ULANG'],
      TIDAK_ADA_KELAS_DIPILIH: [400, 'PILIHAN'],
      OFFERING_KOSONG_TIDAK_VALID: [400, 'PRATINJAU_ULANG'],
      SALIN_SEDANG_DIPROSES: [409, 'SEDANG_DIPROSES'],
      SALIN_DATA_BERUBAH: [409, 'PRATINJAU_ULANG'],
    };
    for (const [kode, [status, jenis]] of Object.entries(harapan)) {
      const r = klasifikasiGalatSalin(galatHttp(status, { message: 'teks server', msg: 'teks server', kode }));
      assert.equal(r.jenis, jenis, kode);
      assert.equal(r.pesan, PESAN_GALAT_SALIN[kode], kode);
      assert.ok(!r.pesan.includes(kode), kode);
    }
  });

  it('validasi 400 { msg, errors[{field,type}] } tidak menampilkan field mentah', () => {
    const r = klasifikasiGalatSalin(galatHttp(400, { msg: 'Permintaan tidak valid.', errors: [{ field: 'kelas_ids.0', type: 'number.base' }] }));
    assert.equal(r.jenis, 'VALIDASI');
    assert.ok(!r.pesan.includes('kelas_ids'));
  });

  it('galat lain: msg lalu message lalu bawaan', () => {
    assert.equal(klasifikasiGalatSalin(galatHttp(403, { msg: 'Akses ditolak.', kode: 'SEKOLAH_WAJIB' })).pesan, 'Akses ditolak.');
    assert.equal(klasifikasiGalatSalin(galatHttp(401, { message: 'Silakan login' })).pesan, 'Silakan login');
    assert.equal(klasifikasiGalatSalin(galatHttp(409, {})).jenis, 'GALAT');
  });

  it('galat pratinjau: putus jaringan cukup coba lagi; 5xx bukan belum pasti; 404 lama = belum tersedia', () => {
    assert.equal(klasifikasiGalatPratinjau(new Error('Network Error')).jenis, 'JARINGAN');
    assert.equal(klasifikasiGalatPratinjau(galatHttp(500, { msg: 'Internal Server Error' })).jenis, 'GALAT');
    assert.equal(klasifikasiGalatPratinjau(galatHttp(404, { error: 'Endpoint not found' })).jenis, 'BELUM_TERSEDIA');
    assert.equal(klasifikasiGalatPratinjau(galatHttp(409, { kode: 'TARGET_TERKUNCI' })).jenis, 'TARGET_TERKUNCI');
    assert.equal(klasifikasiGalatPratinjau(galatHttp(409, { kode: 'SALIN_SEDANG_DIPROSES' })).jenis, 'SEDANG_DIPROSES');
  });
});

describe('hasil salin', () => {
  const HASIL = {
    perkiraan: false,
    sumber_id: S_GANJIL,
    target_id: S_GENAP,
    lintas_tahun: false,
    sertakan_jadwal: true,
    kelas_ids: [3, 7],
    ringkasan: {
      offering: { dibuat: 6, diadopsi: 1, dilewati_sudah_ada: 2, dilewati_kosong: 1 },
      pengampu: { dibuat: 5, dilewati_nonaktif: 1 },
      jadwal: { dibuat: 13, dilewati_sudah_ada: 0, dilewati_di_luar_pilihan: 4, ditolak: 205 },
      ditolak_per_kode: { BENTROK_GURU: 204, X_BARU: 1 },
    },
    per_kelas: [
      { kelas_id: 7, nama_kelas: 'X IPA 1', offering_dibuat: 5, offering_diadopsi: 1, pengampu_dibuat: 4, jadwal_dibuat: 11, jadwal_ditolak: 1, status: 'ADOPSI' },
      { kelas_id: 3, nama_kelas: null, offering_dibuat: 1, offering_diadopsi: 0, pengampu_dibuat: 1, jadwal_dibuat: 2, jadwal_ditolak: 0, status: 'BARU' },
    ],
    jadwal_ditolak: [
      { jadwal_sumber_id: 'j1', kelas_id: 7, offering_sumber_id: 'o1', nama_mapel: 'Matematika', hari_id: 1, waktu_id: 2, kode: 'BENTROK_GURU', sumber_bentrok: 'salinan' },
      { jadwal_sumber_id: 'j2', kelas_id: 7, offering_sumber_id: null, nama_mapel: null, hari_id: 1, waktu_id: 3, kode: 'X_BARU', sumber_bentrok: null },
      { jadwal_sumber_id: 'j3', kelas_id: 3, offering_sumber_id: 'o2', nama_mapel: 'Biologi', hari_id: 2, waktu_id: 3, kode: 'BENTROK_GURU', sumber_bentrok: 'target' },
    ],
    jadwal_ditolak_terpotong: true,
    offering_ditandai: [
      { offering_id: 'n1', asal_offering_id: 'o5', kelompok: 'B', alasan: ['BELUM_DIJADWALKAN', 'TANPA_PENGAMPU_AKTIF'] },
      { offering_id: 'n2', asal_offering_id: 'o6', kelompok: 'C', alasan: ['TANPA_PENGAMPU_AKTIF'] },
    ],
    dokumen: { disinkronkan: false },
  };

  it('ringkasan lengkap termasuk ditolak, terpotong, ditandai, dan dokumen', () => {
    const r = ringkasHasilSalin(HASIL, 201);
    assert.equal(r.adaPerubahan, true);
    assert.deepEqual(r.offering, { dibuat: 6, diadopsi: 1, sudahAda: 2, kosongDilewati: 1 });
    assert.deepEqual(r.pengampu, { dibuat: 5, nonaktifDilewati: 1 });
    assert.deepEqual(r.jadwal, { dibuat: 13, sudahAda: 0, diLuarPilihan: 4, ditolak: 205 });
    assert.equal(r.perKelas[0].status, 'Melengkapi mata pelajaran yang sudah ada');
    assert.equal(r.perKelas[1].nama, 'Kelas 3');
    assert.equal(r.ditolakTerpotong, true);
    assert.equal(r.ditolakTampil, 3);
    assert.equal(r.totalDitolak, 205);
    assert.equal(r.ditolak[0].kode, 'BENTROK_GURU');
    assert.equal(r.ditolak[0].teks, TEKS_ALASAN_JADWAL.BENTROK_GURU);
    assert.deepEqual(r.ditolak[0].baris.map((b) => [b.mapel, b.kelas]), [['Matematika', 'X IPA 1'], ['Biologi', 'Kelas 3']]);
    assert.equal(r.ditolak[1].teks, TEKS_ALASAN_LAIN, 'kode baru dari server tidak tampil mentah');
    assert.equal(r.ditolak[1].baris[0].mapel, 'Kegiatan non-KBM');
    assert.deepEqual(r.ditandai.map((d) => [d.kode, d.jumlah]), [['BELUM_DIJADWALKAN', 1], ['TANPA_PENGAMPU_AKTIF', 2]]);
    assert.equal(r.dokumen, 'Dokumen perangkat ajar akan dibuat saat guru membuka Perangkat Ajar.');
  });

  it('200 tanpa perubahan dan data rusak tidak melempar', () => {
    const r = ringkasHasilSalin({ ringkasan: null, per_kelas: 'x', dokumen: { disinkronkan: null } }, 200);
    assert.equal(r.adaPerubahan, false);
    assert.deepEqual(r.perKelas, []);
    assert.equal(r.dokumen, '');
    assert.equal(ringkasHasilSalin(undefined, 200).totalDitolak, 0);
  });

  it('teks status, dokumen, dan pengelompokan aman untuk masukan kosong', () => {
    assert.equal(teksStatusKelas(null), '-');
    assert.equal(teksStatusKelas('ANEH'), '-');
    assert.equal(teksDokumen(true), 'Dokumen perangkat ajar sudah disiapkan untuk semester ini.');
    assert.deepEqual(kelompokkanDitolak(undefined), []);
    assert.deepEqual(kelompokkanDitandai([{ alasan: 'x' }]), []);
  });
});

describe('daur langkah dialog', () => {
  const ke = (s, ...aksi) => aksi.reduce(reducerSalin, s);

  it('lintas tahun ajaran: tidak bisa lanjut ke pratinjau sebelum kotak konfirmasi dicentang', () => {
    let s = ke(KEADAAN_AWAL_SALIN, { type: 'PILIH_SUMBER', sumberId: S_LAMA });
    assert.equal(bolehLanjutKePratinjau(s, true), false);
    assert.equal(ke(s, { type: 'KE_PRATINJAU', lintasTahun: true }).langkah, 'sumber');
    s = ke(s, { type: 'SETUJU_LINTAS', nilai: true }, { type: 'KE_PRATINJAU', lintasTahun: true });
    assert.equal(s.langkah, 'pratinjau');
    assert.equal(s.konfirmasiLintas, true);
  });

  it('ganti sumber mengosongkan konfirmasi dan pilihan', () => {
    const s = ke(
      KEADAAN_AWAL_SALIN,
      { type: 'PILIH_SUMBER', sumberId: S_LAMA },
      { type: 'SETUJU_LINTAS', nilai: true },
      { type: 'PILIH_SUMBER', sumberId: S_GANJIL },
    );
    assert.equal(s.konfirmasiLintas, false);
    assert.equal(s.pilihan, null);
  });

  it('selama menyalin dialog tidak bisa ditutup, tidak bisa kembali, dan tidak bisa mulai salin kedua', () => {
    const s = ke(
      KEADAAN_AWAL_SALIN,
      { type: 'PILIH_SUMBER', sumberId: S_GANJIL },
      { type: 'KE_PRATINJAU' },
      { type: 'MULAI_SALIN' },
    );
    assert.equal(s.langkah, 'menyalin');
    assert.equal(bolehTutupDialog(s), false);
    assert.equal(reducerSalin(s, { type: 'KEMBALI' }), s);
    assert.equal(reducerSalin(s, { type: 'MULAI_SALIN' }), s);
    assert.equal(reducerSalin(s, { type: 'UBAH_PILIHAN', pilihan: {} }), s);
    assert.equal(reducerSalin(s, { type: 'PILIH_SUMBER', sumberId: S_LAMA }), s);
  });

  it('sukses: langkah hasil; jawaban galat yang terlambat tidak menimpa hasil', () => {
    const s = ke(
      KEADAAN_AWAL_SALIN,
      { type: 'PILIH_SUMBER', sumberId: S_GANJIL },
      { type: 'KE_PRATINJAU' },
      { type: 'MULAI_SALIN' },
      { type: 'SALIN_BERHASIL', data: { a: 1 }, status: 201 },
    );
    assert.equal(s.langkah, 'hasil');
    assert.equal(bolehTutupDialog(s), true);
    assert.equal(reducerSalin(s, { type: 'SALIN_GAGAL', info: { jenis: 'GALAT' } }), s);
    assert.equal(reducerSalin(s, { type: 'MULAI_SALIN' }), s);
  });

  it('SALIN_DATA_BERUBAH mewajibkan pratinjau sesi baru sebelum salin lagi', () => {
    const sebelum = ke(KEADAAN_AWAL_SALIN, { type: 'PILIH_SUMBER', sumberId: S_GANJIL }, { type: 'KE_PRATINJAU' });
    const s = ke(
      sebelum,
      { type: 'MULAI_SALIN' },
      { type: 'SALIN_GAGAL', info: klasifikasiGalatSalin(galatHttp(409, { kode: 'SALIN_DATA_BERUBAH' })) },
    );
    assert.equal(s.langkah, 'pratinjau');
    assert.ok(s.sesiPratinjau > sebelum.sesiPratinjau, 'sesi naik: kunci kueri baru tanpa data lama');
  });

  it('hasil belum pasti: tidak kembali otomatis ke kirim; periksa ulang lewat pratinjau sesi baru', () => {
    let s = ke(
      KEADAAN_AWAL_SALIN,
      { type: 'PILIH_SUMBER', sumberId: S_GANJIL },
      { type: 'KE_PRATINJAU' },
      { type: 'MULAI_SALIN' },
      { type: 'SALIN_GAGAL', info: klasifikasiGalatSalin(new Error('Network Error')) },
    );
    assert.equal(s.langkah, 'tidakPasti');
    const sesiTidakPasti = s.sesiPratinjau;
    assert.equal(reducerSalin(s, { type: 'MULAI_SALIN' }), s, 'tidak ada kirim ulang dari layar belum pasti');
    s = reducerSalin(s, { type: 'PERIKSA_ULANG' });
    assert.equal(s.langkah, 'pratinjau');
    assert.ok(s.sesiPratinjau > sesiTidakPasti);
  });

  it('Kembali lalu Lihat Pratinjau (sumber sama atau berbeda) selalu memakai sesi baru', () => {
    const satu = ke(KEADAAN_AWAL_SALIN, { type: 'PILIH_SUMBER', sumberId: S_GANJIL }, { type: 'KE_PRATINJAU' });
    const dua = ke(satu, { type: 'KEMBALI' }, { type: 'KE_PRATINJAU' });
    assert.equal(dua.langkah, 'pratinjau');
    assert.ok(dua.sesiPratinjau > satu.sesiPratinjau);
    const tiga = ke(dua, { type: 'KEMBALI' }, { type: 'PILIH_SUMBER', sumberId: S_GENAP }, { type: 'PILIH_SUMBER', sumberId: S_GANJIL },
      { type: 'KE_PRATINJAU' });
    assert.ok(tiga.sesiPratinjau > dua.sesiPratinjau, 'ganti sumber tidak mengembalikan sesi lama');
  });

  it('butuh konfirmasi lintas tahun dari server: kembali ke langkah sumber dengan centang dikosongkan', () => {
    const s = ke(
      KEADAAN_AWAL_SALIN,
      { type: 'PILIH_SUMBER', sumberId: S_LAMA },
      { type: 'SETUJU_LINTAS', nilai: true },
      { type: 'KE_PRATINJAU', lintasTahun: true },
      { type: 'MULAI_SALIN' },
      { type: 'SALIN_GAGAL', info: klasifikasiGalatSalin(galatHttp(409, { kode: 'KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN' })) },
    );
    assert.equal(s.langkah, 'sumber');
    assert.equal(s.konfirmasiLintas, false);
    assert.equal(s.galat.pesan, PESAN_GALAT_SALIN.KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN);
  });

  it('galat biasa (sedang diproses, terkunci): kembali ke pratinjau dengan pesan, pilihan tetap', () => {
    const pilihan = { kelasIds: [3], sertakanJadwal: false, kosongIds: [] };
    const s = ke(
      KEADAAN_AWAL_SALIN,
      { type: 'PILIH_SUMBER', sumberId: S_GANJIL },
      { type: 'KE_PRATINJAU' },
      { type: 'UBAH_PILIHAN', pilihan },
      { type: 'MULAI_SALIN' },
      { type: 'SALIN_GAGAL', info: klasifikasiGalatSalin(galatHttp(409, { kode: 'SALIN_SEDANG_DIPROSES' })) },
    );
    assert.equal(s.langkah, 'pratinjau');
    assert.equal(s.pilihan, pilihan);
    assert.equal(s.sesiPratinjau, 2, 'penolakan apa pun mewajibkan pratinjau baru');
  });
});

describe('ditolakUntukKelas', () => {
  it('hanya kelas terpilih, baris tanpa kelas ikut', async () => {
    const { ditolakUntukKelas } = await import('./salinSemester.js');
    const r = ditolakUntukKelas([{ kelas_id: 7 }, { kelas_id: 3 }, { kelas_id: null }, null], [7]);
    assert.deepEqual(r, [{ kelas_id: 7 }, { kelas_id: null }]);
  });
  it('konfirmasi lintas tahun boleh dicentang di langkah pratinjau', () => {
    const s = [
      { type: 'PILIH_SUMBER', sumberId: S_GANJIL }, { type: 'KE_PRATINJAU' }, { type: 'SETUJU_LINTAS', nilai: true },
    ].reduce(reducerSalin, KEADAAN_AWAL_SALIN);
    assert.equal(s.konfirmasiLintas, true);
  });
});

describe('targetDialogSalin', () => {
  it('klik aksi atau ?salin= membuka target yang boleh; terkunci atau tidak ada memberi peringatan', async () => {
    const { targetDialogSalin } = await import('./salinSemester.js');
    const daftar = [GENAP, GANJIL, LAMA];
    assert.equal(targetDialogSalin({ idDialog: S_GENAP, daftar }).target, GENAP);
    assert.equal(targetDialogSalin({ idUrl: S_GENAP.toUpperCase(), daftar }).target, GENAP);
    assert.deepEqual(targetDialogSalin({ daftar }), { target: null, peringatan: '' });
    assert.match(targetDialogSalin({ idUrl: S_LAMA, daftar }).peringatan, /terkunci/);
    assert.match(targetDialogSalin({ idUrl: 'tidak-ada', daftar }).peringatan, /tidak ditemukan/);
    assert.deepEqual(targetDialogSalin({ idUrl: S_GENAP, daftar: [], memuat: true }), { target: null, peringatan: '' });
  });
});

// ------------------------------------------------------------------ perbaikan sesudah review G2-B

describe('statusPratinjau: Salin hanya dari jawaban berhasil sesi ini (BLOCKER-1, HIGH-3)', async () => {
  const { statusPratinjau, PESAN_PRATINJAU_JARINGAN } = await import('./salinSemester.js');
  const dasar = { data: PRATINJAU, status: 'success', fetchStatus: 'idle', error: null, sumberId: S_GANJIL };

  it('berhasil, tidak memuat, sumber cocok: siap', () => {
    const r = statusPratinjau(dasar);
    assert.equal(r.siap, true);
    assert.equal(r.pratinjau, PRATINJAU);
    assert.equal(r.galat, null);
  });
  it('galat sesudah data lama (refetch gagal 500/409): tidak siap dan data lama tidak tampil', () => {
    const r = statusPratinjau({ ...dasar, status: 'error', error: galatHttp(500, { msg: 'Internal Server Error' }) });
    assert.equal(r.siap, false);
    assert.equal(r.pratinjau, null);
    assert.equal(r.galat.jenis, 'GALAT');
    const terkunci = statusPratinjau({ ...dasar, status: 'error', error: galatHttp(409, { kode: 'TARGET_TERKUNCI' }) });
    assert.equal(terkunci.siap, false);
    assert.equal(terkunci.galat.jenis, 'TARGET_TERKUNCI');
  });
  it('sedang memuat (walau ada data): tidak siap', () => {
    const r = statusPratinjau({ ...dasar, fetchStatus: 'fetching' });
    assert.equal(r.siap, false);
    assert.equal(r.memuat, true);
  });
  it('terjeda luring: galat jaringan dengan Coba Lagi, bukan putaran tanpa akhir', () => {
    const kosong = statusPratinjau({ ...dasar, data: undefined, status: 'pending', fetchStatus: 'paused' });
    assert.equal(kosong.siap, false);
    assert.equal(kosong.memuat, false);
    assert.equal(kosong.galat.jenis, 'JARINGAN');
    assert.equal(kosong.galat.pesan, PESAN_PRATINJAU_JARINGAN);
    assert.equal(statusPratinjau({ ...dasar, fetchStatus: 'paused' }).siap, false);
  });
  it('luring dengan networkMode always: galat tanpa respons = jaringan', () => {
    const r = statusPratinjau({ ...dasar, data: undefined, status: 'error', error: new Error('Network Error') });
    assert.equal(r.galat.jenis, 'JARINGAN');
    assert.equal(r.siap, false);
  });
  it('jawaban untuk sumber lain atau sesi baru tanpa data: tidak siap', () => {
    assert.equal(statusPratinjau({ ...dasar, sumberId: S_GENAP }).siap, false);
    assert.equal(statusPratinjau({ ...dasar, data: undefined, status: 'pending', fetchStatus: 'fetching' }).siap, false);
    assert.equal(statusPratinjau().siap, false);
  });
});

describe('siapkanKirimSalin: satu keputusan untuk tombol dan badan (M4, M5)', async () => {
  const { siapkanKirimSalin, perluKonfirmasiLintas } = await import('./salinSemester.js');
  const pratinjauState = {
    ...KEADAAN_AWAL_SALIN, langkah: 'pratinjau', sumberId: S_GANJIL, sesiPratinjau: 1,
  };

  it('pratinjau belum siap: tidak ada badan', () => {
    const r = siapkanKirimSalin({ state: pratinjauState, pratinjau: PRATINJAU, siap: false });
    assert.equal(r.badan, null);
    assert.match(r.masalah, /Tunggu pratinjau/);
  });
  it('bukan langkah pratinjau (menyalin, sumber): tidak ada badan', () => {
    for (const langkah of ['menyalin', 'sumber', 'tidakPasti', 'hasil', 'berjalanLain']) {
      assert.equal(siapkanKirimSalin({ state: { ...pratinjauState, langkah }, pratinjau: PRATINJAU, siap: true }).badan, null, langkah);
    }
  });
  it('siap: badan dari pilihan efektif', () => {
    const r = siapkanKirimSalin({
      state: { ...pratinjauState, pilihan: { kelasIds: [7, 99], sertakanJadwal: false, kosongIds: [OK1, OK2] } },
      pratinjau: PRATINJAU,
      siap: true,
    });
    assert.equal(r.masalah, null);
    assert.deepEqual(r.badan, {
      sumber_id: S_GANJIL, kelas_ids: [7], sertakan_jadwal: false, offering_kosong_ids: [OK1], konfirmasi_lintas_tahun: false,
    });
  });
  it('lintas tahun: tanpa centang tidak dikirim; konfirmasi true hanya dari centang pengguna', () => {
    const lintas = { ...PRATINJAU, sumber_id: S_LAMA, lintas_tahun: true };
    const state = { ...pratinjauState, sumberId: S_LAMA };
    const tanpa = siapkanKirimSalin({ state, pratinjau: lintas, siap: true, lintasTahun: true });
    assert.equal(tanpa.badan, null);
    assert.equal(tanpa.masalah, PESAN_GALAT_SALIN.KONFIRMASI_LINTAS_TAHUN_DIPERLUKAN);
    const dengan = siapkanKirimSalin({ state: { ...state, konfirmasiLintas: true }, pratinjau: lintas, siap: true, lintasTahun: true });
    assert.equal(dengan.badan.konfirmasi_lintas_tahun, true);
    const bukanLintas = siapkanKirimSalin({ state: { ...pratinjauState, konfirmasiLintas: true }, pratinjau: PRATINJAU, siap: true });
    assert.equal(bukanLintas.badan.konfirmasi_lintas_tahun, false, 'centang sisa tidak terkirim bila bukan lintas tahun');
    assert.equal(perluKonfirmasiLintas({ lintasTahun: false }, { lintas_tahun: true }), true);
    assert.equal(perluKonfirmasiLintas({ lintasTahun: true }, null), true);
    assert.equal(perluKonfirmasiLintas(null, PRATINJAU), false);
  });
  it('tanpa kelas: tidak dikirim', () => {
    const r = siapkanKirimSalin({ state: { ...pratinjauState, pilihan: { kelasIds: [] } }, pratinjau: PRATINJAU, siap: true });
    assert.equal(r.badan, null);
  });
});

describe('pratinjau sesuai yang dikirim (HIGH-1)', async () => {
  const { ringkasKelasPratinjau } = await import('./salinSemester.js');

  it('salin jadwal mati: tidak ada jadwal atau non-KBM yang akan dibuat atau ditolak', () => {
    const r = ringkasPratinjau(PRATINJAU, { kelasIds: [7, 3], sertakanJadwal: false, kosongIds: [] });
    assert.equal(r.jadwalDisalin, false);
    assert.equal(r.jadwalDibuat, 0);
    assert.equal(r.jadwalDitolak, 0);
    assert.deepEqual(r.nonKbm, { diSumber: 4, akanDibuat: 0, sudahAda: 0, ditolak: 0 });
    assert.equal(r.offeringDibuat, 6, 'mapel dan pengampu tetap disalin');
    assert.equal(r.pengampuDibuat, 5);
    const nyala = ringkasPratinjau(PRATINJAU, { kelasIds: [7, 3], sertakanJadwal: true, kosongIds: [] });
    assert.equal(nyala.jadwalDibuat, 13);
    assert.equal(nyala.nonKbm.akanDibuat, 3);
  });
  it('mapel kosong yang dicentang menambah tepat satu mapel dibuat per centang, tanpa pengampu', () => {
    const r = ringkasPratinjau(PRATINJAU, { kelasIds: [7], sertakanJadwal: true, kosongIds: [OK1] });
    assert.equal(r.offeringDibuat, 6);
    assert.equal(r.kosongDipilih, 1);
    assert.equal(r.pengampuDibuat, 4);
    const kelasLain = ringkasPratinjau(PRATINJAU, { kelasIds: [7], sertakanJadwal: true, kosongIds: [OK2] });
    assert.equal(kelasLain.offeringDibuat, 5, 'centang milik kelas tak terpilih tidak dihitung');
  });
  it('adopsi tanpa jadwal: batas atas, status belum pasti; SUDAH_ADA + centang kosong menjadi SEBAGIAN', () => {
    const adopsi = { ...PRATINJAU.kelas[0], offering_akan_diadopsi: 2, status: 'ADOPSI' };
    const mati = ringkasKelasPratinjau(adopsi, { sertakanJadwal: false, kosongIds: [] });
    assert.equal(mati.diadopsiBatasAtas, true);
    assert.equal(mati.statusPasti, false);
    assert.equal(mati.jadwalDibuat, 0);
    const nyala = ringkasKelasPratinjau(adopsi, { sertakanJadwal: true, kosongIds: [] });
    assert.equal(nyala.diadopsiBatasAtas, false);
    assert.equal(nyala.statusPasti, true);
    const sudahAda = { ...PRATINJAU.kelas[0], status: 'SUDAH_ADA', offering_akan_dibuat: 0 };
    assert.equal(ringkasKelasPratinjau(sudahAda, { sertakanJadwal: true, kosongIds: [OK1] }).statusKode, 'SEBAGIAN');
    assert.equal(ringkasKelasPratinjau(sudahAda, { sertakanJadwal: true, kosongIds: [] }).statusKode, 'SUDAH_ADA');
    assert.equal(ringkasKelasPratinjau(null, null).offeringDibuat, 0);
  });
});

describe('daftar ditolak: total dan hitungan per alasan benar walau terpotong (MEDIUM-1)', async () => {
  const { ditolakPratinjau, gabungDitolakPerKode } = await import('./salinSemester.js');
  const banyak = (n, kelas, kode) => Array.from({ length: n }, (_, i) => ({
    jadwal_sumber_id: `${kelas}-${kode}-${i}`, kelas_id: kelas, offering_sumber_id: 'x', nama_mapel: 'IPA', kode,
  }));
  const terpotong = {
    ...PRATINJAU,
    kelas: [
      { ...PRATINJAU.kelas[0], jadwal_akan_ditolak: 5 },
      { ...PRATINJAU.kelas[1], jadwal_akan_ditolak: 245 },
    ],
    ringkasan: { jadwal: { ditolak: 251 }, ditolak_per_kode: { BENTROK_GURU: 200, BENTROK_KELAS: 50, WAKTU_TIDAK_VALID: 1 } },
    jadwal_ditolak: [...banyak(5, 7, 'BENTROK_KELAS'), ...banyak(195, 3, 'BENTROK_GURU')],
    jadwal_ditolak_terpotong: true,
  };

  it('kelas sebagian: tampil = baris kelas terpilih, total = per kelas + baris tanpa kelas (bukan "200 dari 5")', () => {
    const r = ditolakPratinjau(terpotong, { kelasIds: [7], sertakanJadwal: true });
    assert.equal(r.tampil, 5);
    assert.equal(r.total, 6, '5 milik kelas 7 + 1 tanpa kelas');
    assert.equal(r.terpotong, true);
    // hitungan `ditolak_per_kode` milik SEMUA kelas tidak boleh bocor ke pilihan sebagian kelas
    assert.deepEqual(r.kelompok.map((g) => [g.kode, g.jumlah, g.baris.length]), [['BENTROK_KELAS', 5, 5]]);
  });
  it('semua kelas: total dari ringkasan, hitungan per alasan dari ditolak_per_kode termasuk alasan yang terpotong', () => {
    const r = ditolakPratinjau(terpotong, { kelasIds: [3, 7], sertakanJadwal: true });
    assert.equal(r.tampil, 200);
    assert.equal(r.total, 251);
    assert.deepEqual(r.kelompok.map((g) => [g.kode, g.jumlah, g.baris.length]), [
      ['BENTROK_GURU', 200, 195], ['BENTROK_KELAS', 50, 5], ['WAKTU_TIDAK_VALID', 1, 0],
    ]);
  });
  it('tidak terpotong: tampil sama dengan total', () => {
    const utuh = { ...PRATINJAU, jadwal_ditolak: banyak(1, 7, 'GURU_NONAKTIF'), ringkasan: { jadwal: { ditolak: 1 } } };
    const r = ditolakPratinjau(utuh, { kelasIds: [7], sertakanJadwal: true });
    assert.deepEqual([r.tampil, r.total, r.terpotong], [1, 1, false]);
  });
  it('salin jadwal mati: tidak ada daftar ditolak', () => {
    assert.deepEqual(ditolakPratinjau(terpotong, { kelasIds: [7], sertakanJadwal: false }),
      { kelompok: [], tampil: 0, total: 0, terpotong: false });
  });
  it('hasil salin memakai ditolak_per_kode', () => {
    const r = ringkasHasilSalin({
      ringkasan: { jadwal: { ditolak: 251 }, ditolak_per_kode: { BENTROK_GURU: 200, WAKTU_TIDAK_VALID: 51 } },
      jadwal_ditolak: banyak(200, 3, 'BENTROK_GURU'),
      jadwal_ditolak_terpotong: true,
    }, 201);
    assert.deepEqual(r.ditolak.map((g) => [g.kode, g.jumlah]), [['BENTROK_GURU', 200], ['WAKTU_TIDAK_VALID', 51]]);
    assert.equal(r.totalDitolak, 251);
    assert.equal(r.ditolakTampil, 200);
    assert.deepEqual(gabungDitolakPerKode(null, { X: 'a' }), []);
  });
});

describe('penyalinan yang masih berjalan saat dialog dibuka lagi (MEDIUM-6)', async () => {
  const { keadaanAwalSalin, ringkasMutasiTerakhir, kunciMutasiSalin, PESAN_SALIN_LAIN_TANPA_HASIL } = await import('./salinSemester.js');

  it('kunci mutasi per target, huruf kecil', () => {
    assert.deepEqual(kunciMutasiSalin(S_GENAP.toUpperCase()), ['salin-semester', 'salin', S_GENAP]);
  });
  it('ada yang berjalan: dialog menunggu, tidak bisa memilih sumber atau menyalin', () => {
    const s = keadaanAwalSalin(true);
    assert.equal(s.langkah, 'berjalanLain');
    assert.equal(reducerSalin(s, { type: 'PILIH_SUMBER', sumberId: S_GANJIL }), s);
    assert.equal(reducerSalin(s, { type: 'KE_PRATINJAU' }), s);
    assert.equal(reducerSalin(s, { type: 'MULAI_SALIN' }), s);
    assert.equal(keadaanAwalSalin(false), KEADAAN_AWAL_SALIN);
  });
  it('selesai berhasil: hasil ditampilkan dari cache mutasi terakhir', () => {
    const daftar = [
      { mutationId: 1, state: { status: 'error', submittedAt: 10, error: new Error('Network Error') } },
      { mutationId: 2, state: { status: 'success', submittedAt: 20, data: { status: 201, data: { a: 1 } } } },
    ];
    const r = ringkasMutasiTerakhir(daftar);
    assert.deepEqual(r, { jenis: 'BERHASIL', status: 201, data: { a: 1 } });
    const s = reducerSalin(keadaanAwalSalin(true), { type: 'LAIN_SELESAI', ringkasan: r });
    assert.equal(s.langkah, 'hasil');
    assert.deepEqual(s.hasil, { data: { a: 1 }, status: 201 });
  });
  it('selesai belum pasti atau ditolak: layar belum pasti atau kembali ke sumber dengan pesan', () => {
    const tidakPasti = ringkasMutasiTerakhir([{ mutationId: 1, state: { status: 'error', submittedAt: 1, error: new Error('x') } }]);
    assert.equal(reducerSalin(keadaanAwalSalin(true), { type: 'LAIN_SELESAI', ringkasan: tidakPasti }).langkah, 'tidakPasti');
    const ditolak = ringkasMutasiTerakhir([
      { mutationId: 1, state: { status: 'error', submittedAt: 1, error: galatHttp(409, { kode: 'SALIN_SEDANG_DIPROSES' }) } },
    ]);
    const s = reducerSalin(keadaanAwalSalin(true), { type: 'LAIN_SELESAI', ringkasan: ditolak });
    assert.equal(s.langkah, 'sumber');
    assert.equal(s.galat.jenis, 'SEDANG_DIPROSES');
    const tanpa = reducerSalin(keadaanAwalSalin(true), { type: 'LAIN_SELESAI', ringkasan: ringkasMutasiTerakhir([]) });
    assert.equal(tanpa.langkah, 'sumber');
    assert.equal(tanpa.galat.pesan, PESAN_SALIN_LAIN_TANPA_HASIL);
    assert.equal(ringkasMutasiTerakhir([{ state: { status: 'pending' } }]), null);
  });
});

describe('?salin= di URL (MEDIUM-2, LOW-5)', async () => {
  const { keputusanUrlSalin } = await import('./salinSemester.js');
  it('buka sekali, tunggu saat memuat, peringatan bila terkunci atau tidak ada', () => {
    const daftar = [GENAP, GANJIL, LAMA];
    assert.equal(keputusanUrlSalin({ idUrl: null, daftar }).aksi, 'abaikan');
    assert.equal(keputusanUrlSalin({ idUrl: S_GENAP, daftar }).aksi, 'buka');
    assert.equal(keputusanUrlSalin({ idUrl: S_GENAP, daftar }).target, GENAP);
    assert.equal(keputusanUrlSalin({ idUrl: 'baru', daftar, memuat: true }).aksi, 'tunggu');
    assert.equal(keputusanUrlSalin({ idUrl: S_LAMA, daftar }).aksi, 'peringatan');
    assert.equal(keputusanUrlSalin({ idUrl: 'baru', daftar }).aksi, 'peringatan');
  });
});

describe('teks pengguna tanpa istilah server (LOW-4)', async () => {
  const mod = await import('./salinSemester.js');
  it('pesan yang tampil tidak memuat kata server', () => {
    const teksTampil = [
      mod.PESAN_BELUM_TERSEDIA, mod.PESAN_HASIL_TIDAK_PASTI, mod.PESAN_PRATINJAU_JARINGAN, mod.PESAN_GALAT_BAWAAN, mod.PESAN_VALIDASI,
      mod.PESAN_SALIN_BERJALAN, mod.PESAN_SALIN_LAIN_TANPA_HASIL, ...Object.values(mod.PESAN_GALAT_SALIN),
    ];
    for (const t of teksTampil) assert.doesNotMatch(t, /server|Anda/i, t);
  });
  it('galat 5xx pratinjau tidak menampilkan "Internal Server Error"', () => {
    const r = mod.klasifikasiGalatPratinjau(galatHttp(500, { msg: 'Internal Server Error' }));
    assert.equal(r.pesan, mod.PESAN_GALAT_BAWAAN);
  });
});

describe('berjalanLain berakhir belum pasti tetap dapat diperiksa ulang (HIGH-B1)', async () => {
  const { keadaanAwalSalin, ringkasMutasiTerakhir, opsiSumberSalin: opsi } = await import('./salinSemester.js');
  const OPSI = opsi([GENAP, GANJIL, LAMA], GENAP);
  const gagal = (variables) => ringkasMutasiTerakhir([
    { mutationId: 1, state: { status: 'error', submittedAt: 1, error: new Error('Network Error'), variables } },
  ]);
  const selesai = (ringkasan) => reducerSalin(keadaanAwalSalin(true), { type: 'LAIN_SELESAI', ringkasan });

  it('sumber dibawa dari badan mutasi; Periksa Ulang membuka pratinjau sumber itu pada sesi baru', () => {
    const r = gagal({ targetId: S_GENAP, badan: { sumber_id: S_GANJIL } });
    assert.equal(r.sumberId, S_GANJIL);
    const tidakPasti = selesai(r);
    assert.equal(tidakPasti.langkah, 'tidakPasti');
    assert.equal(tidakPasti.sumberId, S_GANJIL);
    const s = reducerSalin(tidakPasti, { type: 'PERIKSA_ULANG', opsiSumber: OPSI });
    assert.equal(s.langkah, 'pratinjau');
    assert.equal(s.sumberId, S_GANJIL);
    assert.equal(s.sesiPratinjau, tidakPasti.sesiPratinjau + 1);
    assert.equal(s.galat, null);
  });
  it('id sumber dipulangkan ke bentuk opsi (huruf berbeda)', () => {
    const besar = [{ id: S_GANJIL.toUpperCase() }];
    const s = reducerSalin(selesai(gagal({ badan: { sumber_id: S_GANJIL } })), { type: 'PERIKSA_ULANG', opsiSumber: besar });
    assert.equal(s.sumberId, S_GANJIL.toUpperCase());
  });
  it('sumber tidak diketahui atau sudah tidak ada: kembali ke pilih sumber, peringatan tetap tampil', () => {
    for (const variables of [undefined, {}, { badan: {} }, { badan: { sumber_id: 'sudah-dihapus' } }]) {
      const tidakPasti = selesai(gagal(variables));
      const s = reducerSalin(tidakPasti, { type: 'PERIKSA_ULANG', opsiSumber: OPSI });
      assert.equal(s.langkah, 'sumber', JSON.stringify(variables));
      assert.equal(s.sumberId, '');
      assert.equal(s.galat.pesan, PESAN_HASIL_TIDAK_PASTI);
    }
  });
  it('tidak ada urutan aksi yang membuka pratinjau tanpa sumber', () => {
    const aksi = [
      { type: 'PILIH_SUMBER', sumberId: S_GANJIL }, { type: 'PILIH_SUMBER', sumberId: '' }, { type: 'KE_PRATINJAU' },
      { type: 'KEMBALI' }, { type: 'MULAI_SALIN' }, { type: 'SALIN_GAGAL', info: { jenis: 'TIDAK_PASTI' } },
      { type: 'SALIN_GAGAL', info: { jenis: 'GALAT' } }, { type: 'PERIKSA_ULANG', opsiSumber: OPSI }, { type: 'PERIKSA_ULANG' },
      { type: 'LAIN_SELESAI', ringkasan: gagal(undefined) }, { type: 'LAIN_SELESAI', ringkasan: gagal({ badan: { sumber_id: S_GANJIL } }) },
      { type: 'LAIN_SELESAI', ringkasan: null }, { type: 'UBAH_PILIHAN', pilihan: null },
    ];
    const terlihat = new Set();
    let batas = [keadaanAwalSalin(true), KEADAAN_AWAL_SALIN];
    for (let dalam = 0; dalam < 6; dalam += 1) {
      const berikut = [];
      for (const state of batas) {
        for (const a of aksi) {
          const s = reducerSalin(state, a);
          if (s.langkah === 'pratinjau' || s.langkah === 'menyalin') assert.ok(s.sumberId, JSON.stringify(a));
          const kunci = `${s.langkah}|${s.sumberId}|${s.konfirmasiLintas}`;
          if (!terlihat.has(kunci)) { terlihat.add(kunci); berikut.push(s); }
        }
      }
      batas = berikut;
    }
    assert.ok([...terlihat].some((k) => k.startsWith('pratinjau|')));
  });
});

describe('keterangan pemotongan daftar ditolak jujur (MEDIUM-B1)', async () => {
  const { BATAS_BARIS_DITOLAK, CATATAN_BATAS_DITOLAK_PRATINJAU } = await import('./salinSemester.js');
  it('hasil salin juga dibatasi; yang lengkap hanya jumlah per alasan', () => {
    assert.equal(BATAS_BARIS_DITOLAK, 200);
    assert.match(CATATAN_BATAS_DITOLAK_PRATINJAU, /hasil salin juga dibatasi 200 baris/);
    assert.match(CATATAN_BATAS_DITOLAK_PRATINJAU, /jumlah per alasan di hasil salin dihitung lengkap/);
    assert.doesNotMatch(CATATAN_BATAS_DITOLAK_PRATINJAU, /daftar lengkap|server|Anda/i);
  });
});

describe('blok daftar ditolak tetap tampil saat tidak ada baris yang bisa ditampilkan (MEDIUM-B2)', async () => {
  const { ditolakPratinjau, tampilanDitolak } = await import('./salinSemester.js');
  const banyak = (n, kelas, kode) => Array.from({ length: n }, (_, i) => ({
    jadwal_sumber_id: `${kelas}-${i}`, kelas_id: kelas, offering_sumber_id: 'x', nama_mapel: 'IPA', kode,
  }));
  // 200 baris potongan seluruhnya milik kelas 3 (tidak dipilih)
  const pratinjau = {
    ...PRATINJAU,
    kelas: [{ ...PRATINJAU.kelas[0], jadwal_akan_ditolak: 50 }, { ...PRATINJAU.kelas[1], jadwal_akan_ditolak: 200 }],
    ringkasan: { jadwal: { ditolak: 251 }, ditolak_per_kode: { BENTROK_GURU: 250, WAKTU_TIDAK_VALID: 1 } },
    jadwal_ditolak: banyak(200, 3, 'BENTROK_GURU'),
    jadwal_ditolak_terpotong: true,
  };

  it('0 baris: judul dan keterangan tetap ada, hitungan per alasan dinyatakan belum tersedia', () => {
    const r = ditolakPratinjau(pratinjau, { kelasIds: [7], sertakanJadwal: true });
    assert.deepEqual([r.kelompok, r.tampil, r.total, r.terpotong], [[], 0, 51, true]);
    assert.deepEqual(tampilanDitolak(r), {
      adaBlok: true,
      keterangan: 'Rincian 51 baris yang ditolak tidak ditampilkan karena daftar rincian dibatasi 200 baris. '
        + 'Jumlah per alasan belum tersedia untuk pilihan kelas ini.',
    });
  });
  it('sebagian baris: hitungan per alasan dinyatakan belum lengkap', () => {
    const sebagian = { ...pratinjau, jadwal_ditolak: [...banyak(5, 7, 'BENTROK_KELAS'), ...banyak(195, 3, 'BENTROK_GURU')] };
    const t = tampilanDitolak(ditolakPratinjau(sebagian, { kelasIds: [7], sertakanJadwal: true }));
    assert.match(t.keterangan, /^Hanya 5 dari 51 baris/);
    assert.match(t.keterangan, /Jumlah per alasan belum lengkap/);
  });
  it('semua kelas: hitungan per alasan lengkap', () => {
    const t = tampilanDitolak(ditolakPratinjau(pratinjau, { kelasIds: [3, 7], sertakanJadwal: true }));
    assert.match(t.keterangan, /^Hanya 200 dari 251 baris/);
    assert.match(t.keterangan, /Jumlah per alasan sudah lengkap\.$/);
  });
  it('daftar utuh tanpa keterangan; tanpa penolakan tanpa blok', () => {
    assert.deepEqual(tampilanDitolak({ kelompok: [{ jumlah: 2 }], tampil: 2, total: 2 }), { adaBlok: true, keterangan: '' });
    assert.deepEqual(tampilanDitolak({ kelompok: [], tampil: 0, total: 0, terpotong: false }), { adaBlok: false, keterangan: '' });
    assert.deepEqual(tampilanDitolak(), { adaBlok: false, keterangan: '' });
  });
});

describe('satu peringatan untuk penolakan yang sama (LOW-B1)', async () => {
  const { galatDiAtasDialog, statusPratinjau } = await import('./salinSemester.js');
  const ditolak = galatHttp(409, { kode: 'TARGET_TERKUNCI' });
  const state = [
    { type: 'PILIH_SUMBER', sumberId: S_GANJIL }, { type: 'KE_PRATINJAU' }, { type: 'MULAI_SALIN' },
    { type: 'SALIN_GAGAL', info: klasifikasiGalatSalin(ditolak) },
  ].reduce(reducerSalin, KEADAAN_AWAL_SALIN);
  const sp = (lain) => statusPratinjau({ status: 'error', fetchStatus: 'idle', sumberId: S_GANJIL, ...lain });

  it('pratinjau sesi baru ditolak dengan pesan sama: banner atas disembunyikan', () => {
    assert.equal(galatDiAtasDialog(state, sp({ error: ditolak })), null);
  });
  it('pratinjau memuat, berhasil, atau galat lain: penolakan salin tetap tampil', () => {
    assert.equal(galatDiAtasDialog(state, sp({ status: 'pending', fetchStatus: 'fetching' })), state.galat);
    assert.equal(galatDiAtasDialog(state, sp({ status: 'success', data: PRATINJAU })), state.galat);
    assert.equal(galatDiAtasDialog(state, sp({ error: new Error('Network Error') })), state.galat);
    assert.equal(galatDiAtasDialog(state, { galat: state.galat, memuat: true }), state.galat);
  });
  it('di langkah sumber tetap tampil; layar belum pasti dan tanpa galat tidak memakai banner ini', () => {
    const diSumber = reducerSalin(state, { type: 'KEMBALI' });
    assert.equal(galatDiAtasDialog({ ...diSumber, galat: state.galat }, sp({ error: ditolak })), state.galat);
    assert.equal(galatDiAtasDialog({ ...state, langkah: 'tidakPasti' }), null);
    assert.equal(galatDiAtasDialog(KEADAAN_AWAL_SALIN), null);
  });
});
