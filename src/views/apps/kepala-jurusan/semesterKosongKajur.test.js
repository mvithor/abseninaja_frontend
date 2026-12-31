// Layar daftar kepala jurusan saat libur semester: keadaan kosong menggantikan Alert galat dan tabel.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    unit: 'src/views/apps/kepala-jurusan/skkni-unit/SkkniUnitList.jsx',
    mitra: 'src/views/apps/kepala-jurusan/mitra-industri/MitraIndustriList.jsx',
    pemetaan: 'src/views/apps/kepala-jurusan/mapel-skkni-mapping/MapelSkkniMappingList.jsx',
    konfigurasi: 'src/apps/kepala-jurusan/konfigurasi-jurusan/KonfigurasiJurusanForm.jsx',
  }, { tiruan: { 'utils/axiosInstance$': 'export default { get() {}, put() {} };' } });
});

const galatSemester = { response: { status: 400, data: { msg: 'Semester aktif belum diatur.', kode: 'SEMESTER_AKTIF_BELUM_DIATUR' } } };
const galat500 = Object.assign(new Error('Request failed with status code 500'), { response: { status: 500, data: {} } });

const jalankan = (komponen, galat, props = {}) => {
  globalThis.__uji = {
    queryClient: new QueryClient(),
    useQuery: () => ({ data: undefined, isLoading: false, isError: Boolean(galat), error: galat ?? null }),
    useMutation: () => ({ mutate: () => {}, isPending: false, isError: false }),
  };
  let pohon;
  renderDangkal(() => { pohon = komponen(props); return pohon; });
  return pohon;
};
const cari = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);

describe('layar kepala jurusan tanpa semester aktif', () => {
  for (const [kunci, tabel] of [['unit', 'SkkniUnitTable'], ['mitra', 'MitraIndustriTable'], ['pemetaan', 'MapelSkkniMappingTable']]) {
    it(`${kunci}: keadaan kosong kepala jurusan, tanpa Alert galat dan tabel`, () => {
      const pohon = jalankan(m[kunci].default, galatSemester);
      const kosong = cari(pohon, 'SemesterKosong');
      assert.equal(kosong.length, 1);
      assert.equal(kosong[0].props.peran, 'kepala-jurusan');
      assert.equal(cari(pohon, 'Alerts').length, 0);
      assert.equal(cari(pohon, tabel).length, 0);
    });

    it(`${kunci}: galat lain tetap Alert galat dan tabel`, () => {
      const pohon = jalankan(m[kunci].default, galat500);
      assert.equal(cari(pohon, 'SemesterKosong').length, 0);
      assert.equal(cari(pohon, 'Alerts')[0].props.error, galat500.message);
      assert.equal(cari(pohon, tabel).length, 1);
    });
  }

  it('konfigurasi jurusan: keadaan kosong, bukan teks galat merah', () => {
    const props = { setSuccess: () => {}, setError: () => {} };
    const pohon = jalankan(m.konfigurasi.default, galatSemester, props);
    assert.equal(cari([pohon], 'SemesterKosong').length, 1);
    assert.equal(cari([jalankan(m.konfigurasi.default, galat500, props)], 'SemesterKosong').length, 0);
  });
});
