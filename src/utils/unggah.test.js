import { describe, it } from 'node:test';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import assert from 'node:assert/strict';
import {
  BATAS_WAKTU_UNGGAH_MS,
  kirimUnggah,
  MAKS_ULANG_OTOMATIS,
  tundaDenganSinyal,
} from './unggah.js';

const galatHttp = (status, data, headers = {}) => {
  const err = new Error(`HTTP ${status}`);
  err.response = { status, data, headers };
  return err;
};

describe('kirimUnggah', () => {
  it('memakai timeout 120 detik per percobaan dan meneruskan konfigurasi permintaan', async () => {
    assert.equal(BATAS_WAKTU_UNGGAH_MS, 120_000);
    assert.equal(MAKS_ULANG_OTOMATIS, 2);

    const diterima = [];
    const klien = {
      async request(config) {
        diterima.push(config);
        return { status: 201, data: { ok: true } };
      },
    };
    const data = new FormData();
    const statusLog = [];

    const res = await kirimUnggah({
      metode: 'PUT',
      url: '/api/v1/mobile/pegawai/perizinan/1/lampiran',
      data,
      headers: { 'X-Uji': '1' },
      onStatus: (s) => statusLog.push(s),
      klien,
    });

    assert.equal(res.status, 201);
    assert.equal(diterima.length, 1);
    assert.equal(diterima[0].method, 'put');
    assert.equal(diterima[0].timeout, 120_000);
    assert.equal(diterima[0].data, data);
    assert.equal(diterima[0].headers['X-Uji'], '1');
    assert.deepEqual(
      statusLog.map((s) => s.tahap),
      ['mengirim', 'selesai']
    );
  });

  it('mengulang otomatis paling banyak 2 kali untuk 503 UNGGAHAN_SIBUK dan melaporkan jeda tunggu', async () => {
    let hitungan = 0;
    const klien = {
      async request() {
        hitungan += 1;
        if (hitungan === 1) {
          throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK', msg: 'Sibuk' }, { 'Retry-After': '7' });
        }
        if (hitungan === 2) {
          throw galatHttp(503, { kode: 'KONVERSI_SIBUK', msg: 'Konversi antre' });
        }
        return { status: 201, data: { id: 'ok' } };
      },
    };
    const jedaTercatat = [];
    const statusLog = [];

    const res = await kirimUnggah({
      metode: 'post',
      url: '/api/v1/admin-sekolah/prestasi-siswa',
      data: new FormData(),
      klien,
      tunda: async (ms) => {
        jedaTercatat.push(ms);
      },
      onStatus: (s) => statusLog.push(s),
    });

    assert.equal(res.status, 201);
    assert.equal(hitungan, 3);
    assert.deepEqual(jedaTercatat, [7000, 5000]);

    const menunggu = statusLog.filter((s) => s.tahap === 'menunggu_ulang');
    assert.equal(menunggu.length, 2);
    assert.match(menunggu[0].pesan, /mencoba lagi dalam 7 detik/);
    assert.match(menunggu[1].pesan, /mencoba lagi dalam 5 detik/);
  });

  it('menjepit jeda Retry-After 503 sibuk ke 1..30 detik', async () => {
    let hitungan = 0;
    const klien = {
      async request() {
        hitungan += 1;
        if (hitungan === 1) throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK' }, { 'retry-after': '45' });
        if (hitungan === 2) throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK' }, { 'Retry-After': '0' });
        return { status: 200, data: {} };
      },
    };
    const jedaTercatat = [];

    await kirimUnggah({
      metode: 'post',
      url: '/api/v1/mobile/ppdb/wizard/upload-file',
      data: new FormData(),
      klien,
      tunda: async (ms) => jedaTercatat.push(ms),
    });

    assert.equal(hitungan, 3);
    assert.deepEqual(jedaTercatat, [30_000, 1_000]);
  });

  it('berhenti sesudah 2 kali ulang (total 3 percobaan) bila 503 sibuk terus menerus', async () => {
    let hitungan = 0;
    const klien = {
      async request() {
        hitungan += 1;
        throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK', msg: 'Masih penuh' }, { 'Retry-After': '3' });
      },
    };
    const statusLog = [];

    await assert.rejects(
      () =>
        kirimUnggah({
          metode: 'post',
          url: '/api/v1/admin-sekolah/prestasi-madrasah',
          data: new FormData(),
          klien,
          tunda: async () => {},
          onStatus: (s) => statusLog.push(s),
        }),
      (err) => err.infoUnggah?.kode === 'UNGGAHAN_SIBUK'
    );

    assert.equal(hitungan, 3);
    assert.equal(statusLog.at(-1).tahap, 'gagal');
  });

  it('menjepit maksUlang pemanggil paling banyak 2 kali (menangkap mutan batas atas 99) dan menghormati batas lebih kecil', async () => {
    let hitunganBesar = 0;
    await assert.rejects(() =>
      kirimUnggah({
        metode: 'post',
        url: '/api/v1/admin-sekolah/prestasi-siswa',
        data: new FormData(),
        maksUlang: 5,
        klien: {
          async request() {
            hitunganBesar += 1;
            throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK' }, { 'Retry-After': '1' });
          },
        },
        tunda: async () => {},
      })
    );
    assert.equal(hitunganBesar, 3);

    let hitunganSatu = 0;
    await assert.rejects(() =>
      kirimUnggah({
        metode: 'post',
        url: '/api/v1/admin-sekolah/prestasi-siswa',
        data: new FormData(),
        maksUlang: 1,
        klien: {
          async request() {
            hitunganSatu += 1;
            throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK' }, { 'Retry-After': '1' });
          },
        },
        tunda: async () => {},
      })
    );
    assert.equal(hitunganSatu, 2);

    let hitunganNol = 0;
    await assert.rejects(() =>
      kirimUnggah({
        metode: 'post',
        url: '/api/v1/admin-sekolah/prestasi-siswa',
        data: new FormData(),
        maksUlang: 0,
        klien: {
          async request() {
            hitunganNol += 1;
            throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK' }, { 'Retry-After': '1' });
          },
        },
        tunda: async () => {
          throw new Error('tunda tidak boleh dipanggil saat maksUlang 0');
        },
      })
    );
    assert.equal(hitunganNol, 1);
  });

  it('menolak URL absolut, relatif skema //host, dan jalur tidak aman sebelum memanggil klien', async () => {
    let dipanggil = 0;
    const klien = {
      async request() {
        dipanggil += 1;
        return { status: 201, data: {} };
      },
    };

    const jalurDitolak = [
      'https://jahat.example/api/v1/unggah',
      'http://jahat.example/api/v1/unggah',
      '//jahat.example/api/v1/unggah',
      '/api/v1/unggah/%2e%2e/rahasia',
      '/api/v1/unggah\\rahasia',
      '/api/v2/unggah',
      'api/v1/unggah',
      '/api/v1/unggah 1',
      '',
      null,
    ];

    for (const url of jalurDitolak) {
      await assert.rejects(
        () =>
          kirimUnggah({
            metode: 'post',
            url,
            data: new FormData(),
            klien,
          }),
        (err) => err.kode === 'JALUR_UNGGAH_TIDAK_AMAN'
      );
    }
    assert.equal(dipanggil, 0);
  });

  it('callback onStatus yang melempar pada tahap mana pun tidak mengubah hasil unggahan', async () => {
    let hitungan = 0;
    const klien = {
      async request() {
        hitungan += 1;
        if (hitungan === 1) {
          throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK' }, { 'Retry-After': '1' });
        }
        return { status: 201, data: { id: 'terkirim' } };
      },
    };

    const res = await kirimUnggah({
      metode: 'post',
      url: '/api/v1/admin-sekolah/prestasi-siswa',
      data: new FormData(),
      klien,
      tunda: async () => {},
      onStatus: () => {
        throw new Error('galat UI di callback');
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.data.id, 'terkirim');
    assert.equal(hitungan, 2);

    // Saat gagal permanen pun, galat yang dilempar tetap galat HTTP asli, bukan galat callback.
    await assert.rejects(
      () =>
        kirimUnggah({
          metode: 'post',
          url: '/api/v1/admin-sekolah/prestasi-siswa',
          data: new FormData(),
          klien: {
            async request() {
              throw galatHttp(413, { kode: 'UKURAN_MELEBIHI_BATAS', msg: 'Terlalu besar' });
            },
          },
          onStatus: () => {
            throw new Error('galat UI saat gagal');
          },
        }),
      (err) => err.response?.status === 413 && err.infoUnggah?.kode === 'UKURAN_MELEBIHI_BATAS'
    );
  });

  it('TIDAK mengulang otomatis untuk 503 tak berkode sibuk (juga ber-Retry-After), 502, 429, 408, 409, 413, jaringan, dan timeout', async () => {
    const daftarGalat = [
      galatHttp(503, { msg: 'Redis bermasalah' }),
      galatHttp(503, { msg: 'Sibuk' }, { 'Retry-After': '1' }),
      galatHttp(503, '<html>503</html>', { 'Retry-After': '1' }),
      galatHttp(503, { kode: 'AUDIT_BERKAS_TIDAK_TERSEDIA' }, { 'Retry-After': '5' }),
      galatHttp(502, '<html>Bad Gateway</html>'),
      galatHttp(429, { kode: 'UNGGAHAN_TERLALU_BANYAK' }, { 'Retry-After': '10' }),
      galatHttp(408, { kode: 'UNGGAHAN_TERLALU_LAMA' }),
      galatHttp(409, { kode: 'SEDANG_DIPROSES' }),
      galatHttp(409, { kode: 'SEMESTER_BERUBAH' }),
      galatHttp(413, { kode: 'UKURAN_MELEBIHI_BATAS' }),
      Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }),
      new Error('Network Error'),
    ];

    for (const galat of daftarGalat) {
      let hitungan = 0;
      const klien = {
        async request() {
          hitungan += 1;
          throw galat;
        },
      };
      await assert.rejects(() =>
        kirimUnggah({
          metode: 'post',
          url: '/api/v1/mobile/siswa/tugas-mapel/1/kumpul',
          data: new FormData(),
          klien,
          // Pewaktu yang melempar akan menyamarkan pengulangan sebagai satu percobaan.
          tunda: async () => {},
        })
      );
      assert.equal(hitungan, 1, `seharusnya hanya 1 percobaan untuk ${galat.message}`);
    }
  });

  it('langsung berhenti bila AbortSignal sudah dibatalkan sebelum mulai', async () => {
    let hitungan = 0;
    const pengontrol = new AbortController();
    pengontrol.abort();

    await assert.rejects(
      () =>
        kirimUnggah({
          metode: 'post',
          url: '/api/v1/admin-sekolah/ekskul',
          data: new FormData(),
          signal: pengontrol.signal,
          klien: {
            async request() {
              hitungan += 1;
              return {};
            },
          },
        }),
      (err) => err.infoUnggah?.dibatalkan === true
    );
    assert.equal(hitungan, 0);
  });

  it('menghentikan ulang otomatis segera saat AbortSignal dibatalkan selama menunggu jeda', async () => {
    let hitungan = 0;
    const pengontrol = new AbortController();
    const statusLog = [];

    const klien = {
      async request() {
        hitungan += 1;
        throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK' }, { 'Retry-After': '10' });
      },
    };

    const janji = kirimUnggah({
      metode: 'post',
      url: '/api/v1/admin-sekolah/ekskul',
      data: new FormData(),
      signal: pengontrol.signal,
      klien,
      onStatus: (s) => {
        statusLog.push(s);
        if (s.tahap === 'menunggu_ulang') {
          setTimeout(() => pengontrol.abort(), 10);
        }
      },
    });

    await assert.rejects(() => janji, (err) => err.infoUnggah?.dibatalkan === true);
    assert.equal(hitungan, 1);
    assert.equal(statusLog.at(-1).tahap, 'dibatalkan');
  });

  it('berhenti sesudah jeda bila signal dibatalkan walaupun tunda suntikan resolve tanpa menolak (menangkap mutan M4)', async () => {
    let hitungan = 0;
    const pengontrol = new AbortController();
    const statusLog = [];

    const klien = {
      async request() {
        hitungan += 1;
        throw galatHttp(503, { kode: 'UNGGAHAN_SIBUK' }, { 'Retry-After': '2' });
      },
    };

    await assert.rejects(
      () =>
        kirimUnggah({
          metode: 'post',
          url: '/api/v1/admin-sekolah/ekskul',
          data: new FormData(),
          signal: pengontrol.signal,
          klien,
          tunda: async () => {
            pengontrol.abort();
          },
          onStatus: (s) => statusLog.push(s),
        }),
      (err) => err.infoUnggah?.dibatalkan === true
    );

    assert.equal(hitungan, 1);
    assert.equal(statusLog.at(-1).tahap, 'dibatalkan');
  });
});

