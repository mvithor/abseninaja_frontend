// Keadaan kosong dasbor admin: sumber penyiapan, status dan kuncian langkah, pemilihan keadaan, teks strip, peta tombol
// ke rute, lalu render nyata tiap keadaan. Data contoh hanya ada di berkas uji ini.
import { mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { ALASAN_TERKUNCI, PERINGATAN, susunPanel } from './aturan/penyiapan.js';
import {
  akhirBarisKepala, stripBelumAda, stripLibur, susunKeadaan, tampilPeringatanJam, teksSekolahBerikutnya,
} from './aturan/keadaan.js';
import { RUTE, RUTE_TETAP, RUTE_UBAH, TAUTAN_LANJUTAN, tujuanLangkah } from './aturan/tujuan.js';
import { JALUR_PENYIAPAN, ambilPenyiapan, petakanPenyiapan } from './sumber/penyiapan.js';
import { petakanRingkasan } from './sumber/ringkasan.js';
import { tanggalDiZona } from './aturan/waktu.js';

const AKAR_SRC = fileURLToPath(new URL('../../../', import.meta.url));

const jawaban = (selesai) => ({
  data: {
    selesai: selesai.length === 8,
    jumlah_selesai: selesai.length,
    langkah: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ n, selesai: selesai.includes(n) })),
  },
});
const siap = (selesai) => petakanPenyiapan(jawaban(selesai));
const langkah = (panel, n) => panel.tahap.flatMap((t) => t.langkah).find((l) => l.n === n);

describe('sumber penyiapan', () => {
  it('memetakan bentuk kontrak', () => {
    assert.deepEqual(siap([1, 3]), { selesai: false, langkah: new Set([1, 3]) });
    assert.equal(siap([1, 2, 3, 4, 5, 6, 7, 8]).selesai, true);
  });

  it('bentuk lain ditolak, tidak ditebak', () => {
    for (const badan of [{}, { data: {} }, { data: { langkah: [{ n: 1, selesai: true }] } }, { data: { langkah: jawaban([]).data.langkah.map((l) => ({ n: l.n })) } }]) {
      assert.throws(() => petakanPenyiapan(badan), (g) => g.bentukAsing === true);
    }
  });

  it('404 menjadi belum tersedia, galat lain dilempar; hanya satu jalur yang dipanggil', async () => {
    const dipanggil = [];
    const klien = (status) => ({
      get: async (jalur) => {
        dipanggil.push(jalur);
        throw Object.assign(new Error('gagal'), { response: { status } });
      },
    });
    assert.deepEqual(await ambilPenyiapan(klien(404)), { belumTersedia: true });
    await assert.rejects(ambilPenyiapan(klien(500)));
    assert.deepEqual(dipanggil, [JALUR_PENYIAPAN, JALUR_PENYIAPAN]);
  });
});

