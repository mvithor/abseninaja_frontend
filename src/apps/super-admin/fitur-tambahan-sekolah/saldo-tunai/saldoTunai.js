// Aturan layar pengembalian saldo tunai murid aktif saat kantin sekolah mati (Super Admin). Menyangkut uang: jawaban server
// yang tidak terbaca tidak pernah dianggap kosong, berhasil, atau gagal.

import { formatRupiah, formatWaktu } from '../../../admin-kantin/kantin.js';

export const URL_SALDO_TUNAI = '/api/v1/super-admin/kantin/pengembalian-saldo/tunai-kecil';
export const URL_PENGEMBALIAN = '/api/v1/super-admin/kantin/pengembalian-saldo';
export const KUNCI_SALDO_TUNAI = 'saldo-tunai-aktif';
export const KUNCI_RIWAYAT_TUNAI = 'riwayat-pengembalian-tunai';
export const BATAS_TUNAI = Object.freeze({ BUKTI_MIN: 3, BUKTI_MAX: 100, CATATAN_MAX: 500, PER_HALAMAN: 20, PERIKSA_MAX: 100 });

/** Jam perangkat dapat meleset dari jam server: catatan baru dianggap lebih lama daripada kiriman bila selisihnya melebihi ini. */
const TOLERANSI_JAM_MS = 5 * 60 * 1000;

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
export const pesanGalatDaftar = (galat, cadangan = 'Daftar saldo murid gagal dimuat. Periksa koneksi, lalu coba lagi.') => (
  galat?.pesanLayar || teksServer(galat) || cadangan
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
  if (panjang === 0) galat.bukti = 'Nomor kwitansi wajib diisi.';
  else if (panjang < BATAS_TUNAI.BUKTI_MIN || panjang > BATAS_TUNAI.BUKTI_MAX) {
    galat.bukti = `Nomor kwitansi harus ${BATAS_TUNAI.BUKTI_MIN} sampai ${BATAS_TUNAI.BUKTI_MAX} karakter.`;
  }
  if (catatan.trim().length > BATAS_TUNAI.CATATAN_MAX) galat.catatan = `Catatan paling banyak ${BATAS_TUNAI.CATATAN_MAX} karakter.`;
  return galat;
}

/**
 * Badan POST. Server selalu mengembalikan seluruh saldo, dan menolak bila saldonya bukan lagi `saldo_dikonfirmasi` atau murid
 * sudah berpindah dari `sekolah_id`.
 */
export function susunBadan({ siswaId, sekolahId, nominal, bukti, catatan }) {
  const catatanBersih = catatan.trim();
  return {
    siswa_id: siswaId,
    sekolah_id: sekolahId,
    saldo_dikonfirmasi: nominal,
    bukti_penyerahan: bukti.trim(),
    ...(catatanBersih && { catatan: catatanBersih }),
  };
}

/** Catatan yang membawa `kiriman` mendapat tombol "Periksa pencatatan". `keterangan`: hasil pemeriksaan yang tidak memastikan. */
const belumPasti = (kiriman, keterangan = '') => ({
  nomor: kiriman.nomor,
  siswaId: kiriman.siswaId,
  kiriman,
  jenis: 'belum_pasti',
  menetap: true,
  tutup: true,
  warna: 'warning',
  judul: 'Hasil belum pasti. Jangan serahkan uang dulu.',
  teks: `${keterangan && `${keterangan} `}Pengembalian tunai ${formatRupiah(kiriman.nominal)} untuk ${kiriman.nama} (nomor kwitansi ${kiriman.kwitansi}) `
    + 'mungkin sudah tercatat. Tekan "Periksa pencatatan" untuk memastikannya.',
});

const adalahTunai = (baris) => baris?.tahap_pg === 'TUNAI_SEKOLAH';
const waktuCatat = (baris) => baris.diputuskan_pada ?? baris.dibuat_pada;
const waktuWib = (waktu) => `${formatWaktu(waktu)} WIB`;

/** Baris pengembalian yang berisi pencatatan untuk murid, sekolah, dan nomor kwitansi kiriman ini. */
const cocokKiriman = (baris, { siswaId, sekolahId, kwitansi }) => adalahTunai(baris)
  && baris.status === 'SELESAI'
  && baris.siswa_id === siswaId
  && Number(baris.sekolah_id) === sekolahId
  && baris.referensi_eksternal === kwitansi;

/**
 * Catatan hasil untuk jawaban 2xx. Hanya catatan 'tercatat' yang menyuruh menyerahkan uang, dan nominalnya selalu dari jawaban
 * server; bila isinya bukan pencatatan kiriman ini, hasilnya belum pasti. `menetap`: bertahan sampai ditutup.
 */
