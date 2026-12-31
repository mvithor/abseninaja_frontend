// Keputusan murni tampilan dan validasi token halaman aktivasi akun.
// Dipisah dari komponen JSX agar perilakunya dapat diuji langsung di node:test.
import { mengandungSegmenTitik } from '../../../utils/endpointPublik.js';
import { bahasaLayar } from '../../../utils/istilahLayar.js';

export const PESAN_SUKSES_APLIKASI = 'Akun sudah aktif. Silakan masuk lewat aplikasi Abseninaja.';
export const PESAN_SUKSES_WEB = 'Akun sudah aktif. Silakan masuk lewat web Abseninaja.';
export const PESAN_GALAT_TAUTAN_AKTIVASI = 'Link aktivasi tidak valid atau sudah kadaluarsa.';
export const PANJANG_MIN_SANDI = 8;
export const PANJANG_MAKS_BYTE_SANDI = 72;
// Tag meta selama halaman aktivasi aktif: tautan memuat token (kredensial 24 jam), jadi tanpa Referer dan tanpa indeks.
export const META_AKTIVASI = Object.freeze([['referrer', 'no-referrer'], ['robots', 'noindex,nofollow']]);
// Kebijakan referrer yang dipasang saat halaman aktivasi dilepas: sama dengan header global netlify.toml.
export const OPSI_META_AKTIVASI = Object.freeze({ pulihan: Object.freeze({ referrer: 'strict-origin-when-cross-origin' }) });
export const KUNCI_KUERI_FORM_AKTIVASI = 'activation-form';
export const URL_KIRIM_AKTIVASI = '/api/v1/aktivasi';
export const PESAN_GALAT_AKTIVASI_UMUM = 'Terjadi kesalahan saat aktivasi akun.';
export const PESAN_GALAT_JARINGAN_AKTIVASI = 'Tidak dapat terhubung. Periksa koneksi lalu coba lagi.';
export const KETERANGAN_SANDI_BARU =
  'Minimal 8 karakter dan maksimal 72 (huruf beraksen dan emoji dihitung lebih dari satu), '
  + 'memuat huruf dan angka, tidak boleh satu karakter berulang.';

const encoderUtf8 = new TextEncoder();

/**
 * Validasi sandi baru dengan urutan dan pesan yang sama dengan backend (`src/helpers/sandi.js`).
 * Mengembalikan pesan galat atau `null` bila sah. Tanpa kata ganti "Anda".
 */
export const periksaSandiBaru = (sandi) => {
  if (typeof sandi !== 'string') return 'Sandi baru wajib diisi.';
  if (sandi.length < PANJANG_MIN_SANDI) return `Sandi baru minimal ${PANJANG_MIN_SANDI} karakter.`;
  if (encoderUtf8.encode(sandi).length > PANJANG_MAKS_BYTE_SANDI) {
    return bahasaLayar(`Sandi baru terlalu panjang (maksimal ${PANJANG_MAKS_BYTE_SANDI} byte).`);
  }
  if (!/\p{L}/u.test(sandi) || !/\d/.test(sandi)) {
    return 'Sandi baru harus memuat huruf dan angka.';
  }
  if (new Set(sandi).size === 1) {
    return 'Sandi baru tidak boleh satu karakter yang diulang.';
  }
  return null;
};

export const bacaPesanGalatAktivasi = (error) => {
  if (error?.jaringan === true) return PESAN_GALAT_JARINGAN_AKTIVASI;
  const data = error?.response?.data;
  const msg = typeof data?.msg === 'string' ? data.msg.trim() : '';
  const message = typeof data?.message === 'string' ? data.message.trim() : '';
  return bahasaLayar(msg || message) || PESAN_GALAT_AKTIVASI_UMUM;
};

const sembunyikan = (teks, rahasia) => rahasia.reduce(
  (hasil, nilai) => (typeof nilai === 'string' && nilai !== '' ? hasil.split(nilai).join('[disembunyikan]') : hasil),
  teks,
);

/**
 * Galat yang aman disimpan TanStack, ditampilkan, dan dilaporkan. Objek galat axios membawa `config.url` (token pada
 * jalur validasi) dan `config.data` (sandi dan token pada kiriman aktivasi); di sini hanya status dan teks server yang
 * dipertahankan, dengan semua nilai di `rahasia` (token, sandi) disamarkan dari teksnya.
 */
export const galatAktivasiAman = (error, ...rahasia) => {
  const data = error?.response?.data;
  const bersih = {};
  if (typeof data?.msg === 'string') bersih.msg = sembunyikan(data.msg, rahasia);
  if (typeof data?.message === 'string') bersih.message = sembunyikan(data.message, rahasia);
  const status = Number.isInteger(error?.response?.status) ? error.response.status : null;
  const teks = bersih.msg ?? bersih.message
    ?? (typeof error?.message === 'string' ? sembunyikan(error.message, rahasia) : PESAN_GALAT_AKTIVASI_UMUM);
  // Transport gagal (tanpa jawaban server): jaringan putus, luring, atau waktu habis. Berbeda dari tautan yang tidak sah.
  const jaringan = !error?.response && (error?.isAxiosError === true || Boolean(error?.request) || typeof error?.code === 'string');
  const galat = new Error(jaringan ? PESAN_GALAT_JARINGAN_AKTIVASI : teks);
  galat.name = 'GalatAktivasi';
  if (jaringan) galat.jaringan = true;
  if (status !== null || Object.keys(bersih).length > 0) galat.response = { status, data: bersih };
  return galat;
};

