// Aturan murni Ringkasan kepala sekolah (tanpa React). Hanya data yang sudah ADA di kontrak; bagian yang menunggu K1 atau
// K3 tidak dihitung dari tebakan.
import { namaHari } from '../../admin-sekolah/dasbor/aturan/waktu.js';
import { hitungStatus, ringkasPengganti, urutkanSesi } from '../../admin-sekolah/sesi/aturan.js';
import { belumAdaCatatan, susunKehadiranHariIni } from '../aturanKepalaSekolah.js';
import { persenHadir } from './aturanK1.js';
import { keteranganPresensiMulai } from '../../presensi-pegawai/presensiMulai.js';
import { LABEL_TANPA_KETERANGAN, LABEL_TANPA_PULANG, jumlahPositif } from '../../presensi-pegawai/aturanPresensi.js';

const angka = (nilai) => (Number.isFinite(nilai) ? nilai : null);
const satuDesimal = (nilai) => Math.round(nilai * 10) / 10;
export const BATAS_BELUM = 5;

/** Hadir sudah termasuk terlambat; penyebutnya murid yang wajib hadir (K1). Selain 'angka', tanpa bilangan. */
export function muridHariIni(murid, hari) {
  const hasil = susunKehadiranHariIni(murid, hari);
  if (hasil.keadaan !== 'angka') return { keadaan: hasil.keadaan };
  // Tidak satu pun murid wajib: nolnya berarti tidak ada data, bukan tidak ada yang absen.
  if (angka(murid.murid_wajib) === 0) return { keadaan: 'tanpa_data' };
  const hadir = angka(murid.hadir_termasuk_terlambat);
  const wajib = angka(murid.murid_wajib);
  // `persen_hadir` server bila dikirim (null tetap null); server lama dihitung di sini.
  const persen = murid.persen_hadir !== undefined ? angka(murid.persen_hadir) : persenHadir(hadir, wajib);
  return {
    keadaan: 'angka', hadir, terlambat: angka(murid.terlambat), wajib, belum: angka(murid.belum_tercatat),
    persen: belumAdaCatatan(wajib, murid.belum_tercatat) ? null : persen,
  };
}

/**
 * Dari `ringkasan` rekap pegawai; null bila belum ada. Hari libur (semua berstatus libur) dan rekap tanpa angka hadir
 * tidak menjadi bilangan. `jawaban` (rekap utuh) memberi alasan bila tanggalnya sebelum presensi pertama sekolah.
 */
export function pegawaiHariIni(rekap, jawaban) {
  if (!rekap) return null;
  const keterangan = keteranganPresensiMulai(jawaban?.presensi_mulai, jawaban?.tanggal);
  if (keterangan) return { kosong: true, keterangan };
  const total = angka(rekap.total) ?? 0;
  const lain = ['HADIR', 'TERLAMBAT', 'IZIN', 'SAKIT', 'BELUM_PRESENSI'].reduce((jumlah, k) => jumlah + (angka(rekap[k]) ?? 0), 0);
  if ((angka(rekap.LIBUR) ?? 0) > 0 && lain === 0) return { libur: true };
  if (total === 0 || (angka(rekap.HADIR) === null && angka(rekap.TERLAMBAT) === null)) return { kosong: true };
  const hadir = (angka(rekap.HADIR) ?? 0) + (angka(rekap.TERLAMBAT) ?? 0);
  const tanpaKeterangan = jumlahPositif(rekap.TANPA_KETERANGAN);
  const tanpaPulang = jumlahPositif(jawaban?.tanpa_pulang_jumlah);
  return {
    hadir, total, persen: satuDesimal((hadir / total) * 100),
    ...(tanpaKeterangan && { tanpaKeterangan }), ...(tanpaPulang && { tanpaPulang }),
  };
}

/** ", 2 tanpa keterangan, 1 tidak presensi pulang" untuk baris jumlah pegawai; kosong bila server tidak mengirimnya. */
export const keteranganTanpaPegawai = (pegawai) => [
  [pegawai?.tanpaKeterangan, LABEL_TANPA_KETERANGAN], [pegawai?.tanpaPulang, LABEL_TANPA_PULANG],
].filter(([jumlah]) => jumlah).map(([jumlah, label]) => `, ${jumlah} ${label.toLowerCase()}`).join('');

