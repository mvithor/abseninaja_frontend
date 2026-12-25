// P1-2: Batal mati selama proses, dan kiriman saat luring tidak diantre untuk terkirim belakangan.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, satu, semua } from './ujiKantin.js';

let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    pos: 'src/views/apps/admin-kantin/KasirPosPage.jsx',
    dompetKasir: 'src/views/apps/admin-kantin/DompetSiswaPage.jsx',
    trxKasir: 'src/views/apps/admin-kantin/TransaksiKantinPage.jsx',
    dompetSekolah: 'src/views/apps/admin-sekolah/kantin/DompetSekolahPage.jsx',
    trxSekolah: 'src/views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx',
    keuangan: 'src/views/apps/admin-sekolah/kantin/KeuanganSekolahPage.jsx',
    unit: 'src/views/apps/admin-sekolah/kantin/UnitKantinPage.jsx',
    aksi: 'src/apps/admin-kantin/dompet/DompetAksiDialogs.jsx',
    reversal: 'src/apps/admin-kantin/transaksi/ReversalDialog.jsx',
    reset: 'src/apps/admin-sekolah/kantin/dompet/ResetPinSekolahDialog.jsx',
    cair: 'src/apps/admin-sekolah/kantin/keuangan/PencairanDialogs.jsx',
    formUnit: 'src/apps/admin-sekolah/kantin/unit/UnitKantinFormDialog.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const siapkan = (useMutation) => {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { profil: { kantin: {} }, unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation,
    useInfiniteQuery: () => ({}),
    useQuery: () => ({ data: undefined }),
  };
};

test('semua tulis kantin dikirim saat itu juga: tidak diantre saat luring dan tidak diulang sendiri', () => {
  for (const halaman of ['pos', 'dompetKasir', 'trxKasir', 'dompetSekolah', 'trxSekolah', 'keuangan', 'unit']) {
    const dipakai = [];
    siapkan((opsi) => { dipakai.push(opsi); return { isPending: false, mutate: () => {} }; });
    renderDangkal(m[halaman].default, {}).render();
    assert.ok(dipakai.length > 0, halaman);
    for (const opsi of dipakai) {
      assert.equal(opsi.networkMode, 'always', halaman);
      assert.equal(opsi.retry, false, halaman);
    }
  }
});

test('Batal mati selama dialog mengirim dan hidup lagi sesudahnya', () => {
  const dialog = [
    ['top-up', () => m.aksi.TopupDompetDialog],
    ['atur PIN', () => m.aksi.AturPinDialog],
    ['atur limit', () => m.aksi.AturLimitDialog],
    ['reset PIN', () => m.reset.default],
    ['pembatalan', () => m.reversal.default],
    ['buat pencairan', () => m.cair.BuatPencairanDialog],
    ['status pencairan', () => m.cair.UbahStatusPencairanDialog],
    ['unit kantin', () => m.formUnit.default],
  ];
  for (const [nama, komponen] of dialog) {
    siapkan(() => ({ isPending: false, mutate: () => {} }));
    const prop = { buka: true, onTutup: () => {}, onKirim: () => {} };
    const batal = (sibuk) => satu(renderDangkal(komponen(), { ...prop, sibuk }), 'CancelButton').props.disabled;
    assert.equal(batal(true), true, nama);
    assert.equal(Boolean(batal(false)), false, nama);
  }
});

test('POS: Batal pada dialog PIN mati selama pembayaran diproses', () => {
  siapkan(() => ({ isPending: true, mutate: () => {} }));
  const r = renderDangkal(m.pos.default, {});
  assert.equal(semua(r.render(), 'CancelButton')[0].props.disabled, true);
});
