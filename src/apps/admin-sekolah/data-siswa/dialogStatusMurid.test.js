// R-L2 dan R-L4: dialog status tidak dapat ditutup selagi memuat ulang, dan teks eskalasi sesuai keadaan murid.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const UUID = '11111111-2222-4333-8444-555555555555';
let m;

before(async () => {
  m = await muatModulUji({
    dialog: 'src/apps/admin-sekolah/data-siswa/List/DialogStatusMurid.jsx',
    status: 'src/apps/admin-sekolah/data-siswa/statusMurid.js',
  });
});

const pasang = (props) => {
  let tutup = 0;
  const r = renderDangkal(m.dialog.default, {
    open: true, tindakan: 'keluarkan', nama: 'Budi', onBatal: () => { tutup += 1; }, onKonfirmasi: () => {}, ...props,
  });
  const dialog = () => cariSemua(r.render(), (_el, n) => n === 'Dialog')[0];
  const alasan = () => cariSemua(r.render(), (el) => el.props.displayEmpty === true && typeof el.props.onChange === 'function')[0];
  const batal = () => cariSemua(r.render(), (el, n) => n === 'Button' && el.props.type === 'button')[0];
  return { r, dialog, alasan, batal, jumlahTutup: () => tutup };
};

test('klik latar selagi memuat ulang tidak menutup dan tidak mengosongkan isian', () => {
  const d = pasang({ entriKunci: { pesan: 'x', sedangMuatUlang: true } });
  d.alasan().props.onChange({ target: { value: 'DIKELUARKAN' } });
  d.dialog().props.onClose();
  assert.equal(d.jumlahTutup(), 0);
  assert.equal(d.alasan().props.value, 'DIKELUARKAN');
  assert.equal(d.batal().props.disabled, true);
  assert.equal(d.dialog().props.disableEscapeKeyDown, true);
});

test('menutup yang diizinkan tidak mengosongkan isian sebelum dialog benar-benar keluar', () => {
  const d = pasang({});
  d.alasan().props.onChange({ target: { value: 'DIKELUARKAN' } });
  d.dialog().props.onClose();
  assert.equal(d.jumlahTutup(), 1);
  assert.equal(d.alasan().props.value, 'DIKELUARKAN');
  d.dialog().props.slotProps.transition.onExited();
  assert.equal(d.alasan().props.value, '');
});

test('keluarkan murid nonaktif memakai teks eskalasi, bukan teks murid aktif', () => {
  const { infoDialogStatusMurid, INFO_KELUARKAN_DARI_NONAKTIF, INFO_TINDAKAN_MURID, bukaDialogStatusMurid } = m.status;
  const sasaran = bukaDialogStatusMurid({ id: UUID, nama: 'Budi', status: 'nonaktif' }, 'keluarkan');
  assert.equal(sasaran.statusAsal, 'nonaktif');
  const eskalasi = infoDialogStatusMurid('keluarkan', sasaran.statusAsal);
  assert.equal(eskalasi.akibat, INFO_KELUARKAN_DARI_NONAKTIF.akibat);
  assert.equal(eskalasi.labelTombol, 'Keluarkan');
  assert.doesNotMatch([eskalasi.ringkasan, ...eskalasi.akibat].join(' '), /akan dipindahkan|dilepas dari kelas aktif/);
  assert.equal(infoDialogStatusMurid('keluarkan', null), INFO_TINDAKAN_MURID.keluarkan);
  assert.equal(infoDialogStatusMurid('nonaktifkan', 'nonaktif'), INFO_TINDAKAN_MURID.nonaktifkan);

  const d = pasang({ statusAsal: 'nonaktif' });
  const teks = cariSemua(d.r.render(), (el) => typeof el.props.children === 'string').map((el) => el.props.children);
  assert.ok(teks.includes(INFO_KELUARKAN_DARI_NONAKTIF.ringkasan));
  assert.ok(!teks.includes(INFO_TINDAKAN_MURID.keluarkan.ringkasan));
});
