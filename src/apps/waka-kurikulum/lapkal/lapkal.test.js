// Laporan Kalender portal Waka: aturan murni dan sambungan halaman (rute yang dipanggil, data dimuat hanya saat dibuka,
// jumlah permintaan tetap, murid per halaman, keadaan, 403). useQuery dan useInfiniteQuery ditiru; klien HTTP tiruan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/waka-kurikulum/LaporanKalenderPage.jsx',
      aturan: 'src/apps/waka-kurikulum/lapkal/aturanLapkal.js',
      kartu: 'src/apps/waka-kurikulum/lapkal/KartuKalender.jsx',
      panel: 'src/apps/waka-kurikulum/lapkal/PanelRincian.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };',
        'useSemesterTerpilih(\\.js)?$': "export const labelSemester = (s) => String(s?.id ?? ''); export const useSemesterTerpilih = () => globalThis.__semester;",
        'akses/useAksesWaka(\\.js)?$': 'export default () => globalThis.__akses;',
      },
    },
  );
});

const SEMESTER = { id: 5, semester: 'GANJIL', tahun_ajaran: '2026/2027', tanggal_mulai: '2026-07-14', tanggal_selesai: '2026-07-25', aktif: true };
const PEKAN = {
  semester: SEMESTER,
  arsip: false,
  belum_mulai: false,
  tingkat_id: null,
  hari_ini: '2026-07-21',
  peringatan: [],
  pekan: [
    { mulai: '2026-07-13', selesai: '2026-07-19', dari: '2026-07-14', sampai: '2026-07-19', efektif: true, nomor_pekan_efektif: 1, hari_efektif: 4, penggunaan: 'KEGIATAN', keterangan: ['MPLS'], status: 'LEWAT' },
    { mulai: '2026-07-20', selesai: '2026-07-26', dari: '2026-07-20', sampai: '2026-07-25', efektif: true, nomor_pekan_efektif: 2, hari_efektif: 6, penggunaan: 'TATAP_MUKA', keterangan: [], status: 'BERJALAN' },
  ],
  bulan: [],
  total: { pekan: 2, pekan_efektif: 2, pekan_tidak_efektif: 0, pekan_tatap_muka: 1, hari_efektif: 10, penggunaan: { KEGIATAN: 1, TATAP_MUKA: 1 } },
};

/** `jawab[jenis]` mengganti hasil kueri; jenis = bagian kunci yang dikenal. */
function pasang(jawab = {}, { search = '', didukung = true, semester = {} } = {}) {
  const opsi = [];
  const tanpaBatas = [];
  const panggilan = [];
  const navigasi = [];
  const alamat = [];
  globalThis.__klien = { get: async (jalur, o) => { panggilan.push({ jalur, params: o?.params }); return { data: { data: [] } }; } };
  globalThis.__semester = {
    options: [], semesterId: 5, semesterTerpilih: { id: 5, is_aktif: true }, setSemesterId: () => {}, isLoading: false, isError: false, error: null, refetch: () => {}, ...semester,
  };
  globalThis.__akses = { didukung, memeriksa: false, galat: null, ulang: () => {} };
  const jenis = (kunci) => kunci.find((k) => ['pekan', 'realisasi', 'kehadiran', 'tingkat', 'kalender-akademik', 'agenda-akademik', 'lapkal'].includes(k));
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    navigate: (...a) => navigasi.push(a),
    searchParams: [new URLSearchParams(search), (fn) => alamat.push(String(fn(new URLSearchParams(search))))],
    queryClient: undefined,
    useQuery: (o) => {
      opsi.push(o);
      const j = jenis(o.queryKey) ?? o.queryKey[3];
      return { data: undefined, error: null, isError: false, refetch: () => {}, ...(jawab[j]?.(o) ?? {}) };
    },
    useInfiniteQuery: (o) => {
      tanpaBatas.push(o);
      return { data: undefined, error: null, isError: false, refetch: () => {}, hasNextPage: false, ...(jawab.murid?.(o) ?? {}) };
    },
  };
  const r = renderDangkal(m.halaman.default);
  return { r, opsi, tanpaBatas, panggilan, navigasi, alamat };
}

