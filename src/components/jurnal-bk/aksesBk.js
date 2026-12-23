// Aturan akses data murid dan isi catatan rahasia portal Guru BK.
import { ulangKueri } from '../../utils/semesterKosong.js';

/** Server menolak objeknya (bukan gangguan jaringan): isi, aksi, dan cache rinciannya harus dibuang. */
export const aksesDitolak = (galat) => [403, 404].includes(galat?.response?.status);

/** `retry` kueri rincian: penolakan akses berlaku saat itu juga, gangguan lain mengikuti aturan aplikasi. */
export const cobaUlangBk = (jumlahGagal, galat) => !aksesDitolak(galat) && ulangKueri(jumlahGagal, galat);

/**
 * Data yang sudah dijawab server sejak layar ini memintanya; salinan cache lama belum boleh tampil.
 * Saat luring tidak ada jawaban yang bisa ditunggu, jadi yang tersimpan tetap dipakai.
 */
export const dataSegar = (kueri) =>
  kueri.isFetchedAfterMount || kueri.fetchStatus === 'paused' ? kueri.data : undefined;

/** Catatan yang isinya hanya boleh diambil lewat GET /jurnal/:id saat dibuka. */
export const isiLewatDetail = (entri) =>
  Boolean(entri) && (Boolean(entri.isi_di_detail) || (Boolean(entri.rahasia) && !entri.terbatas));

/** Baris daftar atau riwayat tanpa isi rahasia, supaya cache daftar hanya memegang metadata. */
export const tanpaIsiRahasia = (entri) =>
  isiLewatDetail(entri)
    ? {
        ...entri,
        uraian: null,
        tindakan: null,
        hasil: null,
        tindak_lanjut: entri.tindak_lanjut ? { ...entri.tindak_lanjut, rencana: null } : entri.tindak_lanjut,
        isi_di_detail: true,
      }
    : entri;

const DAFTAR_LINGKUP = ['bk-jurnal', 'bk-riwayat', 'bk-pemetaan-siswa', 'bk-pemetaan-ringkasan'];

/** Sesudah sebuah catatan ditolak: daftar yang memuatnya diambil ulang. */
export const muatUlangDaftarCatatan = (queryClient) =>
  ['bk-jurnal', 'bk-riwayat', 'bk-riwayat-detail', 'bk-akses-rahasia'].forEach((kunci) =>
    queryClient.invalidateQueries({ queryKey: [kunci] }),
  );

/** Sesudah akses ke seorang murid ditolak: buang rinciannya dan muat ulang daftar lingkup. */
export const buangCacheMurid = (queryClient, siswaId) => {
  queryClient.removeQueries({ queryKey: ['bk-pemetaan-siswa-detail', siswaId] });
  queryClient.removeQueries({ queryKey: ['bk-riwayat-detail', siswaId] });
  queryClient.removeQueries({ queryKey: ['bk-jurnal-detail'] });
  DAFTAR_LINGKUP.forEach((kunci) => {
    queryClient.removeQueries({ queryKey: [kunci], type: 'inactive' });
    queryClient.invalidateQueries({ queryKey: [kunci] });
  });
};
