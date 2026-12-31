// Aturan murni halaman Presensi guru (kartu hari ini, jam kerja, kalender dan rincian hari). Data dari GET
// /presensi-pegawai/hari-ini dan /presensi-pegawai/riwayat?bulan=. Yang tidak dikirim server tidak dikarang.
import {
  adalahTanpaKeterangan, daftarTanda, jamDiZona, jamRencana, labelLokasi, teksTerlambat, LABEL_TANPA_KETERANGAN, PESAN_PRESENSI_BELUM_LENGKAP,
} from '../../presensi-pegawai/aturanPresensi.js';
import {
  aksiPresensi, kalenderPresensi, nilaiPresensi, tagPresensi, tagTanpaPulang, titikJam,
} from '../dasbor/presensiDasbor.js';
import { tanggalPanjang } from '../dasbor/ringkasDasbor.js';

/**
 * Kalender satu bulan untuk halaman Presensi. Seperti kalender dasbor, tetapi hari ini yang belum ada catatannya belum
 * dihitung sebagai "Belum presensi" (harinya belum selesai), dan hanya hari sekolah yang sudah berlalu dapat dipilih.
 */
export function bulanPresensi(bulan, daftar, hariIni, zona, presensiMulai) {
  const dasar = kalenderPresensi(bulan, daftar, hariIni, zona, presensiMulai);
  const peta = new Map((Array.isArray(daftar) ? daftar : []).map((b) => [b.tanggal, b]));
  const sel = dasar.sel.map((s) => ({
    ...s,
    jam: s.kelas === 'depan' ? '' : titikJam(jamDiZona(peta.get(s.tanggal)?.masuk_at, zona)) ?? '',
    bisaDipilih: s.kelas !== 'depan' && s.kelas !== 'libur',
    label: s.sekarang ? `${s.label}, hari ini` : s.label,
  }));
  const ringkas = {
    hadir: 0, terlambat: 0, izin: 0, sakit: 0, belum: 0, hari: 0, hadirTotal: 0,
  };
  sel.filter((s) => s.bisaDipilih && !(s.sekarang && s.kelas === 'belum')).forEach((s) => {
    ringkas[s.kelas] += 1;
    ringkas.hari += 1;
  });
  ringkas.hadirTotal = ringkas.hadir + ringkas.terlambat;
  return {
    kosongAwal: dasar.kosongAwal, sel, ringkas, persen: ringkas.hari ? Math.round((ringkas.hadirTotal / ringkas.hari) * 100) : 0,
    keterangan: dasar.keterangan, kosong: dasar.kosong,
  };
}

/** Bulan tanpa baris, atau tanpa hari yang dinilai karena presensi belum dicatat: angkanya tidak ditampilkan, bukan nol. */
export const tanpaAngkaBulan = (b) => b.kosong || (Boolean(b.keterangan) && b.ringkas.hari === 0);

/** Pilihan pengguna bila sah, kalau tidak hari ini, kalau tidak hari sekolah terakhir bulan itu. */
export function tanggalTerpilih(sel, dipilih, hariIni) {
  const sah = sel.filter((s) => s.bisaDipilih);
  const cari = (tanggal) => sah.find((s) => s.tanggal === tanggal)?.tanggal;
  return cari(dipilih) ?? cari(hariIni) ?? sah.at(-1)?.tanggal ?? null;
}

const TAG_HARI = {
  HADIR: { nada: 'm', ikon: 'chk', teks: 'Hadir' },
  TERLAMBAT: { nada: 'ms', ikon: 'clk', teks: 'Terlambat' },
  IZIN: { nada: null, ikon: 'doc', teks: 'Izin' },
  SAKIT: { nada: null, ikon: 'pls', teks: 'Sakit' },
};
const TAG_BELUM = { nada: null, ikon: 'dash', teks: 'Belum presensi' };

