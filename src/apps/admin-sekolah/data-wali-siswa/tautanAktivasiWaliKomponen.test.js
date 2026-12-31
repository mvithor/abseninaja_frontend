import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver } from '@tanstack/query-core';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

const UUID_1 = '11111111-2222-4333-8444-555555555555';
const UUID_2 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

let m;
let opsiMutasiDaftar;
let panggilanMutasi;
let panggilanInvalidasi;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    kunci: 'src/utils/hasilTidakPasti.js',
    helper: 'src/apps/admin-sekolah/data-wali-siswa/tautanAktivasiWali.js',
    panel: 'src/apps/admin-sekolah/data-wali-siswa/PanelTautanAktivasiWali.jsx',
    dialog: 'src/apps/admin-sekolah/data-wali-siswa/List/DialogTerbitkanTautanWali.jsx',
    tabel: 'src/apps/admin-sekolah/data-wali-siswa/List/WaliSiswaTable.jsx',
    daftar: 'src/views/apps/admin-sekolah/data-wali-siswa/WaliSiswaList.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default { get: async () => ({ data: { data: [] } }), post: async (...args) => globalThis.__uji.post(...args), delete: async () => ({ data: {} }) };',
      'useStatusWhatsapp$': 'export default () => ({ fiturAktif: false, fiturNonaktif: true, fiturStatus: "nonaktif" });',
      'useDialogHapus$': 'export default () => ({ open: false, target: null, galat: null, daftarPeringatan: [], buka: () => {}, tutup: () => {}, bersihkanGalat: () => {}, bersihkanPeringatan: () => {}, perbaruiSasaran: () => {}, catatBerhasil: () => ({ pesan: "" }), catatGalat: () => {} });',
    },
  });
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  opsiMutasiDaftar = [];
  panggilanMutasi = [];
  panggilanInvalidasi = [];
  const queryClient = new m.rq.QueryClient();
  const asliInvalidate = queryClient.invalidateQueries.bind(queryClient);
  queryClient.invalidateQueries = (arg) => {
    panggilanInvalidasi.push(arg);
    return asliInvalidate(arg);
  };
  globalThis.__uji = {
    queryClient,
    post: async () => ({ data: {} }),
    useQuery: () => ({
      data: {
        rows: [
          { id: UUID_1, nama_wali: 'Ibu Ani', nama_siswa: 'Budi', punya_akun: true, status_akun: '❌' },
          { id: UUID_2, nama_wali: 'Pak Candra', nama_siswa: 'Dina', punya_akun: true, status_akun: '❌' },
        ],
        meta: { page: 1, limit: 10, total: 2, total_pages: 1 },
      },
      isLoading: false,
      isError: false,
      error: null,
    }),
    useMutation: (opsi) => {
      opsiMutasiDaftar.push(opsi);
      return {
        mutate: (v) => panggilanMutasi.push({ key: opsi.mutationKey, variabel: v }),
        reset: () => {},
        isPending: false,
      };
    },
  };
});

test('E1 tabel: tombol Terbitkan Ulang Tautan Aktivasi hanya tampil bagi wali punya akun & belum aktivasi', () => {
  const diklik = [];
  const baris = [
    { id: UUID_1, nama_wali: 'Ibu Ani', nama_siswa: 'Budi', punya_akun: true, status_akun: '❌' },
    { id: UUID_2, nama_wali: 'Pak Budi', nama_siswa: 'Cici', punya_akun: true, status_akun: '✅' },
    { id: '33333333-4444-4555-8666-777777777777', nama_wali: '-', nama_siswa: 'Dodi', punya_akun: false, status_akun: '❌' },
  ];
  const r = renderDangkal(m.tabel.default, {
    waliSiswa: baris,
    page: 0,
    rowsPerPage: 10,
    totalCount: 3,
    handleChangePage: () => {},
    handleChangeRowsPerPage: () => {},
    handleEdit: () => {},
    handleDelete: () => {},
    handleTerbitkanTautan: (row) => diklik.push(row),
    tampilkanResend: false,
    isLoading: false,
    isError: false,
  });

  const tombolTautan = cariSemua(
    r.render(),
    (el, n) => n === 'IconButton' && /Terbitkan ulang tautan aktivasi/i.test(el.props['aria-label'] || ''),
  );
  assert.equal(tombolTautan.length, 1);
  assert.match(tombolTautan[0].props['aria-label'], /Ibu Ani/);
  tombolTautan[0].props.onClick();
  assert.equal(diklik.length, 1);
  assert.equal(diklik[0].id, UUID_1);
});

