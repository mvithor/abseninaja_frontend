// FIT-W butir 4: token aktivasi (kredensial 24 jam di jalur URL) dan sandi tidak tinggal di cache TanStack, galat tidak
// memuat token, variabel mutasi di-reset, dan tag meta referrer terpasang selama halaman aktif. QueryClient, QueryObserver,
// dan MutationObserver nyata; hanya klien HTTP yang ditiru. Komponen dijalankan dengan hook tiruan untuk sambungannya.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { pasangDomUji } from '../../../utils/ujiDom.js';
import {
  META_AKTIVASI, galatAktivasiAman, opsiKueriFormAktivasi, opsiMutasiAktivasi,
} from './aktivasi.js';

const TOKEN = 'tok-RAHASIA-1234567890abcdef';
const SANDI = 'Sandi-Rahasia9';

/** Galat bergaya axios: membawa URL dengan token dan badan permintaan dengan token dan sandi, seperti aslinya. */
const galatAxios = (status, data, { url, badan } = {}) => Object.assign(new Error(`Request failed with status code ${status}`), {
  isAxiosError: true,
  config: { url, data: badan, headers: { Authorization: 'Bearer x' } },
  request: { responseURL: `http://api.tiruan.test${url}` },
  response: { status, data, config: { url, data: badan } },
});

const tunggu = (ms = 5) => new Promise((r) => { setTimeout(r, ms); });
const serial = (galat) => JSON.stringify({
  name: galat.name, message: galat.message, stack: galat.stack, own: Object.getOwnPropertyNames(galat), response: galat.response, config: galat.config,
});

describe('galatAktivasiAman', () => {
  it('membuang config, request, dan URL; menyamarkan token dan sandi dari teks server', () => {
    const asli = galatAxios(
      400,
      { msg: `Token ${TOKEN} tidak sah, sandi ${SANDI}` },
      { url: `/api/v1/aktivasi/${TOKEN}`, badan: JSON.stringify({ token: TOKEN, password: SANDI }) },
    );
    const aman = galatAktivasiAman(asli, TOKEN, SANDI);
    assert.equal(aman.response.status, 400);
    assert.equal(aman.config, undefined);
    assert.equal(aman.request, undefined);
    assert.ok(!serial(aman).includes(TOKEN), 'token tidak boleh ada');
    assert.ok(!serial(aman).includes(SANDI), 'sandi tidak boleh ada');
    assert.match(aman.response.data.msg, /\[disembunyikan\]/);
  });

  it('tanpa respons (jaringan putus): pesan aman dan tidak ada response; galat bukan axios tetap berpesan', () => {
    assert.equal(galatAktivasiAman(Object.assign(new Error('Network Error'), { config: { url: `/x/${TOKEN}` } }), TOKEN).message, 'Network Error');
    assert.equal(galatAktivasiAman(Object.assign(new Error('Network Error'), {})).response, undefined);
    assert.equal(galatAktivasiAman(null).message, 'Terjadi kesalahan saat aktivasi akun.');
    assert.equal(galatAktivasiAman(new Error(`gagal di ${TOKEN}`), TOKEN).message, 'gagal di [disembunyikan]');
  });
});

