// Keputusan izin (antrean dasbor admin dan dua halaman edit): komponen sungguhan dijalankan dengan hook tiruan,
// pengamat TanStack sungguhan, dan axios tiruan yang jawabannya dikendalikan uji. Yang dijaga: satu keputusan satu
// PUT dan paling banyak satu muat ulang daftar, jeda sesudah 429, pesan yang menetap, dan isian yang tidak hilang.
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  MutationObserver, QueryClient, QueryObserver, onlineManager,
} from '@tanstack/query-core';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../utils/ujiKomponen.js';

const PESAN_SERVER = 'Data absensi izin ini sedang diproses permintaan lain. Coba lagi beberapa detik lagi.';
const PESAN_BELUM_PASTI = 'Hasil keputusan belum dapat dipastikan. Periksa status izin pada daftar sebelum mengirim lagi.';
const PESAN_UMUM = 'Terjadi kesalahan saat memperbarui data perizinan';
const TOKEN_BERLAKU = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;

const JENIS = [
  { jenis: 'siswa', Nama: 'Siswa', kunci: 'perizinanSiswa', nama: 'nama_siswa' },
  { jenis: 'pegawai', Nama: 'Pegawai', kunci: 'perizinanPegawai', nama: 'nama_pegawai' },
];

let m;
let put;
let get;
let queryClient;
let terpasang;

const tunggu = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise((selesai) => { globalThis.setImmediate(selesai); });
};

const galatHttp = (status, data = {}, headers = {}) => Object.assign(new Error(`HTTP ${status}`), {
  response: { status, data, headers },
});
const sibuk = (headers = { 'retry-after': '5' }, msg = PESAN_SERVER) => galatHttp(
  429, { message: msg, msg, kode: 'TERLALU_BANYAK_PERMINTAAN' }, headers,
);

// Widget membaca `theme.palette` dan `theme.shadows`, yang tidak ada pada tiruan MUI bawaan alat uji.
const SUMBER_MUI = `
export const useMediaQuery = () => false;
const buat = (nama) => { const K = () => null; Object.defineProperty(K, 'name', { value: nama }); return K; };
export const useTheme = () => ({ shadows: [], palette: { mode: 'light', background: {}, action: {}, primary: {} } });
${[
    'Alert', 'AlertTitle', 'Avatar', 'Box', 'Button', 'Card', 'CardContent', 'CardHeader', 'Chip', 'CircularProgress', 'Dialog',
    'DialogActions', 'DialogContent', 'DialogTitle', 'ButtonBase', 'Collapse', 'Skeleton', 'Tab', 'Tabs',
    'Divider', 'IconButton', 'InputAdornment', 'Link', 'MenuItem', 'Stack', 'Typography', 'Paper',
    'Drawer', 'FormControl', 'FormControlLabel', 'FormHelperText', 'FormLabel', 'Popover', 'Portal', 'Radio', 'RadioGroup', 'Tooltip',
  ].map((nama) => `export const ${nama} = buat('${nama}');`).join('\n')}
`;

before(async () => {
  const modul = {};
  for (const { Nama, jenis } of JENIS) {
    modul[`edit${Nama}`] = `src/views/apps/admin-sekolah/perizinan-${jenis}/Perizinan${Nama}Edit.jsx`;
    modul[`form${Nama}`] = `src/apps/admin-sekolah/perizinan-${jenis}/Edit/Perizinan${Nama}EditForm.jsx`;
  }
  modul.antrean = 'src/apps/admin-sekolah/dasbor/blok/PerluDitindaklanjuti.jsx';
  modul.sesi = 'src/utils/cacheSesi.js';
  modul.isian = 'src/apps/admin-sekolah/IsianCatatanAdmin.jsx';
  m = await muatModulUji(modul, {
    tiruan: {
      'konteksToast\\.js$': 'export const useToast = () => () => {};',
      '^@mui/material$': SUMBER_MUI,
      '^react-router-dom$': `export const Link = () => null;
        export const useParams = () => globalThis.__uji.params;
        export const useNavigate = () => globalThis.__uji.navigate;`,
      '(^|/)axiosInstance(\\.js)?$': `export default {
        get: async (url) => { globalThis.__get.push(url); return { data: { data: await globalThis.__baris(url) } }; },
        put: (url, badan) => new Promise((ok, gagal) => { globalThis.__put.push({ url, badan, ok, gagal }); }),
      };`,
    },
  });
});

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
  put = [];
  get = [];
  terpasang = [];
  globalThis.__put = put;
  globalThis.__get = get;
  globalThis.__baris = (url) => {
    const baris = (id) => ({
      id, status: 'Menunggu', nama_siswa: `Murid ${id}`, nama_pegawai: `Pegawai ${id}`, jenis_izin: 'Sakit', catatan_admin: '',
    });
    const id = url.match(/perizinan-(?:siswa|pegawai)\/(\w+)$/)?.[1];
    return id ? baris(id) : [baris('1'), baris('2'), baris('3')];
  };
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
});