test('E1 dialog: konfirmasi memuat dampak tautan lama & masa 24 jam, mencegah kirim ganda sinkron, lalu menampilkan hasil', () => {
  let jumlahKirim = 0;
  const r = renderDangkal(m.dialog.default, {
    open: true,
    sasaran: { id: UUID_1, namaWali: 'Ibu Ani', namaMurid: 'Budi' },
    memproses: false,
    hasil: null,
    galat: null,
    entriKunci: null,
    catatan: null,
    onMuatUlang: () => {},
    onTutupCatatan: () => {},
    onTutup: () => {},
    onKonfirmasi: () => { jumlahKirim += 1; },
  });

  const teksKonfirmasi = teksPohon(r.render());
  assert.match(teksKonfirmasi, /Ibu Ani/);
  assert.match(teksKonfirmasi, /24 jam/);
  assert.match(teksKonfirmasi, /tidak berlaku lagi/i);
  assert.doesNotMatch(teksKonfirmasi, /\banda\b/i);

  // Kirim ganda sinkron sebelum render ulang hanya memicu satu panggilan onKonfirmasi.
  const tombolKirim = cariSemua(r.render(), (el, n) => n === 'Button' && teksPohon(el).includes('Terbitkan'))[0];
  tombolKirim.props.onClick();
  tombolKirim.props.onClick();
  assert.equal(jumlahKirim, 1);

  // Saat hasil tersedia, PanelTautanAktivasiWali ditampilkan dengan email, link, totalAnak.
  const pohonHasil = r.render({
    open: true,
    sasaran: { id: UUID_1, namaWali: 'Ibu Ani', namaMurid: 'Budi' },
    memproses: false,
    hasil: {
      pesan: 'Tautan aktivasi wali berhasil dibuat.',
      email: 'wali@example.test',
      linkAktivasi: 'https://web.example.test/auth/aktivasi/tok-1',
      totalAnak: 2,
    },
    galat: null,
    entriKunci: null,
    catatan: null,
    onMuatUlang: () => {},
    onTutupCatatan: () => {},
    onTutup: () => {},
    onKonfirmasi: () => {},
  });
  const panel = cariNama(pohonHasil, 'PanelTautanAktivasiWali');
  assert.ok(panel);
  assert.equal(panel.props.email, 'wali@example.test');
  assert.equal(panel.props.linkAktivasi, 'https://web.example.test/auth/aktivasi/tok-1');
  assert.equal(panel.props.totalAnak, 2);
  assert.equal(panel.props.namaWali, 'Ibu Ani');
});

