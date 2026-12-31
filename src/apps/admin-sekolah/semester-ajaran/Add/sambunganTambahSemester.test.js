// Uji sambungan form tambah semester: keputusan diuji perilakunya di aktivasiSemester.test.js; di sini hanya dipastikan
// layar memakai keputusan itu (komponen .jsx tidak dapat dirender di `node --test` tanpa dependensi baru).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const baca = (rel) => readFileSync(path.resolve(DIR, rel), 'utf8');

describe('SemesterAjaranForm memakai keputusan murni', () => {
  const kode = baca('SemesterAjaranForm.jsx');
  it('dialog tanpa mata pelajaran disambungkan lewat aksiDialogTambahSemester (M6)', () => {
    assert.ok(kode.includes('const aksiDialog = aksiDialogTambahSemester(kirimUlangDariDialog);'));
    assert.ok(kode.includes('onKonfirmasi={aksiDialog.onKonfirmasi}'));
    assert.ok(kode.includes('aksiSalin={aksiDialog.aksiSalin}'));
    assert.ok(!kode.includes('buatPermintaanTambahSemesterUlang'), 'pembangun permintaan hanya dipilih di aktivasiSemester.js');
    assert.ok(!kode.includes('buatPermintaanTambahSemesterNonaktif'));
  });
  it('navigasi sesudah berhasil lewat efek dengan pembersihan timer; daftar semester ditandai basi (MEDIUM-5, MEDIUM-2)', () => {
    assert.ok(kode.includes('navigasiSesudahTambahSemester({ berhasil: mutation.isSuccess, permintaan: mutation.variables })'));
    assert.ok(kode.includes('return () => clearTimeout(t);'));
    assert.equal((kode.match(/setTimeout\(/g) || []).length, 1);
    assert.ok(kode.includes('queryClient.invalidateQueries({ queryKey: ["semester"] });'));
  });
});

describe('DialogKonfirmasiTanpaOffering: spinner di tombol yang diklik (MEDIUM-3)', () => {
  const kode = baca('../DialogKonfirmasiTanpaOffering.jsx');
  it('memakai tombolDialogMemproses dan mencatat tombol yang diklik', () => {
    assert.ok(kode.includes('const diproses = tombolDialogMemproses({ memproses, aksiDiklik });'));
    assert.ok(kode.includes("setAksiDiklik('salin');"));
    assert.ok(kode.includes("setAksiDiklik('konfirmasi');"));
    assert.ok(kode.includes("{diproses === 'salin' ? 'Memproses...' : aksiSalin.label}"));
    assert.ok(kode.includes("{diproses === 'konfirmasi' ? 'Memproses...' : 'Tetap Aktifkan'}"));
    assert.ok(!kode.includes('{memproses ? \'Memproses...\''));
  });
});
