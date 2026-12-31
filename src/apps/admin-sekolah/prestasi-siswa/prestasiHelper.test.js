import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import {
  BATAS_UNGGAH_PRESTASI,
  MAKS_SERTAKAN_SISWA,
  bangunFormDataPrestasiMadrasah,
  bangunFormDataPrestasiSiswa,
  bisaPratinjauGambarLokal,
  evaluasiPemilihanBerkasPrestasi,
  formatTanggalLokal,
  gabungkanOpsiSiswa,
  harusGantiFormDenganGalatDropdown,
  hitungHapusSiswaIds,
  parseTanggalLokal,
  simpanOpsiSiswaTerpilih,
  susunParameterSertakan,
  susunSertakanAnggotaAwal,
  turunkanPilihanSiswa,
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

describe('evaluasiPemilihanBerkasPrestasi (W-2)', () => {
  it('menandai bersihkanGalat saat berkas sah dipilih setelah galat sebelumnya', () => {
    const ditolak = evaluasiPemilihanBerkasPrestasi({
      fieldName: 'bukti_sertifikat',
      file: { name: 'virus.exe', type: 'application/x-msdownload', size: 100 },
    });
    assert.equal(ditolak.valid, false);
    assert.equal(ditolak.file, null);
    assert.equal(ditolak.bersihkanGalat, false);
    assert.ok(ditolak.pesan.length > 0);

    const berkasSah = { name: 'sertifikat.pdf', type: 'application/pdf', size: 2048 };
    const diterima = evaluasiPemilihanBerkasPrestasi({
      fieldName: 'bukti_sertifikat',
      file: berkasSah,
    });
    assert.equal(diterima.valid, true);
    assert.equal(diterima.file, berkasSah);
    assert.equal(diterima.pesan, '');
    assert.equal(diterima.bersihkanGalat, true);
  });

  it('menandai bersihkanGalat saat foto kegiatan sah dipilih atau input dikosongkan', () => {
    const fotoSah = { name: 'kegiatan.png', type: 'image/png', size: 4096 };
    const diterima = evaluasiPemilihanBerkasPrestasi({
      fieldName: 'foto_kegiatan',
      file: fotoSah,
    });
    assert.equal(diterima.valid, true);
    assert.equal(diterima.file, fotoSah);
    assert.equal(diterima.bersihkanGalat, true);

    const kosong = evaluasiPemilihanBerkasPrestasi({
      fieldName: 'foto_kegiatan',
      file: null,
    });
    assert.equal(kosong.valid, true);
    assert.equal(kosong.file, null);
    assert.equal(kosong.bersihkanGalat, true);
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
  it('susunSertakanAnggotaAwal hanya mengambil anggota awal agar kunci kueri tidak berubah saat pengguna memilih', () => {
    const anggotaAwal = [
      { siswa_id: 'a1', nama_siswa: 'Ani' },
      { siswa_id: 'z9', nama_siswa: 'Zaki', tidak_lagi_di_kelas: true },
    ];
    assert.equal(susunSertakanAnggotaAwal(anggotaAwal), 'a1,z9');
    assert.equal(susunSertakanAnggotaAwal([]), '');
  });

  it('turunkanPilihanSiswa mempertahankan seluruh siswa_ids walau dropdown kosong, tertunda, atau gagal', () => {
    const anggotaAwal = [
      { siswa_id: 'a1', nama_siswa: 'Ani' },
      { siswa_id: 'z9', nama_siswa: 'Zaki', tidak_lagi_di_kelas: true },
    ];
    const opsiBudi = { id: 'b2', User: { name: 'Budi' }, Kelas: { nama_kelas: 'XI A' } };
    const opsiTersimpan = simpanOpsiSiswaTerpilih([], [opsiBudi]);

    // Skenario B1 Bukti 2: tambah Budi, kueri dropdown kosong/tertunda, hapus Ani -> Budi dan Zaki tetap terjaga.
    const opsiGabunganSaatKosong = gabungkanOpsiSiswa([], anggotaAwal, opsiTersimpan);
    const pilihan = turunkanPilihanSiswa(['b2', 'z9'], opsiGabunganSaatKosong, anggotaAwal, opsiTersimpan);

    assert.deepEqual(pilihan.map((item) => item.id), ['b2', 'z9']);
    assert.equal(pilihan[0].User.name, 'Budi');
    assert.equal(pilihan[1].User.name, 'Zaki');
    assert.equal(pilihan[1].tidak_lagi_di_kelas, true);

    // ID baru yang belum ada di mana pun tetap tidak terbuang dari pilihan turunan.
    const pilihanFallback = turunkanPilihanSiswa(['x99'], [], [], []);
    assert.deepEqual(pilihanFallback.map((item) => item.id), ['x99']);
  });

  it('harusGantiFormDenganGalatDropdown tidak mengganti form bila opsi pernah tersedia', () => {
    assert.equal(
      harusGantiFormDenganGalatDropdown({
        isSiswaError: true,
        isEkskulError: false,
        pernahAdaOpsiSiswa: true,
        pernahAdaOpsiEkskul: true,
      }),
      false
    );
    assert.equal(
      harusGantiFormDenganGalatDropdown({
        isSiswaError: false,
        isEkskulError: true,
        pernahAdaOpsiSiswa: true,
        pernahAdaOpsiEkskul: true,
      }),
      false
    );
    assert.equal(
      harusGantiFormDenganGalatDropdown({
        isSiswaError: true,
        isEkskulError: false,
        pernahAdaOpsiSiswa: false,
        pernahAdaOpsiEkskul: true,
      }),
      true
    );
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
        // Meniru keluaran DatePicker: tengah malam pada kalender LOKAL, bukan 00.00 UTC (yang di New York jatuh pada 16 Agustus).
        // Kasus lintas zona ada terpisah pada uji 'formatTanggalLokal ... TZ=Asia/Jakarta' di bawah.
        tanggal_pencapaian: new Date(2026, 7, 17),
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

  it('formatTanggalLokal tidak memundurkan tanggal DatePicker sehari pada TZ=Asia/Jakarta (L6)', () => {
    const tanggalLokal = new Date(2026, 2, 10);
    assert.equal(formatTanggalLokal(tanggalLokal), '2026-03-10');
    assert.equal(formatTanggalLokal(parseTanggalLokal('2026-03-10')), '2026-03-10');
    assert.equal(formatTanggalLokal(new Date(2026, 0, 1)), '2026-01-01');

    const jalurHelper = pathToFileURL(
      path.join(path.dirname(fileURLToPath(import.meta.url)), 'prestasiHelper.js')
    ).href;
    const skrip = `
      import { formatTanggalLokal, bangunFormDataPrestasiSiswa, bangunFormDataPrestasiMadrasah } from ${JSON.stringify(jalurHelper)};
      const d = new Date(2026, 2, 10);
      const fdSiswa = bangunFormDataPrestasiSiswa({ data: { nama_prestasi: 'A', penyelenggara: 'B', tanggal_pencapaian: d }, siswaIds: ['s1'] });
      const fdMadrasah = bangunFormDataPrestasiMadrasah({ data: { nama_prestasi: 'A', penyelenggara: 'B', tanggal_pencapaian: new Date(2026, 0, 1) } });
      process.stdout.write(JSON.stringify({
        langsung: formatTanggalLokal(d),
        siswa: fdSiswa.get('tanggal_pencapaian'),
        madrasah: fdMadrasah.get('tanggal_pencapaian'),
      }));
    `;
    const keluaran = execFileSync(process.execPath, ['--input-type=module', '-e', skrip], {
      env: { ...process.env, TZ: 'Asia/Jakarta' },
      encoding: 'utf8',
    });
    assert.deepEqual(JSON.parse(keluaran), {
      langsung: '2026-03-10',
      siswa: '2026-03-10',
      madrasah: '2026-01-01',
    });
  });
});
