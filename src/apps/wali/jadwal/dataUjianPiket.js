// Pembentukan data tab Ujian dan Piket halaman Jadwal Orang Tua. Tanpa React dan tanpa permintaan, supaya bisa dites dengan
// `node --test`. Bentuk respons: /api/v1/mobile/wali-siswa (ujian, piket-kelas).
import { formatTanggal } from '../../../components/wali-mobile/mobileConfig.js';
import { bulanDari, hariKe, isoDari, NAMA_HARI, tambahHari, urutanBulan } from '../kehadiran/dataKehadiran.js';
import { rentangTanggal, tanggalBerikutnya } from './dataJadwal.js';

const daftar = (nilai) => (Array.isArray(nilai) ? nilai : []);
const teks = (nilai) => (typeof nilai === 'string' && nilai.trim() && nilai.trim() !== '-' ? nilai.trim() : null);
const dua = (n) => String(n).padStart(2, '0');

// ─── Penanda server ──────────────────────────────────────────────────────────

export const FITUR_UJIAN = 'wali-ujian-v1';
export const FITUR_PIKET = 'wali-piket-v1';

/** Tab tambahan yang dinyatakan server pada `meta.fitur` jawaban `profile/nama-anak`. */
export const fiturJadwal = (respons) => {
  const fitur = daftar(respons?.meta?.fitur);
  return { ujian: fitur.includes(FITUR_UJIAN), piket: fitur.includes(FITUR_PIKET) };
};

/** Jawaban harus menyebut anak itu; gema `siswa_id`, bila ada, juga harus cocok. */
const milikAnak = (respons, siswaId) => respons?.siswa?.id === siswaId && (!respons.siswa_id || respons.siswa_id === siswaId);

// ─── Ujian ───────────────────────────────────────────────────────────────────

const JENIS = Object.freeze({ ASESMEN_HARIAN: 'Asesmen harian', ASESMEN_SUMATIF: 'Asesmen sumatif', UJIAN_AKHIR: 'Ujian akhir' });

