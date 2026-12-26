// Penyegaran nilai aplikasi sebelum RDM: tab lain menunggu permintaan yang sama, dan hasilnya dibedakan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { segarkanSekali } from '../nilai-aplikasi/segarkan.js';
import { adaNilaiTertaut, segarkanDulu } from './segar.js';

const tertunda = () => {
  let selesai;
  let gagal;
  const janji = new Promise((s, g) => { selesai = s; gagal = g; });
  return { janji, selesai, gagal };
};
const giliran = () => new Promise((s) => { setTimeout(s, 0); });
const galat = (status, kode) => Object.assign(new Error(String(status)), { response: { status, data: { kode, msg: 'Pesan' } } });

describe('penyegaran yang sedang berjalan dibagi per sesi dan kelas', () => {
  it('pemanggil kedua menunggu hasil yang sama, bukan menganggapnya selesai', async () => {
    const jalan = tertunda();
    let kiriman = 0;
    const kirim = () => { kiriman += 1; return jalan.janji; };
    const pertama = segarkanSekali({ kunci: '1:10', kirim });
    let kedua = null;
    const tunggu = segarkanDulu({ kunci: '1:10', kirim }).then((h) => { kedua = h; });
    await giliran();
    assert.equal(kedua, null, 'belum boleh selesai selagi permintaan pertama berjalan');
    jalan.selesai({ dilewati: false, salin: { tp_disimpan: 3 } });
    await Promise.all([pertama, tunggu]);
    assert.equal(kiriman, 1);
    assert.equal(kedua.status, 'tersinkron');
    assert.equal(kedua.berubah, true);
  });

  it('kegagalan permintaan pertama ikut diterima penunggu, lalu bisa benar-benar diulang', async () => {
    const jalan = tertunda();
    let kiriman = 0;
    const kirim = () => { kiriman += 1; return kiriman === 1 ? jalan.janji : Promise.resolve({ dilewati: false, salin: {} }); };
    const pertama = segarkanSekali({ kunci: '1:11', kirim });
    const kedua = segarkanDulu({ kunci: '1:11', kirim });
    jalan.gagal(galat(500));
    await assert.rejects(pertama);
    assert.equal((await kedua).status, 'gagal');
    assert.equal((await segarkanDulu({ kunci: '1:11', kirim })).status, 'tersinkron');
    assert.equal(kiriman, 2);
  });

  it('akun atau kelas lain tidak ikut menunggu', async () => {
    let kiriman = 0;
    const jalan = tertunda();
    const kirim = () => { kiriman += 1; return jalan.janji; };
    const semua = [segarkanSekali({ kunci: '1:12', kirim }), segarkanSekali({ kunci: '2:12', kirim })];
    assert.equal(kiriman, 2);
    jalan.selesai({ dilewati: false });
    await Promise.all(semua);
  });
});

describe('status penyegaran', () => {
  const hasil = async (kunci, kirim) => (await segarkanDulu({ kunci, kirim })).status;

  it('jeda sesudah berhasil berarti tersinkron; jawaban dilewati dari server berarti masih berjalan', async () => {
    const ok = async () => ({ dilewati: false, salin: {} });
    assert.equal(await hasil('s:1', ok), 'tersinkron');
    assert.equal(await hasil('s:1', ok), 'tersinkron');
    const dilewati = async () => ({ dilewati: true, coba_lagi_detik: 9 });
    assert.equal(await hasil('s:2', dilewati), 'berjalan');
    assert.equal(await hasil('s:2', ok), 'berjalan', 'selama jeda, belum ada bukti berhasil');
  });

  it('sinkron berjalan, gagal, dan tidak berlaku dibedakan', async () => {
    const tolak = (status, kode) => async () => { throw galat(status, kode); };
    assert.equal(await hasil('s:3', tolak(409, 'SINKRON_BERJALAN')), 'berjalan');
    assert.equal(await hasil('s:4', tolak(503)), 'gagal');
    assert.equal(await hasil('s:5', async () => { throw Object.assign(new Error('x'), { isAxiosError: true, code: 'ERR_NETWORK' }); }), 'gagal');
    assert.equal(await hasil('s:6', tolak(409, 'SEMESTER_TIDAK_AKTIF')), 'tidak_berlaku');
    assert.equal(await hasil('s:7', tolak(404, 'TIDAK_DITEMUKAN')), 'tidak_berlaku');
    assert.equal(await hasil('s:8', tolak(403)), 'gagal');
  });
});

describe('nilai aplikasi yang tertaut', () => {
  const sas = { penilaian_tertaut: 0, nilai_sas: [{ siswa_id: 1, terkunci: false }] };
  const penilaian = (peran) => ({ penilaian: [{ tautan: peran ? { peran } : null }], tautan_hilang: [], sel_terkunci: { tp: [] } });

  it('hanya yang masuk berkas RDM yang menahan: nilai TP dan SAS', () => {
    assert.equal(adaNilaiTertaut(penilaian(null), sas), false);
    assert.equal(adaNilaiTertaut(penilaian('FORMATIF'), sas), false);
    assert.equal(adaNilaiTertaut(penilaian('TIDAK_DIHITUNG'), sas), false);
    assert.equal(adaNilaiTertaut(penilaian('SUMATIF_TP'), sas), true);
    assert.equal(adaNilaiTertaut(penilaian('SAS'), sas), true);
    // Tautan latihan yang sumbernya dihapus: tidak ada salinan TP atau SAS yang bisa tertinggal.
    assert.equal(adaNilaiTertaut({ tautan_hilang: [{ id: 1 }], sel_terkunci: { tp: [] } }, sas), false);
    assert.equal(adaNilaiTertaut({ tautan_hilang: [{ id: 1 }], sel_terkunci: { tp: [{ tp_id: 1 }] } }, sas), true);
    assert.equal(adaNilaiTertaut({ tautan_hilang: [{ id: 1 }] }, { nilai_sas: [{ terkunci: true }] }), true);
    assert.equal(adaNilaiTertaut({ sel_terkunci: { tp: [{ tp_id: 1 }] } }, sas), true);
    assert.equal(adaNilaiTertaut(penilaian(null), { penilaian_tertaut: 1 }), true);
  });
});
