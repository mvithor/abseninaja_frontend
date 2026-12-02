// Aturan "Gunakan perangkat ajar" (operasional.MD 28.4) tanpa React: memakai contoh JSON kontrak kata per kata.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adaPenghalang, labelValidasi, perluRevisi, daftarPeringatan, tampilanPratinjau, tafsirGalatBaca,
  barisSasaran, daftarGanti, halanganTerapkan, sasaranTerpilih, susunBadan, ubahPilihan,
} from './perangkat.js';
import { CONTOH_BADAN, CONTOH_KEADAAN, CONTOH_SIAP } from './contohKontrak.js';

const galat = (status, kode, headers = {}, lain = {}) => Object.assign(new Error('x'), {
  response: { status, headers, data: { msg: 'pesan server', ...(kode ? { kode } : {}), ...lain } },
});
const PUTUS = Object.assign(new Error('Network Error'), { isAxiosError: true });

describe('Butir 2: setiap `keadaan` pada tabel kontrak', () => {
  const t = (k) => tampilanPratinjau(CONTOH_KEADAAN[k]);

  it('tidak_berlaku dan kelas_lepas: keterangan saja, tanpa terapkan, tanpa tautan', () => {
    for (const k of ['tidak_berlaku', 'kelas_lepas']) {
      assert.equal(t(k).terapkan, false, k);
      assert.equal(t(k).tautanPerangkat, false, k);
    }
    assert.match(t('kelas_lepas').teks, /tidak lagi tersambung ke Abseninaja/);
    assert.equal(t('tidak_berlaku').sembunyikanTombol, true);
    assert.equal(t('kelas_lepas').sembunyikanTombol, false);
  });

  it('belum_ada_kktp: tautan ke Perangkat Ajar Saya dan jalan isi manual', () => {
    assert.equal(t('belum_ada_kktp').tautanPerangkat, true);
    assert.equal(t('belum_ada_kktp').manual, true);
    assert.equal(t('belum_ada_kktp').terapkan, false);
  });

  it('perlu_memilih: diminta memilih, tanpa terapkan', () => {
    assert.match(t('perlu_memilih').teks, /Pilih berkas/);
    assert.equal(t('perlu_memilih').terapkan, false);
  });

  it('manual: hanya PDF, lampirkan Word atau isi manual; penerapan lama tetap disebut', () => {
    assert.match(t('manual').teks, /hanya berupa PDF/);
    assert.equal(t('manual').tautanPerangkat, true);
    assert.equal(t('manual').manual, true);
    const pernah = tampilanPratinjau({ ...CONTOH_KEADAAN.manual, diterapkan: { versi_id: 'x', versi: null, pada: '2026-12-22T10:00:00+07:00', diubah_manual: true } });
    assert.match(pernah.catatan.join(' '), /pernah diterapkan.*22 Desember 2026/);
    assert.match(pernah.catatan.join(' '), /disunting/);
  });

  it('sudah_diterapkan: "Struktur sudah dari versi ini", tanpa terapkan', () => {
    assert.match(t('sudah_diterapkan').teks, /^Struktur sudah dari versi ini/);
    assert.equal(t('sudah_diterapkan').terapkan, false);
    assert.equal(t('sudah_diterapkan').severity, 'success');
  });

  it('sudah_diterapkan dengan kelas paralel yang belum: disebut namanya dan diarahkan membuka kelas itu', () => {
    const data = { ...CONTOH_KEADAAN.sudah_diterapkan, sasaran: [...CONTOH_KEADAAN.sudah_diterapkan.sasaran,
      { kelas_mapel_id: 32, nama_kelas: 'VII B', penanda_struktur: 's1:1', sudah_sama: false, perlu_ganti: false, boleh: true }] };
    assert.match(tampilanPratinjau(data).catatan.join(' '), /Belum memakai versi ini: VII B\. Buka kelas itu/);
  });

  it('usang: spanduk "Ada KKTP versi baru", boleh diterapkan lagi, suntingan manual diingatkan', () => {
    assert.equal(t('usang').spanduk, 'Ada KKTP versi baru');
    assert.equal(t('usang').terapkan, true);
    assert.match(t('usang').catatan.join(' '), /disunting/);
    const draf = { ...CONTOH_KEADAAN.usang, validasi: { status: 'belum_dikirim', catatan: null } };
    assert.equal(tampilanPratinjau(draf).spanduk, 'Ada KKTP versi baru (belum dikirim)');
  });

  it('siap: pratinjau dan terapkan', () => {
    assert.equal(tampilanPratinjau(CONTOH_SIAP).terapkan, true);
    assert.equal(tampilanPratinjau(CONTOH_SIAP).spanduk, null);
  });

  it('keadaan, alasan, status, dan kode peringatan yang belum dikenal memakai tampilan umum, tidak melempar', () => {
    const u = tampilanPratinjau({ keadaan: 'nilai_baru' });
    assert.equal(u.terapkan, false);
    assert.equal(u.manual, true);
    assert.match(u.teks, /belum dikenal/);
    assert.match(tampilanPratinjau({ ...CONTOH_KEADAAN.manual, alasan: 'ALASAN_BARU' }).teks, /belum dapat dibaca otomatis/);
    assert.equal(labelValidasi('status_baru', undefined), 'Status validasi lain');
    const p = daftarPeringatan([{ kode: 'KODE_BARU', tingkat: 'tingkat_baru' }]);
    assert.deepEqual(p.map((x) => [x.severity, x.teks]), [['info', 'Ada peringatan dari server pada dokumen ini.']]);
    assert.doesNotThrow(() => tampilanPratinjau({}));
    assert.deepEqual(daftarPeringatan(undefined), []);
  });
});

