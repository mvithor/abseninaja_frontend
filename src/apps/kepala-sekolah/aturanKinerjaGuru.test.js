// Aturan murni Kinerja Guru (DK-B): validasi rentang, daftar putih, status baris, alasan belum cukup data, teks cakupan,
// peringkat kembar, komponen null, kepatuhan, perangkat ajar, serta tugas dan penilaian.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BELUM_BERLAKU, BELUM_DIPERINGKAT, KODE_CAKUPAN_DIKENAL, NAMA_GURU_KOSONG, PESAN_CAKUPAN_CADANGAN, SATUAN_AMAN,
  adalahIdSemesterSah, pesanTanggalKepatuhan, tanggalKepatuhanSah,
  PESAN_KEPATUHAN, PESAN_PEMBUNGKUS_CAKUPAN, PESAN_PERINGKAT, PESAN_RENTANG, TAB_KINERJA, TEKS_DIKECUALIKAN, TIDAK_DIPERINGKAT,
  paramKepatuhan, paramPeringkat, paramPerangkatAjar, paramTugasPenilaian, pesanRentangKinerja, rentangBawaan, susunCakupan,
  susunKepatuhan, susunPerangkatAjar, susunPeringkat, susunPeriode, susunTugasPenilaian, tabAman, teksAlasanBelumCukup, teksNilai,
  teksPecahan, teksPeringkatBaris, rentangSemester,
} from './aturanKinerjaGuru.js';

const UUID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

const komponenLengkap = {
  kehadiran_mengajar: { nilai: 100, pembilang: 30, penyebut: 30 },
  ketepatan_waktu: { nilai: 90, pembilang: 27, penyebut: 30 },
  keterisian: { nilai: 100, pembilang: 60, penyebut: 60 },
  perangkat_ajar: { nilai: null, pembilang: 0, penyebut: 0 },
  tugas_penilaian: {
    nilai: 58.3, tugas: { nilai: 50, pembilang: 1, penyebut: 2 }, penilaian: { nilai: 66.7, pembilang: 2, penyebut: 3 },
  },
};

const baris = (id, nama, ubah = {}) => ({
  status: 'terperingkat',
  alasan: null,
  guru: { id, nama },
  kepala_sekolah: false,
  slot_wajib: 30,
  slot_hadir: 30,
  hari_efektif: 10,
  slot_belum_final: 0,
  komponen: komponenLengkap,
  gabungan: { nilai: 87.1, komponen_dipakai: 4 },
  peringkat: {
    gabungan: 3, kehadiran_mengajar: 1, ketepatan_waktu: 3, keterisian: 1, perangkat_ajar: null, tugas_penilaian: 2,
  },
  ...ubah,
});

describe('tab dari URL', () => {
  it('empat tab, nilai tak dikenal memakai Kepatuhan Harian', () => {
    assert.deepEqual(TAB_KINERJA.map((t) => t.label), ['Kepatuhan harian', 'Peringkat', 'Perangkat ajar', 'Tugas dan penilaian']);
    assert.equal(tabAman('peringkat'), 'peringkat');
    assert.equal(tabAman('tugas-penilaian'), 'tugas-penilaian');
    assert.equal(tabAman('sembarang'), 'kepatuhan');
    assert.equal(tabAman(null), 'kepatuhan');
    assert.equal(tabAman('__proto__'), 'kepatuhan');
  });
});

describe('validasi rentang di sisi klien', () => {
  it('rentang sah: sampai 100 hari inklusif', () => {
    assert.equal(pesanRentangKinerja({ dari: '2026-12-01', sampai: '2026-12-10' }, '2026-12-12'), null);
    assert.equal(pesanRentangKinerja({ dari: '2026-09-01', sampai: '2026-12-09' }), null);
  });

  it('lebih dari 100 hari ditolak', () => {
    assert.equal(pesanRentangKinerja({ dari: '2026-09-01', sampai: '2026-12-10' }), PESAN_RENTANG.terlaluPanjang);
    assert.match(PESAN_RENTANG.terlaluPanjang, /100 hari/);
  });

  it('dari sesudah sampai ditolak', () => {
    assert.equal(pesanRentangKinerja({ dari: '2026-12-10', sampai: '2026-12-01' }), PESAN_RENTANG.terbalik);
  });

  it('kosong, separuh, tidak sah, di luar jendela, dan masa depan ditolak', () => {
    assert.equal(pesanRentangKinerja({}), PESAN_RENTANG.kosong);
    assert.equal(pesanRentangKinerja({ dari: '2026-12-01' }), PESAN_RENTANG.kosong);
    assert.equal(pesanRentangKinerja({ dari: '2026-12-01', sampai: '' }), PESAN_RENTANG.kosong);
    assert.equal(pesanRentangKinerja({ dari: '2026-02-30', sampai: '2026-03-01' }), PESAN_RENTANG.tidakSah);
    assert.equal(pesanRentangKinerja({ dari: '1999-12-31', sampai: '2000-01-02' }), PESAN_RENTANG.luarJendela);
    assert.equal(pesanRentangKinerja({ dari: '2026-12-01', sampai: '2026-12-13' }, '2026-12-12'), PESAN_RENTANG.depan);
  });

  it('rentang bawaan: awal bulan berjalan sampai hari ini', () => {
    assert.deepEqual(rentangBawaan('2026-12-12'), { dari: '2026-12-01', sampai: '2026-12-12' });
    assert.deepEqual(rentangBawaan('2026-12-01'), { dari: '2026-12-01', sampai: '2026-12-01' });
    assert.deepEqual(rentangBawaan(null), { dari: null, sampai: null });
  });
});

