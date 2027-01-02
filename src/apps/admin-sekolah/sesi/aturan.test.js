// Aturan murni halaman Sesi Mengajar: pemetaan kontrak v1.2, status, hitungan, saringan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KEADAAN, OPSI_STATUS, SARINGAN_AWAL, hitungStatus, jumlahSaringanAktif, labelSesi, labelTidakHadir, opsiGuru, opsiKelas, opsiMapel, cocokStatus, teksPengganti,
  petakanDaftar, petakanIngatkan, petakanRincian, petakanSesi, ringkasPengganti, rupaStatus, saringLingkup, saringSesi,
  semuaSudahDiisi,
} from './aturan.js';

const RPL = { id: 1, nama: 'X RPL 1', jurusan: 'RPL' };
const SRI = { pegawai_id: 9, nama: 'Sri Wahyuni, S.Pd.' };

const baris = (ubah = {}) => ({
  sesi_id: 's1', jadwal_ids: ['s1', 's2'], jam_mulai: '07:00', jam_selesai: '08:30', jam_ke_awal: 1, jam_ke_akhir: 2,
  kelas: RPL, mapel: { id: 3, nama: 'Matematika' }, guru: SRI, status: 'belum_diisi', hadir: null, total: null,
  jurnal_terisi: false, wajib_isi: true, diingatkan_pada: null, bisa_diingatkan: true, boleh_lagi_pada: null,
  ...ubah,
});

const meta = (ubah = {}) => ({
  tanggal: '2027-01-25', hari_ini: '2027-01-25', zona: 'Asia/Jakarta', zona_label: 'WIB', jam_server: '11:30',
  keadaan: 'ada', keterangan_libur: null, sumber: 'jadwal', diperbarui_pada: '2027-01-25T04:30:00.000Z',
  jeda: [{ nama: 'Istirahat', jam_mulai: '10:00', jam_selesai: '10:15' }],
  ...ubah,
});

const daftar = (data, ubahMeta) => petakanDaftar({ status: 'success', data, meta: meta(ubahMeta) });

