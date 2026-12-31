// Pratinjau kop: server mengirim `kop.pratinjau` (daftar baris teks) hasil `susunKop`, komit 00a2eb2.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { drafKop, susunKop } from './kopSekolah.js';
import { isianDariIdentitas } from './identitasSekolah.js';

const identitas = () => ({
  nama: 'SMA Contoh',
  alamat: 'Jalan Merdeka 1',
  wilayah: {
    provinsi: { kode: '11', nama: 'Aceh' },
    kabupaten_kota: { kode: '11.01', nama: 'Kabupaten Aceh Selatan' },
  },
  kode_pos: '23611',
  telepon: '0656123456',
  email_sekolah: 'info@contoh.sch.id',
  instansi_induk: 'Dinas Pendidikan Aceh',
  kepala_sekolah: { nama: null, nip: null },
  kop: { baris: null, versi: 1, pratinjau: ['DARI SERVER'] },
});

describe('susunKop (padanan server)', () => {
  it('tanpa baris khusus memakai instansi, nama huruf besar, alamat dari desa ke provinsi, lalu kontak', () => {
    assert.deepEqual(susunKop({ ...identitas(), wilayah: {
      provinsi: { nama: 'Aceh' }, kabupaten_kota: { nama: 'Aceh Selatan' },
      kecamatan: { nama: 'Bakongan' }, kelurahan_desa: { nama: 'Keude' },
    } }), [
      'Dinas Pendidikan Aceh',
      'SMA CONTOH',
      'Jalan Merdeka 1, Keude, Bakongan, Aceh Selatan, Aceh, 23611',
      'Telepon 0656123456 | Surel info@contoh.sch.id',
    ]);
  });

  it('bagian kosong dilewati', () => {
    assert.deepEqual(susunKop({ nama: 'sd', wilayah: {} }), ['SD']);
  });

  it('baris khusus menggantikan seluruh kop bawaan', () => {
    assert.deepEqual(susunKop({ ...identitas(), kop_baris: ['SATU', 'DUA'] }), ['SATU', 'DUA']);
  });
});

describe('drafKop', () => {
  const dasar = () => isianDariIdentitas(identitas());

  it('tanpa perubahan tidak ada draf, walau susunan lokal berbeda dari pratinjau server', () => {
    assert.equal(drafKop(identitas(), dasar(), dasar()), null);
  });

  it('perubahan yang memengaruhi kop menghasilkan baris belum tersimpan', () => {
    const isian = { ...dasar(), telepon: ' 0811111111 ', email_sekolah: 'BARU@contoh.id' };
    assert.equal(drafKop(identitas(), dasar(), isian).at(-1), 'Telepon 0811111111 | Surel baru@contoh.id');
  });

  it('wilayah yang baru dipilih langsung tampil dengan namanya', () => {
    const awal = dasar();
    const isian = { ...awal, wilayah: { ...awal.wilayah, kecamatan: { kode: '11.01.01', nama: 'Bakongan' } } };
    assert.match(drafKop(identitas(), awal, isian)[2], /Bakongan, Kabupaten Aceh Selatan, Aceh/);
  });

  it('perubahan yang tidak tampil di kop (NIP) tidak memunculkan draf', () => {
    assert.equal(drafKop(identitas(), dasar(), { ...dasar(), nip_kepala_sekolah: '198001012005012001' }), null);
  });

  it('mengosongkan baris khusus menampilkan kembali kop bawaan sebagai draf', () => {
    const berkop = { ...identitas(), kop: { baris: ['KHUSUS'], versi: 2, pratinjau: ['KHUSUS'] } };
    const awal = isianDariIdentitas(berkop);
    assert.equal(drafKop(berkop, awal, { ...awal, kop_baris: [] })[1], 'SMA CONTOH');
  });

  it('baris khusus yang masih kosong tidak ditampilkan sebagai baris', () => {
    assert.deepEqual(drafKop(identitas(), dasar(), { ...dasar(), kop_baris: ['A', '  '] }), ['A']);
  });
});
