// Kantin di portal orang tua: batas harian (null, 0, dan nominal tidak boleh tertukar), saringan riwayat menurut zona
// sekolah, baris transaksi, galat simpan, dan jawaban milik anak lain.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  badanBatas, badanTagihanTopup, barisTransaksi, bisaIsiSaldo, buatIdempotencyKeyTopup, cocokNamaWali, galatIsianBatas,
  galatIsianRefund, galatIsianTopup, galatRentang, hasilAjukanRefund, hasilBuatTagihan, hasilSimpan, hasilSinkronTagihan,
  infoStatusRefund, infoStatusTagihan, isianDariBatas, jumlahBarang, keadaanHarian, keadaanKantin, labelKanalPg,
  milikAnak, milikTagihanAnak, parameterRiwayat, pesanBaca, rincianKodeBayar, tanggalSah, terapkanTanggal,
} from './dataKantin.js';

const galat = (status, data) => ({ response: { status, data } });

describe('daftar kantin sekolah', () => {
  const buka = { id: 1, nama_kantin: 'Kantin Sehat', is_aktif: true };
  const tutup = { id: 2, nama_kantin: 'Kantin Lama', is_aktif: false };

  it('saringan hanya bila lebih dari satu; kosong = belum memakai kantin; semua tutup dibedakan', () => {
    assert.deepEqual(keadaanKantin([buka, tutup]), { adaSaringan: true, belumPakai: false, semuaTutup: false });
    assert.deepEqual(keadaanKantin([buka]), { adaSaringan: false, belumPakai: false, semuaTutup: false });
    assert.deepEqual(keadaanKantin([]), { adaSaringan: false, belumPakai: true, semuaTutup: false });
    assert.deepEqual(keadaanKantin([tutup]), { adaSaringan: false, belumPakai: false, semuaTutup: true });
  });

  it('server lama tanpa daftar_kantin: tidak ada saringan maupun keterangan', () => {
    assert.deepEqual(keadaanKantin(undefined), { adaSaringan: false, belumPakai: false, semuaTutup: false });
  });

  it('kantin yang dipilih dikirim sebagai kantin_id', () => {
    const q = parameterRiwayat({ jenis: '', kantin: '2', dari: '', sampai: '', page: 1 }, 'Asia/Jakarta');
    assert.deepEqual(q, { page: 1, limit: 20, kantin_id: 2 });
    assert.equal('kantin_id' in parameterRiwayat({ jenis: '', kantin: '', dari: '', sampai: '', page: 1 }, 'Asia/Jakarta'), false);
  });

  it('PUT 409 KANTIN_BELUM_TERSEDIA menyebut kantin, bukan perubahan bersamaan', () => {
    const h = hasilSimpan(galat(409, { kode: 'KANTIN_BELUM_TERSEDIA', msg: 'Sekolah belum memiliki kantin yang aktif.' }));
    assert.equal(h.takPasti, false);
    assert.match(h.pesan, /kantin yang buka/);
    assert.doesNotMatch(h.pesan, /bersamaan/);
  });
});

describe('jawaban anak lain bukan galat jaringan', () => {
  it('pesannya tidak menyuruh memeriksa koneksi', () => {
    let galatAnak;
    try { milikAnak({ siswa_id: 'a' }, 'b'); } catch (e) { galatAnak = e; }
    assert.equal(galatAnak.anakLain, true);
    assert.doesNotMatch(pesanBaca(galatAnak), /koneksi|terhubung/i);
    assert.match(pesanBaca(galatAnak), /anak yang dipilih/);
  });
});

