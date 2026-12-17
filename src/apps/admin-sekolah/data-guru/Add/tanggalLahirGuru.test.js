// Tambah guru: tanggal lahir dikirim sebagai tanggal kalender ('YYYY-MM-DD'), bukan objek Date yang di WIB menjadi
// '...T17:00:00.000Z' hari sebelumnya. Tanpa tanggal dikirim null: skema server menolak ''.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

process.env.TZ = 'Asia/Jakarta';

let m;
before(async () => {
  m = await muatModulUji({ tambah: 'src/apps/admin-sekolah/data-guru/Add/PegawaiGuruForm.jsx' }, {
    tiruan: {
      'utils/axiosInstance$': 'export default {};',
      'pemilih/PemilihTanggal$': 'export default function PemilihTanggal() { return null; }',
    },
  });
});

const tambahGuru = (...pilihan) => {
  const terkirim = [];
  globalThis.__uji = {
    queryClient: { invalidateQueries: () => {} },
    useQuery: () => ({ data: [], isError: false, refetch: () => {} }),
    // Isi badan permintaan seperti yang sampai di server.
    useMutation: () => ({ mutate: (isi) => terkirim.push(JSON.parse(JSON.stringify(isi))), isPending: false }),
  };
  const layar = renderDangkal(m.tambah.default, { setSuccess: () => {}, setError: () => {} });
  pilihan.forEach((pilih) => cariNama(layar.render(), 'PemilihTanggal').props.onChange(pilih));
  cariSemua(layar.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
  return terkirim[0].tanggal_lahir;
};

describe('tanggal lahir guru baru di WIB', () => {
  it('tanggal pilihan admin dikirim tanpa bergeser', () => {
    assert.equal(tambahGuru(new Date(1990, 4, 5)), '1990-05-05');
  });

  it('tanpa memilih tanggal, atau dikosongkan lagi, dikirim null', () => {
    assert.equal(tambahGuru(), null);
    assert.equal(tambahGuru(new Date(1990, 4, 5), null), null);
    assert.equal(tambahGuru(new Date(NaN)), null);
  });
});
