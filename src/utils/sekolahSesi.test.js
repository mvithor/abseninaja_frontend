// Data sekolah di sesi web (SS-W): pembantu murni, penyimpanan di store pengguna (login dan /konteks), pembersihan saat
// keluar, dan tidak adanya panggilan jaringan baru. Yang dipakai sungguhan: userSlice dengan store Redux nyata, useKonteks
// dengan QueryClient dan QueryObserver nyata; hanya klien HTTP yang ditiru.
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { muatModulUji, renderDangkal } from './ujiKomponen.js';
import {
  KUNCI_FITUR_PRESENSI_PEGAWAI, adaFiturAktif, fiturAktifSama, labelJabatanKepala, labelJabatanKepalaKecil,
  normalisasiBentukPendidikan, normalisasiFiturAktif, normalisasiSekolahNama, pilihFiturAktif, pilihLabelJabatanKepala,
  pilihLabelJabatanKepalaKecil, pilihNamaSekolah,
} from './sekolahSesi.js';

const jwt = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;
const TOKEN = jwt({ userId: 7, name: 'Pegawai Uji', role: 'pegawai', personas: ['kepala_sekolah'], exp: 4102444800 });

describe('labelJabatanKepala', () => {
  it('madrasah (MI, MTs, MA) memakai Kepala Madrasah', () => {
    ['MI', 'MTs', 'MA'].forEach((kode) => assert.equal(labelJabatanKepala(kode), 'Kepala Madrasah', kode));
  });

  it('bentuk lain memakai Kepala Sekolah', () => {
    ['SD', 'SMP', 'SMA', 'SMK', 'MAK'].forEach((kode) => assert.equal(labelJabatanKepala(kode), 'Kepala Sekolah', kode));
  });

  it('null, kosong, huruf kecil atau besar yang berbeda, spasi, dan nilai asing memakai Kepala Sekolah', () => {
    [null, undefined, '', ' ', 'mi', 'mts', 'ma', 'MTS', 'Mi', 'MI ', ' MA', 'MAN', 'PAUD', 'madrasah', 0, 1, true, [], ['MI'], {}, { kode: 'MI' }]
      .forEach((nilai) => assert.equal(labelJabatanKepala(nilai), 'Kepala Sekolah', JSON.stringify(nilai)));
  });

  it('bentuk huruf kecil untuk kalimat', () => {
    assert.equal(labelJabatanKepalaKecil('MA'), 'kepala madrasah');
    assert.equal(labelJabatanKepalaKecil('SMA'), 'kepala sekolah');
    assert.equal(labelJabatanKepalaKecil(null), 'kepala sekolah');
  });
});

describe('adaFiturAktif', () => {
  it('kunci yang ada dikenali (kontrol positif) dan yang tidak ada ditolak', () => {
    assert.equal(adaFiturAktif(['lad', 'presensi_pegawai'], 'presensi_pegawai'), true);
    assert.equal(adaFiturAktif(['lad'], 'presensi_pegawai'), false);
    assert.equal(adaFiturAktif([], 'presensi_pegawai'), false);
  });

  it('aman terhadap null, undefined, dan bukan larik', () => {
    [null, undefined, 'presensi_pegawai', 0, {}, { 0: 'presensi_pegawai', length: 1 }, new Set(['presensi_pegawai'])]
      .forEach((nilai) => assert.equal(adaFiturAktif(nilai, 'presensi_pegawai'), false, String(nilai)));
  });

  it('kunci kosong atau bukan teks tidak pernah cocok', () => {
    assert.equal(adaFiturAktif([''], ''), false);
    assert.equal(adaFiturAktif(['x'], undefined), false);
    assert.equal(adaFiturAktif(['x'], null), false);
  });

  it('kunci presensi sama dengan kunci sakelar di backend', () => {
    assert.equal(KUNCI_FITUR_PRESENSI_PEGAWAI, 'presensi_pegawai');
  });
});

