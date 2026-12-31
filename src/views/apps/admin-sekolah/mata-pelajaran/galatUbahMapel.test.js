// Ubah mata pelajaran: server mengirim galat validasi sebagai larik teks `errors`.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    { ubah: 'src/views/apps/admin-sekolah/mata-pelajaran/MataPelajaranEdit.jsx' },
    { tiruan: { 'utils/axiosInstance$': 'export default {};' } },
  );
});

const gagal = (t, data) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let mutasi;
  globalThis.__uji = {
    params: { id: '4' },
    queryClient: { invalidateQueries: () => {} },
    useQuery: () => ({ data: undefined, isLoading: false, isError: false }),
    useMutation: (opsi) => {
      mutasi = opsi;
      return { mutate: () => {}, isPending: false };
    },
  };
  const layar = renderDangkal(m.ubah.default);
  mutasi.onError({ response: { status: 400, data } });
  return cariNama(layar.render(), 'Alerts').props.error;
};

describe('ubah mata pelajaran: galat server', () => {
  it('larik errors ditampilkan', (t) => {
    assert.equal(gagal(t, { errors: ['Kode wajib diisi', 'Nama wajib diisi'] }), 'Kode wajib diisi, Nama wajib diisi');
  });

  it('msg ditampilkan bila tidak ada errors', (t) => {
    assert.equal(gagal(t, { msg: 'Kode mata pelajaran sudah digunakan' }), 'Kode mata pelajaran sudah digunakan');
  });
});
