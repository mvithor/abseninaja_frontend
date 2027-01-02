// Sambungan daftar sesi: keadaan yang dipilih, saringan, kartu, spanduk, tabel per jam, baris, dan panduan jadwal.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const AKAR = 'src/apps/admin-sekolah/sesi';
let m;
before(async () => {
  m = await muatModulUji({
    daftar: `${AKAR}/DaftarSesi.jsx`,
    isi: `${AKAR}/daftar/IsiSesi.jsx`,
    tabel: `${AKAR}/daftar/TabelSesi.jsx`,
    baris: `${AKAR}/daftar/BarisSesi.jsx`,
    hari: `${AKAR}/daftar/KeadaanHari.jsx`,
    gagal: `${AKAR}/daftar/KeadaanGagal.jsx`,
    panduan: `${AKAR}/daftar/PanduanJadwal.jsx`,
  }, {
    tiruan: { 'utils/axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' },
  });
});

const sesi = (sesiId, ubah = {}) => ({
  sesiId, jamMulai: '07:00', jamSelesai: '08:30', jamKeAwal: 1, jamKeAkhir: 2, kelas: { id: 1, nama: 'X RPL 1', jurusan: 'RPL' },
  mapel: { id: 3, nama: 'Matematika' }, guru: { pegawaiId: 9, nama: 'Sri Wahyuni, S.Pd.' }, status: 'belum_diisi',
  hadir: null, total: null, bisaDiingatkan: true, bolehLagiPada: null, diingatkanPada: null, ...ubah,
});
const meta = (ubah = {}) => ({
  tanggal: '2027-01-25', hariIni: '2027-01-25', zona: 'Asia/Jakarta', jamServer: '11:30', keadaan: 'ada',
  keteranganLibur: null, jeda: [{ nama: 'Istirahat', jamMulai: '10:00', jamSelesai: '10:15' }], ...ubah,
});
const DAFTAR = [
  sesi('a'),
  sesi('b', { status: 'sudah_diisi', hadir: 34, total: 36, bisaDiingatkan: false }),
  sesi('c', { status: 'guru_nonaktif', guru: { pegawaiId: 5, nama: 'Reza Mahendra, S.Sn.' }, bisaDiingatkan: false }),
  sesi('d', { status: 'berlangsung', jamMulai: '10:15', jamSelesai: '11:45', jamKeAwal: 5, jamKeAkhir: 6 }),
  sesi('e', { status: 'belum_mulai', jamMulai: '13:00', jamSelesai: '14:30', bisaDiingatkan: false }),
];

const dengan = (pohon, kelas) => cariSemua(pohon, (el) => String(el.props.className ?? '').split(' ').includes(kelas));