describe('daftar putih parameter', () => {
  it('peringkat tidak pernah membawa sekolah_id dan kunci asing', () => {
    const p = paramPeringkat({ dari: '2026-12-01', sampai: '2026-12-10', sekolah_id: 4, x: 1 });
    assert.deepEqual(Object.keys(p).sort(), ['batas', 'dari', 'halaman', 'komponen', 'sampai', 'urutan']);
  });

  it('dari tanpa sampai tidak dikirim separuh', () => {
    assert.equal('dari' in paramPeringkat({ dari: '2026-12-01' }), false);
    assert.deepEqual(paramTugasPenilaian({ dari: '2026-12-01' }), {});
  });

  it('kepatuhan dan perangkat ajar', () => {
    assert.deepEqual(paramKepatuhan({ tanggal: '2026-12-10' }), { tanggal: '2026-12-10' });
    assert.deepEqual(paramKepatuhan({ tanggal: '10/12/2026' }), {});
    assert.deepEqual(paramKepatuhan({ tanggal: '1999-12-31' }), {}, 'di luar jendela 2000 sampai 2100');
    assert.deepEqual(paramKepatuhan({ tanggal: '2101-01-01' }), {});
    assert.deepEqual(paramPerangkatAjar({ semesterAjaranId: UUID }), { semester_ajaran_id: UUID });
    assert.deepEqual(paramPerangkatAjar({ semesterAjaranId: 3 }), {});
    assert.deepEqual(paramPerangkatAjar({ semesterAjaranId: '3; drop' }), {});
    assert.deepEqual(paramPerangkatAjar({}), {});
  });

  it('semester: UUID versi 1, 4, 5 sah; versi lain, varian salah, angka, dan teks bebas ditolak (skema Joi backend)', () => {
    ['3f2504e0-4f89-11d3-9a0c-0305e82c3301', '3f2504e0-4f89-41d3-9a0c-0305e82c3301', '3f2504e0-4f89-51d3-9a0c-0305e82c3301']
      .forEach((id) => assert.equal(adalahIdSemesterSah(id), true, id));
    ['3f2504e0-4f89-31d3-9a0c-0305e82c3301', '3f2504e0-4f89-61d3-9a0c-0305e82c3301', '3f2504e0-4f89-41d3-7a0c-0305e82c3301',
      '12', 12, 'tidak_valid', '', null, undefined, '3f2504e0-4f89-41d3-9a0c-0305e82c33011']
      .forEach((id) => assert.equal(adalahIdSemesterSah(id), false, String(id)));
  });

  it('halaman peringkat: batas atas 10000 selaras skema backend', () => {
    assert.equal(paramPeringkat({ halaman: 10000 }).halaman, 10000);
    assert.equal(paramPeringkat({ halaman: 10001 }).halaman, 10000);
    assert.equal(paramPeringkat({ halaman: 1001 }).halaman, 1001);
  });

  it('satu validator tanggal kepatuhan: kontrol, enabled, dan param memakai hasil yang sama', () => {
    ['2026-12-10', '1999-12-31', '2101-01-01', '2026-12-13', '', null, 'kemarin'].forEach((t) => {
      assert.equal(tanggalKepatuhanSah(t, '2026-12-12'), pesanTanggalKepatuhan(t, '2026-12-12') === null, String(t));
    });
    assert.equal(pesanTanggalKepatuhan('1999-12-31', '2026-12-12'), 'Tanggal harus antara 1 Januari 2000 dan 31 Desember 2100.');
    assert.equal(pesanTanggalKepatuhan('2026-12-13', '2026-12-12'), 'Tanggal tidak boleh sesudah hari ini.');
  });
});

describe('angka dan teks', () => {
  it('nilai null adalah belum berlaku, bukan nol; nol tetap nol', () => {
    assert.equal(teksNilai(null), BELUM_BERLAKU);
    assert.equal(teksNilai(undefined), BELUM_BERLAKU);
    assert.equal(teksNilai(0), '0,0');
    assert.equal(teksNilai(87.1), '87,1');
    assert.equal(teksNilai(100), '100,0');
  });

  it('pecahan hanya bila ada penyebut', () => {
    assert.equal(teksPecahan(27, 30), '27/30');
    assert.equal(teksPecahan(0, 0), null);
    assert.equal(teksPecahan(null, 5), null);
  });
});

