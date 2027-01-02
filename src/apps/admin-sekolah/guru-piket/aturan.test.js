import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LABEL_FASE, LABEL_PERAN, LABEL_SEBAB_BATAL, LABEL_STATUS, badanPiket, badanTunjuk, batasTunjuk, bisaDiubah, galatAlasan, galatRentang, galatTanggalTunjuk,
  guruHari, hariIso, jamGuru, keteranganKandidat, label, labelAlasan, labelPelaku, penggantiPerSesi, rentangJam, tambahHari, teksJadwalPiket,
  teksKosongPerlu, urutkanPenggantian, urutkanPiket,
  validasiPiket, validasiTunjuk,
} from './aturan.js';
import { berhalanganHariIni, denganTitik, hariSekolah, papanMinggu, sudahDiJadwal } from './aturan.js';

const HARI_INI = '2026-12-21'; // Senin

describe('tanggal', () => {
  it('hari ISO', () => {
    assert.equal(hariIso('2026-12-21'), 1);
    assert.equal(hariIso('2026-12-27'), 7);
  });

  it('rentang daftar paling lama 31 hari dengan kedua ujung dihitung', () => {
    assert.equal(galatRentang(HARI_INI, HARI_INI), '');
    assert.equal(galatRentang(HARI_INI, tambahHari(HARI_INI, 30)), '');
    assert.match(galatRentang(HARI_INI, tambahHari(HARI_INI, 31)), /31 hari/);
    assert.match(galatRentang(tambahHari(HARI_INI, 1), HARI_INI), /sesudah/);
    assert.match(galatRentang('', HARI_INI), /Isi tanggal/);
    assert.match(galatRentang('2026-02-30', HARI_INI), /Isi tanggal/);
  });

  it('tanggal tunjuk dari hari ini sampai 14 hari ke depan', () => {
    assert.deepEqual(batasTunjuk(HARI_INI), { min: HARI_INI, max: '2027-01-04' });
    assert.equal(galatTanggalTunjuk(HARI_INI, HARI_INI), '');
    assert.equal(galatTanggalTunjuk('2027-01-04', HARI_INI), '');
    assert.match(galatTanggalTunjuk('2027-01-05', HARI_INI), /14 hari/);
    assert.match(galatTanggalTunjuk('2026-12-20', HARI_INI), /14 hari/);
    assert.equal(galatTanggalTunjuk('', HARI_INI), 'Pilih tanggal.');
  });
});

