// Alur Masuk dan Pulang tanpa React: penjaga klik ganda, pembacaan lokasi lalu pengiriman, dan pembaruan cache sesudah
// berhasil. Koordinat hanya hidup di dalam satu pemanggilan fungsi (variabel lokal): tidak masuk state, cache kueri,
// penyimpanan peramban, atau log.
import { ALASAN_LOKASI, bacaLokasiSekali, komputerMeja, petunjukLokasi } from './geolokasi.js';
import { adalahBadanBerlokasi, adalahBulan, badanMasuk, tanpaLokasiSekolah } from './aturanPresensi.js';
import { kirimMasuk, kirimPulang, kunciHariIni, kunciRiwayatSaya, pesanGalatTulis } from './apiPresensiPegawai.js';
import { galatSesiBerganti } from '../../utils/cacheSesi.js';

/** Satu pekerjaan dalam satu waktu: klik kedua selama yang pertama berjalan dilewati (tidak terkirim dua kali). */
export function buatPenjagaKirim() {
  let sibuk = false;
  return {
    get sibuk() { return sibuk; },
    async jalankan(pekerjaan) {
      if (sibuk) return { dilewati: true, hasil: null };
      sibuk = true;
      try {
        return { dilewati: false, hasil: await pekerjaan() };
      } finally {
        sibuk = false;
      }
    },
  };
}

/**
 * Klien yang menandai tiap permintaan dengan `sesiMasihSama`: interceptor klien HTTP menolak permintaan SEBELUM token ditempel
 * bila sesi sudah berganti. Tanpa `masihSah` klien dipakai apa adanya.
 */
const klienTerikatSesi = (klien, masihSah) => (masihSah ? {
  post: (url, badan, config) => klien.post(url, badan, { ...config, sesiMasihSama: masihSah }),
  get: (url, config) => klien.get(url, { ...config, sesiMasihSama: masihSah }),
} : klien);

/**
 * Satu pembacaan lokasi, lalu satu POST. Lokasi ditolak, tidak tersedia, habis waktu, atau tidak sah mengirim BADAN
 * KOSONG (tanpa koordinat karangan); server yang memutuskan menerima atau menolak, dan penolakan tidak diulang.
 * `masihSah` (dari `rekamSesi`, dicatat saat tombol ditekan) diperiksa SESUDAH lokasi kembali dan SEBELUM POST: sesi yang berganti
 * selama menunggu izin lokasi tidak mengirim presensi atas nama sesi baru.
 * `tanpaLokasi` (titik sekolah belum diatur): geolokasi tidak dibaca, badan kosong, tanpa keterangan.
 * `ulangTanpaLokasi` (hanya /pulang ke server lama): badan yang ditolak 400 MASUKAN_TIDAK_SAH dikirim sekali lagi kosong.
 * @returns {Promise<{ data: object, alasanTanpaLokasi: string|null }>} galat membawa `lokasi: { alasan, akurasi }` milik
 * permintaan yang ditolak
 */
async function kirimBerlokasi(kirim, { geo, masihSah, tanpaLokasi = false, ulangTanpaLokasi = false }) {
  const lokasi = tanpaLokasi ? null : await bacaLokasiSekali(geo);
  if (masihSah && !masihSah()) throw galatSesiBerganti();
  const badan = lokasi?.ada ? badanMasuk(lokasi.koordinat) : {};
  const alasanTanpaLokasi = !lokasi || adalahBadanBerlokasi(badan) ? null : (lokasi.ada ? ALASAN_LOKASI.TIDAK_TERSEDIA : lokasi.alasan);
  try {
    return { data: await kirim(badan), alasanTanpaLokasi };
  } catch (galat) {
    const badanDitolak = galat?.response?.status === 400 && galat.response.data?.kode === 'MASUKAN_TIDAK_SAH';
    if (!ulangTanpaLokasi || !badanDitolak || !adalahBadanBerlokasi(badan)) {
      galat.lokasi = { alasan: alasanTanpaLokasi, akurasi: badan.akurasi ?? null };
      throw galat;
    }
  }
  if (masihSah && !masihSah()) throw galatSesiBerganti();
  try {
    return { data: await kirim({}), alasanTanpaLokasi: null };
  } catch (galat) {
    galat.lokasi = { alasan: null, akurasi: null };
    throw galat;
  }
}

// Server lama: jawaban hari-ini tidak mengenal boleh_pulang maupun waktu_server. Hari-ini yang tidak diketahui tidak dianggap lama.
const serverLama = (hariIni) => Boolean(hariIni) && hariIni.boleh_pulang === undefined && hariIni.waktu_server === undefined;

/** `hariIni`: jawaban hari-ini di layar, penentu perlu tidaknya lokasi dibaca. */
export async function presensiMasuk({ klien, geo, masihSah, hariIni }) {
  const terikat = klienTerikatSesi(klien, masihSah);
  return kirimBerlokasi((badan) => kirimMasuk(terikat, badan), { geo, masihSah, tanpaLokasi: tanpaLokasiSekolah(hariIni) });
}

/** `hariIni` juga penentu server lama (menolak badan apa pun di /pulang). */
export async function presensiPulang({ klien, geo, masihSah, hariIni }) {
  const terikat = klienTerikatSesi(klien, masihSah);
  return kirimBerlokasi((badan) => kirimPulang(terikat, badan), {
    geo, masihSah, tanpaLokasi: tanpaLokasiSekolah(hariIni), ulangTanpaLokasi: serverLama(hariIni),
  });
}

/** Teks galat Masuk atau Pulang: pesan server, lalu arahan bila penolakannya soal lokasi. */
export const teksGalatPresensi = (galat, info, meja = komputerMeja()) => (
  [pesanGalatTulis(info), petunjukLokasi(info.kode, { ...galat?.lokasi, meja })].filter(Boolean).join(' ')
);

/**
 * Sesudah Masuk atau Pulang: hasil hari ini dipasang dari jawaban (tanpa memanggil ulang) dan HANYA riwayat bulan
 * tanggal itu ditandai usang. `masihSah` (dari `rekamSesi`, dicatat saat tombol ditekan) false berarti sesi sudah berakhir atau
 * berganti selama menunggu jawaban: tidak ada yang ditulis.
 * @returns {boolean} true bila hasil diterapkan
 */
export function terapkanHasilPresensi(queryClient, userId, data, masihSah = () => true) {
  if (!masihSah()) return false;
  queryClient.setQueryData(kunciHariIni(userId), data);
  const bulan = typeof data?.tanggal === 'string' ? data.tanggal.slice(0, 7) : null;
  if (adalahBulan(bulan)) {
    queryClient.invalidateQueries({ queryKey: kunciRiwayatSaya(userId, bulan), exact: true });
  }
  return true;
}
