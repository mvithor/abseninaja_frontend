// Wilayah bertingkat menurut backend komit 00a2eb2 (`wilayah-routes.js`, `skema.js`, `data.js`).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  TINGKAT_WILAYAH,
  badanWilayah,
  keadaanDaftarWilayah,
  opsiKueriWilayah,
  opsiPilihanWilayah,
  pilihWilayah,
  wilayahDariIdentitas,
} from './wilayahSekolah.js';

const penuh = () => ({
  provinsi: { kode: '11', nama: 'Aceh' },
  kabupaten_kota: { kode: '11.01', nama: 'Aceh Selatan' },
  kecamatan: { kode: '11.01.01', nama: 'Bakongan' },
  kelurahan_desa: { kode: '11.01.01.2001', nama: 'Keude Bakongan' },
});

describe('wilayah tersimpan', () => {
  it('kode tersimpan tampil dengan namanya; kode tanpa nama referensi tetap terpilih', () => {
    const hasil = wilayahDariIdentitas({
      provinsi: { kode: '11', nama: null },
      kabupaten_kota: { kode: null, nama: null },
    });
    assert.deepEqual(hasil.provinsi, { kode: '11', nama: '11' });
    assert.equal(hasil.kabupaten_kota, null);
    assert.equal(hasil.kelurahan_desa, null);
  });

  it('pilihan tersimpan ikut menjadi opsi walau daftar belum datang atau tidak memuatnya', () => {
    const terpilih = { kode: '11', nama: 'Aceh' };
    assert.deepEqual(opsiPilihanWilayah(undefined, terpilih), [terpilih]);
    assert.deepEqual(opsiPilihanWilayah([{ kode: '12', nama: 'Sumut' }], terpilih).map((o) => o.kode), ['11', '12']);
    assert.deepEqual(opsiPilihanWilayah([terpilih], terpilih).map((o) => o.kode), ['11']);
    assert.deepEqual(opsiPilihanWilayah(undefined, null), []);
  });
});

describe('pilihWilayah', () => {
  it('mengganti induk mengosongkan seluruh turunannya', () => {
    const hasil = pilihWilayah(penuh(), 'kabupaten_kota', { kode: '11.02', nama: 'Aceh Tenggara', jenis: 'x' });
    assert.equal(hasil.provinsi.kode, '11');
    assert.deepEqual(hasil.kabupaten_kota, { kode: '11.02', nama: 'Aceh Tenggara' });
    assert.equal(hasil.kecamatan, null);
    assert.equal(hasil.kelurahan_desa, null);
  });

  it('mengosongkan provinsi mengosongkan semuanya', () => {
    assert.deepEqual(Object.values(pilihWilayah(penuh(), 'provinsi', null)), [null, null, null, null]);
  });

  it('memilih ulang nilai yang sama tidak menghapus turunan', () => {
    const awal = penuh();
    assert.equal(pilihWilayah(awal, 'provinsi', { kode: '11', nama: 'Aceh' }), awal);
  });

  it('badan kiriman selalu empat kunci', () => {
    assert.deepEqual(badanWilayah(pilihWilayah(penuh(), 'kecamatan', null)), {
      provinsi_kode: '11', kabupaten_kota_kode: '11.01', kecamatan_kode: null, kelurahan_desa_kode: null,
    });
  });
});

