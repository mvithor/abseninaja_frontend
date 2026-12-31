// Sambungan halaman Versi Aplikasi: komponen sungguhan dijalankan dengan hook tiruan, penyimpan kunci dan QueryClient
// sungguhan. Yang dijaga: apa yang terkirim, kapan dialog muncul, kapan terkunci, dan bahwa hasil satu platform tidak
// menempel pada platform lain.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import {
  PESAN_BENTUK_ASING, PESAN_BUKAN_SUPER_ADMIN, PESAN_MUAT_GAGAL, ambilVersiAplikasi,
} from './permintaanVersiAplikasi.js';
import { PESAN_VERSI_BERUBAH, buatServerTiruanVersi } from './serverTiruanVersi.js';
import { PESAN_LAYANAN_BELUM_TERSEDIA } from '../../../utils/hasilTidakPasti.js';
import { pasangDomUji } from '../../../utils/ujiDom.js';

const URL_ANDROID = 'https://play.google.com/store/apps/details?id=com.mobile_abseninaja';
const URL_IOS = 'https://apps.apple.com/id/app/abseninaja/id123';

const kosong = (platform) => ({
  platform, versi_terbaru: null, kode_build_terbaru: null, kode_build_minimum: null, url_unduh: null, pesan: null,
  diubah_oleh: null, diubah_pada: null,
});
const android = (ubah = {}) => ({
  platform: 'android', versi_terbaru: '3.0.0', kode_build_terbaru: 300, kode_build_minimum: 100, url_unduh: URL_ANDROID,
  pesan: null, diubah_oleh: 7, diubah_pada: '2026-11-28T03:00:00.000Z', ...ubah,
});
const ios = (ubah = {}) => ({
  platform: 'ios', versi_terbaru: '3.0.0', kode_build_terbaru: 50, kode_build_minimum: 10, url_unduh: URL_IOS,
  pesan: null, diubah_oleh: 7, diubah_pada: '2026-11-28T03:00:00.000Z', ...ubah,
});

const KUNCI = ['versi-aplikasi', 7];
const peristiwa = { preventDefault: () => {} };

let m;
let qc;

before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', href: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji(
    {
      kartu: 'src/apps/super-admin/versi-aplikasi/KartuVersiPlatform.jsx',
      form: 'src/apps/super-admin/versi-aplikasi/FormVersiPlatform.jsx',
      dialog: 'src/apps/super-admin/versi-aplikasi/DialogNaikkanMinimum.jsx',
      ringkasan: 'src/apps/super-admin/versi-aplikasi/RingkasanTersimpan.jsx',
      peringatan: 'src/apps/super-admin/versi-aplikasi/PeringatanPerubahanServer.jsx',
      halaman: 'src/views/apps/super-admin/versi-aplikasi/VersiAplikasi.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$':
          'export default { get: (...a) => globalThis.__klien.get(...a), put: (...a) => globalThis.__klien.put(...a) };',
      },
    },
  );
});

/** Satu kartu platform dengan mutasi tiruan yang mencatat kiriman. */
function pasangKartu(platform, awal) {
  const keadaan = { opsi: null, kiriman: [] };
  const pakaiMutasi = (opsi) => {
    keadaan.opsi = opsi;
    return { mutate: (isi) => keadaan.kiriman.push(isi), isPending: false };
  };
  const r = renderDangkal(m.kartu.default, { platform, userId: 7, awal });
  const render = () => {
    globalThis.__uji.useMutation = pakaiMutasi;
    return r.render();
  };
  globalThis.__uji.useMutation = pakaiMutasi;
  render();
  const kartu = {
    keadaan,
    render,
    form: () => cariNama(render(), 'FormVersiPlatform').props,
    dialog: () => cariNama(render(), 'DialogNaikkanMinimum')?.props ?? null,
    panel: () => cariNama(render(), 'PanelHasilTidakPasti').props,
    tinjau: () => cariNama(render(), 'PeringatanPerubahanServer')?.props ?? null,
    ringkasan: () => cariNama(render(), 'RingkasanTersimpan').props.tersimpan,
    isi: (bidang) => {
      for (const [nama, nilai] of Object.entries(bidang)) kartu.form().onUbah(nama, nilai);
    },
    simpan: () => kartu.form().onSimpan(peristiwa),
    sesi: () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() }),
    sukses: async (data, isi = {}, konteks = kartu.sesi()) => {
      await keadaan.opsi.onSuccess({ data, pesan: 'Versi aplikasi berhasil disimpan.' }, isi, konteks);
      keadaan.opsi.onSettled();
    },
    gagal: async (galat, konteks = kartu.sesi()) => {
      await keadaan.opsi.onError(galat, {}, konteks);
      keadaan.opsi.onSettled();
    },
  };
  return kartu;
}

/**
 * Kartu Android di atas server tiruan. Pengamat kueri dipasang seperti yang dilakukan halaman, sehingga muat ulang
 * sungguhan berjalan.
 */
function denganServer({ muat } = {}) {
  const server = buatServerTiruanVersi({ android: android(), ios: ios() });
  globalThis.__klien = server;
  const lepas = new QueryObserver(qc, {
    queryKey: KUNCI,
    queryFn: muat ? () => muat(server)
      : async () => (await server.get('/api/v1/super-admin/versi-aplikasi')).data.data,
    staleTime: Infinity,
  }).subscribe(() => {});
  return { server, k: pasangKartu('android', android()), lepas };
}

/** Menjalankan kiriman terakhir seperti TanStack: mutationFn, onSuccess atau onError, lalu onSettled. */
async function jalankan(k) {
  k.render();
  const isi = k.keadaan.kiriman.at(-1);
  const konteks = k.sesi();
  let hasil;
  try {
    hasil = await k.keadaan.opsi.mutationFn(isi);
  } catch (err) {
    await k.gagal(err, konteks);
    return err;
  }
  await k.keadaan.opsi.onSuccess(hasil, isi, konteks);
  k.keadaan.opsi.onSettled();
  return null;
}

const jeda = () => new Promise((selesai) => { setTimeout(selesai, 5); });

beforeEach(() => {
  m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(KUNCI, { android: android(), ios: ios() });
  globalThis.__klien = { get: async () => assert.fail('GET tak terduga'), put: async () => assert.fail('PUT tak terduga') };
  globalThis.__uji = {
    queryClient: qc,
    useQuery: (opsi) => ({ data: qc.getQueryData(opsi.queryKey) }),
    useMutation: () => ({ mutate: () => {}, isPending: false }),
    state: { user: { userId: 7 } },
  };
});

const putus = () => new Error('Network Error');
const galat400 = (msg, kode) => Object.assign(new Error('400'), { response: { status: 400, data: { msg, kode } } });

describe('kapan permintaan dikirim', () => {
  it('pengaturan pertama Android: alamat sudah terisi, angka dikirim sebagai angka, tanpa dialog', () => {
    qc.setQueryData(KUNCI, { android: kosong('android'), ios: ios() });
    const k = pasangKartu('android', kosong('android'));
    k.isi({ versi_terbaru: '3.0.0', kode_build_terbaru: '300' });
    k.simpan();
    assert.equal(k.dialog(), null);
    assert.deepEqual(k.keadaan.kiriman, [{
      platform: 'android',
      dasar: kosong('android'),
      badan: {
        versi_terbaru: '3.0.0', kode_build_terbaru: 300, kode_build_minimum: 1, url_unduh: URL_ANDROID, pesan: null,
      },
    }]);
  });

  it('isian tidak sah tidak dikirim, galat sampai pada bidangnya, dan hilang saat diubah', () => {
    const k = pasangKartu('android', android());
    k.isi({ kode_build_terbaru: '3e2' });
    k.simpan();
    assert.equal(k.keadaan.kiriman.length, 0);
    assert.equal(k.dialog(), null);
    assert.match(k.form().galat.kode_build_terbaru, /angka bulat/);
    k.isi({ kode_build_terbaru: '310' });
    assert.equal(k.form().galat.kode_build_terbaru, undefined);
  });

  it('tanpa perubahan tidak ada kiriman', () => {
    const k = pasangKartu('android', android());
    k.simpan();
    assert.equal(k.keadaan.kiriman.length, 0);
    assert.equal(k.form().adaPerubahan, false);
  });

  it('hanya menambah spasi ujung tidak mengirim apa pun', () => {
    const k = pasangKartu('android', android());
    k.isi({ pesan: '   ', versi_terbaru: '3.0.0 ' });
    k.simpan();
    assert.equal(k.form().adaPerubahan, false);
    assert.equal(k.keadaan.kiriman.length, 0);
  });

  it('dua kali tekan simpan dalam satu tik hanya mengirim sekali, lalu terbuka sesudah selesai', () => {
    const k = pasangKartu('android', android());
    k.isi({ pesan: 'Halo' });
    const { onSimpan } = k.form();
    onSimpan(peristiwa);
    onSimpan(peristiwa);
    assert.equal(k.keadaan.kiriman.length, 1);
    k.keadaan.opsi.onSettled();
    k.simpan();
    assert.equal(k.keadaan.kiriman.length, 2);
  });

  it('mutasi tidak dijeda saat luring, tidak diulang, dan kuncinya per platform', () => {
    const a = pasangKartu('android', android());
    const b = pasangKartu('ios', ios());
    a.render();
    const opsiA = a.keadaan.opsi;
    b.render();
    assert.equal(opsiA.networkMode, 'always');
    assert.equal(opsiA.retry, false);
    assert.deepEqual(opsiA.mutationKey, ['simpan-edit', 'versi-aplikasi', '7', 'android']);
    assert.deepEqual(b.keadaan.opsi.mutationKey, ['simpan-edit', 'versi-aplikasi', '7', 'ios']);
  });

  it('fungsi mutasi mengirim satu PUT ke platform kartu itu, tanpa membaca data lebih dulu', async () => {
    const jalur = [];
    globalThis.__klien.put = async (url, badan) => {
      jalur.push(['put', url, badan.pesan]);
      return { data: { data: ios({ pesan: 'Halo' }) } };
    };
    const k = pasangKartu('ios', ios());
    k.isi({ pesan: 'Halo' });
    k.simpan();
    await k.keadaan.opsi.mutationFn(k.keadaan.kiriman[0]);
    assert.deepEqual(jalur, [['put', '/api/v1/super-admin/versi-aplikasi/ios', 'Halo']]);
  });
});