const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const terakhir = (opsi, bagian) => opsi.filter((o) => o.queryKey.includes(bagian)).at(-1);
/** Mencerminkan pilihan di halaman: kueri yang aktif pada render terakhir. */
const aktif = (h) => {
  h.opsi.length = 0;
  h.tanpaBatas.length = 0;
  h.r.render();
  return [...h.opsi, ...h.tanpaBatas].filter((o) => o.enabled !== false).map((o) => o.queryKey);
};

describe('halaman: permintaan', () => {
  const siap = { pekan: () => ({ data: PEKAN }), tingkat: () => ({ data: [{ id: 12, nama: 'VII' }] }) };

  it('awal: pekan efektif, tingkat, dan sumber kalender harian; realisasi dan kehadiran belum diminta', async () => {
    const h = pasang(siap);
    const kunci = aktif(h);
    assert.equal(kunci.length, 5);
    for (const o of h.opsi.filter((x) => x.enabled !== false)) await o.queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.map((p) => p.jalur).sort(), [
      '/api/v1/admin-sekolah/agenda-akademik',
      '/api/v1/admin-sekolah/kalender-akademik',
      '/api/v1/waka-kurikulum/laporan/pekan-efektif',
      '/api/v1/waka-kurikulum/perangkat-ajar/deadline',
      '/api/v1/waka-kurikulum/referensi/tingkat',
    ]);
    const kalender = h.panggilan.find((p) => p.jalur.endsWith('kalender-akademik'));
    assert.deepEqual(kalender.params, { dari: '2026-07-14', sampai: '2026-07-25' });
  });

  it('server tanpa waka-akses-v1: rute admin tidak dipanggil, angka tetap tampil', () => {
    const h = pasang(siap, { didukung: false });
    assert.equal(aktif(h).length, 2);
    const kartu = semua(h.r.render(), 'KartuKalender')[0].props;
    assert.equal(kartu.tile.daftar.length, 4);
    assert.match(kartu.harian.tidakTersedia, /belum tersedia di server/);
  });

  it('tab dan lapisan memuat laporannya sendiri; ?tab= lama tetap berlaku dan ditulis kembali', async () => {
    const h = pasang(siap, { search: '?tab=realisasi' });
    let pohon = h.r.render();
    assert.equal(semua(pohon, 'KartuRincian')[0].props.tab, 'guru');
    assert.equal(semua(pohon, 'KartuKalender')[0].props.lapisan, 'meng');
    assert.ok(h.opsi.some((o) => o.queryKey.includes('realisasi') && o.enabled), 'realisasi diminta pada lapisan dan tab ini');
    semua(pohon, 'KartuRincian')[0].props.onTab('kelas');
    assert.equal(h.alamat.at(-1), 'tab=kehadiran');
    pohon = h.r.render();
    await terakhir(h.opsi, 'kehadiran').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1), { jalur: '/api/v1/waka-kurikulum/laporan/kehadiran-semester', params: { rincian: 'kelas' } });
    assert.equal(h.tanpaBatas.at(-1).enabled, false, 'murid hanya pada tabnya');
  });

  it('semester arsip mengirim id-nya; tingkat diteruskan ke laporan dan kalender', async () => {
    const h = pasang(siap, { semester: { semesterTerpilih: { id: 4, is_aktif: false } } });
    semua(h.r.render(), 'Pilihan')[0].props.onPilih(12);
    h.opsi.length = 0;
    h.r.render();
    await terakhir(h.opsi, 'pekan').queryFn({}).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1).params, { semester_id: 4, tingkat_id: 12 });
    await terakhir(h.opsi, 'kalender-akademik').queryFn().catch(() => {});
    assert.equal(h.panggilan.at(-1).params.tingkat_id, 12);
  });

  it('murid diminta per halaman, halaman berikutnya hanya bila diminta; kelas tanpa tingkat_id', async () => {
    const h = pasang(siap, { search: '?tab=kehadiran' });
    semua(h.r.render(), 'PanelKelas')[0].props.onLihat(9);
    h.r.render();
    const o = h.tanpaBatas.at(-1);
    assert.equal(o.enabled, true);
    await o.queryFn({ pageParam: 2 }).catch(() => {});
    assert.deepEqual(h.panggilan.at(-1).params, { rincian: 'murid', halaman: 2, per_halaman: 25, kelas_id: 9 });
    const hal = (n, total) => ({ murid: { total_data: total, data: Array.from({ length: n }, (_, i) => ({ siswa_id: i })) } });
    assert.equal(o.getNextPageParam(hal(25, 40), [hal(25, 40)]), 2);
    assert.equal(o.getNextPageParam(hal(15, 40), [hal(25, 40), hal(15, 40)]), undefined);
  });
});