describe('panel Siapkan sekolah', () => {
  it('sekolah baru: status, kuncian, dan alasannya seperti rancangan', () => {
    const panel = susunPanel(siap([1]));
    assert.equal(panel.keterangan, '1 dari 8 langkah selesai. Tahap A sudah cukup untuk mulai absen gerbang.');
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [langkah(panel, n).status, langkah(panel, n).alasan ?? null]), [
      ['selesai', null], ['terbuka', null], ['terbuka', null], ['terkunci', ALASAN_TERKUNCI[2]], ['terkunci', ALASAN_TERKUNCI[4]],
      ['terkunci', ALASAN_TERKUNCI[2]], ['terkunci', ALASAN_TERKUNCI[4]], ['terkunci', ALASAN_TERKUNCI[7]],
    ]);
    assert.deepEqual([2, 3].map((n) => [langkah(panel, n).berikut, langkah(panel, n).tanda]), [[true, 'Langkah berikut'], [false, 'Jangan dilewati']]);
    assert.equal(langkah(panel, 1).tanda, 'Selesai');
    assert.deepEqual(panel.tahap.map((t) => [t.jumlah, t.total, t.semua]), [[1, 5, false], [0, 3, false]]);
    assert.equal(panel.tahap[0].sub, 'Setelah langkah 5, murid sudah bisa dipindai di gerbang.');
  });

  it('tahap A selesai: terciut, langkah 6 berikutnya, langkah 7 menunggu guru', () => {
    const panel = susunPanel(siap([1, 2, 3, 4, 5]));
    assert.equal(panel.keterangan, '5 dari 8 langkah selesai. Lanjutkan tahap B agar sesi mengajar muncul di dasbor.');
    assert.equal(panel.tahap[0].semua, true);
    assert.equal(panel.tahap[0].sub, 'Murid sudah bisa dipindai di gerbang.');
    assert.equal(langkah(panel, 6).berikut, true);
    assert.equal(langkah(panel, 7).alasan, 'Impor guru dulu');
  });

  it('peringatan memakai kalimat yang diverifikasi dan hilang setelah langkahnya selesai', () => {
    const baru = susunPanel(siap([]));
    assert.deepEqual([2, 3, 5, 8].map((n) => langkah(baru, n).peringatan), [
      'Tanpa semester aktif, impor murid, wali kelas, jadwal, dan absen ditolak.',
      'Selama jam sekolah belum diisi, semua murid yang memindai tercatat Hadir, absen pulang ditolak, dan alpa otomatis tidak berjalan.',
      'Saat impor dari Excel, email harus @gmail.com.',
      'Slot jam pelajaran harus berkategori KBM; pada kategori lain guru dan mata pelajaran tidak ikut tersimpan.',
    ]);
    assert.equal(langkah(susunPanel(siap([1, 2, 3])), 3).peringatan, null);
    assert.equal(Object.keys(PERINGATAN).length, 4);
  });

  it('tidak tampil tanpa jawaban atau bila delapan langkah selesai', () => {
    assert.equal(susunPanel(null), null);
    assert.equal(susunPanel(siap([1, 2, 3, 4, 5, 6, 7, 8])), null);
  });
});

const HARI = '2027-01-31';
const hari = (tanggal, lain = {}) => ({
  tanggal, hariSekolah: true, lengkap: true, muridTerdaftar: 1080, muridWajib: 1080, hadir: 975, terlambat: 31, sakit: 20, izin: 10,
  tanpaKeterangan: 22, sesiWajib: 120, sesiBelumDiisi: 0, ...lain,
});
const kosongHari = (tanggal, lain = {}) => hari(tanggal, {
  muridWajib: null, hadir: null, terlambat: null, sakit: null, izin: null, tanpaKeterangan: null, sesiWajib: null, sesiBelumDiisi: null, ...lain,
});
const ringkasanLibur = {
  tanggal: HARI, hariIni: kosongHari(HARI, { hariSekolah: false }),
  seri: [hari('2027-01-29'), hari('2027-01-30'), kosongHari(HARI, { hariSekolah: false })],
  pembanding: kosongHari('2027-01-24', { hariSekolah: false }),
};
const ringkasanSepi = { tanggal: HARI, hariIni: hari(HARI, { hadir: 0, sakit: 0, izin: 0, tanpaKeterangan: 0 }), seri: [], pembanding: null };

