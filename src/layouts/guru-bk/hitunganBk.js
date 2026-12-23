// Angka pada menu BK, sesuai rancangan: pengaduan yang belum ditangani, sesi konseling saya hari ini yang masih terjadwal,
// dan catatan jurnal saya yang perlu tindak lanjut. Tiga permintaan tetap (jumlahnya tidak naik mengikuti baris), masing-masing
// hanya meminta jumlah. Kunci berawalan sama dengan layar daftarnya supaya invalidasi mutasi ikut menyegarkan angkanya.
// Murni (tanpa React), diuji lewat hitunganBk.test.js.
import { AKAR_BK } from '../../theme/admin/rute.js';

const BK_API = '/api/v1/guru-bk';
const SEGAR_MS = 60 * 1000;

const ambil = (klien, jalur, params, baca) => async () => baca((await klien.get(jalur, { params })).data);

export function opsiHitunganBk(klien, { aktif, hariIni }) {
  const bersama = { enabled: aktif, retry: false, refetchOnWindowFocus: false, staleTime: SEGAR_MS };
  return {
    pengaduan: {
      ...bersama,
      queryKey: ['bk-pengaduan', 'jumlah-menu'],
      queryFn: ambil(klien, `${BK_API}/pengaduan`, { kelompok: 'aktif', limit: 1 }, (isi) => isi?.meta?.ringkasan?.baru ?? 0),
    },
    jadwal: {
      ...bersama,
      queryKey: ['bk-jadwal', 'jumlah-menu', hariIni],
      queryFn: ambil(
        klien,
        `${BK_API}/jadwal`,
        { lingkup: 'saya', tanggal_mulai: hariIni, tanggal_selesai: hariIni, status: 'terjadwal' },
        (isi) => isi?.meta?.total ?? 0,
      ),
    },
    jurnal: {
      ...bersama,
      queryKey: ['bk-jurnal', 'jumlah-menu'],
      queryFn: ambil(
        klien,
        `${BK_API}/jurnal`,
        { penulis: 'saya', status: 'tindak_lanjut', limit: 1 },
        (isi) => isi?.meta?.total ?? 0,
      ),
    },
  };
}

/** Peta { href menu: angka }. Angka nol atau belum diketahui tidak ditampilkan. */
export function susunHitunganBk({ pengaduan, jadwal, jurnal }) {
  const peta = {};
  if (pengaduan > 0) peta[`${AKAR_BK}/pengaduan`] = pengaduan;
  if (jadwal > 0) peta[`${AKAR_BK}/jadwal`] = jadwal;
  if (jurnal > 0) peta[`${AKAR_BK}/jurnal`] = jurnal;
  return peta;
}
