// Keterangan guru pengganti dan baris jadwal hari ini. Semua nama karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  akhiriTitik, alasanDigantikan, gabungGanti, gantiBlok, gantiDariDaftar, gantiDariMeta, ringkasGanti, teksGanti,
} from './keteranganGanti.js';
import { susunJadwal } from '../dasbor/jadwalDasbor.js';

const guru = (pegawai_id, nama) => ({ pegawai_id, nama });

describe('keterangan penggantian', () => {
  const diganti = { peran: 'DIGANTIKAN', pihak_lain: guru(2, 'Guru Dua'), jadwal_ids: ['j1', 'j2'] };
  const pengganti = { peran: 'PENGGANTI', pihak_lain: guru(1, 'Guru Satu') };

  it('tanpa penggantian semua kosong', () => {
    assert.deepEqual([teksGanti(undefined), ringkasGanti(null), alasanDigantikan(undefined), gantiDariMeta({})], ['', '', '', null]);
    assert.equal(gabungGanti(undefined, null), null);
  });

  it('menyebut pihak lain dan jam bila hanya sebagian blok', () => {
    assert.equal(ringkasGanti(diganti, ['j1', 'j2']), 'Digantikan Guru Dua');
    assert.equal(ringkasGanti({ ...diganti, jadwal_ids: ['j2'] }, ['j1', 'j2']), 'Digantikan Guru Dua pada jam ke 2');
    assert.equal(teksGanti(pengganti), 'Sesi penggantian: menggantikan Guru Satu.');
    assert.equal(alasanDigantikan(pengganti), '');
    assert.match(alasanDigantikan(diganti), /digantikan oleh Guru Dua\. Absensi dan jurnal hanya dapat dilihat\./);
  });

  it('digantikan_oleh pada roster berarti digantikan, dan didahulukan', () => {
    const meta = { penggantian: { peran: 'DIGANTIKAN', kelompok_id: 'g' }, digantikan_oleh: guru(2, 'Guru Dua') };
    assert.equal(gantiDariMeta(meta).pihak_lain.nama, 'Guru Dua');
    assert.equal(gantiDariMeta({ penggantian: pengganti }), pengganti);
    assert.equal(gabungGanti(pengganti, diganti), diganti);
  });
});

describe('jadwal hari ini dengan penggantian', () => {
  const blok = (lain) => ({
    id: 'j1', jadwal_ids: ['j1', 'j2'], jam_mulai: '07:10', jam_selesai: '08:40', mapel: 'Matematika', kelas: 'X Contoh',
    keadaan: 'dapat_diisi', izin_guru: false, absensi_sudah_diisi: false, jurnal_sudah_diisi: false, ...lain,
  });
  const baris = (lain) => susunJadwal({ data: [blok(lain)] }, '2026-12-16').baris[0];

  it('guru yang digantikan: tanpa tombol isi; yang sudah tersimpan hanya dapat dilihat', () => {
    const penggantian = { peran: 'DIGANTIKAN', pihak_lain: guru(2, 'Guru Dua'), jadwal_ids: ['j1', 'j2'] };
    const kosong = baris({ penggantian });
    assert.equal(kosong.aksi, null);
    assert.equal(kosong.ganti, 'Digantikan Guru Dua');
    assert.equal(kosong.tag.teks, 'Digantikan');
    assert.equal(baris({ penggantian, absensi_sudah_diisi: true }).aksi, 'Lihat isian');
  });

  it('jam yang digantikan ber-bisa_diisi false: tetap "Digantikan", bukan sesi terlewat', () => {
    const penggantian = { peran: 'DIGANTIKAN', pihak_lain: guru(2, 'Guru Dua'), jadwal_ids: ['j1', 'j2'] };
    const jam = (lain) => [1, 2].map((n) => ({
      jadwal_id: `j${n}`, jam_ke: n, absensi_sudah_diisi: false, jurnal_id: null,
      bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false, ...lain,
    }));
    for (const keadaan of ['akan_datang', 'dapat_diisi', 'terlewat_boleh_dilengkapi', 'tertutup']) {
      const b = baris({ penggantian, keadaan, izin_guru: true, jam: jam() });
      assert.deepEqual([b.aksi, b.tag.teks, b.ganti], [null, 'Digantikan', 'Digantikan Guru Dua'], keadaan);
    }
    const terisi = baris({ penggantian, keadaan: 'tertutup', jam: jam({ absensi_sudah_diisi: true }) });
    assert.equal(terisi.aksi, 'Lihat isian');
  });

  it('tertutup tanpa penggantian tetap "Tertutup"; dengan DIGANTIKAN labelnya "Digantikan"', () => {
    const jam = [1, 2].map((n) => ({ jadwal_id: `j${n}`, jam_ke: n, bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false }));
    const biasa = baris({ keadaan: 'tertutup', jam });
    assert.deepEqual([biasa.tag.teks, biasa.aksi, 'ganti' in biasa], ['Tertutup', null, false]);
    const penggantian = { peran: 'DIGANTIKAN', pihak_lain: guru(2, 'Guru Dua'), jadwal_ids: ['j1', 'j2'] };
    const diganti = baris({ keadaan: 'tertutup', jam, penggantian });
    assert.equal(diganti.tag.teks, 'Digantikan');
    assert.doesNotMatch([diganti.tag.teks, diganti.ganti, diganti.absensi].join(' '), /tutup|lewat/i);
  });

  it('pengganti mengisi seperti biasa dengan keterangan; tanpa penggantian tidak ada perubahan', () => {
    const b = baris({ penggantian: { peran: 'PENGGANTI', pihak_lain: guru(1, 'Guru Satu'), jadwal_ids: ['j1', 'j2'] } });
    assert.equal(b.aksi, 'Isi absensi');
    assert.equal(b.ganti, 'Menggantikan Guru Satu');
    const biasa = baris({});
    assert.equal(biasa.aksi, 'Isi absensi');
    assert.equal('ganti' in biasa, false);
    assert.equal(biasa.tag.teks, 'Sedang berlangsung');
  });
});