test('E1 WaliSiswaList: mutasi memakai gcTime 0 & tanpa badan, jawaban terlambat sesi lama / baris lain / setelah tutup diabaikan', async () => {
  const r = renderDangkal(m.daftar.default, {});
  const cariDialog = () => cariNama(r.render(), 'DialogTerbitkanTautanWali');
  const cariTabel = () => cariNama(r.render(), 'WaliSiswaTable');

  const mutasiTautan = () => opsiMutasiDaftar.find((o) => Array.isArray(o.mutationKey) && o.mutationKey[0] === 'terbitkanTautanAktivasiWali');
  assert.ok(mutasiTautan(), 'mutasi terbitkanTautanAktivasiWali harus terdaftar');
  assert.equal(mutasiTautan().gcTime, 0);
  assert.equal(mutasiTautan().networkMode, 'always');
  assert.equal(mutasiTautan().retry, false);

  // Pastikan POST dikirim tanpa argumen badan kedua
  const argPost = [];
  globalThis.__uji.post = async (...args) => { argPost.push(args); return { data: { msg: 'ok', data: {} } }; };
  await mutasiTautan().mutationFn({ id: UUID_1 });
  assert.deepEqual(argPost, [[`/api/v1/admin-sekolah/wali-siswa/${UUID_1}/tautan-aktivasi`]]);

  // Buka dialog untuk baris 1 dan kirim
  cariTabel().props.handleTerbitkanTautan({ id: UUID_1, nama_wali: 'Ibu Ani', nama_siswa: 'Budi', punya_akun: true, status_akun: '❌' });
  assert.equal(cariDialog().props.open, true);
  assert.equal(cariDialog().props.sasaran.id, UUID_1);

  cariDialog().props.onKonfirmasi();
  const varKirim1 = panggilanMutasi.at(-1).variabel;
  const ctx1 = mutasiTautan().onMutate(varKirim1);

  // Tutup dialog sebelum respons tiba -> hasil terlambat tidak boleh tampil
  cariDialog().props.onTutup();
  assert.equal(cariDialog().props.open, false);
  mutasiTautan().onSuccess({
    msg: 'Tautan aktivasi wali berhasil dibuat.',
    data: { email: 'wali@example.test', link_aktivasi: 'https://web.example.test/auth/aktivasi/rahasia-1', total_anak: 1 },
  }, varKirim1, ctx1);
  assert.equal(cariDialog().props.hasil, null);

  // Buka baris 1, kirim, lalu tutup & buka baris 2 -> respons baris 1 tidak boleh tampil di baris 2
  cariTabel().props.handleTerbitkanTautan({ id: UUID_1, nama_wali: 'Ibu Ani', nama_siswa: 'Budi', punya_akun: true, status_akun: '❌' });
  cariDialog().props.onKonfirmasi();
  const varBaris1 = panggilanMutasi.at(-1).variabel;
  const ctxBaris1 = mutasiTautan().onMutate(varBaris1);

  cariDialog().props.onTutup();
  cariTabel().props.handleTerbitkanTautan({ id: UUID_2, nama_wali: 'Pak Candra', nama_siswa: 'Dina', punya_akun: true, status_akun: '❌' });
  mutasiTautan().onSuccess({
    msg: 'Tautan aktivasi wali berhasil dibuat.',
    data: { email: 'ani@example.test', link_aktivasi: 'https://web.example.test/auth/aktivasi/milik-baris-1', total_anak: 1 },
  }, varBaris1, ctxBaris1);
  assert.equal(cariDialog().props.sasaran.id, UUID_2);
  assert.equal(cariDialog().props.hasil, null);

  // Buka baris 2, kirim, sukses -> tampil; keluar akun (`bersihkan()`) -> hilang & dialog tertutup
  cariDialog().props.onKonfirmasi();
  const varBaris2 = panggilanMutasi.at(-1).variabel;
  const ctxBaris2 = mutasiTautan().onMutate(varBaris2);
  mutasiTautan().onSuccess({
    msg: 'Tautan aktivasi wali berhasil dibuat.',
    data: { email: 'candra@example.test', link_aktivasi: 'https://web.example.test/auth/aktivasi/milik-baris-2', total_anak: 2 },
  }, varBaris2, ctxBaris2);
  assert.equal(cariDialog().props.hasil.linkAktivasi, 'https://web.example.test/auth/aktivasi/milik-baris-2');

  // Simulasi keluar akun
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  assert.equal(cariDialog().props.open, false);
  assert.equal(cariDialog().props.hasil, null);

  // Respons terlambat milik sesi sebelum keluar akun diabaikan
  cariTabel().props.handleTerbitkanTautan({ id: UUID_2, nama_wali: 'Pak Candra', nama_siswa: 'Dina', punya_akun: true, status_akun: '❌' });
  mutasiTautan().onSuccess({
    msg: 'Tautan aktivasi wali berhasil dibuat.',
    data: { email: 'candra@example.test', link_aktivasi: 'https://web.example.test/auth/aktivasi/sesi-lama', total_anak: 2 },
  }, varBaris2, ctxBaris2);
  assert.equal(cariDialog().props.hasil, null);
});

