// Pemindai cakupan: setiap <input type="file"> di src harus mengosongkan pilihan berkas yang ditolak validasi klien,
// lewat pembantu bersama `kosongkanBilaDitolak` (src/utils/pilihanBerkas.js) atau dengan selalu mengosongkan input
// setelah berkas dibaca. Input berkas baru tanpa keputusan eksplisit di tabel ini membuat uji gagal.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR_SRC = fileURLToPath(new URL('../', import.meta.url));
const norm = (p) => p.replaceAll('\\', '/');
const baca = (rel) => readFileSync(join(AKAR_SRC, rel), 'utf8');

const semuaJsx = (dir, hasil = []) => {
  for (const nama of readdirSync(dir)) {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) semuaJsx(p, hasil);
    else if (/\.jsx$/.test(nama)) hasil.push(norm(p).replace(norm(AKAR_SRC), ''));
  }
  return hasil;
};

const hitung = (teks, pola) => (teks.match(pola) ?? []).length;
const PANGGILAN = /kosongkanBilaDitolak\(/g;
const SELALU_KOSONG = /\.value = ''/g;

// Berkas dengan input berkas -> jumlah pemanggilan pembantu di berkas itu, atau 'selalu' (input dikosongkan tanpa syarat).
const CAKUPAN = {
  'apps/admin-kantin/menu/MenuFormDialog.jsx': 1,
  'apps/admin-sekolah/prestasi-siswa/Add/PrestasiSiswaForm.jsx': 2,
  'apps/admin-sekolah/prestasi-madrasah/Add/PrestasiMadrasahForm.jsx': 2,
  'apps/admin-sekolah/prestasi-siswa/Edit/PrestasiSiswaEditForm.jsx': 2,
  'apps/admin-sekolah/prestasi-madrasah/Edit/PrestasiMadrasahEditForm.jsx': 2,
  'apps/admin-sekolah/ekskul/Add/EkskulForm.jsx': 1,
  'apps/admin-sekolah/ekskul/Edit/EkskulEditForm.jsx': 'induk', // penangan onLogoChange ada di views/.../EkskulEdit.jsx
  'apps/admin-sekolah/alumni/Import/AlumniImportForm.jsx': 1,
  'apps/admin-sekolah/data-guru/Add/PegawaiGuruImportForm.jsx': 1,
  'apps/admin-sekolah/data-siswa/Add/SiswaImportForm.jsx': 1,
  'apps/admin-sekolah/data-staf/Add/PegawaiStafImportForm.jsx': 1,
  'apps/admin-sekolah/data-wali-siswa/Add/WaliSiswaImportForm.jsx': 1,
  'apps/admin-sekolah/identitas-sekolah/Edit/PanelLogoSekolah.jsx': 'selalu',
  'apps/guru-lad/impor/ImporBlankoDialog.jsx': 'selalu',
  'apps/guru-lad/rdm/PemilihBerkas.jsx': 'selalu',
  'components/perangkat-ajar/PilihBerkas.jsx': 'selalu',
  'apps/wali/izin/FormIzin.jsx': 'selalu',
  'views/apps/wali/ProfilWali.jsx': 'selalu',
  'apps/guru-sekolah/tugas/FormulirTugas.jsx': 'selalu',
};

describe('cakupan pengosongan pilihan berkas yang ditolak', () => {
  it('setiap berkas dengan type="file" tercatat di tabel cakupan, dan sebaliknya', () => {
    const adaInput = semuaJsx(AKAR_SRC).filter((rel) => /type=["']file["']/.test(baca(rel))).sort();
    assert.deepEqual(adaInput, Object.keys(CAKUPAN).sort());
  });

  for (const [rel, aturan] of Object.entries(CAKUPAN)) {
    it(`${rel}: ${aturan === 'selalu' ? 'selalu mengosongkan input' : aturan === 'induk' ? 'meneruskan ke penangan induk' : `memanggil pembantu ${aturan}x`}`, () => {
      const s = baca(rel);
      if (aturan === 'selalu') assert.ok(hitung(s, SELALU_KOSONG) >= 1, 'input tidak dikosongkan');
      else if (aturan === 'induk') assert.equal(hitung(s, PANGGILAN), 0);
      else assert.equal(hitung(s, PANGGILAN), aturan, 'jumlah pemanggilan kosongkanBilaDitolak');
    });
  }

  it('penangan induk: ekskul ubah mengosongkan input yang ditolak, form ubah prestasi mengembalikan hasil validasi', () => {
    assert.match(baca('views/apps/admin-sekolah/ekskul/EkskulEdit.jsx'), /kosongkanBilaDitolak\(e\.target, hasil\)/);
    for (const rel of ['views/apps/admin-sekolah/prestasi-siswa/PrestasiSiswaEdit.jsx', 'views/apps/admin-sekolah/prestasi-madrasah/PrestasiMadrasahEdit.jsx']) {
      assert.equal(hitung(baca(rel), /return hasil;/g), 2, rel);
    }
  });

  it('form impor: handleFileSelect mengembalikan hasil validasi ke penangan onChange', () => {
    for (const rel of Object.keys(CAKUPAN).filter((r) => /ImportForm\.jsx$/.test(r))) {
      assert.match(baca(rel), /return sah;/, rel);
    }
  });
});
