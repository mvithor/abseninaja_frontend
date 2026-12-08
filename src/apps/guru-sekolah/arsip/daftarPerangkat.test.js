// Bagian "Perangkat ajar" pada halaman Arsip (portal Guru dan Guru Arsip), kontrak backend 28.11: daftar, pemilih
// tahun, dan galat daftar.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { galatHttp, tertunda, tunggu } from './ujiArsip.js';
import {
  daftar, dokumen, DOK_KKTP, KKTP, muatPerangkat, pasangPerangkat, PROTA, TA_AKTIF, TA_LALU, TAHUN, URL_DAFTAR,
} from './ujiArsipPerangkat.js';

const ok = (data) => ({ data });

let m;
before(async () => { m = await muatPerangkat(); });

describe('halaman Arsip', () => {
  it('bagian perangkat ajar menjadi bagian ketiga, sesudah rekap mapel dan rekap ekskul', () => {
    globalThis.__uji = { state: { user: { userId: 'u-1' } } };
    const pohon = renderDangkal(m.halaman.default).render();
    const bagian = cariSemua(pohon, (_e, n) => n === 'RekapArsip' || n === 'PerangkatArsip');
    assert.deepEqual(bagian.map((el) => el.type.name), ['RekapArsip', 'RekapArsip', 'PerangkatArsip']);
  });
});