describe('batas harian', () => {
  it('null = tanpa batas, 0 = tidak boleh belanja, angka = dibatasi', () => {
    assert.deepEqual(isianDariBatas(null), { mode: 'tanpa', nominal: '' });
    assert.deepEqual(isianDariBatas(undefined), { mode: 'tanpa', nominal: '' });
    assert.deepEqual(isianDariBatas(0), { mode: 'tutup', nominal: '' });
    assert.deepEqual(isianDariBatas(25000), { mode: 'nominal', nominal: '25000' });
  });

  it('badan kiriman menjaga perbedaan null dan 0', () => {
    assert.deepEqual(badanBatas({ mode: 'tanpa', nominal: '25000' }), { limit_harian: null });
    assert.deepEqual(badanBatas({ mode: 'tutup', nominal: '25000' }), { limit_harian: 0 });
    assert.deepEqual(badanBatas({ mode: 'nominal', nominal: '25000' }), { limit_harian: 25000 });
  });

  it('mode nominal menolak isian kosong, nol, dan angka di luar jangkauan', () => {
    assert.equal(galatIsianBatas({ mode: 'tanpa', nominal: '' }), '');
    assert.equal(galatIsianBatas({ mode: 'tutup', nominal: '' }), '');
    assert.equal(galatIsianBatas({ mode: 'nominal', nominal: '1' }), '');
    assert.match(galatIsianBatas({ mode: 'nominal', nominal: '' }), /Isi nominal/);
    assert.match(galatIsianBatas({ mode: 'nominal', nominal: '0' }), /Tidak boleh belanja/);
    assert.match(galatIsianBatas({ mode: 'nominal', nominal: '99999999999999999999' }), /terlalu besar/);
    assert.match(galatIsianBatas({ mode: 'nominal', nominal: '12,5' }), /angka bulat/);
  });

  it('keadaan hari ini: tanpa batas, tertutup, dan dibatasi (persen tidak lewat 100)', () => {
    assert.deepEqual(keadaanHarian({ limit: null, terpakai: 5000, sisa: null }), { jenis: 'tanpa', terpakai: 5000 });
    assert.deepEqual(keadaanHarian({ limit: 0, terpakai: 0, sisa: 0 }), { jenis: 'tutup', terpakai: 0 });
    assert.deepEqual(keadaanHarian({ limit: 25000, terpakai: 10000, sisa: 15000 }), { jenis: 'batas', terpakai: 10000, batas: 25000, sisa: 15000, persen: 40 });
    // Batas diturunkan sesudah belanja: terpakai melebihi batas.
    assert.deepEqual(keadaanHarian({ limit: 10000, terpakai: 25000, sisa: 0 }), { jenis: 'batas', terpakai: 25000, batas: 10000, sisa: 0, persen: 100 });
  });
});

describe('saringan riwayat', () => {
  it('tanggal baru dipakai bila lengkap; ketikan tahun yang belum selesai tidak meminta ke server', () => {
    assert.equal(tanggalSah('2026-12-25'), true);
    assert.equal(tanggalSah('0202-12-25'), false);
    assert.equal(tanggalSah(''), false);
    const lama = { dari: '2026-12-01', sampai: '' };
    assert.deepEqual(terapkanTanggal(lama, { dari: '0002-12-01', sampai: '' }), lama);
    assert.deepEqual(terapkanTanggal(lama, { dari: '', sampai: '' }), { dari: '', sampai: '' });
    assert.deepEqual(terapkanTanggal(lama, { dari: '2026-12-01', sampai: '2026-12-10' }), { dari: '2026-12-01', sampai: '2026-12-10' });
    assert.deepEqual(terapkanTanggal(lama, { dari: '2026-12-11', sampai: '2026-12-10' }), lama);
    assert.match(galatRentang({ dari: '2026-12-11', sampai: '2026-12-10' }), /sebelum/);
    assert.equal(galatRentang({ dari: '2026-12-10', sampai: '2026-12-10' }), '');
  });

  it('batas tanggal mengikuti zona sekolah, sepanjang hari terakhir', () => {
    const q = parameterRiwayat({ jenis: 'BELANJA', dari: '2026-12-01', sampai: '2026-12-02', page: 2 }, 'Asia/Makassar');
    assert.deepEqual(q, {
      page: 2, limit: 20, jenis_transaksi: 'BELANJA',
      dari_tanggal: '2026-11-30T16:00:00.000Z', sampai_tanggal: '2026-12-02T15:59:59.999Z',
    });
  });

  it('tanpa saringan tidak mengirim parameter kosong', () => {
    assert.deepEqual(parameterRiwayat({ jenis: '', dari: '', sampai: '', page: 1 }, 'Asia/Jakarta'), { page: 1, limit: 20 });
  });
});

