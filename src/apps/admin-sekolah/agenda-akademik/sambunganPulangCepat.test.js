// Sambungan isian dan tabel Agenda Akademik untuk Pulang Cepat.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { isianAgenda } from '../../agenda-akademik/aturanAgenda.js';

let m;
before(async () => {
  m = await muatModulUji({
    isian: 'src/apps/admin-sekolah/agenda-akademik/Form/IsianAgenda.jsx',
    jam: 'src/components/forms/pemilih/IsianJamString.jsx',
    dialog: 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogAgenda.jsx',
    tabel: 'src/apps/admin-sekolah/agenda-akademik/List/AgendaTable.jsx',
  });
});

const agenda = (ubah = {}) => ({
  id: 'a1', jenis: 'KEGIATAN', sifat_hari: 'PULANG_CEPAT', jam_pulang: '11.00', judul: 'Rapat dinas',
  tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-01-04', diperbarui_pada: '2026-12-01T00:00:00.000Z', ...ubah,
});
const bernama = (pohon, nama) => cariSemua(pohon, (el) => el.props?.name === nama);
const pasang = (komponen, props) => {
  globalThis.__uji = {};
  return renderDangkal(komponen, props);
};

describe('isian agenda', () => {
  const isian = (ubah, onUbahBidang = () => () => {}) => pasang(m.isian.default, {
    isian: isianAgenda(agenda(ubah)), onUbahIsian() {}, onUbahBidang,
  }).render();

  it('Jam Pulang hanya tampil dan wajib untuk Pulang Cepat', () => {
    const [jam] = bernama(isian(), 'jam_pulang');
    assert.equal(jam.props.nilai, '11.00');
    assert.equal(jam.props.required, true);
    for (const sifat of ['MASUK_KBM', 'MASUK_NON_KBM', 'LIBUR']) {
      assert.equal(bernama(isian({ sifat_hari: sifat }), 'jam_pulang').length, 0, sifat);
    }
  });

  it('Pulang cepat dapat dipilih untuk kegiatan, tidak untuk libur sekolah', () => {
    const pilihan = (pohon) => cariSemua(bernama(pohon, 'sifat_hari')[0], (_el, n) => n === 'MenuItem')
      .map((el) => el.props.value);
    assert.ok(pilihan(isian()).includes('PULANG_CEPAT'));
    assert.deepEqual(pilihan(isian({ jenis: 'LIBUR_SEKOLAH', sifat_hari: 'LIBUR' })), ['LIBUR']);
  });

  it('pemilih jam meneruskan HH.mm ke induk', () => {
    const diterima = [];
    const r = pasang(m.jam.default, { nilai: '11.00', onChange: (v) => diterima.push(v) });
    const pemilih = r.render();
    assert.deepEqual([pemilih.props.value.getHours(), pemilih.props.value.getMinutes()], [11, 0]);
    pemilih.props.onChange(new Date(2026, 0, 1, 9, 45));
    pemilih.props.onChange(null);
    assert.deepEqual(diterima, ['09.45', '']);
  });
});

describe('dialog agenda', () => {
  const kirim = (awal) => {
    const terkirim = [];
    const r = pasang(m.dialog.default, { agenda: awal, onSimpan: (p) => terkirim.push(p), onTutup() {} });
    r.render().props.slotProps.paper.onSubmit({ preventDefault() {} });
    return terkirim;
  };

  it('ubah agenda Pulang Cepat mengirim jam_pulang', () => {
    const [{ aksi, badan }] = kirim(agenda());
    assert.equal(aksi, 'ubah');
    assert.equal(badan.sifat_hari, 'PULANG_CEPAT');
    assert.equal(badan.jam_pulang, '11.00');
  });

  it('tanpa jam tidak terkirim; agenda lain tidak membawa bidang jam_pulang', () => {
    assert.deepEqual(kirim(agenda({ jam_pulang: null })), []);
    const [{ badan }] = kirim(agenda({ sifat_hari: 'MASUK_KBM', jam_pulang: null }));
    assert.ok(!('jam_pulang' in badan));
  });
});

describe('tabel agenda', () => {
  it('kolom "Pada Hari Itu" memuat jam pulang', () => {
    const pohon = pasang(m.tabel.default, {
      agenda: [agenda()], page: 0, rowsPerPage: 10, isLoading: false, pesanKosong: '', onCobaLagi() {},
      handleChangePage() {}, handleChangeRowsPerPage() {}, handleEdit() {}, handleDelete() {},
    }).render();
    assert.match(teksPohon(pohon), /Pulang cepat, pulang 11\.00/);
  });
});
