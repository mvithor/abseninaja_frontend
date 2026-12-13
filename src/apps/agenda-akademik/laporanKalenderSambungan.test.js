// Sambungan layar Laporan Kalender: kueri yang dibuat tiap tab, hak per portal, keadaan memuat, galat, dan tanpa angka,
// serta isi tabel dari jawaban server. Komponen anak tidak dijalankan; fungsi isi `KerangkaLaporan` dipanggil langsung.
import {
  before, beforeEach, describe, it, mock,
} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/apps/agenda-akademik/HalamanLaporanKalender.jsx',
      pekan: 'src/apps/agenda-akademik/LaporanPekanEfektif.jsx',
      realisasi: 'src/apps/agenda-akademik/LaporanRealisasi.jsx',
      kehadiran: 'src/apps/agenda-akademik/LaporanKehadiran.jsx',
      kerangka: 'src/apps/agenda-akademik/KerangkaLaporan.jsx',
      tenggat: 'src/apps/kepala-sekolah/tenggat.js',
      kunci: 'src/utils/hasilTidakPasti.js',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };' } },
  );
});
beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  m.tenggat.penyimpanTenggat.bersihkan();
});

/** `useQuery` tiruan: mencatat opsi tiap kueri dan menjawab menurut bagian kunci ke-4. */
function pasang(jawab = () => ({})) {
  const opsi = [];
  const panggilan = [];
  const navigasi = [];
  globalThis.__klien = { get: async (jalur, o) => { panggilan.push({ jalur, params: o?.params }); return { data: { data: [] } }; } };
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    location: { pathname: '/dashboard/x/laporan-kalender', search: '' },
    navigate: (...a) => navigasi.push(a),
    useQuery: (o) => {
      opsi.push(o);
      return { isError: false, data: undefined, ...jawab(o) };
    },
  };
  return { opsi, panggilan, navigasi };
}
const terakhir = (opsi, jenis) => opsi.findLast((o) => o.queryKey[3] === jenis);
const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const denganId = (pohon, id) => cariSemua(pohon, (el) => el.props?.id === id)[0];
const isiKerangka = (pohon, data) => semua(pohon, 'KerangkaLaporan')[0].props.children(data);
const tabel = (pohon, label) => semua(pohon, 'TabelLaporan').find((t) => t.props.label === label);
const sel = (t, i) => t.props.kolom.map((k) => k.isi(t.props.baris[i]));

describe('halaman', () => {
  it('guru tidak punya tab atau kueri kehadiran, juga bila ?tab=kehadiran', () => {
    pasang();
    globalThis.__uji.location = { pathname: '/p', search: '?tab=kehadiran' };
    const pohon = renderDangkal(m.halaman.default, { peran: 'guru' }).render();
    assert.deepEqual(semua(pohon, 'Tab').map((t) => t.props.value), ['pekan', 'realisasi']);
    assert.equal(semua(pohon, 'LaporanKehadiran').length, 0);
    assert.equal(semua(pohon, 'LaporanPekanEfektif').length, 1);
  });

  it('peran lain punya tiga tab; hanya tab yang tampil dipasang, dan pindah tab lewat URL', () => {
    const h = pasang();
    globalThis.__uji.location = { pathname: '/p', search: '?tab=kehadiran' };
    const pohon = renderDangkal(m.halaman.default, { peran: 'waka-kurikulum' }).render();
    assert.deepEqual(semua(pohon, 'Tab').map((t) => t.props.value), ['pekan', 'realisasi', 'kehadiran']);
    assert.equal(semua(pohon, 'LaporanKehadiran').length, 1);
    assert.equal(semua(pohon, 'LaporanPekanEfektif').length, 0);
    semua(pohon, 'Tabs')[0].props.onChange(null, 'realisasi');
    assert.deepEqual(h.navigasi.at(-1), [{ pathname: '/p', search: '?tab=realisasi' }, { replace: true }]);
  });

  it('pemilih semester: aktif terpilih tanpa mengirim id; memilih semester depan meneruskan id ke tab', () => {
    const daftar = [{ id: 'depan', label: 'Genap', aktif: false }, { id: 'kini', label: 'Ganjil', aktif: true }];
    pasang(() => ({ data: daftar }));
    const r = renderDangkal(m.halaman.default, { peran: 'waka-kurikulum' });
    let pohon = r.render();
    assert.equal(denganId(pohon, 'semester-laporan').props.value, 'kini');
    assert.equal(semua(pohon, 'LaporanPekanEfektif')[0].props.semesterId, null);
    assert.deepEqual(semua(pohon, 'MenuItem').map(teksPohon), ['Genap', 'Ganjil (aktif)']);
    denganId(pohon, 'semester-laporan').props.onChange({ target: { value: 'depan' } });
    pohon = r.render();
    assert.equal(semua(pohon, 'LaporanPekanEfektif')[0].props.semesterId, 'depan');
  });

  it('kepala sekolah tanpa daftar semester: tanpa pemilih dan tanpa permintaan daftar', () => {
    const h = pasang();
    const pohon = renderDangkal(m.halaman.default, { peran: 'kepala-sekolah' }).render();
    assert.equal(denganId(pohon, 'semester-laporan'), undefined);
    assert.equal(h.opsi[0].enabled, false);
    assert.ok(semua(pohon, 'Typography').map(teksPohon).includes(m.halaman.PESAN_HANYA_SEMESTER_AKTIF));
  });
});