describe('konfirmasi kenaikan minimum', () => {
  const naik = () => {
    const k = pasangKartu('android', android());
    k.isi({ kode_build_minimum: '300' });
    k.simpan();
    return k;
  };

  it('kenaikan membuka dialog berisi platform, nilai lama dan baru, tanpa permintaan', () => {
    const k = naik();
    assert.equal(k.keadaan.kiriman.length, 0);
    const d = k.dialog();
    assert.equal(d.platform, 'android');
    assert.equal(d.minimumLama, 100);
    assert.equal(d.minimumBaru, 300);
  });

  it('batal: dialog tutup dan tidak ada permintaan, isian tetap', () => {
    const k = naik();
    k.dialog().onBatal();
    assert.equal(k.dialog(), null);
    assert.equal(k.keadaan.kiriman.length, 0);
    assert.equal(k.form().isian.kode_build_minimum, '300');
  });

  it('simpan lagi saat dialog terbuka tidak mengirim apa pun, juga bila isian sudah berganti', () => {
    const k = naik();
    k.isi({ kode_build_minimum: '1' });
    k.simpan();
    assert.equal(k.keadaan.kiriman.length, 0);
    assert.equal(k.dialog().minimumBaru, 300);
  });

  it('dua kali tekan konfirmasi dalam satu tik hanya mengirim sekali', () => {
    const k = naik();
    const { onKonfirmasi } = k.dialog();
    onKonfirmasi();
    onKonfirmasi();
    assert.equal(k.keadaan.kiriman.length, 1);
    assert.equal(k.keadaan.kiriman[0].badan.kode_build_minimum, 300);
    assert.equal(k.dialog(), null);
    k.simpan();
    assert.equal(k.keadaan.kiriman.length, 1);
  });

  it('minimum turun atau tetap tidak memerlukan dialog', () => {
    for (const nilai of ['1', '100']) {
      const k = pasangKartu('android', android());
      k.isi({ kode_build_minimum: nilai, pesan: 'x' });
      k.simpan();
      assert.equal(k.dialog(), null, nilai);
      assert.equal(k.keadaan.kiriman.length, 1, nilai);
    }
  });

  it('nilai tersimpan berubah saat dialog terbuka: dialog ditutup dan harus dikonfirmasi ulang', () => {
    const k = naik();
    qc.setQueryData(KUNCI, { android: android({ kode_build_minimum: 1 }), ios: ios() });
    assert.equal(k.dialog(), null);
    assert.equal(k.keadaan.kiriman.length, 0);
    k.simpan();
    assert.equal(k.dialog(), null);
    k.tinjau().onPertahankan();
    assert.equal(k.dialog(), null);
    assert.equal(k.keadaan.kiriman.length, 0);
    k.simpan();
    assert.equal(k.dialog().minimumLama, 1);
  });
});

describe('sesudah jawaban server', () => {
  it('sukses menyetel isian dari jawaban, menampilkan pesan yang menetap, dan memuat ulang', async () => {
    const dipanggil = [];
    const asli = qc.invalidateQueries.bind(qc);
    qc.invalidateQueries = (filter, ...sisa) => { dipanggil.push(filter.queryKey); return asli(filter, ...sisa); };
    const k = pasangKartu('android', android());
    k.isi({ pesan: '  Halo  ' });
    k.simpan();
    await k.sukses(android({ pesan: 'Halo', diubah_pada: '2026-11-28T05:00:00.000Z' }));
    assert.match(k.form().pesanSukses, /Android.*berhasil disimpan/);
    assert.equal(k.form().isian.pesan, 'Halo');
    assert.equal(k.form().adaPerubahan, false);
    assert.equal(k.form().dataBerubah, false);
    assert.equal(qc.getQueryData(KUNCI).android.pesan, 'Halo');
    assert.deepEqual(qc.getQueryData(KUNCI).ios, ios());
    assert.deepEqual(dipanggil, [KUNCI]);
  });

  it('hasil Android tidak menempel pada kartu iOS', async () => {
    const a = pasangKartu('android', android());
    const b = pasangKartu('ios', ios());
    b.isi({ pesan: 'Draf iOS' });
    a.isi({ pesan: 'Halo' });
    a.simpan();
    await a.sukses(android({ pesan: 'Halo' }));
    assert.equal(b.form().pesanSukses, '');
    assert.equal(b.form().isian.pesan, 'Draf iOS');
    assert.equal(b.form().dataBerubah, false);

    a.isi({ pesan: 'Lagi' });
    a.simpan();
    await a.gagal(putus());
    assert.ok(a.panel().entri);
    assert.equal(b.panel().entri, null);
    assert.equal(b.form().terkunci, false);
    b.simpan();
    assert.equal(b.keadaan.kiriman.length, 1);
  });

  it('muat ulang lama yang masih berjalan tidak menimpa hasil simpan', async () => {
    const k = pasangKartu('android', android());
    let selesaikan;
    const lama = qc.fetchQuery({
      queryKey: KUNCI, queryFn: () => new Promise((resolve) => { selesaikan = resolve; }), staleTime: 0,
    }).catch(() => {});
    await new Promise((r) => setTimeout(r, 0));
    await k.sukses(android({ pesan: 'Baru' }));
    selesaikan({ android: android({ pesan: 'Usang' }), ios: ios() });
    await lama;
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(qc.getQueryData(KUNCI).android.pesan, 'Baru');
  });

  it('putus jaringan: terkunci sampai muat ulang berhasil, tanpa kirim ulang otomatis', async () => {
    const k = pasangKartu('android', android());
    k.isi({ pesan: 'Halo' });
    k.simpan();
    await k.gagal(putus());
    assert.match(k.panel().entri.pesan, /^Android: .*belum dapat dipastikan/);
    assert.equal(k.form().terkunci, true);
    k.simpan();
    k.isi({ pesan: 'diabaikan' });
    assert.equal(k.keadaan.kiriman.length, 1);
    assert.equal(k.form().isian.pesan, 'Halo');
    assert.equal(k.form().galatSimpan, '');
  });

  it('muat ulang yang berhasil membuka kunci; isian yang diubah tetap dan catatannya menyebut bidangnya', async () => {
    const { QueryObserver } = await import('@tanstack/react-query');
    const lepas = new QueryObserver(qc, {
      queryKey: KUNCI, queryFn: async () => ({ android: android({ kode_build_terbaru: 305 }), ios: ios() }),
      staleTime: Infinity,
    }).subscribe(() => {});
    const k = pasangKartu('android', android());
    k.isi({ pesan: 'Halo' });
    k.simpan();
    await k.gagal(putus());
    await k.panel().onMuatUlang();
    lepas();
    assert.equal(k.panel().entri, null);
    assert.equal(k.form().isian.pesan, 'Halo');
    assert.equal(k.form().isian.kode_build_terbaru, '300');
    assert.ok(k.tinjau());
    k.tinjau().onPertahankan();
    assert.equal(k.form().isian.pesan, 'Halo');
    assert.equal(k.form().isian.kode_build_terbaru, '305');
    const catatan = cariNama(k.render(), 'CatatanSesudahMuatUlang');
    assert.match(teksPohon(catatan.props.children), /belum sama dengan data server: Pesan Pembaruan/);
    assert.equal(k.keadaan.kiriman.length, 1);
  });

  it('galat 400 dari server menetap di dekat isian dan urutan minimum memuat ulang', async () => {
    const dipanggil = [];
    qc.invalidateQueries = async (filter) => { dipanggil.push(filter.queryKey); };
    const k = pasangKartu('android', android());
    k.isi({ pesan: 'Halo' });
    k.simpan();
    const pesan = 'kode_build_minimum hanya boleh dinaikkan sampai 300.';
    await k.gagal(galat400(pesan, 'URUTAN_VERSI_MINIMUM'));
    assert.equal(k.form().galatSimpan, pesan);
    assert.equal(k.form().galat.kode_build_minimum, pesan);
    assert.equal(k.form().terkunci, false);
    assert.equal(k.panel().entri, null);
    assert.deepEqual(dipanggil, [KUNCI]);
  });

  it('jawaban dari sesi lama tidak menulis cache, pesan, atau kunci', async () => {
    const k = pasangKartu('android', android());
    const lama = k.sesi();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    await k.sukses(android({ pesan: 'Lama' }), {}, lama);
    await k.gagal(putus(), lama);
    assert.equal(qc.getQueryData(KUNCI).android.pesan, null);
    assert.equal(k.form().pesanSukses, '');
    assert.equal(k.panel().entri, null);
  });
});

