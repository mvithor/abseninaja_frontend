// Aturan isian versi aplikasi. Salah isi `kode_build_minimum` mengunci pengguna aplikasi, jadi nilai acuan di sini
// ditulis tangan dari kontrak backend (komit 6a4e561), bukan dihitung ulang dari kode yang diuji.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  URL_UNDUH_ANDROID,
  adalahJawabanVersi,
  adalahNaikMinimum,
  adalahVersiPlatform,
  adaPerubahanIsian,
  batasNaikMinimum,
  bidangBerubah,
  gabungIsian,
  isianDariTersimpan,
  samaTersimpan,
  susunBadan,
  validasiIsian,
} from './aturanVersiAplikasi.js';

const ANDROID = 'https://play.google.com/store/apps/details?id=com.mobile_abseninaja';
const IOS = 'https://apps.apple.com/id/app/abseninaja/id123456789';

const kosong = (platform) => ({
  platform,
  versi_terbaru: null,
  kode_build_terbaru: null,
  kode_build_minimum: null,
  url_unduh: null,
  pesan: null,
  diubah_oleh: null,
  diubah_pada: null,
});

const tersimpan = (ubah = {}) => ({
  platform: 'android',
  versi_terbaru: '3.0.0',
  kode_build_terbaru: 300,
  kode_build_minimum: 100,
  url_unduh: ANDROID,
  pesan: null,
  diubah_oleh: 1,
  diubah_pada: '2026-11-28T03:00:00.000Z',
  ...ubah,
});

const isian = (ubah = {}) => ({
  versi_terbaru: '3.1.0',
  kode_build_terbaru: '310',
  kode_build_minimum: '100',
  url_unduh: ANDROID,
  pesan: '',
  ...ubah,
});

const galat = (ubah, { platform = 'android', dasar = tersimpan() } = {}) => (
  validasiIsian(platform, dasar, isian(ubah))
);

describe('kode build: hanya angka bulat 1..100000000', () => {
  for (const bidang of ['kode_build_terbaru', 'kode_build_minimum']) {
    for (const nilai of ['', ' ', ' 90', '90 ', '9 0', '90.5', '90,5', '90.0', '1e2', '1E2', '+90', '-1', '0', '007',
      '0x10', '100000001', '9007199254740993', 'Infinity', '٣', '９０']) {
      it(`${bidang} menolak ${JSON.stringify(nilai)}`, () => {
        assert.ok(galat({ [bidang]: nilai })[bidang], 'harus ada galat di dekat isian');
      });
    }
  }

  it('menerima batas bawah dan batas atas', () => {
    assert.deepEqual(galat({ kode_build_terbaru: '100000000', kode_build_minimum: '1' }), {});
  });

  it('minimum tidak boleh melebihi kode build terbaru yang diketik', () => {
    assert.match(galat({ kode_build_terbaru: '90', kode_build_minimum: '100' }).kode_build_minimum, /terbaru/);
    assert.deepEqual(galat({ kode_build_terbaru: '100', kode_build_minimum: '100' }), {});
  });
});

