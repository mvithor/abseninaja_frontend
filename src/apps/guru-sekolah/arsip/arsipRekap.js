// Aturan murni Arsip rekap guru (kontrak backend 32.4), tanpa impor store atau env.
import {
  adalahEndpointBelumAda, PESAN_LAYANAN_BELUM_TERSEDIA, teksServerAman,
} from '../../../utils/hasilTidakPasti.js';
import { bersihkanNamaBerkas } from '../../../utils/berkas.js';
import { bacaRetryAfterDetik, formatWaktuTunggu } from '../../admin-sekolah/data-wali-siswa/tautanAktivasiWali.js';

export const URL_ARSIP_REKAP = '/api/v1/guru/arsip/rekap';

export const JENIS_REKAP = Object.freeze([
  { kunci: 'jurnal', label: 'Jurnal' },
  { kunci: 'absensi', label: 'Absensi' },
  { kunci: 'nilai', label: 'Nilai' },
]);

export const labelSemesterRekap = (semester) => (semester === 'genap' ? 'Genap' : 'Ganjil');

/** Kelompok per semester dengan urutan server dipertahankan. */
export function kelompokPerSemester(daftar) {
  const kelompok = new Map();
  (daftar ?? []).forEach((butir) => {
    const id = butir.semester_ajaran_id;
    if (!kelompok.has(id)) {
      kelompok.set(id, { id, judul: `Semester ${labelSemesterRekap(butir.semester)}`, butir: [] });
    }
    kelompok.get(id).butir.push(butir);
  });
  return [...kelompok.values()];
}

/** @returns {{ jenis: 'ditolak'|'tahun'|'umum', pesan: string }} */
export function galatDaftarRekap(error, { belumAda = adalahEndpointBelumAda } = {}) {
  const status = error?.response?.status;
  const dariServer = teksServerAman(error?.response?.data?.message) || teksServerAman(error?.response?.data?.msg);
  if (status === 403) return { jenis: 'ditolak', pesan: dariServer || 'Akses ke Arsip ditolak.' };
  if (belumAda(error)) return { jenis: 'umum', pesan: PESAN_LAYANAN_BELUM_TERSEDIA };
  if (status === 404) return { jenis: 'tahun', pesan: 'Tahun ajaran itu tidak tersedia di Arsip.' };
  if (!error?.response) {
    return { jenis: 'umum', pesan: 'Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.' };
  }
  return { jenis: 'umum', pesan: dariServer || 'Daftar rekap gagal dimuat.' };
}

export const jalurUnduhRekap = (offeringId, jenis) => (
  `${URL_ARSIP_REKAP}/${encodeURIComponent(offeringId)}/${encodeURIComponent(jenis)}`
);

export const kunciUnduhRekap = (offeringId, jenis) => `rekap:${offeringId}:${jenis}`;

export function namaCadanganRekap(jenis, offering) {
  const label = JENIS_REKAP.find((j) => j.kunci === jenis)?.label ?? 'Rekap';
  const pangkal = [label, offering.nama_mapel, offering.nama_kelas, labelSemesterRekap(offering.semester)]
    .filter(Boolean)
    .join('_')
    .replace(/\s+/g, '_');
  return bersihkanNamaBerkas(`${pangkal}.pdf`);
}

/**
 * Nama berkas dari Content-Disposition yang sudah dibersihkan; `null` bila tidak terbaca atau ekstensinya tidak cocok
 * dengan `pola` (bawaan `.pdf`).
 */
export function namaDariDisposition(headers, pola = /\.pdf$/i) {
  const nilai = headers?.['content-disposition'];
  if (typeof nilai !== 'string') return null;
  let nama = null;
  const berkode = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(nilai);
  if (berkode) {
    try {
      nama = decodeURIComponent(berkode[1].trim());
    } catch {
      nama = null;
    }
  }
  nama ??= (/filename\s*=\s*"([^"]*)"/i.exec(nilai) ?? /filename\s*=\s*([^;\s"]+)/i.exec(nilai))?.[1] ?? null;
  if (!nama) return null;
  const bersih = bersihkanNamaBerkas(nama);
  return pola.test(bersih) ? bersih : null;
}

const JEDA_BAWAAN_DETIK = 5;
const JEDA_MAKS_DETIK = 300;
const PESAN_UNDUH_GAGAL = 'Berkas gagal diunduh. Coba lagi.';
const SARAN_PENUGASAN_BERUBAH = 'Penugasan mungkin sudah berubah; muat ulang halaman.';

export const judulUnduhRekap = (jenis, offering) => {
  const label = JENIS_REKAP.find((j) => j.kunci === jenis)?.label ?? 'Rekap';
  return `${label} ${offering.nama_mapel} kelas ${offering.nama_kelas} (${labelSemesterRekap(offering.semester)})`;
};

/**
 * @param {{ status: number|null, kode: string|null, pesan: string }} info hasil `ekstrakGalatUnduh`
 * @param {string} [saranHilang] saran saat server menyatakan rekapnya tidak ada
 * @returns {{ pesan: string, jedaDetik: number }} `jedaDetik` 0 = tidak ada jeda
 */
export function galatUnduhArsip(info, headers, saranHilang = SARAN_PENUGASAN_BERUBAH) {
  const { status, kode } = info;
  const pesan = teksServerAman(info.pesan) || PESAN_UNDUH_GAGAL;
  if (status === 404 && kode === 'TIDAK_DITEMUKAN') {
    return { pesan: `${pesan} ${saranHilang}`, jedaDetik: 0 };
  }
  if (status === 429 || (status === 503 && kode === 'ARSIP_SIBUK')) {
    const jedaDetik = Math.min(bacaRetryAfterDetik(headers) ?? JEDA_BAWAAN_DETIK, JEDA_MAKS_DETIK);
    return { pesan: `${pesan} Tombol unduh aktif lagi setelah ${formatWaktuTunggu(jedaDetik)}.`, jedaDetik };
  }
  return { pesan, jedaDetik: 0 };
}

/**
 * Keterangan satu bagian arsip yang dirender RekapArsip. Bagian rekap ekskul ada di `arsipEkskul.js`.
 */
export const SUMBER_MAPEL = Object.freeze({
  url: URL_ARSIP_REKAP,
  kunciKueri: 'guru-arsip-rekap',
  idJudul: 'judul-arsip-rekap',
  judul: 'Rekap',
  keterangan: 'Rekap jurnal, absensi, dan nilai per kelas yang diampu, dalam bentuk PDF.',
  labelTahun: 'Tahun ajaran',
  labelMemuat: 'Memuat daftar rekap',
  tanpaTahun: 'Belum ada penugasan mengajar, jadi belum ada rekap yang dapat diunduh.',
  tahunKosong: 'Tidak ada penugasan mengajar pada tahun ajaran ini.',
  jenis: JENIS_REKAP,
  idButir: (offering) => offering.offering_id,
  judulKartu: (offering) => offering.nama_mapel,
  rincianKartu: (offering) => [`Kelas ${offering.nama_kelas}`, offering.kode_offering].filter(Boolean).join(' · '),
  sasaran: (offering) => (
    `${offering.nama_mapel} kelas ${offering.nama_kelas} semester ${labelSemesterRekap(offering.semester)}`
  ),
  kunciUnduh: (offering, jenis) => kunciUnduhRekap(offering.offering_id, jenis),
  jalurUnduh: (offering, jenis) => jalurUnduhRekap(offering.offering_id, jenis),
  judulUnduh: (jenis, offering) => judulUnduhRekap(jenis, offering),
  namaCadangan: (jenis, offering) => namaCadanganRekap(jenis, offering),
});
