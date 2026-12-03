// Keputusan izin (dua widget Beranda dan dua halaman edit): komponen sungguhan dijalankan dengan hook tiruan,
// pengamat TanStack sungguhan, dan axios tiruan yang jawabannya dikendalikan uji. Yang dijaga: satu keputusan satu
// PUT dan paling banyak satu muat ulang daftar, jeda sesudah 429, pesan yang menetap, dan isian yang tidak hilang.
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/query-core';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../utils/ujiKomponen.js';

const PESAN_SERVER = 'Data absensi izin ini sedang diproses permintaan lain. Coba lagi beberapa detik lagi.';
const PESAN_BELUM_PASTI = 'Hasil keputusan belum dapat dipastikan. Periksa status izin pada daftar sebelum mengirim lagi.';
const PESAN_UMUM = 'Terjadi kesalahan saat memperbarui data perizinan';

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
const buat = (nama) => { const K = () => null; Object.defineProperty(K, 'name', { value: nama }); return K; };
export const useTheme = () => ({ shadows: [], palette: { mode: 'light', background: {}, action: {}, primary: {} } });
${[
    'Alert', 'AlertTitle', 'Avatar', 'Box', 'Button', 'Card', 'CardContent', 'CardHeader', 'Chip', 'CircularProgress', 'Dialog',
    'DialogActions', 'DialogContent', 'DialogTitle',
    'Divider', 'IconButton', 'InputAdornment', 'Link', 'MenuItem', 'Stack', 'Typography',
  ].map((nama) => `export const ${nama} = buat('${nama}');`).join('\n')}
`;

before(async () => {
  const modul = {};
  for (const { Nama } of JENIS) {
    modul[`widget${Nama}`] = `src/components/dashboards-admin-sekolah/Perizinan${Nama}Widget.jsx`;
  }
  m = await muatModulUji(modul, {
    tiruan: {
      '^@mui/material$': SUMBER_MUI,
      '^react-router-dom$': `export const Link = () => null;
        export const useParams = () => globalThis.__uji.params;
        export const useNavigate = () => globalThis.__uji.navigate;`,
      '(^|/)axiosInstance(\\.js)?$': `export default {
        get: async (url) => { globalThis.__get.push(url); return { data: { data: globalThis.__baris(url) } }; },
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
  terpasang.forEach((bongkar) => bongkar());
  queryClient.clear();
  mock.timers.reset();
});

/** Komponen terpasang dengan `useQuery`/`useMutation` yang diteruskan ke pengamat TanStack sungguhan. */
function pasang(komponen, props = {}, params = {}) {
  const navigasi = [];
  let pengamatKueri = null;
  let pengamatMutasi = null;
  const lepasLangganan = [];
  globalThis.__uji = {
    queryClient,
    params,
    navigate: (ke) => { navigasi.push(ke); },
    useQuery: (opsi) => {
      if (!pengamatKueri) {
        pengamatKueri = new QueryObserver(queryClient, opsi);
        lepasLangganan.push(pengamatKueri.subscribe(() => {}));
      }
      return pengamatKueri.getCurrentResult();
    },
    useMutation: (opsi) => {
      pengamatMutasi ??= new MutationObserver(queryClient, opsi);
      pengamatMutasi.setOptions(opsi);
      return {
        ...pengamatMutasi.getCurrentResult(),
        mutate: (isi) => { pengamatMutasi.mutate(isi).catch(() => {}); },
      };
    },
  };
  const uji = { ...globalThis.__uji };
  const r = renderDangkal((p) => { Object.assign(globalThis.__uji, uji); return komponen(p); }, props);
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
const teksPesan = (pohon) => (pesanMenetap(pohon) ? teksPohon(pesanMenetap(pohon)) : '');

for (const { jenis, Nama } of JENIS) {
  const jalur = `/api/v1/admin-sekolah/perizinan-${jenis}`;
  const getDaftar = () => get.filter((url) => url === jalur).length;

  describe(`Widget perizinan ${jenis}`, () => {
    async function siap() {
      const w = pasang(m[`widget${Nama}`].default);
      await tunggu();
      const tombol = () => cariSemua(w.pohon(), (_el, n) => n === 'IconButton').map((el) => el.props);
      const setujui = (i = 0) => tombol()[i * 2].onClick();
      return { ...w, tombol, setujui };
    }
    const semuaMati = (w) => w.tombol().every((t) => t.disabled);
    const semuaHidup = (w) => w.tombol().every((t) => !t.disabled);
    const jawabGagal = async (w, galat) => {
      w.setujui();
      await tunggu();
      put.at(-1).gagal(galat);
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
      assert.equal(w.tombol().length, 6);
      assert.equal(getDaftar(), 1);
      pesanMenetap(w.pohon()).props.onTutup();
      assert.equal(pesanMenetap(w.pohon()), null);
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
        assert.equal(pesanMenetap(w.pohon()), null);
        await tunggu();
        assert.equal(put.length, 2);
        put[1].ok({ data: {} });
        await tunggu();
        assert.equal(pesanMenetap(w.pohon()), null);
        assert.equal(getDaftar(), 2);
      });
    }

    for (const [judul, galat, pesan] of [
      ['404 dengan msg', galatHttp(404, { msg: 'Data izin tidak ditemukan' }), 'Data izin tidak ditemukan'],
      ['500 berteks bawaan', galatHttp(500, { msg: 'Internal Server Error' }), PESAN_UMUM],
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

    it('klik ganda sebelum jawaban hanya mengirim satu PUT; sukses memuat ulang daftar sekali', async () => {
      const w = await siap();
      const sebelumRender = w.tombol();
      sebelumRender[0].onClick();
      sebelumRender[0].onClick();
      sebelumRender[3].onClick();
      await tunggu();
      assert.equal(put.length, 1);
      assert.equal(put[0].url, `${jalur}/1`);
      assert.deepEqual(put[0].badan, { status: 'Disetujui', catatan_admin: '' });
      put[0].ok({ data: {} });
      await tunggu();
      assert.equal(getDaftar(), 2);
      assert.equal(get.length, 2);
      assert.equal(pesanMenetap(w.pohon()), null);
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
}
