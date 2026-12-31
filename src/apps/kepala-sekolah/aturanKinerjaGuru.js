// Aturan murni Kinerja Guru (DK-B): daftar putih parameter, validasi rentang, pemetaan status baris, teks Indonesia,
// dan penyusun data tampil. Tanpa React dan tanpa axios. Semua angka dan peringkat dihitung server; berkas ini hanya
// memilih, memberi label, dan menata (peringkat kembar ditampilkan apa adanya, tidak dihitung ulang).
// Kontrak: operasional.MD backend bagian 40. Privasi: nama guru dan peringkat hidup di memori cache dan layar saja.

import {
  LABEL_SIFAT, adalahYMD, formatTanggal, selisihHari,
} from '../agenda-akademik/aturanAgenda.js';
import { BATAS_TANGGAL, PESAN_SEMESTER_BELUM_DIATUR, pesanTanggal, tanggalDariWaktu } from './aturanKepalaSekolah.js';
import { JABATAN_KECIL_BAWAAN, teksDikecualikan } from './jabatan.js';
import { rentangPeriode } from './periodeKinerja.js';

// Teks jabatan: `jabatan.js` (bersumber `utils/sekolahSesi.js`); fungsi di sini menerima `jabatanKecil` dari `usePenggunaKepsek`.

export const URL_KINERJA_GURU = '/dashboard/kepala-sekolah/kinerja-guru';
export const JUDUL_HALAMAN = 'Kinerja Guru';
export const KETERANGAN_HALAMAN = (
  'Kinerja administrasi guru: kehadiran mengajar, keterisian, perangkat ajar, tugas dan penilaian. '
  + 'Angka hanya dihitung dari hari yang tercatat dan tidak dimaksudkan sebagai dasar sanksi.'
);

export const NAMA_GURU_KOSONG = 'Guru tanpa nama';
export const BELUM_BERLAKU = 'belum berlaku';
export const BELUM_DIPERINGKAT = 'belum diperingkat';
export const TIDAK_DIPERINGKAT = 'tidak diperingkat';

// ---------------------------------------------------------------------------------------------
// Tab
// ---------------------------------------------------------------------------------------------

export const TAB_KINERJA = Object.freeze([
  { kunci: 'kepatuhan', label: 'Kepatuhan harian' },
  { kunci: 'peringkat', label: 'Peringkat' },
  { kunci: 'perangkat-ajar', label: 'Perangkat ajar' },
  { kunci: 'tugas-penilaian', label: 'Tugas dan penilaian' },
]);

export const adalahTabKinerja = (nilai) => TAB_KINERJA.some((t) => t.kunci === nilai);
/** Tab dari parameter URL; nilai tak dikenal atau kosong memakai tab pertama. */
export const tabAman = (nilai) => (adalahTabKinerja(nilai) ? nilai : TAB_KINERJA[0].kunci);

// ---------------------------------------------------------------------------------------------
// Angka dan teks dasar
// ---------------------------------------------------------------------------------------------

const adalahObjekBiasa = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);
const angkaAtauNull = (nilai) => (typeof nilai === 'number' && Number.isFinite(nilai) ? nilai : null);
const teksAtau = (nilai, cadangan) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : cadangan);

const FORMAT_NILAI = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
// Nilai peringkat selalu satu desimal ('87,0'), seperti rancangan.
const FORMAT_SATU = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const FORMAT_JUMLAH = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** Nilai 0 sampai 100 (satu desimal, koma desimal). `null` bukan nol: "belum berlaku". */
export function teksNilai(nilai) {
  const angka = angkaAtauNull(nilai);
  return angka === null ? BELUM_BERLAKU : FORMAT_SATU.format(angka);
}

/** Pembilang per penyebut ("27/30"); null bila penyebut tidak positif (komponen tidak berlaku). */
export function teksPecahan(pembilang, penyebut) {
  const atas = angkaAtauNull(pembilang);
  const bawah = angkaAtauNull(penyebut);
  if (atas === null || bawah === null || bawah <= 0) return null;
  return `${atas}/${bawah}`;
}

export const teksJumlah = (nilai) => {
  const angka = angkaAtauNull(nilai);
  return angka === null ? '-' : FORMAT_JUMLAH.format(angka);
};

/** Jumlah dari larik (mis. daftar tanggal) atau bilangan; selain itu 0. */
const hitung = (nilai) => {
  if (Array.isArray(nilai)) return nilai.length;
  return angkaAtauNull(nilai) ?? 0;
};

const namaGuru = (guru) => teksAtau(guru?.nama, NAMA_GURU_KOSONG);

// ---------------------------------------------------------------------------------------------
// Rentang tanggal dan parameter (daftar putih)
// ---------------------------------------------------------------------------------------------

/** Rentang `dari` sampai `sampai` paling lebar 200 hari (inklusif) untuk peringkat dan tugas-penilaian, sama dengan server. */
export const HARI_RENTANG_KINERJA_MAKS = 200;
export const BATAS_BARIS_PERINGKAT = 50;
/** Sama dengan skema Joi backend (`halaman` 1 sampai 10000). */
export const HALAMAN_PERINGKAT_MAKS = 10000;

export const PESAN_RENTANG = Object.freeze({
  kosong: 'Isi tanggal mulai dan tanggal akhir.',
  tidakSah: 'Tanggal tidak sah.',
  luarJendela: 'Tanggal harus antara 1 Januari 2000 dan 31 Desember 2100.',
  depan: 'Tanggal tidak boleh sesudah hari ini.',
  terbalik: 'Tanggal mulai tidak boleh sesudah tanggal akhir.',
  terlaluPanjang: `Rentang paling lama ${HARI_RENTANG_KINERJA_MAKS} hari.`,
});