const tanpaTeksKosong = (teks) => assert.doesNotMatch(teks, /undefined|null|NaN| -|oleh\s*\.|Digantikan\s*$/, teks);
const kelompok = (id, n, nama) => ({ peran: 'DIGANTIKAN', kelompok_id: id, pihak_lain: guru(n, nama) });
const jamDiganti = (...isi) => isi.map((penggantian, i) => ({
  jadwal_id: `j${i + 1}`, jam_ke: i + 1, ...(penggantian ? { penggantian } : {}),
  bisa_diisi: !penggantian, bisa_diisi_absensi: !penggantian, bisa_diisi_jurnal: !penggantian,
}));
const blokDiganti = (penggantian, jam) => ({
  id: 'j1', jadwal_ids: ['j1', 'j2'], jam_mulai: '07:10', jam_selesai: '08:40', mapel: 'Matematika', kelas: 'X Contoh',
  keadaan: 'tertutup', izin_guru: false, absensi_sudah_diisi: false, jurnal_sudah_diisi: false, penggantian, jam,
});
const jadwal = (b) => susunJadwal({ data: [b] }, '2026-12-16').baris[0];
const banyak = { peran: 'DIGANTIKAN', kelompok_id: null, pihak_lain: null, jadwal_ids: ['j1', 'j2'] };