describe('pemetaan kontrak', () => {
  it('satu baris blok menjadi model tampil dengan id utuh', () => {
    assert.deepEqual(petakanSesi(baris()), {
      sesiId: 's1', jadwalIds: ['s1', 's2'], jamMulai: '07:00', jamSelesai: '08:30', jamKeAwal: 1, jamKeAkhir: 2,
      kelas: { id: 1, nama: 'X RPL 1', jurusan: 'RPL' }, mapel: { id: 3, nama: 'Matematika' },
      guru: { pegawaiId: 9, nama: 'Sri Wahyuni, S.Pd.', alasan: null }, status: 'belum_diisi', hadir: null, total: null,
      jurnalTerisi: false, wajibIsi: true, diLuarKewajiban: false, diingatkanPada: null, bisaDiingatkan: true,
      bolehLagiPada: null,
    });
  });

  it('guru null, jurusan null, dan alasan berhalangan dipertahankan', () => {
    assert.equal(petakanSesi(baris({ guru: null })).guru, null);
    assert.equal(petakanSesi(baris({ kelas: { id: 2, nama: 'VII A', jurusan: null } })).kelas.jurusan, null);
    const sakit = petakanSesi(baris({ status: 'guru_berhalangan', guru: { ...SRI, alasan: 'sakit' }, wajib_isi: false }));
    assert.equal(sakit.guru.alasan, 'sakit');
    assert.equal(sakit.wajibIsi, false);
  });

  it('hadir 0 tetap 0, bidang kosong tetap null, dan bendera hanya true bila persis true', () => {
    const s = petakanSesi(baris({ hadir: 0, total: 30, bisa_diingatkan: undefined, di_luar_kewajiban: true }));
    assert.equal(s.hadir, 0);
    assert.equal(s.total, 30);
    assert.equal(s.bisaDiingatkan, false);
    assert.equal(s.diLuarKewajiban, true);
  });

  it('meta dipetakan beserta jeda, zona, dan jam server', () => {
    const { meta: m } = daftar([baris()]);
    assert.deepEqual(m, {
      tanggal: '2027-01-25', hariIni: '2027-01-25', zona: 'Asia/Jakarta', zonaLabel: 'WIB', jamServer: '11:30',
      keadaan: 'ada', keteranganLibur: null, sumber: 'jadwal', diperbaruiPada: '2027-01-25T04:30:00.000Z',
      jeda: [{ nama: 'Istirahat', jamMulai: '10:00', jamSelesai: '10:15' }],
    });
  });

  it('keempat keadaan diterima; selain "ada" daftarnya kosong', () => {
    assert.deepEqual(KEADAAN, ['ada', 'libur', 'belum_ada_jadwal', 'tanpa_sesi']);
    for (const keadaan of KEADAAN) {
      const hasil = daftar([baris()], { keadaan });
      assert.equal(hasil.meta.keadaan, keadaan);
      assert.equal(hasil.daftar.length, keadaan === 'ada' ? 1 : 0, keadaan);
    }
    assert.equal(daftar([], { keadaan: 'libur', keterangan_libur: 'Isra Mikraj' }).meta.keteranganLibur, 'Isra Mikraj');
  });

  it('jawaban yang bentuknya lain ditolak (null)', () => {
    for (const badan of [
      null, {}, { data: {} }, { data: [] }, { data: [], meta: {} }, { data: [], meta: meta({ keadaan: 'entah' }) },
      { data: [], meta: meta({ tanggal: '2027-02-30' }) }, { data: [], meta: meta({ hari_ini: undefined }) },
    ]) assert.equal(petakanDaftar(badan), null, JSON.stringify(badan));
  });

  it('rincian menambah isian, ketidakhadiran, jurnal, dan pengingat', () => {
    const { rincian, meta: m } = petakanRincian({
      data: {
        ...baris({ status: 'sudah_diisi', hadir: 29, total: 30 }),
        diisi_pada: '2027-01-25T00:12:00.000Z', diisi_oleh: 'Sri Wahyuni, S.Pd.', terlambat: 1,
        tidak_hadir: [{ nama: 'Bunga Lestari', status: 'sakit' }, { nama: 'Rafi', status: 'lainnya', keterangan: 'Dispensasi' }],
        jurnal: { materi: 'Persamaan', catatan: 'Latihan' },
        pengingat: [{ pada: '2027-01-25T02:12:00.000Z', oleh: 'Ratna' }],
      },
    });
    assert.equal(m, null, 'rincian tanpa meta');
    assert.equal(rincian.sesiId, 's1');
    assert.equal(rincian.diisiOleh, 'Sri Wahyuni, S.Pd.');
    assert.equal(rincian.terlambat, 1);
    assert.deepEqual(rincian.tidakHadir.map(labelTidakHadir), ['Sakit', 'Dispensasi']);
    assert.deepEqual(rincian.jurnal, { materi: 'Persamaan', catatan: 'Latihan' });
    assert.deepEqual(rincian.pengingat, [{ pada: '2027-01-25T02:12:00.000Z', oleh: 'Ratna' }]);
  });

  it('rincian tanpa jurnal dan tanpa daftar tetap aman; bukan sesi ditolak', () => {
    const { rincian } = petakanRincian({ data: baris({ jurnal: null }), meta: meta() });
    assert.equal(rincian.jurnal, null);
    assert.deepEqual(rincian.tidakHadir, []);
    assert.deepEqual(rincian.pengingat, []);
    assert.equal(rincian.diisiOleh, null);
    assert.equal(petakanRincian({ data: [] }), null);
    assert.equal(petakanRincian({}), null);
  });

  it('label ketidakhadiran', () => {
    assert.equal(labelTidakHadir({ status: 'izin' }), 'Izin');
    assert.equal(labelTidakHadir({ status: 'tanpa_keterangan' }), 'Tanpa keterangan');
    assert.equal(labelTidakHadir({ status: 'lainnya', keterangan: null }), 'Lainnya');
  });

  it('jawaban pengingat: terbungkus atau tidak; tanpa diantrekan dianggap belum pasti', () => {
    const isi = { diantrekan: true, dikirim_pada: 'a', boleh_lagi_pada: 'b' };
    const harapan = { dikirimPada: 'a', bolehLagiPada: 'b' };
    assert.deepEqual(petakanIngatkan(isi), harapan);
    assert.deepEqual(petakanIngatkan({ status: 'success', data: isi }), harapan);
    assert.equal(petakanIngatkan({ data: {} }), null);
    assert.equal(petakanIngatkan('ok'), null);
  });
});

