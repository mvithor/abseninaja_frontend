// Antrean izin: daftar perizinan murid dan pegawai (bidang F), keputusan, alasan tolak, dan C1 (urungkan).
// Semua aturan pengiriman keputusan ada di `kirimKeputusan`.
import { teksServerAman } from '../../../../utils/hasilTidakPasti.js';
import { galatSesiBerganti } from '../../../../utils/cacheSesi.js';
import { teksDiajukan } from '../aturan/waktu.js';
import { CATATAN_MAKS, PESAN_CATATAN_PANJANG, catatanTerlaluPanjang } from '../../catatanIzin.js';

export { CATATAN_MAKS };

export const JENIS_IZIN = Object.freeze({
  murid: {
    daftar: '/api/v1/admin-sekolah/perizinan-siswa', kunci: 'perizinanSiswa', nama: 'nama_siswa', judul: 'Izin murid',
  },
  pegawai: {
    daftar: '/api/v1/admin-sekolah/perizinan-pegawai', kunci: 'perizinanPegawai', nama: 'nama_pegawai', judul: 'Izin pegawai',
  },
});

export const jalurIzin = (jenis, id) => `${JENIS_IZIN[jenis].daftar}/${encodeURIComponent(id)}`;

/** Pilihan alasan tolak menurut rancangan. */
export const ALASAN_LAINNYA = 'Lainnya';
export const ALASAN_TOLAK = Object.freeze(['Surat atau bukti belum dilampirkan', 'Tanggal tidak sesuai', ALASAN_LAINNYA]);

/** `catatan` = isi `catatan_admin`. */
export function validasiTolak({ alasan, tulisan }) {
  const galat = {};
  const teks = String(tulisan ?? '').trim();
  if (!ALASAN_TOLAK.includes(alasan)) galat.alasan = 'Pilih satu alasan.';
  else if (alasan === ALASAN_LAINNYA) {
    if (!teks) galat.tulisan = 'Alasan wajib diisi bila memilih Lainnya.';
    else if (teks.length > CATATAN_MAKS) galat.tulisan = `Paling banyak ${CATATAN_MAKS} karakter.`;
  }
  const sah = Object.keys(galat).length === 0;
  return { sah, galat, catatan: sah ? (alasan === ALASAN_LAINNYA ? teks : alasan) : '' };
}

/**
 * Prasyarat keputusan dari antrean dan dialog dasbor: server hanya menulis bila status izin masih Menunggu (409
 * SUDAH_DIPUTUSKAN bila tidak). Server yang belum memasangnya mengabaikan bidang ini, jadi status tetap dibaca ulang
 * sebelum mengirim. Itu mempersempit balapan, belum menutupnya.
 */
export const BIDANG_PRASYARAT = 'status_sebelumnya';
export const badanKeputusan = (status, catatan) => ({ status, catatan_admin: catatan, [BIDANG_PRASYARAT]: 'Menunggu' });

const STATUS_DIPUTUSKAN = Object.freeze(['Disetujui', 'Ditolak']);
export const PESAN_STATUS_BELUM_DIPERIKSA = 'Status izin belum dapat diperiksa, jadi keputusan belum dikirim. Coba lagi.';
export const PESAN_IZIN_TIDAK_ADA = 'Izin ini sudah tidak ada. Daftar dimuat ulang.';

/** Keputusan yang tidak boleh dikirim atau tidak berlaku. `tanpaKirim`: server tidak menulis apa pun. */
const galatAntrean = (pesanAntrean, lebih) => Object.assign(new Error(pesanAntrean), { pesanAntrean, tanpaKirim: true, ...lebih });
const sudahDiputuskan = (statusSekarang) => galatAntrean(
  statusSekarang ? `Izin ini sudah diputuskan: ${statusSekarang}.` : 'Izin ini sudah diputuskan.',
  { sudahDiputuskan: true, statusSekarang: statusSekarang ?? null },
);

async function pastikanMenunggu(klien, butir, opsi) {
  let status;
  try {
    status = (await klien.get(jalurIzin(butir.jenis, butir.id), opsi))?.data?.data?.status;
  } catch (galat) {
    // 429 dan semester kosong dibaca aturan keputusan yang sama dengan galat PUT.
    if (galat?.response?.status === 429 || galat?.response?.data?.kode === 'SEMESTER_AKTIF_BELUM_DIATUR') throw galat;
    if (galat?.response?.status === 404) throw galatAntrean(PESAN_IZIN_TIDAK_ADA, { usang: true });
    throw galatAntrean(PESAN_STATUS_BELUM_DIPERIKSA);
  }
  if (STATUS_DIPUTUSKAN.includes(status)) throw sudahDiputuskan(status);
  if (status !== 'Menunggu') throw galatAntrean(PESAN_STATUS_BELUM_DIPERIKSA);
}

