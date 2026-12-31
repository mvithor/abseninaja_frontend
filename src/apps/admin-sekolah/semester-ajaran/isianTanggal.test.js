// Pesan di bawah isian tanggal digulirkan ke layar saat muncul (di ponsel posisinya bisa di bawah tepi layar).
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ isian: 'src/apps/admin-sekolah/semester-ajaran/IsianTanggalSemester.jsx' });
});

describe('IsianTanggalSemester', () => {
  it('pesan menetap, dan pesan baru digulirkan seperlunya', () => {
    const dipanggil = [];
    const props = { nilai: {}, onChange: () => {}, galat: 'satu' };
    const r = renderDangkal(m.isian.default, props);
    const alert = cariNama(r.render(), 'Alert');
    assert.equal(alert.props.severity, 'error');
    alert.props.ref.current = { scrollIntoView: (opsi) => dipanggil.push(opsi) };
    r.render({ ...props, galat: 'dua' });
    assert.deepEqual(dipanggil, [{ block: 'nearest' }]);
    r.render({ ...props, galat: 'dua' });
    assert.equal(dipanggil.length, 1);
  });
});
