// Sambungan riwayat izin wali: satu permintaan per anak terpilih, perilaku lama saat rute belum ada, dan alasan penolakan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
let permintaan;
let daftarKueri;

before(async () => {
  m = await muatModulUji({
    riwayat: 'src/apps/wali/izin/RiwayatPengajuan.jsx',
    hook: 'src/apps/wali/izin/useIzinServer.js',
    rincian: 'src/views/apps/wali/IzinDetailWali.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance$': 'export default { get: (...a) => globalThis.__uji.get(...a) };',
      'wali/pantau/useAnakPantau$': 'export default () => globalThis.__uji.anak;',
      'wali/izin/useIzinServer$|^\\./useIzinServer$': `
        export const useDaftarIzin = (...a) => globalThis.__uji.daftar(...a);
        export const useRincianIzin = () => ({});`,
    },
  });
});

const ANAK = { q: { isPending: false }, daftar: [{ id: 's1', nama: 'Satu' }, { id: 's2', nama: 'Dua' }], anak: { id: 's1', nama: 'Satu' }, pilih: () => {} };
const CADANGAN = 'tampilan lama';
const galat = (status) => ({ isError: true, isPending: false, error: { response: { status } }, refetch: () => {} });

beforeEach(() => {
  permintaan = [];
  daftarKueri = [];
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    anak: ANAK,
    daftar: () => ({ isPending: true }),
  };
});

const gambar = () => renderDangkal(m.riwayat.default, { cadangan: CADANGAN }).render();
const bernama = (pohon, nama) => cariSemua(pohon, (el) => el.type?.name === nama);

describe('riwayat pengajuan', () => {
  it('404 di daftar mengembalikan tampilan lama persis', () => {
    globalThis.__uji.daftar = () => galat(404);
    assert.equal(gambar(), CADANGAN);
  });

  it('tanpa daftar anak juga memakai tampilan lama', () => {
    globalThis.__uji.anak = { q: { isPending: false }, daftar: [], anak: null, pilih: () => {} };
    assert.equal(gambar(), CADANGAN);
  });

  it('galat lain memberi tahu dan tetap menampilkan tampilan lama', () => {
    globalThis.__uji.daftar = () => galat(500);
    const teks = teksPohon(gambar());
    assert.match(teks, /gagal dimuat/);
    assert.match(teks, /tampilan lama/);
  });

  it('hanya anak terpilih yang diminta; berhasil menampilkan kartu gabungan, tanpa tampilan lama', () => {
    globalThis.__uji.daftar = (id) => { daftarKueri.push(id); return { data: [] }; };
    const pohon = gambar();
    assert.deepEqual([...new Set(daftarKueri)], ['s1']);
    assert.equal(bernama(pohon, 'KartuPengajuan').length, 1);
    assert.doesNotMatch(teksPohon(pohon), /tampilan lama/);
  });
});

describe('hook dan rincian', () => {
  it('rute memakai anak dan id pengajuan', async () => {
    const asli = await muatModulUji({ hook: 'src/apps/wali/izin/useIzinServer.js' }, {
      tiruan: { 'utils/axiosInstance$': 'export default { get: (...a) => globalThis.__uji.get(...a) };' },
    });
    let opsi;
    globalThis.__uji.useQuery = (o) => { opsi = o; return {}; };
    globalThis.__uji.get = async (url) => {
      permintaan.push(url);
      return { data: { data: url.endsWith('/perizinan') ? [] : { id: 'z1' } } };
    };
    asli.hook.useDaftarIzin('s1');
    await opsi.queryFn({});
    asli.hook.useRincianIzin('s1', 'z1');
    await opsi.queryFn({});
    assert.deepEqual(permintaan, ['/api/v1/wali/anak/s1/perizinan', '/api/v1/wali/anak/s1/perizinan/z1']);
    assert.equal(opsi.retry(0, { response: { status: 404 } }), false);
  });

  const rincian = (tambah) => teksPohon(renderDangkal(m.rincian.IsiRincianIzin, {
    query: { isPending: false, data: { jenis: 'Sakit', mulai: '2026-12-10', selesai: '2026-12-10', alasan: '', catatanAdmin: 'Surat dokter belum ada', ...tambah } },
  }).render());

  it('alasan sekolah tampil hanya bila ditolak', () => {
    assert.match(rincian({ status: 'Ditolak' }), /Alasan sekolah menolak[\s\S]*Surat dokter belum ada/);
    assert.match(rincian({ status: 'Ditolak', catatanAdmin: '' }), /tidak menuliskan alasan/);
    assert.doesNotMatch(rincian({ status: 'Disetujui' }), /Surat dokter belum ada/);
  });

  it('404 pada rincian tampil sebagai belum tersedia', () => {
    assert.match(teksPohon(renderDangkal(m.rincian.IsiRincianIzin, { query: galat(404) }).render()), /belum tersedia/);
  });
});