const persen = (bagian, total) => (bagian * 100) / total;
const hadir = (ada, wajib) => ({ hari_wajib: wajib, hadir: ada, persen: persen(ada, wajib) });
const jp = (ada, tempo) => ({ jp_jatuh_tempo: tempo, jp_terealisasi: ada, persen: persen(ada, tempo) });
const hariServer = (tanggal, hariKe, status, lain = {}) => ({
  tanggal, hari_ke: hariKe, pekan_ke: 1, status, agenda: [], kehadiran: null, realisasi: null, sebagian_kelas_masuk: false, ...lain,
});
const HARIAN = {
  semester: SEMESTER,
  arsip: false,
  belum_mulai: false,
  hari_ini: '2026-07-21',
  peringatan: [],
  hari: [
    hariServer('2026-07-14', 2, 'TATAP_MUKA', { kehadiran: hadir(96, 100), realisasi: jp(33, 40) }),
    hariServer('2026-07-15', 3, 'KEPERLUAN_LAIN', { agenda: [{ nama: 'MPLS', jenis: 'KEGIATAN', lingkup: 'SEKOLAH' }] }),
    hariServer('2026-07-16', 4, 'LIBUR'),
    hariServer('2026-07-17', 5, 'LIBUR', { kehadiran: hadir(18, 20), sebagian_kelas_masuk: true }),
    hariServer('2026-07-18', 6, 'TATAP_MUKA'),
    hariServer('2026-07-20', 1, 'TATAP_MUKA', { kehadiran: hadir(90, 100), realisasi: jp(79, 100) }),
    hariServer('2026-07-22', 3, 'TATAP_MUKA'),
  ],
  pola_hari: [
    { hari_ke: 1, nama: 'Senin', jumlah_hari: 1, kehadiran: hadir(90, 100), realisasi: jp(79, 100) },
    { hari_ke: 2, nama: 'Selasa', jumlah_hari: 1, kehadiran: hadir(96, 100), realisasi: jp(33, 40) },
  ],
  hari_terendah: { kehadiran: 1, realisasi: 1 },
  agenda_mendatang: [],
};

