// Kop surat laporan: gagal ambil berarti tanpa kop, isian pengguna di-escape, dan baris Arab masuk jalur gambar.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JALUR_KOP, ambilKop, ambilKopPdf, gambarKop, htmlKop, kopMemuatNama, rapikanKop, siapGambar,
} from './kopLaporan.js';
import { LOGO, kanvasTiruan, klienKop, lingkunganKanvas } from './ujiKop.js';
import { susunBerkas, susunBerkasSemester, susunPdf } from '../apps/presensi-pegawai/unduhPresensi.js';
import { muatPustakaPdf } from './pustakaPdf.js';

const ARAB = 'مدرسة الإيمان';

describe('isi kop', () => {
  it('sekolah tanpa kop menjadi null', () => {
    assert.equal(rapikanKop({ nama_sekolah: 'SMA', baris: [], logo: null }), null);
    assert.equal(rapikanKop(undefined), null);
    assert.equal(rapikanKop({ baris: 'bukan larik', logo: 5 }), null);
  });

  it('logo hanya diterima sebagai data PNG atau JPEG', () => {
    assert.equal(rapikanKop({ baris: ['A'], logo: 'https://x.test/a.png' }).logo, null);
    assert.equal(rapikanKop({ baris: ['A'], logo: 'data:image/svg+xml;base64,AAAA' }).logo, null);
    assert.equal(rapikanKop({ baris: [], logo: 'data:image/jpeg;base64,AAAA' }).logo, 'data:image/jpeg;base64,AAAA');
  });

  it('alamat tiap peran; id anak disandikan', () => {
    assert.equal(JALUR_KOP.admin, '/api/v1/admin-sekolah/kop-sekolah');
    assert.equal(JALUR_KOP.pegawai, '/api/v1/presensi-pegawai/kop-sekolah');
    assert.equal(JALUR_KOP.wali('a/../b'), '/api/v1/wali/anak/a%2F..%2Fb/kop-sekolah');
  });
});

describe('ambil kop', () => {
  it('satu permintaan per panggilan, tanpa simpanan antarpanggilan', async () => {
    const klien = klienKop({ baris: ['A'], logo: null });
    assert.deepEqual(await ambilKop(klien, JALUR_KOP.admin), { baris: ['A'], logo: null });
    await ambilKop(klien, JALUR_KOP.admin);
    assert.deepEqual(klien.diminta, [JALUR_KOP.admin, JALUR_KOP.admin]);
  });

  it('404, 403, 500, dan putus: tanpa kop, tanpa melempar (termasuk mode demo, rute tidak terekam)', async () => {
    for (const galat of [{ response: { status: 404, data: { msg: 'Data ini tidak tersedia di demo.' } } }, { response: { status: 403 } }, { response: { status: 500 } }, new Error('putus')]) {
      assert.equal(await ambilKop({ get: async () => { throw galat; } }, JALUR_KOP.admin), null);
    }
    assert.equal(await ambilKop({ get: () => { throw new Error('sinkron'); } }, JALUR_KOP.admin), null);
  });

  it('lambat: menyerah sesudah batas waktu dan memutus permintaan', async () => {
    let sinyal;
    const klien = { get: (_jalur, opsi) => { sinyal = opsi.signal; return new Promise(() => {}); } };
    assert.equal(await ambilKop(klien, JALUR_KOP.admin, 10), null);
    assert.equal(sinyal.aborted, true);
  });
});

