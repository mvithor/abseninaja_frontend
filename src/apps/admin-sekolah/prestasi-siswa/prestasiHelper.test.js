import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_UNGGAH_PRESTASI,
  MAKS_SERTAKAN_SISWA,
  bangunFormDataPrestasiMadrasah,
  bangunFormDataPrestasiSiswa,
  bisaPratinjauGambarLokal,
  gabungkanOpsiSiswa,
  hitungHapusSiswaIds,
  susunParameterSertakan,
  validasiBerkasFotoPrestasi,
  validasiBerkasPrestasiGabungan,
  validasiBerkasSertifikatPrestasi,
} from './prestasiHelper.js';

describe('validasiBerkasSertifikatPrestasi dan validasiBerkasFotoPrestasi', () => {
  it('menerima sertifikat PDF hingga 9.961.472 byte dan menolak di atasnya', () => {
    const tepat = validasiBerkasSertifikatPrestasi({
      name: 'sertifikat.pdf',
      type: 'application/pdf',
      size: 9_961_472,
    });
    assert.equal(tepat.valid, true);

    const lebih = validasiBerkasSertifikatPrestasi({
      name: 'sertifikat.pdf',
      type: 'application/pdf',
      size: 9_961_473,
    });
    assert.equal(lebih.valid, false);
    assert.equal(lebih.galat[0].kode, 'UKURAN_MELEBIHI_BATAS');
  });

  it('menerima sertifikat berupa gambar (JPEG/PNG/WebP/HEIC) hingga 12 MiB', () => {
    const jpg = validasiBerkasSertifikatPrestasi({
      name: 'piagam.jpg',
      type: 'image/jpeg',
      size: BATAS_UNGGAH_PRESTASI.gambarByte,
    });
    assert.equal(jpg.valid, true);

    const heic = validasiBerkasSertifikatPrestasi({
      name: 'piagam.HEIC',
      type: '',
      size: 2_000_000,
    });
    assert.equal(heic.valid, true);

    const lebih = validasiBerkasSertifikatPrestasi({
      name: 'piagam.png',
      type: 'image/png',
      size: BATAS_UNGGAH_PRESTASI.gambarByte + 1,
    });
    assert.equal(lebih.valid, false);
  });

  it('menolak sertifikat DOCX dan menolak foto kegiatan PDF', () => {
    const docx = validasiBerkasSertifikatPrestasi({
      name: 'piagam.docx',
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: 1000,
    });
    assert.equal(docx.valid, false);

    const pdfFoto = validasiBerkasFotoPrestasi({
      name: 'kegiatan.pdf',
      type: 'application/pdf',
      size: 1000,
    });
    assert.equal(pdfFoto.valid, false);
  });

  it('mengenali HEIC lewat ekstensi tetapi tidak mempratinjau lokal', () => {
    assert.equal(bisaPratinjauGambarLokal({ name: 'foto.heic', type: '' }), false);
    assert.equal(bisaPratinjauGambarLokal({ name: 'foto.heif', type: 'image/heif' }), false);
    assert.equal(bisaPratinjauGambarLokal({ name: 'foto.jpg', type: 'image/jpeg' }), true);
    assert.equal(bisaPratinjauGambarLokal({ name: 'foto.webp', type: '' }), true);
  });

  it('memvalidasi gabungan sertifikat dan foto kegiatan terhadap batas masing-masing', () => {
    const ok = validasiBerkasPrestasiGabungan({
      buktiSertifikat: { name: 'a.pdf', type: 'application/pdf', size: 9_961_472 },
      fotoKegiatan: { name: 'b.heic', type: '', size: 12 * 1024 * 1024 },
    });
    assert.equal(ok.valid, true);
  });
});

describe('susunParameterSertakan', () => {
  it('menggabungkan ID unik dalam CSV dan membatasi maksimal 200', () => {
    assert.equal(susunParameterSertakan([]), '');
    assert.equal(susunParameterSertakan([' id-1 ', 'id-2', 'id-1', '']), 'id-1,id-2');

    const banyak = Array.from({ length: 250 }, (_, i) => `uuid-${i}`);
    const hasil = susunParameterSertakan(banyak).split(',');
    assert.equal(hasil.length, MAKS_SERTAKAN_SISWA);
  });
});

