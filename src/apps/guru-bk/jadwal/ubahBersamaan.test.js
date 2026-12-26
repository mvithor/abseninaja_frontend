// Ubah jadwal ketika daftar murid diubah di tempat lain: server mengganti seluruh daftar, jadi rincian diambil ulang sekali
// sebelum PATCH dan daftar yang berbeda tidak boleh tertimpa tanpa persetujuan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    dialog: 'src/apps/guru-bk/jadwal/JadwalFormDialog.jsx',
    cache: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `export default {
        get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a),
        patch: (...a) => globalThis.__klien.patch(...a),
      };`,
      '(^|/)store/Store$': 'export const persistor = { purge: async () => {} }; export const store = {};',
    },
  });
});

const ANI = { id: 'a', nama: 'Ani', kelas: { nama: 'X-1' } };
const BUDI = { id: 'b', nama: 'Budi', kelas: { nama: 'X-1' } };
const CICI = { id: 'c', nama: 'Cici', kelas: { nama: 'X-2' } };
const JADWAL = {
  id: 'j1', tanggal: '2999-12-01', jam_mulai: '09:00', jam_selesai: '09:45', topik: 'Topik lama',
  jenis_layanan: { kode: 'konseling_individu' }, lokasi: 'Ruang BK 1', siswa: [ANI, BUDI],
  status: { kode: 'terjadwal', label: 'Terjadwal' }, bisa_ubah: true,
};

let diServer; // daftar murid di server saat ini
let panggilan;
let kiriman; // payload PATCH atau POST
let selesai;
let jalan;
let dibuang;

beforeEach(() => {
  diServer = [ANI, BUDI];
  panggilan = [];
  kiriman = [];
  selesai = 0;
  jalan = null;
  globalThis.__klien = {
    get: async (url) => { panggilan.push(`GET ${url}`); return { data: { data: { ...JADWAL, siswa: diServer } } }; },
    patch: async (url, isi) => { panggilan.push(`PATCH ${url}`); kiriman.push(isi); return { data: {} }; },
    post: async (url, isi) => { panggilan.push(`POST ${url}`); kiriman.push(isi); return { data: {} }; },
  };
  dibuang = [];
  globalThis.__uji = {
    state: { user: { timezone_sekolah: 'Asia/Jakarta' } },
    queryClient: { invalidateQueries: ({ queryKey }) => dibuang.push(queryKey[0]) },
    useQuery: () => ({ data: undefined }),
    useMutation: (opsi) => ({
      mutate: (isi) => { jalan = new MutationObserver(new QueryClient(), opsi).mutate(isi).catch(() => {}); },
      isPending: false,
    }),
  };
});

const pasang = (props = { jadwal: JADWAL }) => {
  const semua = { ...props, onClose() {}, onSuccess: () => { selesai += 1; } };
  const layar = renderDangkal(m.dialog.default, semua);
  const elemen = (cocok) => cariSemua(layar.render(), cocok);
  const simpan = () => elemen((el) => el.props.variant === 'contained' && el.props.onClick)[0];
  const tombol = (teks) => elemen((el) => el.props.onClick && teksPohon(el) === teks)[0] ?? null;
  return {
    setel: (lain) => layar.render({ ...semua, ...lain }),
    simpan,
    klikSimpan: async () => { simpan().props.onClick(); await jalan; },
    tombol,
    teks: () => elemen(() => true).map(teksPohon).join('|'),
    murid: () => cariNama(layar.render(), 'SiswaBinaanAutocomplete').props.value.map((s) => s.id),
    pilihMurid: (daftar) => cariNama(layar.render(), 'SiswaBinaanAutocomplete').props.onChange(daftar),
    topik: () => elemen((el) => String(el.props.placeholder ?? '').startsWith('Mis. evaluasi'))[0],
  };
};
const PESAN = /sudah diubah di tempat lain/;
const PATCH_J1 = ['GET /api/v1/guru-bk/jadwal/j1', 'PATCH /api/v1/guru-bk/jadwal/j1'];

