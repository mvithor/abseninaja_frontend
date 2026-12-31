// Kunci idempoten mutasi uang kantin sesudah hasil belum pasti (tanpa React, dapat diuji dengan node:test).
// Kunci disimpan per ISI kiriman pada penyimpan hasil belum pasti: isi yang sama memakai kunci yang sama walau dialog
// ditutup atau pindah murid, isi yang berubah mendapat kunci baru. Penyimpan hanya hidup di memori satu sesi.

import {
  klasifikasiHasilTidakPasti,
  penyimpanKunciHasilTidakPasti,
  teksServerAman,
} from '../../utils/hasilTidakPasti.js';
import { metaStatusPencairan, metaStatusPengembalian } from './kantin.js';

export const sasaranBelanja = ({ siswa_id: siswaId, items }) => {
  const barang = (items || [])
    .map((it) => `${Number(it.menu_id)}x${Math.trunc(Number(it.jumlah))}`)
    .sort()
    .join(',');
  return `kantin:belanja:${siswaId}:${barang}`;
};

export const sasaranTopup = ({ siswa_id: siswaId, nominal }) => `kantin:topup:${siswaId}:${Number(nominal)}`;

export const sasaranReversal = (transaksiId) => `kantin:reversal:${transaksiId}`;

/**
 * Isi yang dibandingkan server pada kunci yang sama (`cekReplayPencairan`): unit, nominal, metode, dan status awal. Metode
 * atau status yang berubah adalah pencairan lain, jadi penolakannya tidak boleh menyentuh kunci percobaan semula.
 */
export const lingkupPencairan = (kantinId, { nominal, metode_pencairan: metode, status }) =>
  `kantin:pencairan:${Number(kantinId)}:${Number(nominal)}:${metode || 'MANUAL'}:${status === 'MENUNGGU' ? 'MENUNGGU' : 'SELESAI'}`;

export const sasaranPencairanMandiri = (kantinId, nominal) =>
  `kantin:pencairan-mandiri:${Number(kantinId || 0)}:${Number(nominal)}`;

/** Isi tagihan isi saldo daring: murid, nominal, metode, dan kanal, sama dengan yang dibandingkan server. */
export const sasaranTopupDaring = (siswaId, { nominal, metode, kanal }) =>
  `wali:topup-daring:${siswaId}:${Number(nominal)}:${metode}:${metode === 'QRIS' ? 'QRIS' : kanal}`;

