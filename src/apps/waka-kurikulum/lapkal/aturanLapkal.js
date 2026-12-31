// Aturan murni Laporan Kalender portal Waka. Angka berasal dari server (pekan-efektif, realisasi-mengajar, kehadiran-semester)
// dan status tiap hari dari kalender akademik; berkas ini hanya memetakan, memberi label, dan menyaring.
import {
  LABEL_PENGGUNAAN, hadirTepatWaktu, keteranganTanpaPemindaian, namaGuru, namaKelas,
} from '../../agenda-akademik/aturanLaporanKalender.js';
import {
  angkaTampil, detailHari, kelasKotak, persenKal, susunPola as susunPolaServer, tanggalHariPanjang, tanggalSingkat,
} from '../../kepala-sekolah/aturanLaporanKalender.js';

export const AMBANG_RENDAH = 80;
export const BARIS_PEKAN = 8;
export const BARIS_MURID = 12;
export const BARIS_GURU = 25;

export const LAPISAN = Object.freeze([
  Object.freeze({ nilai: 'efektif', label: 'Hari efektif' }),
  Object.freeze({ nilai: 'meng', label: 'Realisasi mengajar' }),
  Object.freeze({ nilai: 'hadir', label: 'Kehadiran murid' }),
]);
export const TAMPILAN = Object.freeze([
  Object.freeze({ nilai: 'kal', label: 'Kalender' }),
  Object.freeze({ nilai: 'pola', label: 'Pola per hari' }),
]);
export const RINCIAN = Object.freeze([
  Object.freeze({ nilai: 'bulan', label: 'Per bulan' }),
  Object.freeze({ nilai: 'pekan', label: 'Daftar pekan' }),
  Object.freeze({ nilai: 'guru', label: 'Realisasi per guru' }),
  Object.freeze({ nilai: 'kelas', label: 'Kehadiran per kelas' }),
  Object.freeze({ nilai: 'murid', label: 'Kehadiran per murid' }),
]);

