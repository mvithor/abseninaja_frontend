import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JALUR_LAPORAN, PESAN_BUKTI_GAGAL, PESAN_JARINGAN, PESAN_PILIHAN_DITOLAK, PESAN_SEDANG_DIBUAT, PESAN_SEMESTER, PESAN_WAKTU_HABIS,
  ambilDaftarBulan, ambilLaporanBulanan, ambilRingkasanTahun, jalurPdfLaporan, kunciDaftarBulan, kunciLaporanBulanan,
  kunciRingkasanTahun, unduhLaporanBulanan,
} from './apiLaporanBulanan.js';
import { penyimpanKunciHasilTidakPasti, PESAN_LAYANAN_BELUM_TERSEDIA } from '../../utils/hasilTidakPasti.js';
import { CAKUPAN, penyimpanTenggat } from './tenggat.js';
import { adalahJalurUnduhAman } from '../../utils/berkas.js';

beforeEach(() => { penyimpanKunciHasilTidakPasti.bersihkan(); penyimpanTenggat.bersihkan(); });

const BADAN = {
  meta: { semester: { id: 's' }, peringatan: [] },
  hari: { hariWajib: 1, hariSekolahKalender: 1 },
  gerbang: { populasi: 1, kesempatan: 1, hadir: 1, persen: 100 },
  mapel: { guruTerjadwal: 0, guruTerjadwalMengisi: 0, slotTerjadwal: 0, slotTerisi: 0, persen: null },
  temuan: [],
  pertanyaan: [],
};

const galat = (status, data, headers, code) => Object.assign(new Error(`HTTP ${status}`), {
  code, ...(status ? { response: { status, data, headers } } : {}),
});
const blob = (objek) => new Blob([JSON.stringify(objek)], { type: 'application/json' });

function klien(jawab) {
  const panggilan = [];
  return {
    panggilan,
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, opsi });
      const isi = typeof jawab === 'function' ? await jawab(panggilan.length) : jawab;
      if (isi instanceof Error) throw isi;
      return isi;
    },
  };
}

/** Dokumen dan URL tiruan untuk picuUnduhBlob: mencatat apa yang diunduh. */
function peramban() {
  const unduhan = [];
  const dicabut = [];
  const doc = {
    body: { appendChild: () => {} },
    createElement: () => {
      const tautan = { style: {}, remove: () => {}, click: () => unduhan.push({ nama: tautan.download, href: tautan.href }) };
      return tautan;
    },
  };
  const urlApi = { createObjectURL: (b) => `blob:uji/${b.type}`, revokeObjectURL: (u) => dicabut.push(u) };
  return {
    unduhan, dicabut, opsiSimpan: { doc, urlApi, jadwalkan: (fn) => fn() },
  };
}

const info = async (janji) => {
  try { await janji; } catch (err) { return err.info; }
  return assert.fail('seharusnya gagal');
};

describe('jalur', () => {
  it('PDF: jalur aman untuk utilitas unduh, lampiran kosong dikirim eksplisit, tanpa sekolah_id', () => {
    assert.equal(jalurPdfLaporan('2026-11', [1, 2, 3]), '/api/v1/kepala-sekolah/laporan-bulanan/pdf?bulan=2026-11&lampiran=1,2,3');
    assert.equal(jalurPdfLaporan('2026-11', []), '/api/v1/kepala-sekolah/laporan-bulanan/pdf?bulan=2026-11&lampiran=');
    assert.equal(adalahJalurUnduhAman(jalurPdfLaporan('2026-11', [])), true);
    assert.equal(adalahJalurUnduhAman(jalurPdfLaporan('2026-11', [2])), true);
    assert.deepEqual(kunciLaporanBulanan(7, '2026-11'), ['kepala-sekolah', 7, 'laporan-bulanan', '2026-11']);
  });
});

