// Halaman WhatsApp admin saat server menolak soket: pesan per kode, coba lagi lewat tombol, dan sesi yang berganti.
// Pengelola soket yang dipakai NYATA (`soketKonsumen.js`); hanya soket dan axios yang tiruan.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { setImmediate } from 'node:timers';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import { buatPengelolaSoket } from '../../../../utils/soketKonsumen.js';
import { pesanPenolakanSoket } from './penolakanSoket.js';

const KODE = ['SESI_TIDAK_SAH', 'TIDAK_DIIZINKAN', 'LAYANAN_SEMENTARA'];
const mikro = () => new Promise((r) => { setImmediate(r); });
const jeda = (ms = 5) => new Promise((r) => { setTimeout(r, ms); });
const sampai = async (syarat, batasMs = 2000) => {
  const akhir = Date.now() + batasMs;
  while (!syarat()) {
    if (Date.now() > akhir) assert.fail(`syarat tidak terpenuhi dalam ${batasMs} ms: ${syarat}`);
    await jeda();
  }
};

describe('pesanPenolakanSoket', () => {
  it('kalimat berbeda per kode, tanpa "Anda" dan tanpa em dash', () => {
    const pesan = [...KODE, 'KODE_BARU', 'constructor'].map((kode) => pesanPenolakanSoket({ data: { kode } }));
    pesan.forEach((p) => {
      assert.ok(p.length > 0);
      assert.doesNotMatch(p, /\banda\b|\u2014/i);
    });
    assert.equal(new Set(pesan).size, 4, 'tiga kode dikenal dan satu kalimat umum');
  });

  it('galat jaringan biasa (tanpa data.kode) bukan penolakan', () => {
    [new Error('websocket error'), { data: {} }, { data: { kode: 5 } }, { data: 'x' }, null, undefined]
      .forEach((galat) => assert.equal(pesanPenolakanSoket(galat), null));
  });
});

