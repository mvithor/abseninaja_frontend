// Aturan murni agenda akademik: pilihan isian, pemeriksaan, tanggal, dan teks turunan. Tanpa React dan axios.
// Tanggal selalu string 'YYYY-MM-DD' zona sekolah; hitungan hari memakai UTC agar tidak bergeser.

import { ymdKeTanggal } from '../../components/forms/pemilih/formatPemilih.js';

export const JENIS_AGENDA = Object.freeze([
  { nilai: 'LIBUR_SEKOLAH', label: 'Libur sekolah' },
  { nilai: 'ASESMEN_HARIAN', label: 'Asesmen harian' },
  { nilai: 'ASESMEN_SUMATIF', label: 'Asesmen sumatif' },
  { nilai: 'UJIAN_AKHIR', label: 'Ujian akhir' },
  { nilai: 'KEGIATAN', label: 'Kegiatan sekolah' },
  { nilai: 'ADMINISTRASI', label: 'Administrasi' },
  { nilai: 'TETAP_MASUK', label: 'Tetap masuk pada hari libur' },
]);

export const LABEL_SIFAT = Object.freeze({
  LIBUR: 'Libur',
  MASUK_KBM: 'Masuk, ada pelajaran',
  MASUK_NON_KBM: 'Masuk, tanpa pelajaran',
  PULANG_CEPAT: 'Pulang cepat',
});

export const WARNA_SIFAT = Object.freeze({
  LIBUR: 'error',
  MASUK_KBM: 'success',
  MASUK_NON_KBM: 'warning',
  PULANG_CEPAT: 'info',
});

export const labelJenis = (jenis) => (
  JENIS_AGENDA.find((j) => j.nilai === jenis)?.label
  ?? { LIBUR_NASIONAL: 'Libur nasional', CUTI_BERSAMA: 'Cuti bersama' }[jenis]
  ?? 'Agenda'
);

/** Jam pulang hanya untuk hari Pulang Cepat; format API 'HH.mm'. */
const POLA_JAM_PULANG = /^([01]\d|2[0-3])\.[0-5]\d$/;
export const butuhJamPulang = (sifat) => sifat === 'PULANG_CEPAT';

/** 'pulang 11.00' untuk agenda Pulang Cepat yang membawa jam; selain itu ''. */
export const teksJamPulang = (sifat, jamPulang) => (butuhJamPulang(sifat) && jamPulang ? `pulang ${jamPulang}` : '');

/** Keadaan hari untuk ditampilkan, mis. 'Pulang cepat, pulang 11.00'. */
export function labelSifatHari(sifat, jamPulang) {
  return [LABEL_SIFAT[sifat] ?? sifat, teksJamPulang(sifat, jamPulang)].filter(Boolean).join(', ');
}

/** Pasangan sah menurut kontrak backend (operasional bagian 35.3 dan 52). */
export const sifatUntukJenis = (jenis) => {
  if (jenis === 'LIBUR_SEKOLAH') return ['LIBUR'];
  if (jenis === 'TETAP_MASUK') return ['MASUK_KBM', 'PULANG_CEPAT'];
  return ['MASUK_KBM', 'MASUK_NON_KBM', 'PULANG_CEPAT'];
};

/** Penjelasan akibat pilihan, ditampilkan di bawah isian. */
export function keteranganPilihan(jenis, sifat) {
  if (sifat === 'LIBUR') return 'Pada tanggal ini scan gerbang ditolak dan tidak ada alpa otomatis.';
  if (butuhJamPulang(sifat)) {
    const pulang = 'Scan pulang diterima mulai jam pulang ini; jadwal pelajaran tidak ikut dipotong.';
    return jenis === 'TETAP_MASUK'
      ? `Sekolah buka walaupun tanggalnya libur nasional atau libur mingguan. ${pulang}`
      : `${pulang} Pada libur nasional atau libur mingguan jam ini tidak berlaku. `
        + 'Pilih jenis "Tetap masuk pada hari libur" bila sekolah buka.';
  }
  if (jenis === 'TETAP_MASUK') return 'Sekolah buka walaupun tanggalnya libur nasional atau libur mingguan.';
  return 'Pada libur nasional atau libur mingguan, agenda ini tidak membuka sekolah. '
    + 'Pilih jenis "Tetap masuk pada hari libur" bila sekolah buka.';
}