describe('halaman: angka per hari', () => {
  const siap = () => ({ pekan: () => ({ data: PEKAN }), tingkat: () => ({ data: [{ id: 12, nama: 'VII' }] }) });
  const kueriHarian = (h) => [...h.opsi].reverse().find((o) => o.queryKey[3] === 'harian');
  const kartu = (h) => semua(h.r.render(), 'KartuKalender')[0].props;
  const buka = (h, lapisan) => { kartu(h).onLapisan(lapisan); return aktif(h); };
  const jawabServer = (h, jawaban) => {
    globalThis.__klien.get = async (jalur, o) => {
      h.panggilan.push({ jalur, params: o?.params });
      return jawaban(jalur);
    };
  };

  it('hanya diminta saat lapisan angka dibuka, satu kunci untuk kedua lapisan, tanpa parameter berlebih', async () => {
    const h = pasang(siap());
    assert.ok(aktif(h).every((k) => k[3] !== 'harian'), 'tidak diminta saat halaman dimuat');
    assert.equal(kartu(h).angkaHari, undefined);

    const meng = buka(h, 'meng').filter((k) => k[3] === 'harian');
    assert.equal(meng.length, 1);
    jawabServer(h, () => ({ data: HARIAN }));
    await kueriHarian(h).queryFn({});
    assert.deepEqual(h.panggilan, [{ jalur: '/api/v1/waka-kurikulum/laporan/kalender-harian', params: {} }]);
    assert.deepEqual(kartu(h).harian, { memuat: true });
    assert.deepEqual(buka(h, 'hadir').filter((k) => k[3] === 'harian'), meng);
  });

  it('semester arsip dan tingkat ikut ke kalender harian', async () => {
    const h = pasang(siap(), { semester: { semesterTerpilih: { id: 4, is_aktif: false } } });
    semua(h.r.render(), 'Pilihan')[0].props.onPilih(12);
    buka(h, 'hadir');
    jawabServer(h, () => ({ data: HARIAN }));
    await kueriHarian(h).queryFn({});
    assert.deepEqual(h.panggilan.at(-1).params, { semester_id: 4, tingkat_id: 12 });
  });

  it('kotak, pola, dan baris rincian hari berasal dari jawaban server', async () => {
    const jawab = siap();
    const h = pasang(jawab);
    buka(h, 'meng');
    jawabServer(h, () => ({ data: HARIAN }));
    const data = await kueriHarian(h).queryFn({});
    jawab.harian = () => ({ data });

    const jenis = (p) => Object.fromEntries(p.harian.kolom.flatMap((k) => k.hari).map((x) => [x.tanggal.slice(8), x.jenis]));
    let props = kartu(h);
    assert.deepEqual(
      ['13', '14', '15', '16', '17', '18', '20', '22'].map((t) => jenis(props)[t]),
      ['luar', 'b2', 'lain', 'tidak', 'tidak', 'belum', 'b1', 'belum'],
    );
    assert.deepEqual(props.harian.pola.slice(0, 3), [
      { nama: 'Senin', persen: 79, teks: '79%' },
      { nama: 'Selasa', persen: 82.5, teks: '82,5%' },
      { nama: 'Rabu', persen: 0, teks: '-' },
    ]);
    assert.deepEqual(props.angkaHari.get('2026-07-14'), {
      realisasi: 'Terlaksana 33 dari 40 JP (82,5%)', hadir: 'Hadir 96 dari 100 murid (96%)', sebagianKelasMasuk: false,
    });
    assert.equal(props.angkaHari.get('2026-07-17').sebagianKelasMasuk, true);

    buka(h, 'hadir');
    props = kartu(h);
    assert.deepEqual(['14', '15', '16', '17', '20'].map((t) => jenis(props)[t]), ['b5', 'belum', 'tidak', 'b2', 'b2']);
    const ket = (t) => m.aturan.labelKotak(props.harian.kolom.flatMap((k) => k.hari).find((x) => x.tanggal === `2026-07-${t}`));
    assert.match(ket('14'), /hadir 96%/);
    assert.match(ket('18'), /belum ada angka/);
    assert.match(ket('22'), /belum berjalan/);

    // Kartu nyata: memilih satu kotak menampilkan baris angkanya.
    const k = renderDangkal(m.kartu.default, props);
    const isi = () => semua(k.render(), 'Sumber').map((s) => s.props).find((s) => s.sumber === props.harian).children();
    const dalam = renderDangkal(isi().type, isi().props);
    assert.match(teksPohon(semua(dalam.render(), 'Petunjuk')[0]), /agenda dan angka hari itu/);
    isi().props.onPilih('2026-07-14');
    const rincian = semua(dalam.render(isi().props), 'RincianHari')[0];
    const teks = teksPohon(renderDangkal(rincian.type, rincian.props).render());
    assert.match(teks, /Terlaksana 33 dari 40 JP \(82,5%\)/);
    assert.match(teks, /Hadir 96 dari 100 murid \(96%\)/);
  });

  it('server tanpa rute: keterangan lama, tidak diminta lagi, dan tanpa permintaan tenggat tambahan', async () => {
    const jawab = siap();
    const h = pasang(jawab);
    buka(h, 'meng');
    jawabServer(h, () => { throw Object.assign(new Error('404'), { response: { status: 404, data: { error: 'Endpoint not found' } } }); });
    const error = await kueriHarian(h).queryFn({}).catch((e) => e);
    jawab.harian = () => ({ error, isError: true });

    const props = kartu(h);
    assert.deepEqual(props.harian, { tidakTersedia: m.aturan.PESAN_TANPA_HARIAN });
    assert.equal(props.angkaHari, undefined);
    assert.equal(h.navigasi.length, 0);
    for (const lapisan of ['meng', 'hadir']) {
      const kunci = buka(h, lapisan);
      assert.ok(kunci.every((k) => k[3] !== 'harian' && k[1] !== 'lapkal'), lapisan);
    }
  });

  it('404 data tidak ditemukan bukan server tanpa rute: galatnya tampil', async () => {
    const jawab = siap();
    const h = pasang(jawab);
    buka(h, 'hadir');
    jawabServer(h, () => { throw Object.assign(new Error('404'), { response: { status: 404, data: { kode: 'TIDAK_DITEMUKAN', msg: 'Data tidak ditemukan.' } } }); });
    const error = await kueriHarian(h).queryFn({}).catch((e) => e);
    jawab.harian = () => ({ error, isError: true });
    const sumber = kartu(h).harian;
    assert.equal(sumber.tidakTersedia, undefined);
    assert.ok(sumber.galat);
  });
});

