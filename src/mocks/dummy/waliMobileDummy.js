// Mock API mobile wali (PRD Frontend Mobile Wali §7). Hanya mode development.
//
// Data dibangkitkan secara deterministik dari id anak + tanggal, sehingga rekap, riwayat, dan jadwal
// saling konsisten. Yang bisa berubah (notifikasi dibaca, profil wali, pengajuan izin) disimpan di memori
// + localStorage. Akun:
//   wali@  → 2 anak; wali utama anak pertama saja (anak kedua: bukan wali utama).
//   wali2@ → 1 anak; BUKAN wali utama (untuk mencoba keadaan "khusus wali utama").

import { MOBILE_API, MOBILE_AUTH } from 'src/components/wali-mobile/mobileConfig';
import { buatTokenDummy, cariAkunDummy, PASSWORD_DUMMY } from './akunDummy';
import { KELAS, SISWA } from './bkDummy';
import { GURU } from './dbDummy';
import { gagal, ok } from './dokumenDummy';
import { ID_ANAK_DUMMY } from './waliDummy';

const TZ = 'Asia/Jakarta';
const SEKOLAH = { id: 8, nama: 'SMK Negeri 1 Natar (Dummy)' };
const SEMESTER = { id: '00000000-0000-4000-8000-00000000a001', semester: 'ganjil', tahun_ajaran: '2026/2027' };
const TAHUN_AJARAN = { id: '00000000-0000-4000-8000-00000000a0a1', tahun_ajaran: '2026/2027' };
const AWAL_SEMESTER = '2026-07-13';
const STORAGE_KEY = 'abseninaja_dummy_wali_mobile_v1';
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_AKTIF = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

const pesan = (status, message) => ({ status, data: { message } });
const id = (awalan, n) => `00000000-0000-4000-8000-${awalan}${String(n).padStart(12 - awalan.length, '0')}`;

// ─── Waktu (zona sekolah) ────────────────────────────────────────────────────

const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const menitSekarang = () => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':');
  return Number(h) * 60 + Number(m);
};
const hariDari = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};
const tambahHari = (s, n) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const dmy = (s, pemisah = '-') => s.split('-').reverse().join(pemisah);
const jamKeMenit = (j) => {
  const [h, m] = j.split(':').map(Number);
  return h * 60 + m;
};

// Hash kecil deterministik (FNV-1a) → [0, 1).
const acak = (...bagian) => {
  let h = 2166136261;
  for (const c of bagian.join('|')) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
};

// ─── Anak & akun ─────────────────────────────────────────────────────────────

const infoAnak = (sid) => {
  const s = SISWA.find((x) => x.id === sid);
  const kelas = KELAS.find((k) => k.id === s?.kelas_id);
  return { id: sid, nama: s?.nama || 'Siswa', nis: s?.nis || null, kelas: kelas?.nama || null, kelas_id: kelas?.id || null, ekskul: s?.ekskul?.daftar || [] };
};

/** Anak tertaut + status wali utama. */
const anakAkun = (akun) => {
  if (akun?.role !== 'wali siswa') return null;
  const ids = ID_ANAK_DUMMY.slice(0, akun.jumlahAnak || ID_ANAK_DUMMY.length);
  return ids.map((sid, i) => ({ ...infoAnak(sid), utama: akun.email === 'wali@dummy.abseninaja.id' && i === 0 }));
};

const HUBUNGAN = { 'wali@dummy.abseninaja.id': 'Ayah', 'wali2@dummy.abseninaja.id': 'Ibu' };

// ─── State yang bisa berubah ─────────────────────────────────────────────────

let cache = null;
const ambil = () => {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    cache = null;
  }
  if (!cache) cache = { dibaca: {}, semuaDibacaSebelum: {}, profil: {}, izin: [] };
  return cache;
};
const simpan = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // abaikan
  }
};
export const resetWaliMobile = () => {
  cache = null;
  localStorage.removeItem(STORAGE_KEY);
};

// ─── Kehadiran ───────────────────────────────────────────────────────────────

const statusHarian = (sid, tanggal) => {
  const r = acak(sid, tanggal);
  if (r < 0.84) return { status: 'Hadir', keterangan: null };
  if (r < 0.91) return { status: 'Terlambat', keterangan: `07:${String(5 + Math.floor(r * 100) % 25).padStart(2, '0')}:00` };
  if (r < 0.945) return { status: 'Izin', keterangan: 'Acara keluarga' };
  if (r < 0.98) return { status: 'Sakit', keterangan: 'Demam' };
  return { status: 'Tanpa Keterangan', keterangan: null };
};

/** Hari sekolah (Senin–Jumat) dari awal semester s.d. KEMARIN, terbaru dulu. */
const hariSekolah = () => {
  const hasil = [];
  const hariIniStr = ymd(new Date());
  for (let t = tambahHari(hariIniStr, -1); t >= AWAL_SEMESTER; t = tambahHari(t, -1)) {
    const h = hariDari(t);
    if (h >= 1 && h <= 5) hasil.push(t);
  }
  return hasil;
};

const statusHariIni = (anak, i) => {
  const tgl = ymd(new Date());
  const h = hariDari(tgl);
  const base = { siswa_id: anak.id, nama: anak.nama, kelas: anak.kelas, tanggal: dmy(tgl, '/'), jam_masuk: null, jam_pulang: null };
  if (h === 0 || h === 6) return { ...base, label: 'Libur', code: null };
  const menit = menitSekarang();
  if (menit < 6 * 60 + 30) return { ...base, label: 'Belum Absen', code: null };
  if (i === 1) return { ...base, jam_masuk: '07.12', label: 'Terlambat', code: 'T', ...(menit >= 15 * 60 ? { jam_pulang: '15.08' } : {}) };
  if (menit >= 15 * 60) return { ...base, jam_masuk: '06.52', jam_pulang: '15.10', label: 'Pulang', code: 'H' };
  return { ...base, jam_masuk: '06.52', label: 'Masuk', code: 'H' };
};

// ─── Jadwal ──────────────────────────────────────────────────────────────────

const MAPEL_KELAS = {
  TKJ: ['Matematika', 'Bahasa Indonesia', 'Komputer dan Jaringan Dasar', 'Informatika', 'Bahasa Inggris', 'PJOK', 'Pendidikan Agama Islam', 'Sejarah'],
  RPL: ['Matematika', 'Pemrograman Web', 'Basis Data', 'Bahasa Indonesia', 'Bahasa Inggris', 'PJOK', 'Pendidikan Pancasila', 'Informatika'],
};
const mapelUntuk = (kelas) => MAPEL_KELAS[String(kelas).includes('RPL') ? 'RPL' : 'TKJ'];
const guruUntuk = (mapel) => {
  const i = Math.floor(acak('guru', mapel) * GURU.length);
  return { id: GURU[i].id, nama: GURU[i].nama };
};

// Blok jam per hari: 3 blok KBM dipisah istirahat. Jumat lebih pendek.
const SLOT = [
  ['07:00:00', '08:30:00', 2],
  ['08:30:00', '10:00:00', 2],
  ['10:00:00', '10:20:00', 0], // istirahat
  ['10:20:00', '11:50:00', 2],
  ['12:30:00', '14:00:00', 2],
];