describe('baris peringkat', () => {
  const respons = (data, meta = {}) => ({
    data,
    meta: {
      komponen: 'gabungan', batas: 50, halaman: 1, total_guru: data.length, ambang: { slot_wajib_min: 20, hari_efektif_min: 5 },
      periode: { dari: '2026-12-01', sampai: '2026-12-11', kosong: false, hari_efektif_sekolah: 8 }, ...meta,
    },
  });

  it('terperingkat: peringkat menurut komponen terpilih, lima komponen, dengan pembilang per penyebut', () => {
    const isi = susunPeringkat(respons([baris(12, 'Aisyah Rahma')]), { komponen: 'keterisian' });
    const b = isi.baris[0];
    assert.equal(b.status, 'terperingkat');
    assert.equal(b.teksPeringkat, '1');
    assert.equal(isi.labelKomponen, 'Keterisian');
    assert.deepEqual(b.komponen.map((k) => k.label), ['Kehadiran mengajar', 'Ketepatan waktu', 'Keterisian', 'Perangkat ajar', 'Tugas dan penilaian']);
    assert.equal(b.komponen[0].rincian, '30/30');
    assert.equal(b.komponen[1].rincian, '27/30');
    assert.equal(b.komponen[4].rincian, '1/2, penilaian 2/3');
    assert.equal(b.gabungan.teks, '87,1');
    assert.equal(b.gabungan.teksDipakai, '4 komponen');
    assert.equal(susunPeringkat(respons([baris(12, 'A')]), { komponen: 'gabungan' }).baris[0].teksPeringkat, '3');
  });

  it('komponen null tampil belum berlaku, bukan nol, dan tanpa pecahan 0/0', () => {
    const k = susunPeringkat(respons([baris(12, 'A')])).baris[0].komponen[3];
    assert.equal(k.kunci, 'perangkat_ajar');
    assert.equal(k.teksNilai, BELUM_BERLAKU);
    assert.equal(k.berlaku, false);
    assert.equal(k.rincian, null);
  });

  it('peringkat komponen null pada guru terperingkat: belum berlaku', () => {
    const isi = susunPeringkat(respons([baris(12, 'A')]), { komponen: 'perangkat_ajar' });
    assert.equal(isi.baris[0].teksPeringkat, BELUM_BERLAKU);
  });

  it('belum_cukup_data: alasan SLOT_WAJIB_KURANG dan HARI_EFEKTIF_KURANG, nilai tetap tampil, peringkat belum diperingkat', () => {
    const slot = baris(1, 'B', { status: 'belum_cukup_data', alasan: 'SLOT_WAJIB_KURANG', slot_wajib: 12, peringkat: { gabungan: null } });
    const hari = baris(2, 'C', { status: 'belum_cukup_data', alasan: 'HARI_EFEKTIF_KURANG', hari_efektif: 3, peringkat: { gabungan: null } });
    const isi = susunPeringkat(respons([slot, hari]));
    assert.equal(isi.baris[0].teksPeringkat, BELUM_DIPERINGKAT);
    assert.equal(isi.baris[0].statusLabel, 'Data belum cukup');
    assert.equal(isi.baris[0].keterangan, 'Slot mengajar wajib yang tercatat baru 12, minimal 20 slot.');
    assert.equal(isi.baris[1].keterangan, 'Hari efektif yang tercatat baru 3, minimal 5 hari.');
    assert.equal(isi.baris[0].gabungan.teks, '87,1', 'nilai tetap tampil');
    assert.equal(isi.baris[0].komponen[0].teksNilai, '100,0');
    assert.equal(isi.jumlahBelumCukup, 2);
    assert.equal(isi.semuaBelumCukup, true);
  });

  it('alasan asing memakai teks umum netral tanpa kode mentah', () => {
    const teks = teksAlasanBelumCukup('ALASAN_BARU_XYZ', {}, {});
    assert.equal(teks, 'Data belum cukup untuk diperingkat.');
    assert.doesNotMatch(teks, /ALASAN_BARU/);
  });

  it('ambang dari server dipakai bila ada, selain itu 20 slot dan 5 hari', () => {
    assert.match(teksAlasanBelumCukup('SLOT_WAJIB_KURANG', { slot_wajib: 1 }, { slot_wajib_min: 25, hari_efektif_min: 6 }), /minimal 25 slot/);
    assert.match(teksAlasanBelumCukup('HARI_EFEKTIF_KURANG', { hari_efektif: 1 }, undefined), /minimal 5 hari/);
    assert.match(teksAlasanBelumCukup('SLOT_WAJIB_KURANG', {}, undefined), /minimal 20 slot/);
  });

  it('dikecualikan: kepala sekolah yang juga mengajar tidak diperingkat', () => {
    const k = baris(3, 'Kepala', { status: 'dikecualikan', kepala_sekolah: true, peringkat: { gabungan: null } });
    const b = susunPeringkat(respons([k])).baris[0];
    assert.equal(b.status, 'dikecualikan');
    assert.equal(b.teksPeringkat, TIDAK_DIPERINGKAT);
    assert.equal(b.keterangan, TEKS_DIKECUALIKAN);
    assert.equal(TEKS_DIKECUALIKAN, `Kepala sekolah yang juga mengajar tidak diperingkat.`);
  });

  it('dikecualikan mengikuti label jabatan sekolah: madrasah memakai kepala madrasah', () => {
    const k = baris(3, 'Kepala', { status: 'dikecualikan', kepala_sekolah: true, peringkat: { gabungan: null } });
    const hasil = (jabatanKecil) => susunPeringkat({ data: [k], meta: {} }, jabatanKecil ? { jabatanKecil } : {}).baris[0].keterangan;
    assert.equal(hasil(), 'Kepala sekolah yang juga mengajar tidak diperingkat.');
    assert.equal(hasil('kepala sekolah'), 'Kepala sekolah yang juga mengajar tidak diperingkat.');
    assert.equal(hasil('kepala madrasah'), 'Kepala madrasah yang juga mengajar tidak diperingkat.');
  });

  it('penanda kepala_sekolah true tanpa status dikecualikan tetap tidak diperingkat', () => {
    const b = susunPeringkat(respons([baris(3, 'K', { kepala_sekolah: true })])).baris[0];
    assert.equal(b.status, 'dikecualikan');
    assert.equal(b.teksPeringkat, TIDAK_DIPERINGKAT);
  });

  it('status asing diperlakukan sebagai belum cukup data, bukan terperingkat', () => {
    const b = susunPeringkat(respons([baris(3, 'K', { status: 'baru_xyz' })])).baris[0];
    assert.equal(b.status, 'belum_cukup_data');
    assert.equal(b.teksPeringkat, BELUM_DIPERINGKAT);
  });

  it('peringkat kembar tampil sama (1, 2, 2, 4) dan tidak dihitung ulang dari urutan', () => {
    const data = [1, 2, 2, 4].map((r, i) => baris(i, `G${i}`, { peringkat: { gabungan: r } }));
    const isi = susunPeringkat(respons(data));
    assert.deepEqual(isi.baris.map((b) => b.teksPeringkat), ['1', '2', '2', '4']);
  });

  it('teksPeringkatBaris', () => {
    assert.equal(teksPeringkatBaris('terperingkat', 2), '2');
    assert.equal(teksPeringkatBaris('belum_cukup_data', 2), BELUM_DIPERINGKAT);
    assert.equal(teksPeringkatBaris('dikecualikan', 2), TIDAK_DIPERINGKAT);
  });

  it('nama guru kosong memakai cadangan', () => {
    const b = susunPeringkat(respons([baris(1, '   '), baris(2, null)])).baris;
    assert.equal(b[0].nama, NAMA_GURU_KOSONG);
    assert.equal(b[1].nama, NAMA_GURU_KOSONG);
  });

  it('periode kosong: keadaan kosong dengan penjelasan', () => {
    const isi = susunPeringkat(respons([], { periode: { dari: '2026-12-12', sampai: '2026-12-11', kosong: true, sampai_dibatasi: true } }));
    assert.equal(isi.keadaan, 'periode_kosong');
    assert.equal(PESAN_PERINGKAT.periode_kosong.length > 20, true);
  });

  it('belum ada pencatatan: pesan data belum cukup yang tenang', () => {
    const isi = susunPeringkat(respons([], { periode: { dari: '2026-12-01', sampai: '2026-12-11', kosong: false, hari_efektif_sekolah: 0, hari_tanpa_catatan: 8 } }));
    assert.equal(isi.keadaan, 'belum_ada_catatan');
    assert.match(PESAN_PERINGKAT.belum_ada_catatan, /Data belum cukup/);
    assert.doesNotMatch(PESAN_PERINGKAT.belum_ada_catatan, /galat|gagal|error/i);
  });

  it('ada hari efektif tetapi tanpa guru', () => {
    const isi = susunPeringkat(respons([], { periode: { dari: '2026-12-01', sampai: '2026-12-11', kosong: false, hari_efektif_sekolah: 5 } }));
    assert.equal(isi.keadaan, 'tanpa_guru');
  });

  it('halaman kosong di luar jangkauan (jumlah guru turun): keadaan halaman_kosong, pengendali halaman tetap ada', () => {
    const isi = susunPeringkat(respons([], { halaman: 2, total_guru: 30, batas: 50, periode: { dari: '2026-12-01', sampai: '2026-12-11', kosong: false, hari_efektif_sekolah: 8 } }));
    assert.equal(isi.keadaan, 'halaman_kosong');
    assert.equal(isi.adaPengendaliHalaman, true);
    assert.equal(isi.halaman, 2);
    assert.match(PESAN_PERINGKAT.halaman_kosong, /Kembali ke halaman sebelumnya/);
    const biasa = susunPeringkat(respons([], { halaman: 1, total_guru: 0, periode: { dari: '2026-12-01', sampai: '2026-12-11', kosong: false, hari_efektif_sekolah: 8 } }));
    assert.equal(biasa.keadaan, 'tanpa_guru');
    assert.equal(biasa.adaPengendaliHalaman, false);
  });

  it('label halaman: halaman kosong hanya menyebut nomor yang dibuka, tidak pernah lebih besar dari jumlah sah', () => {
    const kosong = susunPeringkat(respons([], { halaman: 2, total_guru: 10, batas: 50, periode: { dari: '2026-12-01', sampai: '2026-12-11', kosong: false, hari_efektif_sekolah: 8 } }));
    assert.equal(kosong.jumlahHalaman, 1);
    assert.equal(kosong.teksHalaman, 'Halaman 2');
    assert.doesNotMatch(kosong.teksHalaman, /dari/);
    const biasa = susunPeringkat(respons([baris(1, 'A')], { total_guru: 120, batas: 50, halaman: 2 }));
    assert.equal(biasa.teksHalaman, 'Halaman 2 dari 3');
    assert.equal(susunPeringkat(respons([baris(1, 'A')], { total_guru: 1, halaman: 1 })).teksHalaman, 'Halaman 1 dari 1');
    const jauh = susunPeringkat(respons([], { halaman: 9, total_guru: 120, batas: 50, periode: { dari: '2026-12-01', sampai: '2026-12-11', kosong: false, hari_efektif_sekolah: 8 } }));
    assert.equal(jauh.teksHalaman, 'Halaman 9', 'kosong di luar jangkauan walau jumlah halaman 3');
  });

  it('halaman: jumlah halaman dari total guru dan batas', () => {
    const isi = susunPeringkat(respons([baris(1, 'A')], { total_guru: 120, batas: 50, halaman: 2 }));
    assert.equal(isi.jumlahHalaman, 3);
    assert.equal(isi.adaHalamanBerikutnya, true);
    assert.equal(susunPeringkat(respons([baris(1, 'A')], { total_guru: 120, batas: 50, halaman: 3 })).adaHalamanBerikutnya, false);
  });

  it('respons rusak tidak melempar', () => {
    assert.doesNotThrow(() => susunPeringkat(null));
    assert.doesNotThrow(() => susunPeringkat({ data: [null, 1, 'x', {}], meta: 'x' }));
  });
});

