// Tinjauan P2-2: akun admin kantin. Ketukan ganda satu permintaan, tidak diantre saat luring, Batal mati selama proses.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, satu, tunggu } from '../../admin-kantin/ujiKantin.js';

let m;
let terkirim;
let opsiDipakai;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    daftar: 'src/views/apps/admin-sekolah/admin-kantin/AdminKantinList.jsx',
    tambah: 'src/views/apps/admin-sekolah/admin-kantin/AdminKantinAdd.jsx',
    ubah: 'src/views/apps/admin-sekolah/admin-kantin/AdminKantinEdit.jsx',
    form: 'src/apps/admin-sekolah/admin-kantin/Form/AdminKantinForm.jsx',
  }, {
    tiruan: {
      ...TIRUAN_KANTIN,
      '^react-router-dom$': `
        export const useLocation = () => ({});
        export const useNavigate = () => () => {};
        export const useParams = () => ({ id: '3' });
      `,
    },
  });
});

const pasang = () => {
  terkirim = [];
  opsiDipakai = [];
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    queryClient: new m.rq.QueryClient(),
    useMutation: (opsi) => { opsiDipakai.push(opsi); return mutasiTiruan(opsi); },
    useQuery: () => ({ data: [{ id: 3, nama: 'Ani', email: 'ani@contoh.invalid', is_aktif: true }] }),
    http: async (permintaan) => {
      terkirim.push(permintaan);
      return { data: { msg: 'Berhasil.' } };
    },
  };
};

const periksa = async (kirim, metode) => {
  kirim();
  kirim();
  await tunggu();
  assert.deepEqual(terkirim.map((p) => p.metode), [metode], 'dua ketukan');
  const opsi = opsiDipakai.at(-1);
  assert.equal(opsi.networkMode, 'always');
  assert.equal(opsi.retry, false);
  kirim();
  await tunggu();
  assert.equal(terkirim.length, 2, 'sesudah dijawab boleh lagi');
};

test('ubah status akun dikirim sekali dan tidak diantre', async () => {
  pasang();
  const r = renderDangkal(m.daftar.default, {});
  satu(r, 'AdminKantinTable').props.handleStatus({ id: 3, nama: 'Ani', is_aktif: true });
  const [konfirmasi] = cariSemua(r.render(), (el, n) => n === 'Button' && el.props.variant === 'contained');
  await periksa(konfirmasi.props.onClick, 'patch');
});

for (const [judul, halaman, metode] of [['tambah akun', 'tambah', 'post'], ['ubah akun', 'ubah', 'put']]) {
  test(`${judul} dikirim sekali dan tidak diantre`, async () => {
    pasang();
    const r = renderDangkal(m[halaman].default, {});
    const { onSubmit } = satu(r, 'AdminKantinForm').props;
    await periksa(() => onSubmit({ nama: 'Ani' }), metode);
  });
}

test('tombol Batal pada formulir akun mati selama proses', () => {
  pasang();
  const dasar = { mode: 'buat', onSubmit: () => {}, setError: () => {}, onCancel: () => {} };
  for (const isLoading of [true, false]) {
    const r = renderDangkal(m.form.default, { ...dasar, isLoading });
    assert.equal(satu(r, 'CancelButton').props.disabled, isLoading);
  }
});
