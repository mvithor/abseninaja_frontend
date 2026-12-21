// Penurunan jam sah guru asal pada blok sebagian jam digantikan (perbaikan B2). Bentuk dari payload nyata laporan uji PB8/PB9
// (id disingkat). Semua nama karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { blokJamSah, jamSahBlok, teksGantiSebagian } from './keteranganGanti.js';
import {
  GANTI, PIHAK, blokNyata, jam, jamGanti,
} from './jamSahUji.js';

describe('jamSahBlok: kasus pasti', () => {
  it('payload nyata: J1 sah, J2 digantikan, sebagian', () => {
    assert.deepEqual(jamSahBlok(blokNyata()), { sah: ['j1'], digantikan: ['j2'], seluruhDigantikan: false, sebagian: true, pasti: true });
  });
  it('J1 digantikan, J2 sah', () => {
    const b = blokNyata({ jam: [jamGanti(1), jam(2)], penggantian: { ...GANTI, jadwal_ids: ['j1'] } });
    assert.deepEqual(jamSahBlok(b), { sah: ['j2'], digantikan: ['j1'], seluruhDigantikan: false, sebagian: true, pasti: true });
  });
  it('tiga jam, jam tengah digantikan: J1 dan J3 sah, urutan jadwal_ids terjaga', () => {
    const b = blokNyata({
      jadwal_ids: ['j1', 'j2', 'j3'], jam: [jam(1), jamGanti(2), jam(3)], penggantian: { ...GANTI, jadwal_ids: ['j2'] },
    });
    assert.deepEqual(jamSahBlok(b), { sah: ['j1', 'j3'], digantikan: ['j2'], seluruhDigantikan: false, sebagian: true, pasti: true });
  });
  it('dua kelompok (tingkat blok tanpa kelompok_id dan pihak_lain, jadwal_ids gabungan): jam sisa sah', () => {
    const b = blokNyata({
      jadwal_ids: ['j1', 'j2', 'j3'], jam: [jamGanti(1), jamGanti(2, { penggantian: { ...GANTI, kelompok_id: 'k2' } }), jam(3)],
      penggantian: { peran: 'DIGANTIKAN', kelompok_id: null, pihak_lain: null, jadwal_ids: ['j1', 'j2'] },
    });
    assert.deepEqual(jamSahBlok(b), { sah: ['j3'], digantikan: ['j1', 'j2'], seluruhDigantikan: false, sebagian: true, pasti: true });
  });
  it('seluruh blok digantikan: jam sah kosong, seluruhDigantikan', () => {
    const b = blokNyata({ jam: [jamGanti(1), jamGanti(2)], penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2'] } });
    assert.deepEqual(jamSahBlok(b), { sah: [], digantikan: ['j1', 'j2'], seluruhDigantikan: true, sebagian: false, pasti: true });
  });
  it('seluruh blok digantikan tidak butuh jam[]', () => {
    const b = blokNyata({ jam: undefined, penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2'] } });
    assert.equal(jamSahBlok(b).seluruhDigantikan, true);
    assert.equal(jamSahBlok(b).pasti, true);
  });
  it('tanpa penggantian atau peran PENGGANTI: semua jam sah, tidak ada yang berubah', () => {
    const polos = blokNyata({ penggantian: undefined, jam: [jam(1), jam(2)] });
    assert.deepEqual(jamSahBlok(polos), { sah: ['j1', 'j2'], digantikan: [], seluruhDigantikan: false, sebagian: false, pasti: true });
    const pengganti = blokNyata({ penggantian: { peran: 'PENGGANTI', kelompok_id: 'k1', pihak_lain: PIHAK, jadwal_ids: ['j1', 'j2'] } });
    assert.equal(jamSahBlok(pengganti).sebagian, false);
    assert.equal(jamSahBlok(pengganti).seluruhDigantikan, false);
    assert.equal(blokJamSah(pengganti), pengganti, 'blok pengganti tidak berubah');
    assert.equal(blokJamSah(polos), polos);
  });
});

describe('jamSahBlok: data meragukan kembali ke perilaku lama (seluruh blok hanya baca)', () => {
  const lama = (b) => {
    const t = jamSahBlok(b);
    assert.equal(t.seluruhDigantikan, true);
    assert.equal(t.sebagian, false);
    assert.equal(t.pasti, false);
    assert.deepEqual(t.sah, []);
    assert.equal(blokJamSah(b), b, 'blok tidak dipersempit');
  };
  const dasar = (penggantian, lain = {}) => blokNyata({ penggantian: { ...GANTI, ...penggantian }, ...lain });

  it('server lama: penggantian tanpa jadwal_ids', () => lama(dasar({}, { penggantian: GANTI })));
  it('jadwal_ids kosong atau bukan larik', () => {
    lama(dasar({ jadwal_ids: [] }));
    lama(dasar({ jadwal_ids: 'j2' }));
    lama(dasar({ jadwal_ids: null }));
  });
  it('id di luar jadwal_ids blok', () => lama(dasar({ jadwal_ids: ['j2', 'jx'] })));
  it('id ganda pada penggantian atau pada blok', () => {
    lama(dasar({ jadwal_ids: ['j2', 'j2'] }));
    lama(dasar({ jadwal_ids: ['j2'] }, { jadwal_ids: ['j1', 'j2', 'j2'] }));
  });
  it('id bukan teks atau angka', () => lama(dasar({ jadwal_ids: [{}] })));
  it('jam[] tidak ada, kosong, atau jumlah dan isinya tidak sama dengan jadwal_ids', () => {
    lama(dasar({ jadwal_ids: ['j2'] }, { jam: undefined }));
    lama(dasar({ jadwal_ids: ['j2'] }, { jam: [] }));
    lama(dasar({ jadwal_ids: ['j2'] }, { jam: [jam(1)] }));
    lama(dasar({ jadwal_ids: ['j2'] }, { jam: [jam(1), jamGanti(3)] }));
    lama(dasar({ jadwal_ids: ['j2'] }, { jam: [jam(1), jam(1)] }));
  });
  it('jam[].penggantian bertentangan dengan tingkat blok', () => {
    // jam sah menyebut digantikan
    lama(dasar({ jadwal_ids: ['j2'] }, { jam: [jamGanti(1), jamGanti(2)] }));
    // jam bernama PENGGANTI di blok DIGANTIKAN
    lama(dasar({ jadwal_ids: ['j2'] }, { jam: [jam(1), jamGanti(2, { penggantian: { ...GANTI, peran: 'PENGGANTI' } })] }));
  });
});

describe('blokJamSah dan teksGantiSebagian', () => {
  it('mempersempit ke jam sah: id, jadwal_ids, jam, tanda terisi; jam_ke terjaga; tanpa penggantian', () => {
    const b = blokNyata({
      id: 'j1', jadwal_ids: ['j1', 'j2', 'j3'], jam: [jamGanti(1), jam(2, { jam_ke: undefined }), jam(3)],
      penggantian: { ...GANTI, jadwal_ids: ['j1'] }, absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jurnal_id: 'u1',
    });
    const s = blokJamSah(b);
    assert.equal(s.id, 'j2', 'sasaran adalah jam sah pertama, bukan blok.id');
    assert.deepEqual(s.jadwal_ids, ['j2', 'j3']);
    assert.deepEqual(s.jam.map((j) => [j.jadwal_id, j.jam_ke]), [['j2', 2], ['j3', 3]]);
    assert.equal(s.penggantian, undefined);
    assert.equal(s.absensi_sudah_diisi, false, 'jam digantikan yang terisi tidak menandai jam sah');
    assert.equal(s.jurnal_sudah_diisi, false);
    assert.equal(s.jurnal_id, null);
    assert.equal(b.penggantian.jadwal_ids.length, 1, 'blok asli tidak berubah');
  });
  it('keterangan: jam digantikan hanya dapat dilihat, jam sah diisi; tanpa kata Anda dan em dash', () => {
    const teks = teksGantiSebagian(blokJamSah(blokNyata()).gantiSebagian);
    assert.equal(teks, 'Digantikan Bayu Nugraha, S.Pd. pada jam ke 2. Jam yang digantikan hanya dapat dilihat. Absensi dan jurnal diisi untuk jam ke 1.');
    assert.doesNotMatch(teks, /\bAnda\b|—|siswa/i);
  });
  it('keterangan tiga jam dengan jam tengah digantikan', () => {
    const b = blokNyata({
      jadwal_ids: ['j1', 'j2', 'j3'], jam: [jam(1), jamGanti(2), jam(3)], penggantian: { ...GANTI, jadwal_ids: ['j2'] },
    });
    assert.match(teksGantiSebagian(blokJamSah(b).gantiSebagian), /pada jam ke 2\. .* jam ke 1, 3\.$/);
  });
});