const templateHari = (kelas, hari) => {
  const idx = HARI_AKTIF.indexOf(hari);
  if (idx < 0) return [];
  const mapel = mapelUntuk(kelas);
  const slot = hari === 'Jumat' ? SLOT.slice(0, 4) : SLOT;
  let k = 0;
  return slot.map(([mulai, selesai, ukuran], j) => {
    if (!ukuran) return { kategori: 'ISTIRAHAT', mulai, selesai, ukuran: 1, j };
    const nama = mapel[(idx * 3 + k++) % mapel.length];
    return { kategori: 'KBM', nama, mulai, selesai, ukuran, j, guru: guruUntuk(nama) };
  });
};

const blokHariIni = (anak, denganStatus) => {
  const hari = HARI[hariDari(ymd(new Date()))];
  const menit = menitSekarang();
  const st = statusHariIni(anak, anak.urutan || 0);
  return templateHari(anak.kelas, hari).map((b) => {
    const awal = jamKeMenit(b.mulai);
    const akhir = jamKeMenit(b.selesai);
    const jid = id('b', `${anak.kelas_id}${HARI_AKTIF.indexOf(hari)}${b.j}`);
    const global = { jam_masuk: st.jam_masuk, jam_pulang: st.jam_pulang, label: st.label, code: st.code };
    if (b.kategori === 'ISTIRAHAT') {
      return { id: jid, mata_pelajaran: 'Istirahat', nama_mapel: 'Istirahat', waktu: `${b.mulai.slice(0, 5)} - ${b.selesai.slice(0, 5)}`, jam_mulai: b.mulai, jam_selesai: b.selesai, kelas: anak.kelas, block_size: 1, jadwal_ids: [jid], kategori: 'ISTIRAHAT', kategori_nama: 'Istirahat', guru_pegawai_id: null, nama_guru: null, badge: { code: 'ISTIRAHAT', text: 'Istirahat' }, blocked_by_perizinan: false, blocked_reason: null, status_kehadiran_siswa: menit >= awal ? st.label : null, status_kehadiran_siswa_code: menit >= awal ? st.code : null, status_kehadiran_source: 'GLOBAL', absensi_global: global };
    }
    // Satu mapel "diliburkan" karena guru izin, untuk mencoba blocked_by_perizinan.
    const diliburkan = acak(anak.id, ymd(new Date()), b.j) < 0.12;
    const selesai = menit >= akhir;
    const berlangsung = menit >= awal && menit < akhir;
    const segera = !selesai && !berlangsung && awal - menit <= 30;
    const hadir = selesai && !diliburkan && st.code && ['H', 'T'].includes(st.code);
    const badge = diliburkan
      ? { code: 'DILIBURKAN', text: 'Guru berhalangan' }
      : berlangsung
        ? { code: 'BERLANGSUNG', text: 'Berlangsung' }
        : segera
          ? { code: 'SEGERA', text: 'Segera' }
          : selesai
            ? denganStatus === 'today' && hadir
              ? { code: 'HADIR', text: 'Hadir' }
              : { code: 'SELESAI', text: 'Selesai' }
            : null;
    return {
      id: jid,
      mata_pelajaran: b.nama,
      nama_mapel: b.nama,
      waktu: `${b.mulai.slice(0, 5)} - ${b.selesai.slice(0, 5)}`,
      jam_mulai: b.mulai,
      jam_selesai: b.selesai,
      kelas: anak.kelas,
      block_size: b.ukuran,
      jadwal_ids: [jid, `${jid.slice(0, -1)}9`],
      kategori: 'KBM',
      kategori_nama: 'KBM',
      guru_pegawai_id: b.guru.id,
      nama_guru: b.guru.nama,
      guru_profil_url: null,
      hari,
      badge,
      blocked_by_perizinan: diliburkan,
      blocked_reason: diliburkan ? 'Guru sedang izin' : null,
      status_kehadiran_siswa: diliburkan ? null : hadir ? 'Hadir' : null,
      status_kehadiran_siswa_code: diliburkan ? null : hadir ? 'H' : null,
      status_kehadiran_source: diliburkan ? 'BLOCKED_BY_LEAVE' : 'MAPEL',
      absensi_status_id: hadir ? 1 : null,
      absensi_status_nama: hadir ? 'Hadir' : null,
      absensi_catatan: null,
      absensi_global: global,
    };
  });
};

// ─── Tugas & nilai ───────────────────────────────────────────────────────────

const TUGAS_SEED = [
  ['Latihan Soal Persamaan Linear', 'Matematika', 'FILE', 3, 'BELUM_KUMPUL', 'HARIAN'],
  ['Membuat Topologi Jaringan Sederhana', 'Komputer dan Jaringan Dasar', 'MIXED', 6, 'BELUM_KUMPUL', 'PROYEK'],
  ['Teks Eksplanasi Fenomena Alam', 'Bahasa Indonesia', 'TEXT', -2, 'MELEWATI_DEADLINE', 'HARIAN'],
  ['Descriptive Text: My Hometown', 'Bahasa Inggris', 'LINK', -4, 'SUDAH_KUMPUL', 'HARIAN'],
  ['Kuis Algoritma Dasar', 'Informatika', 'FILE', -6, 'DINILAI', 'HARIAN'],
  ['Laporan Praktik Crimping Kabel', 'Komputer dan Jaringan Dasar', 'FILE', -9, 'TERLAMBAT', 'HARIAN'],
  ['Rangkuman Sejarah Kemerdekaan', 'Sejarah', 'FILE', -12, 'DINILAI', 'HARIAN'],
  ['Tes Kebugaran Jasmani (Video)', 'PJOK', 'LINK', -15, 'DINILAI', 'HARIAN'],
  ['Ringkasan Bab Akhlak Terpuji', 'Pendidikan Agama Islam', 'FILE', -20, 'DINILAI', 'HARIAN'],
  ['Remedial PTS Matematika', 'Matematika', 'FILE', -25, 'DINILAI', 'PTS'],
  ['Presentasi Kelompok: Internet Sehat', 'Informatika', 'MIXED', -30, 'DINILAI', 'PROYEK'],
];
const LABEL_MODE = { FILE: 'Upload File', LINK: 'Link', MIXED: 'Campuran', TEXT: 'Offline' };
const LABEL_STATUS = { BELUM_KUMPUL: 'Belum Dikumpulkan', SUDAH_KUMPUL: 'Sudah Dikumpulkan', TERLAMBAT: 'Terlambat', DINILAI: 'Dinilai', MELEWATI_DEADLINE: 'Melewati Tenggat' };
const LABEL_KATEGORI = { HARIAN: 'Harian', PTS: 'PTS Susulan', PAS: 'PAS Susulan', PROYEK: 'Proyek' };

