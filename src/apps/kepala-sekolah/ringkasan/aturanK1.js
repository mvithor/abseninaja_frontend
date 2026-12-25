// Aturan bidang K1: persen murid, garis 7 titik, rincian per kelas, dan umur izin. Null tetap null, tidak menjadi nol.
import { belumAdaCatatan, keadaanBlok, tanggalDariWaktu } from '../aturanKepalaSekolah.js';
import { LABEL_TANPA_KETERANGAN, jumlahPositif, tanggalPendek } from '../../presensi-pegawai/aturanPresensi.js';

const satuDesimal = (nilai) => Math.round(nilai * 10) / 10;

export const persenHadir = (hadir, wajib) => (
  Number.isFinite(hadir) && Number.isFinite(wajib) && wajib > 0 ? satuDesimal((hadir / wajib) * 100) : null
);

/** Persen satu titik tren: `persen_hadir` server bila dikirim (null tetap null); server lama dihitung di sini. */
export const persenTitik = (titik) => (titik.persenServer !== undefined ? titik.persenServer : persenHadir(titik.hadir, titik.total));

/** Jendela "sering tanpa keterangan": pada hitungan ada di `meta.rentang.beruntun`, pada daftar di `meta`. */
export const jendelaHari = (metaHitungan, metaDaftar) => (
  metaHitungan?.rentang?.beruntun?.jendela_hari_sekolah ?? metaHitungan?.jendela_hari_sekolah ?? metaDaftar?.jendela_hari_sekolah ?? 5
);

export const TITIK_GARIS = 7;

const STATUS_SELISIH_TAMPIL = Object.freeze(['final', 'libur', 'belum_diatur']);

/**
 * Selisih "dari kemarin" hanya disembunyikan selama hari berjalan. Penanda datang dari `meta.hari_berjalan` pada
 * GET /ringkasan (status `sementara|final|libur|belum_diatur`). Objek null atau tidak ada (jam pulang gagal dibaca) atau
 * status tak dikenal berarti tidak tahu, jadi disembunyikan (konservatif). Jam perangkat tidak dipakai.
 */
export const selisihBolehTampil = (hariBerjalan) => STATUS_SELISIH_TAMPIL.includes(hariBerjalan?.status);

/** `titik` dari `susunTren`. Titik hari ini memakai angka kartu agar keduanya sama. */
export function garisMurid(titik, hariIni, persenHariIni) {
  const lalu = (titik ?? [])
    .filter((t) => !t.libur && !t.tanpaData && !t.sementara && t.tanggal < hariIni)
    .map((t) => ({ tanggal: t.tanggal, persen: persenTitik(t) }))
    .filter((t) => t.persen !== null);
  const sebelum = lalu.at(-1) ?? null;
  const ada = Number.isFinite(persenHariIni);
  return {
    nilai: [...lalu.map((t) => t.persen), ...(ada ? [persenHariIni] : [])].slice(-TITIK_GARIS),
    selisih: ada && sebelum ? satuDesimal(persenHariIni - sebelum.persen) : null,
    sebelum: sebelum?.tanggal ?? null,
    terakhir: sebelum?.persen ?? null,
  };
}

const jumlahBlok = (blok, kunci) => (Number.isFinite(blok?.[kunci]) ? blok[kunci] : 0);

/**
 * Persen guru dan staf hadir pada satu titik GET /kehadiran-pegawai/tren. `hadir` server TIDAK memuat terlambat, jadi
 * terlambat ditambahkan. Hari libur (angka null), tanpa jam wajib, atau seluruhnya belum tercatat: null (bukan 0%).
 */
export function persenHadirPegawai(titik) {
  if (!titik || titik.libur) return null;
  const blok = [titik.guru, titik.staf];
  const wajib = blok.reduce((s, b) => s + jumlahBlok(b, 'wajib'), 0);
  const belum = blok.reduce((s, b) => s + jumlahBlok(b, 'belum_tercatat'), 0);
  if (wajib <= 0 || belum >= wajib) return null;
  const hadir = blok.reduce((s, b) => s + jumlahBlok(b, 'hadir') + jumlahBlok(b, 'terlambat'), 0);
  return satuDesimal((hadir / wajib) * 100);
}

