// Sambungan layar Laporan Kalender: kueri yang dibuat tiap tab, hak per portal, keadaan memuat, galat, dan tanpa angka,
// serta isi tabel dari jawaban server. Komponen anak tidak dijalankan; fungsi isi `KerangkaLaporan` dipanggil langsung.
import {
  before, beforeEach, describe, it, mock,
} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/react-query';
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
      api: 'src/apps/agenda-akademik/apiLaporanKalender.js',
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

const galatKueri = (jenis, pesan = jenis) => ({
  isError: true, error: Object.assign(new Error(pesan), { info: { jenis, pesan, tanpaAkses: jenis === 'akses_ditolak' } }), refetch: () => {},
});
const nilaiTab = (pohon) => semua(pohon, 'Tab').map((t) => t.props.value);
const panelTampil = (pohon) => ['LaporanPekanEfektif', 'LaporanRealisasi', 'LaporanKehadiran'].filter((n) => semua(pohon, n).length > 0);
/** Halaman dengan jawaban per jenis kueri: semester, tingkat, kehadiran (pemeriksaan wali). */
function halaman(peran, { search = '', semester = {}, tingkat = {}, kehadiran = {} } = {}) {
  const h = pasang((o) => ({ semester, tingkat, kehadiran }[o.queryKey[3]] ?? {}));
  globalThis.__uji.location = { pathname: '/p', search };
  const r = renderDangkal(m.halaman.default, { peran });
  return { ...h, r, pohon: r.render() };
}

describe('halaman: guru dan wali kelas', () => {
  const WALI = { data: { kelas_wali: { kelas_id: 9, nama_kelas: 'VII A' }, total: {} } };

  it('bukan wali (403 BUKAN_WALI_KELAS): tanpa tab kehadiran, juga bila tautannya ?tab=kehadiran, tanpa peringatan', () => {
    const { pohon, opsi } = halaman('guru', { search: '?tab=kehadiran', kehadiran: galatKueri('bukan_wali') });
    assert.deepEqual(nilaiTab(pohon), ['pekan', 'realisasi']);
    assert.deepEqual(panelTampil(pohon), ['LaporanPekanEfektif']);
    assert.equal(semua(pohon, 'Peringatan').length, 0);
    assert.equal(opsi.find((o) => o.queryKey[3] === 'kehadiran').enabled, true);
  });

  it('wali kelas: tab kehadiran muncul dan dapat dibuka; kunci pemeriksaannya sama dengan kueri rekap tab', () => {
    const { pohon, opsi } = halaman('guru', { search: '?tab=kehadiran', kehadiran: WALI });
    assert.deepEqual(nilaiTab(pohon), ['pekan', 'realisasi', 'kehadiran']);
    assert.deepEqual(panelTampil(pohon), ['LaporanKehadiran']);
    const kunciPeriksa = opsi.find((o) => o.queryKey[3] === 'kehadiran').queryKey;
    const tab = pasang();
    renderDangkal(m.kehadiran.default, { peran: 'guru', userId: 7, semesterId: null, tingkatId: 3 }).render();
    assert.deepEqual(tab.opsi[0].queryKey, kunciPeriksa);
  });

  it('selama menunggu jawaban server pada ?tab=kehadiran: rangka saja, tidak memuat tab lain', () => {
    const { pohon } = halaman('guru', { search: '?tab=kehadiran' });
    assert.deepEqual(panelTampil(pohon), []);
    assert.equal(semua(pohon, 'Skeleton').length, 1);
    assert.equal(semua(pohon, 'Tabs')[0].props.value, false);
  });

  it('galat lain saat memeriksa (mis. 503): tab tidak ditebak, ada keterangan dan coba lagi', () => {
    let diulang = 0;
    const { pohon } = halaman('guru', { kehadiran: { ...galatKueri('sibuk'), refetch: () => { diulang += 1; } } });
    assert.deepEqual(nilaiTab(pohon), ['pekan', 'realisasi']);
    const p = semua(pohon, 'Peringatan')[0];
    assert.equal(p.props.teks, m.halaman.PESAN_CEK_WALI_GAGAL);
    p.props.onUlang();
    assert.equal(diulang, 1);
    assert.equal(semua(halaman('guru', { kehadiran: galatKueri('belum_tersedia') }).pohon, 'Peringatan').length, 0);
  });

  it('wali yang sudah dikonfirmasi tidak kehilangan tab karena muat ulang gagal sementara', () => {
    const { pohon } = halaman('guru', { kehadiran: { ...galatKueri('batas_laju'), ...WALI } });
    assert.deepEqual(nilaiTab(pohon), ['pekan', 'realisasi', 'kehadiran']);
  });

  it('pemeriksaan wali hanya dikirim di portal guru, mengikuti semester yang dipilih', async () => {
    assert.equal(halaman('waka-kurikulum').opsi.find((o) => o.queryKey[3] === 'kehadiran').enabled, false);
    const h = halaman('guru', { semester: { data: [{ id: 'lalu', label: 'Genap', aktif: false }] } });
    denganId(h.pohon, 'semester-laporan').props.onChange({ target: { value: 'lalu' } });
    h.r.render();
    await terakhir(h.opsi, 'kehadiran').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1), {
      jalur: '/api/v1/guru/laporan/kehadiran-semester', params: { semester_id: 'lalu', rincian: 'kelas' },
    });
  });
});