describe('periode', () => {
  it('menyebut hari efektif, libur, hari tanpa catatan, dan pembatasan sampai kemarin', () => {
    const p = susunPeriode({
      dari: '2026-12-01', sampai: '2026-12-11', sampai_diminta: '2026-12-12', sampai_dibatasi: true, kosong: false,
      hari_efektif_sekolah: 7, hari_libur: 2, hari_tanpa_catatan: 3, hari_tercatat_belum_final: ['2026-12-12'], hari_belum_final: [],
    });
    const teks = p.baris.join(' ');
    assert.match(teks, /Hari efektif tercatat: 7/);
    assert.match(teks, /Hari libur tercatat: 2/);
    assert.match(teks, /Hari tanpa catatan: 3/);
    assert.match(teks, /belum final: 1/);
    assert.match(p.teksDibatasi, /sampai kemarin/);
    assert.equal(p.dibatasi, true);
  });

  it('tanpa pembatasan tidak ada penjelasan sampai kemarin', () => {
    assert.equal(susunPeriode({ dari: '2026-12-01', sampai: '2026-12-10', sampai_dibatasi: false }).teksDibatasi, null);
  });
});

describe('cakupan_tidak_terverifikasi', () => {
  const semua = [
    'HARI_TANPA_CATATAN', 'HARI_TERCATAT_BELUM_FINAL', 'HARI_BELUM_FINAL', 'SLOT_PADA_HARI_BELUM_FINAL', 'BUKTI_TANPA_BARIS',
    'SLOT_BUKTI_BERBEDA_GURU', 'STATUS_KOSONG', 'PENILAIAN_TANPA_RIWAYAT_ROSTER', 'MURID_TANPA_RIWAYAT_ROSTER',
    'TUGAS_TANPA_CATATAN_HARI', 'TENGGAT_TANPA_CATATAN_HARI', 'TUGAS_LAHIR_SESUDAH_CATATAN', 'TENGGAT_LAHIR_SESUDAH_CATATAN',
    'TUGAS_HARI_TERCATAT_BELUM_FINAL', 'TENGGAT_HARI_TERCATAT_BELUM_FINAL', 'PENILAIAN_HARI_TERCATAT_BELUM_FINAL', 'PENILAIAN_TANPA_CATATAN',
  ];

  it('peta teks mencakup SEMUA kode alasan di tabel 40.1', () => {
    assert.deepEqual([...KODE_CAKUPAN_DIKENAL].sort(), [...semua].sort());
  });

  it('setiap kode menghasilkan teks Indonesia dengan jumlah, tanpa kode mentah', () => {
    semua.forEach((kode, i) => {
      const [satu] = susunCakupan({ rincian: [{ alasan: kode, satuan: 'x', jumlah: i + 3 }] });
      assert.ok(satu, kode);
      assert.match(satu.teks, new RegExp(`^${i + 3} `), kode);
      assert.doesNotMatch(satu.teks, /[A-Z]{3,}_[A-Z]/, `${kode}: kode mentah tampil`);
      assert.equal(satu.kunci, kode);
    });
  });

  it('kode asing: teks cadangan netral dengan jumlah, tanpa kode mentah; kode asing digabung', () => {
    const hasil = susunCakupan({ rincian: [{ alasan: 'KODE_BARU', jumlah: 2 }, { alasan: 'KODE_LAIN', jumlah: 5 }, { alasan: 'STATUS_KOSONG', jumlah: 1 }] });
    assert.equal(hasil.length, 3);
    assert.equal(hasil.filter((h) => h.kunci.startsWith('LAINNYA')).length, 2);
    hasil.filter((h) => h.kunci.startsWith('LAINNYA')).forEach((h) => assert.match(h.teks, new RegExp(PESAN_CAKUPAN_CADANGAN)));
    assert.doesNotMatch(JSON.stringify(hasil), /KODE_BARU|KODE_LAIN/);
  });

  it('kode asing: KODE_ASING tidak pernah bocor ke teks, di semua bentuk satuan (mutan literal harus gagal)', () => {
    const bentuk = [
      [{ alasan: 'KODE_ASING', satuan: 'hari', jumlah: 3 }],
      [{ alasan: 'KODE_ASING', jumlah: 3 }],
      [{ alasan: 'KODE_ASING', satuan: 'KODE_ASING', jumlah: 3 }],
      [{ alasan: 'KODE_ASING', satuan: '<b>hari</b>', jumlah: 3 }, { alasan: 'ASING_LAIN', satuan: 'slot', jumlah: 1 }],
    ];
    bentuk.forEach((rincian) => {
      const teks = susunCakupan({ rincian }).map((h) => h.teks).join(' | ');
      assert.ok(teks.length > 0);
      assert.doesNotMatch(teks, /KODE_ASING|ASING_LAIN|<b>/);
      assert.doesNotMatch(teks, /\b[A-Z]{2,}(?:_[A-Z]+)+\b/, `kode mentah bocor: ${teks}`);
      assert.match(teks, /Sebagian data belum dapat diverifikasi/);
    });
  });

  it('kode asing: hanya hitungan bersatuan sama yang dijumlahkan; satuan dari daftar aman, bukan "butir" karangan', () => {
    const hasil = susunCakupan({
      rincian: [
        { alasan: 'A_BARU', satuan: 'hari', jumlah: 2 },
        { alasan: 'B_BARU', satuan: 'hari', jumlah: 3 },
        { alasan: 'C_BARU', satuan: 'slot', jumlah: 4 },
        { alasan: 'D_BARU', satuan: 'sembarang', jumlah: 6 },
        { alasan: 'E_BARU', jumlah: 7 },
      ],
    });
    const teks = hasil.map((h) => h.teks);
    assert.ok(teks.some((t) => /\(5 hari\)/.test(t)), teks.join(' | '));
    assert.ok(teks.some((t) => /\(4 slot\)/.test(t)));
    assert.ok(teks.some((t) => /\(6\)\./.test(t)), 'satuan tak dikenal tanpa satuan');
    assert.ok(teks.some((t) => /\(7\)\./.test(t)));
    assert.equal(teks.some((t) => /butir|sembarang|13/.test(t)), false, 'tidak ada penjumlahan lintas satuan atau satuan karangan');
    assert.equal(SATUAN_AMAN.includes('hari'), true);
  });

  it('HARI_TANPA_CATATAN juga berlaku untuk hari yang masih menunggu pencatatan', () => {
    const [satu] = susunCakupan({ rincian: [{ alasan: 'HARI_TANPA_CATATAN', satuan: 'hari', jumlah: 1 }] });
    assert.match(satu.teks, /masih menunggu pencatatan sesudah jam pulang/);
    assert.match(satu.teks, /belum berjalan, terlewat/);
  });

  it('hanya alasan berjumlah lebih dari nol; kosong atau rusak tidak menampilkan apa pun', () => {
    assert.deepEqual(susunCakupan({ rincian: [{ alasan: 'STATUS_KOSONG', jumlah: 0 }, { alasan: 'STATUS_KOSONG', jumlah: -1 }, { alasan: 'STATUS_KOSONG', jumlah: 'x' }] }), []);
    assert.deepEqual(susunCakupan(null), []);
    assert.deepEqual(susunCakupan({}), []);
    assert.deepEqual(susunCakupan({ rincian: 'x' }), []);
    assert.deepEqual(susunCakupan({ slot: 4, hari: 3, rincian: [] }), []);
  });

  it('tanpa nama guru atau murid: hanya hitungan dari rincian', () => {
    const hasil = susunCakupan({ rincian: [{ alasan: 'SLOT_BUKTI_BERBEDA_GURU', jumlah: 3, guru: { nama: 'Aisyah' }, nama: 'Aisyah' }] });
    assert.doesNotMatch(JSON.stringify(hasil), /Aisyah/);
  });

  it('pembungkus penjelasan tunggal', () => {
    assert.equal(PESAN_PEMBUNGKUS_CAKUPAN, 'Bagian ini tidak ikut dihitung agar peringkat tidak salah menilai.');
  });
});