describe('dua kali simpan berturut-turut', () => {
  for (const [nama, gangguan] of [['belum selesai', 'getMacet'], ['gagal', 'getPutus']]) {
    it(`menaikkan minimum ke rilis baru saat muat ulang latar ${nama}: penanda diambil dari jawaban PUT`, async () => {
      const { server, k, lepas } = denganServer();
      // Sejak sini tidak ada pembacaan data yang berhasil.
      server[gangguan] = true;
      k.isi({ kode_build_terbaru: '400' });
      k.simpan();
      assert.equal(await jalankan(k), null);
      const penandaPertama = server.data().android.diubah_pada;

      k.isi({ kode_build_minimum: '400' });
      k.simpan();
      assert.equal(k.dialog().minimumLama, 100);
      assert.equal(k.dialog().kodeBuildTersimpan, 400);
      k.dialog().onKonfirmasi();
      assert.equal(await jalankan(k), null);
      lepas();

      assert.equal(server.data().android.kode_build_minimum, 400);
      assert.deepEqual(
        server.catatan.filter(([metode]) => metode === 'put').map(([, , badan]) => badan.diubah_pada_diharapkan),
        [android().diubah_pada, penandaPertama],
      );
      assert.match(k.form().pesanSukses, /minimum 400/);
    });
  }
});

describe('simpan ditolak karena versi sudah berubah (409)', () => {
  it('pesan menetap, data dimuat ulang, isian yang diubah tetap, dan simpan berikutnya dihitung ulang', async () => {
    const { server, k, lepas } = denganServer();
    k.isi({ kode_build_minimum: '300', pesan: 'Draf' });
    k.simpan();
    server.ubahOlehAdminLain('android', { kode_build_terbaru: 350, kode_build_minimum: 1 });
    k.dialog().onKonfirmasi();
    const err = await jalankan(k);
    assert.equal(err.response.status, 409);
    await jeda();

    assert.equal(k.form().galatSimpan, PESAN_VERSI_BERUBAH);
    assert.equal(k.form().usang, null);
    assert.equal(k.form().tersimpan.kode_build_minimum, 100);
    assert.equal(k.ringkasan().kode_build_minimum, 1);
    assert.deepEqual(
      [k.form().isian.kode_build_terbaru, k.form().isian.kode_build_minimum, k.form().isian.pesan],
      ['300', '300', 'Draf'],
    );
    k.simpan();
    assert.equal(k.keadaan.kiriman.length, 1);
    k.tinjau().onPertahankan();
    assert.equal(k.tinjau(), null);
    assert.equal(k.form().galatSimpan, '');
    assert.equal(k.form().tersimpan.kode_build_minimum, 1);
    assert.deepEqual(
      [k.form().isian.kode_build_terbaru, k.form().isian.kode_build_minimum, k.form().isian.pesan],
      ['350', '300', 'Draf'],
    );
    assert.equal(k.dialog(), null);
    assert.equal(k.form().terkunci, false);
    assert.equal(k.panel().entri, null);
    assert.equal(k.keadaan.kiriman.length, 1);
    assert.deepEqual(server.catatan.map(([metode]) => metode), ['put', 'get']);
    assert.equal(server.data().android.kode_build_minimum, 1);

    k.simpan();
    assert.equal(k.keadaan.kiriman.length, 1);
    assert.deepEqual(
      [k.dialog().minimumLama, k.dialog().minimumBaru, k.dialog().kodeBuildTersimpan], [1, 300, 350],
    );
    k.dialog().onKonfirmasi();
    assert.equal(await jalankan(k), null);
    lepas();
    assert.equal(server.data().android.kode_build_minimum, 300);
    assert.equal(server.data().android.kode_build_terbaru, 350);
    assert.equal(k.form().galatSimpan, '');
  });

  /** Simpan pesan "Draf" yang ditolak 409; `siapkan` mengatur keadaan server sebelum kiriman dijalankan. */
  const bentrok = async (siapkan = {}) => {
    const alat = denganServer();
    alat.k.isi({ pesan: 'Draf' });
    alat.k.simpan();
    alat.server.ubahOlehAdminLain('android', { kode_build_terbaru: 350 });
    Object.assign(alat.server, siapkan);
    await jalankan(alat.k);
    await jeda();
    return alat;
  };

  it('hanya diubah_pada yang berganti: sesudah dipertahankan, simpan berikutnya memakai penanda baru', async () => {
    const { server, k, lepas } = denganServer();
    k.isi({ pesan: 'Draf' });
    k.simpan();
    // Admin lain menyimpan nilai yang sama persis; pengubahnya juga akun yang sama.
    server.ubahOlehAdminLain('android', { diubah_oleh: 7 });
    assert.equal((await jalankan(k)).response.status, 409);
    await jeda();
    k.tinjau().onPertahankan();
    k.simpan();
    assert.equal(await jalankan(k), null);
    lepas();
    assert.equal(server.data().android.pesan, 'Draf');
  });

  it('selama muat ulang belum selesai, simpan ditahan', async () => {
    const { k, lepas } = await bentrok({ getMacet: true });
    assert.deepEqual(k.form().usang, { memuat: true, galat: '' });
    k.simpan();
    lepas();
    assert.equal(k.keadaan.kiriman.length, 1);
  });

  it('muat ulang gagal: ada tombol muat ulang, simpan ditahan sampai berhasil, isian tetap', async () => {
    const { server, k, lepas } = await bentrok({ getPutus: true });
    const gagal = { memuat: false, galat: 'Gagal memuat ulang data. Periksa koneksi lalu coba lagi.' };
    assert.deepEqual(k.form().usang, gagal);
    assert.equal(k.form().galatSimpan, PESAN_VERSI_BERUBAH);
    k.simpan();
    assert.equal(k.keadaan.kiriman.length, 1);

    await k.form().onMuatUlang();
    assert.deepEqual(k.form().usang, gagal);

    server.getPutus = false;
    await k.form().onMuatUlang();
    assert.equal(k.form().usang, null);
    assert.equal(k.form().galatSimpan, PESAN_VERSI_BERUBAH);
    k.tinjau().onPertahankan();
    assert.deepEqual([k.form().isian.pesan, k.form().isian.kode_build_terbaru], ['Draf', '350']);
    assert.equal(k.keadaan.kiriman.length, 1);
    k.simpan();
    assert.equal(await jalankan(k), null);
    lepas();
    assert.equal(server.data().android.pesan, 'Draf');
  });

  it('data terbaru yang datang lewat muat ulang halaman juga melepas tahanan', async () => {
    const { server, k, lepas } = await bentrok({ getPutus: true });
    assert.ok(k.form().usang);
    qc.setQueryData(KUNCI, server.data());
    assert.equal(k.form().usang, null);
    k.tinjau().onPertahankan();
    k.simpan();
    lepas();
    assert.equal(k.keadaan.kiriman.length, 2);
  });
});

