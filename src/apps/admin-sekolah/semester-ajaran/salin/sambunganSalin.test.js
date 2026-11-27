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
  it('pratinjau: kunci per sesi, status dari keputusan murni statusPratinjau', () => {
    assert.ok(kode.includes('...OPSI_KUERI_PRATINJAU,'));
    assert.ok(kode.includes('queryKey: kunciKueriPratinjau(target.id, state.sumberId, state.sesiPratinjau),'));
    assert.ok(kode.includes("enabled: state.langkah === 'pratinjau' && Boolean(state.sumberId),"));
    assert.ok(kode.includes(
      'data: kueri.data, status: kueri.status, fetchStatus: kueri.fetchStatus, error: kueri.error, sumberId: state.sumberId,',
    ));
    assert.ok(kode.includes('const { pratinjau } = sp;'));
    assert.ok(kode.includes('klasifikasiGalatSalin(err)'));
    // tidak ada jalur lain yang membaca data kueri atau menilai kesiapan sendiri
    assert.equal(kode.match(/kueri\.data/g).length, 1);
    assert.ok(!/kueri\.(isFetching|isError|dataUpdatedAt)/.test(kode));
  });
  it('tombol Salin dan badan POST dari satu keputusan siapkanKirimSalin (state utuh, kesiapan dari statusPratinjau)', () => {
    assert.ok(kode.includes('const kirim = siapkanKirimSalin({ state, pratinjau, siap: sp.siap, lintasTahun });'));
    assert.ok(kode.includes('const lintasTahun = perluKonfirmasiLintas(sumber, pratinjau);'));
    assert.ok(kode.includes('disabled={menyalin || kirim.masalah !== null}'));
    assert.ok(kode.includes('mutasi.mutate({ targetId: target.id, badan: kirim.badan });'));
    const iMasalah = kode.indexOf('if (kirim.masalah) {');
    const iKirim = kode.indexOf('mutasi.mutate({');
    assert.ok(iMasalah > 0 && iMasalah < iKirim);
    assert.ok(!kode.includes('bangunBadanSalin('), 'badan hanya dibangun di siapkanKirimSalin');
  });
  it('penyalinan berjalan terdeteksi saat dialog dibuka lagi', () => {
    assert.ok(kode.includes('mutationKey: kunciMutasi,'));
    assert.ok(kode.includes('useReducer(reducerSalin, queryClient.isMutating({ mutationKey: kunciMutasi }) > 0, keadaanAwalSalin)'));
    assert.ok(kode.includes('const jumlahSalinBerjalan = useIsMutating({ mutationKey: kunciMutasi });'));
    assert.ok(kode.includes('if (!berjalanLain || jumlahSalinBerjalan > 0) return;'));
    assert.ok(kode.includes('ringkasMutasiTerakhir(queryClient.getMutationCache().findAll({ mutationKey: kunciMutasiSalin(target.id) }))'));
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
  it('?salin= diputuskan keputusanUrlSalin di efek lalu dibuang dari riwayat dengan replace', () => {
    assert.ok(kode.includes('const urlSalin = keputusanUrlSalin({'));
    const iEfek = kode.indexOf('useEffect(() => {');
    const iBuang = kode.indexOf('berikut.delete(PARAM_SALIN);');
    assert.ok(iEfek > 0 && iBuang > iEfek);
    assert.ok(kode.includes('}, { replace: true });'));
    assert.ok(!kode.includes('urlSalinDitangani'), 'tanpa setState di badan render');
  });
});