describe('aturan minimum dua langkah', () => {
  it('pengaturan pertama wajib 1', () => {
    const dasar = kosong('android');
    assert.match(galat({ kode_build_minimum: '2' }, { dasar }).kode_build_minimum, /pertama/i);
    assert.deepEqual(galat({ kode_build_minimum: '1' }, { dasar }), {});
  });

  it('kenaikan dibatasi kode build terbaru yang TERSIMPAN, bukan yang sedang diketik', () => {
    const pesan = galat({ kode_build_terbaru: '400', kode_build_minimum: '301' }).kode_build_minimum;
    assert.match(pesan, /300/);
    assert.match(pesan, /simpan/i);
    assert.deepEqual(galat({ kode_build_terbaru: '400', kode_build_minimum: '300' }), {});
  });

  it('menurunkan dan mempertahankan selalu boleh', () => {
    const dasar = tersimpan({ kode_build_minimum: 300 });
    assert.deepEqual(galat({ kode_build_minimum: '1' }, { dasar }), {});
    assert.deepEqual(galat({ kode_build_minimum: '300' }, { dasar }), {});
  });

  it('batas kenaikan tidak ada pada pengaturan pertama', () => {
    assert.equal(batasNaikMinimum(kosong('ios')), null);
    assert.equal(batasNaikMinimum(tersimpan()), 300);
  });

  it('hanya kenaikan yang meminta konfirmasi', () => {
    const badan = (minimum) => ({ kode_build_minimum: minimum });
    assert.equal(adalahNaikMinimum(tersimpan(), badan(101)), true);
    assert.equal(adalahNaikMinimum(tersimpan(), badan(100)), false);
    assert.equal(adalahNaikMinimum(tersimpan(), badan(99)), false);
    assert.equal(adalahNaikMinimum(kosong('android'), badan(1)), false);
  });
});

describe('versi, alamat unduh, dan pesan', () => {
  for (const nilai of ['3.0.0', '3.0.0-rc.1', '10.20.30', ' 3.0.0 ', `1.0.0-${'a'.repeat(26)}`]) {
    it(`versi diterima: ${JSON.stringify(nilai)}`, () => {
      assert.equal(galat({ versi_terbaru: nilai }).versi_terbaru, undefined);
    });
  }
  for (const nilai of ['', '3', '3.0', 'v3.0.0', '3.0.0+5', '3.0.0-', '3.0.0 rc', `1.0.0-${'a'.repeat(27)}`]) {
    it(`versi ditolak: ${JSON.stringify(nilai)}`, () => {
      assert.ok(galat({ versi_terbaru: nilai }).versi_terbaru);
    });
  }

  it('alamat unduh Android hanya satu nilai', () => {
    assert.equal(URL_UNDUH_ANDROID, ANDROID);
    for (const nilai of [`${ANDROID}&hl=id`, 'https://play.google.com/store/apps/details?id=com.lain', IOS, '']) {
      assert.ok(galat({ url_unduh: nilai }).url_unduh, nilai);
    }
  });

  it('alamat unduh iOS mengikuti bentuk App Store tanpa parameter', () => {
    const periksa = (url) => galat({ url_unduh: url }, { platform: 'ios', dasar: kosong('ios'), }).url_unduh;
    assert.equal(periksa(IOS), undefined);
    assert.equal(periksa('https://apps.apple.com/us/app/abs-2/id1'), undefined);
    for (const url of [`${IOS}?l=id`, `${IOS}/`, 'http://apps.apple.com/id/app/a/id1', 'https://apps.apple.com/ID/app/a/id1',
      'https://apps.apple.com/id/app/Abseninaja/id1', 'https://apps.apple.com/id/app/a/id1234567890123456',
      'https://apps.apple.com.contoh.test/id/app/a/id1', 'https://apps.apple.com/<negara>/app/<nama>/id<angka>', ANDROID, '']) {
      assert.ok(periksa(url), url);
    }
  });

  it('alamat unduh paling panjang 500 karakter', () => {
    const url = `https://apps.apple.com/id/app/${'a'.repeat(480)}/id1`;
    assert.ok(galat({ url_unduh: url }, { platform: 'ios', dasar: kosong('ios') }).url_unduh);
  });

  it('pesan opsional, paling panjang 300 sesudah dirapikan', () => {
    assert.equal(galat({ pesan: '' }).pesan, undefined);
    assert.equal(galat({ pesan: `  ${'a'.repeat(300)}  ` }).pesan, undefined);
    assert.ok(galat({ pesan: 'a'.repeat(301) }).pesan);
  });

  it('pesan biasa diterima', () => {
    for (const pesan of ['Versi baru: perbaikan data: nilai & jadwal.', 'Pembaruan (3.0) tersedia.', 'Diskon 5 [baru] ya']) {
      assert.equal(galat({ pesan }).pesan, undefined, pesan);
    }
  });

  it('pesan bermarkup atau berkarakter kontrol ditolak seperti di server', () => {
    for (const pesan of ['<b>baru</b>', 'a > b', 'Tom &amp; Jerry', '&#169;', '[klik](https://a.test)', 'javascript:alert(1)',
      'data:text/html,x', 'baris satu\nbaris dua', 'tab\tsatu', 'lebar\u200dnol', 'rusak\ud800']) {
      assert.ok(galat({ pesan }).pesan, JSON.stringify(pesan));
    }
  });
});