describe('penanda sesudah hasil tidak pasti', () => {
  for (const [nama, kirimPertama] of [
    ['kiriman tersimpan tetapi jawabannya hilang', (server) => async (...argumen) => {
      server.jawabanPutHilang = true;
      try { return await server.putAsli(...argumen); } finally { server.jawabanPutHilang = false; }
    }],
    ['di server hanya diubah_pada yang berganti', (server) => async () => {
      server.ubahOlehAdminLain('android', { diubah_oleh: 7 });
      throw putus();
    }],
  ]) {
    it(`${nama}: sesudah muat ulang, simpan berikutnya memakai penanda data baru`, async () => {
      const { server, k, lepas } = denganServer();
      server.putAsli = server.put;
      server.put = kirimPertama(server);
      k.isi({ pesan: 'Pertama' });
      k.simpan();
      await jalankan(k);
      assert.ok(k.panel().entri);

      server.put = server.putAsli;
      await k.panel().onMuatUlang();
      assert.equal(k.panel().entri, null);
      const penandaBaru = server.data().android.diubah_pada;
      // Kiriman yang ternyata masuk tidak perlu ditinjau; yang lain menunggu pilihan.
      assert.equal(Boolean(k.tinjau()), server.data().android.pesan !== 'Pertama');
      k.tinjau()?.onPertahankan();
      k.isi({ pesan: 'Kedua' });
      k.simpan();
      assert.equal(await jalankan(k), null);
      lepas();
      assert.equal(
        server.catatan.filter(([metode]) => metode === 'put').at(-1)[2].diubah_pada_diharapkan, penandaBaru,
      );
      assert.equal(server.data().android.pesan, 'Kedua');
    });
  }
});

describe('data server berganti selagi ada isian yang belum disimpan', () => {
  const penandaPut = (server, platform) => server.catatan
    .filter(([metode, jalur]) => metode === 'put' && jalur.endsWith(`/${platform}`))
    .map(([, , badan]) => badan.diubah_pada_diharapkan);

  it('simpan platform sebelah: kartu lain tidak memajukan penanda dan tidak dapat menimpa diam-diam', async () => {
    const { server, k: a, lepas } = denganServer();
    const b = pasangKartu('ios', ios());
    a.isi({ pesan: 'Rilis Android' });
    b.isi({ versi_terbaru: '3.1.0', kode_build_terbaru: '60', pesan: 'Rilis iOS' });
    const hotfix = server.ubahOlehAdminLain('ios', {
      versi_terbaru: '3.2.0', kode_build_terbaru: 70, kode_build_minimum: 25, pesan: 'Hotfix',
    });
    a.simpan();
    assert.equal(await jalankan(a), null);
    await jeda();

    assert.deepEqual(b.form().tersimpan, ios());
    assert.deepEqual(b.ringkasan(), hotfix);
    assert.equal(b.form().isian.pesan, 'Rilis iOS');
    assert.equal(b.form().isian.kode_build_minimum, '10');
    assert.ok(b.tinjau());
    b.simpan();
    lepas();
    assert.equal(b.keadaan.kiriman.length, 0);
    assert.deepEqual(penandaPut(server, 'ios'), []);
    assert.deepEqual(server.data().ios, hotfix);
  });

  it('muat ulang latar saat minimum server naik: minimum tidak turun tanpa pilihan eksplisit', async () => {
    const { server, k, lepas } = denganServer();
    k.isi({ kode_build_minimum: '200' });
    server.ubahOlehAdminLain('android', { kode_build_minimum: 250 });
    await qc.refetchQueries({ queryKey: KUNCI });

    assert.deepEqual(k.form().tersimpan, android());
    assert.equal(k.ringkasan().kode_build_minimum, 250);
    assert.ok(k.tinjau());
    k.simpan();
    lepas();
    assert.equal(k.keadaan.kiriman.length, 0);
    assert.equal(k.dialog(), null);
    assert.equal(server.data().android.kode_build_minimum, 250);
  });
  it('tidak ada isian yang diubah: formulir mengikuti data server baru', () => {
    const k = pasangKartu('android', android());
    const baru = android({ kode_build_minimum: 250, diubah_pada: '2026-11-28T06:00:01.000Z' });
    qc.setQueryData(KUNCI, { android: baru, ios: ios() });
    assert.equal(k.tinjau(), null);
    assert.deepEqual(k.form().tersimpan, baru);
    assert.equal(k.form().isian.kode_build_minimum, '250');
    assert.equal(k.form().adaPerubahan, false);
    assert.equal(k.form().dataBerubah, true);
  });

  /** Isian "Draf" dan minimum 200 selagi admin lain menaikkan minimum menjadi 250. */
  const bertinjau = async () => {
    const alat = denganServer();
    alat.k.isi({ kode_build_minimum: '200', pesan: 'Draf' });
    alat.server.ubahOlehAdminLain('android', { kode_build_terbaru: 350, kode_build_minimum: 250 });
    await qc.refetchQueries({ queryKey: KUNCI });
    return alat;
  };

  it('peringatan memuat tiap bidang berbeda, nilai yang akan tertimpa, dan penurunan minimum', async () => {
    const { k, lepas } = await bertinjau();
    lepas();
    const { tinjauan } = k.tinjau();
    assert.deepEqual(tinjauan.perbedaan, [
      { bidang: 'kode_build_terbaru', lama: '300', server: '350', isian: '300', diubah: false },
      { bidang: 'kode_build_minimum', lama: '100', server: '250', isian: '200', diubah: true },
      { bidang: 'pesan', lama: 'Kosong', server: 'Kosong', isian: 'Draf', diubah: true },
    ]);
    assert.deepEqual(tinjauan.tertimpa, [
      { bidang: 'kode_build_minimum', server: '250', isian: '200' },
      { bidang: 'pesan', server: 'Kosong', isian: 'Draf' },
    ]);
    assert.deepEqual(tinjauan.minimumTurun, { dari: 250, ke: 200 });
    assert.equal(k.form().ditinjau, true);
    k.isi({ pesan: 'diabaikan selama ditinjau' });
    assert.equal(k.form().isian.pesan, 'Draf');
  });

  it('Pakai Data Server membuang isian tanpa mengirim apa pun', async () => {
    const { server, k, lepas } = await bertinjau();
    k.tinjau().onPakaiServer();
    lepas();
    assert.equal(k.tinjau(), null);
    assert.deepEqual(k.form().tersimpan, server.data().android);
    assert.deepEqual([k.form().isian.kode_build_minimum, k.form().isian.pesan], ['250', '']);
    assert.equal(k.form().adaPerubahan, false);
    assert.equal(k.keadaan.kiriman.length, 0);
  });

  it('Pertahankan Isian Saya memindahkan pijakan; PUT baru terkirim sesudah Simpan ditekan', async () => {
    const { server, k, lepas } = await bertinjau();
    const penanda = server.data().android.diubah_pada;
    k.tinjau().onPertahankan();
    assert.equal(k.keadaan.kiriman.length, 0);
    assert.equal(k.dialog(), null);
    assert.deepEqual(k.form().tersimpan, server.data().android);
    assert.deepEqual(
      [k.form().isian.kode_build_terbaru, k.form().isian.kode_build_minimum, k.form().isian.pesan],
      ['350', '200', 'Draf'],
    );
    k.simpan();
    // 200 di bawah pijakan baru 250 adalah penurunan: tanpa dialog.
    assert.equal(k.dialog(), null);
    assert.equal(await jalankan(k), null);
    lepas();
    assert.deepEqual(penandaPut(server, 'android'), [penanda]);
    assert.equal(server.data().android.kode_build_minimum, 200);
  });

  it('dialog kenaikan dan validasi dihitung terhadap pijakan baru', () => {
    const k = pasangKartu('android', android());
    k.isi({ kode_build_minimum: '200' });
    qc.setQueryData(KUNCI, {
      android: android({ kode_build_minimum: 50, kode_build_terbaru: 150, diubah_pada: '2026-11-28T06:00:01.000Z' }),
      ios: ios(),
    });
    k.tinjau().onPertahankan();
    k.simpan();
    assert.equal(k.dialog(), null);
    assert.match(k.form().galat.kode_build_minimum, /150/);
    k.isi({ kode_build_minimum: '150' });
    k.simpan();
    assert.deepEqual([k.dialog().minimumLama, k.dialog().minimumBaru], [50, 150]);
    assert.equal(k.keadaan.kiriman.length, 0);
  });

  it('server berganti lagi saat peringatan terbuka: peringatan mengikuti, pilihan berlaku pada nilai yang tampil', async () => {
    for (const pilihan of ['onPakaiServer', 'onPertahankan']) {
      const { server, k, lepas } = await bertinjau();
      server.ubahOlehAdminLain('android', { kode_build_minimum: 260 });
      await qc.refetchQueries({ queryKey: KUNCI });
      const peringatan = k.tinjau();
      assert.equal(peringatan.tinjauan.minimumTurun.dari, 260);
      assert.equal(k.form().tersimpan.kode_build_minimum, 100);
      const tampil = server.data().android;

      // Data berganti sekali lagi sebelum layar diperbarui: yang ditekan adalah nilai yang masih tampil.
      server.ubahOlehAdminLain('android', { kode_build_minimum: 270 });
      await qc.refetchQueries({ queryKey: KUNCI });
      peringatan[pilihan]();
      if (pilihan === 'onPakaiServer') {
        // Tidak ada lagi isian yang diubah, jadi formulir langsung mengikuti yang terbaru.
        assert.equal(k.tinjau(), null);
        assert.equal(k.form().isian.kode_build_minimum, '270');
      } else {
        assert.deepEqual(k.form().tersimpan, tampil);
        assert.equal(k.tinjau().tinjauan.minimumTurun.dari, 270);
      }
      assert.equal(k.keadaan.kiriman.length, 0);
      lepas();
      qc.setQueryData(KUNCI, { android: android(), ios: ios() });
    }
  });

  it('hasil tidak pasti yang ternyata masuk: tidak ada yang ditinjau dan formulir mengikuti server', async () => {
    const { server, k, lepas } = denganServer();
    server.jawabanPutHilang = true;
    k.isi({ pesan: 'Masuk', kode_build_terbaru: '310' });
    k.simpan();
    await jalankan(k);
    assert.ok(k.panel().entri);
    await k.panel().onMuatUlang();
    lepas();
    assert.equal(k.tinjau(), null);
    assert.deepEqual(k.form().tersimpan, server.data().android);
    assert.equal(k.form().adaPerubahan, false);
  });

  it('hasil tidak pasti pada isian berspasi ujung yang ternyata masuk tidak perlu ditinjau', async () => {
    const { server, k, lepas } = denganServer();
    server.jawabanPutHilang = true;
    k.isi({ pesan: 'Masuk ' });
    k.simpan();
    await jalankan(k);
    await k.panel().onMuatUlang();
    lepas();
    assert.equal(server.data().android.pesan, 'Masuk');
    assert.equal(k.tinjau(), null);
    assert.equal(k.form().isian.pesan, 'Masuk');
  });

  it('pemberitahuan "formulir sudah mengikuti" tidak tertinggal saat perubahan berikutnya harus ditinjau', () => {
    const k = pasangKartu('android', android());
    qc.setQueryData(KUNCI, { android: android({ diubah_pada: '2026-11-28T06:00:01.000Z' }), ios: ios() });
    assert.equal(k.form().dataBerubah, true);
    k.isi({ pesan: 'Draf' });
    qc.setQueryData(KUNCI, { android: android({ diubah_pada: '2026-11-28T06:00:02.000Z' }), ios: ios() });
    assert.ok(k.tinjau());
    assert.equal(k.form().dataBerubah, false);
  });

  it('data berganti saat dialog terbuka: dialog tertutup dan penanda lama dipertahankan', () => {
    const k = pasangKartu('android', android());
    k.isi({ kode_build_minimum: '300' });
    k.simpan();
    const { onKonfirmasi } = k.dialog();
    qc.setQueryData(KUNCI, { android: android({ diubah_pada: '2026-11-28T06:00:01.000Z' }), ios: ios() });
    assert.equal(k.dialog(), null);
    assert.equal(k.form().tersimpan.diubah_pada, android().diubah_pada);
    // Penangan lama yang masih tertahan hanya mungkin membawa penanda lama, yang ditolak server.
    onKonfirmasi();
    assert.ok(k.keadaan.kiriman.every((isi) => isi.dasar.diubah_pada === android().diubah_pada));
  });

  it('pilihan dimatikan dan diabaikan selagi simpan berjalan', () => {
    const k = pasangKartu('android', android());
    k.isi({ pesan: 'Draf' });
    qc.setQueryData(KUNCI, { android: android({ diubah_pada: '2026-11-28T06:00:01.000Z' }), ios: ios() });
    globalThis.__uji.useIsMutating = () => 1;
    const peringatan = k.tinjau();
    assert.equal(peringatan.dinonaktifkan, true);
    peringatan.onPakaiServer();
    assert.equal(k.form().isian.pesan, 'Draf');
  });

  it('kartu terkunci oleh hasil tidak pasti: kedua pilihan mati dan menolak, lalu aktif lagi sesudah muat ulang', async () => {
    for (const pilihan of ['onPakaiServer', 'onPertahankan']) {
      m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
      qc.setQueryData(KUNCI, { android: android(), ios: ios() });
      const { server, k, lepas } = denganServer();
      k.isi({ pesan: 'Draf' });
      k.simpan();
      await k.gagal(putus());
      const baru = server.ubahOlehAdminLain('android', { kode_build_minimum: 250 });
      await qc.refetchQueries({ queryKey: KUNCI });

      assert.equal(k.tinjau().dinonaktifkan, true, pilihan);
      k.tinjau()[pilihan]();
      assert.equal(k.form().isian.pesan, 'Draf', pilihan);
      assert.deepEqual(k.form().tersimpan, android(), pilihan);
      assert.ok(k.tinjau(), pilihan);

      await k.panel().onMuatUlang();
      lepas();
      assert.equal(k.panel().entri, null, pilihan);
      assert.equal(k.tinjau().dinonaktifkan, false, pilihan);
      k.tinjau()[pilihan]();
      assert.equal(k.tinjau(), null, pilihan);
      assert.deepEqual(k.form().tersimpan, baru, pilihan);
      assert.equal(k.form().isian.pesan, pilihan === 'onPertahankan' ? 'Draf' : '', pilihan);
    }
  });
});

