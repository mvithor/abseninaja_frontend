// Sambung kembali kelas dari Abseninaja yang terputus (operasional.MD 28.5). Tanpa React dan tanpa axios supaya
// aturannya teruji dengan `node --test` (lihat sambungan.test.js).
//
// GET tidak menulis apa pun. POST hanya dikirim sesudah guru menyetujui perbedaan yang sedang tampil, dengan penanda
// perbedaan itu, dan tidak pernah dikirim ulang sendiri (28.1). Bila tidak ada yang tertulis (SAMBUNGAN_SIBUK, 429,
// 500) persetujuannya bertahan dan guru memilih Coba lagi; selain itu keadaan dibaca ulang dan persetujuan diminta lagi.

import { adalahHasilTidakPasti, teksServerAman } from '../../../utils/hasilTidakPasti.js';
import { ringkasKehadiran } from './kehadiranSambung.js';

/** Jeda bila `Retry-After` tidak ada atau bukan bilangan (28.1). */
const JEDA_TANPA_HEADER = [5, 15];
const JEDA_MAKS_DETIK = 60;

export const kelasTerputus = (kelas) => Boolean(kelas?.sambungan?.lepas_pada);

/** Di luar awalan daftar kelas: menyimpan nilai atau memuat ulang daftar tidak mengganti perbedaan yang sedang dibaca. */
export const kunciSambungan = (userId, kelasId) => ['lad', 'sambungan', userId ?? null, kelasId];

/** Pratinjau tidak disimpan: dibaca lagi setiap kelas dibuka, tanpa ulang otomatis. */
export function opsiSambungan({ userId, kelasId, baca }) {
  return {
    queryKey: kunciSambungan(userId, kelasId),
    queryFn: () => baca(kelasId),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    networkMode: 'always',
  };
}

// ---------------------------------------------------------------- isi layar persetujuan

/** Penanda perbedaan yang dapat disetujui: teks tidak kosong; selain itu `null` (tidak ada yang boleh dikirim). */
export const penandaSah = (pratinjau) => (
  typeof pratinjau?.penanda === 'string' && pratinjau.penanda.trim() !== '' ? pratinjau.penanda : null
);

const LABEL_IDENTITAS = {
  nama_kelas: 'Nama kelas', mapel: 'Mata pelajaran', semester: 'Semester', tahun_ajaran: 'Tahun ajaran',
};

const namaNis = (nama, nis) => (nis ? `${nama} (NISN ${nis})` : nama);

function barisMurid(b, perId) {
  // Server selalu membawa `nama` (28.5); bila tidak ada, diambil dari daftar kelas yang tampil menurut ID LAD.
  const lokal = perId.get(b.siswa_id);
  const nama = b.nama ?? lokal?.nama ?? 'Murid tanpa nama';
  const sekarang = namaNis(nama, b.nama === undefined ? lokal?.nis : b.nis);
  if (b.jenis === 'ditambah') return { jenis: 'Ditambah', teks: sekarang };
  if (b.jenis === 'keluar') return { jenis: 'Keluar', teks: sekarang };
  if (b.jenis !== 'diubah') return { jenis: 'Akan berubah saat disetujui', teks: sekarang };
  const jenis = b.kembali ? 'Kembali' : 'Diubah';
  if (b.nama_lama === undefined) return { jenis, teks: sekarang };
  return { jenis, teks: `${namaNis(b.nama_lama, b.nis_lama)} menjadi ${sekarang}` };
}

/** `perbedaan` dari GET menjadi bentuk yang ditampilkan. `siswa`: daftar murid kelas LAD yang sedang tampil. */
export function ringkasSambungan(perbedaan, siswa) {
  const perId = new Map((siswa ?? []).map((s) => [s.id, s]));
  const murid = perbedaan?.murid ?? {};
  const jumlah = { ditambah: murid.ditambah ?? 0, diubah: murid.diubah ?? 0, keluar: murid.keluar ?? 0 };
  const total = jumlah.ditambah + jumlah.diubah + jumlah.keluar;
  const daftar = (murid.daftar ?? []).filter(Boolean);
  // Ditampilkan semuanya, per halaman. Server yang belum memuat daftar lengkap (K3-7) memotongnya pada 100 baris;
  // karena itu potongannya tetap disebut bila daftarnya kurang dari hitungan (28.5).
  const baris = daftar.map((b, i) => ({ kunci: i, ...barisMurid(b, perId) }));
  const identitas = (perbedaan?.identitas ?? []).filter(Boolean).map((b) => ({
    kolom: b.kolom, label: LABEL_IDENTITAS[b.kolom] ?? String(b.kolom).replace(/_/g, ' '), lad: b.lad, absenin: b.absenin,
  }));
  // Murid yang sesudah disetujui bertanda keluar: yang sudah keluar dan tidak kembali, serta yang akan dikeluarkan.
  const keluar = new Set((siswa ?? []).filter((x) => x.keluar_pada).map((x) => x.id));
  daftar.forEach((b) => {
    if (b.kembali) keluar.delete(b.siswa_id);
    if (b.jenis === 'keluar') keluar.add(b.siswa_id);
  });
  const kehadiran = ringkasKehadiran(perbedaan?.kehadiran, { keluar });
  const sumberBerubah = perbedaan?.sumber_berubah === true;
  return {
    identitas,
    murid: {
      jumlah,
      baris,
      tampil: baris.map((b) => ({ kunci: b.kunci, teks: `${b.jenis}: ${b.teks}` })),
      terpotong: baris.length < total
        ? `Menampilkan ${baris.length} dari ${total} perubahan; menyetujui berarti menerapkan semuanya.`
        : null,
    },
    kehadiran,
    sumberBerubah,
    // Hanya dapat dikatakan bila server mengirim rincian; persetujuan tetap ditawarkan (28.5.1).
    tanpaPerbedaan: Boolean(kehadiran.jumlah) && kehadiran.kosong && !kehadiran.lain && !sumberBerubah && identitas.length === 0 && total === 0,
  };
}

