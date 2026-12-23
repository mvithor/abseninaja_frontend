// Permintaan tab Ujian dan Piket untuk anak terpilih. Polanya sama dengan `kehadiran/usePerAnak`: selalu membawa `siswa_id`
// dan penanda pilih anak, dan pemanggil mencocokkan `siswa` pada jawaban sebelum menampilkannya. Satu permintaan per anak,
// tidak mengikuti jumlah ujian atau jumlah petugas piket.
import { useQuery } from '@tanstack/react-query';
import axiosMobile from 'src/components/wali-mobile/apiMobile';
import { MOBILE_API, TAJUK_PILIH_ANAK } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { bolehUlang } from 'src/components/wali-data/waliConfig';

const useAnakIni = (kunci, rute, siswaId) => {
  const { status, userId } = useSesiMobile();
  return useQuery({
    queryKey: ['wali-mobile', 'halaman', kunci, siswaId, userId],
    queryFn: () => axiosMobile.get(`${MOBILE_API}${rute}`, { params: { siswa_id: siswaId }, headers: TAJUK_PILIH_ANAK }).then((r) => r.data),
    enabled: status === 'aktif' && Boolean(siswaId),
    staleTime: 60_000,
    retry: bolehUlang,
  });
};

export const useUjianAnak = (siswaId) => useAnakIni('ujian', '/ujian', siswaId);
export const usePiketAnak = (siswaId) => useAnakIni('piket-kelas', '/piket-kelas', siswaId);
