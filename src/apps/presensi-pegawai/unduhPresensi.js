// Isi berkas unduhan presensi sendiri (halaman Unduh). Murni: tanpa React, axios, dan DOM. Data dari satu GET riwayat bulan
// itu; status, jam, dan cacah memakai aturan kalender halaman Presensi (`bulanPresensi`), jadi berkas sama dengan layar.
// Berkas tidak memuat id, lokasi, jarak, akurasi, tanda, koordinat, atau alasan koreksi.
import {
  LABEL_TANPA_KETERANGAN, LABEL_TANPA_PULANG, TEKS_PEMANTAUAN, adalahTanpaKeterangan, adalahTanpaPulang, jamDiZona, labelZona,
  tanggalDiZona, teksTerlambat,
} from './aturanPresensi.js';
import { formatTanggal, labelBulan } from '../agenda-akademik/aturanAgenda.js';
import { bulanPresensi, tanpaAngkaBulan } from '../guru-sekolah/presensi/aturanPresensiGuru.js';
import { titikJam } from '../guru-sekolah/dasbor/presensiDasbor.js';

export const KOLOM_BERKAS = Object.freeze(['Tanggal', 'Hari', 'Jam masuk', 'Jam pulang', 'Status', 'Keterangan']);
const LABEL_KELAS = Object.freeze({
  hadir: 'Hadir', terlambat: 'Terlambat', izin: 'Izin', sakit: 'Sakit', belum: 'Belum presensi', libur: 'Libur',
});
const PANJANG_NAMA_BERKAS = 40;

/** `presensi-<nama-ringkas>-<YYYY-MM>.<ekstensi>`; nama tanpa huruf Latin atau angka menjadi "pegawai". */
export function namaBerkas(namaPegawai, bulan, ekstensi) {
  const ringkas = String(namaPegawai ?? '')
    .normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '')
    .slice(0, PANJANG_NAMA_BERKAS).replace(/-+$/, '');
  return `presensi-${ringkas || 'pegawai'}-${bulan}.${ekstensi}`;
}

function keteranganBaris(sel, baris, zona) {
  const bagian = [];
  if (sel.kelas === 'terlambat' && baris?.terlambat_menit > 0) bagian.push(`Terlambat ${teksTerlambat(baris.terlambat_menit)}`);
  if (adalahTanpaPulang(baris)) bagian.push(LABEL_TANPA_PULANG);
  // Sesudah batas presensi server sudah menandai hari ini "Tanpa keterangan": tidak lagi disebut berjalan.
  if (sel.sekarang && sel.kelas === 'belum' && !adalahTanpaKeterangan(baris)) bagian.push('Hari ini, masih berjalan');
  if (baris?.koreksi || baris?.sumber === 'KOREKSI') {
    const pada = tanggalDiZona(baris?.koreksi?.dikoreksi_pada, zona);
    bagian.push(baris?.koreksi?.dikoreksi_pada && pada ? `Dikoreksi ${formatTanggal(pada, { denganHari: false })}` : 'Dikoreksi');
  }
  return bagian.join('. ');
}

/**
 * Semua yang ditulis ke berkas, sebagai teks. `baris` satu per tanggal yang dinilai kalender (bukan hari depan atau hari
 * sebelum presensi dicatat), berurutan menurut `KOLOM_BERKAS`; jam kosong tetap kosong.
 */
