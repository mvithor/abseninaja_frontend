// Tanda "sedang mengetik" Guru BK: hanya dari ketikan, paling sering sekali tiap 3 detik, dan gagalnya didiamkan.
// Waktu ditiru (Date, setTimeout, setInterval) supaya batas 3 detik tepat dan pengiriman berkala terpantau.
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as tuntas } from 'node:timers/promises';
import axios, { AxiosError } from 'axios';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';
import { buatRequestInterceptor, buatResponseErrorInterceptor } from '../../../../utils/axiosInterceptors.js';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const URL_A = `/api/v1/guru-bk/pengaduan/${ID_A}/mengetik`;

let m;
before(async () => {
  m = await muatModulUji({
    percakapan: 'src/apps/guru-bk/pengaduan/Detail/PercakapanPelapor.jsx',
    detail: 'src/views/apps/guru-bk/pengaduan/PengaduanDetail.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { post: (...a) => globalThis.__uji.post(...a), get: async () => ({ data: {} }) };',
      '(^|/)store/Store$': 'export const persistor = { purge: async () => {} }; export const store = {};',
    },
  });
});

beforeEach(() => { mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 1_000_000 }); });
afterEach(() => mock.timers.reset());

const pengaduan = (id) => ({ id, percakapan: [] });

function pasang({ post, isPending = false } = {}) {
  const kirim = [];
  const balasan = [];
  globalThis.__uji = {
    queryClient: { invalidateQueries: () => {} },
    useMutation: () => ({ isPending, mutate: () => balasan.push(true) }),
    post: (...argumen) => {
      kirim.push(argumen);
      return post ? post(...argumen) : Promise.resolve({ status: 204 });
    },
  };
  const layar = renderDangkal(m.percakapan.default, { pengaduan: pengaduan(ID_A), bisaBalas: true });
  const isian = () => cariSemua(layar.render(), (el) => el.props?.multiline && el.props.onChange)[0];
  return {
    layar,
    kirim,
    balasan,
    isian,
    ketik: (value) => isian().props.onChange({ target: { value } }),
    nilai: () => isian().props.value,
    galat: () => cariSemua(layar.render(), (_el, n) => n === 'Alert'),
    tombol: () => cariNama(layar.render(), 'Button'),
  };
}

describe('tanda mengetik: kapan dikirim', () => {
  it('ketikan pertama mengirim POST tanpa badan ke pengaduan yang dibuka, dengan batas waktu pendek', () => {
    const f = pasang();
    f.ketik('H');
    assert.equal(f.kirim.length, 1);
    const [url, badan, opsi] = f.kirim[0];
    assert.equal(url, URL_A);
    assert.equal(badan, undefined);
    assert.ok(opsi.timeout > 0 && opsi.timeout <= 6000, 'tidak menggantung selama batas waktu bawaan 60 detik');
    assert.equal(f.nilai(), 'H', 'draf tetap tersimpan');
  });

  it('paling sering sekali tiap 3 detik', () => {
    const f = pasang();
    f.ketik('H');
    mock.timers.tick(1000);
    f.ketik('Ha');
    mock.timers.tick(1999);
    f.ketik('Hal');
    assert.equal(f.kirim.length, 1, '2999 ms: masih dalam jeda');
    mock.timers.tick(1);
    f.ketik('Halo');
    assert.equal(f.kirim.length, 2, '3000 ms: boleh lagi');
    mock.timers.tick(2999);
    f.ketik('Halo ');
    assert.equal(f.kirim.length, 2, 'jeda dihitung dari kiriman terakhir');
    mock.timers.tick(1);
    f.ketik('Halo a');
    assert.equal(f.kirim.length, 3);
  });

  it('jam perangkat mundur tidak membungkam tanda', () => {
    const f = pasang();
    f.ketik('H');
    mock.timers.reset();
    mock.timers.enable({ apis: ['Date'], now: 500_000 });
    f.ketik('Ha');
    assert.equal(f.kirim.length, 2);
  });

  it('isi kosong sesudah dipangkas tidak mengirim dan tidak memakai jatah jeda', () => {
    const f = pasang();
    f.ketik('   ');
    f.ketik('\n\t');
    f.ketik('');
    assert.equal(f.kirim.length, 0);
    f.ketik('  a');
    assert.equal(f.kirim.length, 1);
  });

  it('tidak ada pengiriman berkala: diam sesudah berhenti mengetik, dan sesudah halaman dilepas', () => {
    const f = pasang();
    f.ketik('H');
    mock.timers.tick(1000);
    f.ketik('Ha');
    mock.timers.tick(60_000);
    assert.equal(f.kirim.length, 1, 'ketikan yang tertahan jeda tidak dikirim belakangan');
    f.layar.bongkar();
    mock.timers.tick(60_000);
    assert.equal(f.kirim.length, 1);
  });

  it('membuka halaman, memuat ulang data, dan menekan kirim balasan tidak mengirim tanda', () => {
    const f = pasang();
    f.layar.render({ pengaduan: { ...pengaduan(ID_A), percakapan: [] }, bisaBalas: true });
    f.tombol().props.onClick();
    mock.timers.tick(60_000);
    assert.equal(f.balasan.length, 1);
    assert.equal(f.kirim.length, 0);
  });

  it('selagi balasan sedang dikirim tidak mengirim (tanda tidak boleh muncul lagi sesudah balasan sampai)', () => {
    const f = pasang({ isPending: true });
    f.ketik('Halo');
    assert.equal(f.kirim.length, 0);
    assert.equal(f.nilai(), 'Halo');
  });
});

