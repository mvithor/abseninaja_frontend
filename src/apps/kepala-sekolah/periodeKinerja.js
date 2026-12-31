// Periode Kinerja Guru (K3): bulan berjalan, 3 bulan terakhir, semester ini, dan rentang khusus. Semua tanggal menurut
// zona sekolah (hari ini dari `usePenggunaKepsek`) dan berakhir KEMARIN: hari berjalan baru ikut dihitung sesudah tercatat
// dan final. Tanpa React dan tanpa jaringan.
import { adalahYMD, geserHari } from '../agenda-akademik/aturanAgenda.js';

/** Rentang paling lebar (hari, inklusif) untuk peringkat dan tugas-penilaian; sama dengan HARI_RENTANG_KINERJA_MAKS. */
const MAKS_HARI_BAWAAN = 200;
const selisihHariYMD = (dari, sampai) => Math.round((Date.parse(`${sampai}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / 864e5);

export const kemarin = (hariIni) => geserHari(hariIni, -1);

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}/;

/** Tanggal `YYYY-MM-DD` dari jawaban server (tanggal polos atau ISO penuh); null bila tidak sah. */
const tanggalAtauNull = (nilai) => {
  if (typeof nilai !== 'string' || !POLA_TANGGAL.test(nilai)) return null;
  const ymd = nilai.slice(0, 10);
  return adalahYMD(ymd) ? ymd : null;
};

/**
 * Semester aktif dari blok `semester` pada `GET /ringkasan` menjadi `{ mulai, selesai }`. Null bila belum diatur,
 * tanggal kosong atau tidak sah, atau mulai sesudah selesai.
 */
export function bacaSemester(blok) {
  if (blok === null || typeof blok !== 'object' || Array.isArray(blok)) return null;
  if (blok.status === 'belum_diatur') return null;
  const mulai = tanggalAtauNull(blok.tanggal_mulai);
  const selesai = tanggalAtauNull(blok.tanggal_selesai);
  if (!mulai || !selesai || mulai > selesai) return null;
  return { mulai, selesai };
}

/** Mengurangi `n` bulan dari tanggal; hari dipangkas ke akhir bulan tujuan (31 Mei dikurangi 3 bulan: 28 Februari). */
function kurangiBulan(ymd, n) {
  const [tahun, bulan, hari] = ymd.split('-').map(Number);
  const indeks = tahun * 12 + (bulan - 1) - n;
  const t = Math.floor(indeks / 12);
  const b = indeks % 12;
  const akhirBulan = new Date(Date.UTC(t, b + 1, 0)).getUTCDate();
  const dua = (x) => String(x).padStart(2, '0');
  return `${t}-${dua(b + 1)}-${dua(Math.min(hari, akhirBulan))}`;
}

/**
 * Rentang `{ dari, sampai }` per kunci periode, atau null bila periode itu tidak punya rentang (khusus) atau tidak boleh
 * dikirim (semester belum mulai atau belum diatur: server menjawab 400 RENTANG_TIDAK_SAH, jadi tidak pernah dipanggil).
 *  - bulan: tanggal 1 bulan ini sampai kemarin. Pada tanggal 1, `sampai` = hari ini supaya rentang tidak terbalik; server
 *    membatasi sampai kemarin dan menjawab periode kosong.
 *  - tiga-bulan: tanggal yang sama 3 bulan sebelum `sampai` ditambah 1 hari, sampai kemarin.
 *  - semester: `semester.mulai` sampai yang lebih awal antara kemarin dan `semester.selesai`; null bila lebih lebar dari
 *    `maksHari` (bawaan 200), supaya opsinya tidak tampil dan tidak ada kueri nonaktif tanpa pesan.
 */
export function rentangPeriode(kunci, { hariIni, semester = null, maksHari = MAKS_HARI_BAWAAN } = {}) {
  if (!adalahYMD(hariIni)) return null;
  const sampai = kemarin(hariIni);
  if (kunci === 'bulan') {
    const dari = `${hariIni.slice(0, 7)}-01`;
    return { dari, sampai: sampai < dari ? hariIni : sampai };
  }
  if (kunci === 'tiga-bulan') return { dari: geserHari(kurangiBulan(sampai, 3), 1), sampai };
  if (kunci === 'semester') {
    if (!semester) return null;
    const akhir = semester.selesai < sampai ? semester.selesai : sampai;
    if (semester.mulai > akhir || selisihHariYMD(semester.mulai, akhir) + 1 > maksHari) return null;
    return { dari: semester.mulai, sampai: akhir };
  }
  return null;
}

/**
 * Batas hari rentang peringkat: `maks_hari_periode_peringkat` dari /bantuan bila SUDAH ada di cache (tanpa permintaan baru),
 * tidak pernah lebih dari 200 karena validator rentang kode ini (dan kontrol tanggal) memakai 200.
 */
export function maksHariPeriode(jawabanBantuan) {
  const nilai = jawabanBantuan?.data?.angka?.maks_hari_periode_peringkat;
  return Number.isInteger(nilai) && nilai > 0 ? Math.min(nilai, MAKS_HARI_BAWAAN) : MAKS_HARI_BAWAAN;
}

/** Pilihan periode untuk dropdown: `{ kunci, teks }`. Semester ini hanya bila punya rentang yang boleh dikirim. */
export function daftarPeriode({ hariIni, semester = null, maksHari } = {}) {
  return [
    { kunci: 'bulan', teks: 'Bulan berjalan' },
    { kunci: 'tiga-bulan', teks: '3 bulan terakhir' },
    ...(rentangPeriode('semester', { hariIni, semester, maksHari }) ? [{ kunci: 'semester', teks: 'Semester ini' }] : []),
    { kunci: 'khusus', teks: 'Rentang khusus...' },
  ];
}