/** Kalimat saat tidak ada sesi belum diisi (rancangan `skRows`): belum ada yang mulai, ada yang berlangsung, atau selesai. */
function kalimatTanpaBelum(daftar, hitung) {
  const mulai = daftar.filter((s) => s.status === 'belum_mulai').map((s) => s.jamMulai).sort()[0];
  if (mulai && !hitung.berlangsung && !hitung.sudah_diisi && !hitung.belum_diisi) {
    return { ikon: 'clock', teks: `Belum ada yang perlu diisi. Sesi pertama mulai pukul ${mulai}.` };
  }
  return {
    ikon: 'okc',
    teks: hitung.berlangsung
      ? `Tidak ada sesi yang lewat tanpa absensi. ${hitung.berlangsung} sesi sedang berlangsung.`
      : 'Semua sesi yang sudah berlangsung sudah diisi.',
  };
}

export function ringkasSesiHariIni(daftar, menungguPengganti) {
  const ganti = ringkasPengganti(daftar, menungguPengganti);
  const sebab = [
    ganti.nonaktif.guru && `${ganti.nonaktif.guru} nonaktif`,
    ganti.berhalangan.guru && `${ganti.berhalangan.guru} izin atau sakit`,
  ].filter(Boolean);
  const guru = ganti.nonaktif.guru + ganti.berhalangan.guru;
  return {
    total: daftar.length,
    hitung: hitungStatus(daftar),
    kosong: kalimatTanpaBelum(daftar, hitungStatus(daftar)),
    belum: urutkanSesi(daftar.filter((s) => s.status === 'belum_diisi')),
    tanpaGuru: { jumlah: ganti.jumlah, teks: ganti.sebabTidakDiketahui ? 'Sebagian jam masih menunggu pengganti.' : guru ? `${guru} guru: ${sebab.join(', ')}` : '' },
  };
}

/** 'Sel 19'. */
export const labelHariPendek = (tanggal) => `${namaHari(tanggal).slice(0, 3)} ${Number(tanggal.slice(8, 10))}`;

// Satu saja yang null berarti jumlah tidak hadirnya tidak diketahui, bukan nol.
const jumlahAbsen = (t) => (t.libur || t.tanpaData || [t.sakit, t.izin, t.alpa].some((n) => n === null) ? null : t.sakit + t.izin + t.alpa);

/**
 * Batang tren: jumlah tidak hadir per hari. Persen rata-rata = jumlah hadir seluruh hari dibagi jumlah pembagi seluruh hari
 * (bukan rata-rata persen harian), hanya bila server memberi total dan hadir pada setiap hari. Titik `sementara` tetap menjadi
 * batang, tetapi tidak ikut rata-rata, terbanyak, dan tersedikit.
 */
export function susunBatang(tren) {
  const batang = (tren?.titik ?? []).map((t) => {
    const absen = jumlahAbsen(t);
    return { ...t, absen, tanpaData: !t.libur && absen === null };
  });
  const berangka = batang.filter((b) => b.absen !== null);
  const isi = berangka.filter((b) => !b.sementara);
  const jumlahkan = (ambil) => isi.reduce((jumlah, b) => jumlah + ambil(b), 0);
  const berpersen = isi.length > 0 && isi.every((b) => b.total > 0 && b.hadir !== null);
  return {
    batang,
    hanyaSementara: isi.length === 0 && berangka.length > 0,
    rataAbsen: isi.length ? Math.round(jumlahkan((b) => b.absen) / isi.length) : null,
    rataPersen: berpersen ? satuDesimal((jumlahkan((b) => b.hadir) / jumlahkan((b) => b.total)) * 100) : null,
    terbanyak: isi.reduce((m, b) => (!m || b.absen > m.absen ? b : m), null),
    tersedikit: isi.reduce((m, b) => (!m || b.absen < m.absen ? b : m), null),
  };
}

