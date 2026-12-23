// Pembentukan data halaman Tugas orang tua. Tanpa React dan tanpa permintaan, supaya bisa dites dengan `node --test`.
// Bentuk respons: /api/v1/mobile/wali-siswa/tugas-mapel-anak (daftar dan :id).
import { jenisGalatMobile, PESAN_KEADAAN, pesanMobile, tanggalHariIni } from '../../../components/wali-mobile/mobileConfig.js';
import {
  adalahJalurUnduhAman, adalahUrlWarisanAman, bisaDipratinjau, jenisPratinjau, normalisasiTipeMime,
} from '../../../utils/berkas.js';

/** Batas server untuk satu halaman daftar tugas. */
export const BATAS_DAFTAR = 50;

export const TAB_TUGAS = [
  { kode: '', label: 'Semua' },
  { kode: 'BELUM_KUMPUL', label: 'Belum dikumpulkan' },
  { kode: 'SUDAH_KUMPUL', label: 'Sudah dikumpulkan' },
  { kode: 'TERLAMBAT', label: 'Terlambat' },
  { kode: 'DINILAI', label: 'Dinilai' },
  { kode: 'MELEWATI_DEADLINE', label: 'Melewati batas pengumpulan' },
];

const TAG_STATUS = {
  BELUM_KUMPUL: { kelas: 'telat', ikon: 'jam' },
  SUDAH_KUMPUL: { kelas: 'izin', ikon: 'centang' },
  TERLAMBAT: { kelas: 'telat', ikon: 'jam' },
  DINILAI: { kelas: 'sakit', ikon: 'centang' },
  MELEWATI_DEADLINE: { kelas: 'alpa', ikon: 'awas' },
};

export const KOSONG_TAB = {
  BELUM_KUMPUL: ['centang', 'Tidak ada tugas yang belum dikumpulkan', 'Semua tugas sudah dikumpulkan anak.'],
  SUDAH_KUMPUL: ['berkas', 'Tidak ada tugas yang menunggu nilai', 'Tugas yang sudah dikumpulkan dan belum dinilai muncul di sini.'],
  TERLAMBAT: ['centang', 'Tidak ada tugas yang dikumpulkan terlambat', 'Anak mengumpulkan tugas tepat waktu.'],
  DINILAI: ['nilai', 'Belum ada tugas yang dinilai', 'Nilai muncul di sini setelah guru menilai.'],
  MELEWATI_DEADLINE: ['centang', 'Tidak ada tugas yang melewati batas pengumpulan', 'Tidak ada tugas yang terlewat.'],
};

const ms = (iso) => (iso ? Date.parse(iso) : NaN);

const format = (opsi) => (iso, zona) => {
  const t = ms(iso);
  return Number.isNaN(t) ? '' : new Intl.DateTimeFormat('id-ID', { ...opsi, timeZone: zona || 'Asia/Jakarta' }).format(t);
};

