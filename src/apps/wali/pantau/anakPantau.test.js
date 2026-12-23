// Daftar anak halaman Izin: permintaan yang sama (dan secache) dengan Beranda, dengan header, supaya anak lintas sekolah
// tidak hilang. Jalankan: node --test src/apps/wali/pantau/anakPantau.test.js
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({ pantau: 'src/apps/wali/pantau/useAnakPantau.js' }, {
    tiruan: {
      'sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', userId: 7 });",
      'apiMobile$': 'export default { get: (url, cfg) => globalThis.__uji.get(url, cfg) }; export const masukMobile = async () => {};',
    },
  });
});

describe('daftar anak halaman Izin', () => {
  it('meminta nama-anak berheader dengan kunci Beranda, dan anak di sekolah lain bisa dipilih', async () => {
    const data = { data: [{ siswa_id: 'a', nama_siswa: 'Anak A', nama_sekolah: 'SD Satu', is_wali_utama: true }, { siswa_id: 'b', nama_siswa: 'Anak B', nama_sekolah: 'SMP Dua', is_wali_utama: true }] };
    const kirim = [];
    let opsi;
    globalThis.__uji = {
      searchParams: [new URLSearchParams('anak=b'), () => {}],
      useQuery: (o) => { opsi = o; return { data }; },
      get: async (url, cfg) => { kirim.push([url, cfg]); return { data }; },
    };
    let hasil;
    renderDangkal(function Pakai() { hasil = m.pantau.default(); return null; });
    assert.deepEqual(opsi.queryKey, ['wali-mobile', 'beranda', 'nama-anak', 7]);
    await opsi.queryFn();
    assert.equal(kirim[0][0], '/api/v1/mobile/wali-siswa/profile/nama-anak');
    assert.deepEqual(kirim[0][1].headers, { 'X-Client-Features': 'wali-pilih-anak-v1' });
    assert.equal(hasil.anak.id, 'b');
    assert.equal(hasil.daftar.length, 2);
  });
});
