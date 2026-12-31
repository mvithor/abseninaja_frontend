// T2: tombol Reset PIN Admin Sekolah mengikuti bidang `punya_pin` dari server sampai muatan PUT-nya.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import {
  TIRUAN_KANTIN, ketik, kirimFormulir, mutasiTiruan, satu, tombol, tunggu,
} from '../../admin-kantin/ujiKantin.js';

const SISWA = '11111111-2222-4333-8444-555555555555';
let m;
let terkirim;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    halaman: 'src/views/apps/admin-sekolah/kantin/DompetSekolahPage.jsx',
    reset: 'src/apps/admin-sekolah/kantin/dompet/ResetPinSekolahDialog.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const pasang = (dompet) => {
  terkirim = [];
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: {},
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => (opsi.queryKey[0] === 'admin-sekolah-kantin-siswa'
      ? { data: { items: [{ id: SISWA, nama: 'Budi', nis: '001', status: 'aktif', dompet }], pagination: { total: 1 } } }
      : { data: undefined }),
    http: async (permintaan) => {
      terkirim.push(permintaan);
      return { data: { msg: 'PIN direset.' } };
    },
  };
  return renderDangkal(m.halaman.default, {});
};

beforeEach(() => { terkirim = []; });

test('dompet ber-PIN menampilkan Reset PIN, dan dialognya mengirim PUT pin/reset', async () => {
  const halaman = pasang({ saldo: 1000, limit_harian: null, is_aktif: true, punya_pin: true });
  assert.equal(tombol(halaman, 'Atur PIN'), undefined);
  tombol(halaman, 'Reset PIN').props.onClick();

  const prop = satu(halaman, 'ResetPinSekolahDialog').props;
  assert.equal(prop.buka, true);
  const dialog = renderDangkal(m.reset.default, prop);
  ketik(dialog, 'pin_baru_reset', '01a23456');
  ketik(dialog, 'alasan_reset_pin', '  Murid lupa PIN  ');
  kirimFormulir(dialog);
  await tunggu();

  assert.deepEqual(terkirim, [{
    metode: 'put',
    url: `/api/v1/admin-sekolah/kantin/dompet/${SISWA}/pin/reset`,
    data: { pin_baru: '012345', alasan: 'Murid lupa PIN' },
  }]);
});

test('dompet tanpa PIN tetap menampilkan Atur PIN', () => {
  const halaman = pasang({ saldo: 0, limit_harian: null, is_aktif: true, punya_pin: false });
  assert.equal(tombol(halaman, 'Reset PIN'), undefined);
  assert.ok(tombol(halaman, 'Atur PIN'));
});