describe('jam pelajaran dan penggantian', () => {
  const baris = [
    { id: 'b', hari: 'Selasa', waktu: '08:00 - 08:40' },
    { id: 'a', hari: 'Selasa', waktu: '07:00 - 07:40' },
    { id: 'c', hari: 'Senin', waktu: '07:00 - 07:40' },
  ];
  const sesiServer = (pegawaiId, ids, ubah = {}) => ({
    jadwal_ids: ids, jam_mulai: '10:00', jam_selesai: '11:20', kelas: { nama: 'IX C' }, mapel: { nama: 'IPA' },
    guru: { pegawai_id: pegawaiId }, ...ubah,
  });

  it('jam menurut sesi server untuk guru itu, rinciannya dari jadwal guru, urut jam', () => {
    const sesi = [sesiServer(7, ['b', 'a']), sesiServer(8, ['c']), sesiServer(7, ['z'], { guru: null })];
    assert.deepEqual(jamGuru(sesi, '7', baris), [baris[1], baris[0]]);
    assert.deepEqual(jamGuru(sesi, '', baris), []);
    assert.deepEqual(jamGuru(undefined, '7', baris), []);
  });

  it('jam yang tidak ada di jadwal guru tetap tampil dengan keterangan sesinya', () => {
    assert.deepEqual(jamGuru([sesiServer(7, ['x'])], '7', baris), [
      { id: 'x', kelas: 'IX C', mata_pelajaran: 'IPA', waktu: '10:00 - 11:20' },
    ]);
  });

  it('satu blok tanpa rincian per jam: tiap jam diberi urutannya dalam blok', () => {
    const hasil = jamGuru([sesiServer(7, ['x', 'y'])], '7', []);
    assert.deepEqual(hasil.map((j) => [j.id, j.waktu, j.bagian]), [
      ['x', '10:00 - 11:20', 'jam 1 dari 2'], ['y', '10:00 - 11:20', 'jam 2 dari 2'],
    ]);
    // Blok panjang tetap urut menurut jam, bukan menurut teks urutannya.
    const banyak = Array.from({ length: 11 }, (_, i) => `n${i + 1}`);
    assert.deepEqual(jamGuru([sesiServer(7, banyak)], '7', []).map((j) => j.id), banyak);
  });

  it('jam dari baris "Perlu pengganti" ikut walau tidak ada pada sesi, tanpa ganda', () => {
    assert.deepEqual(jamGuru([sesiServer(7, ['a'])], '7', baris, ['a', 'c', 'hilang']).map((j) => j.id), ['a', 'c']);
  });

  it('penanda sesi hanya untuk penggantian aktif guru itu pada tanggal itu', () => {
    const asal = { pegawai_id: 7 };
    const daftar = [
      { status: 'DIKONFIRMASI', tanggal: HARI_INI, guru_asal: asal, jadwal_ids: ['a', 'b'], pengganti: { nama: 'Sari' } },
      { status: 'DIBATALKAN', tanggal: HARI_INI, guru_asal: asal, jadwal_ids: ['c'], pengganti: { nama: 'Budi' } },
      { status: 'DIKONFIRMASI', tanggal: '2026-12-22', guru_asal: asal, jadwal_ids: ['d'], pengganti: { nama: 'Tono' } },
      // Jam yang guru terjadwalnya sudah berganti: server menutup penggantian lama saat ada penunjukan baru.
      { status: 'DIKONFIRMASI', tanggal: HARI_INI, guru_asal: { pegawai_id: 8 }, jadwal_ids: ['e'], pengganti: { nama: 'Wati' } },
    ];
    assert.deepEqual([...penggantiPerSesi(daftar, HARI_INI, '7')], [['a', 'Sari'], ['b', 'Sari']]);
    assert.deepEqual([...penggantiPerSesi(daftar, HARI_INI, '')], []);
  });

  it('ganti dan batalkan hanya selagi aktif, belum diisi, dan belum lewat', () => {
    const dasar = { status: 'DIKONFIRMASI', tanggal: HARI_INI, terisi: false };
    assert.equal(bisaDiubah(dasar, HARI_INI), true);
    assert.equal(bisaDiubah({ ...dasar, fase: 'BERJALAN' }, HARI_INI), true);
    assert.equal(bisaDiubah({ ...dasar, status: 'DIBATALKAN' }, HARI_INI), false);
    assert.equal(bisaDiubah({ ...dasar, terisi: true }, HARI_INI), false);
    assert.equal(bisaDiubah({ ...dasar, fase: 'TERISI' }, HARI_INI), false);
    assert.equal(bisaDiubah({ ...dasar, fase: 'TIDAK_TERISI' }, HARI_INI), false);
    assert.equal(bisaDiubah({ ...dasar, tanggal: '2026-12-20' }, HARI_INI), false);
  });

  it('peran pemilih dan sebab batal: WAKA punya label, nilai tak dikenal seperti ADMIN', () => {
    assert.equal(labelPelaku(LABEL_PERAN, 'WAKA'), 'Waka Kurikulum');
    assert.equal(labelPelaku(LABEL_SEBAB_BATAL, 'WAKA'), 'Dibatalkan Waka Kurikulum');
    assert.equal(labelPelaku(LABEL_PERAN, 'NILAI_BARU'), 'Admin sekolah');
    assert.equal(labelPelaku(LABEL_SEBAB_BATAL, 'constructor'), 'Dibatalkan admin sekolah');
    assert.equal(labelPelaku(LABEL_SEBAB_BATAL, 'JADWAL_BERUBAH'), 'Jadwal pelajaran berubah');
  });

  it('nilai yang tidak dikirim atau tidak dikenal tidak dikarang', () => {
    assert.equal(label(LABEL_STATUS, 'DIKONFIRMASI'), 'Dikonfirmasi');
    assert.equal(label(LABEL_FASE, undefined), '-');
    assert.equal(label(LABEL_FASE, 'BARU'), '-');
    assert.equal(rentangJam({ jam_mulai: '07:00:00', jam_selesai: '08:20:00' }), '07:00 sampai 08:20');
    assert.equal(rentangJam({}), '- sampai -');
    assert.equal(keteranganKandidat({ jam_hari_ini: 0, beban_penggantian: 2, sama_mapel: true }), '0 jam mengajar, 2 penggantian');
    assert.equal(keteranganKandidat({ sama_mapel: false }), '');
  });
});