describe('kueri validasi tautan: token dan email tidak tinggal di cache', () => {
  it('data hidup selama diamati; sesudah halaman dilepas, kueri (kunci berisi token) dibuang dari cache', async () => {
    const qc = new QueryClient();
    const klien = { get: async (url) => { klien.url = url; return { data: { email: 'wali@contoh.test', userId: 3, is_activated: false } }; } };
    const pengamat = new QueryObserver(qc, opsiKueriFormAktivasi({ klien, token: TOKEN }));
    const hasil = await new Promise((selesai) => {
      const berhenti = pengamat.subscribe((r) => { if (r.isSuccess) { berhenti.pegang = berhenti; selesai({ r, berhenti }); } });
    });
    assert.equal(hasil.r.data.email, 'wali@contoh.test');
    assert.equal(klien.url, `/api/v1/aktivasi/${encodeURIComponent(TOKEN)}`);
    assert.equal(qc.getQueryCache().findAll().length, 1);
    hasil.berhenti();
    await tunggu(20);
    assert.equal(qc.getQueryCache().findAll().length, 0, 'gcTime 0: tidak ada entri (token di kunci, email di data) setelah dilepas');
    qc.clear();
  });

  it('kontrol: tanpa gcTime 0 entri masih tertinggal (uji ini membuktikan pengaruh opsi)', async () => {
    const qc = new QueryClient();
    const klien = { get: async () => ({ data: { email: 'wali@contoh.test' } }) };
    const opsi = { ...opsiKueriFormAktivasi({ klien, token: TOKEN }), gcTime: 60000 };
    const pengamat = new QueryObserver(qc, opsi);
    const berhenti = await new Promise((selesai) => {
      const b = pengamat.subscribe((r) => { if (r.isSuccess) selesai(b); });
    });
    berhenti();
    await tunggu(20);
    assert.equal(qc.getQueryCache().findAll().length, 1);
    qc.clear();
  });

  it('galat validasi yang masuk cache tidak memuat token (kunci bertoken hanya ada di kunci kueri, bukan di galat)', async () => {
    const qc = new QueryClient();
    const klien = {
      get: async (url) => { throw galatAxios(404, { msg: 'Link aktivasi tidak ditemukan.' }, { url }); },
    };
    const pengamat = new QueryObserver(qc, opsiKueriFormAktivasi({ klien, token: TOKEN }));
    const hasil = await new Promise((selesai) => {
      const berhenti = pengamat.subscribe((r) => { if (r.isError) selesai({ r, berhenti }); });
    });
    assert.equal(hasil.r.error.response.status, 404);
    assert.equal(hasil.r.error.response.data.msg, 'Link aktivasi tidak ditemukan.');
    assert.ok(!serial(hasil.r.error).includes(TOKEN), serial(hasil.r.error));
    assert.equal(hasil.r.error.config, undefined);
    hasil.berhenti();
    qc.clear();
  });

  it('token tidak sah (segmen titik) tidak mengirim permintaan apa pun', () => {
    const opsi = opsiKueriFormAktivasi({ klien: { get: () => { throw new Error('tidak boleh dipanggil'); } }, token: '..' });
    assert.equal(opsi.enabled, false);
    assert.equal(opsiKueriFormAktivasi({ klien: {}, token: TOKEN, aktif: false }).enabled, false);
    assert.equal(opsiKueriFormAktivasi({ klien: {}, token: TOKEN, aktif: true }).enabled, true);
  });
});

describe('mutasi aktivasi: variabel dibuang sesudah reset', () => {
  const jalankan = async (klien) => {
    const qc = new QueryClient();
    const kejadian = [];
    const pengamat = new MutationObserver(qc, opsiMutasiAktivasi({
      klien, onBerhasil: () => kejadian.push('berhasil'), onGalat: (pesan) => kejadian.push(`galat:${pesan}`),
    }));
    const payload = { userId: 3, password: SANDI, token: TOKEN };
    await pengamat.mutate(payload).catch(() => {});
    return { qc, pengamat, kejadian, payload };
  };

  it('sukses: payload terkirim apa adanya; reset() mengosongkan variabel, data, dan galat; cache mutasi kosong', async () => {
    const dikirim = [];
    const { qc, pengamat, kejadian } = await jalankan({ post: async (url, badan) => { dikirim.push([url, badan]); return { data: { ok: true } }; } });
    assert.deepEqual(dikirim, [['/api/v1/aktivasi', { userId: 3, password: SANDI, token: TOKEN }]]);
    assert.deepEqual(kejadian, ['berhasil']);
    assert.equal(pengamat.getCurrentResult().variables.password, SANDI, 'kontrol: sebelum reset variabel masih ada');
    pengamat.reset();
    const sesudah = pengamat.getCurrentResult();
    assert.equal(sesudah.variables, undefined);
    assert.equal(sesudah.data, undefined);
    assert.equal(sesudah.status, 'idle');
    await tunggu(20);
    assert.equal(qc.getMutationCache().getAll().length, 0, 'gcTime 0: tidak ada mutasi (variabel) tersisa');
    qc.clear();
  });

  it('gagal: galat yang disimpan tidak memuat token atau sandi, pesan tampil dari server, lalu reset membersihkan', async () => {
    const klien = {
      post: async (url, badan) => {
        throw galatAxios(400, { msg: 'Sandi baru tidak sah.' }, { url, badan: JSON.stringify(badan) });
      },
    };
    const { pengamat, kejadian } = await jalankan(klien);
    assert.deepEqual(kejadian, ['galat:Sandi baru tidak sah.']);
    const hasil = pengamat.getCurrentResult();
    assert.equal(hasil.status, 'error');
    assert.ok(!serial(hasil.error).includes(TOKEN) && !serial(hasil.error).includes(SANDI), serial(hasil.error));
    pengamat.reset();
    assert.equal(pengamat.getCurrentResult().error, null);
    assert.equal(pengamat.getCurrentResult().variables, undefined);
  });
});