describe('halaman: keadaan', () => {
  it('memuat, lalu kalender belum diatur', () => {
    assert.equal(semua(pasang().r.render(), 'Memuat').length, 1);
    const h = pasang({ pekan: () => ({ data: { ...PEKAN, total: null, peringatan: ['SEMESTER_TANPA_TANGGAL'], semester: null } }) });
    const pohon = h.r.render();
    assert.equal(semua(pohon, 'KeadaanKosong')[0].props.judul, 'Kalender semester belum diatur');
    assert.equal(semua(pohon, 'KartuKalender').length, 0);
  });

  it('403 laporan mengalihkan ke halaman terlarang; galat daftar semester hanya peringatan', () => {
    const galat = Object.assign(new Error('x'), { info: { tanpaAkses: true, jenis: 'akses_ditolak' } });
    const h = pasang({ pekan: () => ({ error: galat, isError: true }) });
    assert.deepEqual(h.navigasi.at(-1), ['/forbidden', { replace: true }]);
    const s = pasang({ pekan: () => ({ data: PEKAN }) }, { semester: { isError: true, error: new Error('putus'), semesterTerpilih: null } });
    assert.equal(semua(s.r.render(), 'KeadaanGagal')[0].props.judul, 'Daftar semester belum dapat dimuat');
    assert.equal(s.navigasi.length, 0);
  });

  it('pekan efektif gagal: satu pesan dengan coba lagi, tab rincian tetap dapat dipakai', () => {
    const galat = Object.assign(new Error('x'), { info: { jenis: 'server', pesan: 'Laporan sementara tidak tersedia.', bisaCobaLagi: true } });
    const pohon = pasang({ pekan: () => ({ error: galat, isError: true }) }).r.render();
    const gagal = semua(pohon, 'KeadaanGagal');
    assert.deepEqual(gagal.map((g) => g.props.pesan), ['Laporan sementara tidak tersedia.']);
    assert.equal(typeof gagal[0].props.onUlang, 'function');
    assert.equal(semua(pohon, 'KartuRincian').length, 1);
    assert.equal(semua(pohon, 'KartuKalender').length, 0);
  });

  it('kalender akademik gagal: hanya kalender harian yang menawarkan coba lagi', () => {
    const h = pasang({ pekan: () => ({ data: PEKAN }), 'kalender-akademik': () => ({ isError: true, error: new Error('Kalender belum dapat dimuat.') }) });
    const kartu = semua(h.r.render(), 'KartuKalender')[0].props;
    assert.equal(kartu.harian.galat, 'Kalender belum dapat dimuat.');
    assert.equal(kartu.tile.daftar.length, 4);
    assert.equal(h.navigasi.length, 0);
  });
});