describe('kop untuk cetak HTML', () => {
  it('tanpa kop tidak menulis apa pun', () => {
    assert.equal(htmlKop(null), '');
  });

  it('baris dan logo di-escape; baris Arab tetap teks dengan arah otomatis', () => {
    const html = htmlKop({ baris: ['<script>alert("x")</script> & \'y\'', ARAB], logo: `${LOGO}"><img src=x onerror=1>` });
    assert.doesNotMatch(html, /<script|<img src=x/);
    assert.match(html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; &amp; &#39;y&#39;/);
    assert.ok(html.includes(`<div dir="auto">${ARAB}</div>`));
  });
});

describe('kop sebagai gambar PDF', () => {
  it('baris Arab digambar di canvas dengan arah kanan ke kiri, Latin kiri ke kanan', async () => {
    const kanvas = kanvasTiruan();
    const gambar = await gambarKop({ baris: ['SMA CONTOH', ARAB], logo: LOGO }, 180, lingkunganKanvas(kanvas));
    assert.deepEqual(kanvas.tulisan.map((t) => [t.teks, t.arah]), [['SMA CONTOH', 'ltr'], [ARAB, 'rtl']]);
    assert.equal(kanvas.logo.length, 1);
    assert.equal(gambar.lebar, 180);
    assert.ok(gambar.tinggi >= 18 && gambar.tinggi < 40, String(gambar.tinggi));
  });

  it('baris panjang dipecah dan kopnya meninggi', async () => {
    const pendek = await gambarKop({ baris: ['A'], logo: null }, 180, lingkunganKanvas(kanvasTiruan()));
    const kanvas = kanvasTiruan();
    const panjang = await gambarKop({ baris: ['kata '.repeat(80).trim(), 'x'.repeat(300)], logo: null }, 180, lingkunganKanvas(kanvas));
    assert.ok(panjang.tinggi > pendek.tinggi);
    assert.ok(kanvas.tulisan.every((t) => t.teks.length * 10 <= 180 * 8));
    assert.equal(kanvas.tulisan.map((t) => t.teks).join('').replaceAll(' ', ''), 'kata'.repeat(80) + 'x'.repeat(300));
  });

  it('tanpa kop, canvas gagal, atau hanya logo yang rusak: null', async () => {
    assert.equal(await gambarKop(null, 180), null);
    assert.equal(await gambarKop({ baris: ['A'], logo: null }, 180, { buatKanvas: () => { throw new Error('tanpa DOM'); } }), null);
    assert.equal(await gambarKop({ baris: [], logo: LOGO }, 180, { ...lingkunganKanvas(kanvasTiruan()), muatGambar: async () => null }), null);
    assert.equal(await ambilKopPdf({ get: async () => { throw new Error('putus'); } }, JALUR_KOP.pegawai, 182), null);
  });

  it('cetak tidak tertahan gambar yang rusak atau tidak pernah selesai', async () => {
    await siapGambar(undefined);
    await siapGambar({ decode: async () => { throw new Error('rusak'); } });
    await siapGambar({ decode: () => new Promise(() => {}) }, 10);
  });
});

describe('nama sekolah di kop', () => {
  const kop = (...baris) => ({ baris });
  const NAMA = 'SMK Cendana Karya (Karangan)';

  it('satu baris sama persis: huruf besar, tanda baca, simbol, spasi, dan bentuk Unicode diabaikan', () => {
    assert.ok(kopMemuatNama(kop('PEMERINTAH PROVINSI', '  smk  CENDANA karya - Karangan. '), NAMA));
    assert.ok(kopMemuatNama(kop('SMA Andr\u0065\u0301'), 'SMA Andr\u00e9'));
    assert.ok(kopMemuatNama(kop(ARAB), ARAB));
  });

  it('awalan label yang dikenal boleh dibuang', () => {
    for (const label of ['Nama Sekolah:', 'NAMA MADRASAH :', 'Nama Satuan Pendidikan', 'Satuan Pendidikan:', 'Nama Lembaga:', 'Nama Instansi:']) {
      assert.ok(kopMemuatNama(kop(`${label} ${NAMA}`), NAMA), label);
    }
    assert.equal(kopMemuatNama(kop(`Yayasan: ${NAMA}`), NAMA), false);
  });

  it('bukan substring dan bukan gabungan dua baris', () => {
    assert.equal(kopMemuatNama(kop('SMK Cendana Karya Karangan Dua'), NAMA), false);
    assert.equal(kopMemuatNama(kop('Yayasan SMK Cendana Karya Karangan'), NAMA), false);
    assert.equal(kopMemuatNama(kop('SMK Cendana Karya', 'Karangan'), NAMA), false);
  });

  it('tanpa kop, kop tanpa baris, atau nama kosong: nama tetap dicetak', () => {
    assert.equal(kopMemuatNama(null, NAMA), false);
    assert.equal(kopMemuatNama(kop(), NAMA), false);
    for (const nama of ['', '-', null, undefined]) assert.equal(kopMemuatNama(kop('-', ''), nama), false);
  });

  it('gambar kop membawa baris yang tergambar; baris yang dipecah tetap satu baris', async () => {
    const panjang = `SMK ${'Sangat '.repeat(30)}Panjang`;
    const gambar = await gambarKop({ baris: [panjang], logo: null }, 60, lingkunganKanvas(kanvasTiruan()));
    assert.ok(kopMemuatNama(gambar, panjang));
  });
});

describe('PDF presensi dengan kop', () => {
  const ARG = {
    bulan: '2026-12', daftar: [], presensiMulai: '2026-12-01', hariIni: '2026-12-16', zona: 'Asia/Jakarta', namaSekolah: 'SMK', namaPegawai: 'Sari',
  };
  // Tanggal dan id berkas berbeda tiap pembuatan.
  const tetap = (teks) => teks.replace(/\/CreationDate \([^)]*\)/, '').replace(/\/ID \[[^\]]*\]/, '');

  it('tanpa kop sama persis seperti sebelumnya; dengan kop gambar di atas judul dan isi turun', async () => {
    const { jsPDF, autoTable } = await muatPustakaPdf();
    const isi = susunBerkas(ARG);
    const awal = susunPdf(jsPDF, autoTable, isi, '#4B48CE');
    const tanpa = susunPdf(jsPDF, autoTable, isi, '#4B48CE', null);
    assert.equal(tetap(tanpa.output()), tetap(awal.output()));
    const kopSurat = await gambarKop({ baris: [ARAB], logo: null }, 182, lingkunganKanvas(kanvasTiruan()));
    const berkop = susunPdf(jsPDF, autoTable, isi, '#4B48CE', kopSurat);
    assert.match(berkop.output(), /\/Subtype \/Image/);
    assert.doesNotMatch(awal.output(), /\/Subtype \/Image/);
    assert.ok(berkop.lastAutoTable.finalY > awal.lastAutoTable.finalY + kopSurat.tinggi - 1);
  });

  it('nama sekolah tidak diulang bila kop memuatnya, tanpa celah; selain itu tetap dicetak (bulan dan semester)', async () => {
    const { jsPDF, autoTable } = await muatPustakaPdf();
    const semester = susunBerkasSemester({
      nama: 'Ganjil 2026/2027', bulan: [ARG], hariIni: ARG.hariIni, zona: ARG.zona, namaSekolah: 'SMK', namaPegawai: 'Sari',
    });
    const gambar = (baris) => gambarKop({ baris: [baris], logo: null }, 182, lingkunganKanvas(kanvasTiruan()));
    const memuat = await gambar('Nama Sekolah: SMK');
    const lain = await gambar('SMK Lain');
    for (const isi of [susunBerkas(ARG), semester]) {
      const denganNama = susunPdf(jsPDF, autoTable, isi, '#4B48CE', lain);
      const tanpaNama = susunPdf(jsPDF, autoTable, isi, '#4B48CE', memuat);
      assert.ok(denganNama.output().includes('Nama sekolah: SMK'));
      assert.equal(tanpaNama.output().includes('Nama sekolah'), false);
      assert.ok(tanpaNama.output().includes('Nama pegawai: Sari'));
      // Satu baris identitas setinggi 5 mm: kedua gambar kop sama tinggi, jadi selisihnya hanya baris itu.
      assert.ok(Math.abs(denganNama.lastAutoTable.finalY - tanpaNama.lastAutoTable.finalY - 5) < 0.001);
    }
  });
});