export const adalahTokenAktivasiValid = (token) => {
  if (typeof token !== 'string') return false;
  if (token.trim().length === 0) return false;
  if (mengandungSegmenTitik(token)) return false;
  return true;
};

export const buatUrlFormAktivasi = (token) => {
  if (!adalahTokenAktivasiValid(token)) {
    throw new Error(PESAN_GALAT_TAUTAN_AKTIVASI);
  }
  return `/api/v1/aktivasi/${encodeURIComponent(token)}`;
};

/**
 * Opsi kueri validasi tautan. `gcTime: 0`: token (ada di kunci) dan email hasil validasi tidak tinggal di cache TanStack
 * sesudah halaman dilepas. `aktif` bernilai false sesudah aktivasi berhasil supaya kueri tidak diulang.
 */
export const opsiKueriFormAktivasi = ({ klien, token, aktif = true }) => ({
  queryKey: [KUNCI_KUERI_FORM_AKTIVASI, token],
  queryFn: async () => {
    try {
      const respons = await klien.get(buatUrlFormAktivasi(token));
      return respons.data;
    } catch (galat) {
      throw galatAktivasiAman(galat, token);
    }
  },
  enabled: adalahTokenAktivasiValid(token) && aktif,
  // Luring: gagal seketika dengan galat jaringan (umpan balik tepat), bukan menunggu tanpa akhir dalam keadaan jeda.
  networkMode: 'always',
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

/**
 * Opsi mutasi kirim aktivasi. `gcTime: 0` dan galat yang sudah dibersihkan; pemanggil memanggil `reset()` sesudah selesai
 * agar variabel (token dan sandi) tidak tertinggal di state mutasi.
 */
export const opsiMutasiAktivasi = ({ klien, onBerhasil, onGalat }) => ({
  // Pola proyek (`OPSI_MUTASI_TANPA_JEDA`): tanpa jeda luring dan tanpa ulang otomatis. Mutasi yang dijeda menyimpan
  // token dan sandi di cache sampai koneksi kembali lalu mengirimnya sesudah pengguna pergi.
  networkMode: 'always',
  retry: false,
  gcTime: 0,
  mutationFn: async (payload) => {
    try {
      const respons = await klien.post(URL_KIRIM_AKTIVASI, payload);
      return respons.data;
    } catch (galat) {
      throw galatAktivasiAman(galat, payload?.token, payload?.password);
    }
  },
  onSuccess: () => onBerhasil?.(),
  onError: (galat) => onGalat?.(bacaPesanGalatAktivasi(galat)),
});

export const infoSuksesAktivasi = (pathname = '') => {
  const bersih = typeof pathname === 'string' ? pathname.trim().toLowerCase() : '';
  const jalurWali = bersih === '/auth/aktivasi' || bersih.startsWith('/auth/aktivasi/');
  if (jalurWali) {
    return {
      pesan: PESAN_SUKSES_APLIKASI,
      tampilkanTombolWeb: false,
    };
  }
  return {
    pesan: PESAN_SUKSES_WEB,
    tampilkanTombolWeb: true,
  };
};

export const tentukanTampilanAktivasi = ({
  isSuccess = false,
  tokenValid = true,
  isActivated = false,
  isLoading = false,
  isError = false,
  adaData = false,
} = {}) => {
  // Cabang sukses mutasi harus menang paling dulu, bahkan jika kueri lama
  // memuat ulang atau mengembalikan 404 sesudah token dikosongkan backend.
  if (isSuccess) return 'sukses';
  if (!tokenValid) return 'galat_tautan';
  if (isActivated) return 'sukses';
  if (isLoading && !adaData) return 'memuat';
  // Pengambilan ulang yang gagal tidak boleh menimpa formulir yang sudah memuat data.
  if (isError && !adaData) return 'galat';
  return 'form';
};

/**
 * Keputusan kirim form aktivasi (M9): sandi diperiksa dengan aturan backend dan konfirmasi harus sama
 * sebelum `onKirim` dipanggil. Mengembalikan `{ terkirim, alasan? }`.
 */
export const prosesKirimAktivasi = ({
  password,
  confPassword,
  userId,
  token,
  isPending = false,
  onGalat,
  onKirim,
} = {}) => {
  if (isPending) return { terkirim: false, alasan: 'terkunci' };
  const galatSandi = periksaSandiBaru(password);
  if (galatSandi) {
    onGalat?.(galatSandi);
    return { terkirim: false, alasan: 'sandi_tidak_valid' };
  }
  if (password !== confPassword) {
    onGalat?.('Konfirmasi password tidak sama.');
    return { terkirim: false, alasan: 'konfirmasi_berbeda' };
  }
  onKirim?.({ userId, password, token });
  return { terkirim: true };
};
