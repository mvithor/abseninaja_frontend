// Pengaturan presensi belum lengkap (titik sekolah atau jam kerja belum diisi): server mengirim `pengaturan_lengkap: false`
// dengan `boleh_masuk: false`, dan menolak POST masuk 409 PENGATURAN_PRESENSI_BELUM_LENGKAP. Tiap kartu presensi menyebutnya;
// server lama tanpa bidang itu tidak berubah.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { catatanMasuk } from './aturanPresensi.js';
import { aksiPresensi } from '../guru-sekolah/dasbor/presensiDasbor.js';
import { isiHariIni } from '../guru-sekolah/presensi/aturanPresensiGuru.js';

const PESAN = 'Presensi belum dapat digunakan. Hubungi admin sekolah.';
const MSG_409 = 'Presensi belum dapat digunakan: admin sekolah belum mengisi titik lokasi sekolah dan jam kerja. Hubungi admin sekolah.';
const KUNCI = ['presensi-pegawai', 7, 'hari-ini'];
const hariIni = (ekstra = {}) => ({
  tanggal: '2026-12-18', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:00:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [], waktu_server: '2026-12-18T06:30:00+07:00',
  boleh_masuk: true, masuk_dibuka_pukul: '06:00', ...ekstra,
});
const BELUM = hariIni({ pengaturan_lengkap: false, boleh_masuk: false, masuk_dibuka_pukul: null, lokasi_sekolah_diatur: false });
// Jam kerja yang belum diisi: server mengirim jam_masuk dan jam_pulang null.
const TANPA_JAM = { ...BELUM, jam_masuk: null, jam_pulang: null };
const LAMA_TERKUNCI = hariIni({ boleh_masuk: false, masuk_dibuka_pukul: null });