/** `titik` mentah dari tren pegawai. Titik hari ini memakai angka kartu agar keduanya sama (sama dengan `garisMurid`). */
export function garisPegawai(titik, hariIni, persenHariIni) {
  const lalu = (Array.isArray(titik) ? titik : [])
    .filter((t) => t && t.tanggal < hariIni)
    .map((t) => ({ tanggal: t.tanggal, persen: persenHadirPegawai(t) }))
    .filter((t) => t.persen !== null);
  const sebelum = lalu.at(-1) ?? null;
  const ada = Number.isFinite(persenHariIni);
  return {
    nilai: [...lalu.map((t) => t.persen), ...(ada ? [persenHariIni] : [])].slice(-TITIK_GARIS),
    selisih: ada && sebelum ? satuDesimal(persenHariIni - sebelum.persen) : null,
    sebelum: sebelum?.tanggal ?? null,
    terakhir: sebelum?.persen ?? null,
  };
}

/**
 * Keterangan garis pegawai (tooltip): hari dalam jendela garis yang punya pegawai tanpa keterangan, gabungan guru dan staf.
 * null bila tidak ada, termasuk server lama.
 */
export function keteranganTrenTanpa(titik, hariIni) {
  const hari = (Array.isArray(titik) ? titik : [])
    .filter((t) => t && t.tanggal <= hariIni)
    .slice(-TITIK_GARIS)
    .map((t) => [t.tanggal, (jumlahPositif(t.guru?.tanpa_keterangan) ?? 0) + (jumlahPositif(t.staf?.tanpa_keterangan) ?? 0)])
    .filter(([, jumlah]) => jumlah > 0)
    .map(([tanggal, jumlah]) => `${tanggalPendek(tanggal)}: ${jumlah}`);
  return hari.length ? `${LABEL_TANPA_KETERANGAN}. ${hari.join(', ')}` : null;
}

/** Ambang warna rancangan: 90 dan 85 persen. */
export const zonaKelas = (persen) => {
  if (persen === null) return '';
  if (persen < 85) return 'r';
  return persen < 90 ? 'w' : 'g';
};

const jumlahSemua = (nilai) => (nilai.every(Number.isFinite) ? nilai.reduce((a, b) => a + b, 0) : null);

/** Kelas yang masuk tetapi belum satu pun muridnya tercatat: angkanya sendiri belum diketahui. */
const belumSatuPun = (k) => !k.libur && belumAdaCatatan(k.wajib, k.belum);

/**
 * `baris` dari `susunPerKelas`. Rata-rata tingkat memakai seluruh murid wajib (aturan server): kelas yang belum tercatat
 * menyumbang pembagi dan 0 hadir, sedangkan barisnya tetap tanpa persen. Tingkat yang seluruhnya belum tercatat tidak punya
 * rata-rata (tidak ada di `tingkat`); `tingkatTampil` tetap menyebutnya dengan persen null supaya layar menulis strip.
 */
export function susunKelas(baris) {
  const semua = (baris ?? []).map((k) => {
    const dariServer = Number.isFinite(k.persen) ? satuDesimal(k.persen) : persenHadir(k.hadir, k.wajib);
    const persen = k.libur || belumAdaCatatan(k.wajib, k.belum) ? null : dariServer;
    return { ...k, persen, zona: zonaKelas(persen), tidakHadir: jumlahSemua([k.sakit, k.izin, k.alpa]) };
  });
  const isi = semua.filter((k) => k.persen !== null);
  const berpembagi = semua.filter((k) => k.persen !== null || belumSatuPun(k));
  const rataTingkat = [...new Map(berpembagi.filter((k) => k.tingkat).map((k) => [k.tingkatId ?? k.tingkat, k.tingkat]))]
    .map(([id, nama]) => {
      const anggota = berpembagi.filter((k) => (k.tingkatId ?? k.tingkat) === id);
      const belum = anggota.every(belumSatuPun);
      const hadir = jumlahSemua(anggota.map((k) => (belumSatuPun(k) ? 0 : k.hadir)));
      return { belum, nilai: { id, nama, persen: belum ? null : persenHadir(hadir, jumlahSemua(anggota.map((k) => k.wajib))) } };
    });
  const banyak = (zona) => isi.filter((k) => k.zona === zona).length;
  return {
    semua,
    pantau: isi.filter((k) => k.zona !== 'g').sort((a, b) => a.persen - b.persen),
    donat: {
      baik: banyak('g'), dipantau: banyak('w'), rendah: banyak('r'), libur: semua.filter((k) => k.libur).length,
      tanpa: semua.filter((k) => !k.libur && k.persen === null).length,
    },
    tingkat: rataTingkat.filter((t) => !t.belum).map((t) => t.nilai),
    tingkatTampil: rataTingkat.filter((t) => t.belum || t.nilai.persen !== null).map((t) => t.nilai),
  };
}