export const HARI_SINGKAT = Object.freeze(['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']);
const NAMA_HARI = Object.freeze(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']);

export const PESAN_REALISASI_KOSONG = 'Belum ada jadwal pelajaran pada rentang ini.';
export const PESAN_KEHADIRAN_KOSONG = 'Belum ada hari wajib yang dapat dihitung pada semester ini.';
export const PESAN_MURID_KOSONG = 'Tidak ada murid pada pilihan ini.';
export const PESAN_CARI_KOSONG = 'Tidak ada yang cocok dengan pencarian atau saringan.';
export const PESAN_URUTAN_TANGGAL = 'Tanggal awal harus sebelum tanggal akhir.';
/** Server belum punya rute kalender-harian Waka. */
export const PESAN_TANPA_HARIAN = 'Angka per hari belum tersedia untuk lapisan ini. Rinciannya ada di tabel pada kartu Rincian.';

/** Legenda lima tingkat warna per lapisan angka, batasnya dari rancangan. */
export const SKALA = Object.freeze({
  meng: Object.freeze(['di bawah 80%', '80 sampai 85%', '85 sampai 90%', '90 sampai 95%', '95% ke atas']),
  hadir: Object.freeze(['di bawah 89%', '89 sampai 91%', '91 sampai 93%', '93 sampai 95%', '95% ke atas']),
});
/** Ambang realisasi berbeda dari kehadiran (kehadiran memakai `bucketPersen`, lewat `kelasKotak`). */
const emberRealisasi = (persen) => `b${1 + [80, 85, 90, 95].filter((batas) => persen >= batas).length}`;

/**
 * Tautan lama `?tab=pekan|realisasi|kehadiran` tetap berlaku: menentukan lapisan dan tab rincian awal.
 */
export function awalDariAlamat(tab) {
  if (tab === 'realisasi') return { lapisan: 'meng', rincian: 'guru' };
  if (tab === 'kehadiran') return { lapisan: 'hadir', rincian: 'kelas' };
  return { lapisan: 'efektif', rincian: 'bulan' };
}
export const tabAlamat = (rincian) => ({ guru: 'realisasi', kelas: 'kehadiran', murid: 'kehadiran' }[rincian] ?? 'pekan');

export const persenTeks = (persen) => (persenKal(persen) === '-' ? '-' : `${persenKal(persen)}%`);

const geserHari = (ymd, n) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// ---------------------------------------------------------------------------------------------
// Kalender: satu kolom satu pekan (pekan-efektif), enam kotak Senin sampai Sabtu (kalender akademik)
// ---------------------------------------------------------------------------------------------

/** Kelas CSS satu hari menurut status dari server. Tanpa status (di luar semester) menjadi `luar`. */
export function jenisHari(status) {
  if (!status || status.sumber === 'SEMESTER') return 'luar';
  if (status.sifat === 'LIBUR') return 'tidak';
  if (status.sifat !== 'MASUK_NON_KBM') return 'tatap';
  // Tanpa KBM dari pola mingguan (ekstrakurikuler atau pola belum lengkap), atau kegiatan yang membuka libur mingguan.
  if (status.sumber === 'POLA_MINGGUAN' || status.pola === 'LIBUR') return 'tidak';
  return 'lain';
}

const SUMBER_BERNAMA = new Set(['LIBUR_NASIONAL', 'HARI_KHUSUS_LAMA']);

/**
 * `kalender`: `{ hari }` dari kalender akademik. `agenda`: daftar agenda rentang yang sama (untuk nama). Keduanya boleh kosong:
 * kotak lalu berjenis `luar`.
 */
export function susunKolom({ semester, pekan, kalender, agenda, tenggat }) {
  const status = new Map((kalender ?? []).map((h) => [h.tanggal, h]));
  const namaAgenda = new Map((agenda ?? []).map((a) => [String(a.id), a.judul]));
  const tanda = petaTenggat(tenggat);
  return (pekan ?? []).map((p, i) => ({
    n: i + 1,
    mulai: p.mulai,
    selesai: p.selesai,
    hari: HARI_SINGKAT.map((_h, wd) => {
      const tanggal = geserHari(p.mulai, wd);
      const luar = tanggal < semester.tanggal_mulai || tanggal > semester.tanggal_selesai;
      const s = luar ? null : status.get(tanggal) ?? null;
      const jenis = jenisHari(s);
      const nama = [
        ...(s?.agenda_ids ?? []).map((id) => namaAgenda.get(String(id))),
        SUMBER_BERNAMA.has(s?.sumber) || (s?.agenda_ids?.length && !agenda) ? s.judul : null,
      ].filter(Boolean);
      return {
        tanggal,
        wd,
        jenis,
        libur: s?.sifat === 'LIBUR',
        adaAgenda: jenis === 'tatap' && (s?.agenda_ids?.length ?? 0) > 0,
        agenda: [...new Set(nama)],
        tenggat: luar ? [] : tanda.get(tanggal) ?? [],
      };
    }),
  }));
}

// ---------------------------------------------------------------------------------------------
// Lapisan angka (realisasi mengajar, kehadiran murid): dari kalender-harian, diolah dengan aturan kepala sekolah
// ---------------------------------------------------------------------------------------------

export const KET_MENUNGGU = 'dihitung sesudah jam pulang';

function kotakAngka(h, lapisan, hariIni, tanda, menunggu) {
  const tenggat = h.luar ? [] : tanda.get(h.tanggal) ?? [];
  if (h.luar) {
    return {
      tanggal: h.tanggal, wd: h.wd, jenis: 'luar', agenda: [], tenggat,
    };
  }
  let dasar = 'tatap';
  if (h.status === 'LIBUR') dasar = 'tidak';
  else if (h.status === 'KEPERLUAN_LAIN') dasar = 'lain';
  const persen = (lapisan === 'hadir' ? h.kehadiran : h.realisasi)?.persen ?? null;
  let jenis = kelasKotak(h, lapisan);
  let ket;
  if (persen !== null) {
    if (lapisan === 'meng') jenis = emberRealisasi(persen);
    ket = `${lapisan === 'hadir' ? 'hadir' : 'terlaksana'} ${persenTeks(persen)}`;
  } else if (jenis === 'tidak') ket = 'libur';
  else if (jenis === 'lain') ket = 'tanpa jadwal mengajar';
  else if (menunggu && lapisan === 'hadir' && h.tanggal === hariIni && !h.kehadiran) ket = KET_MENUNGGU;
  // Hari ini yang sudah punya baris kehadiran tetapi belum ada yang hadir: sudah berjalan, hanya belum ada angkanya.
  else ket = h.tanggal < hariIni || (lapisan === 'hadir' && h.kehadiran) ? 'belum ada angka' : 'belum berjalan';
  return {
    tanggal: h.tanggal,
    wd: h.wd,
    jenis,
    dasar,
    ket,
    libur: dasar === 'tidak',
    adaAgenda: dasar === 'tatap' && h.agenda.some((a) => a.jenis !== 'LIBUR'),
    agenda: [...new Set(h.agenda.map((a) => a.nama))],
    tenggat,
  };
}

/** `kolom` dari `susunKolomPekan` (kepala sekolah). */
export function susunKolomAngka({
  kolom, lapisan, hariIni, tenggat, menunggu,
}) {
  const tanda = petaTenggat(tenggat);
  return kolom.map((k) => ({
    n: k.n, mulai: k.mulai, selesai: k.selesai, hari: k.hari.map((h) => kotakAngka(h, lapisan, hariIni, tanda, menunggu)),
  }));
}

/** Persen Senin sampai Sabtu dari `pola_hari` server. */
export function susunPolaAngka(kalender, lapisan) {
  return susunPolaServer(kalender, lapisan).nilai.map((persen, wd) => ({
    nama: NAMA_HARI[wd], persen: persen ?? 0, teks: persenTeks(persen),
  }));
}

/** Baris angka rincian hari per tanggal: "Terlaksana x dari y JP" dan "Hadir x dari y murid". */
export function susunAngkaHari(kalender) {
  return new Map((kalender?.hari ?? []).map((h) => {
    const d = detailHari({ ...h, luar: false }, {});
    return [h.tanggal, { realisasi: d.realisasi, hadir: d.hadir, sebagianKelasMasuk: d.sebagianKelasMasuk }];
  }));
}

/** Tanggal tenggat perangkat ajar -> nama jenisnya. */
export function petaTenggat(daftar) {
  const peta = new Map();
  (Array.isArray(daftar) ? daftar : []).forEach((d) => {
    const tanggal = d?.tanggal_deadline;
    if (!tanggal) return;
    if (!peta.has(tanggal)) peta.set(tanggal, []);
    peta.get(tanggal).push(d.jenis?.label ?? 'Perangkat ajar');
  });
  return peta;
}

/** "Jumat, 11 Des 2026": judul rincian hari seperti rancangan (label kotak tetap memakai nama bulan penuh). */
export const tanggalHari = (ymd) => `${tanggalHariPanjang(ymd).split(',')[0]}, ${tanggalSingkat(ymd)}`;

/** Keterangan jenis hari, untuk label kotak dan panel rincian. */
export function tagHari(h) {
  // Pada lapisan angka, warna kotak mengikuti angka; keterangannya tetap mengikuti status harinya (`dasar`).
  const jenis = h.dasar ?? h.jenis;
  if (jenis === 'luar') return { kelas: 'nn', teks: 'Di luar semester', ikon: 'kosong' };
  if (jenis === 'tidak') return { kelas: 'nn', teks: h.libur ? 'Libur' : 'Tidak ada pelajaran', ikon: 'kosong' };
  if (jenis === 'lain') return { kelas: 'w', teks: 'Asesmen, kegiatan, atau administrasi', ikon: 'revisi' };
  return { kelas: 'i', teks: h.adaAgenda ? 'Hari belajar, ada agenda' : 'Hari belajar', ikon: 'check' };
}

export function labelKotak(h) {
  const bagian = [`${tanggalHariPanjang(h.tanggal)}, ${h.ket ?? tagHari(h).teks.toLowerCase()}`];
  if (h.agenda.length) bagian.push(h.agenda.join(', '));
  if (h.tenggat.length) bagian.push(`Tenggat ${h.tenggat.join(', ')}`);
  return bagian.join('. ');
}

/**
 * Banyak hari masuk (belajar, asesmen, kegiatan, atau administrasi) per hari dalam seminggu. Disebut "hari efektif" hanya bila
 * jumlahnya sama dengan hitungan server; selain itu "hari masuk", supaya tidak ada dua angka berlabel sama yang berbeda.
 */
export function susunPola(kolom, hariEfektifServer) {
  const jumlah = NAMA_HARI.map((_n, wd) => kolom.filter((k) => ['tatap', 'lain'].includes(k.hari[wd].jenis)).length);
  const satuan = jumlah.reduce((a, b) => a + b, 0) === hariEfektifServer ? 'hari efektif' : 'hari masuk';
  return NAMA_HARI.map((nama, wd) => ({
    nama,
    persen: kolom.length ? (jumlah[wd] / kolom.length) * 100 : 0,
    teks: `${jumlah[wd]} ${satuan}`,
  }));
}

// ---------------------------------------------------------------------------------------------
// Empat angka di atas kalender
// ---------------------------------------------------------------------------------------------

const angka = (label, nilai, bantu, awas = false) => ({
  label, nilai, bantu, awas,
});

export function tileEfektif(total) {
  return [
    angka('Pekan efektif', angkaTampil(total.pekan_efektif), `dari ${angkaTampil(total.pekan)} pekan`),
    angka('Pekan tatap muka', angkaTampil(total.pekan_tatap_muka), 'untuk pelajaran biasa'),
    angka('Pekan keperluan lain', angkaTampil(total.pekan_efektif - total.pekan_tatap_muka), 'ujian, kegiatan, atau administrasi'),
    angka('Hari efektif', angkaTampil(total.hari_efektif), 'hari belajar menurut kalender'),
  ];
}

export function tileRealisasi(data) {
  const t = data.total;
  const rendah = jumlahRendah(data.data);
  return [
    angka('Terlaksana', persenTeks(t.persen_terealisasi), 'dibanding JP yang sudah lewat'),
    angka('JP terlaksana', angkaTampil(t.jp_terealisasi), `dari ${angkaTampil(t.jp_jatuh_tempo)} JP jatuh tempo`),
    angka('JP terjadwal', angkaTampil(t.jp_terjadwal), 'seluruh semester'),
    angka(`Di bawah ${AMBANG_RENDAH}%`, angkaTampil(rendah), 'mata pelajaran per kelas', rendah > 0),
  ];
}

export function tileKehadiran(data) {
  const t = data.total;
  return [
    angka('Persen hadir', persenTeks(t.persen_hadir), `${angkaTampil(t.hadir)} dari ${angkaTampil(t.hari_wajib)} hari wajib`),
    angka('Murid', angkaTampil(t.jumlah_siswa), `${data.kelas.length} kelas`),
    angka('Hari sekolah', angkaTampil(data.hari_sekolah), `${data.sementara ? 'sampai hari ini' : 'satu semester'}${keteranganTanpaPemindaian(data)}`),
    angka('Alpa', angkaTampil(t.alpa), 'jumlah hari, semua murid'),
  ];
}

// ---------------------------------------------------------------------------------------------
// Rincian
// ---------------------------------------------------------------------------------------------

/** Tag penggunaan pekan; pekan tatap muka yang belum berjalan ditandai tersendiri. */
export function tagPekan(p) {
  if (!p.efektif) return { kelas: 'nn', teks: 'Tidak efektif', ikon: 'kosong' };
  if (p.penggunaan !== 'TATAP_MUKA') return { kelas: 'w', teks: LABEL_PENGGUNAAN[p.penggunaan] ?? '-', ikon: 'revisi' };
  if (p.status === 'BELUM') return { kelas: 'b', teks: 'Belum berjalan', ikon: 'jam' };
  return { kelas: 'i', teks: 'Tatap muka', ikon: 'check' };
}

/** "Ujian akhir 2 pekan, Kegiatan sekolah 1 pekan"; hanya penggunaan yang dipakai. */
export const ringkasanPenggunaan = (penggunaan) => Object.entries(penggunaan ?? {})
  .filter(([, jumlah]) => jumlah > 0)
  .map(([jenis, jumlah]) => `${LABEL_PENGGUNAAN[jenis] ?? jenis} ${jumlah} pekan`)
  .join(', ');

/** JP terlaksana dibagi JP jatuh tempo di bawah ambang; tanpa JP jatuh tempo tidak ditandai. */
export const rendahRealisasi = (b) => b.jp_jatuh_tempo > 0 && b.jp_terealisasi * 100 < b.jp_jatuh_tempo * AMBANG_RENDAH;
export const jumlahRendah = (baris) => baris.filter(rendahRealisasi).length;

/** Cari guru, mata pelajaran, atau kelas, dan saringan "Di bawah 80%". Urutan server dipertahankan. */
export function saringGuru(baris, { cari, hanyaRendah }) {
  const q = cari.trim().toLowerCase();
  return baris.filter((b) => (!q || `${namaGuru(b)} ${b.nama_mapel ?? ''} ${namaKelas(b)}`.toLowerCase().includes(q))
    && (!hanyaRendah || rendahRealisasi(b)));
}

export const saringMurid = (baris, cari) => {
  const q = cari.trim().toLowerCase();
  return q ? baris.filter((m) => String(m.nama ?? '').toLowerCase().includes(q)) : baris;
};

export { hadirTepatWaktu };

/**
 * Rentang rekap realisasi. Sisi yang kosong memakai batas semester. Hasil: `{ galat }` atau `{ rentang: { dari, sampai } }`.
 */
export function susunRentang({ dari, sampai }, semester) {
  const mulai = semester?.tanggal_mulai;
  const selesai = semester?.tanggal_selesai;
  const a = dari || mulai;
  const z = sampai || selesai;
  if (a > z) return { galat: PESAN_URUTAN_TANGGAL };
  if (a < mulai || z > selesai) {
    return { galat: `Pilih tanggal di dalam semester ini, ${tanggalSingkat(mulai)} sampai ${tanggalSingkat(selesai)}.` };
  }
  return { rentang: { dari: a, sampai: z } };
}