// ---------------------------------------------------------------- galat

const KODE_JENIS = {
  SAMBUNGAN_BERUBAH: 'berubah', SAMBUNGAN_SIBUK: 'sibuk', SINKRON_BERJALAN: 'berjalan', KELAS_LEPAS: 'lepas',
};
const STATUS_JENIS = {
  403: 'ditolak', 404: 'hilang', 422: 'isian', 429: 'penuh',
};

/**
 * Jenis galat POST. `galatServer`: 500, yang menurut tabel 28.5.1 tidak menulis apa pun. `tidakPasti`: tanpa jawaban
 * atau 5xx lain (misalnya dari gerbang), jadi persetujuannya mungkin sudah dijalankan.
 */
export function klasifikasiGalatSambung(error) {
  if (error?.response?.status === 500) return 'galatServer';
  if (adalahHasilTidakPasti(error)) return 'tidakPasti';
  const status = error?.response?.status;
  const kode = error?.response?.data?.kode;
  if (status === 409 && KODE_JENIS[kode]) return KODE_JENIS[kode];
  return STATUS_JENIS[status] ?? 'lain';
}

/**
 * Jawaban GET maupun POST yang mengakhiri sambung kembali (tabel 28.5.1), atau `null`. Galat tanpa `kode` datang dari
 * penjaga kelas pada jalur, jadi dibedakan menurut status (28.1).
 * - `kelasHilang`: kembali ke daftar kelas.
 * - `tanpaLayanan`: sumber Abseninaja tidak terpasang; sambung kembali disembunyikan.
 * - `bukanSambungan`: kelas manual atau kasus; sambungan tidak ditampilkan.
 */
export function tindakanGalat(error) {
  const status = error?.response?.status;
  const { kode, msg } = error?.response?.data ?? {};
  if (status === 404) {
    if (kode === 'TIDAK_DITEMUKAN') return 'tanpaLayanan';
    return !kode && teksServerAman(msg) ? 'kelasHilang' : null;
  }
  if (status === 409 && (kode === 'KELAS_MANUAL' || !kode)) return 'bukanSambungan';
  return null;
}

/** Detik jeda dari `Retry-After`; tanpa bilangan: 5 pada percobaan pertama, 15 sesudahnya (28.1). */
export const detikUlang = (error, ke = 1) => {
  const nilai = Number(error?.response?.headers?.['retry-after']);
  if (Number.isFinite(nilai) && nilai > 0) return Math.min(nilai, JEDA_MAKS_DETIK);
  return JEDA_TANPA_HEADER[Math.min(ke, JEDA_TANPA_HEADER.length) - 1];
};

/** Jeda yang selesai lebih awal saat `signal` dibatalkan. */
export const jedaBisaBatal = (detik, signal) => new Promise((selesai) => {
  if (signal?.aborted) { selesai(); return; }
  const akhiri = () => { clearTimeout(timer); signal?.removeEventListener('abort', akhiri); selesai(); };
  const timer = setTimeout(akhiri, detik * 1000);
  signal?.addEventListener('abort', akhiri, { once: true });
});

/** Jawaban yang menunggu `Retry-After` dulu sebelum guru dapat bertindak lagi. */
const BERJEDA = ['sibuk', 'penuh', 'berjalan'];

/**
 * Jalankan satu persetujuan: satu permintaan, lalu jeda bila jawabannya meminta menunggu. `percobaan` menghitung
 * kiriman berturut-turut atas persetujuan yang sama. `signal` membatalkan jeda (tombol Batalkan, pindah kelas);
 * `masihSah` false berarti akunnya sudah berganti, jadi apa pun jawabannya diabaikan.
 *
 * @returns {Promise<{jenis: string, jawaban?: object, error?: Error}>} jenis: berhasil, dibatalkan, diabaikan, atau
 *   jenis dari `klasifikasiGalatSambung`.
 */