export function susunBerkas({
  bulan, daftar, presensiMulai, hariIni, zona, namaSekolah, namaPegawai,
}) {
  const b = bulanPresensi(bulan, daftar, hariIni, zona, presensiMulai);
  const peta = new Map(daftar.map((x) => [x.tanggal, x]));
  const baris = b.sel.filter((sel) => sel.kelas !== 'depan').map((sel) => {
    const data = peta.get(sel.tanggal);
    const [hari] = formatTanggal(sel.tanggal).split(',');
    return [
      formatTanggal(sel.tanggal, { denganHari: false }),
      hari,
      titikJam(jamDiZona(data?.masuk_at, zona)) ?? '',
      titikJam(jamDiZona(data?.pulang_at, zona)) ?? '',
      sel.kelas === 'belum' && adalahTanpaKeterangan(data) ? LABEL_TANPA_KETERANGAN : LABEL_KELAS[sel.kelas],
      keteranganBaris(sel, data, zona),
    ];
  });
  const tanpaAngka = tanpaAngkaBulan(b);
  const angka = (nilai) => (tanpaAngka ? '-' : String(nilai));
  const r = b.ringkas;
  return {
    judul: `Presensi ${labelBulan(bulan)}`,
    kop: [
      ['Nama sekolah', namaSekolah || '-'],
      ['Nama pegawai', namaPegawai || '-'],
      ['Bulan', labelBulan(bulan)],
      ['Zona waktu', labelZona(zona) === zona ? zona : `${labelZona(zona)} (${zona})`],
    ],
    catatan: [`${TEKS_PEMANTAUAN}.`, b.keterangan].filter(Boolean),
    baris,
    rekap: [
      ['Hadir tepat waktu', angka(r.hadir)],
      ['Terlambat', angka(r.terlambat)],
      ['Izin', angka(r.izin)],
      ['Sakit', angka(r.sakit)],
      ['Belum presensi', angka(r.belum)],
      ['Hadir termasuk terlambat', tanpaAngka ? '-' : `${r.hadirTotal} dari ${r.hari} hari sekolah`],
    ],
  };
}

// Sel yang diawali = + - @, tab, atau CR dibaca sebagai rumus oleh aplikasi lembar kerja: diberi apostrof di depan.
const sel = (nilai) => {
  const mentah = String(nilai ?? '');
  const aman = /^[=+\-@\t\r]/.test(mentah) ? `'${mentah}` : mentah;
  return /[;"\r\n]/.test(aman) ? `"${aman.replaceAll('"', '""')}"` : aman;
};

/** CSV untuk lembar kerja berbahasa Indonesia: BOM UTF-8, pemisah titik koma, baris CRLF. */
export function susunCsv({ kop, catatan, baris, rekap }) {
  const semua = [...kop, ...catatan.map((teks) => [teks]), [], KOLOM_BERKAS, ...baris, [], ['Rekap', 'Jumlah'], ...rekap];
  return `\uFEFF${semua.map((b) => b.map(sel).join(';')).join('\r\n')}\r\n`;
}

const TEPI = 14;

/** Dokumen jsPDF dari isi yang sama. `jsPDF` dan `autoTable` dari `muatPustakaPdf`. */
export function susunPdf(jsPDF, autoTable, { judul, kop, catatan, baris, rekap }, warnaKepala) {
  const doc = new jsPDF();
  const lebar = doc.internal.pageSize.getWidth() - TEPI * 2;
  let y = 18;
  doc.setFontSize(15);
  doc.text(judul, TEPI, y);
  y += 8;
  doc.setFontSize(10);
  [...kop.map(([label, nilai]) => `${label}: ${nilai}`), ...catatan].forEach((teks) => {
    const potongan = doc.splitTextToSize(teks, lebar);
    doc.text(potongan, TEPI, y);
    y += potongan.length * 5;
  });
  const gaya = {
    theme: 'grid', margin: { left: TEPI, right: TEPI }, styles: { fontSize: 9, cellPadding: 1.6, overflow: 'linebreak' },
    headStyles: { fillColor: warnaKepala },
  };
  autoTable(doc, { ...gaya, startY: y + 2, head: [[...KOLOM_BERKAS]], body: baris });
  autoTable(doc, {
    ...gaya, startY: doc.lastAutoTable.finalY + 6, head: [['Rekap', 'Jumlah']], body: rekap, tableWidth: 110,
  });
  return doc;
}
