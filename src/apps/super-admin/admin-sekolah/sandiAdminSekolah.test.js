// Atur ulang sandi admin sekolah oleh super admin. Kontrak backend (18 Des):
// GET  /api/v1/super-admin/sekolah/:sekolahId/admin -> { data: [{ user_id, name, email, aktif }] }
// POST /api/v1/super-admin/sekolah/:sekolahId/admin/:userId/sandi { sandi_baru }
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { jalurAdminSekolah, jalurSandiAdminSekolah } from '../../pengguna/kontrakPengguna.js';

let m;
before(async () => {
  m = await muatModulUji({
    dialog: 'src/apps/super-admin/admin-sekolah/DialogSandiAdminSekolah.jsx',
    tabel: 'src/apps/super-admin/admin-sekolah/List/AdminSekolahTable.jsx',
    layar: 'src/views/apps/super-admin/admin-sekolah/AdminSekolahList.jsx',
  }, { tiruan: { 'utils/axiosInstance$': 'export default { get: (...a) => globalThis.__uji.api.get(...a) };' } });
});

const SEKOLAH = Object.freeze({ id: 5, nama: 'SMA Uji' });
const ANI = { user_id: 31, name: 'Ani', email: 'ani@sekolah.sch.id', aktif: true };
const BOBI = { user_id: 32, name: 'Bobi', email: 'bobi@sekolah.sch.id', aktif: false };

const buka = ({ sekolah = SEKOLAH, data, isLoading = false, error = null } = {}) => {
  const catatan = { kueri: null, url: [] };
  globalThis.__uji = {
    api: { get: async (url) => { catatan.url.push(url); return { data: { data } }; } },
    useQuery: (opsi) => {
      catatan.kueri = opsi;
      return { data, isLoading, isError: Boolean(error), error };
    },
  };
  const layar = renderDangkal(m.dialog.default, { sekolah, onTutup: () => {}, onBerhasil: () => {} });
  const sandi = () => cariNama(layar.render(), 'DialogAturUlangSandi').props;
  const pemilih = () => cariSemua(layar.render(), (el) => el.props.id === 'pilih-admin-sekolah' && Boolean(el.props.onChange))[0];
  const teks = () => teksPohon(sandi().children);
  return { layar, catatan, sandi, pemilih, teks };
};

describe('kontrak super admin', () => {
  it('path daftar dan atur ulang sandi', () => {
    assert.equal(jalurAdminSekolah(5), '/api/v1/super-admin/sekolah/5/admin');
    assert.equal(jalurSandiAdminSekolah(5, 31), '/api/v1/super-admin/sekolah/5/admin/31/sandi');
  });
});

describe('dialog sandi admin sekolah', () => {
  it('daftar admin diambil hanya saat dialog satu sekolah dibuka, satu permintaan', async () => {
    const tertutup = buka({ sekolah: null });
    assert.equal(tertutup.catatan.kueri.enabled, false);
    assert.equal(tertutup.sandi().terbuka, false);

    const d = buka({ data: [ANI] });
    assert.equal(d.catatan.kueri.enabled, true);
    assert.deepEqual(d.catatan.kueri.queryKey, ['adminSekolahAkun', 5]);
    assert.deepEqual(await d.catatan.kueri.queryFn(), [ANI]);
    assert.deepEqual(d.catatan.url, ['/api/v1/super-admin/sekolah/5/admin']);
  });

  it('satu admin langsung terpilih', () => {
    const d = buka({ data: [ANI] });
    assert.equal(d.sandi().jalur, '/api/v1/super-admin/sekolah/5/admin/31/sandi');
    assert.deepEqual(d.sandi().sasaran, { userId: 31, name: 'Ani', email: 'ani@sekolah.sch.id' });
  });

  it('beberapa admin: belum ada sasaran sampai dipilih; akun nonaktif tampil dan diberi tanda', () => {
    const d = buka({ data: [ANI, BOBI] });
    assert.equal(d.sandi().jalur, null);
    assert.equal(d.sandi().sasaran, null);
    const butir = cariSemua(d.pemilih(), (_el, n) => n === 'MenuItem');
    assert.deepEqual(butir.map((b) => b.props.value), [31, 32]);
    assert.equal(cariSemua(butir[0], (_el, n) => n === 'Chip').length, 0);
    assert.equal(cariSemua(butir[1], (_el, n) => n === 'Chip')[0].props.label, 'Nonaktif');

    d.pemilih().props.onChange({ target: { value: 32 } });
    assert.equal(d.sandi().jalur, '/api/v1/super-admin/sekolah/5/admin/32/sandi');
    assert.equal(d.sandi().sasaran.name, 'Bobi');
    assert.match(d.teks(), /nonaktif/i);
  });

  it('pilihan admin tidak terbawa ke sekolah lain', () => {
    const d = buka({ data: [ANI, BOBI] });
    d.pemilih().props.onChange({ target: { value: 32 } });
    d.layar.render({ sekolah: { id: 6, nama: 'SMA Lain' }, onTutup: () => {}, onBerhasil: () => {} });
    assert.equal(d.sandi().jalur, null);
  });

  it('404 tanpa msg (rute belum ada), msg server, dan daftar kosong dijelaskan', () => {
    const galat = (status, data) => ({ response: { status, data } });
    const belum = buka({ error: galat(404, { error: 'Endpoint not found' }) });
    assert.match(belum.teks(), /belum tersedia di server/);
    assert.equal(belum.sandi().jalur, null);
    assert.match(buka({ error: galat(404, { msg: 'Sekolah tidak ditemukan.' }) }).teks(), /Sekolah tidak ditemukan\./);
    assert.match(buka({ data: [] }).teks(), /belum punya akun admin/);
  });
});

