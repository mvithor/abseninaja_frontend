// Lampiran jawaban lama (tanpa `berkas`, hanya `file_url`) tetap dapat dibuka dari layar Penilaian.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    { jawaban: 'src/apps/guru-sekolah/penilaian/JawabanMurid.jsx' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

const baris = (lampiran) => {
  const murid = { nama: 'Murid A', lampiran: [{ id: 'l-1', ...lampiran }] };
  const el = cariNama(renderDangkal(m.jawaban.default, { murid, onTutup: () => {} }).render(), 'BarisLampiran');
  return renderDangkal(el.type, el.props).render();
};

describe('lampiran jawaban warisan', () => {
  it('file_url http atau https menjadi tautan dengan nama berkasnya', () => {
    const pohon = baris({ berkas: null, file_url: 'https://contoh.test/a.pdf', file_name: 'jawaban lama.pdf' });
    const [taut] = cariSemua(pohon, (e) => e.type === 'a');
    assert.deepEqual(
      [taut?.props.href, taut?.props.target, taut?.props.rel],
      ['https://contoh.test/a.pdf', '_blank', 'noopener noreferrer'],
    );
    assert.equal(teksPohon(cariSemua(pohon, (e) => e.type === 'b')), 'jawaban lama.pdf');
  });

  it('skema lain tidak dibuka', () => {
    const pohon = baris({ berkas: null, file_url: 'javascript:alert(1)', file_name: 'x.pdf' });
    assert.equal(cariSemua(pohon, (e) => e.type === 'a').length, 0);
    assert.match(teksPohon(cariSemua(pohon, (e) => e.type === 'small')), /belum dapat dibuka/);
  });
});