const galatHttp = (status, data) => Object.assign(new Error('http'), { response: { status, data } });
const PENYEBAB_TETAP = [
  ['403', () => { throw galatHttp(403, { msg: 'Forbidden: Anda tidak' }); }, PESAN_BUKAN_SUPER_ADMIN],
  ['404 backend lama', () => { throw galatHttp(404, { error: 'Endpoint not found' }); }, PESAN_LAYANAN_BELUM_TERSEDIA],
  ['404 berkode', () => { throw galatHttp(404, { msg: 'Tidak ada.', kode: 'X' }); }, 'Tidak ada.'],
  ['200 berbentuk asing', () => ({ data: '<html></html>' }), PESAN_BENTUK_ASING],
];

describe('galat muat', () => {
  /** Opsi kueri yang benar-benar dipakai halaman dan kartu. */
  const opsiKueri = () => {
    const opsi = [];
    globalThis.__uji.useQuery = (isi) => {
      opsi.push(isi);
      return { status: 'pending', fetchStatus: 'fetching', dataUpdatedAt: 0, refetch: () => {} };
    };
    const luar = renderDangkal(m.halaman.default, {}).render();
    renderDangkal(luar.type, luar.props).render();
    const halaman = opsi.at(-1);
    pasangKartu('android', android());
    return { halaman, kartu: opsi.at(-1) };
  };

  /** Jumlah GET untuk satu kali muat pada QueryClient yang mengulang tiga kali, seperti bawaan aplikasi di peramban. */
  async function jumlahGet(opsi, jawab) {
    let jumlah = 0;
    globalThis.__klien = { get: async () => { jumlah += 1; return jawab(); } };
    const klien = new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 0 } } });
    const pengamat = new QueryObserver(klien, { ...opsi, enabled: true });
    const lepas = pengamat.subscribe(() => {});
    await new Promise((selesai) => { setTimeout(selesai, 40); });
    lepas();
    klien.clear();
    return jumlah;
  }

  it('403, 404, dan jawaban berbentuk asing tidak diulang, lewat opsi halaman maupun kartu', async () => {
    for (const [tempat, opsi] of Object.entries(opsiKueri())) {
      for (const [nama, jawab] of PENYEBAB_TETAP) {
        assert.equal(await jumlahGet(opsi, jawab), 1, `${tempat}: ${nama}`);
      }
    }
  });

  it('putus jaringan dan 500 tetap diulang tiga kali', async () => {
    for (const [tempat, opsi] of Object.entries(opsiKueri())) {
      for (const galat of [new Error('Network Error'), galatHttp(500, {})]) {
        assert.equal(await jumlahGet(opsi, () => { throw galat; }), 4, tempat);
      }
    }
  });

  const muatAsli = (server) => ambilVersiAplikasi(server);
  const PENYEBAB_MUAT_ULANG = [
    ...PENYEBAB_TETAP,
    ['putus', () => { throw new Error('Network Error'); }, PESAN_MUAT_GAGAL],
  ];

  it('muat ulang sesudah 409 yang gagal menampilkan pesan spesifik', async () => {
    for (const [nama, jawab, pesan] of PENYEBAB_MUAT_ULANG) {
      const { server, k, lepas } = denganServer({ muat: muatAsli });
      k.isi({ pesan: 'Draf' });
      k.simpan();
      server.ubahOlehAdminLain('android', {});
      server.get = async () => jawab();
      await jalankan(k);
      await jeda();
      lepas();
      assert.deepEqual(k.form().usang, { memuat: false, galat: pesan }, nama);
      qc.removeQueries({ queryKey: KUNCI });
      qc.setQueryData(KUNCI, { android: android(), ios: ios() });
    }
  });

  it('muat ulang dari panel hasil tidak pasti yang gagal menampilkan pesan spesifik dan tetap terkunci', async () => {
    for (const [nama, jawab, pesan] of PENYEBAB_MUAT_ULANG) {
      m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
      const { server, k, lepas } = denganServer({ muat: muatAsli });
      k.isi({ pesan: 'Draf' });
      k.simpan();
      await k.gagal(putus());
      server.get = async () => jawab();
      await k.panel().onMuatUlang();
      lepas();
      assert.equal(k.panel().entri.galatMuatUlang, pesan, nama);
      assert.equal(k.form().terkunci, true, nama);
      qc.removeQueries({ queryKey: KUNCI });
      qc.setQueryData(KUNCI, { android: android(), ios: ios() });
    }
  });
});

