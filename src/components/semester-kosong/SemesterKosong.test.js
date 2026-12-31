// Keadaan kosong semester: teks sesuai peran, tautan menu semester hanya untuk admin, tanpa Alert merah.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({ kosong: 'src/components/semester-kosong/SemesterKosong.jsx' });
});

const teksPohon = (pohon) => {
  const hasil = [];
  const telusuri = (nilai) => {
    if (typeof nilai === 'string') { hasil.push(nilai); return; }
    if (Array.isArray(nilai)) { nilai.forEach(telusuri); return; }
    if (nilai && typeof nilai === 'object' && nilai.props) telusuri(nilai.props.children);
  };
  telusuri(pohon);
  return hasil.join(' ');
};

const render = (props) => {
  let pohon;
  renderDangkal(() => { pohon = m.kosong.default(props); return pohon; });
  return pohon;
};

describe('SemesterKosong', () => {
  it('admin: pesan dan tautan ke menu Semester dan Tahun Ajaran', () => {
    const pohon = render({ peran: 'admin' });
    const teks = teksPohon(pohon);
    assert.match(teks, /Semester aktif belum diatur\./);
    assert.match(teks, /Aktifkan semester di menu Semester dan Tahun Ajaran\./);
    const tautan = cariSemua(pohon, (el) => el.props?.to !== undefined);
    assert.equal(tautan.length, 1);
    assert.equal(tautan[0].props.to, '/dashboard/admin-sekolah/semester-ajaran');
    assert.equal(cariSemua(pohon, (_el, nama) => nama === 'Alert').length, 0);
  });

  it('ringkas (widget dasbor): hanya judul, tanpa keterangan dan tautan yang berulang', () => {
    const pohon = render({ peran: 'admin', ringkas: true });
    assert.equal(teksPohon(pohon).trim(), 'Semester aktif belum diatur.');
    assert.equal(cariSemua(pohon, (el) => el.props?.to !== undefined).length, 0);
  });

  for (const peran of ['guru', 'kepala-jurusan']) {
    it(`${peran}: menunggu admin sekolah, tanpa tautan`, () => {
      const pohon = render({ peran });
      const teks = teksPohon(pohon);
      assert.match(teks, /Semester aktif belum diatur\./);
      assert.match(teks, /Data muncul setelah admin sekolah mengaktifkan semester\./);
      assert.doesNotMatch(teks, /\bAnda\b/);
      assert.equal(cariSemua(pohon, (el) => el.props?.to !== undefined).length, 0);
    });
  }
});
