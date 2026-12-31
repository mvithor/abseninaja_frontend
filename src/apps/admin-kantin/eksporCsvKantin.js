// Utilitas ekspor CSV aman untuk modul EduPay Kantin (Admin Sekolah & Admin Kantin).
// Seluruh sel dinetralkan dari CSV / Excel Formula Injection (=, +, -, @, TAB, CR)
// dan disertai UTF-8 BOM agar Excel di Windows membaca karakter dan format rupiah dengan rapi.

const POLA_INJEKSI_FORMULA = /^[\s\u00A0]*[=+\-@\t\r]/;

/**
 * Mengamankan satu nilai sel CSV:
 * - Mengubah null/undefined menjadi string kosong.
 * - Menetralkan awalan berbahaya (=, +, -, @, TAB, CR) dengan petik tunggal (') agar Excel/Sheets
 *   tidak mengeksekusinya sebagai formula.
 * - Membungkus dengan tanda kutip ganda bila mengandung koma, kutip, atau baris baru.
 */
export const amankanSelCsv = (nilai) => {
  if (nilai === null || nilai === undefined) return '';
  let teks = String(nilai).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  // Angka negatif murni (mis. -5000) aman sebagai teks bertanda, namun untuk kepatuhan ketat anti-formula
  // setiap nilai yang diawali =, +, -, @, TAB, atau CR dinetralkan kecuali bilangan bulat/desimal murni tidak negatif.
  if (POLA_INJEKSI_FORMULA.test(teks)) {
    teks = `'${teks}`;
  }
  if (/[",\n;]/.test(teks)) {
    return `"${teks.replace(/"/g, '""')}"`;
  }
  return teks;
};

/**
 * Menyusun isi berkas CSV lengkap dengan UTF-8 BOM (\uFEFF) dan akhiran baris CRLF.
 * `kolom`: array `{ label: string, ambil: (baris, indeks) => any }`.
 */
export const susunCsvAman = ({ kolom = [], baris = [] }) => {
  const header = kolom.map((k) => amankanSelCsv(k.label)).join(',');
  const isi = baris.map((item, idx) =>
    kolom.map((k) => amankanSelCsv(typeof k.ambil === 'function' ? k.ambil(item, idx) : item?.[k.kunci])).join(','),
  );
  return `\uFEFF${[header, ...isi].join('\r\n')}\r\n`;
};

/** Memicu unduhan berkas CSV di peramban dan membersihkan ObjectURL sesudahnya. */
export const unduhCsvKantin = ({ namaBerkas = 'laporan-kantin.csv', kolom = [], baris = [] }) => {
  const konten = susunCsvAman({ kolom, baris });
  const blob = new Blob([konten], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement('a');
  const namaAman = String(namaBerkas || 'laporan-kantin.csv')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  tautan.href = url;
  tautan.download = namaAman.endsWith('.csv') ? namaAman : `${namaAman || 'laporan-kantin'}.csv`;
  document.body.appendChild(tautan);
  tautan.click();
  document.body.removeChild(tautan);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
