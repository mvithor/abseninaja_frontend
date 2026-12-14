// Sesi Mengajar kepala sekolah (kontrak v1.2): dua GET, hanya baca. Bentuk jawabannya sama dengan admin, jadi pemetaan
// dan pemeriksaannya memakai berkas admin. Kunci kuerinya terpisah: satu akun bisa berpindah peran.
import isTokenExpired from '../../../utils/isTokenExpired.js';
import { ambilDaftarSesi, ambilRincianSesi } from '../../admin-sekolah/sesi/api.js';
import { adalahHariIni } from '../../admin-sekolah/sesi/aturan.js';
import { hormati429, selangPenyegaran } from '../../admin-sekolah/dasbor/sumber/muat.js';
import { DASAR, kunciKepsek } from '../apiKepalaSekolah.js';

export const JALUR_SESI_KEPSEK = `${DASAR}/sesi`;

export const sesiKepsekAktif = (user) => Boolean(
  user?.role === 'pegawai' && user.accessToken && !isTokenExpired(user.accessToken),
);

const kunciSesi = (userId, sekolahId) => [...kunciKepsek(userId), 'sesi', sekolahId];
export const kunciDaftarSesiKepsek = (userId, sekolahId, ...sisa) => [...kunciSesi(userId, sekolahId), 'daftar', ...sisa];
export const kunciRincianSesiKepsek = (userId, sekolahId, ...sisa) => [...kunciSesi(userId, sekolahId), 'rincian', ...sisa];

/** Kunci rincian memuat nama murid dan jurnal. `userId` undefined berlaku untuk semua id. */
export const adalahKunciRincianSesiKepsek = (kunci, userId) => {
  if (!Array.isArray(kunci) || kunci[2] !== 'sesi' || kunci[4] !== 'rincian') return false;
  return kunci[0] === kunciKepsek(kunci[1])[0] && (userId === undefined || kunci[1] === userId);
};

/** Kepala sekolah tidak mengingatkan, apa pun isi jawaban server. */
const tanpaAksi = (sesi) => ({ ...sesi, bisaDiingatkan: false, bolehLagiPada: null });

/** 403 ditandai dengan bentuk yang dibaca `useArahkanBilaTerlarang`; galat aslinya tetap dipakai untuk kalimatnya. */
const tandaiAkses = async (permintaan) => {
  try {
    return await permintaan;
  } catch (galat) {
    if (galat?.response?.status === 403) Object.assign(galat, { info: { tanpaAkses: true } });
    throw galat;
  }
};

// Sama dengan admin: tanpa ulang otomatis, hari ini disegarkan tiap menit, tanggal lain tidak.
const penyegaran = (tanggal, hariSekolah) => ({
  staleTime: 30_000,
  retry: false,
  refetchOnWindowFocus: false,
  refetchInterval: (kueri) => {
    const { data, error } = kueri.state;
    const hariIni = data?.meta ? adalahHariIni(data.meta) : (tanggal ?? hariSekolah) === hariSekolah;
    return hariIni ? selangPenyegaran(data, error) : false;
  },
});

/** Data: `{ daftar, meta }`. `tanggal` null = hari ini menurut server. */
export const opsiDaftarSesiKepsek = (klien, { userId, sekolahId, tanggal = null, hariSekolah, aktif = true }) => ({
  queryKey: kunciDaftarSesiKepsek(userId, sekolahId, tanggal ?? `kini:${hariSekolah}`),
  queryFn: hormati429('sesi-kepsek:daftar', async () => {
    const hasil = await tandaiAkses(ambilDaftarSesi(klien, tanggal, JALUR_SESI_KEPSEK));
    return { ...hasil, daftar: hasil.daftar.map(tanpaAksi) };
  }),
  enabled: aktif,
  ...penyegaran(tanggal, hariSekolah),
});

/** Data: `{ rincian, meta }`. Memuat nama murid, jadi dibuang cepat sesudah panel ditutup. */
export const opsiRincianSesiKepsek = (klien, { userId, sekolahId, sesiId, tanggal, hariSekolah, aktif = true }) => ({
  queryKey: kunciRincianSesiKepsek(userId, sekolahId, tanggal, sesiId),
  queryFn: hormati429('sesi-kepsek:rincian', async () => {
    const hasil = await tandaiAkses(ambilRincianSesi(klien, sesiId, tanggal, JALUR_SESI_KEPSEK));
    return { ...hasil, rincian: tanpaAksi(hasil.rincian) };
  }),
  enabled: aktif && Boolean(sesiId),
  gcTime: 60_000,
  ...penyegaran(tanggal, hariSekolah),
});