describe('ringkasan', () => {
  it('satu GET dengan bulan saja, mengembalikan ringkasan tanpa bungkus data', async () => {
    const k = klien({ data: BADAN });
    const hasil = await ambilLaporanBulanan(k, '2026-11');
    assert.equal(k.panggilan.length, 1);
    assert.equal(k.panggilan[0].jalur, JALUR_LAPORAN.lihat);
    assert.deepEqual(k.panggilan[0].opsi.params, { bulan: '2026-11' });
    assert.equal(hasil.gerbang.persen, 100);
  });

  it('keadaan galat: jaringan, waktu habis, 403, 409, 503, belum terpasang, dan bentuk asing', async () => {
    const baca = (g) => info(ambilLaporanBulanan(klien(g), '2026-11'));
    assert.equal((await baca(galat(null))).pesan, PESAN_JARINGAN);
    assert.equal((await baca(galat(null, undefined, undefined, 'ECONNABORTED'))).pesan, PESAN_WAKTU_HABIS);
    const tolak = await baca(galat(403, { msg: 'Akses ditolak.', kode: 'AKSES_DITOLAK' }));
    assert.equal(tolak.tanpaAkses, true);
    assert.equal(tolak.bisaCobaLagi, false);
    const semester = await baca(galat(409, { msg: 'x', kode: 'SEMESTER_BELUM_DIATUR' }));
    assert.deepEqual([semester.jenis, semester.pesan, semester.bisaCobaLagi], ['tanpa_semester', PESAN_SEMESTER, false]);
    assert.equal((await baca(galat(503, { msg: 'Layanan sedang sibuk. Silakan coba kembali.', kode: 'SEDANG_DIPROSES' }))).pesan, 'Layanan sedang sibuk. Silakan coba kembali.');
    assert.equal((await baca(galat(404, { error: 'Endpoint not found' }))).pesan, PESAN_LAYANAN_BELUM_TERSEDIA);
    assert.equal((await info(ambilLaporanBulanan(klien({ data: '<!doctype html>' }), '2026-11'))).jenis, 'bentuk_asing');
  });

  it('429 menahan ringkasan DAN PDF selama Retry-After tanpa menyentuh server', async () => {
    const k = klien(galat(429, { msg: 'x', kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '40' }));
    const pertama = await info(ambilLaporanBulanan(k, '2026-11'));
    assert.equal(pertama.jenis, 'batas_laju');
    assert.equal(pertama.pesan, 'Terlalu banyak permintaan. Coba lagi dalam 40 detik.');
    assert.equal((await info(ambilLaporanBulanan(k, '2026-10'))).jenis, 'batas_laju');
    assert.equal((await info(unduhLaporanBulanan(k, { bulan: '2026-11', lampiran: [1] }))).jenis, 'batas_laju');
    assert.equal(k.panggilan.length, 1);
  });

  it('429 "sedang dibuat" tidak menahan permintaan berikutnya', async () => {
    const k = klien((n) => (n === 1 ? galat(429, blob({ kode: 'LAPORAN_SEDANG_DIBUAT', msg: 'x' })) : { data: BADAN }));
    assert.equal((await info(unduhLaporanBulanan(k, { bulan: '2026-11', lampiran: [1] }))).pesan, PESAN_SEDANG_DIBUAT);
    await ambilLaporanBulanan(k, '2026-11');
    assert.equal(k.panggilan.length, 2);
  });
});

