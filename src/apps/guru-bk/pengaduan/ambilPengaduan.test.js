// Papan pengaduan BK: "Ambil" hanya berlaku bila belum ditugaskan (409 memuat ulang), terikat sesi, dan teks pengalihan rincian.
import { before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    daftar: 'src/views/apps/guru-bk/pengaduan/PengaduanList.jsx',
    rincian: 'src/views/apps/guru-bk/pengaduan/PengaduanDetail.jsx',
    cache: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { patch: (...a) => globalThis.__klien.patch(...a) };',
      '(^|/)useKonteksBk$': 'export const useKonteksBk = () => ({ data: { id: "bk-a", is_koordinator: true } });',
      '(^|/)useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
    },
  });
});

let terkirim;
let dibuang;
let jalan;
let halaman;

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout'] });
  terkirim = [];
  dibuang = [];
  jalan = null;
  globalThis.__klien = { patch: async (url, badan) => { terkirim.push({ url, badan }); return { data: { msg: 'Pengaduan diperbarui' } }; } };
  globalThis.__uji = {
    queryClient: { invalidateQueries: ({ queryKey }) => dibuang.push(queryKey[0]) },
    useQuery: () => ({ data: { list: [{ id: 'p1' }], total: 1, ringkasan: null }, isError: false, isPlaceholderData: false }),
    useMutation: (opsi) => ({
      mutate: (isi) => { jalan = new MutationObserver(new QueryClient(), opsi).mutate(isi).catch(() => {}); },
      isPending: false,
    }),
  };
  halaman = renderDangkal(m.daftar.default);
});

const ambil = async () => {
  cariNama(halaman.render(), 'PapanPengaduan').props.onAmbil({ id: 'p1' });
  await jalan;
};
const pesan = () => cariNama(halaman.render(), 'Alerts').props;

describe('Ambil pengaduan', () => {
  it('mengirim hanya_bila_belum_ditugaskan', async () => {
    await ambil();
    assert.deepEqual(terkirim, [{ url: '/api/v1/guru-bk/pengaduan/p1', badan: { ditugaskan_ke: 'bk-a', hanya_bila_belum_ditugaskan: true } }]);
    assert.equal(pesan().success, 'Pengaduan diperbarui');
  });

  it('409: pesan server tampil, papan dan rincian dimuat ulang', async () => {
    globalThis.__klien.patch = async () => {
      throw Object.assign(new Error('409'), { response: { status: 409, data: { msg: 'Sudah ditugaskan ke anggota lain' } } });
    };
    await ambil();
    assert.equal(pesan().error, 'Sudah ditugaskan ke anggota lain');
    assert.deepEqual(dibuang, ['bk-pengaduan', 'bk-pengaduan-detail']);
  });

  it('jawaban sesudah sesi berganti tidak menulis apa pun', async () => {
    globalThis.__klien.patch = async () => { m.cache.naikkanGenerasiSesi(); return { data: { msg: 'Pengaduan diperbarui' } }; };
    await ambil();
    assert.ok(!pesan().success);
    assert.deepEqual(dibuang, []);
  });
});

describe('rincian pengaduan: pengalihan saat akses hilang', () => {
  it('pesan memakai teks baku tanpa "Anda"', () => {
    const pindah = [];
    globalThis.__uji = {
      params: { id: '3f2b1c9a-1111-4222-8333-444455556666' },
      navigate: (...a) => pindah.push(a),
      useQuery: () => ({ data: undefined, isLoading: false, isError: true, error: { response: { status: 404 } } }),
    };
    renderDangkal(m.rincian.default);
    const teks = pindah.at(-1)[1].state.pesan;
    assert.equal(teks, 'Pengaduan tidak ditemukan atau sudah tidak ditugaskan ke akun ini.');
  });
});
