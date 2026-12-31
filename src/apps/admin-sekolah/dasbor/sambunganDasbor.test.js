// Sambungan dasbor admin: render nyata (MUI asli) dengan jawaban contoh di cache, degradasi 404 per blok, dan alur
// keputusan izin beserta "Urungkan" (C1). Data contoh hanya ada di berkas uji ini.
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { tanggalDiZona } from './aturan/waktu.js';

const AKAR_SRC = fileURLToPath(new URL('../../../', import.meta.url));
// Data "hari ini" harus bertanggal hari ini menurut zona sekolah.
const HARI_INI = tanggalDiZona('Asia/Jakarta');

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
    tanggal, hariSekolah: true, lengkap: true, muridTerdaftar: 1100, muridWajib: 1080, hadir, terlambat: 28, sakit: 35, izin: 20,
    tanpaKeterangan: 35, belumTercatat: 0, sesiWajib: 120, sesiBelumDiisi: 2,
  });
  const sesi = (i, status) => ({
    sesiId: `s${i}`, jamMulai: '07:00', jamSelesai: '08:30', kelas: { id: i, nama: `X RPL ${i}` }, mapel: { id: 1, nama: 'Matematika' },
    guru: { pegawaiId: 1, nama: 'Sri Wahyuni' }, status, wajibIsi: true, bisaDiingatkan: true, diingatkanPada: null, bolehLagiPada: null,
  });
  // Kunci yang sama dengan halaman Sesi Mengajar (akun 'a', tanggal hari ini).
  const KUNCI_SESI_HARI_INI = ['sesi-mengajar', 'a', undefined, 'daftar', `kini:${HARI_INI}`];
  const META = { tanggal: HARI_INI, hariIni: HARI_INI, keadaan: 'ada', jamServer: '11:30', zona: 'Asia/Jakarta' };
  const DASAR = [
    [['jumlahSiswa'], 1080], [['jumlahKelas'], 30], [['jumlahGuru'], 70],
    [['perizinanSiswa'], [{ id: 1, status: 'Menunggu', nama_siswa: 'Bunga Lestari', kelas: 'X RPL 1', jenis_izin: 'Izin', tanggal_izin: 'hari ini' }]],
    [['perizinanPegawai'], [{ id: 2, status: 'Menunggu', nama_pegawai: 'Agus Salim', jenis_izin: 'Izin', tanggal_izin: '28 Jan' }]],
    // Jam pulang 07.00 sudah lewat pada waktu hitung (11.30 WIB): naik atau turun boleh disebut.
    [['dasbor', 'jam-pulang'], '07:00'],
    [KUNCI_SESI_HARI_INI, { meta: META, daftar: Array.from({ length: 12 }, (_v, i) => sesi(i + 1, i < 2 ? 'belum_diisi' : 'sudah_diisi')) }],
    [['dasbor', 'kehadiran', HARI_INI], { tanggal: HARI_INI, segmen: [{ kunci: 'hadir', label: 'Hadir', jumlah: 990 }, { kunci: 'alpa', label: 'Tanpa keterangan', jumlah: 35 }], terlambat: 28, total: 1025 }],
  ];
  const LENGKAP = [
    ...DASAR,
    [['pengumuman-admin', 'daftar', 'terbaru', 'a', undefined], [{
      id: 1, judul: 'Pembagian rapor', tujuan: ['wali'], cakupan: 'semua', status: 'terkirim', terkirimAt: '2027-01-24T01:00:00Z',
      jadwalKirimAt: null, penerima: 1080, dibaca: 810,
    }]],
    [['dasbor', 'ringkasan', HARI_INI], { tanggal: HARI_INI, dihitungPada: `${HARI_INI}T04:30:00Z`, hariIni: hari('2027-01-25', 990), seri: [hari('2027-01-18', 994), hari('2027-01-25', 990)], pembanding: hari('2027-01-18', 994) }],
    [['dasbor', 'peta', HARI_INI], {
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
    assert.match(html, /aria-label="XII 10, Selasa, 19 Januari 2027: tidak wajib hadir"/);
  });

  it('temuan 6: jawaban bertanggal lain tidak ditampilkan sebagai "hari ini"', () => {
    const lama = (data) => (data.meta ? { ...data, meta: { ...data.meta, tanggal: '2000-01-01' } } : { ...data, tanggal: '2000-01-01' });
    const kemarin = LENGKAP.map(([kunci, data]) => (data.meta || (kunci[0] === 'dasbor' && data.tanggal) ? [kunci, lama(data)] : [kunci, data]));
    const isi = teks(m.gambar(kemarin));
    assert.equal(isi.match(/Menunggu data hari ini\./g).length, 3, 'ringkasan, rincian, sesi');
    assert.doesNotMatch(isi, /Menampilkan 8 dari 12 sesi/);
    assert.match(isi, /Sesi belum diisi -/);
  });

  it('endpoint baru belum terpasang: hanya bloknya yang kosong, blok lain tetap tampil', () => {
    const isi = teks(m.gambar([...DASAR, [['dasbor', 'ringkasan', HARI_INI], BELUM], [['dasbor', 'peta', HARI_INI], BELUM]]));
    assert.equal(isi.match(/Data belum tersedia/g).length, 2);
    assert.match(isi, /Semua 4/);
    assert.match(isi, /Menampilkan 8 dari 12 sesi/);
    assert.match(isi, /Sakit|Hadir/);
  });
});