describe('tanda mengetik: kegagalan didiamkan', () => {
  // Klien axios sungguhan dengan pencegat aplikasi; hanya adapternya yang ditiru.
  function klienGagal(buatGalat) {
    let keluar = 0;
    let permintaan = 0;
    const klien = axios.create({
      adapter: async (config) => { permintaan += 1; throw buatGalat(config); },
    });
    const forceLogout = () => { keluar += 1; };
    const getAccessToken = () => 'token-uji';
    klien.interceptors.request.use(buatRequestInterceptor({ getAccessToken, isTokenExpired: () => false, forceLogout }));
    klien.interceptors.response.use((r) => r, buatResponseErrorInterceptor({ forceLogout, getAccessToken, logError: () => {} }));
    return { post: (...a) => klien.post(...a), keluar: () => keluar, permintaan: () => permintaan };
  }
  const jawaban = (status) => (config) => new AxiosError(`HTTP ${status}`, AxiosError.ERR_BAD_REQUEST, config, {}, {
    status, data: { msg: 'tidak boleh tampil' }, headers: {}, config,
  });

  const KASUS = {
    '404 server lama': jawaban(404),
    '403': jawaban(403),
    '500': jawaban(500),
    '503': jawaban(503),
    luring: (config) => new AxiosError('Network Error', AxiosError.ERR_NETWORK, config, {}),
    'waktu habis': (config) => new AxiosError('timeout', AxiosError.ECONNABORTED, config, {}),
  };

  for (const [nama, buatGalat] of Object.entries(KASUS)) {
    it(`${nama}: tanpa pesan, tanpa logout, tanpa coba ulang, balasan tetap bisa dikirim`, async () => {
      const klien = klienGagal(buatGalat);
      const f = pasang({ post: klien.post });
      f.ketik('Halo');
      await tuntas();
      mock.timers.tick(60_000);
      await tuntas();
      assert.equal(klien.permintaan(), 1);
      assert.equal(klien.keluar(), 0);
      assert.equal(f.galat().length, 0);
      assert.equal(f.nilai(), 'Halo');
      f.tombol().props.onClick();
      assert.equal(f.balasan.length, 1);
    });
  }

  it('401 sesi berakhir tetap lewat penanganan sesi yang berlaku, tanpa pesan tambahan', async () => {
    const klien = klienGagal(jawaban(401));
    const f = pasang({ post: klien.post });
    f.ketik('Halo');
    await tuntas();
    assert.equal(klien.keluar(), 1);
    assert.equal(f.galat().length, 0);
  });
});

describe('tanda mengetik: ganti pengaduan', () => {
  it('PengaduanDetail memasang percakapan baru per pengaduan: draf, jeda, dan id lama tidak terbawa', () => {
    let data = { ...pengaduan(ID_A), status: { kode: 'baru' }, catatan_internal: [] };
    globalThis.__uji = {
      params: { id: ID_A },
      state: { user: {} },
      useQuery: () => ({ data, isLoading: false, isError: false }),
    };
    const layar = renderDangkal(m.detail.default);
    const percakapan = () => cariNama(layar.render(), 'PercakapanPelapor');
    assert.equal(percakapan().key, ID_A);
    data = { ...data, id: ID_B };
    globalThis.__uji.params = { id: ID_B };
    assert.equal(percakapan().key, ID_B);
    assert.equal(percakapan().props.pengaduan.id, ID_B);
  });
});
