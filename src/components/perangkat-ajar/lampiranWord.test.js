import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bolehLampirkanWord, jelaskanTidakBerubah, perluDuaLangkah, petunjukWord, validasiFileWord, validasiPdfBersamaWord } from './lampiranWord.js';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const berkas = (name, size = 1000, type = '') => ({ name, size, type });

describe('validasiFileWord', () => {
  it('menerima .docx sampai tepat 9,5 MiB', () => {
    assert.equal(validasiFileWord(berkas('kktp.docx', 9_961_472, DOCX)), '');
    assert.equal(validasiFileWord(berkas('KKTP.DOCX')), '');
  });

  it('menolak lebih dari 9,5 MiB', () => {
    assert.match(validasiFileWord(berkas('kktp.docx', 9_961_473, DOCX)), /9,5 MiB/);
  });

  it('menolak .doc, .docm, PDF, dan nama .docx bertipe lain', () => {
    for (const f of [
      berkas('a.doc', 10, 'application/msword'), berkas('a.docm'), berkas('a.pdf', 10, 'application/pdf'),
      berkas('a.docx', 10, 'application/pdf'),
    ]) {
      assert.match(validasiFileWord(f), /\.docx/, f.name);
    }
  });
});

describe('validasiPdfBersamaWord', () => {
  it('Word di slot PDF: diminta menyertakan hasil Simpan sebagai PDF', () => {
    for (const nama of ['kktp.docx', 'kktp.doc']) {
      assert.match(validasiPdfBersamaWord(berkas(nama)), /Simpan sebagai PDF/);
    }
  });

  it('selain Word memakai aturan PDF yang ada', () => {
    assert.equal(validasiPdfBersamaWord(berkas('a.pdf', 10, 'application/pdf')), '');
    assert.equal(validasiPdfBersamaWord(berkas('a.png', 10, 'image/png')), 'File harus berformat PDF');
  });
});

describe('petunjukWord', () => {
  it('kktp tanpa Word: peringatan jelas, menyebut yang dibaca dari Word, PDF tetap boleh', () => {
    const p = petunjukWord({ kode: 'kktp', adaWord: false });
    assert.match(p.penjelasan, /bab, TP, semester, dan ambang/);
    assert.match(p.peringatan, /PDF tetap dapat diunggah/);
  });

  it('kktp dengan Word: tanpa peringatan', () => {
    assert.equal(petunjukWord({ kode: 'kktp', adaWord: true }).peringatan, '');
  });

  it('atp disarankan, jenis lain boleh', () => {
    assert.match(petunjukWord({ kode: 'atp' }).penjelasan, /disarankan/);
    assert.match(petunjukWord({ kode: 'modul_ajar' }).penjelasan, /boleh/i);
    assert.equal(petunjukWord({ kode: 'atp' }).peringatan, '');
  });

  it('revisi tanpa Word baru atas versi yang ber-Word: diingatkan Word lama tidak ikut', () => {
    const p = petunjukWord({ kode: 'modul_ajar', adaWord: false, revisiBerWord: true });
    assert.match(p.peringatan, /Word versi sebelumnya tidak ikut/);
  });
});

describe('perluDuaLangkah', () => {
  const MIB = 1024 * 1024;

  it('total jauh di bawah 10 MiB: satu permintaan', () => {
    assert.equal(perluDuaLangkah(berkas('a.pdf', 5 * MIB), berkas('a.docx', 4 * MIB)), false);
  });

  it('total berkas mendekati 10 MiB belum menyisakan ruang formulir: dua langkah', () => {
    assert.equal(perluDuaLangkah(berkas('a.pdf', 5 * MIB), berkas('a.docx', 5 * MIB - 100)), true);
    assert.equal(perluDuaLangkah(berkas('a.pdf', 9 * MIB), berkas('a.docx', 2 * MIB)), true);
  });

  it('tanpa salah satu berkas tidak pernah dua langkah', () => {
    assert.equal(perluDuaLangkah(berkas('a.pdf', 9 * MIB), null), false);
    assert.equal(perluDuaLangkah(null, null), false);
  });
});

describe('jelaskanTidakBerubah', () => {
  const msg = 'KKTP sudah tersimpan, tidak ada yang berubah';

  it('sesudah permintaan revisi: status tetap Perlu Revisi dan salah satu berkas harus diubah', () => {
    const p = jelaskanTidakBerubah({ msg, tidak_berubah: true, data: { status: 'perlu_revisi' } });
    assert.equal(p.severity, 'warning');
    assert.ok(p.pesan.startsWith(msg));
    assert.match(p.pesan, /tetap Perlu Revisi/);
    assert.match(p.pesan, /Ubah salah satu berkas/);
    assert.doesNotMatch(p.pesan, /menunggu validasi/i);
  });

  it('kiriman ulang pada status lain menyebut status dari server apa adanya', () => {
    for (const [status, label] of [['menunggu_validasi', 'Menunggu Validasi'], ['disetujui', 'Disetujui']]) {
      const p = jelaskanTidakBerubah({ msg, data: { status } });
      assert.equal(p.severity, 'info');
      assert.equal(p.pesan, `${msg}. Status dokumen: ${label}.`);
    }
  });

  it('status tidak dikenal: hanya pesan server', () => {
    assert.equal(jelaskanTidakBerubah({ msg }).pesan, `${msg}.`);
  });
});

describe('bolehLampirkanWord', () => {
  const dok = (ubah) => ({ id: 'd-1', versi_terakhir: 2, status: 'menunggu_validasi', sumber_word: null, ...ubah });
  const boleh = (d, opsi = {}) => bolehLampirkanWord(d, { lampiranWord: true, ...opsi });

  it('lampiran pertama pada menunggu validasi, disetujui, dan perlu revisi', () => {
    for (const status of ['menunggu_validasi', 'disetujui', 'perlu_revisi']) {
      assert.equal(boleh(dok({ status })), true, status);
    }
  });

  it('Word yang sudah ada tidak pernah diganti', () => {
    for (const status of ['menunggu_validasi', 'disetujui', 'perlu_revisi']) {
      assert.equal(boleh(dok({ status, sumber_word: { nama: 'a.docx' } })), false, status);
    }
  });

  it('tanpa PDF, status lain, semester arsip, atau backend lama: tidak ada tombol', () => {
    assert.equal(boleh(dok({ status: 'belum_unggah', versi_terakhir: null })), false);
    assert.equal(boleh(dok({ versi_terakhir: null })), false);
    assert.equal(boleh(dok({ id: null })), false);
    assert.equal(boleh(dok({ status: 'status_baru' })), false);
    assert.equal(boleh(dok(), { bacaSaja: true }), false);
    assert.equal(bolehLampirkanWord(dok(), { lampiranWord: false }), false);
  });
});

describe('jelaskanTidakBerubah tanpa kemampuan Word', () => {
  it('perlu revisi: hanya PDF yang disebut', () => {
    const hasil = jelaskanTidakBerubah({ msg: 'Sama', data: { status: 'perlu_revisi' } }, { denganWord: false });
    assert.equal(hasil.pesan, 'Sama. Status tetap Perlu Revisi. Ubah berkas PDF, lalu unggah lagi.');
  });
});