const PEKAN = {
  peringatan: ['SEMESTER_BELUM_BERJALAN'],
  belum_mulai: true,
  total: {
    pekan: 3, pekan_efektif: 2, pekan_tidak_efektif: 1, pekan_tatap_muka: 1, hari_efektif: 10, penggunaan: { UJIAN_AKHIR: 1, KEGIATAN: 0 },
  },
  bulan: [{
    bulan: '2027-01', jumlah_pekan: 3, pekan_efektif: 2, pekan_tidak_efektif: 1, pekan_tatap_muka: 1, hari_efektif: 10,
  }],
  pekan: [{
    mulai: '2027-01-04',
    selesai: '2027-01-10',
    dari: '2027-01-04',
    sampai: '2027-01-10',
    efektif: true,
    nomor_pekan_efektif: 1,
    hari_efektif: 6,
    penggunaan: 'UJIAN_AKHIR',
    keterangan: ['Ujian akhir', 'Tahun Baru'],
  }],
};

describe('pekan efektif', () => {
  it('admin memilih tingkat; guru tidak punya pemilih tingkat maupun kueri tingkat', async () => {
    const h = pasang((o) => (o.queryKey[2] === 'tingkat' ? { data: [{ id: 12, nama_tingkat: 'VII' }] } : {}));
    const r = renderDangkal(m.pekan.default, { peran: 'admin-sekolah', userId: 7, semesterId: null });
    let pohon = r.render();
    assert.equal(terakhir(h.opsi, 'pekan').queryKey[5], null);
    denganId(pohon, 'tingkat-laporan').props.onChange({ target: { value: 12 } });
    pohon = r.render();
    // Jawaban tiruan kosong ditolak pemeriksaan bentuk; yang diuji hanya permintaannya.
    await terakhir(h.opsi, 'pekan').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1), { jalur: '/api/v1/admin-sekolah/laporan/pekan-efektif', params: { tingkat_id: 12 } });

    const g = pasang();
    const pohonGuru = renderDangkal(m.pekan.default, { peran: 'guru', userId: 7, semesterId: null }).render();
    assert.equal(denganId(pohonGuru, 'tingkat-laporan'), undefined);
    assert.equal(g.opsi.find((o) => o.queryKey[2] === 'tingkat').enabled, false);
  });

  it('isi: total, bulan, dan pekan Senin sampai Minggu dengan penggunaan dan keterangan', () => {
    pasang();
    const pohon = renderDangkal(m.pekan.default, { peran: 'guru', userId: 7, semesterId: 's' }).render();
    const isi = isiKerangka(pohon, PEKAN);
    assert.deepEqual(semua(isi, 'AngkaRingkas')[0].props.butir.map((b) => b.nilai), [2, 1, 1, 10]);
    assert.ok(semua(isi, 'Typography').map(teksPohon).includes('Dipakai untuk: Ujian akhir 1 pekan.'));
    assert.deepEqual(sel(tabel(isi, 'Ringkasan pekan per bulan'), 0), ['Januari 2027', 3, 2, 1, 1, 10]);
    assert.deepEqual(sel(tabel(isi, 'Daftar pekan semester'), 0), [
      '4 Jan 2027 sampai 10 Jan 2027', 1, 6, 'Ujian akhir', 'Ujian akhir, Tahun Baru',
    ]);
  });
});