describe('Butir 2: GET pratinjau yang gagal', () => {
  it('429 dan 503 PENGURAIAN_SIBUK: menunggu Retry-After; tanpa header 5 lalu 15 detik; dikirim ulang hanya oleh guru', () => {
    assert.equal(tafsirGalatBaca(galat(429, 'TERLALU_BANYAK_PERMINTAAN', { 'retry-after': '30' })).detik, 30);
    assert.equal(tafsirGalatBaca(galat(503, 'PENGURAIAN_SIBUK'), { ke: 1 }).detik, 5);
    assert.equal(tafsirGalatBaca(galat(503, 'PENGURAIAN_SIBUK'), { ke: 2 }).detik, 15);
    assert.equal(tafsirGalatBaca(galat(429, 'TERLALU_BANYAK_PERMINTAAN'), { ke: 5 }).detik, 15);
    assert.equal(tafsirGalatBaca(galat(503, 'PENGURAIAN_SIBUK')).ulang, 'sama');
  });

  it('404 berkode: pilihan yang hilang dimuat ulang tanpa versi_id; tanpa pilihan cukup coba lagi', () => {
    assert.equal(tafsirGalatBaca(galat(404, 'TIDAK_DITEMUKAN'), { versiId: 'v' }).ulang, 'bawaan');
    assert.equal(tafsirGalatBaca(galat(404, 'TIDAK_DITEMUKAN')).ulang, 'sama');
  });

  it('404 tanpa kode: kelasnya yang hilang, data kelas dimuat ulang, tanpa coba lagi', () => {
    const t = tafsirGalatBaca(galat(404));
    assert.equal(t.muatKelas, true);
    assert.equal(t.ulang, null);
  });

  it('403: akses dibaca ulang; 502 dan jaringan putus: coba lagi', () => {
    assert.equal(tafsirGalatBaca(galat(403)).akses, true);
    assert.equal(tafsirGalatBaca(galat(502, 'PENYIMPANAN_GAGAL')).ulang, 'sama');
    assert.match(tafsirGalatBaca(PUTUS).teks, /Tidak dapat terhubung/);
  });
});

describe('Butir 3: tidak_dikenali menampilkan `pesan` server apa adanya', () => {
  it('pesan kontrak ditampilkan utuh, termasuk kata yang bukan gaya web', () => {
    const t = tampilanPratinjau(CONTOH_KEADAAN.tidak_dikenali);
    assert.equal(t.teks, CONTOH_KEADAAN.tidak_dikenali.pesan);
    assert.equal(t.manual, true);
    assert.equal(t.terapkan, false);
  });

  it('sebab yang belum dikenal tidak dipetakan: pesan tetap apa adanya', () => {
    const t = tampilanPratinjau({ ...CONTOH_KEADAAN.tidak_dikenali, sebab: 'KODE_BARU', alasan: 'ALASAN_BARU', pesan: '  <b>teks</b>\nbaris dua  ' });
    assert.equal(t.teks, '  <b>teks</b>\nbaris dua  ');
  });

  for (const pesan of [null, undefined, '', '   ', 42]) {
    it(`pesan ${JSON.stringify(pesan)}: kalimat umum`, () => {
      const t = tampilanPratinjau({ ...CONTOH_KEADAAN.tidak_dikenali, pesan });
      assert.match(t.teks, /Susunan dokumen KKTP ini tidak dikenali/);
    });
  }
});

