// Aturan murni layar Piket. Semua nama karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  badanTunjuk, bolehTunjuk, bolehUbah, dipilihOleh, periksaAlasan, pesanDilewati, rentangJam, susunBarisPiket, teksKosong, teksTutup,
  uraiGalatPiket,
} from './aturanPiket.js';

const guru = (pegawai_id, nama) => ({ pegawai_id, nama });
const sesi = (lain = {}) => ({
  kelompok_kunci: 'k1', jadwal_ids: ['j1', 'j2'], kelas: 'X Contoh', mata_pelajaran: 'Matematika', jam_mulai: '07:10:00',
  jam_selesai: '08:40:00', guru_asal: guru(1, 'Guru Satu'), kebutuhan: 'IZIN', terisi: false, penggantian: null, ...lain,
});
const ganti = (lain = {}) => ({ kelompok_id: 'g1', status: 'DIKONFIRMASI', pengganti: guru(2, 'Guru Dua'), fase: 'MENUNGGU_JAM', ...lain });

describe('baris sesi piket', () => {
  it('memetakan sesi dan menyembunyikan penggantian yang dibatalkan', () => {
    const [a, b] = susunBarisPiket({ sesi: [sesi(), sesi({ kelompok_kunci: 'k2', penggantian: ganti({ status: 'DIBATALKAN' }) })] });
    assert.equal(a.kunci, 'k1');
    assert.equal(rentangJam(a), '07.10 sampai 08.40');
    assert.equal(bolehTunjuk(a), true);
    assert.equal(bolehUbah(a), false);
    assert.equal(b.penggantian, null);
    assert.equal(bolehTunjuk(b), true);
  });

  it('sebagian jam terisi: sisanya masih dapat digantikan; terisi tanpa kebutuhan tidak ditawarkan', () => {
    const [sebagian, penuh, diganti, selesai] = susunBarisPiket({
      sesi: [
        sesi({ terisi: true, kebutuhan: 'BELUM_ISI' }),
        sesi({ kelompok_kunci: 'k2', terisi: true, kebutuhan: null }),
        sesi({ kelompok_kunci: 'k3', terisi: true, penggantian: ganti() }),
        sesi({ kelompok_kunci: 'k4', penggantian: ganti({ kelompok_id: 'g4', fase: 'TERISI' }) }),
      ],
    });
    assert.deepEqual([bolehTunjuk(sebagian), bolehTunjuk(penuh)], [true, false]);
    // Penggantian pada sesi terisi sebagian: server yang memutuskan boleh diubah atau tidak.
    assert.equal(bolehUbah(diganti), true);
    assert.deepEqual([bolehTunjuk(selesai), bolehUbah(selesai)], [false, false]);
  });

  it('penggantian aktif tanpa sesi tetap tampil; yang dibatalkan dan yang sudah tercakup tidak', () => {
    const daftar = susunBarisPiket({
      sesi: [sesi({ penggantian: ganti() })],
      penggantian: [
        { ...sesi(), ...ganti() },
        { ...sesi({ kelas: 'XI Contoh' }), ...ganti({ kelompok_id: 'g2' }) },
        { ...sesi(), ...ganti({ kelompok_id: 'g9', status: 'DIBATALKAN' }) },
      ],
    });
    assert.deepEqual(daftar.map((b) => b.kunci), ['k1', 'ganti-g2']);
    assert.equal(daftar[1].kelas, 'XI Contoh');
    assert.equal(bolehUbah(daftar[1]), true);
  });

  it('data yang tidak ada ditulis "-"', () => {
    const [b] = susunBarisPiket({ sesi: [{ jadwal_ids: ['j1'] }] });
    assert.deepEqual([b.kelas, b.mapel, b.guruAsal, rentangJam(b)], ['-', '-', '-', '- sampai -']);
    assert.equal(dipilihOleh({ dipilih_oleh: null }), '');
    assert.equal(dipilihOleh({ dipilih_oleh: null, peran_pemilih: 'ADMIN' }), 'Dipilih oleh admin');
    assert.equal(dipilihOleh({ dipilih_oleh: 'Guru Tiga', peran_pemilih: 'PIKET' }), 'Dipilih oleh Guru Tiga (guru piket)');
  });
});

describe('alasan dan badan penunjukan', () => {
  const [izin, lain] = susunBarisPiket({ sesi: [sesi(), sesi({ kelompok_kunci: 'k2', kebutuhan: 'BELUM_ISI' })] });

  it('guru berizin: IZIN, alasan boleh kosong dan tidak dikirim', () => {
    assert.equal(periksaAlasan('IZIN', '  '), '');
    assert.deepEqual(badanTunjuk(izin, 2, '  '), { jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 2, alasan_jenis: 'IZIN' });
  });

  it('selain itu BERHALANGAN, alasan wajib 5 sampai 300 karakter', () => {
    assert.match(periksaAlasan('BERHALANGAN', 'abcd'), /wajib/);
    assert.equal(periksaAlasan('BERHALANGAN', ' abcde '), '');
    assert.match(periksaAlasan('BERHALANGAN', 'a'.repeat(301)), /paling banyak 300/);
    assert.deepEqual(badanTunjuk(lain, 2, ' Rapat dinas '), {
      jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 2, alasan_jenis: 'BERHALANGAN', alasan: 'Rapat dinas',
    });
  });

  it('jam yang dilewati disebut menurut urutannya dalam sesi', () => {
    assert.equal(pesanDilewati(izin, []), '');
    assert.equal(pesanDilewati(izin, ['j2']), 'Jam ke 2 pada sesi Matematika · X Contoh, 07.10 sampai 08.40 sudah diisi, jadi tidak digantikan.');
    assert.match(pesanDilewati(izin, ['jx']), /^1 jam pada sesi/);
  });
});

describe('teks keadaan dan galat', () => {
  it('alasan tutup dan alasan kosong punya keterangan; nilai tak dikenal tidak mengarang', () => {
    assert.equal(teksTutup('LIBUR')[0], 'Hari ini libur');
    assert.equal(teksTutup('BERIZIN')[0], 'Tercatat berizin hari ini');
    assert.equal(teksTutup(undefined)[0], 'Piket belum terbuka');
    assert.equal(teksKosong(null), null);
    assert.equal(teksKosong('TIDAK_ADA_SEMESTER')[0], 'Belum ada semester aktif');
  });

  it('pesan server dipakai; jenis galat; 404 tanpa kode berarti server belum mendukung', () => {
    const galat = (status, data = {}, headers = {}) => ({ response: { status, data, headers } });
    assert.equal(uraiGalatPiket(galat(409, { kode: 'PENGGANTI_BENTROK', message: 'Guru pengganti bentrok' })).pesan, 'Guru pengganti bentrok');
    assert.equal(uraiGalatPiket(galat(403, { kode: 'BUKAN_PIKET_SAAT_INI', msg: 'Akses ditolak' })).jenis, 'bukan_piket');
    assert.equal(uraiGalatPiket(galat(429, { msg: 'Terlalu banyak' }, { 'retry-after': '30' })).jenis, 'sibuk');
    assert.equal(uraiGalatPiket(galat(404)).jenis, 'belum_ada');
    assert.equal(uraiGalatPiket(galat(404, { kode: 'JADWAL_TIDAK_DITEMUKAN', message: 'Jadwal tidak ditemukan' })).jenis, 'ditolak');
    assert.equal(uraiGalatPiket(new Error('putus')).jenis, 'jaringan');
  });
});