const BARIS = {
  pegawai_id: null,
  nama_guru: null,
  mapel_id: 3,
  nama_mapel: 'Matematika',
  kelas_id: 9,
  nama_kelas: 'VII A',
  jp_terjadwal: 40,
  jp_jatuh_tempo: 0,
  jp_terealisasi: 0,
  persen_terealisasi: null,
};
const REALISASI = {
  semester: { tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' },
  dari: '2026-07-13',
  sampai: '2026-12-19',
  total: {
    jp_terjadwal: 40, jp_jatuh_tempo: 8, jp_terealisasi: 7, persen_terealisasi: 87.5,
  },
  data: [BARIS],
};

describe('realisasi mengajar', () => {
  it('kolom guru hanya untuk selain guru, dan tidak ada tombol urut', () => {
    pasang();
    const admin = isiKerangka(renderDangkal(m.realisasi.default, { peran: 'admin-sekolah', userId: 7 }).render(), REALISASI);
    assert.deepEqual(sel(tabel(admin, 'Realisasi mengajar'), 0), [
      'Guru tidak aktif', 'Matematika', 'VII A', 40, 0, 0, 'Belum ada',
    ]);
    const guru = isiKerangka(renderDangkal(m.realisasi.default, { peran: 'guru', userId: 7 }).render(), REALISASI);
    assert.equal(tabel(guru, 'Realisasi mengajar').props.kolom[0].kunci, 'mapel');
    assert.equal(semua(admin, 'TableSortLabel').length, 0);
    assert.deepEqual(semua(admin, 'AngkaRingkas')[0].props.butir.map((b) => b.nilai), [40, 8, 7, '87,5%']);
  });

  it('rentang tanggal: diperiksa dulu, baru dikirim; seluruh semester menghapusnya', async () => {
    const h = pasang(() => ({ data: REALISASI }));
    const r = renderDangkal(m.realisasi.default, { peran: 'waka-kurikulum', userId: 7 });
    let pohon = r.render();
    const isian = (label) => semua(pohon, 'IsianTanggalString').find((el) => el.props.label === label);
    const tombol = (teks) => semua(pohon, 'Button').find((el) => teksPohon(el) === teks);

    isian('Dari tanggal').props.onChange('2026-08-01');
    pohon = r.render();
    tombol('Terapkan').props.onClick();
    pohon = r.render();
    assert.deepEqual(semua(pohon, 'Alert').map(teksPohon), ['Isi tanggal awal dan tanggal akhir, atau kosongkan keduanya.']);
    assert.equal(terakhir(h.opsi, 'realisasi').queryKey[5], null);

    isian('Sampai tanggal').props.onChange('2026-08-31');
    pohon = r.render();
    tombol('Terapkan').props.onClick();
    pohon = r.render();
    await terakhir(h.opsi, 'realisasi').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1).params, { dari: '2026-08-01', sampai: '2026-08-31' });

    tombol('Seluruh semester').props.onClick();
    pohon = r.render();
    assert.equal(terakhir(h.opsi, 'realisasi').queryKey[5], null);
  });

  it('lebih dari 25 baris dibagi halaman di klien', () => {
    pasang();
    const banyak = { ...REALISASI, data: Array.from({ length: 30 }, (_, i) => ({ ...BARIS, mapel_id: i })) };
    const r = renderDangkal(m.realisasi.default, { peran: 'admin-sekolah', userId: 7 });
    let isi = isiKerangka(r.render(), banyak);
    assert.equal(tabel(isi, 'Realisasi mengajar').props.baris.length, 25);
    semua(isi, 'TablePagination')[0].props.onPageChange(null, 1);
    isi = isiKerangka(r.render(), banyak);
    assert.deepEqual(tabel(isi, 'Realisasi mengajar').props.baris.map((b) => b.mapel_id), [25, 26, 27, 28, 29]);
  });
});

const HITUNG = {
  hari_wajib: 10, hadir: 8, terlambat: 1, izin: 1, sakit: 0, alpa: 1, lainnya: 0, tanpa_catatan: 0, persen_hadir: 80,
};
const KEHADIRAN = {
  semester: {},
  sementara: true,
  sampai: '2026-12-11',
  hari_sekolah: 5,
  total: { jumlah_siswa: 2, ...HITUNG },
  kelas: [{
    kelas_id: 9, nama_kelas: 'VII A', tingkat: 'VII', jumlah_siswa: 2, ...HITUNG,
  }],
  murid: {
    halaman: 1, per_halaman: 25, total_data: 30, data: [{
      siswa_id: 's1', nama: 'Murid Contoh', kelas_id: 9, nama_kelas: 'VII A', ...HITUNG,
    }],
  },
};

