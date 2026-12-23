import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Modul sumber mengimpor tanpa akhiran `.js` di sebagian rantainya.
registerHooks({
  resolve(spesifikasi, konteks, lanjut) {
    try {
      return lanjut(spesifikasi, konteks);
    } catch (err) {
      if (spesifikasi.startsWith('.')) return lanjut(`${spesifikasi}.js`, konteks);
      throw err;
    }
  },
});
const d = await import('./dataTugas.js');

const ZONA = 'Asia/Jakarta';
const SEKARANG = Date.parse('2026-12-20T03:00:00Z');
const tugas = (id, status, hari, lain = {}) => ({
  id, judul: `Tugas ${id}`, status_pengumpulan: status, due_at: new Date(SEKARANG + hari * 86_400_000).toISOString(), ...lain,
});

describe('tag dan urutan tugas', () => {
  it('belum dikumpulkan memakai hitung mundur, dinilai memakai KKTP', () => {
    assert.deepEqual(d.tagTugas(tugas('a', 'BELUM_KUMPUL', 1), SEKARANG, ZONA).map((t) => t.teks), ['Belum dikumpulkan', 'Besok']);
    assert.deepEqual(d.tagTugas(tugas('a', 'BELUM_KUMPUL', 5), SEKARANG, ZONA).map((t) => [t.teks, t.kelas])[1], ['5 hari lagi', 'next']);
    assert.equal(d.tagTugas(tugas('a', 'BELUM_KUMPUL', -1), SEKARANG, ZONA)[1].teks, 'Lewat tenggat');
    const nilai = d.tagTugas(tugas('b', 'DINILAI', -2, { kkm: 75, pengumpulan: { score: 72 } }), SEKARANG, ZONA);
    assert.deepEqual(nilai.map((t) => t.teks), ['Dinilai', 'Nilai 72, di bawah KKTP']);
    assert.equal(d.tagTugas(tugas('c', 'MELEWATI_DEADLINE', -3), SEKARANG, ZONA)[0].teks, 'Melewati batas pengumpulan');
  });

  it('yang terlewat dan belum dikumpulkan di atas (tenggat terdekat dulu), sisanya terbaru dulu', () => {
    const daftar = [
      tugas('n1', 'DINILAI', -9), tugas('b2', 'BELUM_KUMPUL', 4), tugas('s1', 'SUDAH_KUMPUL', 1), tugas('l', 'MELEWATI_DEADLINE', -2),
      tugas('b1', 'BELUM_KUMPUL', 2), tugas('n2', 'DINILAI', -1), tugas('t', 'TERLAMBAT', 3),
    ];
    assert.deepEqual(d.urutTugas(daftar).map((t) => t.id), ['l', 'b1', 'b2', 't', 's1', 'n2', 'n1']);
    assert.equal(d.perluDikumpulkan(daftar), 3);
    assert.deepEqual(d.jumlahPerTab(daftar), { '': 7, DINILAI: 2, BELUM_KUMPUL: 2, SUDAH_KUMPUL: 1, MELEWATI_DEADLINE: 1, TERLAMBAT: 1 });
  });

  it('pencarian mencakup judul dan mata pelajaran', () => {
    const daftar = [tugas('a', 'DINILAI', 0, { offering: { mata_pelajaran: 'Matematika' } }), tugas('b', 'DINILAI', 0)];
    assert.deepEqual(d.cariTugas(daftar, ' matem ').map((t) => t.id), ['a']);
    assert.deepEqual(d.cariTugas(daftar, 'tugas b').map((t) => t.id), ['b']);
  });
});

describe('lampiran', () => {
  it('berkas terkontrol tanpa file_url tetap bisa dibuka lewat jalur unduh', () => {
    const b = d.berkasTugas({ id: 1, type: 'FILE', file_url: null, file_name: 'lembar.pdf', file_size: '120344', berkas: { tipe: 'application/pdf', ukuran: 120344, nama: 'lembar.pdf', unduh: '/api/v1/mobile/berkas/tugas-lampiran/1' } });
    assert.equal(b.jenis, 'pdf');
    assert.equal(b.url, null);
    assert.equal(b.privat.unduh, '/api/v1/mobile/berkas/tugas-lampiran/1');
    assert.equal(b.ket, 'PDF · 118 KB');
  });

  it('jalur unduh ke luar API tidak dipakai, berkas lama memakai file_url', () => {
    const b = d.berkasTugas({ id: 2, file_url: 'https://contoh.invalid/foto.JPG', file_name: 'foto.JPG', berkas: { unduh: 'https://lain.invalid/x' } });
    assert.equal(b.privat, null);
    assert.equal(b.url, 'https://contoh.invalid/foto.JPG');
    assert.equal(b.jenis, 'gambar');
    assert.equal(d.berkasTugas({ id: 3, file_url: 'https://contoh.invalid/a.docx', file_name: 'a.docx' }).jenis, 'lain');
  });

  it('tautan selain http/https tidak pernah menjadi alamat', () => {
    assert.equal(d.berkasTugas({ id: 1, type: 'LINK', link_url: 'javascript:alert(1)' }).url, null);
    const t = d.berkasTugas({ id: 2, type: 'LINK', link_url: 'https://contoh.invalid/materi' });
    assert.equal(t.url, 'https://contoh.invalid/materi');
    assert.equal(t.nama, 'contoh.invalid/materi');
  });
});