/**
 * Baca ulang status, kirim dengan prasyarat, lalu cocokkan id dan status yang dikembalikan. Jawaban tanpa bukti
 * (kosong, halaman perantara, id lain) dilempar sebagai galat tanpa respons, yaitu "hasil belum pasti".
 *
 * `sah` mengikat seluruh rangkaian pada sesi yang memulainya: diperiksa sesudah GET, dan diteruskan ke interceptor supaya
 * token akun berikutnya tidak pernah menempel pada GET maupun PUT.
 * @returns {Promise<{data: object, urungkan: ?{token: string, sampai: string}, batas: ?number}>} `batas`: tenggat
 *   urungkan menurut jam perangkat
 */
export async function kirimKeputusan(klien, butir, status, catatan, sah = () => true) {
  // Satu pintu untuk semua keputusan dari dasbor, termasuk pengiriman ulang: tidak ada catatan lebih dari 500.
  if (catatanTerlaluPanjang(catatan)) throw galatAntrean(PESAN_CATATAN_PANJANG);
  const opsi = { sesiMasihSama: sah };
  await pastikanMenunggu(klien, butir, opsi);
  if (!sah()) throw galatSesiBerganti();
  const dikirimPada = Date.now();
  let jawaban;
  try {
    jawaban = await klien.put(jalurIzin(butir.jenis, butir.id), badanKeputusan(status, catatan), opsi);
  } catch (galat) {
    if (galat?.response?.data?.kode === 'SUDAH_DIPUTUSKAN') throw sudahDiputuskan(galat.response.data.status_sekarang);
    // Waktu kirim dipakai bila hasilnya belum pasti.
    throw Object.assign(galat, { dikirimPada });
  }
  const data = jawaban?.data?.data;
  const asing = () => Object.assign(new Error('Jawaban keputusan tidak dikenali.'), { dikirimPada });
  if (!data || String(data.id) !== String(butir.id)) throw asing();
  if (data.status !== status) {
    // Server membaca ulang sesudah commit: status lain berarti keputusan lain sudah menimpanya.
    if (STATUS_DIPUTUSKAN.includes(data.status)) throw sudahDiputuskan(data.status);
    throw asing();
  }
  const urungkan = status === 'Disetujui' ? bacaUrungkan(jawaban.data) : null;
  // Token tidak ikut hasil (cache mutasi), baik dikirim di luar `data` maupun tersemat di dalamnya.
  const bersih = { ...data };
  delete bersih.urungkan;
  return { data: bersih, urungkan, batas: urungkan ? dikirimPada + lamaJendelaMs(data, urungkan.sampai) : null };
}

/**
 * Kalimat toast persetujuan. Absensi murid ditulis dalam transaksi yang sama untuk setiap tanggal izin; absensi pegawai
 * hanya jam mengajar yang cocok, jadi diklaim hanya bila `materialize_stats` menulis baris.
 */
export function teksDisetujui(butir, data) {
  if (butir.jenis === 'murid') return `${butir.nama} tercatat pada absensi sesuai jenis izinnya.`;
  const tulis = (data.materialize_stats?.inserted ?? 0) + (data.materialize_stats?.updated ?? 0);
  return tulis > 0
    ? `${butir.nama} tercatat pada absensi sesuai jenis izinnya.`
    : `Izin ${butir.nama} disetujui. Tidak ada jam mengajar yang diubah pada absensi.`;
}

/** Daftar mentah menjadi butir antrean; yang Menunggu, ditambah kunci di `tetap` (baris yang sedang menutup). */
export function petakanIzin(jenis, baris, tetap) {
  const { nama } = JENIS_IZIN[jenis];
  return (Array.isArray(baris) ? baris : [])
    .filter((izin) => izin?.status === 'Menunggu' || (izin && tetap?.has(`${jenis}:${izin.id}`)))
    .map((izin) => ({
      kunci: `${jenis}:${izin.id}`,
      jenis,
      id: izin.id,
      nama: izin[nama] || '-',
      fotoUrl: izin.foto_url ?? null,
      kelas: izin.kelas || '',
      jenisIzin: izin.jenis_izin || 'Izin',
      tanggalIzin: izin.tanggal_izin || '',
      diajukanPada: izin.diajukan_at ?? null,
      // Server lama belum mengirim `diajukan_at`; teks bawaannya dipakai apa adanya.
      diajukanTeks: izin.diajukan || izin.createdAt || '',
      asli: izin,
    }));
}

/** Kunci butir yang ada di daftar tetapi sudah tidak Menunggu. */
export const kunciDiputuskan = (jenis, baris) => (Array.isArray(baris) ? baris : [])
  .filter((izin) => izin?.status && izin.status !== 'Menunggu')
  .map((izin) => `${jenis}:${izin.id}`);

