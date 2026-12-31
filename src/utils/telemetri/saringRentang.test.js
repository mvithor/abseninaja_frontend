// Penyaring rentang dan jalur transport: tiap celah diisi umpan karangan, lalu dipastikan tidak ikut keluar.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hanyaGalat } from './klienSentry.js';
import { bacaLajuLacak, bacaKonfigurasi } from './konfigurasi.js';
import { JENIS_ISI_RENTANG, saringRentang, susunAmplopRentang } from './saringRentang.js';

const UMPAN = 'UmpanRahasia20249917';
const JEJAK = 'a'.repeat(32);
const RENTANG = 'b'.repeat(16);
const konteks = {
  izin: { rute: new Set(['/siswa/:id']), rilis: 'abseninaja-web@0.1.0+abcdef123456', lingkungan: 'uji' },
  sdk: { name: 'sentry.javascript.react', version: '11.12.0' },
  laju: 0.2,
  kunciPublik: 'publik',
  ruteSaat: () => '/siswa/:id',
};
const kini = () => Date.now() / 1000;

const atribut = (objek) => Object.fromEntries(Object.entries(objek).map(([k, value]) => [k, { type: typeof value, value }]));
const rentang = (op, ubah = {}, tambahan = {}) => ({
  trace_id: JEJAK,
  span_id: RENTANG,
  name: `GET ${UMPAN}`,
  start_timestamp: kini() - 1,
  end_timestamp: kini(),
  status: UMPAN,
  is_segment: false,
  links: [{ attributes: atribut({ nama: UMPAN }) }],
  data: UMPAN,
  ...ubah,
  attributes: atribut({
    'sentry.op': op,
    'sentry.origin': UMPAN,
    'sentry.segment.name': UMPAN,
    'sentry.segment.id': UMPAN,
    'sentry.transaction': UMPAN,
    'sentry.sample_rate': UMPAN,
    'sentry.sdk.name': UMPAN,
    'sentry.release': UMPAN,
    'sentry.environment': UMPAN,
    'sentry.exclusive_time': UMPAN,
    'sentry.pageload.span_id': UMPAN,
    'user.id': UMPAN,
    'user.email': UMPAN,
    'url.full': `http://api.tiruan.test/api/v1/admin-sekolah/siswa/${UMPAN}?q=${UMPAN}`,
    'url.path': UMPAN,
    'server.address': UMPAN,
    'user_agent.original': UMPAN,
    'http.request.method': 'get',
    'http.response.status_code': UMPAN,
    'browser.web_vital.lcp.value': 1200,
    'browser.web_vital.lcp.element': UMPAN,
    'browser.web_vital.lcp.url': UMPAN,
    'browser.web_vital.lcp.id': UMPAN,
    'browser.web_vital.cls.value': 0.1,
    'browser.web_vital.cls.source.1': UMPAN,
    'browser.web_vital.inp.value': 90,
    'browser.web_vital.inp.target': UMPAN,
    'ui.component_name': UMPAN,
    ...tambahan,
  }),
});

const SEMUA_JENIS = [
  'pageload', 'navigation', 'navigation.redirect', 'http.client', 'ui.webvital.lcp', 'ui.webvital.cls',
  'ui.interaction.click', 'ui.interaction.press', 'ui.interaction.drag', 'ui.interaction.hover',
];

