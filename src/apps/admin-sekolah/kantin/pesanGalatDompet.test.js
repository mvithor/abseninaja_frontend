// P1-3: kegagalan tanpa pesan server tidak boleh ditulis dengan kalimat berhasil.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, satu, tombol, tunggu } from '../../admin-kantin/ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    halaman: 'src/views/apps/admin-sekolah/kantin/DompetSekolahPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const ID = '11111111-2222-4333-8444-555555555555';
const GALAT = [
  ['sambungan putus', () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
  ['502 berupa HTML', () => Object.assign(new Error('502'), { response: { status: 502, data: '<html></html>' } })],
];

for (const [nama, galat] of GALAT) {
  test(`PIN, reset PIN, dan limit yang gagal (${nama}) ditulis sebagai kegagalan`, async () => {
    globalThis.__uji = {
      state: { user: { userId: 1 } },
      queryClient: new m.rq.QueryClient(),
      useMutation: mutasiTiruan,
      useQuery: (opsi) => (opsi.queryKey[0] === 'admin-sekolah-kantin-siswa'
        ? { data: { items: [{ id: ID, nama: 'Budi', dompet: { is_aktif: true, punya_pin: false } }] } }
        : { data: undefined }),
      http: async () => { throw galat(); },
    };
    const r = renderDangkal(m.halaman.default, {});
    tombol(r, 'Atur PIN').props.onClick(); // murid terpilih dipakai oleh ketiga dialog
    for (const [dialog, payload] of [
      ['AturPinDialog', { pin_baru: '012345' }],
      ['ResetPinSekolahDialog', { pin_baru: '012345', alasan: 'Lupa PIN' }],
      ['AturLimitDialog', { limit_harian: 1000 }],
    ]) {
      satu(r, dialog).props.onKirim(payload);
      await tunggu();
      const pesan = satu(r, dialog).props.errorServer;
      assert.match(pesan, /^Gagal /, dialog);
      assert.doesNotMatch(pesan, /berhasil/i, dialog);
    }
  });
}