const daftarTugas = (anak) => {
  const sekarang = new Date();
  return TUGAS_SEED.map(([judul, mapel, mode, hari, status, kategori], i) => {
    const due = new Date(sekarang.getTime() + hari * 86400000);
    due.setUTCHours(16, 59, 0, 0);
    const kumpul = ['SUDAH_KUMPUL', 'TERLAMBAT', 'DINILAI'].includes(status);
    const submitted = new Date(due.getTime() - (status === 'TERLAMBAT' ? -86400000 : 2 * 86400000));
    const score = status === 'DINILAI' ? 70 + Math.round(acak(anak.id, judul) * 28) : null;
    return {
      id: id('c', i + 1),
      judul,
      submission_mode: mode,
      submission_mode_label: LABEL_MODE[mode],
      max_score: 100,
      kkm: 75,
      due_at: due.toISOString(),
      publish_at: new Date(due.getTime() - 7 * 86400000).toISOString(),
      allow_late: i % 3 !== 0,
      late_until: i % 3 !== 0 ? new Date(due.getTime() + 2 * 86400000).toISOString() : null,
      is_overdue: hari < 0,
      offering: { kelas: anak.kelas, mata_pelajaran: mapel },
      mata_pelajaran_id: id('d', mapelUntuk(anak.kelas).indexOf(mapel) + 1),
      guru: { nama: guruUntuk(mapel).nama },
      status_pengumpulan: status,
      status_pengumpulan_label: LABEL_STATUS[status],
      kategori,
      pengumpulan: kumpul
        ? { id: id('e', i + 1), submitted_at: submitted.toISOString(), is_late: status === 'TERLAMBAT', score, graded_at: score != null ? new Date(submitted.getTime() + 86400000).toISOString() : null }
        : null,
    };
  });
};

const detailTugas = (t, anak) => ({
  ...t,
  instruksi: `Kerjakan tugas "${t.judul}" sesuai materi di kelas. Tuliskan nama dan kelas di bagian atas lembar jawaban, lalu kumpulkan sebelum tenggat.`,
  jenis_tugas: t.judul.includes('Kelompok') ? 'KELOMPOK' : 'INDIVIDU',
  jenis_tugas_label: t.judul.includes('Kelompok') ? 'Kelompok' : 'Individu',
  kategori_tugas: t.kategori,
  kategori_tugas_label: LABEL_KATEGORI[t.kategori],
  jenis_soal: 'URAIAN_BEBAS',
  jenis_soal_label: 'Uraian Bebas',
  lampiran_guru: [
    { id: id('f', 1), type: 'FILE', file_url: '#', file_name: 'lembar-tugas.pdf', mime_type: 'application/pdf', file_size: 120344, link_url: null, created_at: t.publish_at },
    ...(t.submission_mode === 'LINK' || t.submission_mode === 'MIXED'
      ? [{ id: id('f', 2), type: 'LINK', file_url: null, file_name: null, mime_type: null, file_size: null, link_url: 'https://contoh.sekolah.sch.id/materi', created_at: t.publish_at }]
      : []),
  ],
  pengumpulan: t.pengumpulan
    ? {
        ...t.pengumpulan,
        jawaban_text: null,
        jawaban_link: t.submission_mode === 'LINK' ? 'https://drive.google.com/contoh-jawaban' : null,
        feedback: t.pengumpulan.score != null ? (t.pengumpulan.score >= 85 ? 'Sangat baik, pertahankan.' : 'Cukup baik. Perhatikan kembali langkah pengerjaan.') : null,
        created_at: t.pengumpulan.submitted_at,
        lampiran: t.submission_mode === 'LINK' ? [] : [{ id: id('a', 1), file_url: '#', file_name: `jawaban-${anak.nama.split(' ')[0].toLowerCase()}.jpg`, mime_type: 'image/jpeg', file_size: 540221, created_at: t.pengumpulan.submitted_at }],
      }
    : null,
});

const MAKS_POSISI = { TUGAS_HARIAN: 4, PRAKTIK: 3, TES_LISAN: 2, TES_TERTULIS: 3 };

// ─── Ekskul & prestasi ───────────────────────────────────────────────────────

const EKSKUL = [
  { nama: 'Paskibra', desk: 'Latihan baris-berbaris dan kepemimpinan setiap Rabu dan Sabtu.', jadwal: [['Rabu', '15:30:00', '17:00:00'], ['Sabtu', '07:30:00', '10:00:00']] },
  { nama: 'Futsal', desk: 'Latihan teknik dan pertandingan persahabatan.', jadwal: [['Selasa', '15:30:00', '17:00:00']] },
  { nama: 'Pramuka', desk: 'Ekskul wajib kelas X. Kegiatan kepramukaan dan perkemahan.', jadwal: [['Jumat', '14:00:00', '16:00:00']] },
  { nama: 'Robotik', desk: 'Merakit dan memprogram robot sederhana untuk lomba.', jadwal: [['Kamis', '15:30:00', '17:30:00']] },
  { nama: 'Rohis', desk: 'Kajian keislaman dan kegiatan sosial.', jadwal: [['Jumat', '11:30:00', '12:30:00']] },
].map((e, i) => ({ ...e, id: id('e0', i + 1), pembina: [GURU[(i * 3) % GURU.length].nama, GURU[(i * 3 + 1) % GURU.length].nama] }));

const PRESTASI = [
  { nama: 'Juara 1 Lomba Kompetensi Siswa (IT Network)', sifat: 'AKADEMIK', bidang: 'Jaringan Komputer', tingkat: 'Kabupaten', peringkat: 'Juara 1', penyelenggara: 'Dinas Pendidikan', lokasi: 'Bandar Lampung', tanggal: '2026-10-12', ekskul: null },
  { nama: 'Finalis Olimpiade Matematika', sifat: 'AKADEMIK', bidang: 'Matematika', tingkat: 'Provinsi', peringkat: 'Finalis', penyelenggara: 'Universitas Lampung', lokasi: 'Bandar Lampung', tanggal: '2026-09-03', ekskul: null },
  { nama: 'Juara 2 Lomba Baris-Berbaris', sifat: 'NON_AKADEMIK', bidang: 'Kepemimpinan', tingkat: 'Kabupaten', peringkat: 'Juara 2', penyelenggara: 'Kodim 0421', lokasi: 'Natar', tanggal: '2026-08-17', ekskul: 'Paskibra' },
];

const bentukPrestasi = (p, i, anak, detail = false) => {
  const ek = EKSKUL.find((e) => e.nama === p.ekskul);
  const anggota = [{ siswa_id: anak.id, nama_siswa: anak.nama, foto_profil: null }, ...(p.ekskul ? [{ siswa_id: id('s', 91), nama_siswa: 'Dewi Lestari', foto_profil: null }, { siswa_id: id('s', 92), nama_siswa: 'Rizky Ramadhan', foto_profil: null }] : [])];
  return {
    ...(detail ? { type: 'siswa' } : {}),
    id: id('p', i + 1),
    nama_prestasi: p.nama,
    jenis_peserta: p.ekskul ? 'KELOMPOK' : 'INDIVIDU',
    kategori_sifat: p.sifat,
    kategori_bidang: p.bidang,
    tingkat: p.tingkat,
    peringkat: p.peringkat,
    penyelenggara: p.penyelenggara,
    ...(detail ? { lokasi: p.lokasi } : {}),
    deskripsi: i === 0 ? 'Mewakili sekolah pada cabang IT Network Systems Administration.' : '',
    semester_ajaran_id: SEMESTER.id,
    foto_kegiatan_url: '',
    tanggal_pencapaian: p.tanggal,
    link_berita: i === 0 ? 'https://contoh.sekolah.sch.id/berita/lks-2026' : '',
    bukti_sertifikat_url: '',
    ekskul: ek ? { id: ek.id, nama_ekskul: ek.nama } : null,
    anggota_total: anggota.length,
    ...(detail ? { anggota } : { anggota_preview: anggota.slice(0, 3) }),
    created_at: `${p.tanggal}T02:10:00.000Z`,
  };
};