const kosongTeks = (nilai) => nilai === null || nilai === undefined || nilai === '';

/**
 * Pesan galat untuk rentang yang WAJIB berpasangan (dua-duanya terisi), atau null bila boleh dikirim.
 * `hariIni` opsional: bila ada, tanggal sesudah hari ini ditolak.
 */
export function pesanRentangKinerja({ dari, sampai } = {}, hariIni) {
  if (kosongTeks(dari) || kosongTeks(sampai)) return PESAN_RENTANG.kosong;
  if (!adalahYMD(dari) || !adalahYMD(sampai)) return PESAN_RENTANG.tidakSah;
  if (dari < BATAS_TANGGAL.min || sampai < BATAS_TANGGAL.min || dari > BATAS_TANGGAL.maks || sampai > BATAS_TANGGAL.maks) {
    return PESAN_RENTANG.luarJendela;
  }
  if (hariIni && (dari > hariIni || sampai > hariIni)) return PESAN_RENTANG.depan;
  if (dari > sampai) return PESAN_RENTANG.terbalik;
  if (selisihHari(dari, sampai) + 1 > HARI_RENTANG_KINERJA_MAKS) return PESAN_RENTANG.terlaluPanjang;
  return null;
}

export const rentangBolehDikirim = (rentang, hariIni) => pesanRentangKinerja(rentang, hariIni) === null;

/** Rentang bawaan: bulan berjalan, tanggal 1 sampai kemarin (menurut zona sekolah). */
export function rentangBawaan(hariIni) {
  return rentangPeriode('bulan', { hariIni }) ?? { dari: null, sampai: null };
}

/** Mapel guru (larik string dari server) menjadi satu baris "A, B"; kosong berarti tidak ada baris kedua (null). */
export function teksMapel(mapel) {
  if (!Array.isArray(mapel)) return null;
  const nama = mapel.filter((m) => typeof m === 'string' && m.trim() !== '').map((m) => m.trim());
  return nama.length > 0 ? nama.join(', ') : null;
}

export const KOMPONEN_PERINGKAT = Object.freeze([
  { nilai: 'gabungan', label: 'Gabungan' },
  { nilai: 'kehadiran_mengajar', label: 'Kehadiran mengajar' },
  { nilai: 'ketepatan_waktu', label: 'Ketepatan waktu' },
  { nilai: 'keterisian', label: 'Keterisian' },
  { nilai: 'perangkat_ajar', label: 'Perangkat ajar' },
  { nilai: 'tugas_penilaian', label: 'Tugas dan penilaian' },
]);
/** Ketepatan waktu tidak ada di kontrak dasbor (datanya belum berlaku): pilihan dan kolomnya tidak ditampilkan. */
export const komponenTampil = (daftar) => daftar.filter((k) => (k.kunci ?? k.nilai) !== 'ketepatan_waktu');
/** Lima komponen (tanpa gabungan), urutan kolom tabel. */
export const KOMPONEN_TERPISAH = Object.freeze(KOMPONEN_PERINGKAT.filter((k) => k.nilai !== 'gabungan'));

export const URUTAN_PERINGKAT = Object.freeze([
  { nilai: 'terbaik', label: 'Terbaik' },
  { nilai: 'terendah', label: 'Terendah' },
  { nilai: 'nama', label: 'Nama' },
]);

export const komponenAman = (nilai) => (KOMPONEN_PERINGKAT.some((k) => k.nilai === nilai) ? nilai : 'gabungan');
export const urutanAman = (nilai) => (URUTAN_PERINGKAT.some((u) => u.nilai === nilai) ? nilai : 'terbaik');
export const labelKomponen = (nilai) => KOMPONEN_PERINGKAT.find((k) => k.nilai === nilai)?.label ?? 'Gabungan';

const bulatPositif = (nilai, cadangan, maks) => {
  const angka = Math.trunc(Number(nilai));
  if (!Number.isFinite(angka) || angka < 1) return cadangan;
  return Math.min(maks, angka);
};

/**
 * Parameter GET /guru/peringkat. HANYA kunci di daftar putih kontrak; `dari` dan `sampai` berpasangan atau tidak sama
 * sekali; tidak pernah `sekolah_id`. `batas` paling besar 100 (bawaan 50).
 */
export function paramPeringkat({
  dari, sampai, komponen, urutan, halaman, batas,
} = {}) {
  const param = {};
  if (dari && sampai) {
    param.dari = dari;
    param.sampai = sampai;
  }
  param.komponen = komponenAman(komponen);
  param.urutan = urutanAman(urutan);
  param.halaman = bulatPositif(halaman, 1, HALAMAN_PERINGKAT_MAKS);
  param.batas = bulatPositif(batas, BATAS_BARIS_PERINGKAT, 100);
  return param;
}

/**
 * SATU validator tanggal Kepatuhan, dipakai kontrol (teks bantu), `enabled` kueri, dan klien: format, jendela 2000 sampai
 * 2100, dan tidak sesudah hari ini bila `hariIni` diberikan. Pesan galat, atau null bila boleh dikirim.
 */
export const pesanTanggalKepatuhan = (tanggal, hariIni) => pesanTanggal(tanggal, hariIni);
export const tanggalKepatuhanSah = (tanggal, hariIni) => pesanTanggalKepatuhan(tanggal, hariIni) === null;

/** Parameter GET /guru/kepatuhan: `tanggal` hanya bila sah (tanpa: server memakai hari ini menurut zona sekolah). */
export const paramKepatuhan = ({ tanggal } = {}) => (tanggalKepatuhanSah(tanggal) ? { tanggal } : {});

