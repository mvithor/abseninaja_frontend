// P3-6: tombol ikon Edit dan Hapus menu punya nama sendiri bagi pembaca layar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, semua } from './ujiKantin.js';

test('tiap tombol ikon menyebut aksi dan nama menunya', async () => {
  const m = await muatModulUji({ tabel: 'src/apps/admin-kantin/menu/MenuTable.jsx' }, { tiruan: TIRUAN_KANTIN });
  globalThis.__uji = {};
  const r = renderDangkal(m.tabel.default, {
    items: [{ id: 1, nama_menu: 'Nasi', harga: 1000 }, { id: 2, nama_menu: 'Teh', harga: 500 }],
    total: 2,
    page: 0,
    rowsPerPage: 10,
    unitAktif: true,
    onEdit: () => {},
    onHapus: () => {},
    onPageChange: () => {},
    onRowsPerPageChange: () => {},
  });
  assert.deepEqual(
    semua(r.render(), 'IconButton').map((el) => el.props['aria-label']),
    ['Edit menu Nasi', 'Hapus menu Nasi', 'Edit menu Teh', 'Hapus menu Teh'],
  );
});