describe('penggantian per jam', () => {
  it('satu kelompok: sama dengan keterangan tingkat blok', () => {
    const satu = kelompok('g1', 2, 'Guru Dua');
    const b = blokDiganti({ ...satu, jadwal_ids: ['j1', 'j2'] }, jamDiganti(satu, satu));
    assert.equal(jadwal(b).ganti, 'Digantikan Guru Dua');
    assert.match(teksGanti(gantiBlok(b), b.jadwal_ids), /oleh Guru Dua\. Absensi/);
    const sebagian = blokDiganti({ ...satu, jadwal_ids: ['j2'] }, jamDiganti(null, satu));
    assert.equal(jadwal(sebagian).ganti, 'Digantikan Guru Dua pada jam ke 2');
  });

  it('dua kelompok: kedua nama disebut menurut jamnya, tanpa teks kosong', () => {
    const b = blokDiganti(banyak, jamDiganti(kelompok('g1', 2, 'Guru Dua'), kelompok('g2', 3, 'Guru Tiga, S.Pd.')));
    const harapan = 'Guru Dua pada jam ke 1; Guru Tiga, S.Pd. pada jam ke 2';
    assert.equal(jadwal(b).ganti, `Digantikan ${harapan}`);
    assert.equal(jadwal(b).tag.teks, 'Digantikan');
    assert.equal(teksGanti(gantiBlok(b), b.jadwal_ids), `Sesi ini digantikan oleh ${harapan}. Absensi dan jurnal hanya dapat dilihat.`);
    // Satu nama dari roster atau daftar satu jam tidak mengalahkan rincian per jam.
    const rinci = gantiBlok(b);
    assert.equal(gabungGanti(kelompok('g1', 2, 'Guru Dua'), rinci), rinci);
  });

  it('jam ke mengikuti nomor jam dari server', () => {
    const jam = jamDiganti(null, kelompok('g1', 2, 'Guru Dua')).map((j, i) => ({ ...j, jam_ke: i + 3 }));
    const b = blokDiganti({ ...kelompok('g1', 2, 'Guru Dua'), jadwal_ids: ['j2'] }, jam);
    assert.equal(jadwal(b).ganti, 'Digantikan Guru Dua pada jam ke 4');
  });

  it('dua kelompok tanpa rincian per jam: "guru lain", bukan null atau salah satu nama', () => {
    const b = blokDiganti(banyak, jamDiganti(null, null));
    assert.equal(jadwal(b).ganti, 'Digantikan guru lain');
    const teks = teksGanti(gabungGanti(gantiBlok(b), kelompok('g1', 2, 'Guru Dua')), b.jadwal_ids);
    assert.equal(teks, 'Sesi ini digantikan oleh guru lain. Absensi dan jurnal hanya dapat dilihat.');
    tanpaTeksKosong(teks);
    tanpaTeksKosong(ringkasGanti({ peran: 'PENGGANTI', pihak_lain: { nama: null } }, ['j1']));
  });

  it('bentuk lama tanpa penggantian per jam tetap sama', () => {
    const lama = { ...kelompok('g1', 2, 'Guru Dua'), jadwal_ids: ['j1', 'j2'] };
    const b = blokDiganti(lama, jamDiganti(null, null));
    assert.equal(gantiBlok(b), lama);
    assert.equal(jadwal(b).ganti, 'Digantikan Guru Dua');
    assert.equal(gantiBlok({ jam: jamDiganti(null) }), null);
  });

  it('daftar id per jam digabung: dua nama tidak diwakili salah satunya', () => {
    const meta = (penggantian) => ({ meta: { penggantian } });
    const dua = gantiDariDaftar(['j1', 'j2'], [meta(kelompok('g1', 2, 'Guru Dua')), meta(kelompok('g2', 3, 'Guru Tiga'))]);
    assert.deepEqual([dua.kelompok_id, dua.pihak_lain], [null, null]);
    assert.equal(ringkasGanti(dua, ['j1', 'j2']), 'Digantikan Guru Dua pada jam ke 1; Guru Tiga pada jam ke 2');
    const satuJam = gantiDariDaftar(['j1', 'j2'], [{}, meta(kelompok('g1', 2, 'Guru Dua'))]);
    assert.equal(ringkasGanti(satuJam, ['j1', 'j2']), 'Digantikan Guru Dua pada jam ke 2');
    assert.equal(gantiDariDaftar(['j1'], [{}]), null);
  });
});

describe('titik di akhir nama bergelar', () => {
  const bergelar = (peran) => ({ peran, pihak_lain: guru(2, 'Guru Dua, S.Pd.') });

  it('tidak digandakan, dan tetap ditambahkan bila belum ada', () => {
    assert.equal(akhiriTitik('oleh A, S.Pd.'), 'oleh A, S.Pd.');
    assert.equal(akhiriTitik('oleh A'), 'oleh A.');
    assert.equal(teksGanti(bergelar('DIGANTIKAN'), ['j1']), 'Sesi ini digantikan oleh Guru Dua, S.Pd. Absensi dan jurnal hanya dapat dilihat.');
    assert.equal(teksGanti(bergelar('PENGGANTI'), ['j1']), 'Sesi penggantian: menggantikan Guru Dua, S.Pd.');
  });
});
