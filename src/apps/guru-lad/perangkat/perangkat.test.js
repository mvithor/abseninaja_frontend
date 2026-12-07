// Aturan "Gunakan perangkat ajar" (operasional.MD 28.4) tanpa React: memakai contoh JSON kontrak kata per kata.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adaPenghalang, labelValidasi, perluRevisi, daftarPeringatan, tampilanPratinjau, tafsirGalatBaca,
  barisAmbang, barisSasaran, daftarGanti, tawarkanAmbang, tawarkanTerapkan, halanganTerapkan, sasaranTerpilih, susunBadan, ubahPilihan, ringkasHasil, hasilSah, tafsirGalatTerapkan, urlWordAsli,
} from './perangkat.js';
import {
  CONTOH_BADAN, CONTOH_BANYAK_SASARAN, CONTOH_BERHASIL, CONTOH_KEADAAN, CONTOH_SIAP, CONTOH_STRUKTUR_BERUBAH,
} from './contohKontrak.js';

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
    assert.deepEqual(baris.map((b) => [b.id, b.jalur, b.dicentang, b.nonaktif]), [[31, true, true, true], [33, false, false, false], [32, false, false, true]]);
    assert.match(baris[0].keterangan.join(' '), /wajib ikut/);
    assert.match(baris[2].keterangan.join(' '), /Sudah berisi nilai/);
    assert.deepEqual(sasaranTerpilih(CONTOH_SIAP, '31', [32]).map((x) => x.kelas_mapel_id), [31]);
  });

  it('sudah_sama dan perlu_ganti ditandai; alasan yang belum dikenal memakai kalimat umum', () => {
    const data = { ...CONTOH_SIAP, sasaran: [sasaran(31, { sudah_sama: true }), sasaran(32, { perlu_ganti: true }), sasaran(33, { boleh: false, alasan: 'ALASAN_BARU' })] };
    const teks = barisSasaran(data, 31, []).map((b) => b.keterangan.join(' '));
    assert.match(teks[0], /Sudah memakai versi ini/);
    assert.match(teks[1], /Struktur lama akan diganti/);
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
      { id: 32, nama: 'K32', lama: '41 / 70 / 90', baru: null, struktur: true },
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

const NAMA = [{ kelas_mapel_id: 31, nama_kelas: 'VII A' }, { kelas_mapel_id: 32, nama_kelas: 'VII B' }, { kelas_mapel_id: 33, nama_kelas: 'VII C' }];
const dari = (status, badan, headers = {}) => Object.assign(new Error('x'), { response: { status, headers, data: badan } });
const tafsir = (status, kode, lain = {}) => tafsirGalatTerapkan(dari(status, { msg: 'Anda salah', ...(kode ? { kode } : {}), ...lain }), { sasaran: NAMA });

describe('Butir 7: jawaban 200', () => {
  it('contoh kontrak: diterapkan, tidak berubah, pertemuan ditautkan dan dilepas disebut', () => {
    const r = ringkasHasil(CONTOH_BERHASIL, NAMA);
    assert.equal(r.severity, 'success');
    assert.equal(r.judul, 'Struktur diterapkan pada 1 kelas.');
    assert.deepEqual(r.baris, [
      'VII A: diterapkan, 4 lingkup materi dan 16 TP; pertemuan ditautkan 0, dilepas 0; batas nilai kelas tetap.',
      'VII C: tidak berubah, sudah memakai versi ini.',
    ]);
    const dilepas = ringkasHasil({ hasil: [{ ...CONTOH_BERHASIL.hasil[0], pertemuan_ditautkan: 9, pertemuan_dilepas: 3 }] }, NAMA);
    assert.match(dilepas.baris[0], /pertemuan ditautkan 9, dilepas 3/);
  });

  it('semua tidak berubah: bukan pesan diterapkan; hasil yang belum dikenal dan kelas tanpa nama tetap tampil', () => {
    const sama = ringkasHasil({ hasil: [{ kelas_mapel_id: 31, hasil: 'tidak_berubah' }] }, NAMA);
    assert.equal(sama.severity, 'info');
    assert.match(sama.judul, /Tidak ada yang berubah/);
    assert.deepEqual(ringkasHasil({ hasil: [{ kelas_mapel_id: 99, hasil: 'nilai_baru' }] }, NAMA).baris, ['Kelas 99: selesai diproses.']);
  });

  it('hanya jawaban berbentuk kontrak yang dianggap berhasil', () => {
    assert.equal(hasilSah(CONTOH_BERHASIL), true);
    for (const x of ['<html>', null, undefined, {}, { msg: 'Struktur diterapkan' }, { hasil: [] }, { hasil: [null] }, { hasil: [{ kelas_mapel_id: 31 }] }]) {
      assert.equal(hasilSah(x), false, JSON.stringify(x));
    }
  });
});

describe('Butir 7: setiap baris galat terapkan', () => {
  it('409 yang membuat pratinjau usang memuat ulang pratinjau; VERSI_BERUBAH tanpa versi_id lama', () => {
    assert.equal(tafsir(409, 'VERSI_BERUBAH').jenis, 'muatBawaan');
    for (const kode of ['STRUKTUR_BERUBAH', 'STRUKTUR_SUDAH_DINILAI', 'STRUKTUR_SUDAH_ADA', 'PERLU_KONFIRMASI_REVISI', 'MAPEL_TINGKAT_BEDA', 'KELAS_MANUAL', 'KELAS_LEPAS']) {
      const t = tafsir(409, kode);
      assert.equal(t.jenis, 'muatSama', kode);
      assert.equal(t.muatKelas, ['KELAS_MANUAL', 'KELAS_LEPAS'].includes(kode), kode);
      assert.doesNotMatch(t.teks, /Anda/, kode);
    }
  });

  it('`sasaran` pada galat menyebut kelas yang bermasalah', () => {
    const satu = tafsirGalatTerapkan(dari(409, CONTOH_STRUKTUR_BERUBAH), { sasaran: NAMA });
    assert.deepEqual(satu.rincian, ['VII B: struktur berubah sejak pratinjau']);
    const dua = tafsirGalatTerapkan(dari(409, CONTOH_BANYAK_SASARAN), { sasaran: NAMA });
    assert.match(dua.teks, /nilai/);
    assert.deepEqual(dua.rincian, ['VII B: sudah berisi nilai', 'VII C: sudah berisi bab atau ambang khusus']);
    assert.deepEqual(tafsir(409, 'KODE_BARU', { sasaran: [{ kelas_mapel_id: 99, kode: 'KODE_BARU' }] }).rincian, ['Kelas 99: bermasalah']);
  });

  it('422 TIDAK_DIKENALI menampilkan `pesan` apa adanya; ISI_MELEBIHI_BATAS buntu; isian dan pernyataan', () => {
    const pesan = CONTOH_KEADAAN.tidak_dikenali.pesan;
    const t = tafsir(422, 'TIDAK_DIKENALI', { sebab: 'X', pesan });
    assert.deepEqual([t.jenis, t.teks], ['buntu', pesan]);
    assert.match(tafsir(422, 'TIDAK_DIKENALI').teks, /tidak dikenali/);
    assert.equal(tafsir(422, 'ISI_MELEBIHI_BATAS').jenis, 'buntu');
    assert.match(tafsir(422, 'PERNYATAAN_WAJIB').teks, /sudah diperiksa/);
    assert.match(tafsir(422, 'ISIAN_TIDAK_SAH', { galat: [{ kolom: 'sasaran', pesan: 'ganda' }] }).teks, /ganda/);
  });

  it('422 ISI_MELEBIHI_BATAS menampilkan `pesan` server apa adanya pada kedua `sebab`; kalimat web hanya cadangan', () => {
    for (const [sebab, pesan] of [
      ['ISI_MELEBIHI_BATAS', 'Dokumen terlalu besar untuk dibaca. Perkecil dokumen, atau isi struktur kelas secara manual'],
      ['ISI_MELEBIHI_BATAS_LAD', 'Ada lebih dari 30 TP pada satu lingkup materi.\nPecah lingkup materi itu, atau isi struktur kelas secara manual.'],
    ]) {
      const t = tafsir(422, 'ISI_MELEBIHI_BATAS', { sebab, pesan });
      assert.deepEqual([t.jenis, t.teks], ['buntu', pesan], sebab);
    }
    for (const pesan of [undefined, null, '', '   ', 7]) {
      const t = tafsir(422, 'ISI_MELEBIHI_BATAS', { sebab: 'ISI_MELEBIHI_BATAS_LAD', pesan });
      assert.equal(t.teks, 'Isi dokumen melebihi batas LAD, jadi belum ada yang diterapkan. Isi struktur kelas secara manual.', JSON.stringify(pesan));
    }
  });

  it('404 berkode memuat ulang pratinjau; 404 tanpa kode berarti kelasnya hilang; 403 membaca ulang akses', () => {
    assert.equal(tafsir(404, 'TIDAK_DITEMUKAN').jenis, 'muatBawaan');
    const hilang = tafsir(404);
    assert.deepEqual([hilang.jenis, hilang.muatKelas], ['buntu', true]);
    assert.deepEqual([tafsir(403).jenis, tafsir(403).akses], ['lain', true]);
  });

  it('429, PENGURAIAN_SIBUK, dan PENYIMPANAN_GAGAL: belum ada yang diterapkan, coba lagi dengan badan sama', () => {
    const penuh = tafsirGalatTerapkan(dari(429, { kode: 'TERLALU_BANYAK_PERMINTAAN' }, { 'retry-after': '30' }), {});
    assert.deepEqual([penuh.jenis, penuh.detik], ['ulang', 30]);
    assert.equal(tafsirGalatTerapkan(dari(503, { kode: 'PENGURAIAN_SIBUK' }), { ke: 2 }).detik, 15);
    const gudang = tafsir(502, 'PENYIMPANAN_GAGAL');
    assert.deepEqual([gudang.jenis, gudang.detik], ['ulang', 0]);
    for (const t of [penuh, gudang]) assert.match(t.teks, /belum ada yang diterapkan/);
  });

  it('jaringan putus, 500, 502 sampai 504 tanpa kode kontrak, dan badan bukan JSON: hasil belum pasti', () => {
    for (const e of [Object.assign(new Error('Network Error'), {}), dari(500, { msg: 'x' }), dari(502, '<html>'), dari(503, '<html>'), dari(504, '')]) {
      const t = tafsirGalatTerapkan(e, {});
      assert.equal(t.jenis, 'belumPasti');
      assert.match(t.teks, /Belum pasti/);
      assert.doesNotMatch(t.teks, /gagal|berhasil/i);
    }
  });

  it('galat lain memakai pesan server yang aman tanpa memutuskan perilaku dari teksnya', () => {
    const t = tafsirGalatTerapkan(dari(409, { msg: 'Kelas kasus tidak dapat diubah' }), {});
    assert.deepEqual([t.jenis, t.teks], ['lain', 'Kelas kasus tidak dapat diubah.']);
    assert.equal(tafsirGalatTerapkan(dari(413, { error: 'x' }), {}).jenis, 'lain');
  });
});

describe('Kontrak final butir 6 dan 8: kotak "pakai ambang dari dokumen"', () => {
  const khusus = { ambang_bagian: 45, kktp: 70, ambang_pengayaan: 90 };
  const data = {
    ...CONTOH_SIAP,
    sasaran: [
      sasaran(31, { ambang_akan_berubah: true }),
      sasaran(33, { ambang_akan_berubah: true, ganti_wajib_bila_pakai_ambang: true, ambang_sekarang: khusus }),
      sasaran(34, { sudah_sama: true, perlu_ganti: true, ganti_wajib_bila_pakai_ambang: true }),
      sasaran(35, { boleh: false, alasan: 'STRUKTUR_SUDAH_DINILAI' }),
    ],
  };
  const pilih = [33, 34];

  it('hanya ditawarkan bila isi.ambang ada dan ada sasaran boleh yang belum sudah_sama', () => {
    assert.equal(tawarkanAmbang(data), true);
    assert.equal(tawarkanAmbang({ ...data, isi: { ...data.isi, ambang: null } }), false);
    assert.equal(tawarkanAmbang({ ...data, sasaran: [sasaran(31, { sudah_sama: true }), sasaran(35, { boleh: false })] }), false);
    assert.equal(tawarkanAmbang(CONTOH_KEADAAN.usang), false);
    assert.equal(tawarkanAmbang(CONTOH_KEADAAN.sudah_diterapkan), false);
    assert.equal(tawarkanAmbang(null), false);
  });

  it('baris ambang: ambang lama tiap kelas yang dapat berubah, ditandai bila akan berubah', () => {
    assert.deepEqual(barisAmbang(data), [
      { id: 31, nama: 'K31', lama: '41 / 66 / 86', berubah: true },
      { id: 33, nama: 'K33', lama: '45 / 70 / 90', berubah: true },
    ]);
  });

  it('pakai_ambang selalu dikirim eksplisit; true hanya bila dicentang dan kotaknya memang ada', () => {
    const dasar = { pilih, diperiksa: true, revisi: false };
    assert.equal(susunBadan(data, 31, dasar, false).pakai_ambang, false);
    assert.equal(susunBadan(data, 31, { ...dasar, pakaiAmbang: true }, false).pakai_ambang, true);
    assert.equal(susunBadan({ ...data, isi: { ...data.isi, ambang: null } }, 31, { ...dasar, pakaiAmbang: true }, false).pakai_ambang, false);
  });

  it('tanpa centang hanya perlu_ganti yang minta konfirmasi; dengan centang juga ganti_wajib_bila_pakai_ambang; sudah_sama tidak pernah', () => {
    const terpilih = sasaranTerpilih(data, 31, pilih);
    assert.deepEqual(daftarGanti(data, terpilih, false), []);
    assert.deepEqual(daftarGanti(data, terpilih, true), [
      { id: 33, nama: 'K33', lama: '45 / 70 / 90', baru: '56 / 71 / 86', struktur: false },
    ]);
  });

  it('keterangan kelas menyebut batas nilai khusus yang akan diganti hanya sesudah dicentang', () => {
    const teks = (pakai) => barisSasaran(data, 31, pilih, pakai).map((b) => b.keterangan.join(' '));
    assert.doesNotMatch(teks(false).join(' '), /akan diganti/);
    assert.match(teks(true)[1], /Batas nilai khusus akan diganti, sesudah dikonfirmasi/);
    assert.doesNotMatch(teks(true)[2], /akan diganti/);
  });

  it('422 AMBANG_TIDAK_TERSEDIA punya pesan sendiri dan membawa pesan server', () => {
    const t = tafsirGalatTerapkan(galat(422, 'AMBANG_TIDAK_TERSEDIA', {}, { sebab: 'AMBANG_TIDAK_TERSEDIA', pesan: 'Skala dokumen tidak terbaca' }));
    assert.equal(t.jenis, 'lain');
    assert.match(t.teks, /^Skala dokumen tidak terbaca\. Belum ada yang diterapkan\. Lepas centang "Pakai ambang dari dokumen"/);
    assert.match(tafsirGalatTerapkan(galat(422, 'AMBANG_TIDAK_TERSEDIA')).teks, /^Batas nilai tidak tersedia di dokumen\. /);
  });
});

describe('Kontrak final butir 7: hasil POST dan sudah_diterapkan', () => {
  it('ringkasan menyebut apakah batas nilai ikut diganti', () => {
    const hasil = (ambang) => ringkasHasil({ hasil: [{ ...CONTOH_BERHASIL.hasil[0], ambang_diterapkan: ambang }] }, CONTOH_SIAP.sasaran).baris[0];
    assert.match(hasil(true), /batas nilai ikut diganti\.$/);
    assert.match(hasil(false), /batas nilai kelas tetap\.$/);
    assert.doesNotMatch(hasil(undefined), /batas nilai/);
  });

  const paralel = {
    ...CONTOH_KEADAAN.sudah_diterapkan,
    isi: CONTOH_SIAP.isi,
    sasaran: [...CONTOH_KEADAAN.sudah_diterapkan.sasaran, sasaran(32)],
  };

  it('sudah_diterapkan berisi dan ada kelas paralel belum menerapkan: Terapkan ditawarkan untuk kelas itu', () => {
    assert.equal(tawarkanTerapkan(paralel), true);
    assert.match(tampilanPratinjau(paralel).catatan.join(' '), /Belum memakai versi ini: K32\. Centang kelas itu di bawah/);
    const dasar = { pilih: [], diperiksa: true, revisi: false };
    assert.match(halanganTerapkan(paralel, 31, dasar), /Pilih paling sedikit satu kelas yang belum memakai versi ini/);
    assert.equal(halanganTerapkan(paralel, 31, { ...dasar, pilih: [32] }), null);
  });

  it('isi null atau semua kelas sudah sama: tanpa Terapkan', () => {
    assert.equal(tawarkanTerapkan({ ...paralel, isi: null }), false);
    assert.equal(tawarkanTerapkan({ ...paralel, sasaran: CONTOH_KEADAAN.sudah_diterapkan.sasaran }), false);
  });
});

describe('Alamat Word asli (28.11)', () => {
  it('dokumen_id di-encode sehingga tidak dapat mengubah jalur atau parameter', () => {
    assert.equal(
      urlWordAsli({ dokumen_id: '../a b/?versi=9#x', versi: 2 }),
      '/api/v1/guru/perangkat-ajar/arsip/..%2Fa%20b%2F%3Fversi%3D9%23x/word?versi=2',
    );
  });

  it('tanpa alamat bila versi bukan bilangan bulat 1 ke atas, atau dokumen_id tidak ada', () => {
    for (const versi of [0, -1, 1.5, '1', null, undefined, Number.NaN]) assert.equal(urlWordAsli({ dokumen_id: 'd', versi }), null, String(versi));
    for (const id of ['', null, undefined, 7]) assert.equal(urlWordAsli({ dokumen_id: id, versi: 1 }), null, String(id));
    assert.equal(urlWordAsli(null), null);
  });
});

describe('Kiriman ulang sesudah hasil belum pasti, menurut urutan pemeriksaan 28.4', () => {
  const ulang = (status, kode, headers) => tafsirGalatTerapkan(galat(status, kode, headers), { sesudahBelumPasti: true }).teks;

  it('urutan 6 ke atas diperiksa sesudah "sudah diterapkan": tidak lagi disebut belum pasti', () => {
    for (const [status, kode] of [
      [409, 'VERSI_BERUBAH'], [409, 'PERLU_KONFIRMASI_REVISI'], [422, 'TIDAK_DIKENALI'], [422, 'ISI_MELEBIHI_BATAS'],
      [422, 'AMBANG_TIDAK_TERSEDIA'], [409, 'STRUKTUR_BERUBAH'], [409, 'STRUKTUR_SUDAH_DINILAI'], [409, 'STRUKTUR_SUDAH_ADA'],
    ]) {
      assert.equal(ulang(status, kode), tafsirGalatTerapkan(galat(status, kode), {}).teks, kode);
      assert.doesNotMatch(ulang(status, kode), /Belum pasti/, kode);
    }
  });

  it('429, urutan 1 sampai 4, dan penyimpanan gagal tidak menjelaskan kiriman pertama: tetap belum pasti', () => {
    for (const [status, kode] of [
      [429, 'TERLALU_BANYAK_PERMINTAAN'], [422, 'ISIAN_TIDAK_SAH'], [422, 'PERNYATAAN_WAJIB'], [404, 'TIDAK_DITEMUKAN'],
      [409, 'KELAS_MANUAL'], [409, 'KELAS_LEPAS'], [409, 'MAPEL_TINGKAT_BEDA'], [502, 'PENYIMPANAN_GAGAL'], [503, 'PENGURAIAN_SIBUK'],
    ]) {
      assert.match(ulang(status, kode), /^Belum pasti apakah kiriman sebelumnya sudah diterapkan\./, kode);
    }
  });
});