describe('normalisasi', () => {
  it('nama sekolah: dipangkas, kosong dan bukan teks menjadi null', () => {
    assert.equal(normalisasiSekolahNama('  MTs Contoh  '), 'MTs Contoh');
    assert.equal(normalisasiSekolahNama('MTs Contoh'), 'MTs Contoh');
    [null, undefined, '', '   ', '\n\t', 12, {}, [], true].forEach((nilai) => assert.equal(normalisasiSekolahNama(nilai), null, String(nilai)));
  });

  it('bentuk pendidikan: dipangkas, kosong dan bukan teks menjadi null, huruf tidak diubah', () => {
    assert.equal(normalisasiBentukPendidikan(' MTs '), 'MTs');
    assert.equal(normalisasiBentukPendidikan('mts'), 'mts');
    assert.equal(normalisasiBentukPendidikan(null), null);
    assert.equal(normalisasiBentukPendidikan(''), null);
    assert.equal(normalisasiBentukPendidikan(5), null);
  });

  it('fitur aktif: hanya teks tak kosong tanpa kembar, bukan larik menjadi []', () => {
    assert.deepEqual(normalisasiFiturAktif(['lad', ' presensi_pegawai ', 'lad', '', '  ', null, 3, {}]), ['lad', 'presensi_pegawai']);
    [null, undefined, 'lad', 0, {}, { lad: true }].forEach((nilai) => assert.deepEqual(normalisasiFiturAktif(nilai), [], String(nilai)));
    assert.deepEqual(normalisasiFiturAktif([]), []);
  });

  it('fiturAktifSama membedakan isi dan urutan', () => {
    assert.equal(fiturAktifSama(['a', 'b'], ['a', 'b']), true);
    assert.equal(fiturAktifSama(['a', 'b'], ['b', 'a']), false);
    assert.equal(fiturAktifSama(['a'], ['a', 'b']), false);
    assert.equal(fiturAktifSama(null, []), false);
  });
});

describe('pemilih state', () => {
  it('membaca dari state.user dan tahan terhadap state lama tanpa bidang itu', () => {
    const state = { user: { bentukPendidikan: 'MTs', sekolahNama: ' MTs Contoh ', fiturAktif: ['lad'] } };
    assert.equal(pilihLabelJabatanKepala(state), 'Kepala Madrasah');
    assert.equal(pilihLabelJabatanKepalaKecil(state), 'kepala madrasah');
    assert.equal(pilihNamaSekolah(state), 'MTs Contoh');
    assert.deepEqual(pilihFiturAktif(state), ['lad']);
    [undefined, null, {}, { user: null }, { user: {} }, { user: { fiturAktif: null, sekolahNama: 5, bentukPendidikan: 7 } }].forEach((lama) => {
      assert.equal(pilihLabelJabatanKepala(lama), 'Kepala Sekolah');
      assert.equal(pilihNamaSekolah(lama), null);
      assert.deepEqual(pilihFiturAktif(lama), []);
    });
  });

  it('fitur kosong selalu rujukan yang sama (aman untuk useSelector)', () => {
    assert.equal(pilihFiturAktif({ user: {} }), pilihFiturAktif(undefined));
  });
});