describe('halaman', () => {
  const halaman = (hasil) => {
    globalThis.__uji.useQuery = () => hasil;
    const luar = renderDangkal(m.halaman.default, {}).render();
    return { luar, dalam: renderDangkal(luar.type, luar.props) };
  };

  it('halaman dikunci per akun', () => {
    const { luar } = halaman({ status: 'pending', fetchStatus: 'fetching', dataUpdatedAt: 0 });
    assert.equal(luar.key, '7');
  });

  it('GET gagal: pesan dan tombol coba lagi, tanpa formulir', () => {
    let dicoba = 0;
    const err = Object.assign(new Error('x'), { pesanPengguna: 'Belum tersedia.' });
    qc.removeQueries({ queryKey: KUNCI });
    const { dalam } = halaman({
      status: 'error', fetchStatus: 'idle', error: err, dataUpdatedAt: 0, refetch: () => { dicoba += 1; },
    });
    const pohon = dalam.render();
    assert.equal(cariSemua(pohon, (_e, n) => n === 'KartuVersiPlatform').length, 0);
    const tunggu = cariNama(pohon, 'TungguPotretFormEdit').props;
    assert.equal(tunggu.status, 'galat');
    assert.equal(tunggu.galat, err);
    tunggu.onCobaLagi();
    assert.equal(dicoba, 1);
  });

  it('simpanan salah satu kartu yang masih berjalan menahan formulir kunjungan berikutnya', async () => {
    globalThis.__uji.useIsMutating = (saringan) => qc.isMutating(saringan);
    for (const platform of ['android', 'ios']) {
      const k = pasangKartu(platform, platform === 'android' ? android() : ios());
      const berjalan = qc.getMutationCache().build(qc, {
        mutationKey: k.keadaan.opsi.mutationKey, mutationFn: () => new Promise(() => {}),
      });
      berjalan.execute();
      await jeda();

      globalThis.__uji.useQuery = () => ({
        status: 'success', fetchStatus: 'idle', data: qc.getQueryData(KUNCI), dataUpdatedAt: 1, refetch: () => {},
      });
      const luar = renderDangkal(m.halaman.default, {}).render();
      const pohon = renderDangkal(luar.type, luar.props).render();
      assert.equal(cariSemua(pohon, (_e, n) => n === 'KartuVersiPlatform').length, 0, platform);
      assert.equal(cariNama(pohon, 'TungguPotretFormEdit').props.status, 'simpananBerjalan', platform);
      qc.getMutationCache().clear();
    }
  });

  it('data segar: dua kartu terpisah dengan datanya masing-masing; muat ulang gagal diberi tahu', () => {
    const data = { android: android(), ios: ios() };
    let hasil = { status: 'pending', fetchStatus: 'fetching', dataUpdatedAt: 0, refetch: () => {} };
    globalThis.__uji.useQuery = () => hasil;
    const luar = renderDangkal(m.halaman.default, {}).render();
    const dalam = renderDangkal(luar.type, luar.props);
    qc.setQueryData(KUNCI, data);
    hasil = { status: 'success', fetchStatus: 'idle', data, dataUpdatedAt: 1, refetch: () => {} };
    let pohon = dalam.render();
    pohon = dalam.render();
    const kartu = cariSemua(pohon, (_e, n) => n === 'KartuVersiPlatform');
    assert.deepEqual(kartu.map((e) => [e.props.platform, e.props.awal.platform]), [['android', 'android'], ['ios', 'ios']]);
    assert.notEqual(kartu[0].key, kartu[1].key);
    assert.equal(cariNama(pohon, 'Alert'), null);

    hasil = { ...hasil, status: 'error', error: new Error('putus') };
    pohon = dalam.render();
    assert.equal(cariSemua(pohon, (_e, n) => n === 'KartuVersiPlatform').length, 2);
    assert.match(teksPohon(cariNama(pohon, 'Alert').props.children), /gagal dimuat\. Nilai tersimpan/);
    assert.equal(cariNama(pohon, 'Alert').props.sx['& .MuiAlert-message, & .MuiAlert-action'].color, 'text.primary');

    hasil = { ...hasil, error: Object.assign(new Error('x'), { pesanPengguna: PESAN_BUKAN_SUPER_ADMIN }) };
    pohon = dalam.render();
    assert.ok(teksPohon(cariNama(pohon, 'Alert').props.children).includes(`gagal dimuat. ${PESAN_BUKAN_SUPER_ADMIN} Nilai`));
  });
});

