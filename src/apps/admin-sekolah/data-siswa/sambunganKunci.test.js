// R-M3: sambungan layar kunci hasil belum pasti, diuji lewat perilaku komponen (mutan N1-N5; N6 ada pada
// ubahWaliSesudahMuatUlang.test.js dan N7 di bawah).
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

const UUID = '11111111-2222-4333-8444-555555555555';
let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    kunci: 'src/utils/hasilTidakPasti.js',
    daftar: 'src/views/apps/admin-sekolah/data-siswa/SiswaList.jsx',
    luar: 'src/views/apps/admin-sekolah/data-siswa/MuridTidakDiSekolahList.jsx',
    tabel: 'src/apps/admin-sekolah/data-siswa/Nonaktif/MuridTidakDiSekolahTable.jsx',
    dialog: 'src/apps/admin-sekolah/data-siswa/List/DialogStatusMurid.jsx',
    aktifkan: 'src/apps/admin-sekolah/data-siswa/Nonaktif/DialogAktifkanMurid.jsx',
    tambahWali: 'src/apps/admin-sekolah/data-wali-siswa/Add/WaliSiswaForm.jsx',
    tambahMurid: 'src/apps/admin-sekolah/data-siswa/Add/SiswaForm.jsx',
    admin: 'src/views/apps/admin-sekolah/user-admin/UserAdminList.jsx',
    gerbang: 'src/apps/admin-sekolah/whatsApp/GerbangWhatsapp.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default { get: async () => ({ data: {} }) };',
      'useStatusWhatsapp$': 'export default () => globalThis.__uji.whatsapp;',
      'useDebouncedValue$': 'export default (v) => v;',
      'useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
      'useDialogHapus$': 'export default () => ({ daftarPeringatan: [] });',
      'TablePaginationActions$': 'export default function TablePaginationActions() { return null; }',
    },
  });
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  globalThis.__uji = {
    queryClient: new m.rq.QueryClient(),
    useQuery: () => ({ data: undefined, status: 'pending', fetchStatus: 'idle' }),
    useMutation: () => ({ mutate: () => {}, isPending: false }),
    whatsapp: { fiturStatus: 'aktif', fiturAktif: true },
  };
});

const satu = (r, nama) => cariSemua(r.render(), (_el, n) => n === nama)[0];
const kunci = (nama, isi = { pesan: 'belum pasti' }) => {
  m.kunci.penyimpanKunciHasilTidakPasti.pasang(nama, isi);
  return m.kunci.penyimpanKunciHasilTidakPasti.ambil(nama);
};

test('N1: daftar murid meneruskan kunci murid sasaran ke dialog status', () => {
  const entri = kunci(`murid:${UUID}`);
  const r = renderDangkal(m.daftar.default, {});
  assert.equal(satu(r, 'DialogStatusMurid').props.entriKunci, null);
  satu(r, 'SiswaTable').props.handleAksiStatus({ id: UUID, User: { name: 'Budi' } }, 'nonaktifkan');
  const dialog = satu(r, 'DialogStatusMurid').props;
  assert.equal(dialog.open, true);
  assert.equal(dialog.entriKunci, entri);
  assert.equal(typeof dialog.onMuatUlang, 'function');
});

test('N2: pengulangan dari baris membawa ulang, alasan, catatan, dan status baris ke dialog', () => {
  const entri = kunci(`murid:${UUID}`);
  const r = renderDangkal(m.luar.default, {});
  satu(r, 'MuridTidakDiSekolahTable').props.handleAksi(
    { id: UUID, nama: 'Budi', status: 'nonaktif', alasan_kode: 'LAINNYA', catatan_nonaktif: 'izin keluarga' },
    { jenis: 'ulang', tindakan: 'nonaktifkan', ulang: true },
  );
  const dialog = satu(r, 'DialogStatusMurid').props;
  assert.equal(dialog.ulang, true);
  assert.deepEqual(dialog.nilaiAwal, { alasanKode: 'LAINNYA', catatan: 'izin keluarga' });
  assert.equal(dialog.statusAsal, 'nonaktif');
  assert.equal(dialog.entriKunci, entri);

  satu(r, 'MuridTidakDiSekolahTable').props.handleAksi({ id: UUID, nama: 'Budi', status: 'nonaktif' }, { jenis: 'aktifkan' });
  assert.equal(satu(r, 'DialogAktifkanMurid').props.entriKunci, entri);
});