describe('penyimpanan di sesi dan /konteks', () => {
  let m;
  let store;
  let klien;
  let queryClient;

  before(async () => {
    m = await muatModulUji(
      { aksi: 'src/store/apps/user/userSlice', konteks: 'src/hooks/useKonteks.js' },
      { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a), delete: (...a) => globalThis.__klien.delete(...a) };' } },
    );
  });

  const sesi = () => store.getState().user;
  const masuk = (lebih = {}) => store.dispatch(m.aksi.setUser({ name: 'Pegawai Uji', role: 'pegawai', userId: 7, accessToken: TOKEN, ...lebih }));

  beforeEach(() => {
    store = configureStore({ reducer: { user: m.aksi.default } });
    queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
    klien = {
      panggilan: [],
      jawaban: { success: true, data: { persona: [{ kode: 'kepala_sekolah', label: 'Kepala Sekolah' }] } },
      get: async (jalur) => { klien.panggilan.push(['get', jalur]); return { data: klien.jawaban }; },
      post: async (jalur) => { klien.panggilan.push(['post', jalur]); return { data: {} }; },
      delete: async (jalur) => { klien.panggilan.push(['delete', jalur]); return { data: {} }; },
    };
    globalThis.__klien = klien;
  });
  after(() => { queryClient?.clear(); });

  /** Memasang useKonteks dengan observer nyata; `segarkan` mengambil ulang dan mengulang render. */
  const pasangKonteks = () => {
    let pengamat;
    globalThis.__uji = {
      get state() { return store.getState(); },
      dispatch: (aksi) => store.dispatch(aksi),
      queryClient,
      useQuery: (opsi) => {
        if (!pengamat) { pengamat = new QueryObserver(queryClient, opsi); pengamat.subscribe(() => {}); } else pengamat.setOptions(opsi);
        return pengamat.getCurrentResult();
      },
    };
    const r = renderDangkal(() => m.konteks.default());
    const tunggu = async () => { await new Promise((s) => { setTimeout(s, 15); }); r.render(); await new Promise((s) => { setTimeout(s, 5); }); };
    return {
      tunggu,
      segarkan: async () => { await pengamat.refetch(); await tunggu(); },
      bongkar: () => { r.bongkar(); pengamat?.destroy(); },
    };
  };

  it('keadaan awal: tanpa sekolah, bentuk kosong, fitur kosong', () => {
    assert.equal(sesi().sekolahNama, null);
    assert.equal(sesi().bentukPendidikan, null);
    assert.deepEqual(sesi().fiturAktif, []);
  });

  it('login membawa ketiga bidang dan menyimpannya (nama dipangkas)', () => {
    masuk({ sekolahNama: '  MTs Contoh ', bentukPendidikan: 'MTs', fiturAktif: ['lad', 'presensi_pegawai'] });
    assert.equal(sesi().sekolahNama, 'MTs Contoh');
    assert.equal(sesi().bentukPendidikan, 'MTs');
    assert.deepEqual(sesi().fiturAktif, ['lad', 'presensi_pegawai']);
    assert.equal(pilihLabelJabatanKepala(store.getState()), 'Kepala Madrasah');
    assert.equal(adaFiturAktif(pilihFiturAktif(store.getState()), 'presensi_pegawai'), true);
  });

  it('login tanpa bidang (server lama) atau dengan null dan bentuk asing tidak memecahkan sesi', () => {
    masuk();
    assert.equal(sesi().isLoggedIn, true);
    assert.equal(sesi().sekolahNama, null);
    assert.equal(sesi().bentukPendidikan, null);
    assert.deepEqual(sesi().fiturAktif, []);
    masuk({ sekolahNama: null, bentukPendidikan: null, fiturAktif: null });
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []]);
    masuk({ sekolahNama: 42, bentukPendidikan: { x: 1 }, fiturAktif: 'presensi_pegawai' });
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []]);
    assert.equal(pilihLabelJabatanKepala(store.getState()), 'Kepala Sekolah');
    assert.equal(sesi().isLoggedIn, true);
  });

  it('super admin dan guru mandiri: null, null, [] disimpan apa adanya', () => {
    masuk({ sekolahNama: null, bentukPendidikan: null, fiturAktif: [] });
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []]);
  });

  it('keluar atau ganti akun membersihkan ketiga bidang lewat jalur yang ada (clearUser dan setUser)', () => {
    masuk({ sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['presensi_pegawai'] });
    store.dispatch(m.aksi.clearUser());
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []]);
    masuk({ sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['presensi_pegawai'] });
    masuk({ userId: 8 });
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []], 'akun berikutnya tidak mewarisi sekolah lama');
  });

  it('setDataSekolah diabaikan bila belum login, dan menolak isi yang bukan objek', () => {
    store.dispatch(m.aksi.setDataSekolah({ sekolahNama: 'X', bentukPendidikan: 'MA', fiturAktif: ['lad'] }));
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []]);
    masuk({ sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['lad'] });
    [null, undefined, 'x', 5, []].forEach((isi) => store.dispatch(m.aksi.setDataSekolah(isi)));
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], ['MTs Contoh', 'MTs', ['lad']]);
  });

  it('setDataSekolah: bidang yang ada menimpa, bidang yang tidak ada dibiarkan, null berarti tidak ada', () => {
    masuk({ sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['lad', 'presensi_pegawai'] });
    store.dispatch(m.aksi.setDataSekolah({ fiturAktif: ['lad'] }));
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], ['MTs Contoh', 'MTs', ['lad']]);
    store.dispatch(m.aksi.setDataSekolah({ sekolahNama: ' MTs Baru ', bentukPendidikan: 'MA' }));
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], ['MTs Baru', 'MA', ['lad']]);
    store.dispatch(m.aksi.setDataSekolah({ sekolahNama: null, bentukPendidikan: null, fiturAktif: null }));
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []]);
  });

  it('isi sama tidak mengganti rujukan larik fitur (penyegaran berkala tidak merender ulang menu)', () => {
    masuk({ fiturAktif: ['lad', 'presensi_pegawai'] });
    const sebelum = sesi().fiturAktif;
    store.dispatch(m.aksi.setDataSekolah({ fiturAktif: ['lad', 'presensi_pegawai'] }));
    assert.equal(sesi().fiturAktif, sebelum);
  });

  it('/konteks menimpa fitur dari login: sakelar mati lalu nyala tanpa login ulang', async () => {
    masuk({ sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['lad', 'presensi_pegawai'] });
    klien.jawaban = { success: true, data: { persona: [], sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['lad'] } };
    const k = pasangKonteks();
    await k.tunggu();
    assert.deepEqual(sesi().fiturAktif, ['lad'], 'nilai dari login yang basi harus kalah');
    klien.jawaban = { success: true, data: { persona: [], sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['lad', 'presensi_pegawai'] } };
    await k.segarkan();
    assert.deepEqual(sesi().fiturAktif, ['lad', 'presensi_pegawai']);
    k.bongkar();
  });

  it('/konteks mengisi nama dan bentuk bila login belum membawanya', async () => {
    masuk();
    klien.jawaban = { success: true, data: { persona: [], sekolahNama: ' MA Contoh ', bentukPendidikan: 'MA', fiturAktif: [] } };
    const k = pasangKonteks();
    await k.tunggu();
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], ['MA Contoh', 'MA', []]);
    k.bongkar();
  });

  it('/konteks server lama (tanpa bidang) membiarkan nilai yang ada dan tetap memperbarui persona', async () => {
    masuk({ sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['presensi_pegawai'] });
    klien.jawaban = { success: true, data: { persona: [{ kode: 'guru_bk', label: 'Guru BK' }] } };
    const k = pasangKonteks();
    await k.tunggu();
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], ['MTs Contoh', 'MTs', ['presensi_pegawai']]);
    assert.deepEqual(sesi().daftarPersona.map((p) => p.kode), ['guru_bk'], 'kontrol positif: persona memang diperbarui dari jawaban yang sama');
    k.bongkar();
  });

  it('/konteks untuk akun tanpa sekolah (null, null, []) mengosongkan nilai lama', async () => {
    masuk({ sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['presensi_pegawai'] });
    klien.jawaban = { success: true, data: { persona: [], sekolahNama: null, bentukPendidikan: null, fiturAktif: [] } };
    const k = pasangKonteks();
    await k.tunggu();
    assert.deepEqual([sesi().sekolahNama, sesi().bentukPendidikan, sesi().fiturAktif], [null, null, []]);
    k.bongkar();
  });

  it('tidak ada panggilan jaringan baru: tiap penyegaran persis satu GET /api/v1/konteks', async () => {
    masuk({ sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['presensi_pegawai'] });
    klien.jawaban = { success: true, data: { persona: [], sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif: ['lad'] } };
    const k = pasangKonteks();
    await k.tunggu();
    assert.deepEqual(klien.panggilan, [['get', '/api/v1/konteks']]);
    await k.segarkan();
    assert.deepEqual(klien.panggilan, [['get', '/api/v1/konteks'], ['get', '/api/v1/konteks']]);
    assert.equal(klien.panggilan.filter(([metode]) => metode !== 'get').length, 0);
    k.bongkar();
  });
});

