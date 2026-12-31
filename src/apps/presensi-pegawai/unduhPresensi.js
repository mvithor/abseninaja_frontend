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
import { kopMemuatNama, tempelKop } from '../../utils/kopLaporan.js';

export const KOLOM_BERKAS = Object.freeze(['Tanggal', 'Hari', 'Jam masuk', 'Jam pulang', 'Status', 'Keterangan']);
const LABEL_KELAS = Object.freeze({
  hadir: 'Hadir', terlambat: 'Terlambat', izin: 'Izin', sakit: 'Sakit', belum: 'Belum presensi', libur: 'Libur',
});
const PANJANG_NAMA_BERKAS = 40;
const LABEL_NAMA_SEKOLAH = 'Nama sekolah';

/** `presensi-<nama-ringkas>-<YYYY-MM>.<ekstensi>`; nama tanpa huruf Latin atau angka menjadi "pegawai". */
export function namaBerkas(namaPegawai, bulan, ekstensi) {
  const ringkas = String(namaPegawai ?? '')
    .normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '')
    .slice(0, PANJANG_NAMA_BERKAS).replace(/-+$/, '');
  return `presensi-${ringkas || 'pegawai'}-${bulan}.${ekstensi}`;
}

const teksZona = (zona) => (labelZona(zona) === zona ? zona : `${labelZona(zona)} (${zona})`);

/** Cacah satu bulan menurut kalender halaman Presensi; `null` bila bulannya tidak punya angka yang dapat ditulis. */
export function ringkasBulan({ bulan, daftar, presensiMulai, hariIni, zona }) {
  const b = bulanPresensi(bulan, daftar, hariIni, zona, presensiMulai);
  return tanpaAngkaBulan(b) ? null : b.ringkas;
}

/** Jumlah cacah beberapa bulan; `null` bila tidak satu pun punya angka. */
export function jumlahRingkas(daftar) {
  const ada = daftar.filter(Boolean);
  if (ada.length === 0) return null;
  return Object.fromEntries(['hadir', 'terlambat', 'izin', 'sakit', 'belum', 'hari', 'hadirTotal']
    .map((k) => [k, ada.reduce((n, r) => n + (r[k] ?? 0), 0)]));
}

function susunRekap(r) {
  const angka = (k) => (r ? String(r[k]) : '-');
  return [
    ['Hadir tepat waktu', angka('hadir')],
    ['Terlambat', angka('terlambat')],
    ['Izin', angka('izin')],
    ['Sakit', angka('sakit')],
    ['Belum presensi', angka('belum')],
    ['Hadir termasuk terlambat', r ? `${r.hadirTotal} dari ${r.hari} hari sekolah` : '-'],
  ];
}

const statusBaris = (sel, data) => (
  sel.kelas === 'belum' && adalahTanpaKeterangan(data) ? LABEL_TANPA_KETERANGAN : LABEL_KELAS[sel.kelas]
);

/** Baris panel rincian satu bulan: tanggal yang dinilai kalender, dengan jam dan status yang sama dengan berkasnya. */
export function rincianBulan({ bulan, daftar, presensiMulai, hariIni, zona }) {
  if (daftar.length === 0) return [];
  const peta = new Map(daftar.map((x) => [x.tanggal, x]));
  return bulanPresensi(bulan, daftar, hariIni, zona, presensiMulai).sel.filter((sel) => sel.kelas !== 'depan').map((sel) => {
    const data = peta.get(sel.tanggal);
    const masuk = titikJam(jamDiZona(data?.masuk_at, zona)) ?? '';
    const pulang = titikJam(jamDiZona(data?.pulang_at, zona)) ?? '';
    const terlambat = sel.kelas === 'terlambat' && data?.terlambat_menit > 0;
    return {
      tanggal: sel.tanggal,
      label: `${formatTanggal(sel.tanggal).split(',')[0]}, ${Number(sel.tanggal.slice(8))}`,
      masuk,
      pulang: pulang || (sel.sekarang && masuk ? 'Belum' : ''),
      status: terlambat ? `Terlambat ${teksTerlambat(data.terlambat_menit)}` : statusBaris(sel, data),
      libur: sel.kelas === 'libur',
    };
  });
}

// Semester mengikuti kalender: Ganjil Juli sampai Desember, Genap Januari sampai Juni tahun berikutnya.
export const tahunAjaranDariBulan = (bulan) => {
  const [tahun, ke] = bulan.split('-').map(Number);
  const awal = ke >= 7 ? tahun : tahun - 1;
  return `${awal}/${awal + 1}`;
};

