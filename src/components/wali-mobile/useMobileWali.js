import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SARINGAN_RINGKASAN } from 'src/components/wali-data/waliConfig';
import axiosMobile from './apiMobile';
import { halamanNotifBerikutnya, jenisGalatMobile, MOBILE_API, TAJUK_PILIH_ANAK } from './mobileConfig';
import { useSesiMobile } from './sesiMobile';

// Hook data fitur pemantauan orang tua (PRD Frontend Mobile Wali §4, §7). Semua kunci diawali 'wali-mobile'
// supaya bisa dibatalkan bersama. Query tidak dijalankan selama sesi mobile belum aktif; komponen
// KeadaanPantau menampilkan kartu yang sesuai.

const A = MOBILE_API;
const get = (path, params) => axiosMobile.get(`${A}${path}`, { params }).then((r) => r.data);

// Beranda menyatakan mampu memilih anak (backend: src/murid/fitur-wali.js), sehingga daftar anak, status hari ini, dan
// jadwalnya mencakup semua sekolah. Kunci kuerinya sendiri: halaman lain tetap mendapat jawaban tanpa header.
const ambilBeranda = (path) => axiosMobile.get(`${A}${path}`, { headers: TAJUK_PILIH_ANAK }).then((r) => r.data);

// Galat 4xx (wali utama, kelas, semester) tidak akan berubah dengan dicoba ulang.
const retry = (n, err) => n < 2 && !err?.response?.status?.toString().startsWith('4') && jenisGalatMobile(err) === 'lainnya';

// Id akun web menjadi elemen TERAKHIR setiap kunci (awalan untuk invalidasi tetap berlaku), dan data halaman sebelumnya hanya
// dipertahankan bila berasal dari akun yang sama.
const dataAkunSama = (userId) => (data, kueri) => (kueri?.queryKey.at(-1) === userId ? data : undefined);

const useQ = (key, fn, opsi = {}) => {
  const { status, pesan, userId } = useSesiMobile();
  const aktif = status === 'aktif';
  const { placeholderData, ...sisa } = opsi;
  const q = useQuery({
    retry,
    staleTime: 60_000,
    ...sisa,
    ...(placeholderData ? { placeholderData: dataAkunSama(userId) } : {}),
    queryKey: ['wali-mobile', ...key, userId],
    queryFn: fn,
    enabled: aktif && (opsi.enabled ?? true),
  });
  return { ...q, sesi: status, pesanSesi: pesan };
};

// Profil & akun
export const useNamaAnak = () => useQ(['nama-anak'], () => get('/profile/nama-anak'));
export const useAkunWali = () => useQ(['akun'], () => get('/akun'));
export const useSiswaUtama = () => useQ(['siswa-utama'], () => get('/profile/siswa-utama'));

export const useUbahProfil = () => {
  const qc = useQueryClient();
  return useMutation({
    // multipart/form-data: jangan menulis Content-Type sendiri (PRD §5.5).
    mutationFn: (formData) => axiosMobile.put(`${A}/akun/update`, formData).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wali-mobile', 'akun'] });
      qc.invalidateQueries({ queryKey: ['wali-mobile', 'siswa-utama'] });
    },
  });
};

// Kehadiran
export const useStatusHariIni = () => useQ(['status-hari-ini'], () => get('/insight-kehadiran-anak/status'), { refetchInterval: 5 * 60_000 });
export const useRekapKehadiran = (siswaId) => useQ(['rekap', siswaId], () => get('/insight-kehadiran-anak', { siswa_id: siswaId }), { enabled: Boolean(siswaId) });
export const useRiwayatKehadiran = (siswaId, { month, year }) =>
  useQ(['riwayat', siswaId, year, month], () => get('/insight-kehadiran-anak/riwayat', { siswa_id: siswaId, month, year }), { enabled: Boolean(siswaId), placeholderData: keepPreviousData });
export const useHistoryMapel = ({ month, year }) => useQ(['history-mapel', year, month], () => get('/history/kehadiran-dan-mapel', { month, year }), { placeholderData: keepPreviousData });

// Jadwal
export const useJadwalHariIni = () => useQ(['jadwal-hari-ini'], () => get('/jadwal-mapel-anak'), { refetchInterval: 5 * 60_000 });
export const useHariAktif = () => useQ(['hari-aktif'], () => get('/jadwal-lengkap/hari-aktif'), { staleTime: 30 * 60_000 });
export const useJadwalHari = (day) => useQ(['jadwal-hari', day], () => get('/jadwal-lengkap/all-jadwal', { day }), { enabled: Boolean(day), placeholderData: keepPreviousData });

// Beranda orang tua
export const useNamaAnakBeranda = (opsi) => useQ(['beranda', 'nama-anak'], () => ambilBeranda('/profile/nama-anak'), opsi);
export const useStatusBeranda = () => useQ(['beranda', 'status-hari-ini'], () => ambilBeranda('/insight-kehadiran-anak/status'), { refetchInterval: 5 * 60_000 });
export const useJadwalBeranda = () => useQ(['beranda', 'jadwal'], () => ambilBeranda('/jadwal-mapel-anak'), { refetchInterval: 5 * 60_000 });
export const useIzinBeranda = (opsi) => useQ(['beranda', 'izin'], () => get('/perizinan/history', { termasuk: 'semua' }), opsi);

// Ekskul & prestasi
export const useEkskulAnak = () => useQ(['ekskul-anak'], () => get('/ekskul-anak'));
export const useKatalogEkskul = () => useQ(['katalog-ekskul'], () => get('/ekskul-anak/list-ekskul-sekolah'));

