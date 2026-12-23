// Sambungan halaman Presensi pegawai: wadah per kerangka, jumlah permintaan, pemilih bulan dan tanggal, tombol menurut
// keadaan server, dan presensi yang tidak pernah terkirim dua kali.
import { after, before, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { PERMUKAAN } from '../../../theme/admin/token.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/presensi-pegawai/PresensiGuru.jsx',
      wadah: 'src/views/apps/presensi-pegawai/WadahPresensi.jsx',
      hari: 'src/apps/guru-sekolah/presensi/KartuHariIni.jsx',
      riwayat: 'src/apps/guru-sekolah/presensi/KartuRiwayat.jsx',
      galat: 'src/apps/guru-sekolah/presensi/GalatPresensi.jsx',
      dasbor: 'src/apps/guru-sekolah/dasbor/KartuPresensiDasbor.jsx',
      tunggu: 'src/apps/presensi-pegawai/useMuatSaatJamPulang.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a),
        };`,
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        'hooks/useLogout$': 'export default () => () => {};',
        '^react-helmet$': 'export function Helmet() { return null; }',
        // Tema gelap hanya bila uji memintanya lewat __uji.modeTema.
        '^@mui/material$': `const m = require('uji:pabrik')('material'); const asli = m.useTheme;
          m.useTheme = () => { const t = asli(); const mode = globalThis.__uji?.modeTema;
            return mode ? { ...t, palette: { ...t.palette, mode } } : t; };
          module.exports = m;`,
      },
    },
  );
});

const klien = [];
after(() => klien.forEach((qc) => qc.clear()));

const HARI = {
  tanggal: '2026-12-16', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:20:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [],
};
const DAFTAR = Array.from({ length: 16 }, (_, i) => ({
  tanggal: `2026-12-${String(i + 1).padStart(2, '0')}`, status: 'HADIR', masuk_at: null, pulang_at: null,
}));

const pasang = (komponen, { props = {}, hariIni, riwayat, pengguna = {}, galatPost } = {}) => {
  const permintaan = [];
  const kueri = [];
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  klien.push(qc);
  globalThis.__klien = {
    get: async (url) => { permintaan.push(['get', url]); return { data: { data: HARI } }; },
    post: async (url, badan) => {
      permintaan.push(['post', url, badan]);
      if (galatPost) throw galatPost;
      return { data: { data: { ...HARI, keadaan: 'SUDAH_MASUK', status: 'HADIR', masuk_at: '2026-12-16T00:05:00Z' } } };
    },
  };
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7, accessToken: null, ...pengguna } },
    useQuery: (opsi) => {
      kueri.push(opsi);
      const hasil = opsi.queryKey[2] === 'hari-ini'
        ? hariIni ?? { isPending: false, isError: false, data: HARI }
        : riwayat ?? { isPending: false, isError: false, data: { zona: 'Asia/Jakarta', daftar: DAFTAR } };
      return { refetch: () => {}, ...hasil };
    },
  };
  const layar = renderDangkal(komponen, props);
  return { layar, permintaan, kueri, pohon: () => layar.render() };
};

describe('wadah halaman presensi', () => {
  const akun = (...kode) => ({ role: 'pegawai', daftarPersona: kode.map((k) => ({ kode: k })) });
  const HALAMAN = ['/dashboard/presensi-pegawai', '/dashboard/presensi-pegawai/riwayat', '/dashboard/presensi-pegawai/unduh'];
  const bungkus = (kode, pathname, modeTema) => {
    const s = pasang(m.wadah.default, { props: { children: 'isi' }, pengguna: akun(...kode) });
    Object.assign(globalThis.__uji, { location: { pathname }, modeTema });
    const hasil = s.pohon();
    s.layar.bongkar();
    return hasil;
  };
  const BERKERANGKA = [
    ['guru_mapel', 'presensi_pegawai'], ['guru_arsip', 'presensi_pegawai'], ['presensi_pegawai'], ['guru_bk', 'guru_mapel', 'presensi_pegawai'],
    ['kepala_sekolah', 'presensi_pegawai'], ['kepala_sekolah', 'waka_kurikulum', 'presensi_pegawai'], ['kepala_sekolah', 'guru_bk', 'presensi_pegawai'],
  ];
  const LAMA = [
    ['guru_bk', 'presensi_pegawai'], ['waka_kurikulum', 'presensi_pegawai'], ['kepala_jurusan', 'presensi_pegawai'], ['guru_lad', 'presensi_pegawai'],
  ];

  it('kerangka kepala sekolah, guru, dan akun khusus presensi: isi apa adanya, juga di tema gelap', () => {
    for (const kode of BERKERANGKA) {
      for (const jalur of HALAMAN) {
        for (const mode of ['light', 'dark']) assert.equal(bungkus(kode, jalur, mode), 'isi', `${kode} ${jalur} ${mode}`);
      }
    }
  });

  it('kerangka lama: isi sama, huruf desain ikut dimuat; tema terang tanpa latar tambahan', () => {
    for (const kode of LAMA) {
      for (const jalur of HALAMAN) {
        const pohon = bungkus(kode, jalur);
        assert.match(teksPohon(pohon), /isi/, kode.join());
        assert.equal(pohon.props.sx, undefined, kode.join());
        assert.ok(cariSemua(pohon, (el) => el.type === 'link' && el.props.rel === 'stylesheet').length === 1, kode.join());
      }
    }
  });

  it('kerangka lama di tema gelap: halaman diberi latar terang sendiri', () => {
    for (const kode of LAMA) {
      for (const jalur of HALAMAN) {
        const { sx } = bungkus(kode, jalur, 'dark').props;
        assert.deepEqual(sx, { bgcolor: PERMUKAAN.kertas, borderRadius: '8px', p: 2 }, `${kode} ${jalur}`);
      }
    }
  });
});

describe('halaman Presensi guru', () => {
  const kartu = (pohon) => cariNama(pohon, 'KartuRiwayat');

  it('dua bacaan tetap: hari ini dan riwayat bulan berjalan; ganti bulan hanya mengganti kunci riwayat', () => {
    const s = pasang(m.halaman.default);
    const pohon = s.pohon();
    const kunci = () => [...new Set(s.kueri.map((o) => JSON.stringify(o.queryKey)))];
    assert.deepEqual(kunci(), ['["presensi-pegawai",7,"hari-ini"]', '["presensi-pegawai",7,"riwayat","2026-12"]']);
    kartu(pohon).props.onPilih('2026-12-03');
    s.kueri.length = 0;
    assert.equal(kartu(s.pohon()).props.dipilih, '2026-12-03');
    assert.equal(kunci().length, 2, 'memilih tanggal tidak menambah bacaan');
    kartu(s.pohon()).props.onBulan('2026-11');
    s.kueri.length = 0;
    const sesudah = kartu(s.pohon()).props;
    assert.equal(sesudah.bulan, '2026-11');
    assert.equal(sesudah.bulanMaks, '2026-12');
    assert.equal(sesudah.dipilih, null);
    assert.ok(kunci().includes('["presensi-pegawai",7,"riwayat","2026-11"]'));
    s.layar.bongkar();
  });

  it('bulan lampau: hanya satu pengamat riwayat, milik bulan yang dilihat', () => {
    const s = pasang(m.halaman.default);
    const pengamat = () => {
      s.kueri.length = 0;
      const pohon = s.pohon();
      return { pohon, kunci: s.kueri.filter((o) => o.queryKey[2] === 'riwayat').map((o) => o.queryKey[3]) };
    };
    assert.deepEqual(pengamat().kunci, ['2026-12']);
    kartu(s.pohon()).props.onBulan('2026-11');
    assert.deepEqual(pengamat().kunci, ['2026-11']);
    s.layar.bongkar();
  });

  it('luring saat muat awal: keadaan luring, bukan rangka', () => {
    const s = pasang(m.halaman.default, { hariIni: { isPending: true, isError: false, fetchStatus: 'paused' } });
    const pohon = s.pohon();
    assert.equal(cariSemua(pohon, (el) => el.props.className === 'gr-sk').length, 0);
    assert.ok(cariNama(pohon, 'LuringPresensi'));
    assert.equal(kartu(pohon), null);
    s.layar.bongkar();
  });

  it('luring saat pindah bulan: kartu riwayat menampilkan keadaan luring, bukan rangka', () => {
    const props = {
      bulan: '2026-11', bulanMaks: '2026-12', onBulan: () => {}, hariIni: '2026-12-16', zona: 'Asia/Jakarta', dipilih: null,
      onPilih: () => {}, jabatan: 'kepala sekolah', onMasukUlang: () => {},
    };
    const isi = (riwayat) => {
      const s = pasang(m.riwayat.default, { props: { ...props, riwayat } });
      const pohon = s.pohon();
      const hasil = { luring: Boolean(cariNama(pohon, 'LuringPresensi')), rangka: cariSemua(pohon, (el) => el.props.className === 'sk').length };
      s.layar.bongkar();
      return hasil;
    };
    assert.deepEqual(isi({ isPending: true, isError: false, fetchStatus: 'paused' }), { luring: true, rangka: 0 });
    assert.deepEqual(isi({ isPending: true, isError: false, fetchStatus: 'fetching' }), { luring: false, rangka: 1 });
  });

  it('"Coba lagi" nonaktif selama sedang mengambil', () => {
    const tombol = (props) => {
      const s = pasang(m.galat.default, { props: { galat: {}, judul: 'x', onUlang: () => {}, onMasukUlang: () => {}, ...props } });
      const [t] = cariSemua(s.pohon(), (el) => el.type === 'button');
      s.layar.bongkar();
      return Boolean(t.props.disabled);
    };
    assert.equal(tombol({ mengulang: true }), true);
    assert.equal(tombol({ mengulang: false }), false);

    const galat = { isPending: false, isError: true, error: {}, isFetching: true };
    const halaman = pasang(m.halaman.default, { hariIni: galat });
    assert.equal(cariNama(halaman.pohon(), 'GalatPresensi').props.mengulang, true);
    halaman.layar.bongkar();
    const bulanan = pasang(m.riwayat.default, {
      props: {
        riwayat: { ...galat, refetch: () => {} }, bulan: '2026-11', bulanMaks: '2026-12', onBulan: () => {}, hariIni: '2026-12-16',
        zona: 'Asia/Jakarta', dipilih: null, onPilih: () => {}, jabatan: 'kepala sekolah', onMasukUlang: () => {},
      },
    });
    assert.equal(cariNama(bulanan.pohon(), 'GalatPresensi').props.mengulang, true);
    bulanan.layar.bongkar();
  });

  it('judul "Presensi", teks pemantauan, tanpa "Anda"', () => {
    const s = pasang(m.halaman.default);
    const teks = teksPohon(s.pohon());
    assert.match(teks, /Presensi sekolah untuk pemantauan; bukan pengganti presensi PUSAKA\./);
    assert.doesNotMatch(teks, /\banda\b/i);
    s.layar.bongkar();
  });

  it('memuat: rangka; galat: kartu galat tanpa riwayat', () => {
    const memuat = pasang(m.halaman.default, { hariIni: { isPending: true, isError: false } });
    assert.equal(kartu(memuat.pohon()), null);
    assert.ok(cariSemua(memuat.pohon(), (el) => el.props.className === 'gr-sk').length === 1);
    memuat.layar.bongkar();
    const galat = pasang(m.halaman.default, { hariIni: { isPending: false, isError: true, error: { pesanPengguna: 'x', fiturMati: true } } });
    assert.equal(cariNama(galat.pohon(), 'GalatPresensi').props.galat.fiturMati, true);
    assert.equal(kartu(galat.pohon()), null);
    galat.layar.bongkar();
  });

  it('riwayat: pemilih bulan tidak melewati bulan berjalan', () => {
    const s = pasang(m.riwayat.PemilihBulanPs, { props: { bulan: '2026-12', bulanMaks: '2026-12', onUbah: () => {} } });
    const tombol = cariSemua(s.pohon(), (el) => el.type === 'button');
    assert.deepEqual(tombol.map((t) => [t.props['aria-label'], Boolean(t.props.disabled)]), [['Bulan sebelumnya', false], ['Bulan berikutnya', true]]);
    s.layar.bongkar();
  });

  it('kalender: hanya hari sekolah berlalu yang jadi tombol; klik memilih tanggal', () => {
    const dipilih = [];
    const s = pasang(m.riwayat.IsiRiwayat, {
      props: {
        bulan: '2026-12', daftar: DAFTAR, hariIni: '2026-12-16', zona: 'Asia/Jakarta', dipilih: null, jabatan: 'kepala sekolah',
        onPilih: (t) => dipilih.push(t),
      },
    });
    const tombol = cariSemua(s.pohon(), (el) => el.type === 'button');
    assert.equal(tombol.length, 16);
    assert.deepEqual(tombol.filter((t) => t.props['aria-pressed']).map((t) => t.props['aria-label']), ['Rabu, 16 Des 2026: Hadir, hari ini']);
    tombol[2].props.onClick();
    assert.deepEqual(dipilih, ['2026-12-03']);
    s.layar.bongkar();
  });

  it('presensi masuk: klik ganda hanya satu permintaan; keadaan lain tanpa tombol', async () => {
    const terkirim = [];
    const presensi = (data, lain = {}) => ({
      data, zona: 'Asia/Jakarta', fase: null, hasil: null, tanpaLokasi: null, sisaDetik: 0, terkunci: false, tekan: (j) => terkirim.push(j), ...lain,
    });
    const s = pasang(m.hari.default, { props: { presensi: presensi(HARI) } });
    const tombol = cariSemua(s.pohon(), (el) => el.type === 'button');
    assert.deepEqual(tombol.map((t) => teksPohon(t)), ['Presensi masuk']);
    tombol[0].props.onClick();
    assert.deepEqual(terkirim, ['MASUK']);
    s.layar.bongkar();
    for (const keadaan of ['LIBUR', 'IZIN', 'SAKIT']) {
      const t = pasang(m.hari.default, { props: { presensi: presensi({ ...HARI, keadaan }) } });
      assert.equal(cariSemua(t.pohon(), (el) => el.type === 'button').length, 0, keadaan);
      t.layar.bongkar();
    }
    const halaman = pasang(m.halaman.default);
    const { tekan } = cariNama(halaman.pohon(), 'KartuHariIni').props.presensi;
    await Promise.all([tekan('MASUK'), tekan('MASUK')]);
    assert.deepEqual(halaman.permintaan.map((p) => p.slice(0, 2)), [['post', '/api/v1/presensi-pegawai/masuk']]);
    halaman.layar.bongkar();
  });
});

describe('kalender guru di Presensi dan Dashboard: hanya tanggal yang dikirim server yang dinilai', () => {
  // Guru yang mulai bekerja 10 Des, sedangkan presensi sekolah sudah dicatat sejak Oktober.
  const SEJAK_10 = Array.from({ length: 7 }, (_, i) => ({
    tanggal: `2026-12-${10 + i}`, status: i === 1 ? 'BELUM_PRESENSI' : 'HADIR', masuk_at: null, pulang_at: null,
  }));
  const halamanPresensi = (daftar) => {
    const s = pasang(m.riwayat.IsiRiwayat, {
      props: {
        bulan: '2026-12', daftar, presensiMulai: '2026-10-01', hariIni: '2026-12-16', zona: 'Asia/Jakarta', dipilih: null,
        jabatan: 'kepala sekolah', onPilih: () => {},
      },
    });
    return s.pohon();
  };
  const dasbor = (daftar) => {
    const presensi = {
      data: HARI, zona: 'Asia/Jakarta', fase: null, hasil: null, tanpaLokasi: null, sisaDetik: 0, terkunci: false, tekan: () => {},
      hariIni: { isPending: false, isError: false },
      riwayat: { isPending: false, isError: false, data: { daftar, presensi_mulai: '2026-10-01' } },
    };
    const kalender = cariNama(pasang(m.dasbor.default, { props: { presensi, onRiwayat: () => {} } }).pohon(), 'Kalender');
    return pasang(kalender.type, { props: kalender.props }).pohon();
  };
  // Petak bertanggal: li di Dashboard, button atau span di halaman Presensi.
  const petak = (pohon) => cariSemua(pohon, (el) => /^c /.test(el.props.className ?? ''));
  const angka = (pohon, kelas) => cariSemua(cariSemua(pohon, (el) => el.props.className === kelas)[0], (el) => el.type === 'b')
    .map((el) => teksPohon(el));

  it('sebelum mulai bekerja tidak belum presensi; baris BELUM_PRESENSI tetap; angka kedua kalender sama', () => {
    const halaman = halamanPresensi(SEJAK_10);
    const beranda = dasbor(SEJAK_10);
    for (const pohon of [halaman, beranda]) {
      assert.equal(petak(pohon).filter((el) => /^c belum/.test(el.props.className)).length, 1);
      assert.match(teksPohon(pohon), /6 dari 7 hari sekolah hadir/);
    }
  });

  it('bulan tanpa baris: tanpa "0 dari 0", tanpa cacah nol, dan hari ini bukan petak belum presensi', () => {
    const halaman = halamanPresensi([]);
    const beranda = dasbor([]);
    for (const pohon of [halaman, beranda]) {
      assert.doesNotMatch(teksPohon(pohon), /hari sekolah hadir/);
      assert.equal(petak(pohon).filter((el) => !/^c depan/.test(el.props.className)).length, 0);
    }
    assert.match(teksPohon(halaman), /Belum ada catatan presensi pada bulan ini\./);
    assert.deepEqual(angka(beranda, 'gr-lg2'), ['-', '-', '-', '-']);
    assert.equal(cariSemua(halaman, (el) => el.type === 'button').length, 0);
  });
});

describe('tombol Pulang: aturan server di Presensi guru dan Dashboard', () => {
  const SUDAH = { ...HARI, keadaan: 'SUDAH_MASUK', status: 'HADIR', masuk_at: '2026-12-16T00:05:00Z' };
  const TERKUNCI = { ...SUDAH, boleh_pulang: false, waktu_server: '2026-12-16T14:59:00+07:00', jam_pulang: '15:00:00' };
  const presensi = (data) => ({
    data, zona: 'Asia/Jakarta', fase: null, hasil: null, tanpaLokasi: null, sisaDetik: 0, terkunci: false, tekan: () => {},
    hariIni: { isPending: false, isError: false }, riwayat: { isPending: true },
  });
  const tombol = (komponen, data) => {
    const s = pasang(komponen, { props: { presensi: presensi(data), onRiwayat: () => {} } });
    const hasil = cariSemua(s.pohon(), (el) => el.type === 'button').map((t) => [teksPohon(t), Boolean(t.props.disabled)]);
    s.layar.bongkar();
    return hasil;
  };

  it('terkunci sebelum jam pulang, aktif bila server mengizinkan, "Selesai" sesudah pulang', () => {
    for (const komponen of [m.hari.default, m.dasbor.default]) {
      assert.deepEqual(tombol(komponen, TERKUNCI), [['Presensi pulang', true]]);
      assert.deepEqual(tombol(komponen, { ...TERKUNCI, boleh_pulang: true }), [['Presensi pulang', false]]);
      assert.deepEqual(tombol(komponen, { ...SUDAH, keadaan: 'SELESAI' }), [['Selesai', true]]);
    }
  });

  it('satu pemuatan ulang saat jam pulang tiba, tanpa polling', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    try {
      let muat = 0;
      const kueri = (data, dataUpdatedAt) => ({ data, dataUpdatedAt, refetch: () => { muat += 1; } });
      const Uji = (props) => { m.tunggu.default(props, props.zona); return null; };
      const s = renderDangkal(Uji, kueri(TERKUNCI, Date.now()));
      mock.timers.tick(59_000);
      assert.equal(muat, 0);
      mock.timers.tick(2_000);
      assert.equal(muat, 1);
      // Server masih menolak sesudah jamnya lewat: tidak dijadwalkan lagi.
      s.render(kueri({ ...TERKUNCI, waktu_server: '2026-12-16T15:00:01+07:00' }, Date.now()));
      mock.timers.tick(3_600_000);
      assert.equal(muat, 1);
      // Jawaban lama di cache: umur jawaban dipotong dari sisa waktunya.
      s.render(kueri({ ...TERKUNCI, waktu_server: '2026-12-16T14:59:01+07:00' }, Date.now() - 50_000));
      mock.timers.tick(11_000);
      assert.equal(muat, 2);
      s.bongkar();
      mock.timers.tick(3_600_000);
      assert.equal(muat, 2);
    } finally {
      mock.timers.reset();
    }
  });

  it('409 BELUM_JAM_PULANG: keadaan hari ini diambil ulang', async () => {
    const galatPost = Object.assign(new Error('http'), { response: { status: 409, data: { kode: 'BELUM_JAM_PULANG' } } });
    const s = pasang(m.halaman.default, { hariIni: { isPending: false, isError: false, data: SUDAH }, galatPost });
    globalThis.__uji.queryClient.setQueryData(['presensi-pegawai', 7, 'hari-ini'], SUDAH);
    await cariNama(s.pohon(), 'KartuHariIni').props.presensi.tekan('PULANG');
    assert.equal(globalThis.__uji.queryClient.getQueryState(['presensi-pegawai', 7, 'hari-ini']).isInvalidated, true);
    assert.match(cariNama(s.pohon(), 'KartuHariIni').props.presensi.hasil.teks, /Belum jam pulang/);
    s.layar.bongkar();
  });
});

describe('penolakan lokasi di Presensi guru', () => {
  it('msg server diikuti arahan, untuk Masuk dan Pulang', async () => {
    for (const jenis of ['MASUK', 'PULANG']) {
      const galatPost = Object.assign(new Error('http'), { response: { status: 409, data: { msg: 'Lokasi wajib disertakan.', kode: 'LOKASI_WAJIB' } } });
      const s = pasang(m.halaman.default, { galatPost });
      await cariNama(s.pohon(), 'KartuHariIni').props.presensi.tekan(jenis);
      assert.match(cariNama(s.pohon(), 'KartuHariIni').props.presensi.hasil.teks, /^Lokasi wajib disertakan\. Lokasi belum terbaca\./, jenis);
      assert.equal(s.permintaan.length, 1);
      s.layar.bongkar();
    }
  });
});

describe('satu pemuatan ulang jam pulang: batas aman', () => {
  const data = (waktu, lain = {}) => ({
    tanggal: '2026-12-16', keadaan: 'SUDAH_MASUK', status: 'HADIR', boleh_pulang: false, jam_pulang: '15:00:00', waktu_server: waktu, ...lain,
  });
  const jalankan = (periksa) => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    try {
      let muat = 0;
      const kueri = (isi, zona) => ({ data: isi, dataUpdatedAt: Date.now(), refetch: () => { muat += 1; }, zona });
      const Uji = (props) => { m.tunggu.default(props, props.zona); return null; };
      periksa(Uji, kueri, () => muat);
    } finally {
      mock.timers.reset();
    }
  };

  it('jam server yang tidak maju tidak memuat berulang', () => jalankan((Uji, kueri, muat) => {
    const s = renderDangkal(Uji, kueri(data('2026-12-16T14:59:59+07:00')));
    for (let i = 0; i < 5; i += 1) {
      mock.timers.tick(5_000);
      s.render(kueri(data('2026-12-16T14:59:59+07:00')));
    }
    assert.equal(muat(), 1);
    s.bongkar();
  }));

  it('selisih tidak wajar (lebih dari sehari) tidak dijadwalkan', () => jalankan((Uji, kueri, muat) => {
    const s = renderDangkal(Uji, kueri(data('2026-11-01T08:00:00+07:00')));
    mock.timers.tick(60_000);
    assert.equal(muat(), 0);
    s.bongkar();
  }));

  it('zona sekolah dipakai bila jawaban tidak menyebut zona', () => jalankan((Uji, kueri, muat) => {
    const s = renderDangkal(Uji, kueri(data('2026-12-16T05:59:00Z'), 'Asia/Jayapura'));
    mock.timers.tick(61_000);
    assert.equal(muat(), 1);
    s.bongkar();
  }));
});

describe('kirim ulang /pulang hanya untuk server lama (halaman Presensi guru)', () => {
  const SUDAH = { ...HARI, keadaan: 'SUDAH_MASUK', status: 'HADIR', masuk_at: '2026-12-16T00:05:00Z' };
  it('server baru: satu POST; server lama: dua', async () => {
    for (const [data, jumlah] of [[{ ...SUDAH, boleh_pulang: true, waktu_server: '2026-12-16T09:00:00Z' }, 1], [SUDAH, 2]]) {
      const galatPost = Object.assign(new Error('http'), { response: { status: 400, data: { kode: 'MASUKAN_TIDAK_SAH' } } });
      const geoAsli = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true, value: { geolocation: { getCurrentPosition: (ok) => ok({ coords: { latitude: -6.2, longitude: 106.8, accuracy: 9 } }) } },
      });
      try {
        const s = pasang(m.halaman.default, { hariIni: { isPending: false, isError: false, data }, galatPost });
        await cariNama(s.pohon(), 'KartuHariIni').props.presensi.tekan('PULANG');
        assert.equal(s.permintaan.length, jumlah);
        s.layar.bongkar();
      } finally {
        Object.defineProperty(globalThis, 'navigator', geoAsli);
      }
    }
  });
});

describe('jam buka Masuk di Presensi guru dan Dashboard', () => {
  const TERKUNCI = { ...HARI, boleh_masuk: false, masuk_dibuka_pukul: '06:00', waktu_server: '2026-12-16T05:00:00+07:00' };
  const presensi = (data) => ({
    data, zona: 'Asia/Jakarta', fase: null, hasil: null, tanpaLokasi: null, sisaDetik: 0, terkunci: false, tekan: () => {},
    hariIni: { isPending: false, isError: false }, riwayat: { isPending: true },
  });
  const isi = (komponen, data) => {
    const s = pasang(komponen, { props: { presensi: presensi(data), onRiwayat: () => {} } });
    const pohon = s.pohon();
    const hasil = {
      tombol: cariSemua(pohon, (el) => el.type === 'button').map((t) => [teksPohon(t), Boolean(t.props.disabled)]),
      teks: teksPohon(pohon),
    };
    s.layar.bongkar();
    return hasil;
  };

  it('boleh_masuk false: tombol nonaktif dan jam buka tampil; boleh atau tanpa bidang: aktif seperti semula', () => {
    for (const komponen of [m.hari.default, m.dasbor.default]) {
      const kunci = isi(komponen, TERKUNCI);
      assert.deepEqual(kunci.tombol, [['Presensi masuk', true]]);
      assert.match(kunci.teks, /Presensi masuk dibuka pukul 06\.00\./);
      assert.doesNotMatch(kunci.teks, /Tekan saat tiba|\banda\b|\u2014/i);
      for (const data of [{ ...TERKUNCI, boleh_masuk: true }, HARI]) {
        const buka = isi(komponen, data);
        assert.deepEqual(buka.tombol, [['Presensi masuk', false]]);
        assert.match(buka.teks, /Tekan saat tiba di sekolah\./);
        assert.doesNotMatch(buka.teks, /dibuka pukul/);
      }
    }
  });

  it('409 BELUM_WAKTU_MASUK: pesan server, satu pemuatan ulang hari ini, tanpa kirim ulang', async () => {
    const msg = 'Presensi masuk dibuka pukul 06.00.';
    const galatPost = Object.assign(new Error('http'), {
      response: { status: 409, data: { msg, kode: 'BELUM_WAKTU_MASUK', rincian: { masuk_dibuka_pukul: '06:00' } } },
    });
    const s = pasang(m.halaman.default, { galatPost });
    const qc = globalThis.__uji.queryClient;
    let diambilUlang = 0;
    const asli = qc.invalidateQueries.bind(qc);
    qc.invalidateQueries = (...a) => { diambilUlang += 1; return asli(...a); };
    await cariNama(s.pohon(), 'KartuHariIni').props.presensi.tekan('MASUK');
    assert.equal(cariNama(s.pohon(), 'KartuHariIni').props.presensi.hasil.teks, msg);
    assert.equal(diambilUlang, 1);
    assert.deepEqual(s.permintaan.map((p) => p.slice(0, 2)), [['post', '/api/v1/presensi-pegawai/masuk']]);
    s.layar.bongkar();
  });
});

describe('satu pemuatan ulang jam buka Masuk', () => {
  const data = (waktu, lain = {}) => ({
    tanggal: '2026-12-16', keadaan: 'BISA_MASUK', status: null, boleh_masuk: false, masuk_dibuka_pukul: '06:00', waktu_server: waktu, ...lain,
  });
  const jalankan = (periksa) => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    try {
      let muat = 0;
      const kueri = (isi, zona) => ({ data: isi, dataUpdatedAt: Date.now(), refetch: () => { muat += 1; }, zona });
      const Uji = (props) => { m.tunggu.default(props, props.zona); return null; };
      periksa(Uji, kueri, () => muat);
    } finally {
      mock.timers.reset();
    }
  };

  it('tepat satu kali saat jam buka menurut waktu server, walau jam perangkat meleset jauh', () => jalankan((Uji, kueri, muat) => {
    const s = renderDangkal(Uji, kueri(data('2026-12-16T05:59:00+07:00')));
    mock.timers.tick(59_000);
    assert.equal(muat(), 0);
    mock.timers.tick(2_000);
    assert.equal(muat(), 1);
    // Server masih menolak sesudah jamnya lewat: tidak dijadwalkan lagi.
    s.render(kueri(data('2026-12-16T06:00:01+07:00')));
    mock.timers.tick(3_600_000);
    assert.equal(muat(), 1);
    s.bongkar();
  }));

  it('jam server yang tidak maju tidak memuat berulang', () => jalankan((Uji, kueri, muat) => {
    const s = renderDangkal(Uji, kueri(data('2026-12-16T05:59:59+07:00')));
    for (let i = 0; i < 5; i += 1) {
      mock.timers.tick(5_000);
      s.render(kueri(data('2026-12-16T05:59:59+07:00')));
    }
    assert.equal(muat(), 1);
    s.bongkar();
  }));

  it('zona sekolah dipakai bila jawaban tidak menyebut zona', () => jalankan((Uji, kueri, muat) => {
    const s = renderDangkal(Uji, kueri(data('2026-12-15T20:59:00Z'), 'Asia/Jayapura'));
    mock.timers.tick(61_000);
    assert.equal(muat(), 1);
    s.bongkar();
  }));

  it('boleh, tanpa bidang, tanpa jam buka, tanpa waktu server, atau bukan BISA_MASUK: tidak dijadwalkan', () => jalankan((Uji, kueri, muat) => {
    const waktu = '2026-12-16T05:59:00+07:00';
    for (const isi of [
      data(waktu, { boleh_masuk: true }), data(waktu, { boleh_masuk: undefined }), data(waktu, { masuk_dibuka_pukul: null }),
      data(undefined), data(waktu, { keadaan: 'LIBUR' }),
    ]) {
      const s = renderDangkal(Uji, kueri(isi));
      mock.timers.tick(120_000);
      s.bongkar();
    }
    assert.equal(muat(), 0);
  }));
});