export function hasilTercatat(badan, kiriman) {
  const { nomor, siswaId, nama, nisn, nominal, kwitansi } = kiriman;
  const baris = badan?.data?.pengembalian;
  if (!cocokKiriman(baris, kiriman) || !nominalSah(baris.nominal)) return belumPasti(kiriman);
  const beda = baris.nominal !== nominal;
  return {
    nomor,
    siswaId,
    kwitansi,
    jenis: 'tercatat',
    menetap: true,
    warna: beda ? 'warning' : 'success',
    judul: `Tercatat. Serahkan ${formatRupiah(baris.nominal)} tunai kepada ${nama}.`,
    teks: `NISN: ${nisn || '-'}. Nomor kwitansi: ${kwitansi}.`
      + (beda ? ` Nominal ini berbeda dari ${formatRupiah(nominal)} yang dikonfirmasi. Sesuaikan kwitansinya.` : ''),
  };
}

/** Parameter GET pengembalian satu murid. Satu halaman saja: pemeriksaan tidak pernah menjadi rangkaian permintaan. */
export const parameterPeriksa = ({ siswaId, sekolahId }) => ({
  siswa_id: siswaId, sekolah_id: sekolahId, page: 1, limit: BATAS_TUNAI.PERIKSA_MAX,
});

/**
 * "Tidak ketemu" hanya berarti bila SEMUA baris ada di jawaban: server yang belum menyaring `siswa_id` mengirim pengembalian
 * seluruh sekolah, dan baris yang dicari dapat berada di halaman lain.
 */
const semuaTermuat = ({ items, pagination }) => Number.isSafeInteger(pagination?.total) && pagination.total <= items.length;

const belumDikirim = (alasan) => Object.assign(new Error(alasan), { belumDikirim: alasan });

export const galatPeriksaKwitansi = () => belumDikirim('Nomor kwitansi gagal diperiksa. Coba lagi.');

/**
 * Pemeriksaan sebelum POST: melempar kecuali jawaban server membuktikan nomor kwitansi ini belum pernah tercatat untuk murid
 * itu. Kedua kolom dan kode bank mengikuti pemeriksaan server saat mencatat.
 */
export function pastikanKwitansiBaru(badan, { siswaId, nama, kwitansi }) {
  const data = badan?.data;
  if (!Array.isArray(data?.items)) throw galatPeriksaKwitansi();
  const lama = data.items.find((baris) => baris?.siswa_id === siswaId
    && (adalahTunai(baris) || baris.kode_bank === 'TUNAI_SEKOLAH')
    && (baris.referensi_eksternal === kwitansi || baris.bukti_manual === kwitansi));
  if (lama) {
    throw belumDikirim(`Nomor kwitansi ${kwitansi} sudah tercatat untuk ${nama} pada ${waktuWib(waktuCatat(lama))}. Pakai nomor kwitansi lain.`);
  }
  if (!semuaTermuat(data)) throw galatPeriksaKwitansi();
}

export const hasilPeriksaGagal = (kiriman) => belumPasti(kiriman, 'Pemeriksaan gagal.');

/**
 * Catatan hasil pemeriksaan pencatatan. Baris yang cocok membuktikan kiriman ini hanya bila tidak lebih lama daripada kirimannya.
 * Tidak ketemu bukan bukti gagal: transaksi di server dapat masih berjalan, jadi kirimannya tetap dapat diperiksa lagi.
 */
export function hasilPeriksa(badan, kiriman) {
  const data = badan?.data;
  if (!Array.isArray(data?.items)) return hasilPeriksaGagal(kiriman);
  const { nomor, siswaId, nama, nisn, kwitansi, dikirimPada } = kiriman;
  const cocok = data.items.filter((item) => cocokKiriman(item, kiriman));
  const umur = (item) => Date.parse(waktuCatat(item)) - dikirimPada;
  const baris = cocok.find((item) => umur(item) >= -TOLERANSI_JAM_MS);
  if (baris) {
    if (!nominalSah(baris.nominal)) return hasilPeriksaGagal(kiriman);
    return {
      nomor,
      siswaId,
      kwitansi,
      jenis: 'tercatat',
      menetap: true,
      warna: baris.nominal === kiriman.nominal ? 'success' : 'warning',
      judul: `Sudah tercatat. Serahkan ${formatRupiah(baris.nominal)} tunai kepada ${nama} bila belum diserahkan.`,
      teks: `NISN: ${nisn || '-'}. Nomor kwitansi: ${kwitansi}. Tercatat ${waktuWib(waktuCatat(baris))}. Jangan serahkan dua kali.`,
    };
  }
  if (cocok.length > 0) {
    if (cocok.some((item) => Number.isNaN(umur(item)))) return belumPasti(kiriman, 'Waktu pencatatannya tidak terbaca.');
    return belumPasti(kiriman, `Nomor kwitansi ini tercatat pada ${waktuWib(waktuCatat(cocok[0]))}, lebih lama daripada kiriman ini `
      + `(${waktuWib(dikirimPada)} menurut jam perangkat), jadi catatan itu bukan bukti kiriman ini.`);
  }
  if (!semuaTermuat(data)) return belumPasti(kiriman, 'Catatannya tidak ditemukan, tetapi server belum mengirim semua catatan.');
  return {
    nomor,
    siswaId,
    kiriman,
    jenis: 'belum_terlihat',
    menetap: true,
    warna: 'warning',
    judul: `Belum terlihat tercatat. Jangan serahkan uang kepada ${nama}.`,
    teks: `Catatan dengan nomor kwitansi ${kwitansi} belum ada, tetapi pencatatannya mungkin masih berjalan. Periksa lagi sebelum mengulang.`,
  };
}