describe('DaftarSesi: keadaan', () => {
  const panggilan = [];
  const props = (ubah) => ({
    data: { daftar: DAFTAR, meta: meta() }, memuat: false, galat: null, onUlang: () => {}, tanggal: '2027-01-25', hariIni: '2027-01-25',
    onUbahTanggal: () => {}, onBuka: (id) => panggilan.push(id), ...ubah,
  });
  const pasang = (ubah) => renderDangkal(m.daftar.default, props(ubah));
  const galat = { pesan: 'Koneksi terputus.', status: null, bisaUlang: true, belumTersedia: false, tanpaSemester: false };

  it('status awal pengganti memilih saringan yang sesuai', () => {
    assert.equal(cariNama(pasang({ statusAwal: 'menunggu_pengganti' }).render(), 'IsiSesi').props.pilihan.status, 'menunggu_pengganti');
    assert.equal(cariNama(pasang().render(), 'IsiSesi').props.pilihan.status, 'butuh');
  });

  it('memuat, gagal tanpa data, dan penyegaran gagal di atas data lama', () => {
    const muat = pasang({ data: undefined, memuat: true }).render();
    assert.ok(cariNama(muat, 'KerangkaMuat'));
    assert.equal(cariNama(muat, 'IsiSesi'), null);

    const gagal = pasang({ data: undefined, galat }).render();
    assert.equal(cariNama(gagal, 'KeadaanGagal').props.galat, galat);

    const lama = pasang({ galat }).render();
    assert.ok(cariNama(lama, 'PeringatanSegar'));
    assert.ok(cariNama(lama, 'IsiSesi'));
  });

  it('libur, belum ada jadwal, tanpa sesi, dan "ada" yang kosong tidak menampilkan saringan', () => {
    for (const keadaan of ['libur', 'belum_ada_jadwal', 'tanpa_sesi']) {
      const pohon = pasang({ data: { daftar: [], meta: meta({ keadaan }) } }).render();
      assert.equal(cariNama(pohon, 'KeadaanHari').props.meta.keadaan, keadaan);
      assert.equal(cariNama(pohon, 'IsiSesi'), null);
    }
    const kosong = pasang({ data: { daftar: [], meta: meta() } }).render();
    assert.equal(cariNama(kosong, 'KeadaanHari').props.meta.keadaan, 'tanpa_sesi');
  });

  it('saringan bertahan saat tanggal berganti; kelompok yang dibuka ditutup lagi', () => {
    const layar = pasang();
    const isi = () => cariNama(layar.render(), 'IsiSesi').props;
    isi().onPilihan({ ...isi().pilihan, status: 'semua' });
    isi().onBukaKelompok('jam:07:00-08:30');
    assert.ok(isi().terbuka.has('jam:07:00-08:30'));
    isi().onPilihan({ ...isi().pilihan, status: 'sudah_diisi' });
    assert.equal(isi().terbuka.size, 0);
    isi().onBukaKelompok('jam:07:00-08:30');
    layar.render(props({ tanggal: '2027-01-22' }));
    assert.equal(isi().terbuka.size, 0);
    assert.equal(isi().pilihan.status, 'sudah_diisi');
    // Baris menerima fungsi yang sama tiap render, tetapi selalu memanggil `onBuka` terbaru.
    const buka = isi().onBuka;
    layar.render(props({ onBuka: (id) => panggilan.push(`baru:${id}`) }));
    assert.equal(isi().onBuka, buka);
    buka('b');
    assert.deepEqual(panggilan, ['baru:b']);
  });
});