test('E1 WaliSiswaList: hasil belum pasti mengunci sasaran dan 409 WALI_SUDAH_AKTIVASI menyegarkan daftar', () => {
  const r = renderDangkal(m.daftar.default, {});
  const cariDialog = () => cariNama(r.render(), 'DialogTerbitkanTautanWali');
  const cariTabel = () => cariNama(r.render(), 'WaliSiswaTable');
  const mutasiTautan = () => opsiMutasiDaftar.find((o) => Array.isArray(o.mutationKey) && o.mutationKey[0] === 'terbitkanTautanAktivasiWali');

  cariTabel().props.handleTerbitkanTautan({ id: UUID_1, nama_wali: 'Ibu Ani', nama_siswa: 'Budi', punya_akun: true, status_akun: '❌' });
  cariDialog().props.onKonfirmasi();
  const varKirim = panggilanMutasi.at(-1).variabel;
  const ctx = mutasiTautan().onMutate(varKirim);

  // Putus jaringan -> kunci hasil belum pasti terpasang untuk baris ini
  mutasiTautan().onError(new Error('Network Error'), varKirim, ctx);
  assert.ok(cariDialog().props.entriKunci);
  assert.match(cariDialog().props.entriKunci.pesan, /aman diterbitkan ulang/i);

  // 409 WALI_SUDAH_AKTIVASI -> kunci dilepas, galat tampil, daftar disegarkan
  panggilanInvalidasi.length = 0;
  mutasiTautan().onError({
    response: { status: 409, data: { msg: 'Akun wali sudah diaktivasi.', code: 'WALI_SUDAH_AKTIVASI' } },
  }, varKirim, ctx);
  assert.equal(cariDialog().props.entriKunci, null);
  assert.equal(cariDialog().props.galat.kode, 'WALI_SUDAH_AKTIVASI');
  assert.ok(panggilanInvalidasi.some((arg) => Array.isArray(arg?.queryKey) && arg.queryKey[0] === 'waliSiswa-filter'));
});

test('E1 PanelTautanAktivasiWali menampilkan email, jumlah anak, peringatan rahasia, input readOnly, dan tombol salin', () => {
  const r = renderDangkal(m.panel.default, {
    pesan: 'Tautan aktivasi wali berhasil dibuat.',
    namaWali: 'Ibu Ani',
    email: 'wali@example.test',
    totalAnak: 2,
    linkAktivasi: 'https://web.example.test/auth/aktivasi/tok-rahasia',
  });
  const pohon = r.render();
  const teks = teksPohon(pohon);
  assert.match(teks, /wali@example\.test/);
  assert.match(teks, /2 murid/);
  assert.match(teks, /rahasia/i);
  assert.match(teks, /Salin Tautan/);
  assert.doesNotMatch(teks, /\banda\b/i);

  const input = cariSemua(pohon, (el) => el.props?.value === 'https://web.example.test/auth/aktivasi/tok-rahasia')[0];
  assert.ok(input);
  assert.equal(input.props.readOnly, true);
});

const tungguTick = (ms = 15) => new Promise((resolve) => setTimeout(resolve, ms));

const cacheMutasiMemuat = (queryClient, potongan) => {
  const semua = queryClient.getMutationCache().getAll();
  return semua.some((mutasi) => JSON.stringify(mutasi.state).includes(potongan));
};