describe('opsiKueriWilayah', () => {
  const klien = (catatan) => ({
    get: async (url, config) => {
      catatan.push([url, config]);
      return { data: { data: [{ kode: '11.01', nama: 'A' }] } };
    },
  });

  it('alamat dan parameter persis seperti rute server', async () => {
    const catatan = [];
    const kasus = [
      ['provinsi', null, '/api/v1/admin-sekolah/wilayah/provinsi', undefined],
      ['kabupaten_kota', '11', '/api/v1/admin-sekolah/wilayah/kabupaten-kota', { provinsi: '11' }],
      ['kecamatan', '11.01', '/api/v1/admin-sekolah/wilayah/kecamatan', { kabupaten_kota: '11.01' }],
      ['kelurahan_desa', '11.01.01', '/api/v1/admin-sekolah/wilayah/desa-kelurahan', { kecamatan: '11.01.01' }],
    ];
    for (const [tingkat, induk, url, params] of kasus) {
      await opsiKueriWilayah(klien(catatan), tingkat, induk).queryFn({});
      const [urlKirim, config] = catatan.at(-1);
      assert.equal(urlKirim, url);
      assert.deepEqual(config.params, params);
      assert.equal(config.headers, undefined, 'daftar biasa boleh memakai cache peramban');
    }
    assert.equal(TINGKAT_WILAYAH.length, 4);
  });

  it('tanpa kode induk tidak ada permintaan', () => {
    assert.equal(opsiKueriWilayah(klien([]), 'kecamatan', null).enabled, false);
    assert.equal(opsiKueriWilayah(klien([]), 'provinsi', null).enabled, true);
  });

  it('muat ulang atas permintaan pengguna melewati cache peramban sehari', async () => {
    const catatan = [];
    await opsiKueriWilayah(klien(catatan), 'provinsi', null, { segarkan: () => true }).queryFn({});
    assert.deepEqual(catatan[0][1].headers, { 'Cache-Control': 'no-cache' });
  });

  it('jawaban lambat untuk induk lama tidak menimpa daftar induk baru', async () => {
    const selesai = {};
    const lambat = {
      get: (_url, { params }) => new Promise((resolve) => {
        selesai[params.provinsi] = () => resolve({ data: { data: [{ kode: `${params.provinsi}.01`, nama: params.provinsi }] } });
      }),
    };
    const qc = new QueryClient();
    const pengamat = new QueryObserver(qc, opsiKueriWilayah(lambat, 'kabupaten_kota', '11'));
    const lepas = pengamat.subscribe(() => {});
    pengamat.setOptions(opsiKueriWilayah(lambat, 'kabupaten_kota', '12'));
    selesai['12']();
    await new Promise((r) => setTimeout(r, 0));
    selesai['11']?.();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(pengamat.getCurrentResult().data, [{ kode: '12.01', nama: '12' }]);
    lepas();
    qc.clear();
  });

  it('badan yang bukan daftar ditolak', async () => {
    for (const badan of ['<html>', { data: {} }, { data: [{ nama: 'tanpa kode' }] }]) {
      const opsi = opsiKueriWilayah({ get: async () => ({ data: badan }) }, 'provinsi', null);
      await assert.rejects(opsi.queryFn({}), { pesanPengguna: /Daftar wilayah/ });
    }
  });
});

describe('keadaanDaftarWilayah', () => {
  it('muat ulang daftar kosong yang gagal atau luring tidak tertutup pesan belum diimpor', () => {
    const dasar = { tingkat: 'provinsi', data: [] };
    const galat = keadaanDaftarWilayah({
      ...dasar, fetchStatus: 'idle', isError: true, galat: { pesanPengguna: 'Daftar wilayah tidak dapat dibaca.' },
    });
    assert.deepEqual([galat.jenis, galat.pesan], ['galat', 'Daftar wilayah tidak dapat dibaca.']);
    assert.equal(keadaanDaftarWilayah({ ...dasar, fetchStatus: 'paused' }).jenis, 'luring');
    assert.equal(keadaanDaftarWilayah({ ...dasar, fetchStatus: 'fetching' }).jenis, 'memuat');
    assert.equal(keadaanDaftarWilayah({ ...dasar, fetchStatus: 'idle' }).jenis, 'kosong');
  });

  it('turunan nonaktif sampai induk dipilih', () => {
    const hasil = keadaanDaftarWilayah({ tingkat: 'kecamatan', kodeInduk: null });
    assert.equal(hasil.nonaktif, true);
    assert.match(hasil.pesan, /Pilih Kabupaten atau Kota/);
  });

  it('provinsi kosong berarti daftar belum diimpor', () => {
    const hasil = keadaanDaftarWilayah({ tingkat: 'provinsi', data: [] });
    assert.equal(hasil.jenis, 'kosong');
    assert.match(hasil.pesan, /belum diimpor/);
  });

  it('daftar turunan kosong juga dinyatakan jelas', () => {
    const hasil = keadaanDaftarWilayah({ tingkat: 'kecamatan', kodeInduk: '11.01', data: [] });
    assert.equal(hasil.jenis, 'kosong');
    assert.match(hasil.pesan, /belum tersedia/);
  });

  it('memuat, luring, dan galat dibedakan; galat memakai pesan yang aman', () => {
    assert.equal(keadaanDaftarWilayah({ tingkat: 'provinsi', fetchStatus: 'fetching' }).jenis, 'memuat');
    assert.equal(keadaanDaftarWilayah({ tingkat: 'provinsi', fetchStatus: 'paused' }).jenis, 'luring');
    const galat = keadaanDaftarWilayah({
      tingkat: 'provinsi', fetchStatus: 'idle', isError: true, galat: { pesanPengguna: 'Daftar wilayah tidak dapat dibaca.' },
    });
    assert.equal(galat.jenis, 'galat');
    assert.equal(galat.pesan, 'Daftar wilayah tidak dapat dibaca.');
  });

  it('daftar yang sudah ada tetap dipakai walau pemuatan ulang gagal', () => {
    const hasil = keadaanDaftarWilayah({ tingkat: 'provinsi', data: [{ kode: '11' }], isError: true });
    assert.equal(hasil.jenis, 'siap');
    assert.equal(hasil.nonaktif, false);
  });
});
