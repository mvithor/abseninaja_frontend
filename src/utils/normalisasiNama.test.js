import test from 'node:test';
import assert from 'node:assert/strict';
import { cocokNama, normalisasiNama } from './normalisasiNama.js';

const TITIK_KODE_TAK_TERLIHAT = [
  ['ZWSP', 0x200B],
  ['ZWNJ', 0x200C],
  ['ZWJ', 0x200D],
  ['Word Joiner', 0x2060],
  ['BOM', 0xFEFF],
  ['Soft Hyphen', 0x00AD],
];

test('normalisasiNama: bukan teks mengembalikan string kosong', () => {
  for (const nilai of [null, undefined, 123, true, false, {}, ['Budi']]) {
    assert.equal(normalisasiNama(nilai), '');
  }
});

test('normalisasiNama: huruf besar dan variasi kapitalisasi mengikuti lokal id-ID', () => {
  assert.equal(normalisasiNama('BUDI SANTOSO'), 'budi santoso');
  assert.equal(normalisasiNama('Siti Nurhaliza'), 'siti nurhaliza');
  assert.equal(normalisasiNama('Ibrahim'), 'ibrahim');
  assert.equal(cocokNama('budi santoso', 'BUDI SANTOSO'), true);
});

test('normalisasiNama: membuang setiap titik kode karakter tak terlihat tanpa memisahkan kata', () => {
  for (const [label, titikKode] of TITIK_KODE_TAK_TERLIHAT) {
    const ch = String.fromCodePoint(titikKode);
    assert.equal(
      normalisasiNama(`Bu${ch}di ${ch}Santoso${ch}`),
      'budi santoso',
      `karakter ${label} (U+${titikKode.toString(16).toUpperCase()}) harus dibuang`,
    );
    assert.equal(
      cocokNama(`Budi${ch} Santoso`, 'Budi Santoso'),
      true,
      `cocokNama harus lolos untuk ${label}`,
    );
  }
});

test('normalisasiNama: tanda hubung biasa (U+002D) TIDAK dibuang', () => {
  assert.equal(normalisasiNama('Al-Faqih'), 'al-faqih');
  assert.equal(cocokNama('Al-Faqih', 'al-faqih'), true);
  assert.equal(cocokNama('Al-Faqih', 'AlFaqih'), false);
  assert.equal(cocokNama('Siti-Rahma', 'Siti Rahma'), false);
});

test('normalisasiNama: tab dan baris baru menjadi spasi, bukan dihapus oleh KONTROL (urutan normalisasi)', () => {
  // Menangkap mutan yang menjalankan replace(KONTROL) sebelum replace(/\s+/gu, ' ')
  assert.equal(normalisasiNama('Budi\tSantoso'), 'budi santoso');
  assert.equal(normalisasiNama('Budi\nSantoso'), 'budi santoso');
  assert.equal(normalisasiNama('Budi\r\nSantoso'), 'budi santoso');
  assert.equal(normalisasiNama('Budi\t\n  Santoso'), 'budi santoso');
  assert.equal(cocokNama('Budi\tSantoso', 'Budi Santoso'), true);
  assert.equal(cocokNama('Budi\nSantoso', 'Budi Santoso'), true);
  assert.equal(cocokNama('Budi\tSantoso', 'BudiSantoso'), false);
});

test('normalisasiNama: karakter kontrol dibuang dan spasi ganda sesudahnya dirapatkan (urutan normalisasi)', () => {
  // Menangkap mutan yang menghapus langkah replace(/\s+/gu, ' ') kedua setelah replace(KONTROL)
  const bel = String.fromCodePoint(0x0007);
  const nul = String.fromCodePoint(0x0000);
  const del = String.fromCodePoint(0x007F);
  assert.equal(normalisasiNama(`Budi ${bel} Santoso`), 'budi santoso');
  assert.equal(normalisasiNama(`Bu${nul}di ${del}  Santoso`), 'budi santoso');
  assert.equal(cocokNama(`Budi ${bel} Santoso`, 'Budi Santoso'), true);
});

test('normalisasiNama: NFKC menyamakan karakter lebar penuh, ligatur, dan spasi Unicode', () => {
  // Lebar penuh + spasi ideografis U+3000
  const lebarPenuh = '\uFF22\uFF55\uFF44\uFF49\u3000\uFF33\uFF41\uFF4E\uFF54\uFF4F\uFF53\uFF4F';
  assert.equal(normalisasiNama(lebarPenuh), 'budi santoso');
  assert.equal(cocokNama(lebarPenuh, 'Budi Santoso'), true);

  // Ligatur fi (U+FB01) dan non-breaking space (U+00A0)
  const ligatur = '\uFB01kri\u00A0Pratama';
  assert.equal(normalisasiNama(ligatur), 'fikri pratama');
  assert.equal(cocokNama(ligatur, 'Fikri Pratama'), true);

  // NFD vs NFC untuk huruf beraksen
  assert.equal(cocokNama('Aisyah\u0020E\u0301lisa', 'Aisyah \u00c9lisa'), true);
});

test('normalisasiNama: memangkas tepi sesudah spasi, tak terlihat, dan kontrol dibersihkan', () => {
  const zwsp = String.fromCodePoint(0x200B);
  const nul = String.fromCodePoint(0x0000);
  assert.equal(normalisasiNama(`  ${zwsp}\t Budi Santoso \n${nul}  `), 'budi santoso');
});

test('cocokNama: nama kosong, spasi saja, atau hanya karakter tak terlihat/kontrol tidak pernah cocok', () => {
  const zwsp = String.fromCodePoint(0x200B);
  const nul = String.fromCodePoint(0x0000);

  assert.equal(cocokNama('', ''), false);
  assert.equal(cocokNama('   ', '   '), false);
  assert.equal(cocokNama('\t\n', '\t\n'), false);
  assert.equal(cocokNama(zwsp, zwsp), false);
  assert.equal(cocokNama(nul, nul), false);
  assert.equal(cocokNama('Budi', ''), false);
  assert.equal(cocokNama('', 'Budi'), false);
  assert.equal(cocokNama(null, 'Budi'), false);
  assert.equal(cocokNama('Budi', undefined), false);
});

test('cocokNama: menolak kecocokan sebagian atau urutan kata berbeda', () => {
  assert.equal(cocokNama('Budi', 'Budi Santoso'), false);
  assert.equal(cocokNama('Budi Santoso Putra', 'Budi Santoso'), false);
  assert.equal(cocokNama('Santoso Budi', 'Budi Santoso'), false);
});