let m;
before(async () => {
  m = await muatModulUji(
    {
      hariIni: 'src/views/apps/presensi-pegawai/PresensiHariIni.jsx',
      dasbor: 'src/apps/guru-sekolah/dasbor/KartuPresensiDasbor.jsx',
      kartu: 'src/apps/guru-sekolah/presensi/KartuHariIni.jsx',
      kait: 'src/apps/guru-sekolah/dasbor/usePresensiDasbor.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a),
        };`,
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        'hooks/useLogout$': 'export default () => () => {};',
      },
    },
  );
});

const klien = [];
after(() => klien.forEach((qc) => qc.clear()));

const pasang = (komponen, { props = {}, data = hariIni() } = {}) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  klien.push(qc);
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7, accessToken: null } },
    useQuery: (opsi) => ({
      refetch: () => {}, isFetching: false, isPending: false, isError: false,
      data: opsi.queryKey[2] === 'hari-ini' ? data : { zona: 'Asia/Jakarta', daftar: [] },
    }),
  };
  const layar = renderDangkal(komponen, props);
  return { qc, bongkar: layar.bongkar, pohon: () => layar.render() };
};

const presensiProp = (data) => ({
  hariIni: { isPending: false, isError: false }, data, zona: 'Asia/Jakarta', fase: null, hasil: null, tanpaLokasi: null, sisaDetik: 0,
  terkunci: false, tekan: () => {}, riwayat: { isPending: true },
});

/** Ketiga permukaan yang menampilkan tombol presensi: layar pegawai, kartu dasbor guru, kartu halaman Presensi guru. */
const PERMUKAAN = {
  'layar Presensi Hari Ini': (data) => pasang(m.hariIni.default, { data }),
  'kartu dasbor guru': (data) => pasang(m.dasbor.default, { data, props: { presensi: presensiProp(data), onRiwayat: () => {} } }),
  'kartu halaman Presensi guru': (data) => pasang(m.kartu.default, { data, props: { presensi: presensiProp(data) } }),
};
const tombolPresensi = (pohon) => cariSemua(pohon, (el, n) => (n === 'button' || n === 'Button') && el.props.disabled !== undefined)[0];

describe('pengaturan belum lengkap: tiap permukaan menyebutnya', () => {
  for (const [nama, buka] of Object.entries(PERMUKAAN)) {
    it(nama, () => {
      const s = buka(BELUM);
      const pohon = s.pohon();
      const teks = teksPohon(pohon);
      assert.ok(teks.includes(PESAN), teks);
      assert.doesNotMatch(teks, /belum dibuka|dibuka pukul|\bAnda\b|—/);
      assert.equal(tombolPresensi(pohon).props.disabled, true);
      s.bongkar();
    });

    it(`${nama}: server lama tanpa pengaturan_lengkap tidak berubah`, () => {
      const terkunci = buka(LAMA_TERKUNCI);
      assert.match(teksPohon(terkunci.pohon()), /Presensi masuk belum dibuka\./);
      assert.ok(!teksPohon(terkunci.pohon()).includes(PESAN));
      terkunci.bongkar();
      const bebas = buka(hariIni());
      assert.ok(!teksPohon(bebas.pohon()).includes(PESAN));
      assert.equal(tombolPresensi(bebas.pohon()).props.disabled, false);
      bebas.bongkar();
    });
  }
});

describe('pengaturan belum lengkap tanpa jam kerja: satu ajakan menghubungi admin', () => {
  const ajakan = (teks) => teks.match(/Hubungi admin sekolah/g)?.length ?? 0;

  for (const [nama, buka] of Object.entries(PERMUKAAN)) {
    it(nama, () => {
      const s = buka(TANPA_JAM);
      const teks = teksPohon(s.pohon());
      s.bongkar();
      assert.ok(teks.includes(PESAN), teks);
      assert.equal(ajakan(teks), 1, teks);
      assert.doesNotMatch(teks, /bila seharusnya ada/);
    });
  }

  it('server lama tanpa pengaturan_lengkap: catatan jam kerja di kartu halaman Presensi tetap', () => {
    const teks = isiHariIni(hariIni({ jam_masuk: null, jam_pulang: null }), 'Asia/Jakarta').catatan.map((c) => c.teks);
    assert.ok(teks.includes('Jam kerja belum diatur untuk hari ini. Hubungi admin sekolah bila seharusnya ada.'));
  });
});

describe('pengaturan belum lengkap: keadaan selain tombol Masuk tidak berubah', () => {
  const lain = [
    { keadaan: 'SUDAH_MASUK', status: 'HADIR', masuk_at: '2026-12-18T00:05:00Z', boleh_pulang: true },
    { keadaan: 'SELESAI', status: 'HADIR', masuk_at: '2026-12-18T00:05:00Z', pulang_at: '2026-12-18T08:00:00Z' },
    { keadaan: 'IZIN', status: 'IZIN' },
    { keadaan: 'SAKIT', status: 'SAKIT' },
    { keadaan: 'LIBUR', status: 'LIBUR' },
  ];
  it('izin, sakit, libur, sudah masuk, selesai', () => {
    for (const bagian of lain) {
      const dasar = hariIni({ ...bagian, boleh_masuk: false });
      const belum = { ...dasar, pengaturan_lengkap: false };
      assert.deepEqual(aksiPresensi(belum, 'Asia/Jakarta'), aksiPresensi(dasar, 'Asia/Jakarta'), bagian.keadaan);
      assert.deepEqual(isiHariIni(belum, 'Asia/Jakarta'), isiHariIni(dasar, 'Asia/Jakarta'), bagian.keadaan);
      for (const buka of Object.values(PERMUKAAN)) {
        const s = buka(belum);
        assert.ok(!teksPohon(s.pohon()).includes(PESAN), bagian.keadaan);
        s.bongkar();
      }
    }
  });

  it('pengaturan lengkap: jam buka tetap disebut', () => {
    const data = hariIni({ pengaturan_lengkap: true, boleh_masuk: false, waktu_server: '2026-12-18T05:00:00+07:00' });
    assert.equal(catatanMasuk(data), 'Presensi masuk dibuka pukul 06.00.');
  });
});

describe('409 PENGATURAN_PRESENSI_BELUM_LENGKAP: msg server apa adanya dan hari ini dimuat ulang', () => {
  /** Pengamat nyata atas kunci hari ini: pemuatan ulang benar-benar memanggil pengambil lagi. */
  const siapkan = (qc) => {
    const catatan = { muat: 0, kirim: 0 };
    qc.setQueryData(KUNCI, hariIni({ pengaturan_lengkap: true }));
    const lepas = new QueryObserver(qc, { queryKey: KUNCI, queryFn: async () => { catatan.muat += 1; return BELUM; }, staleTime: Infinity })
      .subscribe(() => {});
    globalThis.__klien = {
      post: async () => {
        catatan.kirim += 1;
        throw Object.assign(new Error('http'), {
          response: { status: 409, data: { msg: MSG_409, kode: 'PENGATURAN_PRESENSI_BELUM_LENGKAP', kurang: ['titik', 'jam_kerja'] }, headers: {} },
        });
      },
    };
    return { catatan, lepas };
  };
  const tunggu = () => new Promise((r) => { setTimeout(r, 10); });

  it('layar Presensi Hari Ini', async () => {
    const s = pasang(m.hariIni.default, { data: hariIni({ pengaturan_lengkap: true, lokasi_sekolah_diatur: false }) });
    const { catatan, lepas } = siapkan(s.qc);
    await tombolPresensi(s.pohon()).props.onClick();
    await tunggu();
    assert.ok(teksPohon(s.pohon()).includes(MSG_409));
    assert.deepEqual([catatan.kirim, catatan.muat], [1, 1]);
    assert.equal(s.qc.getQueryData(KUNCI).pengaturan_lengkap, false);
    lepas();
    s.bongkar();
  });

  it('dasbor dan halaman Presensi guru (usePresensiDasbor), tampil di kedua kartu', async () => {
    const data = hariIni({ pengaturan_lengkap: true, lokasi_sekolah_diatur: false });
    let presensi;
    const s = pasang(() => { presensi = m.kait.default('Asia/Jakarta'); return null; }, { data });
    const { catatan, lepas } = siapkan(s.qc);
    await presensi.tekan('MASUK');
    await tunggu();
    s.pohon();
    assert.deepEqual(presensi.hasil, { jenis: 'galat', teks: MSG_409 });
    assert.deepEqual([catatan.kirim, catatan.muat], [1, 1]);
    lepas();
    s.bongkar();
    for (const [komponen, props] of [[m.dasbor.default, { onRiwayat: () => {} }], [m.kartu.default, {}]]) {
      const kartu = pasang(komponen, { data, props: { ...props, presensi: { ...presensiProp(BELUM), hasil: presensi.hasil } } });
      const teks = teksPohon(kartu.pohon());
      assert.ok(teks.includes(MSG_409) && teks.includes(PESAN));
      kartu.bongkar();
    }
  });
});
