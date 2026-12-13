// Sambungan dasbor admin: render nyata (MUI asli) dengan jawaban contoh di cache, degradasi 404 per blok, dan alur
// keputusan izin beserta "Urungkan" (C1). Data contoh hanya ada di berkas uji ini.
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const AKAR_SRC = fileURLToPath(new URL('../../../', import.meta.url));

describe('halaman dasbor (render nyata)', () => {
  let m;
  before(async () => {
    const keluar = join(mkdtempSync(join(tmpdir(), 'uji-dasbor-admin-')), 'bundel.cjs');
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
          import IsiDasbor from 'src/apps/admin-sekolah/dasbor/IsiDasbor';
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
                <PenyediaPemilih><IsiDasbor /></PenyediaPemilih>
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
    m = createRequire(import.meta.url)(keluar);
  });

  const teks = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const BELUM = { belumTersedia: true };
  const hari = (tanggal, hadir) => ({
    tanggal, hariSekolah: true, lengkap: true, muridTerdaftar: 1080, hadir, terlambat: 28, sakit: 35, izin: 20,
    tanpaKeterangan: 35, belumTercatat: 0, sesiWajib: 120, sesiBelumDiisi: 2,
  });
  const sesi = (i, status) => ({
    kunci: `s${i}`, jadwalId: i, jamMulai: '07:00', jamSelesai: '08:30', kelas: `X RPL ${i}`, mapel: 'Matematika', guru: 'Sri Wahyuni',
    statusServer: status, diingatkanPada: null,
  });
  const DASAR = [
    [['jumlahSiswa'], 1080], [['jumlahKelas'], 30], [['jumlahGuru'], 70],
    [['perizinanSiswa'], [{ id: 1, status: 'Menunggu', nama_siswa: 'Bunga Lestari', kelas: 'X RPL 1', jenis_izin: 'Izin', tanggal_izin: 'hari ini' }]],
    [['perizinanPegawai'], [{ id: 2, status: 'Menunggu', nama_pegawai: 'Agus Salim', jenis_izin: 'Izin', tanggal_izin: '28 Jan' }]],
    [['dasbor', 'sesi'], Array.from({ length: 12 }, (_v, i) => sesi(i + 1, i < 2 ? 'Lewat, belum diisi' : 'Sudah diisi'))],
    [['dasbor', 'kehadiran'], { segmen: [{ kunci: 'hadir', label: 'Hadir', jumlah: 990 }, { kunci: 'alpa', label: 'Tanpa keterangan', jumlah: 35 }], terlambat: 28, total: 1025 }],
  ];
  const LENGKAP = [
    ...DASAR,
    [['pengumuman-admin', 'daftar'], [{
      id: 1, judul: 'Pembagian rapor', tujuan: ['wali'], cakupan: 'semua', status: 'terkirim', terkirimAt: '2027-01-24T01:00:00Z',
      jadwalKirimAt: null, penerima: 1080, dibaca: 810,
    }]],
    [['dasbor', 'ringkasan'], { tanggal: '2027-01-25', dihitungPada: '2027-01-25T04:30:00Z', hariIni: hari('2027-01-25', 990), seri: [hari('2027-01-18', 994), hari('2027-01-25', 990)], pembanding: hari('2027-01-18', 994) }],
    [['dasbor', 'peta'], {
      hari: [{ tanggal: '2027-01-18', lengkap: true }, { tanggal: '2027-01-19', lengkap: false }],
      kelas: Array.from({ length: 10 }, (_v, i) => ({
        id: i + 1, nama: `XII ${i + 1}`, tingkatId: 3, tingkat: 'XII', jumlahMurid: 36, total: i,
        harian: [{ tanggal: '2027-01-18', lengkap: true, kbm: true, tidakHadir: i }, { tanggal: '2027-01-19', lengkap: false, kbm: false, tidakHadir: null }],
      })),
    }],
  ];

  it('semua blok tampil berurutan dengan angka dari satu jawaban per sumber', () => {
    const html = m.gambar(LENGKAP);
    const isi = teks(html);
    for (const harus of [
      /SMK Contoh Nusantara · 1\.080 murid · 30 kelas · 70 guru · Diperbarui 11\.30 WIB/,
      /Unduh Laporan Kehadiran.*Absensi Manual.*Scan QR-Code/,
      /91,7 % dari 1\.080 murid/, /turun 0,4 poin dari Senin lalu/,
      /Semua 4/, /Izin murid 1/, /Izin pegawai 1/, /Sesi belum diisi 2/, /lewat /,
      /Menampilkan 8 dari 12 sesi/,
      /8 dari 10 kelas/, /Sedikit 0-1 2-3 4-5 6-7 8\+ Banyak/,
    ]) assert.match(isi, harus);
    const urutan = [
      'Perlu ditindaklanjuti', 'Sesi mengajar hari ini', 'Rincian kehadiran murid hari ini', 'Kelas yang perlu dicek', 'Pengumuman sekolah', 'Pembagian rapor',
    ].map((j) => isi.indexOf(j));
    assert.ok(urutan.every((posisi) => posisi >= 0));
    assert.deepEqual(urutan, [...urutan].sort((a, b) => a - b));
    assert.doesNotMatch(isi, /Data belum tersedia/);
    // Peta panas: satu perhentian Tab, sel kosong bertanda (bukan 0).
    assert.equal([...html.matchAll(/<button[^>]*tabindex="0"[^>]*aria-label="XII \d+, /g)].length, 1);
    assert.match(html, /aria-label="XII 10, Selasa, 19 Januari 2027: tidak ada pelajaran"/);
  });

  it('endpoint baru belum terpasang: hanya bloknya yang kosong, blok lain tetap tampil', () => {
    const isi = teks(m.gambar([...DASAR, [['dasbor', 'ringkasan'], BELUM], [['dasbor', 'peta'], BELUM]]));
    assert.equal(isi.match(/Data belum tersedia/g).length, 2);
    assert.match(isi, /Semua 4/);
    assert.match(isi, /Menampilkan 8 dari 12 sesi/);
    assert.match(isi, /Sakit|Hadir/);
  });
});

describe('keputusan izin dan Urungkan', () => {
  let hook;
  before(async () => {
    const mod = await muatModulUji({ hook: 'src/apps/admin-sekolah/dasbor/blok/useKeputusanAntrean.js' }, {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          put: (url, badan) => globalThis.__klien('put', url, badan),
          post: (url, badan) => globalThis.__klien('post', url, badan),
        };`,
        'konteksToast\\.js$': 'export const useToast = () => (toast) => globalThis.__toast.push(toast);',
        '(^|/)kueri\\.js$': "export const KUNCI_ANGKA = [['dasbor', 'ringkasan']];",
      },
    });
    hook = mod.hook.default;
  });

  const butir = { kunci: 'murid:1', jenis: 'murid', id: 1, nama: 'Bunga' };
  let kirim;
  let muat;
  let jawaban;
  const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 260); });

  beforeEach(() => {
    kirim = [];
    muat = [];
    globalThis.__toast = [];
    jawaban = () => ({ data: { msg: 'ok' } });
    globalThis.__klien = async (cara, url, badan) => { kirim.push([cara, url, badan]); return jawaban(cara, url); };
    globalThis.__uji = {
      queryClient: { invalidateQueries: ({ queryKey }) => muat.push(queryKey.join('/')) },
      useMutation: (opsi) => ({
        isPending: false,
        mutate: async (vars, panggilan) => {
          try {
            const hasil = await opsi.mutationFn(vars);
            opsi.onSuccess?.(hasil, vars);
            panggilan?.onSuccess?.(hasil, vars);
          } catch (galat) {
            opsi.onError?.(galat, vars);
          }
          opsi.onSettled?.();
        },
      }),
    };
  });

  const pasang = () => {
    let hasil;
    const r = renderDangkal(() => { hasil = hook('murid:1'); return null; });
    r.render();
    return () => { r.render(); return hasil; };
  };

  it('Setujui langsung mengirim satu PUT; tanpa token tidak ada "Urungkan"', async () => {
    const ambil = pasang();
    ambil().putuskan(butir, 'Disetujui');
    ambil().putuskan(butir, 'Disetujui');
    assert.deepEqual(kirim, [['put', '/api/v1/admin-sekolah/perizinan-siswa/1', { status: 'Disetujui', catatan_admin: '' }]]);
    await tunggu();
    assert.equal(globalThis.__toast[0].judul, 'Izin disetujui');
    assert.ok(!globalThis.__toast[0].aksi);
    assert.deepEqual(muat, ['perizinanSiswa', 'dasbor/ringkasan']);
  });

  it('dengan token: "Urungkan" memanggil rute C1 lalu memuat ulang', async () => {
    jawaban = (cara) => (cara === 'put'
      ? { data: { data: { urungkan: { token: 'abc', sampai: '2027-01-25T04:30:30Z' } } } }
      : { data: { data: { id: 1, status: 'Menunggu' } } });
    const ambil = pasang();
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    const { aksi } = globalThis.__toast[0];
    assert.equal(aksi.label, 'Urungkan');
    assert.equal(kirim.length, 1, 'tidak ada POST sebelum diminta');
    aksi.jalankan();
    await tunggu();
    assert.deepEqual(kirim[1], ['post', '/api/v1/admin-sekolah/perizinan-siswa/1/urungkan', { token: 'abc' }]);
    assert.equal(globalThis.__toast[1].judul, 'Keputusan diurungkan');
  });

  it('Tolak mengirim alasan sebagai catatan_admin, tanpa "Urungkan" walau server mengirim token', async () => {
    jawaban = () => ({ data: { data: { urungkan: { token: 'abc', sampai: '2027-01-25T04:30:30Z' } } } });
    let ditutup = 0;
    pasang()().putuskan(butir, 'Ditolak', 'Bukti belum lengkap', () => { ditutup += 1; });
    await tunggu();
    assert.deepEqual(kirim[0][2], { status: 'Ditolak', catatan_admin: 'Bukti belum lengkap' });
    assert.ok(!globalThis.__toast[0].aksi);
    assert.equal(ditutup, 1);
  });

  it('409 menampilkan pesan server dan memuat ulang daftar; 429 menjeda tombol', async () => {
    jawaban = () => { throw Object.assign(new Error('409'), { response: { status: 409, data: { msg: 'Izin ini sudah diputuskan.' }, headers: {} } }); };
    const ambil = pasang();
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    assert.equal(ambil().pesan.teks, 'Izin ini sudah diputuskan.');
    assert.ok(muat.includes('perizinanSiswa'));
    jawaban = () => { throw Object.assign(new Error('429'), { response: { status: 429, data: {}, headers: { 'retry-after': '1' } } }); };
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    assert.equal(ambil().nonaktif, true);
    assert.match(ambil().pesan.teks, /Coba lagi/);
  });
});

describe('penyegaran berkala', () => {
  it('tiap menit, kecuali endpoint yang belum terpasang', async () => {
    const mod = await muatModulUji({ kueri: 'src/apps/admin-sekolah/dasbor/kueri.js' }, {
      tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' },
    });
    const { kueriRingkasan } = mod.kueri;
    const { refetchInterval } = kueriRingkasan();
    assert.equal(refetchInterval({ state: { data: { belumTersedia: true } } }), false);
    assert.equal(refetchInterval({ state: { data: undefined } }), 60_000);
  });
});
