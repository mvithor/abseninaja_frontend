// P3-5: struk tidak menampilkan Idempotency Key kepada pengguna.
import test from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN } from './ujiKantin.js';

test('struk tidak menampilkan Idempotency Key kepada pengguna', async () => {
  const struk = await muatModulUji(
    { dialog: 'src/apps/admin-kantin/transaksi/StrukTransaksiDialog.jsx' },
    { tiruan: TIRUAN_KANTIN },
  );
  globalThis.__uji = {};
  const r = renderDangkal(struk.dialog.default, {
    buka: true,
    onTutup: () => {},
    transaksi: { id: 9, kode_transaksi: 'BLJ-9', nominal: 1000, idempotency_key: 'kasir-rahasia-123' },
  });
  const isi = teksPohon(r.render());
  assert.match(isi, /BLJ-9/);
  assert.doesNotMatch(isi, /Idempotency|kasir-rahasia-123/);
});
