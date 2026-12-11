// Perangkat ajar pada Arsip guru (kontrak backend 28.11). Aturan murni, tanpa impor store atau env.
// Bentuk jawabannya BERBEDA dari Arsip rekap (32.4): `data.tahun_ajaran[].aktif` dan `data.dipilih`, bukan
// `is_aktif` dan `tahun_ajaran_dipilih` di akar. Karena itu pengurainya sendiri, bukan `SUMBER_*` rekap.
import { teksServerAman } from '../../../utils/hasilTidakPasti.js';
import { bersihkanNamaBerkas, formatUkuranBerkas } from '../../../utils/berkas.js';
import { namaDariDisposition } from './arsipRekap.js';

export const URL_ARSIP_PERANGKAT = '/api/v1/guru/perangkat-ajar/arsip';

export const FORMAT_PERANGKAT = Object.freeze([
  { kunci: 'pdf', label: 'PDF', tipe: 'application/pdf', pola: /\.pdf$/i },
  {
    kunci: 'word',
    label: 'Word',
    tipe: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pola: /\.docx?$/i,
  },
]);

const STATUS = Object.freeze({
  belum_unggah: { label: 'Belum diunggah', warna: 'default' },
  menunggu_validasi: { label: 'Menunggu validasi', warna: 'warning' },
  perlu_revisi: { label: 'Perlu revisi', warna: 'error' },
  disetujui: { label: 'Disetujui', warna: 'success' },
});
const STATUS_LAIN = Object.freeze({ label: 'Status lain', warna: 'default' });

/** Label dan warna chip status; status yang belum dikenal tampil netral. */
export const tampilanStatus = (status) => (Object.hasOwn(STATUS, status) ? STATUS[status] : STATUS_LAIN);

const objek = (nilai) => (nilai && typeof nilai === 'object' && !Array.isArray(nilai) ? nilai : null);
const teks = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);
const teksAtauStrip = (nilai) => teks(nilai) ?? '-';
const bulatPositif = (nilai) => (Number.isInteger(nilai) && nilai >= 1 ? nilai : null);

const uraiBerkas = (nilai) => {
  const b = objek(nilai);
  if (!b || !teks(b.nama)) return null;
  return { nama: teks(b.nama), ukuran: Number.isFinite(b.ukuran) && b.ukuran >= 0 ? b.ukuran : null };
};

const uraiTahun = (nilai) => {
  const t = objek(nilai);
  if (!t || !teks(t.id)) return null;
  return {
    id: teks(t.id),
    nama: teks(t.nama) ?? '-',
    aktif: t.aktif === true,
    jumlah: Number.isInteger(t.jumlah) && t.jumlah >= 0 ? t.jumlah : null,
  };
};

// `draf` (BE-F) belum dikirim dan sengaja tidak dibaca: bidang yang tidak disebut di sini tidak pernah tampil.
const uraiDokumen = (nilai) => {
  const d = objek(nilai);
  if (!d || !teks(d.dokumen_id)) return null;
  const semester = objek(d.semester);
  const jenis = objek(d.jenis);
  return {
    dokumen_id: teks(d.dokumen_id),
    semester: { id: teks(semester?.id), label: teks(semester?.label) ?? 'Semester tidak diketahui' },
    mapel: teksAtauStrip(objek(d.mapel)?.nama),
    kelas: teksAtauStrip(objek(d.kelas)?.nama),
    jenis: teks(jenis?.label) ?? teks(jenis?.label_singkat) ?? teks(jenis?.kode) ?? 'Perangkat ajar',
    status: typeof d.status === 'string' ? d.status : null,
    versi: bulatPositif(d.versi_terakhir),
    diunggah: teks(d.diunggah_pada),
    pdf: uraiBerkas(d.pdf),
    word: uraiBerkas(d.word),
  };
};

const daftar = (nilai, urai) => (Array.isArray(nilai) ? nilai.map(urai).filter(Boolean) : []);

/**
 * Jawaban `GET /guru/perangkat-ajar/arsip` (seluruh badan axios `{ data: {...} }`) menjadi bentuk tampil.
 * Bentuk apa pun yang menyimpang tidak melempar: larik kosong dan `dipilih` null.
 * @returns {{ tahunAjaran: object[], dipilih: string|null, dokumen: object[] }}
 */
export function uraiArsipPerangkat(badan) {
  const isi = objek(objek(badan)?.data);
  return {
    tahunAjaran: daftar(isi?.tahun_ajaran, uraiTahun),
    dipilih: teks(isi?.dipilih),
    dokumen: daftar(isi?.dokumen, uraiDokumen),
  };
}

/** Kelompok per semester dengan urutan server dipertahankan. */
export function kelompokPerSemesterPerangkat(dokumen) {
  const kelompok = new Map();
  (dokumen ?? []).forEach((d) => {
    const kunci = d.semester.id ?? d.semester.label;
    if (!kelompok.has(kunci)) kelompok.set(kunci, { id: kunci, judul: d.semester.label, dokumen: [] });
    kelompok.get(kunci).dokumen.push(d);
  });
  return [...kelompok.values()];
}

