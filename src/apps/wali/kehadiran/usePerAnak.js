// Permintaan per anak terpilih untuk halaman Kehadiran dan Jadwal. Selalu membawa `siswa_id` dan penanda pilih anak; server
// yang belum mendukungnya mengabaikan keduanya dan menjawab data anak pertama, sehingga pemanggil WAJIB mencocokkan
// `siswa` pada jawaban dengan anak yang diminta sebelum menampilkannya.
import { useSearchParams } from 'react-router-dom';
import { useQueries, useQuery } from '@tanstack/react-query';
import axiosMobile from 'src/components/wali-mobile/apiMobile';
import { MOBILE_API, TAJUK_PILIH_ANAK } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useNamaAnakBeranda, useStatusBeranda } from 'src/components/wali-mobile/useMobileWali';
import { bolehUlang } from 'src/components/wali-data/waliConfig';
import { daftarAnak } from './dataKehadiran';

// Gema `siswa_id` yang menyebut anak lain selalu ditolak; server lama tidak mengirimnya dan diperiksa pemanggil lewat `siswa`.
const ambil = (rute, params) => axiosMobile.get(`${MOBILE_API}${rute}`, { params, headers: TAJUK_PILIH_ANAK }).then((r) => {
  if (r.data?.siswa_id && r.data.siswa_id !== params.siswa_id) throw new Error('Data bukan milik anak yang dipilih.');
  return r.data;
});

/**
 * Daftar anak (semua sekolah) beserta kelas dan status hari ini, dan anak terpilih di `?anak=` (bertahan saat muat ulang);
 * bawaan anak pertama. `q` = kueri daftar anak, untuk keadaan memuat dan galat.
 */
export const useDaftarAnak = () => {
  const q = useNamaAnakBeranda();
  const status = useStatusBeranda();
  const [sp, setSp] = useSearchParams();
  const daftar = daftarAnak(q.data, status.data);
  const dariUrl = sp.get('anak');
  const anak = daftar.find((a) => a.id === dariUrl) || daftar[0] || null;
  const pilih = (id) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        n.set('anak', id);
        return n;
      },
      { replace: true },
    );
  return { q, daftar, anak, pilih };
};

const useSatu = (kunci, rute, params, enabled = true) => {
  const { status, userId } = useSesiMobile();
  return useQuery({
    queryKey: ['wali-mobile', 'halaman', ...kunci, userId],
    queryFn: () => ambil(rute, params),
    enabled: status === 'aktif' && enabled,
    staleTime: 60_000,
    retry: bolehUlang,
  });
};

export const useHistoryAnak = (siswaId, { month, year }) =>
  useSatu(['history-mapel', siswaId, year, month], '/history/kehadiran-dan-mapel', { siswa_id: siswaId, month, year }, Boolean(siswaId));

export const useHariAktifAnak = (siswaId) =>
  useSatu(['hari-aktif', siswaId], '/jadwal-lengkap/hari-aktif', { siswa_id: siswaId }, Boolean(siswaId));

export const useEkskulTerpilih = (siswaId) =>
  useSatu(['ekskul', siswaId], '/ekskul-anak', { siswa_id: siswaId }, Boolean(siswaId));

/** Jadwal per tanggal. Jumlah permintaan sebanyak hari belajar sepekan (paling banyak 7), bukan sebanyak pelajaran. */
export const useJadwalTanggal = (siswaId, tanggal) => {
  const { status, userId } = useSesiMobile();
  return useQueries({
    queries: tanggal.map((date) => ({
      queryKey: ['wali-mobile', 'halaman', 'jadwal-tanggal', siswaId, date, userId],
      queryFn: () => ambil('/jadwal-lengkap/all-jadwal', { date, siswa_id: siswaId }),
      enabled: status === 'aktif' && Boolean(siswaId),
      staleTime: 60_000,
      retry: bolehUlang,
    })),
  });
};
