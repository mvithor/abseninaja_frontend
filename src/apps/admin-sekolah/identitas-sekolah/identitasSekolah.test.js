// Aturan isian identitas sekolah. Nilai harapan ditulis dari kontrak backend (komit 00a2eb2,
// `src/identitas/{aturan,skema,layanan-identitas}.js` dan controller), bukan dihitung ulang dari kode web.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ambilIdentitas,
  bacaGalatSimpan,
  bidangBerubah,
  gabungSesudahMuatUlang,
  isianDariIdentitas,
  periksaBidang,
  simpanIdentitas,
  susunBadanSimpan,
  validasiIsian,
} from './identitasSekolah.js';
import { PESAN_LAYANAN_BELUM_TERSEDIA } from '../../../utils/hasilTidakPasti.js';

const identitas = (ubah = {}) => ({
  nama: 'SMA Negeri 1 Contoh',
  npsn: '10101010',
  bentuk_pendidikan: { kode: 'SMA', nama: 'Sekolah Menengah Atas', naungan: 'Dinas Pendidikan' },
  alamat: 'Jalan Merdeka 1',
  wilayah: {
    provinsi: { kode: '11', nama: 'Aceh' },
    kabupaten_kota: { kode: '11.01', nama: 'Kabupaten Aceh Selatan' },
    kecamatan: { kode: null, nama: null },
    kelurahan_desa: { kode: null, nama: null },
  },
  kode_pos: '23611',
  telepon: '(0656) 123456',
  email_sekolah: 'info@contoh.sch.id',
  situs_web: 'https://contoh.sch.id/',
  instansi_induk: null,
  kepala_sekolah: { nama: 'Siti Aminah', nip: '198001012005012001' },
  instansi_induk_saran: 'Dinas Pendidikan',
  kop: { baris: null, versi: 3, pratinjau: ['SMA NEGERI 1 CONTOH'] },
  logo: null,
  ...ubah,
});

const dasar = () => isianDariIdentitas(identitas());
const ubahIsian = (ubah) => ({ ...dasar(), ...ubah });

describe('isianDariIdentitas', () => {
  it('memecah kepala sekolah menjadi dua bidang tulis dan null menjadi teks kosong', () => {
    const isian = dasar();
    assert.equal(isian.kepala_sekolah, 'Siti Aminah');
    assert.equal(isian.nip_kepala_sekolah, '198001012005012001');
    assert.equal(isian.instansi_induk, '');
    assert.deepEqual(isian.kop_baris, []);
    assert.deepEqual(isian.wilayah.provinsi, { kode: '11', nama: 'Aceh' });
    assert.equal(isian.wilayah.kecamatan, null);
  });

  it('nama dan NPSN bukan bagian isian karena server menolak keduanya', () => {
    assert.equal(Object.hasOwn(dasar(), 'nama'), false);
    assert.equal(Object.hasOwn(dasar(), 'npsn'), false);
  });
});