describe('Butir 4: label validasi dan peringatan', () => {
  it('belum dikirim hanya bila terkirim === false atau statusnya belum_dikirim; tidak ada bidang berarti terkirim', () => {
    assert.equal(labelValidasi('menunggu_validasi', undefined), 'Menunggu validasi Waka');
    assert.equal(labelValidasi('disetujui', true), 'Disetujui Waka');
    assert.equal(labelValidasi('perlu_revisi', undefined), 'Waka meminta revisi');
    assert.equal(labelValidasi('belum_dikirim', undefined), 'Belum dikirim ke Waka');
    assert.equal(labelValidasi('menunggu_validasi', false), 'Belum dikirim ke Waka');
    assert.equal(labelValidasi(undefined, undefined), null);
  });

  it('perlu_revisi dibaca dari validasi.status', () => {
    assert.equal(perluRevisi(CONTOH_KEADAAN.usang), true);
    assert.equal(perluRevisi(CONTOH_SIAP), false);
  });

  it('tingkat peringatan menjadi warna; menghalangi mematikan terapkan', () => {
    assert.deepEqual(
      daftarPeringatan([
        { kode: 'IDENTITAS_BEDA', tingkat: 'perlu_dicek', pesan: 'a' },
        { kode: 'ISI_MELEBIHI_BATAS', tingkat: 'menghalangi', pesan: 'b' },
        { kode: 'AMBANG_TIDAK_DITEMUKAN', tingkat: 'info', pesan: 'c' },
      ]).map((x) => x.severity),
      ['error', 'warning', 'info'],
    );
    assert.equal(adaPenghalang(CONTOH_SIAP), false);
    assert.equal(adaPenghalang({ peringatan: [{ kode: 'TEKS_TERLALU_PANJANG', tingkat: 'menghalangi' }] }), true);
  });
});

const sasaran = (id, ubah = {}) => ({
  kelas_mapel_id: id, nama_kelas: `K${id}`, penanda_struktur: `s1:${id.toString(16)}`, ambang_sekarang: { ambang_bagian: 41, kktp: 66, ambang_pengayaan: 86 },
  punya_struktur: false, punya_nilai: false, sudah_sama: false, perlu_ganti: false, boleh: true, alasan: null, ...ubah,
});
const banyak = (n) => ({ ...CONTOH_SIAP, sasaran: Array.from({ length: n }, (_x, i) => sasaran(31 + i)) });