describe('kepatuhan harian', () => {
  const meta = (ubah = {}) => ({ tanggal: '2026-12-10', status: 'ok', hari: { sifat: 'MASUK_KBM', label: null }, final: false, ...ubah });

  it('ok: baris dengan x/slot, urutan server dipertahankan, final false bertanda Belum final dengan teks', () => {
    const isi = susunKepatuhan({
      data: [
        { guru: { id: 12, nama: 'Aisyah Rahma' }, slot: 3, absensi_terisi: 2, jurnal_terisi: 1, final: false },
        { guru: { id: 13, nama: 'Budi' }, slot: 2, absensi_terisi: 2, jurnal_terisi: 2, final: true },
      ],
      meta: meta(),
    });
    assert.equal(isi.keadaan, 'ok');
    assert.deepEqual(isi.baris.map((b) => b.nama), ['Aisyah Rahma', 'Budi']);
    assert.equal(isi.baris[0].teksAbsensi, '2/3');
    assert.equal(isi.baris[0].teksJurnal, '1/3');
    assert.equal(isi.baris[0].penanda, 'Belum final');
    assert.equal(isi.baris[1].penanda, 'Final');
    assert.equal(isi.adaBelumFinal, true);
  });

  it('final yang tidak true dianggap belum final', () => {
    const isi = susunKepatuhan({ data: [{ guru: { id: 1, nama: 'A' }, slot: 1, absensi_terisi: 1, jurnal_terisi: 1 }], meta: meta() });
    assert.equal(isi.baris[0].penanda, 'Belum final');
  });

  it('libur, tanpa_kewajiban, belum_dicatat, belum_diatur: tanpa tabel dan dengan pesan masing-masing', () => {
    ['libur', 'tanpa_kewajiban', 'belum_dicatat', 'belum_diatur'].forEach((status) => {
      const isi = susunKepatuhan({ data: [], meta: meta({ status }) });
      assert.equal(isi.keadaan, status);
      assert.equal(isi.baris.length, 0);
      assert.ok(isi.pesan.length > 10);
    });
  });

  it('libur menyebut label hari bila ada', () => {
    const isi = susunKepatuhan({ data: [], meta: meta({ status: 'libur', hari: { sifat: 'LIBUR', label: 'Hari Natal' } }) });
    assert.equal(isi.labelHari, 'Hari Natal');
  });

  it('belum_dicatat dijelaskan sebagai keadaan normal sesudah jam pulang, bukan galat', () => {
    const teks = PESAN_KEPATUHAN.belum_dicatat;
    assert.match(teks, /sesudah jam pulang/);
    assert.match(teks, /bukan secara waktu nyata/);
    assert.match(teks, /keadaan normal, bukan galat/);
  });

  it('data pada status libur diabaikan; status asing tidak memperlihatkan tabel', () => {
    const data = [{ guru: { id: 1, nama: 'A' }, slot: 1, absensi_terisi: 0, jurnal_terisi: 0, final: true }];
    assert.equal(susunKepatuhan({ data, meta: meta({ status: 'libur' }) }).baris.length, 0);
    assert.equal(susunKepatuhan({ data, meta: meta({ status: 'baru_xyz' }) }).keadaan, 'tidak_dikenal');
  });

  it('cakupan ikut dibawa', () => {
    const isi = susunKepatuhan({ data: [], meta: meta({ status: 'belum_dicatat', cakupan_tidak_terverifikasi: { rincian: [{ alasan: 'HARI_TANPA_CATATAN', jumlah: 1 }] } }) });
    assert.equal(isi.cakupan.length, 1);
  });

  it('ok tanpa guru: pesan tanpa slot tercatat', () => {
    assert.equal(susunKepatuhan({ data: [], meta: meta() }).pesan, PESAN_KEPATUHAN.ok_kosong);
  });
});

