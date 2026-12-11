// Tabel kartu pelajar tidak boleh menjadi layar putih saat relasi Kelas atau User bernilai null.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({
    tabel: 'src/apps/admin-sekolah/qr-code/QrCodeGenerate.jsx',
    kartu: 'src/apps/admin-sekolah/qr-code/kartuPelajar.js',
  }, { tiruan: { 'TablePaginationActions$': 'export default function TablePaginationActions() { return null; }' } });
});

test('teksBarisKartu aman untuk relasi null', () => {
  assert.deepEqual(m.kartu.teksBarisKartu({ User: null, Kelas: null, nis: null }), { nama: '-', kelas: '-', nisn: '-' });
  assert.deepEqual(
    m.kartu.teksBarisKartu({ User: { name: 'Budi' }, Kelas: { nama_kelas: 'X' }, nis: '0012345678' }),
    { nama: 'Budi', kelas: 'X', nisn: '0012345678' },
  );
});

test('tabel merender baris dengan Kelas null', () => {
  const pohon = renderDangkal(m.tabel.default, {
    siswa: [{ id: 'a', User: { name: 'Budi' }, Kelas: null }], page: 0, rowsPerPage: 5,
    handleChangePage: () => {}, handleChangeRowsPerPage: () => {}, handlePreview: () => {}, isLoading: false, isError: false,
  }).render();
  const sel = cariSemua(pohon, (_el, n) => n === 'Typography').map((el) => el.props.children);
  assert.ok(sel.includes('Budi'));
  assert.ok(sel.includes('-'));
});