describe('FormAktivasi dan AuthActivation: sambungan komponen (hook tiruan; perilaku nyata ada di aktivasiRenderNyata.test.js)', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      halaman: 'src/views/authentication/authForms/AuthActivation.jsx',
      form: 'src/views/authentication/authForms/FormAktivasi.jsx',
    }, {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }), post: async () => ({ data: {} }) };',
        'alerts/AlertOtomatis$': 'export default function AlertOtomatis() { return null; }',
      },
    });
  });

  const pasang = ({ dataKueri }) => {
    const catat = { mutate: [], reset: 0, opsiKueri: [], opsiMutasi: null };
    globalThis.__uji = {
      params: { token: TOKEN },
      location: { pathname: `/aktivasi/${TOKEN}` },
      queryClient: {},
      useQuery: (opsi) => { catat.opsiKueri.push(opsi); return { data: dataKueri, isLoading: false, isError: false, error: null, refetch() {}, isFetching: false }; },
      useMutation: (opsi) => {
        catat.opsiMutasi = opsi;
        return {
          isPending: false, reset: () => { catat.reset += 1; },
          mutate: (payload, opsiPanggilan) => catat.mutate.push({ payload, opsiPanggilan }),
        };
      },
    };
    return catat;
  };
  const cariId = (pohon, id) => cariSemua(pohon, (el) => el.props?.id === id)[0];
  const formulir = (pohon) => cariSemua(pohon, (el) => typeof el.props?.onSubmit === 'function')[0];

  it('kirim: payload memuat token dan sandi, reset() dipanggil sesudah selesai; sukses memberi tahu induk', () => {
    const catat = pasang({ dataKueri: { email: 'wali@contoh.test', userId: 3, is_activated: false } });
    let berhasil = 0;
    const layar = renderDangkal(m.form.default, { token: TOKEN, tokenValid: true, title: 'Aktivasi', subtext: null, onBerhasil: () => { berhasil += 1; } });
    cariId(layar.render(), 'password').props.onChange({ target: { value: SANDI } });
    cariId(layar.render(), 'confPassword').props.onChange({ target: { value: SANDI } });
    formulir(layar.render()).props.onSubmit({ preventDefault() {} });
    assert.equal(catat.mutate.length, 1);
    assert.deepEqual(catat.mutate[0].payload, { userId: 3, password: SANDI, token: TOKEN });
    assert.equal(catat.reset, 0);
    catat.mutate[0].opsiPanggilan.onSettled();
    assert.equal(catat.reset, 1, 'variabel mutasi (token dan sandi) di-reset sesudah selesai');
    assert.equal(berhasil, 0);
    catat.opsiMutasi.onSuccess();
    assert.equal(berhasil, 1);
    assert.equal(catat.opsiKueri.at(-1).enabled, true);
    layar.bongkar();
  });

  it('tautan yang sudah dipakai: formulir memberi tahu induk dan tidak menampilkan apa pun', () => {
    pasang({ dataKueri: { email: 'a@b.test', userId: 1, is_activated: true } });
    let berhasil = 0;
    const layar = renderDangkal(m.form.default, { token: TOKEN, tokenValid: true, title: 'Aktivasi', subtext: null, onBerhasil: () => { berhasil += 1; } });
    assert.equal(layar.render(), null);
    assert.ok(berhasil >= 1);
    layar.bongkar();
  });

  it('meta referrer: dipasang selama halaman aktif dan, saat dilepas, kebijakan dipulihkan SEBELUM elemen dilepas', () => {
    const dom = pasangDomUji();
    try {
      pasang({ dataKueri: { email: 'a@b.test', userId: 1 } });
      const layar = renderDangkal(m.halaman.default, { title: 'Aktivasi', subtext: null });
      const meta = (nama) => dom.dokumen.head.querySelectorAll(`[name="${nama}"]`);
      assert.equal(meta('referrer').length, 1);
      assert.equal(meta('referrer')[0].getAttribute('content'), 'no-referrer');
      assert.equal(meta('robots')[0].getAttribute('content'), 'noindex,nofollow');
      assert.deepEqual(META_AKTIVASI.map(([n, i]) => `${n}=${i}`), ['referrer=no-referrer', 'robots=noindex,nofollow']);
      const elemen = meta('referrer')[0];
      const urutan = [];
      const setAsli = elemen.setAttribute.bind(elemen);
      elemen.setAttribute = (k, v) => { urutan.push(`set:${k}=${v}`); setAsli(k, v); };
      const induk = elemen.parentNode;
      const lepasAsli = induk.removeChild.bind(induk);
      induk.removeChild = (n) => { urutan.push('lepas'); return lepasAsli(n); };
      layar.bongkar();
      // Meta referrer: kebijakan dipulihkan dulu, lalu dilepas; meta robots dilepas tanpa pemulihan (dua kali lepas).
      assert.deepEqual(urutan, ['set:content=strict-origin-when-cross-origin', 'lepas', 'lepas']);
      assert.ok(urutan.indexOf('set:content=strict-origin-when-cross-origin') < urutan.indexOf('lepas'));
      assert.equal(meta('referrer').length, 0);
      assert.equal(meta('robots').length, 0);
    } finally { dom.lepas(); }
  });
});