describe('kehadiran semester', () => {
  it('rekap kelas tanpa nama murid; "Lihat murid" membuka rincian kelas itu; halaman diteruskan ke server', async () => {
    const h = pasang();
    const r = renderDangkal(m.kehadiran.default, { peran: 'admin-sekolah', userId: 7, semesterId: null });
    let isi = isiKerangka(r.render(), KEHADIRAN);
    const kelas = tabel(isi, 'Kehadiran per kelas');
    assert.deepEqual(sel(kelas, 0).slice(0, -1), ['VII A', 2, 10, 8, 1, 1, 0, 1, 0, 0, '80%']);
    assert.equal(kelas.props.kolom.some((k) => k.kunci === 'nama'), false);
    assert.equal(tabel(isi, 'Kehadiran per murid'), undefined);
    assert.equal(terakhir(h.opsi, 'kehadiran').queryKey[5], 'kelas');

    sel(kelas, 0).at(-1).props.onClick();
    isi = isiKerangka(r.render(), KEHADIRAN);
    assert.deepEqual(sel(tabel(isi, 'Kehadiran per murid'), 0).slice(0, 3), ['Murid Contoh', 'VII A', 10]);
    semua(isi, 'TablePagination')[0].props.onPageChange(null, 1);
    r.render();
    await terakhir(h.opsi, 'kehadiran').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1).params, {
      rincian: 'murid', kelas_id: 9, halaman: 2, per_halaman: 25,
    });
  });

  it('daftar lama hanya dipertahankan untuk akun, semester, dan tampilan yang sama', () => {
    const h = pasang();
    renderDangkal(m.kehadiran.default, { peran: 'admin-sekolah', userId: 7, semesterId: 's' }).render();
    const { placeholderData, queryKey } = terakhir(h.opsi, 'kehadiran');
    const lama = (ubah) => ({ queryKey: queryKey.map((v, i) => (i in ubah ? ubah[i] : v)) });
    assert.equal(placeholderData('x', lama({})), 'x');
    assert.equal(placeholderData('x', lama({ 1: 8 })), undefined);
    assert.equal(placeholderData('x', lama({ 4: 'lain' })), undefined);
    assert.equal(placeholderData('x', lama({ 5: 'murid' })), undefined);
  });

  it('keterangan sementara, hari wajib, dan murid yang masuk atau keluar di tengah semester tampil', () => {
    pasang();
    const isi = isiKerangka(renderDangkal(m.kehadiran.default, { peran: 'kepala-sekolah', userId: 7 }).render(), KEHADIRAN);
    assert.match(teksPohon(semua(isi, 'Alert')[0]), /sampai Jumat, 11 Des 2026/);
    assert.ok(semua(isi, 'Typography').map(teksPohon).some((t) => t.includes('masuk atau keluar di tengah semester')));
  });
});

describe('kerangka: memuat, galat, dan tanpa angka', () => {
  const susun = (kueri) => {
    pasang();
    const anak = mock.fn(() => 'ISI');
    const r = renderDangkal(m.kerangka.default, { kueri, children: anak });
    return { pohon: r.render(), anak, r };
  };
  const galat = (info, refetch = () => {}) => ({ isError: true, error: { info }, refetch });

  it('memuat: rangka, tanpa isi', () => {
    const { pohon, anak } = susun({ isError: false });
    assert.equal(semua(pohon, 'Skeleton').length, 1);
    assert.equal(anak.mock.callCount(), 0);
  });

  it('total null: hanya penjelasan (tanggal belum diatur), tanpa tabel', () => {
    const { pohon, anak } = susun({
      isError: false, data: { semester: null, total: null, peringatan: ['SEMESTER_TANPA_TANGGAL'] },
    });
    assert.equal(anak.mock.callCount(), 0);
    assert.match(teksPohon(semua(pohon, 'Alert')[0]), /^Tanggal semester belum diatur/);
  });

  it('total terisi: isi tampil walau ada peringatan; tanda belum mulai dan arsip', () => {
    const data = {
      semester: {
        semester: 'genap', tahun_ajaran: '2026/2027', tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-06-19',
      },
      total: {},
      belum_mulai: true,
      arsip: true,
      peringatan: ['SEMESTER_BELUM_BERJALAN'],
    };
    const { pohon, anak } = susun({ isError: false, data });
    assert.ok(anak.mock.callCount() > 0);
    assert.deepEqual(semua(pohon, 'Chip').map((c) => c.props.label), ['Belum mulai', 'Arsip']);
  });

  it('403 tanpa tombol ulang; 503 dengan tombol ulang; galat menyembunyikan angka lama', () => {
    const tolak = susun({ ...galat({ jenis: 'akses_ditolak', pesan: 'Ditolak.', bisaCobaLagi: false }), data: { total: {} } });
    assert.equal(tolak.pohon.props.pesan, 'Ditolak.');
    assert.equal(tolak.pohon.props.onUlang, undefined);
    assert.equal(tolak.anak.mock.callCount(), 0);
    let diulang = 0;
    const sibuk = susun(galat({ jenis: 'sibuk', pesan: 'Sibuk.', bisaCobaLagi: true }, () => { diulang += 1; }));
    sibuk.pohon.props.onUlang();
    assert.equal(diulang, 1);
  });

  it('429: menghitung mundur dan tombol terkunci sampai habis', () => {
    let kini = Date.now();
    const jam = mock.method(Date, 'now', () => kini);
    try {
      pasang();
      m.tenggat.penyimpanTenggat.catat('laporan-kalender', 30, m.kunci.penyimpanKunciHasilTidakPasti.sesi());
      const r = renderDangkal(m.kerangka.default, {
        kueri: galat({ jenis: 'batas_laju', pesan: 'x', bisaCobaLagi: true }), children: () => null,
      });
      let pohon = r.render();
      assert.equal(pohon.props.pesan, 'Terlalu banyak permintaan. Coba lagi dalam 30 detik.');
      assert.equal(pohon.props.terkunci, true);
      kini += 31_000;
      pohon = r.render();
      assert.equal(pohon.props.pesan, 'Sudah boleh dicoba lagi. Tekan Coba lagi.');
      assert.equal(pohon.props.terkunci, false);
      r.bongkar();
    } finally {
      jam.mock.restore();
    }
  });
});