describe('status', () => {
  it('enam status punya label dan jenis; berhalangan sama rupa dengan nonaktif', () => {
    const rupa = Object.fromEntries(['sudah_diisi', 'belum_diisi', 'berlangsung', 'belum_mulai', 'guru_nonaktif', 'guru_berhalangan']
      .map((s) => [s, [rupaStatus(s).label, rupaStatus(s).jenis]]));
    assert.deepEqual(rupa, {
      sudah_diisi: ['Sudah diisi', 'diisi'],
      belum_diisi: ['Belum diisi', 'lewat'],
      berlangsung: ['Berlangsung', 'berlangsung'],
      belum_mulai: ['Belum mulai', 'menunggu'],
      guru_nonaktif: ['Guru nonaktif', 'nonaktif'],
      guru_berhalangan: ['Guru izin atau sakit', 'nonaktif'],
    });
    assert.deepEqual(rupaStatus('baru'), { label: 'Status tidak dikenal', jenis: 'nonaktif' });
  });

  it('label satu sesi: guru berhalangan disebut menurut guru.alasan', () => {
    assert.equal(labelSesi('guru_berhalangan', 'sakit'), 'Guru sakit');
    // Waka tidak menerima alasan: jenisnya tidak diketahui, jadi tidak ditebak "izin".
    for (const kosong of [null, undefined, '']) assert.equal(labelSesi('guru_berhalangan', kosong), 'Guru izin atau sakit');
    assert.equal(labelSesi('guru_berhalangan', 'Sakit'), 'Guru sakit');
    for (const alasan of ['izin', 'Izin', 'cuti']) assert.equal(labelSesi('guru_berhalangan', alasan), 'Guru izin');
    assert.equal(labelSesi('guru_nonaktif', 'sakit'), 'Guru nonaktif');
    assert.equal(labelSesi('belum_diisi'), 'Belum diisi');
  });
});

const campur = () => daftar([
  baris({ sesi_id: 'a', status: 'sudah_diisi', hadir: 30, total: 30 }),
  baris({ sesi_id: 'b', kelas: { id: 2, nama: 'XI RPL 1', jurusan: 'RPL' }, status: 'belum_diisi', guru: { pegawai_id: 10, nama: 'Élise Maharani, M.Pd.' }, mapel: { id: 4, nama: 'Bahasa Indonesia' } }),
  baris({ sesi_id: 'c', kelas: { id: 3, nama: 'XII AKL 1', jurusan: 'AKL' }, status: 'guru_nonaktif', guru: { pegawai_id: 11, nama: 'Reza Mahendra, S.Sn.' }, mapel: { id: 5, nama: 'Seni Budaya' } }),
  baris({ sesi_id: 'd', kelas: { id: 4, nama: 'VII A', jurusan: null }, status: 'guru_berhalangan', guru: { ...SRI, alasan: 'izin' } }),
  baris({ sesi_id: 'e', status: 'berlangsung', guru: null, jam_mulai: '10:15', jam_selesai: '11:45' }),
  baris({ sesi_id: 'f', status: 'belum_mulai', jam_mulai: '13:00', jam_selesai: '14:30' }),
]).daftar;

const ids = (l) => l.map((s) => s.sesiId);

describe('hitungan', () => {
  it('enam status dan jumlahnya', () => {
    assert.deepEqual(hitungStatus(campur()), {
      sudah_diisi: 1, belum_diisi: 1, berlangsung: 1, belum_mulai: 1, guru_nonaktif: 1, guru_berhalangan: 1, total: 6,
    });
    assert.equal(hitungStatus([]).total, 0);
  });

  it('spanduk pengganti: jumlah sesi, dan guru berbeda per sebab', () => {
    const lain = { ...SRI, pegawai_id: 77, nama: 'Intan Permatasari, S.Pd.', alasan: 'sakit' };
    const campuran = daftar([
      baris({ sesi_id: 'x', status: 'guru_nonaktif' }),
      baris({ sesi_id: 'y', status: 'guru_nonaktif' }),
      baris({ sesi_id: 'z', status: 'guru_berhalangan', guru: lain }),
      baris({ sesi_id: 'w', status: 'guru_berhalangan', guru: { ...lain, pegawai_id: 78 } }),
      baris({ sesi_id: 'v', status: 'belum_diisi' }),
    ]).daftar;
    assert.deepEqual(ringkasPengganti(campuran), { jumlah: 4, nonaktif: { sesi: 2, guru: 1 }, berhalangan: { sesi: 2, guru: 2 } });
    assert.deepEqual(ringkasPengganti([]), { jumlah: 0, nonaktif: { sesi: 0, guru: 0 }, berhalangan: { sesi: 0, guru: 0 } });
    assert.deepEqual(ringkasPengganti(daftar([baris({ status: 'guru_nonaktif', guru: null })]).daftar).nonaktif, { sesi: 1, guru: 0 });
  });

  it('semua diisi: tidak ada yang belum diisi dan tidak ada yang berlangsung', () => {
    assert.equal(semuaSudahDiisi(campur()), false);
    assert.equal(semuaSudahDiisi(daftar([baris({ status: 'sudah_diisi' }), baris({ sesi_id: 'm', status: 'belum_mulai' })]).daftar), true);
    assert.equal(semuaSudahDiisi([]), false);
  });
});

