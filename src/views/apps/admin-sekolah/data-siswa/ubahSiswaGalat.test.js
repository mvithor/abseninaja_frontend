// Ubah siswa: saat email diubah server dapat menjawab 400 (email sudah dipakai) atau 409 AKUN_LINTAS_SEKOLAH.
// Pesan `msg` server ditampilkan apa adanya, dan badan PUT tidak membawa kunci sandi.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ ubah: 'src/views/apps/admin-sekolah/data-siswa/SiswaEdit.jsx' }, {
    tiruan: {
      'utils/axiosInstance$': 'export default {};',
      'Edit/SiswaEditForm$': 'export default function SiswaEditForm() { return null; }',
    },
  });
});

const ID = '3f2b8c1e-9a4d-4c7e-8b1a-2d5e6f7a8b9c';

const buka = () => {
  const terkirim = [];
  let mutasi;
  const data = { id: ID, name: 'Murid Uji', email: 'murid@uji.test', kelas_id: 4 };
  globalThis.__uji = {
    params: { id: ID },
    queryClient: { invalidateQueries: () => {} },
    useQuery: () => ({ data, isLoading: false, isError: false }),
    useMutation: (opsi) => {
      mutasi = opsi;
      return { mutate: (isi) => terkirim.push(JSON.parse(JSON.stringify(isi))), isPending: false };
    },
  };
  const layar = renderDangkal(m.ubah.default);
  return {
    simpan: () => {
      cariNama(layar.render(), 'SiswaEditForm').props.handleSubmit({ preventDefault: () => {} });
      return terkirim.at(-1);
    },
    gagal: (status, isi) => {
      mutasi.onError({ message: `Request failed with status code ${status}`, response: { status, data: isi } });
      return cariNama(layar.render(), 'Alerts').props.error;
    },
  };
};

describe('ubah siswa: ganti email', () => {
  it('badan tidak membawa kunci sandi', () => {
    assert.deepEqual(buka().simpan().data.User, { name: 'Murid Uji', email: 'murid@uji.test' });
  });

  it('400 email sudah dipakai: msg server tampil apa adanya', () => {
    const msg = 'Email sudah digunakan. Silakan gunakan email lain.';
    assert.equal(buka().gagal(400, { msg }), msg);
  });

  it('409 akun lintas sekolah: msg server tampil apa adanya', () => {
    const msg = 'Akun ini dipakai di lebih dari satu sekolah.';
    assert.equal(buka().gagal(409, { msg, kode: 'AKUN_LINTAS_SEKOLAH' }), msg);
  });
});