describe('rincian', () => {
  const dasar = { submission_mode: 'FILE', publish_at: '2026-12-13T01:00:00Z' };

  it('peringatan mengikuti status server dan batas terlambat', () => {
    assert.equal(d.peringatanTugas(tugas('a', 'MELEWATI_DEADLINE', -2, dasar), SEKARANG, ZONA).judul, 'Melewati batas pengumpulan');
    const susulan = tugas('a', 'BELUM_KUMPUL', -1, { ...dasar, allow_late: true, late_until: new Date(SEKARANG + 86_400_000).toISOString() });
    assert.match(d.peringatanTugas(susulan, SEKARANG, ZONA).teks, /Masih bisa dikumpulkan terlambat sampai/);
    assert.match(d.teksBelumKumpul(susulan, SEKARANG, ZONA), /terlambat sampai/);
    // Sebelum tenggat, batas terlambat belum relevan.
    assert.doesNotMatch(d.teksBelumKumpul({ ...susulan, due_at: new Date(SEKARANG + 3600_000).toISOString() }, SEKARANG, ZONA), /terlambat/);
    assert.match(d.peringatanTugas(tugas('a', 'BELUM_KUMPUL', 1, dasar), SEKARANG, ZONA).judul, /Tenggat besok pukul/);
    assert.equal(d.peringatanTugas(tugas('a', 'BELUM_KUMPUL', 4, dasar), SEKARANG, ZONA), null);
  });

  it('langkah perkembangan untuk dinilai, menunggu nilai, dan terlewat', () => {
    const dinilai = tugas('a', 'DINILAI', -2, { ...dasar, pengumpulan: { score: 88, submitted_at: '2026-12-17T01:00:00Z', graded_at: '2026-12-19T01:00:00Z' } });
    assert.deepEqual(d.langkahTugas(dinilai, ZONA).map((l) => l.keadaan), ['done', 'done', 'done']);
    assert.match(d.langkahTugas(dinilai, ZONA)[2].ket, /nilai 88$/);
    assert.deepEqual(d.langkahTugas(tugas('a', 'SUDAH_KUMPUL', 2, dasar), ZONA).map((l) => l.keadaan), ['done', 'done', 'cur']);
    assert.deepEqual(d.langkahTugas(tugas('a', 'MELEWATI_DEADLINE', -2, dasar), ZONA).map((l) => l.keadaan), ['done', 'warn', 'todo']);
  });

  it('galat rincian: 404 dan sesi semester tidak menawarkan coba lagi', () => {
    assert.equal(d.galatRincian({ response: { status: 404 } }).ulang, false);
    assert.equal(d.galatRincian({ response: { status: 400, data: { msg: 'Semester aktif belum ada' } } }).ulang, false);
    assert.equal(d.galatRincian({ response: { status: 500, data: {} } }).ulang, true);
    assert.equal(d.galatRincian(new Error('Data tugas bukan milik anak yang dipilih.')).pesan, 'Data tugas bukan milik anak yang dipilih.');
  });

  it('berkas kalender memuat tenggat UTC dan judul yang diamankan', () => {
    const ics = d.icsTenggat({ id: 'x', judul: 'Bab 1, latihan; A', due_at: '2026-12-22T16:59:00.000Z' }, SEKARANG);
    assert.match(ics, /DTSTART:20261222T165900Z\r\n/);
    assert.ok(ics.includes('SUMMARY:Tenggat tugas: Bab 1\\, latihan\\; A\r\n'));
  });
});

describe('keterangan pemilih anak', () => {
  const isi = (...status) => status.map((s, i) => tugas(String(i), s, 1));

  it('perlu dikumpulkan hanya BELUM_KUMPUL; yang sudah ditutup disebut tersendiri', () => {
    assert.equal(d.ketDaftarTugas(isi('BELUM_KUMPUL', 'MELEWATI_DEADLINE', 'DINILAI')), '1 perlu dikumpulkan');
    assert.equal(d.ketDaftarTugas(isi('MELEWATI_DEADLINE', 'MELEWATI_DEADLINE', 'DINILAI')), '2 melewati batas');
    assert.equal(d.ketDaftarTugas(isi('SUDAH_KUMPUL', 'TERLAMBAT', 'DINILAI')), 'Semua terkumpul');
    assert.equal(d.ketDaftarTugas([]), 'Semua terkumpul');
  });

  it('daftar terpotong diberi "+"', () => {
    assert.equal(d.ketDaftarTugas(isi('BELUM_KUMPUL'), true), '1+ perlu dikumpulkan');
    assert.equal(d.ketDaftarTugas(isi('MELEWATI_DEADLINE'), true), '1+ melewati batas');
    assert.equal(d.ketDaftarTugas(isi('DINILAI'), true), '0+ perlu dikumpulkan');
  });

  it('ringkasan server tidak menyatakan semua terkumpul', () => {
    assert.equal(d.ketRingkasTugas(3), '3 perlu dikumpulkan');
    assert.equal(d.ketRingkasTugas(0), 'Tidak ada yang tertunda');
  });
});