describe('baris transaksi', () => {
  it('belanja mengurangi saldo; isi saldo dan pembatalan menambah', () => {
    const belanja = barisTransaksi({ jenis_transaksi: 'BELANJA', tipe_mutasi: 'DEBIT', nominal: 12000, kantin: { nama_kantin: 'Kantin Sehat' } });
    assert.deepEqual([belanja.judul, belanja.nominal, belanja.masuk], ['Belanja di Kantin Sehat', '-Rp 12.000', false]);
    const isi = barisTransaksi({ jenis_transaksi: 'TOPUP', tipe_mutasi: 'KREDIT', nominal: 50000, kantin: null });
    assert.deepEqual([isi.judul, isi.nominal, isi.masuk], ['Isi saldo', '+Rp 50.000', true]);
    const batal = barisTransaksi({ jenis_transaksi: 'REVERSAL', tipe_mutasi: 'KREDIT', nominal: 12000, kantin: { nama_kantin: 'Kantin Sehat' } });
    assert.deepEqual([batal.judul, batal.nominal, batal.masuk], ['Pembatalan belanja', '+Rp 12.000', true]);
  });

  it('jumlah barang menjumlahkan banyaknya tiap menu', () => {
    assert.equal(jumlahBarang([{ jumlah: 2 }, { jumlah: 1 }]), 3);
    assert.equal(jumlahBarang(undefined), 0);
  });
});

describe('jawaban milik anak lain', () => {
  it('dibuang', () => {
    const data = { siswa_id: 'AAAA-1' };
    assert.equal(milikAnak(data, 'aaaa-1'), data);
    assert.throws(() => milikAnak(data, 'bbbb-2'), /anak yang dipilih/);
    assert.throws(() => milikAnak(null, 'bbbb-2'), /anak yang dipilih/);
  });
});

describe('pesan galat', () => {
  it('baca: laju, sibuk, anak lepas, dan jaringan, tanpa "Anda"', () => {
    assert.match(pesanBaca(galat(429, { msg: 'x' })), /Tunggu/);
    assert.match(pesanBaca(galat(503, { msg: 'Layanan sibuk, coba lagi' })), /sibuk/);
    assert.match(pesanBaca(galat(404, { msg: 'Data anak tidak ditemukan' })), /tidak ditemukan/);
    assert.match(pesanBaca({}), /koneksi/);
    assert.doesNotMatch(pesanBaca(galat(403, { msg: 'Anda tidak memiliki akses ke fitur ini' })), /\bAnda\b/);
  });

  it('simpan: kode 403 dibedakan, 422 ke isian, 429 dan 503 pasti belum tersimpan', () => {
    assert.match(hasilSimpan(galat(403, { kode: 'BUKAN_WALI_UTAMA' })).pesan, /wali utama/);
    assert.match(hasilSimpan(galat(403, { kode: 'DOMPET_NONAKTIF' })).pesan, /dinonaktifkan sekolah/);
    assert.match(hasilSimpan(galat(404, { msg: 'Data anak tidak ditemukan' })).pesan, /tidak ditemukan/);
    assert.match(hasilSimpan(galat(409, { kode: 'KONFLIK_DATA' })).pesan, /bersamaan/);
    assert.equal(hasilSimpan(galat(422, { errors: { limit_harian: 'Limit belanja harian tidak boleh negatif.' } })).isian, 'Limit belanja harian tidak boleh negatif.');
    for (const e of [galat(429, {}), galat(503, { kode: 'LAYANAN_SEMENTARA' }), galat(503, { msg: 'Layanan sibuk, coba lagi' })]) {
      assert.equal(hasilSimpan(e).takPasti, false);
      assert.match(hasilSimpan(e).pesan, /belum|sebelum/i);
    }
  });

  it('simpan: jaringan putus, 500, dan 503 gerbang = belum pasti, tidak disebut gagal atau berhasil', () => {
    for (const e of [{ request: {} }, galat(500, { msg: 'Internal Server Error' }), galat(502, '<html>'), galat(503, '<html>')]) {
      const h = hasilSimpan(e);
      assert.equal(h.takPasti, true);
      assert.match(h.pesan, /Belum dapat dipastikan/);
      assert.doesNotMatch(h.pesan, /gagal|berhasil/i);
    }
  });
});

