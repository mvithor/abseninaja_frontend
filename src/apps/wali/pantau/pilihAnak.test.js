// Pilih anak di Nilai, Ekskul, dan Prestasi: hook data (kunci, header, penolakan jawaban anak lain) dan sambungan halaman.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

const A = '/api/v1/mobile/wali-siswa';
const TAJUK = { 'X-Client-Features': 'wali-pilih-anak-v1' };

let hook;
let hal;
before(async () => {
  globalThis.__uji = {};
  hook = await muatModulUji({ data: 'src/components/wali-mobile/useMobileWali.js' }, {
    tiruan: {
      'sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', userId: 7 });",
      'apiMobile$': 'export default { get: (url, cfg) => globalThis.__uji.get(url, cfg) }; export const masukMobile = async () => {};',
    },
  });
  const tiruanHook = ['useNamaAnakBeranda', 'useOpsiNilai', 'useNilai', 'useEkskulAnak', 'useKatalogEkskul', 'useJumlahPrestasi', 'usePrestasi', 'usePrestasiDetail']
    .map((n) => `export const ${n} = (...a) => (globalThis.__uji.hook('${n}', a));`)
    .join('\n');
  hal = await muatModulUji({
    pilihan: 'src/apps/wali/pantau/useAnakPilihan.js',
    bilah: 'src/apps/wali/pantau/BilahPilihAnak.jsx',
    nilai: 'src/views/apps/wali/NilaiWali.jsx',
    ekskul: 'src/views/apps/wali/EkskulWali.jsx',
    prestasi: 'src/views/apps/wali/PrestasiWali.jsx',
    rincian: 'src/views/apps/wali/PrestasiDetailWali.jsx',
  }, {
    tiruan: {
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif' });",
      'wali-mobile/apiMobile$': 'export const masukMobile = async () => {};',
      'wali-mobile/useMobileWali$': tiruanHook,
      'dasbor/Info$': 'export default function Info() { return null; }',
    },
  });
});

// Menjalankan satu hook dan mengembalikan opsi kueri yang dibentuknya beserta permintaan yang dikirim queryFn.
const jalankan = async (panggil, jawab = () => ({})) => {
  const kirim = [];
  let opsi;
  globalThis.__uji = {
    useQuery: (o) => { opsi = o; return {}; },
    get: async (url, cfg) => { kirim.push([url, cfg]); return { data: jawab(url, cfg) }; },
  };
  renderDangkal(function Pakai() { panggil(); return null; });
  return { opsi, kirim, ambil: () => opsi.queryFn() };
};
const PILIH = { fitur: true, siswaId: 'b', aktif: true };
const LAMA = { fitur: false, siswaId: null, aktif: true };