// ─── Notifikasi ──────────────────────────────────────────────────────────────

const daftarNotif = (akun, anak) => {
  const st = ambil();
  const tugas = daftarTugas(anak[0]);
  const sekarang = Date.now();
  const item = [];
  tugas.slice(0, 6).forEach((t, i) => {
    item.push({ type: 'TASK', label: 'Tugas', business_category: 'tugas_baru', title: `Tugas baru: ${t.offering.mata_pelajaran}`, short: t.judul, long: `Tugas baru dari ${t.guru.nama}. Tenggat ${new Date(t.due_at).toLocaleDateString('id-ID', { dateStyle: 'long' })}.`, deeplink: `abseninaja://wali/tugas/${t.id}`, template_key: 'tugas_published', jam: 3 + i * 26 });
  });
  item.push({ type: 'TASK', label: 'Nilai', business_category: 'tugas_dinilai', title: 'Tugas sudah dinilai', short: 'Kuis Algoritma Dasar', long: 'Nilai tugas Kuis Algoritma Dasar sudah keluar.', deeplink: `abseninaja://wali/tugas/${tugas[4].id}`, template_key: 'tugas_graded', jam: 30 });
  const info = [
    ['Rapat orang tua kelas X', 'Sabtu, 13 Desember 2026 pukul 09.00 di aula sekolah.', 'Pertemuan membahas hasil PTS dan rencana kegiatan semester genap. Mohon kehadiran Bapak/Ibu.', 5],
    ['Libur akhir semester', 'Libur mulai 22 Desember 2026.', 'Kegiatan belajar dimulai kembali 5 Januari 2027.', 50],
    [`${anak[0].nama.split(' ')[0]} terlambat hari ini`, 'Absen masuk pukul 07.12.', 'Mohon bantu anak berangkat lebih awal.', 74],
    ['Pembayaran kegiatan study tour', 'Batas akhir 20 Desember 2026.', 'Informasi lengkap dapat ditanyakan ke wali kelas.', 120],
    ['Jadwal PAS semester ganjil', 'PAS dimulai 8 Desember 2026.', 'Jadwal lengkap tersedia di wali kelas masing-masing.', 200],
  ];
  info.forEach(([title, short, long, jam]) => item.push({ type: 'INFO', label: 'Informasi', business_category: 'pengumuman', title, short, long, deeplink: null, template_key: 'pengumuman', jam }));
  for (let i = 0; i < 16; i += 1) {
    item.push({ type: 'INFO', label: 'Kehadiran', business_category: 'absensi', title: `${anak[0].nama.split(' ')[0]} sudah absen masuk`, short: 'Absen masuk pukul 06.5' + (i % 10), long: 'Absensi masuk tercatat di sekolah.', deeplink: null, template_key: 'absen_masuk', jam: 220 + i * 24 });
  }
  const batasBaca = st.semuaDibacaSebelum[akun.email] || 0;
  return item
    .sort((a, b) => a.jam - b.jam)
    .map((n, i) => {
      const nid = 1000 + item.length - i;
      const created = new Date(sekarang - n.jam * 3600000).toISOString();
      const dibaca = st.dibaca[`${akun.email}:${nid}`] || (batasBaca && Date.parse(created) <= batasBaca ? new Date(batasBaca).toISOString() : null) || (n.jam > 100 ? created : null);
      return { id: nid, ...tanpa(n, 'jam'), read_at: dibaca, created_at: created, siswa_id: anak[0].id, siswa_name: anak[0].nama, kelas_id: anak[0].kelas_id, kelas_name: anak[0].kelas };
    });
};

// ─── Guru & staff ────────────────────────────────────────────────────────────

const STRUKTURAL = [
  { pegawai_id: 3, user_id: 51, nama: 'Drs. Hendra Wijaya, M.M.', url_profil: null, jabatan: 'Kepala Sekolah', kategori_slug: 'struktural' },
  { pegawai_id: 4, user_id: 52, nama: 'Dra. Yuli Astuti', url_profil: null, jabatan: 'Waka Kurikulum', kategori_slug: 'struktural' },
  { pegawai_id: 5, user_id: 53, nama: 'Joko Prasetyo, S.Pd.', url_profil: null, jabatan: 'Waka Kesiswaan', kategori_slug: 'struktural' },
  { pegawai_id: 6, user_id: 54, nama: 'Ani Suryani, S.E.', url_profil: null, jabatan: 'Waka Sarana Prasarana', kategori_slug: 'struktural' },
  { pegawai_id: 7, user_id: 55, nama: 'Bambang Irawan, S.T.', url_profil: null, jabatan: 'Waka Hubungan Industri', kategori_slug: 'struktural' },
];
const STAFF = [
  ['Rina Marlina', 'Kepala Tata Usaha'],
  ['Ahmad Subagyo', 'Staf Tata Usaha'],
  ['Wulan Sari', 'Bendahara'],
  ['Teguh Santoso', 'Pustakawan'],
  ['Siti Nurhaliza', 'Laboran Komputer'],
  ['Pak Darto', 'Satpam'],
].map(([nama, jabatan], i) => ({ pegawai_id: 60 + i, user_id: 160 + i, nama, url_profil: null, jabatan, kategori_slug: 'staff' }));
const WALI_KELAS = KELAS.map((k, i) => ({ wali_kelas_id: 10 + i, pegawai_id: GURU[i % GURU.length].id, nama: GURU[i % GURU.length].nama, url_profil: null, kelas: k.nama, tingkat: k.tingkat }));
const GURU_MAPEL = KELAS.flatMap((k) =>
  mapelUntuk(k.nama).slice(0, 5).map((m, j) => ({ guru_mata_pelajaran_id: k.id * 10 + j, pegawai_id: guruUntuk(m).id, nama: guruUntuk(m).nama, url_profil: null, mapel: m, kelas: k.nama, tingkat: k.tingkat })),
);

const cocok = (q, ...teks) => !q || teks.some((t) => String(t || '').toLowerCase().includes(String(q).toLowerCase()));
const kelompokTingkat = (items) => {
  const urut = ['X', 'XI', 'XII'];
  return urut
    .map((tingkat) => ({ tingkat, items: items.filter((x) => x.tingkat === tingkat).map((x) => tanpa(x, 'tingkat')) }))
    .filter((g) => g.items.length);
};

// ─── Profil ──────────────────────────────────────────────────────────────────