const selisihHari = (dari, ke) => Math.round((Date.parse(`${ke}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / 86_400_000);

/** "Hari ini" (juga bila sedang berlangsung), "Besok", atau "5 hari lagi". */
export const hitungLagi = (tanggal, hariIni) => {
  const n = selisihHari(hariIni, tanggal);
  if (n <= 0) return 'Hari ini';
  return n === 1 ? 'Besok' : `${n} hari lagi`;
};

const bentukUjian = (u) => {
  const mulai = isoDari(u?.tanggal_mulai);
  if (!mulai) return null;
  const akhir = isoDari(u.tanggal_selesai);
  const selesai = akhir && akhir > mulai ? akhir : mulai;
  return {
    id: u.id,
    judul: teks(u.judul) || JENIS[u.jenis] || 'Ujian',
    jenis: JENIS[u.jenis] || null,
    mulai,
    selesai,
    rentang: mulai === selesai ? formatTanggal(mulai, { hari: true }) : rentangTanggal(mulai, selesai),
    perkiraan: u.perkiraan === true,
  };
};

/**
 * Ujian anak terpilih: `akan` (belum selesai, terdekat dulu) dan `lalu` (sudah lewat, terbaru dulu). Null bila jawaban tidak
 * menyebut anak itu, supaya data anak lain tidak pernah tampil.
 */
export const ujianAnak = (respons, siswaId, hariIni) => {
  if (!milikAnak(respons, siswaId)) return null;
  const semua = daftar(respons.ujian).map(bentukUjian).filter(Boolean);
  return {
    akan: semua.filter((u) => u.selesai >= hariIni).sort((a, b) => a.mulai.localeCompare(b.mulai)),
    lalu: semua.filter((u) => u.selesai < hariIni).sort((a, b) => b.mulai.localeCompare(a.mulai)),
  };
};

const akhirPekan = (iso) => hariKe(iso) === 0 || hariKe(iso) === 6;
// Agenda paling panjang yang ditandai di kalender; mencegah tanggal salah ketik membuat putaran panjang.
const HARI_TANDA_MAKS = 62;

/**
 * Tanggal yang ditandai satu ujian: hari kerja dalam rentangnya, ditambah Sabtu bila rentangnya bermula atau berakhir di
 * situ (sekolah enam hari); ujian yang seluruhnya di akhir pekan tetap ditandai.
 */
const tanggalUjian = ({ mulai, selesai }) => {
  const semua = [];
  for (let d = mulai; d <= selesai && semua.length < HARI_TANDA_MAKS; d = tambahHari(d, 1)) semua.push(d);
  if (semua.every(akhirPekan)) return semua;
  return semua.filter((d) => !akhirPekan(d) || (hariKe(d) === 6 && (d === mulai || d === selesai)));
};

/** Sel kalender ujian satu bulan (Senin kolom pertama). `ujian`: judul-judul pada tanggal itu. */
export const kalenderUjian = ({ year, month }, ujian) => {
  const tanda = new Map();
  ujian.forEach((u) => tanggalUjian(u).forEach((d) => tanda.set(d, [...(tanda.get(d) || []), u.judul])));
  const jumlah = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    geser: (hariKe(`${year}-${dua(month)}-01`) + 6) % 7,
    sel: Array.from({ length: jumlah }, (_, i) => {
      const iso = `${year}-${dua(month)}-${dua(i + 1)}`;
      return { iso, tanggal: i + 1, akhirPekan: akhirPekan(iso), ujian: tanda.get(iso) || null };
    }),
  };
};

/** Bulan pertama dan terakhir yang bisa dibuka: mencakup bulan ini dan semua bulan yang punya ujian. */
export const batasBulan = (ujian, hariIni) => {
  const bulan = [hariIni, ...ujian.flatMap((u) => [u.mulai, u.selesai])].map(bulanDari).sort((a, b) => urutanBulan(a) - urutanBulan(b));
  return { awal: bulan[0], akhir: bulan.at(-1) };
};

// ─── Piket ───────────────────────────────────────────────────────────────────

/** Nama hari baku ("Jum'at", "SENIN", "Ahad" ditulis bebas di data sekolah); null bila tidak dikenal. */
const namaBaku = (nama) => {
  const huruf = String(nama ?? '').toLowerCase().replace(/[^a-z]/g, '');
  return NAMA_HARI.find((h) => h.toLowerCase() === (huruf === 'ahad' ? 'minggu' : huruf)) || null;
};

/**
 * Piket kelas anak terpilih. `per_hari` hanya memuat hari yang punya petugas, sudah urut hari. Null bila jawaban tidak
 * menyebut anak itu.
 *
 * `rota`: hari yang punya petugas; `berikutnya`: tanggal terdekat mulai hari ini yang jatuh pada hari piket anak;
 * `terdaftar`: anak punya hari piket; `takLengkap`: ada hari piket anak yang tanggalnya tidak bisa dihitung.
 */
export const piketAnak = (piket, siswaId, hariIni) => {
  if (!milikAnak(piket, siswaId)) return null;
  const milik = new Set(daftar(piket.hari_anak).map(Number));
  const rota = daftar(piket.per_hari)
    .map((h) => ({
      id: Number(h.hari_id),
      nama: namaBaku(h.nama_hari) || teks(h.nama_hari),
      anggota: daftar(h.anggota).map((a) => teks(a?.nama)).filter(Boolean),
      milik: milik.has(Number(h.hari_id)),
    }))
    .filter((h) => h.nama);
  const giliran = rota
    .filter((h) => h.milik && namaBaku(h.nama))
    .map((h) => ({ nama: h.nama, tanggal: tanggalBerikutnya(h.nama, hariIni), anggota: h.anggota }))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  return {
    kelas: teks(piket.kelas?.nama),
    terdaftar: milik.size > 0,
    rota,
    berikutnya: giliran[0] || null,
    takLengkap: giliran.length < milik.size,
  };
};
