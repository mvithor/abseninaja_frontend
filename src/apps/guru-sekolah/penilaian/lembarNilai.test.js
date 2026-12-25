// Lembar nilai: ringkasan ikut isian, "Di bawah KKTP" per penilaian tanpa pembulatan, saringan memakai nilai tersimpan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    { daftar: 'src/apps/guru-sekolah/penilaian-bersama/DaftarNilaiMurid.jsx' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

const murid = (id, nama, angka, lain = {}) => ({
  id, nama, angka, catatan: null, isiAngka: angka === null ? '' : String(angka), isiCatatan: '', berubah: false, salah: false, ...lain,
});

const pasang = (daftar, props = {}) => {
  globalThis.__uji = {};
  const isian = {
    murid: daftar, maks: 100, bidang: { angka: 'nilai', catatan: 'catatan' }, jumlahBerubah: daftar.filter((x) => x.berubah).length,
    kotor: daftar.some((x) => x.berubah), mengirim: false, hasil: null, konflik: null, tanya: false, tahan: {},
    ubahAngka: () => {}, ubahCatatan: () => {},
  };
  const layar = renderDangkal(m.daftar.default, { isian, kkm: 75, ...props });
  return { pohon: () => layar.render() };
};

const kotakRingkas = (pohon) => cariSemua(pohon, (e) => e.type === 'dl')
  .flatMap((dl) => cariSemua(dl, (e) => e.type === 'div'))
  .map((d) => [teksPohon(cariSemua(d, (e) => e.type === 'dt')), teksPohon(cariSemua(d, (e) => e.type === 'dd'))]);
const nama = (pohon) => cariSemua(pohon, (e) => e.props.className === 'pnl-nm').map((e) => teksPohon(e));
const saring = (pohon, label) => cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === label)[0].props.onClick();

describe('lembar nilai', () => {
  const daftar = [
    murid('a', 'Adi', 88),
    murid('b', 'Budi', 74),
    murid('c', 'Cici', 80, { isiAngka: '60', berubah: true }),
    murid('d', 'Dodo', null),
  ];

  it('ringkasan menghitung angka yang sedang tampil; rata-rata satu desimal', () => {
    assert.deepEqual(kotakRingkas(pasang(daftar).pohon()), [
      ['Sudah dinilai', '3 dari 4'], ['Belum dinilai', '1'], ['Rata-rata', '74'], ['Di bawah KKTP', '2'],
    ]);
    const pecahan = pasang([murid('a', 'Adi', 80), murid('b', 'Budi', 81), murid('c', 'Cici', 81)], { kkm: null }).pohon();
    assert.deepEqual(kotakRingkas(pecahan).slice(2), [['Rata-rata', '80,7'], ['Di bawah KKTP', '-']]);
  });

  it('saringan memakai nilai tersimpan, bukan yang sedang diketik', () => {
    const r = pasang(daftar);
    saring(r.pohon(), 'Di bawah KKTP');
    assert.deepEqual(nama(r.pohon()), ['Budi']);
    saring(r.pohon(), 'Belum dinilai');
    assert.deepEqual(nama(r.pohon()), ['Dodo']);
  });

  it('tugas: kolom pengumpulan, jawaban hanya bagi yang punya, dan "Belum dinilai" juga memuat yang tidak mengumpulkan', () => {
    const r = pasang(
      [murid('a', 'Adi', null, { submitted_at: '2026-12-20T00:00:00Z' }), murid('b', 'Budi', null, { submitted_at: null })],
      { pengumpulan: { jumlah: '1 dari 2', waktu: () => '20 Desember, 07.00', ada: (x) => x.id === 'a', isi: (x) => `jawaban ${x.nama}` } },
    );
    assert.deepEqual(kotakRingkas(r.pohon())[1], ['Mengumpulkan', '1 dari 2']);
    assert.match(teksPohon(r.pohon()), /Belum mengumpulkan/);
    const tombol = cariSemua(r.pohon(), (e) => e.type === 'button' && /jawaban/.test(e.props['aria-label'] ?? ''));
    assert.deepEqual(tombol.map((t) => t.props['aria-label']), ['Lihat jawaban Adi']);
    tombol[0].props.onClick();
    assert.match(teksPohon(r.pohon()), /jawaban Adi/);
    saring(r.pohon(), 'Belum dinilai');
    // Tugas di kertas atau luar aplikasi, dan murid yang tidak mengumpulkan, tetap boleh diberi nilai.
    assert.deepEqual(nama(r.pohon()), ['Adi', 'Budi']);
  });

  it('baca saja: kotak mati, tanpa bilah simpan', () => {
    const pohon = pasang(daftar, { bacaSaja: true, alasanBacaSaja: 'Semester ini sudah dikunci.' }).pohon();
    assert.equal(cariSemua(pohon, (e) => e.props.kktp !== undefined).every((e) => e.props.disabled), true);
    assert.ok(!cariNama(pohon, 'BilahSimpan'));
  });
});