describe('perangkat ajar', () => {
  const data = {
    total_guru: 12,
    ringkasan: { total: 40, disetujui: 20, menunggu_validasi: 5, perlu_revisi: 3, belum_unggah: 10, terlambat: 4 },
    kelengkapan_persen: 75,
    per_jenis: [{ jenis: { kode: 'MODUL', label: 'Modul Ajar' }, ringkasan: { total: 20, disetujui: 10, menunggu_validasi: 2, perlu_revisi: 1, belum_unggah: 5, terlambat: 2 } }],
    guru_belum_lengkap: [{ guru_id: 4, nama: 'Budi Santoso', belum_unggah: 3, kelengkapan_persen: 40 }],
    antrean_terbaru: [{ dokumen_id: 1 }],
    deadline_terdekat: { jenis: { kode: 'MODUL', label: 'Modul Ajar' }, deadline: '2026-12-20T16:59:00+07:00' },
  };

  it('semester belum diatur: data null dan status belum_diatur', () => {
    const isi = susunPerangkatAjar({ data: null, meta: { status: 'belum_diatur' } });
    assert.equal(isi.keadaan, 'belum_diatur');
    assert.match(isi.pesan, /Semester aktif belum diatur/);
  });

  it('ringkasan, per jenis, dan tabel guru', () => {
    const isi = susunPerangkatAjar({ data, meta: { cara_hitung: 'Dokumen guru baru muncul setelah Waka membuka layar.' } });
    assert.equal(isi.keadaan, 'ada');
    assert.equal(isi.ringkasan[0].teks, '40');
    assert.equal(isi.teksKelengkapan, '75 persen');
    assert.equal(isi.perJenis[0].label, 'Modul Ajar');
    assert.equal(isi.guru[0].nama, 'Budi Santoso');
    assert.equal(isi.guru[0].teksKelengkapan, '40 persen');
    assert.match(isi.tenggatTerdekat, /Modul Ajar, 20 Des 2026/);
    // Keterangan eksplisit tetap ada walau server mengirim cara_hitung sendiri; teks server ditambahkan, bukan menggantikan.
    assert.match(isi.catatan, /Dokumen guru baru muncul di sini sesudah Waka atau guru membuka layar Perangkat Ajar/);
    assert.match(isi.catatan, /Dokumen guru baru muncul setelah Waka membuka layar\./);
  });

  it('catatan: keterangan eksplisit dokumen guru baru muncul sesudah Waka atau guru membuka layar Perangkat Ajar, dengan atau tanpa teks server', () => {
    assert.match(susunPerangkatAjar({ data, meta: {} }).catatan, /sesudah Waka atau guru membuka layar Perangkat Ajar/);
    const dariServer = 'Angka perangkat ajar per jenis dan guru yang belum lengkap, sama dengan ringkasan Waka. Data mengikuti sinkron terakhir oleh Waka atau guru.';
    const catatan = susunPerangkatAjar({ data, meta: { cara_hitung: dariServer } }).catatan;
    assert.match(catatan, /sesudah Waka atau guru membuka layar Perangkat Ajar/);
    assert.ok(catatan.includes(dariServer));
  });

  it('tanpa dokumen: keadaan kosong tenang', () => {
    const kosong = { ...data, total_guru: 0, ringkasan: { total: 0 }, per_jenis: [], guru_belum_lengkap: [], deadline_terdekat: null };
    assert.equal(susunPerangkatAjar({ data: kosong, meta: {} }).keadaan, 'kosong');
  });

  it('tidak memuat isi antrean dokumen', () => {
    assert.doesNotMatch(JSON.stringify(susunPerangkatAjar({ data, meta: {} })), /dokumen_id|antrean/);
  });
});