describe('pemilihan keadaan', () => {
  const dasar = { penyiapan: siap([1]), jumlahMurid: 0, ringkasan: ringkasanSepi, hariIni: HARI };

  it('sekolah baru hanya bila penyiapan berjalan dan murid memang nol', () => {
    const k = susunKeadaan(dasar);
    assert.deepEqual([k.baru, k.awal, k.libur, k.perluTahunAjaran, k.belumAdaJadwal], [true, false, false, true, true]);
    assert.equal(susunKeadaan({ ...dasar, jumlahMurid: null }).baru, false);
    assert.equal(susunKeadaan({ ...dasar, penyiapan: null }).baru, false);
    assert.equal(susunKeadaan({ ...dasar, penyiapan: siap([1, 2]) }).perluTahunAjaran, false);
  });

  it('menunggu absensi pertama: tahap A jalan dan belum ada satu pun catatan', () => {
    const tahapA = { ...dasar, penyiapan: siap([1, 2, 3, 4, 5]), jumlahMurid: 1080 };
    assert.equal(susunKeadaan(tahapA).awal, true);
    assert.equal(susunKeadaan({ ...tahapA, ringkasan: { ...ringkasanSepi, seri: [hari('2027-01-30')] } }).awal, false);
    // Catatan tanpa keterangan saja sudah absensi: bukan "menunggu absensi pertama".
    const alpa = { ...ringkasanSepi, hariIni: hari(HARI, { hadir: 0, sakit: 0, izin: 0, tanpaKeterangan: 12 }) };
    assert.equal(susunKeadaan({ ...tahapA, ringkasan: alpa }).awal, false);
    // Libur semester (tanpa semester aktif) bukan "belum pernah absen".
    assert.equal(susunKeadaan({ ...tahapA, penyiapan: siap([1, 3, 4, 5]) }).awal, false);
    assert.equal(susunKeadaan({ ...tahapA, ringkasan: { belumTersedia: true } }).awal, false);
  });

  it('hari libur dari ringkasan; hari ekstrakurikuler dengan sesi tetap hari berjalan', () => {
    const libur = { penyiapan: null, jumlahMurid: 1080, ringkasan: ringkasanLibur, hariIni: HARI };
    assert.equal(susunKeadaan(libur).libur, true);
    assert.equal(susunKeadaan({ ...libur, sesiAda: true }).libur, false);
    assert.equal(susunKeadaan({ ...libur, ringkasan: { ...ringkasanLibur, hariIni: kosongHari(HARI, { hariSekolah: false, sesiWajib: 40 }) } }).libur, false);
    // Jawaban untuk tanggal lain tidak dipakai.
    assert.equal(susunKeadaan({ ...libur, hariIni: '2027-02-01' }).libur, false);
  });

  it('tanpa penyiapan perilaku halaman tidak berubah', () => {
    const k = susunKeadaan({ penyiapan: null, jumlahMurid: 1080, ringkasan: ringkasanSepi, hariIni: HARI });
    assert.deepEqual([k.baru, k.awal, k.libur, k.belumAdaJadwal, akhirBarisKepala(k)], [false, false, false, false, null]);
  });
});

