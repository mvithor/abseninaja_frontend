// P3-1: klik atau Enter ganda tanpa jeda hanya menjadi satu permintaan.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, satu, tombol, tunggu } from './ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    dompetKasir: 'src/views/apps/admin-kantin/DompetSiswaPage.jsx',
    dompetSekolah: 'src/views/apps/admin-sekolah/kantin/DompetSekolahPage.jsx',
    keuangan: 'src/views/apps/admin-sekolah/kantin/KeuanganSekolahPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const ID = '11111111-2222-4333-8444-555555555555';
let terkirim;

const pasang = (halaman, punyaPin = false) => {
  terkirim = [];
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useQuery: (opsi) => (String(opsi.queryKey[0]).endsWith('kantin-siswa')
      ? { data: { items: [{ id: ID, nama: 'Budi', dompet: { is_aktif: true, punya_pin: punyaPin } }] } }
      : { data: undefined }),
    http: async (permintaan) => {
      terkirim.push(permintaan);
      return { data: { msg: 'Berhasil.' } };
    },
  };
  return renderDangkal(halaman, {});
};

// Dua kiriman tanpa jeda, lalu satu lagi sesudah jawaban datang (harus tetap boleh).
const ketukGanda = async (r, dialog, argumen) => {
  const { onKirim } = satu(r, dialog).props;
  onKirim(argumen);
  onKirim(argumen);
  await tunggu();
  assert.equal(terkirim.length, 1, `${dialog}: dua ketukan`);
  onKirim(argumen);
  await tunggu();
  assert.equal(terkirim.length, 2, `${dialog}: sesudah dijawab`);
};

for (const [judul, halaman, tombolPin] of [['kantin', 'dompetKasir', 'PIN'], ['sekolah', 'dompetSekolah', 'Atur PIN']]) {
  test(`dompet ${judul}: PIN dan limit dikirim sekali`, async () => {
    for (const [buka, dialog, payload] of [
      [tombolPin, 'AturPinDialog', { pin_baru: '012345' }],
      ['Limit', 'AturLimitDialog', { limit_harian: 1000 }],
    ]) {
      const r = pasang(m[halaman].default);
      tombol(r, buka).props.onClick();
      // onSuccess menutup dialog; murid tetap diambil dari keadaan yang tertangkap saat dibuka.
      await ketukGanda(r, dialog, payload);
    }
  });
}

test('dompet sekolah: reset PIN dikirim sekali', async () => {
  const r = pasang(m.dompetSekolah.default, true);
  tombol(r, 'Reset PIN').props.onClick();
  await ketukGanda(r, 'ResetPinSekolahDialog', { pin_baru: '012345', alasan: 'Lupa PIN' });
});

test('status pencairan dikirim sekali', async () => {
  const r = pasang(m.keuangan.default);
  const pasangUlang = globalThis.__uji.useQuery;
  globalThis.__uji.useQuery = (opsi) => (opsi.queryKey[0] === 'admin-sekolah-kantin-pencairan'
    ? { data: { items: [{ id: 7, status: 'MENUNGGU', nominal: 1000 }], pagination: { total: 1 } } }
    : pasangUlang(opsi));
  tombol(r, 'Proses').props.onClick();
  await ketukGanda(r, 'UbahStatusPencairanDialog', { status: 'SELESAI' });
});
