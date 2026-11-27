// Uji sambungan: komponen .jsx tidak dapat dirender di `node --test` tanpa dependensi baru, jadi uji ini hanya memastikan
// layar benar-benar memakai keputusan murni yang sudah diuji di salinSemester.test.js. Perilaku diuji di sana.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const baca = (rel) => readFileSync(path.resolve(DIR, rel), 'utf8');

describe('DialogSalinSemester memakai keputusan murni', () => {
  const kode = baca('DialogSalinSemester.jsx');
  it('mutasi: tanpa retry, tidak dijeda luring, batas waktu sendiri, kunci klik ganda', () => {
    assert.ok(kode.includes('...OPSI_MUTASI_SALIN,'));
    assert.ok(kode.includes('{ timeout: BATAS_WAKTU_SALIN_MS }'));
    assert.ok(kode.includes('if (kirimRef.current || mutasi.isPending || state.langkah !== \'pratinjau\') return;'));
    assert.ok(kode.includes('kirimRef.current = true;'));
  });
  it('dialog tidak dapat ditutup selama menyalin', () => {
    assert.ok(kode.includes('if (!bolehTutupDialog(state) || mutasi.isPending || kirimRef.current) return;'));
    assert.ok(kode.includes('disableEscapeKeyDown={menyalin}'));
    assert.ok(kode.includes('onClose={tutup}'));
  });
  it('pratinjau: hanya jawaban sumber terkini, tanpa muat ulang saat fokus, wajib pratinjau baru sesudah ditolak', () => {
    assert.ok(kode.includes('pratinjauSesuai(kueri.data, state.sumberId) ? kueri.data : null'));
    assert.ok(kode.includes('...OPSI_KUERI_PRATINJAU,'));
    assert.ok(kode.includes("enabled: state.langkah === 'pratinjau' && Boolean(state.sumberId),"));
    assert.ok(kode.includes('perluPratinjauUlang(state, versiPratinjau)'));
    assert.ok(kode.includes('klasifikasiGalatSalin(err)'));
    assert.ok(kode.includes('klasifikasiGalatPratinjau(kueri.error)'));
  });
  it('badan dibangun oleh bangunBadanSalin sesudah periksaSebelumSalin', () => {
    const iPeriksa = kode.indexOf('periksaSebelumSalin({');
    const iBadan = kode.indexOf('bangunBadanSalin({');
    const iKirim = kode.indexOf('mutasi.mutate({ targetId: target.id, badan });');
    assert.ok(iPeriksa > 0 && iPeriksa < iBadan && iBadan < iKirim);
  });
});

describe('daftar semester membuka dialog dari potret target', () => {
  const kode = baca('../../../../views/apps/admin-sekolah/semester-ajaran/SemesterAjaranList.jsx');
  it('dialog diberi key target dan target dari targetDialogSalin', () => {
    assert.ok(kode.includes('key={targetSalin.id}'));
    assert.ok(kode.includes('targetDialogSalin({'));
    assert.ok(kode.includes('handleSalin={bukaSalin}'));
    assert.ok(!/data: semester = \[\]/.test(kode));
  });
});
