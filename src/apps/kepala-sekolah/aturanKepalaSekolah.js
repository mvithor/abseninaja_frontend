// Aturan murni dashboard kepala sekolah (DK-A): validasi masukan, label baku, dan penyusun data tampil.
// Tanpa React dan tanpa axios. Semua angka dihitung server; berkas ini hanya memilih, memberi label, dan menata.
// Kontrak: operasional.MD backend bagian 39.

import {
  LABEL_SIFAT, NAMA_BULAN, adalahYMD, formatTanggal, selisihHari,
} from '../agenda-akademik/aturanAgenda.js';

export const URL_KEPSEK = Object.freeze({
  ringkasan: '/dashboard/kepala-sekolah',
  kehadiran: '/dashboard/kepala-sekolah/kehadiran-murid',
  perhatian: '/dashboard/kepala-sekolah/murid-perlu-perhatian',
  pegawai: '/dashboard/kepala-sekolah/kehadiran-pegawai',
  pmb: '/dashboard/kepala-sekolah/pmb',
  bantuan: '/dashboard/kepala-sekolah/bantuan',
});

// ---------------------------------------------------------------------------------------------
// Tanggal dan rentang
// ---------------------------------------------------------------------------------------------

/** Jendela tanggal yang diterima server (inklusif). Di luar jendela dijawab 400. */
export const BATAS_TANGGAL = Object.freeze({ min: '2000-01-01', maks: '2100-12-31' });
/** Rentang `dari` sampai `sampai` paling banyak 400 hari (dihitung inklusif; klien memilih sisi yang lebih ketat). */
export const HARI_RENTANG_MAKS = 400;

export const PESAN_TANGGAL = Object.freeze({
  kosong: 'Tanggal belum diisi.',
  tidakSah: 'Tanggal tidak sah.',
  luarJendela: 'Tanggal harus antara 1 Januari 2000 dan 31 Desember 2100.',
  depan: 'Tanggal tidak boleh sesudah hari ini.',
  separuh: 'Isi tanggal mulai dan tanggal akhir, atau kosongkan keduanya.',
  terbalik: 'Tanggal mulai tidak boleh sesudah tanggal akhir.',
  terlaluPanjang: 'Rentang paling lama 400 hari.',
});

/** Pesan galat untuk satu tanggal, atau null bila boleh dikirim. */
export function pesanTanggal(ymd, hariIni) {
  if (ymd === null || ymd === undefined || ymd === '') return PESAN_TANGGAL.kosong;
  if (!adalahYMD(ymd)) return PESAN_TANGGAL.tidakSah;
  if (ymd < BATAS_TANGGAL.min || ymd > BATAS_TANGGAL.maks) return PESAN_TANGGAL.luarJendela;
  if (hariIni && ymd > hariIni) return PESAN_TANGGAL.depan;
  return null;
}

export const bolehKirimTanggal = (ymd, hariIni) => pesanTanggal(ymd, hariIni) === null;

/** Pesan galat untuk rentang opsional (`dari` dan `sampai` keduanya atau tidak sama sekali), atau null. */
export function pesanRentang({ dari, sampai } = {}, hariIni) {
  const adaDari = dari !== null && dari !== undefined && dari !== '';
  const adaSampai = sampai !== null && sampai !== undefined && sampai !== '';
  if (!adaDari && !adaSampai) return null;
  if (adaDari !== adaSampai) return PESAN_TANGGAL.separuh;
  const salahDari = pesanTanggal(dari, hariIni);
  if (salahDari) return salahDari;
  const salahSampai = pesanTanggal(sampai, hariIni);
  if (salahSampai) return salahSampai;
  if (dari > sampai) return PESAN_TANGGAL.terbalik;
  if (selisihHari(dari, sampai) + 1 > HARI_RENTANG_MAKS) return PESAN_TANGGAL.terlaluPanjang;
  return null;
}

/** Rentang yang boleh dikirim, atau null bila kosong atau tidak sah (tidak pernah mengirim separuh). */
export function rentangUntukKirim({ dari, sampai } = {}, hariIni) {
  if (!dari || !sampai) return null;
  return pesanRentang({ dari, sampai }, hariIni) === null ? { dari, sampai } : null;
}

// ---------------------------------------------------------------------------------------------
// Jenis daftar perlu perhatian
// ---------------------------------------------------------------------------------------------

export const JENIS_PERHATIAN = Object.freeze([
  { nilai: 'beruntun', label: 'Sering tanpa keterangan' },
  { nilai: 'tinggi', label: 'Absen tinggi' },
  { nilai: 'terlambat', label: 'Terlambat berulang' },
  { nilai: 'tugas', label: 'Tugas tidak dikumpulkan' },
  { nilai: 'nilai', label: 'Nilai di bawah KKTP' },
]);
export const LIMIT_PERHATIAN = 25;
export const HALAMAN_MAKS = 1000;

export const adalahJenisPerhatian = (jenis) => JENIS_PERHATIAN.some((j) => j.nilai === jenis);
export const jenisPerhatianAman = (jenis) => (adalahJenisPerhatian(jenis) ? jenis : JENIS_PERHATIAN[0].nilai);

/**
 * Parameter GET /murid/perlu-perhatian. Hanya kunci yang dikenal kontrak; `dari` dan `sampai` dikirim
 * berpasangan atau tidak sama sekali. Halaman di luar 1 sampai 1000 dirapikan.
 */
export function paramPerhatian({
  jenis, dari, sampai, limit = LIMIT_PERHATIAN, halaman = 1,
} = {}) {
  const param = {
    jenis: jenisPerhatianAman(jenis),
    limit: Math.min(100, Math.max(1, Math.trunc(Number(limit)) || LIMIT_PERHATIAN)),
    halaman: Math.min(HALAMAN_MAKS, Math.max(1, Math.trunc(Number(halaman)) || 1)),
  };
  if (dari && sampai) {
    param.dari = dari;
    param.sampai = sampai;
  }
  return param;
}

// ---------------------------------------------------------------------------------------------
// Tindak lanjut: label baku
// ---------------------------------------------------------------------------------------------

export const STATUS_TINDAK_LANJUT = Object.freeze([
  { nilai: 'BELUM', label: 'Belum ditindaklanjuti', warna: 'warning' },
  { nilai: 'DITERUSKAN_WALI_KELAS', label: 'Diteruskan ke wali kelas', warna: 'info' },
  { nilai: 'DITERUSKAN_BK', label: 'Diteruskan ke BK', warna: 'info' },
  { nilai: 'SELESAI', label: 'Selesai', warna: 'success' },
]);