describe('daftar perangkat ajar', () => {
  it('satu GET tanpa parameter; kelompok per semester; jenis, mapel, kelas, status, versi, tanggal, ukuran', async () => {
    const h = pasangPerangkat(m, () => ok(daftar()));
    await tunggu();

    assert.deepEqual(h.permintaan.map((p) => [p.url, p.cfg.params]), [[URL_DAFTAR, undefined]]);
    const teks = h.teks();
    assert.match(teks, /Perangkat ajar/);
    const urut = ['Ganjil 2026/2027', 'KKTP', 'Prota', 'Genap 2026/2027', 'Modul ajar'].map((t) => teks.indexOf(t));
    assert.ok(urut.every((n, i) => n >= 0 && (i === 0 || n > urut[i - 1])), teks);
    assert.match(teks, /Akidah Akhlak · Kelas VII A/);
    assert.match(teks, /- · Kelas -/, 'mapel dan kelas yang terhapus tampil "-"');
    assert.match(teks, /Disetujui \| .*Menunggu validasi \| .*Perlu revisi/);
    assert.match(teks, /Versi 2, diunggah 22 Desember 2026/);
    assert.match(teks, /Versi 1, diunggah 31 Desember 2026/, 'tanggal zona sekolah tidak bergeser');
    assert.match(teks, /PDF 209 KiB · Word 48\.1 KiB/);
    assert.match(teks, /PDF 3 MiB · Word 900 B/);
    assert.doesNotMatch(teks, /undefined|null|NaN|\bAnda\b|siswa/i);
    assert.equal(h.pilihanTahun().props.label, 'Tahun ajaran perangkat ajar');
    assert.equal(h.pilihanTahun().props.value, TA_AKTIF);
  });

  it('tombol PDF dan Word sesuai ketersediaan, dengan nama aksesibel unik', async () => {
    const h = pasangPerangkat(m, () => ok(daftar()));
    await tunggu();

    const tombol = h.tombolUnduh();
    assert.deepEqual(tombol.map((t) => [t.props['data-unduh'], t.props.children]), [
      ['pdf', 'Unduh PDF'], ['word', 'Unduh Word'], ['pdf', 'Unduh PDF'], ['pdf', 'Unduh PDF'], ['word', 'Unduh Word'],
    ]);
    assert.equal(tombol[0].props['aria-label'], 'Unduh PDF KKTP Akidah Akhlak kelas VII A semester Ganjil 2026/2027');
    assert.equal(tombol[1].props['aria-label'], 'Unduh Word KKTP Akidah Akhlak kelas VII A semester Ganjil 2026/2027');
    const label = tombol.map((t) => t.props['aria-label']);
    assert.equal(new Set(label).size, label.length);
    assert.ok(tombol.every((t) => t.props.disabled === false));
  });

  it('pdf atau word null, atau tanpa versi terkirim: tombolnya tidak ada', async () => {
    const h = pasangPerangkat(m, () => ok(daftar({
      dokumen: [
        dokumen(DOK_KKTP, { pdf: null, word: null }),
        dokumen('d-2', { versi_terakhir: null, diunggah_pada: null, status: 'belum_unggah' }),
      ],
    })));
    await tunggu();

    assert.deepEqual(h.tombolUnduh(), []);
    assert.match(h.teks(), /Belum ada berkas yang dapat diunduh\..*Belum ada versi terkirim/);
    assert.match(h.teks(), /Belum diunggah/);
  });

  it('ukuran tidak terbaca: tanpa label format yang menggantung', async () => {
    const h = pasangPerangkat(m, () => ok(daftar({
      dokumen: [
        dokumen(DOK_KKTP, { pdf: { nama: 'a.pdf', ukuran: null }, word: null }),
        dokumen('d-2', { pdf: { nama: 'b.pdf', ukuran: 'besar' }, word: { nama: 'b.docx', ukuran: 900 } }),
      ],
    })));
    await tunggu();

    assert.equal(h.tombolUnduh().length, 3);
    const keterangan = h.semua('Typography').filter((t) => t.props.variant === 'caption').map(teksPohon);
    assert.deepEqual(keterangan, ['Word 900 B']);
  });

  it('status asing tampil netral tanpa menjatuhkan; draf diabaikan', async () => {
    const draf = { versi: 4, diunggah_pada: '2026-12-28T09:05:00+07:00', pdf: { nama: 'd.pdf', ukuran: 1 }, word: null };
    const h = pasangPerangkat(m, () => ok(daftar({ dokumen: [dokumen(DOK_KKTP, { status: 'diarsipkan', draf })] })));
    await tunggu();

    const [chip] = h.semua('Chip');
    assert.deepEqual([chip.props.label, chip.props.color], ['Status lain', 'default']);
    assert.doesNotMatch(h.teks(), /[Dd]raf|Versi 4/);
    assert.equal(h.tombolUnduh().length, 2);
  });

  it('tahun tanpa dokumen: kalimat kosong, pemilih tetap ada', async () => {
    const h = pasangPerangkat(m, () => ok(daftar({ dokumen: [] })));
    await tunggu();
    assert.match(h.teks(), /Belum ada perangkat ajar pada tahun ajaran ini\./);
    assert.notEqual(h.pilihanTahun(), null);
  });

  it('dipilih null: pesan kosong, tanpa pemilih dan tanpa galat', async () => {
    const h = pasangPerangkat(m, () => ok({ data: { tahun_ajaran: [], dipilih: null, dokumen: [] } }));
    await tunggu();
    assert.match(h.teks(), /Belum ada perangkat ajar yang diunggah\./);
    assert.equal(h.pilihanTahun(), null);
    assert.deepEqual(h.semua('Alert'), []);
  });

  it('jawaban bukan objek atau bukan larik tidak menjatuhkan halaman', async () => {
    for (const badan of ['<html></html>', { data: { tahun_ajaran: 'x', dokumen: {} } }, null]) {
      const h = pasangPerangkat(m, () => ok(badan));
      await tunggu();
      assert.match(h.teks(), /Belum ada perangkat ajar yang diunggah\./, JSON.stringify(badan));
    }
  });
});