export const PANJANG_JUDUL = Object.freeze({ min: 3, maks: 120 });
export const PANJANG_ALASAN = Object.freeze({ min: 3, maks: 300 });
/** Batas satu agenda agar salah ketik tahun tidak meliburkan sekolah setahun. */
export const HARI_AGENDA_MAKS = 93;

const MS_SEHARI = 24 * 60 * 60 * 1000;
export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Judul cadangan bila server mengirim judul kosong, `null`, atau hanya spasi. */
export const JUDUL_AGENDA_CADANGAN = 'Agenda tanpa judul';
/**
 * Judul agenda untuk ditampilkan atau dibacakan. Judul berisi dipertahankan apa adanya (tanpa dipangkas); yang kosong,
 * `null`, atau hanya spasi diganti `JUDUL_AGENDA_CADANGAN` sehingga tidak pernah tampil atau terbaca sebagai "null".
 */
export const judulAgendaTampil = (judul) => (String(judul ?? '').trim() ? String(judul) : JUDUL_AGENDA_CADANGAN);

export const adalahYMD = (teks) => (
  typeof teks === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(teks) && ymdKeTanggal(teks) !== null
);

const keMs = (ymd) => {
  const [tahun, bulan, hari] = ymd.split('-').map(Number);
  return Date.UTC(tahun, bulan - 1, hari);
};
const dariMs = (ms) => new Date(ms).toISOString().slice(0, 10);

export const selisihHari = (dari, sampai) => Math.round((keMs(sampai) - keMs(dari)) / MS_SEHARI);
export const geserHari = (ymd, jumlah) => dariMs(keMs(ymd) + jumlah * MS_SEHARI);

export function hariIniDiZona(zona, sekarang = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(sekarang);
}

/** '2026-12-25' menjadi 'Jumat, 25 Des 2026'. Nilai tak dikenal ditampilkan apa adanya. */
export function formatTanggal(ymd, { denganHari = true } = {}) {
  if (!adalahYMD(ymd)) return ymd || '-';
  const tanggal = new Date(keMs(ymd));
  const inti = `${tanggal.getUTCDate()} ${NAMA_BULAN[tanggal.getUTCMonth()].slice(0, 3)} ${tanggal.getUTCFullYear()}`;
  return denganHari ? `${NAMA_HARI[tanggal.getUTCDay()]}, ${inti}` : inti;
}

export function formatRentang(mulai, selesai) {
  if (!selesai || mulai === selesai) return formatTanggal(mulai);
  return `${formatTanggal(mulai, { denganHari: false })} sampai ${formatTanggal(selesai, { denganHari: false })}`;
}

// Bulan ditulis 'YYYY-MM'.
export function rentangBulan(bulan) {
  const [tahun, nomor] = bulan.split('-').map(Number);
  return { dari: `${bulan}-01`, sampai: dariMs(Date.UTC(tahun, nomor, 0)) };
}

export function geserBulan(bulan, jumlah) {
  const [tahun, nomor] = bulan.split('-').map(Number);
  return dariMs(Date.UTC(tahun, nomor - 1 + jumlah, 1)).slice(0, 7);
}

export function labelBulan(bulan) {
  const [tahun, nomor] = bulan.split('-').map(Number);
  return `${NAMA_BULAN[nomor - 1]} ${tahun}`;
}

export const urutkanTanggal = (daftar) => [...daftar].sort((a, b) => (
  String(a.tanggal_mulai).localeCompare(String(b.tanggal_mulai))
  || String(a.tanggal_selesai).localeCompare(String(b.tanggal_selesai))
));