/** Label tampil status; kode tak dikenal tampil sebagai kodenya, kosong menjadi "Belum ditindaklanjuti". */
export function labelStatusTindakLanjut(kode) {
  if (kode === null || kode === undefined || kode === '') return STATUS_TINDAK_LANJUT[0].label;
  return STATUS_TINDAK_LANJUT.find((s) => s.nilai === kode)?.label ?? String(kode);
}

export const warnaStatusTindakLanjut = (kode) => (
  STATUS_TINDAK_LANJUT.find((s) => s.nilai === (kode ?? 'BELUM'))?.warna ?? 'default'
);

export const adalahStatusTindakLanjut = (kode) => STATUS_TINDAK_LANJUT.some((s) => s.nilai === kode);

const LABEL_KODE_CATATAN = Object.freeze({
  HUBUNGI_WALI: 'Hubungi wali',
  KUNJUNGAN_RUMAH: 'Kunjungan rumah',
  PANTAU_LANJUT: 'Pantau lanjut',
  SELESAI_TANPA_TINDAKAN: 'Selesai tanpa tindakan',
});

/** Label tampil kode catatan baku; kode tak dikenal tampil sebagai kodenya, kosong menjadi null. */
export function labelKodeCatatan(kode) {
  if (kode === null || kode === undefined || kode === '') return null;
  return Object.hasOwn(LABEL_KODE_CATATAN, kode) ? LABEL_KODE_CATATAN[kode] : String(kode);
}

/**
 * Pilihan catatan dari `meta.kode_catatan` jawaban server. Hanya kode di daftar itu yang menjadi pilihan;
 * tanpa daftar, tidak ada pilihan (tanpa isian teks bebas sama sekali). Larik teks atau larik objek `{kode}`.
 */
export function pilihanCatatan(kodeCatatan) {
  if (!Array.isArray(kodeCatatan)) return [];
  const lihat = new Set();
  const hasil = [];
  kodeCatatan.forEach((butir) => {
    const kode = typeof butir === 'string' ? butir : butir?.kode;
    if (typeof kode !== 'string' || kode === '' || lihat.has(kode)) return;
    lihat.add(kode);
    hasil.push({ kode, label: labelKodeCatatan(kode) });
  });
  return hasil;
}

/**
 * Badan POST tindak lanjut. Status wajib salah satu dari empat; catatan hanya bila termasuk pilihan dari server
 * (kosong berarti tidak dikirim). Mengembalikan null bila status tidak sah.
 */
export function badanTindakLanjut({ status, catatan }, kodeCatatan) {
  if (!adalahStatusTindakLanjut(status)) return null;
  const badan = { status };
  const boleh = pilihanCatatan(kodeCatatan).some((p) => p.kode === catatan);
  if (catatan && boleh) badan.catatan = catatan;
  return badan;
}

// ---------------------------------------------------------------------------------------------
// Daftar murid perlu perhatian
// ---------------------------------------------------------------------------------------------

export const NAMA_MURID_KOSONG = 'Murid tanpa nama';
export const KELAS_KOSONG = 'Kelas belum tercatat';

const teksKosong = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);
const teksAtau = (nilai, cadangan) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : cadangan);
const angkaAtauNull = (nilai) => (typeof nilai === 'number' && Number.isFinite(nilai) ? nilai : null);

const FORMAT_PERSEN = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/**
 * Persen alpa sebagaimana diberikan server (`persen_alpa`, sampai dua desimal), ditulis dengan pemformat angka
 * Indonesia (koma desimal). Presisi server dipertahankan dan tidak dihitung ulang.
 */
export function formatPersen(nilai) {
  const angka = angkaAtauNull(nilai);
  if (angka === null) return '-';
  return `${FORMAT_PERSEN.format(angka)} persen`;
}

/**
 * "2026-12-01" atau "2026-12" menjadi "Des 2026" (nama bulan Indonesia). Teks lain tampil apa adanya; kosong menjadi null.
 */
export function labelBulanTahun(bulan) {
  const teks = teksAtau(bulan, null);
  if (!teks) return null;
  const cocok = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(teks);
  if (!cocok) return teks;
  const nomor = Number(cocok[2]);
  if (nomor < 1 || nomor > 12) return teks;
  return `${NAMA_BULAN[nomor - 1].slice(0, 3)} ${cocok[1]}`;
}

/** Keterangan jumlah menurut jenis, mis. "3 hari beruntun", "4 dari 20 hari sekolah". */
/** Jendela daftar "sering tanpa keterangan" (kontrak: meta.jendela_hari_sekolah). */
const JENDELA_HARI = 5;

/** Angka besar, satuan, dan catatan di bawahnya untuk satu baris daftar (rancangan: "3 kali" dan "dalam 5 hari sekolah"). */
export function rincianJumlah(jenis, baris, jendela = JENDELA_HARI) {
  const angka = angkaAtauNull(baris?.jumlah);
  // Tanpa angka, tidak ada satuan dan catatan: baris tidak boleh membaca "- dalam 5 hari sekolah".
  if (angka === null) return { angka: null, satuan: '', catatan: null };
  if (jenis === 'tinggi') {
    const hari = angkaAtauNull(baris?.hari_sekolah);
    return { angka, satuan: 'hari', catatan: hari === null ? 'tanpa keterangan' : `dari ${hari} hari sekolah` };
  }
  if (jenis === 'terlambat') return { angka, satuan: 'kali', catatan: 'terlambat' };
  if (jenis === 'tugas') return { angka, satuan: 'tugas', catatan: 'tidak dikumpulkan' };
  if (jenis === 'nilai') return { angka, satuan: 'mapel', catatan: 'di bawah KKTP' };
  return { angka, satuan: 'kali', catatan: `dalam ${jendela} hari sekolah` };
}

const sel = (label, nilai, satuan, sub, aktif) => ({ label, nilai, satuan, sub, aktif });
const KOSONG_SEL = (label, sub, aktif = false) => sel(label, '-', '', sub, aktif);
const NAMA_DI_SUB = 2;