describe('IsiSesi', () => {
  const PILIHAN = {
    kelas: { nilai: '', teks: 'Semua kelas' }, guru: { nilai: '', teks: 'Semua guru' },
    mapel: { nilai: '', teks: 'Semua mata pelajaran' }, status: 'butuh',
  };
  const gambar = (ubah = {}) => {
    const diubah = [];
    const pohon = renderDangkal(m.isi.default, {
      daftar: DAFTAR, meta: meta(), tanggal: '2027-01-25', pilihan: PILIHAN, onPilihan: (p) => diubah.push(p),
      terbuka: new Set(), onBukaKelompok: () => {}, onBuka: () => {}, ...ubah,
    }).render();
    return { pohon, diubah };
  };

  it('bawaan: hitungan semua status, baris yang perlu perhatian, spanduk, dan catatan kaki', () => {
    const { pohon, diubah } = gambar();
    const kartu = cariNama(pohon, 'KartuHitungan').props;
    assert.deepEqual(
      [kartu.hitung.berlangsung, kartu.hitung.belum_diisi, kartu.hitung.sudah_diisi, kartu.hitung.belum_mulai, kartu.hariIni],
      [1, 1, 1, 1, true],
    );
    assert.deepEqual(cariNama(pohon, 'TabelSesi').props.daftar.map((s) => s.sesiId), ['a', 'c', 'd']);
    const bilah = cariNama(pohon, 'BilahSaringan').props;
    assert.deepEqual([bilah.jumlah, bilah.total], [3, 5]);
    cariNama(pohon, 'SpandukPengganti').props.onLihat();
    assert.equal(diubah.at(-1).status, 'menunggu_pengganti');
    const [kaki] = dengan(pohon, 'sx-ft');
    const lihat = cariSemua(kaki, (_el, n) => n === 'button')[0];
    assert.equal(teksPohon(lihat), 'Lihat semua sesi (5)');
    lihat.props.onClick();
    assert.equal(diubah.at(-1).status, 'semua');
  });

  it('saringan kelas, guru, atau mapel ikut membatasi hitungan', () => {
    const { pohon } = gambar({ pilihan: { ...PILIHAN, guru: { nilai: '5', teks: 'Reza' } } });
    assert.equal(cariNama(pohon, 'KartuHitungan').props.hitung.total, 1);
    assert.equal(cariNama(pohon, 'BilahSaringan').props.total, 1);
  });

  it('tanpa spanduk saat sudah menyaring yang menunggu pengganti; tanpa catatan kaki di luar bawaan', () => {
    for (const status of ['guru_nonaktif', 'guru_berhalangan', 'menunggu_pengganti']) {
      const { pohon } = gambar({ pilihan: { ...PILIHAN, status } });
      assert.equal(cariNama(pohon, 'SpandukPengganti'), null, status);
      assert.equal(dengan(pohon, 'sx-ft').length, 0, status);
    }
  });

  it('spanduk ikut muncul untuk guru berhalangan saja', () => {
    const { pohon } = gambar({ daftar: [sesi('h', { status: 'guru_berhalangan', bisaDiingatkan: false })] });
    assert.equal(cariNama(pohon, 'SpandukPengganti').props.ringkas.berhalangan.sesi, 1);
  });

  it('saringan tanpa hasil dan semua sudah diisi punya aksinya sendiri', () => {
    const takCocok = gambar({ pilihan: { ...PILIHAN, guru: { nilai: '404', teks: 'Tidak ada' } } });
    const blok = cariNama(takCocok.pohon, 'BlokKosong').props;
    assert.equal(blok.judul, 'Tidak ada sesi yang cocok');
    blok.aksi.props.onClick();
    assert.equal(takCocok.diubah.at(-1).guru.nilai, '');
    assert.equal(cariNama(takCocok.pohon, 'TabelSesi'), null);

    const diisi = gambar({ daftar: [DAFTAR[1], DAFTAR[4]] });
    const semua = cariNama(diisi.pohon, 'BlokKosong').props;
    assert.equal(semua.judul, 'Semua sesi yang sudah berlangsung sudah diisi');
    semua.aksi.props.onClick();
    assert.equal(diisi.diubah.at(-1).status, 'semua');
  });
});

describe('TabelSesi', () => {
  const gambar = (ubah = {}) => renderDangkal(m.tabel.default, {
    daftar: DAFTAR, meta: meta(), status: 'semua', terbuka: new Set(), onBukaKelompok: () => {}, onBuka: () => {}, ...ubah,
  }).render();
  const barisDari = (pohon) => cariSemua(pohon, (_el, n) => n === 'BarisSesi');

  it('kelompok per jam dengan jeda, "Sekarang", dan ringkasan', () => {
    const pohon = gambar();
    assert.equal(dengan(pohon, 'sx-g').length, 3);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'Jeda').length, 1);
    assert.equal(cariNama(pohon, 'PenandaStatus').props.teks, 'Sekarang, 11:30');
    assert.equal(cariSemua(pohon, (_el, n) => n === 'PenandaStatus').length, 1);
    assert.match(teksPohon(dengan(pohon, 'sx-gn2')[0]), /^3 sesi · 1 belum diisi, 1 guru nonaktif$/);
    assert.equal(cariSemua(gambar({ meta: meta({ hariIni: '2027-01-26' }) }), (_el, n) => n === 'PenandaStatus').length, 0);
  });

  it('"Semua status" menampilkan 8 per kelompok; ratusan sesi tidak menambah baris awal', () => {
    const banyak = Array.from({ length: 600 }, (_v, i) => sesi(`s${i}`, { kelas: { id: i, nama: `K ${i}` } }));
    const dibuka = [];
    const pohon = gambar({ daftar: banyak, onBukaKelompok: (k) => dibuka.push(k) });
    assert.equal(barisDari(pohon).length, 8);
    const [lagi] = cariSemua(dengan(pohon, 'sx-mr')[0], (_el, n) => n === 'button');
    assert.equal(teksPohon(lagi), 'Tampilkan 592 sesi lagi');
    lagi.props.onClick({ currentTarget: {} });
    assert.deepEqual(dibuka, ['jam:07:00-08:30']);
    assert.equal(barisDari(gambar({ daftar: banyak, terbuka: new Set(dibuka) })).length, 600);
    assert.equal(barisDari(gambar({ daftar: banyak, status: 'belum_diisi' })).length, 600);
  });
});

