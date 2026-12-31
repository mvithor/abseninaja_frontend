// Peta kelas Tim BK: tetapkan, pindahkan, dan lepas kelas lewat SATU permintaan bersyarat, dan tiap pengiriman serta
// efeknya terikat pada sesi pembuatnya (interceptor permintaan NYATA dipakai tiruan axios).
import { before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    tim: 'src/views/apps/guru-bk/tim-bk/TimBkList.jsx',
    cache: 'src/utils/cacheSesi.js',
    interceptor: 'src/utils/axiosInterceptors.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `export default {
        get: (url, konfig) => globalThis.__klien('get', url, undefined, konfig),
        post: (url, badan, konfig) => globalThis.__klien('post', url, badan, konfig),
        patch: (url, badan, konfig) => globalThis.__klien('patch', url, badan, konfig),
      };`,
      '(^|/)useKonteksBk$': 'export const useKonteksBk = () => ({ data: { id: "bk-a", is_koordinator: true, aktif: true } });',
    },
  });
});

const anggota = (id, ...kelas) => ({ id, aktif: true, pegawai: { nama: id }, kelas: kelas.map((k) => ({ id: k, nama: `K${k}` })) });
const layarAwal = { list: [anggota('bk-a', 1, 2), anggota('bk-b', 3)], kelasTanpaBk: [] };

let permintaan;
let dibuang;
let jalan;
let jawab;
let halaman;
let sebelumKirim;
let toast;

beforeEach(() => {
  sebelumKirim = () => {};
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout'] });
  permintaan = [];
  dibuang = [];
  toast = [];
  jalan = null;
  jawab = { post: () => ({ msg: 'Kelas dipindahkan' }) };
  const interceptor = m.interceptor.buatRequestInterceptor({ getAccessToken: () => null, isTokenExpired: () => false, forceLogout() {} });
  globalThis.__klien = async (metode, url, badan, konfig = {}) => {
    sebelumKirim();
    await interceptor({ ...konfig, url });
    permintaan.push({ metode, url, ...(badan ? { badan } : {}) });
    return { data: await jawab[metode]() };
  };
  const klien = new QueryClient();
  globalThis.__uji = {
    konteks: (t) => toast.push(t),
    queryClient: { invalidateQueries: ({ queryKey }) => dibuang.push(queryKey[0]) },
    useQuery: ({ queryKey }) => ({ data: queryKey[0] === 'bk-tim' ? layarAwal : [], isLoading: false, isError: false }),
    useMutation: (opsi) => ({
      mutate: (isi) => { jalan = new MutationObserver(klien, opsi).mutate(isi).catch(() => {}); },
      isPending: false,
    }),
  };
  halaman = renderDangkal(m.tim.IsiTimBk);
});

const pilih = async (kelas, keId) => {
  cariNama(halaman.render(), 'PetaKelas').props.onPilihBk(kelas, keId);
  await jalan;
};
// Pesan halaman tampil sebagai toast: teksnya pesan server, `jenis: 'galat'` untuk penolakan.
const pesan = () => ({
  success: toast.filter((t) => t.jenis !== 'galat').at(-1)?.teks,
  error: toast.filter((t) => t.jenis === 'galat').at(-1)?.teks,
});
const galat409 = (msg) => { throw Object.assign(new Error(msg), { response: { status: 409, data: { msg } } }); };

describe('Tim BK: peta kelas', () => {
  it('memindahkan kelas: satu POST pindah-kelas, tanpa pelepasan terpisah', async () => {
    await pilih({ id: 1, bk: { id: 'bk-a' } }, 'bk-b');
    assert.deepEqual(permintaan, [{ metode: 'post', url: '/api/v1/guru-bk/tim/pindah-kelas', badan: { kelas_id: 1, dari_anggota_id: 'bk-a', ke_anggota_id: 'bk-b' } }]);
    assert.equal(pesan().success, 'Kelas dipindahkan');
  });

  it('dua pilihan dalam satu putaran hanya satu POST; sesudah gagal atau berhasil boleh lagi', async () => {
    jawab.post = () => galat409('Pemegang kelas sudah berubah');
    const dua = async () => {
      const { onPilihBk } = cariNama(halaman.render(), 'PetaKelas').props;
      onPilihBk({ id: 1, bk: { id: 'bk-a' } }, 'bk-b');
      onPilihBk({ id: 2, bk: { id: 'bk-a' } }, 'bk-b');
      await jalan;
    };
    await dua();
    assert.deepEqual(permintaan.map((p) => p.badan.kelas_id), [1]);
    jawab.post = () => ({ msg: 'Kelas dipindahkan' });
    await dua();
    await dua();
    assert.equal(permintaan.length, 3);
  });

  it('menetapkan kelas kosong: dari_anggota_id null', async () => {
    await pilih({ id: 9, bk: null }, 'bk-b');
    assert.deepEqual(permintaan.map((p) => p.badan), [{ kelas_id: 9, dari_anggota_id: null, ke_anggota_id: 'bk-b' }]);
  });

  it('memilih BK yang sudah memegang kelas itu tidak mengirim apa pun', async () => {
    await pilih({ id: 1, bk: { id: 'bk-a' } }, 'bk-a');
    assert.deepEqual(permintaan, []);
  });

  it('dialog Tugaskan: satu POST pindah-kelas dengan dari_anggota_id null, lalu dialog ditutup', async () => {
    layarAwal.kelasTanpaBk = [{ id: 9, nama: 'K9', jumlah_siswa: 30 }];
    try {
      cariNama(halaman.render(), 'CatatanKelasKosong').props.onTugaskan(layarAwal.kelasTanpaBk[0]);
      cariNama(halaman.render(), 'TugaskanDialog').props.onTugaskan('bk-b');
      await jalan;
      assert.deepEqual(permintaan.map((p) => p.badan), [{ kelas_id: 9, dari_anggota_id: null, ke_anggota_id: 'bk-b' }]);
      assert.equal(cariNama(halaman.render(), 'TugaskanDialog'), null);
    } finally {
      layarAwal.kelasTanpaBk = [];
    }
  });

  it('409: pesan server tampil, daftar dimuat ulang, tidak ada permintaan susulan', async () => {
    jawab.post = () => galat409('Pemegang kelas sudah berubah');
    await pilih({ id: 1, bk: { id: 'bk-a' } }, 'bk-b');
    assert.equal(pesan().error, 'Pemegang kelas sudah berubah');
    assert.ok(dibuang.includes('bk-tim') && dibuang.includes('bk-referensi-kelas'));
    assert.equal(permintaan.length, 1);
  });

  it('melepas: satu POST pindah-kelas dengan ke_anggota_id null, tanpa membaca atau mengganti seluruh kelas', async () => {
    await pilih({ id: 1, bk: { id: 'bk-a' } }, '');
    assert.deepEqual(permintaan, [{ metode: 'post', url: '/api/v1/guru-bk/tim/pindah-kelas', badan: { kelas_id: 1, dari_anggota_id: 'bk-a', ke_anggota_id: null } }]);
  });

  it('melepas: pemegang sudah berganti (409), pesan server tampil dan daftar dimuat ulang', async () => {
    jawab.post = () => galat409('Kelas sudah tidak dipegang anggota itu');
    await pilih({ id: 1, bk: { id: 'bk-a' } }, '');
    assert.equal(permintaan.length, 1);
    assert.equal(pesan().error, 'Kelas sudah tidak dipegang anggota itu');
    assert.ok(dibuang.includes('bk-tim'));
  });

  it('melepas: sesi berganti sebelum dikirim, tidak ada permintaan dan tidak ada pesan di sesi baru', async () => {
    sebelumKirim = () => m.cache.naikkanGenerasiSesi();
    await pilih({ id: 1, bk: { id: 'bk-a' } }, '');
    assert.deepEqual(permintaan, []);
    assert.ok(!pesan().error);
    assert.deepEqual(dibuang, []);
  });

  it('jawaban yang tiba sesudah sesi berganti tidak menulis apa pun', async () => {
    jawab.post = () => { m.cache.naikkanGenerasiSesi(); return { msg: 'Kelas dipindahkan' }; };
    await pilih({ id: 1, bk: { id: 'bk-a' } }, 'bk-b');
    assert.ok(!pesan().success);
    assert.deepEqual(dibuang, []);
  });
});
