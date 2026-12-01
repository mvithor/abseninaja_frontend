// 403 DIKELOLA_ABSENINAJA (28.7.1) adalah penolakan satu tindakan, bukan akhir sesi dan bukan penolakan akses LAD:
// pesannya tampil, pengguna tetap masuk, dan halaman LAD tetap ada.
import { before, describe, it, test } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { buatResponseErrorInterceptor } from '../../utils/axiosInterceptors.js';
import { pesanDariRespons } from './galat.js';

const MSG = 'Pada akun sekolah, daftar murid hanya diisi admin di Abseninaja';
const galat403 = () => Object.assign(new Error('Request failed with status code 403'), {
  isAxiosError: true,
  config: { url: '/api/v1/lad/kelas/1/siswa', headers: { Authorization: 'Bearer token-aktif' } },
  response: { status: 403, headers: {}, data: { msg: MSG, kode: 'DIKELOLA_ABSENINAJA', izin: 'kelola_murid' } },
});

let m;
before(async () => {
  m = await muatModulUji(
    {
      akses: 'src/apps/guru-lad/useAksesLad.js',
      impor: 'src/apps/guru-lad/impor/impor.js',
      buatKelas: 'src/apps/guru-lad/beranda/BuatKelasDialog.jsx',
      dialogImpor: 'src/apps/guru-lad/impor/ImporBlankoDialog.jsx',
      siswa: 'src/apps/guru-lad/kelas/SiswaPanel.jsx',
      beranda: 'src/views/apps/guru-lad/LadBeranda.jsx',
    },
    {
      tiruan: {
        // Setiap tulisan ditolak dengan galat yang disiapkan uji, dan dicatat supaya pengiriman ulang terlihat.
        '(^|/)axiosInstance(\\.js)?$': `const tulis = async (url) => { globalThis.__kiriman.push(url); throw globalThis.__galat; };
          export default { get: async () => ({}), post: tulis, patch: tulis, delete: tulis };`,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        '^react-router$': `export const useNavigate = () => () => {}; export const useParams = () => ({});
          export const useLocation = () => ({ pathname: '/', state: null });`,
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          const palette = { mode: 'light', text: { primary: '#000', secondary: '#444' }, background: { paper: '#fff', default: '#fff' },
            primary: warna, secondary: warna, error: warna, warning: warna, info: warna, success: warna,
            grey: { 100: '#eee', 200: '#ddd', 300: '#ccc', 400: '#bbb', 500: '#aaa', 600: '#999' }, divider: '#ccc',
            action: { hover: '#eee', selected: '#ddd', disabled: '#bbb', disabledBackground: '#eee', active: '#333' } };
          export const useTheme = () => ({ palette }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
      },
    },
  );
});

test('pencegat axios tidak mengeluarkan pengguna dan meneruskan galat apa adanya', async () => {
  let keluar = 0;
  const pencegat = buatResponseErrorInterceptor({
    forceLogout: () => { keluar += 1; }, getAccessToken: () => 'token-aktif', logError: () => {},
  });
  const galat = galat403();
  await assert.rejects(pencegat(galat), (e) => e === galat);
  assert.equal(keluar, 0);
});

test('useAksesLad hanya menilai probe ping: penolakan tindakan tidak mencabut akses', () => {
  const dipakai = [];
  globalThis.__uji = {
    state: { user: { role: 'pegawai' } },
    useQuery: (o) => {
      dipakai.push(o.queryKey);
      return { data: { msg: 'LAD aktif', izin: { buat_kelas: false }, kemampuan: ['sinkron'] }, error: null, isLoading: false };
    },
  };
  let hasil;
  renderDangkal(() => { hasil = m.akses.default(); return null; });
  assert.deepEqual(dipakai, [['lad', 'akses']]);
  assert.equal(hasil.boleh, true);
  assert.equal(hasil.ditolak, false);
  assert.deepEqual(hasil.izin, { buat_kelas: false });
  assert.deepEqual(hasil.kemampuan, ['sinkron']);
});

test('msg server tampil di form kelas dan murid serta di dialog impor', () => {
  assert.equal(pesanDariRespons(galat403().response.data), MSG);
  assert.equal(m.impor.analisisGalatImporBlanko(galat403(), { adalahSimpan: true }).pesan, MSG);
  assert.equal(m.impor.analisisGalatImporBlanko(galat403(), { adalahSimpan: false }).hasilTidakPasti, false);
});

// Tombol yang ditolak berarti `izin` dari ping sudah usang: ping dibaca lagi, permintaan tidak dikirim ulang, dan pesan
// penolakannya tetap terbaca walau tombolnya menghilang.
const lain403 = () => Object.assign(new Error('x'), { response: { status: 403, headers: {}, data: { msg: 'Akses ditolak' } } });

function siapkan(galat = galat403()) {
  const catatan = { muatUlang: [], mutasi: [] };
  globalThis.__galat = galat;
  globalThis.__kiriman = [];
  globalThis.__uji = {
    state: { user: { userId: 7, role: 'pegawai' } },
    queryClient: {
      invalidateQueries: (s) => { catatan.muatUlang.push(s.queryKey); }, removeQueries: () => {}, fetchQuery: async () => null,
    },
    useMutation: (opsi) => {
      catatan.mutasi.push(opsi);
      return {
        mutate: () => {}, reset: () => {}, isPending: false, isSuccess: false,
      };
    },
    useQuery: () => ({
      data: undefined, error: null, isError: false, isLoading: false, isFetching: false, refetch: () => {},
    }),
  };
  return catatan;
}

const PING = [['lad', 'akses']];

describe('403 DIKELOLA_ABSENINAJA memuat ulang ping', () => {
  const siswa = [{ id: 3, urutan: 1, nama: 'Ahmad', nis: '1' }];
  const panelSiswa = () => renderDangkal(m.siswa.default, {
    kelasId: '1', siswa, readOnly: false, kelolaMurid: true, onBerubah: () => {},
  });

  it('tambah murid', async () => {
    const c = siapkan();
    panelSiswa();
    await assert.rejects(c.mutasi[0].mutationFn());
    c.mutasi[0].onError(galat403());
    assert.deepEqual(c.muatUlang, PING);
    assert.equal(globalThis.__kiriman.length, 1);
  });

  for (const [nama, dialog, kirim] of [
    ['ubah murid', 'FormDialog', (p) => p.onSimpan({ nama: 'Ahmad', nis: '1' })],
    ['hapus murid', 'HapusDialog', (p) => p.onHapus(false)],
  ]) {
    it(`${nama}: galat tetap diteruskan ke dialog`, async () => {
      const c = siapkan();
      const r = panelSiswa();
      const ikon = (awalan) => cariSemua(r.render(), (e) => String(e.props?.['aria-label'] ?? '').startsWith(awalan))[0];
      ikon(dialog === 'FormDialog' ? 'Ubah' : 'Hapus').props.onClick();
      await assert.rejects(kirim(cariNama(r.render(), dialog).props), (e) => e === globalThis.__galat);
      assert.deepEqual(c.muatUlang, PING);
      assert.equal(globalThis.__kiriman.length, 1);
    });
  }

  it('buat kelas', () => {
    const c = siapkan();
    renderDangkal(m.buatKelas.default, { buka: true, kelasAda: [], onTutup: () => {}, onSukses: () => {} });
    c.mutasi[0].onError(galat403());
    assert.deepEqual(c.muatUlang, PING);
    assert.equal(globalThis.__kiriman.length, 0);
  });

  it('impor: periksa dan simpan', () => {
    for (const urut of [0, 1]) {
      const c = siapkan();
      renderDangkal(m.dialogImpor.default, { buka: true, onTutup: () => {}, onSukses: () => {} });
      c.mutasi[urut].onError(galat403(), { daftar: [] });
      assert.deepEqual(c.muatUlang, PING, `mutasi ${urut}`);
    }
  });

  it('penolakan lain tidak memuat ulang ping', () => {
    const c = siapkan(lain403());
    panelSiswa();
    c.mutasi[0].onError(lain403());
    renderDangkal(m.buatKelas.default, { buka: true, kelasAda: [], onTutup: () => {}, onSukses: () => {} });
    c.mutasi[1].onError(lain403());
    assert.deepEqual(c.muatUlang, []);
  });
});

describe('pesan penolakan bertahan sesudah izin baru menyembunyikan tombol', () => {
  const siswa = [{ id: 3, urutan: 1, nama: 'Ahmad', nis: '1' }];

  it('tambah murid: pesan tetap tampil tanpa formulir', () => {
    const c = siapkan();
    const props = {
      kelasId: '1', siswa, readOnly: false, kelolaMurid: true, onBerubah: () => {},
    };
    const r = renderDangkal(m.siswa.default, props);
    c.mutasi[0].onError(galat403());
    const pohon = r.render({ ...props, kelolaMurid: false });
    assert.equal(cariNama(pohon, 'KolomIsian'), null);
    assert.equal(cariSemua(pohon, (_e, n) => n === 'AlertOtomatis').map((a) => teksPohon(a.props.children)).join(), MSG);
  });

  for (const [dialog, awalan] of [['FormDialog', 'Ubah'], ['HapusDialog', 'Hapus']]) {
    it(`dialog ${awalan.toLowerCase()} murid yang terbuka tidak dilepas, dan hilang sesudah ditutup`, () => {
      siapkan();
      const props = {
        kelasId: '1', siswa, readOnly: false, kelolaMurid: true, onBerubah: () => {},
      };
      const r = renderDangkal(m.siswa.default, props);
      cariSemua(r.render(), (e) => String(e.props?.['aria-label'] ?? '').startsWith(awalan))[0].props.onClick();
      const terbuka = cariNama(r.render({ ...props, kelolaMurid: false }), dialog);
      assert.equal(terbuka.props.buka, true);
      terbuka.props.onTutup();
      assert.equal(cariNama(r.render(), dialog), null);
    });
  }

  for (const [dialog, tombol] of [['BuatKelasDialog', 'Tambah Kelas'], ['ImporBlankoDialog', 'Impor dari Blanko']]) {
    it(`${dialog} yang terbuka tidak dilepas, dan hilang sesudah ditutup`, () => {
      siapkan();
      globalThis.__akses = { boleh: true, izin: { buat_kelas: true } };
      const r = renderDangkal(m.beranda.default);
      cariSemua(r.render(), (e, n) => n === 'AddButton' && e.props.children === tombol)[0].props.onClick();
      globalThis.__akses = { boleh: true, izin: { buat_kelas: false } };
      const terbuka = cariNama(r.render(), dialog);
      assert.equal(terbuka?.props.buka, true);
      assert.doesNotMatch(teksPohon(r.render()), new RegExp(tombol));
      terbuka.props.onTutup();
      assert.equal(cariNama(r.render(), dialog), null);
    });
  }
});