const pasangUseMutationNyata = (queryClient) => {
  const petaObserver = new Map();
  globalThis.__uji.useMutation = (opsi) => {
    opsiMutasiDaftar.push(opsi);
    const kunci = Array.isArray(opsi.mutationKey) ? opsi.mutationKey.join(':') : `anon:${opsi.mutationFn?.name || 'mutasi'}`;
    let observer = petaObserver.get(kunci);
    if (!observer) {
      observer = new MutationObserver(queryClient, opsi);
      observer.subscribe(() => {});
      petaObserver.set(kunci, observer);
    } else {
      observer.setOptions(opsi);
    }
    const hasil = observer.getCurrentResult();
    return {
      ...hasil,
      mutate: (v, o) => {
        panggilanMutasi.push({ key: opsi.mutationKey, variabel: v });
        return observer.mutate(v, o).catch(() => {});
      },
      reset: () => observer.reset(),
    };
  };
  return () => petaObserver.get('terbitkanTautanAktivasiWali');
};

test('H1/M4 WaliSiswaList: tautan aktivasi dan galat hilang dari state, observer mutasi, dan MutationCache saat dialog ditutup, sesi berganti, atau dibuka untuk wali lain tanpa membocorkan jawaban terlambat', async () => {
  const { queryClient } = globalThis.__uji;
  globalThis.__uji.state = { user: { userId: 101, isLoggedIn: true } };
  const ambilObserver = pasangUseMutationNyata(queryClient);

  const r = renderDangkal(m.daftar.default, {});
  const cariDialog = () => cariNama(r.render(), 'DialogTerbitkanTautanWali');
  const cariTabel = () => cariNama(r.render(), 'WaliSiswaTable');

  const barisAni = { id: UUID_1, nama_wali: 'Ibu Ani', nama_siswa: 'Budi', punya_akun: true, status_akun: '❌' };
  const barisCandra = { id: UUID_2, nama_wali: 'Pak Candra', nama_siswa: 'Dina', punya_akun: true, status_akun: '❌' };

  // 1) Terbitkan untuk Ibu Ani -> tutup dialog -> hilang dari state, observer mutasi, dan MutationCache (menggagalkan M4)
  const linkAni = 'https://web.example.test/auth/aktivasi/tok-ani-tutup';
  globalThis.__uji.post = async () => ({
    data: {
      msg: 'Tautan aktivasi wali berhasil dibuat.',
      data: { user_id: 11, email: 'ani@example.test', link_aktivasi: linkAni, total_anak: 1 },
    },
  });
  cariTabel().props.handleTerbitkanTautan(barisAni);
  cariDialog().props.onKonfirmasi();
  await tungguTick();

  assert.equal(cariDialog().props.hasil?.linkAktivasi, linkAni);
  assert.equal(ambilObserver().getCurrentResult().data?.data?.link_aktivasi, linkAni);
  assert.equal(cacheMutasiMemuat(queryClient, 'tok-ani-tutup'), true);

  cariDialog().props.onTutup();
  assert.equal(cariDialog().props.open, false);
  assert.equal(cariDialog().props.hasil, null);
  assert.equal(ambilObserver().getCurrentResult().data, undefined);
  assert.equal(ambilObserver().getCurrentResult().status, 'idle');
  assert.equal(cacheMutasiMemuat(queryClient, 'tok-ani-tutup'), false);
  await tungguTick();
  assert.equal(cacheMutasiMemuat(queryClient, 'tok-ani-tutup'), false);

  // 2) Galat 409 -> tutup dialog -> galat ikut dibersihkan (menggagalkan M4 untuk galat)
  globalThis.__uji.post = async () => {
    const err = new Error('conflict');
    err.response = { status: 409, data: { msg: 'Akun wali sudah diaktivasi.', code: 'WALI_SUDAH_AKTIVASI' } };
    throw err;
  };
  cariTabel().props.handleTerbitkanTautan(barisAni);
  cariDialog().props.onKonfirmasi();
  await tungguTick();
  assert.equal(cariDialog().props.galat?.kode, 'WALI_SUDAH_AKTIVASI');

  cariDialog().props.onTutup();
  await tungguTick();
  assert.equal(cariDialog().props.open, false);
  assert.equal(cariDialog().props.galat, null);
  assert.equal(ambilObserver().getCurrentResult().error, null);

  // 3) Terbitkan untuk Ibu Ani -> ganti sesi (`bersihkan()`) -> hilang dari state, observer, dan MutationCache
  const linkSesi = 'https://web.example.test/auth/aktivasi/tok-ani-sesi';
  globalThis.__uji.post = async () => ({
    data: {
      msg: 'Tautan aktivasi wali berhasil dibuat.',
      data: { user_id: 11, email: 'ani@example.test', link_aktivasi: linkSesi, total_anak: 1 },
    },
  });
  cariTabel().props.handleTerbitkanTautan(barisAni);
  cariDialog().props.onKonfirmasi();
  await tungguTick();
  assert.equal(cariDialog().props.hasil?.linkAktivasi, linkSesi);
  assert.equal(cacheMutasiMemuat(queryClient, 'tok-ani-sesi'), true);

  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  await tungguTick();
  assert.equal(cariDialog().props.open, false);
  assert.equal(cariDialog().props.hasil, null);
  assert.equal(ambilObserver().getCurrentResult().data, undefined);
  assert.equal(cacheMutasiMemuat(queryClient, 'tok-ani-sesi'), false);

  // 4) Terbitkan untuk Ibu Ani -> ganti akun Redux (`userId`) -> hilang dari state, observer, dan MutationCache
  const linkAkun = 'https://web.example.test/auth/aktivasi/tok-ani-akun';
  globalThis.__uji.post = async () => ({
    data: {
      msg: 'Tautan aktivasi wali berhasil dibuat.',
      data: { user_id: 11, email: 'ani@example.test', link_aktivasi: linkAkun, total_anak: 1 },
    },
  });
  cariTabel().props.handleTerbitkanTautan(barisAni);
  cariDialog().props.onKonfirmasi();
  await tungguTick();
  assert.equal(cariDialog().props.hasil?.linkAktivasi, linkAkun);

  globalThis.__uji.state = { user: { userId: 202, isLoggedIn: true } };
  await tungguTick();
  assert.equal(cariDialog().props.open, false);
  assert.equal(cariDialog().props.hasil, null);
  assert.equal(ambilObserver().getCurrentResult().data, undefined);
  assert.equal(cacheMutasiMemuat(queryClient, 'tok-ani-akun'), false);

  // 5) Terbitkan untuk Ibu Ani -> buka dialog untuk wali lain (Pak Candra) -> hasil Ibu Ani hilang dari state, observer, dan cache
  const linkGantiWali = 'https://web.example.test/auth/aktivasi/tok-ani-ganti-wali';
  globalThis.__uji.post = async () => ({
    data: {
      msg: 'Tautan aktivasi wali berhasil dibuat.',
      data: { user_id: 11, email: 'ani@example.test', link_aktivasi: linkGantiWali, total_anak: 1 },
    },
  });
  cariTabel().props.handleTerbitkanTautan(barisAni);
  cariDialog().props.onKonfirmasi();
  await tungguTick();
  assert.equal(cariDialog().props.hasil?.linkAktivasi, linkGantiWali);

  cariTabel().props.handleTerbitkanTautan(barisCandra);
  await tungguTick();
  assert.equal(cariDialog().props.open, true);
  assert.equal(cariDialog().props.sasaran?.id, UUID_2);
  assert.equal(cariDialog().props.hasil, null);
  assert.equal(ambilObserver().getCurrentResult().data, undefined);
  assert.equal(cacheMutasiMemuat(queryClient, 'tok-ani-ganti-wali'), false);

  // 6) Jawaban terlambat sesudah ganti sesi saat permintaan masih berjalan: tidak tampil dan tidak tertinggal di cache
  let selesaikanLambat;
  globalThis.__uji.post = () => new Promise((resolve) => { selesaikanLambat = resolve; });
  try {
    cariDialog().props.onKonfirmasi();
    await tungguTick(5);
    assert.equal(ambilObserver().getCurrentResult().isPending, true);
    assert.equal(typeof selesaikanLambat, 'function');

    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    cariTabel().props.handleTerbitkanTautan(barisAni);
    selesaikanLambat({
      data: {
        msg: 'Tautan aktivasi wali berhasil dibuat.',
        data: { user_id: 22, email: 'candra@example.test', link_aktivasi: 'https://web.example.test/auth/aktivasi/tok-terlambat', total_anak: 1 },
      },
    });
    selesaikanLambat = null;
    await tungguTick(30);
    assert.equal(cariDialog().props.sasaran?.id, UUID_1);
    assert.equal(cariDialog().props.hasil, null);
    assert.equal(ambilObserver().getCurrentResult().data, undefined);
    assert.equal(cacheMutasiMemuat(queryClient, 'tok-terlambat'), false);
  } finally {
    selesaikanLambat?.({ data: {} });
    queryClient.clear();
  }
});