describe('saringan', () => {
  it('bawaan "Belum diisi dan berlangsung" ikut memuat guru nonaktif dan berhalangan', () => {
    assert.deepEqual(SARINGAN_AWAL, { kelasId: '', guruId: '', mapelId: '', status: 'butuh' });
    assert.deepEqual(ids(saringSesi(campur(), SARINGAN_AWAL)), ['b', 'c', 'd', 'e']);
  });

  it('memakai id (teks maupun angka), bukan nama', () => {
    const l = campur();
    const semua = { ...SARINGAN_AWAL, status: 'semua' };
    assert.deepEqual(ids(saringSesi(l, { ...semua, kelasId: '2' })), ['b']);
    assert.deepEqual(ids(saringSesi(l, { ...semua, guruId: '9' })), ['a', 'd', 'f']);
    assert.deepEqual(ids(saringSesi(l, { ...semua, mapelId: 5 })), ['c']);
    assert.deepEqual(ids(saringSesi(l, { ...semua, kelasId: 'X RPL 1' })), []);
  });

  it('per status, dan lingkup tanpa status untuk hitungan kartu', () => {
    const l = campur();
    assert.deepEqual(ids(saringSesi(l, { ...SARINGAN_AWAL, status: 'guru_berhalangan' })), ['d']);
    assert.equal(saringSesi(l, { ...SARINGAN_AWAL, status: 'semua' }).length, 6);
    assert.deepEqual(ids(saringLingkup(l, { ...SARINGAN_AWAL, guruId: '9', status: 'belum_diisi' })), ['a', 'd', 'f']);
  });

  it('"Menunggu pengganti" menggabungkan guru nonaktif dan berhalangan', () => {
    const l = daftar([
      baris({ sesi_id: 'n', status: 'guru_nonaktif' }), baris({ sesi_id: 'h', status: 'guru_berhalangan' }),
      baris({ sesi_id: 'b', status: 'belum_diisi' }),
    ]).daftar;
    assert.deepEqual(ids(saringSesi(l, { ...SARINGAN_AWAL, status: 'menunggu_pengganti' })), ['n', 'h']);
  });

  it('opsi status berurutan menurut rancangan', () => {
    assert.deepEqual(OPSI_STATUS.map((o) => [o.nilai, o.teks]), [
      ['butuh', 'Belum diisi dan berlangsung'], ['semua', 'Semua status'], ['belum_diisi', 'Belum diisi'],
      ['berlangsung', 'Berlangsung'], ['sudah_diisi', 'Sudah diisi'], ['belum_mulai', 'Belum mulai'],
      ['menunggu_pengganti', 'Menunggu pengganti'], ['guru_nonaktif', 'Guru nonaktif'], ['guru_berhalangan', 'Guru izin atau sakit'],
    ]);
  });

  it('jumlah saringan aktif untuk tautan "Atur ulang"', () => {
    assert.equal(jumlahSaringanAktif(SARINGAN_AWAL), 0);
    assert.equal(jumlahSaringanAktif({ kelasId: '1', guruId: '', mapelId: '2', status: 'semua' }), 3);
  });

  it('opsi kelas, guru, dan mapel unik menurut id, terurut, tanpa guru kosong', () => {
    const l = campur();
    assert.deepEqual(opsiKelas(l), [
      { nilai: '3', teks: 'XII AKL 1', jurusan: 'AKL' },
      { nilai: '1', teks: 'X RPL 1', jurusan: 'RPL' },
      { nilai: '2', teks: 'XI RPL 1', jurusan: 'RPL' },
      { nilai: '4', teks: 'VII A', jurusan: null },
    ]);
    assert.deepEqual(opsiGuru(l), [
      { nilai: '10', teks: 'Élise Maharani, M.Pd.', sub: 'Bahasa Indonesia' },
      { nilai: '11', teks: 'Reza Mahendra, S.Sn.', sub: 'nonaktif' },
      { nilai: '9', teks: 'Sri Wahyuni, S.Pd.', sub: 'Matematika' },
    ]);
    assert.deepEqual(opsiMapel(l).map((o) => [o.nilai, o.teks]), [['4', 'Bahasa Indonesia'], ['3', 'Matematika'], ['5', 'Seni Budaya']]);
  });

  it('guru ditandai nonaktif bila salah satu sesinya nonaktif, apa pun urutan barisnya', () => {
    const l = daftar([baris({ sesi_id: 'p', status: 'sudah_diisi' }), baris({ sesi_id: 'q', status: 'guru_nonaktif' })]).daftar;
    assert.deepEqual(opsiGuru(l).map((o) => o.sub), ['nonaktif']);
  });
});