describe('periksaBidang mengikuti normalisasi server', () => {
  const sah = (bidang, mentah, hasil) => {
    assert.deepEqual(periksaBidang(bidang, mentah, { tahunKini: 2026 }), { nilai: hasil, pesan: '' });
  };
  const tolak = (bidang, mentah, pola) => {
    const keluar = periksaBidang(bidang, mentah, { tahunKini: 2026 });
    assert.match(keluar.pesan, pola, `${bidang}=${JSON.stringify(mentah)}`);
  };

  it('isian kosong atau spasi saja menjadi null', () => {
    for (const bidang of ['alamat', 'kode_pos', 'telepon', 'email_sekolah', 'situs_web', 'instansi_induk',
      'kepala_sekolah', 'nip_kepala_sekolah']) {
      sah(bidang, '', null);
      sah(bidang, '   ', null);
    }
  });

  it('karakter kontrol ditolak sebelum dipangkas, seperti server', () => {
    tolak('alamat', 'Jalan\nMerdeka', /Alamat/);
    tolak('alamat', 'Jalan Merdeka\t', /Alamat/);
    tolak('kepala_sekolah', 'Siti​Aminah', /Nama kepala sekolah/);
  });

  it('batas panjang dihitung per karakter, bukan per unit UTF-16', () => {
    sah('instansi_induk', '😀'.repeat(100), '😀'.repeat(100));
    tolak('instansi_induk', 'a'.repeat(101), /100/);
    sah('alamat', 'a'.repeat(500), 'a'.repeat(500));
    tolak('alamat', 'a'.repeat(501), /500/);
    sah('kepala_sekolah', 'a'.repeat(255), 'a'.repeat(255));
    tolak('kepala_sekolah', 'a'.repeat(256), /255/);
  });

  it('kode pos tepat 5 digit', () => {
    sah('kode_pos', ' 23611 ', '23611');
    tolak('kode_pos', '2361', /5 digit/);
    tolak('kode_pos', '2361a', /5 digit/);
  });

  it('telepon 6 sampai 30 karakter yang diizinkan dengan minimal 6 digit', () => {
    sah('telepon', '+62 (656) 12-34', '+62 (656) 12-34');
    tolak('telepon', '12345', /Telepon/);
    tolak('telepon', '(((( ))))) 12', /Telepon/);
    tolak('telepon', '0812.3456.789', /Telepon/);
    tolak('telepon', '1'.repeat(31), /Telepon/);
  });

  it('domain surel non-ASCII yang memuat pemisah URL ditolak seperti di server', () => {
    // `@sideway/address` 4.1.5 (dipakai Joi 17 di server) menolak pemisah sebelum mengubah domain ke punycode.
    for (const akhiran of ['/ü', '?ü=1', '#ü', ':80/ü', '\\ü']) {
      assert.notEqual(periksaBidang('email_sekolah', `info@sekolah.sch.id${akhiran}`).pesan, '', akhiran);
    }
    assert.equal(periksaBidang('email_sekolah', 'info@sekölah.sch.id').pesan, '');
  });

  it('surel dijadikan huruf kecil dan harus berformat sah', () => {
    sah('email_sekolah', ' Info@Contoh.Sch.ID ', 'info@contoh.sch.id');
    for (const buruk of ['info', 'info@', '@contoh.id', 'info@contoh', 'a b@contoh.id', 'a..b@contoh.id',
      '.a@contoh.id', 'a@-contoh.id', 'a@contoh.123', `${'a'.repeat(65)}@contoh.id`]) {
      tolak('email_sekolah', buruk, /Surel/);
    }
  });

  it('situs hanya HTTP atau HTTPS tanpa kredensial atau spasi dan memakai bentuk URL baku', () => {
    sah('situs_web', 'HTTPS://Contoh.sch.id', 'https://contoh.sch.id/');
    for (const buruk of ['contoh.sch.id', 'javascript:alert(1)', 'ftp://contoh.id', 'https://u:p@contoh.id',
      'https://contoh id', `https://contoh.id/${'a'.repeat(240)}`]) {
      tolak('situs_web', buruk, /Situs/);
    }
  });

  it('NIP 18 digit dengan tanggal lahir nyata, TMT sah, dan kode jenis kelamin 1 atau 2', () => {
    sah('nip_kepala_sekolah', '198002292005012001', '198002292005012001'); // 1980 kabisat
    sah('nip_kepala_sekolah', '198001012027121000', '198001012027121000'); // TMT tahun berjalan + 1
    for (const buruk of [
      '19800101200501200', '1980010120050120011', '19800101200501300A',
      '198102292005012001', // bukan kabisat
      '193901012005012001', '202701012027011001', // tahun lahir di luar rentang
      '198013012005012001', '198001012005132001', '198001012005002001',
      '198001011969012001', '198001012028012001',
      '198001012005013001', // jenis kelamin 3
    ]) {
      tolak('nip_kepala_sekolah', buruk, /NIP/);
    }
  });
});