test('M7 dialog: menonaktifkan dan menolak kirim saat terkunci hasil belum pasti, serta mencegah tutup saat memuat ulang', () => {
  let jumlahKirim = 0;
  let jumlahTutup = 0;
  const entriTerkunci = {
    pesan: m.helper.PESAN_TAUTAN_TIDAK_PASTI,
    sedangMuatUlang: false,
    galatMuatUlang: '',
  };
  const r = renderDangkal(m.dialog.default, {
    open: true,
    sasaran: { id: UUID_1, namaWali: 'Ibu Ani', namaMurid: 'Budi' },
    memproses: false,
    hasil: null,
    galat: null,
    entriKunci: entriTerkunci,
    catatan: null,
    onMuatUlang: () => {},
    onTutupCatatan: () => {},
    onTutup: () => { jumlahTutup += 1; },
    onKonfirmasi: () => { jumlahKirim += 1; },
  });

  const pohonTerkunci = r.render();
  const panelKunci = cariNama(pohonTerkunci, 'PanelHasilTidakPasti');
  assert.ok(panelKunci);
  assert.equal(panelKunci.props.entri, entriTerkunci);

  const tombolKirim = cariSemua(pohonTerkunci, (el, n) => n === 'Button' && teksPohon(el).includes('Terbitkan'))[0];
  assert.equal(tombolKirim.props.disabled, true);
  tombolKirim.props.onClick();
  assert.equal(jumlahKirim, 0);

  // Saat sedang memuat ulang daftar, tombol Batal nonaktif dan onClose ditolak
  const pohonMuat = r.render({
    open: true,
    sasaran: { id: UUID_1, namaWali: 'Ibu Ani', namaMurid: 'Budi' },
    memproses: false,
    hasil: null,
    galat: null,
    entriKunci: { ...entriTerkunci, sedangMuatUlang: true },
    catatan: null,
    onMuatUlang: () => {},
    onTutupCatatan: () => {},
    onTutup: () => { jumlahTutup += 1; },
    onKonfirmasi: () => { jumlahKirim += 1; },
  });
  const tombolBatal = cariSemua(pohonMuat, (el, n) => n === 'Button' && teksPohon(el).includes('Batal'))[0];
  assert.equal(tombolBatal.props.disabled, true);
  cariNama(pohonMuat, 'Dialog').props.onClose();
  assert.equal(jumlahTutup, 0);
});