describe('kebersihan berkas SS-W', () => {
  const SRC = fileURLToPath(new URL('..', import.meta.url));
  const BERKAS = [
    'utils/sekolahSesi.js',
    'layouts/full/vertical/sidebar/menuSekolah.js',
    'apps/kepala-sekolah/komponen/KepalaRingkasan.jsx',
    'apps/kepala-sekolah/usePenggunaKepsek.js',
    'apps/presensi-pegawai/DaftarRiwayat.jsx',
    'hooks/useKonteks.js',
  ];

  it('tanpa console, em dash, kata "Anda", dan istilah "siswa" pada teks', () => {
    BERKAS.forEach((jalur) => {
      const isi = readFileSync(`${SRC}${jalur}`, 'utf8');
      assert.doesNotMatch(isi, /console\./, jalur);
      assert.doesNotMatch(isi, /—/, jalur);
      assert.doesNotMatch(isi, /\bAnda\b|\banda\b/, jalur);
      assert.doesNotMatch(isi, /siswa/i, jalur);
    });
  });

  it('pembantu murni tidak menyentuh penyimpanan peramban atau jaringan', () => {
    const isi = readFileSync(`${SRC}utils/sekolahSesi.js`, 'utf8');
    assert.doesNotMatch(isi, /localStorage|sessionStorage|document\.cookie|axios|fetch\(|^import /m);
  });
});