/** `tugas` dari baris daftar atau rincian (server memberi null bila murid tak punya tugas jatuh tempo pada periode). */
export function susunTugasMurid(t) {
  if (t === null || typeof t !== 'object' || Array.isArray(t)) return null;
  const jatuhTempo = angkaAtauNull(t.jatuh_tempo);
  const tidakDikumpulkan = angkaAtauNull(t.tidak_dikumpulkan);
  if (jatuhTempo === null || tidakDikumpulkan === null) return null;
  return {
    jatuhTempo,
    tidakDikumpulkan,
    persen: angkaAtauNull(t.persen),
    perMapel: (Array.isArray(t.per_mapel) ? t.per_mapel : [])
      .filter((x) => typeof x?.mapel === 'string' && x.mapel.trim() !== '')
      .map((x) => ({ mapel: x.mapel.trim(), jatuhTempo: angkaAtauNull(x.jatuh_tempo), tidakDikumpulkan: angkaAtauNull(x.tidak_dikumpulkan) })),
  };
}

/** `nilai` dari baris daftar atau rincian; urutan mapel dari server dipertahankan. */
export function susunNilaiMurid(n) {
  if (n === null || typeof n !== 'object' || Array.isArray(n)) return null;
  const dinilai = angkaAtauNull(n.jumlah_mapel_dinilai);
  const diBawahKktp = angkaAtauNull(n.di_bawah_kktp);
  if (dinilai === null || diBawahKktp === null) return null;
  return {
    jumlahDinilai: dinilai,
    diBawahKktp,
    mapel: (Array.isArray(n.mapel) ? n.mapel : [])
      .filter((x) => typeof x?.mapel === 'string' && x.mapel.trim() !== '')
      .map((x) => ({ mapel: x.mapel.trim(), nilai: angkaAtauNull(x.nilai), kktp: angkaAtauNull(x.kktp), diBawah: x.di_bawah === true })),
  };
}

/** `memenuhi_batas`: tiga boolean; objek lain (atau tanpa objek) menjadi null supaya sel tidak menyala karena dugaan. */
export function susunMemenuhiBatas(m) {
  if (m === null || typeof m !== 'object' || Array.isArray(m)) return null;
  return { tanpa_keterangan: m.tanpa_keterangan === true, tugas: m.tugas === true, nilai: m.nilai === true };
}

const selTugas = (tugas, aktif) => {
  if (!tugas) return KOSONG_SEL('Tugas tidak dikumpulkan', 'Belum ada tugas');
  const sub = tugas.persen === null ? '' : `${Math.round(tugas.persen)}% dari tugas jatuh tempo`;
  return sel('Tugas tidak dikumpulkan', String(tugas.tidakDikumpulkan), `dari ${tugas.jatuhTempo} tugas`, sub, aktif);
};

const selNilai = (nilai, aktif) => {
  if (!nilai) return KOSONG_SEL('Nilai di bawah KKTP', 'Belum ada penilaian');
  // Mapel tanpa KKTP tidak dinilai: bila semuanya begitu, "0 dari 0 mapel" akan menyesatkan.
  if (nilai.jumlahDinilai === 0) return KOSONG_SEL('Nilai di bawah KKTP', 'KKTP belum diisi');
  const di = nilai.mapel.filter((x) => x.diBawah).map((x) => x.mapel);
  const sub = di.length === 0
    ? 'Semua mapel mencapai KKTP'
    : `${di.slice(0, NAMA_DI_SUB).join(', ')}${di.length > NAMA_DI_SUB ? `, dan ${di.length - NAMA_DI_SUB} lainnya` : ''}`;
  return sel('Nilai di bawah KKTP', String(nilai.diBawahKktp), `dari ${nilai.jumlahDinilai} mapel`, sub, aktif);
};

/**
 * Tiga sel indikator satu murid (rancangan 16 Des): tanpa keterangan, tugas tidak dikumpulkan, nilai di bawah KKTP. Tugas dan
 * nilai dari `tugas` dan `nilai` baris (null = tidak ada tugas atau penilaian pada periode). `aktif` mengikuti `memenuhi_batas`
 * server, bukan angka mentah, dan menyalakan penanda "Memenuhi batas". Daftar tugas dan nilai tidak membawa hitungan hari
 * tanpa keterangan, jadi sel pertamanya "-" (tetap menyala bila server menyatakan murid memenuhi batas itu).
 */
export function indikatorPerhatian(jenis, baris) {
  const angka = baris?.angka ?? null;
  const memenuhi = baris?.memenuhi ?? null;
  const sub = [baris?.catatan, baris?.persenAlpa && `Alpa ${baris.persenAlpa}`, baris?.bulan].filter(Boolean).join(', ');
  let pertama;
  if (jenis === 'tugas' || jenis === 'nilai') {
    // `jumlah` pada daftar ini adalah jumlah tugas atau mapel, bukan hari tanpa keterangan.
    pertama = KOSONG_SEL('Tanpa keterangan', '', memenuhi?.tanpa_keterangan === true);
  } else if (angka === null) {
    pertama = KOSONG_SEL(jenis === 'terlambat' ? 'Terlambat' : 'Tanpa keterangan', '');
  } else {
    // Terlambat berdiri sendiri (daftarnya sendiri); tanpa keterangan mengikuti server bila ada.
    const aktif = jenis === 'terlambat' || !memenuhi || memenuhi.tanpa_keterangan;
    pertama = sel(jenis === 'terlambat' ? 'Terlambat' : 'Tanpa keterangan', String(angka), baris.satuan, sub, aktif);
  }
  return [
    pertama,
    selTugas(baris?.tugas ?? null, memenuhi?.tugas === true),
    selNilai(baris?.nilai ?? null, memenuhi?.nilai === true),
  ];
}

/** Ambang dari `meta.ambang` server: hanya bilangan bulat positif yang dipakai, selain itu `null`. */
const ambangAtau = (ambang, kunci) => {
  const n = ambang?.[kunci];
  return Number.isInteger(n) && n > 0 ? n : null;
};

/**
 * Kalimat pengantar tiap daftar di bawah tab. Angka batas dari `meta.ambang` (server); tanpa ambang, tiga daftar lama memakai
 * kalimat lamanya dan dua daftar akademik tidak menyebut angka (tidak ada angka tetap di kode untuk keduanya).
 */
