import { useQueries, useQuery } from '@tanstack/react-query';
import axiosMobile from 'src/components/wali-mobile/apiMobile';
import { jenisGalatMobile, MOBILE_API, TAJUK_PILIH_ANAK } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';

const ambil = (path, siswaId, params) => axiosMobile
  .get(`${MOBILE_API}${path}`, siswaId ? { headers: TAJUK_PILIH_ANAK, params: { ...params, siswa_id: siswaId } } : { params })
  .then((r) => {
    // `siswa_id` hanya dikirim ke server yang menggemakannya; jawaban tanpa gema yang cocok tidak dipakai.
    if (siswaId && r.data?.siswa_id !== siswaId) throw new Error('Data bukan milik anak yang dipilih.');
    return r.data;
  });

export const JENIS_DIREKTORI = ['guru', 'wali-kelas', 'staff', 'struktural'];

const retry = (n, err) => n < 2 && !err?.response?.status?.toString().startsWith('4') && jenisGalatMobile(err) === 'lainnya';

/**
 * Empat daftar direktori sekolah, masing-masing satu permintaan (jumlahnya tetap, tidak mengikuti jumlah guru). `siswaId`
 * memilih direktori sekolah anak itu (hanya bila server mengumumkan wali-pilih-anak-v1). Kuncinya sekolah, jadi saudara di
 * sekolah yang sama memakai jawaban yang sama.
 */
const useDirektori = ({ siswaId, sekolahId, aktif }) => {
  const { status, pesan, userId } = useSesiMobile();
  const hasil = useQueries({
    queries: JENIS_DIREKTORI.map((jenis) => ({
      queryKey: ['wali-mobile', 'direktori', jenis, sekolahId ?? siswaId ?? 'bawaan', userId],
      queryFn: () => ambil(`/guru-staff/${jenis}`, siswaId),
      enabled: status === 'aktif' && aktif,
      staleTime: 5 * 60_000,
      retry,
    })),
  });
  const galat = hasil.find((q) => q.isError);
  return {
    sesi: status,
    pesanSesi: pesan,
    isPending: !galat && hasil.some((q) => q.isPending),
    isError: Boolean(galat),
    error: galat?.error,
    refetch: () => hasil.filter((q) => q.isError).forEach((q) => q.refetch()),
    data: hasil.every((q) => q.data) ? Object.fromEntries(JENIS_DIREKTORI.map((jenis, i) => [jenis, hasil[i].data])) : undefined,
  };
};

/**
 * Jadwal pelajaran seminggu satu anak, dibaca hanya saat profil guru dibuka: satu permintaan daftar hari lalu satu per hari
 * sekolah (paling banyak tujuh), disimpan per anak sehingga profil berikutnya tidak meminta ulang.
 */
export const useJadwalMingguan = ({ siswaId, anakId, aktif }) => {
  const { userId } = useSesiMobile();
  const opsi = { staleTime: 5 * 60_000, retry };
  const hari = useQuery({
    ...opsi,
    queryKey: ['wali-mobile', 'guru-hari', anakId, userId],
    queryFn: () => ambil('/jadwal-lengkap/hari-aktif', siswaId),
    enabled: aktif,
  });
  const perHari = useQueries({
    queries: (aktif ? hari.data?.data || [] : []).map((h) => ({
      ...opsi,
      queryKey: ['wali-mobile', 'guru-jadwal', anakId, h.nama_hari, userId],
      queryFn: () => ambil('/jadwal-lengkap/all-jadwal', siswaId, { day: h.nama_hari }),
    })),
  });
  const semua = [hari, ...perHari];
  const isError = semua.some((q) => q.isError);
  return {
    isError,
    isPending: !isError && semua.some((q) => q.isPending),
    refetch: () => semua.filter((q) => q.isError).forEach((q) => q.refetch()),
    data: perHari.map((q) => q.data).filter(Boolean),
  };
};

export default useDirektori;