describe('halaman: luring, halaman murid berikutnya, dan semester arsip', () => {
  const siap = (lain = {}) => ({ pekan: () => ({ data: PEKAN }), ...lain });
  const halamanSatu = (lain = {}) => ({ total: {}, peringatan: [], murid: { total_data: 40, data: [{ siswa_id: 1, nama: 'Ani' }] }, ...lain });
  const murid = (h) => semua(h.r.render(), 'PanelMurid')[0].props.sumber;

  it('pemeriksaan akses tertahan karena luring: pesan dengan coba lagi, bukan rangka terus', () => {
    const h = pasang(siap());
    let diulang = 0;
    globalThis.__akses = { didukung: false, memeriksa: true, galat: false, luring: true, ulang: () => { diulang += 1; } };
    const sumber = semua(h.r.render(), 'KartuKalender')[0].props.harian;
    assert.equal(sumber.memuat, undefined);
    assert.match(sumber.galat, /belum dapat diperiksa/);
    sumber.onUlang();
    assert.equal(diulang, 1);
  });

  it('daftar semester tertahan karena luring: diberi tahu', () => {
    const h = pasang(siap(), { semester: { luring: true, semesterTerpilih: null } });
    assert.equal(semua(h.r.render(), 'KeadaanGagal')[0].props.judul, 'Daftar semester belum dapat dimuat');
  });

  it('halaman murid berikutnya gagal: pesan dengan coba lagi, baris yang ada tetap', () => {
    let diambil = 0;
    const error = Object.assign(new Error('x'), { info: { jenis: 'jaringan', pesan: 'Sambungan terputus.', bisaCobaLagi: true } });
    const h = pasang(siap({
      murid: () => ({
        data: { pages: [halamanSatu({ murid: { total_data: 40, data: Array.from({ length: 25 }, (_, i) => ({ siswa_id: i, nama: `Murid ${i}` })) } })] },
        hasNextPage: true, isError: true, isFetchNextPageError: true, error, fetchNextPage: () => { diambil += 1; },
      }),
    }), { search: '?tab=kehadiran' });
    semua(h.r.render(), 'KartuRincian')[0].props.onTab('murid');
    const sumber = murid(h);
    assert.equal(sumber.murid.length, 25);
    assert.equal(sumber.galatLagi?.galat, 'Sambungan terputus.');
    sumber.galatLagi.onUlang();
    assert.equal(diambil, 1);

    // Panel nyata: pesan tampil, tombol "murid berikutnya" diganti "Coba lagi".
    const panel = semua(h.r.render(), 'PanelMurid')[0];
    const d = renderDangkal(panel.type, panel.props);
    const isi = () => semua(d.render(), 'Sumber')[0].props.children();
    semua(isi(), 'Lagi')[0].props.onKlik();
    assert.equal(semua(isi(), 'KeadaanGagal')[0].props.judul, 'Murid berikutnya belum bisa dimuat');
    assert.deepEqual(semua(isi(), 'Lagi').map((e) => e.props.teks), ['Ringkas daftar']);
  });

  it('laporan murid tanpa angka: alasan dari server, bukan "tidak ada murid"', () => {
    const h = pasang(siap({
      murid: () => ({ data: { pages: [halamanSatu({ total: null, peringatan: ['SEMESTER_TANPA_TANGGAL'], murid: { total_data: 0, data: [] } })] } }),
    }), { search: '?tab=kehadiran' });
    semua(h.r.render(), 'KartuRincian')[0].props.onTab('murid');
    const sumber = murid(h);
    assert.equal(sumber.total, undefined);
    assert.ok(sumber.kosong);
  });

  it('semester arsip tanpa angka tetap diberi banner baca saja; semester yang belum mulai tidak', () => {
    const arsip = { semester: { semesterId: 4, semesterTerpilih: { id: 4, is_aktif: false } } };
    const banner = (lain) => semua(
      pasang({ pekan: () => ({ data: { ...PEKAN, total: null, peringatan: ['SEMESTER_TANPA_TANGGAL'], ...lain } }) }, arsip).r.render(),
      'BannerArsip',
    );
    assert.equal(banner({})[0]?.props.teks, 'Semester arsip. Laporan hanya untuk dibaca.');
    assert.equal(banner({ belum_mulai: true }).length, 0);
  });
});