const profilWali = (akun) => {
  const p = ambil().profil[akun.email] || {};
  return {
    nama_wali: p.nama_wali ?? akun.name.replace(' (Dummy)', ''),
    email: akun.email,
    url_profil: p.url_profil ?? null,
    hubungan: p.hubungan ?? HUBUNGAN[akun.email] ?? 'Wali',
    pekerjaan: p.pekerjaan ?? 'Wiraswasta',
    nomor_telepon: p.nomor_telepon ?? '081234567890',
    alamat: p.alamat ?? 'Jl. Mawar No. 4, Natar, Lampung Selatan',
  };
};

/** Salinan objek tanpa kunci tertentu. */
const tanpa = (obj, ...kunci) => Object.fromEntries(Object.entries(obj).filter(([k]) => !kunci.includes(k)));

const ambilForm = (body, kunci) => (body instanceof FormData ? body.get(kunci) : body?.[kunci]);

// ─── Handler ─────────────────────────────────────────────────────────────────

const A = MOBILE_API;
const re = (s) => new RegExp(`^${A}${s}$`);
const TIDAK_BERHAK = { status: 403, data: { msg: 'Akses ditolak. Akun Anda tidak diperbolehkan menggunakan aplikasi ini', code: 'INVALID_ROLE_FOR_MOBILE' } };
const BUKAN_UTAMA_PRESTASI = gagal(403, 'Anda bukan wali utama dari siswa manapun atau data siswa tidak ditemukan.');
const BUKAN_UTAMA_IZIN = gagal(404, 'Wali utama tidak ditemukan atau belum terhubung dengan siswa.');

/** Bungkus handler: tolak akun non-wali, siapkan daftar anak. */
const w = (fn) => (ctx) => {
  const anak = anakAkun(ctx.akun);
  if (!anak) return TIDAK_BERHAK;
  return fn({ ...ctx, anak: anak.map((a, i) => ({ ...a, urutan: i })) });
};

const halaman = (list, params, bawaan = 20, maks = 50) => {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(maks, Math.max(1, Number(params.limit) || bawaan));
  return { page, limit, total: list.length, potong: list.slice((page - 1) * limit, page * limit) };
};

