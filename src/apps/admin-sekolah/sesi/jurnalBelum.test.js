// Tanda "Jurnal belum": hanya pada sesi "Sudah diisi" yang jawaban servernya menyatakan jurnal belum terisi.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { DAFTAR_STATUS, jurnalBelum, petakanRincian, petakanSesi } from './aturan.js';

let m;
before(async () => {
  m = await muatModulUji({
    baris: 'src/apps/admin-sekolah/sesi/daftar/BarisSesi.jsx',
    kepala: 'src/apps/admin-sekolah/sesi/rincian/KepalaGuru.jsx',
  }, {
    tiruan: { 'utils/axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' },
  });
});

const mentah = (ubah = {}) => ({ sesi_id: 's1', status: 'sudah_diisi', kelas: { nama: 'X RPL 1' }, mapel: { nama: 'Matematika' }, ...ubah });
const sesi = (ubah = {}) => petakanSesi(mentah(ubah));
const meta = { tanggal: '2027-01-25', hariIni: '2027-01-25', zona: 'Asia/Jakarta', keadaan: 'ada', jeda: [] };
const tanda = (pohon) => cariSemua(pohon, (el) => el.props.teks === 'Jurnal belum');

describe('aturan tanda jurnal', () => {
  it('jurnal_terisi dipetakan apa adanya; null, tidak ada, atau bukan boolean menjadi null', () => {
    assert.equal(sesi({ jurnal_terisi: false }).jurnalTerisi, false);
    assert.equal(sesi({ jurnal_terisi: true }).jurnalTerisi, true);
    for (const nilai of [null, undefined, 0, 'false']) assert.equal(sesi({ jurnal_terisi: nilai }).jurnalTerisi, null, String(nilai));
    assert.equal(petakanRincian({ data: mentah({ jurnal_terisi: false, jurnal: null }) }).rincian.jurnalTerisi, false);
  });

  it('hanya "sudah_diisi" dengan jurnal_terisi false', () => {
    assert.equal(jurnalBelum(sesi({ jurnal_terisi: false })), true);
    for (const nilai of [true, null, undefined]) assert.equal(jurnalBelum(sesi({ jurnal_terisi: nilai })), false, String(nilai));
    for (const status of DAFTAR_STATUS.filter((s) => s !== 'sudah_diisi')) {
      assert.equal(jurnalBelum(sesi({ status, jurnal_terisi: false })), false, status);
    }
  });
});

describe('tanda jurnal di baris (tabel dan kartu ponsel) dan di kepala panel', () => {
  const baris = (s) => renderDangkal(m.baris.default, { sesi: s, meta, onBuka: () => {} }).render();
  const kepala = (s) => renderDangkal(m.kepala.default, { sesi: s }).render();

  it('tampil di sel status dan di panel, sesudah lencana status yang tidak berubah', () => {
    const s = sesi({ jurnal_terisi: false });
    for (const pohon of [baris(s), kepala(s)]) {
      assert.equal(tanda(pohon).length, 1);
      // Rupa netral: tidak memakai warna "belum diisi".
      assert.equal(tanda(pohon)[0].props.status, 'belum_mulai');
      const lencana = cariSemua(pohon, (_el, n) => n === 'PenandaStatus');
      assert.deepEqual(lencana.map((el) => el.props.status), ['sudah_diisi', 'belum_mulai']);
    }
  });

  it('tidak tampil bila terisi, tidak diketahui, atau statusnya bukan "sudah diisi"', () => {
    for (const ubah of [{ jurnal_terisi: true }, { jurnal_terisi: null }, {}, { status: 'belum_diisi', jurnal_terisi: false }]) {
      assert.equal(tanda(baris(sesi(ubah))).length, 0, JSON.stringify(ubah));
      assert.equal(tanda(kepala(sesi(ubah))).length, 0, JSON.stringify(ubah));
    }
  });
});
