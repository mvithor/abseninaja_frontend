// Peta kelas Tim BK: tetapkan/pindahkan kelas lewat SATU permintaan transaksional, lepas lewat PATCH dengan daftar yang baru
// diambil, dan tiap pengiriman serta efeknya terikat pada sesi pembuatnya (interceptor permintaan NYATA dipakai tiruan axios).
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

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout'] });
  permintaan = [];
  dibuang = [];
  jalan = null;
  jawab = { post: () => ({ msg: 'Kelas dipindahkan' }), patch: () => ({ msg: 'Kelas diperbarui' }), get: () => ({ data: layarAwal.list }) };
  const interceptor = m.interceptor.buatRequestInterceptor({ getAccessToken: () => null, isTokenExpired: () => false, forceLogout() {} });
  globalThis.__klien = async (metode, url, badan, konfig = {}) => {
    await interceptor({ ...konfig, url });
    permintaan.push({ metode, url, ...(badan ? { badan } : {}) });
    return { data: await jawab[metode]() };
  };
  const klien = new QueryClient();
  globalThis.__uji = {
    queryClient: { invalidateQueries: ({ queryKey }) => dibuang.push(queryKey[0]) },
    useQuery: ({ queryKey }) => ({ data: queryKey[0] === 'bk-tim' ? layarAwal : [], isLoading: false, isError: false }),
    useMutation: (opsi) => ({
      mutate: (isi) => { jalan = new MutationObserver(klien, opsi).mutate(isi).catch(() => {}); },
      isPending: false,
    }),
  };
  halaman = renderDangkal(m.tim.default);
});

const pilih = async (kelas, keId) => {
  cariNama(halaman.render(), 'PetaKelas').props.onPilihBk(kelas, keId);
  await jalan;
};
const pesan = () => cariNama(halaman.render(), 'Alerts').props;
const galat409 = (msg) => { throw Object.assign(new Error(msg), { response: { status: 409, data: { msg } } }); };

describe('Tim BK: peta kelas', () => {
  it('memindahkan kelas: satu POST pindah-kelas, tanpa pelepasan terpisah', async () => {
    await pilih({ id: 1, bk: { id: 'bk-a' } }, 'bk-b');
    assert.deepEqual(permintaan, [{ metode: 'post', url: '/api/v1/guru-bk/tim/pindah-kelas', badan: { kelas_id: 1, dari_anggota_id: 'bk-a', ke_anggota_id: 'bk-b' } }]);
    assert.equal(pesan().success, 'Kelas dipindahkan');
  });

  it('menetapkan kelas kosong: dari_anggota_id null', async () => {
    await pilih({ id: 9, bk: null }, 'bk-b');
    assert.deepEqual(permintaan.map((p) => p.badan), [{ kelas_id: 9, dari_anggota_id: null, ke_anggota_id: 'bk-b' }]);
  });

  it('409: pesan server tampil, daftar dimuat ulang, tidak ada permintaan susulan', async () => {
    jawab.post = () => galat409('Pemegang kelas sudah berubah');
    await pilih({ id: 1, bk: { id: 'bk-a' } }, 'bk-b');
    assert.equal(pesan().error, 'Pemegang kelas sudah berubah');
    assert.ok(dibuang.includes('bk-tim') && dibuang.includes('bk-referensi-kelas'));
    assert.equal(permintaan.length, 1);
  });

  it('melepas: kelas_ids dihitung dari daftar yang baru diambil, bukan salinan di layar', async () => {
    jawab.get = () => ({ data: [anggota('bk-a', 1, 2, 7), anggota('bk-b', 3)] });
    await pilih({ id: 1, bk: { id: 'bk-a' } }, '');
    assert.deepEqual(permintaan, [
      { metode: 'get', url: '/api/v1/guru-bk/tim' },
      { metode: 'patch', url: '/api/v1/guru-bk/tim/bk-a', badan: { kelas_ids: [2, 7] } },
    ]);
  });

  it('melepas: pemegang sudah berganti, tidak ada PATCH; pesan tampil dan daftar dimuat ulang', async () => {
    jawab.get = () => ({ data: [anggota('bk-a', 2), anggota('bk-b', 1, 3)] });
    await pilih({ id: 1, bk: { id: 'bk-a' } }, '');
    assert.deepEqual(permintaan.map((p) => p.metode), ['get']);
    assert.match(pesan().error, /Pemegang kelas ini sudah berubah/);
    assert.ok(dibuang.includes('bk-tim'));
  });

  it('sesi berganti di antara baca ulang dan PATCH: PATCH tidak terkirim dan tidak ada pesan di sesi baru', async () => {
    jawab.get = () => { m.cache.naikkanGenerasiSesi(); return { data: layarAwal.list }; };
    await pilih({ id: 1, bk: { id: 'bk-a' } }, '');
    assert.deepEqual(permintaan.map((p) => p.metode), ['get']);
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