/** Sidik 53 bit (cyrb53) supaya isi yang bersifat pribadi tidak ikut tertulis pada nama sasaran. */
const sidik = (teks) => {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < teks.length; i += 1) {
    const kode = teks.charCodeAt(i);
    a = Math.imul(a ^ kode, 2654435761);
    b = Math.imul(b ^ kode, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
};

const sidikIsian = (daftar) => sidik(JSON.stringify(daftar.map((nilai) => String(nilai ?? '').trim())));

/**
 * Satu percobaan pencairan: lingkupnya beserta nomor bukti dan catatan yang persis. Server menyimpan keduanya tanpa
 * membandingkannya, jadi kunci lama hanya boleh membawa isian yang persis sama dengan percobaannya.
 */
export const sasaranPencairan = (kantinId, isian) =>
  `${lingkupPencairan(kantinId, isian)}:${sidikIsian([isian.referensi_eksternal, isian.catatan])}`;

/**
 * Isi pengajuan pengembalian saldo: murid, bank, nomor rekening, nama pemilik, dan catatan. Server hanya membandingkan
 * bank dan nomor rekening pada kunci yang sama, jadi nama atau catatan yang berubah pun wajib memakai kunci baru.
 */
export const sasaranRefundWali = ({ siswaId, payload = {} }) => {
  const isi = [payload.kode_bank, payload.nomor_rekening, payload.nama_pemilik_rekening, payload.catatan];
  return `wali:refund:${String(siswaId || '')}:${sidikIsian(isi)}`;
};

// Penanda mengumpulkan percobaan yang belum pasti di bawah satu murid atau satu unit, supaya peringatan dan kirim ulang
// tetap ada sesudah dialog ditutup atau halaman ditinggalkan, walau isiannya sudah tidak ada di layar.
export const penandaRefundWali = (siswaId) => `wali:refund-penanda:${String(siswaId || '')}`;

export const penandaPencairan = (kantinId) => `kantin:pencairan-penanda:${Number(kantinId || 0)}`;

export const penandaTopupDaring = (siswaId) => `wali:topup-daring-penanda:${String(siswaId || '')}`;

export const penandaPencairanMandiri = (kantinId) => `kantin:pencairan-mandiri-penanda:${Number(kantinId || 0)}`;

export const PESAN_BELUM_PASTI = Object.freeze({
  belanja:
    'Hasil pembayaran belum pasti karena jawaban server tidak diterima. Periksa Riwayat Transaksi sebelum menyerahkan pesanan. Selama halaman belum dimuat ulang, mengirim ulang pesanan yang sama tidak memotong saldo dua kali.',
  topup:
    'Hasil isi saldo belum pasti karena jawaban server tidak diterima. Periksa riwayat transaksi sebelum menerima uang lagi. Selama halaman belum dimuat ulang, mengirim ulang nominal yang sama tidak menambah saldo dua kali.',
  reversal:
    'Hasil pembatalan belum pasti karena jawaban server tidak diterima. Periksa riwayat transaksi. Selama halaman belum dimuat ulang, mengirim ulang pembatalan ini tidak mengembalikan saldo dua kali.',
  pencairan:
    'Hasil pencairan belum pasti karena jawaban server tidak diterima. Periksa riwayat pencairan sebelum menyerahkan dana. Selama halaman belum dimuat ulang, mengirim ulang isian yang persis sama, termasuk nomor bukti dan catatan, tidak mencatat pencairan dua kali.',
  pencairanMandiri:
    'Hasil penarikan dana belum pasti. Periksa riwayat pencairan sebelum mengajukan lagi. Selama halaman belum dimuat ulang, mengirim ulang nominal yang sama tidak menarik dana dua kali.',
  refundWali:
    'Belum dapat dipastikan apakah pengajuan pengembalian saldo sudah tercatat. Periksa daftar pengembalian sebelum mengirim ulang.',
  topupDaring:
    'Belum dapat dipastikan apakah tagihan sudah terbuat. Periksa daftar tagihan. Selama halaman belum dimuat ulang, mengirim ulang nominal dan metode yang sama tidak membuat tagihan kedua.',
});

/** Isi yang sama masih menunggu jawaban, biasanya dari halaman yang sudah ditinggalkan. */
export const PESAN_MASIH_DIKIRIM =
  'Kiriman dengan isi yang sama masih menunggu jawaban server, jadi kiriman kedua tidak dikirim. Tunggu paling lama satu menit.';

// Berhasil, tetapi jawabannya tiba sesudah halaman ditinggalkan sehingga pengirimnya belum pernah membacanya.
const PESAN_SUDAH_BERHASIL = Object.freeze({
  belanja: 'Pesanan dengan murid dan isi keranjang yang sama sudah berhasil dibayar tadi. Periksa Riwayat Transaksi.',
  topup: 'Isi saldo untuk murid dan nominal yang sama sudah berhasil tadi. Periksa riwayat transaksi.',
  reversal: 'Pembatalan transaksi ini sudah berhasil tadi. Periksa riwayat transaksi.',
  pencairan: 'Pencairan dengan unit, nominal, metode, dan status awal yang sama sudah berhasil dicatat tadi. Periksa riwayat pencairan.',
  pencairanMandiri: 'Penarikan dana dengan nominal yang sama sudah berhasil diajukan tadi. Periksa riwayat pencairan.',
  refundWali: 'Pengajuan pengembalian saldo dengan isi yang sama sudah berhasil dikirim tadi. Periksa daftar pengembalian.',
  topupDaring: 'Tagihan dengan nominal dan metode yang sama sudah berhasil dibuat tadi. Periksa daftar tagihan.',
});

const LABEL_KIRIM_BARU = Object.freeze({
  belanja: 'Bayar sebagai pesanan baru',
  topup: 'Catat sebagai setoran baru',
  reversal: 'Kirim pembatalan lagi',
  pencairan: 'Catat pencairan baru (kunci baru)',
  pencairanMandiri: 'Ajukan sebagai penarikan baru',
  refundWali: 'Kirim sebagai pengajuan baru',
  topupDaring: 'Buat tagihan baru',
});

export const PESAN_SUDAH_TERCATAT = Object.freeze({
  belanja:
    'Saldo murid tidak terpotong lagi: pesanan ini sudah tercatat pada percobaan sebelumnya. Bila ini pesanan baru, bayar sekali lagi.',
  topup:
    'Saldo murid tidak bertambah lagi: isi saldo ini sudah tercatat pada percobaan sebelumnya. Bila uang yang baru diterima adalah setoran lain, kirim sekali lagi.',
  reversal:
    'Saldo murid tidak bertambah lagi: pembatalan ini sudah tercatat pada percobaan sebelumnya.',
  pencairan:
    'Saldo mengendap unit tidak berkurang lagi: pencairan ini sudah tercatat pada percobaan sebelumnya. Bila ada pencairan baru, kirim sekali lagi.',
  pencairanMandiri:
    'Penarikan dana ini sudah tercatat pada percobaan sebelumnya sehingga saldo tidak berkurang dua kali.',
  refundWali:
    'Pengajuan ini sudah tercatat pada percobaan sebelumnya. Saldo murid tidak dipotong dua kali.',
});

/** Kiriman ulang yang barisnya di server sudah batal, ditolak, atau gagal: tidak ada yang berjalan. */
export const PESAN_TIDAK_BERJALAN = Object.freeze({
  pencairan:
    'Pencairan pada percobaan sebelumnya sudah dibatalkan dan nominalnya kembali ke saldo mengendap unit.',
  pencairanMandiri:
    'Penarikan dana pada percobaan sebelumnya dibatalkan dan nominalnya sudah kembali ke saldo kantin.',
  refundWali:
    'Pengajuan pada percobaan sebelumnya tidak berjalan dan tidak ada dana yang ditransfer. Periksa saldo murid terbaru.',
});

const STATUS_TIDAK_BERJALAN = new Set(['DIBATALKAN', 'DITOLAK', 'GAGAL']);

/**
 * Pesan bila baris yang dijawab server tidak berjalan; `''` bila jawabannya memang tercatat. Server menjawab 200 dengan
 * `idempotent_replay` untuk kunci lama apa pun status barisnya, jadi statusnya wajib dibaca sebelum menyebut "sudah tercatat".
 */
export const pesanTidakBerjalan = (res, jenis) => {
  const baris = res?.data?.pencairan ?? res?.data?.pengembalian ?? res?.data?.tagihan;
  if (!STATUS_TIDAK_BERJALAN.has(baris?.status)) return '';
  const alasan = teksServerAman(baris.alasan_tolak);
  // Pembatalan oleh Admin Sekolah menulis keterangannya di `catatan`; pada penarikan mandiri kolom itu milik pedagang.
  const catatan = jenis === 'pencairan' && !alasan ? teksServerAman(baris.catatan) : null;
  const kalimat = (label, teks) => teks && `${label}: ${teks.replace(/[.\s]+$/, '')}.`;
  return [
    PESAN_TIDAK_BERJALAN[jenis],
    kalimat('Alasan', alasan),
    kalimat('Catatan', catatan),
    'Kirim lagi untuk membuat pengajuan baru.',
  ].filter(Boolean).join(' ');
};

// Catatan berhasil yang belum dilihat pengguna, disimpan terpisah dari kunci dan dikumpulkan per lingkup isi. Web tidak
// menyimpulkan sendiri apakah kiriman berikutnya baru atau ganda (nomor bukti dapat berubah sesudah dicatat): semuanya
// ditampilkan dan pengguna yang memilih.
const kunciBerhasil = (lingkup) => `${lingkup}|berhasil`;

export const ambilBerhasil = (lingkup, penyimpan = penyimpanKunciHasilTidakPasti) =>
  penyimpan.ambilCatatan(kunciBerhasil(lingkup))?.daftar ?? [];

/**
 * Menyimpan baris jawaban server yang belum terbaca, atau menghapus catatannya bila `terbaca`. Hanya baris berkode sama yang
 * diganti; catatan baris lain di lingkup itu bertahan.
 */
export const catatBerhasil = (lingkup, res, { terbaca, penyimpan = penyimpanKunciHasilTidakPasti }) => {
  const { transaksi, pencairan, pengembalian, tagihan } = res?.data ?? {};
  const kode = transaksi?.kode_transaksi || pencairan?.kode_pencairan || pengembalian?.kode_pengembalian || tagihan?.kode_tagihan;
  const status = (pencairan && metaStatusPencairan(pencairan.status).label)
    || (pengembalian && metaStatusPengembalian(pengembalian.status).label);
  const baris = { kode, status, bukti: pencairan?.referensi_eksternal };
  const lain = ambilBerhasil(lingkup, penyimpan).filter((b) => !kode || b.kode !== kode);
  penyimpan.pasangCatatan(kunciBerhasil(lingkup), { daftar: terbaca ? lain : [...lain, baris] });
};

export const labelKirimBaru = (jenis) => LABEL_KIRIM_BARU[jenis];

export const labelKirimUlang = (nomor) => `Kirim ulang percobaan ${nomor} (kunci lama)`;

/**
 * Isian yang membedakan pilihan pencairan, untuk ditulis utuh di badan dialog. Nomor percobaannya sama dengan nomor pada
 * `labelKirimUlang`, jadi label tombol tetap pendek walau catatannya panjang.
 */
export const rincianPilihan = (jenis, isiLayar, percobaan) => {
  if (jenis !== 'pencairan') return [];
  const rinci = (judul, { payload: { referensi_eksternal: bukti, catatan } }) => ({ judul, bukti, catatan });
  return [
    rinci('Isian di layar (untuk pencairan baru)', isiLayar),
    ...percobaan.map((p, i) => rinci(`Percobaan ${i + 1} (hasil belum pasti)`, p.nilai.isi)),
  ];
};

/** Pesan pilihan: `daftar` baris yang sudah tercatat dan `percobaan` lain yang hasilnya belum diketahui. */
export const pesanPilihan = (jenis, daftar, percobaan) => {
  const rincian = daftar.map(({ kode, status, bukti }) => [
    kode || 'tanpa kode',
    status && `status ${status}`,
    jenis === 'pencairan' && (bukti ? `nomor bukti ${bukti}` : 'tanpa nomor bukti'),
  ].filter(Boolean).join(', '));
  return [
    rincian.length > 0 && `${PESAN_SUDAH_BERHASIL[jenis]} Yang tercatat: ${rincian.join('; ')}.`,
    percobaan.length > 0 && `Ada ${percobaan.length} percobaan pencairan dengan unit, nominal, metode, dan status awal yang sama tetapi isian lain, dan hasilnya belum pasti. Periksa riwayat pencairan. Kirim ulang dengan kunci lama tidak mencatatnya dua kali.`,
    'Belum ada transaksi baru yang dibuat dan isian tidak berubah.',
  ].filter(Boolean).join(' ');
};

// Jawaban yang dikirim sebelum server memeriksa kunci tidak menyatakan apa pun tentang percobaan terdahulu,
// jadi kunci yang tersimpan dipertahankan.
const STATUS_BUKAN_PUTUSAN = new Set([401, 408, 429]);
const KODE_BUKAN_PUTUSAN = new Set(['KONFLIK_DATA', 'KANTIN_NONAKTIF', 'ADMIN_KANTIN_TIDAK_AKTIF']);

export const kunciTersimpan = (sasaran, penyimpan = penyimpanKunciHasilTidakPasti) =>
  penyimpan.ambil(sasaran)?.konteks?.kunciIdem || null;

/** Menyalin variabel mutasi dengan kunci tersimpan, pada muatannya sendiri atau pada `payload`. */
export const denganKunci = (variabel, kunciIdem) => {
  if (!kunciIdem) return variabel;
  return variabel.payload
    ? { ...variabel, payload: { ...variabel.payload, idempotency_key: kunciIdem } }
    : { ...variabel, idempotency_key: kunciIdem };
};

/** Percobaan `{ sasaran, nilai }` yang masih berjalan atau belum pasti di bawah satu penanda, dari yang terlama. */
export const percobaanBelumPasti = (entriPenanda) => entriPenanda?.konteks?.daftar ?? [];

/** Percobaan pencairan lain di lingkup yang sama, dengan isian yang tidak persis sama. */
export const percobaanLain = ({ sasaran, lingkup, penanda }, penyimpan = penyimpanKunciHasilTidakPasti) =>
  percobaanBelumPasti(penyimpan.ambil(penanda?.kunci))
    .filter((p) => p.nilai?.lingkup === lingkup && p.sasaran !== sasaran);

/** Melepas penanda beserta semua sasaran di dalamnya, sesudah server menyatakan nasib seluruh percobaannya. */
export const lepasPenandaRefund = (siswaId, penyimpan = penyimpanKunciHasilTidakPasti) => {
  const penanda = penandaRefundWali(siswaId);
  percobaanBelumPasti(penyimpan.ambil(penanda)).forEach(({ sasaran }) => penyimpan.lepas(sasaran));
  penyimpan.lepas(penanda);
};

/** Menyamakan penanda dengan keadaan kunci satu sasaran sesudah dikirim, ditahan, atau dijawab. */
const selaraskanPenanda = ({ penanda, sasaran, penyimpan }) => {
  const lain = percobaanBelumPasti(penyimpan.ambil(penanda.kunci)).filter((p) => p.sasaran !== sasaran);
  const daftar = penyimpan.ambil(sasaran) ? [...lain, { sasaran, nilai: penanda.nilai }] : lain;
  if (daftar.length === 0) {
    penyimpan.lepas(penanda.kunci);
    return;
  }
  const pesan = daftar.map((p) => penyimpan.ambil(p.sasaran)?.pesan).filter(Boolean).at(-1);
  penyimpan.pasang(penanda.kunci, { pesan, konteks: { daftar } });
};

/** Melepas kunci lama atas pilihan pengguna, bukan atas jawaban server. */
export const lepasKunci = ({ sasaran, penanda, penyimpan = penyimpanKunciHasilTidakPasti }) => {
  penyimpan.lepas(sasaran);
  if (penanda) selaraskanPenanda({ penanda, sasaran, penyimpan });
};

/**
 * Menyimpan kunci SEBELUM permintaan dikirim, supaya percobaan yang masih berjalan tetap dikenal sesudah halaman dipasang
 * ulang. `pesan` kosong selama percobaan pertama berjalan: layar hanya menampilkan peringatan bila pesannya terisi.
 * Dilepas `catatJawabanKirim`, yang selalu terpanggil karena setiap permintaan dibatasi waktu oleh `axiosInstance`.
 * @returns {boolean} false bila isi yang sama masih menunggu jawaban, jadi tidak boleh dikirim
 */
export const mulaiKirim = ({ sasaran, variabel, penanda = null, penyimpan = penyimpanKunciHasilTidakPasti }) => {
  const lama = penyimpan.ambil(sasaran);
  const boleh = !lama?.konteks?.menungguJawaban;
  if (boleh) {
    const pesan = lama?.pesan ?? '';
    penyimpan.pasang(sasaran, {
      pesan,
      konteks: { kunciIdem: (variabel.payload || variabel).idempotency_key, menungguJawaban: true, pesanSebelumnya: pesan },
    });
  } else {
    penyimpan.ubah(sasaran, { pesan: PESAN_MASIH_DIKIRIM });
  }
  if (penanda) selaraskanPenanda({ penanda, sasaran, penyimpan });
  return boleh;
};

/**
 * Mencatat jawaban satu kiriman. Tanpa `galat` berarti berhasil. `penanda`: `{ kunci, nilai }` percobaan ini pada
 * penandanya; `belumPasti`: aturan pengganti bila layar mengenal jawaban 5xx yang pasti; `tahan`: berhasil, tetapi
 * kuncinya dipertahankan (tanpa peringatan) sampai pengguna memilih.
 * @returns {boolean} true bila hasilnya belum pasti dan kuncinya disimpan
 */
export const catatJawabanKirim = ({
  sasaran,
  variabel,
  galat = null,
  pesan = '',
  penanda = null,
  tahan = false,
  belumPasti = (g) => klasifikasiHasilTidakPasti(g).hasilTidakPasti,
  penyimpan = penyimpanKunciHasilTidakPasti,
}) => {
  const takPasti = Boolean(galat) && belumPasti(galat);
  const simpan = (isiPesan) => penyimpan.pasang(sasaran, {
    pesan: isiPesan, konteks: { kunciIdem: (variabel.payload || variabel).idempotency_key },
  });
  if (takPasti || tahan) {
    simpan(pesan);
  } else {
    const { status, kode } = klasifikasiHasilTidakPasti(galat);
    const bukanPutusan = Boolean(galat)
      && (galat.tanpaKirim || status >= 500 || STATUS_BUKAN_PUTUSAN.has(status) || KODE_BUKAN_PUTUSAN.has(kode));
    const { menungguJawaban, pesanSebelumnya } = penyimpan.ambil(sasaran)?.konteks ?? {};
    if (!bukanPutusan || (menungguJawaban && !pesanSebelumnya)) penyimpan.lepas(sasaran);
    else if (menungguJawaban) simpan(pesanSebelumnya);
  }
  if (penanda) selaraskanPenanda({ penanda, sasaran, penyimpan });
  return takPasti;
};