describe('tabel realisasi per guru', () => {
  it('25 baris per halaman; saringan kembali ke halaman pertama', () => {
    globalThis.__uji = {};
    const baris = Array.from({ length: 30 }, (_, i) => ({
      pegawai_id: i, nama_guru: `Guru ${i}`, nama_mapel: 'IPA', nama_kelas: 'VII A', jp_terealisasi: i < 26 ? 1 : 9, jp_jatuh_tempo: 10,
    }));
    const d = renderDangkal(m.panel.PanelGuru, {
      sumber: { data: { total: {}, data: baris } }, semester: SEMESTER, onRentang: () => {},
    });
    const isi = () => semua(d.render(), 'Sumber')[0].props.children();
    const nama = () => semua(isi(), 'th').map(teksPohon);
    assert.equal(nama().length, 25);
    semua(isi(), 'KakiHalaman')[0].props.onHalaman(1);
    assert.deepEqual(nama(), ['Guru 25', 'Guru 26', 'Guru 27', 'Guru 28', 'Guru 29']);
    cariSemua(isi(), (el) => el.props?.className === 'lk-ch')[0].props.onClick();
    assert.equal(nama()[0], 'Guru 0');
    assert.equal(semua(isi(), 'KakiHalaman')[0].props.total, 26);
  });
});