describe('bidangBerubah dan susunBadanSimpan', () => {
  it('tanpa perubahan tidak ada yang dikirim, termasuk bila hanya beda bentuk yang sama sesudah normalisasi', () => {
    const isian = ubahIsian({ email_sekolah: 'INFO@contoh.sch.id ', situs_web: 'https://contoh.sch.id' });
    assert.deepEqual(bidangBerubah(dasar(), isian), []);
    assert.deepEqual(susunBadanSimpan(dasar(), isian), {});
  });

  it('hanya bidang yang berubah yang dikirim; nama dan NPSN tidak pernah ikut', () => {
    assert.deepEqual(
      susunBadanSimpan(dasar(), ubahIsian({ telepon: ' 0812345678 ', nama: 'X', npsn: '1' })),
      { telepon: '0812345678' },
    );
  });

  it('isian yang dikosongkan dikirim sebagai null agar nilai di server benar-benar terhapus', () => {
    assert.deepEqual(
      susunBadanSimpan(dasar(), ubahIsian({ alamat: '', situs_web: '  ', nip_kepala_sekolah: '' })),
      { alamat: null, situs_web: null, nip_kepala_sekolah: null },
    );
  });

  it('wilayah selalu dikirim berempat, bagian kosong null', () => {
    const isian = ubahIsian({ wilayah: { ...dasar().wilayah, kabupaten_kota: null } });
    assert.deepEqual(susunBadanSimpan(dasar(), isian), {
      provinsi_kode: '11', kabupaten_kota_kode: null, kecamatan_kode: null, kelurahan_desa_kode: null,
    });
  });

  it('perubahan nama wilayah saja tanpa perubahan kode bukan perubahan', () => {
    const isian = ubahIsian({ wilayah: { ...dasar().wilayah, provinsi: { kode: '11', nama: 'Nama Baru' } } });
    assert.deepEqual(bidangBerubah(dasar(), isian), []);
  });

  it('baris kop dipangkas; daftar yang dikosongkan dikirim null', () => {
    assert.deepEqual(
      susunBadanSimpan(dasar(), ubahIsian({ kop_baris: [' PEMERINTAH ', 'SMA'] })),
      { kop_baris: ['PEMERINTAH', 'SMA'] },
    );
    const berkop = isianDariIdentitas(identitas({ kop: { baris: ['A'], versi: 1, pratinjau: ['A'] } }));
    assert.deepEqual(susunBadanSimpan(berkop, { ...berkop, kop_baris: [] }), { kop_baris: null });
  });
});

describe('validasiIsian', () => {
  it('nilai warisan yang tidak diubah tidak menghalangi penyimpanan bidang lain', () => {
    const warisan = isianDariIdentitas(identitas({ kepala_sekolah: { nama: 'A', nip: '123' } }));
    const hasil = validasiIsian(warisan, { ...warisan, kode_pos: '12345' }, { tahunKini: 2026 });
    assert.equal(hasil.sah, true);
  });

  it('semua bidang yang salah dilaporkan sekaligus pada bidangnya', () => {
    const hasil = validasiIsian(dasar(), ubahIsian({ kode_pos: '1', telepon: 'abc' }), { tahunKini: 2026 });
    assert.equal(hasil.sah, false);
    assert.deepEqual(Object.keys(hasil.galat).sort(), ['kode_pos', 'telepon']);
  });

  it('kop paling banyak 4 baris, tiap baris 1 sampai 120 karakter tanpa tanda < >', () => {
    const lima = validasiIsian(dasar(), ubahIsian({ kop_baris: ['a', 'b', 'c', 'd', 'e'] }));
    assert.match(lima.galat.kop_baris, /4 baris/);
    const baris = validasiIsian(dasar(), ubahIsian({ kop_baris: ['ok', '  ', 'x'.repeat(121), '<b>'] }));
    assert.equal(baris.sah, false);
    assert.equal(baris.galatBarisKop[0], '');
    for (const i of [1, 2, 3]) assert.match(baris.galatBarisKop[i], /1 sampai 120/);
    assert.equal(validasiIsian(dasar(), ubahIsian({ kop_baris: ['x'.repeat(120)] })).sah, true);
  });
});

