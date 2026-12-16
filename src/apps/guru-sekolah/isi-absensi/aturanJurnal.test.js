// Aturan murni jurnal sesi: pilihan TP dan kegiatan dari server, badan kirim dan ubah.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  badanKirim, isianAwal, periksaIsian, uraiPilihan,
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

describe('jurnal tersimpan', () => {
  it('isian awal dari detail tersimpan', () => {
    const detail = {
      materi: 'Lama', catatan: null,
      pilihan: { tp: [{ urutan: 1, lad_tp_ref: 11, tp_kode: 'TP 1.1', tp_rumusan: 'r' }], kegiatan: ['diskusi'], kegiatan_lainnya: null },
    };
    assert.deepEqual(isianAwal(detail), { materi: 'Lama', catatan: '', tp: [11], kegiatan: ['diskusi'], lainnya: '' });
  });
});