export function keteranganIzin(butir, zona, sekarang) {
  const siapa = butir.jenis === 'murid' ? butir.kelas : 'Pegawai';
  const kapan = teksDiajukan(butir.diajukanPada, zona, sekarang) || butir.diajukanTeks;
  return [siapa, `${butir.jenisIzin} ${butir.tanggalIzin}`.trim(), kapan && `diajukan ${kapan}`].filter(Boolean).join(' · ');
}

/** ISO `diajukan_at`, atau tanggal `dd-MM-yyyy` yang dikirim server lama (`diajukan`, `createdAt`). */
const waktuAjuan = (butir) => {
  if (butir.diajukanPada) return Date.parse(butir.diajukanPada) || 0;
  const cocok = /^(\d{2})-(\d{2})-(\d{4})$/.exec(butir.diajukanTeks);
  return cocok ? Date.UTC(Number(cocok[3]), Number(cocok[2]) - 1, Number(cocok[1])) : 0;
};

/** Yang paling baru diajukan di atas; pada waktu yang sama urutan server dipertahankan. */
export const urutkanIzin = (butir) => [...butir].sort((a, b) => waktuAjuan(b) - waktuAjuan(a));

/** Jendela urungkan server (kontrak C1). Dihitung sejak jawaban diterima, jadi tidak bergantung jam perangkat. */
export const JENDELA_URUNGKAN_MS = 30_000;

/** C1: "Urungkan" hanya ada bila jawaban PUT memuat `urungkan: { token, sampai }`. */
export function bacaUrungkan(badan) {
  const urungkan = badan?.data?.urungkan ?? badan?.urungkan;
  if (typeof urungkan?.token !== 'string' || !urungkan.token) return null;
  if (Number.isNaN(Date.parse(urungkan.sampai))) return null;
  return { token: urungkan.token, sampai: urungkan.sampai };
}

/**
 * Lama jendela menurut server (`sampai` dikurangi waktu keputusan, keduanya jam server), tidak pernah lebih dari 30 detik.
 * Dihitung dari SAAT DIKIRIM, yang selalu mendahului commit, jadi tombol tidak aktif sesudah server menutup jendelanya.
 */
export function lamaJendelaMs(data, sampai) {
  const lama = Date.parse(sampai) - Date.parse(data?.updatedAt ?? '');
  return Number.isFinite(lama) ? Math.min(Math.max(lama, 0), JENDELA_URUNGKAN_MS) : JENDELA_URUNGKAN_MS;
}

const BIDANG_KEPUTUSAN = ['status', 'catatan_admin', 'disetujui_oleh', 'disetujui_oleh_id', 'updatedAt'];

/**
 * Menulis jawaban keputusan ke daftar: status dan bidang keputusan sekaligus, hanya pada baris yang masih berstatus
 * `statusLama`. Baris berstatus lain sudah dibaca dari server sesudahnya, jadi tidak dimundurkan.
 */
export function terapkanKeputusan(daftar, id, isi, statusLama) {
  if (!Array.isArray(daftar)) return daftar;
  return daftar.map((izin) => {
    if (String(izin.id) !== String(id) || izin.status !== statusLama) return izin;
    const baru = { ...izin };
    for (const bidang of BIDANG_KEPUTUSAN) if (isi[bidang] !== undefined) baru[bidang] = isi[bidang];
    return baru;
  });
}

const PESAN_URUNGKAN = Object.freeze({
  WAKTU_URUNGKAN_HABIS: 'Waktu untuk mengurungkan sudah habis.',
  KEPUTUSAN_SUDAH_BERUBAH: 'Keputusan ini sudah diubah dari tempat lain. Periksa daftar izin.',
  SEMESTER_TERKUNCI: 'Semester sudah terkunci, jadi keputusan tidak bisa diurungkan.',
});

export function pesanGalatUrungkan(galat) {
  const respons = galat?.response;
  if (!respons || respons.status >= 500) return 'Hasilnya belum dapat dipastikan. Periksa status izin pada daftar.';
  const { status, data } = respons;
  if (PESAN_URUNGKAN[data?.kode]) return PESAN_URUNGKAN[data.kode];
  // 429 juga berarti data izinnya sedang diproses permintaan lain: kalimat server yang membedakannya dari batas laju.
  if (status === 429) return teksServerAman(data?.msg) ?? 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.';
  if (status === 404) return 'Keputusan ini tidak bisa diurungkan.';
  if (status === 409) return teksServerAman(data?.msg) ?? 'Keputusan ini sudah berubah. Periksa daftar izin.';
  return teksServerAman(data?.msg) ?? 'Keputusan belum dapat diurungkan.';
}