/** Dua semester satu tahun ajaran (yang terbaru lebih dulu), masing-masing bulannya sampai `bulanIni`, terbaru di atas. */
export function semesterTahunAjaran(tahunAjaran, bulanIni) {
  const awal = Number(tahunAjaran.slice(0, 4));
  const bulan = (tahun, dari) => Array.from({ length: 6 }, (_, i) => `${tahun}-${String(dari + 5 - i).padStart(2, '0')}`)
    .filter((b) => b <= bulanIni);
  return [
    { nama: `Genap ${tahunAjaran}`, berkas: `${awal}-${awal + 1}-genap`, bulan: bulan(awal + 1, 1) },
    { nama: `Ganjil ${tahunAjaran}`, berkas: `${awal}-${awal + 1}-ganjil`, bulan: bulan(awal, 7) },
  ].filter((s) => s.bulan.length > 0);
}

/**
 * Pilihan tahun ajaran dari daftar semester sekolah, ditambah tahun ajaran bulan berjalan supaya catatannya selalu
 * dapat dibuka. Tahun yang belum dimulai atau berakhir sebelum presensi dicatat tidak ditawarkan.
 */
export function daftarTahunAjaran(semester, bulanIni, presensiMulai) {
  const aktif = semester.find((s) => s.is_aktif)?.tahun_ajaran?.nama;
  const mulai = presensiMulai?.slice(0, 7);
  const nama = [...semester.map((s) => s.tahun_ajaran?.nama), tahunAjaranDariBulan(bulanIni)]
    .filter((n) => /^\d{4}\/\d{4}$/.test(n ?? ''));
  return [...new Set(nama)]
    .filter((n) => `${n.slice(0, 4)}-07` <= bulanIni && (!mulai || `${n.slice(5)}-06` >= mulai || n === tahunAjaranDariBulan(bulanIni)))
    .sort((a, b) => b.localeCompare(a))
    .map((n) => ({ nama: n, aktif: n === aktif }));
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
      statusBaris(sel, data),
      keteranganBaris(sel, data, zona),
    ];
  });
  return {
    judul: `Presensi ${labelBulan(bulan)}`,
    kop: [
      [LABEL_NAMA_SEKOLAH, namaSekolah || '-'],
      ['Nama pegawai', namaPegawai || '-'],
      ['Bulan', labelBulan(bulan)],
      ['Zona waktu', teksZona(zona)],
    ],
    catatan: [`${TEKS_PEMANTAUAN}.`, b.keterangan].filter(Boolean),
    baris,
    rekap: susunRekap(tanpaAngkaBulan(b) ? null : b.ringkas),
  };
}

/**
 * Isi berkas satu semester dari beberapa bulan yang sudah dimuat: baris urut dari bulan pertama, rekap dijumlahkan.
 * @param {object} arg
 * @param {string} arg.nama mis. "Ganjil 2026/2027"
 * @param {Array<{bulan: string, daftar: object[], presensiMulai?: string|null}>} arg.bulan
 */
export function susunBerkasSemester({
  nama, bulan, hariIni, zona, namaSekolah, namaPegawai,
}) {
  const urut = [...bulan].sort((a, b) => a.bulan.localeCompare(b.bulan));
  const isi = urut.map((x) => susunBerkas({ ...x, hariIni, zona, namaSekolah, namaPegawai }));
  return {
    judul: `Presensi Semester ${nama}`,
    kop: [
      [LABEL_NAMA_SEKOLAH, namaSekolah || '-'],
      ['Nama pegawai', namaPegawai || '-'],
      ['Semester', nama],
      ['Zona waktu', teksZona(zona)],
    ],
    catatan: [...new Set(isi.flatMap((x) => x.catatan))],
    baris: isi.flatMap((x) => x.baris),
    rekap: susunRekap(jumlahRingkas(urut.map((x) => ringkasBulan({ ...x, hariIni, zona })))),
  };
}

const TEPI = 14;
/** Lebar kop surat pada PDF (mm): lebar A4 dikurangi tepi. */
export const LEBAR_KOP_PDF = 210 - TEPI * 2;

/**
 * Dokumen jsPDF dari isi yang sama. `jsPDF` dan `autoTable` dari `muatPustakaPdf`. `kopSurat` (dari `gambarKop`) ditaruh di
 * atas judul halaman pertama; tanpa itu dokumennya tidak berubah. Nama sekolah yang sudah ada di kop tidak diulang.
 */
export function susunPdf(jsPDF, autoTable, { judul, kop, catatan, baris, rekap }, warnaKepala, kopSurat = null) {
  const doc = new jsPDF();
  const lebar = doc.internal.pageSize.getWidth() - TEPI * 2;
  let y = 18;
  if (kopSurat) {
    tempelKop(doc, kopSurat, TEPI, 10);
    y += kopSurat.tinggi + 2;
  }
  doc.setFontSize(15);
  doc.text(judul, TEPI, y);
  y += 8;
  doc.setFontSize(10);
  const identitas = kop.filter(([label, nilai]) => label !== LABEL_NAMA_SEKOLAH || !kopMemuatNama(kopSurat, nilai));
  [...identitas.map(([label, nilai]) => `${label}: ${nilai}`), ...catatan].forEach((teks) => {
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
