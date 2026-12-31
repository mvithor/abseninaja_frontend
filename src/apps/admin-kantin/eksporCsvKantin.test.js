import test from 'node:test';
import assert from 'node:assert/strict';
import { amankanSelCsv, susunCsvAman } from './eksporCsvKantin.js';

test('amankanSelCsv menetralkan seluruh pola CSV/Excel formula injection dan tanda kutip', () => {
  assert.equal(amankanSelCsv(null), '');
  assert.equal(amankanSelCsv(undefined), '');
  assert.equal(amankanSelCsv('Nasi Goreng'), 'Nasi Goreng');
  assert.equal(amankanSelCsv('=CMD|" /C calc"!A0'), `"'=CMD|"" /C calc""!A0"`);
  assert.equal(amankanSelCsv('+1+1'), `'+1+1`);
  assert.equal(amankanSelCsv('-2+3'), `'-2+3`);
  assert.equal(amankanSelCsv('@SUM(A1:A5)'), `'@SUM(A1:A5)`);
  assert.equal(amankanSelCsv('  =HYPERLINK("http://evil")'), `"'  =HYPERLINK(""http://evil"")"`);
  assert.equal(amankanSelCsv('Kantin "A", Lt 1'), '"Kantin ""A"", Lt 1"');
});

test('susunCsvAman menyertakan UTF-8 BOM dan memetakan kolom secara urut', () => {
  const csv = susunCsvAman({
    kolom: [
      { label: 'No', ambil: (_, i) => i + 1 },
      { label: 'Nama', ambil: (r) => r.nama },
      { label: 'Nominal', ambil: (r) => r.nominal },
    ],
    baris: [
      { nama: 'Budi, S.', nominal: 15000 },
      { nama: '=SUM(1,2)', nominal: 20000 },
    ],
  });
  assert.ok(csv.startsWith('\uFEFFNo,Nama,Nominal\r\n'));
  assert.ok(csv.includes('1,"Budi, S.",15000\r\n'));
  assert.ok(csv.includes(`2,"'=SUM(1,2)",20000\r\n`));
});