describe('isian tunjuk pengganti', () => {
  const isian = {
    tanggal: HARI_INI, guruId: '7', sesi: ['a'], penggantiId: '9', berizin: true, alasan: '',
  };

  it('guru berizin boleh tanpa alasan; badan hanya berisi kunci kontrak, tanpa jenis alasan', () => {
    assert.deepEqual(validasiTunjuk(isian, HARI_INI), {});
    assert.deepEqual(badanTunjuk(isian), { tanggal: HARI_INI, jadwal_pelajaran_ids: ['a'], pengganti_pegawai_id: 9 });
    assert.match(galatAlasan(true, 'a'.repeat(301)), /paling banyak 300/);
  });

  it('alasan yang diisi tetap paling sedikit 5 karakter, berizin atau belum diketahui', () => {
    for (const berizin of [true, undefined]) {
      assert.equal(galatAlasan(berizin, ' abcd '), 'Alasan paling sedikit 5 karakter, atau dikosongkan.');
      assert.equal(galatAlasan(berizin, 'abcde'), '');
      assert.equal(galatAlasan(berizin, '   '), '');
    }
  });

  it('guru tidak berizin wajib beralasan 5 sampai 300 karakter', () => {
    assert.match(galatAlasan(false, '  abcd  '), /wajib/);
    assert.equal(galatAlasan(false, 'abcde'), '');
    assert.match(galatAlasan(false, 'a'.repeat(301)), /300/);
    assert.match(validasiTunjuk({ ...isian, berizin: false }, HARI_INI).alasan, /wajib/);
    assert.equal(badanTunjuk({ ...isian, berizin: false, alasan: '  Rapat dinas  ' }).alasan, 'Rapat dinas');
  });

  it('keadaan guru belum diketahui (server lama): web tidak mewajibkan alasan', () => {
    assert.equal(galatAlasan(undefined, ''), '');
    assert.deepEqual(validasiTunjuk({ ...isian, berizin: undefined }, HARI_INI), {});
  });

  it('isian kosong menyebut tiap bidang; jam lebih dari 12 ditolak', () => {
    const galat = validasiTunjuk({ tanggal: '', guruId: '', sesi: [], penggantiId: '', alasan: '' }, HARI_INI);
    assert.deepEqual(Object.keys(galat), ['tanggal', 'guru', 'sesi', 'pengganti']);
    const banyak = Array.from({ length: 13 }, (_, i) => `s${i}`);
    assert.match(validasiTunjuk({ ...isian, sesi: banyak }, HARI_INI).sesi, /12/);
  });
});

describe('label izin dan teks kosong', () => {
  it('jenis izin yang terisi menang; tanpa itu menurut alasan_jenis', () => {
    assert.equal(labelAlasan('IZIN', 'Sakit'), 'Sakit');
    assert.equal(labelAlasan('IZIN', 'Izin'), 'Izin');
    assert.equal(labelAlasan('IZIN', null), 'Izin');
    assert.equal(labelAlasan('IZIN', undefined), 'Izin');
    assert.equal(labelAlasan('BERHALANGAN', null), 'Tanpa izin (mendadak)');
    assert.equal(labelAlasan('BERHALANGAN', 'Sakit'), 'Sakit');
    assert.equal(labelAlasan('BERHALANGAN', 'Izin'), 'Izin');
    assert.equal(labelAlasan(undefined, 'Sakit'), 'Sakit');
    assert.equal(labelAlasan(undefined, null), '-');
    assert.equal(labelAlasan('BARU', null), '-');
  });

  it('tiap alasan kosong punya teksnya; yang tidak dikenal memakai teks TIDAK_PERLU', () => {
    const baku = teksKosongPerlu('TIDAK_PERLU');
    assert.match(teksKosongPerlu('TIDAK_ADA_SEMESTER').judul, /semester aktif/);
    assert.match(teksKosongPerlu('LIBUR').judul, /libur/i);
    // Kosong tidak boleh berbunyi "semua aman": pengganti yang sudah ditunjuk bisa saja tidak tersedia.
    assert.equal(baku.judul, 'Tidak ada jam yang belum ditunjuk penggantinya');
    assert.doesNotMatch(`${baku.judul} ${baku.keterangan}`, /Tidak ada yang perlu|semua/i);
    assert.deepEqual(teksKosongPerlu('LAINNYA'), baku);
    assert.deepEqual(teksKosongPerlu(null), baku);
    assert.deepEqual(teksKosongPerlu('toString'), baku);
  });
});

