// Pengurai dan aturan murni Arsip perangkat ajar (28.11), terpisah dari pengurai rekap (32.4).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adalahJalurUnduhAman } from '../../../utils/berkas.js';
import { saringJalurApi } from '../../../utils/telemetri/saring.js';
import {
  formatTersedia, galatDaftarPerangkat, jalurBerkasArsipPerangkat, kelompokPerSemesterPerangkat, labelTahunPerangkat,
  namaCadanganPerangkat, namaDariHeaderPerangkat, pesanGalatUnduhPerangkat, ruteBelumAda, tampilanStatus,
  tanggalUnggah, uraiArsipPerangkat,
} from './arsipPerangkat.js';
import { urlWordAsli } from '../../guru-lad/perangkat/perangkat.js';
import {
  daftar, DOK_KKTP, KKTP, MODUL, PROTA, SEM_GANJIL, SEM_GENAP, TA_AKTIF, TA_LALU,
} from './ujiArsipPerangkat.js';

const galatHttp = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers: {} } });

describe('uraiArsipPerangkat', () => {
  it('bentuk 28.11: tahun dengan aktif dan jumlah, dipilih di dalam data, dokumen siap tampil', () => {
    const hasil = uraiArsipPerangkat(daftar());
    assert.deepEqual(hasil.tahunAjaran, [
      { id: TA_AKTIF, nama: '2026/2027', aktif: true, jumlah: 3 },
      { id: TA_LALU, nama: '2025/2026', aktif: false, jumlah: 30 },
    ]);
    assert.equal(hasil.dipilih, TA_AKTIF);
    assert.deepEqual(hasil.dokumen[0], {
      dokumen_id: DOK_KKTP,
      semester: { id: SEM_GANJIL, label: 'Ganjil 2026/2027' },
      mapel: 'Akidah Akhlak',
      kelas: 'VII A',
      jenis: 'KKTP',
      status: 'disetujui',
      versi: 2,
      diunggah: '2026-12-22T09:00:00+07:00',
      pdf: { nama: 'kktp-akidah-vii.pdf', ukuran: 214302 },
      word: { nama: 'kktp-akidah-vii.docx', ukuran: 49302 },
    });
  });

  it('bentuk Arsip rekap (is_aktif, tahun_ajaran_dipilih di akar) tidak dibaca sebagai pilihan', () => {
    const hasil = uraiArsipPerangkat({
      tahun_ajaran: [{ id: TA_AKTIF, nama: '2026/2027', is_aktif: true }], tahun_ajaran_dipilih: TA_AKTIF, data: [],
    });
    assert.deepEqual(hasil, { tahunAjaran: [], dipilih: null, dokumen: [] });
  });

  it('null dan bidang hilang: mapel dan kelas "-", versi, tanggal, pdf, word null', () => {
    const [d] = uraiArsipPerangkat(daftar({
      dokumen: [{
        dokumen_id: 'x', semester: null, mapel: { id: null, nama: '' }, kelas: null, jenis: null, status: 'belum_unggah',
        versi_terakhir: null, diunggah_pada: null, pdf: null, word: { nama: '', ukuran: 1 },
      }],
    })).dokumen;
    assert.equal(d.mapel, '-');
    assert.equal(d.kelas, '-');
    assert.equal(d.jenis, 'Perangkat ajar');
    assert.equal(d.versi, null);
    assert.equal(d.diunggah, null);
    assert.equal(d.pdf, null);
    assert.equal(d.word, null);
    assert.deepEqual(formatTersedia(d), []);
  });

  it('`draf` (BE-F) diabaikan tanpa jatuh dan tidak menambah apa pun', () => {
    const draf = { versi: 1, diunggah_pada: '2026-12-28T09:05:00+07:00', pdf: { nama: 'prota.pdf', ukuran: 1 }, word: null };
    const [d] = uraiArsipPerangkat(daftar({
      dokumen: [{ ...PROTA, status: 'belum_unggah', versi_terakhir: null, diunggah_pada: null, pdf: null, draf }],
    })).dokumen;
    assert.equal('draf' in d, false);
    assert.deepEqual(formatTersedia(d), [], 'tidak ada tombol untuk draf');
  });

  it('bukan larik atau bukan objek tidak menjatuhkan: kosong dan dipilih null', () => {
    for (const badan of [null, undefined, 'teks', [], { data: null }, { data: [] }, { data: 'x' },
      { data: { tahun_ajaran: {}, dipilih: 5, dokumen: { 0: KKTP } } },
      { data: { tahun_ajaran: [null, 'x', { nama: 'tanpa id' }], dipilih: '', dokumen: [null, 3, { jenis: {} }] } }]) {
      assert.deepEqual(uraiArsipPerangkat(badan), { tahunAjaran: [], dipilih: null, dokumen: [] }, JSON.stringify(badan));
    }
  });

  it('kelompok per semester mengikuti urutan server', () => {
    const { dokumen } = uraiArsipPerangkat(daftar({ dokumen: [MODUL, KKTP, PROTA] }));
    const kelompok = kelompokPerSemesterPerangkat(dokumen);
    assert.deepEqual(kelompok.map((k) => [k.id, k.judul, k.dokumen.length]), [
      [SEM_GENAP, 'Genap 2026/2027', 1], [SEM_GANJIL, 'Ganjil 2026/2027', 2],
    ]);
  });
});