test('N3: tabel luring menampilkan pesan luring, bukan keadaan kosong atau baris lama', () => {
  const r = renderDangkal(m.tabel.default, {
    keadaan: { jenis: 'luring', baris: [], pesan: 'Perangkat sedang luring.' },
    total: 0, page: 0, rowsPerPage: 10, handleChangePage: () => {}, handleChangeRowsPerPage: () => {}, handleAksi: () => {},
  });
  const teks = cariSemua(r.render(), (_el, n) => n === 'Typography').map(teksPohon);
  assert.ok(teks.includes('Perangkat sedang luring.'));
  assert.ok(!teks.some((t) => t.startsWith('Tidak ada murid')));
});

test('N4: tombol kirim dialog status mati selama kunci terpasang, juga sesudah alasan diisi', () => {
  const tombol = (entriKunci) => {
    const r = renderDangkal(m.dialog.default, {
      open: true, nama: 'Budi', entriKunci, onBatal: () => {}, onKonfirmasi: () => {},
    });
    return cariSemua(r.render(), (el, n) => n === 'Button' && el.props.type === 'submit')[0].props;
  };
  assert.equal(tombol({ pesan: 'x' }).disabled, true);
  assert.equal(tombol(null).disabled, false);
});

test('dialog aktifkan: tombol kirim mati selama kunci terpasang', () => {
  const tombol = (entriKunci) => {
    const r = renderDangkal(m.aktifkan.default, {
      open: true, murid: { id: UUID, status: 'nonaktif', kelas_terakhir_id: 3 }, kelasOptions: [{ id: 3, nama_kelas: 'X' }],
      entriKunci, onBatal: () => {}, onKonfirmasi: () => {},
    });
    return cariSemua(r.render(), (el, n) => n === 'Button' && el.props.type === 'submit')[0].props;
  };
  assert.equal(tombol({ pesan: 'x' }).disabled, true);
  assert.equal(tombol(null).disabled, false);
});

for (const [judul, ambil, namaKunci] of [
  ['N5: tambah wali', () => m.tambahWali.default, 'wali:tambah'],
  ['tambah murid', () => m.tambahMurid.default, 'murid:tambah'],
]) {
  test(`${judul} menampilkan panel kunci dan mematikan kiriman selama terkunci`, () => {
    const terkirim = [];
    globalThis.__uji.useQuery = () => ({ data: [] });
    globalThis.__uji.useMutation = () => ({ mutate: (v) => terkirim.push(v), isPending: false });
    const entri = kunci(namaKunci, { pesan: 'belum pasti', konteks: { nama: 'Ani' } });
    const r = renderDangkal(ambil(), {});
    assert.equal(satu(r, 'PanelHasilTidakPasti').props.entri, entri);
    assert.equal(satu(r, 'SubmitButton'), undefined);
    cariSemua(r.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
    assert.equal(terkirim.length, 0);
  });
}

test('daftar admin meneruskan kunci akun sasaran ke panel dan mematikan konfirmasi', () => {
  const entri = kunci('admin:2');
  const r = renderDangkal(m.admin.default, {});
  satu(r, 'UserAdminTable').props.handleUbahStatus({ user_id: 2, name: 'Sari' }, { aksi: 'nonaktifkan' });
  assert.equal(satu(r, 'PanelHasilTidakPasti').props.entri, entri);
  const konfirmasi = cariSemua(r.render(), (el, n) => n === 'Button' && el.props.variant === 'contained')[0];
  assert.equal(konfirmasi.props.disabled, true);
});

test('N7: gerbang rute tidak memasang halaman saat WhatsApp nonaktif', () => {
  globalThis.__uji.whatsapp = { fiturStatus: 'nonaktif', pesanNonaktif: 'Layanan dinonaktifkan.' };
  const pohon = renderDangkal(m.gerbang.default, { children: 'HALAMAN TEMPLAT' }).render();
  assert.doesNotMatch(teksPohon(pohon), /HALAMAN TEMPLAT/);
  assert.match(teksPohon(pohon), /Halaman templat WhatsApp tidak tersedia/);
});
