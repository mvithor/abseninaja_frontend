// Kartu anak tunggal: wali kelas dari ringkasan server, satu permintaan dengan kunci cache Beranda. Jalankan:
//   node --test src/apps/wali/pantau/anakTunggal.test.js
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({ kartu: 'src/apps/wali/pantau/AnakTunggal.jsx' }, {
    tiruan: { 'utils/axiosInstance$': 'export default { get: () => Promise.resolve({ data: null }) };' },
  });
});

const tampil = (data, { role = 'wali siswa' } = {}) => {
  const diminta = [];
  globalThis.__uji = {
    state: { user: { role, userId: 7 } },
    useQuery: (opsi) => {
      diminta.push(opsi);
      return { data, isPending: data === undefined };
    },
  };
  const pohon = renderDangkal(m.kartu.default, { id: 's2', nama: 'Doni Lestari', kelas: 'X B' }).render();
  return { teks: teksPohon(pohon), diminta };
};

const ringkasan = { data: { anak: [{ siswa_id: 's1', wali_kelas: { nama: 'Bu Satu' } }, { siswa_id: 's2', wali_kelas: { nama: 'Pak Dua' } }] } };

describe('kartu anak tunggal', () => {
  it('menyebut wali kelas anak itu, dicocokkan lewat id, dengan satu permintaan berkunci Beranda', () => {
    const { teks, diminta } = tampil(ringkasan);
    assert.match(teks, /Doni Lestari/);
    assert.match(teks, /X B · Wali kelas Pak Dua/);
    assert.doesNotMatch(teks, /Bu Satu/);
    assert.deepEqual([...new Set(diminta.map((o) => JSON.stringify(o.queryKey)))], ['["wali-beranda",7]']);
  });

  it('server tanpa rutenya, masih memuat, atau wali kelas belum ada: hanya kelas', () => {
    for (const data of [null, undefined, { data: { anak: [{ siswa_id: 's2', wali_kelas: null }] } }]) {
      const { teks } = tampil(data);
      assert.match(teks, /X B/);
      assert.doesNotMatch(teks, /Wali kelas/);
    }
  });

  it('akun bukan orang tua tidak memintanya', () => {
    assert.equal(tampil(undefined, { role: 'guru' }).diminta[0].enabled, false);
  });
});
