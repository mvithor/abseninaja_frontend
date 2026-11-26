import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KEADAAN_AWAL_POTRET,
  PESAN_TUNGGU_POTRET,
  kunciSimpanEdit,
  langkahPotretFormEdit,
  statusTungguPotret,
} from './potretFormEdit.js';

/** Menjalankan urutan masukan seperti efek `usePotretFormEdit`, mengembalikan aksi tiap langkah. */
const jalankan = (urutan, keadaanAwal = KEADAAN_AWAL_POTRET) => {
  let keadaan = keadaanAwal;
  const aksi = [];
  for (const masukan of urutan) {
    const hasil = langkahPotretFormEdit(keadaan, masukan);
    keadaan = hasil.keadaan;
    aksi.push(hasil.aksi);
  }
  return { aksi, keadaan };
};

const LAMA = { id: 'p1', nama_prestasi: 'Lomba Lama', anggota: [{ siswa_id: 'a1' }] };
const BARU = {
  id: 'p1',
  nama_prestasi: 'Diubah admin lain',
  anggota: [{ siswa_id: 'a1' }, { siswa_id: 'y8' }],
};

const masukan = (lain) => ({
  idSaatIni: 'p1',
  status: 'success',
  fetchStatus: 'idle',
  adaSimpananBerjalan: false,
  ...lain,
});

