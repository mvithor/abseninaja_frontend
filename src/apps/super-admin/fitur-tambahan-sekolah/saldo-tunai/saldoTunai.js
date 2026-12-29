// Aturan layar pengembalian saldo tunai murid aktif saat kantin sekolah mati (Super Admin). Menyangkut uang: jawaban server
// yang tidak terbaca tidak pernah dianggap kosong, berhasil, atau gagal.

import { formatRupiah } from '../../../admin-kantin/kantin.js';

export const URL_SALDO_TUNAI = '/api/v1/super-admin/kantin/pengembalian-saldo/tunai-kecil';
export const KUNCI_SALDO_TUNAI = 'saldo-tunai-aktif';
export const BATAS_TUNAI = Object.freeze({ BUKTI_MIN: 3, BUKTI_MAX: 100, CATATAN_MAX: 500, PER_HALAMAN: 20 });

/**
 * Keadaan kantin menurut server. 'tanpa_baris': server tidak mengirim baris kantin (sekolah lama tanpa bentuk pendidikan), yang
 * berarti kantin mati tetapi saldo murid dapat masih ada. null: belum diketahui, atau sekolah mandiri.
 */
export function bacaSaklarKantin(fiturList, mandiri) {
  if (mandiri || !Array.isArray(fiturList)) return null;
  const kantin = fiturList.find((fitur) => fitur.fitur_key === 'kantin');
  if (!kantin) return 'tanpa_baris';
  return kantin.enabled === false ? 'mati' : 'menyala';
}

const nominalSah = (nilai) => Number.isSafeInteger(nilai) && nilai > 0;

const galatDaftar = (pesan) => Object.assign(new Error(pesan), { pesanLayar: pesan });

/**
 * Isi `data` jawaban GET menjadi daftar murid aktif milik sekolah yang dibuka.
 * Server lama mengabaikan `jenis` dan mengirim murid lulus atau pindah: baris itu dibuang, dan bila tidak ada yang tersisa
 * hasilnya galat, bukan daftar kosong, karena server belum menjawab pertanyaan layar ini.
 */
export function bacaDaftarTunai(data, sekolahId) {
  if (!Array.isArray(data?.items)) throw galatDaftar('Daftar saldo murid tidak terbaca.');
  const murid = data.items.filter((item) => item?.status === 'aktif' && Number(item.sekolah_id) === sekolahId);
  if (murid.length === 0 && data.items.length > 0) {
    throw galatDaftar('Server belum mendukung daftar saldo murid aktif, jadi daftarnya belum dapat ditampilkan.');
  }
  if (murid.some((item) => !item.siswa_id || !nominalSah(item.saldo))) throw galatDaftar('Daftar saldo murid tidak terbaca.');
  return murid;
}

/** Teks galat pemuatan daftar: kalimat layar, lalu `msg` server, lalu cadangan. */
export const pesanGalatDaftar = (galat) => (
  galat?.pesanLayar || teksServer(galat) || 'Daftar saldo murid gagal dimuat. Periksa koneksi, lalu coba lagi.'
);

export const totalSaldo = (murid) => murid.reduce((jumlah, { saldo }) => jumlah + saldo, 0);

/** Semua yang dibaca dan disetujui petugas di dialog. Persetujuan hanya berlaku selama nilainya sama persis; null bila murid tidak ada. */
export const tandaPersetujuan = (murid) => (murid
  ? JSON.stringify([murid.siswa_id, murid.sekolah_id, murid.dompet_id, murid.saldo, murid.nama_siswa, murid.nis, murid.nama_sekolah])
  : null);

export function cariMurid(murid, kata) {
  const dicari = kata.trim().toLowerCase();
  if (!dicari) return murid;
  return murid.filter(({ nama_siswa: nama, nis }) => [nama, nis].some((teks) => String(teks ?? '').toLowerCase().includes(dicari)));
}

/** @returns {{ bukti?: string, catatan?: string }} kosong bila isian sah. Panjang dihitung sesudah dipangkas, seperti server. */
export function periksaIsian({ bukti, catatan }) {
  const galat = {};
  const panjang = bukti.trim().length;
  if (panjang === 0) galat.bukti = 'Bukti penyerahan wajib diisi.';
  else if (panjang < BATAS_TUNAI.BUKTI_MIN || panjang > BATAS_TUNAI.BUKTI_MAX) {
    galat.bukti = `Bukti penyerahan harus ${BATAS_TUNAI.BUKTI_MIN} sampai ${BATAS_TUNAI.BUKTI_MAX} karakter.`;
  }
  if (catatan.trim().length > BATAS_TUNAI.CATATAN_MAX) galat.catatan = `Catatan paling banyak ${BATAS_TUNAI.CATATAN_MAX} karakter.`;
  return galat;
}

/** Badan POST. Server selalu mengembalikan seluruh saldo, dan menolak bila saldonya bukan lagi `saldo_dikonfirmasi`. */
export function susunBadan({ siswaId, nominal, bukti, catatan }) {
  const catatanBersih = catatan.trim();
  return {
    siswa_id: siswaId,
    saldo_dikonfirmasi: nominal,
    bukti_penyerahan: bukti.trim(),
    ...(catatanBersih && { catatan: catatanBersih }),
  };
}