describe('bacaGalatSimpan', () => {
  const galat = (status, data) => ({ response: { status, data } });
  const ditolak = (message) => galat(422, { message, msg: message, kode: 'MASUKAN_TIDAK_SAH' });

  it('pesan penolakan server ditempel pada bidang yang dimaksud', () => {
    const kasus = {
      alamat: 'Alamat harus berupa teks tanpa karakter kontrol dan maksimal 500 karakter.',
      kode_pos: 'Kode pos harus terdiri dari 5 digit.',
      telepon: 'Telepon harus terdiri dari 6 sampai 30 karakter dan memuat minimal 6 digit.',
      email_sekolah: 'Surel sekolah harus berformat sah dan paling panjang 255 karakter.',
      situs_web: 'Situs sekolah harus berupa URL HTTP atau HTTPS tanpa kredensial atau spasi, maksimal 255 karakter.',
      instansi_induk: 'Instansi induk harus berupa teks tanpa karakter kontrol dan maksimal 100 karakter.',
      kepala_sekolah: 'Nama kepala sekolah harus berupa teks tanpa karakter kontrol dan maksimal 255 karakter.',
      nip_kepala_sekolah: 'NIP kepala sekolah harus terdiri dari 18 digit dengan tanggal lahir, TMT, dan jenis kelamin yang sah.',
    };
    for (const [bidang, pesan] of Object.entries(kasus)) {
      assert.deepEqual(bacaGalatSimpan(ditolak(pesan)).bidang, { [bidang]: pesan });
    }
    for (const pesan of [
      'Kop surat memuat paling banyak 4 baris.',
      'Setiap baris kop surat harus berupa teks biasa sepanjang 1 sampai 120 karakter.',
    ]) {
      assert.deepEqual(bacaGalatSimpan(ditolak(pesan)).bidang, { kop_baris: pesan });
    }
  });

  it('penolakan wilayah dikenali lewat kode dan lewat pesan skema', () => {
    for (const kode of ['WILAYAH_TIDAK_BERINDUK', 'WILAYAH_TIDAK_DITEMUKAN']) {
      const hasil = bacaGalatSimpan(galat(422, { msg: 'Wilayah ditolak.', kode }));
      assert.deepEqual(hasil.bidang, { wilayah: 'Wilayah ditolak.' });
      assert.equal(hasil.kode, kode);
    }
    for (const pesan of ['Format kode kecamatan tidak sah.',
      'Keempat kode wilayah harus dikirim bersama. Gunakan null untuk bagian yang kosong.']) {
      assert.deepEqual(bacaGalatSimpan(ditolak(pesan)).bidang, { wilayah: pesan });
    }
  });

  it('msg didahulukan dari message dan penolakan pasti bukan hasil belum pasti', () => {
    const hasil = bacaGalatSimpan(galat(422, { msg: 'Dari msg', message: 'Dari message' }));
    assert.equal(hasil.pesan, 'Dari msg');
    assert.equal(hasil.hasilTidakPasti, false);
    assert.equal(bacaGalatSimpan(galat(403, { message: 'Hanya admin.' })).pesan, 'Hanya admin.');
  });

  it('putus jaringan dan 5xx belum pasti; pesannya tidak menyatakan gagal atau sukses', () => {
    for (const err of [new Error('Network Error'), galat(500, { msg: 'Identitas sekolah tidak dapat diproses.', kode: 'IDENTITAS_GAGAL' }), galat(502, '<html>')]) {
      const hasil = bacaGalatSimpan(err);
      assert.equal(hasil.hasilTidakPasti, true);
      assert.match(hasil.pesan, /belum dapat dipastikan/);
      assert.deepEqual(hasil.bidang, {});
    }
  });

  it('rute belum ada di server lama disebut belum tersedia', () => {
    assert.equal(bacaGalatSimpan(galat(404, { error: 'Endpoint not found' })).pesan, PESAN_LAYANAN_BELUM_TERSEDIA);
  });
});

