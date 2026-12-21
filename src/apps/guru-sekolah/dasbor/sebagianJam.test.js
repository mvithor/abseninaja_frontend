// Dasbor guru asal pada blok sebagian jam digantikan (perbaikan B2): jam sah dapat diisi, jam digantikan tetap hanya baca,
// blok seluruhnya digantikan dan data meragukan tetap seperti sebelumnya. Bentuk dari payload nyata PB8/PB9.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { susunJadwal } from './jadwalDasbor.js';
import {
  GANTI, blokNyata, jam, jamGanti,
} from '../piket/jamSahUji.js';

const baris = (b) => susunJadwal({ data: [b], hari: { libur: false }, meta: { tanggal: '2026-12-21' } }, '2026-12-21').baris[0];

describe('dasbor: blok sebagian jam digantikan', () => {
  it('payload nyata: J1 sah dapat diisi, tag mengikuti keadaan blok, keterangan penggantian tetap', () => {
    const r = baris(blokNyata());
    assert.equal(r.aksi, 'Isi absensi');
    assert.equal(r.tag.teks, 'Sedang berlangsung');
    assert.equal(r.ganti, 'Digantikan Bayu Nugraha, S.Pd. pada jam ke 2');
    assert.equal(r.tujuan, '/dashboard/guru-sekolah/isi-absensi?sesi=j1');
    assert.equal(r.absensi, 'Absensi kelas belum diisi');
  });

  it('absensi jam sah sudah terisi: Isi jurnal; keduanya terisi: Ubah isian', () => {
    const absen = blokNyata({ jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2)], absensi_sudah_diisi: true });
    assert.equal(baris(absen).aksi, 'Isi jurnal');
    const tutup = blokNyata({
      keadaan: 'selesai', absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jurnal_id: 'u1',
      jam: [jam(1, {
        absensi_sudah_diisi: true, jurnal_id: 'u1', bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false,
      }), jamGanti(2)],
    });
    assert.equal(baris(tutup).aksi, 'Ubah isian');
  });

  it('jam digantikan yang terisi tidak menandai jam sah: tidak ada Lengkapi atau Ubah isian palsu', () => {
    // Pengganti mengisi J2; J1 milik guru asal masih kosong.
    const b = blokNyata({
      absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jurnal_id: 'u2',
      jam: [jam(1), jamGanti(2, { absensi_sudah_diisi: true, jurnal_id: 'u2' })],
    });
    const r = baris(b);
    assert.equal(r.aksi, 'Isi absensi');
    assert.equal(r.absensi, 'Absensi kelas baru sebagian diisi');
  });

  it('J1 digantikan dan J2 sah: tombol ada, alamat tetap id blok (blok.id), bukan jam sah', () => {
    const b = blokNyata({ jam: [jamGanti(1), jam(2)], penggantian: { ...GANTI, jadwal_ids: ['j1'] } });
    const r = baris(b);
    assert.equal(r.aksi, 'Isi absensi');
    assert.equal(r.tujuan, '/dashboard/guru-sekolah/isi-absensi?sesi=j1');
    assert.equal(r.ganti, 'Digantikan Bayu Nugraha, S.Pd. pada jam ke 1');
  });

  it('tiga jam, jam tengah digantikan: J1 dan J3 sah; J1 terisi dan J3 kosong: Lengkapi absensi', () => {
    const dasar = {
      jadwal_ids: ['j1', 'j2', 'j3'], penggantian: { ...GANTI, jadwal_ids: ['j2'] }, jumlah_jam: 3,
    };
    assert.equal(baris(blokNyata({ ...dasar, jam: [jam(1), jamGanti(2), jam(3)] })).aksi, 'Isi absensi');
    const sebagian = blokNyata({
      ...dasar, absensi_sudah_diisi: true, jam: [jam(1, { absensi_sudah_diisi: true }), jamGanti(2), jam(3)],
    });
    assert.equal(baris(sebagian).aksi, 'Lengkapi absensi');
    const jurnal = blokNyata({
      ...dasar, absensi_sudah_diisi: true, jurnal_sudah_diisi: true,
      jam: [jam(1, { absensi_sudah_diisi: true, jurnal_id: 'u1' }), jamGanti(2), jam(3, { absensi_sudah_diisi: true })],
    });
    assert.equal(baris(jurnal).aksi, 'Lengkapi jurnal');
  });

  it('dua kelompok: tingkat blok tanpa nama, jam sisa dapat diisi, keterangan menyebut kedua nama per jam', () => {
    const kedua = { peran: 'DIGANTIKAN', kelompok_id: 'k2', pihak_lain: { pegawai_id: 3, nama: 'Citra' } };
    const b = blokNyata({
      jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3,
      jam: [jamGanti(1), jamGanti(2, { penggantian: kedua }), jam(3)],
      penggantian: { peran: 'DIGANTIKAN', kelompok_id: null, pihak_lain: null, jadwal_ids: ['j1', 'j2'] },
    });
    const r = baris(b);
    assert.equal(r.aksi, 'Isi absensi');
    assert.equal(r.ganti, 'Digantikan Bayu Nugraha, S.Pd. pada jam ke 1; Citra pada jam ke 2');
    assert.equal(r.tag.teks, 'Sedang berlangsung');
  });

  it('jam sah tidak dapat diisi (belum mulai atau lewat batas): tanpa tombol isi', () => {
    const tutup = { bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false };
    // Keadaan blok ditentukan jam yang digantikan, jam sah sendiri tidak bisa diisi.
    assert.equal(baris(blokNyata({ jam: [jam(1, tutup), jamGanti(2)] })).aksi, null);
    // Blok sudah selesai karena jam yang digantikan terisi, jam sah belum mulai.
    const b = blokNyata({
      keadaan: 'selesai', absensi_sudah_diisi: true,
      jam: [jamGanti(1, { absensi_sudah_diisi: true }), jam(2, tutup)], penggantian: { ...GANTI, jadwal_ids: ['j1'] },
    });
    const r = baris(b);
    assert.equal(r.aksi, 'Lihat isian', 'isian pengganti tetap dapat dilihat');
    assert.equal(r.tag.teks, 'Selesai');
    assert.equal(baris(blokNyata({ jam: [jam(1, tutup), jamGanti(2)], keadaan: 'akan_datang' })).aksi, null);
  });

  it('blok selesai tetapi jam sah menurut jam[] dapat diisi: tombol muncul', () => {
    const b = blokNyata({
      keadaan: 'selesai', absensi_sudah_diisi: true,
      jam: [jamGanti(1, { absensi_sudah_diisi: true }), jam(2)], penggantian: { ...GANTI, jadwal_ids: ['j1'] },
    });
    assert.equal(baris(b).aksi, 'Isi absensi');
  });

  it('guru tercatat izin: tanpa tombol isi', () => {
    assert.equal(baris(blokNyata({ izin_guru: true })).aksi, null);
  });
});