export async function prosesSambung({
  penanda, kirim, jeda = jedaBisaBatal, signal, masihSah = () => true, onTunggu, percobaan = 1,
}) {
  if (!masihSah()) return { jenis: 'diabaikan' };
  let jawaban;
  try {
    jawaban = await kirim({ penanda, setuju: true });
  } catch (error) {
    if (!masihSah()) return { jenis: 'diabaikan' };
    const jenis = klasifikasiGalatSambung(error);
    if (!BERJEDA.includes(jenis)) return { jenis, error };
    const detik = detikUlang(error, percobaan);
    onTunggu?.({ alasan: jenis, detik });
    await jeda(detik, signal);
    if (!masihSah()) return { jenis: 'diabaikan' };
    return signal?.aborted ? { jenis: 'dibatalkan' } : { jenis, error };
  }
  if (!masihSah()) return { jenis: 'diabaikan' };
  // Berhasil hanya bila server sendiri menyatakannya; halaman perantara berstatus 200 bukan bukti.
  return jawaban?.tersambung === true ? { jenis: 'berhasil', jawaban } : { jenis: 'tidakPasti' };
}

const akhiriKalimat = (teks) => (/[.!?]$/.test(teks) ? teks : `${teks}.`);

/** Kalimat untuk pratinjau yang gagal dibaca. */
export function teksGalatBaca(error) {
  if (!error?.response) return 'Tidak dapat terhubung ke server atau server terlalu lama menjawab.';
  if (error.response.status === 404 && error.response.data?.kode === 'TIDAK_DITEMUKAN') {
    return 'Sambung kembali belum tersedia di server ini.';
  }
  return akhiriKalimat(teksServerAman(error.response.data?.msg) ?? 'Server belum dapat memprosesnya');
}

const ULANGI = 'Pilih Coba lagi untuk mengirim persetujuan yang sama.';
const BELUM_BERUBAH = {
  sibuk: () => `Data kelas sedang diubah, jadi belum ada yang berubah. ${ULANGI}`,
  penuh: () => `Server sedang sibuk, jadi belum ada yang berubah. ${ULANGI}`,
  galatServer: (pesan) => `${pesan} Belum ada yang berubah. ${ULANGI}`,
};

/** Persetujuan untuk jenis ini tetap berlaku: perbedaannya tidak berubah, guru tinggal menekan tombolnya lagi. */
export const persetujuanBertahan = (jenis) => Object.hasOwn(BELUM_BERUBAH, jenis);

/** Keterangan pada layar persetujuan untuk setiap akhir `prosesSambung` selain berhasil. */
export function catatanSambung({ jenis, error }) {
  const cadangan = jenis === 'galatServer' ? 'Server mengalami galat' : 'Permintaan ditolak server';
  const pesan = akhiriKalimat(teksServerAman(error?.response?.data?.msg) ?? cadangan);
  if (persetujuanBertahan(jenis)) {
    return { severity: jenis === 'galatServer' ? 'error' : 'warning', teks: BELUM_BERUBAH[jenis](pesan), ulang: true };
  }
  const teks = {
    dibatalkan: 'Dibatalkan. Persetujuan belum dijalankan.',
    berubah: 'Data berubah sejak perbedaan dibaca. Periksa perbedaan terbaru, lalu setujui lagi.',
    berjalan: 'Persetujuan belum dijalankan karena sinkron sedang berjalan. Periksa perbedaan terbaru, lalu setujui lagi.',
    lepas: 'Penugasan kelas ini belum kembali di Abseninaja, jadi belum ada yang berubah.',
    isian: `${pesan} Periksa perbedaan terbaru, lalu setujui lagi.`,
    hilang: 'Kelas atau layanan sambung kembali tidak ditemukan, jadi belum ada yang berubah.',
    tidakPasti: 'Belum pasti apakah kelas sudah tersambung. Keadaan dibaca ulang dari server; setujui lagi hanya bila perbedaannya masih tampil.',
  }[jenis];
  if (!teks) return { severity: 'error', teks: pesan };
  return { severity: jenis === 'dibatalkan' ? 'info' : 'warning', teks };
}

/** Pesan sesudah jawaban 200 yang menyatakan tersambung. */
export function teksBerhasil(jawaban) {
  const m = jawaban?.murid;
  const catatan = (jawaban?.peringatan ?? []).map((p) => (p.jumlah ? `${p.pesan} (${p.jumlah})` : p.pesan));
  return [
    'Kelas tersambung kembali.',
    m ? `Murid: ${m.ditambah} ditambah, ${m.diubah} diubah, ${m.keluar} keluar.` : null,
    catatan.length ? `Catatan dari Abseninaja: ${catatan.join('; ')}.` : null,
  ].filter(Boolean).join(' ');
}