const PATH_PRESTASI = { SEMUA: '/prestasi-anak', AKADEMIK: '/prestasi-anak/akademik', NON_AKADEMIK: '/prestasi-anak/non-akademik' };
// `limit` hanya diisi rekap cetak; tanpa itu kunci dan permintaannya sama seperti semula.
export const usePrestasi = ({ jenis = 'SEMUA', page = 1, q = '', limit = 10 }) =>
  useQ(['prestasi', jenis, page, q, ...(limit === 10 ? [] : [limit])], () => get(PATH_PRESTASI[jenis], { page, limit, q: q || undefined }), { placeholderData: keepPreviousData });
export const usePrestasiDetail = (id) => useQ(['prestasi-detail', id], () => get(`/prestasi-anak/${id}`), { enabled: Boolean(id) });
// `/prestasi-anak/saya` belum bisa dijangkau (PRD §8 no. 5): jumlah dari meta.total dengan limit=1.
export const useJumlahPrestasi = () =>
  useQ(['prestasi-jumlah'], async () => {
    const [ak, non] = await Promise.all([get('/prestasi-anak/akademik', { limit: 1 }), get('/prestasi-anak/non-akademik', { limit: 1 })]);
    return { AKADEMIK: ak?.meta?.total ?? 0, NON_AKADEMIK: non?.meta?.total ?? 0 };
  });

// Tugas & nilai
export const useMapelTugas = () => useQ(['mapel-tugas'], () => get('/tugas-mapel-anak/mapel-options'), { staleTime: 30 * 60_000 });
export const useTugas = ({ status, mapel, page = 1, limit = 10 }) =>
  useQ(['tugas', status, mapel, page, limit], () => get('/tugas-mapel-anak', { status: status || undefined, mata_pelajaran_id: mapel || undefined, page, limit }), { placeholderData: keepPreviousData });
export const useTugasDetail = (id) => useQ(['tugas-detail', id], () => get(`/tugas-mapel-anak/${id}`), { enabled: Boolean(id) });
export const useOpsiNilai = () => useQ(['opsi-nilai'], () => get('/nilai-mapel/options'), { staleTime: 30 * 60_000 });
export const useNilai = ({ kategori, semester, posisi }) =>
  useQ(['nilai', kategori, semester, posisi], () => get('/nilai-mapel/roster', { kategori, semester, posisi: posisi || undefined }), { enabled: Boolean(kategori), placeholderData: keepPreviousData });

// Perizinan
export const useAnakIzin = () => useQ(['izin-anak'], () => get('/perizinan/nama-anak'));
export const useJenisIzin = () => useQ(['izin-jenis'], () => get('/perizinan/izin-sakit'), { staleTime: 60 * 60_000 });
export const useRekapIzin = () => useQ(['izin-rekap'], () => get('/perizinan/profil-perizinan'));
export const useRiwayatIzin = () => useQ(['izin-riwayat'], () => get('/perizinan/history'));
export const useAjukanIzin = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData) => axiosMobile.post(`${A}/perizinan`, formData).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wali-mobile', 'izin-rekap'] });
      // Jumlah pengajuan menunggu di Beranda, dari daftar maupun dari ringkasan server.
      qc.invalidateQueries({ queryKey: ['wali-mobile', 'beranda', 'izin'] });
      qc.invalidateQueries(SARINGAN_RINGKASAN);
    },
  });
};

// Guru & staff
export const useGuruOverview = ({ q = '', page = 1 }) => useQ(['guru-overview', q, page], () => get('/guru-staff/overview', { q: q || undefined, page }), { placeholderData: keepPreviousData });
export const useDaftarGuruStaff = (jenis, q = '') =>
  useQ(['guru-staff', jenis, q], () => get(`/guru-staff/${jenis}`, { q: q || undefined }), { enabled: Boolean(jenis), placeholderData: keepPreviousData });

// Notifikasi
export const useNotifSummary = () => useQ(['notif-summary'], () => get('/notifikasi/summary'), { refetchInterval: 2 * 60_000 });

const LIMIT_NOTIF = 20;
export const useNotifikasi = ({ tab = 'ALL', unread = false }) => {
  const { status, pesan, userId } = useSesiMobile();
  const q = useInfiniteQuery({
    queryKey: ['wali-mobile', 'notif', tab, unread, userId],
    queryFn: ({ pageParam }) => get('/notifikasi', { tab, unread: unread ? 1 : undefined, page: pageParam, limit: LIMIT_NOTIF }).then((d) => d?.data || []),
    initialPageParam: 1,
    getNextPageParam: (terakhir, semua) => halamanNotifBerikutnya(terakhir, semua, LIMIT_NOTIF),
    enabled: status === 'aktif',
    retry,
  });
  return { ...q, sesi: status, pesanSesi: pesan };
};

export const useTandaiNotif = () => {
  const qc = useQueryClient();
  const segarkan = () => {
    qc.invalidateQueries({ queryKey: ['wali-mobile', 'notif'] });
    qc.invalidateQueries({ queryKey: ['wali-mobile', 'notif-summary'] });
  };
  const satu = useMutation({ mutationFn: (id) => axiosMobile.patch(`${A}/notifikasi/${id}/read`), onSuccess: segarkan });
  const semua = useMutation({ mutationFn: () => axiosMobile.post(`${A}/notifikasi/read-all`), onSuccess: segarkan });
  return { satu, semua };
};