describe('daftar admin sekolah', () => {
  const baris = { id: 5, nama: 'SMA Uji', nama_admin: 'Ani', npsn: '1', alamat: 'Jalan Uji' };

  it('tombol Atur ulang sandi di baris tabel membawa sekolah itu', () => {
    globalThis.__uji = {};
    const dipanggil = [];
    const pohon = renderDangkal(m.tabel.default, {
      admin: [baris], page: 0, rowsPerPage: 5, handleAdd: () => {}, handleAturSandi: (s) => dipanggil.push(s),
      handleChangePage: () => {}, handleChangeRowsPerPage: () => {}, isLoading: false, isError: false,
    }).render();
    const [tombol] = cariSemua(pohon, (el, n) => n === 'IconButton' && el.props['aria-label'] === 'Atur ulang sandi admin SMA Uji');
    tombol.props.onClick();
    assert.deepEqual(dipanggil, [baris]);
  });

  it('layar membuka dan menutup dialog, lalu menampilkan pesan sukses', () => {
    globalThis.__uji = { useQuery: () => ({ data: [baris], isLoading: false, isError: false }) };
    const layar = renderDangkal(m.layar.default);
    const dialog = () => cariNama(layar.render(), 'DialogSandiAdminSekolah').props;
    assert.equal(dialog().sekolah, null);
    cariNama(layar.render(), 'AdminSekolahTable').props.handleAturSandi(baris);
    assert.deepEqual(dialog().sekolah, baris);
    dialog().onBerhasil('Sandi diatur ulang.');
    assert.equal(dialog().sekolah, null);
    assert.equal(cariNama(layar.render(), 'Alerts').props.success, 'Sandi diatur ulang.');
  });

  it('belum ada sekolah disetujui: jawaban objek {data:[],msg} menjadi daftar kosong, bukan galat', async () => {
    let kueri;
    globalThis.__uji = {
      api: { get: async () => ({ data: { data: [], msg: 'Belum ada data' } }) },
      useQuery: (opsi) => { kueri = opsi; return { data: undefined, isLoading: true, isError: false }; },
    };
    const layar = renderDangkal(m.layar.default);
    const data = await kueri.queryFn();
    assert.deepEqual(data, []);
    globalThis.__uji.useQuery = () => ({ data, isLoading: false, isError: false });
    assert.deepEqual(cariNama(layar.render(), 'AdminSekolahTable').props.admin, []);
  });

  it('daftar berisi diteruskan apa adanya', async () => {
    let kueri;
    globalThis.__uji = {
      api: { get: async () => ({ data: [baris] }) },
      useQuery: (opsi) => { kueri = opsi; return { data: [baris], isLoading: false, isError: false }; },
    };
    renderDangkal(m.layar.default);
    assert.deepEqual(await kueri.queryFn(), [baris]);
  });

  it('tabel tanpa baris menampilkan keterangan kosong', () => {
    globalThis.__uji = {};
    const tabel = (admin) => teksPohon(renderDangkal(m.tabel.default, {
      admin, page: 0, rowsPerPage: 5, handleAdd: () => {}, handleAturSandi: () => {},
      handleChangePage: () => {}, handleChangeRowsPerPage: () => {}, isLoading: false, isError: false,
    }).render());
    assert.match(tabel([]), /Tidak ada admin sekolah ditemukan/);
    assert.doesNotMatch(tabel([baris]), /Tidak ada admin sekolah ditemukan/);
  });
});
