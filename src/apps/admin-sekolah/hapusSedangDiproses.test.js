// Hapus mata pelajaran kelas dan hapus pengampu yang bertabrakan dengan sinkron LAD dijawab 409 `SEDANG_DIPROSES`
// (operasional.MD 28.5): tidak ada yang terhapus, dan admin diminta mencoba lagi.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      mapel: 'src/views/apps/admin-sekolah/mata-pelajaran/MataPelajaranDetail.jsx',
      pengampu: 'src/views/apps/admin-sekolah/guru-mapel/GuruMapelList.jsx',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' } },
  );
});

const PESAN = 'Data sedang diproses, jadi belum ada yang dihapus. Coba lagi beberapa detik lagi.';
const galat = (status, data) => ({ response: { status, headers: { 'retry-after': '5' }, data } });
const SIBUK = galat(409, { message: 'Data sedang diproses. Coba lagi sebentar lagi.', msg: 'Data sedang diproses. Coba lagi sebentar lagi.', kode: 'SEDANG_DIPROSES' });

/** Pasang halaman; kembalikan opsi mutasi hapus (yang pertama dibuat halaman) dan isi <Alerts>. */
function pasang(halaman) {
  const mutasi = [];
  let urut = 0;
  globalThis.__uji = {
    state: { user: {} },
    params: { id: '3' },
    queryClient: { invalidateQueries: () => {} },
    useQuery: () => ({ data: [], isLoading: false, isError: false }),
    useMutation: (opsi) => {
      const n = urut;
      urut += 1;
      mutasi[n] = opsi;
      return { mutate: () => {}, isPending: false };
    },
  };
  const r = renderDangkal(halaman.default);
  const pohon = () => { urut = 0; return r.render(); };
  pohon();
  return {
    hapus: () => { pohon(); return mutasi[0]; },
    pesan: () => cariNama(pohon(), 'Alerts').props.error,
  };
}

for (const [nama, kunci, cadangan] of [
  ['hapus mata pelajaran kelas', 'mapel', 'Gagal menghapus offering'],
  ['hapus pengampu', 'pengampu', 'Terjadi kesalahan saat menghapus data pegawai'],
]) {
  describe(nama, () => {
    it('409 SEDANG_DIPROSES: pesan coba lagi, dan percobaan berikutnya mengosongkannya dulu', () => {
      const h = pasang(m[kunci]);
      h.hapus().onError(SIBUK);
      assert.equal(h.pesan(), PESAN);
      h.hapus().onMutate();
      assert.equal(h.pesan(), '');
      h.hapus().onError(SIBUK);
      assert.equal(h.pesan(), PESAN);
    });

    it('galat lain tetap memakai pesan server atau cadangan', () => {
      const h = pasang(m[kunci]);
      h.hapus().onError(galat(409, { msg: 'Masih dipakai jadwal', kode: 'PUNYA_JEJAK' }));
      assert.equal(h.pesan(), 'Masih dipakai jadwal');
      h.hapus().onError(galat(500, {}));
      assert.equal(h.pesan(), cadangan);
    });
  });
}