export function isianAgenda(agenda) {
  return {
    jenis: agenda?.jenis ?? 'LIBUR_SEKOLAH',
    sifat_hari: agenda?.sifat_hari ?? 'LIBUR',
    jam_pulang: agenda?.jam_pulang ?? '',
    judul: agenda?.judul ?? '',
    tanggal_mulai: agenda?.tanggal_mulai ?? '',
    tanggal_selesai: agenda?.tanggal_selesai ?? '',
  };
}

/** Mengganti jenis sekaligus membetulkan sifat hari yang tidak lagi cocok. */
export function gantiJenis(isian, jenis) {
  const boleh = sifatUntukJenis(jenis);
  return { ...isian, jenis, sifat_hari: boleh.includes(isian.sifat_hari) ? isian.sifat_hari : boleh[0] };
}

/** @returns objek galat per bidang; kosong berarti isian sah. */
export function validasiAgenda(isian) {
  const galat = {};
  if (!JENIS_AGENDA.some((j) => j.nilai === isian.jenis)) galat.jenis = 'Pilih jenis agenda.';
  if (!sifatUntukJenis(isian.jenis).includes(isian.sifat_hari)) {
    galat.sifat_hari = 'Pilih keadaan sekolah pada hari itu.';
  }
  if (butuhJamPulang(isian.sifat_hari) && !POLA_JAM_PULANG.test(isian.jam_pulang ?? '')) {
    galat.jam_pulang = 'Isi jam pulang.';
  }
  const judul = isian.judul.trim();
  if (judul.length < PANJANG_JUDUL.min) galat.judul = `Judul minimal ${PANJANG_JUDUL.min} huruf.`;
  else if (judul.length > PANJANG_JUDUL.maks) galat.judul = `Judul maksimal ${PANJANG_JUDUL.maks} huruf.`;
  if (!adalahYMD(isian.tanggal_mulai)) galat.tanggal_mulai = 'Isi tanggal mulai.';
  if (!adalahYMD(isian.tanggal_selesai)) {
    galat.tanggal_selesai = 'Isi tanggal selesai. Untuk satu hari, samakan dengan tanggal mulai.';
  } else if (!galat.tanggal_mulai) {
    const jarak = selisihHari(isian.tanggal_mulai, isian.tanggal_selesai);
    if (jarak < 0) galat.tanggal_selesai = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
    else if (isian.jenis === 'TETAP_MASUK' && jarak > 0) {
      galat.tanggal_selesai = 'Tetap masuk hanya untuk satu tanggal. Samakan dengan tanggal mulai.';
    }
    else if (jarak + 1 > HARI_AGENDA_MAKS) {
      galat.tanggal_selesai = `Satu agenda maksimal ${HARI_AGENDA_MAKS} hari. Periksa tahunnya.`;
    }
  }
  return galat;
}

/** Badan POST dan PUT. Hanya bidang yang dikenal kontrak; server menolak bidang lain. */
export function susunBadanAgenda(isian, agendaLama = null) {
  return {
    jenis: isian.jenis,
    sifat_hari: isian.sifat_hari,
    // Hanya dikirim untuk Pulang Cepat: server yang belum mengenal bidang ini menolak badan yang memuatnya.
    ...(butuhJamPulang(isian.sifat_hari) ? { jam_pulang: isian.jam_pulang } : {}),
    judul: isian.judul.trim(),
    // Tabel tidak punya kolom keterangan; API hanya menerima null.
    keterangan: null,
    tanggal_mulai: isian.tanggal_mulai,
    tanggal_selesai: isian.tanggal_selesai,
    ...(agendaLama ? { diperbarui_pada: agendaLama.diperbarui_pada } : {}),
  };
}

export const tambahKonfirmasiLampau = (badan, alasan) => ({
  ...badan, konfirmasi_lampau: true, alasan: alasan.trim(),
});

/** Benar bila salah satu agenda (nilai lama atau baru) sudah mulai sebelum hari ini. */
export const menyentuhLampau = (hariIni, ...daftar) => (
  daftar.some((a) => Boolean(a?.tanggal_mulai) && a.tanggal_mulai < hariIni)
);

const gabungNama = (daftar) => (
  daftar.length > 1 ? `${daftar.slice(0, -1).join(', ')} dan ${daftar.at(-1)}` : daftar[0]
);