afterEach(() => {
  onlineManager.setOnline(true);
  terpasang.forEach((bongkar) => bongkar());
  queryClient.clear();
  mock.timers.reset();
});

/** Komponen terpasang dengan `useQuery`/`useMutation` yang diteruskan ke pengamat TanStack sungguhan. */
function pasang(komponen, props = {}, params = {}) {
  const navigasi = [];
  const pengamatKueri = new Map();
  const pengamatMutasi = [];
  let urutMutasi = 0;
  const lepasLangganan = [];
  globalThis.__uji = {
    queryClient,
    params,
    navigate: (ke) => { navigasi.push(ke); },
    state: { user: { role: 'admin sekolah', accessToken: TOKEN_BERLAKU, timezone_sekolah: 'Asia/Jakarta' } },
    useQuery: (opsi) => {
      const kunciHash = JSON.stringify(opsi.queryKey);
      if (!pengamatKueri.has(kunciHash)) {
        const pengamat = new QueryObserver(queryClient, opsi);
        pengamatKueri.set(kunciHash, pengamat);
        lepasLangganan.push(pengamat.subscribe(() => {}));
      }
      return pengamatKueri.get(kunciHash).getCurrentResult();
    },
    useMutation: (opsi) => {
      const n = urutMutasi;
      urutMutasi += 1;
      if (!pengamatMutasi[n]) {
        pengamatMutasi[n] = new MutationObserver(queryClient, opsi);
        // useMutation berlangganan; tanpa pelanggan, `onSuccess` per panggilan tidak dipanggil.
        lepasLangganan.push(pengamatMutasi[n].subscribe(() => {}));
      }
      pengamatMutasi[n].setOptions(opsi);
      return {
        ...pengamatMutasi[n].getCurrentResult(),
        mutate: (isi, panggilan) => { pengamatMutasi[n].mutate(isi, panggilan).catch(() => {}); },
      };
    },
  };
  const uji = { ...globalThis.__uji };
  const r = renderDangkal((p) => { urutMutasi = 0; Object.assign(globalThis.__uji, uji); return komponen(p); }, props);
  let lepas = false;
  const bongkar = () => {
    if (lepas) return;
    lepas = true;
    r.bongkar();
    lepasLangganan.forEach((fn) => fn());
  };
  terpasang.push(bongkar);
  return { pohon: () => r.render(), bongkar, navigasi };
}

const pesanMenetap = (pohon) => cariNama(pohon, 'AlertOtomatis');

/** Prop `Button` yang benar-benar dirender: form sungguhan, lalu `SubmitButton` sungguhan dengan prop dari form itu. */
function tombolSimpan(Formulir, propsForm) {
  const formulir = renderDangkal(Formulir, propsForm).render();
  const kirim = cariNama(formulir, 'SubmitButton');
  return cariNama(renderDangkal(kirim.type, kirim.props).render(), 'Button').props;
}
const teksPesan = (pohon) => (pesanMenetap(pohon) ? teksPohon(pesanMenetap(pohon)) : '');

