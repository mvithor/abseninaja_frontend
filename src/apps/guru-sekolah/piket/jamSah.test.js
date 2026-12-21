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

describe('jamSahBlok: pengetatan data (ulasan B2, Ringan 5)', () => {
  const lama = (b) => {
    const t = jamSahBlok(b);
    assert.equal(t.pasti, false);
    assert.equal(t.seluruhDigantikan, true);
    assert.deepEqual(t.sah, []);
    assert.equal(blokJamSah(b), b);
  };

  it('id angka dan teks yang sama (1 dan "1") dianggap ganda', () => {
    // Selain id ganda, seluruh isi lain konsisten: tanpa pemeriksaan ini jam "1" lolos sebagai jam sah.
    lama(blokNyata({
      jadwal_ids: [1, '1'], jam: [jamGanti(1, { jadwal_id: 1 }), jam(2, { jadwal_id: '1' })], penggantian: { ...GANTI, jadwal_ids: [1] },
    }));
    lama(blokNyata({
      jadwal_ids: [1, 2], jam: [jam(1, { jadwal_id: 1 }), jamGanti(2, { jadwal_id: 2 })], penggantian: { ...GANTI, jadwal_ids: [2, '2'] },
    }));
  });

  it('id angka murni tetap diterima', () => {
    const b = blokNyata({
      jadwal_ids: [1, 2], jam: [jam(1, { jadwal_id: 1 }), jamGanti(2, { jadwal_id: 2 })], penggantian: { ...GANTI, jadwal_ids: [2] },
    });
    assert.deepEqual(jamSahBlok(b), { sah: [1], digantikan: [2], seluruhDigantikan: false, sebagian: true, pasti: true });
  });

  it('NaN dan Infinity bukan id', () => {
    lama(blokNyata({
      jadwal_ids: [NaN, 'j2'], jam: [jam(1, { jadwal_id: NaN }), jamGanti(2)], penggantian: { ...GANTI, jadwal_ids: ['j2'] },
    }));
    lama(blokNyata({
      jadwal_ids: ['j1', 'j2', Infinity], jam: [jam(1), jam(2), jamGanti(3, { jadwal_id: Infinity })],
      penggantian: { ...GANTI, jadwal_ids: [Infinity] },
    }));
  });

  it('jam sah yang membawa penggantian apa pun isinya (tanpa peran, kosong) bertentangan', () => {
    lama(blokNyata({ jam: [jam(1, { penggantian: { kelompok_id: 'k1' } }), jamGanti(2)] }));
    lama(blokNyata({ jam: [jam(1, { penggantian: {} }), jamGanti(2)] }));
    lama(blokNyata({ jam: [jam(1, { penggantian: { peran: 'PENGGANTI' } }), jamGanti(2)] }));
  });

  it('penggantian null pada jam sah dianggap tidak ada', () => {
    assert.equal(jamSahBlok(blokNyata({ jam: [jam(1, { penggantian: null }), jamGanti(2)] })).sebagian, true);
  });

  it('jam[] berurutan terbalik: blok sempit mengikuti urutan jadwal_ids', () => {
    const b = blokNyata({
      jadwal_ids: ['j1', 'j2', 'j3'], jam: [jam(3), jamGanti(2), jam(1)], penggantian: { ...GANTI, jadwal_ids: ['j2'] },
    });
    assert.deepEqual(jamSahBlok(b).sah, ['j1', 'j3']);
    const s = blokJamSah(b);
    assert.deepEqual(s.jam.map((j) => j.jadwal_id), ['j1', 'j3']);
    assert.equal(s.id, 'j1');
    assert.deepEqual(s.jadwal_ids, ['j1', 'j3']);
    assert.deepEqual(s.gantiSebagian.keSah, [1, 3]);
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
  it('jam_ke server yang tidak dimulai dari 1: nomor depan dan belakang searah (jam ke 3 dan 4)', () => {
    const b = blokNyata({
      jam: [jam(3, { jadwal_id: 'j1' }), jamGanti(4, { jadwal_id: 'j2' })],
    });
    const info = blokJamSah(b).gantiSebagian;
    assert.deepEqual(info.keSah, [3]);
    assert.equal(
      teksGantiSebagian(info),
      'Digantikan Bayu Nugraha, S.Pd. pada jam ke 4. Jam yang digantikan hanya dapat dilihat. Absensi dan jurnal diisi untuk jam ke 3.',
    );
  });
  it('jam_ke tidak ada: cadangan posisi dalam jadwal_ids', () => {
    const b = blokNyata({
      jadwal_ids: ['j1', 'j2', 'j3'], jam: [jam(1, { jam_ke: undefined }), jamGanti(2, { jam_ke: undefined }), jam(3, { jam_ke: undefined })],
      penggantian: { ...GANTI, jadwal_ids: ['j2'] },
    });
    const info = blokJamSah(b).gantiSebagian;
    assert.deepEqual(info.keSah, [1, 3]);
    assert.match(teksGantiSebagian(info), /jam ke 1, 3\.$/);
    // Tanpa keSah sama sekali (objek lama): cadangan indexOf + 1.
    const tanpaKeSah = { ...info, keSah: undefined };
    assert.match(teksGantiSebagian(tanpaKeSah), /jam ke 1, 3\.$/);
  });
  it('keterangan menurut sisa pengisian jam sah: tanpa sisa tidak menjanjikan pengisian', () => {
    const b = blokNyata({ jadwal_ids: ['j1', 'j2', 'j3'], jam: [jam(1), jam(2), jamGanti(3)], penggantian: { ...GANTI, jadwal_ids: ['j3'] } });
    const info = blokJamSah(b).gantiSebagian;
    const penuh = (j, lain = {}) => ({ ...j, absensi_sudah_diisi: true, jurnal_id: 'u', ...lain });
    const sah = blokJamSah(b).jam;
    assert.match(teksGantiSebagian(info, sah), /Absensi dan jurnal diisi untuk jam ke 1, 2\.$/);
    assert.match(teksGantiSebagian(info, sah.map((j) => penuh(j))), /hanya dapat dilihat\. Semua jam yang dapat diisi sudah terisi\.$/);
    assert.match(teksGantiSebagian(info, sah.map((j) => penuh(j, { jurnal_id: null }))), /Jurnal diisi untuk jam ke 1, 2\.$/);
    assert.match(teksGantiSebagian(info, sah.map((j) => penuh(j, { absensi_sudah_diisi: false, bisa_diisi_jurnal: false }))), /Absensi diisi untuk jam ke 1, 2\.$/);
    // Terisi tetapi bagian kosongnya tidak boleh diisi: tidak dijanjikan.
    const tutup = { bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false };
    assert.match(teksGantiSebagian(info, sah.map((j) => ({ ...j, ...tutup }))), /Semua jam yang dapat diisi sudah terisi\.$/);
  });
  it('keterangan: absensi dan jurnal pada jam berbeda disebut terpisah', () => {
    const b = blokNyata({ jadwal_ids: ['j1', 'j2', 'j3'], jam: [jam(1), jamGanti(2), jam(3)], penggantian: { ...GANTI, jadwal_ids: ['j2'] } });
    const info = blokJamSah(b).gantiSebagian;
    const tutup = { bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false };
    // J1 tidak dapat diisi sama sekali, J3 dapat diisi: kedua bagian sama-sama jam ke 3.
    assert.match(teksGantiSebagian(info, [jam(1, tutup), jam(3)]), /Absensi dan jurnal diisi untuk jam ke 3\.$/);
    // J1 terisi absensinya, J3 kosong: absensi hanya jam ke 3, jurnal jam ke 1 dan 3.
    assert.match(teksGantiSebagian(info, [jam(1, { absensi_sudah_diisi: true }), jam(3)]), /Absensi diisi untuk jam ke 3; jurnal diisi untuk jam ke 1, 3\.$/);
  });
});