describe('menu dan rute', () => {
  const sumber = (jalur) => readFileSync(fileURLToPath(new URL(`../../${jalur}`, import.meta.url)), 'utf8');
  const PORTAL = [
    ['admin-sekolah', 'MenuItemsAdminSekolah', 'admin-sekolah', 'AdminSekolahLaporanKalender', "path: 'dashboard/admin-mitra-industri'"],
    ['waka-kurikulum', 'MenuItemsWakaKurikulum', 'waka-kurikulum', 'WakaLaporanKalender', "path: 'dashboard/guru-bk'"],
    ['kepala-sekolah', 'MenuItemsKepalaSekolah', 'kepala-sekolah', 'KepsekLaporanKalender', "path: 'dashboard/presensi-pegawai'"],
    ['guru-sekolah', 'MenuItemsGuruSekolah', 'guru', 'GuruLaporanKalender', "path: 'dashboard/guru-lad'"],
  ];

  it('tiap portal yang berhak punya menu, rute di blok berpagarnya, dan halaman dengan peran yang benar', () => {
    const router = sumber('routes/Router.jsx');
    PORTAL.forEach(([folder, menu, peran, komponen, sesudah]) => {
      assert.ok(sumber(`layouts/full/vertical/sidebar/${menu}.jsx`).includes(`/dashboard/${folder}/laporan-kalender`), menu);
      const mulai = router.indexOf(`path: 'dashboard/${folder}'`);
      const akhir = router.indexOf(sesudah, mulai);
      const blok = router.slice(mulai, akhir < 0 ? undefined : akhir);
      assert.ok(blok.includes(`{ path: 'laporan-kalender', element: <${komponen} /> }`), folder);
      assert.ok(sumber(`views/apps/${folder}/LaporanKalenderPage.jsx`).includes(`peran="${peran}"`), folder);
    });
    assert.equal(router.split("path: 'laporan-kalender'").length, 5, 'hanya empat rute');
  });

  it('portal lain tidak menautkan laporan ini, dan layar tidak memakai penyimpanan peramban', () => {
    ['MenuItemsGuruArsip', 'MenuItemsGuruBk', 'MenuItemsGuruLad', 'MenuItemsKepalaJurusan', 'MenuItemsPresensiPegawai',
      'MenuItemsSuperAdmin', 'MenuItemsAdminKantin', 'MenuItemsAdminMitraIndustri'].forEach((menu) => {
      assert.equal(sumber(`layouts/full/vertical/sidebar/${menu}.jsx`).includes('laporan-kalender'), false, menu);
    });
    ['HalamanLaporanKalender.jsx', 'LaporanKehadiran.jsx', 'LaporanRealisasi.jsx', 'LaporanPekanEfektif.jsx', 'apiLaporanKalender.js']
      .forEach((berkas) => {
        assert.doesNotMatch(sumber(`apps/agenda-akademik/${berkas}`), /localStorage|sessionStorage|indexedDB|caches\./);
      });
  });
});