for (const { jenis, Nama, kunci, nama: kunciNama } of JENIS) {
  const jalur = `/api/v1/admin-sekolah/perizinan-${jenis}`;
  const jalurHalaman = `/dashboard/admin-sekolah/perizinan-${jenis}`;
  const getDaftar = () => get.filter((url) => url === jalur).length;

  describe(`Antrean dasbor: izin ${jenis}`, () => {
    const butirJenis = jenis === 'siswa' ? 'murid' : 'pegawai';

    async function siap() {
      // Sesi baru per uji: kunci "hasil belum pasti" milik uji sebelumnya tidak terbawa.
      m.sesi.naikkanGenerasiSesi();
      // Hanya daftar jenis yang diuji yang berisi; yang lain kosong supaya urutan baris pasti.
      const asli = globalThis.__baris;
      const lain = `/api/v1/admin-sekolah/perizinan-${jenis === 'siswa' ? 'pegawai' : 'siswa'}`;
      if (!asli.disaring) {
        globalThis.__baris = (url) => (url === lain || url.includes('/monitoring/') ? [] : asli(url));
        globalThis.__baris.disaring = true;
      }
      const w = pasang(m.antrean.default, { onLihatSesi: () => {} });
      await tunggu();
      const cari = (nama) => cariSemua(w.pohon(), (_el, n) => n === nama);
      const baris = () => cari('Collapse').map((c) => ({ terbuka: c.props.in, ...cariNama(c, 'BarisIzin').props }));
      const terbuka = () => baris().filter((b) => b.terbuka);
      const setujui = (i = 0) => { const b = baris()[i]; b.onSetujui(b.butir); };
      const tolak = (i = 0, alasan = 'Bukti belum lengkap') => {
        const b = baris()[i];
        b.onTolak(b.butir);
        cariNama(w.pohon(), 'DialogTolak').props.onKirim(alasan);
      };
      return { ...w, baris, terbuka, setujui, tolak };
    }
    const semuaMati = (w) => w.baris().every((b) => b.nonaktif);
    const semuaHidup = (w) => w.baris().every((b) => !b.nonaktif);
    const jawabGagal = async (w, galat) => {
      w.setujui();
      await tunggu();
      put.at(-1).gagal(galat);
      await tunggu();
    };
    // Jawaban server yang sah memuat id dan status sesuai permintaan.
    const berhasil = async (indeks = -1) => {
      const { url, badan, ok } = put.at(indeks);
      ok({ data: { data: { id: url.split('/').at(-1), status: badan.status } } });
      await tunggu();
    };
    /** Muat ulang sengaja menunggu animasi baris menutup (220 ms). */
    const lewatiAnimasi = async () => {
      mock.timers.tick(220);
      await tunggu();
    };

    it('429: msg server tampil menetap, tanpa muat ulang, baris tetap menunggu', async () => {
      const w = await siap();
      await jawabGagal(w, sibuk());
      assert.equal(teksPesan(w.pohon()), PESAN_SERVER);
      assert.equal(pesanMenetap(w.pohon()).props.durasi, 0);
      mock.timers.tick(60000);
      await tunggu();
      assert.equal(teksPesan(w.pohon()), PESAN_SERVER);
      assert.equal(w.terbuka().length, 3);
      assert.equal(getDaftar(), 1);
      pesanMenetap(w.pohon()).props.onTutup();
      assert.equal(pesanMenetap(w.pohon()), null);
    });

    it('nama tombol memuat tanggal izin, jadi dua izin menunggu milik orang yang sama tetap berbeda', async () => {
      globalThis.__baris = (url) => (url === jalur ? ['1', '2'].map((id) => ({
        id, status: 'Menunggu', [kunciNama]: 'Sama', jenis_izin: 'Sakit', tanggal_izin: `2026-12-0${id}`,
      })) : []);
      globalThis.__baris.disaring = true;
      const w = await siap();
      const label = w.baris().flatMap((b) => cariSemua(renderDangkal(m.antrean.BarisIzin, b).render(), (_el, n) => n === 'Button'))
        .map((el) => el.props['aria-label']);
      assert.deepEqual(label, [
        'Setujui izin Sama 2026-12-01', 'Tolak izin Sama 2026-12-01',
        'Setujui izin Sama 2026-12-02', 'Tolak izin Sama 2026-12-02',
      ]);
    });

    it('429 tanpa msg memakai kalimat server', async () => {
      const w = await siap();
      await jawabGagal(w, galatHttp(429, '<html>'));
      assert.equal(teksPesan(w.pohon()), PESAN_SERVER);
    });

    for (const [judul, headers, detik] of [
      ['Retry-After 9', { 'retry-after': '9' }, 9],
      ['tanpa Retry-After', {}, 5],
      ['Retry-After bukan bilangan', { 'retry-after': 'nanti' }, 5],
    ]) {
      it(`429 (${judul}): tombol mati ${detik} detik, lalu aktif, tanpa kirim ulang otomatis`, async () => {
        const w = await siap();
        await jawabGagal(w, sibuk(headers));
        assert.ok(semuaMati(w));
        mock.timers.tick(detik * 1000 - 1);
        assert.ok(semuaMati(w));
        w.setujui(1);
        await tunggu();
        assert.equal(put.length, 1);
        mock.timers.tick(1);
        assert.ok(semuaHidup(w));
        mock.timers.tick(60000);
        await tunggu();
        assert.equal(put.length, 1);

        w.setujui();
        await tunggu();
        assert.equal(pesanMenetap(w.pohon()), null);
        assert.equal(put.length, 2);
        await berhasil();
        await lewatiAnimasi();
        assert.equal(pesanMenetap(w.pohon()), null);
        assert.equal(getDaftar(), 2);
      });
    }

    for (const [judul, galat, pesan] of [
      ['404 dengan msg', galatHttp(404, { msg: 'Data izin tidak ditemukan' }), 'Data izin tidak ditemukan'],
      ['403 berteks bawaan', galatHttp(403, { msg: 'Internal Server Error' }), PESAN_UMUM],
      ['422 dengan errors[]', galatHttp(422, { errors: ['Status wajib', 'Catatan terlalu panjang'] }), 'Status wajib, Catatan terlalu panjang'],
    ]) {
      it(`galat lain (${judul}) tampil dan tombol aktif kembali`, async () => {
        const w = await siap();
        await jawabGagal(w, galat);
        assert.equal(teksPesan(w.pohon()), pesan);
        assert.equal(pesanMenetap(w.pohon()).props.durasi, 0);
        assert.ok(semuaHidup(w));
        assert.equal(getDaftar(), 1);
      });
    }

    for (const [judul, galat] of [
      ['tanpa jawaban', new Error('Network Error')],
      // 500 dapat dikirim sesudah commit (kueri `findOne` sesudah keputusan tersimpan), jadi bukan "gagal".
      ['500 berteks bawaan', galatHttp(500, { msg: 'Internal Server Error' })],
      ['500 dengan msg', galatHttp(500, { msg: 'Gagal memuat ulang data izin' })],
      ['501', galatHttp(501, {})],
      ['502', galatHttp(502, '<html>')],
      ['503', galatHttp(503, { msg: 'Service Unavailable' })],
      ['504', galatHttp(504, '')],
    ]) {
      it(`hasil belum pasti (${judul}): pesan netral dan daftar dimuat ulang tepat sekali`, async () => {
        const w = await siap();
        await jawabGagal(w, galat);
        assert.equal(teksPesan(w.pohon()), PESAN_BELUM_PASTI);
        assert.equal(getDaftar(), 2);
        assert.equal(put.length, 1);
      });
    }

    it('diputuskan di tempat lain selagi dialog tolak terbuka: tidak ada PUT dan dialog usang tertutup', async () => {
      const w = await siap();
      const b = w.baris()[0];
      b.onTolak(b.butir);
      const dialog = cariNama(w.pohon(), 'DialogTolak');
      const asli = globalThis.__baris;
      globalThis.__baris = (url) => (url === `${jalur}/1` ? { id: '1', status: 'Disetujui' } : asli(url));
      globalThis.__baris.disaring = true;
      dialog.props.onKirim('Bukti belum lengkap');
      await tunggu();
      assert.equal(put.length, 0);
      assert.equal(cariNama(w.pohon(), 'DialogTolak'), null);
      await lewatiAnimasi();
      assert.ok(!w.baris().some((x) => String(x.butir.id) === '1' && x.terbuka));
    });

    it('baris keluar dari daftar saat dimuat ulang: dialog tolak yang masih terbuka ditutup', async () => {
      const w = await siap();
      const b = w.baris()[0];
      b.onTolak(b.butir);
      assert.ok(cariNama(w.pohon(), 'DialogTolak'));
      const asli = globalThis.__baris;
      globalThis.__baris = (url) => (url === jalur ? [{ id: '2', status: 'Menunggu', jenis_izin: 'Sakit' }] : asli(url));
      globalThis.__baris.disaring = true;
      queryClient.invalidateQueries({ queryKey: [kunci] });
      await tunggu();
      assert.equal(cariNama(w.pohon(), 'DialogTolak'), null);
      assert.equal(put.length, 0);
    });

    it('klik ganda sebelum jawaban hanya mengirim satu PUT; sukses memuat ulang daftar sekali', async () => {
      const w = await siap();
      const sebelumRender = w.baris();
      sebelumRender[0].onSetujui(sebelumRender[0].butir);
      sebelumRender[0].onSetujui(sebelumRender[0].butir);
      sebelumRender[1].onSetujui(sebelumRender[1].butir);
      await tunggu();
      assert.equal(put.length, 1);
      assert.equal(put[0].url, `${jalur}/1`);
      assert.deepEqual(put[0].badan, { status: 'Disetujui', catatan_admin: '', status_sebelumnya: 'Menunggu' });
      assert.equal(sebelumRender[0].butir.kunci, `${butirJenis}:1`);
      await berhasil();
      await lewatiAnimasi();
      assert.equal(getDaftar(), 2);
      assert.equal(pesanMenetap(w.pohon()), null);
    });

    it('Tolak lewat dialog mengirim satu PUT berisi alasan, dan dialog tertutup sesudah diterima', async () => {
      const w = await siap();
      w.tolak(0);
      await tunggu();
      assert.equal(put.length, 1);
      assert.deepEqual(put[0].badan, { status: 'Ditolak', catatan_admin: 'Bukti belum lengkap', status_sebelumnya: 'Menunggu' });
      assert.ok(cariNama(w.pohon(), 'DialogTolak'), 'tetap terbuka selama menunggu jawaban');
      await berhasil();
      assert.equal(cariNama(w.pohon(), 'DialogTolak'), null);
    });

    /** Muat ulang daftar berikutnya ditahan sampai uji melepasnya (`lepas(baris)` atau `gagalkan()`). */
    const tahanDaftar = () => {
      const asli = globalThis.__baris;
      const tahan = {};
      globalThis.__baris = (url) => (url === jalur
        ? new Promise((ok, gagal) => { tahan.lepas = ok; tahan.gagalkan = () => gagal(new Error('Network Error')); })
        : asli(url));
      globalThis.__baris.disaring = true;
      return tahan;
    };

    const idBaris = (w) => w.baris().map((b) => String(b.butir.id));

    it('sesudah 200 baris itu tidak bisa diputuskan lagi, juga selagi daftar belum termuat ulang', async () => {
      const w = await siap();
      const lama = w.baris()[0];
      w.setujui(0);
      await tunggu();
      const tahan = tahanDaftar();
      await berhasil();
      // Selama baris menutup, kuncinya menahan Setujui maupun Tolak kedua.
      assert.equal(w.baris()[0].terbuka, false);
      assert.ok(w.baris()[1].terbuka && w.baris()[2].terbuka);
      lama.onSetujui(lama.butir);
      lama.onTolak(lama.butir);
      cariNama(w.pohon(), 'DialogTolak').props.onKirim('Bukti belum lengkap');
      await tunggu();
      assert.equal(put.length, 1);

      // Sesudahnya daftar diperbarui dari jawaban: baris itu tidak ditawarkan lagi walau muat ulang belum kembali.
      await lewatiAnimasi();
      assert.equal(getDaftar(), 2);
      assert.deepEqual(idBaris(w), ['2', '3']);
      tahan.lepas([{ id: '1', status: 'Disetujui' }, ...['2', '3'].map((id) => ({ id, status: 'Menunggu', jenis_izin: 'Sakit' }))]);
      await tunggu();
      assert.deepEqual(idBaris(w), ['2', '3']);
      assert.ok(semuaHidup(w));
      assert.equal(put.length, 1);
    });

    it('kunci baris dilepas begitu baris keluar dari Menunggu, jadi baris yang kemudian kembali Menunggu dapat diputuskan', async () => {
      const w = await siap();
      const asli = globalThis.__baris;
      w.setujui(0);
      await tunggu();
      const tahan = tahanDaftar();
      await berhasil();
      await lewatiAnimasi();
      tahan.lepas([{ id: '1', status: 'Disetujui' }, { id: '2', status: 'Menunggu', jenis_izin: 'Sakit' }]);
      await tunggu();
      assert.equal(w.baris().length, 1);
      globalThis.__baris = asli;
      queryClient.invalidateQueries({ queryKey: [kunci] });
      await tunggu();
      assert.equal(w.terbuka().length, 3);
      assert.ok(semuaHidup(w));
      w.setujui(0);
      await tunggu();
      assert.equal(put.length, 2);
      assert.equal(put[1].url, `${jalur}/1`);
    });

    it('sesudah 200 baris lain tetap dapat diputuskan dengan satu PUT', async () => {
      const w = await siap();
      w.setujui(0);
      await tunggu();
      await berhasil();
      w.setujui(1);
      await tunggu();
      assert.equal(put.length, 2);
      assert.equal(put[1].url, `${jalur}/2`);
    });

    it('muat ulang daftar gagal sesudah 200: baris yang diputuskan tidak muncul lagi', async () => {
      const w = await siap();
      w.setujui(0);
      await tunggu();
      const tahan = tahanDaftar();
      await berhasil();
      await lewatiAnimasi();
      tahan.gagalkan();
      await tunggu();
      assert.equal(getDaftar(), 2);
      assert.deepEqual(idBaris(w), ['2', '3']);
      assert.equal(queryClient.getQueryData([kunci]).find((b) => b.id === '1').status, 'Disetujui', 'angka sidebar ikut benar');
      assert.equal(put.length, 1);
    });

    it('luring: PUT langsung terkirim (tidak dijeda TanStack), tanpa jawaban menjadi belum pasti, tidak terkirim lagi saat daring', async () => {
      const w = await siap();
      onlineManager.setOnline(false);
      w.setujui();
      await tunggu();
      assert.equal(put.length, 1);
      put[0].gagal(new Error('Network Error'));
      await tunggu();
      assert.equal(teksPesan(w.pohon()), PESAN_BELUM_PASTI);
      onlineManager.setOnline(true);
      await tunggu();
      assert.equal(put.length, 1);
    });

    it('bongkar selagi jeda membersihkan timer; 429 sesudah bongkar tidak memasang timer', async () => {
      const bersih = mock.method(globalThis, 'clearTimeout');
      const w = await siap();
      await jawabGagal(w, sibuk());
      bersih.mock.resetCalls();
      w.bongkar();
      assert.ok(bersih.mock.calls.some((c) => c.arguments[0] != null));

      const w2 = await siap();
      w2.setujui();
      await tunggu();
      w2.bongkar();
      const pasangTimer = mock.method(globalThis, 'setTimeout');
      put.at(-1).gagal(sibuk());
      await tunggu();
      assert.equal(pasangTimer.mock.calls.filter((c) => c.arguments[1] === 5000).length, 0);
    });
  });

  describe(`Halaman edit perizinan ${jenis}`, () => {
    async function siap(id = '1', { isi: diisi = true } = {}) {
      // Daftar sudah tersimpan di cache (admin datang dari daftar), jadi muat ulangnya terhitung.
      await queryClient.fetchQuery({
        queryKey: [kunci],
        queryFn: async () => { get.push(jalur); return []; },
      });
      const luar = pasang(m[`edit${Nama}`].default, {}, { id });
      const isi = luar.pohon();
      luar.bongkar();
      // Halaman tanpa pembungkus ber-`key` dirender langsung, supaya perilakunya tetap teruji apa adanya.
      const h = isi.key === null ? pasang(m[`edit${Nama}`].default, {}, { id }) : pasang(isi.type, isi.props, { id });
      await tunggu();
      const form = () => cariNama(h.pohon(), `Perizinan${Nama}EditForm`).props;
      const alerts = () => cariNama(h.pohon(), 'Alerts').props;
      const ubah = (name, value) => form().handleChange({ target: { name, value } });
      const kirim = () => form().handleSubmit({ preventDefault() {} });
      if (diisi) {
        ubah('status', 'Ditolak');
        ubah('catatan_admin', 'Lampiran kurang jelas');
      }
      return { ...h, kunciElemen: isi.key, form, alerts, ubah, kirim };
    }
    const jawab = async (h, hasil, berhasil = false) => {
      h.kirim();
      await tunggu();
      if (berhasil) put.at(-1).ok(hasil);
      else put.at(-1).gagal(hasil);
      await tunggu();
    };
    const isianUtuh = (h) => {
      assert.equal(h.form().perizinanData.status, 'Ditolak');
      assert.equal(h.form().perizinanData.catatan_admin, 'Lampiran kurang jelas');
    };

    it('sesudah disimpan, angka dan peta dasbor ikut ditandai usang', async () => {
      queryClient.setQueryData(['dasbor', 'peta', '2027-01-25'], {});
      queryClient.setQueryData(['dasbor', 'ringkasan', '2027-01-25'], {});
      const h = await siap();
      await jawab(h, { data: { msg: 'ok' } }, true);
      for (const nama of ['peta', 'ringkasan']) {
        assert.equal(queryClient.getQueryState(['dasbor', nama, '2027-01-25']).isInvalidated, true, nama);
      }
    });

    it('catatan lama lebih dari 500: tampil utuh, Simpan mati, tidak ada PUT sampai dipendekkan', async () => {
      const h = await siap();
      const lama = 'a'.repeat(620);
      h.ubah('catatan_admin', lama);
      const Formulir = m[`form${Nama}`].default;
      assert.equal(h.form().perizinanData.catatan_admin, lama);
      assert.equal(tombolSimpan(Formulir, h.form()).disabled, true);
      // Enter pada formulir tidak boleh meloloskannya.
      h.kirim();
      await tunggu();
      assert.equal(put.length, 0);
      h.ubah('catatan_admin', 'a'.repeat(500));
      assert.equal(tombolSimpan(Formulir, h.form()).disabled, false);
      h.kirim();
      await tunggu();
      assert.deepEqual(put.map((p) => p.badan.catatan_admin.length), [500]);
    });

    it('620 karakter langsung dari server: tidak dipotong, sampai ke isian catatan, Simpan mati', async () => {
      const bawaan = globalThis.__baris;
      globalThis.__baris = (url) => {
        const hasil = bawaan(url);
        return Array.isArray(hasil) ? hasil : { ...hasil, catatan_admin: 'z'.repeat(620) };
      };
      const h = await siap('1', { isi: false });
      assert.equal(h.form().perizinanData.catatan_admin.length, 620);
      const Formulir = m[`form${Nama}`].default;
      const formulir = renderDangkal(Formulir, h.form()).render();
      assert.equal(cariNama(formulir, 'IsianCatatanAdmin').props.nilai.length, 620);
      assert.equal(tombolSimpan(Formulir, h.form()).disabled, true);
    });

    it('batas 500 dihitung seperti server: spasi pinggir, baris baru, dan emoji ikut dihitung utuh', async () => {
      const h = await siap();
      const Formulir = m[`form${Nama}`].default;
      for (const [catatan, mati] of [
        [` ${'a'.repeat(499)}`, false], [` ${'a'.repeat(500)}`, true], [`${'a'.repeat(500)} `, true],
        ['a\n'.repeat(250), false], [`${'a\n'.repeat(250)}a`, true],
        ['\u{1F600}'.repeat(250), false], ['\u{1F600}'.repeat(251), true],
      ]) {
        h.ubah('catatan_admin', catatan);
        assert.equal(tombolSimpan(Formulir, h.form()).disabled, mati, `${catatan.length} ${JSON.stringify(catatan.slice(0, 6))}`);
      }
    });

    it('400 berkode catatan: pesannya menyebut apa yang perlu dilakukan, isian utuh', async () => {
      for (const [kode, pola] of [['CATATAN_TERLALU_PANJANG', /paling banyak 500 karakter\. Pendekkan/], ['CATATAN_TIDAK_VALID', /Tulis ulang sebagai teks biasa/]]) {
        const h = await siap();
        await jawab(h, galatHttp(400, { kode, msg: 'mentah dari server' }));
        assert.match(h.alerts().error, pola, kode);
        isianUtuh(h);
        h.bongkar();
      }
    });

    it('429: msg server menetap, tanpa pesan berhasil, tanpa pindah halaman, isian utuh', async () => {
      const h = await siap();
      const sebelum = get.length;
      await jawab(h, sibuk());
      mock.timers.tick(60000);
      await tunggu();
      assert.equal(teksPesan(h.pohon()), PESAN_SERVER);
      assert.equal(pesanMenetap(h.pohon()).props.durasi, 0);
      assert.ok(!h.alerts().success);
      assert.ok(!h.alerts().error);
      assert.deepEqual(h.navigasi, []);
      assert.equal(get.length, sebelum);
      isianUtuh(h);
    });

    it('429: Simpan mati selama Retry-After, lalu ulang oleh pengguna berhasil seperti biasa', async () => {
      const h = await siap();
      await jawab(h, sibuk({ 'retry-after': '7' }));
      assert.equal(h.form().tombolNonaktif, true);
      mock.timers.tick(6999);
      h.kirim();
      await tunggu();
      assert.equal(put.length, 1);
      assert.equal(h.form().tombolNonaktif, true);
      mock.timers.tick(1);
      assert.equal(h.form().tombolNonaktif, false);
      mock.timers.tick(60000);
      await tunggu();
      assert.equal(put.length, 1);

      h.kirim();
      assert.equal(pesanMenetap(h.pohon()), null);
      await tunggu();
      assert.equal(put.length, 2);
      assert.deepEqual(put[1].badan, { status: 'Ditolak', catatan_admin: 'Lampiran kurang jelas' });
      put[1].ok({ data: { msg: 'Perizinan disimpan' } });
      await tunggu();
      assert.equal(h.alerts().success, 'Perizinan disimpan');
      mock.timers.tick(3000);
      assert.deepEqual(h.navigasi, [jalurHalaman]);
    });

    it('422 dengan errors[] tetap seperti sekarang: tampil lalu hilang sesudah 3 detik', async () => {
      const h = await siap();
      await jawab(h, galatHttp(422, { errors: ['Status wajib', 'Catatan terlalu panjang'] }));
      assert.equal(h.alerts().error, 'Status wajib, Catatan terlalu panjang');
      assert.equal(pesanMenetap(h.pohon()), null);
      assert.equal(h.form().tombolNonaktif, false);
      mock.timers.tick(3000);
      assert.ok(!h.alerts().error);
      isianUtuh(h);
    });

    for (const [judul, galat] of [
      ['tanpa jawaban', new Error('Network Error')],
      ['500 berteks bawaan', galatHttp(500, { msg: 'Internal Server Error' })],
      ['500 dengan msg', galatHttp(500, { msg: 'Gagal memuat ulang data izin' })],
      ['504', galatHttp(504, '')],
    ]) {
      it(`hasil belum pasti (${judul}): pesan netral menetap, daftar dimuat ulang sekali, isian utuh`, async () => {
        const h = await siap();
        const daftar = getDaftar();
        const semua = get.length;
        await jawab(h, galat);
        mock.timers.tick(60000);
        await tunggu();
        assert.equal(teksPesan(h.pohon()), PESAN_BELUM_PASTI);
        assert.ok(!h.alerts().error);
        assert.ok(!h.alerts().success);
        assert.deepEqual(h.navigasi, []);
        assert.equal(getDaftar(), daftar + 1);
        assert.equal(get.length, semua + 1);
        assert.equal(put.length, 1);
        isianUtuh(h);
      });
    }

    it('sesudah 200 Simpan tetap mati sampai halaman dibongkar; kirim lagi tidak mengirim PUT kedua', async () => {
      const h = await siap();
      await jawab(h, { data: { msg: 'Perizinan disimpan' } }, true);
      assert.equal(h.form().tombolNonaktif, true);
      h.ubah('status', 'Disetujui');
      h.kirim();
      mock.timers.tick(2999);
      await tunggu();
      assert.equal(h.form().tombolNonaktif, true);
      h.kirim();
      await tunggu();
      assert.equal(put.length, 1);
    });

    it('200 lalu halaman ditinggalkan sebelum 3 detik: timer pindah halaman dibersihkan', async () => {
      const h = await siap();
      await jawab(h, { data: { msg: 'Perizinan disimpan' } }, true);
      mock.timers.tick(1000);
      h.bongkar();
      mock.timers.tick(60000);
      assert.deepEqual(h.navigasi, []);
    });

    it('200 yang tiba sesudah halaman ditinggalkan tidak menjadwalkan pindah halaman', async () => {
      const h = await siap();
      h.kirim();
      await tunggu();
      h.bongkar();
      put[0].ok({ data: { msg: 'Perizinan disimpan' } });
      await tunggu();
      mock.timers.tick(60000);
      assert.deepEqual(h.navigasi, []);
    });

    it('Simpan pada form sungguhan: mati selama jeda 429, hidup sesudahnya, mati lagi sesudah 200', async () => {
      const h = await siap();
      const Formulir = m[`form${Nama}`].default;
      const daftar = getDaftar();
      assert.equal(tombolSimpan(Formulir, h.form()).disabled, false);
      await jawab(h, sibuk({ 'retry-after': '4' }));
      assert.equal(tombolSimpan(Formulir, h.form()).disabled, true);
      mock.timers.tick(4000);
      assert.equal(tombolSimpan(Formulir, h.form()).disabled, false);
      await jawab(h, { data: { msg: 'Perizinan disimpan' } }, true);
      assert.equal(tombolSimpan(Formulir, h.form()).disabled, true);
      assert.equal(put.length, 2);
      assert.ok(getDaftar() - daftar <= 1);
    });

    it('luring: Simpan langsung mengirim PUT (tidak dijeda TanStack) dan tanpa jawaban menjadi belum pasti', async () => {
      const h = await siap();
      onlineManager.setOnline(false);
      h.kirim();
      await tunggu();
      assert.equal(put.length, 1);
      put[0].gagal(new Error('Network Error'));
      await tunggu();
      assert.equal(teksPesan(h.pohon()), PESAN_BELUM_PASTI);
      isianUtuh(h);
    });

    it('kirim ganda sebelum jawaban hanya mengirim satu PUT', async () => {
      const h = await siap();
      const { handleSubmit } = h.form();
      handleSubmit({ preventDefault() {} });
      handleSubmit({ preventDefault() {} });
      h.kirim();
      await tunggu();
      assert.equal(put.length, 1);
      assert.equal(put[0].url, `${jalur}/1`);
    });

    it('isi halaman diikat pada id, jadi pesan dan jeda tidak terbawa ke izin lain', async () => {
      const h = await siap('1');
      assert.equal(h.kunciElemen, '1');
      await jawab(h, sibuk());
      h.bongkar();
      const lain = await siap('2');
      assert.equal(lain.kunciElemen, '2');
      assert.equal(pesanMenetap(lain.pohon()), null);
      assert.equal(lain.form().tombolNonaktif, false);
    });

  });
}

describe('isian Catatan Admin', () => {
  const gambar = (nilai) => renderDangkal(m.isian.default, { nilai, onChange() {} }).render();

  it('penghitung n/500, ketikan dibatasi 500, nilai panjang tidak dipotong dan diberi pesan', () => {
    const lama = gambar('a'.repeat(620));
    // Isian bersama diimpor sebagai bawaan; alat uji tidak mengenalinya lewat nama.
    const isian = cariSemua(lama, (el) => el.props.name === 'catatan_admin')[0].props;
    assert.equal(isian.value.length, 620);
    assert.equal(isian.inputProps.maxLength, 500);
    assert.equal(isian.error, true);
    assert.match(teksPohon(lama), /620\/500/);
    assert.match(teksPohon(cariNama(lama, 'FormHelperText')), /paling banyak 500/);
    const pas = gambar('a'.repeat(500));
    assert.match(teksPohon(pas), /500\/500/);
    assert.equal(cariNama(pas, 'FormHelperText'), null);
  });
});
