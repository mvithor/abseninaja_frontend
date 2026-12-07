// Isi dialog konfirmasi lama semester: tampilan normal dan tampilan rentang janggal.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let Dialog;
before(async () => {
  const m = await muatModulUji({ dialog: 'src/apps/admin-sekolah/semester-ajaran/DialogKonfirmasiTanggal.jsx' });
  Dialog = m.dialog.default;
});

const aksi = () => {};
const buka = (ringkasan) => renderDangkal(Dialog, { ringkasan, onBatal: aksi, onKonfirmasi: aksi }).render();
const tombolSimpan = (pohon) => cariSemua(pohon, (_el, n) => n === 'Button')[1].props;

describe('DialogKonfirmasiTanggal', () => {
  it('rentang wajar: tanpa peringatan, tombol biasa', () => {
    const pohon = buka({ pesan: 'Lama semester 23 minggu.', janggal: false });
    assert.equal(cariNama(pohon, 'Dialog').props.open, true);
    assert.equal(teksPohon(cariNama(pohon, 'DialogTitle')), 'Konfirmasi tanggal semester');
    assert.equal(cariNama(pohon, 'Alert'), null);
    assert.match(teksPohon(pohon), /Lama semester 23 minggu\./);
    assert.equal(teksPohon(tombolSimpan(pohon).children), 'Ya, Simpan');
    assert.equal(tombolSimpan(pohon).color, 'primary');
  });

  it('rentang janggal: peringatan keras dan tombol berwarna galat', () => {
    const pohon = buka({ pesan: 'Lama semester 2 minggu.', janggal: true, peringatan: 'Terlalu pendek.' });
    assert.equal(teksPohon(cariNama(pohon, 'DialogTitle')), 'Periksa lagi tanggal semester');
    const peringatan = cariNama(pohon, 'Alert');
    assert.equal(peringatan.props.severity, 'error');
    assert.equal(peringatan.props.variant, 'filled');
    assert.equal(teksPohon(peringatan), 'Terlalu pendek.');
    assert.equal(teksPohon(tombolSimpan(pohon).children), 'Tetap Simpan');
    assert.equal(tombolSimpan(pohon).color, 'error');
  });
});