describe('badan permintaan', () => {
  it('mengirim tepat lima bidang, kode build sebagai angka, pesan kosong sebagai null', () => {
    assert.deepEqual(susunBadan(isian({ versi_terbaru: ' 3.1.0 ', pesan: '   ' })), {
      versi_terbaru: '3.1.0',
      kode_build_terbaru: 310,
      kode_build_minimum: 100,
      url_unduh: ANDROID,
      pesan: null,
    });
    assert.equal(susunBadan(isian({ pesan: ' Halo ' })).pesan, 'Halo');
  });
});

describe('isian dari data tersimpan', () => {
  it('belum diatur: minimum 1, Android sudah terisi alamat sah, iOS kosong', () => {
    assert.deepEqual(isianDariTersimpan(kosong('android')), {
      versi_terbaru: '', kode_build_terbaru: '', kode_build_minimum: '1', url_unduh: ANDROID, pesan: '',
    });
    assert.equal(isianDariTersimpan(kosong('ios')).url_unduh, '');
  });

  it('tersimpan: angka menjadi teks isian', () => {
    assert.deepEqual(isianDariTersimpan(tersimpan({ pesan: 'Halo' })), {
      versi_terbaru: '3.0.0', kode_build_terbaru: '300', kode_build_minimum: '100', url_unduh: ANDROID, pesan: 'Halo',
    });
  });

  it('perubahan dihitung dari isian awal data tersimpan', () => {
    assert.equal(adaPerubahanIsian(tersimpan(), isianDariTersimpan(tersimpan())), false);
    assert.equal(adaPerubahanIsian(tersimpan(), isian()), true);
  });

  it('muat ulang: bidang yang tidak diubah mengikuti server, bidang yang diubah dipertahankan', () => {
    const lama = tersimpan({ kode_build_minimum: 300 });
    const baru = tersimpan({ kode_build_minimum: 1, versi_terbaru: '3.0.1' });
    const diketik = { ...isianDariTersimpan(lama), pesan: 'Sedang diketik' };
    assert.deepEqual(gabungIsian(lama, diketik, baru), {
      versi_terbaru: '3.0.1', kode_build_terbaru: '300', kode_build_minimum: '1', url_unduh: ANDROID, pesan: 'Sedang diketik',
    });
  });

  it('kesamaan data tersimpan memeriksa setiap bidang, termasuk waktu dan pengubah', () => {
    assert.equal(samaTersimpan(tersimpan(), tersimpan()), true);
    for (const ubah of [{ versi_terbaru: '9.9.9' }, { kode_build_terbaru: 1 }, { kode_build_minimum: 1 }, { url_unduh: IOS },
      { pesan: 'x' }, { diubah_oleh: 2 }, { diubah_pada: '2026-11-29T03:00:00.000Z' }]) {
      assert.equal(samaTersimpan(tersimpan(), tersimpan(ubah)), false, Object.keys(ubah)[0]);
    }
  });
});