describe('dasbor: tetap seperti sebelumnya', () => {
  it('blok seluruhnya digantikan: tag Digantikan, Lihat isian bila ada isian, tanpa tombol isi bila kosong', () => {
    const seluruh = { ...GANTI, jadwal_ids: ['j1', 'j2'] };
    const kosong = baris(blokNyata({ jam: [jamGanti(1), jamGanti(2)], penggantian: seluruh }));
    assert.equal(kosong.tag.teks, 'Digantikan');
    assert.equal(kosong.aksi, null);
    assert.equal(kosong.ganti, 'Digantikan Bayu Nugraha, S.Pd.');
    const isi = baris(blokNyata({
      absensi_sudah_diisi: true, penggantian: seluruh,
      jam: [jamGanti(1, { absensi_sudah_diisi: true }), jamGanti(2, { absensi_sudah_diisi: true })],
    }));
    assert.equal(isi.aksi, 'Lihat isian');
    assert.equal(isi.tag.teks, 'Digantikan');
  });

  it('server lama (penggantian tanpa jadwal_ids) dan data meragukan: perilaku lama, tidak ada tombol isi', () => {
    const lama = { peran: 'DIGANTIKAN', kelompok_id: 'k1', pihak_lain: GANTI.pihak_lain };
    const kasus = [
      blokNyata({ penggantian: lama }),
      blokNyata({ penggantian: { ...lama, jadwal_ids: ['j2', 'jx'] } }),
      blokNyata({ penggantian: { ...lama, jadwal_ids: ['j2', 'j2'] } }),
      blokNyata({ penggantian: { ...lama, jadwal_ids: ['j2'] }, jam: undefined }),
      blokNyata({ penggantian: { ...lama, jadwal_ids: ['j2'] }, jam: [jamGanti(1), jamGanti(2)] }),
    ];
    kasus.forEach((b, i) => {
      const r = baris(b);
      assert.equal(r.tag.teks, 'Digantikan', `kasus ${i}`);
      assert.equal(r.aksi, null, `kasus ${i}`);
    });
    assert.equal(baris(blokNyata({ penggantian: lama, absensi_sudah_diisi: true })).aksi, 'Lihat isian');
  });

  it('tanpa penggantian dan peran PENGGANTI: tag dan tombol seperti biasa', () => {
    const polos = blokNyata({ penggantian: undefined, jam: [jam(1), jam(2)] });
    assert.equal(baris(polos).aksi, 'Isi absensi');
    assert.equal(baris(polos).tag.teks, 'Sedang berlangsung');
    assert.equal('ganti' in baris(polos), false);
    const pengganti = baris(blokNyata({ penggantian: { peran: 'PENGGANTI', kelompok_id: 'k', pihak_lain: GANTI.pihak_lain, jadwal_ids: ['j1', 'j2'] }, jam: [jam(1), jam(2)] }));
    assert.equal(pengganti.aksi, 'Isi absensi');
    assert.equal(pengganti.ganti, 'Menggantikan Bayu Nugraha, S.Pd.');
  });
});
