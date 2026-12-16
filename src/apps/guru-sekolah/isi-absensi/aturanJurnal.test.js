// Aturan murni jurnal sesi: pilihan TP dan kegiatan dari server, badan kirim dan ubah.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  badanKirim, badanUbah, isianAwal, periksaIsian, uraiPilihan,
} from './aturanJurnal.js';

const PILIHAN = uraiPilihan({
  meta: { maks_tp: 3 },
  data: {
    bab: [
      { id: 2, urutan: 2, nama: 'Bab dua', tp: [{ id: 21, urutan: 1, kode: 'TP 2.1', rumusan: 'r' }] },
      { id: 1, urutan: 1, nama: 'Bab satu', tp: [{ id: 11, urutan: 1, kode: 'TP 1.1', rumusan: 'r' }] },
      { id: 3, urutan: 3, nama: 'Bab kosong', tp: [] },
    ],
    kegiatan: [{ kode: 'diskusi', label: 'Diskusi' }, { kode: 'lainnya', label: 'Lainnya' }],
  },
});
const kosong = { materi: '', catatan: '', tp: [], kegiatan: [], lainnya: '' };

describe('pilihan jurnal', () => {
  it('bab urut menurut urutan, bab tanpa TP dibuang', () => {
    assert.deepEqual(PILIHAN.bab.map((b) => b.nama), ['Bab satu', 'Bab dua']);
    assert.equal(PILIHAN.maksTp, 3);
  });

  it('materi wajib kecuali ada TP; Lainnya wajib berketerangan', () => {
    assert.match(periksaIsian(PILIHAN, kosong), /materi/i);
    assert.equal(periksaIsian(PILIHAN, { ...kosong, tp: [11] }), '');
    assert.match(periksaIsian(PILIHAN, { ...kosong, materi: 'm', kegiatan: ['lainnya'] }), /Lainnya/);
    assert.equal(periksaIsian(PILIHAN, { ...kosong, materi: 'm' }), '');
  });

  it('kirim hanya memuat bidang terisi yang masih ditawarkan', () => {
    assert.deepEqual(badanKirim(PILIHAN, { ...kosong, materi: ' Fotosintesis ' }), { materi: 'Fotosintesis', catatan: null });
    assert.deepEqual(
      badanKirim(PILIHAN, { materi: '', catatan: ' c ', tp: [21, 99, 11], kegiatan: ['lainnya', 'x'], lainnya: ' kuis ' }),
      { catatan: 'c', tp_ref: [11, 21], kegiatan: ['lainnya'], kegiatan_lainnya: 'kuis' },
    );
  });
});

describe('ubah jurnal', () => {
  const detail = {
    materi: 'Lama', catatan: null,
    pilihan: { tp: [{ urutan: 1, lad_tp_ref: 11, tp_kode: 'TP 1.1', tp_rumusan: 'r' }], kegiatan: ['diskusi'], kegiatan_lainnya: null },
  };
  const awal = isianAwal(detail);

  it('isian awal dari detail tersimpan', () => {
    assert.deepEqual(awal, { materi: 'Lama', catatan: '', tp: [11], kegiatan: ['diskusi'], lainnya: '' });
  });

  it('tanpa perubahan badan kosong; hanya bidang yang berubah yang dikirim', () => {
    assert.deepEqual(badanUbah(PILIHAN, awal, awal), {});
    assert.deepEqual(badanUbah(PILIHAN, awal, { ...awal, materi: 'Baru ' }), { materi: 'Baru' });
    assert.deepEqual(badanUbah(PILIHAN, awal, { ...awal, catatan: 'c' }), { catatan: 'c' });
    assert.deepEqual(badanUbah(PILIHAN, awal, { ...awal, tp: [] }), { tp_ref: [] });
    assert.deepEqual(badanUbah(PILIHAN, awal, { ...awal, kegiatan: ['diskusi', 'lainnya'], lainnya: 'kuis' }), {
      kegiatan: ['diskusi', 'lainnya'], kegiatan_lainnya: 'kuis',
    });
    // Kegiatan yang dikosongkan tidak dikirim: server menolak larik kosong.
    assert.deepEqual(badanUbah(PILIHAN, awal, { ...awal, kegiatan: [] }), {});
  });

  it('bukan pembuat jurnal: pilihan tidak pernah dikirim', () => {
    assert.deepEqual(badanUbah(PILIHAN, awal, { ...awal, materi: 'B', tp: [] }, { bolehPilihan: false }), { materi: 'B' });
  });
});