describe('tugas dan penilaian', () => {
  const data = {
    tugas: { pembilang: 1, penyebut: 2, persen: 50 },
    penilaian: { pembilang: 2, penyebut: 3, persen: 66.7 },
    per_guru: [
      { guru: { id: 12, nama: 'Aisyah Rahma' }, tugas: { pembilang: 1, penyebut: 2, persen: 50 }, penilaian: { pembilang: 2, penyebut: 3, persen: 66.7 } },
      { guru: { id: 13, nama: 'Budi' }, tugas: { pembilang: 0, penyebut: 0, persen: null }, penilaian: { pembilang: 0, penyebut: 0, persen: null } },
    ],
  };

  it('ringkasan dan baris per guru; tanpa penyebut: belum berlaku, bukan nol', () => {
    const isi = susunTugasPenilaian({ data, meta: { periode: { dari: '2026-12-01', sampai: '2026-12-10' } } });
    assert.equal(isi.keadaan, 'ada');
    assert.equal(isi.tugas.teks, '1/2 (50 persen)');
    assert.equal(isi.penilaian.teks, '2/3 (66,7 persen)');
    assert.equal(isi.baris[1].tugas.teks, BELUM_BERLAKU);
    assert.equal(isi.baris[1].penilaian.berlaku, false);
  });

  it('semester belum diatur dan periode kosong', () => {
    assert.equal(susunTugasPenilaian({ data: null, meta: { status: 'belum_diatur' } }).keadaan, 'belum_diatur');
    assert.equal(susunTugasPenilaian({ data, meta: { periode: { kosong: true } } }).keadaan, 'periode_kosong');
  });

  it('tanpa guru dan tanpa penyebut: keadaan tanpa data, bukan galat', () => {
    const isi = susunTugasPenilaian({
      data: { tugas: { pembilang: 0, penyebut: 0, persen: null }, penilaian: { pembilang: 0, penyebut: 0, persen: null }, per_guru: [] },
      meta: {},
    });
    assert.equal(isi.keadaan, 'tanpa_guru');
  });

  it('cakupan ikut dibawa tanpa nama', () => {
    const isi = susunTugasPenilaian({ data, meta: { cakupan_tidak_terverifikasi: { rincian: [{ alasan: 'PENILAIAN_TANPA_CATATAN', jumlah: 2 }] } } });
    assert.equal(isi.cakupan.length, 1);
    assert.doesNotMatch(JSON.stringify(isi.cakupan), /Aisyah/);
  });
});

describe('rentang "Semester ini"', () => {
  const HARI = '2026-12-15';
  it('dari awal semester aktif sampai hari ini, hanya bila sah (tanggal ada dan tidak lebih dari 100 hari)', () => {
    assert.deepEqual(rentangSemester([{ is_aktif: false, tanggal_mulai: '2026-01-01' }, { is_aktif: true, tanggal_mulai: '2026-10-01' }], HARI), { dari: '2026-10-01', sampai: HARI });
    assert.equal(rentangSemester([{ is_aktif: true, tanggal_mulai: '2026-07-13' }], HARI), null, 'lebih dari 100 hari: tidak dibuat setengah-setengah');
    assert.equal(rentangSemester([{ is_aktif: true, label: 'Ganjil 2026/2027' }], HARI), null, 'tanpa tanggal awal');
    assert.equal(rentangSemester([{ is_aktif: true, tanggal_mulai: '2027-01-01' }], HARI), null, 'belum mulai');
    assert.equal(rentangSemester(null, HARI), null);
  });
});
