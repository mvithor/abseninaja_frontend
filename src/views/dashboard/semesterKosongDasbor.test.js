// Dasbor admin sekolah saat libur semester: keadaan kosong (bukan galat) di halaman dan tiap blok.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/dashboard/AdminSekolah.jsx',
    antrean: 'src/apps/admin-sekolah/dasbor/blok/PerluDitindaklanjuti.jsx',
    ringkasan: 'src/apps/admin-sekolah/dasbor/blok/Ringkasan.jsx',
    rincian: 'src/apps/admin-sekolah/dasbor/blok/RincianKehadiran.jsx',
    sesi: 'src/apps/admin-sekolah/dasbor/blok/SesiMengajar.jsx',
    peta: 'src/apps/admin-sekolah/dasbor/blok/KelasPerluDicek.jsx',
    kartu: 'src/apps/admin-sekolah/dasbor/umum/Kartu.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance$': 'export default { get() {}, put() {} };',
      'konteksToast\\.js$': 'export const useToast = () => () => {}; export const KonteksToast = {};',
    },
  });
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
  // Dibongkar supaya interval jam di blok tidak menahan proses uji.
  renderDangkal(() => { pohon = komponen({ onSesi() {}, onLihatSesi() {}, onDialog() {} }); return pohon; }).bongkar();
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
    for (const kunci of ['perizinanSiswa', 'perizinanPegawai', 'sesi-mengajar']) { // 'sesi-mengajar' = kueri sesi
      const hasil = kosong(jalankan(m.halaman.default, (k) => (k === kunci ? galatSemester : galat500)));
      assert.equal(hasil.length, 1, kunci);
      assert.equal(hasil[0].props.peran, 'admin');
    }
  });

  it('halaman: galat lain tidak menampilkan keadaan semester', () => {
    assert.equal(kosong(jalankan(m.halaman.default, galat500)).length, 0);
  });
});

describe('blok dasbor saat libur semester', () => {
  it('antrean: keadaan kosong ringkas, bukan "Tidak ada yang perlu ditindaklanjuti"', () => {
    const pohon = jalankan(m.antrean.default, galatSemester);
    const hasil = kosong(pohon);
    assert.equal(hasil.length, 1);
    assert.equal(hasil[0].props.ringkas, true);
    assert.doesNotMatch(teks(pohon), /Tidak ada yang perlu ditindaklanjuti/);
    assert.equal(kosong(jalankan(m.antrean.default, galat500)).length, 0);
  });

  it('isi kartu: keadaan kosong ringkas hanya untuk kode semester, galat lain tetap galat', () => {
    const isi = (error) => renderDangkal(m.kartu.IsiKueri, { kueri: { data: undefined, error, refetch() {} }, children: () => null }).render();
    const semester = isi(galatSemester);
    assert.equal(semester.props.peran, 'admin');
    assert.equal(semester.props.ringkas, true);
    assert.equal(semester.type.name, 'SemesterKosong');
    assert.equal(isi(galat500).type.name, 'GalatMuat');
  });

  for (const kunci of ['ringkasan', 'rincian', 'sesi', 'peta']) {
    it(`blok ${kunci}: galat kuerinya diteruskan ke isi kartu`, () => {
      const pohon = jalankan(m[kunci].default, galatSemester);
      const [isi] = cariSemua(pohon, (_el, nama) => nama === 'IsiKueri');
      assert.equal(isi.props.kueri.error, galatSemester);
    });
  }
});
