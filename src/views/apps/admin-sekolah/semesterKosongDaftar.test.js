// Daftar admin sekolah saat libur semester: fetcher meneruskan galat berkode (tidak dibungkus Error baru),
// lalu halaman menampilkan keadaan kosong admin menggantikan tabel.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const DAFTAR = {
  perizinanSiswa: ['perizinan-siswa/PerizinanSiswaList', 'PerizinanSiswaTable'],
  perizinanPegawai: ['perizinan-pegawai/PerizinanPegawaiList', 'PerizinanPegawaiTable'],
  prestasiSiswa: ['prestasi-siswa/PrestasiSiswaList', 'PrestasiSiswaTable'],
  prestasiMadrasah: ['prestasi-madrasah/PrestasiMadrasahList', 'PrestasiMadrasahTable'],
  ekskul: ['ekskul/EkskulList', 'EkskulTable'],
  jadwalEkskul: ['jadwal-ekskul/JadwalEkskulList', 'JadwalEkskulTable'],
  absensi: ['absensi/AbsensiList', 'AbsensiTable'],
  guruMapel: ['guru-mapel/GuruMapelList', 'GuruMapelTable'],
  anggotaEkskul: ['anggota-ekskul/EkskulSiswaList', 'EkskulSiswaTable'],
};

let m;
before(async () => {
  m = await muatModulUji(
    Object.fromEntries(Object.entries(DAFTAR).map(([k, [jalur]]) => [k, `src/views/apps/admin-sekolah/${jalur}.jsx`])),
    { tiruan: { 'utils/axiosInstance$': 'export default { get: (...a) => globalThis.__uji.get(...a), put() {}, post() {}, delete() {} };' } },
  );
});

const galatSemester = { response: { status: 400, data: { msg: 'Semester aktif belum diatur.', kode: 'SEMESTER_AKTIF_BELUM_DIATUR' } } };
const galat500 = Object.assign(new Error('Request failed with status code 500'), { response: { status: 500, data: {} } });

const jalankan = (komponen, galat) => {
  const kueri = [];
  globalThis.__uji = {
    queryClient: new QueryClient(),
    state: { user: {} },
    get: async () => { throw galat; },
    useQuery: (opsi) => {
      kueri.push(opsi);
      const utama = kueri.length === 1;
      return { data: undefined, isLoading: false, isError: utama && Boolean(galat), error: utama ? galat : null, refetch: () => {} };
    },
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
  let pohon;
  renderDangkal(() => { pohon = komponen(); return pohon; });
  return { pohon, kueri };
};
const cari = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
// Kueri utama tiap halaman adalah useQuery pertama yang dipanggil.
const utama = (kueri) => kueri[0];

describe('daftar admin sekolah tanpa semester aktif', () => {
  for (const [kunci, [, tabel]] of Object.entries(DAFTAR)) {
    it(`${kunci}: keadaan kosong admin menggantikan ${tabel}`, () => {
      const { pohon } = jalankan(m[kunci].default, galatSemester);
      const kosong = cari(pohon, 'SemesterKosong');
      assert.equal(kosong.length, 1);
      assert.equal(kosong[0].props.peran, 'admin');
      assert.equal(cari(pohon, tabel).length, 0);
    });

    it(`${kunci}: fetcher meneruskan galat berkode; galat lain tetap tabel`, async () => {
      const { kueri } = jalankan(m[kunci].default, galatSemester);
      const opsi = utama(kueri);
      await assert.rejects(opsi.queryFn({ queryKey: opsi.queryKey }), (g) => g === galatSemester);
      const lain = jalankan(m[kunci].default, galat500);
      assert.equal(cari(lain.pohon, 'SemesterKosong').length, 0);
      assert.equal(cari(lain.pohon, tabel).length, 1);
    });
  }
});
