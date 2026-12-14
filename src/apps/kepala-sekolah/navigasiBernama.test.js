// Berpindah LANGSUNG antar halaman kepala sekolah yang memuat nama murid: cache halaman yang ditinggalkan tetap dibuang,
// walau halaman tujuan terpasang sebelum pembersihan tertunda itu berjalan. Komponen halaman asli, QueryClient asli.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    sesi: 'src/views/apps/kepala-sekolah/SesiMengajarPage.jsx',
    murid: 'src/views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      '^react-router-dom$': `
        export const Link = function Link() { return null; };
        export const useNavigate = () => () => {};
        export const useLocation = () => ({ pathname: '/', search: '' });
        export const useSearchParams = () => [new URLSearchParams(), () => {}];`,
    },
  });
});

const jeda = () => new Promise((r) => { setTimeout(r, 10); });
const RINCIAN = ['kepala-sekolah', 7, 'sesi', 's-1', 'rincian', '2027-01-25', 's1'];
const DAFTAR = ['kepala-sekolah', 7, 'perlu-perhatian', 'absen-beruntun', null, null, 25, 1];
const RIWAYAT = ['kepala-sekolah', 7, 'riwayat', 5, 1];

let qc;
const isiCache = () => {
  qc.setQueryData(RINCIAN, { rincian: { tidakHadir: [{ nama: 'Murid Bernama' }] } });
  qc.setQueryData(DAFTAR, { data: [{ nama: 'Murid Bernama' }] });
  qc.setQueryData(RIWAYAT, [{ catatan: 'Murid Bernama' }]);
};
const ada = () => ({ rincian: Boolean(qc.getQueryData(RINCIAN)), daftar: Boolean(qc.getQueryData(DAFTAR)), riwayat: Boolean(qc.getQueryData(RIWAYAT)) });

beforeEach(() => {
  qc = new QueryClient();
  globalThis.__uji = {
    queryClient: qc, navigate: () => {}, search: '',
    state: { user: { userId: 7, sekolahId: 's-1', role: 'pegawai' } },
    useQuery: () => ({ data: undefined, isError: false, error: null, isLoading: true, isFetching: false, refetch: () => {} }),
    useMutation: () => ({ mutate: () => {}, isPending: false, reset: () => {} }),
  };
  isiCache();
});

const pasang = (komponen) => renderDangkal(komponen);
const Sesi = () => pasang(m.sesi.SesiMengajarPage);
const Murid = () => pasang(m.murid.MuridPerluPerhatianPage ?? m.murid.default);

describe('navigasi langsung antar halaman bernama', () => {
  it('Sesi Mengajar ke Murid Perlu Perhatian: rincian sesi dibuang, data halaman tujuan tidak disentuh', async () => {
    const sesi = Sesi();
    sesi.bongkar();
    const murid = Murid();
    await jeda();
    assert.deepEqual(ada(), { rincian: false, daftar: true, riwayat: true });
    murid.bongkar();
    await jeda();
  });

  it('Murid Perlu Perhatian ke Sesi Mengajar: daftar dan riwayat dibuang, rincian sesi tidak disentuh', async () => {
    const murid = Murid();
    murid.bongkar();
    const sesi = Sesi();
    await jeda();
    assert.deepEqual(ada(), { rincian: true, daftar: false, riwayat: false });
    sesi.bongkar();
    await jeda();
  });

  it('pasang ganda StrictMode (pasang, lepas, pasang lagi) tidak membuang data yang sedang dipakai', async () => {
    for (const halaman of [Sesi, Murid]) {
      isiCache();
      halaman().bongkar();
      const kedua = halaman();
      await jeda();
      assert.deepEqual(ada(), { rincian: true, daftar: true, riwayat: true });
      kedua.bongkar();
      await jeda();
    }
  });
});