describe('hook data per anak', () => {
  const semua = [
    ['opsi nilai', () => hook.data.useOpsiNilai, ['opsi-nilai'], '/nilai-mapel/options'],
    ['roster nilai', () => (anak) => hook.data.useNilai({ kategori: 'PTS', semester: 'ganjil', posisi: 1 }, anak), ['nilai', 'PTS', 'ganjil', 1], '/nilai-mapel/roster'],
    ['ekskul anak', () => hook.data.useEkskulAnak, ['ekskul-anak'], '/ekskul-anak'],
    ['katalog ekskul', () => hook.data.useKatalogEkskul, ['katalog-ekskul'], '/ekskul-anak/list-ekskul-sekolah'],
    ['daftar prestasi', () => (anak) => hook.data.usePrestasi({ jenis: 'AKADEMIK', page: 2, q: 'x' }, anak), ['prestasi', 'AKADEMIK', 2, 'x'], '/prestasi-anak/akademik'],
    ['rincian prestasi', () => (anak) => hook.data.usePrestasiDetail('p1', anak), ['prestasi-detail', 'p1'], '/prestasi-anak/p1'],
  ];

  for (const [nama, pakai, kunci, rute] of semua) {
    it(`${nama}: server lama sama seperti semula; server baru membawa anak di kunci, header, dan siswa_id`, async () => {
      for (const anak of [undefined, LAMA]) {
        const lama = await jalankan(() => pakai()(anak));
        assert.deepEqual(lama.opsi.queryKey, ['wali-mobile', ...kunci, 7]);
        await lama.ambil();
        assert.equal(lama.kirim[0][0], `${A}${rute}`);
        assert.equal(lama.kirim[0][1].headers, undefined);
        assert.equal(lama.kirim[0][1].params?.siswa_id, undefined);
      }
      const baru = await jalankan(() => pakai()(PILIH), () => ({ siswa_id: 'b' }));
      assert.deepEqual(baru.opsi.queryKey, ['wali-mobile', ...kunci, 'anak', 'b', 7]);
      await baru.ambil();
      assert.deepEqual(baru.kirim[0][1].headers, TAJUK);
      assert.equal(baru.kirim[0][1].params.siswa_id, 'b');
    });
  }

  it('jawaban untuk anak lain, tanpa gema, atau berisi anak lain ditolak', async () => {
    for (const isi of [{ siswa_id: 'a' }, {}, { siswa_id: 'b', anak: [{ siswa: { id: 'a' } }] }]) {
      const { ambil } = await jalankan(() => hook.data.useEkskulAnak(PILIH), () => isi);
      await assert.rejects(ambil, /bukan milik anak/);
    }
    const { ambil } = await jalankan(() => hook.data.useEkskulAnak(PILIH), () => ({ siswa_id: 'b', anak: [{ siswa: { id: 'b' } }] }));
    assert.equal((await ambil()).anak.length, 1);
  });

  it('sesudah mengajukan izin, riwayat cadangan ikut dibatalkan', () => {
    const batal = [];
    let opsi;
    globalThis.__uji = {
      queryClient: { invalidateQueries: (s) => batal.push(s.queryKey?.join('/')) },
      useMutation: (o) => { opsi = o; return {}; },
      useQuery: () => ({ data: undefined }),
    };
    renderDangkal(function Pakai() { hook.data.useAjukanIzin(); return null; });
    opsi.onSuccess();
    assert.ok(batal.includes('wali-mobile/izin-riwayat'));
  });

  it('data lama hanya dipertahankan untuk anak dan akun yang sama', async () => {
    const { opsi } = await jalankan(() => hook.data.usePrestasi({}, PILIH));
    const dari = (queryKey) => opsi.placeholderData('lama', { queryKey });
    assert.equal(dari(['wali-mobile', 'prestasi', 'anak', 'b', 7]), 'lama');
    assert.equal(dari(['wali-mobile', 'prestasi', 'anak', 'a', 7]), undefined);
    assert.equal(dari(['wali-mobile', 'prestasi', 'anak', 'b', 8]), undefined);
    assert.equal(dari(['wali-mobile', 'prestasi', 'SEMUA', 7]), undefined);
  });

  it('riwayat dan rekap kehadiran membawa header bersama siswa_id; data pengganti riwayat hanya dari anak yang sama', async () => {
    for (const [pakai, rute] of [
      [() => hook.data.useRekapKehadiran('b'), '/insight-kehadiran-anak'],
      [() => hook.data.useRiwayatKehadiran('b', { month: 12, year: 2026 }), '/insight-kehadiran-anak/riwayat'],
    ]) {
      const h = await jalankan(pakai);
      await h.ambil();
      assert.equal(h.kirim[0][0], `${A}${rute}`);
      assert.deepEqual(h.kirim[0][1].headers, TAJUK);
      assert.equal(h.kirim[0][1].params.siswa_id, 'b');
    }
    const { opsi } = await jalankan(() => hook.data.useRiwayatKehadiran('b', { month: 12, year: 2026 }));
    const dari = (queryKey) => opsi.placeholderData('lama', { queryKey });
    assert.equal(dari(['wali-mobile', 'riwayat', 2026, 11, 'anak', 'b', 7]), 'lama');
    assert.equal(dari(['wali-mobile', 'riwayat', 2026, 11, 'anak', 'a', 7]), undefined);
    assert.equal(dari(opsi.queryKey.map((k) => (k === 'b' ? 'a' : k))), undefined);
  });

  it('jumlah prestasi: dua permintaan untuk satu anak saja, dan jawaban anak lain ditolak', async () => {
    const jumlah = await jalankan(() => hook.data.useJumlahPrestasi(PILIH), () => ({ siswa_id: 'b', meta: { total: 3 } }));
    assert.deepEqual(jumlah.opsi.queryKey, ['wali-mobile', 'prestasi-jumlah', 'anak', 'b', 7]);
    assert.deepEqual(await jumlah.ambil(), { AKADEMIK: 3, NON_AKADEMIK: 3 });
    assert.deepEqual(jumlah.kirim.map(([, c]) => c.params), [{ limit: 1, siswa_id: 'b' }, { limit: 1, siswa_id: 'b' }]);
    const lain = await jalankan(() => hook.data.useJumlahPrestasi(PILIH), () => ({ siswa_id: 'a', meta: { total: 3 } }));
    await assert.rejects(lain.ambil, /bukan milik anak/);
    const lama = await jalankan(() => hook.data.useJumlahPrestasi(LAMA));
    assert.deepEqual(lama.opsi.queryKey, ['wali-mobile', 'prestasi-jumlah', 7]);
  });

  it('tautan notifikasi di server baru: header tanpa siswa_id, supaya semua anak dicari', async () => {
    const { opsi, kirim, ambil } = await jalankan(() => hook.data.usePrestasiDetail('p1', { ...PILIH, siswaId: null }));
    assert.deepEqual(opsi.queryKey, ['wali-mobile', 'prestasi-detail', 'p1', 'anak', '', 7]);
    await ambil();
    assert.deepEqual(kirim[0][1].headers, TAJUK);
    assert.equal(kirim[0][1].params, undefined);
  });
});

