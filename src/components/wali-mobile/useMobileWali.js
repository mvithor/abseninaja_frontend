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
// jadwalnya mencakup semua sekolah. Kunci kuerinya sendiri: halaman lain tetap mendapat jawaban tanpa header. Rekap dan
// riwayat kehadiran per anak memakainya juga, sebab `siswa_id` selalu disertai header ini.
const ambilBeranda = (path, params) => axiosMobile.get(`${A}${path}`, { headers: TAJUK_PILIH_ANAK, params }).then((r) => r.data);

// Galat 4xx (wali utama, kelas, semester) tidak akan berubah dengan dicoba ulang.
const retry = (n, err) => n < 2 && !err?.response?.status?.toString().startsWith('4') && jenisGalatMobile(err) === 'lainnya';

// Id akun web menjadi elemen TERAKHIR setiap kunci (awalan untuk invalidasi tetap berlaku), dan data halaman sebelumnya hanya
// dipertahankan bila berasal dari akun yang sama (dan, untuk kueri per anak, anak yang sama).
const dataAkunSama = (userId, anakId) => (data, kueri) => {
  const k = kueri?.queryKey;
  const samaAnak = anakId === undefined || (k?.at(-3) === 'anak' && k.at(-2) === anakId);
  return k?.at(-1) === userId && samaAnak ? data : undefined;
};

const useQ = (key, fn, opsi = {}) => {
  const { status, pesan, userId } = useSesiMobile();
  const aktif = status === 'aktif';
  const { placeholderData, anakId, ...sisa } = opsi;
  const q = useQuery({
    retry,
    staleTime: 60_000,
    ...sisa,
    ...(placeholderData ? { placeholderData: dataAkunSama(userId, anakId) } : {}),
    queryKey: ['wali-mobile', ...key, userId],
    queryFn: fn,
    enabled: aktif && (opsi.enabled ?? true),
  });
  return { ...q, sesi: status, pesanSesi: pesan };
};

// Nilai, Ekskul, dan Prestasi: `anak` = { fitur, siswaId, aktif }. `fitur` hanya true bila server mengumumkan
// wali-pilih-anak-v1; tanpa itu kunci kueri dan permintaannya sama persis seperti sebelumnya.
const SEMUA_ANAK = Object.freeze({ fitur: false, siswaId: null, aktif: true });

/** Jawaban untuk anak lain tidak pernah ditampilkan: server yang bisa memilih anak selalu menggemakan `siswa_id`. */
const milikAnak = (data, siswaId) => {
  if (siswaId && (data?.siswa_id !== siswaId || data.anak?.some((a) => a.siswa?.id !== siswaId))) {
    throw new Error('Data bukan milik anak yang dipilih.');
  }
  return data;
};

