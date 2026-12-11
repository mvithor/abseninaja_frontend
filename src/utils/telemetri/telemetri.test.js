import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buatTelemetri, penggunaDariSesi, sambungkanAplikasi } from './telemetri.js';

const KONFIGURASI = { dsn: 'https://publik@sentry.tiruan.test/1', lingkungan: 'uji' };

const klienTiruan = () => {
  const catatan = [];
  return {
    catatan,
    muat: async () => ({
      pasangKlien: () => ({
        kirim: (galat, petunjuk) => catatan.push(['galat', galat, petunjuk]),
        jejak: (b) => catatan.push(['jejak', b]),
      }),
    }),
  };
};

const saksi = () => {
  const panggilan = [];
  const target = { addEventListener: (...a) => panggilan.push(['dengar', a[0]]) };
  const store = { getState: () => ({ user: {} }), subscribe: () => { panggilan.push(['langgan']); } };
  const klienHttp = { interceptors: { response: { use: () => panggilan.push(['pencegat']) } } };
  return { panggilan, sambungan: { target, store, klienHttp, cocokkanRute: () => '/', dekode: () => ({}) } };
};

describe('mati total tanpa konfigurasi', () => {
  it('tidak memuat SDK, tidak memasang pendengar, pencegat, atau langganan', async () => {
    let dimuat = 0;
    const telemetri = buatTelemetri({ konfigurasi: null, muatKlien: async () => { dimuat += 1; } });
    const { panggilan, sambungan } = saksi();
    sambungkanAplikasi({ telemetri, ...sambungan });
    telemetri.tangkap(new Error('x'));
    await telemetri.siap();
    assert.equal(telemetri.aktif, false);
    assert.equal(dimuat, 0);
    assert.deepEqual(panggilan, []);
  });

  it('juga mati bila pemuat SDK tidak ikut dibundel', () => {
    assert.equal(buatTelemetri({ konfigurasi: KONFIGURASI, muatKlien: null }).aktif, false);
  });
});

describe('selama SDK masih dimuat', () => {
  it('galat dan jejak ditahan lalu dikirim berurutan', async () => {
    const klien = klienTiruan();
    const telemetri = buatTelemetri({ konfigurasi: KONFIGURASI, muatKlien: klien.muat });
    telemetri.pasangIzin({ rute: new Set(['/siswa']) });
    telemetri.jejak({ category: 'navigation', data: { to: '/siswa' } });
    telemetri.tangkap(new Error('a'));
    assert.equal(klien.catatan.length, 0);
    telemetri.mulai();
    await telemetri.siap();
    assert.deepEqual(klien.catatan.map(([j]) => j), ['jejak', 'galat']);
  });

  it('antrean dibatasi', async () => {
    const klien = klienTiruan();
    const telemetri = buatTelemetri({ konfigurasi: KONFIGURASI, muatKlien: klien.muat });
    for (let i = 0; i < 200; i += 1) telemetri.tangkap(new Error(String(i)));
    telemetri.mulai();
    await telemetri.siap();
    assert.equal(klien.catatan.length, 30);
  });

  it('SDK yang gagal dimuat tidak melempar apa pun', async () => {
    const telemetri = buatTelemetri({ konfigurasi: KONFIGURASI, muatKlien: async () => { throw new Error('luring'); } });
    telemetri.mulai();
    await telemetri.siap();
    assert.doesNotThrow(() => telemetri.tangkap(new Error('x')));
  });
});

