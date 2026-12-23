// Pengisi angka (jarak, waktu tempuh, tanggungan): angka yang diketik harus sampai apa adanya, dalam rentang aturan server.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { validasiBagian } from '../../components/wali-data/waliConfig.js';

let m;
before(async () => { m = await muatModulUji({ angka: 'src/apps/wali/masukan/PenghitungAngka.jsx' }); });

const buat = (awal, props) => {
  const hasil = { nilai: awal };
  const r = renderDangkal(m.angka.default, {});
  const pohon = () => r.render({ ...props, nilai: hasil.nilai, onChange: (v) => { hasil.nilai = v; }, satuan: 'km', aksen: '#000', label: 'jarak' });
  const isian = () => cariSemua(pohon(), (el) => el.props.component === 'input')[0];
  hasil.pohon = pohon;
  hasil.pesan = () => teksPohon(cariSemua(pohon(), (el) => el.props.role === 'alert')[0] ?? '');
  hasil.tampil = () => isian().props.value;
  hasil.ketik = (...teks) => teks.forEach((t) => { isian().props.onChange({ target: { value: t } }); });
  hasil.keluar = () => isian().props.onBlur();
  return hasil;
};
const JARAK = { min: 0.5, max: 50, batasBawah: 0.1, batasAtas: 200, langkah: 0.5 };
const WAKTU = { min: 5, max: 180, batasBawah: 1, batasAtas: 300, langkah: 5 };

describe('PenghitungAngka', () => {
  it('desimal dengan koma dapat diketik huruf demi huruf', () => {
    const a = buat(3, JARAK);
    a.ketik('3,');
    assert.equal(a.tampil(), '3,');
    a.ketik('3,7');
    a.keluar();
    assert.equal(a.nilai, 3.7, 'tidak dipaksa ke kelipatan 0,5');
    assert.equal(a.tampil(), '3,7');
    a.ketik('0', '0,', '0,4');
    assert.equal(a.nilai, 0.4);
  });

  it('nilai di luar rentang slider tetapi sah menurut server tidak diubah', () => {
    const a = buat(120, JARAK);
    a.keluar();
    assert.equal(a.nilai, 120);
    const b = buat(3, WAKTU);
    b.ketik('17');
    b.keluar();
    assert.equal(b.nilai, 17);
    b.ketik('240');
    assert.equal(b.nilai, 240);
  });

  it('di atas batas server dijepit ke batas, di bawahnya dinaikkan saat keluar', () => {
    const a = buat(3, JARAK);
    a.ketik('999');
    assert.equal(a.nilai, 200);
    a.ketik('0');
    a.keluar();
    assert.equal(a.nilai, 0.1);
    const b = buat(30, WAKTU);
    b.ketik('301');
    assert.equal(b.nilai, 300);
  });

  // Sebelumnya "1,5" menjadi 15 tanpa pemberitahuan (pemisah dibuang). Sekarang nilai disimpan apa adanya supaya validasi
  // menolaknya, dan kolom mengatakan sebabnya.
  it('kolom bilangan bulat: desimal tidak diubah diam-diam, ditandai, dan tidak bisa lolos', () => {
    const a = buat(4, { min: 1, max: 15 });
    a.ketik('1', '1,', '1,5');
    assert.equal(a.nilai, 1.5);
    assert.equal(a.tampil(), '1,5');
    assert.equal(a.pesan(), 'Isi dengan bilangan bulat');
    a.keluar();
    assert.deepEqual([a.nilai, a.tampil()], [1.5, '1,5'], 'keluar dari kolom tidak membulatkan');
    assert.ok(validasiBagian('ekonomi', { tanggungan: a.nilai }).tanggungan);
    a.ketik('15');
    assert.deepEqual([a.nilai, a.pesan()], [15, '']);
  });

  // Sebelumnya kolom menandai "1,0" tetapi nilai yang tersimpan adalah angka 1, sehingga formulir lolos.
  it('kolom bilangan bulat: "1,0", "1,", dan "1.000" ditandai dan ditolak juga oleh validasi formulir', () => {
    for (const [teks, tampil] of [['1,0', '1,0'], ['1,', '1,'], ['1.000', '1,000']]) {
      const a = buat(4, { min: 1, max: 15 });
      a.ketik(teks);
      a.keluar();
      assert.deepEqual([a.tampil(), a.pesan()], [teks, 'Isi dengan bilangan bulat'], teks);
      assert.ok(validasiBagian('ekonomi', { tanggungan: a.nilai }).tanggungan, teks);
      // Dipulihkan dari draf (ketikan sudah tidak ada): teksnya tetap terlihat dan tetap ditandai.
      const pulih = buat(a.nilai, { min: 1, max: 15 });
      assert.deepEqual([pulih.tampil(), pulih.pesan()], [tampil, 'Isi dengan bilangan bulat'], teks);
    }
  });

  it('tombol tambah berangkat dari angka yang terbaca pada teks berkoma', () => {
    const a = buat('3,0', { min: 1, max: 15 });
    cariSemua(a.pohon(), (el) => el.props['aria-label'] === 'Tambah jarak' && el.props.onClick)[0].props.onClick();
    assert.equal(a.nilai, 4);
  });

  it('nilai bukan bulat yang dipulihkan dari draf tetap ditandai', () => {
    const a = buat(1.5, { min: 1, max: 15 });
    assert.deepEqual([a.tampil(), a.pesan()], ['1,5', 'Isi dengan bilangan bulat']);
  });
});