describe('bentuk jawaban server', () => {
  it('menerima platform terisi dan belum diatur', () => {
    assert.equal(adalahVersiPlatform(tersimpan(), 'android'), true);
    assert.equal(adalahVersiPlatform(kosong('ios'), 'ios'), true);
    assert.equal(adalahJawabanVersi({ android: tersimpan(), ios: kosong('ios') }), true);
  });

  it('data kosong, separuh, atau tertukar tidak dianggap belum diatur', () => {
    for (const nilai of [undefined, null, {}, [], { platform: 'android' }, kosong('ios'),
      { ...kosong('android'), kode_build_minimum: 1 }, tersimpan({ kode_build_minimum: null }),
      tersimpan({ kode_build_minimum: '100' }), tersimpan({ kode_build_terbaru: 1.5 }), tersimpan({ url_unduh: undefined })]) {
      assert.equal(adalahVersiPlatform(nilai, 'android'), false, JSON.stringify(nilai));
    }
    for (const data of [undefined, {}, { android: tersimpan() }, { android: kosong('ios'), ios: kosong('android') }]) {
      assert.equal(adalahJawabanVersi(data), false, JSON.stringify(data));
    }
  });
});

describe('jawaban 200 yang rusak tidak diterima', () => {
  const sah = (nilai) => adalahVersiPlatform(nilai, 'android');

  it('belum diatur wajib tanpa diubah_pada', () => {
    for (const diubah_pada of ['', '2026-11-28T03:00:00.000Z', 'bukan-iso', undefined]) {
      assert.equal(sah({ ...kosong('android'), diubah_pada }), false, String(diubah_pada));
    }
  });

  it('kode build terisi wajib bulat 1..100000000 dengan minimum tidak melebihi terbaru', () => {
    assert.equal(sah(tersimpan({ kode_build_terbaru: 100000000, kode_build_minimum: 1 })), true);
    assert.equal(sah(tersimpan({ kode_build_terbaru: 100, kode_build_minimum: 100 })), true);
    for (const ubah of [
      { kode_build_terbaru: 0, kode_build_minimum: 0 }, { kode_build_minimum: 0 }, { kode_build_minimum: -1 },
      { kode_build_terbaru: 100000001 }, { kode_build_minimum: 1.5 }, { kode_build_terbaru: '300' },
      { kode_build_minimum: 301 },
    ]) {
      assert.equal(sah(tersimpan(ubah)), false, JSON.stringify(ubah));
    }
  });

  it('terisi wajib membawa diubah_pada ISO UTC bermilidetik seperti yang dikirim server', () => {
    for (const diubah_pada of [null, '', 'bukan-iso', '2026-11-28T03:00:00Z', '2026-11-28T03:00:00.000+07:00',
      '2026-11-28 03:00:00.000Z', ' 2026-11-28T03:00:00.000Z', 1795834800000]) {
      assert.equal(sah(tersimpan({ diubah_pada })), false, JSON.stringify(diubah_pada));
    }
  });
});

describe('perbandingan memakai nilai yang akan dikirim', () => {
  const dasar = tersimpan({ platform: 'ios', url_unduh: IOS, pesan: 'Halo' });
  const awal = () => isianDariTersimpan(dasar);

  it('spasi ujung pada versi, alamat, atau pesan bukan perubahan', () => {
    for (const ubah of [{ versi_terbaru: ' 3.0.0 ' }, { url_unduh: `${IOS} ` }, { pesan: 'Halo ' }]) {
      assert.deepEqual(bidangBerubah(dasar, { ...awal(), ...ubah }), [], JSON.stringify(ubah));
    }
    const tanpaPesan = tersimpan();
    assert.equal(adaPerubahanIsian(tanpaPesan, { ...isianDariTersimpan(tanpaPesan), pesan: '   ' }), false);
  });

  it('spasi di tengah dan perubahan isi tetap terhitung; kode build tidak dipangkas agar galatnya tampil', () => {
    assert.deepEqual(bidangBerubah(dasar, { ...awal(), pesan: 'Ha lo' }), ['pesan']);
    assert.deepEqual(bidangBerubah(dasar, { ...awal(), kode_build_minimum: ' 100' }), ['kode_build_minimum']);
  });
});