describe('jadwal piket', () => {
  const dasar = { pegawaiId: '7', jenis: 'mingguan', hari: '1', tanggal: '', catatan: '' };

  it('badan memuat tepat satu dari hari_iso atau tanggal', () => {
    assert.deepEqual(badanPiket({ ...dasar, tanggal: '2026-12-22' }), { pegawai_id: 7, hari_iso: 1 });
    assert.deepEqual(badanPiket({ ...dasar, jenis: 'tanggal', tanggal: '2026-12-22', catatan: ' Gerbang ' }), {
      pegawai_id: 7, tanggal: '2026-12-22', catatan: 'Gerbang',
    });
  });

  it('isian diperiksa sebelum dikirim', () => {
    assert.deepEqual(validasiPiket(dasar, HARI_INI), {});
    assert.deepEqual(Object.keys(validasiPiket({ ...dasar, pegawaiId: '', hari: '' }, HARI_INI)), ['pegawai', 'hari']);
    assert.equal(validasiPiket({ ...dasar, jenis: 'tanggal', tanggal: '2026-12-20' }, HARI_INI).tanggal, 'Tanggal sudah lewat.');
    assert.match(validasiPiket({ ...dasar, catatan: 'a'.repeat(201) }, HARI_INI).catatan, /200/);
  });

  it('mingguan tampil dulu menurut hari, lalu tanggal; teks jadwalnya', () => {
    const urut = urutkanPiket([
      { nama: 'Z', hari_iso: null, tanggal: '2026-12-22' },
      { nama: 'B', hari_iso: 3, tanggal: null },
      { nama: 'A', hari_iso: 3, tanggal: null },
      { nama: 'C', hari_iso: 1, tanggal: null },
    ]);
    assert.deepEqual(urut.map((i) => i.nama), ['C', 'A', 'B', 'Z']);
    assert.equal(teksJadwalPiket(urut[0]), 'Setiap Senin');
    assert.equal(teksJadwalPiket(urut[3]), 'Selasa, 22 Des 2026');
    assert.equal(teksJadwalPiket({}), '-');
  });
});

describe('urutan penggantian', () => {
  const urutKelas = (...kelas) => urutkanPenggantian(
    kelas.map((k) => ({ tanggal: HARI_INI, jam_mulai: '07:15:00', kelas: k })),
  ).map((p) => p.kelas);

  it('pada jam yang sama, kelas urut menurut tingkat Romawi lalu rombel', () => {
    assert.deepEqual(urutKelas('IX A', 'IX B', 'VII A', 'VIII A'), ['VII A', 'VIII A', 'IX A', 'IX B']);
    assert.deepEqual(
      urutKelas('XII', 'XI', 'X', 'IX', 'VIII', 'VII', 'VI', 'V', 'IV', 'III', 'II', 'I'),
      ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'],
    );
  });

  it('tingkat berupa angka, pemisah apa pun, dan rombel bernomor', () => {
    assert.deepEqual(urutKelas('10 A', '9B', '1 C', '12.1', '2-A'), ['1 C', '2-A', '9B', '10 A', '12.1']);
    assert.deepEqual(urutKelas('X TKJ 10', 'X TKJ 2', 'VII-B', 'VII. A', 'VIIC'), ['VII. A', 'VII-B', 'VIIC', 'X TKJ 2', 'X TKJ 10']);
  });

  it('nama tanpa tingkat di belakang, menurut abjad', () => {
    assert.deepEqual(urutKelas('Ibnu Sina', 'XII A', 'Abu Bakar', 'I A'), ['I A', 'XII A', 'Abu Bakar', 'Ibnu Sina']);
  });

  it('tanggal dan jam tetap didahulukan dari kelas', () => {
    const urut = urutkanPenggantian([
      { tanggal: '2026-12-29', jam_mulai: '07:15:00', kelas: 'VII A' },
      { tanggal: '2026-12-28', jam_mulai: '10:15:00', kelas: 'VII B' },
      { tanggal: '2026-12-28', jam_mulai: '07:15:00', kelas: 'IX A' },
    ]);
    assert.deepEqual(urut.map((p) => p.kelas), ['IX A', 'VII B', 'VII A']);
  });
});

describe('titik penutup kalimat', () => {
  it('tidak menggandakan titik sesudah nama bergelar', () => {
    assert.equal(denganTitik('Arif menggantikan Retno, S.Pd.'), 'Arif menggantikan Retno, S.Pd.');
    assert.equal(denganTitik('Arif menggantikan Retno'), 'Arif menggantikan Retno.');
    assert.equal(denganTitik('Pengganti sekarang: -'), 'Pengganti sekarang: -.');
  });
});

