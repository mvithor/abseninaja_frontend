// W9-1 butir 6: kolom periode di daftar semester.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, teksPohon } from '../../../../utils/ujiKomponen.js';
import { susunAjaran } from '../../kalender-waktu/aturan.js';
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
  const tahun = { id: 't', tahun_ajaran: '2026/2027', is_aktif: true, is_locked: false };
  const semester = [
    { id: 'a', semester: 'ganjil', is_aktif: true, tahun_ajaran_id: 't', tanggal_mulai: null, tanggal_selesai: null },
    { id: 'b', semester: 'genap', is_aktif: false, tahun_ajaran_id: 't', tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-06-19' },
  ];
  const render = (props) => tabel.default({
    kelompok: susunAjaran([tahun, { id: 'u', tahun_ajaran: '2027/2028' }], semester), hariIni: '2026-12-24',
    handleEdit: () => {}, handleSalin: () => {}, adaSemesterLain: true, ...props,
  });
  const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);

  it('semua colSpan sama dengan jumlah kolom kepala', () => {
    const pohon = render();
    const kolom = semua(semua(pohon, 'thead')[0], 'th').length;
    const rentang = cariSemua(pohon, (el) => el.props?.colSpan !== undefined).map((el) => el.props.colSpan);
    assert.equal(kolom, 5);
    // Dua judul tahun ajaran dan satu baris "Belum ada semester".
    assert.deepEqual(rentang, [kolom, kolom, kolom]);
  });

  it('baris menampilkan periode; tombol "Isi tanggal" pada semester aktif membuka ubah semester', () => {
    const dibuka = [];
    const pohon = render({ handleEdit: (id) => dibuka.push(id) });
    const teks = teksPohon(pohon);
    assert.match(teks, /Periode/);
    assert.match(teks, /Tanggal belum diisi/);
    assert.match(teks, /4 Januari sampai 19 Juni 2027/);
    // Satu di sel periode (layar lebar) dan satu di ringkasan kartu (layar sempit), keduanya milik semester aktif.
    const tanda = semua(pohon, 'button').filter((el) => teksPohon(el) === 'Isi tanggal');
    assert.equal(tanda.length, 2);
    tanda.forEach((el) => el.props.onClick());
    assert.deepEqual(dibuka, ['a', 'a']);
  });

  it('status dari semester, bukan dari tahun ajarannya', () => {
    const status = cariSemua(render(), (el, n) => n === 'td' && el.props.className === 'c-ak').map((el) => teksPohon(el));
    assert.deepEqual(status, ['Aktif', 'Belum mulai']);
  });

  it('terkunci: tanpa tombol salin; tanpa ubah ditulis "Tidak tersedia"', () => {
    const kelompok = susunAjaran([{ ...tahun, is_locked: true }], semester.map((s) => ({ ...s, TahunAjaran: { is_locked: true } })));
    const admin = render({ kelompok });
    assert.deepEqual(semua(admin, 'button').filter((el) => /Salin/.test(teksPohon(el))), []);
    assert.equal(semua(admin, 'TombolIkon').length, 2);
    const baca = render({ kelompok, handleEdit: undefined, hanyaPratinjau: true });
    assert.equal(semua(baca, 'button').length, 0);
    assert.match(teksPohon(baca), /Tidak tersedia/);
  });
});