// Kode peringatan kalender yang diperbaiki di menu Hari. SEMESTER_TANPA_TANGGAL sengaja tidak ditampilkan di sini.
const PERINGATAN_POLA = {
  POLA_BELUM_DIATUR: () => 'Pola mingguan belum diatur. Isi hari masuk dan libur di menu Hari.',
  POLA_TIDAK_LENGKAP: (hari) => hari && (
    `Pola mingguan belum lengkap untuk hari ${hari}. Lengkapi di menu Hari agar sistem tahu hari itu masuk atau libur.`
  ),
  POLA_BERTENTANGAN: (hari) => hari && (
    `Hari ${hari} tercatat masuk sekaligus libur. Rapikan di menu Hari.`
  ),
  NAMA_HARI_TIDAK_DIKENAL: () => 'Ada nama hari di menu Hari yang tidak dikenali. Periksa ejaannya.',
};

/** Kalimat peringatan pola mingguan dari `peringatan` kalender akademik; null bila tidak ada. */
export function teksPeringatanPola(peringatan) {
  if (!Array.isArray(peringatan)) return null;
  const kalimat = peringatan
    .map((p) => PERINGATAN_POLA[p?.kode]?.(Array.isArray(p.hari) && p.hari.length > 0 ? gabungNama(p.hari) : ''))
    .filter(Boolean);
  return kalimat.length > 0 ? kalimat.join(' ') : null;
}

/**
 * Ringkasan `dampak` sesudah simpan. Agenda yang diisi mundur tidak menghapus apa pun, jadi jumlahnya
 * hanya dilaporkan. null bila server tidak mengirim dampak.
 */
export function ringkasDampak(dampak) {
  if (!dampak || typeof dampak !== 'object') return null;
  const murid = Number(dampak.alpa_otomatis_sudah_ada) || 0;
  const pegawai = Number(dampak.tk_pegawai_otomatis_sudah_ada) || 0;
  const bagian = [];
  if (murid > 0) bagian.push(`${murid} alpa otomatis murid`);
  if (pegawai > 0) bagian.push(`${pegawai} Tanpa Keterangan otomatis pegawai`);
  if (bagian.length === 0) {
    return { adaCatatan: false, teks: 'Tidak ada alpa atau Tanpa Keterangan otomatis pada tanggal ini.' };
  }
  return {
    adaCatatan: true,
    teks: `Pada tanggal ini sudah tercatat ${bagian.join(' dan ')}. Catatan itu tidak dihapus atau diubah.`,
  };
}

const PESAN_BERHASIL = { tambah: 'Agenda ditambahkan.', ubah: 'Agenda diperbarui.', hapus: 'Agenda dihapus.' };

/** Isi pemberitahuan sesudah tulis berhasil: pesan server dan ringkasan dampak. */
export const susunHasil = (jawaban, aksi) => ({
  pesan: jawaban.pesan ?? PESAN_BERHASIL[aksi],
  dampak: ringkasDampak(jawaban.dampak),
});

/** Libur nasional pada kalender sekolah (sudah disaring server menurut naungan). */
export const liburNasionalDariKalender = (hari) => (
  Array.isArray(hari) ? hari.filter((h) => h?.sumber === 'LIBUR_NASIONAL') : []
);

/** Agenda yang belum selesai, yang paling dekat lebih dulu. */
export function agendaTerdekat(daftar, hariIni, batas = 5) {
  return urutkanTanggal(daftar.filter((a) => adalahYMD(a?.tanggal_mulai) && a.tanggal_selesai >= hariIni))
    .slice(0, batas);
}

export function jarakWaktu(agenda, hariIni) {
  if (agenda.tanggal_mulai <= hariIni) {
    return agenda.tanggal_mulai === agenda.tanggal_selesai ? 'Hari ini' : 'Sedang berlangsung';
  }
  const jarak = selisihHari(hariIni, agenda.tanggal_mulai);
  return jarak === 1 ? 'Besok' : `${jarak} hari lagi`;
}