/**
 * Satu halaman GET pengembalian menjadi catatan tunai sekolah ini. Server tidak punya saringan jenis, jadi pengembalian lewat
 * transfer ikut terkirim dan dibuang di sini; `dibaca`, `total`, dan `adaLagi` dihitung dari semua jenis supaya layar tahu
 * apakah catatan tunai yang lebih lama masih mungkin ada.
 */
export function bacaHalamanRiwayat(badan, sekolahId, halaman) {
  const { items, pagination } = badan?.data ?? {};
  const total = pagination?.total;
  if (!Array.isArray(items) || !Number.isSafeInteger(total)) throw galatDaftar('Riwayat pengembalian tunai tidak terbaca.');
  const tunai = items.filter((item) => adalahTunai(item) && Number(item.sekolah_id) === sekolahId);
  if (tunai.some((item) => !item.id || !nominalSah(item.nominal))) throw galatDaftar('Riwayat pengembalian tunai tidak terbaca.');
  return { tunai, dibaca: items.length, total, adaLagi: halaman * BATAS_TUNAI.PERIKSA_MAX < total };
}

const STATUS_RIWAYAT = Object.freeze({
  SELESAI: 'Dicatat', DIPROSES: 'Diproses', MENUNGGU_SUPER_ADMIN: 'Menunggu keputusan', DITOLAK: 'Ditolak', GAGAL: 'Gagal',
});

/** Menggabungkan halaman. Catatan baru menggeser halaman berikutnya, jadi baris yang sama dapat terkirim dua kali. */
export function susunRiwayat(halaman) {
  const perId = new Map(halaman.flatMap(({ tunai }) => tunai).map((item) => [item.id, item]));
  return {
    baris: [...perId.values()].map((item) => ({
      id: item.id,
      waktu: formatWaktu(waktuCatat(item)),
      nama: item.siswa?.nama || '-',
      nisn: item.siswa?.nis || '-',
      nominal: formatRupiah(item.nominal),
      kwitansi: item.referensi_eksternal || item.bukti_manual || '-',
      status: STATUS_RIWAYAT[item.status] ?? item.status ?? '-',
    })),
    dibaca: halaman.reduce((jumlah, { dibaca }) => jumlah + dibaca, 0),
    total: halaman.at(-1).total,
    adaLagi: halaman.at(-1).adaLagi,
  };
}

const BELUM_TERCATAT = 'Pengembalian ini belum tercatat. Jangan serahkan uang.';

// `tutup`: murid tidak dapat dilanjutkan dari dialog. Kode lain membiarkan dialog terbuka supaya isian dapat diperbaiki.
// `periksaUlang`: saldo dimuat ulang dan nominalnya harus dikonfirmasi lagi. `tanpaMsg`: kalimat server menyebut "siswa".
const PENOLAKAN = Object.freeze({
  SALDO_KOSONG: {
    tutup: true,
    cadangan: 'Saldo murid sudah Rp 0.',
    lanjutan: 'Jangan serahkan uang. Kemungkinan pengembaliannya sudah dicatat petugas lain atau oleh kiriman sebelumnya. Lihat "Riwayat pengembalian tunai".',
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
    lanjutan: `${BELUM_TERCATAT} Nomor kwitansi ini mungkin sudah pernah dipakai untuk murid ini. Periksa nomornya.`,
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

/** Catatan hasil untuk galat POST, atau galat pemeriksaan nomor kwitansi sebelum POST. */
export function hasilGalat(galat, kiriman) {
  const { nomor, siswaId, nama } = kiriman;
  if (galat?.belumDikirim) {
    return {
      nomor, siswaId, jenis: 'ditolak', warna: 'error', teks: `${nama}: ${galat.belumDikirim} Pengembalian ini belum dikirim. Jangan serahkan uang.`,
    };
  }
  if (!ditolakServer(galat)) return belumPasti(kiriman);
  const { cadangan = 'Pengembalian tunai ditolak server.', lanjutan = BELUM_TERCATAT, tanpaMsg = false, ...sifat } = PENOLAKAN[galat.response.data?.kode] ?? {};
  return { nomor, siswaId, jenis: 'ditolak', warna: 'error', ...sifat, teks: `${nama}: ${(!tanpaMsg && teksServer(galat)) || cadangan} ${lanjutan}` };
}

/**
 * Hasil terbaru di depan. Yang menetap bertahan per kiriman (`nomor`) sampai ditutup, dan hanya diganti oleh hasil baru dari
 * kiriman yang sama. Satu pengecualian: perintah menyerahkan uang untuk murid dan nomor kwitansi yang sama merujuk catatan
 * server yang sama, jadi tidak pernah tampil dua kali.
 */
export const tambahHasil = (daftar, baru) => [
  baru,
  ...daftar.filter((lama) => lama.menetap
    && lama.nomor !== baru.nomor
    && !(baru.jenis === 'tercatat' && lama.jenis === 'tercatat' && lama.siswaId === baru.siswaId && lama.kwitansi === baru.kwitansi)),
];
