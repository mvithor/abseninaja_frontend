// Alur Masuk dan Pulang tanpa React: penjaga klik ganda, pembacaan lokasi lalu pengiriman, dan pembaruan cache sesudah
// berhasil. Koordinat hanya hidup di dalam satu pemanggilan fungsi (variabel lokal): tidak masuk state, cache kueri,
// penyimpanan peramban, atau log.
import { ALASAN_LOKASI, bacaLokasiSekali } from './geolokasi.js';
import { adalahBadanBerlokasi, adalahBulan, badanMasuk } from './aturanPresensi.js';
import { kirimMasuk, kirimPulang, kunciHariIni, kunciRiwayatSaya } from './apiPresensiPegawai.js';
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
 * Tombol Masuk: satu pembacaan lokasi, lalu POST /masuk. Lokasi ditolak, tidak tersedia, habis waktu, atau tidak sah
 * mengirim BADAN KOSONG (presensi tidak pernah terhalang); alasannya dikembalikan untuk keterangan di layar.
 * `masihSah` (dari `rekamSesi`, dicatat saat tombol ditekan) diperiksa SESUDAH lokasi kembali dan SEBELUM POST: sesi yang berganti
 * selama menunggu izin lokasi tidak mengirim presensi atas nama sesi baru.
 * @returns {Promise<{ data: object, alasanTanpaLokasi: string|null }>}
 */
export async function presensiMasuk({ klien, geo, masihSah }) {
  const lokasi = await bacaLokasiSekali(geo);
  if (masihSah && !masihSah()) throw galatSesiBerganti();
  const badan = lokasi.ada ? badanMasuk(lokasi.koordinat) : {};
  const data = await kirimMasuk(klienTerikatSesi(klien, masihSah), badan);
  if (adalahBadanBerlokasi(badan)) return { data, alasanTanpaLokasi: null };
  return { data, alasanTanpaLokasi: lokasi.ada ? ALASAN_LOKASI.TIDAK_TERSEDIA : lokasi.alasan };
}

export async function presensiPulang({ klien, masihSah }) {
  if (masihSah && !masihSah()) throw galatSesiBerganti();
  return { data: await kirimPulang(klienTerikatSesi(klien, masihSah)), alasanTanpaLokasi: null };
}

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
