// R2: detail dompet menampilkan pesan galat dan memakai zona waktu sekolah.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, satu, semua } from './ujiKantin.js';

const ID = '11111111-2222-4333-8444-555555555555';
let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    aksi: 'src/apps/admin-kantin/dompet/DompetAksiDialogs.jsx',
    dompetKasir: 'src/views/apps/admin-kantin/DompetSiswaPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const detail = (ubah) => ({
  siswa: { id: ID, nama: 'Ani', nis: '001' },
  dompet: null,
  pemakaian_hari_ini: 0,
  zona_waktu: null,
  ...ubah,
});

const buka = (prop, zonaSekolah = 'Asia/Makassar') => {
  globalThis.__uji = { state: { user: { userId: 1, timezone_sekolah: zonaSekolah } } };
  return renderDangkal(m.aksi.DetailDompetDialog, { buka: true, onTutup: () => {}, ...prop });
};

test('label zona memakai singkatan dari server, atau zona sekolah saat dompet belum ada', () => {
  const label = (prop, zona) => teksPohon(buka(prop, zona).render()).match(/Pemakaian Hari Ini \(([^)]*)\)/)[1];
  assert.equal(label({ detail: detail() }), 'WITA');
  assert.equal(label({ detail: detail() }, 'Asia/Jayapura'), 'WIT');
  assert.equal(label({ detail: detail({ dompet: { saldo: 0 }, zona_waktu: 'Asia/Jakarta' }) }), 'WIB');
});

test('gagal memuat menampilkan pesan galat, bukan "belum tersedia"', () => {
  const r = buka({ errorMessage: 'Siswa tidak ditemukan.' });
  const galat = semua(r.render(), 'Alert').filter((el) => el.props.severity === 'error');
  assert.equal(galat.length, 1);
  assert.equal(teksPohon(galat[0]), 'Siswa tidak ditemukan.');
  assert.ok(!teksPohon(r.render()).includes('belum tersedia'));
});

test('halaman dompet kasir meneruskan pesan galat detail ke dialog', () => {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => (opsi.queryKey[0] === 'kantin-dompet'
      ? { data: undefined, isError: true, error: { response: { status: 404, data: { msg: 'Siswa tidak ditemukan.' } } } }
      : { data: undefined }),
  };
  const r = renderDangkal(m.dompetKasir.default, {});
  assert.match(satu(r, 'DetailDompetDialog').props.errorMessage, /tidak ditemukan/);
});