describe('langkahPotretFormEdit: tidak pernah mengisi form dari cache basi (H-1)', () => {
  it('cache lama tersaji seketika saat dipasang: menunggu, lalu mengambil data hasil refetch', () => {
    const { aksi } = jalankan([
      // Render pertama: cache berisi data lama (jumlah pembaruan 3), refetch belum mulai.
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 3 }),
      // Refetch berjalan.
      masukan({ data: LAMA, dataId: 'p1', fetchStatus: 'fetching', jumlahPembaruanData: 3 }),
      // Refetch selesai membawa data baru.
      masukan({ data: BARU, dataId: 'p1', jumlahPembaruanData: 4 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'tunggu', 'ambil']);
  });

  it('tanpa cache: mengambil sesudah data pertama tiba', () => {
    const { aksi } = jalankan([
      masukan({ data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'ambil']);
  });

  it('refetch sesudah dipasang gagal: cache lama tidak dipakai', () => {
    const { aksi } = jalankan([
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 2 }),
      masukan({ data: LAMA, dataId: 'p1', status: 'error', jumlahPembaruanData: 2 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'tunggu']);
  });

  it('status error dengan data dari kunjungan lama tetap ditolak walau jumlah pembaruan naik karena galat', () => {
    const { aksi } = jalankan([
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 2 }),
      masukan({ data: LAMA, dataId: 'p1', status: 'error', fetchStatus: 'idle', jumlahPembaruanData: 3 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'tunggu']);
  });

  it('luring (fetchStatus paused): menunggu, tidak memakai cache', () => {
    const { aksi } = jalankan([
      masukan({ data: LAMA, dataId: 'p1', fetchStatus: 'paused', jumlahPembaruanData: 2 }),
      masukan({ data: LAMA, dataId: 'p1', fetchStatus: 'paused', jumlahPembaruanData: 2 }),
      masukan({ data: BARU, dataId: 'p1', jumlahPembaruanData: 3 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'tunggu', 'ambil']);
  });

  it('data milik id lain tidak dipakai', () => {
    const { aksi } = jalankan([
      masukan({ data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
      masukan({ data: { id: 'p9' }, dataId: 'p9', jumlahPembaruanData: 1 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'tunggu']);
  });
});

describe('langkahPotretFormEdit: sekali per id (H1 putaran sebelumnya, mutan M3)', () => {
  it('sesudah mengambil, refetch dan muat ulang tidak pernah mengambil lagi untuk id yang sama', () => {
    const { aksi, keadaan } = jalankan([
      masukan({ data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }),
      masukan({ data: LAMA, dataId: 'p1', fetchStatus: 'fetching', jumlahPembaruanData: 1 }),
      masukan({ data: BARU, dataId: 'p1', jumlahPembaruanData: 2 }),
      masukan({ data: BARU, dataId: 'p1', jumlahPembaruanData: 3 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'ambil', 'tunggu', 'tunggu', 'tunggu']);
    assert.equal(keadaan.idPotret, 'p1');
  });

  it('mencatat id potret pada keadaan hasil langkah ambil', () => {
    const awal = langkahPotretFormEdit(
      KEADAAN_AWAL_POTRET,
      masukan({ data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
    );
    assert.equal(awal.aksi, 'tunggu');
    const hasil = langkahPotretFormEdit(awal.keadaan, masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }));
    assert.equal(hasil.aksi, 'ambil');
    assert.equal(hasil.keadaan.idPotret, 'p1');
    const ulang = langkahPotretFormEdit(hasil.keadaan, masukan({ data: BARU, dataId: 'p1', jumlahPembaruanData: 2 }));
    assert.equal(ulang.aksi, 'tunggu');
  });

  it('id berganti tanpa lepas komponen: cache id baru tidak dipakai, menunggu data segar id baru', () => {
    const { aksi } = jalankan([
      masukan({ data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }),
      masukan({ idSaatIni: 'p2', data: { id: 'p2' }, dataId: 'p2', jumlahPembaruanData: 5 }),
      masukan({ idSaatIni: 'p2', data: { id: 'p2' }, dataId: 'p2', fetchStatus: 'fetching', jumlahPembaruanData: 5 }),
      masukan({ idSaatIni: 'p2', data: { id: 'p2' }, dataId: 'p2', jumlahPembaruanData: 6 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'ambil', 'tunggu', 'tunggu', 'ambil']);
  });

  it('id kosong tidak pernah mengambil', () => {
    const hasil = langkahPotretFormEdit(KEADAAN_AWAL_POTRET, masukan({ idSaatIni: ' ', data: LAMA, jumlahPembaruanData: 9 }));
    assert.equal(hasil.aksi, 'tunggu');
  });
});

describe('langkahPotretFormEdit: simpanan dari kunjungan sebelumnya masih berjalan (H-1 skenario 1)', () => {
  it('menunggu simpanan selesai, meminta muat ulang, dan hanya mengambil data sesudahnya', () => {
    const { aksi } = jalankan([
      // Dibuka lagi saat PUT sebelumnya belum dijawab; refetch membawa data lama.
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1, adaSimpananBerjalan: true }),
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 2, adaSimpananBerjalan: true }),
      // PUT selesai: data yang ada (2) bisa jadi lama, jadi minta muat ulang.
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 2 }),
      masukan({ data: LAMA, dataId: 'p1', fetchStatus: 'fetching', jumlahPembaruanData: 2 }),
      masukan({ data: BARU, dataId: 'p1', jumlahPembaruanData: 3 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'tunggu', 'muatUlang', 'tunggu', 'ambil']);
  });

  it('pembaruan yang tiba di render yang sama dengan selesainya simpanan tidak dihitung segar', () => {
    const { aksi } = jalankan([
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1, adaSimpananBerjalan: true }),
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 4 }),
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 4 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'muatUlang', 'tunggu']);
  });
});

describe('statusTungguPotret dan kunciSimpanEdit', () => {
  it('memprioritaskan simpanan berjalan, lalu luring, galat, dan memuat', () => {
    assert.equal(statusTungguPotret({ adaPotret: true, fetchStatus: 'paused' }), 'siap');
    assert.equal(statusTungguPotret({ adaSimpananBerjalan: true, fetchStatus: 'paused' }), 'simpananBerjalan');
    assert.equal(statusTungguPotret({ fetchStatus: 'paused', status: 'success' }), 'luring');
    assert.equal(statusTungguPotret({ fetchStatus: 'idle', status: 'error' }), 'galat');
    assert.equal(statusTungguPotret({ fetchStatus: 'fetching', status: 'error' }), 'memuat');
    assert.equal(statusTungguPotret({ fetchStatus: 'idle', status: 'success' }), 'memuat');
  });

  it('pesan tunggu memakai teks Indonesia tanpa kata ganti orang kedua', () => {
    for (const pesan of Object.values(PESAN_TUNGGU_POTRET)) {
      assert.ok(pesan.length > 0);
      assert.doesNotMatch(pesan, /\bAnda\b/);
    }
  });

  it('kunci simpan sama untuk layar dan pembungkusnya, berbeda antar id', () => {
    assert.deepEqual(kunciSimpanEdit('PrestasiSiswa', 'p1'), ['simpan-edit', 'PrestasiSiswa', 'p1']);
    assert.deepEqual(kunciSimpanEdit('PrestasiSiswa', 7), kunciSimpanEdit('PrestasiSiswa', '7'));
    assert.notDeepEqual(kunciSimpanEdit('ekskul', 'p1'), kunciSimpanEdit('ekskul', 'p2'));
  });
});