describe('papan minggu guru piket', () => {
  // 2026-12-24 = Kamis.
  const KAMIS = '2026-12-24';
  const p = (id, ubah) => ({ id, pegawai_id: id, nama: `Guru ${id}`, hari_iso: null, tanggal: null, catatan: null, ...ubah });
  const daftar = [
    p(1, { hari_iso: 4, berhalangan_hari_ini: 'Izin' }), p(2, { hari_iso: 4, berhalangan_hari_ini: null }),
    p(3, { hari_iso: 6 }), p(4, { tanggal: '2026-12-23' }), p(5, { tanggal: '2026-12-25' }), p(6, { tanggal: '2027-01-04' }),
  ];

  it('hari sekolah dari menu Hari; tidak diketahui bila kosong atau belum termuat', () => {
    const hari = (nama_hari, ubah) => ({ nama_hari, is_aktif: true, kategori_hari: 'KBM', tanggal_khusus: null, ...ubah });
    assert.deepEqual(hariSekolah([hari('Jumat'), hari('Senin'), hari('Sabtu', { kategori_hari: 'Libur' }), hari('Minggu', { is_aktif: false }),
      hari('Rabu', { tanggal_khusus: '2027-01-06' })]), [1, 5]);
    assert.equal(hariSekolah([]), null);
    assert.equal(hariSekolah(undefined), null);
    assert.equal(hariSekolah({ id: 'x' }), null);
  });

  it('kolom: hari sekolah ditambah hari berpiket; piket satu tanggal hanya minggu ini dan belum lewat', () => {
    const papan = papanMinggu(daftar, [1, 4], KAMIS);
    assert.deepEqual(papan.map((k) => [k.hari, k.tanggal, k.baris.map((b) => b.id)]), [
      [1, '2026-12-21', []], [4, '2026-12-24', [1, 2]], [5, '2026-12-25', [5]], [6, '2026-12-26', [3]],
    ]);
    assert.deepEqual(papanMinggu([], null, KAMIS).map((k) => k.hari), [1, 2, 3, 4, 5]);
  });

  it('peringatan berhalangan hilang bila ada piket tambahan hari ini; server lama tanpa bidang tidak memperingatkan', () => {
    assert.deepEqual(berhalanganHariIni(daftar, KAMIS), { nama: ['Guru 1'], sisa: 1 });
    assert.equal(berhalanganHariIni([...daftar, p(7, { tanggal: KAMIS, berhalangan_hari_ini: null })], KAMIS), null);
    assert.deepEqual(berhalanganHariIni([daftar[0], p(7, { tanggal: KAMIS, berhalangan_hari_ini: 'Sakit' })], KAMIS), { nama: ['Guru 1', 'Guru 7'], sisa: 0 });
    assert.equal(berhalanganHariIni([p(8, { hari_iso: 4 })], KAMIS), null);
  });

  it('guru nonaktif tidak dihitung dan piket tambahannya tidak menutup peringatan', () => {
    const izin = p(1, { hari_iso: 4, berhalangan_hari_ini: 'Sakit' });
    const nonaktif = p(2, { hari_iso: 4, pegawai_nonaktif: true });
    const tambahan = p(3, { tanggal: KAMIS, pegawai_nonaktif: true });
    assert.deepEqual(berhalanganHariIni([izin, nonaktif, tambahan], KAMIS), { nama: ['Guru 1'], sisa: 0 });
    assert.equal(berhalanganHariIni([{ ...izin, pegawai_nonaktif: true }], KAMIS), null);
    assert.deepEqual(berhalanganHariIni([izin, { ...nonaktif, pegawai_nonaktif: undefined }], KAMIS), { nama: ['Guru 1'], sisa: 1 });
  });

  it('guru yang sudah ada di jadwal yang sama tidak bisa dipilih', () => {
    assert.equal(sudahDiJadwal(daftar, { jenis: 'mingguan', hari: '4', tanggal: '' }, '1'), true);
    assert.equal(sudahDiJadwal(daftar, { jenis: 'mingguan', hari: '5', tanggal: '' }, '1'), false);
    assert.equal(sudahDiJadwal(daftar, { jenis: 'tanggal', hari: '', tanggal: '2026-12-25' }, 5), true);
    assert.equal(sudahDiJadwal(daftar, { jenis: 'tanggal', hari: '', tanggal: KAMIS }, 1), false);
  });
});

describe('guruHari', () => {
  it('menjumlah jam per guru dan menandai yang berhalangan', () => {
    const hasil = guruHari([
      { guru: { pegawai_id: 7 }, jadwal_ids: ['a', 'b'] },
      { guru: { pegawai_id: 7, alasan: 'sakit' }, jadwal_ids: ['c'] },
      { guru: { pegawai_id: 8, alasan: 'izin' }, jadwal_ids: ['d'] },
      { guru: null, jadwal_ids: ['e'] },
    ]);
    assert.deepEqual([...hasil], [[7, { jam: 3, izin: 'Sakit' }], [8, { jam: 1, izin: 'Izin' }]]);
  });
});