export function uraianPerhatian(jenis, jendela = JENDELA_HARI, ambang = null) {
  if (jenis === 'tugas') {
    const min = ambangAtau(ambang, 'tugas_tidak_dikumpulkan_min');
    return `${min === null ? 'Tugas tidak dikumpulkan melewati batas' : `${min} tugas atau lebih tidak dikumpulkan`} dari tugas yang jatuh tempo dalam periode.`;
  }
  if (jenis === 'nilai') {
    const min = ambangAtau(ambang, 'nilai_di_bawah_kktp_mapel_min');
    const batas = min === null ? 'melewati batas' : `pada ${min} mata pelajaran atau lebih`;
    return `Nilai di bawah KKTP ${batas}, pada penilaian terakhir tiap mata pelajaran dalam periode.`;
  }
  if (jenis === 'tinggi') return `Tanpa keterangan ${ambangAtau(ambang, 'tanpa_keterangan_persen_min') ?? 10} persen atau lebih dari hari sekolah dalam satu bulan.`;
  if (jenis === 'terlambat') return `Terlambat ${ambangAtau(ambang, 'terlambat_min') ?? 3} kali atau lebih dalam periode.`;
  const hari = ambangAtau(ambang, 'tanpa_keterangan_jendela_hari_sekolah') ?? jendela;
  return `Tanpa keterangan ${ambangAtau(ambang, 'tanpa_keterangan_beruntun_min') ?? 2} kali atau lebih dalam ${hari} hari sekolah terakhir.`;
}

export function keteranganJumlah(jenis, baris, jendela = JENDELA_HARI) {
  const jumlah = angkaAtauNull(baris?.jumlah);
  if (jumlah === null) return '-';
  if (jenis === 'tinggi') {
    const hari = angkaAtauNull(baris?.hari_sekolah);
    return hari === null ? `${jumlah} hari alpa` : `${jumlah} dari ${hari} hari sekolah`;
  }
  if (jenis === 'terlambat') return `${jumlah} kali terlambat`;
  if (jenis === 'tugas') return `${jumlah} tugas tidak dikumpulkan`;
  if (jenis === 'nilai') return `${jumlah} mata pelajaran di bawah KKTP`;
  return `${jumlah} kali dalam ${jendela} hari sekolah`;
}

/** Baris tabel dari jawaban server; baris tanpa id murid dibuang karena tidak dapat dibuka. */
export function susunDaftarPerhatian(respons) {
  const meta = respons?.meta ?? {};
  const jenis = jenisPerhatianAman(meta.jenis);
  const data = Array.isArray(respons?.data) ? respons.data : [];
  const baris = data
    .filter((b) => Number.isInteger(b?.siswa_id))
    .map((b) => ({
      siswaId: b.siswa_id,
      nama: teksAtau(b.nama, NAMA_MURID_KOSONG),
      kelas: teksAtau(b.kelas, KELAS_KOSONG),
      jumlah: angkaAtauNull(b.jumlah),
      // Hanya bila lebih dari nol; server lama tidak mengirimnya.
      ...(angkaAtauNull(b.izin_menunggu) > 0 && { izinMenunggu: angkaAtauNull(b.izin_menunggu) }),
      keteranganJumlah: keteranganJumlah(jenis, b, meta.jendela_hari_sekolah ?? JENDELA_HARI),
      ...rincianJumlah(jenis, b, meta.jendela_hari_sekolah ?? JENDELA_HARI),
      bulan: labelBulanTahun(b.bulan),
      persenAlpa: jenis === 'tinggi' ? formatPersen(b.persen_alpa) : null,
      tugas: susunTugasMurid(b.tugas),
      nilai: susunNilaiMurid(b.nilai),
      memenuhi: susunMemenuhiBatas(b.memenuhi_batas),
      status: b.status_tindak_lanjut ?? 'BELUM',
      statusLabel: labelStatusTindakLanjut(b.status_tindak_lanjut),
      statusWarna: warnaStatusTindakLanjut(b.status_tindak_lanjut),
      tanggalTindakLanjut: b.tindak_lanjut_pada ? tanggalDariWaktu(b.tindak_lanjut_pada, meta.zona) : null,
    }));
  return {
    jenis,
    baris,
    halaman: Number.isInteger(meta.halaman) ? meta.halaman : 1,
    adaHalamanBerikutnya: meta.ada_halaman_berikutnya === true,
    dari: typeof meta.dari === 'string' ? meta.dari : null,
    sampai: typeof meta.sampai === 'string' ? meta.sampai : null,
  };
}

/** Riwayat tindak lanjut: baris dan pilihan kode catatan dari server. */
export function susunRiwayat(respons) {
  const meta = respons?.meta ?? {};
  const data = Array.isArray(respons?.data) ? respons.data : [];
  return {
    baris: data.map((b, urut) => ({
      kunci: b?.id ?? `r-${urut}`,
      statusLabel: labelStatusTindakLanjut(b?.status),
      statusWarna: warnaStatusTindakLanjut(b?.status),
      catatanLabel: labelKodeCatatan(b?.catatan),
      tanggal: b?.created_at ? tanggalDariWaktu(b.created_at, meta.zona) : null,
    })),
    pilihanCatatan: pilihanCatatan(meta.kode_catatan),
    adaHalamanBerikutnya: meta.ada_halaman_berikutnya === true,
    halaman: Number.isInteger(meta.halaman) ? meta.halaman : 1,
  };
}

export const PESAN_RINCIAN_TIDAK_ADA = 'Rincian murid ini tidak tersedia. Tutup panel lalu muat ulang daftar.';

const STATUS_HARI_RINCIAN = Object.freeze(['hadir', 'terlambat', 'sakit', 'izin', 'tanpa_keterangan', 'belum_ada_catatan']);

/**
 * GET /murid/perlu-perhatian/:murid_id/rincian menjadi bentuk layar. Hanya bentuk yang dikenal yang dibawa: tidak ada
 * peringkat, skor, atau nama penulis catatan. `belum_ada_catatan` tetap status sendiri (bukan tanpa keterangan).
 */
