import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  bolehSegarkan, gabungButir, halamanBerikutnya, intervalJumlah, petakanDaftar, tautanNotifikasi, uraiGalatNotifikasi,
} from './dataNotifikasi.js';

const BUKA = 'PERANGKAT_AJAR_BUKA_KUNCI_DIBUKA';
const TOLAK = 'PERANGKAT_AJAR_BUKA_KUNCI_DITOLAK';
const balasan = (data, meta = {}) => ({ data, meta: { page: 1, limit: 20, total: data.length, belum_dibaca: 0, ...meta } });
const galat = (status, headers = {}) => ({ response: { status, headers } });

describe('petakanDaftar', () => {
  it('meneruskan butir dan angka server apa adanya', () => {
    const d = petakanDaftar(balasan([{ id: '9', title: 'A', read_at: null }], { total: 41, belum_dibaca: 3 }));
    assert.equal(d.butir[0].title, 'A');
    assert.deepEqual([d.page, d.limit, d.total, d.belumDibaca], [1, 20, 41, 3]);
  });

  it('jawaban tanpa daftar atau tanpa hitungan ditolak, bukan dikarang jadi nol', () => {
    for (const rusak of [undefined, {}, { data: [] }, { data: null, meta: {} }, balasan([], { belum_dibaca: undefined })]) {
      assert.throws(() => petakanDaftar(rusak), undefined, JSON.stringify(rusak));
    }
  });
});

describe('halamanBerikutnya', () => {
  it('berdasarkan total server', () => {
    assert.equal(halamanBerikutnya({ page: 1, limit: 20, total: 41 }), 2);
    assert.equal(halamanBerikutnya({ page: 2, limit: 20, total: 41 }), 3);
    assert.equal(halamanBerikutnya({ page: 3, limit: 20, total: 41 }), undefined);
    assert.equal(halamanBerikutnya({ page: 1, limit: 20, total: 20 }), undefined);
  });
});

