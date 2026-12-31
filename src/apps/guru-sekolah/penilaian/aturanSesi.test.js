import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  alasanBacaSaja, badanSesi, belumAdaNilai, bisaHapus, jenisDiminta, judulBawaan, muridSesi, muridTugas, periksaSesi,
  kunciBuat, periksaUbah, pesanLayar, tautanAman, ubahanSesi, waktuKumpul,
} from './aturanSesi.js';

const HARI_INI = '2026-12-24';
const isian = { jenis: 'PRAKTIK', offeringId: 'o1', judul: ' Praktik 1 ', kkm: '75', tanggal: '2026-12-20', deskripsi: ' Bab 1 ' };

describe('formulir sesi', () => {
  it('praktik membawa tanggal, KKM, catatan, dan kunci_buat', () => {
    assert.deepEqual(periksaSesi(isian, HARI_INI), {});
    assert.deepEqual(badanSesi(isian, 'kunci'), {
      offering_id: 'o1', jenis: 'PRAKTIK', judul: 'Praktik 1', kunci_buat: 'kunci', kkm: 75, tanggal: '2026-12-20', deskripsi: 'Bab 1',
    });
  });

  it('PTS tanpa tanggal dan catatan; KKM kosong tidak dikirim', () => {
    const pts = { ...isian, jenis: 'PTS', kkm: '', tanggal: '' };
    assert.deepEqual(periksaSesi(pts, HARI_INI), {});
    assert.deepEqual(badanSesi(pts, 'k'), { offering_id: 'o1', jenis: 'PTS', judul: 'Praktik 1', kunci_buat: 'k' });
  });

  it('menolak isian kosong, KKM di atas 100, dan tanggal sesudah hari ini', () => {
    const salah = periksaSesi({ ...isian, offeringId: '', judul: '  ', kkm: '101', tanggal: '2026-12-25' }, HARI_INI);
    assert.deepEqual(Object.keys(salah), ['offeringId', 'judul', 'kkm', 'tanggal']);
  });

  it('judul bawaan mengikuti ponsel', () => {
    const offering = { mapel: { nama_mapel: 'Matematika' }, kelas: { nama_kelas: 'VIII A' } };
    assert.equal(judulBawaan('PAS', offering), 'Ujian Semester - Matematika - VIII A');
    assert.equal(judulBawaan('TES_LISAN', offering), 'Tes Lisan - Matematika - VIII A');
    assert.equal(judulBawaan('PTS', undefined), '');
  });

  it('ubah hanya mengirim yang berubah', () => {
    const lama = { judul: 'A', tanggal: '2026-12-01' };
    assert.equal(ubahanSesi(lama, { judul: ' A ', tanggal: '2026-12-01' }), null);
    assert.deepEqual(ubahanSesi(lama, { judul: 'B', tanggal: '2026-12-01' }), { judul: 'B' });
    assert.deepEqual(ubahanSesi(lama, { judul: 'A', tanggal: '2026-12-02' }), { tanggal: '2026-12-02' });
  });

  it('jenis harian diminta sekaligus; PTS sendiri', () => {
    assert.equal(jenisDiminta('HARIAN'), 'PRAKTIK,TES_LISAN,TES_TERTULIS');
    assert.equal(jenisDiminta('PTS'), 'PTS');
  });
});

describe('daftar dan murid', () => {
  it('hapus hanya untuk sesi yang ada dan belum bernilai', () => {
    assert.equal(bisaHapus({ penilaian_id: 's', metrics: { sudah_dinilai: 0 } }), true);
    assert.equal(bisaHapus({ penilaian_id: 's', metrics: { sudah_dinilai: 1 } }), false);
    assert.equal(bisaHapus({ penilaian_id: null, metrics: { sudah_dinilai: 0 } }), false);
  });

  it('memetakan nama bidang tugas dan sesi; 0 tetap 0', () => {
    const [t] = muridTugas([{ siswa_id: 'a', nama: 'A', score: 0, feedback: 'x', lampiran: undefined }]);
    assert.equal(t.angka, 0);
    assert.equal(t.catatan, 'x');
    assert.deepEqual(t.lampiran, []);
    assert.deepEqual(muridSesi([{ siswa_id: 'a', nama: 'A', nilai: null, catatan: null }]), [{ id: 'a', nama: 'A', angka: null, catatan: null }]);
  });

  it('nilai pertama: komentar tanpa angka belum mengunci, angka 0 sudah', () => {
    assert.equal(belumAdaNilai([{ score: null, feedback: 'bagus' }]), true);
    assert.equal(belumAdaNilai([{ score: 0 }]), false);
  });

  it('mengumpulkan hanya bila submitted_at terisi', () => {
    assert.equal(waktuKumpul({ submitted_at: null }, 'Asia/Jakarta'), '');
    assert.equal(waktuKumpul({ submitted_at: '2026-12-15T18:00:00.000Z', is_late: true }, 'Asia/Jakarta'), '16 Desember, 01.00 (terlambat)');
    assert.equal(waktuKumpul({ submitted_at: '2026-12-15T18:00:00.000Z' }, 'Asia/Jayapura'), '16 Desember, 03.00');
  });

  it('tautan jawaban hanya http dan https', () => {
    assert.equal(tautanAman('https://contoh.id/a'), 'https://contoh.id/a');
    assert.equal(tautanAman('javascript:alert(1)'), null);
    assert.equal(tautanAman('drive.google.com/x'), null);
  });

  it('alasan hanya baca: kunci semester didahulukan', () => {
    assert.match(alasanBacaSaja({ terkunci: true, status: 'ARCHIVED' }), /dikunci/);
    assert.match(alasanBacaSaja({ status: 'ARCHIVED' }), /diarsipkan/);
    assert.equal(alasanBacaSaja({ status: 'PUBLISHED', bisaDiisi: true }), '');
  });

  it('galat akses memakai kalimat tanpa sapaan', () => {
    assert.doesNotMatch(pesanLayar({ jenis: 'akses', pesan: 'Anda tidak mengajar' }), /Anda/);
    assert.equal(pesanLayar({ jenis: 'ditolak', pesan: 'x' }), 'x');
  });
});

describe('dialog ubah dan kunci buat', () => {
  const sesi = { judul: 'A', tanggal: '2026-12-01' };

  it('menolak tanggal dikosongkan atau sesudah hari ini', () => {
    assert.match(periksaUbah(sesi, { judul: 'A', tanggal: null }, HARI_INI), /Isi tanggal/);
    assert.match(periksaUbah(sesi, { judul: 'A', tanggal: '2026-12-25' }, HARI_INI), /sesudah hari ini/);
    assert.match(periksaUbah(sesi, { judul: ' ', tanggal: '2026-12-01' }, HARI_INI), /judul/);
    assert.equal(periksaUbah(sesi, { judul: 'B', tanggal: '2026-12-02' }, HARI_INI), '');
    assert.equal(periksaUbah({ judul: 'PTS', tanggal: null }, { judul: 'PTS 2', tanggal: null }, HARI_INI), '');
  });

  it('tanpa randomUUID tetap menghasilkan UUID v4', () => {
    const tanpa = { getRandomValues: (a) => crypto.getRandomValues(a) };
    assert.match(kunciBuat(tanpa), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.notEqual(kunciBuat(tanpa), kunciBuat(tanpa));
  });
});