describe('Ubah jadwal dengan daftar murid yang diubah di tempat lain', () => {
  it('daftar masih sama (urutan boleh beda): satu GET lalu PATCH', async () => {
    diServer = [BUDI, ANI];
    const h = pasang();
    await h.klikSimpan();
    assert.deepEqual(panggilan, PATCH_J1);
    assert.deepEqual(kiriman[0].siswa_ids, ['a', 'b']);
    assert.equal(selesai, 1);
    assert.doesNotMatch(h.teks(), PESAN);
  });

  it('daftar berbeda: tidak dikirim, pemberitahuan tampil, isian dipertahankan dan Simpan ditahan', async () => {
    diServer = [ANI, BUDI, CICI];
    const h = pasang();
    h.topik().props.onChange({ target: { value: 'Topik baru' } });
    await h.klikSimpan();
    assert.deepEqual(panggilan, ['GET /api/v1/guru-bk/jadwal/j1']);
    assert.equal(selesai, 0);
    assert.match(h.teks(), PESAN);
    assert.match(h.teks(), /akan mengeluarkan: Cici\./);
    assert.equal(h.topik().props.value, 'Topik baru');
    assert.deepEqual(h.murid(), ['a', 'b']);
    assert.equal(h.simpan().props.disabled, true);
    await h.klikSimpan();
    assert.equal(panggilan.length, 1);
  });

  it('Muat daftar terbaru: daftar server masuk ke formulir, isian lain tetap, lalu terkirim', async () => {
    diServer = [ANI, CICI];
    const h = pasang();
    h.topik().props.onChange({ target: { value: 'Topik baru' } });
    await h.klikSimpan();
    h.tombol('Muat daftar terbaru').props.onClick();
    assert.deepEqual(h.murid(), ['a', 'c']);
    assert.doesNotMatch(h.teks(), PESAN);
    assert.equal(h.simpan().props.disabled, false);
    await h.klikSimpan();
    assert.deepEqual(kiriman.map((p) => [p.siswa_ids, p.topik]), [[['a', 'c'], 'Topik baru']]);
  });

  it('Tetap pakai daftar saya: konsekuensi disebut, tidak terkirim sendiri, lalu Simpan mengirim daftar formulir', async () => {
    diServer = [ANI, CICI];
    const h = pasang();
    await h.klikSimpan();
    assert.match(h.teks(), /akan mengeluarkan: Cici\./);
    assert.match(h.teks(), /akan mengembalikan: Budi\./);
    h.tombol('Tetap pakai daftar saya').props.onClick();
    assert.equal(kiriman.length, 0);
    await h.klikSimpan();
    assert.deepEqual(kiriman.map((p) => p.siswa_ids), [['a', 'b']]);
  });

  it('berubah lagi sesudah disetujui: tertahan lagi', async () => {
    diServer = [ANI, BUDI, CICI];
    const h = pasang();
    await h.klikSimpan();
    h.tombol('Tetap pakai daftar saya').props.onClick();
    diServer = [ANI];
    await h.klikSimpan();
    assert.equal(kiriman.length, 0);
    assert.match(h.teks(), PESAN);
  });

  it('pilihan murid yang diubah sendiri tidak dianggap perubahan dari tempat lain', async () => {
    const h = pasang();
    h.pilihMurid([ANI, CICI]);
    await h.klikSimpan();
    assert.deepEqual(kiriman.map((p) => p.siswa_ids), [['a', 'c']]);
  });

  it('rincian gagal diambil: tidak ada PATCH dan galat tampil', async () => {
    globalThis.__klien.get = async () => { throw Object.assign(new Error('x'), { response: { status: 500, data: { msg: 'Server sedang bermasalah' } } }); };
    const h = pasang();
    await h.klikSimpan();
    assert.equal(kiriman.length, 0);
    assert.match(h.teks(), /Server sedang bermasalah/);
  });

  it('sesi berganti saat rincian diambil: tidak ada PATCH dan tidak ada yang ditulis', async () => {
    globalThis.__klien.get = async () => { m.cache.naikkanGenerasiSesi(); return { data: { data: JADWAL } }; };
    const h = pasang();
    await h.klikSimpan();
    assert.ok(jalan, 'mutasi benar-benar berjalan');
    assert.equal(kiriman.length, 0);
    assert.equal(selesai, 0);
    assert.doesNotMatch(h.teks(), /gagal disimpan/);
  });

  it('jadwal baru tidak mengambil rincian', async () => {
    const h = pasang({ awal: { siswa: [ANI], tanggal: new Date(2999, 11, 1) } });
    h.topik().props.onChange({ target: { value: 'Topik baru' } });
    await h.klikSimpan();
    assert.deepEqual(panggilan, ['POST /api/v1/guru-bk/jadwal']);
  });
});

const SELESAI = { ...JADWAL, status: { kode: 'selesai', label: 'Selesai' } };
const galatKe = (status, msg) => async (url) => {
  panggilan.push(`PATCH ${url}`);
  throw Object.assign(new Error(msg), { response: { status, data: { msg } } });
};