describe('tautanNotifikasi', () => {
  const guru = { guru: true };

  it('keputusan buka kunci membuka kartu dokumen di Perangkat Ajar', () => {
    for (const template_key of [BUKA, TOLAK]) {
      assert.equal(
        tautanNotifikasi({ template_key, dokumen_id: 'a b' }, guru),
        '/dashboard/guru-sekolah/perangkat-ajar?dokumen=a%20b',
      );
    }
    assert.equal(tautanNotifikasi({ template_key: BUKA, dokumen_id: null }, guru), '/dashboard/guru-sekolah/perangkat-ajar');
  });

  it('pengumuman ber-info_id membuka rinciannya di portal guru', () => {
    assert.equal(
      tautanNotifikasi({ template_key: 'SCHOOL_ANNOUNCEMENT', info_id: '12' }, guru),
      '/dashboard/guru-sekolah/pengumuman/12',
    );
    for (const info_id of [undefined, '', '.', '..']) {
      assert.equal(tautanNotifikasi({ template_key: 'SCHOOL_ANNOUNCEMENT', info_id }, guru), null, String(info_id));
    }
  });

  it('templat tanpa halaman web dan deeplink aplikasi tidak menjadi tautan', () => {
    for (const template_key of ['TEACHING_PRE_CLASS', 'LEAVE_STATUS', 'TASK_SUBMISSION', null]) {
      assert.equal(tautanNotifikasi({ template_key, deeplink: 'abseninaja://tugas/1', dokumen_id: 'd' }, guru), null);
    }
  });

  it('akun tanpa portal guru sekolah (hanya Arsip) tidak diberi tautan', () => {
    assert.equal(tautanNotifikasi({ template_key: BUKA, dokumen_id: 'd' }, { guru: false }), null);
    assert.equal(tautanNotifikasi({ template_key: 'SCHOOL_ANNOUNCEMENT', info_id: '1' }, { guru: false }), null);
  });

  it('pengaduan BK membuka daftar pengaduan, hanya bagi akun yang punya portal Guru BK', () => {
    for (const template_key of ['BK_PENGADUAN_BARU', 'BK_PENGADUAN_BALASAN']) {
      for (const punyaGuru of [true, false]) {
        assert.equal(tautanNotifikasi({ template_key }, { guru: punyaGuru, bk: true }), '/dashboard/guru-bk/pengaduan');
      }
      assert.equal(tautanNotifikasi({ template_key, deeplink: 'abseninaja://bk/1' }, { guru: true, bk: false }), null);
    }
  });

  it('pengaduan BK ber-deeplink sah membuka rinciannya, hanya bagi akun yang punya portal Guru BK', () => {
    const id = '3f2b8c1a-9d4e-4f6a-8b2c-1e5d7a9c0b34';
    for (const template_key of ['BK_PENGADUAN_BARU', 'BK_PENGADUAN_BALASAN']) {
      const butir = { template_key, deeplink: `abseninaja://bk/pengaduan/${id}` };
      assert.equal(tautanNotifikasi(butir, { guru: false, bk: true }), `/dashboard/guru-bk/pengaduan/${id}`);
      assert.equal(tautanNotifikasi(butir, { guru: true, bk: false }), null);
    }
  });

  it('deeplink lain atau id tidak sah tetap membuka daftar pengaduan', () => {
    const id = '3f2b8c1a-9d4e-4f6a-8b2c-1e5d7a9c0b34';
    const awalan = 'abseninaja://bk/pengaduan/';
    const ditolak = [
      undefined, null, '', 42, [`${awalan}${id}`], awalan, `${awalan}12`, `${awalan}.`, `${awalan}..`,
      `${awalan}${id}/`, `${awalan}${id}/balas`, `${awalan}../${id}`, `${awalan}${id}.json`, `${awalan}${id}?x=1`,
      `${awalan}${id}#x`, `${awalan}${id}\n`, ` ${awalan}${id}`, `x${awalan}${id}`, `${awalan}%2E%2E`,
      `abseninaja://bk/${id}`, `abseninaja://wali/pengaduan/${id}`, `https://bk/pengaduan/${id}`,
      `ABSENINAJA://bk/pengaduan/${id}`, `/dashboard/guru-bk/pengaduan/${id}`,
    ];
    for (const deeplink of ditolak) {
      assert.equal(
        tautanNotifikasi({ template_key: 'BK_PENGADUAN_BARU', deeplink }, { guru: true, bk: true }),
        '/dashboard/guru-bk/pengaduan',
        JSON.stringify(deeplink),
      );
    }
  });

  it('templat lain tidak membaca deeplink pengaduan', () => {
    const deeplink = 'abseninaja://bk/pengaduan/3f2b8c1a-9d4e-4f6a-8b2c-1e5d7a9c0b34';
    assert.equal(tautanNotifikasi({ template_key: 'TEACHING_PRE_CLASS', deeplink }, { guru: true, bk: true }), null);
  });

  it('halaman kotak masuk membaca hak portal Guru BK dari registri yang sama dengan pagar rute', () => {
    const halaman = readFileSync(new URL('../../../views/apps/guru-sekolah/NotifikasiGuru.jsx', import.meta.url), 'utf8');
    assert.match(halaman, /canAccessPortal\(state\.user, 'guru-bk'\)/);
    assert.match(halaman, /canAccessPortal\(state\.user, 'waka-kurikulum'\)/);
    assert.match(halaman, /tautanNotifikasi\(butir, \{ guru, bk, waka \}\)/);
  });
});