describe('halaman: pemilih semester dan tingkat', () => {
  const DAFTAR = { data: [{ id: 'depan', label: 'Genap', aktif: false }, { id: 'kini', label: 'Ganjil', aktif: true }] };
  const TINGKAT = { data: [{ id: 12, nama: 'VII' }] };

  it('kepala sekolah punya pemilih semester dan tingkat seperti peran lain', () => {
    const h = halaman('kepala-sekolah', { semester: DAFTAR, tingkat: TINGKAT });
    assert.equal(denganId(h.pohon, 'semester-laporan').props.value, 'kini');
    assert.ok(denganId(h.pohon, 'tingkat-laporan'));
    assert.equal(h.opsi.find((o) => o.queryKey[3] === 'semester').enabled, true);
    assert.equal(h.opsi.find((o) => o.queryKey[3] === 'tingkat').enabled, true);
  });

  it('semester aktif terpilih tanpa mengirim id; semester dan tingkat pilihan diteruskan ke tab', () => {
    const h = halaman('waka-kurikulum', { semester: DAFTAR, tingkat: TINGKAT });
    let { pohon } = h;
    const panel = () => semua(pohon, 'LaporanPekanEfektif')[0].props;
    assert.equal(panel().semesterId, null);
    assert.equal(panel().tingkatId, null);
    assert.deepEqual(semua(pohon, 'MenuItem').map(teksPohon), ['Genap', 'Ganjil (aktif)', 'Semua tingkat', 'VII']);
    denganId(pohon, 'semester-laporan').props.onChange({ target: { value: 'depan' } });
    denganId(pohon, 'tingkat-laporan').props.onChange({ target: { value: 12 } });
    pohon = h.r.render();
    assert.equal(panel().semesterId, 'depan');
    assert.equal(panel().tingkatId, 12);
    assert.equal(panel().namaTingkat, 'VII');
  });

  it('tingkat tidak ditawarkan pada kehadiran wali kelas (rutenya menolak tingkat_id)', () => {
    const wali = { data: { kelas_wali: null, total: null } };
    assert.equal(denganId(halaman('guru', { search: '?tab=kehadiran', kehadiran: wali }).pohon, 'tingkat-laporan'), undefined);
    assert.ok(denganId(halaman('guru', { search: '?tab=pekan', kehadiran: wali }).pohon, 'tingkat-laporan'));
    assert.ok(denganId(halaman('admin-sekolah', { search: '?tab=kehadiran' }).pohon, 'tingkat-laporan'));
  });

  it('daftar gagal: peringatan untuk galat sementara, tidak untuk 403 (galat laporan sudah menjelaskan)', () => {
    const sementara = halaman('guru', { semester: galatKueri('sibuk'), tingkat: galatKueri('jaringan') });
    assert.equal(semua(sementara.pohon, 'Peringatan').length, 2);
    const tolak = halaman('guru', {
      semester: galatKueri('akses_ditolak'), tingkat: galatKueri('akses_ditolak'), kehadiran: galatKueri('bukan_wali'),
    });
    assert.equal(semua(tolak.pohon, 'Peringatan').length, 0);
    assert.equal(tolak.navigasi.length, 0, 'guru tidak dialihkan');
  });

  it('403 daftar pemilih pada kepala sekolah atau Waka mengalihkan ke halaman terlarang', () => {
    ['kepala-sekolah', 'waka-kurikulum'].forEach((peran) => {
      const h = halaman(peran, { semester: galatKueri('akses_ditolak') });
      assert.deepEqual(h.navigasi.at(-1), ['/forbidden', { replace: true }], peran);
    });
  });

  it('pemilih yang boleh kosong menaruh labelnya di atas, supaya tidak menimpa teks pilihan', () => {
    const h = halaman('admin-sekolah', { semester: DAFTAR, tingkat: TINGKAT });
    ['semester-laporan', 'tingkat-laporan'].forEach((id) => {
      assert.equal(denganId(h.pohon, id).props.slotProps.inputLabel.shrink, true, id);
    });
  });

  it('pindah tab lewat URL', () => {
    const h = halaman('admin-sekolah', { search: '?tab=kehadiran' });
    assert.deepEqual(panelTampil(h.pohon), ['LaporanKehadiran']);
    semua(h.pohon, 'Tabs')[0].props.onChange(null, 'realisasi');
    assert.deepEqual(h.navigasi.at(-1), [{ pathname: '/p', search: '?tab=realisasi' }, { replace: true }]);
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
  it('meneruskan semester dan tingkat ke server', async () => {
    const h = pasang();
    renderDangkal(m.pekan.default, {
      peran: 'guru', userId: 7, semesterId: 's', tingkatId: 12,
    }).render();
    // Jawaban tiruan kosong ditolak pemeriksaan bentuk; yang diuji hanya permintaannya.
    await terakhir(h.opsi, 'pekan').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1), { jalur: '/api/v1/guru/laporan/pekan-efektif', params: { semester_id: 's', tingkat_id: 12 } });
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

  it('tanpa tingkat: keterangan cakupan dan lencana "Seluruh sekolah" di ketiga kartu; dengan tingkat: labelnya', () => {
    pasang();
    const lihat = (props) => {
      const isi = isiKerangka(renderDangkal(m.pekan.default, { peran: 'guru', userId: 7, semesterId: 's', ...props }).render(), PEKAN);
      return {
        pesan: semua(isi, 'Alert').map(teksPohon),
        kartu: semua(isi, 'KartuBagian').map((k) => [k.props.judul, k.props.lencana]),
      };
    };
    const seluruh = lihat({ tingkatId: null });
    assert.equal(seluruh.pesan.length, 1);
    assert.match(seluruh.pesan[0], /hanya menghitung agenda untuk seluruh sekolah.*tidak ikut/);
    assert.deepEqual(seluruh.kartu, [
      ['Ringkasan semester', 'Seluruh sekolah'], ['Ringkasan per bulan', 'Seluruh sekolah'], ['Daftar pekan', 'Seluruh sekolah'],
    ]);
    const tingkat = lihat({ tingkatId: 4, namaTingkat: 'IX' });
    assert.match(tingkat.pesan[0], /agenda tingkat IX\. Agenda yang khusus satu kelas tidak ikut/);
    assert.deepEqual(tingkat.kartu.map((k) => k[1]), ['Tingkat IX', 'Tingkat IX', 'Tingkat IX']);
  });

  it('kartu menampilkan lencana cakupan dan menyebutnya pada nama bagian', () => {
    pasang();
    const pohon = renderDangkal(m.kerangka.KartuBagian, { judul: 'Daftar pekan', lencana: 'Seluruh sekolah' }).render();
    assert.equal(pohon.props['aria-label'], 'Daftar pekan, Seluruh sekolah');
    assert.deepEqual(semua(pohon, 'Chip').map((c) => c.props.label), ['Seluruh sekolah']);
    const polos = renderDangkal(m.kerangka.KartuBagian, { judul: 'Daftar pekan' }).render();
    assert.equal(polos.props['aria-label'], 'Daftar pekan');
    assert.equal(semua(polos, 'Chip').length, 0);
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
    assert.equal(terakhir(h.opsi, 'realisasi').queryKey[6], null);

    isian('Sampai tanggal').props.onChange('2026-08-31');
    pohon = r.render();
    tombol('Terapkan').props.onClick();
    pohon = r.render();
    await terakhir(h.opsi, 'realisasi').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1).params, { dari: '2026-08-01', sampai: '2026-08-31' });

    tombol('Seluruh semester').props.onClick();
    pohon = r.render();
    assert.equal(terakhir(h.opsi, 'realisasi').queryKey[6], null);
  });

  it('saringan tingkat ikut dikirim dan mengembalikan halaman pertama', async () => {
    const h = pasang();
    const banyak = { ...REALISASI, data: Array.from({ length: 30 }, (_, i) => ({ ...BARIS, mapel_id: i })) };
    const r = renderDangkal(m.realisasi.default, { peran: 'waka-kurikulum', userId: 7, tingkatId: null });
    semua(isiKerangka(r.render(), banyak), 'TablePagination')[0].props.onPageChange(null, 1);
    const pohon = r.render({ peran: 'waka-kurikulum', userId: 7, tingkatId: 4 });
    assert.equal(semua(isiKerangka(pohon, banyak), 'TablePagination')[0].props.page, 0);
    await terakhir(h.opsi, 'realisasi').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1).params, { tingkat_id: 4 });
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
  hari_wajib: 10, hadir: 8, hadir_tepat_waktu: 7, terlambat: 1, izin: 1, sakit: 0, alpa: 1, lainnya: 0, tanpa_catatan: 0, persen_hadir: 80,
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
    assert.deepEqual(sel(kelas, 0).slice(0, -1), ['VII A', 2, 10, 7, 1, 1, 0, 1, 0, 0, '80%']);
    assert.equal(kelas.props.kolom.some((k) => k.kunci === 'nama'), false);
    assert.equal(tabel(isi, 'Kehadiran per murid'), undefined);
    assert.equal(terakhir(h.opsi, 'kehadiran').queryKey[6], 'kelas');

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
    assert.equal(placeholderData('x', lama({ 5: 3 })), undefined);
    assert.equal(placeholderData('x', lama({ 6: 'murid' })), undefined);
  });

  it('halaman rincian murid dijepit bila jumlah murid menyusut, lalu dimuat ulang pada halaman terakhir', async () => {
    let total = 60;
    const h = pasang(() => ({ data: { ...KEHADIRAN, murid: { ...KEHADIRAN.murid, total_data: total } } }));
    const r = renderDangkal(m.kehadiran.default, { peran: 'admin-sekolah', userId: 7, semesterId: null });
    let pohon = r.render();
    semua(pohon, 'Button').find((el) => teksPohon(el) === 'Per murid').props.onClick();
    pohon = r.render();
    semua(isiKerangka(pohon, KEHADIRAN), 'TablePagination')[0].props.onPageChange(null, 2);
    r.render();
    assert.equal(terakhir(h.opsi, 'kehadiran').queryKey[8], 3);
    total = 26;
    pohon = r.render();
    assert.equal(terakhir(h.opsi, 'kehadiran').queryKey[8], 2);
    assert.equal(semua(isiKerangka(pohon, KEHADIRAN), 'TablePagination')[0].props.page, 1);
    total = 0;
    r.render();
    assert.equal(terakhir(h.opsi, 'kehadiran').queryKey[8], 1);
  });

  it('total lama yang ditahan selagi memuat tidak menjepit halaman', () => {
    const h = pasang(() => ({ data: { ...KEHADIRAN, murid: { ...KEHADIRAN.murid, total_data: 10 } }, isPlaceholderData: true }));
    const r = renderDangkal(m.kehadiran.default, { peran: 'admin-sekolah', userId: 7, semesterId: null });
    semua(r.render(), 'Button').find((el) => teksPohon(el) === 'Per murid').props.onClick();
    semua(isiKerangka(r.render(), KEHADIRAN), 'TablePagination')[0].props.onPageChange(null, 1);
    r.render();
    assert.equal(terakhir(h.opsi, 'kehadiran').queryKey[8], 2);
  });

  it('saringan tingkat ikut dikirim, mengosongkan pilihan kelas, dan judul ringkasan mengikuti', async () => {
    const h = pasang();
    const props = { peran: 'kepala-sekolah', userId: 7, semesterId: null, tingkatId: null };
    const r = renderDangkal(m.kehadiran.default, props);
    let isi = isiKerangka(r.render(), KEHADIRAN);
    const judul = (pohon) => semua(pohon, 'KartuBagian').map((k) => k.props.judul);
    assert.equal(judul(isi)[0], 'Ringkasan seluruh sekolah');
    sel(tabel(isi, 'Kehadiran per kelas'), 0).at(-1).props.onClick();
    r.render();
    isi = isiKerangka(r.render({ ...props, tingkatId: 4 }), KEHADIRAN);
    assert.equal(judul(isi)[0], 'Ringkasan tingkat yang dipilih');
    const bantuAlpa = (pohon) => semua(pohon, 'AngkaRingkas')[0].props.butir.find((b) => b.label === 'Alpa').bantu;
    assert.equal(bantuAlpa(isi), 'jumlah hari, seluruh murid tingkat yang dipilih');
    const bernama = isiKerangka(r.render({ ...props, tingkatId: 4, namaTingkat: 'IX' }), KEHADIRAN);
    assert.equal(judul(bernama)[0], 'Ringkasan tingkat IX');
    assert.equal(bantuAlpa(bernama), 'jumlah hari, seluruh murid tingkat IX');
    assert.equal(denganId(isi, 'kelas-laporan').props.value, '');
    assert.equal(denganId(isi, 'kelas-laporan').props.slotProps.inputLabel.shrink, true);
    await terakhir(h.opsi, 'kehadiran').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1).params, {
      tingkat_id: 4, rincian: 'murid', halaman: 1, per_halaman: 25,
    });
  });

  // Dengan kelas_id saja, server menjawab total dan daftar kelas seluruh sekolah.
  it('saringan tingkat lalu kelas dipilih: tanpa tingkat_id; ringkasan dan pilihan kelas tetap tingkat itu; halaman dan ganti tingkat benar', async () => {
    const baris = (kelasId, nama, tingkat) => ({ kelas_id: kelasId, nama_kelas: nama, tingkat, jumlah_siswa: 2, ...HITUNG });
    const lingkup = (jumlah, kelas) => ({ ...KEHADIRAN, total: { jumlah_siswa: jumlah, ...HITUNG }, kelas });
    const TUJUH = lingkup(2, [baris(9, 'VII A', 'VII'), baris(10, 'VII B', 'VII')]);
    const DELAPAN = lingkup(3, [baris(20, 'VIII A', 'VIII')]);
    const SEKOLAH = lingkup(90, [...TUJUH.kelas, ...DELAPAN.kelas]);
    let memuat = false;
    const h = pasang((o) => {
      const [, , , , , tingkat, , kelasId] = o.queryKey;
      if (memuat) return { data: SEKOLAH, isPlaceholderData: true };
      if (kelasId) return { data: SEKOLAH };
      return { data: tingkat === 4 ? TUJUH : DELAPAN };
    });
    const props = { peran: 'waka-kurikulum', userId: 7, semesterId: null, tingkatId: 4, namaTingkat: 'VII' };
    const r = renderDangkal(m.kehadiran.default, props);
    const tampil = (ubah) => {
      const pohon = r.render(ubah);
      return isiKerangka(pohon, semua(pohon, 'KerangkaLaporan')[0].props.kueri.data);
    };
    const jumlahMurid = (isi) => semua(isi, 'AngkaRingkas')[0].props.butir[0].nilai;
    const pilihanKelas = (isi) => semua(isi, 'MenuItem').map((e) => e.props.value);
    const kirim = async () => {
      await terakhir(h.opsi, 'kehadiran').queryFn({}).catch(() => {});
      return h.panggilan.at(-1).params;
    };
    const periksaTujuh = (isi) => {
      assert.equal(semua(isi, 'KartuBagian')[0].props.judul, 'Ringkasan tingkat VII');
      assert.equal(jumlahMurid(isi), 2);
      assert.deepEqual(pilihanKelas(isi), ['', 9, 10]);
    };

    sel(tabel(tampil(), 'Kehadiran per kelas'), 0).at(-1).props.onClick();
    let isi = tampil();
    periksaTujuh(isi);
    assert.deepEqual(await kirim(), { rincian: 'murid', kelas_id: 9, halaman: 1, per_halaman: 25 });
    assert.equal(terakhir(h.opsi, 'kehadiran').queryKey[5], 4);
    assert.equal(terakhir(h.opsi, 'kehadiran').queryKey[7], 9);

    semua(isi, 'TablePagination')[0].props.onPageChange(null, 1);
    isi = tampil();
    periksaTujuh(isi);
    assert.deepEqual(await kirim(), { rincian: 'murid', kelas_id: 9, halaman: 2, per_halaman: 25 });

    denganId(isi, 'kelas-laporan').props.onChange({ target: { value: 10 } });
    memuat = true;
    periksaTujuh(tampil());
    memuat = false;
    isi = tampil();
    periksaTujuh(isi);

    // Kembali ke "Semua kelas": selagi memuat, jawaban lama (seluruh sekolah) tidak boleh mengisi ringkasan tingkat.
    denganId(isi, 'kelas-laporan').props.onChange({ target: { value: '' } });
    memuat = true;
    periksaTujuh(tampil());
    memuat = false;
    isi = tampil();
    periksaTujuh(isi);
    assert.deepEqual(await kirim(), {
      tingkat_id: 4, rincian: 'murid', halaman: 1, per_halaman: 25,
    });

    denganId(isi, 'kelas-laporan').props.onChange({ target: { value: 9 } });
    isi = tampil({ ...props, tingkatId: 5, namaTingkat: 'VIII' });
    assert.equal(denganId(isi, 'kelas-laporan').props.value, '');
    assert.equal(jumlahMurid(isi), 3);
    assert.deepEqual(pilihanKelas(isi), ['', 20]);
    denganId(isi, 'kelas-laporan').props.onChange({ target: { value: 20 } });
    isi = tampil();
    assert.equal(jumlahMurid(isi), 3);
    assert.deepEqual(pilihanKelas(isi), ['', 20]);
    assert.deepEqual(await kirim(), { rincian: 'murid', kelas_id: 20, halaman: 1, per_halaman: 25 });
  });

  it('wali kelas: judul dan keterangan kelasnya, tanpa pemilih kelas, tanpa kelas_id', async () => {
    const h = pasang();
    const data = { ...KEHADIRAN, kelas_wali: { kelas_id: 9, nama_kelas: 'VII A' } };
    const r = renderDangkal(m.kehadiran.default, {
      peran: 'guru', userId: 7, semesterId: null, tingkatId: 4,
    });
    let isi = isiKerangka(r.render(), data);
    assert.deepEqual(semua(isi, 'KartuBagian').map((k) => k.props.judul), ['Ringkasan kelas VII A', 'Rekap kelas']);
    assert.ok(semua(isi, 'Typography').map(teksPohon).includes('Kelas wali: VII A'));
    assert.equal(semua(isi, 'AngkaRingkas')[0].props.butir[2].bantu, 'jumlah hari, seluruh murid kelas VII A');
    sel(tabel(isi, 'Kehadiran per kelas'), 0).at(-1).props.onClick();
    isi = isiKerangka(r.render(), data);
    assert.equal(denganId(isi, 'kelas-laporan'), undefined);
    await terakhir(h.opsi, 'kehadiran').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1), {
      jalur: '/api/v1/guru/laporan/kehadiran-semester', params: { rincian: 'murid', halaman: 1, per_halaman: 25 },
    });
  });

  // Contoh pemilik: 20 hari wajib, 17 tepat waktu, 3 terlambat. Server mengirim `hadir` 20 (termasuk terlambat).
  const MURID_A = {
    siswa_id: 'a', nama: 'Murid A', kelas_id: 9, nama_kelas: 'VII A', hari_wajib: 20, hadir: 20, hadir_tepat_waktu: 17, terlambat: 3,
    izin: 0, sakit: 0, alpa: 0, lainnya: 0, tanpa_catatan: 0, persen_hadir: 100,
  };
  const MURID_B = {
    siswa_id: 'b', nama: 'Murid B', kelas_id: 9, nama_kelas: 'VII A', hari_wajib: 20, hadir: 15, hadir_tepat_waktu: 14, terlambat: 1,
    izin: 2, sakit: 1, alpa: 1, lainnya: 0, tanpa_catatan: 1, persen_hadir: 75,
  };
  const dataMurid = (baris) => ({
    ...KEHADIRAN,
    total: {
      jumlah_siswa: 2, hari_wajib: 40, hadir: 35, hadir_tepat_waktu: 31, terlambat: 4, izin: 2, sakit: 1, alpa: 1, lainnya: 0, tanpa_catatan: 1, persen_hadir: 87.5,
    },
    murid: { halaman: 1, per_halaman: 25, total_data: baris.length, data: baris },
  });
  const tampilMurid = (data) => {
    pasang();
    const r = renderDangkal(m.kehadiran.default, { peran: 'kepala-sekolah', userId: 7 });
    sel(tabel(isiKerangka(r.render(), data), 'Kehadiran per kelas'), 0).at(-1).props.onClick();
    return isiKerangka(r.render(), data);
  };
  const kolomMurid = (isi, i) => Object.fromEntries(tabel(isi, 'Kehadiran per murid').props.kolom.map((k, n) => [k.label, sel(tabel(isi, 'Kehadiran per murid'), i)[n]]));

  it('contoh pemilik: Hadir 17 dan Terlambat 3, persen tetap dari server, dan jumlah kolom sama dengan Hari wajib', () => {
    const isi = tampilMurid(dataMurid([MURID_A, MURID_B]));
    const a = kolomMurid(isi, 0);
    assert.equal(a.Hadir, 17);
    assert.equal(a.Terlambat, 3);
    assert.equal(a['Persen hadir'], '100%');
    const b = kolomMurid(isi, 1);
    [a, b].forEach((x) => {
      const jumlah = ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', 'Lainnya', 'Tanpa catatan'].reduce((t, k) => t + x[k], 0);
      assert.equal(jumlah, x['Hari wajib'], x['Nama murid']);
    });
    assert.equal(b['Persen hadir'], '75%');
  });

  it('rekap kelas: Hadir dan Terlambat tidak tumpang tindih; jumlah kolom sama dengan Hari wajib', () => {
    pasang();
    const data = {
      ...KEHADIRAN,
      kelas: [{
        kelas_id: 9, nama_kelas: 'VII A', tingkat: 'VII', jumlah_siswa: 2, hari_wajib: 40, hadir: 35, hadir_tepat_waktu: 31, terlambat: 4,
        izin: 2, sakit: 1, alpa: 1, lainnya: 0, tanpa_catatan: 1, persen_hadir: 87.5,
      }],
    };
    const kelas = tabel(isiKerangka(renderDangkal(m.kehadiran.default, { peran: 'admin-sekolah', userId: 7 }).render(), data), 'Kehadiran per kelas');
    const baris = Object.fromEntries(kelas.props.kolom.map((k) => [k.label, k.isi(kelas.props.baris[0])]));
    assert.equal(baris.Hadir, 31);
    assert.equal(baris.Terlambat, 4);
    assert.equal(baris['Persen hadir'], '87,5%');
    assert.equal(['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', 'Lainnya', 'Tanpa catatan'].reduce((t, k) => t + baris[k], 0), baris['Hari wajib']);
  });

  it('server lama tanpa hadir_tepat_waktu: angka Hadir tepat waktu diturunkan dari hadir dikurangi terlambat', () => {
    const lama = { ...MURID_A };
    delete lama.hadir_tepat_waktu;
    const a = kolomMurid(tampilMurid(dataMurid([lama])), 0);
    assert.equal(a.Hadir, 17);
    assert.equal(a.Terlambat, 3);
  });

  it('kartu total tetap memakai hadir yang termasuk terlambat, konsisten dengan persen hadir server', () => {
    pasang();
    const data = dataMurid([MURID_A, MURID_B]);
    const isi = isiKerangka(renderDangkal(m.kehadiran.default, { peran: 'kepala-sekolah', userId: 7 }).render(), data);
    const persen = semua(isi, 'AngkaRingkas')[0].props.butir.find((b) => b.label === 'Persen hadir');
    assert.equal(persen.nilai, '87,5%');
    assert.equal(persen.bantu, '35 dari 40 hari wajib');
  });

  it('keterangan menjelaskan Hadir tepat waktu, Terlambat terpisah, dan rumus persen hadir; tanpa kalimat lama', () => {
    pasang();
    const isi = isiKerangka(renderDangkal(m.kehadiran.default, { peran: 'kepala-sekolah', userId: 7 }).render(), KEHADIRAN);
    const keterangan = semua(isi, 'Typography').map(teksPohon).find((t) => t.includes('Hari wajib adalah'));
    assert.match(keterangan, /Hadir adalah hadir tepat waktu, sedangkan Terlambat dihitung terpisah/);
    assert.match(keterangan, /Persen hadir = \(Hadir \+ Terlambat\) dibagi hari wajib/);
    assert.doesNotMatch(keterangan, /termasuk terlambat|Anda|—/);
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
    const r = renderDangkal(m.kerangka.default, { kueri, peran: 'guru', children: anak });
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

  it('403 pada kepala sekolah dan Waka membuang cache privat (nama murid di tab lain) lalu mengalihkan; guru tidak', () => {
    ['kepala-sekolah', 'waka-kurikulum', 'admin-sekolah', 'guru'].forEach((peran) => {
      const h = pasang();
      const cache = new QueryClient();
      cache.setQueryData(['laporan-kalender', 7, peran, 'kehadiran'], { nama: 'Murid Contoh' });
      cache.setQueryData(['konteks'], 'tetap');
      globalThis.__uji.queryClient = cache;
      const err = Object.assign(new Error('403'), { info: { jenis: 'akses_ditolak', pesan: 'Ditolak.', tanpaAkses: true } });
      renderDangkal(m.kerangka.default, { kueri: { isError: true, error: err }, peran, children: () => null }).render();
      const guru = peran === 'guru';
      assert.equal(cache.getQueryData(['laporan-kalender', 7, peran, 'kehadiran']) === undefined, !guru, peran);
      assert.equal(cache.getQueryData(['konteks']), 'tetap');
      assert.equal(h.navigasi.length > 0, !guru, peran);
      cache.clear();
    });
  });

  it('403 BUKAN_WALI_KELAS tidak pernah membuang cache atau mengalihkan', () => {
    const h = pasang();
    const err = Object.assign(new Error('403'), { info: m.api.klasifikasiGalatLaporan({ response: { status: 403, data: { kode: 'BUKAN_WALI_KELAS' } } }, 'guru') });
    renderDangkal(m.kerangka.default, { kueri: { isError: true, error: err }, peran: 'guru', children: () => null }).render();
    assert.equal(h.navigasi.length, 0);
  });

  it('429: menghitung mundur dan tombol terkunci sampai habis', () => {
    let kini = Date.now();
    const jam = mock.method(Date, 'now', () => kini);
    try {
      pasang();
      m.tenggat.penyimpanTenggat.catat('laporan-kalender', 30, m.kunci.penyimpanKunciHasilTidakPasti.sesi());
      const r = renderDangkal(m.kerangka.default, {
        kueri: galat({ jenis: 'batas_laju', pesan: 'x', bisaCobaLagi: true }), peran: 'guru', children: () => null,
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
    ['kepala-sekolah', 'MenuItemsKepalaSekolah', null, 'KepsekLaporanKalender', "path: 'dashboard/presensi-pegawai'"],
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
      // Kepala sekolah punya komponen sendiri (peran null): halamannya tidak lagi membungkus HalamanLaporanKalender.
      const halaman = sumber(`views/apps/${folder}/LaporanKalenderPage.jsx`);
      if (peran) assert.ok(halaman.includes(`peran="${peran}"`), folder);
      else assert.equal(halaman.includes('HalamanLaporanKalender'), false, folder);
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