describe('top-up Payment Gateway (VA & QRIS)', () => {
  const buka = { id: 1, nama_kantin: 'Kantin Sehat', is_aktif: true };
  const tutup = { id: 2, nama_kantin: 'Kantin Lama', is_aktif: false };

  it('bisaIsiSaldo menolak dompet dibekukan dan sekolah tanpa kantin aktif', () => {
    assert.equal(bisaIsiSaldo(null), false);
    assert.equal(bisaIsiSaldo({ dompet: { is_aktif: false }, daftar_kantin: [buka] }), false);
    assert.equal(bisaIsiSaldo({ dompet: null, daftar_kantin: [] }), false);
    assert.equal(bisaIsiSaldo({ dompet: null, daftar_kantin: [tutup] }), false);
    assert.equal(bisaIsiSaldo({ dompet: null, daftar_kantin: [buka] }), true);
    assert.equal(bisaIsiSaldo({ dompet: { is_aktif: true }, daftar_kantin: [tutup] }), true);
  });

  it('validasi isian top-up memeriksa batas nominal, angka bulat, dan kanal VA', () => {
    assert.equal(galatIsianTopup({ nominal: '50000', metode: 'QRIS', kanal: 'QRIS' }), '');
    assert.equal(galatIsianTopup({ nominal: '1000', metode: 'VA', kanal: 'VA_BCA' }), '');
    assert.match(galatIsianTopup({ nominal: '', metode: 'QRIS', kanal: 'QRIS' }), /Isi nominal/);
    assert.match(galatIsianTopup({ nominal: '999', metode: 'QRIS', kanal: 'QRIS' }), /minimal/);
    assert.match(galatIsianTopup({ nominal: '10000001', metode: 'QRIS', kanal: 'QRIS' }), /maksimal/);
    assert.match(galatIsianTopup({ nominal: '50000', metode: 'VA', kanal: 'VA_ASING' }), /Pilih bank/);
    assert.deepEqual(
      badanTagihanTopup({ nominal: '25000', metode: 'QRIS', kanal: 'VA_BCA', idempotencyKey: 'k1' }),
      { nominal: 25000, metode: 'QRIS', kanal: 'QRIS', idempotency_key: 'k1' }
    );
    assert.match(buatIdempotencyKeyTopup(), /^wali-pg-/);
  });

  it('rincianKodeBayar memecah VA, Mandiri biller:billkey, dan QRIS dengan daftar putih origin Midtrans', () => {
    assert.deepEqual(rincianKodeBayar({ metode: 'VA', kanal: 'VA_BCA', kode_bayar: '88010123456' }), {
      jenis: 'va', nomor: '88010123456', teksSalin: '88010123456',
    });
    assert.deepEqual(rincianKodeBayar({ metode: 'VA', kanal: 'VA_MANDIRI', kode_bayar: '70012:99001122' }), {
      jenis: 'mandiri', kodePerusahaan: '70012', kodeBayar: '99001122', teksSalin: '99001122',
    });
    assert.deepEqual(
      rincianKodeBayar({
        metode: 'QRIS',
        kanal: 'QRIS',
        kode_tagihan: 'TPG-2026-001',
        kode_bayar: '00020101021226340014ID.EDUPAY',
        qr_image_url: 'data:image/png;base64,iVBORw0KGgo=',
      }),
      {
        jenis: 'qris_gambar',
        url: 'data:image/png;base64,iVBORw0KGgo=',
        dapatDiunduh: true,
        namaBerkas: 'qris-TPG-2026-001.png',
      }
    );
    assert.equal(
      rincianKodeBayar({ metode: 'QRIS', kanal: 'QRIS', kode_bayar: 'https://api.sandbox.midtrans.com/v2/qris/x/qr-code' }).jenis,
      'qris_url'
    );
    // Tautan situs luar yang bukan origin Midtrans maupun data PNG tidak pernah dirender sebagai <img>
    assert.equal(
      rincianKodeBayar({
        metode: 'QRIS',
        kanal: 'QRIS',
        kode_bayar: 'https://evil.example/qr.png',
        qr_image_url: 'https://evil.example/qr.png',
      }).jenis,
      'qris_kode'
    );
    assert.equal(labelKanalPg('VA', 'VA_MANDIRI'), 'VA Mandiri');
    assert.equal(labelKanalPg('QRIS', 'QRIS'), 'QRIS');
    assert.equal(infoStatusTagihan('DIBAYAR').label, 'Lunas');
  });

  it('milikTagihanAnak menolak tagihan anak lain dan galat top-up / sinkron bebas kata "Anda"', () => {
    const t = { id: 1, siswa_id: 's1' };
    assert.equal(milikTagihanAnak(t, 'S1'), t);
    assert.throws(() => milikTagihanAnak(t, 's2'), /anak yang dipilih/);

    assert.match(hasilBuatTagihan(galat(403, { kode: 'DOMPET_NONAKTIF' })).pesan, /dinonaktifkan sekolah/);
    assert.match(hasilBuatTagihan(galat(409, { kode: 'KANTIN_BELUM_TERSEDIA' })).pesan, /kantin yang buka/);
    assert.match(hasilBuatTagihan(galat(503, { kode: 'PENYEDIA_PG_GALAT' })).pesan, /Penyedia pembayaran/);
    assert.equal(hasilBuatTagihan({ request: {} }).takPasti, true);
    assert.match(hasilSinkronTagihan(galat(409, { kode: 'NOMINAL_TIDAK_COCOK' })), /Nominal pembayaran/);
    assert.match(hasilSinkronTagihan(galat(429, {})), /Tunggu sebentar/);
  });

  it('pengembalian saldo murid lulus/pindah: cocok nama, validasi rekening 6-25 digit, dan hasil belum pasti', () => {
    assert.equal(cocokNamaWali('Budi  Santoso', 'budi santoso'), true);
    assert.equal(cocokNamaWali('Siti Aminah', 'Budi Santoso'), false);
    assert.equal(galatIsianRefund({ kodeBank: 'BCA', nomorRekening: '12345678', namaPemilik: 'Budi' }), '');
    assert.match(galatIsianRefund({ kodeBank: 'BCA', nomorRekening: '123', namaPemilik: 'Budi' }), /6 sampai 25/);
    assert.match(galatIsianRefund({ kodeBank: 'BCA', nomorRekening: '1'.repeat(26), namaPemilik: 'Budi' }), /6 sampai 25/);
    assert.equal(infoStatusRefund('MENUNGGU_SUPER_ADMIN').label, 'Menunggu persetujuan Super Admin');

    const bukanUtama = hasilAjukanRefund(galat(403, { kode: 'BUKAN_WALI_UTAMA' }));
    assert.equal(bukanUtama.takPasti, false);
    assert.match(bukanUtama.pesan, /wali utama/);

    const masihAktif = hasilAjukanRefund(galat(422, { kode: 'MURID_MASIH_AKTIF' }));
    assert.equal(masihAktif.takPasti, false);
    assert.match(masihAktif.pesan, /lulus atau pindah/);

    for (const err of [{ request: {} }, galat(502, '<html>'), galat(504, '<html>')]) {
      const h = hasilAjukanRefund(err);
      assert.equal(h.takPasti, true);
      assert.match(h.pesan, /Belum dapat dipastikan/);
      assert.doesNotMatch(h.pesan, /gagal/i);
    }
  });
});
