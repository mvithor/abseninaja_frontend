import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KEADAAN_AWAL_POTRET,
  PESAN_TUNGGU_POTRET,
  kunciSimpanEdit,
  langkahPotretFormEdit,
  normalkanIdPotret,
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

  it('id berganti tanpa lepas komponen: potret lama dibuang, cache id baru tidak dipakai, menunggu data segar id baru', () => {
    const { aksi, keadaan } = jalankan([
      masukan({ data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }),
      masukan({ idSaatIni: 'p2', data: { id: 'p2' }, dataId: 'p2', jumlahPembaruanData: 5 }),
      masukan({ idSaatIni: 'p2', data: { id: 'p2' }, dataId: 'p2', fetchStatus: 'fetching', jumlahPembaruanData: 5 }),
      masukan({ idSaatIni: 'p2', data: { id: 'p2' }, dataId: 'p2', jumlahPembaruanData: 6 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'ambil', 'buang', 'tunggu', 'ambil']);
    assert.equal(keadaan.idPotret, 'p2');
    assert.equal(keadaan.versiPotret, 2);
  });

  it('urutan p1 -> p2 (belum selesai) -> p1 membuang potret lama dan menaikkan versi potret baru (M-A)', () => {
    const s1 = langkahPotretFormEdit(
      KEADAAN_AWAL_POTRET,
      masukan({ data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
    );
    const s2 = langkahPotretFormEdit(s1.keadaan, masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }));
    assert.equal(s2.aksi, 'ambil');
    assert.equal(s2.keadaan.idPotret, 'p1');
    assert.equal(s2.keadaan.versiPotret, 1);

    // Pindah ke p2 yang masih memuat atau gagal (500): potret p1 wajib langsung dibuang.
    const s3 = langkahPotretFormEdit(
      s2.keadaan,
      masukan({ idSaatIni: 'p2', data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
    );
    assert.equal(s3.aksi, 'buang');
    assert.equal(s3.keadaan.idPotret, null);
    assert.equal(s3.keadaan.versiPotret, 1);

    const s4 = langkahPotretFormEdit(
      s3.keadaan,
      masukan({ idSaatIni: 'p2', data: undefined, status: 'error', fetchStatus: 'idle', jumlahPembaruanData: 0 }),
    );
    assert.equal(s4.aksi, 'tunggu');
    assert.equal(s4.keadaan.idPotret, null);

    // Kembali ke p1: cache lama (jumlah 1) tidak pernah dipakai.
    const s5 = langkahPotretFormEdit(s4.keadaan, masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }));
    assert.equal(s5.aksi, 'tunggu');
    assert.equal(s5.keadaan.idPotret, null);

    // Refetch p1 gagal: tetap menunggu/galat, tidak memakai LAMA.
    const s6 = langkahPotretFormEdit(
      s5.keadaan,
      masukan({ data: LAMA, dataId: 'p1', status: 'error', fetchStatus: 'idle', jumlahPembaruanData: 1 }),
    );
    assert.equal(s6.aksi, 'tunggu');
    assert.equal(s6.keadaan.idPotret, null);

    // Refetch p1 selesai dengan BARU: potret baru diambil dengan versi berbeda (2 != 1).
    const s7 = langkahPotretFormEdit(s6.keadaan, masukan({ data: BARU, dataId: 'p1', jumlahPembaruanData: 2 }));
    assert.equal(s7.aksi, 'ambil');
    assert.equal(s7.keadaan.idPotret, 'p1');
    assert.equal(s7.keadaan.versiPotret, 2);

    // Selama id tetap p1, refetch susulan tidak mengubah versi maupun memicu ambil ulang.
    const s8 = langkahPotretFormEdit(s7.keadaan, masukan({ data: BARU, dataId: 'p1', jumlahPembaruanData: 3 }));
    assert.equal(s8.aksi, 'tunggu');
    assert.equal(s8.keadaan.versiPotret, 2);
  });

  it('pindah dari p1 ke p2 yang memiliki simpanan berjalan tetap membuang potret lama (M-A)', () => {
    const { aksi, keadaan } = jalankan([
      masukan({ data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }),
      masukan({
        idSaatIni: 'p2',
        data: { id: 'p2' },
        dataId: 'p2',
        jumlahPembaruanData: 2,
        adaSimpananBerjalan: true,
      }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'ambil', 'buang']);
    assert.equal(keadaan.idPotret, null);
    assert.equal(keadaan.menungguSimpanan, true);
  });

  it('id menjadi kosong sesudah potret diambil membuang potret lama', () => {
    const { aksi, keadaan } = jalankan([
      masukan({ data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
      masukan({ data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }),
      masukan({ idSaatIni: '', data: LAMA, dataId: 'p1', jumlahPembaruanData: 1 }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'ambil', 'buang']);
    assert.equal(keadaan.idPotret, null);
    assert.equal(keadaan.versiPotret, 1);
  });

  it('id kosong tidak pernah mengambil', () => {
    const hasil = langkahPotretFormEdit(KEADAAN_AWAL_POTRET, masukan({ idSaatIni: ' ', data: LAMA, jumlahPembaruanData: 9 }));
    assert.equal(hasil.aksi, 'tunggu');
  });
});

describe('perbandingan UUID dan galat potret tidak valid (M-B)', () => {
  const UUID_BESAR = '550E8400-E29B-41D4-A716-446655440000';
  const UUID_KECIL = '550e8400-e29b-41d4-a716-446655440000';
  const UUID_LAIN = '550e8400-e29b-41d4-a716-446655440001';

  it('perbandingan UUID tidak peka huruf besar/kecil, sedangkan non-UUID tetap peka huruf', () => {
    assert.equal(normalkanIdPotret(UUID_BESAR), UUID_KECIL);
    assert.equal(normalkanIdPotret(` ${UUID_BESAR} `), UUID_KECIL);
    assert.equal(normalkanIdPotret('P1'), 'P1');
    assert.deepEqual(kunciSimpanEdit('ekskul', UUID_BESAR), kunciSimpanEdit('ekskul', UUID_KECIL));

    const { aksi, keadaan } = jalankan([
      masukan({
        idSaatIni: UUID_BESAR,
        data: undefined,
        status: 'pending',
        fetchStatus: 'fetching',
        jumlahPembaruanData: 0,
      }),
      masukan({
        idSaatIni: UUID_BESAR,
        data: { id: UUID_KECIL, nama_ekskul: 'Pramuka' },
        dataId: UUID_KECIL,
        jumlahPembaruanData: 1,
      }),
      // Huruf besar/kecil berubah pada UUID yang sama: isian pengguna tetap utuh.
      masukan({
        idSaatIni: UUID_KECIL,
        data: { id: UUID_KECIL, nama_ekskul: 'Diubah' },
        dataId: UUID_KECIL,
        jumlahPembaruanData: 2,
      }),
    ]);
    assert.deepEqual(aksi, ['tunggu', 'ambil', 'tunggu']);
    assert.equal(keadaan.idPotret, UUID_KECIL);
    assert.equal(keadaan.versiPotret, 1);
    assert.equal(keadaan.potretGagal, false);
  });

  it('kueri sukses dan segar dengan data kosong atau id tidak cocok menjadi galat, lalu pulih lewat Coba Lagi', () => {
    const s1 = langkahPotretFormEdit(
      KEADAAN_AWAL_POTRET,
      masukan({ idSaatIni: UUID_BESAR, data: undefined, status: 'pending', fetchStatus: 'fetching', jumlahPembaruanData: 0 }),
    );
    // Respons 200 dengan data null
    const s2 = langkahPotretFormEdit(
      s1.keadaan,
      masukan({ idSaatIni: UUID_BESAR, data: null, dataId: undefined, status: 'success', fetchStatus: 'idle', jumlahPembaruanData: 1 }),
    );
    assert.equal(s2.aksi, 'tunggu');
    assert.equal(s2.keadaan.potretGagal, true);
    assert.equal(
      statusTungguPotret({
        adaPotret: false,
        adaSimpananBerjalan: false,
        fetchStatus: 'idle',
        status: 'success',
        gagalPotret: s2.keadaan.potretGagal,
      }),
      'galat',
    );

    // Pengguna menekan Coba Lagi -> sedang memuat ulang
    const s3 = langkahPotretFormEdit(
      s2.keadaan,
      masukan({ idSaatIni: UUID_BESAR, data: null, dataId: undefined, status: 'success', fetchStatus: 'fetching', jumlahPembaruanData: 1 }),
    );
    assert.equal(s3.keadaan.potretGagal, false);
    assert.equal(
      statusTungguPotret({
        adaPotret: false,
        adaSimpananBerjalan: false,
        fetchStatus: 'fetching',
        status: 'success',
        gagalPotret: s3.keadaan.potretGagal,
      }),
      'memuat',
    );

    // Respons 200 dengan id tidak cocok
    const s4 = langkahPotretFormEdit(
      s3.keadaan,
      masukan({ idSaatIni: UUID_BESAR, data: { id: UUID_LAIN }, dataId: UUID_LAIN, status: 'success', fetchStatus: 'idle', jumlahPembaruanData: 2 }),
    );
    assert.equal(s4.aksi, 'tunggu');
    assert.equal(s4.keadaan.potretGagal, true);
    assert.equal(
      statusTungguPotret({
        adaPotret: false,
        adaSimpananBerjalan: false,
        fetchStatus: 'idle',
        status: 'success',
        gagalPotret: s4.keadaan.potretGagal,
      }),
      'galat',
    );

    // Coba Lagi berikutnya mengembalikan data valid -> berhasil diambil
    const s5 = langkahPotretFormEdit(
      s4.keadaan,
      masukan({ idSaatIni: UUID_BESAR, data: { id: UUID_KECIL }, dataId: UUID_KECIL, status: 'success', fetchStatus: 'idle', jumlahPembaruanData: 3 }),
    );
    assert.equal(s5.aksi, 'ambil');
    assert.equal(s5.keadaan.potretGagal, false);
    assert.equal(s5.keadaan.idPotret, UUID_KECIL);
  });

  it('cache basi dengan data kosong sebelum refetch segar selesai tidak langsung menandai galat', () => {
    const s1 = langkahPotretFormEdit(
      KEADAAN_AWAL_POTRET,
      masukan({ data: null, dataId: undefined, status: 'success', fetchStatus: 'idle', jumlahPembaruanData: 2 }),
    );
    assert.equal(s1.aksi, 'tunggu');
    assert.equal(s1.keadaan.potretGagal, false);
    assert.equal(
      statusTungguPotret({
        adaPotret: false,
        adaSimpananBerjalan: false,
        fetchStatus: 'idle',
        status: 'success',
        gagalPotret: s1.keadaan.potretGagal,
      }),
      'memuat',
    );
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
    assert.equal(statusTungguPotret({ fetchStatus: 'idle', status: 'success', gagalPotret: true }), 'galat');
    assert.equal(statusTungguPotret({ fetchStatus: 'fetching', status: 'success', gagalPotret: true }), 'memuat');
    assert.equal(statusTungguPotret({ fetchStatus: 'paused', status: 'success', gagalPotret: true }), 'luring');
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
