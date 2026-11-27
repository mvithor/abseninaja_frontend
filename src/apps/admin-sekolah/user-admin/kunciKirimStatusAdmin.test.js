// W2-1: konfirmasi status admin tidak boleh mengirim dua POST bila tombol diklik dua kali sinkron dalam satu tik.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    kunci: 'src/utils/hasilTidakPasti.js',
    admin: 'src/views/apps/admin-sekolah/user-admin/UserAdminList.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance$': 'export default { get: async () => ({ data: { data: [] } }), post: async () => ({ data: {} }), delete: async () => ({ data: {} }) };',
      'useDialogHapus$': 'export default () => ({ open: false, target: null, galat: null, daftarPeringatan: [], buka: () => {}, tutup: () => {}, bersihkanGalat: () => {}, bersihkanPeringatan: () => {}, perbaruiSasaran: () => {}, catatBerhasil: () => ({ pesan: "" }), catatGalat: () => {} });',
    },
  });
});

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  globalThis.__uji = {
    queryClient: new m.rq.QueryClient(),
    useQuery: () => ({ data: [{ user_id: 7, name: 'Sari', status_akun: 'aktif' }], isLoading: false, isError: false }),
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
});

const tombolKonfirmasi = (r) =>
  cariSemua(r.render(), (el, n) => n === 'Button' && el.props.variant === 'contained')[0];

test('W2-1: dua klik sinkron pada konfirmasi status admin hanya memicu satu mutasi, lalu kunci dilepas saat selesai', () => {
  const panggilan = [];
  let opsiStatus = null;
  globalThis.__uji.useMutation = (opsi) => {
    if (opsi?.mutationFn?.toString().includes('buatPermintaanStatusAdmin')) {
      opsiStatus = opsi;
      return {
        mutate: (variabel) => { panggilan.push(variabel); },
        isPending: false,
      };
    }
    return { mutate: () => {}, isPending: false };
  };

  const r = renderDangkal(m.admin.default, {});
  const tabel = cariSemua(r.render(), (_el, n) => n === 'UserAdminTable')[0];
  tabel.props.handleUbahStatus({ user_id: 7, name: 'Sari' }, { aksi: 'nonaktifkan' });

  const tombol = tombolKonfirmasi(r);
  // Dua klik sinkron dalam satu tik (sebelum render ulang mengubah isPending).
  tombol.props.onClick();
  tombol.props.onClick();

  assert.equal(panggilan.length, 1);

  // Setelah mutasi selesai (onSettled), kunci dilepas dan konfirmasi berikutnya dapat dijalankan.
  assert.equal(typeof opsiStatus?.onSettled, 'function');
  opsiStatus.onSettled();

  tombolKonfirmasi(r).props.onClick();
  assert.equal(panggilan.length, 2);
});