describe('hitungHapusSiswaIds dan gabungkanOpsiSiswa', () => {
  it('hanya mengembalikan anggota awal tidak aktif yang dihapus dari pilihan', () => {
    const anggotaAwal = [
      { siswa_id: 'aktif-1', nama_siswa: 'Ani' },
      { siswa_id: 'nonaktif-1', nama_siswa: 'Budi', tidak_lagi_di_kelas: true },
      { siswa_id: 'nonaktif-2', nama_siswa: 'Citra', tidak_lagi_di_kelas: true },
    ];

    assert.deepEqual(
      hitungHapusSiswaIds(anggotaAwal, ['nonaktif-1', 'baru-1']),
      ['nonaktif-2']
    );
    assert.deepEqual(
      hitungHapusSiswaIds(anggotaAwal, ['aktif-1', 'nonaktif-1', 'nonaktif-2']),
      []
    );
  });

  it('menggabungkan anggota awal yang belum ada di dropdown siswa', () => {
    const gabungan = gabungkanOpsiSiswa(
      [{ id: 'aktif-1', User: { name: 'Ani' } }],
      [
        { siswa_id: 'aktif-1', nama_siswa: 'Ani' },
        { siswa_id: 'nonaktif-1', nama_siswa: 'Budi', tidak_lagi_di_kelas: true },
      ]
    );
    assert.equal(gabungan.length, 2);
    assert.equal(gabungan[1].id, 'nonaktif-1');
    assert.equal(gabungan[1].tidak_lagi_di_kelas, true);
  });
});

describe('bangunFormDataPrestasiSiswa dan bangunFormDataPrestasiMadrasah', () => {
  it('tidak mengirim hapus_siswa_ids bila kosong atau pada mode tambah', () => {
    const fdTambah = bangunFormDataPrestasiSiswa({
      data: { nama_prestasi: 'Olimpiade', penyelenggara: 'Kemenag' },
      siswaIds: ['s-1'],
      anggotaAwal: [{ siswa_id: 's-lama', tidak_lagi_di_kelas: true }],
      adalahEdit: false,
    });
    assert.equal(fdTambah.has('hapus_siswa_ids'), false);

    const fdEditTetap = bangunFormDataPrestasiSiswa({
      data: { nama_prestasi: 'Olimpiade', penyelenggara: 'Kemenag' },
      siswaIds: ['s-lama'],
      anggotaAwal: [{ siswa_id: 's-lama', tidak_lagi_di_kelas: true }],
      adalahEdit: true,
    });
    assert.equal(fdEditTetap.has('hapus_siswa_ids'), false);
  });

  it('mengirim hapus_siswa_ids saat anggota tidak aktif dihapus pada mode edit', () => {
    const fdEditHapus = bangunFormDataPrestasiSiswa({
      data: {
        nama_prestasi: ' Olimpiade ',
        jenis_peserta: 'INDIVIDU',
        penyelenggara: ' Kemenag ',
        tanggal_pencapaian: new Date('2026-08-17T00:00:00.000Z'),
      },
      siswaIds: ['s-baru'],
      anggotaAwal: [{ siswa_id: 's-lama', tidak_lagi_di_kelas: true }],
      adalahEdit: true,
    });
    assert.equal(fdEditHapus.get('nama_prestasi'), 'Olimpiade');
    assert.equal(fdEditHapus.get('tanggal_pencapaian'), '2026-08-17');
    assert.equal(fdEditHapus.get('siswa_ids'), JSON.stringify(['s-baru']));
    assert.equal(fdEditHapus.get('hapus_siswa_ids'), JSON.stringify(['s-lama']));
  });

  it('membangun FormData prestasi madrasah dengan benar', () => {
    const fd = bangunFormDataPrestasiMadrasah({
      data: {
        nama_prestasi: ' Juara 1 ',
        penyelenggara: ' Kemenag ',
        tanggal_pencapaian: '2026-05-01',
      },
    });
    assert.equal(fd.get('nama_prestasi'), 'Juara 1');
    assert.equal(fd.get('tanggal_pencapaian'), '2026-05-01');
  });
});