describe('penunjukan pengganti pada sesi', () => {
  const tunjuk = (lengkap, ...nama) => ({ penggantian: { lengkap, pengganti: nama.map((n, i) => ({ pegawai_id: 40 + i, nama: n, jadwal_ids: ['s1'] })) } });
  const izin = (id, ubah = {}) => baris({ sesi_id: id, status: 'guru_berhalangan', ...ubah });

  it('dipetakan bila ada; server lama atau tanpa penunjukan tidak menambah apa pun', () => {
    assert.deepEqual(petakanSesi(baris(tunjuk(false, 'Budi', 'Sari'))).penggantian, {
      lengkap: false, pengganti: [{ pegawaiId: 40, nama: 'Budi' }, { pegawaiId: 41, nama: 'Sari' }],
    });
    for (const ubah of [{}, { penggantian: null }, { penggantian: { lengkap: true, pengganti: [] } }]) {
      assert.equal('penggantian' in petakanSesi(baris(ubah)), false);
    }
  });

  it('teks pengganti menyebut semua nama dan jam yang belum berpengganti', () => {
    assert.equal(teksPengganti(petakanSesi(izin('a', tunjuk(true, 'Budi')))), 'Pengganti: Budi');
    assert.equal(teksPengganti(petakanSesi(izin('a', tunjuk(false, 'Budi', 'Sari')))), 'Pengganti: Budi, Sari (sebagian jam belum berpengganti)');
    assert.equal(teksPengganti(petakanSesi(baris())), '');
    assert.equal(teksPengganti(petakanSesi(baris({ status: 'belum_diisi', ...tunjuk(true, 'Budi') }))), '');
  });

  it('"Menunggu pengganti" tidak memuat sesi yang penunjukannya lengkap', () => {
    const { daftar: sesi } = daftar([
      izin('a'), izin('b', tunjuk(true, 'Budi')), izin('c', tunjuk(false, 'Budi')),
      baris({ sesi_id: 'd', status: 'guru_nonaktif', ...tunjuk(true, 'Sari') }),
    ]);
    assert.deepEqual(sesi.filter((s) => cocokStatus(s, 'menunggu_pengganti')).map((s) => s.sesiId), ['a', 'c']);
    assert.deepEqual(ringkasPengganti(sesi), { jumlah: 2, nonaktif: { sesi: 0, guru: 0 }, berhalangan: { sesi: 2, guru: 1 } });
    // Status sesi sendiri tidak berubah.
    assert.equal(sesi.filter((s) => cocokStatus(s, 'guru_berhalangan')).length, 3);
  });

  it('server baru menandai jam sebagian dan server lama tetap memakai status asal', () => {
    const baru = petakanSesi(baris({ sesi_id: 'baru', status: 'belum_diisi', wajib_isi: true, menunggu_pengganti: true, ...tunjuk(false, 'Budi', 'Sari') }));
    const lama = petakanSesi(izin('lama', { guru: { ...SRI, alasan: 'izin' }, ...tunjuk(false, 'Budi') }));
    const selesai = petakanSesi(baris({ menunggu_pengganti: false, status: 'guru_berhalangan' }));
    assert.equal(labelSesi(baru.status, baru.guru.alasan, baru.penggantian), 'Belum diisi (pengganti: Budi, Sari)');
    assert.equal(labelSesi(lama.status, lama.guru.alasan, lama.penggantian), 'Guru izin');
    assert.equal(labelSesi('berlangsung', null, baru.penggantian), 'Berlangsung');
    assert.equal(teksPengganti(baru), 'Sebagian jam belum berpengganti');
    assert.deepEqual([baru, lama, selesai].filter((s) => cocokStatus(s, 'menunggu_pengganti')).map((s) => s.sesiId), ['baru', 'lama']);
    assert.equal(ringkasPengganti([baru, lama, selesai]).jumlah, 2);
    assert.equal(ringkasPengganti([baru]).sebabTidakDiketahui, true);
  });

  it('meta.menunggu_pengganti dipakai sebagai jumlah; tanpa kunci itu dihitung sendiri', () => {
    assert.equal(daftar([izin('a')], { menunggu_pengganti: 3 }).meta.menungguPengganti, 3);
    assert.equal('menungguPengganti' in daftar([izin('a')]).meta, false);
    const sesi = daftar([izin('a')]).daftar;
    assert.equal(ringkasPengganti(sesi, 3).jumlah, 3);
    assert.equal(ringkasPengganti(sesi, null).jumlah, 1);
    assert.equal(ringkasPengganti(sesi, undefined).jumlah, 1);
  });
});
