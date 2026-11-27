// W2-3: memastikan label tampil pada layar admin sekolah (data murid, wali murid, kartu pelajar,
// akun murid, dan menu sidebar admin sekolah) memakai istilah "Murid"/"murid", tanpa mengubah URL/rute/kunci API.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    menu: 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx',
    siswaList: 'src/views/apps/admin-sekolah/data-siswa/SiswaList.jsx',
    siswaTable: 'src/apps/admin-sekolah/data-siswa/List/SiswaTable.jsx',
    waliList: 'src/views/apps/admin-sekolah/data-wali-siswa/WaliSiswaList.jsx',
    waliTable: 'src/apps/admin-sekolah/data-wali-siswa/List/WaliSiswaTable.jsx',
    qrList: 'src/views/apps/admin-sekolah/qr-code/QrCodeGenerateList.jsx',
    qrTable: 'src/apps/admin-sekolah/qr-code/QrCodeGenerate.jsx',
    userSiswaList: 'src/views/apps/admin-sekolah/user-siswa/UserSiswaList.jsx',
    userSiswaTable: 'src/apps/admin-sekolah/user-siswa/list/UserSiswaTable.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default { get: async () => ({ data: { data: [] } }), post: async () => ({ data: {} }), delete: async () => ({ data: {} }) };',
      'useStatusWhatsapp$': 'export default () => ({ fiturAktif: false, fiturNonaktif: true, fiturStatus: "nonaktif" });',
      'useDebouncedValue$': 'export default (v) => v;',
      'useDialogHapus$': 'export default () => ({ open: false, target: null, galat: null, daftarPeringatan: [], buka: () => {}, tutup: () => {}, bersihkanGalat: () => {}, bersihkanPeringatan: () => {}, perbaruiSasaran: () => {}, catatBerhasil: () => ({ pesan: "" }), catatGalat: () => {} });',
      'TablePaginationActions$': 'export default function TablePaginationActions() { return null; }',
      'UserPrefsDialog$': 'export default function UserPrefsDialog() { return null; }',
    },
  });
});

beforeEach(() => {
  globalThis.__uji = {
    queryClient: new m.rq.QueryClient(),
    useQuery: () => ({ data: undefined, isLoading: false, isError: false }),
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
});

const kumpulkanMenu = (daftar) => {
  const hasil = [];
  for (const item of daftar || []) {
    hasil.push(item);
    if (Array.isArray(item.children)) {
      hasil.push(...kumpulkanMenu(item.children));
    }
  }
  return hasil;
};

test('W2-3 menu sidebar admin sekolah: tidak ada label Siswa, tetapi href rute tetap utuh', () => {
  const semua = kumpulkanMenu(m.menu.default);
  const labelSiswa = semua.filter((item) => /\bsiswa\b/i.test(item.title || '') || /\bsiswa\b/i.test(item.subheader || ''));
  assert.deepEqual(labelSiswa.map((i) => i.title || i.subheader), []);

  const hrefs = semua.map((i) => i.href).filter(Boolean);
  assert.ok(hrefs.includes('/dashboard/admin-sekolah/siswa'));
  assert.ok(hrefs.includes('/dashboard/admin-sekolah/wali-siswa'));
  assert.ok(hrefs.includes('/dashboard/admin-sekolah/user-siswa'));
  assert.ok(hrefs.includes('/dashboard/admin-sekolah/siswa/nonaktif'));
});

test('W2-3 layar data murid, wali murid, kartu pelajar, dan akun murid memakai istilah Murid', () => {
  // Data Murid
  const pohonSiswa = renderDangkal(m.siswaList.default, {}).render();
  assert.equal(cariSemua(pohonSiswa, (_el, n) => n === 'ParentCard')[0].props.title, 'Data Murid');
  assert.doesNotMatch(teksPohon(pohonSiswa), /\bsiswa\b/i);

  const tabelSiswaKosong = renderDangkal(m.siswaTable.default, {
    siswa: [], page: 0, rowsPerPage: 5, totalCount: 0,
    handleChangePage: () => {}, handleChangeRowsPerPage: () => {},
    handleEdit: () => {}, handleDelete: () => {},
    isLoading: false, isError: false, errorMessage: '',
  }).render();
  assert.match(teksPohon(tabelSiswaKosong), /Tidak ada data murid/);

  // Wali Murid
  const pohonWali = renderDangkal(m.waliList.default, {}).render();
  assert.equal(cariSemua(pohonWali, (_el, n) => n === 'ParentCard')[0].props.title, 'Wali Murid');
  const opsiUrut = cariSemua(pohonWali, (el, n) => n === 'MenuItem' && el.props.value === 'nama_siswa')[0];
  assert.ok(opsiUrut, 'nilai sort_by nama_siswa yang dikirim ke server harus tetap utuh');
  assert.equal(teksPohon(opsiUrut), 'Nama Murid');
  assert.doesNotMatch(teksPohon(pohonWali), /\bsiswa\b/i);

  const tabelWaliKosong = renderDangkal(m.waliTable.default, {
    waliSiswa: [], page: 0, rowsPerPage: 5, totalCount: 0,
    handleChangePage: () => {}, handleChangeRowsPerPage: () => {},
    handleEdit: () => {}, handleDelete: () => {},
    isLoading: false, isError: false, errorMessage: '',
  }).render();
  assert.match(teksPohon(tabelWaliKosong), /Nama Murid/);
  assert.match(teksPohon(tabelWaliKosong), /Tidak ada data wali murid tersedia/);

  // Kartu Pelajar
  const pohonQr = renderDangkal(m.qrList.default, {}).render();
  assert.equal(cariSemua(pohonQr, (_el, n) => n === 'ParentCard')[0].props.title, 'Generate QR-Code Murid');
  assert.doesNotMatch(teksPohon(pohonQr), /\bsiswa\b/i);

  const tabelQrKosong = renderDangkal(m.qrTable.default, {
    siswa: [], page: 0, rowsPerPage: 5,
    handleChangePage: () => {}, handleChangeRowsPerPage: () => {},
    handlePreview: () => {}, isLoading: false, isError: false, errorMessage: '',
  }).render();
  assert.match(teksPohon(tabelQrKosong), /Tidak ada data murid untuk kelas yang dipilih/);

  // Akun Murid
  const pohonUserSiswa = renderDangkal(m.userSiswaList.default, {}).render();
  assert.equal(cariSemua(pohonUserSiswa, (_el, n) => n === 'ParentCard')[0].props.title, 'Pengguna Murid');
  assert.doesNotMatch(teksPohon(pohonUserSiswa), /\bsiswa\b/i);

  const tabelUserSiswaKosong = renderDangkal(m.userSiswaTable.default, {
    userSiswa: [], page: 0, rowsPerPage: 5,
    handleChangePage: () => {}, handleChangeRowsPerPage: () => {},
    handleEdit: () => {}, handleDelete: () => {},
    isLoading: false, isError: false, errorMessage: '',
  }).render();
  assert.match(teksPohon(tabelUserSiswaKosong), /Tidak ada pengguna murid ditemukan/);
});