/** "2026/2027 (Aktif), 12 dokumen" untuk pemilih tahun. */
export function labelTahunPerangkat(tahun) {
  const aktif = tahun.aktif ? ' (Aktif)' : '';
  const jumlah = tahun.jumlah === null ? '' : `, ${tahun.jumlah} dokumen`;
  return `${tahun.nama}${aktif}${jumlah}`;
}

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/**
 * Tanggal saja dari string ISO server ("2026-12-22T09:00:00+07:00" -> "22 Desember 2026"). Bagian tanggal dibaca
 * apa adanya (zona sekolah, dari server) tanpa `Date`, jadi zona peramban tidak menggeser hari. `null` bila tidak sah.
 */
export function tanggalUnggah(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(typeof iso === 'string' ? iso.trim() : '');
  if (!m) return null;
  const [y, bln, tgl] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(y, bln - 1, tgl));
  if (d.getUTCFullYear() !== y || d.getUTCMonth() !== bln - 1 || d.getUTCDate() !== tgl) return null;
  return `${tgl} ${NAMA_BULAN[bln - 1]} ${y}`;
}

export const ukuranTerbaca = (berkas) => (berkas?.ukuran === null ? '' : formatUkuranBerkas(berkas?.ukuran));

/**
 * Jalur unduhan PDF atau Word satu versi dokumen. Versi selalu dikirim: tanpa `versi` server memberi versi terakhir,
 * yang belum tentu versi yang sedang dilihat. `null` bila dokumen, versi, atau format tidak sah.
 */
export function jalurBerkasArsipPerangkat(dokumenId, versi, format) {
  if (typeof dokumenId !== 'string' || dokumenId === '' || !Number.isInteger(versi) || versi < 1) return null;
  if (format !== 'pdf' && format !== 'word') return null;
  return `${URL_ARSIP_PERANGKAT}/${encodeURIComponent(dokumenId)}/${format}?versi=${versi}`;
}

/** Format yang dapat diunduh dari satu dokumen: berkasnya ada dan versi terkirimnya diketahui. */
export const formatTersedia = (dokumen) => FORMAT_PERANGKAT.filter(
  (f) => dokumen[f.kunci] && jalurBerkasArsipPerangkat(dokumen.dokumen_id, dokumen.versi, f.kunci),
);

export const sasaranDokumen = (d) => `${d.jenis} ${d.mapel} kelas ${d.kelas} semester ${d.semester.label}`;

export const namaCadanganPerangkat = (dokumen, format) => (
  bersihkanNamaBerkas(`v${dokumen.versi}-${dokumen[format]?.nama ?? 'perangkat-ajar'}`)
);

/** Nama dari Content-Disposition bila berekstensi sesuai formatnya; selain itu `null` (nama cadangan dipakai). */
export const namaDariHeaderPerangkat = (format) => {
  const pola = FORMAT_PERANGKAT.find((f) => f.kunci === format)?.pola ?? /\.pdf$/i;
  return (headers) => namaDariDisposition(headers, pola);
};

// 404 tanpa `kode` = rute belum terpasang (server lama); 404 tahun selalu berkode `TIDAK_DITEMUKAN`.
export const ruteBelumAda = (error) => error?.response?.status === 404 && !teks(objek(error.response.data)?.kode);

/** @returns {{ jenis: 'ditolak'|'tahun'|'parameter'|'umum', pesan: string }} */
export function galatDaftarPerangkat(error) {
  const status = error?.response?.status;
  const data = objek(error?.response?.data);
  const dariServer = teksServerAman(data?.message) || teksServerAman(data?.msg);
  if (status === 403) return { jenis: 'ditolak', pesan: dariServer || 'Akses ke Arsip ditolak.' };
  if (status === 404 && teks(data?.kode) === 'TIDAK_DITEMUKAN') {
    return { jenis: 'tahun', pesan: 'Tahun ajaran itu tidak tersedia di Arsip perangkat ajar.' };
  }
  if (status === 400 && teks(data?.kode)) {
    return { jenis: 'parameter', pesan: dariServer || 'Pilihan tahun ajaran tidak sah.' };
  }
  if (!error?.response) {
    return { jenis: 'umum', pesan: 'Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.' };
  }
  return { jenis: 'umum', pesan: dariServer || 'Daftar perangkat ajar gagal dimuat.' };
}

const PESAN_UNDUH_GAGAL = 'Berkas gagal diunduh. Coba lagi.';

/** @param {{ status: number|null, kode: string|null, pesan: string }} info hasil `ekstrakGalatUnduh` */
export function pesanGalatUnduhPerangkat(info) {
  const { status, kode } = info ?? {};
  if (status === 404) return 'Berkas tidak ditemukan. Muat ulang daftar arsip lalu coba lagi.';
  if (status === 502 || kode === 'PENYIMPANAN_GAGAL') {
    return 'Penyimpanan berkas sedang bermasalah. Coba lagi nanti.';
  }
  return teksServerAman(info?.pesan) || PESAN_UNDUH_GAGAL;
}

export const kunciUnduhPerangkat = (dokumen, format) => `perangkat:${dokumen.dokumen_id}:${format}`;
