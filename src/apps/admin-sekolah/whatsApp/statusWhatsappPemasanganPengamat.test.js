import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  QUERY_KEY_WHATSAPP_STATUS,
  buatOpsiKueriStatusWhatsapp,
  normalisasiResponsSesiWhatsapp,
} from './statusWhatsapp.js';

/**
 * Uji perilaku RUNTIME TanStack Query (tanpa DOM): setiap `pasang` meniru satu komponen baru yang memanggil
 * `useStatusWhatsapp` (sidebar, header dasbor, halaman wali murid, dst.) dengan opsi dari `buatOpsiKueriStatusWhatsapp`,
 * persis seperti hook, termasuk membaca galat yang sudah tersimpan di cache.
 */
const buatKlien = () => new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });

const galatJaringan = Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const galatHttp = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });
const galatNonaktif = () => galatHttp(503, { kode: 'WHATSAPP_NONAKTIF', msg: 'Layanan WhatsApp tidak resmi sedang dinonaktifkan.' });

const buatPenghitung = (perilaku) => {
  const penghitung = { jumlah: 0 };
  penghitung.fetchFn = async () => {
    penghitung.jumlah += 1;
    return perilaku(penghitung.jumlah);
  };
  return penghitung;
};

const tungguSelesai = async (pengamat) => {
  for (let i = 0; i < 200; i += 1) {
    if (pengamat.getCurrentResult().fetchStatus === 'idle') return;
    await new Promise((resolve) => { setTimeout(resolve, 1); });
  }
  throw new Error('pengamat tidak selesai mengambil data');
};

const pasang = async (klien, fetchFn, pasangan) => {
  const galatTersimpan = klien.getQueryState(QUERY_KEY_WHATSAPP_STATUS)?.error;
  // retryDelay 0 hanya mempercepat uji; keputusan ulang tetap dari `retry` bawaan opsi.
  const pengamat = new QueryObserver(klien, {
    ...buatOpsiKueriStatusWhatsapp({ queryFn: fetchFn, galatTersimpan }),
    retryDelay: 0,
  });
  pasangan.push(pengamat.subscribe(() => {}));
  await tungguSelesai(pengamat);
  return pengamat;
};

const jalankan = async (perilaku, aksi) => {
  const klien = buatKlien();
  const penghitung = buatPenghitung(perilaku);
  const lepas = [];
  try {
    await aksi({ klien, penghitung, pasang: () => pasang(klien, penghitung.fetchFn, lepas) });
  } finally {
    lepas.forEach((fn) => fn());
    klien.clear();
  }
};

test('galat jaringan tanpa response: 3 pemasangan pengamat berurutan hanya menghasilkan 1 permintaan', async () => {
  await jalankan(() => { throw galatJaringan; }, async ({ penghitung, pasang }) => {
    const pertama = await pasang();
    assert.equal(pertama.getCurrentResult().isError, true);
    await pasang();
    await pasang();
    assert.equal(penghitung.jumlah, 1);
  });
});

test('503 WHATSAPP_NONAKTIF: 3 pemasangan pengamat berurutan hanya menghasilkan 1 permintaan, status tetap galat', async () => {
  await jalankan(() => { throw galatNonaktif(); }, async ({ penghitung, pasang }) => {
    await pasang();
    await pasang();
    const ketiga = await pasang();
    assert.equal(penghitung.jumlah, 1);
    assert.equal(ketiga.getCurrentResult().isError, true);
    assert.equal(ketiga.getCurrentResult().error.response.status, 503);
  });
});

test('invalidateQueries pada kunci status WhatsApp tetap mengambil ulang sekali setelah 503 atau galat jaringan', async () => {
  for (const galat of [galatNonaktif(), galatJaringan]) {
    await jalankan(() => { throw galat; }, async ({ klien, penghitung, pasang }) => {
      await pasang();
      await pasang();
      assert.equal(penghitung.jumlah, 1);
      await klien.invalidateQueries({ queryKey: QUERY_KEY_WHATSAPP_STATUS });
      assert.equal(penghitung.jumlah, 2);
    });
  }
});

test('kontrol positif: respons sukses dengan staleTime 60 detik tidak diambil ulang pada pemasangan kedua', async () => {
  await jalankan(() => normalisasiResponsSesiWhatsapp({ data: [{ status: 'connected' }] }), async ({ klien, penghitung, pasang }) => {
    const pertama = await pasang();
    assert.equal(pertama.getCurrentResult().data.data[0].status, 'connected');
    await pasang();
    await pasang();
    assert.equal(penghitung.jumlah, 1);
    await klien.invalidateQueries({ queryKey: QUERY_KEY_WHATSAPP_STATUS });
    assert.equal(penghitung.jumlah, 2);
  });
});

test('kontrol positif: 4xx lain tidak diulang otomatis, tetapi pengamat baru tetap memicu ulang', async () => {
  for (const status of [403, 404]) {
    await jalankan(() => { throw galatHttp(status, { msg: 'Ditolak' }); }, async ({ penghitung, pasang }) => {
      await pasang();
      assert.equal(penghitung.jumlah, 1, `${status}: tanpa ulang otomatis`);
      await pasang();
      assert.equal(penghitung.jumlah, 2, `${status}: pengamat baru memicu ulang`);
    });
  }
});

test('kontrol positif: 5xx non-WHATSAPP_NONAKTIF diulang sekali otomatis dan pengamat baru tetap memicu ulang', async () => {
  const kasus = [galatHttp(500, { msg: 'Galat' }), galatHttp(503, { kode: 'LAIN' })];
  for (const galat of kasus) {
    await jalankan(() => { throw galat; }, async ({ penghitung, pasang }) => {
      await pasang();
      assert.equal(penghitung.jumlah, 2, 'satu permintaan awal ditambah satu ulangan');
      await pasang();
      assert.equal(penghitung.jumlah, 4, 'pengamat baru memicu permintaan awal dan ulangannya lagi');
    });
  }
});