describe('tampilan', () => {
  it('status berbahasa Indonesia; status asing netral', () => {
    assert.deepEqual(
      ['belum_unggah', 'menunggu_validasi', 'perlu_revisi', 'disetujui'].map((s) => tampilanStatus(s).label),
      ['Belum diunggah', 'Menunggu validasi', 'Perlu revisi', 'Disetujui'],
    );
    for (const asing of ['diarsipkan', null, undefined, 'toString', '__proto__']) {
      assert.deepEqual(tampilanStatus(asing), { label: 'Status lain', warna: 'default' }, String(asing));
    }
  });

  it('tanggal saja dari ISO server tanpa geser zona; tidak sah = null', () => {
    assert.equal(tanggalUnggah('2026-12-22T09:00:00+07:00'), '22 Desember 2026');
    assert.equal(tanggalUnggah('2026-12-31T23:30:00+07:00'), '31 Desember 2026');
    assert.equal(tanggalUnggah('2027-01-01T00:30:00+07:00'), '1 Januari 2027');
    assert.equal(tanggalUnggah('2026-02-30T00:00:00Z'), null);
    for (const salah of [null, '', 'kemarin', '22-12-2026', 1_700_000_000_000]) assert.equal(tanggalUnggah(salah), null);
  });

  it('label tahun memuat nama, aktif, dan jumlah', () => {
    assert.equal(labelTahunPerangkat({ nama: '2026/2027', aktif: true, jumlah: 0 }), '2026/2027 (Aktif), 0 dokumen');
    assert.equal(labelTahunPerangkat({ nama: '2025/2026', aktif: false, jumlah: null }), '2025/2026');
  });
});

describe('jalur unduhan', () => {
  it('PDF dan Word dengan versi eksplisit, lolos pagar jalur, id dikodekan', () => {
    const pdf = jalurBerkasArsipPerangkat(DOK_KKTP, 2, 'pdf');
    assert.equal(pdf, `/api/v1/guru/perangkat-ajar/arsip/${DOK_KKTP}/pdf?versi=2`);
    assert.equal(jalurBerkasArsipPerangkat(DOK_KKTP, 2, 'word'), `/api/v1/guru/perangkat-ajar/arsip/${DOK_KKTP}/word?versi=2`);
    assert.equal(adalahJalurUnduhAman(pdf), true);
    assert.equal(adalahJalurUnduhAman(jalurBerkasArsipPerangkat('..', 1, 'pdf')), false);
    assert.equal(jalurBerkasArsipPerangkat('../a?b', 1, 'pdf'), '/api/v1/guru/perangkat-ajar/arsip/..%2Fa%3Fb/pdf?versi=1');
    assert.equal(jalurBerkasArsipPerangkat(DOK_KKTP, 2, 'zip'), null);
    assert.equal(jalurBerkasArsipPerangkat(DOK_KKTP, null, 'pdf'), null);
  });

  it('pembangun Word LAD memakai jalur yang sama (tanpa salinan logika)', () => {
    assert.equal(urlWordAsli({ dokumen_id: DOK_KKTP, versi: 2 }), jalurBerkasArsipPerangkat(DOK_KKTP, 2, 'word'));
  });

  it('PDF hanya bila pdf dan versi ada; Word hanya bila word ada', () => {
    const [kktp, prota] = uraiArsipPerangkat(daftar()).dokumen;
    assert.deepEqual(formatTersedia(kktp).map((f) => f.kunci), ['pdf', 'word']);
    assert.deepEqual(formatTersedia(prota).map((f) => f.kunci), ['pdf']);
    assert.deepEqual(formatTersedia({ ...kktp, versi: null }).map((f) => f.kunci), []);
    assert.deepEqual(formatTersedia({ ...kktp, pdf: null }).map((f) => f.kunci), ['word']);
  });

  it('nama cadangan v<versi>-<nama>, dibersihkan; Content-Disposition harus sesuai formatnya', () => {
    const [kktp] = uraiArsipPerangkat(daftar()).dokumen;
    assert.equal(namaCadanganPerangkat(kktp, 'pdf'), 'v2-kktp-akidah-vii.pdf');
    const jahat = namaCadanganPerangkat({ ...kktp, word: { nama: '../../a.docx' } }, 'word');
    assert.doesNotMatch(jahat, /[/\\]|\.\./);
    assert.match(jahat, /^v2-.*a\.docx$/);
    const pdf = namaDariHeaderPerangkat('pdf');
    const word = namaDariHeaderPerangkat('word');
    const h = (nama) => ({ 'content-disposition': `attachment; filename="${nama}"` });
    assert.equal(pdf(h('v2-kktp.pdf')), 'v2-kktp.pdf');
    assert.equal(pdf(h('v2-kktp.docx')), null);
    assert.equal(word(h('v2-kktp.docx')), 'v2-kktp.docx');
    assert.equal(word(h('v2-kktp.pdf')), null);
    assert.equal(word(h('v2-kktp.docx.html')), null);
    assert.equal(word(undefined), null);
  });

  it('telemetri: jalur unduhan dan daftar tidak membawa id dokumen atau tahun', () => {
    assert.equal(
      saringJalurApi(`/api/v1/guru/perangkat-ajar/arsip/${DOK_KKTP}/word?versi=2`),
      '/api/v1/guru/perangkat-ajar/arsip/:id/:id',
    );
    assert.equal(saringJalurApi(`/api/v1/guru/perangkat-ajar/arsip?tahun_ajaran_id=${TA_AKTIF}`), '/api/v1/guru/perangkat-ajar/arsip');
  });
});

