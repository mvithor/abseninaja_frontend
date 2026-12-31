// QueryClient aplikasi: semester kosong tidak diulang, galat lain tetap memakai ulangan bawaan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryObserver } from '@tanstack/react-query';
import { buatKlienKueri } from './klienKueri.js';
import { KODE_SEMESTER_KOSONG } from './semesterKosong.js';
import { adalahGalatDiharapkan } from './telemetri/galat.js';
import { buatResponseErrorInterceptor } from './axiosInterceptors.js';

const galatHttp = (status, data) => Object.assign(new Error(`Request failed with status code ${status}`), {
  isAxiosError: true, config: { url: '/api/v1/admin-sekolah/perizinan-siswa', headers: {} }, response: { status, data },
});
const semesterKosong = () => galatHttp(400, { message: 'Semester aktif belum diatur.', msg: 'Semester aktif belum diatur.', kode: KODE_SEMESTER_KOSONG });

const jalankanKueri = (klien, buatGalat, opsi = {}) => new Promise((selesai) => {
  let panggilan = 0;
  const pengamat = new QueryObserver(klien, {
    queryKey: ['uji', Math.random()],
    queryFn: async () => { panggilan += 1; throw buatGalat(); },
    retryDelay: 0,
    ...opsi,
  });
  const lepas = pengamat.subscribe((hasil) => {
    if (hasil.status === 'error') { lepas(); selesai({ panggilan, galat: hasil.error }); }
  });
});

test('buatKlienKueri: kueri semester kosong dipanggil sekali, tidak diulang', async () => {
  const klien = buatKlienKueri();
  const { panggilan, galat } = await jalankanKueri(klien, semesterKosong);
  assert.equal(panggilan, 1);
  assert.equal(galat.response.data.kode, KODE_SEMESTER_KOSONG);
  klien.clear();
});

test('buatKlienKueri: galat 500 tetap diulang seperti bawaan (1 + 3 ulangan)', async () => {
  const klien = buatKlienKueri();
  const { panggilan } = await jalankanKueri(klien, () => galatHttp(500, {}));
  assert.equal(panggilan, 4);
  klien.clear();
});

test('buatKlienKueri: retry milik kueri tetap menang atas bawaan', async () => {
  const klien = buatKlienKueri();
  for (const [retry, harapan] of [[false, 1], [0, 1], [1, 2]]) {
    const { panggilan } = await jalankanKueri(klien, () => galatHttp(500, {}), { retry });
    assert.equal(panggilan, harapan, `retry: ${retry}`);
  }
  klien.clear();
});

test('semester kosong: tidak dilaporkan ke telemetri dan tidak mengeluarkan sesi', async () => {
  assert.equal(adalahGalatDiharapkan(semesterKosong()), true);
  let keluar = 0;
  const pencegat = buatResponseErrorInterceptor({ forceLogout: () => { keluar += 1; }, getAccessToken: () => 't', logError: () => {} });
  await assert.rejects(pencegat(semesterKosong()));
  assert.equal(keluar, 0);
});
