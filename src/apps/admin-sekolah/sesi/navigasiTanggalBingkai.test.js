import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => { m = await muatModulUji({ n: 'src/apps/admin-sekolah/sesi/NavigasiTanggal.jsx' }); });

const render = (props) => renderDangkal(m.n.default, { tanggal: '2026-12-14', hariIni: '2026-12-15', onUbah: () => {}, ...props }).render();

describe('NavigasiTanggal: satu kotak', () => {
  it('dengan satuKotak, bingkai hanya memuat panah-tanggal-panah; "Hari ini" di luar bingkai', () => {
    const pohon = render({ satuKotak: true });
    const kotak = cariSemua(pohon, (e) => e.props?.className === 'kh-kotak');
    assert.equal(kotak.length, 1);
    assert.doesNotMatch(teksPohon(kotak[0]), /Hari ini/);
    assert.match(teksPohon(pohon), /Hari ini/);
  });
  it('tanpa satuKotak (halaman Sesi) tampilan tidak berubah', () => {
    assert.equal(cariSemua(render({}), (e) => e.props?.className === 'kh-kotak').length, 0);
  });
});
