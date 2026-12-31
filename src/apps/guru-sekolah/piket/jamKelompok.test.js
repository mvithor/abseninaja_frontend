// Bidang `jam` penggantian (backend 66e99152): satu penunjukan bisa mencakup dua kelas; `jadwal_id`, `kelas`, dan
// `mata_pelajaran` bisa null. Data karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    aturan: 'src/apps/guru-sekolah/piket/aturanPiket.js',
    dialog: 'src/apps/guru-sekolah/piket/DialogPiket.jsx',
    admin: 'src/apps/admin-sekolah/guru-piket/aturan.js',
  }, { tiruan: { 'utils/axiosInstance(\\.js)?$': 'export default {};' } });
});

const jam = (id, mulai, selesai, kelas, mapel = 'IPA') => ({
  jadwal_id: id, jam_mulai: mulai, jam_selesai: selesai, kelas, mata_pelajaran: mapel, terisi: false,
});
const DUA_JAM = [jam('a', '07:15:00', '07:55:00', 'VII A'), jam('b', '08:35:00', '09:15:00', 'IX A')];
const entri = (lain = {}) => ({
  kelompok_id: 'g', status: 'DIKONFIRMASI', jadwal_ids: ['a', 'b'], jam_mulai: '07:15:00', jam_selesai: '09:15:00', kelas: 'VII A',
  mata_pelajaran: 'IPA', guru_asal: { nama: 'Siti' }, pengganti: { nama: 'Budi', pegawai_id: 2 }, fase: 'MENUNGGU_JAM', jam: DUA_JAM, ...lain,
});
const sesi = (id, mulai, selesai, kelas) => ({
  kelompok_kunci: id, jadwal_ids: [id], kelas, mata_pelajaran: 'IPA', jam_mulai: mulai, jam_selesai: selesai,
  guru_asal: { nama: 'Siti' }, kebutuhan: null, terisi: false,
  penggantian: { kelompok_id: 'g', status: 'DIKONFIRMASI', pengganti: { nama: 'Budi', pegawai_id: 2 }, fase: 'MENUNGGU_JAM' },
});
const DUA_SESI = [sesi('a', '07:15:00', '07:55:00', 'VII A'), sesi('b', '08:35:00', '09:15:00', 'IX A')];
const RINCI = 'IPA · VII A (07.15 sampai 07.55) dan IX A (08.35 sampai 09.15)';

const keteranganBatal = (baris) => {
  globalThis.__uji = {};
  const tindakan = { hasil: null, sisa: 0, mengirim: false, jalankan: async () => null };
  return cariNama(renderDangkal(m.dialog.DialogBatal, { baris, tindakan, onTutup() {} }).render(), 'DialogLaporan').props.keterangan;
};

describe('dasbor piket: penunjukan yang mencakup dua kelas', () => {
  it('baris sesi tetap menyebut kelasnya sendiri; dialog Batalkan menyebut kedua kelas beserta jamnya', () => {
    const baris = m.aturan.susunBarisPiket({ sesi: DUA_SESI, penggantian: [entri()] });
    assert.deepEqual(baris.map((b) => b.kelas), ['VII A', 'IX A']);
    baris.forEach((b) => assert.equal(keteranganBatal(b), `${RINCI}. Pengganti: Budi`));
  });

  it('baris penggantian tanpa sesi menyebut semua kelas', () => {
    const [b] = m.aturan.susunBarisPiket({ sesi: [], penggantian: [entri()] });
    assert.equal(b.kelas, 'VII A, IX A');
    assert.equal(keteranganBatal(b), `${RINCI}. Pengganti: Budi`);
  });

  it('server tanpa `jam`: memakai `kelas` seperti sebelumnya', () => {
    const [b] = m.aturan.susunBarisPiket({ sesi: [], penggantian: [entri({ jam: undefined })] });
    assert.equal(b.kelas, 'VII A');
    assert.equal(keteranganBatal(b), 'IPA · VII A, 07.15 sampai 09.15. Pengganti: Budi');
  });
});

describe('`kelas`, `mata_pelajaran`, dan `jadwal_id` null tidak tampil sebagai teks', () => {
  const kosong = [jam(null, '07:15:00', '07:55:00', null, null), jam(null, '08:35:00', '09:15:00', null, null)];
  const campur = [...DUA_JAM, jam(null, '09:15:00', '09:55:00', null, null)];

  it('layar Admin dan Waka', () => {
    const semua = entri({ kelas: null, mata_pelajaran: null, jam: kosong });
    assert.deepEqual(
      [m.admin.kelasPenggantian(semua), m.admin.mapelPenggantian(semua), m.admin.kelasBesertaJam(semua)],
      ['-', '-', null],
    );
    const sebagian = entri({ jam: campur });
    assert.equal(m.admin.kelasPenggantian(sebagian), 'VII A, IX A');
    assert.equal(m.admin.mapelPenggantian(sebagian), 'IPA');
    assert.equal(m.admin.kelasBesertaJam(sebagian), 'VII A (07:15 sampai 07:55), IX A (08:35 sampai 09:15), dan - (09:15 sampai 09:55)');
  });

  it('dasbor piket', () => {
    const [b] = m.aturan.susunBarisPiket({ sesi: [], penggantian: [entri({ kelas: null, mata_pelajaran: null, jadwal_ids: [null, null], jam: kosong })] });
    assert.deepEqual([b.kelas, b.mapel], ['-', '-']);
    const [c] = m.aturan.susunBarisPiket({ sesi: [], penggantian: [entri({ jam: campur })] });
    [keteranganBatal(b), keteranganBatal(c)].forEach((teks) => assert.doesNotMatch(teks, /null|undefined/));
  });
});