describe('WhatsAppList: soket ditolak', () => {
  let m;
  let soket;
  let urutan;
  let layar;
  let get;
  let aktif;

  before(async () => {
    m = await muatModulUji({
      halaman: 'src/views/apps/admin-sekolah/whatsApp/WhatsAppList.jsx',
      cache: 'src/utils/cacheSesi.js',
      status: 'src/apps/admin-sekolah/whatsApp/statusWhatsapp.js',
    }, {
      tiruan: {
        '(^|/)axiosInstance$': 'export default { get: (...a) => globalThis.__wa.get(...a) };',
        'utils/socket$': `export const pakaiSoket = (p) => globalThis.__wa.pengelola.pakai(p);
          export const sambungkanLagi = () => globalThis.__wa.pengelola.sambungkanLagi();`,
      },
    });
  });

  const buatSoket = () => {
    const pendengar = new Map();
    const s = {
      active: false,
      connected: false,
      sambung: 0,
      on(p, fn) { pendengar.set(p, [...(pendengar.get(p) ?? []), fn]); },
      off(p, fn) { pendengar.set(p, (pendengar.get(p) ?? []).filter((f) => f !== fn)); },
      connect() { if (!s.active) { s.active = true; s.sambung += 1; urutan.push('sambung'); } },
      disconnect() { s.active = false; s.connected = false; },
      terima() { s.connected = true; s.pancarkan('connect'); },
      pancarkan(p, ...a) { (pendengar.get(p) ?? []).forEach((fn) => fn(...a)); },
      tolak(kode) { s.active = false; s.connected = false; s.pancarkan('connect_error', Object.assign(new Error('ditolak'), { data: { kode } })); },
      jumlah: () => [...pendengar.values()].reduce((n, d) => n + d.length, 0),
    };
    return s;
  };

  beforeEach(async () => {
    urutan = [];
    aktif = true;
    soket = buatSoket();
    get = async () => ({ data: {} });
    globalThis.__wa = {
      pengelola: buatPengelolaSoket(() => { urutan.push('buat'); return soket; }),
      get: (...a) => { urutan.push('GET'); return get(...a); },
    };
    globalThis.__uji = {
      queryClient: new QueryClient(),
      useQuery: () => ({ data: { aktif, data: [{ sekolah_id: 1, status: 'disconnected' }] }, isPending: false, fetchStatus: 'idle', isError: false }),
    };
    globalThis.__uji.queryClient.setQueryData(m.status.QUERY_KEY_WHATSAPP_STATUS, { aktif: true, data: [{ sekolah_id: 1, status: 'disconnected' }] });
    layar = renderDangkal(m.halaman.default, {});
    await sampai(() => soket.sambung === 1);
    urutan = [];
  });
  afterEach(() => { layar.bongkar(); globalThis.__wa.pengelola.putuskanSemua(); });

  const peringatan = () => cariSemua(layar.render(), (_el, n) => n === 'AlertOtomatis').map((el) => el.props.children);
  const sesi = () => cariSemua(layar.render(), (_el, n) => n === 'WhatsAppSession')[0].props;
  const dialog = () => cariSemua(layar.render(), (_el, n) => n === 'Dialog')[0];

  for (const kode of KODE) {
    it(`${kode}: kalimatnya tampil di halaman dan hilang saat tersambung`, () => {
      soket.tolak(kode);
      assert.deepEqual(peringatan(), [pesanPenolakanSoket({ data: { kode } })]);
      soket.terima();
      assert.deepEqual(peringatan(), []);
    });
  }

  it('galat jaringan biasa tidak menampilkan apa pun', () => {
    soket.pancarkan('connect_error', new Error('websocket error'));
    assert.deepEqual(peringatan(), []);
  });

  it('tombol hubungkan: soket yang sama disambungkan lagi sebelum GET, tanpa pendengar ganda', async () => {
    soket.tolak('LAYANAN_SEMENTARA');
    const pendengar = soket.jumlah();
    const proses = sesi().handleConnect(1);
    await mikro();
    assert.deepEqual(urutan, ['sambung'], 'GET menunggu sambungan karena QR dikirim lewat soket');
    soket.terima();
    await proses;
    assert.deepEqual(urutan, ['sambung', 'GET']);
    assert.equal(soket.jumlah(), pendengar);
    assert.deepEqual(peringatan(), []);
    soket.pancarkan('qr', { sekolah_id: 1, qr: 'data:image/png;base64,AAA' });
    assert.equal(cariSemua(dialog(), (_el, n) => n === 'img')[0].props.src, 'data:image/png;base64,AAA');
  });

  for (const kode of KODE) {
    it(`Connect ditolak lagi (${kode}): GET tidak dikirim, pesan tetap di dialog, dan tombol dapat ditekan lagi`, async () => {
      soket.tolak('LAYANAN_SEMENTARA');
      const proses = sesi().handleConnect(1);
      assert.equal(sesi().isLoading, true);
      soket.tolak(kode);
      await proses;
      const pesan = pesanPenolakanSoket({ data: { kode } });
      assert.deepEqual(urutan, ['sambung']);
      assert.deepEqual(peringatan(), [pesan]);
      assert.equal(dialog().props.open, true);
      assert.ok(teksPohon(dialog()).includes(pesan));
      assert.equal(sesi().isLoading, false);
      const lagi = sesi().handleConnect(1);
      soket.terima();
      await lagi;
      assert.deepEqual(urutan, ['sambung', 'sambung', 'GET']);
    });
  }

  it('Connect saat jabat tangan pertama masih diperiksa lalu ditolak: GET tidak dikirim', async () => {
    const proses = sesi().handleConnect(1);
    soket.tolak('TIDAK_DIIZINKAN');
    await proses;
    assert.deepEqual(urutan, []);
    assert.equal(sesi().isLoading, false);
  });

  it('galat jaringan biasa saat menyambung lagi: GET tetap dikirim', async () => {
    soket.tolak('LAYANAN_SEMENTARA');
    const proses = sesi().handleConnect(1);
    soket.pancarkan('connect_error', new Error('websocket error'));
    await proses;
    assert.deepEqual(urutan, ['sambung', 'GET']);
    assert.equal(sesi().isLoading, true, 'menunggu QR seperti biasa');
    // socket.io mengulang sendiri: klik berikutnya tidak menunggu sambungan.
    await sesi().handleShowQR(1);
    assert.deepEqual(urutan, ['sambung', 'GET', 'GET']);
  });

  it('soket yang sudah tersambung tidak disambungkan ulang saat tombol ditekan', async () => {
    soket.terima();
    await sesi().handleConnect(1);
    assert.deepEqual(urutan, ['GET']);
  });

  it('Tampilkan QR juga menyambungkan lagi soket yang ditolak', async () => {
    soket.tolak('LAYANAN_SEMENTARA');
    get = async () => ({ data: { qr: 'QR' } });
    const proses = sesi().handleShowQR(1);
    soket.terima();
    await proses;
    assert.deepEqual(urutan, ['sambung', 'GET']);
    assert.equal(dialog().props.open, true);
  });

  it('Tampilkan QR ditolak lagi: GET tidak dikirim karena dapat membuat sesi tanpa soket', async () => {
    soket.tolak('LAYANAN_SEMENTARA');
    const proses = sesi().handleShowQR(1);
    soket.tolak('TIDAK_DIIZINKAN');
    await proses;
    assert.deepEqual(urutan, ['sambung']);
    assert.deepEqual(peringatan(), [pesanPenolakanSoket({ data: { kode: 'TIDAK_DIIZINKAN' } })]);
  });

  for (const aksi of ['handleConnect', 'handleShowQR']) {
    it(`${aksi}: klik ganda mengirim satu GET, sesudah selesai dapat diminta lagi`, async () => {
      soket.tolak('LAYANAN_SEMENTARA');
      const props = sesi();
      const proses = [props[aksi](1), props[aksi](1)];
      soket.terima();
      await Promise.all(proses);
      assert.deepEqual(urutan, ['sambung', 'GET']);
      let selesai;
      get = () => new Promise((r) => { selesai = () => r({ data: {} }); });
      const berikut = [props[aksi](1)];
      await mikro();
      assert.deepEqual(urutan, ['sambung', 'GET', 'GET']);
      berikut.push(props[aksi](1));
      await mikro();
      selesai();
      await Promise.all(berikut);
      assert.deepEqual(urutan, ['sambung', 'GET', 'GET'], 'juga selama GET berjalan');
    });

    it(`${aksi}: halaman dilepas saat menunggu sambungan: GET tidak dikirim dan state tidak berubah`, async () => {
      soket.tolak('LAYANAN_SEMENTARA');
      const proses = sesi()[aksi](1);
      const sebelum = JSON.stringify([sesi().isLoading, dialog().props.open, peringatan()]);
      layar.bongkar();
      await proses;
      assert.deepEqual(urutan, ['sambung']);
      assert.equal(JSON.stringify([sesi().isLoading, dialog().props.open, peringatan()]), sebelum);
    });

    it(`${aksi}: layanan mati saat menunggu sambungan: GET tidak dikirim; aktif lagi mulai bersih`, async () => {
      soket.tolak('LAYANAN_SEMENTARA');
      const proses = sesi()[aksi](1);
      aktif = false;
      layar.render();
      await proses;
      assert.deepEqual(urutan, ['sambung']);
      aktif = true;
      layar.render();
      await sampai(() => soket.sambung === 3);
      assert.equal(sesi().isLoading, false);
      assert.equal(dialog().props.open, false);
      assert.deepEqual(peringatan(), []);
    });

    it(`${aksi}: sesi berakhir saat menunggu sambungan: GET tidak dikirim atas nama sesi baru`, async () => {
      soket.tolak('LAYANAN_SEMENTARA');
      const proses = sesi()[aksi](1);
      m.cache.naikkanGenerasiSesi();
      globalThis.__wa.pengelola.putuskanSemua();
      await proses;
      assert.deepEqual(urutan, ['sambung']);
      assert.equal(sesi().isLoading, false);
      assert.equal(dialog().props.open, false);
    });
  }

  it('sekolah atau persona berganti pada halaman yang terpasang: sesi lama tidak menulis apa pun, sesi baru tetap menerima peristiwa', async () => {
    const cache = () => globalThis.__uji.queryClient.getQueryData(m.status.QUERY_KEY_WHATSAPP_STATUS).data[0].status;
    soket.terima();
    await sesi().handleConnect(1);
    layar.render();
    soket.pancarkan('qr', { sekolah_id: 1, qr: 'QR-LAMA' });
    assert.equal(dialog().props.open, true);

    // Generasi naik sebelum render ulang: pendengar lama (masih terpasang di sini) tidak menulis.
    m.cache.naikkanGenerasiSesi();
    soket.pancarkan('sessionConnected', { sekolah_id: 1 });
    assert.equal(cache(), 'disconnected', 'cache sesi baru tidak ditulis');
    soket.pancarkan('sessionDisconnected', { sekolah_id: 1 });
    soket.pancarkan('sessionError', { sekolah_id: 1, message: 'galat lama' });
    soket.pancarkan('qr', { sekolah_id: 1, qr: 'QR-LAMA-2' });
    soket.tolak('SESI_TIDAK_SAH');
    assert.equal(cache(), 'disconnected');

    globalThis.__wa.pengelola.putuskanSemua(); // dilakukan `socket.js` saat generasi naik
    assert.equal(dialog().props.open, false, 'dialog QR lama ditutup');
    assert.equal(cariSemua(dialog(), (_el, n) => n === 'img').length, 0);
    assert.deepEqual(peringatan(), []);
    const pesan = () => cariSemua(layar.render(), (_el, n) => n === 'Alerts')[0].props;
    assert.deepEqual([pesan().error, pesan().success], ['', '']);

    await sampai(() => soket.sambung === 2);
    soket.terima();
    await sesi().handleConnect(1);
    layar.render();
    soket.pancarkan('qr', { sekolah_id: 1, qr: 'QR-BARU' });
    assert.equal(cariSemua(dialog(), (_el, n) => n === 'img')[0].props.src, 'QR-BARU');
    soket.pancarkan('sessionConnected', { sekolah_id: 1 });
    assert.equal(cache(), 'connected');
    assert.equal(sesi().isLoading, false);
  });
});
