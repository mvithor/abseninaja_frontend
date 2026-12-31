// Sakelar `presensi_pegawai` mati (bawaan saat pasang 25 Des) dan titik sekolah: tanpa permintaan presensi yang sia-sia,
// tanpa galat tampil, teks sesuai aturan lokasi server (operasional.MD backend 38.2), dan tanpa izin lokasi bila server
// menyatakan `lokasi_sekolah_diatur: false`.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query';
import { presensiMasuk, presensiPulang } from './alurPresensi.js';
import { aksiPresensi, teksTombolPresensi } from '../guru-sekolah/dasbor/presensiDasbor.js';
import { buatKlienKueri } from '../../utils/klienKueri.js';
import { opsiRekap } from './kueriPresensi.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const PESAN_MATI = 'Fitur Presensi Pegawai belum diaktifkan untuk sekolah ini.';
const galatHttp = (status, data) => Object.assign(new Error('http'), { response: { status, data, headers: {} } });
const galatMati = () => galatHttp(403, { msg: PESAN_MATI, kode: 'FITUR_TIDAK_AKTIF', fitur: 'presensi_pegawai' });
const HARI = {
  tanggal: '2026-12-17', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:00:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [],
};
const SEKOLAH = { sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs' };

let m;
before(async () => {
  m = await muatModulUji(
    {
      admin: 'src/views/apps/admin-sekolah/presensi-pegawai/PengaturanPresensiPegawai.jsx',
      kartu: 'src/apps/guru-sekolah/presensi/KartuHariIni.jsx',
      dasbor: 'src/apps/guru-sekolah/dasbor/usePresensiDasbor.js',
      gerbang: 'src/apps/presensi-pegawai/GerbangFiturPresensi.jsx',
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

const catat = () => {
  const permintaan = [];
  return {
    permintaan,
    klien: {
      post: async (url, badan) => { permintaan.push({ url, badan }); return { data: { data: { ...HARI, keadaan: 'SUDAH_MASUK' } } }; },
    },
  };
};
const geoTercatat = () => {
  const geo = {
    dibaca: 0,
    getCurrentPosition(ok) { geo.dibaca += 1; ok({ coords: { latitude: -6.2, longitude: 106.8, accuracy: 9 } }); },
  };
  return geo;
};

describe('titik sekolah belum diatur: web tidak meminta izin lokasi', () => {
  for (const [nama, kirim] of [['Masuk', presensiMasuk], ['Pulang', presensiPulang]]) {
    it(`${nama}: lokasi_sekolah_diatur false: geolokasi tidak dibaca, badan tanpa koordinat, tanpa keterangan lokasi`, async () => {
      const k = catat();
      const geo = geoTercatat();
      const hasil = await kirim({ klien: k.klien, geo, hariIni: { ...HARI, lokasi_sekolah_diatur: false, boleh_pulang: true } });
      assert.equal(geo.dibaca, 0);
      assert.deepEqual(k.permintaan.map((p) => p.badan), [{ tanggal: HARI.tanggal }]);
      assert.equal(hasil.alasanTanpaLokasi, null);
    });

    it(`${nama}: true, atau server lama tanpa kunci itu: lokasi dibaca dan dikirim seperti sebelumnya`, async () => {
      for (const hariIni of [{ ...HARI, lokasi_sekolah_diatur: true, boleh_pulang: true }, { ...HARI, boleh_pulang: true }, undefined]) {
        const k = catat();
        const geo = geoTercatat();
        await kirim({ klien: k.klien, geo, hariIni });
        assert.equal(geo.dibaca, 1);
        const tanggal = hariIni?.lokasi_sekolah_diatur === true ? { tanggal: HARI.tanggal } : {};
        assert.deepEqual(k.permintaan[0].badan, { lintang: -6.2, bujur: 106.8, akurasi: 9, ...tanggal });
      }
    });
  }

  it('teks kartu dan tombol tidak menyebut pembacaan lokasi bila titik belum diatur', () => {
    const tanpa = { ...HARI, lokasi_sekolah_diatur: false };
    assert.equal(aksiPresensi(tanpa, 'Asia/Jakarta').catatan, 'Tekan saat tiba di sekolah.');
    assert.match(aksiPresensi(HARI, 'Asia/Jakarta').catatan, /Lokasi dibaca sekali/);
    assert.equal(teksTombolPresensi({ fase: 'MASUK', sisaDetik: 0, label: 'x', tanpaLokasi: true }), 'Mengirim...');
    assert.equal(teksTombolPresensi({ fase: 'MASUK', sisaDetik: 0, label: 'x' }), 'Membaca lokasi, lalu mengirim...');
  });
});

/** Render satu komponen atau hook dengan useQuery tiruan yang mencatat opsi. */
const pasang = (fungsi, { user, jawabKueri = () => ({ isPending: true, isError: false, fetchStatus: 'idle' }), props = {}, galatPost } = {}) => {
  const kueri = [];
  const permintaan = [];
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  klien.push(qc);
  globalThis.__klien = {
    get: async (url) => { permintaan.push(['get', url]); return { data: { data: HARI } }; },
    post: async (url, badan) => { permintaan.push(['post', url, badan]); if (galatPost) throw galatPost; return { data: { data: HARI } }; },
  };
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7, accessToken: null, ...user } },
    useQuery: (opsi) => { kueri.push(opsi); return { refetch: () => {}, isFetching: false, ...jawabKueri(opsi) }; },
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
  let nilai;
  const layar = renderDangkal((p) => { nilai = fungsi(p); return nilai; }, props);
  return { layar, kueri, permintaan, pohon: () => { layar.render(); return nilai; } };
};
const kueriPresensi = (kueri, jenis) => kueri.filter((o) => o.queryKey[0] === 'presensi-pegawai' && o.queryKey[2] === jenis).at(-1);

describe('presensi di Dashboard guru saat sakelar mati', () => {
  const hook = () => m.dasbor.default('Asia/Jakarta', { sebagaiKartu: true });

  for (const [nama, user] of [
    ['sesi menyatakan mati', { ...SEKOLAH, fiturAktif: [] }],
    ['muat ulang halaman: larik tersimpan tanpa presensi, konteks belum menjawab', { ...SEKOLAH, fiturAktif: ['lad'], fiturAktifDiketahui: false }],
  ]) {
    it(`${nama}: hari-ini dan riwayat tidak diminta, kartu disembunyikan`, () => {
      // Data lama di cache (sakelar dimatikan di tengah sesi) tidak boleh membuka kembali bacaan riwayat.
      const s = pasang(hook, { user, jawabKueri: () => ({ isPending: false, isError: false, data: HARI }) });
      assert.equal(kueriPresensi(s.kueri, 'hari-ini').enabled, false);
      assert.equal(kueriPresensi(s.kueri, 'riwayat').enabled, false);
      assert.equal(s.pohon().fiturMati, true);
      s.layar.bongkar();
    });
  }

  it('fitur aktif, server lama, atau belum ada identitas sekolah: tetap diminta', () => {
    for (const user of [
      { ...SEKOLAH, fiturAktif: ['presensi_pegawai'] },
      { ...SEKOLAH, fiturAktif: ['presensi_pegawai'], fiturAktifDiketahui: false },
      { sekolahNama: null, bentukPendidikan: null, fiturAktif: [], fiturAktifDiketahui: false },
      {},
    ]) {
      const s = pasang(hook, { user });
      assert.notEqual(kueriPresensi(s.kueri, 'hari-ini').enabled, false, JSON.stringify(user));
      assert.equal(s.pohon().fiturMati, false, JSON.stringify(user));
      s.layar.bongkar();
    }
  });

  it('halaman Presensi (bukan kartu) tidak menunda bacaan atas larik tersimpan: konteks gagal tidak membuatnya menggantung', () => {
    const s = pasang(() => m.dasbor.default('Asia/Jakarta'), { user: { ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: false } });
    assert.equal(kueriPresensi(s.kueri, 'hari-ini').enabled, true);
    s.layar.bongkar();
  });

  it('403 dari riwayat saja (hari-ini masih dari cache) juga menyembunyikan kartu', () => {
    const s = pasang(hook, {
      user: {},
      jawabKueri: (o) => (o.queryKey[2] === 'hari-ini'
        ? { isPending: false, isError: false, data: HARI }
        : { isPending: false, isError: true, error: { fiturMati: true } }),
    });
    assert.equal(s.pohon().fiturMati, true);
    s.layar.bongkar();
  });

  it('Masuk ditolak 403 fitur mati: tidak ada teks galat', async () => {
    const s = pasang(hook, { user: {}, jawabKueri: () => ({ isPending: false, isError: false, data: { ...HARI, lokasi_sekolah_diatur: false } }), galatPost: galatMati() });
    await s.pohon().tekan('MASUK');
    assert.equal(s.pohon().hasil, null);
    assert.equal(s.permintaan.filter(([metode]) => metode === 'post').length, 1);
    s.layar.bongkar();
  });
});

describe('kartu Presensi hari ini (halaman Presensi) ditolak 403 fitur mati di tengah sesi', () => {
  it('tidak menampilkan teks galat di bawah panel', async () => {
    const s = pasang(() => m.kartu.default({ presensi: m.dasbor.default('Asia/Jakarta') }), {
      user: {}, jawabKueri: () => ({ isPending: false, isError: false, data: { ...HARI, lokasi_sekolah_diatur: false } }), galatPost: galatMati(),
    });
    await cariSemua(s.pohon(), (el) => el.type === 'button')[0].props.onClick();
    assert.equal(s.permintaan.filter(([metode]) => metode === 'post').length, 1, 'kontrol positif: terkirim');
    assert.ok(!teksPohon(s.pohon()).includes(PESAN_MATI));
    s.layar.bongkar();
  });
});

describe('gerbang rute sesudah muat ulang halaman', () => {
  const ANAK = 'isi-halaman';
  const lama = { ...SEKOLAH, role: 'pegawai', fiturAktif: [], fiturAktifDiketahui: false };
  const buka = (portalAsal, user, konteks) => {
    const s = pasang((p) => m.gerbang.default(p), { user, props: { portalAsal, children: ANAK }, jawabKueri: () => konteks });
    const hasil = s.pohon();
    s.layar.bongkar();
    return hasil;
  };
  const MENUNGGU = { status: 'pending', fetchStatus: 'fetching' };

  for (const portal of ['presensi-pegawai', 'kepala-sekolah']) {
    it(`${portal}: larik tersimpan tanpa presensi, konteks masih diambil: halaman belum dipasang`, () => {
      assert.notEqual(buka(portal, lama, MENUNGGU), ANAK);
      assert.notEqual(buka(portal, lama, { status: 'success', fetchStatus: 'idle', data: { fiturAktif: [] } }), ANAK, 'state belum menerima konteks');
    });

    it(`${portal}: konteks gagal, tanpa larik, luring, atau membawa presensi: tidak menahan`, () => {
      for (const konteks of [
        { status: 'error', fetchStatus: 'idle' },
        { status: 'success', fetchStatus: 'idle', data: { persona: [] } },
        { status: 'pending', fetchStatus: 'paused' },
        { status: 'success', fetchStatus: 'idle', data: { fiturAktif: ['presensi_pegawai'] } },
      ]) {
        assert.equal(buka(portal, lama, konteks), ANAK, JSON.stringify(konteks));
      }
    });

    it(`${portal}: larik tersimpan memuat presensi, atau tanpa identitas sekolah: tidak menahan`, () => {
      assert.equal(buka(portal, { ...lama, fiturAktif: ['presensi_pegawai'] }, MENUNGGU), ANAK);
      assert.equal(buka(portal, { ...lama, sekolahNama: null, bentukPendidikan: null }, MENUNGGU), ANAK);
    });
  }

});

describe('konteks gagal sementara rute presensi menjawab 403: tidak berputar', () => {
  const ANAK = 'isi-halaman';
  const lama = { ...SEKOLAH, userId: 7, accessToken: null, role: 'pegawai', fiturAktif: [], fiturAktifDiketahui: false };
  const jeda = (ms) => new Promise((r) => { setTimeout(r, ms); });

  /** Gerbang asli, pengamat konteks layout (useKonteks), dan halaman yang dipasang/dilepas mengikuti keluaran gerbang. */
  const jalankan = async (portalAsal) => {
    const qc = buatKlienKueri();
    klien.push(qc);
    const hitung = { konteks: 0, halaman: 0, pasang: 0, lepas: 0 };
    const server = {
      get: async () => { hitung.halaman += 1; await jeda(5); throw galatMati(); },
    };
    let pengamatGerbang = null;
    let pengamatLayout = null;
    let opsiGerbang = null;
    globalThis.__uji = {
      queryClient: qc,
      state: { user: lama },
      useQuery: (opsi) => {
        opsiGerbang = opsi;
        pengamatLayout ??= new QueryObserver(qc, {
          queryKey: opsi.queryKey,
          queryFn: async () => { hitung.konteks += 1; await jeda(5); throw galatHttp(500, {}); },
          retry: false,
          staleTime: 60_000,
        });
        pengamatGerbang ??= new QueryObserver(qc, opsi);
        return pengamatGerbang.getCurrentResult();
      },
    };
    const layar = renderDangkal((p) => m.gerbang.default(p), { portalAsal, children: ANAK });
    let lepasHalaman = null;
    let selesai = false;
    const selaraskan = () => {
      if (selesai) return;
      const terpasang = layar.render() === ANAK;
      if (terpasang && !lepasHalaman) {
        hitung.pasang += 1;
        // Diisi dulu: berlangganan memicu peristiwa cache yang memanggil fungsi ini lagi.
        lepasHalaman = () => {};
        lepasHalaman = new QueryObserver(qc, opsiRekap(server, 7, '2026-12-17')).subscribe(() => {});
      } else if (!terpasang && lepasHalaman) {
        hitung.lepas += 1;
        lepasHalaman();
        lepasHalaman = null;
      }
    };
    const lepasCache = qc.getQueryCache().subscribe(() => queueMicrotask(selaraskan));
    const lepasGerbang = pengamatGerbang.subscribe(() => {});
    const lepasLayout = pengamatLayout.subscribe(() => {});
    // Ditunggu sampai keadaannya tercapai dan tidak ada kueri berjalan, bukan dalam jendela tetap: mesin yang sibuk lambat.
    const batas = Date.now() + 10_000;
    while ((hitung.konteks < 2 || hitung.halaman < 1 || qc.isFetching() > 0) && Date.now() < batas) await jeda(10);
    await jeda(250); // Masih diamati sesudahnya: permintaan yang berputar akan menambah hitungan.
    selesai = true;
    lepasCache();
    lepasHalaman?.();
    lepasGerbang();
    lepasLayout();
    layar.bongkar();
    return { hitung, opsiGerbang };
  };

  for (const portal of ['presensi-pegawai', 'kepala-sekolah']) {
    it(`${portal}: halaman tidak dilepas, permintaan terbatas`, async () => {
      const { hitung } = await jalankan(portal);
      // Satu GET konteks pertama dan satu penyegaran sesudah 403; halaman dibaca sekali.
      assert.deepEqual(hitung, { konteks: 2, halaman: 1, pasang: 1, lepas: 0 });
    });
  }

  it('pengamat gerbang tidak menimpa `retry: false` milik kueri konteks', async () => {
    const { opsiGerbang } = await jalankan('kepala-sekolah');
    assert.equal(opsiGerbang.retry, false);
  });
});

describe('403 fitur presensi mati memperbarui status fitur dari server', () => {
  const tunggu = () => new Promise((r) => { setTimeout(r, 20); });
  /** Klien aplikasi dengan dua pengamat konteks (biasa dan sesi presensi terbatas) yang dihitung pemanggilannya. */
  const siapkan = () => {
    const qc = buatKlienKueri();
    klien.push(qc);
    const hitung = { biasa: 0, terbatas: 0 };
    const lepas = [['biasa', '/api/v1/konteks'], ['terbatas', '/api/v1/presensi-pegawai/konteks']].map(([nama, jalur]) => (
      new QueryObserver(qc, { queryKey: ['konteks', 7, jalur, null], queryFn: async () => { hitung[nama] += 1; return {}; }, staleTime: 60_000 }).subscribe(() => {})
    ));
    return { qc, hitung, lepas: () => lepas.forEach((l) => l()) };
  };
  const gagalKueri = async (qc, galat) => {
    await qc.fetchQuery({ queryKey: ['uji', Math.random()], queryFn: () => Promise.reject(galat), retry: false }).catch(() => {});
    await tunggu();
  };

  it('kueri baca (fiturMati) dan mutasi (403 mentah) memuat ulang konteks; konteks sesi terbatas tidak', async () => {
    const s = siapkan();
    await tunggu();
    await gagalKueri(s.qc, Object.assign(new Error('mati'), { fiturMati: true }));
    assert.deepEqual(s.hitung, { biasa: 2, terbatas: 1 });
    await new MutationObserver(s.qc, { mutationFn: () => Promise.reject(galatMati()) }).mutate().catch(() => {});
    await tunggu();
    assert.deepEqual(s.hitung, { biasa: 3, terbatas: 1 });
    s.lepas();
  });

  it('403 lain (fitur lain, akses) tidak memuat ulang konteks', async () => {
    const s = siapkan();
    await tunggu();
    await gagalKueri(s.qc, galatHttp(403, { msg: 'Fitur ini belum aktif.', kode: 'FITUR_TIDAK_AKTIF', fitur: 'lad' }));
    await gagalKueri(s.qc, Object.assign(new Error('akses'), { fiturMati: false }));
    await new MutationObserver(s.qc, { mutationFn: () => Promise.reject(galatHttp(403, { msg: 'Akses ditolak' })) }).mutate().catch(() => {});
    await tunggu();
    assert.deepEqual(s.hitung, { biasa: 1, terbatas: 1 });
    s.lepas();
  });
});

describe('teks pengaturan admin sesuai aturan lokasi server', () => {
  it('menyebut penolakan bila titik diisi, dan saat sakelar mati titik kosong berarti belum dapat presensi masuk', () => {
    const data = { lintang: -6.2, bujur: 106.8, radius_m: 150, jam_kerja: null };
    const halaman = pasang(() => m.admin.default(), { user: {}, jawabKueri: () => ({ isPending: false, isError: false, data }) });
    const form = cariNama(halaman.pohon(), 'FormPengaturan');
    const s = pasang((p) => form.type(p), { user: { ...SEKOLAH, fiturAktif: [] }, props: form.props, jawabKueri: () => ({}) });
    const teks = teksPohon(s.pohon());
    assert.doesNotMatch(teks, /penanda|bukan penolakan/);
    assert.match(teks, /tanpa lokasi, dengan ketelitian lokasi lebih buruk dari 100 meter, atau di luar area sekolah ditolak/);
    assert.match(teks, /ketelitian lokasi ponsel ikut diperhitungkan/);
    assert.match(teks, /Selama lintang dan bujur kosong atau belum ada jam kerja yang berlaku \(jam bawaan atau periode khusus\), pegawai belum dapat melakukan presensi masuk\./);
    assert.doesNotMatch(teks, /lokasi tidak diperiksa/);
    // Server menerima bila (jarak dikurangi akurasi) <= radius: tidak boleh menjanjikan batas jarak mutlak.
    assert.doesNotMatch(teks, /di luar radius|di luar \S+ meter|pasti ditolak/);
    s.layar.bongkar();
    halaman.layar.bongkar();
  });
});

describe('pengaturan admin terbuka saat sakelar mati (keputusan pemilik 17 Des, opsi A)', () => {
  const CATATAN = /Presensi pegawai belum aktif untuk sekolah ini\. Titik sekolah dan jam kerja dapat diisi lebih dulu\./;
  const DATA = { lintang: null, bujur: null, radius_m: 150, jam_kerja: null };
  const halaman = (user, kueri) => pasang(() => m.admin.default(), { user: { role: 'admin sekolah', ...user }, jawabKueri: () => kueri });
  const siap = { isPending: false, isError: false, data: DATA };

  it('sakelar mati: formulir dan keterangan belum aktif tampil', () => {
    const s = halaman({ ...SEKOLAH, fiturAktif: [] }, siap);
    const pohon = s.pohon();
    assert.match(teksPohon(pohon), CATATAN);
    assert.ok(cariNama(pohon, 'FormPengaturan'));
    s.layar.bongkar();
  });

  it('sakelar aktif atau belum diketahui: tanpa keterangan', () => {
    for (const user of [{ ...SEKOLAH, fiturAktif: ['presensi_pegawai'] }, { ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: false }, {}]) {
      const s = halaman(user, siap);
      assert.doesNotMatch(teksPohon(s.pohon()), /belum aktif/);
      s.layar.bongkar();
    }
  });

  it('server lama menolak 403 fitur mati: keterangan belum aktif dengan Coba lagi, bukan pesan server atau galat', () => {
    let diulang = 0;
    const s = halaman({ ...SEKOLAH, fiturAktif: [] }, {
      isPending: false, isError: true, error: { fiturMati: true, pesanPengguna: PESAN_MATI }, refetch: () => { diulang += 1; },
    });
    const pohon = s.pohon();
    const catatan = cariNama(pohon, 'CatatanBelumAktif');
    assert.ok(catatan, 'keterangan khusus, bukan PanelGalat');
    assert.equal(cariNama(pohon, 'PanelGalat'), null);
    assert.equal(cariNama(pohon, 'FormPengaturan'), null);
    const isi = pasang((p) => catatan.type(p), { user: {}, props: catatan.props });
    const teks = teksPohon(isi.pohon());
    assert.match(teks, /Presensi pegawai belum aktif untuk sekolah ini\. Titik sekolah dan jam kerja belum dapat dibuka\./);
    assert.ok(!teks.includes('diisi lebih dulu') && !teks.includes(PESAN_MATI));
    assert.doesNotMatch(teks, /\bAnda\b|siswa|—/i);
    catatan.props.onUlang();
    assert.equal(diulang, 1);
    isi.layar.bongkar();
    s.layar.bongkar();
  });

  it('galat lain tetap PanelGalat', () => {
    const s = halaman({}, { isPending: false, isError: true, error: { fiturMati: false, pesanPengguna: 'x' } });
    assert.ok(cariNama(s.pohon(), 'PanelGalat'));
    assert.equal(cariNama(s.pohon(), 'CatatanBelumAktif'), null);
    s.layar.bongkar();
  });
});
