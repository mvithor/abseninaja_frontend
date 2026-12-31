// Alamat, parameter, bentuk jawaban, dan galat Beban Mengajar (kontrak spek BEBAN-MENGAJAR).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PERAN_BEBAN, ambilBeban, ambilSemesterBeban, klasifikasiGalatBeban, normalisasiBeban,
} from './apiBebanMengajar.js';

const jawaban = () => ({
  meta: { semester: { id: 's1', semester: 'ganjil', tahun_ajaran: '2026/2027', is_aktif: true } },
  ringkasan: { jumlah_guru: 2, total_jp: 4, guru_tanpa_jam: 1, tanpa_pengampu: 1, tanpa_jadwal: 1 },
  data: [
    {
      guru_id: 12, nama: 'Budi', jp_per_minggu: 4,
      rincian: [{ offering_id: 'o1', mapel: { id: 1, nama: 'Matematika' }, kelas: { id: 2, nama: 'VII A', tingkat_id: 7 }, jp: 4 }],
      tugas_tambahan: [{ jenis: 'wali_kelas', label: 'Wali kelas VII A' }, { jenis: 'waka_kurikulum' }],
    },
    { guru_id: 15, nama: 'Ani', jp_per_minggu: 0, rincian: [], tugas_tambahan: [] },
  ],
  belum_beres: {
    tanpa_pengampu: [{ offering_id: 'o2', mapel: { id: 3, nama: 'IPA' }, kelas: { id: 2, nama: 'VII A' } }],
    tanpa_jadwal: [{ mapel: { nama: 'IPS' }, kelas: { nama: 'VII B' }, guru: { guru_id: 12, nama: 'Budi' } }],
  },
});

const klien = (jawab) => {
  const panggilan = [];
  return {
    panggilan,
    get: async (jalur, o) => {
      panggilan.push({ jalur, params: o?.params });
      return { data: jawab };
    },
  };
};
const galat = (status, data) => ({ response: { status, data } });

describe('permintaan', () => {
  it('rute per peran; tanpa pilihan tidak mengirim parameter, pilihan dikirim sebagai semester_id', async () => {
    for (const peran of ['admin-sekolah', 'waka-kurikulum']) {
      const k = klien(jawaban());
      await ambilBeban(k, peran, null);
      await ambilBeban(k, peran, 's2');
      assert.deepEqual(k.panggilan, [
        { jalur: `/api/v1/${peran}/beban-mengajar`, params: {} },
        { jalur: `/api/v1/${peran}/beban-mengajar`, params: { semester_id: 's2' } },
      ]);
    }
  });

  it('daftar semester memakai rute yang sudah ada dan menerima bentuk referensi maupun admin', async () => {
    const k = klien({ data: [{ id: 's1', semester: 'genap', TahunAjaran: { tahun_ajaran: '2025/2026' }, is_aktif: false }] });
    assert.deepEqual(await ambilSemesterBeban(k, 'admin-sekolah'), [{ id: 's1', label: 'Genap 2025/2026', aktif: false }]);
    assert.equal(k.panggilan[0].jalur, PERAN_BEBAN['admin-sekolah'].semester);
  });
});

describe('normalisasi', () => {
  it('memuat angka server apa adanya, urutan guru dari server, dan nama dari objek bersarang', () => {
    const h = normalisasiBeban(jawaban());
    assert.deepEqual(h.semester, { id: 's1', label: 'Ganjil 2026/2027', tidakAktif: false });
    assert.deepEqual(h.ringkasan, { jumlahGuru: 2, totalJp: 4, guruTanpaJam: 1, tanpaPengampu: 1, tanpaJadwal: 1 });
    assert.deepEqual(h.guru.map((g) => [g.id, g.nama, g.jp]), [[12, 'Budi', 4], [15, 'Ani', 0]]);
    assert.deepEqual(h.guru[0].rincian.map((r) => [r.mapel, r.kelas, r.jp]), [['Matematika', 'VII A', 4]]);
    assert.deepEqual(h.guru[0].tugas.map((t) => t.label), ['Wali kelas VII A', 'Waka kurikulum']);
    assert.deepEqual(h.tanpaPengampu.map((b) => [b.mapel, b.kelas]), [['IPA', 'VII A']]);
    assert.deepEqual(h.tanpaJadwal.map((b) => [b.mapel, b.kelas, b.guru]), [['IPS', 'VII B', 'Budi']]);
  });

  it('id boleh tidak ada; meta.semester null = belum ada semester aktif', () => {
    const tanpa = jawaban();
    tanpa.meta.semester = null;
    tanpa.data.forEach((g) => delete g.guru_id);
    const h = normalisasiBeban(tanpa);
    assert.equal(h.semester, null);
    assert.equal(new Set(h.guru.map((g) => g.id)).size, 2);
  });

  it('bentuk lain ditolak, bukan ditampilkan sebagai angka kosong', async () => {
    for (const rusak of [null, '<html>', {}, { data: [] }, { ...jawaban(), meta: undefined }, { ...jawaban(), belum_beres: {} }, { ...jawaban(), data: {} }]) {
      assert.equal(normalisasiBeban(rusak), null, JSON.stringify(rusak));
    }
    await assert.rejects(ambilBeban(klien({ data: [] }), 'waka-kurikulum', null), (e) => e.info.jenis === 'bentuk_asing');
  });
});

describe('galat', () => {
  it('404 rute belum ada dibedakan dari semester yang tidak ditemukan', () => {
    assert.equal(klasifikasiGalatBeban(galat(404, { error: 'Endpoint not found' })).jenis, 'belum_tersedia');
    assert.equal(klasifikasiGalatBeban(galat(404, '<pre>Cannot GET</pre>')).jenis, 'belum_tersedia');
    assert.equal(klasifikasiGalatBeban(galat(404, { msg: 'Data tidak ditemukan', kode: 'TIDAK_DITEMUKAN' })).jenis, 'tidak_ditemukan');
  });

  it('403, 422, 503, jaringan, dan 500', () => {
    assert.equal(klasifikasiGalatBeban(galat(403, {})).tanpaAkses, true);
    assert.equal(klasifikasiGalatBeban(galat(422, { msg: 'semester_id harus UUID.', kode: 'ISIAN_TIDAK_SAH' })).pesan, 'semester_id harus UUID.');
    assert.equal(klasifikasiGalatBeban(galat(503, { kode: 'SEDANG_DIPROSES' })).jenis, 'sibuk');
    assert.equal(klasifikasiGalatBeban(new Error('putus')).jenis, 'jaringan');
    assert.equal(klasifikasiGalatBeban(galat(500, { msg: 'Internal Server Error' })).pesan, 'Beban mengajar sementara tidak tersedia. Coba lagi.');
  });
});