describe('formulir satu platform', () => {
  const isianDari = (o) => ({
    versi_terbaru: o.versi_terbaru ?? '', kode_build_terbaru: String(o.kode_build_terbaru ?? ''),
    kode_build_minimum: String(o.kode_build_minimum ?? 1), url_unduh: o.url_unduh ?? URL_ANDROID, pesan: o.pesan ?? '',
  });
  const pohonForm = (tersimpan, ubah = {}) => renderDangkal(m.form.default, {
    platform: 'android', tersimpan, isian: isianDari(tersimpan), adaPerubahan: true,
    onUbah: () => {}, onSimpan: () => {}, onMuatUlang: () => {}, onTutupGalat: () => {}, onTutupSukses: () => {}, onTutupBerubah: () => {},
    ...ubah,
  }).render();
  const bidang = (pohon, nama) => cariSemua(pohon, (el) => el.props.id === `versi-android-${nama}`
    && el.props.value !== undefined)[0].props;

  it('pengaturan pertama: minimum terkunci pada 1 dengan penjelasan', () => {
    const minimum = bidang(pohonForm(kosong('android')), 'kode_build_minimum');
    assert.equal(minimum.value, '1');
    assert.equal(minimum.disabled, true);
    assert.match(minimum.helperText, /Pengaturan pertama/);
  });

  it('batas minimum memakai nilai tersimpan, bukan yang diketik, dan menjelaskan dua kali simpan', () => {
    const tersimpan = android();
    const minimum = bidang(pohonForm(tersimpan, {
      isian: { ...isianDari(tersimpan), kode_build_terbaru: '999' },
    }), 'kode_build_minimum');
    assert.equal(minimum.disabled, false);
    assert.match(minimum.helperText, /Paling tinggi 300/);
    assert.doesNotMatch(minimum.helperText, /999/);
    assert.match(minimum.helperText, /dua kali simpan/);
  });

  it('alamat Android hanya dibaca; pesan satu baris dengan hitungan karakter', () => {
    const dikirim = [];
    const pohon = pohonForm(android({ pesan: 'Halo' }), { onUbah: (...a) => dikirim.push(a) });
    assert.equal(bidang(pohon, 'url_unduh').slotProps.input.readOnly, true);
    assert.match(bidang(pohon, 'pesan').helperText, /4\/300/);
    bidang(pohon, 'pesan').onChange({ target: { value: 'a\r\nb\tc' } });
    bidang(pohon, 'kode_build_terbaru').onChange({ target: { value: ' 3 10' } });
    assert.deepEqual(dikirim, [['pesan', 'a b c'], ['kode_build_terbaru', ' 3 10']]);
  });

  it('galat tampil pada bidangnya; kode build bukan masukan bertipe angka peramban', () => {
    const pohon = pohonForm(android(), { galat: { kode_build_terbaru: 'Salah.' } });
    const terbaru = bidang(pohon, 'kode_build_terbaru');
    assert.equal(terbaru.error, true);
    assert.equal(terbaru.helperText, 'Salah.');
    assert.notEqual(terbaru.type, 'number');
  });

  it('tombol kirim memakai isLoading saat mengirim, mati saat terkunci atau tanpa perubahan', () => {
    const kirim = cariNama(pohonForm(android(), { mengirim: true, terkunci: true }), 'SubmitButton');
    assert.equal(kirim.props.isLoading, true);
    for (const ubah of [{ terkunci: true }, { adaPerubahan: false }]) {
      const pohon = pohonForm(android(), ubah);
      assert.equal(cariNama(pohon, 'SubmitButton'), null);
      assert.equal(cariSemua(pohon, (el, n) => n === 'Button' && el.props.type === 'submit')[0].props.disabled, true);
    }
  });

  it('data usang: pemberitahuan dengan tombol muat ulang dan tombol simpan mati', () => {
    let dimuat = 0;
    const onMuatUlang = () => { dimuat += 1; };
    const pohonUsang = (usang) => pohonForm(android(), { usang, onMuatUlang });
    const muat = (pohon) => cariSemua(pohon, (el, n) => n === 'Button' && el.props.onClick === onMuatUlang)[0];

    const gagal = pohonUsang({ memuat: false, galat: 'Gagal memuat.' });
    assert.match(teksPohon(cariNama(gagal, 'Alert').props.children[0]), /Gagal memuat\. Simpan ditahan/);
    assert.equal(teksPohon(muat(gagal)), 'Muat Ulang Data');
    muat(gagal).props.onClick();
    assert.equal(dimuat, 1);
    assert.equal(cariNama(gagal, 'SubmitButton'), null);
    assert.equal(cariSemua(gagal, (el, n) => n === 'Button' && el.props.type === 'submit')[0].props.disabled, true);

    assert.equal(muat(pohonUsang({ memuat: true, galat: '' })).props.disabled, true);
    assert.equal(muat(pohonUsang(null)), undefined);
  });

  it('mengirim formulir (tombol Simpan atau Enter) memanggil penangan simpan', () => {
    const onSimpan = () => {};
    const pohon = pohonForm(android(), { onSimpan });
    assert.equal(pohon.props.component, 'form');
    assert.equal(pohon.props.onSubmit, onSimpan);
  });

  it('data sedang ditinjau: isian dan tombol simpan mati dengan penjelasan', () => {
    const pohon = pohonForm(android(), { ditinjau: true });
    for (const nama of ['versi_terbaru', 'kode_build_terbaru', 'kode_build_minimum', 'url_unduh', 'pesan']) {
      assert.equal(bidang(pohon, nama).disabled, true, nama);
    }
    assert.equal(cariNama(pohon, 'SubmitButton'), null);
    assert.equal(cariSemua(pohon, (el, n) => n === 'Button' && el.props.type === 'submit')[0].props.disabled, true);
    assert.match(teksPohon(pohon), /Simpan ditahan/);
  });

  it('pesan sukses dan galat tidak hilang sendiri', () => {
    const pohon = pohonForm(android(), { pesanSukses: 'ok', galatSimpan: 'gagal' });
    const pemberitahuan = cariSemua(pohon, (_e, n) => n === 'AlertOtomatis');
    assert.equal(pemberitahuan.length, 2);
    assert.ok(pemberitahuan.every((el) => el.props.durasi === 0));
  });
});

describe('dialog dan ringkasan', () => {
  it('dialog menyebut platform, nilai lama dan baru, akibat, dan syarat toko', () => {
    let batal = 0;
    const pohon = renderDangkal(m.dialog.default, {
      platform: 'ios', minimumLama: 10, minimumBaru: 50, versiTersimpan: '3.0.0', kodeBuildTersimpan: 50,
      onBatal: () => { batal += 1; }, onKonfirmasi: () => {},
    }).render();
    const teks = teksPohon(pohon);
    for (const pola of [/iOS/, /10/, /50/, /di bawah 50 wajib diperbarui/, /sudah tersedia di App Store/, /3\.0\.0/]) {
      assert.match(teks, pola);
    }
    assert.doesNotMatch(teks, /Anda/);
    pohon.props.onClose();
    assert.equal(batal, 1);
  });

  it('peringatan perubahan server menyebut tiga nilai, yang tertimpa, penurunan minimum, dan dua pilihan', () => {
    const ditekan = [];
    const pasang = (tinjauan) => renderDangkal(m.peringatan.default, {
      platform: 'android', tinjauan,
      onPakaiServer: () => ditekan.push('server'), onPertahankan: () => ditekan.push('isian'),
    }).render();
    const pohon = pasang({
      perbedaan: [{ bidang: 'kode_build_minimum', lama: '100', server: '250', isian: '200', diubah: true }],
      tertimpa: [{ bidang: 'kode_build_minimum', server: '250', isian: '200' }],
      minimumTurun: { dari: 250, ke: 200 },
    });
    const teks = teksPohon(pohon);
    for (const pola of [/Pijakan lama: 100/, /Server sekarang: 250/, /Isian: 200/, /tertimpa/,
      /Kode Build Minimum: nilai server 250 diganti 200/, /dari 250 menjadi 200/]) {
      assert.match(teks, pola);
    }
    assert.doesNotMatch(teks, /Anda/);
    const tombol = cariSemua(pohon, (_el, n) => n === 'Button');
    assert.deepEqual(tombol.map((t) => [teksPohon(t), t.props.type]), [
      ['Pakai Data Server', 'button'], ['Pertahankan Isian Saya', 'button'],
    ]);
    tombol.forEach((t) => t.props.onClick());
    assert.deepEqual(ditekan, ['server', 'isian']);

    const aman = teksPohon(pasang({ perbedaan: [], tertimpa: [], minimumTurun: null }));
    assert.match(aman, /tidak ada nilai server yang tertimpa/);
    assert.doesNotMatch(aman, /akan turun/);
  });

  it('keterbacaan: tiap peringatan dan panel hasil tidak pasti memakai warna teks tema, penurunan minimum tetap bahaya', () => {
    const SASARAN = '& .MuiAlert-message, & .MuiAlert-action';
    const warnaTeks = (elemen) => elemen.props.sx[SASARAN]?.color;
    const peringatan = renderDangkal(m.peringatan.default, {
      platform: 'android', onPakaiServer: () => {}, onPertahankan: () => {},
      tinjauan: { perbedaan: [], tertimpa: [], minimumTurun: { dari: 250, ke: 200 } },
    }).render();
    const dialog = renderDangkal(m.dialog.default, {
      platform: 'android', minimumLama: 100, minimumBaru: 300, versiTersimpan: '3.0.0', kodeBuildTersimpan: 300,
      onBatal: () => {}, onKonfirmasi: () => {},
    }).render();
    const usang = renderDangkal(m.form.default, {
      platform: 'android', tersimpan: android(), usang: { memuat: false, galat: 'Gagal.' },
      isian: { versi_terbaru: '', kode_build_terbaru: '', kode_build_minimum: '', url_unduh: '', pesan: '' },
    }).render();
    for (const pohon of [peringatan, cariNama(dialog, 'Alert'), cariNama(usang, 'Alert')]) {
      assert.equal(warnaTeks(pohon), 'text.primary');
    }
    assert.equal(warnaTeks({ props: pasangKartu('android', android()).panel() }), 'text.primary');

    const bahaya = cariSemua(peringatan, (el, n) => n === 'Typography' && /akan turun/.test(teksPohon(el)))[0];
    assert.equal(bahaya.props.color, undefined);
    assert.equal(bahaya.props.fontWeight, 700);
    assert.equal(bahaya.props.sx.color, 'text.primary');
    assert.equal(bahaya.props.sx.borderColor, 'error.main');
  });

  it('dialog: dua tombol berjenis button dengan label yang benar (struktur)', () => {
    const pohon = renderDangkal(m.dialog.default, {
      platform: 'android', minimumLama: 100, minimumBaru: 300, versiTersimpan: '3.0.0', kodeBuildTersimpan: 300,
      onBatal: () => {}, onKonfirmasi: () => {},
    }).render();
    const tombol = cariSemua(pohon, (_el, n) => n === 'Button');
    assert.deepEqual(tombol.map((t) => teksPohon(t)), ['Batal', 'Ya, Naikkan ke 300']);
    assert.deepEqual(tombol.map((t) => t.props.type), ['button', 'button']);
  });

  const teksRingkasan = (tersimpan) => teksPohon(renderDangkal(m.ringkasan.default, { tersimpan, userId: 7 }).render());

  it('belum diatur dinyatakan jelas', () => {
    assert.match(teksRingkasan(kosong('ios')), /Belum diatur/);
  });

  it('nilai tersimpan, waktu, dan pengubah ditampilkan; pesan sebagai teks apa adanya', () => {
    const teks = teksRingkasan(android({ pesan: '<b>tebal</b>' }));
    for (const pola of [/3\.0\.0/, /300/, /100/, /id=com\.mobile_abseninaja/, /<b>tebal<\/b>/, /November 2026/, /akun ini \(ID 7\)/]) {
      assert.match(teks, pola);
    }
    assert.doesNotMatch(teks, /Belum diatur/);
    assert.match(teksRingkasan(android({ diubah_oleh: 9 })), /akun dengan ID 9/);
    assert.match(teksRingkasan(android({ diubah_oleh: null, diubah_pada: null })), /tidak tercatat/);

  // RingkasanTersimpan sengaja tidak menetapkan zona formatter: waktu terakhir diubah tampil menurut zona PEMBACA dan
  // menyebut singkatan zonanya (kontrak 48.6). Karena itu harapannya dinyatakan per zona, dan modul dimuat ulang di bawah
  // setiap zona (formatter dibuat saat modul dimuat). Cap waktu contoh: 2026-11-28T03:00:00Z.
  const KASUS_ZONA = [
    ['Asia/Jakarta', /28 November 2026 pukul 10\.00 WIB/],
    ['America/New_York', /27 November 2026 pukul 22\.00 EST/],
    ['Pacific/Honolulu', /27 November 2026 pukul 17\.00 HAST/],
  ];
  for (const [zona, pola] of KASUS_ZONA) {
    it(`waktu terakhir diubah tampil menurut zona pembaca: ${zona}`, async () => {
      const zonaSebelum = process.env.TZ;
      process.env.TZ = zona;
      try {
        const mz = await muatModulUji({ ringkasan: 'src/apps/super-admin/versi-aplikasi/RingkasanTersimpan.jsx' });
        const teks = teksPohon(renderDangkal(mz.ringkasan.default, { tersimpan: android(), userId: 7 }).render());
        assert.match(teks, pola);
      } finally {
        if (zonaSebelum === undefined) delete process.env.TZ;
        else process.env.TZ = zonaSebelum;
      }
    });
  }
});
});