describe('teks strip dan spanduk', () => {
  it('hari libur: tiap keterangan berada di kolomnya sendiri', () => {
    assert.deepEqual(stripLibur(ringkasanLibur).map((s) => [s.label, s.nilai, s.satuan, s.keterangan]), [
      ['Hadir hari ini', '–', '', 'Terakhir Sabtu, 30 Jan: 90,3%'],
      ['Tanpa keterangan', '–', '', 'Terakhir Sabtu: 22 murid'],
      ['Terlambat', '–', '', 'Terakhir Sabtu: 31 murid'],
      ['Sesi belum diisi', '0', 'sesi', 'Tidak ada sesi hari ini'],
    ]);
  });

  it('tanpa hari sekolah sebelumnya tidak ada angka karangan', () => {
    const teks = stripLibur({ ...ringkasanLibur, seri: [], pembanding: null }).map((s) => s.keterangan);
    assert.deepEqual(teks, Array(4).fill('Tidak ada sesi hari ini'));
  });

  it('sekolah baru dan menunggu absensi pertama', () => {
    assert.deepEqual(stripBelumAda({ baru: true }).map((s) => s.keterangan), [
      'Belum ada murid terdaftar', 'Muncul setelah absensi pertama', 'Muncul setelah absensi pertama', 'Muncul setelah jadwal diatur',
    ]);
    assert.equal(stripBelumAda({ baru: false })[0].keterangan, 'Belum ada absensi hari ini');
  });

  it('sesi berikutnya hanya dari server', () => {
    const berikut = { tanggal: '2027-02-01', jamMulai: '07:00' };
    assert.equal(teksSekolahBerikutnya(berikut), 'Senin, 1 Feb pukul 07.00');
    assert.equal(teksSekolahBerikutnya(berikut, { tahun: true }), 'Senin, 1 Feb 2027 pukul 07.00');
    assert.equal(teksSekolahBerikutnya({ tanggal: '2027-02-01', jamMulai: null }), 'Senin, 1 Feb');
    assert.equal(teksSekolahBerikutnya(null), '');
  });

  it('ringkasan meneruskan bidang opsional hanya bila ada', () => {
    const badan = (lain) => ({ data: { tanggal: HARI, hari_ini: { tanggal: HARI }, seri: [], ...lain } });
    assert.equal('sekolahBerikutnya' in petakanRingkasan(badan({ sekolah_berikutnya: null })), false);
    assert.deepEqual(petakanRingkasan(badan({ sekolah_berikutnya: { tanggal: '2027-02-01', jam_mulai: null } })).sekolahBerikutnya, { tanggal: '2027-02-01', jamMulai: null });
    assert.equal(petakanRingkasan(badan({ jam_sekolah_belum_diatur: true })).jamSekolahBelumDiatur, true);
    assert.equal('jamSekolahBelumDiatur' in petakanRingkasan(badan({ jam_sekolah_belum_diatur: false })), false);
  });

  it('peringatan jam sekolah tidak diulang bila panel sudah memuatnya', () => {
    const benar = { jamSekolahBelumDiatur: true };
    assert.equal(tampilPeringatanJam(benar, null), true);
    assert.equal(tampilPeringatanJam(benar, siap([1, 2])), false);
    assert.equal(tampilPeringatanJam(benar, siap([1, 2, 3])), true);
    assert.equal(tampilPeringatanJam(benar, siap([1, 2, 3, 4, 5, 6, 7, 8])), true);
    for (const tidak of [{}, { jamSekolahBelumDiatur: false }, undefined]) assert.equal(tampilPeringatanJam(tidak, null), false);
  });
});

