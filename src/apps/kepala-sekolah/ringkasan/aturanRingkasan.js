// Aturan murni Ringkasan kepala sekolah (tanpa React). Hanya data yang sudah ADA di kontrak; bagian yang menunggu K1 atau
// K3 tidak dihitung dari tebakan.
import { namaHari } from '../../admin-sekolah/dasbor/aturan/waktu.js';
import { hitungStatus, ringkasPengganti, urutkanSesi } from '../../admin-sekolah/sesi/aturan.js';
import { susunKehadiranHariIni } from '../aturanKepalaSekolah.js';

const angka = (nilai) => (Number.isFinite(nilai) ? nilai : null);
const satuDesimal = (nilai) => Math.round(nilai * 10) / 10;
export const BATAS_BELUM = 5;

/** `{ keadaan, hadir, terlambat }`; hadir termasuk terlambat. Selain 'angka', tanpa bilangan. */
export function muridHariIni(murid, hari) {
  const hasil = susunKehadiranHariIni(murid, hari);
  if (hasil.keadaan !== 'angka') return { keadaan: hasil.keadaan };
  const nilai = Object.fromEntries(hasil.angka.map((a) => [a.kunci, a.nilai]));
  return { keadaan: 'angka', hadir: (nilai.hadir ?? 0) + (nilai.terlambat ?? 0), terlambat: nilai.terlambat ?? 0 };
}

/** Dari `ringkasan` rekap pegawai; null bila belum ada. */
export function pegawaiHariIni(rekap) {
  if (!rekap) return null;
  const hadir = (angka(rekap.HADIR) ?? 0) + (angka(rekap.TERLAMBAT) ?? 0);
  const total = angka(rekap.total) ?? 0;
  return { hadir, total, persen: total > 0 ? satuDesimal((hadir / total) * 100) : null };
}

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

export function ringkasSesiHariIni(daftar) {
  const ganti = ringkasPengganti(daftar);
  const sebab = [
    ganti.nonaktif.guru && `${ganti.nonaktif.guru} nonaktif`,
    ganti.berhalangan.guru && `${ganti.berhalangan.guru} berhalangan (izin atau sakit)`,
  ].filter(Boolean);
  const guru = ganti.nonaktif.guru + ganti.berhalangan.guru;
  return {
    total: daftar.length,
    hitung: hitungStatus(daftar),
    kosong: kalimatTanpaBelum(daftar, hitungStatus(daftar)),
    belum: urutkanSesi(daftar.filter((s) => s.status === 'belum_diisi')),
    tanpaGuru: { jumlah: ganti.jumlah, teks: guru ? `${guru} guru: ${sebab.join(', ')}` : '' },
  };
}

/** 'Sel 19'. */
export const labelHariPendek = (tanggal) => `${namaHari(tanggal).slice(0, 3)} ${Number(tanggal.slice(8, 10))}`;

const jumlahAbsen = (t) => (t.libur || t.tanpaData ? null : (t.sakit ?? 0) + (t.izin ?? 0) + (t.alpa ?? 0));

/** Batang tren: jumlah tidak hadir per hari. Persen hanya bila server memberi total dan hadir pada setiap hari. */
export function susunBatang(tren) {
  const batang = (tren?.titik ?? []).map((t) => ({ ...t, absen: jumlahAbsen(t) }));
  const isi = batang.filter((b) => b.absen !== null);
  const rata = (ambil) => isi.reduce((jumlah, b) => jumlah + ambil(b), 0) / isi.length;
  const berpersen = isi.length > 0 && isi.every((b) => b.total > 0 && b.hadir !== null);
  return {
    batang,
    rataAbsen: isi.length ? Math.round(rata((b) => b.absen)) : null,
    rataPersen: berpersen ? satuDesimal(rata((b) => (b.hadir / b.total) * 100)) : null,
    terbanyak: isi.reduce((m, b) => (!m || b.absen > m.absen ? b : m), null),
    tersedikit: isi.reduce((m, b) => (!m || b.absen < m.absen ? b : m), null),
  };
}

/** `baris` dari `susunPerKelas`. `bagian`: persen alpa dari yang tercatat (lebar batang). */
export function susunKelasAlpa(baris) {
  const semua = baris.map((k) => ({ ...k, bagian: k.tercatat > 0 ? satuDesimal(((k.alpa ?? 0) / k.tercatat) * 100) : 0 }));
  return { semua, pantau: semua.filter((k) => k.alpa > 0).sort((a, b) => b.alpa - a.alpa || b.bagian - a.bagian) };
}

// Sel yang diawali tanda rumus dibaca spreadsheet sebagai rumus.
const sel = (nilai) => {
  const teks = String(nilai ?? '-');
  return `"${(/^[=+\-@\t\r]/.test(teks) && !/^-$/.test(teks) ? `'${teks}` : teks).replaceAll('"', '""')}"`;
};
const barisCsv = (...kolom) => kolom.map(sel).join(',');

/** Isi berkas "Unduh ringkasan": angka yang sedang tampil, tanpa nama orang. */
export function csvRingkasan({ sekolah, tanggal, murid, pegawai, izin, bk, sesi, kelas = [], pmb }) {
  const baris = [barisCsv('Sekolah', sekolah), barisCsv('Tanggal', tanggal)];
  if (murid?.keadaan === 'angka') baris.push(barisCsv('Murid hadir', murid.hadir), barisCsv('Murid terlambat', murid.terlambat));
  if (pegawai) baris.push(barisCsv('Guru dan pegawai hadir', pegawai.hadir), barisCsv('Jumlah guru dan pegawai', pegawai.total));
  if (izin) baris.push(barisCsv('Izin murid menunggu', izin.murid), barisCsv('Izin pegawai menunggu', izin.pegawai));
  if (bk !== null && bk !== undefined) baris.push(barisCsv('Pengaduan BK terbuka', bk));
  if (sesi) {
    baris.push(
      barisCsv('Sesi mengajar', sesi.total), barisCsv('Sesi berlangsung', sesi.hitung.berlangsung),
      barisCsv('Sesi belum diisi', sesi.hitung.belum_diisi), barisCsv('Sesi sudah diisi', sesi.hitung.sudah_diisi),
      barisCsv('Sesi belum mulai', sesi.hitung.belum_mulai), barisCsv('Sesi tanpa guru', sesi.tanpaGuru.jumlah),
    );
  }
  if (pmb?.aktif) {
    baris.push(barisCsv('PMB pendaftar', pmb.total), barisCsv('PMB menunggu verifikasi', pmb.menunggu), barisCsv('PMB diterima', pmb.diterima));
  }
  if (kelas.length) baris.push('', barisCsv('Kelas', 'Alpa', 'Tercatat'), ...kelas.map((k) => barisCsv(k.kelas, k.alpa, k.tercatat)));
  return `${baris.join('\r\n')}\r\n`;
}
