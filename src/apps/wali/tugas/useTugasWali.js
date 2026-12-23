// Permintaan halaman Tugas orang tua. Daftar tanpa saringan memakai kunci dan bentuk permintaan yang SAMA dengan Beranda
// (dasbor/useBeranda.js), sehingga cachenya dipakai bersama dan lencana menu ikut terisi. Jumlah permintaan mengikuti
// saringan saja: daftar hanya diambil untuk anak terpilih, dan tidak mengikuti jumlah anak maupun jumlah tugas.
import { useQueries, useQuery } from '@tanstack/react-query';
import axiosMobile from 'src/components/wali-mobile/apiMobile';
import { jenisGalatMobile, MOBILE_API, TAJUK_PILIH_ANAK } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { BATAS_DAFTAR } from './dataTugas';

const RUTE = `${MOBILE_API}/tugas-mapel-anak`;
const SEGAR = 60_000;
const PESAN_BUKAN_ANAK = 'Data tugas bukan milik anak yang dipilih.';
const retry = (n, err) => n < 2 && !err?.response?.status?.toString().startsWith('4') && jenisGalatMobile(err) === 'lainnya';

/** Jawaban untuk anak lain tidak pernah ditampilkan: server yang bisa memilih anak selalu menggemakan `siswa_id`. */
const untukAnak = (respons, siswaId) => {
  if (siswaId && respons?.siswa_id !== siswaId) throw new Error(PESAN_BUKAN_ANAK);
  return respons;
};

/** Cache daftar juga diisi Beranda: diperiksa lagi saat dibaca, sebelum ditampilkan sebagai milik anak itu. */
const periksa = (q, siswaId) => (siswaId && q.data && q.data.siswa_id !== siswaId
  ? { ...q, data: undefined, isPending: false, isError: true, error: new Error(PESAN_BUKAN_ANAK) }
  : q);

const ambil = (path, params, siswaId) => () => axiosMobile
  // Penanda pilih anak hanya menyertai `siswa_id`.
  .get(path, { params, headers: siswaId ? TAJUK_PILIH_ANAK : undefined })
  .then((r) => untukAnak(r.data, siswaId));

/**
 * @param {{ ids: string[], diminta: string, fitur: boolean, siap: boolean }} p `ids`: semua anak; hanya daftar anak
 *   `diminta` yang diambil, anak lain sekadar membaca cache yang sudah ada (tidak ada permintaan per anak);
 *   `fitur`: server menghormati `siswa_id`; `siap`: daftar anak sudah diketahui.
 */
export const useDaftarDasar = ({ ids, diminta, fitur, siap }) => {
  const { status, userId } = useSesiMobile();
  const hasil = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['wali-mobile', 'beranda', 'tugas', id, fitur, userId],
      queryFn: ambil(RUTE, { siswa_id: fitur ? id : undefined, limit: BATAS_DAFTAR }, fitur ? id : null),
      enabled: status === 'aktif' && siap && id === diminta,
      staleTime: SEGAR,
      retry,
    })),
  });
  return Object.fromEntries(ids.map((id, i) => [id, periksa(hasil[i], fitur ? id : null)]));
};

/** Daftar dengan saringan server (mata pelajaran, status, halaman). */
export const useDaftarSaring = ({ siswaId, fitur, mapel, status, page, aktif }) => {
  const sesi = useSesiMobile();
  return useQuery({
    queryKey: ['wali-mobile', 'tugas-saring', siswaId, fitur, mapel, status, page, sesi.userId],
    queryFn: ambil(RUTE, {
      siswa_id: fitur ? siswaId : undefined,
      mata_pelajaran_id: mapel || undefined,
      status: status || undefined,
      page: page > 1 ? page : undefined,
      limit: BATAS_DAFTAR,
    }, fitur ? siswaId : null),
    enabled: sesi.status === 'aktif' && aktif,
    staleTime: SEGAR,
    retry,
  });
};

export const useMapelAnak = ({ siswaId, fitur, siap }) => {
  const { status, userId } = useSesiMobile();
  return useQuery({
    queryKey: ['wali-mobile', 'tugas-mapel-opsi', siswaId, fitur, userId],
    queryFn: ambil(`${RUTE}/mapel-options`, { siswa_id: fitur ? siswaId : undefined }, fitur ? siswaId : null),
    enabled: status === 'aktif' && siap,
    staleTime: 30 * SEGAR,
    retry,
  });
};

/**
 * Rincian satu tugas. Dengan `siswaId` (dari daftar) anak dikirim ke server; tanpa itu (tautan Beranda dan notifikasi)
 * permintaannya sama seperti sebelumnya dan server yang memilih anak.
 */
export const useRincianTugas = (id, siswaId, { aktif = true } = {}) => {
  const { status, userId } = useSesiMobile();
  return useQuery({
    queryKey: ['wali-mobile', 'tugas-detail', id, siswaId || '', userId],
    queryFn: siswaId
      ? ambil(`${RUTE}/${id}`, { siswa_id: siswaId }, siswaId)
      : () => axiosMobile.get(`${RUTE}/${id}`).then((r) => r.data),
    enabled: status === 'aktif' && Boolean(id) && aktif,
    staleTime: SEGAR,
    retry,
  });
};