const ANAK = [
  { siswa_id: 'a', nama_siswa: 'Raka Mahendra', nama_sekolah: 'SMK A', timezone_sekolah: 'Asia/Jakarta' },
  { siswa_id: 'b', nama_siswa: 'Salsa Kirana', nama_sekolah: 'SMK B', timezone_sekolah: 'Asia/Jayapura' },
];
const namaAnak = (daftar = ANAK, fitur = true) => ({ isPending: false, data: { data: daftar, meta: fitur ? { fitur: ['wali-pilih-anak-v1'] } : undefined } });
const url = (teks) => [new URLSearchParams(teks), () => {}];

// Halaman dengan hook data tiruan; `catat` menyimpan argumen tiap hook pada render terakhir.
const siapkan = (jawab, searchParams = '') => {
  const catat = {};
  globalThis.__uji = { searchParams: url(searchParams), hook: (nama, a) => { catat[nama] = a; return jawab[nama]?.(a) ?? { isPending: true }; } };
  return catat;
};
const bilah = (pohon) => cariSemua(pohon, (el, n) => n === 'BilahPilihAnak');
const panggil = (fn) => { let hasil; renderDangkal(function Pakai() { hasil = fn(); return null; }); return hasil; };

describe('anak terpilih', () => {
  const baca = (nama, q = '') => {
    siapkan({ useNamaAnakBeranda: () => nama }, q);
    return panggil(() => hal.pilihan.default());
  };

  it('server baru: dari alamat, atau anak pertama bila tidak dikenal; nama sekolah hanya bila berbeda', () => {
    assert.equal(baca(namaAnak(), 'anak=b').param.siswaId, 'b');
    assert.equal(baca(namaAnak(), 'anak=zz').param.siswaId, 'a');
    assert.deepEqual(baca(namaAnak()).pilihan.map((a) => a.sub), ['SMK A', 'SMK B']);
    assert.deepEqual(baca(namaAnak(ANAK.map((a) => ({ ...a, nama_sekolah: 'SMK A' })))).pilihan.map((a) => a.sub), [undefined, undefined]);
  });

  it('server lama tidak memilih anak; data menunggu daftar anak; wali tanpa anak tidak meminta apa pun', () => {
    assert.deepEqual(baca(namaAnak(ANAK, false), 'anak=b').param, { fitur: false, siswaId: null, aktif: true });
    assert.equal(baca({ isPending: true }).param.aktif, false);
    const kosong = baca(namaAnak([]));
    assert.equal(kosong.tanpaAnak, true);
    assert.equal(kosong.param.aktif, false);
  });

  it('daftar anak gagal sementara alamat menyebut anak: permintaan data ditahan; tanpa ?anak= seperti server lama', () => {
    const gagal = { isPending: false, isError: true, error: { response: { status: 500 } }, refetch: () => {} };
    const dengan = baca(gagal, 'anak=b');
    assert.equal(dengan.param.aktif, false);
    assert.ok(dengan.galat);
    const tanpa = baca(gagal);
    assert.equal(tanpa.param.aktif, true);
    assert.equal(tanpa.galat, null);
  });

  it('satu anak ditulis sebagai nama dan kelas, dua anak sebagai pilihan', () => {
    const satu = renderDangkal(hal.bilah.default, { daftar: [{ id: 'a', nama: 'Raka' }], onPilih: () => {}, kelas: 'X TKJ 1' }).render();
    assert.deepEqual(satu.props, { id: 'a', nama: 'Raka', kelas: 'X TKJ 1' });
    assert.equal(cariSemua(satu, (el, n) => n === 'PilihAnak').length, 0);
    const dua = renderDangkal(hal.bilah.default, { daftar: [{ id: 'a', nama: 'R' }, { id: 'b', nama: 'S' }], terpilih: 'b', onPilih: () => {} }).render();
    assert.equal(dua.props.terpilih, 'b');
  });
});

