// Angka strip Kinerja Guru dan isi "Unduh". Yang tidak bisa dihitung dengan jujur menjadi null.
import { barisCsv } from '../../../../apps/kepala-sekolah/ringkasan/aturanRingkasan.js';
import { BATAS_BARIS_PERINGKAT, komponenTampil } from '../../../../apps/kepala-sekolah/aturanKinerjaGuru.js';

export const masukanPeringkat = (rentang) => ({
  dari: rentang.dari, sampai: rentang.sampai, komponen: 'gabungan', urutan: 'terbaik', halaman: 1, batas: BATAS_BARIS_PERINGKAT,
});

const satu = (n) => Math.round(n * 10) / 10;
const jumlah = (daftar) => daftar.reduce((a, b) => a + b, 0);

export function angkaStrip({ peringkat, gabungan, kepatuhan, perangkat, tugas }) {
  // Rata-rata komponen hanya bila semua guru termuat; satu halaman "terbaik" saja akan menaikkan angkanya.
  const semua = peringkat && peringkat.totalGuru <= peringkat.baris.length;
  const isi = semua ? peringkat.baris.map((b) => b.komponen.find((k) => k.kunci === 'keterisian')).filter((k) => k?.berlaku && Number.isFinite(k.nilai)) : [];
  // Kepatuhan: isian (absensi dan jurnal) yang sudah terisi dari yang wajib.
  const slot = (kepatuhan?.baris ?? []).filter((b) => [b.slot, b.absensi, b.jurnal].every(Number.isFinite));
  const wajib = jumlah(slot.map((b) => b.slot)) * 2;
  const dok = Object.fromEntries((perangkat?.ringkasan ?? []).map((r) => [r.kunci, r.nilai]));
  return {
    rata: gabungan?.rata ?? null,
    terperingkat: peringkat?.keadaan === 'ada' ? peringkat.jumlahTerperingkat : null,
    periode: peringkat?.periode ?? null,
    keterisian: isi.length ? satu(jumlah(isi.map((k) => k.nilai)) / isi.length) : null,
    kepatuhan: wajib > 0 ? satu((jumlah(slot.map((b) => b.absensi + b.jurnal)) / wajib) * 100) : null,
    kepatuhanLibur: kepatuhan?.keadaan === 'libur',
    perangkat: dok.total > 0 && Number.isFinite(dok.belum_unggah) ? satu(((dok.total - dok.belum_unggah) / dok.total) * 100) : null,
    tugas: tugas?.tugas?.persen ?? null,
  };
}

export function csvPeringkat(isi) {
  const kolom = komponenTampil(isi.baris[0]?.komponen ?? []);
  const baris = [
    barisCsv('Peringkat', 'Guru', 'Status', 'Nilai gabungan', ...kolom.map((k) => k.label)),
    ...isi.baris.map((b) => barisCsv(b.peringkat, b.nama, b.statusLabel, b.gabungan.nilai, ...komponenTampil(b.komponen).map((k) => k.teksNilai))),
  ];
  return `${baris.join('\r\n')}\r\n`;
}