export function susunRincianMurid(respons) {
  const data = respons?.data !== null && typeof respons?.data === 'object' && !Array.isArray(respons.data) ? respons.data : {};
  const meta = respons?.meta ?? data.meta ?? {};
  const keh = data.kehadiran ?? {};
  const rk = keh.ringkasan ?? {};
  const tl = data.tindak_lanjut ?? {};
  const zona = meta.zona;
  return {
    murid: {
      siswaId: Number.isInteger(data.murid?.siswa_id) ? data.murid.siswa_id : null,
      nama: teksAtau(data.murid?.nama, NAMA_MURID_KOSONG),
      kelas: teksAtau(data.murid?.kelas, KELAS_KOSONG),
    },
    kehadiran: {
      dari: typeof keh.dari === 'string' ? keh.dari : null,
      sampai: typeof keh.sampai === 'string' ? keh.sampai : null,
      hari: (Array.isArray(keh.hari) ? keh.hari : [])
        .filter((h) => typeof h?.tanggal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.tanggal) && STATUS_HARI_RINCIAN.includes(h.status))
        // Izin yang masih menunggu keputusan bukan tanpa keterangan: statusnya sendiri di layar.
        .map((h) => ({ tanggal: h.tanggal, status: h.izin_menunggu === true ? 'izin_menunggu' : h.status })),
      ringkasan: {
        hariSekolah: angkaAtauNull(rk.hari_sekolah),
        hadir: angkaAtauNull(rk.hadir),
        terlambat: angkaAtauNull(rk.terlambat),
        sakit: angkaAtauNull(rk.sakit),
        izin: angkaAtauNull(rk.izin),
        tanpaKeterangan: angkaAtauNull(rk.tanpa_keterangan),
        belumAdaCatatan: angkaAtauNull(rk.belum_ada_catatan),
        ...(angkaAtauNull(rk.izin_menunggu) !== null && { izinMenunggu: angkaAtauNull(rk.izin_menunggu) }),
      },
    },
    tugas: susunTugasMurid(data.tugas),
    nilai: susunNilaiMurid(data.nilai),
    memenuhi: susunMemenuhiBatas(data.memenuhi_batas),
    tindakLanjut: {
      status: tl.status ?? 'BELUM',
      statusLabel: labelStatusTindakLanjut(tl.status),
      statusWarna: warnaStatusTindakLanjut(tl.status),
      pada: tl.pada ? tanggalDariWaktu(tl.pada, zona) : null,
      riwayat: (Array.isArray(tl.riwayat) ? tl.riwayat : []).slice(0, 10).map((b, urut) => ({
        kunci: b?.id ?? `r-${urut}`,
        statusLabel: labelStatusTindakLanjut(b?.status),
        catatanLabel: labelKodeCatatan(b?.catatan),
        tanggal: b?.created_at ? tanggalDariWaktu(b.created_at, zona) : null,
      })),
      adaLebih: tl.ada_lebih === true,
    },
    ambang: meta.ambang ?? null,
  };
}

/** Tombol Berikutnya: mengikuti `ada_halaman_berikutnya` server, tetapi tidak melewati halaman 1000 (batas kontrak). */
export const bolehHalamanBerikutnya = (adaHalamanBerikutnya, halaman) => (
  adaHalamanBerikutnya === true && Number(halaman) < HALAMAN_MAKS
);

// ---------------------------------------------------------------------------------------------
// Waktu pembaruan dan label kartu
// ---------------------------------------------------------------------------------------------

const SINGKATAN_ZONA = Object.freeze({
  'Asia/Jakarta': 'WIB', 'Asia/Makassar': 'WITA', 'Asia/Jayapura': 'WIT',
});