/** Umur pengajuan tertua (murid atau pegawai) dalam hari kalender zona sekolah. */
export function umurTertua(tertua, hariIni, zona) {
  const hari = [tertua?.murid, tertua?.pegawai]
    .map((waktu) => (waktu ? tanggalDariWaktu(waktu, zona) : null))
    .filter(Boolean)
    .map((tanggal) => Math.round((Date.parse(hariIni) - Date.parse(tanggal)) / 86_400_000))
    .filter((n) => Number.isFinite(n) && n >= 0);
  return hari.length ? Math.max(...hari) : null;
}

/** Angka satu hari dari baris per kelas. Kelas tanpa data dihitung terpisah; bidang yang null di satu kelas tidak dijumlahkan sebagian. */
export function jumlahHari(baris) {
  const masuk = (baris ?? []).filter((k) => !k.libur);
  const isi = masuk.filter((k) => Number.isFinite(k.wajib) && Number.isFinite(k.hadir));
  const jumlah = (kunci) => (isi.length ? jumlahSemua(isi.map((k) => k[kunci])) : null);
  const hadir = jumlah('hadir');
  const wajib = jumlah('wajib');
  return {
    hadir, wajib, terlambat: jumlah('terlambat'), sakit: jumlah('sakit'), izin: jumlah('izin'), alpa: jumlah('alpa'), belum: jumlah('belum'),
    tanpa: masuk.length - isi.length, libur: (baris ?? []).length - masuk.length,
    persen: belumAdaCatatan(wajib, jumlah('belum')) ? null : persenHadir(hadir, wajib),
  };
}

/**
 * Penyebut "N dari M murid" dari blok `murid` di /ringkasan. Hanya angka yang masuk akal: blok sehat, M bilangan positif, dan
 * tidak kurang dari N (murid perlu perhatian tidak mungkin lebih banyak dari seluruh murid). Selain itu null: "N murid" saja.
 */
export function totalMuridUntukHitungan(blokMurid, n) {
  if (keadaanBlok(blokMurid) !== 'ok' || !Number.isFinite(n)) return null;
  const m = blokMurid.murid_terdaftar ?? blokMurid.murid_wajib;
  return Number.isFinite(m) && m > 0 && m >= n ? m : null;
}

/** GET /murid/perlu-perhatian/ringkasan. */
export function susunHitungan(data) {
  const angka = (n) => (Number.isFinite(n) ? n : null);
  const tl = data?.tindak_lanjut ?? {};
  const [total, belum] = [angka(data?.total_murid), angka(tl.BELUM)];
  const pola = (data?.pola_hari ?? []).map((h) => ({ hari: h.hari, nama: h.nama ?? '-', jumlah: angka(h.jumlah) }));
  return {
    total,
    perJenis: data?.per_jenis ?? {},
    belum,
    diteruskan: angka(tl.DITERUSKAN_WALI_KELAS),
    bk: angka(tl.DITERUSKAN_BK),
    selesai: angka(tl.SELESAI),
    ganda: angka(data?.di_dua_daftar_atau_lebih),
    persenDitangani: total > 0 && belum !== null ? Math.round(((total - belum) / total) * 100) : null,
    kelas: (data?.kelas_terbanyak ?? []).map((k) => ({ kunci: k.kelas_id, kelas: k.kelas ?? '-', jumlah: angka(k.jumlah) })),
    pola,
    puncak: pola.reduce((m, h) => (h.jumlah > 0 && (!m || h.jumlah > m.jumlah) ? h : m), null),
    hariPola: angka(data?.hari_sekolah_pola),
  };
}

const PITA = [
  ['90_100', 'Sangat baik', '90 atau lebih', 'hadir'], ['80_89', 'Baik', '80 sampai 89', 'sakit'],
  ['70_79', 'Cukup', '70 sampai 79', 'terlambat'], ['di_bawah_70', 'Perlu pendampingan', 'di bawah 70', 'alpa'],
];

/** `meta.rata_gabungan` dan `meta.pita_gabungan` dari GET /guru/peringkat (seluruh guru, bukan satu halaman). */
export function susunGabungan(meta) {
  const pita = meta?.pita_gabungan;
  return {
    rata: Number.isFinite(meta?.rata_gabungan) ? meta.rata_gabungan : null,
    pita: pita ? PITA.map(([kunci, label, ket, nada]) => ({ kunci, label, ket, nada, jumlah: Number.isFinite(pita[kunci]) ? pita[kunci] : null })) : null,
  };
}