describe('saringRentang', () => {
  it('setiap jenis yang dikenal disusun ulang tanpa umpan, baik anak maupun segmen', () => {
    for (const op of SEMUA_JENIS) {
      for (const is_segment of [true, false]) {
        const hasil = saringRentang(rentang(op, { is_segment }), konteks);
        assert.ok(hasil, `${op} terbuang`);
        assert.ok(!JSON.stringify(hasil).includes(UMPAN), `${op} membocorkan: ${JSON.stringify(hasil)}`);
        assert.equal(hasil.status, 'ok');
        assert.equal(hasil.links, undefined);
      }
    }
  });

  it('nama halaman di luar daftar pola rute menjadi /tidak-dikenal; pola yang dikenal dipakai', () => {
    assert.equal(saringRentang(rentang('pageload'), konteks).name, '/tidak-dikenal');
    assert.equal(saringRentang(rentang('pageload', { name: '/siswa/:id' }), konteks).name, '/siswa/:id');
    assert.equal(saringRentang(rentang('pageload', { name: `/siswa/${UMPAN}` }), konteks).name, '/tidak-dikenal');
  });

  it('jenis rentang lain dibuang seluruhnya', () => {
    const lain = ['resource.script', 'resource.img', 'mark', 'measure', 'db.query', 'ui.long_task', 'ui.action.click', 'browser.request', UMPAN];
    for (const op of lain) assert.equal(saringRentang(rentang(op), konteks), null, op);
    assert.equal(saringRentang({ trace_id: JEJAK, span_id: RENTANG }, konteks), null);
  });

  it('id, waktu, nilai vital, dan permintaan yang tidak sah dibuang', () => {
    const buang = [
      rentang('pageload', { trace_id: UMPAN }),
      rentang('pageload', { span_id: '12' }),
      rentang('pageload', { start_timestamp: 20249917 }),
      rentang('pageload', { end_timestamp: kini() - 100 }),
      rentang('ui.webvital.lcp', {}, { 'browser.web_vital.lcp.value': 20249917 }),
      rentang('ui.webvital.cls', {}, { 'browser.web_vital.cls.value': UMPAN }),
      rentang('http.client', {}, { 'url.full': `https://res.cloudinary.com/${UMPAN}.jpg` }),
      rentang('http.client', {}, { 'http.request.method': UMPAN }),
    ];
    for (const satu of buang) assert.equal(saringRentang(satu, konteks), null, JSON.stringify(satu));
  });

  it('amplop hanya dibentuk dari butir rentang v2, dengan kepala jejak susunan sendiri', () => {
    const kepala = { type: 'span', item_count: 1, content_type: JENIS_ISI_RENTANG, [UMPAN]: UMPAN };
    const muatan = { version: 2, [UMPAN]: UMPAN, items: [rentang('pageload'), rentang('mark'), rentang('navigation', { trace_id: 'c'.repeat(32) })] };
    const [kepalaAmplop, butir] = susunAmplopRentang([[kepala, muatan]], konteks);
    assert.ok(!JSON.stringify([kepalaAmplop, butir]).includes(UMPAN));
    assert.equal(butir[0][0].item_count, 1);
    assert.equal(kepalaAmplop.trace.trace_id, JEJAK);
    assert.equal(kepalaAmplop.trace.sample_rate, '0.2');
    assert.equal(susunAmplopRentang([[{ ...kepala, content_type: UMPAN }, muatan]], konteks), null);
    assert.equal(susunAmplopRentang([[{ ...kepala, type: 'transaction' }, muatan]], konteks), null);
  });
});

describe('hanyaGalat dengan penyusun rentang', () => {
  const jenisLain = ['transaction', 'session', 'sessions', 'client_report', 'attachment', 'log', 'trace_metric', 'check_in', 'feedback', 'profile', 'replay_event', 'replay_recording', 'statsd', 'user_report'];

  it('jenis butir lain tetap tidak keluar, dengan maupun tanpa penyusun rentang', async () => {
    for (const susun of [undefined, (butir) => susunAmplopRentang(butir, konteks)]) {
      const terkirim = [];
      const transport = hanyaGalat(() => ({ send: async (isi) => { terkirim.push(isi); return {}; }, flush: async () => true }), undefined, susun)({});
      for (const type of jenisLain) await transport.send([{ trace: { nama: UMPAN } }, [[{ type }, { nama: UMPAN, items: [rentang('pageload')] }]]]);
      assert.deepEqual(terkirim, []);
    }
  });

  it('tanpa penyusun rentang (laju 0), butir rentang pun tidak keluar', async () => {
    const terkirim = [];
    const transport = hanyaGalat(() => ({ send: async (isi) => { terkirim.push(isi); return {}; }, flush: async () => true }))({});
    await transport.send([{}, [[{ type: 'span', content_type: JENIS_ISI_RENTANG }, { items: [rentang('pageload')] }]]]);
    assert.deepEqual(terkirim, []);
  });
});

describe('laju pelacakan', () => {
  it('hanya angka desimal 0..1 yang diterima; selebihnya 0', () => {
    assert.deepEqual(['0.2', ' 1 ', '.5', '1.0'].map(bacaLajuLacak), [0.2, 1, 0.5, 1]);
    for (const nilai of [undefined, null, '', ' ', '0', '1.01', '2', '-1', '+0.5', 'NaN', 'Infinity', '0x1', '1e-1', '0,2', '20%', 0.5, true]) {
      assert.equal(bacaLajuLacak(nilai), 0, String(nilai));
    }
  });

  it('pada laju 0 konfigurasi sama persis dengan tanpa variabelnya', () => {
    const dasar = { VITE_SENTRY_DSN: 'https://publik@sentry.tiruan.test/1' };
    for (const nilai of ['', '0', '7', 'x']) {
      assert.deepEqual(bacaKonfigurasi({ ...dasar, VITE_SENTRY_TRACES_SAMPLE_RATE: nilai }), bacaKonfigurasi(dasar), nilai);
    }
    assert.equal(bacaKonfigurasi({ ...dasar, VITE_SENTRY_TRACES_SAMPLE_RATE: '0.2' }).lajuLacak, 0.2);
  });
});
