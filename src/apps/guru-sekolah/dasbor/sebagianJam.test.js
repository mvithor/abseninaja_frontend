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

// Temuan ulasan B2 (Sedang 2): `bisa_diisi_absensi` dan `bisa_diisi_jurnal` terpisah tidak boleh membuka tombol untuk
// bagian yang tidak dapat diisi.
describe('dasbor: bagian absensi dan jurnal jam sah dinilai terpisah', () => {
  const tanpa = { bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false };
  const sah = (lain) => jam(1, { ...tanpa, ...lain });

  it('kasus A: absensi terisi, hanya bisa_diisi_absensi true: tidak ada "Isi jurnal", tombol mengikuti jam[]', () => {
    const b = blokNyata({
      keadaan: 'tertutup', absensi_sudah_diisi: true,
      jam: [sah({ absensi_sudah_diisi: true, bisa_diisi_absensi: true }), jamGanti(2)],
    });
    const r = baris(b);
    assert.notEqual(r.aksi, 'Isi jurnal');
    assert.notEqual(r.aksi, 'Isi absensi');
    assert.equal(r.aksi, 'Ubah isian');
    assert.equal(r.tag.teks, 'Tertutup');
  });

  it('kasus A pada keadaan dapat_diisi: jurnal tidak dapat diisi, jadi bukan "Isi jurnal"', () => {
    const b = blokNyata({
      keadaan: 'dapat_diisi', absensi_sudah_diisi: true,
      jam: [sah({ absensi_sudah_diisi: true, bisa_diisi_absensi: true }), jamGanti(2)],
    });
    assert.equal(baris(b).aksi, 'Ubah isian');
  });

  it('kasus B: kosong, hanya bisa_diisi_jurnal true: "Isi jurnal", tidak ada "Isi absensi"', () => {
    const b = blokNyata({ keadaan: 'tertutup', jam: [sah({ bisa_diisi_jurnal: true }), jamGanti(2)] });
    const r = baris(b);
    assert.equal(r.aksi, 'Isi jurnal');
    assert.equal(r.tag.teks, 'Sedang berlangsung');
  });

  it('hanya bisa_diisi_absensi true dan kosong: "Isi absensi" bahkan saat blok tertutup', () => {
    const b = blokNyata({ keadaan: 'tertutup', jam: [sah({ bisa_diisi_absensi: true }), jamGanti(2)] });
    assert.equal(baris(b).aksi, 'Isi absensi');
  });

  it('blok tanpa penggantian tetap persis: "Isi absensi" dan "Isi jurnal" tidak menunggu jam[]', () => {
    const polos = (lain) => blokNyata({ penggantian: undefined, jam: [jam(1, lain), jam(2, lain)] });
    assert.equal(baris(polos(tanpa)).aksi, 'Isi absensi');
    assert.equal(baris(blokNyata({ penggantian: undefined, absensi_sudah_diisi: true, jam: [jam(1, tanpa), jam(2, tanpa)] })).aksi, 'Isi jurnal');
  });

  it('blok seluruhnya digantikan tetap persis walau jam[] memuat bisa_diisi_*', () => {
    const b = blokNyata({
      jam: [jamGanti(1, { bisa_diisi_absensi: true }), jamGanti(2)], penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2'] },
    });
    const r = baris(b);
    assert.equal(r.aksi, null);
    assert.equal(r.tag.teks, 'Digantikan');
  });
});