describe('BarisSesi', () => {
  const gambar = (s) => {
    const dibuka = [];
    const pohon = renderDangkal(m.baris.default, { sesi: s, meta: meta(), onBuka: (id) => dibuka.push(id) }).render();
    return { pohon, dibuka };
  };

  it('baris dan tombol panah membuka rincian, tombol panah tidak dua kali', () => {
    const { pohon, dibuka } = gambar(DAFTAR[0]);
    pohon.props.onClick();
    let dihentikan = 0;
    const [panah] = dengan(pohon, 'sx-ib');
    assert.equal(panah.props['aria-label'], 'Rincian sesi Matematika, X RPL 1');
    panah.props.onClick({ stopPropagation: () => { dihentikan += 1; } });
    assert.deepEqual(dibuka, ['a', 'a']);
    assert.equal(dihentikan, 1);
  });

  it('pengingat hanya dipasang bila mungkin; kehadiran hanya untuk yang sudah diisi', () => {
    assert.ok(cariNama(gambar(DAFTAR[0]).pohon, 'TombolIngatkan'));
    const tunggu = sesi('w', { bisaDiingatkan: false, bolehLagiPada: '2027-01-25T05:00:00Z' });
    assert.ok(cariNama(gambar(tunggu).pohon, 'TombolIngatkan'));
    const diisi = gambar(DAFTAR[1]).pohon;
    assert.equal(cariNama(diisi, 'TombolIngatkan'), null);
    assert.equal(teksPohon(dengan(diisi, 'sx-hd')[0]), '34/ 36');
    assert.equal(teksPohon(dengan(gambar(DAFTAR[0]).pohon, 'sx-hd')[0]), '-');
  });

  it('penyegaran yang hanya mengubah jam server tidak menggambar ulang baris', () => {
    const { compare } = m.baris.default;
    const onBuka = () => {};
    const lama = { sesi: DAFTAR[0], meta: meta(), onBuka };
    assert.equal(compare(lama, { ...lama, meta: meta({ jamServer: '11:31' }) }), true);
    assert.equal(compare(lama, { ...lama, sesi: { ...DAFTAR[0] } }), false);
    assert.equal(compare(lama, { ...lama, meta: meta({ zona: 'Asia/Jayapura' }) }), false);
  });

  it('tanpa guru tetap tergambar', () => {
    assert.equal(teksPohon(dengan(gambar(sesi('x', { guru: null })).pohon, 'sx-gr')[0]), '-');
  });
});