describe('unduhan PDF', () => {
  it('menyimpan satu berkas bernama bulan, bertipe PDF, dan mencabut Object URL', async () => {
    const k = klien({ data: new Blob(['%PDF-1.7']), headers: { 'content-disposition': 'attachment; filename="Laporan_November_2026_Sekolah.pdf"' } });
    const p = peramban();
    const hasil = await unduhLaporanBulanan(k, { bulan: '2026-11', lampiran: [2, 1] }, { opsiSimpan: p.opsiSimpan });
    assert.deepEqual(hasil, { dibatalkan: false, nama: 'Laporan-Bulanan-2026-11.pdf' });
    assert.deepEqual(p.unduhan, [{ nama: 'Laporan-Bulanan-2026-11.pdf', href: 'blob:uji/application/pdf' }]);
    assert.deepEqual(p.dicabut, ['blob:uji/application/pdf']);
    assert.equal(k.panggilan[0].jalur, jalurPdfLaporan('2026-11', [1, 2]));
    assert.equal(k.panggilan[0].opsi.responseType, 'blob');
  });

  it('503 BUKTI_GAGAL dari badan Blob: pesan coba lagi, tidak ada berkas', async () => {
    const p = peramban();
    const k = klien(galat(503, blob({ msg: 'Dokumen belum dapat diterbitkan.', kode: 'BUKTI_GAGAL' })));
    const hasil = await info(unduhLaporanBulanan(k, { bulan: '2026-11', lampiran: [] }, { opsiSimpan: p.opsiSimpan }));
    assert.deepEqual([hasil.jenis, hasil.pesan, hasil.bisaCobaLagi], ['bukti_gagal', PESAN_BUKTI_GAGAL, true]);
    assert.equal(p.unduhan.length, 0);
  });

  it('404 pada PDF dibaca dari badan Blob: hanya "Endpoint not found" polos yang berarti belum tersedia', async () => {
    const baca = (badan) => info(unduhLaporanBulanan(klien(galat(404, badan)), { bulan: '2026-11', lampiran: [] }));
    const berkode = await baca(blob({ msg: 'Data tidak ditemukan.', kode: 'DATA_TIDAK_DITEMUKAN' }));
    assert.deepEqual([berkode.jenis, berkode.pesan], ['ditolak', 'Data tidak ditemukan.']);
    const polos = await baca(blob({ error: 'Endpoint not found' }));
    assert.deepEqual([polos.jenis, polos.pesan, polos.bisaCobaLagi], ['belum_tersedia', PESAN_LAYANAN_BELUM_TERSEDIA, false]);
    for (const lain of [new Blob(['<html>Cannot GET</html>']), new Blob([]), blob({ error: 'Endpoint not found', kode: 'LAIN' })]) {
      const hasil = await baca(lain);
      assert.deepEqual([hasil.jenis, hasil.pesan], ['ditolak', PESAN_PILIHAN_DITOLAK]);
    }
  });

  it('404 berkode pada ringkasan adalah galat biasa', async () => {
    const hasil = await info(ambilLaporanBulanan(klien(galat(404, { msg: 'Data tidak ditemukan.', kode: 'DATA_TIDAK_DITEMUKAN' })), '2026-11'));
    assert.deepEqual([hasil.jenis, hasil.pesan], ['ditolak', 'Data tidak ditemukan.']);
  });

  it('403 pada PDF menandai tanpa akses', async () => {
    const k = klien(galat(403, blob({ msg: 'Akses ditolak.', kode: 'AKSES_DITOLAK' })));
    assert.equal((await info(unduhLaporanBulanan(k, { bulan: '2026-11', lampiran: [] }))).tanpaAkses, true);
  });

  it('dibatalkan atau sesi berganti selagi menunggu: berkas tidak disimpan', async () => {
    const p = peramban();
    const pengontrol = new AbortController();
    const batal = klien(() => { pengontrol.abort(); return { data: new Blob(['x']) }; });
    assert.deepEqual(
      await unduhLaporanBulanan(batal, { bulan: '2026-11', lampiran: [] }, { signal: pengontrol.signal, opsiSimpan: p.opsiSimpan }),
      { dibatalkan: true },
    );
    const gantiSesi = klien(() => { penyimpanKunciHasilTidakPasti.bersihkan(); return { data: new Blob(['x']) }; });
    assert.deepEqual(
      await unduhLaporanBulanan(gantiSesi, { bulan: '2026-11', lampiran: [] }, { opsiSimpan: p.opsiSimpan }),
      { dibatalkan: true },
    );
    assert.equal(p.unduhan.length, 0);
  });
});

