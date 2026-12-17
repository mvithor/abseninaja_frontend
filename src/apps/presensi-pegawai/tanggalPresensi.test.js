// `tanggal` pada POST masuk dan pulang (operasional.MD backend 38.2): tanggal hari yang sedang tampil, dari jawaban server.
// Server sebelum aturan itu menolak bidang tak dikenal dengan 400 MASUKAN_TIDAK_SAH (badan `unknown(false)`), dan
// jawaban hari-ini tidak menandai dukungannya, jadi dipakai jalan mundur satu kali tanpa `tanggal`.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { presensiMasuk, presensiPulang, teksGalatPresensi } from './alurPresensi.js';
import { bacaGalat, kunciHariIni } from './apiPresensiPegawai.js';
import { cariNama, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

// Sengaja bukan tanggal perangkat: yang dikirim hanya tanggal dari jawaban server.
const TANGGAL = '2026-01-05';
const HARI = {
  tanggal: TANGGAL, zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:00:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [],
  lokasi_sekolah_diatur: true, boleh_pulang: true, waktu_server: '2026-01-05T00:00:00Z',
};
const LOKASI = { lintang: -6.2, bujur: 106.8, akurasi: 9 };
const ALUR = [['Masuk', presensiMasuk], ['Pulang', presensiPulang]];
const PESAN_BERGANTI = 'Tanggal di sekolah sudah berganti, jadi presensi belum tercatat. '
  + 'Keadaan hari ini dimuat ulang; periksa dulu sebelum menekan tombol lagi.';

const galatHttp = (status, data) => Object.assign(new Error('http'), { response: { status, data, headers: {} } });
const badanDitolak = () => galatHttp(400, { msg: 'Parameter presensi tidak sah.', kode: 'MASUKAN_TIDAK_SAH' });
const berganti = () => galatHttp(409, {
  msg: 'Tanggal di sekolah sudah berganti. Muat ulang presensi lalu coba lagi.', kode: 'TANGGAL_BERUBAH',
});
const geoBaik = { getCurrentPosition: (ok) => ok({ coords: { latitude: -6.2, longitude: 106.8, accuracy: 9 } }) };
const geoDitolak = { getCurrentPosition: (_, gagal) => gagal({ code: 1 }) };

/** `jawab(badan, urutan)` mengembalikan galat untuk ditolak; selain itu permintaan diterima. */
const klienCatat = (jawab = () => null) => {
  const badan = [];
  return {
    badan,
    post: async (url, isi) => {
      badan.push(isi);
      const galat = jawab(isi, badan.length);
      if (galat) throw galat;
      return { data: { data: { ...HARI, keadaan: 'SUDAH_MASUK' } } };
    },
  };
};
const serverTanpaTanggal = (isi) => ('tanggal' in isi ? badanDitolak() : null);

describe('tanggal yang sedang tampil ikut terkirim', () => {
  for (const [nama, kirim] of ALUR) {
    it(`${nama}: dengan lokasi, lokasi ditolak, dan titik belum diatur`, async () => {
      for (const [geo, hariIni, harapan] of [
        [geoBaik, HARI, { ...LOKASI, tanggal: TANGGAL }],
        [geoDitolak, HARI, { tanggal: TANGGAL }],
        [geoBaik, { ...HARI, lokasi_sekolah_diatur: false }, { tanggal: TANGGAL }],
      ]) {
        const klien = klienCatat();
        await kirim({ klien, geo, hariIni });
        assert.deepEqual(klien.badan, [harapan]);
      }
    });

    it(`${nama}: server yang pasti belum mengenalnya, atau tanpa tanggal sah, tidak dikirimi`, async () => {
      for (const hariIni of [
        { ...HARI, lokasi_sekolah_diatur: undefined },
        { ...HARI, tanggal: undefined }, { ...HARI, tanggal: '' }, { ...HARI, tanggal: '2026-02-30' }, undefined,
      ]) {
        const klien = klienCatat();
        await kirim({ klien, geo: geoBaik, hariIni });
        assert.deepEqual(klien.badan, [LOKASI], JSON.stringify(hariIni));
      }
    });
  }
});

describe('server yang menolak `tanggal`: satu kali jalan mundur', () => {
  for (const [nama, kirim] of ALUR) {
    it(`${nama}: dikirim lagi tanpa tanggal, lokasi dan alasannya tetap`, async () => {
      const berlokasi = klienCatat(serverTanpaTanggal);
      const hasil = await kirim({ klien: berlokasi, geo: geoBaik, hariIni: HARI });
      assert.deepEqual(berlokasi.badan, [{ ...LOKASI, tanggal: TANGGAL }, LOKASI]);
      assert.equal(hasil.alasanTanpaLokasi, null);

      const tanpa = klienCatat(serverTanpaTanggal);
      assert.equal((await kirim({ klien: tanpa, geo: geoDitolak, hariIni: HARI })).alasanTanpaLokasi, 'DITOLAK');
      assert.deepEqual(tanpa.badan, [{ tanggal: TANGGAL }, {}]);
    });

    it(`${nama}: penolakan sesudah jalan mundur membawa keterangan lokasinya, tanpa percobaan ketiga`, async () => {
      const klien = klienCatat((isi) => serverTanpaTanggal(isi) ?? galatHttp(409, { kode: 'DI_LUAR_AREA' }));
      await assert.rejects(kirim({ klien, geo: geoBaik, hariIni: HARI }), (g) => {
        assert.deepEqual(g.lokasi, { alasan: null, akurasi: 9 });
        return g.response.data.kode === 'DI_LUAR_AREA';
      });
      assert.equal(klien.badan.length, 2);

      const selaluTolak = klienCatat(badanDitolak);
      await assert.rejects(kirim({ klien: selaluTolak, geo: geoBaik, hariIni: HARI }), (g) => g.response.status === 400);
      assert.equal(selaluTolak.badan.length, 2);
    });

    it(`${nama}: 400 lain tidak diulang, dan sesi yang berganti tidak mengirim ulang`, async () => {
      const lain = klienCatat(() => galatHttp(400, {}));
      await assert.rejects(kirim({ klien: lain, geo: geoBaik, hariIni: HARI }));
      assert.equal(lain.badan.length, 1);

      let sah = true;
      const klien = klienCatat(() => { sah = false; return badanDitolak(); });
      await assert.rejects(kirim({ klien, geo: geoBaik, hariIni: HARI, masihSah: () => sah }), (g) => !g.response);
      assert.equal(klien.badan.length, 1);
    });
  }
});

describe('409 TANGGAL_BERUBAH', () => {
  for (const [nama, kirim] of ALUR) {
    it(`${nama}: tidak dikirim ulang, dengan pesan yang menjelaskan`, async () => {
      const klien = klienCatat(berganti);
      let galat;
      await kirim({ klien, geo: geoBaik, hariIni: HARI }).catch((g) => { galat = g; });
      assert.equal(klien.badan.length, 1);
      const teks = teksGalatPresensi(galat, bacaGalat(galat), false);
      assert.equal(teks, PESAN_BERGANTI);
      assert.doesNotMatch(teks, /\bAnda\b|—/i);
    });
  }
});

describe('layar saat tanggal sudah berganti', () => {
  let m;
  const klien = [];
  before(async () => {
    m = await muatModulUji(
      {
        hariIni: 'src/views/apps/presensi-pegawai/PresensiHariIni.jsx',
        dasbor: 'src/apps/guru-sekolah/dasbor/usePresensiDasbor.js',
      },
      {
        tiruan: {
          '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a) };',
          'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
          'hooks/useLogout$': 'export default () => () => {};',
        },
      },
    );
  });
  after(() => klien.forEach((qc) => qc.clear()));

  /** Layar dengan data hari lama; pengamat nyata pada kunci hari-ini menghitung pemuatan ulang. */
  const pasang = async (fungsi) => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    klien.push(qc);
    let dimuat = 0;
    const lepas = new QueryObserver(qc, {
      queryKey: kunciHariIni(7), queryFn: async () => { dimuat += 1; return HARI; },
    }).subscribe(() => {});
    await new Promise((r) => { setTimeout(r, 5); });
    dimuat = 0;
    const post = klienCatat(berganti);
    globalThis.__klien = { get: async () => ({ data: { data: HARI } }), post: post.post };
    globalThis.__uji = {
      queryClient: qc,
      state: { user: { userId: 7, accessToken: null } },
      useQuery: () => ({ isPending: false, isError: false, data: HARI, refetch: () => {}, isFetching: false }),
    };
    let nilai;
    const layar = renderDangkal((p) => { nilai = fungsi(p); return nilai; }, {});
    return {
      post,
      pohon: () => { layar.render(); return nilai; },
      dimuat: () => dimuat,
      bongkar: () => { layar.bongkar(); lepas(); },
    };
  };
  // `navigator.geolocation` tidak ada di Node: badan yang terkirim hanya berisi tanggal.
  const periksa = (s) => {
    assert.deepEqual(s.post.badan, [{ tanggal: TANGGAL }]);
    assert.equal(s.dimuat(), 1);
  };

  it('Presensi Hari Ini: satu POST, hari-ini dimuat ulang, pesan tampil', async () => {
    const s = await pasang(() => m.hariIni.default());
    await cariNama(s.pohon(), 'Button').props.onClick();
    periksa(s);
    assert.ok(teksPohon(s.pohon()).includes(PESAN_BERGANTI));
    s.bongkar();
  });

  it('Dashboard dan Presensi guru: satu POST, hari-ini dimuat ulang, pesan tampil', async () => {
    const s = await pasang(() => m.dasbor.default('Asia/Jakarta'));
    await s.pohon().tekan('MASUK');
    periksa(s);
    assert.deepEqual(s.pohon().hasil, { jenis: 'galat', teks: PESAN_BERGANTI });
    s.bongkar();
  });
});
