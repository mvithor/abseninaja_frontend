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
  KUNCI_FITUR_PRESENSI_PEGAWAI, adaFiturAktif, fiturAktifDiketahui, fiturAktifSama, fiturAktifUntukMenu, fiturDinyatakanMati, labelJabatanKepala, labelJabatanKepalaKecil,
  normalisasiBentukPendidikan, normalisasiFiturAktif, normalisasiSekolahNama, pilihFiturAktif, pilihLabelJabatanKepala,
  pilihFiturAktifDiketahui, pilihLabelJabatanKepalaKecil, pilihNamaSekolah,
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

describe('larik fitur diketahui vs tidak diketahui: pembantu murni', () => {
  const SEKOLAH = { sekolahNama: 'MTs Contoh' };

  it('fiturAktifDiketahui: larik tanpa penanda atau penanda true = diketahui; penanda false, bukan larik, atau tanpa user = tidak', () => {
    assert.equal(fiturAktifDiketahui({ fiturAktif: [] }), true);
    assert.equal(fiturAktifDiketahui({ fiturAktif: ['lad'] }), true);
    assert.equal(fiturAktifDiketahui({ fiturAktif: [], fiturAktifDiketahui: true }), true);
    assert.equal(fiturAktifDiketahui({ fiturAktif: [], fiturAktifDiketahui: false }), false);
    assert.equal(fiturAktifDiketahui({ fiturAktif: ['lad'], fiturAktifDiketahui: false }), false);
    [null, undefined, 'lad', {}, 0].forEach((nilai) => {
      assert.equal(fiturAktifDiketahui({ fiturAktif: nilai, fiturAktifDiketahui: true }), false, JSON.stringify(nilai));
    });
    [null, undefined, {}, 'x'].forEach((user) => assert.equal(fiturAktifDiketahui(user), false));
  });

  it('fiturAktifUntukMenu: larik bila diketahui, null bila tidak', () => {
    const fitur = ['presensi_pegawai'];
    assert.equal(fiturAktifUntukMenu({ fiturAktif: fitur }), fitur);
    assert.equal(fiturAktifUntukMenu({ fiturAktif: fitur, fiturAktifDiketahui: true }), fitur);
    assert.equal(fiturAktifUntukMenu({ fiturAktif: fitur, fiturAktifDiketahui: false }), null);
    assert.deepEqual(fiturAktifUntukMenu({ fiturAktif: [] }), []);
    assert.equal(fiturAktifUntukMenu(undefined), null);
  });

  it('fiturDinyatakanMati: tiga keadaan larik pada sekolah diketahui', () => {
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: true }, KUNCI_FITUR_PRESENSI_PEGAWAI), true);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: ['presensi_pegawai'], fiturAktifDiketahui: true }, KUNCI_FITUR_PRESENSI_PEGAWAI), false);
    assert.equal(fiturDinyatakanMati({ ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: false }, KUNCI_FITUR_PRESENSI_PEGAWAI), false);
  });

  it('pilihFiturAktif dan pilihFiturAktifDiketahui mengikuti penanda', () => {
    const tahu = { user: { fiturAktif: ['lad'], fiturAktifDiketahui: true } };
    const tidak = { user: { fiturAktif: ['lad'], fiturAktifDiketahui: false } };
    assert.equal(pilihFiturAktifDiketahui(tahu), true);
    assert.equal(pilihFiturAktifDiketahui(tidak), false);
    assert.equal(pilihFiturAktifDiketahui(undefined), false);
    assert.deepEqual(pilihFiturAktif(tidak), []);
    assert.deepEqual(pilihFiturAktif(tahu), ['lad']);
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

  describe('penanda larik fitur diketahui di reducer asli', () => {
    const diketahui = () => sesi().fiturAktifDiketahui;
    const SEKOLAH = { sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs' };

    it('keadaan awal dan keluar: tidak diketahui', () => {
      assert.equal(diketahui(), false);
      masuk({ ...SEKOLAH, fiturAktif: ['lad'] });
      assert.equal(diketahui(), true);
      store.dispatch(m.aksi.clearUser());
      assert.equal(diketahui(), false);
      assert.deepEqual(sesi().fiturAktif, []);
    });

    it('login: larik (juga kosong) = diketahui; hilang, null, dan bukan larik = tidak diketahui', () => {
      masuk({ ...SEKOLAH, fiturAktif: [] });
      assert.equal(diketahui(), true);
      masuk({ ...SEKOLAH, fiturAktif: ['lad'] });
      assert.equal(diketahui(), true);
      [undefined, null, 'lad', { a: 1 }, 7].forEach((nilai) => {
        masuk({ ...SEKOLAH, fiturAktif: nilai });
        assert.equal(diketahui(), false, JSON.stringify(nilai));
        assert.deepEqual(sesi().fiturAktif, []);
        assert.equal(sesi().sekolahNama, 'MTs Contoh', 'identitas sekolah tetap terisi');
        assert.equal(fiturDinyatakanMati(sesi(), KUNCI_FITUR_PRESENSI_PEGAWAI), false, JSON.stringify(nilai));
      });
    });

    it('login ulang tanpa fiturAktif sesudah diketahui menjadi tidak diketahui (tidak mewarisi larik akun lama)', () => {
      masuk({ ...SEKOLAH, fiturAktif: ['lad'] });
      masuk({ ...SEKOLAH });
      assert.equal(diketahui(), false);
      assert.deepEqual(sesi().fiturAktif, []);
    });

    it('setDataSekolah dan setKonteks: bidang tidak ada dibiarkan, larik mengubah menjadi diketahui, null atau bukan larik kembali tidak diketahui', () => {
      for (const aksi of [m.aksi.setDataSekolah, m.aksi.setKonteks]) {
        masuk({ ...SEKOLAH });
        assert.equal(diketahui(), false);
        store.dispatch(aksi({ ...SEKOLAH }));
        assert.equal(diketahui(), false, 'bidang tidak ada: tetap tidak diketahui');
        store.dispatch(aksi({ fiturAktif: [] }));
        assert.equal(diketahui(), true, 'larik kosong eksplisit');
        store.dispatch(aksi({ sekolahNama: 'MTs Contoh' }));
        assert.equal(diketahui(), true, 'bidang tidak ada: tetap diketahui');
        store.dispatch(aksi({ fiturAktif: ['lad', 'presensi_pegawai'] }));
        assert.deepEqual([diketahui(), sesi().fiturAktif], [true, ['lad', 'presensi_pegawai']]);
        [null, 'lad', 3, { 0: 'lad' }].forEach((nilai) => {
          store.dispatch(aksi({ fiturAktif: ['lad'] }));
          store.dispatch(aksi({ fiturAktif: nilai }));
          assert.deepEqual([diketahui(), sesi().fiturAktif], [false, []], JSON.stringify(nilai));
        });
        store.dispatch(aksi({ fiturAktif: ['presensi_pegawai'] }));
        assert.deepEqual([diketahui(), sesi().fiturAktif], [true, ['presensi_pegawai']]);
      }
    });

    it('id sekolah BERBEDA di konteks tanpa larik: larik sekolah lama dikosongkan dan status tidak diketahui (kedua arah, setKonteks dan setDataSekolah)', () => {
      for (const aksi of [m.aksi.setKonteks, m.aksi.setDataSekolah]) {
        for (const fitur of [[], ['presensi_pegawai']]) {
          masuk({ ...SEKOLAH, sekolahId: 21, fiturAktif: fitur });
          assert.deepEqual([sesi().sekolahId, diketahui()], [21, true]);
          store.dispatch(aksi({ sekolah_id: 22, sekolahNama: 'MTs Lain', bentukPendidikan: 'MA' }));
          assert.equal(sesi().sekolahId, 22);
          assert.equal(sesi().sekolahNama, 'MTs Lain');
          assert.deepEqual([diketahui(), sesi().fiturAktif], [false, []], `larik lama ${JSON.stringify(fitur)} tidak dibawa ke sekolah baru`);
          assert.equal(fiturDinyatakanMati(sesi(), KUNCI_FITUR_PRESENSI_PEGAWAI), false);
          store.dispatch(aksi({ sekolah_id: 22, fiturAktif: ['presensi_pegawai'] }));
          assert.deepEqual([diketahui(), sesi().fiturAktif], [true, ['presensi_pegawai']], 'respons berlarik untuk sekolah baru menaikkan status');
        }
      }
    });

    it('id sekolah berbeda DAN larik di respons yang sama: larik respons dipakai; nama bidang sekolahId juga dikenali', () => {
      masuk({ ...SEKOLAH, sekolahId: 21, fiturAktif: ['lad'] });
      store.dispatch(m.aksi.setKonteks({ sekolahId: 22, fiturAktif: ['presensi_pegawai'] }));
      assert.deepEqual([sesi().sekolahId, diketahui(), sesi().fiturAktif], [22, true, ['presensi_pegawai']]);
      store.dispatch(m.aksi.setKonteks({ sekolahId: 23 }));
      assert.deepEqual([sesi().sekolahId, diketahui(), sesi().fiturAktif], [23, false, []]);
    });

    it('id sekolah SAMA dan larik absen (nama diperbarui, id bertipe teks atau angka): larik dan penanda dipertahankan', () => {
      masuk({ ...SEKOLAH, sekolahId: 21, fiturAktif: ['presensi_pegawai'] });
      const sebelum = sesi().fiturAktif;
      store.dispatch(m.aksi.setKonteks({ sekolah_id: 21, sekolahNama: 'MTs Nama Baru' }));
      store.dispatch(m.aksi.setKonteks({ sekolah_id: '21', sekolahNama: 'MTs Nama Baru 2' }));
      store.dispatch(m.aksi.setDataSekolah({ sekolahId: ' 21 ' }));
      assert.equal(sesi().sekolahNama, 'MTs Nama Baru 2');
      assert.deepEqual([diketahui(), sesi().fiturAktif], [true, ['presensi_pegawai']]);
      assert.equal(sesi().fiturAktif, sebelum);
    });

    it('id sekolah belum diketahui di sesi, atau respons tanpa id atau id null: larik dipertahankan (tidak ada bukti sekolah berganti)', () => {
      masuk({ ...SEKOLAH, fiturAktif: ['presensi_pegawai'] });
      assert.equal(sesi().sekolahId, null);
      store.dispatch(m.aksi.setKonteks({ sekolah_id: 30 }));
      assert.deepEqual([sesi().sekolahId, diketahui(), sesi().fiturAktif], [30, true, ['presensi_pegawai']]);
      store.dispatch(m.aksi.setKonteks({ sekolahNama: 'MTs Contoh' }));
      store.dispatch(m.aksi.setKonteks({ sekolah_id: null }));
      assert.deepEqual([diketahui(), sesi().fiturAktif], [true, ['presensi_pegawai']]);
    });

    it('belum login: setDataSekolah dan setKonteks diabaikan seluruhnya, penanda tetap false', () => {
      store.dispatch(m.aksi.setDataSekolah({ fiturAktif: ['lad'] }));
      store.dispatch(m.aksi.setKonteks({ fiturAktif: ['lad'] }));
      assert.equal(diketahui(), false);
      assert.deepEqual(sesi().fiturAktif, []);
    });

    it('penyegaran berlarik sama tidak mengganti rujukan larik maupun state (menu tidak dirender ulang)', () => {
      masuk({ ...SEKOLAH, fiturAktif: ['lad'] });
      const sebelum = sesi();
      store.dispatch(m.aksi.setKonteks({ ...SEKOLAH, fiturAktif: ['lad'] }));
      assert.equal(sesi(), sebelum);
      masuk({ ...SEKOLAH });
      const tidakTahu = sesi();
      store.dispatch(m.aksi.setKonteks({ ...SEKOLAH, fiturAktif: null }));
      assert.equal(sesi(), tidakTahu, 'null pada keadaan tidak diketahui tidak mengubah state');
    });

    it('GET /konteks asli lewat useKonteks: jawaban parsial tidak diketahui, jawaban berlarik diketahui', async () => {
      masuk({ ...SEKOLAH });
      klien.jawaban = { success: true, data: { persona: [], ...SEKOLAH } };
      const k = pasangKonteks();
      await k.tunggu();
      assert.equal(sesi().sekolahNama, 'MTs Contoh');
      assert.equal(diketahui(), false);
      klien.jawaban = { success: true, data: { persona: [], ...SEKOLAH, fiturAktif: [] } };
      await k.segarkan();
      assert.equal(diketahui(), true);
      assert.equal(fiturDinyatakanMati(sesi(), KUNCI_FITUR_PRESENSI_PEGAWAI), true);
      k.bongkar();
    });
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