describe('gabungSesudahMuatUlang', () => {
  it('isian yang diubah pengguna dipertahankan; isian lain mengikuti data server terbaru', () => {
    const lama = dasar();
    const isian = { ...lama, telepon: '0899999999' };
    const baru = { ...lama, telepon: '0800000000', alamat: 'Jalan Baru' };
    const hasil = gabungSesudahMuatUlang(lama, isian, baru);
    assert.equal(hasil.telepon, '0899999999');
    assert.equal(hasil.alamat, 'Jalan Baru');
    assert.deepEqual(bidangBerubah(baru, hasil), ['telepon']);
  });

  it('bila server sudah menyimpan kiriman, tidak ada lagi yang berbeda', () => {
    const lama = dasar();
    const isian = { ...lama, email_sekolah: 'Baru@Contoh.id', kop_baris: ['A '] };
    const baru = { ...lama, email_sekolah: 'baru@contoh.id', kop_baris: ['A'] };
    assert.deepEqual(bidangBerubah(baru, gabungSesudahMuatUlang(lama, isian, baru)), []);
  });
});

describe('ambilIdentitas', () => {
  const klien = (hasil) => ({
    get: async (url) => {
      assert.equal(url, '/api/v1/admin-sekolah/identitas-sekolah');
      if (hasil instanceof Error || hasil.response) throw hasil;
      return hasil;
    },
  });

  it('mengembalikan isi data server', async () => {
    const data = identitas();
    assert.deepEqual(await ambilIdentitas(klien({ data: { data } })), data);
  });

  it('server lama tanpa rute menghasilkan penanda belum tersedia, bukan galat', async () => {
    const err = { response: { status: 404, data: { error: 'Endpoint not found' } } };
    assert.deepEqual(await ambilIdentitas(klien(err)), { belumTersedia: true });
  });

  it('404 berkode, galat server, dan putus jaringan membawa pesan untuk pengguna', async () => {
    await assert.rejects(
      ambilIdentitas(klien({ response: { status: 404, data: { msg: 'Sekolah tidak ditemukan.', kode: 'SEKOLAH_TIDAK_DITEMUKAN' } } })),
      { pesanPengguna: 'Sekolah tidak ditemukan.' },
    );
    await assert.rejects(ambilIdentitas(klien(new Error('Network Error'))), { pesanPengguna: /belum dapat dimuat/ });
  });

  it('badan yang bukan identitas ditolak supaya layar tidak putih', async () => {
    for (const badan of ['<!doctype html>', {}, { data: null }, { data: [] }, { data: { nama: 'x' } }]) {
      await assert.rejects(ambilIdentitas(klien({ data: badan })), { pesanPengguna: /tidak dikenali/ });
    }
  });
});

describe('simpanIdentitas', () => {
  const sah = { nama: 'A', wilayah: {}, kop: { pratinjau: [] } };

  it('mengirim PUT dan meneruskan jawaban yang memuat identitas', async () => {
    const kiriman = [];
    const respons = await simpanIdentitas(
      { put: async (...arg) => { kiriman.push(arg); return { data: { msg: 'ok', data: sah } }; } },
      { alamat: 'B' },
    );
    assert.deepEqual(kiriman, [['/api/v1/admin-sekolah/identitas-sekolah', { alamat: 'B' }]]);
    assert.equal(respons.data.data, sah);
  });

  it('200 berbadan bukan identitas bukan sukses, melainkan belum pasti', async () => {
    for (const badan of ['<html>', { msg: 'ok' }, undefined]) {
      await assert.rejects(
        () => simpanIdentitas({ put: async () => ({ status: 200, data: badan }) }, {}),
        (err) => bacaGalatSimpan(err).hasilTidakPasti === true,
      );
    }
  });
});