describe('pemilih tahun', () => {
  it('label memuat nama dan jumlah; satu GET per tahun; kembali ke bawaan memakai tembolok', async () => {
    const h = pasangPerangkat(m, (_u, cfg) => ok(daftar(cfg.params ? { dokumen: [PROTA] } : {})));
    await tunggu();
    assert.match(h.teks(), /2026\/2027 \(aktif\), 3 dokumen/);
    assert.match(h.teks(), /2025\/2026, 30 dokumen/);

    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();
    assert.equal(h.pilihanTahun().props.value, TA_LALU);
    assert.equal(h.tombolUnduh().length, 1);

    h.pilihanTahun().props.onChange({ target: { value: TA_AKTIF } });
    h.teks();
    await tunggu();
    assert.deepEqual(h.permintaan.map((p) => p.cfg.params), [undefined, { tahun_ajaran_id: TA_LALU }]);
    assert.equal(h.tombolUnduh().length, 5);
    assert.ok(h.permintaan.every((p) => p.url === URL_DAFTAR), 'tidak ada permintaan per dokumen');
  });

  it('banyak dokumen tetap satu permintaan (jangan N+1)', async () => {
    const banyak = Array.from({ length: 60 }, (_, i) => dokumen(`d-${i}`));
    const h = pasangPerangkat(m, () => ok(daftar({ dokumen: banyak })));
    await tunggu();
    assert.equal(h.tombolUnduh().length, 120);
    assert.equal(h.permintaan.length, 1);
  });

  it('kunci kueri memuat userId: akun lain tidak melihat tembolok akun sebelumnya', async () => {
    const queryClient = new QueryClient();
    const h = pasangPerangkat(m, (_u, cfg, ke) => ok(daftar(ke === 1 ? {} : { dokumen: [] })), { queryClient });
    await tunggu();
    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();

    h.gantiAkun('u-2');
    h.teks();
    await tunggu();
    assert.deepEqual(h.permintaan.at(-1).cfg.params, undefined, 'pilihan tahun akun lama tidak terbawa');
    assert.match(h.teks(), /Belum ada perangkat ajar pada tahun ajaran ini\./);
    assert.ok(queryClient.getQueryCache().findAll({ queryKey: ['guru-arsip-perangkat', 'u-2'] }).length > 0);
  });

  it('ganti akun: pemilih tahun akun lama tidak tampil selama akun baru memuat atau sesudah gagal', async () => {
    const lambat = tertunda();
    const h = pasangPerangkat(m, (_u, _c, ke) => (ke === 1 ? ok(daftar()) : lambat.janji));
    await tunggu();
    assert.notEqual(h.pilihanTahun(), null);

    h.gantiAkun('u-2');
    h.teks();
    await tunggu();
    assert.equal(h.permintaan.length, 2);
    assert.equal(h.pilihanTahun(), null, 'selama memuat');
    assert.doesNotMatch(h.teks(), /2026\/2027 \(aktif\)/);

    lambat.gagal(galatHttp(500, {}));
    await tunggu();
    assert.match(h.teks(), /Daftar perangkat ajar gagal dimuat\./);
    assert.equal(h.pilihanTahun(), null, 'sesudah gagal');
  });

  it('jawaban daftar terlambat sesudah ganti tahun tidak ditampilkan', async () => {
    const lambat = tertunda();
    const h = pasangPerangkat(m, (_u, cfg) => (cfg.params ? lambat.janji : ok(daftar())));
    await tunggu();
    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();
    h.pilihanTahun().props.onChange({ target: { value: TA_AKTIF } });
    h.teks();
    await tunggu();
    lambat.selesai(ok(daftar({ dokumen: [] })));
    await tunggu();
    assert.equal(h.pilihanTahun().props.value, TA_AKTIF);
    assert.equal(h.tombolUnduh().length, 5);
  });
});