describe('aturan', () => {
  const status = (tambahan) => ({ sifat: 'MASUK_KBM', sumber: 'POLA_MINGGUAN', pola: 'BELAJAR', judul: null, agenda_ids: [], ...tambahan });

  it('jenis hari mengikuti status server', () => {
    const { jenisHari } = m.aturan;
    assert.equal(jenisHari(null), 'luar');
    assert.equal(jenisHari(status({ sumber: 'SEMESTER' })), 'luar');
    assert.equal(jenisHari(status({})), 'tatap');
    assert.equal(jenisHari(status({ sifat: 'PULANG_CEPAT' })), 'tatap');
    assert.equal(jenisHari(status({ sifat: 'LIBUR', sumber: 'LIBUR_NASIONAL' })), 'tidak');
    assert.equal(jenisHari(status({ sifat: 'MASUK_NON_KBM' })), 'tidak', 'ekstrakurikuler tanpa KBM');
    assert.equal(jenisHari(status({ sifat: 'MASUK_NON_KBM', sumber: 'AGENDA' })), 'lain');
    assert.equal(jenisHari(status({ sifat: 'MASUK_NON_KBM', sumber: 'AGENDA', pola: 'LIBUR' })), 'tidak', 'kegiatan di hari libur');
  });

  it('kolom kalender: enam hari per pekan, nama agenda, tenggat, dan hari di luar semester', () => {
    const kolom = m.aturan.susunKolom({
      semester: SEMESTER,
      pekan: PEKAN.pekan,
      kalender: [{ tanggal: '2026-07-14', ...status({ sumber: 'AGENDA', sifat: 'MASUK_NON_KBM', judul: 'MPLS', agenda_ids: ['a1'] }) }],
      agenda: [{ id: 'a1', judul: 'Masa pengenalan' }],
      tenggat: [{ tanggal_deadline: '2026-07-14', jenis: { label: 'Modul ajar' } }, { tanggal_deadline: '2026-09-01' }],
    });
    assert.equal(kolom.length, 2);
    assert.deepEqual(kolom[0].hari.map((h) => h.jenis), ['luar', 'lain', 'luar', 'luar', 'luar', 'luar']);
    assert.deepEqual(kolom[0].hari[1].agenda, ['Masa pengenalan']);
    assert.deepEqual(kolom[0].hari[1].tenggat, ['Modul ajar']);
    assert.equal(m.aturan.labelKotak(kolom[0].hari[1]), 'Selasa, 14 Juli 2026, asesmen, kegiatan, atau administrasi. Masa pengenalan. Tenggat Modul ajar');
  });

  it('pola disebut hari efektif hanya bila jumlahnya sama dengan hitungan server', () => {
    const kolom = [{ hari: ['tatap', 'lain', 'tidak', 'luar', 'tatap', 'tidak'].map((jenis) => ({ jenis })) }];
    assert.equal(m.aturan.susunPola(kolom, 3)[0].teks, '1 hari efektif');
    assert.equal(m.aturan.susunPola(kolom, 2)[0].teks, '1 hari masuk');
  });

  it('rentang: sisi kosong memakai batas semester; terbalik dan di luar semester ditolak', () => {
    const { susunRentang } = m.aturan;
    assert.deepEqual(susunRentang({ dari: '2026-07-20', sampai: '' }, SEMESTER), { rentang: { dari: '2026-07-20', sampai: '2026-07-25' } });
    assert.match(susunRentang({ dari: '2026-07-25', sampai: '2026-07-20' }, SEMESTER).galat, /sebelum tanggal akhir/);
    assert.match(susunRentang({ dari: '2026-07-01', sampai: '2026-07-20' }, SEMESTER).galat, /di dalam semester ini/);
  });

  it('angka, saringan guru, dan alamat', () => {
    const data = {
      total: { persen_terealisasi: 99.96, jp_terealisasi: 1200, jp_jatuh_tempo: 1201, jp_terjadwal: 2400 },
      data: [{ nama_guru: 'Sari', nama_mapel: 'IPA', nama_kelas: 'VII A', persen_terealisasi: 70, jp_terealisasi: 7, jp_jatuh_tempo: 10 }, { nama_guru: 'Budi', nama_mapel: 'IPS', nama_kelas: 'VII B', persen_terealisasi: null, jp_terealisasi: 0, jp_jatuh_tempo: 0 }],
    };
    assert.deepEqual(m.aturan.tileRealisasi(data).map((t) => t.nilai), ['99,9%', '1.200', '2.400', '1']);
    assert.equal(m.aturan.saringGuru(data.data, { cari: 'vii b', hanyaRendah: false }).length, 1);
    assert.equal(m.aturan.saringGuru(data.data, { cari: '', hanyaRendah: true })[0].nama_guru, 'Sari');
    assert.deepEqual(m.aturan.awalDariAlamat('kehadiran'), { lapisan: 'hadir', rincian: 'kelas' });
    assert.equal(m.aturan.tabAlamat('bulan'), 'pekan');
  });

  it('"Di bawah 80%" dari JP terlaksana dibagi JP jatuh tempo; jatuh tempo 0 tanpa tanda', () => {
    const baris = (jp_terealisasi, jp_jatuh_tempo, persen_terealisasi) => ({ jp_terealisasi, jp_jatuh_tempo, persen_terealisasi });
    assert.equal(m.aturan.rendahRealisasi(baris(79, 100, 79)), true);
    assert.equal(m.aturan.rendahRealisasi(baris(80, 100, 80)), false);
    assert.equal(m.aturan.rendahRealisasi(baris(4, 5, 80)), false);
    // Persen server yang sudah dibulatkan tidak menentukan tanda.
    assert.equal(m.aturan.rendahRealisasi(baris(1999, 2500, 80)), true);
    assert.equal(m.aturan.rendahRealisasi(baris(0, 0, 0)), false);
    assert.equal(m.aturan.rendahRealisasi(baris(0, 0, null)), false);
    assert.equal(m.aturan.jumlahRendah([baris(1, 10, 10), baris(0, 0, 0)]), 1);
  });

  it('teks halaman tanpa em dash, "siswa", atau kata ganti', () => {
    const h = pasang({ pekan: () => ({ data: PEKAN }) });
    assert.doesNotMatch(teksPohon(h.r.render()), /—|\bAnda\b|\bsiswa\b|\bkamu\b/i);
  });
});