describe('Butir 5: sasaran dan persetujuan', () => {
  it('bawaan hanya kelas pada jalur; yang boleh false tidak pernah ikut walau dipilih, alasannya tampil', () => {
    const baris = barisSasaran(CONTOH_SIAP, '31', []);
    assert.deepEqual(baris.map((b) => [b.id, b.jalur, b.dicentang, b.nonaktif]), [[31, true, true, true], [32, false, false, true]]);
    assert.match(baris[0].keterangan.join(' '), /wajib ikut/);
    assert.match(baris[1].keterangan.join(' '), /Sudah berisi nilai/);
    assert.deepEqual(sasaranTerpilih(CONTOH_SIAP, '31', [32]).map((x) => x.kelas_mapel_id), [31]);
  });

  it('sudah_sama dan perlu_ganti ditandai; alasan yang belum dikenal memakai kalimat umum', () => {
    const data = { ...CONTOH_SIAP, sasaran: [sasaran(31, { sudah_sama: true }), sasaran(32, { perlu_ganti: true }), sasaran(33, { boleh: false, alasan: 'ALASAN_BARU' })] };
    const teks = barisSasaran(data, 31, []).map((b) => b.keterangan.join(' '));
    assert.match(teks[0], /Sudah memakai versi ini/);
    assert.match(teks[1], /Struktur atau batas nilai lama akan diganti/);
    assert.match(teks[2], /Tidak dapat diterapkan pada kelas ini/);
  });

  it('paling banyak 30 sasaran termasuk kelas pada jalur', () => {
    const data = banyak(32);
    let pilih = [];
    for (let id = 32; id <= 62; id += 1) pilih = ubahPilihan(data, 31, pilih, id, true);
    assert.equal(sasaranTerpilih(data, 31, pilih).length, 30);
    assert.equal(barisSasaran(data, 31, pilih).filter((b) => !b.dicentang).every((b) => b.nonaktif), true);
    pilih = ubahPilihan(data, 31, pilih, 32, false);
    assert.equal(sasaranTerpilih(data, 31, pilih).length, 29);
  });

  it('halangan terapkan: belum diperiksa, revisi belum diketahui, peringatan menghalangi, jalur tidak boleh', () => {
    const siap = { pilih: [], diperiksa: true, revisi: false };
    assert.equal(halanganTerapkan(CONTOH_SIAP, 31, siap), null);
    assert.match(halanganTerapkan(CONTOH_SIAP, 31, { ...siap, diperiksa: false }), /sudah diperiksa/);
    assert.match(halanganTerapkan(CONTOH_KEADAAN.usang, 31, siap), /revisi/);
    assert.equal(halanganTerapkan(CONTOH_KEADAAN.usang, 31, { ...siap, revisi: true }), null);
    assert.match(halanganTerapkan({ ...CONTOH_SIAP, peringatan: [{ kode: 'TEKS_TERLALU_PANJANG', tingkat: 'menghalangi' }] }, 31, siap), /menghalangi/);
    assert.match(halanganTerapkan(CONTOH_SIAP, 32, siap), /Sudah berisi nilai/);
    assert.match(halanganTerapkan(CONTOH_SIAP, 99, siap), /tidak ada pada daftar/);
    for (const rusak of [{ isi: null }, { sumber: null }, { sumber: { ...CONTOH_SIAP.sumber, sha256: null } }]) {
      assert.ok(halanganTerapkan({ ...CONTOH_SIAP, ...rusak }, 31, siap));
    }
    for (const k of Object.keys(CONTOH_KEADAAN).filter((x) => x !== 'usang')) {
      assert.ok(halanganTerapkan(CONTOH_KEADAAN[k], 31, { ...siap, revisi: true }), k);
    }
    assert.ok(halanganTerapkan({ ...CONTOH_SIAP, keadaan: 'nilai_baru' }, 31, siap));
  });

  it('konfirmasi ganti memuat ambang lama dan baru tiap kelas yang perlu_ganti saja', () => {
    const data = { ...CONTOH_SIAP, sasaran: [sasaran(31), sasaran(32, { perlu_ganti: true, punya_struktur: true, ambang_sekarang: { ambang_bagian: 41, kktp: 70, ambang_pengayaan: 90 } }), sasaran(33, { perlu_ganti: true })] };
    assert.deepEqual(daftarGanti(data, sasaranTerpilih(data, 31, [32])), [
      { id: 32, nama: 'K32', lama: '41 / 70 / 90', baru: '41 / 66 / 86', struktur: true },
    ]);
    const usang = daftarGanti(CONTOH_KEADAAN.usang, sasaranTerpilih(CONTOH_KEADAAN.usang, 31, []));
    assert.deepEqual(usang, [{ id: 31, nama: 'VII A', lama: '41 / 66 / 86', baru: null, struktur: true }]);
  });
});

describe('Butir 6: badan terapkan tepat kontrak', () => {
  it('sama persis dengan contoh kontrak, tanpa bidang lain dan tanpa isi struktur', () => {
    assert.deepEqual(susunBadan(CONTOH_SIAP, 31, { pilih: [], diperiksa: true, revisi: false }, false), CONTOH_BADAN);
  });

  it('revisi_diketahui hanya true bila calonnya perlu_revisi dan dicentang', () => {
    assert.equal(susunBadan(CONTOH_SIAP, 31, { pilih: [], diperiksa: true, revisi: true }, false).revisi_diketahui, false);
    assert.equal(susunBadan(CONTOH_KEADAAN.usang, 31, { pilih: [], diperiksa: true, revisi: true }, true).revisi_diketahui, true);
  });

  it('sudah_diperiksa mengikuti centang, tidak pernah bawaan; penanda apa adanya', () => {
    const data = banyak(30);
    const b = susunBadan(data, 31, { pilih: data.sasaran.map((x) => x.kelas_mapel_id), diperiksa: false, revisi: false }, false);
    assert.equal(b.sudah_diperiksa, false);
    assert.deepEqual(b.sasaran, data.sasaran.map((x) => ({ kelas_mapel_id: x.kelas_mapel_id, penanda_struktur: x.penanda_struktur })));
  });
});