/** "Sel, 22 Des" */
export const tglPendek = format({ weekday: 'short', day: 'numeric', month: 'short' });
const tglPanjang = format({ weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
/** "23.59" */
export const jam = format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** "Selasa, 22 Des 2026, 23.59" */
export const waktuLengkap = (iso, zona) => (tglPanjang(iso, zona) ? `${tglPanjang(iso, zona)}, ${jam(iso, zona)}` : '');
/** "Sel, 22 Des, 23.59" */
export const waktuPendek = (iso, zona) => (tglPendek(iso, zona) ? `${tglPendek(iso, zona)}, ${jam(iso, zona)}` : '');

/** Selisih hari kalender (zona sekolah) dari `dari` ke `ke`; NaN bila salah satunya bukan waktu. */
const selisihHari = (dari, ke, zona) => {
  if (Number.isNaN(dari) || Number.isNaN(ke)) return NaN;
  const hari = (t) => Date.parse(`${tanggalHariIni(zona || 'Asia/Jakarta', new Date(t))}T00:00:00Z`);
  return Math.round((hari(ke) - hari(dari)) / 86_400_000);
};

/** Batas terlambat yang masih terbuka, atau null. */
export const terlambatTerbuka = (t, sekarang) => (t?.allow_late && ms(t.late_until) >= sekarang ? t.late_until : null);
const lewatTenggat = (t, sekarang) => ms(t.due_at) < sekarang;

const tagStatus = (t) => {
  const tab = TAB_TUGAS.find((s) => s.kode && s.kode === t.status_pengumpulan);
  return { ...(TAG_STATUS[t.status_pengumpulan] || { kelas: '', ikon: null }), teks: tab?.label || t.status_pengumpulan_label || '-' };
};

const tagHitungMundur = (t, sekarang, zona) => {
  if (t.status_pengumpulan !== 'BELUM_KUMPUL') return null;
  if (lewatTenggat(t, sekarang)) return { kelas: 'telat', ikon: 'jam', teks: 'Lewat tenggat' };
  const n = selisihHari(sekarang, ms(t.due_at), zona);
  if (Number.isNaN(n)) return null;
  if (n <= 1) return { kelas: 'telat', ikon: 'jam', teks: n <= 0 ? 'Hari ini' : 'Besok' };
  return { kelas: 'next', ikon: null, teks: `${n} hari lagi` };
};

const tagNilai = (t) => {
  const nilai = t.pengumpulan?.score;
  if (nilai == null) return null;
  return t.kkm != null && nilai < t.kkm
    ? { kelas: 'telat', ikon: 'awas', teks: `Nilai ${nilai}, di bawah KKTP` }
    : { kelas: 'hadir', ikon: null, teks: `Nilai ${nilai}` };
};

export const tagTugas = (t, sekarang, zona) => [tagStatus(t), tagHitungMundur(t, sekarang, zona), tagNilai(t)].filter(Boolean);

const URUTAN = { MELEWATI_DEADLINE: 0, BELUM_KUMPUL: 1, DINILAI: 3 };
const urutan = (t) => URUTAN[t.status_pengumpulan] ?? 2;

/** Terlewat dan belum dikumpulkan paling atas (tenggat terdekat dulu), lalu sudah dikumpulkan dan dinilai (terbaru dulu). */
export const urutTugas = (daftar) => [...daftar].sort((a, b) => {
  const beda = urutan(a) - urutan(b);
  if (beda) return beda;
  const selisih = (ms(a.due_at) || 0) - (ms(b.due_at) || 0);
  return urutan(a) <= 1 ? selisih : -selisih;
});

export const cariTugas = (daftar, cari) => {
  const q = String(cari || '').trim().toLowerCase();
  if (!q) return daftar;
  return daftar.filter((t) => `${t.judul || ''} ${t.offering?.mata_pelajaran || ''}`.toLowerCase().includes(q));
};

export const jumlahPerTab = (daftar) => daftar.reduce(
  (n, t) => ({ ...n, [t.status_pengumpulan]: (n[t.status_pengumpulan] || 0) + 1 }),
  { '': daftar.length },
);

/** Tugas yang masih perlu dikumpulkan anak (belum dikumpulkan atau melewati batas). */
export const perluDikumpulkan = (daftar) => daftar.filter((t) => urutan(t) <= 1).length;

/**
 * Keterangan pemilih anak dari daftar yang sudah dimuat. Yang dihitung "perlu dikumpulkan" hanya BELUM_KUMPUL, sama dengan
 * ringkasan server; yang sudah ditutup disebut tersendiri. `terpotong`: daftarnya belum semua, jadi angkanya diberi "+".
 */
export const ketDaftarTugas = (daftar, terpotong = false) => {
  const { BELUM_KUMPUL: belum = 0, MELEWATI_DEADLINE: lewat = 0 } = jumlahPerTab(daftar);
  const tanda = terpotong ? '+' : '';
  if (belum || (terpotong && !lewat)) return `${belum}${tanda} perlu dikumpulkan`;
  return lewat ? `${lewat}${tanda} melewati batas` : 'Semua terkumpul';
};

/** Keterangan dari ringkasan server saja; ringkasan tidak tahu soal tugas yang sudah ditutup. */
export const ketRingkasTugas = (tertunda) => (tertunda ? `${tertunda} perlu dikumpulkan` : 'Tidak ada yang tertunda');

export const ikonCara = (mode) => ({ LINK: 'tautan', TEXT: 'orang' })[mode] || 'berkas';

/** Kalimat bagian "Pengumpulan anak" selama belum ada kiriman. */
export const teksBelumKumpul = (t, sekarang, zona) => {
  const offline = t.submission_mode === 'TEXT';
  const batas = lewatTenggat(t, sekarang) && terlambatTerbuka(t, sekarang);
  const dasar = offline ? 'Tugas ini dikumpulkan langsung ke guru. Guru yang mencatat pengumpulannya.' : 'Anak belum mengumpulkan tugas ini.';
  return batas ? `${dasar} Masih bisa ${offline ? 'diserahkan' : 'dikumpulkan'} terlambat sampai ${waktuLengkap(batas, zona)}.` : dasar;
};

export const sudahKirim = (t) => Boolean(t.pengumpulan?.submitted_at);
export const statusSelesai = (t) => ['SUDAH_KUMPUL', 'TERLAMBAT', 'DINILAI'].includes(t.status_pengumpulan);

export const teksTerlambat = (t, zona) => {
  const n = selisihHari(ms(t.due_at), ms(t.pengumpulan?.submitted_at), zona);
  return n > 0 ? `Terlambat ${n} hari` : 'Terlambat';
};

/** Peringatan di halaman rincian, atau null. */
export const peringatanTugas = (t, sekarang, zona) => {
  if (t.status_pengumpulan === 'MELEWATI_DEADLINE') {
    return { ikon: 'awas', judul: 'Melewati batas pengumpulan', teks: 'Tenggat sudah lewat. Hubungi guru mata pelajaran untuk kemungkinan pengumpulan susulan.' };
  }
  if (t.status_pengumpulan !== 'BELUM_KUMPUL') return null;
  const offline = t.submission_mode === 'TEXT';
  if (lewatTenggat(t, sekarang)) {
    const batas = terlambatTerbuka(t, sekarang);
    return batas && { ikon: 'awas', judul: 'Melewati tenggat', teks: `Masih bisa ${offline ? 'diserahkan' : 'dikumpulkan'} terlambat sampai ${waktuLengkap(batas, zona)}.` };
  }
  const n = selisihHari(sekarang, ms(t.due_at), zona);
  if (!(n <= 1)) return null;
  return {
    ikon: 'jam',
    judul: `Tenggat ${n <= 0 ? 'hari ini' : 'besok'} pukul ${jam(t.due_at, zona)}`,
    teks: offline ? 'Tugas ini diserahkan langsung ke guru.' : 'Anak mengumpulkan lewat akun murid.',
  };
};

/** Tiga langkah perkembangan: diberikan, dikumpulkan, dinilai. `keadaan`: done, cur, warn, todo. */
export const langkahTugas = (t, zona) => {
  const selesai = statusSelesai(t);
  const dinilai = t.status_pengumpulan === 'DINILAI';
  let kumpul;
  if (selesai && sudahKirim(t)) {
    kumpul = { keadaan: 'done', ket: `${tglPendek(t.pengumpulan.submitted_at, zona)}, ${t.pengumpulan.is_late ? 'terlambat' : 'tepat waktu'}` };
  } else if (selesai) {
    kumpul = { keadaan: 'done', ket: t.submission_mode === 'TEXT' ? 'Langsung ke guru' : 'Tidak lewat aplikasi' };
  } else if (t.status_pengumpulan === 'MELEWATI_DEADLINE') {
    kumpul = { keadaan: 'warn', ket: `Belum. Tenggat lewat ${tglPendek(t.due_at, zona)}` };
  } else {
    kumpul = { keadaan: 'cur', ket: `Belum. Tenggat ${tglPendek(t.due_at, zona)}` };
  }
  let nilai = { keadaan: selesai ? 'cur' : 'todo', ket: selesai ? 'Menunggu guru' : 'Setelah dikumpulkan' };
  if (dinilai) {
    const skor = t.pengumpulan?.score;
    nilai = { keadaan: 'done', ket: [tglPendek(t.pengumpulan?.graded_at, zona), skor != null && `nilai ${skor}`].filter(Boolean).join(', ') };
  }
  return [
    { keadaan: 'done', judul: 'Diberikan', ket: tglPendek(t.publish_at, zona) },
    { ...kumpul, judul: 'Dikumpulkan' },
    { ...nilai, judul: 'Dinilai' },
  ];
};

const ukuranBerkas = (b) => {
  const n = Number(b);
  if (!(n > 0)) return '';
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
};

const TIPE_AKHIRAN = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const LABEL_JENIS = { gambar: 'Gambar', pdf: 'PDF', lain: 'Berkas' };

/**
 * Lampiran guru atau jawaban anak menjadi satu bentuk. Berkas terkontrol (`berkas.unduh`) diambil dengan token pemantauan;
 * berkas lama memakai `file_url`. Alamat selain http/https tidak pernah dijadikan tautan.
 */
export const berkasTugas = (l) => {
  if (l.type === 'LINK' || (!l.file_url && !l.berkas && l.link_url)) {
    const url = adalahUrlWarisanAman(l.link_url) ? l.link_url.trim() : null;
    return { id: l.id, jenis: 'tautan', nama: String(l.link_url || '').replace(/^https?:\/\//, ''), url, ket: 'Tautan' };
  }
  const nama = l.file_name || l.berkas?.nama || 'Berkas';
  const privat = l.berkas && adalahJalurUnduhAman(l.berkas.unduh) ? { ...l.berkas, nama } : null;
  const url = !privat && adalahUrlWarisanAman(l.file_url) ? l.file_url.trim() : null;
  const tipe = normalisasiTipeMime(privat?.tipe || l.mime_type) || TIPE_AKHIRAN[nama.split('.').pop().toLowerCase()] || '';
  const jenis = bisaDipratinjau(tipe) ? jenisPratinjau(tipe) : 'lain';
  const ukuran = ukuranBerkas(privat?.ukuran ?? l.file_size);
  return { id: l.id, jenis, nama, url, privat, ket: [LABEL_JENIS[jenis], ukuran].filter(Boolean).join(' · ') };
};

const stempelIcs = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const teksIcs = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');

/** Berkas kalender berisi satu acara: tenggat tugas. */
export const icsTenggat = (t, sekarang) => [
  'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Abseninaja//Portal Wali//ID', 'BEGIN:VEVENT',
  `UID:tugas-${t.id}@abseninaja`, `DTSTAMP:${stempelIcs(sekarang)}`, `DTSTART:${stempelIcs(t.due_at)}`, `DTEND:${stempelIcs(t.due_at)}`,
  `SUMMARY:${teksIcs(`Tenggat tugas: ${t.judul}`)}`, `DESCRIPTION:${teksIcs(t.offering?.mata_pelajaran)}`,
  'END:VEVENT', 'END:VCALENDAR', '',
].join('\r\n');

/** Judul, pesan, dan boleh tidaknya dicoba lagi untuk rincian yang gagal. */
export const galatRincian = (err) => {
  if (err?.response?.status === 404) return { judul: 'Tugas tidak ditemukan', pesan: 'Tugas ini tidak tersedia untuk anak yang dipilih.', ulang: false };
  const jenis = jenisGalatMobile(err);
  if (PESAN_KEADAAN[jenis]) return { judul: 'Rincian tugas belum bisa ditampilkan', pesan: PESAN_KEADAAN[jenis], ulang: false };
  // Galat buatan sendiri (data bukan milik anak yang diminta) membawa pesannya.
  const pesan = !err?.response && !err?.request && err?.message ? err.message : pesanMobile(err, 'Data gagal dimuat.');
  return { judul: 'Rincian tugas belum bisa dimuat', pesan, ulang: true };
};

export const inisial = (nama) => String(nama || '').trim().split(/\s+/).slice(0, 2).map((k) => k[0] || '').join('').toUpperCase();