/** Parameter GET /tugas-penilaian/ringkasan: `dari` dan `sampai` berpasangan atau tidak sama sekali. */
export const paramTugasPenilaian = ({ dari, sampai } = {}) => (dari && sampai ? { dari, sampai } : {});

// Skema backend: `Joi.string().guid({ version: ['uuidv1', 'uuidv4', 'uuidv5'] })` (versi 1, 4, atau 5; varian 8 sampai b).
const POLA_UUID_SEMESTER = /^[0-9a-f]{8}-[0-9a-f]{4}-[145][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const adalahIdSemesterSah = (nilai) => typeof nilai === 'string' && POLA_UUID_SEMESTER.test(nilai);
/** Parameter GET /perangkat-ajar/ringkasan: `semester_ajaran_id` hanya UUID versi 1, 4, atau 5 (tanpa: semester aktif). */
export const paramPerangkatAjar = ({ semesterAjaranId } = {}) => (
  adalahIdSemesterSah(semesterAjaranId) ? { semester_ajaran_id: semesterAjaranId } : {}
);

// ---------------------------------------------------------------------------------------------
// cakupan_tidak_terverifikasi (40.1): peta teks baku untuk SEMUA kode alasan
// ---------------------------------------------------------------------------------------------

export const PESAN_PEMBUNGKUS_CAKUPAN = 'Bagian ini tidak ikut dihitung agar peringkat tidak salah menilai.';
export const JUDUL_CAKUPAN = 'Sebagian data belum dapat diverifikasi';
export const PESAN_CAKUPAN_CADANGAN = 'Sebagian data belum dapat diverifikasi';

const j = teksJumlah;
const TEKS_CAKUPAN = Object.freeze({
  HARI_TANPA_CATATAN: (n) => `${j(n)} hari sekolah belum punya catatan kewajiban (pencatatan belum berjalan, terlewat, atau hari berjalan masih menunggu pencatatan sesudah jam pulang), tidak dihitung.`,
  HARI_TERCATAT_BELUM_FINAL: (n) => `${j(n)} hari sudah tercatat tetapi belum mencapai batas final, belum dihitung.`,
  HARI_BELUM_FINAL: (n) => `${j(n)} hari tercatat dikeluarkan karena sekolah belum punya isian guru sama sekali pada hari itu, atau ada baris tanpa status yang belum selesai.`,
  SLOT_PADA_HARI_BELUM_FINAL: (n) => `${j(n)} slot mengajar pada hari yang dikeluarkan, tidak dihitung.`,
  BUKTI_TANPA_BARIS: (n) => `${j(n)} slot tanpa baris absensi pegawai tetapi ada jurnal atau absensi mapel dari guru bersangkutan, statusnya tidak terbukti.`,
  SLOT_BUKTI_BERBEDA_GURU: (n) => `${j(n)} slot yang jurnal atau absensi mapelnya diisi guru lain (slot dipindah atau diganti), tidak dihitung bagi siapa pun.`,
  STATUS_KOSONG: (n) => `${j(n)} slot dengan baris absensi pegawai tanpa status, tidak dihitung.`,
  PENILAIAN_TANPA_RIWAYAT_ROSTER: (n) => `${j(n)} penilaian tanpa anggota kelas yang terbukti pada tanggal penilaian, tidak dihitung.`,
  MURID_TANPA_RIWAYAT_ROSTER: (n) => `${j(n)} murid dengan keanggotaan kelas yang tidak dapat dipastikan pada tanggal penilaian, tidak dihitung.`,
  TUGAS_TANPA_CATATAN_HARI: (n) => `${j(n)} tugas yang jatuh tempo pada hari tanpa catatan, tidak dihitung.`,
  TENGGAT_TANPA_CATATAN_HARI: (n) => `${j(n)} tenggat dokumen pada hari tanpa catatan, tidak dihitung.`,
  TUGAS_LAHIR_SESUDAH_CATATAN: (n) => `${j(n)} tugas yang dibuat atau dipindah ke tanggal itu sesudah harinya dicatat, tidak dihitung.`,
  TENGGAT_LAHIR_SESUDAH_CATATAN: (n) => `${j(n)} tenggat dokumen yang dibuat atau dipindah ke tanggal itu sesudah harinya dicatat, tidak dihitung.`,
  TUGAS_HARI_TERCATAT_BELUM_FINAL: (n) => `${j(n)} tugas pada hari tercatat yang belum final, belum dihitung.`,
  TENGGAT_HARI_TERCATAT_BELUM_FINAL: (n) => `${j(n)} tenggat dokumen pada hari tercatat yang belum final, belum dihitung.`,
  PENILAIAN_HARI_TERCATAT_BELUM_FINAL: (n) => `${j(n)} penilaian pada hari tercatat yang belum final, belum dihitung.`,
  PENILAIAN_TANPA_CATATAN: (n) => `${j(n)} penilaian bertanggal pada hari tanpa catatan atau dibuat sesudah harinya dicatat, tidak dihitung.`,
});

/** Satuan yang aman ditampilkan untuk alasan asing (daftar tetap; teks `satuan` lain dari server tidak pernah tampil). */
export const SATUAN_AMAN = Object.freeze(['hari', 'slot', 'penilaian', 'murid', 'tugas', 'tenggat', 'dokumen']);

/** Semua kode alasan yang punya teks baku (untuk uji kelengkapan). */
export const KODE_CAKUPAN_DIKENAL = Object.freeze(Object.keys(TEKS_CAKUPAN));

/**
 * Baris teks dari `meta.cakupan_tidak_terverifikasi.rincian`. Hanya alasan berjumlah lebih dari nol. Kode asing digabung
 * menjadi satu baris cadangan netral dengan jumlahnya (kode mentah tidak pernah tampil). Tanpa nama guru atau murid.
 */
export function susunCakupan(cakupan) {
  const rincian = Array.isArray(cakupan?.rincian) ? cakupan.rincian : [];
  const hasil = [];
  const asingPerSatuan = new Map();
  const asingTanpaSatuan = [];
  rincian.forEach((butir) => {
    const jumlah = Number(butir?.jumlah);
    if (!Number.isFinite(jumlah) || jumlah <= 0) return;
    const alasan = typeof butir?.alasan === 'string' ? butir.alasan : '';
    if (Object.hasOwn(TEKS_CAKUPAN, alasan)) {
      hasil.push({ kunci: alasan, jumlah, teks: TEKS_CAKUPAN[alasan](jumlah) });
    } else if (SATUAN_AMAN.includes(butir?.satuan)) {
      // Hanya hitungan bersatuan SAMA yang dijumlahkan; satuan hanya dari daftar aman (teks server tidak ditampilkan).
      asingPerSatuan.set(butir.satuan, (asingPerSatuan.get(butir.satuan) ?? 0) + jumlah);
    } else {
      asingTanpaSatuan.push(jumlah);
    }
  });
  asingPerSatuan.forEach((jumlah, satuan) => {
    hasil.push({ kunci: `LAINNYA-${satuan}`, jumlah, teks: `${PESAN_CAKUPAN_CADANGAN} (${j(jumlah)} ${satuan}).` });
  });
  // Satuan tidak dikenal: tidak dijumlahkan dengan apa pun dan tidak diberi satuan karangan.
  asingTanpaSatuan.forEach((jumlah, urut) => {
    hasil.push({ kunci: `LAINNYA-${urut}`, jumlah, teks: `${PESAN_CAKUPAN_CADANGAN} (${j(jumlah)}).` });
  });
  return hasil;
}

// ---------------------------------------------------------------------------------------------
// Kepatuhan harian (40.2)
// ---------------------------------------------------------------------------------------------

export const PESAN_KEPATUHAN = Object.freeze({
  libur: 'Hari libur menurut kalender sekolah, jadi tidak ada kewajiban mengajar yang dihitung.',
  tanpa_kewajiban: 'Bukan hari belajar mengajar, jadi tidak ada kewajiban mengajar yang dihitung.',
  belum_dicatat: (
    'Kepatuhan tanggal ini belum tercatat. Kewajiban guru dicatat sesudah jam pulang sekolah, jadi kepatuhan hari berjalan '
    + 'baru terlihat sesudah pencatatan itu, bukan secara waktu nyata. Ini keadaan normal, bukan galat. Hari yang terlewat '
    + 'tanpa pencatatan tidak diisi mundur.'
  ),
  belum_diatur: PESAN_SEMESTER_BELUM_DIATUR,
  ok_kosong: 'Tidak ada guru dengan slot mengajar tercatat pada tanggal ini.',
  tidak_dikenal: 'Status kepatuhan tanggal ini tidak dikenali. Muat ulang halaman lalu coba lagi.',
});

const STATUS_KEPATUHAN_DIKENAL = Object.freeze(['ok', 'libur', 'tanpa_kewajiban', 'belum_dicatat', 'belum_diatur']);

/** Label hari libur: `hari.label` dari server, cadangan dari kamus sifat hari. */
function labelHariKepatuhan(hari) {
  return teksAtau(hari?.label, null) ?? LABEL_SIFAT[hari?.sifat] ?? null;
}

/**
 * Jawaban kepatuhan menjadi keadaan tampil. `keadaan`: ok | libur | tanpa_kewajiban | belum_dicatat | belum_diatur |
 * tidak_dikenal. Baris dipertahankan menurut urutan server; `final` bukan true dinyatakan "Belum final" dengan teks.
 */
export function susunKepatuhan(respons) {
  const meta = adalahObjekBiasa(respons?.meta) ? respons.meta : {};
  const data = Array.isArray(respons?.data) ? respons.data : [];
  const hb = adalahObjekBiasa(respons?.hari_berjalan) ? respons.hari_berjalan : null;
  const status = teksAtau(meta.status, 'ok');
  // `hari_berjalan` selalu untuk HARI INI. Dipakai hanya bila tanggal yang diminta adalah hari ini; tanggal lain memakai data biasa.
  const pakaiHariBerjalan = hb !== null && adalahYMD(hb.tanggal) && hb.tanggal === meta.tanggal
    && ['sementara', 'final', 'libur', 'belum_diatur'].includes(hb.status);
  let keadaan = STATUS_KEPATUHAN_DIKENAL.includes(status) ? status : 'tidak_dikenal';
  let sumber = data;
  if (pakaiHariBerjalan) {
    if (hb.status === 'libur') keadaan = 'libur';
    else if (hb.status === 'belum_diatur') keadaan = 'belum_diatur';
    else {
      keadaan = 'ok';
      sumber = (Array.isArray(hb.data) ? hb.data : []).map((b) => (adalahObjekBiasa(b)
        ? { ...b, slot: b.slot_wajib, absensi_terisi: b.slot_terisi, final: hb.status === 'final' } : b));
    }
  }
  const sementara = pakaiHariBerjalan && hb.status === 'sementara';
  const baris = keadaan === 'ok'
    ? sumber.filter(adalahObjekBiasa).map((b, urut) => {
      const final = b.final === true;
      const slot = angkaAtauNull(b.slot);
      return {
        kunci: b.guru?.id ?? `g-${urut}`,
        nama: namaGuru(b.guru),
        mapel: teksMapel(b.mapel),
        slot,
        absensi: angkaAtauNull(b.absensi_terisi),
        jurnal: angkaAtauNull(b.jurnal_terisi),
        teksSlot: teksJumlah(slot),
        teksAbsensi: slot === null ? '-' : `${teksJumlah(b.absensi_terisi)}/${teksJumlah(slot)}`,
        teksJurnal: slot === null ? '-' : `${teksJumlah(b.jurnal_terisi)}/${teksJumlah(slot)}`,
        final,
        penanda: final ? 'Final' : 'Belum final',
      };
    })
    : [];
  return {
    keadaan,
    tanggal: adalahYMD(meta.tanggal) ? meta.tanggal : null,
    labelHari: labelHariKepatuhan(meta.hari),
    pesan: keadaan === 'ok' && baris.length === 0 ? PESAN_KEPATUHAN.ok_kosong : (PESAN_KEPATUHAN[keadaan] ?? null),
    baris,
    adaBelumFinal: baris.some((b) => !b.final),
    final: pakaiHariBerjalan ? hb.status === 'final' : meta.final === true,
    // Angka sementara: ditandai, tidak pernah masuk peringkat atau rata-rata gabungan (itu dari /guru/peringkat saja).
    sementara,
    jamFinal: pakaiHariBerjalan ? teksAtau(hb.jam_final, null) : null,
    cakupan: susunCakupan(meta.cakupan_tidak_terverifikasi),
  };
}

// ---------------------------------------------------------------------------------------------
// Peringkat (40.3)
// ---------------------------------------------------------------------------------------------

export const STATUS_BARIS_PERINGKAT = Object.freeze({
  terperingkat: 'Terperingkat',
  belum_cukup_data: 'Data belum cukup',
  dikecualikan: 'Tidak diperingkat',
});

const AMBANG_BAWAAN = Object.freeze({ slot_wajib_min: 20, hari_efektif_min: 5 });

export function susunAmbang(ambang) {
  const slot = angkaAtauNull(ambang?.slot_wajib_min) ?? AMBANG_BAWAAN.slot_wajib_min;
  const hari = angkaAtauNull(ambang?.hari_efektif_min) ?? AMBANG_BAWAAN.hari_efektif_min;
  return { slot, hari };
}

/** Teks alasan `belum_cukup_data`; alasan asing memakai teks umum yang netral. */
export function teksAlasanBelumCukup(alasan, baris, ambang) {
  const batas = susunAmbang(ambang);
  if (alasan === 'SLOT_WAJIB_KURANG') {
    return `Slot mengajar wajib yang tercatat baru ${teksJumlah(baris?.slot_wajib)}, minimal ${batas.slot} slot.`;
  }
  if (alasan === 'HARI_EFEKTIF_KURANG') {
    return `Hari efektif yang tercatat baru ${teksJumlah(baris?.hari_efektif)}, minimal ${batas.hari} hari.`;
  }
  return 'Data belum cukup untuk diperingkat.';
}

/** Teks bawaan (kepala sekolah); layar memakai `teksDikecualikan(jabatanKecil)`. */
export const TEKS_DIKECUALIKAN = teksDikecualikan(JABATAN_KECIL_BAWAAN);

function susunKomponenBaris(komponen) {
  return KOMPONEN_TERPISAH.map(({ nilai: kunci, label }) => {
    const k = adalahObjekBiasa(komponen?.[kunci]) ? komponen[kunci] : null;
    const nilai = angkaAtauNull(k?.nilai);
    let rincian = null;
    if (kunci === 'tugas_penilaian') {
      const tugas = teksPecahan(k?.tugas?.pembilang, k?.tugas?.penyebut);
      const penilaian = teksPecahan(k?.penilaian?.pembilang, k?.penilaian?.penyebut);
      const bagian = [tugas ?? null, penilaian ? `penilaian ${penilaian}` : null].filter(Boolean);
      rincian = bagian.length > 0 ? bagian.join(', ') : null;
    } else {
      rincian = teksPecahan(k?.pembilang, k?.penyebut);
    }
    return {
      kunci,
      label,
      nilai,
      teksNilai: teksNilai(nilai),
      berlaku: nilai !== null,
      rincian: nilai === null ? null : rincian,
    };
  });
}

/** Teks peringkat satu baris pada komponen terpilih. Peringkat kembar tampil sama (1, 2, 2, 4): angka server dipakai apa adanya. */
export function teksPeringkatBaris(status, peringkat) {
  if (status === 'dikecualikan') return TIDAK_DIPERINGKAT;
  if (status !== 'terperingkat') return BELUM_DIPERINGKAT;
  const angka = angkaAtauNull(peringkat);
  return angka === null ? BELUM_BERLAKU : String(angka);
}

export function susunBarisPeringkat(baris, komponenTerpilih, ambang, jabatanKecil = JABATAN_KECIL_BAWAAN) {
  const status = Object.hasOwn(STATUS_BARIS_PERINGKAT, baris?.status) ? baris.status : 'belum_cukup_data';
  const dikecualikan = status === 'dikecualikan' || baris?.kepala_sekolah === true;
  const statusAkhir = dikecualikan ? 'dikecualikan' : status;
  const gabungan = adalahObjekBiasa(baris?.gabungan) ? baris.gabungan : null;
  const dipakai = angkaAtauNull(gabungan?.komponen_dipakai);
  return {
    nama: namaGuru(baris?.guru),
    mapel: teksMapel(baris?.mapel),
    status: statusAkhir,
    statusLabel: STATUS_BARIS_PERINGKAT[statusAkhir],
    keterangan: statusAkhir === 'belum_cukup_data'
      ? teksAlasanBelumCukup(baris?.alasan, baris, ambang)
      : (statusAkhir === 'dikecualikan' ? teksDikecualikan(jabatanKecil) : null),
    peringkat: statusAkhir === 'terperingkat' ? angkaAtauNull(baris?.peringkat?.[komponenTerpilih]) : null,
    teksPeringkat: teksPeringkatBaris(statusAkhir, baris?.peringkat?.[komponenTerpilih]),
    gabungan: {
      nilai: angkaAtauNull(gabungan?.nilai),
      teks: teksNilai(gabungan?.nilai),
      dipakai,
      teksDipakai: dipakai === null ? null : `${dipakai} komponen`,
    },
    komponen: susunKomponenBaris(baris?.komponen),
    slotWajib: angkaAtauNull(baris?.slot_wajib),
    hariEfektif: angkaAtauNull(baris?.hari_efektif),
  };
}

/** Keterangan periode dari `meta.periode`: rentang, hari efektif dan libur, hari tanpa catatan, dan pembatasan sampai kemarin. */
export function susunPeriode(periode) {
  const p = adalahObjekBiasa(periode) ? periode : {};
  const dari = adalahYMD(p.dari) ? p.dari : null;
  const sampai = adalahYMD(p.sampai) ? p.sampai : null;
  const diminta = adalahYMD(p.sampai_diminta) ? p.sampai_diminta : null;
  const kosong = p.kosong === true;
  const dibatasi = p.sampai_dibatasi === true;
  const hariEfektif = angkaAtauNull(p.hari_efektif_sekolah);
  const hariLibur = angkaAtauNull(p.hari_libur);
  const hariTanpaCatatan = hitung(p.hari_tanpa_catatan);
  const belumFinal = hitung(p.hari_tercatat_belum_final);
  const dikeluarkan = hitung(p.hari_belum_final);

  const baris = [];
  if (dari && sampai && !kosong) {
    baris.push(`Periode dihitung: ${formatTanggal(dari, { denganHari: false })} sampai ${formatTanggal(sampai, { denganHari: false })}.`);
  }
  if (hariEfektif !== null) baris.push(`Hari efektif tercatat: ${teksJumlah(hariEfektif)}.`);
  if (hariLibur !== null) baris.push(`Hari libur tercatat: ${teksJumlah(hariLibur)}.`);
  if (hariTanpaCatatan > 0) baris.push(`Hari tanpa catatan: ${teksJumlah(hariTanpaCatatan)}, tidak dihitung.`);
  if (belumFinal > 0) baris.push(`Hari tercatat yang belum final: ${teksJumlah(belumFinal)}, belum dihitung.`);
  if (dikeluarkan > 0) baris.push(`Hari tercatat yang dikeluarkan: ${teksJumlah(dikeluarkan)}.`);

  const teksDibatasi = dibatasi
    ? `Dihitung sampai kemarin${sampai ? ` (${formatTanggal(sampai, { denganHari: false })})` : ''}`
      + `${diminta ? `, bukan sampai ${formatTanggal(diminta, { denganHari: false })}` : ''}: hari berjalan baru ikut dihitung sesudah tercatat dan final.`
    : null;

  return {
    dari, sampai, diminta, kosong, dibatasi, teksDibatasi, hariEfektif, hariLibur, hariTanpaCatatan, belumFinal, dikeluarkan, baris,
  };
}

export const PESAN_PERINGKAT = Object.freeze({
  periode_kosong: (
    'Tidak ada hari yang dapat dihitung pada rentang ini. Hari berjalan baru ikut dihitung sesudah tercatat dan final, '
    + 'jadi pilih rentang yang mencakup hari sebelumnya.'
  ),
  belum_ada_catatan: (
    'Data belum cukup untuk menampilkan peringkat. Kewajiban guru dicatat setiap hari sesudah jam pulang sekolah, dan '
    + 'hari sebelum pencatatan berjalan tidak dihitung. Peringkat muncul sesudah pencatatan terkumpul beberapa hari.'
  ),
  tanpa_guru: 'Tidak ada guru dengan catatan pada rentang ini.',
  halaman_kosong: 'Halaman ini tidak berisi guru karena jumlah guru pada rentang ini berkurang. Kembali ke halaman sebelumnya.',
  belum_cukup_semua: 'Belum ada guru yang memenuhi ambang data, jadi belum ada yang diperingkat. Nilai tetap tampil sebagai gambaran sementara.',
});

/** Teks ambang di bawah tabel. */
export const teksAmbang = (ambang) => {
  const batas = susunAmbang(ambang);
  return `Guru diperingkat bila slot wajib tercatat minimal ${batas.slot} dan hari efektif tercatat minimal ${batas.hari}.`;
};

const RANGKUMAN_BAKU = Object.freeze({
  gabungan: 'Rata-rata sama rata atas komponen yang berlaku bagi guru itu. Komponen yang belum berlaku tidak dihitung nol.',
  kehadiran_mengajar: 'Slot hadir (Hadir dan Terlambat) dibagi slot mengajar wajib yang tercatat.',
  ketepatan_waktu: 'Slot berstatus Hadir dibagi slot hadir. Tanpa slot hadir, komponen ini belum berlaku.',
  keterisian: '(Slot dengan absensi mapel terisi + slot dengan jurnal terisi) dibagi (2 x slot wajib).',
  perangkat_ajar: 'Dokumen yang pertama diunggah paling lambat pada tenggat dibagi dokumen yang tenggatnya jatuh dalam periode. Tanpa tenggat dalam periode, komponen ini belum berlaku.',
  tugas_penilaian: 'Rata-rata sama rata dari kelengkapan tugas dan kelengkapan penilaian. Bagian tanpa penyebut dilewati.',
});

/** Isi panel "Cara menghitung": teks server bila ada, selain itu rangkuman baku dari kontrak. Tidak mengarang rumus. */
export function susunCaraHitung(meta) {
  const m = adalahObjekBiasa(meta) ? meta : {};
  const blok = adalahObjekBiasa(m.blok) ? m.blok : {};
  const daftar = KOMPONEN_PERINGKAT.map(({ nilai, label }) => ({
    kunci: nilai,
    label,
    teks: teksAtau(blok[nilai]?.cara_hitung, RANGKUMAN_BAKU[nilai]),
  }));
  return {
    bobot: `Bobot: ${teksAtau(m.bobot, 'sama rata atas komponen yang berlaku')}.`,
    ambang: teksAmbang(m.ambang),
    versi: teksAtau(m.versi_rumus, null),
    umum: teksAtau(m.cara_hitung, null),
    daftar,
    catatan: 'Angka hanya dihitung dari hari yang tercatat. Hari tanpa catatan tidak dihitung dan tidak dianggap nol.',
  };
}

/**
 * Jawaban peringkat menjadi keadaan tampil. `keadaan`: periode_kosong | belum_ada_catatan | tanpa_guru | ada.
 * `komponen` adalah komponen yang diminta (menentukan kolom peringkat).
 */
export function susunPeringkat(respons, { komponen, jabatanKecil = JABATAN_KECIL_BAWAAN } = {}) {
  const meta = adalahObjekBiasa(respons?.meta) ? respons.meta : {};
  const data = Array.isArray(respons?.data) ? respons.data : [];
  const komponenTerpilih = komponenAman(komponen ?? meta.komponen);
  const periode = susunPeriode(meta.periode);
  const baris = data.filter(adalahObjekBiasa).map((b) => susunBarisPeringkat(b, komponenTerpilih, meta.ambang, jabatanKecil));

  const batas = Math.max(1, angkaAtauNull(meta.batas) ?? BATAS_BARIS_PERINGKAT);
  const halaman = Math.max(1, angkaAtauNull(meta.halaman) ?? 1);
  let keadaan = 'ada';
  if (periode.kosong) keadaan = 'periode_kosong';
  else if (baris.length === 0 && halaman > 1) keadaan = 'halaman_kosong';
  else if (baris.length === 0) keadaan = (periode.hariEfektif ?? 0) === 0 ? 'belum_ada_catatan' : 'tanpa_guru';
  const totalGuru = angkaAtauNull(meta.total_guru) ?? baris.length;
  const jumlahHalaman = Math.max(1, Math.ceil(totalGuru / batas));
  const jumlahTerperingkat = angkaAtauNull(meta.jumlah_terperingkat);
  const semuaBelumCukup = keadaan === 'ada'
    && (jumlahTerperingkat === null ? baris.every((b) => b.status !== 'terperingkat') : jumlahTerperingkat === 0)
    && baris.some((b) => b.status === 'belum_cukup_data');

  return {
    keadaan,
    komponen: komponenTerpilih,
    labelKomponen: labelKomponen(komponenTerpilih),
    baris,
    periode,
    halaman,
    batas,
    totalGuru,
    jumlahHalaman,
    adaHalamanBerikutnya: halaman < jumlahHalaman,
    /** Pengendali halaman tetap ada pada halaman kosong di luar jangkauan: selalu ada jalan kembali. */
    adaPengendaliHalaman: halaman > 1 || jumlahHalaman > 1,
    // Halaman kosong di luar jangkauan: hanya nomor yang dibuka, tidak pernah "dari" yang lebih besar dari jumlah sah.
    teksHalaman: keadaan === 'halaman_kosong' ? `Halaman ${halaman}` : `Halaman ${halaman} dari ${jumlahHalaman}`,
    jumlahTerperingkat: jumlahTerperingkat ?? baris.filter((b) => b.status === 'terperingkat').length,
    jumlahBelumCukup: angkaAtauNull(meta.jumlah_belum_cukup_data) ?? baris.filter((b) => b.status === 'belum_cukup_data').length,
    jumlahDikecualikan: angkaAtauNull(meta.jumlah_dikecualikan) ?? baris.filter((b) => b.status === 'dikecualikan').length,
    semuaBelumCukup,
    ambang: susunAmbang(meta.ambang),
    caraHitung: susunCaraHitung(meta),
    cakupan: susunCakupan(meta.cakupan_tidak_terverifikasi),
  };
}

// ---------------------------------------------------------------------------------------------
// Perangkat ajar (40.4)
// ---------------------------------------------------------------------------------------------

export const CATATAN_PERANGKAT_AJAR = (
  'Dokumen guru baru muncul di sini sesudah Waka atau guru membuka layar Perangkat Ajar. Angka mengikuti sinkron terakhir.'
);
export const PESAN_PERANGKAT_AJAR_KOSONG = 'Belum ada dokumen perangkat ajar yang tercatat untuk semester ini.';

const RINGKASAN_DOKUMEN = Object.freeze([
  { kunci: 'total', label: 'Total dokumen' },
  { kunci: 'disetujui', label: 'Disetujui' },
  { kunci: 'menunggu_validasi', label: 'Menunggu validasi' },
  { kunci: 'perlu_revisi', label: 'Perlu revisi' },
  { kunci: 'belum_unggah', label: 'Belum diunggah' },
  { kunci: 'terlambat', label: 'Terlambat' },
]);

const susunRingkasanDokumen = (ringkasan) => RINGKASAN_DOKUMEN.map(({ kunci, label }) => ({
  kunci, label, nilai: angkaAtauNull(ringkasan?.[kunci]), teks: teksJumlah(ringkasan?.[kunci]),
}));

const teksPersenBulat = (nilai) => {
  const angka = angkaAtauNull(nilai);
  return angka === null ? '-' : `${FORMAT_NILAI.format(angka)} persen`;
};

/**
 * Ringkasan perangkat ajar. `keadaan`: belum_diatur (semester belum diatur) | kosong | ada. Hanya hitungan dan nama guru,
 * tanpa isi dokumen. Tabel per guru memuat guru dengan dokumen belum lengkap (server membatasi sepuluh).
 */
export function susunPerangkatAjar(respons, zona = 'Asia/Jakarta') {
  const meta = adalahObjekBiasa(respons?.meta) ? respons.meta : {};
  const data = respons?.data;
  // Keterangan eksplisit selalu ada; teks server (`cara_hitung`) ditambahkan bila berbeda, tidak menggantikannya.
  const dariServer = teksAtau(meta.cara_hitung, null);
  const catatan = dariServer && dariServer !== CATATAN_PERANGKAT_AJAR ? `${CATATAN_PERANGKAT_AJAR} ${dariServer}` : CATATAN_PERANGKAT_AJAR;
  if (!adalahObjekBiasa(data)) {
    return {
      keadaan: meta.status === 'belum_diatur' || data === null ? 'belum_diatur' : 'kosong',
      pesan: PESAN_SEMESTER_BELUM_DIATUR,
      ringkasan: [], perJenis: [], guru: [], catatan,
    };
  }
  const ringkasan = susunRingkasanDokumen(data.ringkasan);
  const total = angkaAtauNull(data.ringkasan?.total) ?? 0;
  const perJenis = (Array.isArray(data.per_jenis) ? data.per_jenis : []).filter(adalahObjekBiasa).map((b, urut) => ({
    kunci: b.jenis?.kode ?? `j-${urut}`,
    label: teksAtau(b.jenis?.label, teksAtau(b.jenis?.kode, 'Jenis dokumen')),
    nilai: susunRingkasanDokumen(b.ringkasan),
  }));
  const guru = (Array.isArray(data.guru_belum_lengkap) ? data.guru_belum_lengkap : []).filter(adalahObjekBiasa).map((b, urut) => ({
    kunci: b.guru_id ?? `g-${urut}`,
    nama: namaGuru(b),
    belumUnggah: angkaAtauNull(b.belum_unggah),
    teksBelumUnggah: teksJumlah(b.belum_unggah),
    kelengkapan: angkaAtauNull(b.kelengkapan_persen),
    teksKelengkapan: teksPersenBulat(b.kelengkapan_persen),
  }));
  const tenggat = adalahObjekBiasa(data.deadline_terdekat) ? data.deadline_terdekat : null;
  const tanggalTenggat = tenggat?.deadline ? tanggalDariWaktu(tenggat.deadline, zona) : null;
  return {
    keadaan: total === 0 && guru.length === 0 ? 'kosong' : 'ada',
    pesan: PESAN_PERANGKAT_AJAR_KOSONG,
    totalGuru: angkaAtauNull(data.total_guru),
    teksTotalGuru: teksJumlah(data.total_guru),
    kelengkapan: angkaAtauNull(data.kelengkapan_persen),
    teksKelengkapan: teksPersenBulat(data.kelengkapan_persen),
    ringkasan,
    perJenis,
    guru,
    tenggatTerdekat: tenggat && tanggalTenggat
      ? `${teksAtau(tenggat.jenis?.label, 'Dokumen')}, ${formatTanggal(tanggalTenggat, { denganHari: false })}`
      : null,
    catatan,
  };
}

// ---------------------------------------------------------------------------------------------
// Tugas dan penilaian (40.5)
// ---------------------------------------------------------------------------------------------

export const PESAN_TUGAS_PENILAIAN = Object.freeze({
  periode_kosong: PESAN_PERINGKAT.periode_kosong,
  tanpa_guru: 'Belum ada tugas jatuh tempo atau penilaian tercatat pada rentang ini.',
  belum_diatur: PESAN_SEMESTER_BELUM_DIATUR,
});

/** Satu ukuran (tugas atau penilaian): "1/2" dan "50 persen"; tanpa penyebut: "belum berlaku". */
function susunUkuran(ukuran) {
  const pecahan = teksPecahan(ukuran?.pembilang, ukuran?.penyebut);
  const persen = angkaAtauNull(ukuran?.persen);
  if (!pecahan || persen === null) return { berlaku: false, pecahan: null, persen: null, teks: BELUM_BERLAKU };
  return { berlaku: true, pecahan, persen, teks: `${pecahan} (${FORMAT_NILAI.format(persen)} persen)` };
}

export function susunTugasPenilaian(respons) {
  const meta = adalahObjekBiasa(respons?.meta) ? respons.meta : {};
  const data = respons?.data;
  const cakupan = susunCakupan(meta.cakupan_tidak_terverifikasi);
  const periode = susunPeriode(meta.periode);
  if (meta.status === 'belum_diatur' || data === null) {
    return { keadaan: 'belum_diatur', pesan: PESAN_TUGAS_PENILAIAN.belum_diatur, tugas: null, penilaian: null, baris: [], periode, cakupan };
  }
  const baris = (Array.isArray(data?.per_guru) ? data.per_guru : []).filter(adalahObjekBiasa).map((b, urut) => ({
    kunci: b.guru?.id ?? `g-${urut}`,
    nama: namaGuru(b.guru),
    mapel: teksMapel(b.mapel),
    tugas: susunUkuran(b.tugas),
    penilaian: susunUkuran(b.penilaian),
  }));
  const tugas = susunUkuran(data?.tugas);
  const penilaian = susunUkuran(data?.penilaian);
  let keadaan = 'ada';
  if (meta.periode?.kosong === true) keadaan = 'periode_kosong';
  else if (baris.length === 0 && !tugas.berlaku && !penilaian.berlaku) keadaan = 'tanpa_guru';
  return {
    keadaan,
    pesan: PESAN_TUGAS_PENILAIAN[keadaan] ?? null,
    tugas,
    penilaian,
    baris,
    periode,
    cakupan,
  };
}