const bagianWaktu = (waktu, zona) => {
  // null, kosong, atau bukan teks/angka bukan cap waktu (new Date(null) adalah awal epoch, bukan "tidak ada").
  if ((typeof waktu !== 'string' || waktu.trim() === '') && typeof waktu !== 'number') return null;
  const tanggal = new Date(waktu);
  if (Number.isNaN(tanggal.getTime())) return null;
  let bagian;
  try {
    bagian = new Intl.DateTimeFormat('en-CA', {
      timeZone: zona || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(tanggal);
  } catch {
    return null;
  }
  const ambil = (jenis) => bagian.find((b) => b.type === jenis)?.value;
  return {
    tanggal: `${ambil('year')}-${ambil('month')}-${ambil('day')}`,
    jam: `${ambil('hour')}.${ambil('minute')}`,
  };
};

/** Tanggal (YYYY-MM-DD) dari waktu ISO menurut zona; waktu tak sah menjadi null. */
export function tanggalDariWaktu(waktu, zona = 'Asia/Jakarta') {
  return bagianWaktu(waktu, zona)?.tanggal ?? null;
}

/** "Diperbarui 08.05 WIB" dari `meta.diperbarui_pada` (ISO UTC) dan `meta.zona`. Tanpa waktu sah: null. */
export function teksDiperbarui(meta) {
  const bagian = bagianWaktu(meta?.diperbarui_pada, meta?.zona);
  if (!bagian) return null;
  const zona = SINGKATAN_ZONA[meta?.zona] ?? (meta?.zona || SINGKATAN_ZONA['Asia/Jakarta']);
  return `Diperbarui ${bagian.jam} ${zona}`;
}

/** Teks tanggal tampil untuk baris tindak lanjut ("17 Des 2026"). */
export const tanggalTampil = (ymd) => (ymd ? formatTanggal(ymd, { denganHari: false }) : null);

/** Label sifat hari: `hari.label` dari server, cadangan dari kamus sifat, cadangan terakhir "Status hari tidak tersedia". */
export function labelHari(hari) {
  return teksAtau(hari?.label, null) ?? LABEL_SIFAT[hari?.sifat] ?? 'Status hari tidak tersedia';
}

export const adalahHariLibur = (sifat) => sifat === 'LIBUR';

/** Belum satu pun murid tercatat (mis. sebelum absensi pagi): angkanya belum berarti apa-apa, jadi tidak dipersenkan. */
export const belumAdaCatatan = (wajib, belum) => wajib > 0 && belum === wajib;

// ---------------------------------------------------------------------------------------------
// Ringkasan
// ---------------------------------------------------------------------------------------------

export const PESAN_SEMESTER_BELUM_DIATUR = 'Semester aktif belum diatur. Minta admin sekolah mengatur semester.';
export const PESAN_BLOK_GALAT = 'Bagian ini belum dapat dimuat.';
export const KODE_SEMESTER_BELUM_DIATUR = 'SEMESTER_AKTIF_BELUM_DIATUR';

/** Keadaan satu blok ringkasan: 'ok', 'galat', 'belum_diatur', atau 'kosong' (blok tidak ada di jawaban). */
export function keadaanBlok(blok) {
  if (blok === null || blok === undefined || typeof blok !== 'object') return 'kosong';
  if (blok.status === 'galat') return 'galat';
  if (blok.status === 'belum_diatur' || blok.kode === KODE_SEMESTER_BELUM_DIATUR) return 'belum_diatur';
  return 'ok';
}

/**
 * Status kehadiran murid beserta warnanya. `warna` adalah jalur palet tema yang SUDAH ada (tidak ada warna baru):
 * hadir = success, sakit = info, izin = warning, terlambat = warning.garis (amber gelap), alpa = error, belum absen = grey.500.
 * Warna tidak pernah satu-satunya penanda: setiap angka membawa label teks.
 */
export const STATUS_MURID = Object.freeze([
  { kunci: 'hadir', label: 'Hadir', warna: 'success' },
  { kunci: 'terlambat', label: 'Terlambat', warna: 'warning.garis' },
  { kunci: 'izin', label: 'Izin', warna: 'warning' },
  { kunci: 'sakit', label: 'Sakit', warna: 'info' },
  { kunci: 'alpa', label: 'Alpa', warna: 'error' },
  { kunci: 'belum_absen', label: 'Belum absen', warna: 'grey.500' },
]);

/** Warna segmen grafik tren menurut kunci status (hadir, sakit, izin, alpa). */
export const warnaStatus = (kunci) => STATUS_MURID.find((s) => s.kunci === kunci)?.warna ?? 'grey.500';

/**
 * Menyelesaikan jalur palet ('success', 'warning.garis', 'grey.500') menjadi { utama, tipis } dari tema.
 * Tipis dipakai untuk latar chip (opsi C: latar tipis, tepi warna asli, teks gelap).
 */
export function selesaikanWarna(palet, jalur) {
  const [nama, nada] = String(jalur).split('.');
  const kelompok = palet?.[nama] ?? palet?.grey ?? {};
  const utama = kelompok[nada ?? 'main'] ?? kelompok.main ?? kelompok[500] ?? '#5A6A85';
  const tipis = kelompok.light ?? kelompok[100] ?? '#F2F6FA';
  return { utama, tipis };
}

export const PESAN_BELUM_ADA_DATA = 'Belum ada data kehadiran untuk hari ini.';
export const PESAN_BELUM_ADA_DATA_TANGGAL = 'Belum ada data kehadiran untuk tanggal ini.';

/**
 * Blok murid pada ringkasan. Keadaan libur HANYA bila `hari.sifat` adalah LIBUR (angka tampil sebagai "Hari libur",
 * bukan nol dan bukan "belum absen"). Hari masuk tanpa angka (mis. masuk tanpa KBM yang tidak menandai alpa, atau
 * semester aktif belum diatur) adalah keadaan `tanpa_data`, bukan libur.
 */
export function susunKehadiranHariIni(murid, hari) {
  const sifat = hari?.sifat;
  const blok = keadaanBlok(murid);
  if (blok === 'galat' || blok === 'belum_diatur') return { keadaan: blok, label: labelHari(hari), angka: [] };
  const angka = STATUS_MURID.map((s) => ({ ...s, nilai: angkaAtauNull(murid?.[s.kunci]) }));
  const semuaNull = angka.every((a) => a.nilai === null);
  if (adalahHariLibur(sifat)) return { keadaan: 'libur', label: labelHari(hari), angka: [] };
  if (semuaNull) return { keadaan: 'tanpa_data', label: labelHari(hari), angka: [] };
  return { keadaan: 'angka', label: labelHari(hari), angka };
}

export const MAKS_PERLU_PERHATIAN = 5;

/**
 * Butir "Perlu perhatian" Ringkasan (paling banyak lima), HANYA dari data kontrak yang sudah dimuat:
 * kelas alpa terbanyak (per-kelas), izin menunggu, PMB menunggu verifikasi, dan satu tautan ke daftar absen beruntun
 * (jumlah murid beruntun tidak ada di kontrak tanpa panggilan tambahan, jadi hanya tautan). Setiap butir
 * membawa langkah berikutnya (`tautan` atau `langkah`).
 */
export function susunPerluPerhatian({ ringkasan, perKelas } = {}) {
  const butir = [];
  const hari = ringkasan?.hari;
  const libur = adalahHariLibur(hari?.sifat);

  if (!libur) {
    const kelas = Array.isArray(perKelas?.data) ? perKelas.data : [];
    const atas = kelas.find((k) => angkaAtauNull(k?.alpa) !== null && k.alpa > 0);
    if (atas) {
      butir.push({
        kunci: 'kelas-alpa',
        teks: `Alpa terbanyak hari ini: ${teksAtau(atas.kelas, KELAS_KOSONG)}, ${atas.alpa} murid.`,
        tautan: URL_KEPSEK.kehadiran,
        labelTautan: 'Lihat alpa per kelas',
      });
    }
  }

  butir.push({
    kunci: 'beruntun',
    teks: 'Periksa murid yang absen beruntun dan catat tindak lanjutnya.',
    tautan: `${URL_KEPSEK.perhatian}?jenis=beruntun`,
    labelTautan: 'Buka murid perlu perhatian',
  });

  const izin = ringkasan?.izin_menunggu;
  if (keadaanBlok(izin) === 'ok') {
    const murid = angkaAtauNull(izin.murid) ?? 0;
    const pegawai = angkaAtauNull(izin.pegawai) ?? 0;
    if (murid + pegawai > 0) {
      butir.push({
        kunci: 'izin',
        teks: `${murid} izin murid dan ${pegawai} izin pegawai menunggu keputusan.`,
        langkah: 'Keputusan ada di admin sekolah. Koordinasikan dengan admin sekolah.',
      });
    }
  }

  const pmb = ringkasan?.pmb;
  if (keadaanBlok(pmb) === 'ok' && pmb.status !== 'tidak_aktif') {
    const menunggu = angkaAtauNull(pmb.menunggu_verifikasi);
    if (menunggu !== null && menunggu > 0) {
      butir.push({
        kunci: 'pmb',
        teks: `${menunggu} pendaftar PMB menunggu verifikasi.`,
        tautan: URL_KEPSEK.pmb,
        labelTautan: 'Buka PMB',
      });
    }
  }

  return butir.slice(0, MAKS_PERLU_PERHATIAN);
}

// ---------------------------------------------------------------------------------------------
// Tren dan per kelas
// ---------------------------------------------------------------------------------------------

export const PILIHAN_HARI_TREN = Object.freeze([7, 30]);
export const hariTrenAman = (hari) => (PILIHAN_HARI_TREN.includes(Number(hari)) ? Number(hari) : 7);

/**
 * Titik grafik tren. Hari libur HANYA bila `sifat_hari` LIBUR (angka null, tidak pernah nol). Hari masuk tanpa angka
 * (`tanpaData`) bukan libur: angkanya tetap null dan grafik memberi tanda tersendiri. Skala batang memakai total
 * terbesar yang diberikan server; tidak ada angka yang dihitung ulang.
 */
export function susunTren(data) {
  const daftar = Array.isArray(data) ? data : [];
  const titik = daftar
    .filter((t) => adalahYMD(t?.tanggal))
    .map((t) => {
      const kunci = ['hadir', 'sakit', 'izin', 'alpa'];
      const angka = Object.fromEntries(kunci.map((k) => [k, angkaAtauNull(k === 'alpa' ? t.tanpa_keterangan ?? t.alpa : t[k])]));
      const semuaNull = kunci.every((k) => angka[k] === null);
      const libur = adalahHariLibur(t.sifat_hari);
      // Murid wajib 0 (mis. hari sekolah tanpa pemindaian) juga tanpa data, bukan nol murid absen.
      const belumAda = angkaAtauNull(t.murid_wajib) === 0
        || belumAdaCatatan(angkaAtauNull(t.murid_wajib), angkaAtauNull(t.belum_tercatat));
      return {
        tanggal: t.tanggal,
        label: formatTanggal(t.tanggal, { denganHari: false }),
        hari: Number(t.tanggal.slice(8, 10)),
        sifat: t.sifat_hari ?? null,
        libur,
        tanpaData: !libur && (semuaNull || belumAda),
        hadir: libur ? null : angka.hadir,
        sakit: libur ? null : angka.sakit,
        izin: libur ? null : angka.izin,
        alpa: libur ? null : angka.alpa,
        total: libur ? null : angkaAtauNull(t.murid_wajib ?? t.total),
        terlambat: libur ? null : angkaAtauNull(t.terlambat),
        ...(t.persen_hadir !== undefined && { persenServer: libur ? null : angkaAtauNull(t.persen_hadir) }),
        // Titik yang belum selesai (hari ini): tetap digambar, tidak masuk ringkasan. Server lama tidak mengirim kuncinya.
        ...(t.sementara === true && { sementara: true }),
      };
    })
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const totalTerbesar = titik.reduce((maks, t) => (t.total !== null && t.total > maks ? t.total : maks), 0);
  return {
    titik,
    totalTerbesar,
    adaData: titik.some((t) => !t.libur && !t.tanpaData),
    semuaLibur: titik.length > 0 && titik.every((t) => t.libur),
    semuaTanpaData: titik.length > 0 && titik.every((t) => !t.libur && t.tanpaData),
  };
}

/** Ringkasan teks grafik untuk pembaca layar. */
export function ringkasTren(tren) {
  const hari = tren?.titik ?? [];
  if (hari.length === 0) return 'Tidak ada data tren kehadiran.';
  const libur = hari.filter((t) => t.libur).length;
  const tanpa = hari.filter((t) => t.tanpaData).length;
  const awal = hari[0].label;
  const akhir = hari[hari.length - 1].label;
  const bagian = [`Tren kehadiran murid ${hari.length} hari, ${awal} sampai ${akhir}.`];
  if (libur > 0) bagian.push(`${libur} hari libur tanpa angka.`);
  if (tanpa > 0) bagian.push(`${tanpa} hari masuk belum ada data kehadiran.`);
  return bagian.join(' ');
}

/**
 * Tabel alpa per kelas. Urutan dari server dipertahankan. Libur HANYA bila `meta.sifat_hari` LIBUR (bukan tabel nol).
 * Hari masuk dengan `alpa` dan `tercatat` null semuanya (`tanpaData`) tetap menampilkan roster `murid_berjalan`.
 */
const tercatatKelas = (k) => {
  const wajib = angkaAtauNull(k?.murid_wajib);
  const belum = angkaAtauNull(k?.belum_tercatat);
  return wajib !== null && belum !== null ? wajib - belum : angkaAtauNull(k?.tercatat);
};

const ANGKA_KELAS = Object.freeze(['alpa', 'tercatat', 'wajib', 'hadir', 'terlambat', 'sakit', 'izin', 'belum', 'persen']);

export function susunPerKelas(respons) {
  const meta = respons?.meta ?? {};
  const data = Array.isArray(respons?.data) ? respons.data : [];
  const hariLibur = adalahHariLibur(meta.sifat_hari);
  // Hari libur sekolah penuh hanya bila tidak satu pun kelas masuk hari itu.
  const libur = hariLibur && !data.some((k) => k?.libur === false);
  const baris = data.map((k, urut) => ({
    kunci: k?.kelas_id ?? `k-${urut}`,
    kelas: teksAtau(k?.kelas, KELAS_KOSONG),
    libur: typeof k?.libur === 'boolean' ? k.libur : adalahHariLibur(k?.sifat_hari),
    alpa: angkaAtauNull(k?.tanpa_keterangan ?? k?.alpa),
    tercatat: tercatatKelas(k),
    tingkatId: k?.tingkat_id ?? null,
    tingkat: k?.tingkat ?? null,
    wajib: angkaAtauNull(k?.murid_wajib),
    hadir: angkaAtauNull(k?.hadir),
    terlambat: angkaAtauNull(k?.terlambat),
    sakit: angkaAtauNull(k?.sakit),
    izin: angkaAtauNull(k?.izin),
    belum: angkaAtauNull(k?.belum_tercatat),
    persen: angkaAtauNull(k?.persen),
    murid: angkaAtauNull(k?.murid_berjalan),
  }));
  const masuk = baris.filter((b) => !b.libur);
  // Tidak satu pun murid wajib di seluruh kelas yang masuk: angkanya dikosongkan supaya nol tidak terbaca "tidak ada yang absen".
  const tanpaWajib = masuk.length > 0 && masuk.every((b) => b.wajib === 0);
  const tanpaData = tanpaWajib
    || (masuk.length > 0 && masuk.every((b) => (b.alpa === null && b.tercatat === null) || belumAdaCatatan(b.wajib, b.belum)));
  const tampil = tanpaWajib
    ? baris.map((b) => (b.libur ? b : { ...b, ...Object.fromEntries(ANGKA_KELAS.map((kunci) => [kunci, null])) }))
    : baris;
  return {
    libur,
    tanpaData: !libur && tanpaData,
    sifat: meta.sifat_hari ?? null,
    tanggal: typeof meta.tanggal === 'string' ? meta.tanggal : null,
    baris: libur ? [] : tampil,
  };
}

// ---------------------------------------------------------------------------------------------
// PMB
// ---------------------------------------------------------------------------------------------

/** Ringkasan PMB: tanpa periode aktif (`data: null` atau `meta.status: "tidak_aktif"`) menjadi keadaan tidak aktif. */
export function susunPmb(respons) {
  const data = respons?.data;
  if (!data || typeof data !== 'object' || respons?.meta?.status === 'tidak_aktif' || data.status === 'tidak_aktif') return { aktif: false };
  const berkas = data.berkas ?? {};
  return {
    aktif: true,
    periode: data.periode ?? null,
    total: angkaAtauNull(data.total_pendaftar),
    menunggu: angkaAtauNull(data.menunggu_verifikasi),
    diterima: angkaAtauNull(data.diterima),
    berkas: [
      { kunci: 'disetujui', label: 'Disetujui', nilai: angkaAtauNull(berkas.disetujui) },
      { kunci: 'menunggu', label: 'Menunggu', nilai: angkaAtauNull(berkas.menunggu) },
      { kunci: 'perlu_perbaikan', label: 'Perlu perbaikan', nilai: angkaAtauNull(berkas.perlu_perbaikan) },
    ],
    gelombang: Array.isArray(data.gelombang) ? data.gelombang : [],
  };
}

/** Nama periode dari objek `periode` atau teks; cadangan bila kosong. */
export function namaPeriode(periode) {
  if (typeof periode === 'string') return teksAtau(periode, 'Periode PMB');
  return teksAtau(periode?.nama, null) ?? teksAtau(periode?.judul, null) ?? 'Periode PMB';
}

/** Nama gelombang dari butir gelombang; cadangan "Gelombang n". */
export function namaGelombang(butir, urut) {
  return teksAtau(butir?.nama, null) ?? teksAtau(butir?.gelombang, null) ?? `Gelombang ${urut + 1}`;
}

/** Tanggal terakhir dalam rentang yang boleh dipilih pemilih tanggal (hari ini, dibatasi jendela server). */
export const tanggalMaks = (hariIni) => (hariIni > BATAS_TANGGAL.maks ? BATAS_TANGGAL.maks : hariIni);

// ---------------------------------------------------------------------------------------------
// Meta kartu
// ---------------------------------------------------------------------------------------------

/**
 * Meta satu kartu Ringkasan: `sumber`, `diperbarui_pada`, `cara_hitung`, `zona`. Tiap blok membawanya sendiri; bila tidak
 * ada, dipakai `meta` jawaban. Pada blok `hari`, `sumber` berisi KODE asal status hari (mis. POLA_MINGGUAN), bukan teks
 * sumber, jadi teks sumber diambil dari `meta.sumber`.
 */
export function metaKartu(nama, ringkasan) {
  const luar = ringkasan?.meta ?? {};
  const blok = ringkasan?.data?.[nama] ?? {};
  return {
    sumber: nama === 'hari' ? luar.sumber : (blok.sumber ?? luar.sumber),
    diperbarui_pada: blok.diperbarui_pada ?? luar.diperbarui_pada,
    cara_hitung: blok.cara_hitung ?? luar.cara_hitung,
    zona: blok.zona ?? luar.zona,
  };
}

const kapital = (teks) => (typeof teks === 'string' && teks ? teks[0].toUpperCase() + teks.slice(1) : '');

/** "Semester Ganjil 2026/2027"; null bila blok tidak membawa semester. */
export function labelSemester(blok) {
  if (keadaanBlok(blok) !== 'ok') return null;
  const semester = kapital(teksAtau(blok.semester, ''));
  const tahun = teksAtau(blok.tahun_ajaran, '');
  if (!semester && !tahun) return null;
  return ['Semester', semester, tahun].filter(Boolean).join(' ');
}

/** "Pekan efektif ke-22"; null bila nomor belum ada (di luar semester atau semester tanpa tanggal). */
export function labelPekanEfektif(blok) {
  if (keadaanBlok(blok) !== 'ok') return null;
  const nilai = angkaAtauNull(blok.nilai);
  return nilai === null ? null : `Pekan efektif ke-${nilai}`;
}

/** `meta` jawaban (tren, per kelas, perlu perhatian) menandai semester belum diatur. */
export const semesterBelumDiatur = (meta) => (
  meta?.status === 'belum_diatur' || meta?.kode === KODE_SEMESTER_BELUM_DIATUR
);

/**
 * Meta kartu "Perlu perhatian": butirnya merangkum alpa per kelas, izin menunggu, dan PMB, jadi sumber dan cara hitung
 * disusun dari teks server milik sumber-sumber itu, waktu pembaruan memakai yang paling lama. null bila tidak ada sumber.
 */
export function metaPerluPerhatian({ ringkasan, perKelas } = {}) {
  const blok = ringkasan?.data ?? {};
  const bagian = [];
  const pakai = (judul, meta) => {
    if (!meta) return;
    bagian.push({
      judul,
      sumber: teksKosong(meta.sumber),
      cara: teksKosong(meta.cara_hitung),
      waktu: teksKosong(meta.diperbarui_pada),
      zona: teksKosong(meta.zona),
    });
  };
  if (perKelas?.meta) pakai('Alpa per kelas', perKelas.meta);
  if (keadaanBlok(blok.izin_menunggu) === 'ok') pakai('Izin menunggu', blok.izin_menunggu);
  if (keadaanBlok(blok.pmb) === 'ok' && blok.pmb.status !== 'tidak_aktif') pakai('PMB', blok.pmb);
  const sumber = [...new Set(bagian.map((b) => b.sumber).filter(Boolean))];
  const cara = bagian.filter((b) => b.cara).map((b) => `${b.judul}: ${b.cara}`);
  if (sumber.length === 0 && cara.length === 0) return null;
  // Nilai kosong dibuang SEBELUM menyaring dan mengurutkan (new Date(null) dianggap sah).
  const waktu = bagian.map((b) => b.waktu).filter((w) => typeof w === 'string' && !Number.isNaN(new Date(w).getTime())).sort();
  return {
    sumber: sumber.join('; ') || undefined,
    diperbarui_pada: waktu[0],
    zona: bagian.find((b) => b.zona)?.zona,
    cara_hitung: cara.join(' ') || undefined,
  };
}

/** Blok kepala Ringkasan (hari, semester, pekan efektif) yang berstatus galat, untuk ditampilkan dengan "Coba lagi". */
export function blokKepalaGalat(data) {
  return [
    { kunci: 'hari', label: 'Status hari' },
    { kunci: 'semester', label: 'Semester dan tahun ajaran' },
    { kunci: 'pekan_efektif', label: 'Pekan efektif' },
  ].filter((b) => keadaanBlok(data?.[b.kunci]) === 'galat');
}

