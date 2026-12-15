// Angka strip Kinerja Guru dan isi "Unduh". Yang tidak bisa dihitung dengan jujur menjadi null.
import { barisCsv } from '../../../../apps/kepala-sekolah/ringkasan/aturanRingkasan.js';
import { BATAS_BARIS_PERINGKAT, komponenTampil } from '../../../../apps/kepala-sekolah/aturanKinerjaGuru.js';

export const masukanPeringkat = (rentang) => ({
  dari: rentang.dari, sampai: rentang.sampai, komponen: 'gabungan', urutan: 'terbaik', halaman: 1, batas: BATAS_BARIS_PERINGKAT,
});

const satu = (n) => Math.round(n * 10) / 10;
const jumlah = (daftar) => daftar.reduce((a, b) => a + b, 0);

/**
 * Kepatuhan satu hari: baris (belum lengkap dulu) dan slot yang absensinya terisi dari yang wajib. "Sudah diisi" = absensi
 * saja; jurnal yang belum ditandai terpisah (`jurnalBelum`) dan tidak ikut persen.
 */
export function ringkasHari(daftar) {
  const baris = (daftar ?? []).map((b) => {
    const ada = [b.slot, b.absensi, b.jurnal].every(Number.isFinite) && b.slot > 0;
    const bagi = (n) => (ada ? Math.round((Math.min(n, b.slot) / b.slot) * 100) : null);
    return {
      ...b, persenAbsensi: bagi(b.absensi), persenJurnal: bagi(b.jurnal), lengkap: ada ? b.absensi >= b.slot : null, jurnalBelum: ada ? b.jurnal < b.slot : null,
    };
  }).sort((a, b) => (a.lengkap === false ? 0 : 1) - (b.lengkap === false ? 0 : 1) || String(a.nama).localeCompare(String(b.nama), 'id'));
  const slot = (daftar ?? []).filter((b) => [b.slot, b.absensi, b.jurnal].every(Number.isFinite));
  const wajib = jumlah(slot.map((b) => b.slot));
  const terisi = jumlah(slot.map((b) => Math.min(b.absensi, b.slot)));
  return { baris, wajib, terisi, persen: wajib > 0 ? satu((terisi / wajib) * 100) : null, belumLengkap: baris.filter((b) => b.lengkap === false).length };
}

export function angkaStrip({ peringkat, gabungan, kepatuhan, perangkat, tugas }) {
  // Rata-rata komponen hanya bila semua guru termuat; satu halaman "terbaik" saja akan menaikkan angkanya.
  const semua = peringkat && peringkat.totalGuru <= peringkat.baris.length;
  const isi = semua ? peringkat.baris.filter((b) => b.status === 'terperingkat').map((b) => b.komponen.find((k) => k.kunci === 'keterisian')).filter((k) => k?.berlaku && Number.isFinite(k.nilai)) : [];
  return {
    rata: gabungan?.rata ?? null,
    terperingkat: peringkat?.keadaan === 'ada' ? peringkat.jumlahTerperingkat : null,
    periode: peringkat?.periode ?? null,
    keterisian: isi.length ? satu(jumlah(isi.map((k) => k.nilai)) / isi.length) : null,
    kepatuhan: ringkasHari(kepatuhan?.baris).persen,
    kepatuhanLibur: kepatuhan?.keadaan === 'libur',
    kepatuhanSementara: kepatuhan?.sementara === true,
    perangkat: perangkat?.kelengkapan ?? null,
    tugas: tugas?.tugas?.persen ?? null,
  };
}

export function csvPeringkat(isi, urutan = 'terbaik') {
  const kolom = komponenTampil(isi.baris[0]?.komponen ?? []);
  const baris = [
    // Cakupan berkas: hanya halaman peringkat yang sedang tampil.
    barisCsv('Periode', isi.periode?.dari && isi.periode?.sampai ? `${isi.periode.dari} sampai ${isi.periode.sampai}` : null),
    barisCsv('Peringkat menurut', `${isi.labelKomponen}, ${urutan}`),
    barisCsv('Halaman', `${isi.halaman} dari ${isi.jumlahHalaman} (${isi.baris.length} dari ${isi.totalGuru} guru)`),
    '',
    barisCsv('Peringkat', 'Guru', 'Status', 'Nilai gabungan', ...kolom.map((k) => k.label)),
    ...isi.baris.map((b) => barisCsv(b.peringkat, b.nama, b.statusLabel, b.gabungan.teks, ...komponenTampil(b.komponen).map((k) => k.teksNilai))),
  ];
  return `${baris.join('\r\n')}\r\n`;
}