describe('daftar bulan dan ringkasan tahun (K5)', () => {
  const DAFTAR = {
    bulan_terawal: '2025-10', bulan_terbaru: '2026-12', tahun: [{ tahun: 2026, jumlah_bulan: 1 }],
    bulan: [{ bulan: '2026-12', label: 'Desember 2026', sementara: true }],
  };

  it('kunci kueri memisahkan akun, daftar, dan tahun', () => {
    assert.deepEqual(kunciDaftarBulan(7), ['kepala-sekolah', 7, 'laporan-bulanan', 'daftar-bulan']);
    assert.deepEqual(kunciRingkasanTahun(7, 2026), ['kepala-sekolah', 7, 'laporan-bulanan', 'ringkasan-tahun', 2026]);
  });

  it('daftar bulan: satu GET tanpa parameter ke /laporan-bulanan/bulan', async () => {
    const k = klien({ data: DAFTAR });
    const hasil = await ambilDaftarBulan(k);
    assert.equal(k.panggilan.length, 1);
    assert.equal(k.panggilan[0].jalur, JALUR_LAPORAN.daftarBulan);
    assert.equal(JALUR_LAPORAN.daftarBulan, '/api/v1/kepala-sekolah/laporan-bulanan/bulan');
    assert.equal(k.panggilan[0].opsi.params, undefined);
    assert.equal(hasil.terbaru, '2026-12');
    assert.equal(hasil.bulan[0].sementara, true);
  });

  it('daftar kosong adalah hasil sah; bentuk asing galat', async () => {
    const kosong = await ambilDaftarBulan(klien({ data: { bulan_terawal: null, bulan_terbaru: null, tahun: [], bulan: [] } }));
    assert.deepEqual(kosong.bulan, []);
    assert.equal((await info(ambilDaftarBulan(klien({ data: '<html>' })))).jenis, 'bentuk_asing');
  });

  it('ringkasan tahun: satu GET dengan tahun saja, hasil disusun', async () => {
    const k = klien({ data: { tahun: 2026, bulan: [{ bulan: '2026-12', label: 'Desember 2026', status: 'SEMENTARA', gerbang_persen: 90, mapel_persen: null }] } });
    const hasil = await ambilRingkasanTahun(k, 2026);
    assert.equal(k.panggilan.length, 1);
    assert.equal(k.panggilan[0].jalur, JALUR_LAPORAN.ringkasanTahun);
    assert.deepEqual(k.panggilan[0].opsi.params, { tahun: 2026 });
    assert.equal(hasil.bulan[0].gerbangPersen, 90);
    assert.equal(hasil.bulan[0].mapelPersen, null);
  });

  it('galat daftar dan tahun dijelaskan; 429 daftar tidak mengunci jatah laporan dan PDF (pagar laju sendiri)', async () => {
    const k = klien(galat(429, { msg: 'x', kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '20' }));
    const a = await info(ambilDaftarBulan(k));
    assert.equal(a.jenis, 'batas_laju');
    assert.equal(a.pesan, 'Terlalu banyak permintaan. Coba lagi dalam 20 detik.');
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.laporanBulanan), 0);
    assert.equal((await info(ambilRingkasanTahun(klien(galat(400, { msg: 'Tahun tidak ada.', kode: 'VALIDASI_GAGAL' })), 1999))).jenis, 'ditolak');
    assert.equal((await info(ambilRingkasanTahun(klien(galat(403, { msg: 'x' })), 2026))).tanpaAkses, true);
    assert.equal((await info(ambilDaftarBulan(klien(galat(null))))).pesan, PESAN_JARINGAN);
  });
});

describe('nama berkas unduhan dari server (K5)', () => {
  it('memakai meta.namaBerkas bila ada; cadangan nama lama bila tidak', async () => {
    const p = peramban();
    const k = klien({ data: new Blob(['%PDF-1.7']) });
    const hasil = await unduhLaporanBulanan(
      k, { bulan: '2026-12', lampiran: [1], namaBerkas: 'Laporan_Desember_2026_SMK-Contoh.pdf' }, { opsiSimpan: p.opsiSimpan },
    );
    assert.equal(hasil.nama, 'Laporan_Desember_2026_SMK-Contoh.pdf');
    assert.equal(p.unduhan[0].nama, 'Laporan_Desember_2026_SMK-Contoh.pdf');
    const lama = await unduhLaporanBulanan(klien({ data: new Blob(['x']) }), { bulan: '2026-12', lampiran: [] }, { opsiSimpan: peramban().opsiSimpan });
    assert.equal(lama.nama, 'Laporan-Bulanan-2026-12.pdf');
  });
});
