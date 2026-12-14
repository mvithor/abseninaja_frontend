// Temuan tinjauan gabungan: tiap temuan diuji dengan urutan kejadian alternatif, bukan hanya jalur mulus.
import assert from 'node:assert/strict';
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { muatModulUji, renderDangkal, cariNama, cariSemua, teksPohon } from '../../../utils/ujiKomponen.js';

let m;

before(async () => {
  // Satu bundel supaya generasi sesi, kunci "belum pasti", dan penahan 429 memakai instans yang sama.
  m = await muatModulUji({
    hook: 'src/apps/admin-sekolah/dasbor/blok/useKeputusanAntrean.js',
    sesi: 'src/utils/cacheSesi.js',
    izin: 'src/apps/admin-sekolah/dasbor/sumber/izin.js',
    muat: 'src/apps/admin-sekolah/dasbor/sumber/muat.js',
    peta: 'src/apps/admin-sekolah/dasbor/sumber/peta.js',
    sumberSesi: 'src/apps/admin-sekolah/dasbor/sumber/sesi.js',
    kueri: 'src/apps/admin-sekolah/dasbor/kueri.js',
    kartuPeta: 'src/apps/admin-sekolah/dasbor/blok/KelasPerluDicek.jsx',
    tabel: 'src/apps/admin-sekolah/dasbor/blok/TabelSesi.jsx',
    antrean: 'src/apps/admin-sekolah/dasbor/blok/PerluDitindaklanjuti.jsx',
    pengumuman: 'src/apps/admin-sekolah/pengumuman/api.js',
    aturanPengumuman: 'src/apps/admin-sekolah/pengumuman/aturan.js',
    layar: 'src/apps/admin-sekolah/dasbor/umum/layar.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `export default {
        get: (url, opsi) => globalThis.__klien.get(url, opsi),
        put: (url, badan, opsi) => globalThis.__klien.put(url, badan, opsi),
        post: (url, badan, opsi) => globalThis.__klien.post(url, badan, opsi),
      };`,
      'konteksToast\\.js$': 'export const useToast = () => (toast) => globalThis.__toast.push(toast);',
    },
  });
});

const butir = { kunci: 'murid:1', jenis: 'murid', id: 1, nama: 'Bunga' };
const kedua = { kunci: 'murid:2', jenis: 'murid', id: 2, nama: 'Citra' };
const KUNCI = ['perizinanSiswa'];
const baris = (lebih) => ({ id: 1, status: 'Menunggu', disetujui_oleh: '-', ...lebih });
const tunggu = (ms = 30) => new Promise((selesai) => { setTimeout(selesai, ms); });
const galatHttp = (status, data = {}, headers = {}) => Object.assign(new Error(String(status)), { response: { status, data, headers } });
const C1 = (lama = 30_000) => ({ token: 'abc', sampai: new Date(Date.parse('2027-01-25T04:00:00Z') + lama).toISOString() });
const disetujui = (id = 1, lebih = {}) => ({
  data: { data: { id, status: 'Disetujui', disetujui_oleh: 'Admin A', catatan_admin: '', updatedAt: '2027-01-25T04:00:00Z', ...lebih } },
});

let klien;
let server;

beforeEach(() => {
  m.sesi.naikkanGenerasiSesi();
  klien = new QueryClient();
  klien.setQueryData(KUNCI, [baris(), baris({ id: 2 })]);
  server = { kirim: [], status: 'Menunggu' };
  globalThis.__toast = [];
  globalThis.__klien = {
    get: async (url, opsi) => { server.kirim.push(['get', url, opsi]); return { data: { data: { id: Number(url.split('/').at(-1)), status: server.status } } }; },
    put: async (url, badan, opsi) => { server.kirim.push(['put', url, opsi]); return disetujui(Number(url.split('/').at(-1))); },
    post: async (url) => { server.kirim.push(['post', url]); return { data: { data: { id: Number(url.split('/').at(-2)), status: 'Menunggu' } } }; },
  };
  globalThis.__uji = {
    queryClient: klien,
    useMutation: (opsi) => ({
      isPending: false,
      mutate: async (vars, panggilan) => {
        try {
          const konteks = await opsi.onMutate?.(vars);
          const hasil = await opsi.mutationFn(vars);
          opsi.onSuccess?.(hasil, vars, konteks);
          panggilan?.onSuccess?.(hasil);
        } catch (galat) {
          opsi.onError?.(galat, vars, { generasiSesi: m.sesi.ambilGenerasiSesi() });
          panggilan?.onError?.(galat);
        }
        opsi.onSettled?.();
      },
    }),
  };
});

let terpasang = [];
/** Komponen dibongkar sesudah tiap uji supaya pewaktunya tidak menahan proses uji. */
const pasang = (menunggu = () => 'murid:1|murid:2', diputuskan = () => '') => {
  let hasil;
  const r = renderDangkal(() => { hasil = m.hook.default(menunggu(), diputuskan()); return null; });
  terpasang.push(r.bongkar);
  const ambil = () => { r.render(); return hasil; };
  ambil.bongkar = r.bongkar;
  return ambil;
};
afterEach(() => {
  terpasang.forEach((bongkar) => bongkar());
  terpasang = [];
});
const toast = () => globalThis.__toast;
const isiCache = () => klien.getQueryData(KUNCI).map((b) => [b.id, b.status, b.disetujui_oleh]);
const metode = () => server.kirim.map(([cara]) => cara);

describe('temuan 1: rangkaian GET lalu PUT milik sesi pemicu', () => {
  it('sesi berganti selagi GET berjalan: PUT tidak dikirim', async () => {
    let lepasGet;
    globalThis.__klien.get = (url, opsi) => new Promise((ok) => { server.kirim.push(['get', url, opsi]); lepasGet = ok; });
    pasang()().putuskan(butir, 'Disetujui');
    await tunggu();
    m.sesi.naikkanGenerasiSesi();
    lepasGet({ data: { data: { id: 1, status: 'Menunggu' } } });
    await tunggu();
    assert.deepEqual(metode(), ['get']);
    assert.deepEqual(toast(), []);
  });

  it('GET dan PUT membawa penjaga interceptor yang menjadi false sesudah sesi berganti', async () => {
    pasang()().putuskan(butir, 'Disetujui');
    await tunggu();
    const penjaga = server.kirim.slice(0, 2).map(([, , opsi]) => opsi.sesiMasihSama);
    assert.deepEqual(penjaga.map((sah) => sah()), [true, true]);
    m.sesi.naikkanGenerasiSesi();
    assert.deepEqual(penjaga.map((sah) => sah()), [false, false]);
  });

  it('sesi berganti saat jawaban PUT tiba: tanpa toast dan tanpa tulisan cache', async () => {
    globalThis.__klien.put = async () => { m.sesi.naikkanGenerasiSesi(); return disetujui(); };
    pasang()().putuskan(butir, 'Disetujui');
    await tunggu();
    assert.deepEqual(toast(), []);
    assert.deepEqual(isiCache()[0], [1, 'Menunggu', '-']);
  });

  it('sesi berganti selagi animasi baris: pewaktunya tidak menulis cache akun berikutnya', async () => {
    pasang()().putuskan(butir, 'Disetujui');
    await tunggu();
    m.sesi.naikkanGenerasiSesi();
    klien.setQueryData(KUNCI, [baris({ status: 'Menunggu' })]);
    await tunggu(260);
    assert.deepEqual(isiCache(), [[1, 'Menunggu', '-']]);
  });
});

describe('temuan 2: tulisan dari jawaban server, bukan dari pewaktu animasi', () => {
  it('status dan penyetuju ditulis bersama tanpa menunggu animasi', async () => {
    pasang()().putuskan(butir, 'Disetujui');
    await tunggu(20);
    assert.deepEqual(isiCache()[0], [1, 'Disetujui', 'Admin A']);
  });

  it('daftar sudah memuat keputusan yang lebih baru: jawaban lama tidak memundurkannya', async () => {
    globalThis.__klien.put = async () => {
      klien.setQueryData(KUNCI, [baris({ status: 'Ditolak', disetujui_oleh: 'Admin B' })]);
      return disetujui();
    };
    pasang()().putuskan(butir, 'Disetujui');
    await tunggu(300);
    assert.deepEqual(isiCache(), [[1, 'Ditolak', 'Admin B']]);
  });

});

describe('temuan 3: Urungkan', () => {
  const setujui = async (lama) => {
    globalThis.__klien.put = async (url) => {
      server.kirim.push(['put', url]);
      return { data: { ...disetujui(Number(url.split('/').at(-1))).data, urungkan: C1(lama) } };
    };
    const ambil = pasang();
    ambil().putuskan(butir, 'Disetujui');
    await tunggu();
    return ambil;
  };

  it('200 kosong bukan sukses: daftar tidak diubah, baris terkunci sampai dimuat ulang', async () => {
    const ambil = await setujui();
    globalThis.__klien.post = async () => ({ data: {} });
    toast()[0].aksi.jalankan();
    await tunggu();
    assert.equal(toast()[1].judul, 'Tidak bisa diurungkan');
    assert.match(toast()[1].teks, /belum dapat dipastikan/);
    assert.equal(isiCache()[0][1], 'Disetujui');
    assert.equal(ambil().belumPasti(butir.kunci), true);
  });

  it('tenggat mengikuti lama jendela server, dan klik sesudahnya tidak mengirim apa pun', async () => {
    await setujui(40);
    const { aksi } = toast()[0];
    assert.ok(aksi.sampai - Date.now() <= 40);
    await tunggu(60);
    aksi.jalankan();
    await tunggu();
    assert.deepEqual(metode(), ['get', 'put']);
    assert.equal(toast()[1].teks, 'Waktu untuk mengurungkan sudah habis.');
  });

  it('429 menawarkan lagi sesudah Retry-After; tidak ditawarkan bila melewati tenggat', async () => {
    await setujui();
    globalThis.__klien.post = async () => { throw galatHttp(429, {}, { 'retry-after': '8' }); };
    toast()[0].aksi.jalankan();
    await tunggu();
    assert.ok(toast()[1].aksi.mulai - Date.now() > 7000);
    globalThis.__klien.post = async () => { throw galatHttp(429, {}, { 'retry-after': '60' }); };
    toast()[1].aksi.jalankan();
    await tunggu();
    assert.equal(toast()[2].aksi, null);
  });

  it('dua persetujuan diurungkan berurutan selagi yang pertama masih berjalan: keduanya terkirim', async () => {
    const ambil = await setujui();
    ambil().putuskan(kedua, 'Disetujui');
    await tunggu();
    globalThis.__klien.post = (url) => { server.kirim.push(['post', url]); return new Promise(() => {}); };
    toast()[0].aksi.jalankan();
    toast()[1].aksi.jalankan();
    await tunggu();
    assert.equal(metode().filter((c) => c === 'post').length, 2);
  });

  it('tombol milik sesi lama tidak mengirim dengan akun berikutnya', async () => {
    await setujui();
    m.sesi.naikkanGenerasiSesi();
    toast()[0].aksi.jalankan();
    await tunggu();
    assert.deepEqual(metode(), ['get', 'put']);
  });

  /** Daftar sungguhan di belakang cache: `baca` menentukan jawaban tiap GET. */
  const amati = async (baca) => {
    const pengamat = new QueryObserver(klien, { queryKey: KUNCI, queryFn: baca, staleTime: Infinity, retry: false });
    terpasang.push(pengamat.subscribe(() => {}));
  };

  it('GET lama (Disetujui) tiba sesudah Urungkan dikirim: baris tetap kembali Menunggu walau muat ulang gagal', async () => {
    await setujui();
    let lepasGet;
    let baca = 0;
    await amati(() => {
      baca += 1;
      return baca === 1 ? new Promise((ok) => { lepasGet = ok; }) : Promise.reject(new Error('Network Error'));
    });
    klien.refetchQueries({ queryKey: KUNCI });
    globalThis.__klien.post = async () => {
      // Jawaban GET yang dibaca sebelum commit urungkan tiba selagi POST berjalan.
      lepasGet([baris({ status: 'Disetujui' }), baris({ id: 2 })]);
      await tunggu(5);
      return { data: { data: { id: 1, status: 'Menunggu' } } };
    };
    toast()[0].aksi.jalankan();
    await tunggu();
    assert.equal(toast()[1].judul, 'Keputusan diurungkan');
    assert.equal(isiCache()[0][1], 'Menunggu');
  });

  for (const status of ['Disetujui', 'Ditolak']) {
    it(`keputusan Admin B yang lebih baru (${status}): GET sesudah POST menentukan keadaan akhir`, async () => {
      await setujui();
      const punyaB = [baris({ status, disetujui_oleh: 'Admin B' }), baris({ id: 2 })];
      let baca = 0;
      await amati(async () => { baca += 1; return punyaB; });
      globalThis.__klien.post = async () => {
        klien.setQueryData(KUNCI, punyaB);
        return { data: { data: { id: 1, status: 'Menunggu' } } };
      };
      toast()[0].aksi.jalankan();
      await tunggu();
      assert.ok(baca >= 1, 'ada GET baru sesudah POST');
      assert.deepEqual(isiCache()[0], [1, status, 'Admin B']);
    });
  }

  it('token tersemat di dalam data tidak ikut hasil mutasi', async () => {
    globalThis.__klien.put = async () => disetujui(1, { urungkan: C1() });
    const hasil = await m.izin.kirimKeputusan(globalThis.__klien, butir, 'Disetujui', '');
    assert.equal(hasil.urungkan.token, 'abc');
    assert.doesNotMatch(JSON.stringify(hasil.data), /abc|urungkan/);
  });
});

describe('temuan 4: hasil belum pasti menahan baris', () => {
  const alir = async () => { for (let i = 0; i < 10; i += 1) await new Promise((selesai) => { globalThis.setImmediate(selesai); }); };
  beforeEach(() => { mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 }); });
  afterEach(() => { mock.timers.reset(); });

  const putus = async (menunggu, diputuskan) => {
    globalThis.__klien.put = async (url) => { server.kirim.push(['put', url]); throw new Error('Network Error'); };
    const ambil = pasang(menunggu, diputuskan);
    ambil().putuskan(butir, 'Disetujui');
    await alir();
    ambil();
    return ambil;
  };
  const lewati = async (ambil, ms) => { mock.timers.tick(ms); await alir(); ambil(); };

  it('daftar yang masih Menunggu tidak membuka kunci; klik kedua tidak mengirim apa pun', async () => {
    let tanda = 'murid:1|murid:2';
    const ambil = await putus(() => tanda);
    // Daftar dimuat ulang dan isinya tetap Menunggu (mis. berubah di baris lain).
    tanda = 'murid:1';
    await lewati(ambil, 59_999);
    ambil().putuskan(butir, 'Ditolak', 'Bukti belum lengkap');
    await alir();
    assert.equal(ambil().belumPasti(butir.kunci), true);
    assert.deepEqual(metode(), ['get', 'put']);
    assert.equal(toast().at(-1).judul, 'Hasil sebelumnya belum pasti');
  });

  it('daftar menunjukkan status lain: kunci lepas sebelum 60 detik; baris yang sekadar hilang tidak', async () => {
    let tanda = 'murid:1|murid:2';
    let lain = '';
    const ambil = await putus(() => tanda, () => lain);
    // Jawaban daftar rusak terbaca kosong: bukan bukti.
    tanda = '';
    ambil();
    assert.equal(ambil().belumPasti(butir.kunci), true);
    lain = m.izin.kunciDiputuskan('murid', [baris({ status: 'Ditolak' }), baris({ id: 2 })]).join('|');
    ambil();
    assert.equal(ambil().belumPasti(butir.kunci), false);
  });

  it('60 detik sejak PUT: GET yang dimulai sesudahnya masih Menunggu membuka kunci', async () => {
    const ambil = await putus();
    await lewati(ambil, 59_999);
    assert.deepEqual(metode(), ['get', 'put']);
    await lewati(ambil, 1);
    assert.deepEqual(metode(), ['get', 'put', 'get']);
    assert.equal(ambil().belumPasti(butir.kunci), false);
  });

  it('GET pemeriksaan gagal: tetap terkunci dan dicoba lagi; status terputus ditulis ke daftar', async () => {
    const ambil = await putus();
    const asli = globalThis.__klien.get;
    globalThis.__klien.get = async () => { throw new Error('Network Error'); };
    await lewati(ambil, 60_000);
    assert.equal(ambil().belumPasti(butir.kunci), true);
    server.status = 'Disetujui';
    globalThis.__klien.get = asli;
    await lewati(ambil, 15_000);
    assert.equal(ambil().belumPasti(butir.kunci), false);
    assert.equal(isiCache()[0][1], 'Disetujui');
  });

  it('halaman dipasang ulang: kunci dan sisa waktunya tetap; akun berikutnya tidak mewarisi', async () => {
    const pertama = await putus();
    pertama.bongkar();
    await lewati(() => {}, 30_000);
    const ulang = pasang();
    assert.equal(ulang().belumPasti(butir.kunci), true);
    await lewati(ulang, 30_000);
    assert.equal(ulang().belumPasti(butir.kunci), false);
    await putus();
    m.sesi.naikkanGenerasiSesi();
    assert.equal(ulang().belumPasti(butir.kunci), false);
  });
});

describe('temuan 6: hari, tanggal peta, dan 429 untuk semua pemicu', () => {
  it('sebelum Retry-After habis, pemicu apa pun tidak sampai ke jaringan; sesudahnya sampai', async () => {
    let jam = 1000;
    let panggil = 0;
    const muat = m.muat.hormati429('uji', async () => {
      panggil += 1;
      if (panggil === 1) throw galatHttp(429, {}, { 'retry-after': '30' });
      return 'ok';
    }, () => jam);
    await assert.rejects(muat(), /429/);
    jam += 29_999;
    await assert.rejects(muat(), /429/);
    assert.equal(panggil, 1);
    jam += 1;
    assert.equal(await muat(), 'ok');
  });

  it('tahanan milik sesi; batas harian dan 429 tanpa Retry-After tidak menahan', async () => {
    const hitung = async (nama, galat, sela) => {
      let panggil = 0;
      const muat = m.muat.hormati429(nama, async () => { panggil += 1; throw galat; });
      await muat().catch(() => {});
      sela?.();
      await muat().catch(() => {});
      return panggil;
    };
    const lama = galatHttp(429, {}, { 'retry-after': '60' });
    assert.equal(await hitung('a', lama), 1);
    assert.equal(await hitung('b', lama, () => m.sesi.naikkanGenerasiSesi()), 2);
    assert.equal(await hitung('c', galatHttp(429, { kode: 'BATAS_HARIAN' }, { 'retry-after': '60' })), 2);
    assert.equal(await hitung('d', galatHttp(429)), 2);
  });

  it('peta: tanggal server diteruskan, ditahan bila berbeda, dan ditanya lagi', () => {
    const badan = { data: { tanggal: '2027-01-24', hari: [], kelas: [] } };
    assert.equal(m.peta.petakanPeta(badan).tanggal, '2027-01-24');
    assert.equal('tanggal' in m.peta.petakanPeta({ data: { hari: [], kelas: [] } }), false);
    const { refetchInterval } = m.kueri.kueriPeta('2027-01-25');
    assert.equal(refetchInterval({ state: { data: { tanggal: '2027-01-24' } } }), 60_000);
    assert.equal(refetchInterval({ state: { data: { tanggal: '2027-01-25' } } }), false);
    assert.equal(refetchInterval({ state: { data: {} } }), false);
    globalThis.__uji = { useQuery: () => ({ data: { tanggal: '2000-01-01', hari: [{}], kelas: [{}] } }), state: { user: {} } };
    const layar = renderDangkal(m.kartuPeta.default);
    assert.ok(cariNama(layar.render(), 'IsiKueri').props.hariIni);
    layar.bongkar();
  });

  it('satu jam bersama: berapa pun pemakainya hanya satu pewaktu', () => {
    const asli = { pasang: globalThis.setInterval, lepas: globalThis.clearInterval };
    let aktif = 0;
    globalThis.setInterval = () => { aktif += 1; return { nomor: aktif }; };
    globalThis.clearInterval = () => { aktif -= 1; };
    try {
      globalThis.__uji = {};
      const layar = [1, 2, 3].map(() => renderDangkal(() => { m.layar.useSekarang(); return null; }));
      assert.equal(aktif, 1);
      layar.forEach((l) => l.bongkar());
      assert.equal(aktif, 0);
    } finally {
      globalThis.setInterval = asli.pasang;
      globalThis.clearInterval = asli.lepas;
    }
  });
});

describe('wajib_isi dari monitoring', () => {
  const mentah = (lebih) => ({ jadwal_id: 'a', jam_mulai: '07:00', jam_selesai: '08:00', nama_kelas: 'X 1', nama_mapel: 'IPA', nama_guru: 'Budi', status: 'Belum Diisi', ...lebih });

  it('hanya false yang dicatat; baris tetap ada tetapi tidak naik ke atas', () => {
    const daftar = m.sumberSesi.petakanSesi([mentah({ wajib_isi: false, jam_mulai: '06:00' }), mentah({ jadwal_id: 'b' }), mentah({ jadwal_id: 'c', wajib_isi: true })]);
    assert.deepEqual(daftar.map((s) => s.wajibIsi), [false, undefined, undefined]);
    assert.deepEqual(m.sumberSesi.urutkanSesi(daftar, 720).map((s) => s.jadwalId), ['b', 'c', 'a']);
  });

  it('antrean, hitungan tab, dan baris yang bisa diingatkan hanya untuk yang wajib', () => {
    const daftar = m.sumberSesi.petakanSesi([mentah({ wajib_isi: false }), mentah({ jadwal_id: 'b', status: 'Belum Diisi' })]);
    globalThis.__uji = {
      ...globalThis.__uji,
      state: { user: {} },
      useQuery: ({ queryKey }) => (queryKey[1] === 'sesi' ? { data: { daftar, tanggal: null } } : { data: [] }),
    };
    const layar = renderDangkal(m.antrean.default, { onLihatSesi() {} });
    const pohon = layar.render();
    assert.ok(cariSemua(pohon, (el, n) => n === 'Tab' && el.props.label === 'Sesi belum diisi 1').length === 1);
    layar.bongkar();
    const tabel = renderDangkal(m.tabel.default, { baris: m.sumberSesi.urutkanSesi(daftar, 720), label: 'Sesi', onLihat() {} }).render();
    assert.equal(cariSemua(tabel, (el) => el.props['aria-label'] === 'Belum diisi, IPA X 1').length, 1);
  });
});

describe('temuan 7: pengumuman', () => {
  it('penyegaran "mengirim" berbatas dua menit dan berhenti bila sudah tidak ada', () => {
    const sejak = { current: null };
    const kirim = [{ status: 'mengirim' }];
    assert.equal(m.pengumuman.selangMengirim(kirim, sejak, 1000), 5000);
    assert.equal(m.pengumuman.selangMengirim(kirim, sejak, 1000 + 119_999), 5000);
    assert.equal(m.pengumuman.selangMengirim(kirim, sejak, 1000 + 120_000), false);
    assert.equal(m.pengumuman.selangMengirim([{ status: 'terkirim' }], sejak, 2000), false);
    assert.equal(sejak.current, null);
  });

  it('429 ditahan selama Retry-After; percobaan berikutnya memakai Idempotency-Key yang sama', async () => {
    const kunci = [];
    let tolak = true;
    const klienPalsu = {
      post: async (_url, _badan, opsi) => {
        kunci.push(opsi.headers['Idempotency-Key']);
        if (tolak) throw galatHttp(429, { kode: 'TERLALU_SERING' }, { 'retry-after': '60' });
        return { data: { data: { id: 1, status: 'mengirim' } } };
      },
    };
    const kirim = () => m.pengumuman.kirimPengumuman(klienPalsu, { judul: 'a' }, 'kunci-tetap-1');
    await assert.rejects(kirim(), /429/);
    tolak = false;
    await assert.rejects(kirim(), /429/);
    assert.deepEqual(kunci, ['kunci-tetap-1']);
    m.sesi.naikkanGenerasiSesi();
    assert.equal((await kirim()).status, 'mengirim');
    assert.deepEqual(kunci, ['kunci-tetap-1', 'kunci-tetap-1']);
    assert.match(m.aturanPengumuman.kunciAcak(), /^[A-Za-z0-9._:-]{8,128}$/);
    assert.match(m.aturanPengumuman.kunciAcak({}), /^[A-Za-z0-9._:-]{8,128}$/);
  });

  it('503 LAYANAN_SEMENTARA meminta coba lagi tanpa mengganti kunci', () => {
    const hasil = m.aturanPengumuman.petaGalat(galatHttp(503, { kode: 'LAYANAN_SEMENTARA' }), 'kirim');
    assert.match(hasil.pesan, /Coba lagi/);
    assert.equal(hasil.gantiKunci, false);
  });
});

describe('temuan 7: pengingat yang dibatasi server', () => {
  it('Retry-After dari 429 membuat tombol tetap mati sesudah popover dibuka lagi', async () => {
    const sesi = { kunci: 'j:x', jadwalId: 'x', mapel: 'IPA', kelas: 'X 1', guru: 'Budi', status: 'belum_diisi', lewatMenit: 5, jamMulai: '07:00', jamSelesai: '08:00', diingatkanPada: null };
    globalThis.__klien.post = async () => { throw galatHttp(429, { kode: 'TERLALU_SERING' }, { 'retry-after': '120' }); };
    globalThis.__uji.state = { user: { timezone_sekolah: 'Asia/Jakarta' } };
    const induk = renderDangkal(m.tabel.default, { baris: [sesi], label: 'Sesi', onLihat() {} });
    cariSemua(induk.render(), (el, n) => n === 'TableRow' && el.props.onClick)[0].props.onClick({ currentTarget: 'pemicu' });
    const jenis = cariNama(induk.render(), 'IsiPopover').type;
    const popover = () => renderDangkal(jenis, { sesi, onLihat() {}, onTutup() {} });
    const ingatkan = (pohon) => cariSemua(pohon, (el, n) => n === 'Button' && teksPohon(el) === 'Ingatkan guru')[0];
    const pertama = popover();
    assert.equal(ingatkan(pertama.render()).props.disabled, false);
    ingatkan(pertama.render()).props.onClick();
    await tunggu();
    const lagi = popover().render();
    assert.equal(ingatkan(lagi).props.disabled, true);
    assert.match(teksPohon(lagi), /Bisa diingatkan lagi/);
  });
});
