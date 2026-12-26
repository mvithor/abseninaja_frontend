// Alumni menulis NISN. Rincian hanya punya satu baris NISN; keterangan templat impor tidak memberi dua kolom nama
// yang sama, dan nama serta urutan kolomnya tidak berubah karena server membacanya menurut posisi.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      rincian: 'src/apps/admin-sekolah/alumni/List/AlumniDetailContent.jsx',
      impor: 'src/apps/admin-sekolah/alumni/Import/AlumniImportForm.jsx',
    },
    { tiruan: { 'utils/axiosInstance$': 'export default { get() {}, put() {}, post() {}, delete() {} };' } },
  );
});

describe('rincian alumni', () => {
  // Server lama mengirim `nisn: null`; server baru mengisinya sama dengan `nis`.
  for (const nisn of [null, '0012345678']) {
    it(`satu baris NISN berisi nomor tersimpan (nisn dari server: ${nisn})`, () => {
      globalThis.__uji = {};
      const halaman = renderDangkal(m.rincian.default, { detail: { nis: '0012345678', nisn }, onBack() {} });
      let pohon = halaman.render();
      for (const tab of [0, 1]) {
        if (tab) {
          cariSemua(pohon, (_el, n) => n === 'Tabs')[0].props.onChange(null, tab);
          pohon = halaman.render();
        }
        const baris = cariSemua(pohon, (_el, n) => n === 'MetaRow');
        assert.equal(baris.filter((b) => b.props.label === 'NIS').length, 0);
        const nomor = baris.filter((b) => b.props.label === 'NISN');
        assert.equal(nomor.length, 2, 'ringkasan cepat ditambah satu pada tab yang terbuka');
        assert.deepEqual([...new Set(nomor.map((b) => b.props.value))], ['0012345678']);
      }
      assert.equal(cariSemua(pohon, (el, n) => n === 'Chip' && el.props.label === 'NISN: 0012345678').length, 1);
    });
  }
});

describe('templat impor alumni', () => {
  it('nama dan urutan kolom tetap, keterangan nis dan nisn tidak bernama sama', () => {
    globalThis.__uji = { queryClient: {} };
    const pohon = renderDangkal(m.impor.default, { setSuccess() {}, setError() {} }).render();
    const [siswa, wali] = cariSemua(pohon, (_el, n) => n === 'ColTable').map((t) => t.props.cols);
    assert.deepEqual(siswa.map((c) => c.key),
      ['nama', 'nis', 'nisn', 'jenis_kelamin', 'tempat_lahir', 'tanggal_lahir', 'alamat', 'kelas_terakhir', 'tahun_lulus']);
    assert.equal(wali[0].key, 'nisn_siswa');
    const ket = (kunci, daftar = siswa) => daftar.find((c) => c.key === kunci).desc;
    // Server membaca `nisn || nis`: kolom `nisn` yang utama, `nis` hanya cadangan templat lama.
    assert.match(ket('nisn'), /^NISN murid, 10 digit angka\. Isi di kolom ini$/);
    assert.match(ket('nis'), /templat lama.*hanya dipakai bila kolom nisn kosong/i);
    assert.doesNotMatch(ket('nis'), /^NISN murid/);
    // Wali dicocokkan dengan nomor di kolom nisn maupun nis pada berkas yang sama.
    assert.match(ket('nisn_siswa', wali), /^NISN murid.*kolom nisn di Sheet Siswa.*kolom nis\b/);
    assert.deepEqual(cariSemua(pohon, (el) => el.type === 'code' && /_siswa$/.test(el.props.children))
      .map((el) => el.props.children), ['nisn_siswa']);
  });
});