describe('daftar anak gagal dengan ?anak=', () => {
  it('Nilai, Ekskul, dan Prestasi menampilkan galatnya dengan coba lagi, bukan data anak lain', () => {
    const gagal = { isPending: false, isError: true, error: { response: { status: 500 } }, refetch: () => {} };
    for (const halaman of ['nilai', 'ekskul', 'prestasi', 'rincian']) {
      siapkan({ useNamaAnakBeranda: () => gagal }, 'anak=b');
      const pohon = renderDangkal(hal[halaman].default).render();
      const kartu = cariSemua(pohon, (el, n) => n === 'KeadaanPantau');
      assert.equal(kartu.length, 1, halaman);
      assert.equal(kartu[0].props.query.isError, true, halaman);
    }
  });
});

describe('Nilai per anak', () => {
  const opsi = (kelas, semester = 'genap') => ({ data: { data: { kelas: { nama_kelas: kelas }, tahun_ajaran: { tahun_ajaran: '2026/2027' }, semester: { ganjil: {}, genap: {} }, semester_aktif: { semester } } } });
  const jawab = (adaOpsi = true) => ({
    useNamaAnakBeranda: () => namaAnak(),
    useOpsiNilai: ([anak]) => (adaOpsi ? opsi(anak.siswaId === 'b' ? 'XI RPL' : 'X TKJ') : { isPending: true }),
  });

  it('anak terpilih diteruskan, tanpa keterangan satu anak, dan roster menunggu semester sekolahnya', () => {
    let catat = siapkan(jawab(false), 'anak=b');
    renderDangkal(hal.nilai.default);
    assert.equal(catat.useOpsiNilai[0].siswaId, 'b');
    assert.equal(catat.useNilai[1].aktif, false);

    catat = siapkan(jawab(), 'anak=b');
    const pohon = renderDangkal(hal.nilai.default).render();
    assert.equal(bilah(pohon)[0].props.kelas, 'XI RPL');
    assert.deepEqual(catat.useNilai[1], { fitur: true, siswaId: 'b', aktif: true });
    const isi = cariSemua(pohon, (el, n) => n === 'KeadaanPantau')[0].props.children();
    assert.doesNotMatch(teksPohon(isi), /Nilai ini untuk anak/);
  });

  it('semester yang dipilih untuk satu anak tidak terbawa ke anak lain', () => {
    const catat = siapkan(jawab(), 'anak=a');
    const halaman = renderDangkal(hal.nilai.default);
    const judul = cariSemua(halaman.render(), (el, n) => n === 'JudulHalaman')[0];
    judul.props.aksi.props.onUbah('ganjil');
    halaman.render();
    assert.equal(catat.useNilai[0].semester, 'ganjil');
    globalThis.__uji.searchParams = url('anak=b');
    halaman.render();
    assert.equal(catat.useNilai[0].semester, 'genap');
  });
});