describe('Ubah jadwal: kelayakan simpan mengikuti rincian terbaru', () => {
  const TIDAK_LAYAK = {
    'sudah selesai': [SELESAI, /berubah menjadi Selesai/],
    'sudah dibatalkan': [{ ...JADWAL, status: { kode: 'dibatalkan', label: 'Dibatalkan' } }, /berubah menjadi Dibatalkan/],
    'bukan milik akun ini lagi': [{ ...JADWAL, bisa_ubah: false }, /tidak lagi dapat diubah dari akun ini/],
  };
  for (const [nama, [terkini, pesan]] of Object.entries(TIDAK_LAYAK)) {
    it(`rincian terbaru ${nama}: Simpan ditahan dengan sebab dan jalan kembali, draf tetap`, async () => {
      let kembali = 0;
      const h = pasang({ jadwal: JADWAL, terkini: JADWAL, onLihatRincian: () => { kembali += 1; } });
      h.topik().props.onChange({ target: { value: 'Topik baru' } });
      assert.equal(h.simpan().props.disabled, false);
      h.setel({ terkini });
      assert.equal(h.simpan().props.disabled, true);
      assert.match(h.teks(), pesan);
      assert.equal(h.topik().props.value, 'Topik baru');
      h.simpan().props.onClick();
      assert.deepEqual(panggilan, []);
      h.tombol('Buang isian dan lihat rincian').props.onClick();
      assert.equal(kembali, 1);
      // Kembali "Terjadwal" di server: boleh disimpan lagi dengan draf yang sama.
      h.setel({ terkini: JADWAL });
      assert.equal(h.simpan().props.disabled, false);
      assert.doesNotMatch(h.teks(), pesan);
    });
  }

  it('selagi kirim berjalan, tombol yang membuang isian nonaktif', () => {
    const props = { jadwal: JADWAL, terkini: SELESAI, onLihatRincian() {} };
    assert.equal(pasang(props).tombol('Buang isian dan lihat rincian').props.disabled, false);
    globalThis.__uji.useMutation = () => ({ mutate() {}, isPending: true });
    assert.equal(pasang(props).tombol('Buang isian dan lihat rincian').props.disabled, true);
  });

  it('pemeriksaan sebelum kirim menemukan status berubah: tanpa PATCH, sebab tampil, rincian dan daftar dimuat ulang', async () => {
    globalThis.__klien.get = async (url) => { panggilan.push(`GET ${url}`); return { data: { data: SELESAI } }; };
    const h = pasang({ jadwal: JADWAL, terkini: JADWAL });
    await h.klikSimpan();
    assert.deepEqual(panggilan, ['GET /api/v1/guru-bk/jadwal/j1']);
    assert.match(h.teks(), /berubah menjadi Selesai/);
    assert.deepEqual(dibuang, ['bk-jadwal', 'bk-jadwal-detail']);
    assert.equal(selesai, 0);
  });

  it('PATCH 409 lalu rincian terbaru tiba: tidak bisa dikirim lagi', async () => {
    globalThis.__klien.patch = galatKe(409, 'Hanya jadwal berstatus Terjadwal yang dapat diubah');
    const h = pasang({ jadwal: JADWAL, terkini: JADWAL });
    await h.klikSimpan();
    assert.deepEqual(dibuang, ['bk-jadwal', 'bk-jadwal-detail']);
    h.setel({ terkini: SELESAI });
    assert.equal(h.simpan().props.disabled, true);
    assert.match(h.teks(), /berubah menjadi Selesai/);
    assert.doesNotMatch(h.teks(), /Hanya jadwal berstatus Terjadwal/);
    h.simpan().props.onClick();
    assert.deepEqual(panggilan, PATCH_J1);
  });

  it('409 bentrok pada jadwal yang masih Terjadwal: pesan server tampil dan boleh dicoba lagi', async () => {
    globalThis.__klien.patch = galatKe(409, 'Bentrok dengan jadwal lain');
    const h = pasang({ jadwal: JADWAL, terkini: JADWAL });
    await h.klikSimpan();
    assert.match(h.teks(), /Bentrok dengan jadwal lain/);
    assert.equal(h.simpan().props.disabled, false);
    await h.klikSimpan();
    assert.deepEqual(panggilan, [...PATCH_J1, ...PATCH_J1]);
  });
});

describe('Simpan jadwal: kirim ganda dalam satu putaran', () => {
  const dua = async (h) => {
    const { onClick } = h.simpan().props;
    onClick();
    onClick();
    await jalan;
  };

  it('ubah: satu GET dan satu PATCH; sesudah berhasil tidak mengirim lagi', async () => {
    const h = pasang();
    await dua(h);
    assert.deepEqual(panggilan, PATCH_J1);
    h.simpan().props.onClick();
    await jalan;
    assert.deepEqual(panggilan, PATCH_J1);
    assert.equal(selesai, 1);
  });

  it('jadwal baru: satu POST; sesudah gagal boleh mencoba lagi', async () => {
    const post = globalThis.__klien.post;
    globalThis.__klien.post = async (url) => { panggilan.push(`POST ${url}`); throw new Error('putus'); };
    const h = pasang({ awal: { siswa: [ANI], tanggal: new Date(2999, 11, 1) } });
    h.topik().props.onChange({ target: { value: 'Topik baru' } });
    await dua(h);
    assert.equal(panggilan.length, 1);
    globalThis.__klien.post = post;
    await h.klikSimpan();
    assert.deepEqual(panggilan, ['POST /api/v1/guru-bk/jadwal', 'POST /api/v1/guru-bk/jadwal']);
    assert.equal(selesai, 1);
  });
});