describe('tangkap', () => {
  const siapkan = async (peramban) => {
    const klien = klienTiruan();
    const telemetri = buatTelemetri({ konfigurasi: KONFIGURASI, muatKlien: klien.muat, peramban });
    telemetri.mulai();
    await telemetri.siap();
    return { klien, telemetri };
  };

  it('tidak pernah melempar, walau konteks gagal dibaca', async () => {
    const { telemetri } = await siapkan({ alamat: () => { throw new Error('x'); }, daring: () => true });
    telemetri.pasangPencocokRute(() => { throw new Error('y'); });
    assert.doesNotThrow(() => telemetri.tangkap(new Error('z')));
  });

  it('galat muat potongan saat luring tidak dikirim; saat daring dikirim', async () => {
    let daring = false;
    const { klien, telemetri } = await siapkan({ alamat: () => '/', daring: () => daring });
    telemetri.tangkap(new TypeError('Importing a module script failed.'));
    daring = true;
    telemetri.tangkap(new TypeError('Importing a module script failed.'));
    assert.equal(klien.catatan.length, 1);
  });

  it('baris di dalam pesan tidak ikut tumpukan yang diserahkan ke SDK', async () => {
    const { klien, telemetri } = await siapkan();
    const galat = new TypeError('gagal\n    at x (http://app.tiruan.test/assets/a.js:847291:20249917)');
    telemetri.tangkap(galat);
    const [, kirim] = klien.catatan[0];
    assert.equal(kirim.name, 'TypeError');
    assert.equal(kirim.message, galat.message);
    assert.doesNotMatch(kirim.stack, /847291|20249917/);
    assert.match(kirim.stack, /telemetri\.test\.js/);
    assert.match(galat.stack, /847291/, 'galat asli milik aplikasi tidak diubah');
  });

  // Chrome menyalin pesan ke kepala `stack` dalam beberapa bentuk; Firefox dan Safari tidak menyalinnya.
  const PALSU = '    at x (http://app.tiruan.test/assets/a.js:847291:2024991)';
  const BINGKAI = '    at simpan (http://app.tiruan.test/assets/a.js:10:5)';
  const kirimTumpukan = async (galat) => {
    const { klien, telemetri } = await siapkan();
    telemetri.tangkap(galat);
    return klien.catatan[0][1].stack;
  };
  const galatChrome = ({ nama = 'Error', pesan, kepala }) => {
    const galat = new Error(pesan);
    galat.name = nama;
    galat.stack = `${kepala}\n${BINGKAI}`;
    return galat;
  };

  for (const [bentuk, isi] of Object.entries({
    'nama dan pesan': { pesan: `gagal\n${PALSU}`, kepala: `Error: gagal\n${PALSU}` },
    'nama kosong': { nama: '', pesan: `gagal\n${PALSU}`, kepala: `gagal\n${PALSU}` },
    'nama kosong, pesan diawali baris bingkai': { nama: '', pesan: PALSU, kepala: PALSU },
    'pesan kosong': { pesan: '', kepala: 'Error' },
    'nama dan pesan kosong': { nama: '', pesan: '', kepala: '' },
    'nama berbaris bingkai': { nama: `X\n${PALSU}`, pesan: 'p', kepala: `X\n${PALSU}: p` },
    'nama tidak ada': { nama: undefined, pesan: `p\n${PALSU}`, kepala: `Error: p\n${PALSU}` },
  })) {
    it(`Chrome, ${bentuk}: hanya bingkai asli yang tersisa`, async () => {
      const galat = galatChrome(isi);
      if ('nama' in isi && isi.nama === undefined) galat.name = undefined;
      const tumpukan = await kirimTumpukan(galat);
      assert.doesNotMatch(tumpukan, /847291/);
      assert.ok(tumpukan.endsWith(`\n${BINGKAI}`), tumpukan);
    });
  }

  // `stack` yang kepalanya tidak cocok dengan nama dan pesan saat ini masih memuat pesan lama: dibuang seluruhnya.
  for (const [bentuk, isi] of Object.entries({
    'pesan diubah sesudah stack dibaca': { pesan: 'baru', kepala: `Error: lama\n${PALSU}` },
    'pesan dikosongkan sesudah stack dibaca': { pesan: '', kepala: `Error: lama\n${PALSU}` },
    'nama diganti sesudah stack dibaca': { nama: 'Lain', pesan: 'p', kepala: `Error: p\n${PALSU}` },
    'pesan memendek sesudah stack dibaca': { pesan: 'gag', kepala: `Error: gagal\n${PALSU}` },
  })) {
    it(`Chrome, ${bentuk}: tidak ada tumpukan yang diserahkan`, async () => {
      assert.equal(await kirimTumpukan(galatChrome(isi)), '');
    });
  }

  for (const [peramban, tumpukan] of Object.entries({
    Firefox: 'simpan@http://app.tiruan.test/assets/a.js:10:5\n@http://app.tiruan.test/assets/a.js:2:3\n',
    Safari: 'simpan@http://app.tiruan.test/assets/a.js:10:5\nglobal code@http://app.tiruan.test/assets/a.js:2:3',
    'Safari tanpa nama fungsi': 'http://app.tiruan.test/assets/a.js:10:5\n[native code]',
  })) {
    for (const [nama, pesan] of [['Error', `gagal at x\n${PALSU}`], ['', 'a.js'], ['', ''], ['TypeError', 'simpan']]) {
      it(`${peramban}, nama "${nama}" pesan "${pesan.split('\n')[0]}": tumpukan tanpa kepala diteruskan utuh`, async () => {
        const galat = new Error(pesan);
        galat.name = nama;
        galat.stack = tumpukan;
        assert.equal(await kirimTumpukan(galat), tumpukan);
      });
    }
  }

  it('nilai yang bukan Error tidak diserahkan ke SDK', async () => {
    const { klien, telemetri } = await siapkan();
    telemetri.tangkap({ nama: 'rahasia' });
    assert.equal(klien.catatan[0][1].message, 'Penolakan tanpa objek galat');
  });
});

describe('penggunaDariSesi', () => {
  const sesi = { isLoggedIn: true, userId: 5, role: 'pegawai', accessToken: 't', name: 'x', email: 'y' };

  it('hanya id, peran, sekolah_id', () => {
    assert.deepEqual(penggunaDariSesi(sesi, () => ({ sekolahId: 8, name: 'x' })), { id: 5, peran: 'pegawai', sekolah_id: 8 });
  });

  it('belum masuk berarti tanpa pengguna; token rusak berarti tanpa sekolah_id', () => {
    assert.equal(penggunaDariSesi({ ...sesi, isLoggedIn: false }, () => ({})), null);
    assert.equal(penggunaDariSesi(undefined, () => ({})), null);
    assert.deepEqual(penggunaDariSesi(sesi, () => { throw new Error('rusak'); }), { id: 5, peran: 'pegawai', sekolah_id: undefined });
  });
});
