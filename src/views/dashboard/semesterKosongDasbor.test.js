// Dasbor admin sekolah saat libur semester: keadaan kosong (bukan galat) di halaman dan widget.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/dashboard/AdminSekolah.jsx',
    alpha: 'src/components/dashboards-admin-sekolah/AlphaPerKelas.jsx',
    izin: 'src/components/dashboards-admin-sekolah/PerizinanSiswaWidget.jsx',
    ringkasan: 'src/components/dashboards-admin-sekolah/RingkasanKehadiran.jsx',
    compliance: 'src/components/dashboards-admin-sekolah/ComplianceMapelGuru.jsx',
    sesi: 'src/components/dashboards-admin-sekolah/AbsensiMapelPerSesi.jsx',
    tren: 'src/components/dashboards-admin-sekolah/TrenKehadiran.jsx',
    izinPegawai: 'src/components/dashboards-admin-sekolah/PerizinanPegawaiWidget.jsx',
  }, { tiruan: { 'utils/axiosInstance$': 'export default { get() {}, put() {} };' } });
});

const galatSemester = { response: { status: 400, data: { msg: 'Semester aktif belum diatur.', kode: 'SEMESTER_AKTIF_BELUM_DIATUR' } } };
const galat500 = { response: { status: 500, data: {} } };

// `galat` berupa fungsi menerima queryKey sehingga tiap kueri bisa menerima galat berbeda.
const jalankan = (komponen, galat) => {
  const galatUntuk = typeof galat === 'function' ? galat : () => galat;
  globalThis.__uji = {
    queryClient: new QueryClient(),
    useQuery: ({ queryKey } = {}) => {
      const g = galatUntuk(queryKey?.[0]) ?? null;
      return { data: undefined, isLoading: false, isError: Boolean(g), error: g };
    },
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
  let pohon;
  renderDangkal(() => { pohon = komponen(); return pohon; });
  return pohon;
};
const kosong = (pohon) => cariSemua(pohon, (_el, nama) => nama === 'SemesterKosong');
const teks = (pohon) => JSON.stringify(pohon, (k, v) => (k === '_owner' || k === '_store' ? undefined : v));

describe('dasbor admin sekolah tanpa semester aktif', () => {
  it('halaman: satu keadaan kosong lengkap untuk admin', () => {
    const hasil = kosong(jalankan(m.halaman.default, galatSemester));
    assert.equal(hasil.length, 1);
    assert.equal(hasil[0].props.peran, 'admin');
    assert.notEqual(hasil[0].props.ringkas, true);
  });

  it('halaman: satu kartu lengkap bila salah satu kueri dasbor mendapat kode semester', () => {
    for (const kunci of ['perizinanSiswa', 'perizinanPegawai', 'dasbor']) { // 'dasbor' = kueri sesi mengajar
      const hasil = kosong(jalankan(m.halaman.default, (k) => (k === kunci ? galatSemester : galat500)));
      assert.equal(hasil.length, 1, kunci);
      assert.equal(hasil[0].props.peran, 'admin');
    }
  });

  it('halaman: galat lain tidak menampilkan keadaan semester', () => {
    assert.equal(kosong(jalankan(m.halaman.default, galat500)).length, 0);
  });

  it('widget alpha: keadaan kosong ringkas menggantikan "Gagal memuat"', () => {
    const pohon = jalankan(m.alpha.default, galatSemester);
    const hasil = kosong(pohon);
    assert.equal(hasil.length, 1);
    assert.equal(hasil[0].props.ringkas, true);
    assert.doesNotMatch(teks(pohon), /Gagal memuat/);
    assert.match(teks(jalankan(m.alpha.default, galat500)), /Gagal memuat data murid tanpa keterangan/);
  });

  it('widget perizinan murid: keadaan kosong, bukan "Tidak ada perizinan menunggu"', () => {
    const pohon = jalankan(m.izin.default, galatSemester);
    assert.equal(kosong(pohon).length, 1);
    assert.doesNotMatch(teks(pohon), /Tidak ada perizinan menunggu/);
  });

  for (const kunci of ['ringkasan', 'compliance', 'sesi', 'tren', 'izinPegawai']) {
    it(`widget ${kunci}: keadaan kosong ringkas hanya untuk kode semester`, () => {
      const hasil = kosong(jalankan(m[kunci].default, galatSemester));
      assert.equal(hasil.length, 1);
      assert.equal(hasil[0].props.ringkas, true);
      assert.equal(kosong(jalankan(m[kunci].default, galat500)).length, 0);
    });
  }
});