describe('tujuan pesan Waka Kurikulum', () => {
  const WAKA = '/dashboard/waka-kurikulum/perangkat-ajar';
  const akses = { guru: true, bk: true, waka: true };
  const kosong = { guru_id: null, jenis_kode: null, dokumen_id: null, permintaan_id: null, semester_ajaran_id: null };
  const ke = (templat, isian, hak = akses) => tautanNotifikasi({ template_key: templat, tujuan: { ...kosong, ...isian } }, hak);

  it('permintaan buka kunci, unggahan, dan tenggat membuka halamannya', () => {
    assert.equal(ke('PERANGKAT_AJAR_BUKA_KUNCI_DIMINTA', { permintaan_id: 'p-1', semester_ajaran_id: 's-1' }), `${WAKA}/permintaan-buka-kunci?semester=s-1`);
    assert.equal(ke('PERANGKAT_AJAR_BUKA_KUNCI_DIMINTA', { dokumen_id: 'd-1' }), `${WAKA}/permintaan-buka-kunci`);
    assert.equal(ke('PERANGKAT_AJAR_DIUNGGAH', { guru_id: 41, jenis_kode: 'atp' }), `${WAKA}/guru/41`);
    assert.equal(ke('PERANGKAT_AJAR_TENGGAT_WAKA', { jenis_kode: 'tp', semester_ajaran_id: 's-1' }), `${WAKA}?status=belum_unggah&jenis=tp&semester=s-1`);
  });

  it('tujuan tidak ada, tidak lengkap, atau tidak sah: tidak berpindah', () => {
    for (const templat of ['PERANGKAT_AJAR_BUKA_KUNCI_DIMINTA', 'PERANGKAT_AJAR_DIUNGGAH', 'PERANGKAT_AJAR_TENGGAT_WAKA']) {
      assert.equal(ke(templat, {}), null, templat);
      assert.equal(tautanNotifikasi({ template_key: templat }, akses), null, templat);
      assert.equal(tautanNotifikasi({ template_key: templat, tujuan: null }, akses), null, templat);
    }
    for (const guru_id of ['..', '1/2', '-1', 0, 'abc', '4?x=1']) assert.equal(ke('PERANGKAT_AJAR_DIUNGGAH', { guru_id }), null, String(guru_id));
    for (const jenis_kode of ['..', 'a b', 'tp&x=1', '']) assert.equal(ke('PERANGKAT_AJAR_TENGGAT_WAKA', { jenis_kode }), null, jenis_kode);
    assert.equal(ke('PERANGKAT_AJAR_DIUNGGAH', { guru_id: 41, semester_ajaran_id: '../x' }), `${WAKA}/guru/41`);
    assert.equal(ke('TEMPLAT_LAIN', { guru_id: 41 }), null);
  });

  it('tanpa portal Waka tidak diberi tautan', () => {
    assert.equal(ke('PERANGKAT_AJAR_DIUNGGAH', { guru_id: 41 }, { guru: true, bk: true, waka: false }), null);
  });
});

describe('galat dan jadwal hitungan', () => {
  it('galat diurai, 429 membawa jeda Retry-After', () => {
    const laju = uraiGalatNotifikasi(galat(429, { 'retry-after': '30' }));
    assert.equal(laju.detik, 30);
    assert.equal(laju.bisaCobaLagi, true);
    assert.equal(uraiGalatNotifikasi(galat(403)).bisaCobaLagi, false);
    assert.equal(uraiGalatNotifikasi(galat(404)).bisaCobaLagi, true);
    assert.match(uraiGalatNotifikasi(new Error('x')).pesan, /Sambungan/);
  });

  it('hitungan lonceng tiap dua menit, berhenti bila server menolak atau belum punya rutenya', () => {
    assert.equal(intervalJumlah(null), 120_000);
    assert.equal(intervalJumlah(galat(500)), 120_000);
    assert.equal(intervalJumlah(galat(429)), 120_000);
    for (const s of [401, 403, 404]) assert.equal(intervalJumlah(galat(s)), false, String(s));
  });
});

describe('jeda server dan butir ganda', () => {
  it('429: hitungan menunggu Retry-After, paling cepat dua menit', () => {
    assert.equal(intervalJumlah(galat(429, { 'retry-after': '600' })), 600_000);
    assert.equal(intervalJumlah(galat(429, { 'retry-after': '30' })), 120_000);
  });

  it('sesudah ditolak atau dibatasi, fokus dan sambung ulang tidak menembak lagi', () => {
    for (const s of [401, 403, 404, 429]) assert.equal(bolehSegarkan(galat(s)), false, String(s));
    assert.equal(bolehSegarkan(null), true);
    assert.equal(bolehSegarkan(galat(500)), true);
  });

  it('butir yang tergeser ke halaman berikutnya tidak tampil dua kali', () => {
    const halaman = [{ butir: [{ id: '3' }, { id: '2' }] }, { butir: [{ id: '2' }, { id: '1' }] }];
    assert.deepEqual(gabungButir(halaman).map((b) => b.id), ['3', '2', '1']);
  });
});