describe('Ekskul per anak', () => {
  const milik = { siswa: { id: 'b', nama: 'Salsa Kirana', kelas: 'XI RPL', sekolah: 'SMK B' }, terdaftar: false };
  const jawab = {
    useNamaAnakBeranda: () => namaAnak(),
    useEkskulAnak: () => ({ data: { anak: [milik], siswa_id: 'b' } }),
    useKatalogEkskul: () => ({ data: { daftar_ekskul: [], semester: { semester: 'ganjil', tahun_ajaran: '2026/2027' } } }),
  };

  it('katalog dan status milik sekolah anak terpilih, tanpa keterangan netral beda sekolah', () => {
    const catat = siapkan(jawab, 'anak=b');
    const pohon = renderDangkal(hal.ekskul.default).render();
    assert.equal(catat.useEkskulAnak[0].siswaId, 'b');
    assert.equal(catat.useKatalogEkskul[0].siswaId, 'b');
    assert.equal(bilah(pohon)[0].props.terpilih, 'b');
    assert.equal(cariSemua(pohon, (el, n) => n === 'JudulHalaman')[0].props.sub, 'XI RPL · Semester ganjil 2026/2027');
    const isi = cariSemua(pohon, (el, n) => n === 'KeadaanPantau')[0].props.children();
    assert.doesNotMatch(teksPohon(isi), /tanyakan ke/);
    // Bilah anak ada di luar keadaan memuat, bukan digambar ulang di dalam isi.
    assert.equal(bilah(isi).length, 0);
  });
});

describe('Prestasi per anak', () => {
  const jawab = {
    useNamaAnakBeranda: () => namaAnak(),
    useOpsiNilai: () => ({ data: { data: { kelas: { nama_kelas: 'XI RPL' }, tahun_ajaran: { tahun_ajaran: '2026/2027' }, semester_aktif: { semester: 'ganjil' } } } }),
    useJumlahPrestasi: () => ({ data: { AKADEMIK: 1, NON_AKADEMIK: 0 } }),
    usePrestasi: () => ({ data: { data: [], meta: { total: 0 } } }),
  };

  it('daftar, jumlah, dan subjudul mengikuti anak terpilih', () => {
    const catat = siapkan(jawab, 'anak=b');
    const pohon = renderDangkal(hal.prestasi.default).render();
    assert.equal(catat.useJumlahPrestasi[0].siswaId, 'b');
    assert.equal(catat.usePrestasi[1].siswaId, 'b');
    assert.equal(cariSemua(pohon, (el, n) => n === 'JudulHalaman')[0].props.sub, 'XI RPL · Semester ganjil 2026/2027');
    assert.equal(bilah(pohon)[0].props.terpilih, 'b');
  });

  it('server lama: tanpa pilihan anak dan tanpa permintaan kelas', () => {
    const catat = siapkan({ ...jawab, useNamaAnakBeranda: () => namaAnak(ANAK, false) });
    const pohon = renderDangkal(hal.prestasi.default).render();
    assert.equal(catat.useOpsiNilai[0].aktif, false);
    assert.equal(bilah(pohon).length, 0);
    assert.equal(cariSemua(pohon, (el, n) => n === 'JudulHalaman')[0].props.sub, 'Prestasi akademik dan non-akademik pada semester berjalan.');
  });

  it('rincian dari notifikasi mencari di semua anak dan kembali ke anak pemiliknya', () => {
    const p = { id: 'p1', nama_prestasi: 'Lomba', anggota: [{ siswa_id: 'b', nama_siswa: 'Salsa Kirana' }] };
    const catat = siapkan({ useNamaAnakBeranda: () => namaAnak(), usePrestasiDetail: () => ({ data: { data: p } }) });
    globalThis.__uji.params = { id: 'p1' };
    const pohon = renderDangkal(hal.rincian.default).render();
    assert.equal(catat.usePrestasiDetail[1].siswaId, null);
    const isi = cariSemua(pohon, (el, n) => n === 'KeadaanPantau')[0].props.children({ data: p });
    assert.match(cariSemua(isi, (el, n) => n === 'JudulHalaman')[0].props.kembali, /\/prestasi\?anak=b$/);
    assert.equal(cariSemua(isi, (el, n) => n === 'IsiRincian')[0].props.daftarAnak.length, 2);
  });
});