/** Isi panel rincian di bawah kalender: `ket` (kalimat) atau `nilai` (empat butir), ditambah catatan koreksi dan tanda. */
export function rincianHari(tanggal, baris, { zona, hariIni, jabatan }) {
  const status = baris?.status;
  const masuk = titikJam(jamDiZona(baris?.masuk_at, zona));
  let ket = null;
  if (!masuk && (status === 'IZIN' || status === 'SAKIT')) ket = `Tercatat ${status.toLowerCase()}. Tidak ada presensi pada hari ini.`;
  else if (!masuk && !baris?.pulang_at && !TAG_HARI[status]) ket = 'Tidak ada catatan presensi masuk maupun pulang pada hari ini.';

  const menit = baris?.terlambat_menit;
  const nilai = ket ? null : [
    { ikon: 'inn', label: 'Jam masuk', isi: masuk },
    { ikon: 'out', label: 'Jam pulang', isi: titikJam(jamDiZona(baris?.pulang_at, zona)) },
    { ikon: 'clk', label: 'Terlambat', isi: menit > 0 ? teksTerlambat(menit) : null },
    { ikon: 'pin', label: 'Lokasi', isi: masuk ? labelLokasi(baris?.hasil_lokasi) : null },
  ];

  const catatan = [];
  const tanda = daftarTanda(baris?.tanda);
  if (tanda.length) catatan.push(`Tanda: ${tanda.join(', ')}.`);
  if (baris?.koreksi || baris?.sumber === 'KOREKSI') {
    const alasan = baris?.koreksi?.alasan;
    catatan.push(`Dikoreksi oleh ${jabatan}.${alasan ? ` Alasan: ${alasan}` : ''}`);
  }

  const penanda = tagTanpaPulang(baris);
  return {
    judul: `${tanggalPanjang(tanggal)}${tanggal === hariIni ? ' (hari ini)' : ''}`,
    tag: TAG_HARI[status] ?? (adalahTanpaKeterangan(baris) ? { ...TAG_BELUM, teks: LABEL_TANPA_KETERANGAN } : TAG_BELUM),
    ...(penanda && { penanda }),
    ket,
    nilai,
    catatan,
  };
}

/** Kartu "Jam kerja hari ini": hanya jam masuk dan pulang hari ini; jam buka Masuk tampil di kartu presensi.
 * Hari libur: null, kartunya tidak tampil (kartu presensi sudah menyebut libur), walau server tetap membawa jam kerja. */
export function jamKerjaHariIni(data) {
  if (data?.keadaan === 'LIBUR') return null;
  const masuk = titikJam(jamRencana(data?.jam_masuk));
  const pulang = titikJam(jamRencana(data?.jam_pulang));
  return {
    sub: masuk || pulang ? 'Menurut jadwal sekolah untuk hari ini.' : 'Belum ada jam kerja untuk hari ini.',
    baris: [
      { ikon: 'clk', judul: 'Jam masuk', ket: 'Awal jam kerja; batas terlambat mengikuti pengaturan sekolah', nilai: masuk ?? '-' },
      { ikon: 'out', judul: 'Jam pulang', ket: 'Akhir jam kerja menurut jadwal sekolah', nilai: pulang ?? '-' },
    ],
  };
}

/** Isi kartu "Presensi hari ini": tag, tiga nilai, tombol (menurut `keadaan` server), dan catatan di bawahnya. */
export function isiHariIni(data, zona) {
  const nilai = nilaiPresensi(data, zona);
  const aksi = aksiPresensi(data, zona);
  const libur = data?.keadaan === 'LIBUR';
  const catatan = [];
  if (nilai.terlambat) {
    const masuk = titikJam(jamRencana(data?.jam_masuk));
    catatan.push({ jenis: 'terlambat', teks: `${nilai.terlambat}.${masuk ? ` Jam masuk ${masuk}.` : ''}` });
  }
  catatan.unshift({ jenis: data?.keadaan === 'SELESAI' ? 'ok' : 'biasa', teks: aksi.catatan });
  // Bila tombol sudah menyebut pengaturan belum lengkap, ajakan kedua soal jam kerja tidak ditambahkan.
  if (!libur && aksi.catatan !== PESAN_PRESENSI_BELUM_LENGKAP && !jamRencana(data?.jam_masuk) && !jamRencana(data?.jam_pulang)) {
    catatan.push({ jenis: 'biasa', teks: 'Jam kerja belum diatur untuk hari ini. Hubungi admin sekolah bila seharusnya ada.' });
  }
  const tanda = daftarTanda(data?.tanda);
  if (tanda.length) catatan.push({ jenis: 'biasa', teks: `Tanda: ${tanda.join(', ')}.` });
  const penanda = tagTanpaPulang(data);
  return {
    ...(penanda && { penanda }),
    tag: libur ? { nada: null, ikon: 'cal', teks: 'Libur' } : tagPresensi(data),
    nilai: [
      { ikon: 'inn', label: 'Jam masuk', isi: nilai.masuk },
      { ikon: 'out', label: 'Jam pulang', isi: nilai.pulang },
      { ikon: 'pin', label: 'Lokasi', isi: nilai.lokasi },
    ],
    tombol: aksi.tombol,
    label: aksi.label,
    nonaktif: Boolean(aksi.nonaktif),
    selesai: Boolean(aksi.selesai),
    catatan,
  };
}
