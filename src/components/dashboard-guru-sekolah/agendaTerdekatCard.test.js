// Kartu agenda guru dan letaknya di dasbor.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { geserHari, hariIniDiZona } from '../../apps/agenda-akademik/aturanAgenda.js';

let m;
before(async () => {
  m = await muatModulUji(
    { kartu: 'src/components/dashboard-guru-sekolah/AgendaTerdekatCard.jsx', guru: 'src/views/dashboard/GuruSekolah.jsx' },
    {
      tiruan: {
        'perangkat-ajar/useSemesterTerpilih$': `
          export const useSemesterTerpilih = () => globalThis.__uji.semester;
          export const labelSemester = () => 'Ganjil';`,
        'perangkat-ajar/usePerangkatSaya$': 'export const usePerangkatSaya = () => globalThis.__uji.perangkat;',
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        'UnggahPerangkatAjarDialog$': 'export default function UnggahPerangkatAjarDialog() { return null; }',
        'utils/axiosInstance$': 'export default {};',
      },
    },
  );
});

const renderKartu = (hasilKueri) => {
  globalThis.__uji = { state: { user: { userId: 7 } }, useQuery: () => ({ refetch: () => {}, ...hasilKueri }) };
  let pohon;
  renderDangkal(() => { pohon = m.kartu.default(); return pohon; });
  return pohon;
};

describe('kartu Agenda Terdekat', () => {
  it('menampilkan agenda yang akan datang', () => {
    const besok = geserHari(hariIniDiZona('Asia/Jakarta'), 1);
    const pohon = renderKartu({
      data: [{ id: 1, sumber: 'AGENDA', judul: 'Asesmen sumatif', sifat_hari: 'MASUK_KBM', tanggal_mulai: besok, tanggal_selesai: besok }],
    });
    const teks = cariSemua(pohon, (_e, n) => n === 'Typography').map(teksPohon).join(' ');
    assert.match(teks, /Asesmen sumatif/);
    assert.match(teks, /besok/);
  });

  it('kosong dan galat punya keadaan sendiri', () => {
    const kosong = renderKartu({ data: [] });
    assert.match(cariSemua(kosong, (_e, n) => n === 'Typography').map(teksPohon).join(' '), /Tidak ada agenda/);
    const galat = renderKartu({ isError: true, error: new Error('Gagal memuat') });
    assert.equal(cariNama(galat, 'Alert').props.severity, 'error');
  });
});

describe('letak kartu di dasbor guru', () => {
  const dasar = { options: [], semesterId: null, isLoading: false, isError: false, error: null, refetch: () => {} };
  const kosong = { penugasanList: [], isLoading: false, isError: false, error: null, refetch: () => {} };
  const renderDasbor = (semester, perangkat = kosong) => {
    globalThis.__uji = { queryClient: new QueryClient(), state: { user: { name: 'Guru' } }, semester, perangkat };
    let pohon;
    renderDangkal(() => { pohon = m.guru.default(); return pohon; });
    return pohon;
  };

  it('tampil saat semester kosong, belum ada penugasan, masih memuat, dan daftar semester gagal', () => {
    const keadaan = [
      renderDasbor(dasar),
      renderDasbor({ ...dasar, options: [{ id: 's1' }], semesterId: 's1' }),
      renderDasbor({ ...dasar, isLoading: true }),
      renderDasbor({ ...dasar, isError: true, error: new Error('x') }),
    ];
    for (const pohon of keadaan) {
      assert.equal(cariSemua(pohon, (_e, n) => n === 'AgendaTerdekatCard').length, 1);
    }
  });
});