// Dialog konfirmasi pada DOM mini NYATA: react-dom klien memasang komponen sungguhan, sehingga fokus awal dan klik dibuktikan
// lewat `document.activeElement` dan hitungan callback, bukan lewat prop pada render dangkal. Yang ditiru hanya MUI: Button
// meneruskan type/onClick/autoFocus ke <button> asli (autoFocus ditangani React DOM, seperti ButtonBase MUI), Dialog menampilkan
// anaknya. Trap fokus MUI dan transisi tidak dimodelkan; itu hanya dapat dibuktikan dengan komponen asli di peramban.
describe('DialogNaikkanMinimum pada DOM mini nyata', () => {
  const AKAR_SRC = fileURLToPath(new URL('../../../', import.meta.url));
  const wajib = createRequire(import.meta.url);
  const MUI_NYATA_TIRUAN = `
    const React = require('react');
    const tag = (nama, tagDasar = 'div') => {
      const K = (props) => React.createElement(tagDasar, { 'data-mui': nama, id: props.id, role: props.role }, props.children);
      return K;
    };
    const Button = ({ children, onClick, type, autoFocus }) => React.createElement('button', { 'data-tombol': '', type, onClick, autoFocus }, children);
    const Dialog = ({ children, open }) => (open ? React.createElement('div', { role: 'dialog', 'data-dialog': '' }, children) : null);
    module.exports = {
      Button, Dialog, Alert: tag('Alert'), DialogActions: tag('DialogActions'), DialogContent: tag('DialogContent'),
      DialogTitle: tag('DialogTitle'), Typography: tag('Typography', 'span'),
    };
  `;
  let n;
  let dom;
  let root;
  let actSebelum;

  before(async () => {
    const keluar = join(mkdtempSync(join(tmpdir(), 'uji-dialog-versi-')), 'bundel.cjs');
    await build({
      stdin: {
        contents: `
          import React from 'react';
          import { createRoot } from 'react-dom/client';
          import Dialog from 'src/apps/super-admin/versi-aplikasi/DialogNaikkanMinimum.jsx';
          const { act } = React;
          export { React, act, createRoot, Dialog };
        `,
        resolveDir: AKAR_SRC,
        loader: 'js',
      },
      outfile: keluar,
      bundle: true,
      format: 'cjs',
      platform: 'node',
      jsx: 'automatic',
      logLevel: 'silent',
      alias: { src: AKAR_SRC.replace(/\/$/, '') },
      define: { 'process.env.NODE_ENV': '"development"' },
      plugins: [{
        name: 'tiruan-dialog',
        setup(b) {
          // React dimuat dari node_modules supaya `act` tidak jatuh ke MessageChannel yang menahan proses tetap hidup.
          b.onResolve({ filter: /^(react|react-dom|scheduler)(\/.*)?$/ }, (arg) => ({ path: wajib.resolve(arg.path), external: true }));
          b.onResolve({ filter: /^@mui\/material$/ }, () => ({ path: 'mui', namespace: 'tiruan' }));
          b.onLoad({ filter: /.*/, namespace: 'tiruan' }, () => ({ contents: MUI_NYATA_TIRUAN, loader: 'js', resolveDir: AKAR_SRC }));
        },
      }],
    });
    n = wajib(keluar);
  });

  beforeEach(() => {
    actSebelum = globalThis.IS_REACT_ACT_ENVIRONMENT;
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    dom = pasangDomUji();
    root = n.createRoot(dom.akar);
  });
  afterEach(async () => {
    await n.act(async () => { root.unmount(); });
    dom.lepas();
    if (actSebelum === undefined) delete globalThis.IS_REACT_ACT_ENVIRONMENT;
    else globalThis.IS_REACT_ACT_ENVIRONMENT = actSebelum;
  });

  const pasangDialog = async () => {
    const hitung = { batal: 0, konfirmasi: 0 };
    await n.act(async () => {
      root.render(n.React.createElement(n.Dialog, {
        platform: 'android', minimumLama: 100, minimumBaru: 300, versiTersimpan: '3.0.0', kodeBuildTersimpan: 300,
        onBatal: () => { hitung.batal += 1; },
        onKonfirmasi: () => { hitung.konfirmasi += 1; },
      }));
    });
    const [batal, naikkan] = dom.akar.querySelectorAll('[data-tombol]');
    return { hitung, batal, naikkan };
  };

  it('fokus awal ada pada Batal, bukan pada tombol yang menaikkan minimum', async () => {
    const { batal, naikkan } = await pasangDialog();
    assert.equal(batal.textContent, 'Batal');
    assert.equal(naikkan.textContent, 'Ya, Naikkan ke 300');
    assert.equal(dom.dokumen.activeElement, batal, 'Batal berfokus sesudah dialog terpasang');
    assert.notEqual(dom.dokumen.activeElement, naikkan);
    assert.equal(batal.getAttribute('type'), 'button');
    assert.equal(naikkan.getAttribute('type'), 'button');
  });

  it('klik Batal memanggil onBatal saja; klik Naikkan memanggil onKonfirmasi saja', async () => {
    const { hitung, batal, naikkan } = await pasangDialog();
    assert.deepEqual(hitung, { batal: 0, konfirmasi: 0 }, 'tidak ada callback sebelum interaksi');
    await n.act(async () => { batal.klik(); });
    assert.deepEqual(hitung, { batal: 1, konfirmasi: 0 });
    await n.act(async () => { naikkan.klik(); });
    assert.deepEqual(hitung, { batal: 1, konfirmasi: 1 });
    await n.act(async () => { naikkan.klik(); });
    assert.deepEqual(hitung, { batal: 1, konfirmasi: 2 }, 'setiap klik dihitung sekali');
  });
});
