import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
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