describe('galat di dalam Blob pada jawaban berupa berkas', () => {
  const kirim = (klien) => kirimUnggah({
    url: '/api/v1/lad/kelas/1/rdm/isi', data: new FormData(), responseType: 'blob', klien, tunda: async () => {},
  });

  it('503 UNGGAHAN_SIBUK di dalam Blob dikenali dan diulang', async () => {
    let hitungan = 0;
    const res = await kirim({
      async request() {
        hitungan += 1;
        if (hitungan === 1) throw galatHttp(503, new Blob([JSON.stringify({ kode: 'UNGGAHAN_SIBUK' })]), { 'retry-after': '1' });
        return { status: 200, data: new Blob(['isi']) };
      },
    });
    assert.equal(hitungan, 2);
    assert.equal(res.status, 200);
  });

  it('badan bukan JSON dibiarkan sebagai Blob', async () => {
    const badan = new Blob(['<html>502</html>']);
    await assert.rejects(kirim({ async request() { throw galatHttp(502, badan); } }), (err) => err.response.data === badan);
  });
});

describe('tundaDenganSinyal', () => {
  it('selesai normal bila tidak dibatalkan dan langsung menolak saat dibatalkan', async (t) => {
    // Pewaktu tiruan: hanya majunya pewaktu atau pembatalan yang dapat menyelesaikan janji.
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const pantau = (janji) => {
      const hasil = { selesai: false, galat: undefined };
      janji.then(
        () => { hasil.selesai = true; },
        (galat) => { hasil.selesai = true; hasil.galat = galat; },
      );
      return hasil;
    };

    const biasa = pantau(tundaDenganSinyal(10));
    t.mock.timers.tick(9);
    await giliranBerikut();
    assert.equal(biasa.selesai, false);
    t.mock.timers.tick(1);
    await giliranBerikut();
    assert.deepEqual(biasa, { selesai: true, galat: undefined });

    const pengontrol = new AbortController();
    const batal = pantau(tundaDenganSinyal(5000, pengontrol.signal));
    pengontrol.abort();
    await giliranBerikut();
    assert.equal(batal.selesai, true, 'tidak berhenti saat dibatalkan');
    assert.equal(batal.galat.name, 'AbortError');
  });
});