const useQAnak = (kunci, path, params, { fitur, siswaId, aktif = true } = SEMUA_ANAK, { enabled = true, ...opsi } = {}) => {
  const id = fitur ? siswaId || '' : undefined;
  const ambil = fitur
    ? () => axiosMobile
      .get(`${A}${path}`, { headers: TAJUK_PILIH_ANAK, params: id ? { ...params, siswa_id: id } : params })
      .then((r) => milikAnak(r.data, id))
    : () => get(path, params);
  return useQ(fitur ? [...kunci, 'anak', id] : kunci, ambil, { ...opsi, anakId: id, enabled: aktif && enabled });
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
export const useRekapKehadiran = (siswaId) =>
  useQ(['rekap', siswaId], () => ambilBeranda('/insight-kehadiran-anak', { siswa_id: siswaId }), { enabled: Boolean(siswaId) });
export const useRiwayatKehadiran = (siswaId, { month, year }) =>
  // Data pengganti (selagi bulan lain dimuat) hanya dari anak yang sama.
  useQ(['riwayat', year, month, 'anak', siswaId], () => ambilBeranda('/insight-kehadiran-anak/riwayat', { siswa_id: siswaId, month, year }), { enabled: Boolean(siswaId), placeholderData: keepPreviousData, anakId: siswaId });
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
export const useEkskulAnak = (anak) => useQAnak(['ekskul-anak'], '/ekskul-anak', undefined, anak);
export const useKatalogEkskul = (anak) => useQAnak(['katalog-ekskul'], '/ekskul-anak/list-ekskul-sekolah', undefined, anak);

const PATH_PRESTASI = { SEMUA: '/prestasi-anak', AKADEMIK: '/prestasi-anak/akademik', NON_AKADEMIK: '/prestasi-anak/non-akademik' };
// `limit` hanya diisi rekap cetak; tanpa itu kunci dan permintaannya sama seperti semula.
export const usePrestasi = ({ jenis = 'SEMUA', page = 1, q = '', limit = 10 }, anak) =>
  useQAnak(['prestasi', jenis, page, q, ...(limit === 10 ? [] : [limit])], PATH_PRESTASI[jenis], { page, limit, q: q || undefined }, anak, { placeholderData: keepPreviousData });
export const usePrestasiDetail = (id, anak) => useQAnak(['prestasi-detail', id], `/prestasi-anak/${id}`, undefined, anak, { enabled: Boolean(id) });
// Jumlah dari meta.total dengan limit=1. `/prestasi-anak/saya` tidak dipakai: server menutupnya untuk wali yang bukan
// wali utama anak itu.
export const useJumlahPrestasi = ({ fitur, siswaId, aktif = true } = SEMUA_ANAK) => {
  const id = fitur ? siswaId || '' : undefined;
  const hitung = async (path) => {
    if (!fitur) return get(path, { limit: 1 });
    const r = await axiosMobile.get(`${A}${path}`, { headers: TAJUK_PILIH_ANAK, params: { limit: 1, siswa_id: id } });
    return milikAnak(r.data, id);
  };
  return useQ(['prestasi-jumlah', ...(fitur ? ['anak', id] : [])], async () => {
    const [ak, non] = await Promise.all([hitung('/prestasi-anak/akademik'), hitung('/prestasi-anak/non-akademik')]);
    return { AKADEMIK: ak?.meta?.total ?? 0, NON_AKADEMIK: non?.meta?.total ?? 0 };
  }, { enabled: aktif });
};

// Tugas & nilai
export const useMapelTugas = () => useQ(['mapel-tugas'], () => get('/tugas-mapel-anak/mapel-options'), { staleTime: 30 * 60_000 });
export const useTugas = ({ status, mapel, page = 1, limit = 10 }) =>
  useQ(['tugas', status, mapel, page, limit], () => get('/tugas-mapel-anak', { status: status || undefined, mata_pelajaran_id: mapel || undefined, page, limit }), { placeholderData: keepPreviousData });
export const useTugasDetail = (id) => useQ(['tugas-detail', id], () => get(`/tugas-mapel-anak/${id}`), { enabled: Boolean(id) });
export const useOpsiNilai = (anak) => useQAnak(['opsi-nilai'], '/nilai-mapel/options', undefined, anak, { staleTime: 30 * 60_000 });
export const useNilai = ({ kategori, semester, posisi }, anak) =>
  useQAnak(['nilai', kategori, semester, posisi], '/nilai-mapel/roster', { kategori, semester, posisi: posisi || undefined }, anak, { enabled: Boolean(kategori), placeholderData: keepPreviousData });

// Perizinan
export const useAnakIzin = () => useQ(['izin-anak'], () => get('/perizinan/nama-anak'));
export const useJenisIzin = () => useQ(['izin-jenis'], () => get('/perizinan/izin-sakit'), { staleTime: 60 * 60_000 });
export const useRekapIzin = () => useQ(['izin-rekap'], () => get('/perizinan/profil-perizinan'));
export const useRiwayatIzin = () => useQ(['izin-riwayat'], () => get('/perizinan/history'));
export const useAjukanIzin = () => {
  const qc = useQueryClient();
  // Badan memuat `siswa_id`: server yang bisa memilih anak diberi penanda yang sama dengan permintaan per anak lain. Daftar
  // anaknya sudah diambil halaman Izin (kunci yang sama) dan tidak diambil ulang saat formulir dibuka.
  const fitur = useNamaAnakBeranda({ refetchOnMount: false }).data?.meta?.fitur?.includes(TAJUK_PILIH_ANAK['X-Client-Features']);
  return useMutation({
    mutationFn: (formData) => axiosMobile.post(`${A}/perizinan`, formData, fitur ? { headers: TAJUK_PILIH_ANAK } : undefined).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wali-mobile', 'izin-rekap'] });
      // Jumlah pengajuan menunggu di Beranda, dari daftar maupun dari ringkasan server.
      qc.invalidateQueries({ queryKey: ['wali-mobile', 'beranda', 'izin'] });
      // Riwayat cadangan, dipakai pada server tanpa rute daftar pengajuan per anak.
      qc.invalidateQueries({ queryKey: ['wali-mobile', 'izin-riwayat'] });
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