// Sel yang diawali tanda rumus dibaca spreadsheet sebagai rumus.
const sel = (nilai) => {
  const teks = String(nilai ?? '-');
  // Juga bila tanda rumusnya didahului spasi atau baris baru; tanda "-" sendirian berarti tidak ada angka.
  const rumus = teks !== '-' && (/^\s*[=+\-@]/.test(teks) || /^[\t\r\n]/.test(teks));
  return `"${(rumus ? `'${teks}` : teks).replaceAll('"', '""')}"`;
};
export const barisCsv = (...kolom) => kolom.map(sel).join(',');

/** Isi berkas "Unduh ringkasan": angka yang sedang tampil, tanpa nama orang. */
export function csvRingkasan({ sekolah, tanggal, murid, pegawai, izin, bk, sesi, kelas = [], pmb }) {
  const baris = [barisCsv('Sekolah', sekolah), barisCsv('Tanggal', tanggal)];
  if (murid?.keadaan === 'angka') baris.push(barisCsv('Murid hadir', murid.hadir), barisCsv('Murid terlambat', murid.terlambat), barisCsv('Murid wajib hadir', murid.wajib));
  if (pegawai?.libur) baris.push(barisCsv('Guru dan pegawai', 'Hari libur'));
  else if (pegawai?.kosong) baris.push(barisCsv('Guru dan pegawai', pegawai.keterangan ?? 'Belum ada data'));
  else if (pegawai) {
    baris.push(barisCsv('Guru dan pegawai hadir', pegawai.hadir), barisCsv('Jumlah guru dan pegawai', pegawai.total));
    if (pegawai.tanpaKeterangan) baris.push(barisCsv(`Guru dan pegawai ${LABEL_TANPA_KETERANGAN.toLowerCase()}`, pegawai.tanpaKeterangan));
    if (pegawai.tanpaPulang) baris.push(barisCsv(`Guru dan pegawai ${LABEL_TANPA_PULANG.toLowerCase()}`, pegawai.tanpaPulang));
  }
  if (izin) baris.push(barisCsv('Izin murid menunggu', izin.murid), barisCsv('Izin pegawai menunggu', izin.pegawai));
  if (bk !== null && bk !== undefined) baris.push(barisCsv('Pengaduan BK terbuka', bk));
  if (sesi) {
    baris.push(
      barisCsv('Sesi mengajar', sesi.total), barisCsv('Sesi berlangsung', sesi.hitung.berlangsung),
      barisCsv('Sesi belum diisi', sesi.hitung.belum_diisi), barisCsv('Sesi sudah diisi', sesi.hitung.sudah_diisi),
      barisCsv('Sesi belum mulai', sesi.hitung.belum_mulai), barisCsv('Sesi menunggu pengganti', sesi.tanpaGuru.jumlah),
    );
  }
  if (pmb?.aktif) {
    baris.push(barisCsv('PMB pendaftar', pmb.total), barisCsv('PMB menunggu verifikasi', pmb.menunggu), barisCsv('PMB diterima', pmb.diterima));
  }
  if (kelas.length) {
    baris.push('', barisCsv('Kelas', 'Hadir', 'Murid wajib', 'Persen hadir', 'Tanpa keterangan'), ...kelas.map((k) => barisCsv(k.kelas, k.hadir, k.wajib, k.libur ? 'Libur' : k.persen, k.alpa)));
  }
  return `${baris.join('\r\n')}\r\n`;
}

/** Isi berkas "Unduh" PMB: hitungan yang sedang tampil, tanpa data pendaftar. */
export function csvPmb({ periode, total, menunggu, diterima, berkas = [], gelombang = [] }) {
  const baris = [
    barisCsv('Periode', periode), barisCsv('Total pendaftar', total), barisCsv('Menunggu verifikasi', menunggu), barisCsv('Diterima', diterima),
    ...berkas.map((b) => barisCsv(`Berkas ${b.label}`, b.nilai)),
  ];
  if (gelombang.length) baris.push('', barisCsv('Gelombang', 'Pendaftar'), ...gelombang.map((g) => barisCsv(g.nama, g.total)));
  return `${baris.join('\r\n')}\r\n`;
}

/** Isi berkas "Unduh" Kehadiran Murid: hitungan per kelas, tanpa nama murid. */
export function csvPerKelas({ tanggal, baris = [] }) {
  const isi = [
    barisCsv('Tanggal', tanggal), '',
    barisCsv('Kelas', 'Hadir', 'Murid wajib', 'Terlambat', 'Sakit', 'Izin', 'Tanpa keterangan', 'Belum tercatat', 'Persen hadir'),
    ...baris.map((k) => barisCsv(k.kelas, k.hadir, k.wajib, k.terlambat, k.sakit, k.izin, k.alpa, k.belum, k.libur ? 'Libur' : k.persen)),
  ];
  return `${isi.join('\r\n')}\r\n`;
}