describe('galat daftar', () => {
  it('404 berkode untuk tahun yang bukan pilihan: kembali ke tahun bawaan dengan catatan, tanpa halaman galat', async () => {
    const h = pasangPerangkat(m, (_u, cfg) => (cfg.params
      ? galatHttp(404, { msg: 'Dokumen tidak ditemukan', kode: 'TIDAK_DITEMUKAN' })
      : ok(daftar())));
    await tunggu();
    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();

    assert.equal(h.pilihanTahun().props.value, TA_AKTIF);
    assert.equal(h.tombolUnduh().length, 5);
    assert.deepEqual(h.semua('Alert'), []);
    assert.match(h.teks(), /Tahun ajaran itu tidak tersedia di Arsip perangkat ajar\. Ditampilkan tahun ajaran bawaan\./);
    assert.equal(h.permintaan.length, 2, 'tahun bawaan dari tembolok, tanpa GET tambahan');
  });

  it('404 berkode pada tahun bawaan: pesan dan Coba lagi, tanpa permintaan berulang', async () => {
    const h = pasangPerangkat(m, (_u, _c, ke) => (ke === 1
      ? galatHttp(404, { msg: 'Dokumen tidak ditemukan', kode: 'TIDAK_DITEMUKAN' })
      : ok(daftar())));
    await tunggu();
    assert.match(h.teks(), /Tahun ajaran itu tidak tersedia di Arsip perangkat ajar\./);
    await tunggu();
    assert.equal(h.permintaan.length, 1);

    h.tombol('Coba lagi').props.onClick();
    await tunggu();
    assert.equal(h.permintaan.length, 2);
    assert.equal(h.tombolUnduh().length, 5);
  });

  it('404 tanpa kode (server lama): bagian ini tersembunyi', async () => {
    for (const badan of [{ error: 'Endpoint not found' }, { message: 'Tidak ditemukan' }, '<html></html>']) {
      const h = pasangPerangkat(m, () => galatHttp(404, badan));
      await tunggu();
      assert.equal(h.pohon(), null, JSON.stringify(badan));
    }
  });

  it('400 berkode: pesan server dan tombol kembali ke tahun bawaan', async () => {
    const h = pasangPerangkat(m, (_u, cfg) => (cfg.params
      ? galatHttp(400, { message: 'Parameter tahun_ajaran_id tidak valid.', kode: 'PARAMETER_ID_TIDAK_VALID' })
      : ok(daftar())));
    await tunggu();
    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();

    assert.match(h.teks(), /Parameter tahun_ajaran_id tidak valid\./);
    assert.notEqual(h.pilihanTahun(), null, 'pemilih tetap ada saat galat');
    h.tombol('Tampilkan tahun bawaan').props.onClick();
    h.teks();
    await tunggu();
    assert.equal(h.tombolUnduh().length, 5);
  });

  it('400 berkode pada tahun bawaan: Coba lagi mengulang satu GET', async () => {
    const h = pasangPerangkat(m, (_u, _c, ke) => (ke === 1
      ? galatHttp(400, { message: 'Parameter tidak sah.', kode: 'PARAMETER_ID_TIDAK_VALID' })
      : ok(daftar())));
    await tunggu();
    assert.match(h.teks(), /Parameter tidak sah\./);
    assert.equal(h.tombol('Tampilkan tahun bawaan'), null);

    h.tombol('Coba lagi').props.onClick();
    await tunggu();
    assert.equal(h.permintaan.length, 2);
    assert.deepEqual(h.permintaan[1].cfg.params, undefined);
    assert.equal(h.tombolUnduh().length, 5);
  });

  it('403: persona disegarkan, pesan tampil tanpa tombol ulang', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['konteks', 'u-1'], { persona: [] });
    const h = pasangPerangkat(m, () => galatHttp(403, { msg: 'Akses ditolak' }), { queryClient });
    await tunggu();
    assert.match(h.teks(), /Akses ditolak/);
    await tunggu();
    assert.equal(queryClient.getQueryState(['konteks', 'u-1']).isInvalidated, true);
    assert.equal(h.tombol('Coba lagi'), null);
  });

  it('jaringan putus: pesan dan Coba lagi mengulang satu GET', async () => {
    const h = pasangPerangkat(m, (_u, _c, ke) => (ke === 1 ? new Error('Network Error') : ok(daftar())));
    await tunggu();
    assert.match(h.teks(), /Gagal terhubung ke server/);
    h.tombol('Coba lagi').props.onClick();
    await tunggu();
    assert.equal(h.permintaan.length, 2);
    assert.equal(h.tombolUnduh().length, 5);
  });
});

describe('teks', () => {
  it('tanpa "Anda" pada semua keadaan bagian ini', async () => {
    const keadaan = [
      () => ok(daftar()), () => ok({ data: { tahun_ajaran: TAHUN, dipilih: TA_AKTIF, dokumen: [] } }),
      () => galatHttp(500, {}), () => new Error('Network Error'), () => ok(daftar({ dokumen: [KKTP] })),
    ];
    for (const jawab of keadaan) {
      const h = pasangPerangkat(m, jawab);
      await tunggu();
      assert.doesNotMatch(h.teks(), /\bAnda\b/);
    }
  });
});
