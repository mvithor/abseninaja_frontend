// Dasbor guru sekolah: semester kosong tampil sebagai keadaan kosong guru, bukan Alert galat.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ guru: 'src/views/dashboard/GuruSekolah.jsx' }, {
    tiruan: {
      'perangkat-ajar/useSemesterTerpilih$': `
        export const useSemesterTerpilih = () => globalThis.__uji.semester;
        export const labelSemester = () => 'Ganjil';`,
      'perangkat-ajar/usePerangkatSaya$': 'export const usePerangkatSaya = () => globalThis.__uji.perangkat;',
      'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
      'UnggahPerangkatAjarDialog$': 'export default function UnggahPerangkatAjarDialog() { return null; }',
      'utils/axiosInstance$': 'export default {};',
    },
  });
});

const galatSemester = { response: { status: 400, data: { msg: 'Semester aktif belum diatur.', kode: 'SEMESTER_AKTIF_BELUM_DIATUR' } } };
const galat500 = { response: { status: 500, data: { msg: 'Gagal' } } };

const jalankan = ({ semesterId = 's1', galat = null, galatSemester: gs = null, muatUlangSemester = () => {} } = {}) => {
  globalThis.__uji = {
    queryClient: new QueryClient(),
    state: { user: { name: 'Guru' } },
    semester: { options: semesterId ? [{ id: semesterId, is_aktif: true }] : [], semesterId, isLoading: false, isError: Boolean(gs), error: gs, refetch: muatUlangSemester },
    perangkat: { penugasanList: [], lampiranWord: null, isLoading: false, isError: Boolean(galat), error: galat, refetch: () => {} },
  };
  let pohon;
  renderDangkal(() => { pohon = m.guru.default(); return pohon; });
  return pohon;
};
const cari = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);

describe('dasbor guru sekolah tanpa semester aktif', () => {
  it('400 berkode: keadaan kosong guru, tanpa Alert galat', () => {
    const pohon = jalankan({ galat: galatSemester });
    const kosong = cari(pohon, 'SemesterKosong');
    assert.equal(kosong.length, 1);
    assert.equal(kosong[0].props.peran, 'guru');
    assert.equal(cari(pohon, 'Alert').filter((el) => el.props.severity === 'error').length, 0);
  });

  it('daftar semester kosong (200): keadaan kosong guru', () => {
    assert.equal(cari(jalankan({ semesterId: null }), 'SemesterKosong').length, 1);
  });

  it('galat lain tetap Alert galat dengan tombol coba lagi', () => {
    const pohon = jalankan({ galat: galat500 });
    assert.equal(cari(pohon, 'SemesterKosong').length, 0);
    assert.equal(cari(pohon, 'Alert').filter((el) => el.props.severity === 'error').length, 1);
  });

  it('galat 500 atau jaringan pada daftar semester: Alert galat dengan muat ulang, bukan keadaan kosong', () => {
    for (const gs of [galat500, new Error('Network Error')]) {
      let dipanggil = 0;
      const pohon = jalankan({ semesterId: null, galatSemester: gs, muatUlangSemester: () => { dipanggil += 1; } });
      assert.equal(cari(pohon, 'SemesterKosong').length, 0);
      const alert = cari(pohon, 'Alert').filter((el) => el.props.severity === 'error');
      assert.equal(alert.length, 1);
      alert[0].props.action.props.onClick();
      assert.equal(dipanggil, 1);
    }
  });

  it('400 berkode pada daftar semester: keadaan kosong guru', () => {
    const pohon = jalankan({ semesterId: null, galatSemester: galatSemester });
    assert.equal(cari(pohon, 'SemesterKosong').length, 1);
    assert.equal(cari(pohon, 'Alert').filter((el) => el.props.severity === 'error').length, 0);
  });
});