describe('galat', () => {
  it('daftar: 403, 404 tahun berkode, 400 berkode, jaringan, umum', () => {
    assert.deepEqual(galatDaftarPerangkat(galatHttp(403, { msg: 'Akses ditolak' })), { jenis: 'ditolak', pesan: 'Akses ditolak' });
    assert.equal(galatDaftarPerangkat(galatHttp(404, { msg: 'Dokumen tidak ditemukan', kode: 'TIDAK_DITEMUKAN' })).jenis, 'tahun');
    assert.deepEqual(
      galatDaftarPerangkat(galatHttp(400, { message: 'ID tidak valid.', msg: 'ID tidak valid.', kode: 'PARAMETER_ID_TIDAK_VALID' })),
      { jenis: 'parameter', pesan: 'ID tidak valid.' },
    );
    assert.match(galatDaftarPerangkat(new Error('Network Error')).pesan, /Gagal terhubung/);
    assert.equal(galatDaftarPerangkat(galatHttp(500, { msg: 'Internal Server Error' })).pesan, 'Daftar perangkat ajar gagal dimuat.');
  });

  it('rute belum terpasang hanya 404 tanpa kode', () => {
    assert.equal(ruteBelumAda(galatHttp(404, { error: 'Endpoint not found' })), true);
    assert.equal(ruteBelumAda(galatHttp(404, { msg: 'Tidak ada' })), true);
    assert.equal(ruteBelumAda(galatHttp(404, '<html></html>')), true);
    assert.equal(ruteBelumAda(galatHttp(404, { msg: 'Dokumen tidak ditemukan', kode: 'TIDAK_DITEMUKAN' })), false);
    assert.equal(ruteBelumAda(galatHttp(400, {})), false);
  });

  it('unduhan: 404, 502, pesan server lain, dan bawaan', () => {
    assert.match(pesanGalatUnduhPerangkat({ status: 404, kode: 'TIDAK_DITEMUKAN', pesan: 'Dokumen tidak ditemukan' }), /^Berkas tidak ditemukan\. Muat ulang daftar arsip/);
    assert.match(pesanGalatUnduhPerangkat({ status: 502, kode: 'PENYIMPANAN_GAGAL', pesan: 'x' }), /Coba lagi nanti\.$/);
    assert.equal(pesanGalatUnduhPerangkat({ status: 403, kode: null, pesan: 'Akses ditolak' }), 'Akses ditolak');
    assert.equal(pesanGalatUnduhPerangkat({ status: 500, kode: null, pesan: 'Internal Server Error' }), 'Berkas gagal diunduh. Coba lagi.');
  });
});