const pesanBelumPasti = ({ nama, nominal }) => (
  `Hasil belum pasti: pengembalian tunai ${formatRupiah(nominal)} untuk ${nama} mungkin sudah tercatat. Jangan serahkan uang lagi. `
  + 'Tunggu sebentar, muat ulang daftar, dan catat lagi hanya bila murid ini masih ada di daftar.'
);

/**
 * Catatan hasil untuk jawaban 2xx. Nominal selalu dari jawaban server; tanpa nominal yang terbaca, hasilnya belum pasti.
 * `menetap`: peringatan yang tidak boleh tergusur hasil murid lain.
 */
export function hasilTercatat(badan, { siswaId, nama, nominal }) {
  const tercatat = badan?.data?.pengembalian?.nominal;
  if (!nominalSah(tercatat)) return { siswaId, jenis: 'belum_pasti', menetap: true, warna: 'warning', teks: pesanBelumPasti({ nama, nominal }) };
  if (tercatat !== nominal) {
    return {
      siswaId,
      jenis: 'nominal_beda',
      menetap: true,
      warna: 'warning',
      teks: `Nominal berbeda untuk ${nama}: yang tercatat ${formatRupiah(tercatat)}, sedangkan yang dikonfirmasi ${formatRupiah(nominal)}. `
        + `Cocokkan uang yang sudah diserahkan, selisihnya ${formatRupiah(Math.abs(tercatat - nominal))}.`,
    };
  }
  return { siswaId, jenis: 'tercatat', warna: 'success', teks: `Pengembalian tunai ${formatRupiah(tercatat)} untuk ${nama} sudah tercatat.` };
}

const BELUM_TERCATAT = 'Pengembalian ini belum tercatat.';

// `tutup`: murid tidak dapat dilanjutkan dari dialog. Kode lain membiarkan dialog terbuka supaya isian dapat diperbaiki.
// `periksaUlang`: saldo dimuat ulang dan nominalnya harus dikonfirmasi lagi. `tanpaMsg`: kalimat server menyebut "siswa".
const PENOLAKAN = Object.freeze({
  SALDO_KOSONG: {
    tutup: true,
    cadangan: 'Saldo murid sudah Rp 0.',
    lanjutan: 'Murid ini tidak punya saldo lagi, kemungkinan pengembaliannya sudah tercatat. Jangan serahkan uang lagi.',
  },
  MURID_MASIH_AKTIF: { tutup: true, segarkanSaklar: true, cadangan: 'Pengembalian tunai murid aktif hanya dapat dicatat saat kantin sekolah mati.' },
  DOMPET_NONAKTIF: { tutup: true, cadangan: 'Dompet murid sedang dibekukan.' },
  PENGEMBALIAN_SUDAH_DIAJUKAN: { tutup: true, cadangan: 'Murid ini masih punya pengajuan pengembalian saldo.' },
  PENGEMBALIAN_TIDAK_SAH: { tutup: true, cadangan: 'Pengembalian tunai tidak dapat dicatat untuk murid ini.' },
  SALDO_BERUBAH: {
    periksaUlang: true,
    cadangan: 'Saldo murid sudah berubah.',
    lanjutan: `${BELUM_TERCATAT} Periksa nominal terbaru, lalu konfirmasi lagi.`,
  },
  SISWA_TIDAK_DITEMUKAN: { tutup: true, tanpaMsg: true, cadangan: 'Murid tidak ditemukan.' },
  IDEMPOTENCY_KONFLIK: {
    cadangan: 'Data duplikat terdeteksi.',
    lanjutan: `${BELUM_TERCATAT} Nomor bukti ini mungkin sudah pernah dipakai untuk murid ini. Periksa nomor buktinya.`,
  },
});

function teksServer(galat) {
  const msg = galat?.response?.data?.msg;
  return typeof msg === 'string' && msg.trim() ? msg.trim() : null;
}

/** Hanya 4xx (selain 408) yang membuktikan server menolak. Tanpa jawaban, batas waktu, dan 5xx: pencatatan mungkin sudah terjadi. */
const ditolakServer = (galat) => {
  const status = galat?.response?.status;
  return status >= 400 && status < 500 && status !== 408;
};

/** Catatan hasil untuk galat POST. */
export function hasilGalat(galat, { siswaId, nama, nominal }) {
  if (!ditolakServer(galat)) {
    return { siswaId, jenis: 'belum_pasti', menetap: true, tutup: true, warna: 'warning', teks: pesanBelumPasti({ nama, nominal }) };
  }
  const { cadangan = 'Pengembalian tunai ditolak server.', lanjutan = BELUM_TERCATAT, tanpaMsg = false, ...sifat } = PENOLAKAN[galat.response.data?.kode] ?? {};
  return { siswaId, jenis: 'ditolak', warna: 'error', ...sifat, teks: `${nama}: ${(!tanpaMsg && teksServer(galat)) || cadangan} ${lanjutan}` };
}

/** Hasil baru menggantikan yang lama, kecuali peringatan menetap. Hasil belum pasti diganti oleh hasil baru murid yang sama. */
export const tambahHasil = (daftar, baru) => [
  ...daftar.filter((lama) => lama.menetap && !(lama.jenis === 'belum_pasti' && lama.siswaId === baru.siswaId)),
  baru,
];