export const handlerWaliMobile = [
  // Auth
  ['POST', new RegExp(`^${MOBILE_AUTH}/login$`), ({ body }) => {
    const akun = cariAkunDummy(body?.email);
    if (!body?.email || !body?.password || !body?.deviceId) return gagal(400, 'Email dan password wajib diisi');
    if (!akun || body.password !== PASSWORD_DUMMY) return gagal(401, 'Email atau password yang Anda masukkan salah');
    if (akun.role !== 'wali siswa') return gagal(403, 'Akses hanya untuk pengguna mobile (siswa, pegawai, wali siswa)');
    return ok({ accessToken: buatTokenDummy({ ...akun, persona: [] }, body.deviceId), name: akun.name, role: 'wali siswa', email: akun.email, sekolahId: SEKOLAH.id, sekolahTimezone: TZ });
  }],
  ['DELETE', new RegExp(`^${MOBILE_AUTH}/logout$`), () => ok({ msg: 'Logout berhasil.' })],

  // Profil & akun
  ['GET', re('/profile/nama-anak'), w(({ anak }) => ok({ success: true, data: anak.map((a) => ({ siswa_id: a.id, nama_siswa: a.nama, nama_sekolah: SEKOLAH.nama, url_profil: null, is_wali_utama: a.utama })) }))],
  ['GET', re('/profile/siswa-utama'), w(({ akun, anak }) => {
    const utama = anak.find((a) => a.utama);
    if (!utama) return gagal(404, 'Siswa tidak ditemukan untuk wali ini');
    const p = profilWali(akun);
    return ok({ data: { wali_nama: p.nama_wali, wali_nomor_telepon: p.nomor_telepon, wali_url_profil: p.url_profil, hubungan: p.hubungan, siswa: { id: utama.id, nama: utama.nama, kelas: utama.kelas, sekolah: SEKOLAH.nama } } });
  })],
  ['GET', re('/akun'), w(({ akun, anak }) => {
    const p = profilWali(akun);
    const urut = [...anak].sort((a, b) => Number(b.utama) - Number(a.utama) || a.nama.localeCompare(b.nama));
    return ok({ data: urut.map((a, i) => ({ id: 31 + i, ...p, siswa_id: a.id, nama_siswa: a.nama, is_wali_utama: a.utama })) });
  })],
  ['PUT', re('/akun/update'), w(async ({ akun, anak, body }) => {
    const utama = anak.find((a) => a.utama);
    if (!utama) return gagal(404, 'Profil wali utama tidak ditemukan');
    if (ambilForm(body, 'email')) return gagal(400, 'Email tidak dapat diubah melalui aplikasi');
    const st = ambil();
    const ubah = { ...(st.profil[akun.email] || {}) };
    for (const k of ['nama_wali', 'hubungan', 'pekerjaan', 'nomor_telepon', 'alamat']) {
      const v = ambilForm(body, k);
      if (v != null) ubah[k] = String(v);
    }
    const foto = ambilForm(body, 'foto_profil');
    if (foto && typeof foto === 'object') {
      if (foto.size > 1024 * 1024) return { status: 413, data: 'File too large' };
      // Data URL (bukan blob URL) supaya foto tetap tampil setelah halaman dimuat ulang.
      ubah.url_profil = await new Promise((selesai) => {
        const r = new FileReader();
        r.onload = () => selesai(r.result);
        r.onerror = () => selesai(null);
        r.readAsDataURL(foto);
      });
    }
    st.profil[akun.email] = ubah;
    simpan();
    return ok({ msg: 'Profil wali utama berhasil diperbarui', data: { id: 31, ...profilWali(akun), siswa_id: utama.id, nama_siswa: utama.nama, is_wali_utama: true } });
  })],

  // Kehadiran
  ['GET', re('/insight-kehadiran-anak/status'), w(({ anak }) => ok({ anak: anak.map(statusHariIni), meta: { server_time: new Date().toISOString() } }))],
  ['GET', re('/insight-kehadiran-anak/riwayat'), w(({ anak, params }) => {
    const a = params.siswa_id ? anak.find((x) => x.id === params.siswa_id) : anak[0];
    if (!a) return gagal(403, 'Anda tidak memiliki akses ke siswa tersebut.');
    const month = params.month ? Number(params.month) : null;
    const year = Number(params.year) || Number(ymd(new Date()).slice(0, 4));
    if (params.year && (year < 2000 || year > 2100)) return gagal(400, 'Param year tidak valid');
    const data = hariSekolah()
      .filter((t) => !month || (Number(t.slice(5, 7)) === month && Number(t.slice(0, 4)) === year))
      .map((t) => ({ tanggal: t, ...statusHarian(a.id, t) }));
    return ok({ siswa: { id: a.id, nama: a.nama, sekolah: SEKOLAH.nama, kelas: a.kelas }, semester: SEMESTER, filters: { semester_id: SEMESTER.id, semester: null, tahun_ajaran_id: TAHUN_AJARAN.id, tahun_ajaran: TAHUN_AJARAN.tahun_ajaran, month, year }, data });
  })],
  ['GET', re('/insight-kehadiran-anak'), w(({ anak, params }) => {
    const a = params.siswa_id ? anak.find((x) => x.id === params.siswa_id) : anak[0];
    if (!a) return gagal(403, 'Anda tidak memiliki akses ke siswa tersebut.');
    const rekap = { Hadir: 0, Izin: 0, Sakit: 0, Terlambat: 0, 'Tanpa Keterangan': 0 };
    hariSekolah().forEach((t) => {
      rekap[statusHarian(a.id, t).status] += 1;
    });
    return ok({ siswa: { id: a.id, nama: a.nama, sekolah: SEKOLAH.nama, kelas: a.kelas, url_profil: null }, semester: SEMESTER, data: rekap });
  })],
  ['GET', re('/history/kehadiran-dan-mapel'), w(({ anak, params }) => {
    const a = anak[0];
    const kini = ymd(new Date());
    const month = Number(params.month) >= 1 && Number(params.month) <= 12 ? Number(params.month) : Number(kini.slice(5, 7));
    const year = Number(params.year) >= 2000 && Number(params.year) <= 2100 ? Number(params.year) : Number(kini.slice(0, 4));
    const hari = hariSekolah().filter((t) => Number(t.slice(5, 7)) === month && Number(t.slice(0, 4)) === year);
    const global = hari
      .map((t) => ({ t, s: statusHarian(a.id, t).status }))
      .filter((x) => ['Sakit', 'Izin', 'Tanpa Keterangan'].includes(x.s))
      .map((x, i) => ({ id: id('9', i + 1), tanggal: x.t, tanggal_label: dmy(x.t), keterangan: x.s.toUpperCase() }));
    const mapel = hari.map((t) => {
      const s = statusHarian(a.id, t).status;
      const status = s === 'Terlambat' ? 'Hadir' : s;
      return {
        tanggal: t,
        tanggal_label: dmy(t),
        items: templateHari(a.kelas, HARI[hariDari(t)])
          .filter((b) => b.kategori === 'KBM')
          .map((b, j) => ({ id: id('8', j + 1), mapel: b.nama, status: j === 0 && s === 'Terlambat' ? 'Terlambat' : status, catatan: j === 0 && s === 'Terlambat' ? 'Masuk 07.12' : null })),
      };
    });
    const [y, m] = [year, String(month).padStart(2, '0')];
    const akhir = month === 12 ? `${year + 1}-01-01` : `${y}-${String(month + 1).padStart(2, '0')}-01`;
    return ok({ siswa: { id: a.id, kelas_id: a.kelas_id, sekolah_id: SEKOLAH.id, nama: a.nama, kelas: a.kelas, sekolah: SEKOLAH.nama }, filter: { year, month, start: `${y}-${m}-01`, end_exclusive: akhir }, global, mapel, meta: { server_time: new Date().toISOString() } });
  })],

  // Jadwal
  ['GET', re('/jadwal-mapel-anak'), w(({ anak }) =>
    ok({
      anak: anak.map((a) => {
        const jadwal = blokHariIni(a, 'mapel');
        return { siswa: { id: a.id, nama: a.nama, kelas: a.kelas, sekolah: SEKOLAH.nama }, tipeHari: jadwal.length ? 'Reguler' : null, ...(jadwal.length ? { timezone: TZ } : {}), jadwal };
      }),
      meta: { server_time: new Date().toISOString() },
    }),
  )],
  ['GET', re('/jadwal-lengkap/hari-aktif'), w(() => ok({ data: HARI_AKTIF.map((h, i) => ({ id: id('h', i + 1), nama_hari: h })) }))],
  ['GET', re('/jadwal-lengkap/all-jadwal'), w(({ anak, params }) => {
    const a = anak[0];
    const siswa = { id: a.id, kelas_id: a.kelas_id, sekolah_id: SEKOLAH.id, nama: a.nama, kelas: a.kelas, sekolah: SEKOLAH.nama };
    const hari = params.day || HARI[hariDari(ymd(new Date()))];
    if (!HARI_AKTIF.includes(hari)) return ok({ siswa, data: [], tipeHari: null, meta: { server_time: new Date().toISOString(), selected_hari: hari } });
    if (params.day) {
      const data = templateHari(a.kelas, hari)
        .filter((b) => b.kategori === 'KBM')
        .map((b) => ({ id: id('b', `${a.kelas_id}${HARI_AKTIF.indexOf(hari)}${b.j}`), nama_mapel: b.nama, nama_guru: b.guru.nama, jam_mulai: b.mulai, jam_selesai: b.selesai, hari }));
      return ok({ siswa, data, tipeHari: 'Reguler', meta: { server_time: new Date().toISOString(), selected_hari: hari } });
    }
    return ok({ siswa, data: blokHariIni(a, 'today'), tipeHari: 'Reguler', meta: { server_time: new Date().toISOString(), selected_hari: hari } });
  })],
  ['GET', re('/jadwal-ekskul-anak'), w(({ anak }) => {
    if (!anak.some((a) => a.utama)) return gagal(404, 'Profil wali utama tidak ditemukan');
    return ok({
      data: EKSKUL.map((e) => ({ id: e.id, nama_ekskul: e.nama, deskripsi: e.desk, logo_url: null, pembina: e.pembina.map((n, i) => ({ id: 20 + i, nama: n })), jadwal: e.jadwal.map(([h, m, s], i) => ({ id: `${e.id}-${i}`, hari_id: id('h', HARI_AKTIF.indexOf(h) + 1), nama_hari: h, jam: `${m.slice(0, 5).replace(':', '.')} - ${s.slice(0, 5).replace(':', '.')}` })) })),
    });
  })],

  // Ekskul & prestasi
  ['GET', re('/ekskul-anak/list-ekskul-sekolah'), w(() =>
    ok({
      semester: SEMESTER,
      daftar_ekskul: EKSKUL.map((e) => ({
        id: e.id,
        nama_ekskul: e.nama,
        logo_url: null,
        deskripsi: e.desk,
        pembina: e.pembina,
        jadwal: e.jadwal.map(([hari, jam_mulai, jam_selesai]) => ({ hari, jam_mulai, jam_selesai })),
        prestasi: PRESTASI.filter((p) => p.ekskul === e.nama).map((p, i) => ({ id: id('p', 50 + i), nama_prestasi: p.nama, kategori_bidang: p.bidang, tingkat: p.tingkat, peringkat: p.peringkat, tanggal: p.tanggal, deskripsi: null })),
      })),
    }),
  )],
  ['GET', re('/ekskul-anak'), w(({ anak }) =>
    ok({
      anak: anak.map((a, i) => {
        const siswa = { id: a.id, nama: a.nama, kelas: a.kelas, sekolah: SEKOLAH.nama, url_profil: null };
        const e = EKSKUL[i === 0 ? 0 : 1];
        if (i > 1) return { siswa, terdaftar: false };
        const setuju = i === 0;
        return {
          siswa,
          terdaftar: true,
          status: setuju ? 'disetujui' : 'menunggu_verifikasi',
          is_approved: setuju,
          ekskul: { id: e.id, nama_ekskul: e.nama, logo_url: null },
          jadwal: e.jadwal.map(([hari, jam_mulai, jam_selesai]) => ({ hari, jam_mulai, jam_selesai })),
          pembina: e.pembina,
          anggota: setuju ? ['Dewi Lestari', 'Rizky Ramadhan', 'Putri Ayu', 'Fajar Nugroho'].map((n, j) => ({ id: id('s', 90 + j), nama: n, kelas: KELAS[j % KELAS.length].nama, url_profil: null })) : [],
        };
      }),
    }),
  )],
  ...['', '/akademik', '/non-akademik'].map((sub) => [
    'GET',
    re(`/prestasi-anak${sub}`),
    w(({ anak, params }) => {
      const utama = anak.find((a) => a.utama);
      if (!utama) return BUKAN_UTAMA_PRESTASI;
      const sifat = sub === '/akademik' ? 'AKADEMIK' : sub === '/non-akademik' ? 'NON_AKADEMIK' : 'SEMUA';
      const list = PRESTASI.map((p, i) => bentukPrestasi(p, i, utama))
        .filter((p) => sifat === 'SEMUA' || p.kategori_sifat === sifat)
        .filter((p) => cocok(params.q, p.nama_prestasi, p.penyelenggara, p.kategori_bidang, p.tingkat, p.peringkat))
        .sort((a, b) => b.tanggal_pencapaian.localeCompare(a.tanggal_pencapaian));
      const { page, limit, total, potong } = halaman(list, params);
      return ok({ meta: { kategori_sifat: sifat, semester_ajaran_id: SEMESTER.id, page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) }, data: potong });
    }),
  ]),
  ['GET', re('/prestasi-anak/([^/]+)'), w(({ anak, match }) => {
    const utama = anak.find((a) => a.utama);
    if (!utama) return BUKAN_UTAMA_PRESTASI;
    const i = PRESTASI.findIndex((_, j) => id('p', j + 1) === match[1]);
    if (i < 0) return gagal(404, 'Prestasi siswa tidak ditemukan');
    return ok({ data: bentukPrestasi(PRESTASI[i], i, utama, true) });
  })],

  // Tugas & nilai
  ['GET', re('/tugas-mapel-anak/mapel-options'), w(({ anak }) => ok({ data: mapelUntuk(anak[0].kelas).map((m, i) => ({ id: id('d', i + 1), nama_mapel: m })).sort((a, b) => a.nama_mapel.localeCompare(b.nama_mapel)) }))],
  ['GET', re('/tugas-mapel-anak'), w(({ anak, params }) => {
    const list = daftarTugas(anak[0])
      .filter((t) => !params.status || t.status_pengumpulan === params.status)
      .filter((t) => !params.mata_pelajaran_id || t.mata_pelajaran_id === params.mata_pelajaran_id);
    const { page, limit, total, potong } = halaman(list, params, 10);
    return ok({ data: potong.map((t) => tanpa(t, 'mata_pelajaran_id', 'kategori', 'publish_at')), meta: { page, limit, total } });
  })],
  ['GET', re('/tugas-mapel-anak/([^/]+)'), w(({ anak, match }) => {
    const t = daftarTugas(anak[0]).find((x) => x.id === match[1]);
    if (!t) return gagal(404, 'Tugas tidak ditemukan');
    return ok({ data: tanpa(detailTugas(t, anak[0]), 'mata_pelajaran_id', 'kategori') });
  })],
  ['GET', re('/nilai-mapel/options'), w(({ anak }) =>
    ok({ data: { kelas: { id: anak[0].kelas_id, nama_kelas: anak[0].kelas }, tahun_ajaran: TAHUN_AJARAN, semester: { ganjil: { id: SEMESTER.id, semester: 'ganjil' }, genap: null }, semester_aktif: { id: SEMESTER.id, semester: 'ganjil' } } }),
  )],
  ['GET', re('/nilai-mapel/roster'), w(({ anak, params }) => {
    const kategori = String(params.kategori || '').toUpperCase();
    if (!['TUGAS_HARIAN', 'PRAKTIK', 'TES_LISAN', 'TES_TERTULIS', 'PTS', 'PAS'].includes(kategori)) {
      return gagal(400, 'kategori harus salah satu dari: TUGAS_HARIAN, PRAKTIK, TES_LISAN, TES_TERTULIS, PTS, PAS');
    }
    const sem = String(params.semester || 'ganjil').toLowerCase();
    if (sem === 'genap' || sem === '2') return gagal(404, 'Semester yang dipilih belum tersedia');
    const berulang = kategori in MAKS_POSISI;
    const max = berulang ? MAKS_POSISI[kategori] : null;
    const posisi = berulang ? Math.min(max, Math.max(1, Number(params.posisi) || 1)) : null;
    const data = mapelUntuk(anak[0].kelas).map((m, i) => {
      const r = acak(anak[0].id, kategori, posisi, m);
      const kosong = r < 0.15 || (kategori === 'PAS');
      const kkm = i === 7 ? null : 75;
      const nilai = kosong ? null : 60 + Math.round(r * 38);
      const keterangan = nilai == null || kkm == null ? '-' : nilai >= kkm ? 'Lulus' : 'Tidak Lulus';
      return { offering_id: id('o', i + 1), mata_pelajaran: m, kkm, nilai, keterangan };
    });
    return ok({ meta: { semester_ajaran_id: SEMESTER.id, kategori, butuh_posisi: berulang, posisi_dipilih: posisi, max_posisi: max }, data });
  })],

  // Perizinan
  ['GET', re('/perizinan/nama-anak'), w(({ anak }) => {
    const utama = anak.filter((a) => a.utama);
    if (!utama.length) return BUKAN_UTAMA_IZIN;
    return ok({ data: utama.map((a) => ({ id: a.id, nama: a.nama, sekolah_id: SEKOLAH.id })) });
  })],
  ['GET', re('/perizinan/izin-sakit'), w(() => ok({ data: [{ id: 4, nama_status: 'Izin', tipe_status: 'Global', is_global: true }, { id: 5, nama_status: 'Sakit', tipe_status: 'Global', is_global: true }] }))],
  ['GET', re('/perizinan/profil-perizinan'), w(({ anak }) => {
    const utama = anak.filter((a) => a.utama);
    if (!utama.length) return BUKAN_UTAMA_IZIN;
    return ok({
      data: utama.map((a) => {
        const hari = hariSekolah().map((t) => statusHarian(a.id, t).status);
        const izin = hari.filter((s) => s === 'Izin').length;
        return { id: a.id, nama: a.nama, kelas: a.kelas_id ? { id: a.kelas_id, nama: a.kelas } : null, semester: { id: SEMESTER.id, semester: 'I', tahun_ajaran: TAHUN_AJARAN.tahun_ajaran, tahun_ajaran_id: TAHUN_AJARAN.id }, rekap_perizinan: { sakit: hari.filter((s) => s === 'Sakit').length, izin: { urusan_keluarga: Math.ceil(izin / 2), dispensasi: 0, lainnya: Math.floor(izin / 2), total: izin } } };
      }),
    });
  })],
  ['GET', re('/perizinan/history'), w(({ anak }) => {
    const utama = anak.filter((a) => a.utama);
    if (!utama.length) return BUKAN_UTAMA_IZIN;
    const data = hariSekolah()
      .reverse()
      .map((t) => ({ t, s: statusHarian(utama[0].id, t).status }))
      .filter((x) => x.s === 'Izin' || x.s === 'Sakit')
      .map((x, i) => ({ tanggal: dmy(x.t), jenis_izin: x.s, kategori_izin: x.s === 'Izin' ? (i % 2 ? 'Lainnya' : 'Urusan Keluarga') : null }));
    return ok({ data });
  })],
  ['POST', re('/perizinan'), w(({ anak, body }) => {
    const utama = anak.filter((a) => a.utama);
    if (!utama.length) return gagal(403, 'Anda bukan wali utama dari siswa manapun.');
    const f = (k) => ambilForm(body, k);
    const errors = [];
    if (!f('siswa_id')) errors.push('siswa wajib dipilih');
    if (!f('tanggal_mulai')) errors.push('tanggal mulai wajib diisi');
    if (!f('tanggal_selesai')) errors.push('tanggal selesai wajib diisi');
    if (f('tanggal_mulai') && f('tanggal_selesai') && f('tanggal_selesai') < f('tanggal_mulai')) errors.push('tanggal selesai tidak boleh lebih awal dari tanggal mulai');
    if (!f('status_kehadiran_id')) errors.push('jenis izin wajib dipilih');
    if (errors.length) return { status: 400, data: { msg: 'Validasi gagal', errors } };
    if (!['4', '5'].includes(String(f('status_kehadiran_id')))) return gagal(400, 'status_kehadiran_id tidak valid. Gunakan ID untuk Izin atau Sakit (Global).');
    if (!utama.some((a) => a.id === f('siswa_id'))) return gagal(403, 'Anda bukan wali utama dari siswa yang dipilih.');
    const lampiran = f('lampiran');
    if (lampiran && typeof lampiran === 'object' && !['application/pdf', 'image/jpeg', 'image/png'].includes(lampiran.type)) return gagal(415, 'Tipe lampiran tidak didukung.');
    const data = { id: id('z', ambil().izin.length + 1), siswa_id: f('siswa_id'), wali_utama_id: 31, sekolah_id: SEKOLAH.id, tanggal_mulai: f('tanggal_mulai'), tanggal_selesai: f('tanggal_selesai'), status_kehadiran_id: Number(f('status_kehadiran_id')), kategori_izin: String(f('status_kehadiran_id')) === '4' ? f('kategori_izin') || 'Lainnya' : 'Lainnya', alasan: f('alasan') || null, lampiran: lampiran && typeof lampiran === 'object' ? '#' : null, status: 'Menunggu', catatan_admin: null, semester_ajaran_id: SEMESTER.id, disetujui_oleh: null };
    ambil().izin.push(data);
    simpan();
    return ok({ msg: 'Perizinan siswa berhasil diajukan.', data }, 201);
  })],

  // Guru & staff
  ['GET', re('/guru-staff/overview'), w(({ anak, params }) => {
    const kelasAnak = anak.map((a) => a.kelas);
    const guru = [];
    GURU_MAPEL.filter((g) => kelasAnak.includes(g.kelas)).forEach((g) => {
      const ada = guru.find((x) => x.pegawai_id === g.pegawai_id);
      if (ada) {
        if (!ada.mapel_list.includes(g.mapel)) ada.mapel_list.push(g.mapel);
      } else guru.push({ pegawai_id: g.pegawai_id, nama: g.nama, url_profil: null, mapel_list: [g.mapel] });
    });
    const saring = guru.filter((g) => cocok(params.q, g.nama, ...g.mapel_list)).map((g) => ({ ...g, mapel: g.mapel_list.join(', ') }));
    const { page, limit, total, potong } = halaman(saring, params, 30, 60);
    return ok({
      sekolah: SEKOLAH,
      preview: {
        struktural: STRUKTURAL.slice(0, 5),
        staff: STAFF.slice(0, 4),
        wali_kelas: WALI_KELAS.filter((x) => kelasAnak.includes(x.kelas)).concat(WALI_KELAS.filter((x) => !kelasAnak.includes(x.kelas))).slice(0, 8),
        guru_mapel: potong,
      },
      meta: { pagination: { page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) } },
    });
  })],
  ['GET', re('/guru-staff/struktural'), w(() => ok({ kepala_sekolah: STRUKTURAL[0], waka: STRUKTURAL.slice(1) }))],
  ['GET', re('/guru-staff/staff'), w(({ params }) => ok({ items: STAFF.filter((s) => cocok(params.q, s.nama)) }))],
  ['GET', re('/guru-staff/wali-kelas'), w(({ params }) => ok({ groups: kelompokTingkat(WALI_KELAS.filter((x) => cocok(params.q, x.nama, x.kelas))) }))],
  ['GET', re('/guru-staff/guru'), w(({ params }) => ok({ groups: kelompokTingkat(GURU_MAPEL.filter((x) => cocok(params.q, x.nama, x.mapel, x.kelas))) }))],

  // Notifikasi
  ['GET', re('/notifikasi/summary'), w(({ akun, anak }) => {
    const list = daftarNotif(akun, anak).filter((n) => !n.read_at);
    return ok({ data: { semua: { unread: list.length }, tugas: { unread: list.filter((n) => n.type === 'TASK').length }, informasi: { unread: list.filter((n) => n.type === 'INFO').length } } });
  })],
  ['GET', re('/notifikasi'), w(({ akun, anak, params }) => {
    const tab = String(params.tab || 'ALL').toUpperCase();
    const list = daftarNotif(akun, anak)
      .filter((n) => tab === 'ALL' || n.type === tab)
      .filter((n) => String(params.unread) !== '1' || !n.read_at);
    return ok({ data: halaman(list, params).potong });
  })],
  ['PATCH', re('/notifikasi/([^/]+)/read'), w(({ akun, anak, match }) => {
    if (!/^\d+$/.test(match[1])) return gagal(400, 'Parameter tidak valid');
    if (!daftarNotif(akun, anak).some((n) => String(n.id) === match[1])) return gagal(404, 'Notifikasi tidak ditemukan');
    ambil().dibaca[`${akun.email}:${match[1]}`] = new Date().toISOString();
    simpan();
    return ok({ msg: 'OK' });
  })],
  ['POST', re('/notifikasi/read-all'), w(({ akun }) => {
    ambil().semuaDibacaSebelum[akun.email] = Date.now();
    simpan();
    return ok({ msg: 'OK' });
  })],
];

// Tidak dipakai langsung di UI, tetapi ada di kontrak: `/jadwal-lengkap` (versi lama).
handlerWaliMobile.push(['GET', re('/jadwal-lengkap'), w(() => pesan(404, 'Gunakan /jadwal-lengkap/all-jadwal'))]);