// Temuan ulasan B2 (Sedang 4): tag selaras dengan tombol.
describe('dasbor: tag blok sebagian selaras dengan tombol', () => {
  const tutup = { bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false };

  it('blok selesai karena jam digantikan terisi, jam sah kosong dan dapat diisi: tombol Isi absensi dengan tag Sedang berlangsung', () => {
    const b = blokNyata({
      keadaan: 'selesai', absensi_sudah_diisi: true,
      jam: [jamGanti(1, { absensi_sudah_diisi: true }), jam(2)], penggantian: { ...GANTI, jadwal_ids: ['j1'] },
    });
    const r = baris(b);
    assert.equal(r.aksi, 'Isi absensi');
    assert.equal(r.tag.teks, 'Sedang berlangsung');
  });

  it('perlu dilengkapi tetapi tidak ada yang dapat dikerjakan pada jam sah: tanpa tombol dan tag bukan "Perlu dilengkapi"', () => {
    const b = blokNyata({ keadaan: 'terlewat_boleh_dilengkapi', jam: [jam(1, tutup), jamGanti(2)] });
    const r = baris(b);
    assert.equal(r.aksi, null);
    assert.notEqual(r.tag.teks, 'Perlu dilengkapi');
    assert.equal(r.tag.teks, 'Tertutup');
  });

  it('blok sebagian hanya baca karena jam sah belum mulai dan jam digantikan terisi: "Lihat isian" dengan tag Selesai (seperti sebelumnya)', () => {
    const b = blokNyata({
      keadaan: 'selesai', absensi_sudah_diisi: true,
      jam: [jamGanti(1, { absensi_sudah_diisi: true }), jam(2, tutup)], penggantian: { ...GANTI, jadwal_ids: ['j1'] },
    });
    const r = baris(b);
    assert.equal(r.aksi, 'Lihat isian');
    assert.equal(r.tag.teks, 'Selesai');
  });

  it('blok terlewat dan jam sah masih dapat dilengkapi: tag Perlu dilengkapi bersama tombol', () => {
    const b = blokNyata({ keadaan: 'terlewat_boleh_dilengkapi' });
    const r = baris(b);
    assert.equal(r.aksi, 'Isi absensi');
    assert.equal(r.tag.teks, 'Perlu dilengkapi');
  });

  it('tanpa penggantian dan blok seluruhnya digantikan: tag persis seperti sebelumnya', () => {
    assert.equal(baris(blokNyata({ penggantian: undefined, keadaan: 'selesai', jam: [jam(1, tutup), jam(2, tutup)] })).tag.teks, 'Selesai');
    assert.equal(baris(blokNyata({ penggantian: undefined, keadaan: 'terlewat_boleh_dilengkapi', jam: [jam(1, tutup), jam(2, tutup)] })).tag.teks, 'Perlu dilengkapi');
    const seluruh = blokNyata({ keadaan: 'selesai', jam: [jamGanti(1), jamGanti(2)], penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2'] } });
    assert.equal(baris(seluruh).tag.teks, 'Digantikan');
  });
});

// Temuan peramban B2 ulang #3: tag tidak boleh menyiratkan jam sah dapat diisi, atau sudah tutup, bila belum mulai.
describe('dasbor: tag bila jam sah belum mulai', () => {
  const tutup = { bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false };

  it('blok berjalan karena jam digantikan (J1), jam sah J2 belum mulai: tanpa tombol, tag Akan datang', () => {
    const b = blokNyata({
      keadaan: 'dapat_diisi', jam: [jamGanti(1), jam(2, tutup)], penggantian: { ...GANTI, jadwal_ids: ['j1'] },
    });
    const r = baris(b);
    assert.equal(r.aksi, null);
    assert.equal(r.tag.teks, 'Akan datang');
    assert.equal(r.ganti, 'Digantikan Bayu Nugraha, S.Pd. pada jam ke 1');
  });

  it('jam sah mendahului jam digantikan yang sedang berjalan dan sudah tutup: tetap Tertutup', () => {
    const b = blokNyata({ keadaan: 'dapat_diisi', jam: [jam(1, tutup), jamGanti(2)] });
    const r = baris(b);
    assert.equal(r.aksi, null);
    assert.equal(r.tag.teks, 'Tertutup');
  });

  // Ulasan B2b (Sedang 3): "Akan datang" tidak pernah tampil bersama tombol, dan hanya untuk jam sah yang benar-benar kosong
  // dan terletak sesudah seluruh jam digantikan.
  const penuh = { absensi_sudah_diisi: true, jurnal_id: 'u2' };
  const tiga = (lain) => blokNyata({ keadaan: 'dapat_diisi', jadwal_ids: ['j1', 'j2', 'j3'], jumlah_jam: 3, ...lain });

  it('kasus A: J1 digantikan, J2 terisi penuh, J3 kosong belum mulai: Ubah isian, bukan Akan datang', () => {
    const r = baris(tiga({
      absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jam: [jamGanti(1), jam(2, { ...tutup, ...penuh }), jam(3, tutup)],
      penggantian: { ...GANTI, jadwal_ids: ['j1'] },
    }));
    assert.equal(r.aksi, 'Ubah isian');
    assert.notEqual(r.tag.teks, 'Akan datang');
  });

  it('kasus B: J1 sah terisi penuh, J2 digantikan, J3 sah kosong: Ubah isian, bukan Akan datang', () => {
    const r = baris(tiga({
      absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jam: [jam(1, { ...tutup, ...penuh }), jamGanti(2), jam(3, tutup)],
      penggantian: { ...GANTI, jadwal_ids: ['j2'] },
    }));
    assert.equal(r.aksi, 'Ubah isian');
    assert.notEqual(r.tag.teks, 'Akan datang');
  });

  it('kasus C: jam sah satu-satunya sudah berjurnal (jam bukan KBM): Ubah isian, bukan Akan datang', () => {
    const r = baris(blokNyata({
      jurnal_sudah_diisi: true, jurnal_id: 'u2', jam: [jamGanti(1), jam(2, { ...tutup, jurnal_id: 'u2' })],
      penggantian: { ...GANTI, jadwal_ids: ['j1'] },
    }));
    assert.equal(r.aksi, 'Ubah isian');
    assert.notEqual(r.tag.teks, 'Akan datang');
  });

  it('kasus D: jam digantikan terisi pengganti, jam sah kosong belum mulai: Lihat isian, bukan Akan datang', () => {
    const r = baris(blokNyata({
      absensi_sudah_diisi: true, jam: [jamGanti(1, { absensi_sudah_diisi: true }), jam(2, tutup)], penggantian: { ...GANTI, jadwal_ids: ['j1'] },
    }));
    assert.equal(r.aksi, 'Lihat isian');
    assert.notEqual(r.tag.teks, 'Akan datang');
  });

  it('kasus E: jam sah diapit jam digantikan: tidak dapat dipastikan belum mulai, tetap Tertutup', () => {
    const r = baris(tiga({ jam: [jamGanti(1), jam(2, tutup), jamGanti(3)], penggantian: { ...GANTI, jadwal_ids: ['j1', 'j3'] } }));
    assert.equal(r.aksi, null);
    assert.equal(r.tag.teks, 'Tertutup');
  });

  it('J3 sah sesudah J1 dan J2 digantikan, belum mulai: Akan datang tanpa tombol', () => {
    const r = baris(tiga({ jam: [jamGanti(1), jamGanti(2), jam(3, tutup)], penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2'] } }));
    assert.equal(r.aksi, null);
    assert.equal(r.tag.teks, 'Akan datang');
  });

  it('blok tanpa penggantian dan blok seluruhnya digantikan: tag tidak berubah', () => {
    assert.equal(baris(blokNyata({ penggantian: undefined, keadaan: 'dapat_diisi', jam: [jam(1, tutup), jam(2, tutup)] })).tag.teks, 'Sedang berlangsung');
    const seluruh = blokNyata({ keadaan: 'dapat_diisi', jam: [jamGanti(1), jamGanti(2)], penggantian: { ...GANTI, jadwal_ids: ['j1', 'j2'] } });
    assert.equal(baris(seluruh).tag.teks, 'Digantikan');
  });
});

// Ulasan B2b (Ringan 5): "Perlu dilengkapi" tidak dipertahankan bila tidak ada jam sah yang perlu dan boleh diisi.
describe('dasbor: terlewat tanpa jam sah yang perlu dilengkapi', () => {
  it('jam sah terisi penuh: Selesai dengan Ubah isian, bukan Perlu dilengkapi', () => {
    const b = blokNyata({
      keadaan: 'terlewat_boleh_dilengkapi', absensi_sudah_diisi: true, jurnal_sudah_diisi: true, jurnal_id: 'u1',
      jam: [jam(1, { absensi_sudah_diisi: true, jurnal_id: 'u1' }), jamGanti(2)],
    });
    const r = baris(b);
    assert.equal(r.aksi, 'Ubah isian');
    assert.equal(r.tag.teks, 'Selesai');
  });

  it('sisanya tidak dapat diisi: Tertutup; yang masih dapat dilengkapi tetap Perlu dilengkapi', () => {
    const b = blokNyata({
      keadaan: 'terlewat_boleh_dilengkapi', absensi_sudah_diisi: true,
      jam: [jam(1, { absensi_sudah_diisi: true, bisa_diisi: false, bisa_diisi_absensi: false, bisa_diisi_jurnal: false }), jamGanti(2)],
    });
    assert.equal(baris(b).tag.teks, 'Tertutup');
    assert.equal(baris(blokNyata({ keadaan: 'terlewat_boleh_dilengkapi' })).tag.teks, 'Perlu dilengkapi');
  });
});