describe('keputusan izin dan Urungkan', () => {
  let hook;
  let ambilGenerasiSesi;
  let naikkanGenerasiSesi;
  before(async () => {
    // Modul sesi diambil dari bundel yang sama supaya generasinya sama dengan milik hook.
    const mod = await muatModulUji({ hook: 'src/apps/admin-sekolah/dasbor/blok/useKeputusanAntrean.js', sesi: 'src/utils/cacheSesi.js' }, {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: async () => ({ data: { data: { id: 1, status: globalThis.__statusKini } } }),
          put: (url, badan) => globalThis.__klien('put', url, badan),
          post: (url, badan) => globalThis.__klien('post', url, badan),
        };`,
        'konteksToast\\.js$': 'export const useToast = () => (toast) => globalThis.__toast.push(toast);',
      },
    });
    hook = mod.hook.default;
    ({ ambilGenerasiSesi, naikkanGenerasiSesi } = mod.sesi);
  });

  const butir = { kunci: 'murid:1', jenis: 'murid', id: 1, nama: 'Bunga' };
  const C1 = { token: 'abc', sampai: '2027-01-25T04:30:30Z' };
  const disetujui = (lebih) => ({ data: { msg: 'ok', data: { id: 1, status: 'Disetujui', ...lebih } } });
  let kirim;
  let muat;
  let tulis;
  let jawaban;
  let mutasiLain;
  let cacheMutasi;
  const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 260); });
  const galatHttp = (status, data = {}, headers = {}) => () => { throw Object.assign(new Error(String(status)), { response: { status, data, headers } }); };

  beforeEach(() => {
    kirim = [];
    muat = [];
    tulis = [];
    mutasiLain = 0;
    cacheMutasi = [];
    globalThis.__toast = [];
    globalThis.__statusKini = 'Menunggu';
    jawaban = (_cara, _url, badan) => ({ data: { msg: 'ok', data: { id: 1, status: badan.status } } });
    globalThis.__klien = async (cara, url, badan) => { kirim.push([cara, url, badan]); return jawaban(cara, url, badan); };
    // Sesi baru per uji: kunci "hasil belum pasti" milik uji sebelumnya tidak terbawa.
    naikkanGenerasiSesi();
    globalThis.__uji = {
      queryClient: {
        invalidateQueries: ({ queryKey }) => muat.push(queryKey.join('/')),
        cancelQueries: async () => {},
        getQueryState: () => undefined,
        setQueryData: (kunci, ubah) => tulis.push([kunci.join('/'), ubah([{ id: 1, status: 'Menunggu' }])]),
        isMutating: () => mutasiLain,
      },
      useMutation: (opsi) => ({
        isPending: false,
        mutate: async (vars, panggilan) => {
          try {
            const konteks = await opsi.onMutate?.(vars);
            const hasil = await opsi.mutationFn(vars);
            cacheMutasi.push({ vars, hasil });
            opsi.onSuccess?.(hasil, vars, konteks);
            panggilan?.onSuccess?.(hasil, vars, konteks);
          } catch (galat) {
            opsi.onError?.(galat, vars, { generasiSesi: ambilGenerasiSesi() });
            panggilan?.onError?.(galat, vars);
          }
          opsi.onSettled?.();
        },
      }),
    };
  });

  let bongkarHook = [];
  // Dibongkar sesudah tiap uji supaya pewaktu kunci "belum pasti" tidak menahan proses uji.
  afterEach(() => { bongkarHook.forEach((fn) => fn()); bongkarHook = []; });
  const pasang = () => {
    let hasil;
    const r = renderDangkal(() => { hasil = hook('murid:1'); return null; });
    bongkarHook.push(r.bongkar);
    r.render();
    return () => { r.render(); return hasil; };
  };
  const toast = () => globalThis.__toast;

  it('Setujui: satu PUT dengan prasyarat, daftar diperbarui dari jawaban, tanpa token tidak ada "Urungkan"', async () => {
    const ambil = pasang();
    ambil().putuskan(butir, 'Disetujui');
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    assert.deepEqual(kirim, [['put', '/api/v1/admin-sekolah/perizinan-siswa/1', { status: 'Disetujui', catatan_admin: '', status_sebelumnya: 'Menunggu' }]]);
    assert.equal(toast()[0].judul, 'Izin disetujui');
    assert.ok(!toast()[0].aksi);
    // Angka sidebar membaca daftar ini: tetap benar walau muat ulang berikutnya gagal.
    assert.deepEqual(tulis, [['perizinanSiswa', [{ id: 1, status: 'Disetujui' }]]]);
    assert.deepEqual(muat, ['perizinanSiswa', 'perizinanSiswa/1', 'dasbor/ringkasan', 'dasbor/kehadiran', 'dasbor/peta', 'sesi-mengajar']);
  });

  it('temuan 7: token tidak masuk cache mutasi; "Urungkan" memanggil rute C1 tanpa mutasi', async () => {
    jawaban = (cara) => (cara === 'put' ? disetujui({ urungkan: undefined }) : { data: { data: { id: 1, status: 'Menunggu' } } });
    jawaban = (cara) => (cara === 'put'
      ? { data: { msg: 'ok', data: { id: 1, status: 'Disetujui', urungkan: C1 } } }
      : { data: { data: { id: 1, status: 'Menunggu' } } });
    const ambil = pasang();
    const awal = Date.now();
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    const { aksi } = toast()[0];
    assert.equal(aksi.label, 'Urungkan');
    // Tenggat dihitung sejak jawaban diterima, tidak dari jam perangkat lawan jam server.
    assert.ok(aksi.sampai >= awal + 30_000 && aksi.sampai <= Date.now() + 30_000);
    assert.equal(kirim.length, 1, 'tidak ada POST sebelum diminta');
    aksi.jalankan();
    await tunggu();
    assert.deepEqual(kirim[1], ['post', '/api/v1/admin-sekolah/perizinan-siswa/1/urungkan', { token: 'abc' }]);
    assert.equal(toast()[1].judul, 'Keputusan diurungkan');
    assert.equal(cacheMutasi.length, 1);
    assert.doesNotMatch(JSON.stringify(cacheMutasi[0].vars), /abc/);
    assert.deepEqual(tulis.at(-1), ['perizinanSiswa', [{ id: 1, status: 'Menunggu' }]]);
  });

  it('temuan 7: 429 saat mengurungkan menawarkan "Urungkan" lagi dengan tenggat yang sama', async () => {
    let coba = 0;
    jawaban = (cara) => {
      if (cara === 'put') return { data: { data: { id: 1, status: 'Disetujui', urungkan: C1 } } };
      coba += 1;
      return coba === 1 ? galatHttp(429)() : { data: { data: { id: 1, status: 'Menunggu' } } };
    };
    const ambil = pasang();
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    const { aksi } = toast()[0];
    aksi.jalankan();
    await tunggu();
    assert.equal(toast()[1].judul, 'Belum bisa diurungkan');
    assert.equal(toast()[1].aksi.sampai, aksi.sampai);
    toast()[1].aksi.jalankan();
    await tunggu();
    assert.equal(toast()[2].judul, 'Keputusan diurungkan');
  });

  it('Tolak mengirim alasan sebagai catatan_admin, tanpa "Urungkan" walau server mengirim token', async () => {
    jawaban = () => ({ data: { data: { id: 1, status: 'Ditolak', urungkan: C1 } } });
    let ditutup = 0;
    pasang()().putuskan(butir, 'Ditolak', 'Bukti belum lengkap', () => { ditutup += 1; });
    await tunggu();
    assert.deepEqual(kirim[0][2], { status: 'Ditolak', catatan_admin: 'Bukti belum lengkap', status_sebelumnya: 'Menunggu' });
    assert.ok(!toast()[0].aksi);
    assert.equal(ditutup, 1);
  });

  it('temuan 1: izin yang sudah diputuskan tidak dikirim, diberitahukan, dan dialognya ditutup', async () => {
    globalThis.__statusKini = 'Disetujui';
    let ditutup = 0;
    pasang()().putuskan(butir, 'Ditolak', 'x', () => { ditutup += 1; });
    await tunggu();
    assert.deepEqual(kirim, []);
    assert.equal(toast()[0].judul, 'Izin sudah diputuskan');
    assert.match(toast()[0].teks, /Disetujui/);
    assert.equal(ditutup, 1);
    assert.deepEqual(tulis, [['perizinanSiswa', [{ id: 1, status: 'Disetujui' }]]]);
  });

  it('temuan 4: 2xx tanpa identitas bukan sukses: hasil belum pasti, daftar dimuat ulang, baris tidak disingkirkan', async () => {
    jawaban = () => ({ data: { msg: 'ok' } });
    const ambil = pasang();
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    assert.deepEqual(toast(), []);
    assert.match(ambil().pesan.teks, /belum dapat dipastikan/);
    assert.ok(muat.includes('perizinanSiswa'));
    assert.equal(ambil().tersimpan(butir.kunci), false);
  });

  it('keluar lalu masuk halaman selagi PUT berjalan: keputusan kedua tidak dikirim', async () => {
    mutasiLain = 1;
    pasang()().putuskan(butir, 'Disetujui');
    await tunggu();
    assert.deepEqual(kirim, []);
    assert.equal(toast()[0].judul, 'Keputusan masih dikirim');
  });

  it('temuan 13: jawaban sesudah sesi berganti tidak memicu toast, tulisan cache, atau muat ulang', async () => {
    jawaban = async () => { naikkanGenerasiSesi(); return disetujui(); };
    pasang()().putuskan(butir, 'Disetujui');
    await tunggu();
    assert.deepEqual([toast(), tulis, muat], [[], [], []]);
  });

  it('409 menampilkan pesan server dan memuat ulang daftar; 429 menjeda tombol', async () => {
    jawaban = galatHttp(409, { msg: 'Semester izin sudah dikunci.', kode: 'SEMESTER_TERKUNCI' });
    const ambil = pasang();
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    assert.equal(ambil().pesan.teks, 'Semester izin sudah dikunci.');
    assert.ok(muat.includes('perizinanSiswa'));
    jawaban = galatHttp(429, {}, { 'retry-after': '1' });
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    assert.equal(ambil().nonaktif, true);
    assert.equal(ambil().jeda, true);
    assert.match(ambil().pesan.teks, /Coba lagi/);
  });
});

describe('penyegaran berkala', () => {
  it('tiap menit, kecuali endpoint yang belum terpasang', async () => {
    const mod = await muatModulUji({ kueri: 'src/apps/admin-sekolah/dasbor/kueri.js' }, {
      tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };' },
    });
    const { kueriRingkasan } = mod.kueri;
    const { refetchInterval, retry, queryKey } = kueriRingkasan('2027-01-25');
    assert.deepEqual(queryKey, ['dasbor', 'ringkasan', '2027-01-25']);
    assert.equal(retry, false);
    assert.equal(refetchInterval({ state: { data: { belumTersedia: true } } }), false);
    assert.equal(refetchInterval({ state: { data: undefined, error: { response: { status: 403 } } } }), false);
    assert.equal(refetchInterval({ state: { data: undefined } }), 60_000);
  });
});