describe('KeadaanHari dan KeadaanGagal', () => {
  const hari = (ubah, tanggal = '2027-01-24') => {
    const diubah = [];
    const pohon = renderDangkal(m.hari.default, {
      meta: meta(ubah), tanggal, hariIni: '2027-01-25', onUbahTanggal: (t) => diubah.push(t),
    }).render();
    return { pohon, diubah };
  };

  it('libur menyebut nama liburnya dan menawarkan kembali ke hari ini', () => {
    const { pohon, diubah } = hari({ keadaan: 'libur', keteranganLibur: 'Isra Mikraj' });
    const blok = cariNama(pohon, 'BlokKosong').props;
    assert.match(blok.teks, /Isra Mikraj/);
    blok.aksi.props.onClick();
    assert.deepEqual(diubah, [null]);
    assert.equal(cariNama(hari({ keadaan: 'libur' }, '2027-01-25').pohon, 'BlokKosong').props.aksi, null);
  });

  it('tanpa sesi menuju halaman jadwal; belum ada jadwal memakai panduan', () => {
    const blok = cariNama(hari({ keadaan: 'tanpa_sesi' }).pohon, 'BlokKosong').props;
    assert.equal(blok.aksi.props.to, '/dashboard/admin-sekolah/jadwal-mapel');
    assert.equal(hari({ keadaan: 'belum_ada_jadwal' }).pohon.type.name, 'PanduanJadwal');
  });

  const gagal = (galat, bukanHariIni = false) => {
    let diulang = 0;
    const pohon = renderDangkal(m.gagal.KeadaanGagal, {
      galat: { pesan: 'Pesan server.', bisaUlang: false, belumTersedia: false, tanpaSemester: false, ...galat },
      onUlang: () => { diulang += 1; }, bukanHariIni, onUbahTanggal: () => {},
    }).render();
    const blok = cariNama(pohon, 'BlokKosong').props;
    blok.aksi?.props.onClick?.();
    return { blok, diulang };
  };

  it('pesan dari galat; "Coba lagi" hanya bila bisa diulang', () => {
    const bisa = gagal({ bisaUlang: true });
    assert.deepEqual([bisa.blok.judul, bisa.blok.teks, bisa.diulang], ['Sesi mengajar belum bisa dimuat', 'Pesan server.', 1]);
    assert.equal(gagal({}).blok.aksi, null);
    assert.match(teksPohon(gagal({}, true).blok.aksi), /Kembali ke hari ini/);
  });

  it('belum tersedia dan tanpa semester disebut apa adanya', () => {
    const belum = gagal({ belumTersedia: true, pesan: 'Fitur ini belum tersedia di server yang sedang dipakai.' }, true);
    assert.deepEqual([belum.blok.judul, belum.blok.aksi], ['Sesi mengajar belum tersedia', null]);
    const semester = gagal({ tanpaSemester: true });
    assert.equal(semester.blok.judul, 'Semester aktif belum diatur');
    assert.equal(semester.blok.aksi.props.to, '/dashboard/admin-sekolah/semester-ajaran');
    assert.equal(semester.diulang, 0);
  });
});

describe('PanduanJadwal', () => {
  const gambar = (data) => {
    const kueri = [];
    globalThis.__uji = {
      state: { user: { role: 'admin sekolah', accessToken: 'x', userId: 7, sekolahId: 's-1' } },
      useQuery: (opsi) => { kueri.push(opsi); return { data }; },
    };
    return { pohon: renderDangkal(m.panduan.default).render(), kueri };
  };

  it('satu permintaan per akun dan sekolah; "Selesai" hanya dari jawaban server', () => {
    const tahu = gambar({ selesai: false, langkah: new Set([4, 7]) });
    // Dua render di uji ini; keduanya memakai satu kunci yang sama.
    assert.deepEqual([...new Set(tahu.kueri.map((k) => JSON.stringify(k.queryKey)))], ['["sesi-mengajar",7,"s-1","penyiapan"]']);
    assert.match(teksPohon(tahu.pohon), /Selesai/);
    assert.doesNotMatch(teksPohon(gambar(undefined).pohon), /Selesai(?!kan)/);
  });
});

describe('pengganti yang ditunjuk pada daftar', () => {
  const baris = (ubah) => renderDangkal(m.baris.default, { sesi: sesi('p', { status: 'guru_berhalangan', bisaDiingatkan: false, ...ubah }), meta: meta(), onBuka: () => {} }).render();
  const sel = (pohon) => teksPohon(cariSemua(pohon, (e) => e.type === 'td' && e.props.className === 'sx-gr')[0]);

  it('nama pengganti di bawah guru, lebih dari satu; tanpa penunjukan tidak ada tambahan', () => {
    const penggantian = { lengkap: false, pengganti: [{ pegawaiId: 1, nama: 'Budi' }, { pegawaiId: 2, nama: 'Sari' }] };
    assert.match(sel(baris({ penggantian })), /Sri Wahyuni, S\.Pd\.Pengganti: Budi, Sari \(sebagian jam belum berpengganti\)$/);
    assert.doesNotMatch(sel(baris({})), /Pengganti/);
  });
});
