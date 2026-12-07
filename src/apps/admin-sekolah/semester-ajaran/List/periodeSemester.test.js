// W9-1 butir 6: kolom periode di daftar semester.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, teksPohon } from '../../../../utils/ujiKomponen.js';
import { periodeBaris } from './barisSemester.js';

describe('periodeBaris', () => {
  const bertanggal = { tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' };
  const kosong = { tanggal_mulai: null, tanggal_selesai: null };
  it('rentang, Belum diisi, dan tanda hanya untuk semester aktif tanpa tanggal', () => {
    assert.deepEqual(periodeBaris({ ...bertanggal, is_aktif: true }), { teks: '13 Juli – 19 Desember 2026', perluDiisi: false });
    assert.deepEqual(periodeBaris({ ...kosong, is_aktif: false }), { teks: 'Belum diisi', perluDiisi: false });
    assert.deepEqual(periodeBaris({ ...kosong, is_aktif: true }), { teks: 'Belum diisi', perluDiisi: true });
  });
  it('server lama tanpa bidang tanggal: strip tanpa tanda', () => {
    assert.deepEqual(periodeBaris({ is_aktif: true }), { teks: '-', perluDiisi: false });
  });
});

describe('SemesterAjaranTable', () => {
  let tabel;
  before(async () => {
    ({ tabel } = await muatModulUji({ tabel: 'src/apps/admin-sekolah/semester-ajaran/List/SemesterAjaranTable.jsx' }));
  });
  const render = (props) => tabel.default({
    semester: [], page: 0, rowsPerPage: 5, handleChangePage: () => {}, handleChangeRowsPerPage: () => {},
    handleEdit: () => {}, handleSalin: () => {}, isLoading: false, isError: false, ...props,
  });
  const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);

  it('semua colSpan sama dengan jumlah kolom kepala', () => {
    for (const props of [{ isLoading: true }, { isError: true, errorMessage: 'x' }, {}]) {
      const pohon = render(props);
      const kolom = semua(semua(pohon, 'TableHead')[0], 'TableCell').length;
      const rentang = cariSemua(pohon, (el) => el.props?.colSpan !== undefined).map((el) => el.props.colSpan);
      assert.equal(rentang.length, 2);
      assert.deepEqual(rentang, [kolom, kolom]);
      assert.equal(kolom, 7);
    }
  });

  it('baris menampilkan periode; tanda "Isi tanggal" pada semester aktif membuka ubah semester', () => {
    const dibuka = [];
    const pohon = render({
      handleEdit: (id) => dibuka.push(id),
      semester: [
        { id: 'a', semester: 'ganjil', is_aktif: true, tanggal_mulai: null, tanggal_selesai: null },
        { id: 'b', semester: 'genap', is_aktif: false, tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-06-19' },
      ],
    });
    const teks = teksPohon(pohon);
    assert.match(teks, /Periode/);
    assert.match(teks, /Belum diisi/);
    assert.match(teks, /4 Januari – 19 Juni 2027/);
    const tanda = semua(pohon, 'Chip').filter((el) => el.props.label === 'Isi tanggal');
    assert.equal(tanda.length, 1);
    tanda[0].props.onClick();
    assert.deepEqual(dibuka, ['a']);
  });
});
