// Halaman WhatsApp admin saat server menolak soket: pesan per kode, coba lagi lewat tombol, dan sesi yang berganti.
// Pengelola soket yang dipakai NYATA (`soketKonsumen.js`); hanya soket dan axios yang tiruan.
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';
import { buatPengelolaSoket } from '../../../../utils/soketKonsumen.js';
import { pesanPenolakanSoket } from './penolakanSoket.js';

const KODE = ['SESI_TIDAK_SAH', 'TIDAK_DIIZINKAN', 'LAYANAN_SEMENTARA'];
const jeda = (ms = 15) => new Promise((r) => { setTimeout(r, ms); });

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

  before(async () => {
    m = await muatModulUji({
      halaman: 'src/views/apps/admin-sekolah/whatsApp/WhatsAppList.jsx',
      cache: 'src/utils/cacheSesi.js',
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
      sambung: 0,
      on(p, fn) { pendengar.set(p, [...(pendengar.get(p) ?? []), fn]); },
      off(p, fn) { pendengar.set(p, (pendengar.get(p) ?? []).filter((f) => f !== fn)); },
      connect() { if (!s.active) { s.active = true; s.sambung += 1; urutan.push('sambung'); } },
      disconnect() { s.active = false; },
      pancarkan(p, ...a) { (pendengar.get(p) ?? []).forEach((fn) => fn(...a)); },
      tolak(kode) { s.active = false; s.pancarkan('connect_error', Object.assign(new Error('ditolak'), { data: { kode } })); },
      jumlah: () => [...pendengar.values()].reduce((n, d) => n + d.length, 0),
    };
    return s;
  };

  beforeEach(async () => {
    urutan = [];
    soket = buatSoket();
    get = async () => ({ data: {} });
    globalThis.__wa = {
      pengelola: buatPengelolaSoket(() => { urutan.push('buat'); return soket; }),
      get: (...a) => { urutan.push('GET'); return get(...a); },
    };
    globalThis.__uji = {
      queryClient: new QueryClient(),
      useQuery: () => ({ data: { aktif: true, data: [{ sekolah_id: 1, status: 'disconnected' }] }, isPending: false, fetchStatus: 'idle', isError: false }),
    };
    layar = renderDangkal(m.halaman.default, {});
    await jeda();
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
      soket.pancarkan('connect');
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
    await jeda();
    assert.deepEqual(urutan, ['sambung'], 'GET menunggu sambungan karena QR dikirim lewat soket');
    soket.pancarkan('connect');
    await proses;
    assert.deepEqual(urutan, ['sambung', 'GET']);
    assert.equal(soket.jumlah(), pendengar);
    assert.deepEqual(peringatan(), []);
    soket.pancarkan('qr', { sekolah_id: 1, qr: 'data:image/png;base64,AAA' });
    assert.equal(cariSemua(dialog(), (_el, n) => n === 'img')[0].props.src, 'data:image/png;base64,AAA');
  });

  it('ditolak lagi: pesan tampil juga di dialog dan tombol dapat ditekan lagi', async () => {
    soket.tolak('LAYANAN_SEMENTARA');
    const proses = sesi().handleConnect(1);
    assert.equal(sesi().isLoading, true);
    soket.tolak('SESI_TIDAK_SAH');
    await proses;
    const pesan = pesanPenolakanSoket({ data: { kode: 'SESI_TIDAK_SAH' } });
    assert.deepEqual(peringatan(), [pesan]);
    assert.ok(teksPohon(dialog()).includes(pesan));
    assert.equal(sesi().isLoading, false);
    sesi().handleConnect(1);
    assert.equal(soket.sambung, 3);
  });

  it('soket yang masih aktif tidak disambungkan ulang saat tombol ditekan', async () => {
    await sesi().handleConnect(1);
    assert.deepEqual(urutan, ['GET']);
  });

  it('Tampilkan QR juga menyambungkan lagi soket yang ditolak', async () => {
    soket.tolak('LAYANAN_SEMENTARA');
    get = async () => ({ data: { qr: 'QR' } });
    const proses = sesi().handleShowQR(1);
    soket.pancarkan('connect');
    await proses;
    assert.deepEqual(urutan, ['sambung', 'GET']);
    assert.equal(dialog().props.open, true);
  });

  it('sesi berganti saat halaman masih terpasang: pesan lama hilang dan penolakan lama tidak muncul', () => {
    soket.tolak('SESI_TIDAK_SAH');
    assert.equal(peringatan().length, 1);
    m.cache.naikkanGenerasiSesi();
    assert.deepEqual(peringatan(), []);
    soket.tolak('SESI_TIDAK_SAH');
    assert.deepEqual(peringatan(), []);
  });

  it('sesi berakhir selama menunggu sambungan: GET tidak dikirim atas nama sesi baru dan dialog ditutup', async () => {
    soket.tolak('LAYANAN_SEMENTARA');
    const proses = sesi().handleConnect(1);
    m.cache.naikkanGenerasiSesi();
    globalThis.__wa.pengelola.putuskanSemua();
    await proses;
    assert.deepEqual(urutan, ['sambung']);
    assert.equal(sesi().isLoading, false);
    assert.equal(dialog().props.open, false);
  });
});