describe('peta tombol ke rute', () => {
  const router = readFileSync(join(AKAR_SRC, 'routes/Router.jsx'), 'utf8');
  const awal = router.indexOf("path: 'dashboard/admin-sekolah'");
  const blok = router.slice(awal, router.indexOf("path: 'dashboard/", awal + 30));
  const terdaftar = new Set([...blok.matchAll(/path:\s*'([^']*)'/g)].map((c) => c[1]));

  it('setiap rute ada di Router', () => {
    const semua = [...Object.values(RUTE), ...Object.values(RUTE_UBAH), ...Object.values(RUTE_TETAP), ...Object.values(TAUTAN_LANJUTAN).map((t) => t.ke)];
    for (const rute of semua) assert.ok(terdaftar.has(rute.replace('/dashboard/admin-sekolah/', '')), rute);
  });

  const klien = (isi) => {
    const dipanggil = [];
    return {
      dipanggil,
      get: async (jalur) => {
        const nama = jalur.replace('/api/v1/admin-sekolah/', '');
        dipanggil.push(nama);
        if (!(nama in isi)) throw new Error('gagal');
        return { data: { data: isi[nama] } };
      },
    };
  };
  const tujuan = async (n, isi, konteks) => {
    const k = klien(isi);
    const ke = await tujuanLangkah(k, n, konteks);
    assert.ok(k.dipanggil.length <= 3, 'jumlah permintaan tetap');
    return ke.replace('/dashboard/admin-sekolah/', '');
  };
  const jam = { jam_masuk: '07:00', jam_terlambat: '07:15', jam_alpa: '09:00', jam_pulang: '15:00' };

  it('tujuan bergantung keadaan data saat tombol ditekan', async () => {
    assert.equal(await tujuan(2, { 'tahun-ajaran': [] }), 'tahun-ajaran');
    assert.equal(await tujuan(2, { 'tahun-ajaran': [{ id: 1 }] }), 'semester-ajaran');
    assert.equal(await tujuan(3, { 'pengaturan-jam': { ...jam, jam_alpa: null } }), 'pengaturan-jam');
    assert.equal(await tujuan(3, { 'pengaturan-jam': jam }), 'hari');
    assert.equal(await tujuan(4, { tingkat: [] }), 'tingkat');
    assert.equal(await tujuan(4, { tingkat: [{}], jurusan: [] }, { smk: true, jurusanAktif: true }), 'jurusan');
    assert.equal(await tujuan(4, { tingkat: [{}], jurusan: [] }, { smk: true, jurusanAktif: false }), 'kelas');
    assert.equal(await tujuan(4, { tingkat: [{}] }, { smk: false }), 'kelas');
    assert.equal(await tujuan(7, { 'mata-pelajaran': [] }), 'mata-pelajaran');
    assert.equal(await tujuan(7, { 'mata-pelajaran': [{}] }), 'guru-mapel');
    assert.equal(await tujuan(8, { waktu: [], 'dropdown/kategori-waktu': [] }), 'kategori-waktu');
    assert.equal(await tujuan(8, { waktu: [], 'dropdown/kategori-waktu': [{}] }), 'waktu');
    assert.equal(await tujuan(8, { waktu: [{}] }), 'jadwal-mapel');
  });

  it('tujuan tetap tidak meminta apa pun; penentu yang gagal memakai tujuan bawaan', async () => {
    assert.equal(await tujuan(1, {}), 'identitas-sekolah');
    assert.equal(await tujuan(5, {}), 'siswa/tambah');
    assert.equal(await tujuan(6, {}), 'pegawai/guru/tambah-guru');
    for (const [n, rute] of [[2, 'tahun-ajaran'], [3, 'pengaturan-jam'], [4, 'kelas'], [7, 'mata-pelajaran'], [8, 'jadwal-mapel']]) {
      assert.equal(await tujuan(n, {}), rute);
    }
  });
});

describe('render nyata tiap keadaan', () => {
  const HARI_INI = tanggalDiZona('Asia/Jakarta');
  let gambar;
  before(async () => {
    const keluar = join(mkdtempSync(join(tmpdir(), 'uji-dasbor-kosong-')), 'bundel.cjs');
    await build({
      stdin: {
        contents: `
          import React from 'react';
          import { renderToString } from 'react-dom/server';
          import { MemoryRouter } from 'react-router-dom';
          import { Provider } from 'react-redux';
          import { configureStore } from '@reduxjs/toolkit';
          import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
          import { ThemeProvider } from '@mui/material';
          import AdminSekolah from 'src/views/dashboard/AdminSekolah';
          import PenyediaPemilih from 'src/components/forms/pemilih/PenyediaPemilih';
          import { susunTema } from 'src/theme/susunTema.js';
          import { susunTemaAdmin } from 'src/theme/admin/susunTemaAdmin.js';
          const tema = susunTemaAdmin(susunTema({ mode: 'light', namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' }));
          export function gambar(isiCache) {
            const klien = new QueryClient();
            for (const [kunci, data] of isiCache) klien.setQueryData(kunci, data);
            const store = configureStore({ reducer: { user: () => ({ userId: 'a', sekolahNama: 'SMK Contoh Nusantara', timezone_sekolah: 'Asia/Jakarta' }) } });
            return renderToString(
              <Provider store={store}><QueryClientProvider client={klien}><ThemeProvider theme={tema}><MemoryRouter>
                <PenyediaPemilih><AdminSekolah /></PenyediaPemilih>
              </MemoryRouter></ThemeProvider></QueryClientProvider></Provider>,
            );
          }
        `,
        resolveDir: AKAR_SRC,
        loader: 'jsx',
      },
      outfile: keluar,
      bundle: true,
      format: 'cjs',
      platform: 'node',
      jsx: 'automatic',
      logLevel: 'silent',
      alias: { src: AKAR_SRC.replace(/\/$/, '') },
      define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"DEV":false}' },
      loader: { '.png': 'empty', '.svg': 'empty', '.css': 'empty' },
    });
    gambar = createRequire(import.meta.url)(keluar).gambar;
  });

  const teks = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const memuat = (html, ...potongan) => { for (const p of potongan) assert.ok(teks(html).includes(p), `tidak memuat: ${p}`); };
  const tanpa = (html, ...potongan) => { for (const p of potongan) assert.ok(!teks(html).includes(p), `masih memuat: ${p}`); };

  const hariSekarang = (lain) => ({ ...hari(HARI_INI), ...lain });
  const halaman = ({ selesai, penanda = false, murid = 0, kelas = 0, guru = 0, hariIni, seri = [], lainRingkasan = {}, peta = { hari: [], kelas: [] }, sesi = [], keadaanSesi = sesi.length ? 'ada' : 'tanpa_sesi', pengumuman = [], kehadiran = { segmen: [], terlambat: 0, total: 0 } }) => gambar([
    // Bentuk jawaban server (dsb-gabung@a8e2dd72): `data.pernah_absen`.
    ...(selesai ? [[['dasbor', 'penyiapan'], petakanPenyiapan({ data: { ...jawaban(selesai).data, pernah_absen: penanda } })]] : []),
    [['jumlahSiswa'], murid], [['jumlahKelas'], kelas], [['jumlahGuru'], guru],
    [['perizinanSiswa'], []], [['perizinanPegawai'], []],
    [['sesi-mengajar', 'a', undefined, 'daftar', `kini:${HARI_INI}`], { daftar: sesi, meta: { tanggal: HARI_INI, hariIni: HARI_INI, keadaan: keadaanSesi, jamServer: '11:30' } }],
    [['dasbor', 'ringkasan', HARI_INI], { tanggal: HARI_INI, hariIni, seri, pembanding: null, ...lainRingkasan }],
    [['dasbor', 'kehadiran', HARI_INI], { tanggal: HARI_INI, ...kehadiran }],
    [['dasbor', 'peta', HARI_INI], peta],
    [['pengumuman-admin', 'daftar', 'terbaru', 'a', undefined], pengumuman],
  ]);
  const nol = hariSekarang({ hadir: 0, sakit: 0, izin: 0, tanpaKeterangan: 0, sesiWajib: null, sesiBelumDiisi: null });

  it('sekolah baru', () => {
    const html = halaman({ selesai: [1], hariIni: nol, keadaanSesi: 'belum_ada_jadwal' });
    memuat(html,
      '0 murid · 0 kelas · 0 guru · Data belum diisi', 'Atur Tahun Ajaran', 'Siapkan sekolah', '1 dari 8 langkah selesai', 'Jangan dilewati',
      'Selesaikan tahun ajaran dulu', 'Atur mata pelajaran dulu', 'Sesudahnya, tidak wajib di awal:', 'Belum ada murid terdaftar',
      'Belum ada yang perlu ditindaklanjuti', 'Belum ada jadwal pelajaran', 'Belum ada data kehadiran', 'Belum ada kelas',
      'Kirim pengumuman pertama ke wali murid, murid, dan guru.');
    tanpa(html, 'Scan QR-Code', 'Lihat semua sesi', 'Semua kelas', 'Semester aktif belum diatur', 'Pengumuman disebar ke');
    assert.equal((html.match(/aria-disabled="true"/g) ?? []).length >= 2, true);
  });

  it('tahap A selesai, belum ada absensi', () => {
    const html = halaman({ selesai: [1, 2, 3, 4, 5], murid: 1080, kelas: 30, hariIni: nol, peta: { hari: [{ tanggal: HARI_INI, lengkap: false }], kelas: [{ id: 1, nama: 'X RPL 1', harian: [], total: 0 }] } });
    memuat(html,
      '1.080 murid · 30 kelas · 0 guru · Belum ada absensi hari ini', '5 dari 8 langkah selesai', '5 dari 5 selesai', 'Lihat 5 langkah',
      'Impor guru', 'Impor guru dulu', 'Belum ada absensi hari ini', 'Muncul setelah jadwal diatur', 'Scan QR-Code',
      'Kelas dengan murid tidak hadir terbanyak muncul setelah absensi pertama.');
    tanpa(html, 'Langkah 1.', 'Data belum diisi');
  });

  it('hari libur', () => {
    const libur = kosongHari(HARI_INI, { hariSekolah: false });
    const html = halaman({
      murid: 1080, kelas: 30, guru: 70, hariIni: libur, seri: [hari('2020-01-04')],
      lainRingkasan: { sekolahBerikutnya: { tanggal: '2027-02-01', jamMulai: '07:00' } },
    });
    memuat(html,
      '70 guru · Hari libur', 'Tidak ada sesi hari ini. Hari sekolah berikutnya Senin, 1 Feb pukul 07.00.', 'Lihat agenda',
      'Terakhir Sabtu, 4 Jan: 90,3%', 'Terakhir Sabtu: 22 murid', 'Terakhir Sabtu: 31 murid', 'Semua sudah ditindaklanjuti',
      'Hari libur. Hari sekolah berikutnya Senin, 1 Feb 2027 pukul 07.00.', 'Lihat jadwal pelajaran', 'Tidak ada kehadiran dicatat', 'Lihat semua sesi');
    tanpa(html, 'Siapkan sekolah');
    tanpa(halaman({ murid: 1080, hariIni: libur }), 'Hari sekolah berikutnya');
  });

  it('penyiapan belum terpasang: tanpa panel, blok kosong mengikuti data masing-masing', () => {
    const html = halaman({ murid: 1080, kelas: 30, guru: 70, hariIni: hariSekarang({}), peta: { hari: [], kelas: [] } });
    memuat(html, 'Unduh Laporan Kehadiran', 'Scan QR-Code', 'Semua sudah ditindaklanjuti', 'Tidak ada sesi hari ini', 'Belum ada data kehadiran', 'Belum ada kelas');
    tanpa(html, 'Siapkan sekolah', 'Hari libur', 'Data belum diisi', 'Belum ada jadwal pelajaran', 'Jam sekolah belum diatur');
  });

  it('sekolah berjalan: panel diganti satu banner ke langkah berikutnya', () => {
    const riwayat = { murid: 1080, kelas: 30, guru: 70, hariIni: nol, seri: [hari('2020-01-04')] };
    const html = halaman({ ...riwayat, selesai: [1, 2, 3, 4, 5, 6] });
    memuat(html, '2 langkah penyiapan belum selesai.', 'Berikutnya: Mata pelajaran dan guru pengampu.', 'Atur mata pelajaran');
    tanpa(html, 'Siapkan sekolah', 'Data belum diisi', 'Belum ada absensi hari ini');
    assert.match(html, /aria-label="Sembunyikan pengingat"/);
  });

  it('semester terkunci saat libur: hanya tahun ajaran, tidak bisa ditutup, tanpa "Belum ada jadwal"', () => {
    const html = halaman({
      selesai: [1, 3, 4, 5, 6], murid: 1080, kelas: 30, guru: 70,
      hariIni: kosongHari(HARI_INI, { hariSekolah: false }), seri: [hari('2020-01-04')],
    });
    memuat(html, 'Tahun ajaran dan semester belum diatur.', 'Tanpa semester aktif, impor murid, wali kelas, jadwal, dan absen ditolak.', 'Atur tahun ajaran', 'Tidak ada sesi hari ini');
    tanpa(html, 'Siapkan sekolah', 'langkah penyiapan belum selesai', 'Belum ada jadwal pelajaran');
    assert.doesNotMatch(html, /Sembunyikan pengingat/);
    assert.match(html, /href="\/dashboard\/admin-sekolah\/tahun-ajaran"/);
  });

  it('jam sekolah memakai spanduknya sendiri, tidak diulang di banner', () => {
    const riwayat = { murid: 1080, kelas: 30, guru: 70, hariIni: hariSekarang({}), lainRingkasan: { jamSekolahBelumDiatur: true } };
    const dua = halaman({ ...riwayat, selesai: [1, 2, 4, 5, 6, 7] });
    memuat(dua, 'Jam sekolah belum diatur, semua murid dicatat Hadir.', '1 langkah penyiapan belum selesai.', 'Berikutnya: Jam pelajaran dan jadwal.');
    const hanyaJam = halaman({ ...riwayat, selesai: [1, 2, 4, 5, 6, 7, 8] });
    memuat(hanyaJam, 'Jam sekolah belum diatur, semua murid dicatat Hadir.');
    tanpa(hanyaJam, 'penyiapan belum selesai', 'Siapkan sekolah');
  });

  it('penanda pernah_absen cukup walau tujuh hari tanpa catatan; tanpa keduanya panel penuh', () => {
    const sepi = { murid: 1080, kelas: 30, guru: 70, hariIni: nol, selesai: [1, 2, 3, 4, 5] };
    memuat(halaman(sepi), 'Siapkan sekolah', 'Belum ada absensi hari ini');
    const lama = halaman({ ...sepi, penanda: true });
    memuat(lama, '3 langkah penyiapan belum selesai.', 'Berikutnya: Guru, pegawai, dan wali kelas.', 'Impor guru');
    tanpa(lama, 'Siapkan sekolah', 'Belum ada absensi hari ini');
  });

  it('pernah_absen di luar jendela tujuh hari, semester terkunci: banner wajib, unduh arsip tetap aktif', () => {
    const html = halaman({ penanda: true, selesai: [1, 3, 4, 5, 6], murid: 1080, kelas: 30, guru: 70, hariIni: nol });
    memuat(html, 'Tahun ajaran dan semester belum diatur.', 'Unduh Laporan Kehadiran');
    tanpa(html, 'Siapkan sekolah', 'Belum ada absensi hari ini');
    assert.doesNotMatch(html, /aria-disabled="true"/);
  });

  it('murid sudah diimpor, hanya alpa otomatis: panel penuh, dan catatannya tetap tampil', () => {
    const alpa = hariSekarang({ hadir: 0, sakit: 0, izin: 0, terlambat: 0, tanpaKeterangan: 1080, sesiWajib: null, sesiBelumDiisi: null });
    const html = halaman({
      selesai: [1, 2, 3, 4, 5], murid: 1080, kelas: 30, hariIni: alpa, seri: [{ ...alpa, tanggal: '2020-01-04' }],
      kehadiran: { segmen: [{ kunci: 'alpa', label: 'Tanpa keterangan', jumlah: 1080 }], terlambat: 0, total: 1080 },
      peta: { hari: [{ tanggal: HARI_INI, lengkap: false }], kelas: [{ id: 1, nama: 'X RPL 1', total: 36, harian: [{ tanggal: HARI_INI, lengkap: false, kbm: true, tidakHadir: 36 }] }] },
    });
    memuat(html, 'Siapkan sekolah', '5 dari 8 langkah selesai', 'Tanpa keterangan 1.080 murid', 'X RPL 1');
    tanpa(html, 'penyiapan belum selesai', 'Belum ada absensi hari ini', 'Muncul setelah absensi pertama', 'Belum ada data kehadiran');
    // Unduh dan absensi manual tidak dinonaktifkan.
    assert.doesNotMatch(html, /aria-disabled="true"/);
  });

  it('peringatan jam sekolah dari ringkasan', () => {
    const lain = { jamSekolahBelumDiatur: true };
    memuat(halaman({ murid: 1080, hariIni: hariSekarang({}), lainRingkasan: lain }), 'Jam sekolah belum diatur, semua murid dicatat Hadir.', 'Atur jam sekolah');
    tanpa(halaman({ selesai: [1], hariIni: nol, lainRingkasan: lain }), 'Jam sekolah belum diatur, semua murid');
  });
});
