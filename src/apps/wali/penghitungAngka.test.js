// Pengisi angka (jarak, waktu tempuh, tanggungan): angka yang diketik harus sampai apa adanya, dalam rentang aturan server.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => { m = await muatModulUji({ angka: 'src/apps/wali/masukan/PenghitungAngka.jsx' }); });

const buat = (awal, props) => {
  const hasil = { nilai: awal };
  const r = renderDangkal(m.angka.default, {});
  const isian = () => {
    const pohon = r.render({ ...props, nilai: hasil.nilai, onChange: (v) => { hasil.nilai = v; }, satuan: 'km', aksen: '#000', label: 'jarak' });
    return cariSemua(pohon, (el) => el.props.component === 'input')[0];
  };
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

  it('kolom bilangan bulat tidak menerima desimal', () => {
    const a = buat(4, { min: 1, max: 15 });
    a.ketik('1,5');
    assert.equal(a.nilai, 15);
  });
});
