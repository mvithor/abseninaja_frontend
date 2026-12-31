// Riwayat jurnal mengajar di portal guru: daftar berpaginasi, buka satu entri untuk mengubah absensi (tanggal jurnal itu)
// dan jurnal memakai layar Isi absensi, serta keterangan bila server belum punya rutenya.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { pakaiIsiDesainGuru } from '../../../theme/admin/rute.js';
import { galat, jurnalTersimpan, pasang, serverTiruan } from './ujiServer.js';
import { blokRiwayat } from './aturanRiwayat.js';

const RUTE_RIWAYAT = '/dashboard/guru-sekolah/riwayat-jurnal';
const PALSU = '../../../';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    {
      daftar: 'src/views/apps/guru-sekolah/RiwayatJurnalPage.jsx',
      halaman: 'src/views/apps/guru-sekolah/IsiAbsensiPage.jsx',
      absensi: 'src/apps/guru-sekolah/isi-absensi/PanelAbsensi.jsx',
      jurnal: 'src/apps/guru-sekolah/isi-absensi/PanelJurnal.jsx',
      saring: 'src/apps/guru-sekolah/isi-absensi/ToolbarRiwayat.jsx',
      kartu: 'src/apps/guru-sekolah/dasbor/KartuJadwalDasbor.jsx',
    },
    { tiruan: { 'utils/axiosInstance$': 'module.exports = new Proxy({}, { get: (_, k) => (...a) => globalThis.__klien[k](...a) });' } },
  );
});

const butir = (n, lain = {}) => ({
  jurnal_ids: [`u${n}`], tanggal: '2026-12-01', materi: `Materi ${n}`, mapel: 'Matematika', kelas: 'X Contoh',
  jam_mulai: '07:10:00', jam_selesai: '08:40:00', jam_label: '07.10 - 08.40', slot_count: 1, ...lain,
});
const halamanSatu = { meta: { has_more: true, next_cursor: 'k2' }, data: [butir(1, { jurnal_ids: ['u1', 'u2'], slot_count: 2 })] };
const halamanDua = { meta: { has_more: false, next_cursor: null }, data: [butir(3)] };

/** `useInfiniteQuery` tiruan yang menjalankan queryFn dan getNextPageParam sungguhan; data disimpan per queryKey. */
function daftarHidup(jawab, { search = '' } = {}) {
  const minta = [];
  const pindah = [];
  const opsiPindah = [];
  const simpan = new Map();
  let keadaan;
  let opsi;
  globalThis.__klien = {
    get: async (url, konfig) => {
      minta.push([url, konfig.params]);
      return { data: await jawab(konfig.params) };
    },
  };
  const ambil = async (pageParam) => {
    const [o, k] = [opsi, keadaan];
    try {
      k.pages.push(await o.queryFn({ pageParam, signal: new AbortController().signal }));
      k.error = null;
    } catch (error) {
      k.error = error;
    }
  };
  const lanjut = () => (keadaan.pages.length ? opsi.getNextPageParam(keadaan.pages.at(-1)) : undefined);
  globalThis.__uji = {
    state: { user: { userId: 7 } }, queryClient: { setQueryData: () => {} },
    location: { pathname: RUTE_RIWAYAT, search },
    navigate: (ke, o) => { pindah.push(ke); opsiPindah.push(o); },
    useInfiniteQuery: (o) => {
      opsi = o;
      const kunci = JSON.stringify(o.queryKey);
      if (!simpan.has(kunci)) simpan.set(kunci, { pages: [], error: null });
      keadaan = simpan.get(kunci);
      return {
        data: keadaan.pages.length ? { pages: keadaan.pages } : undefined,
        error: keadaan.error, isError: Boolean(keadaan.error), isPending: !keadaan.pages.length && !keadaan.error,
        isFetchingNextPage: false, hasNextPage: lanjut() !== undefined && lanjut() !== null,
        fetchNextPage: () => ambil(lanjut()), refetch: () => ambil(opsi.initialPageParam),
      };
    },
  };
  let pohon;
  const layar = renderDangkal(() => { pohon = m.daftar.default({}); return pohon; });
  const muat = async () => { await ambil(opsi.initialPageParam); layar.render(); };
  const alat = () => cariNama(pohon, 'ToolbarRiwayat')?.props;
  return {
    minta, pindah, opsiPindah, muat, alat,
    /** Mengubah saringan lewat bilah alat; kunci baru dimuat dari halaman pertama, seperti react-query. */
    ubah: async (perubahan) => {
      alat().onUbah(perubahan);
      layar.render();
      if (!keadaan.pages.length && !keadaan.error) await muat();
    },
    gambar: () => layar.render(),
    pohon: () => pohon,
    teks: () => teksPohon(pohon),
    tombol: (t) => cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === t),
  };
}

describe('daftar riwayat jurnal', () => {
  it('berpaginasi dengan next_cursor lewat Muat lebih banyak', async () => {
    const r = daftarHidup((p) => (p.cursor === 'k2' ? halamanDua : halamanSatu));
    await r.muat();
    assert.match(r.teks(), /Matematika · X Contoh/);
    assert.match(r.teks(), /Selasa, 1 Desember 2026/);
    assert.match(r.teks(), /Materi 1/);
    await r.tombol('Muat lebih banyak')[0].props.onClick();
    r.gambar();
    assert.match(r.teks(), /Materi 3/);
    assert.equal(r.tombol('Muat lebih banyak').length, 0);
    assert.deepEqual(r.minta, [['/api/v1/guru/jurnal-harian/history', {}], ['/api/v1/guru/jurnal-harian/history', { cursor: 'k2' }]]);
  });

  it('jam ditulis tanpa detik', async () => {
    const r = daftarHidup(() => halamanSatu);
    await r.muat();
    assert.match(r.teks(), /07\.10/);
    assert.match(r.teks(), /sampai 08\.40/);
    assert.doesNotMatch(r.teks(), /\d\d\.\d\d:\d\d/);
  });

  it('gagal memuat halaman berikutnya: baris yang sudah tampil tetap ada dan bisa dicoba lagi', async () => {
    let gagal = true;
    const r = daftarHidup((p) => {
      if (!p.cursor) return halamanSatu;
      if (gagal) throw galat(500);
      return halamanDua;
    });
    await r.muat();
    await r.tombol('Muat lebih banyak')[0].props.onClick();
    r.gambar();
    assert.match(r.teks(), /Materi 1/);
    assert.match(r.teks(), /Riwayat belum bisa dimuat lagi/);
    gagal = false;
    await r.tombol('Muat lebih banyak')[0].props.onClick();
    r.gambar();
    assert.match(r.teks(), /Materi 3/);
    assert.doesNotMatch(r.teks(), /belum bisa dimuat lagi/);
  });

  it('membuka satu entri membawa semua id jurnal blok itu', async () => {
    const r = daftarHidup(() => halamanSatu);
    await r.muat();
    r.tombol('Buka')[0].props.onClick();
    assert.deepEqual(r.pindah, ['/dashboard/guru-sekolah/isi-absensi?jurnal=u1,u2']);
  });

  it('riwayat kosong diberi keterangan', async () => {
    const r = daftarHidup(() => ({ meta: { has_more: false }, data: [] }));
    await r.muat();
    assert.match(r.teks(), /Belum ada jurnal/);
  });

  it('server tanpa rute riwayat: keterangan, bukan galat', async () => {
    const r = daftarHidup(() => { throw galat(404, { error: 'Endpoint not found' }); });
    await r.muat();
    assert.match(r.teks(), /Riwayat jurnal belum tersedia di server ini/);
    assert.equal(cariNama(r.pohon(), 'GalatKp'), null);
  });

  it('galat lain dapat dicoba lagi', async () => {
    const r = daftarHidup(() => { throw galat(403); });
    await r.muat();
    assert.match(cariNama(r.pohon(), 'GalatKp').props.pesan, /tidak memiliki akses/);
  });
});

describe('saringan dan pencarian riwayat', () => {
  const RUTE_API = '/api/v1/guru/jurnal-harian/history';
  const satu = (data, meta = { has_more: false }) => ({ meta, data });
  const params = (r) => r.minta.map(([url, p]) => { assert.equal(url, RUTE_API); return p; });

  it('tiap saringan dikirim sebagai parameter server; hari ini, tanggal, dan bulan saling menggantikan', async () => {
    const r = daftarHidup(() => satu([butir(1)]));
    await r.muat();
    await r.ubah({ waktu: 'today' });
    await r.ubah({ waktu: 'this_week' });
    await r.ubah({ tanggal: '2026-11-03' });
    await r.ubah({ bulan: '2026-10' });
    await r.ubah({ waktu: 'this_month' });
    assert.deepEqual(params(r), [
      {}, { highlight: 'today' }, { highlight: 'this_week' }, { date: '2026-11-03' }, { month: 10, year: 2026 },
      { highlight: 'this_month' },
    ]);
  });

  it('semester berpasangan dengan saringan waktu dan disebut pada judul daftar', async () => {
    const r = daftarHidup(() => satu([butir(1)]));
    await r.muat();
    await r.ubah({ semester: '1' });
    assert.equal(cariNama(r.pohon(), 'KartuGuru').props.sub, 'Semester I, dari yang terbaru');
    await r.ubah({ bulan: '2026-09' });
    assert.deepEqual(params(r).slice(1), [{ semester: '1' }, { semester: '1', month: 9, year: 2026 }]);
  });

  it('kursor tidak terbawa antar saringan', async () => {
    const r = daftarHidup((p) => (p.cursor ? satu([butir(3)]) : satu([butir(1)], { has_more: true, next_cursor: p.highlight ? 'k-hari' : 'k-semua' })));
    await r.muat();
    await r.tombol('Muat lebih banyak')[0].props.onClick();
    await r.ubah({ waktu: 'today' });
    await r.tombol('Muat lebih banyak')[0].props.onClick();
    assert.deepEqual(params(r), [{}, { cursor: 'k-semua' }, { highlight: 'today' }, { highlight: 'today', cursor: 'k-hari' }]);
  });

  it('mengetik pencarian tidak mengirim permintaan dan menyaring materi yang sudah dimuat', async () => {
    const r = daftarHidup(() => satu([butir(1, { materi: 'Pecahan senilai' }), butir(2, { materi: 'Aljabar' })], { has_more: true, next_cursor: 'k2' }));
    await r.muat();
    for (const cari of ['P', 'PE', 'PEC', ' PECAH ']) { r.alat().onUbah({ cari }); r.gambar(); }
    assert.equal(r.minta.length, 1);
    assert.equal(r.pindah.length, 0);
    assert.match(r.teks(), /Pecahan senilai/);
    assert.doesNotMatch(r.teks(), /Aljabar/);
    assert.match(r.teks(), /Pencarian materi hanya pada 2 jurnal yang sudah dimuat/);
    r.alat().onUbah({ cari: 'geometri' });
    r.gambar();
    assert.match(r.teks(), /Materi tidak ditemukan/);
    assert.equal(r.tombol('Muat lebih banyak').length, 1);
  });

  it('pencarian atas daftar yang sudah lengkap tidak diberi catatan', async () => {
    const r = daftarHidup(() => satu([butir(1)]));
    await r.muat();
    r.alat().onUbah({ cari: 'materi' });
    r.gambar();
    assert.match(r.teks(), /Materi 1/);
    assert.doesNotMatch(r.teks(), /sudah dimuat/);
  });

  it('hasil saringan kosong dibedakan dari belum ada jurnal', async () => {
    const r = daftarHidup(() => satu([]));
    await r.muat();
    assert.match(r.teks(), /Belum ada jurnal/);
    await r.ubah({ waktu: 'today' });
    assert.match(r.teks(), /Jurnal tidak ditemukan/);
    assert.match(r.teks(), /Ubah atau reset saringan/);
    assert.ok(r.alat());
  });

  it('semester yang belum tersedia: pesan server tampil dan saringan tetap bisa diganti', async () => {
    const pesan = 'Semester genap untuk tahun ajaran 2026/2027 belum tersedia.';
    const r = daftarHidup((p) => { if (p.semester) throw galat(404, { message: pesan }); return satu([butir(1)]); });
    await r.muat();
    await r.ubah({ semester: '2' });
    assert.equal(cariNama(r.pohon(), 'GalatKp').props.pesan, pesan);
    assert.doesNotMatch(r.teks(), /belum tersedia di server ini/);
    await r.ubah({ semester: '' });
    assert.match(r.teks(), /Materi 1/);
  });

  it('akses ditolak atau rute belum ada: bilah saringan tidak ditampilkan', async () => {
    for (const salah of [galat(403), galat(404, { error: 'Endpoint not found' })]) {
      const r = daftarHidup(() => { throw salah; });
      await r.muat();
      assert.equal(r.alat(), undefined);
    }
  });

  it('entri dari hasil saringan membuka jurnalnya sendiri dan membawa saringan untuk kembali', async () => {
    const r = daftarHidup(() => satu([butir(1, { materi: 'Aljabar' }), butir(2, { materi: 'Pecahan' })]));
    await r.muat();
    await r.ubah({ waktu: 'this_week' });
    r.alat().onUbah({ cari: 'pecahan' });
    r.gambar();
    r.tombol('Buka')[0].props.onClick();
    assert.equal(r.pindah.at(-1), '/dashboard/guru-sekolah/isi-absensi?jurnal=u2');
    const { saring } = r.opsiPindah.at(-1).state;
    assert.equal(saring, '?waktu=this_week&cari=pecahan');

    const lagi = daftarHidup(() => satu([butir(1, { materi: 'Aljabar' }), butir(2, { materi: 'Pecahan' })]), { search: saring });
    await lagi.muat();
    assert.deepEqual(params(lagi), [{ highlight: 'this_week' }]);
    assert.equal(lagi.alat().saringan.cari, 'pecahan');
    assert.doesNotMatch(lagi.teks(), /Aljabar/);
  });

  it('saringan di alamat: perubahan ditulis tanpa menambah riwayat peramban', async () => {
    const r = daftarHidup(() => satu([butir(1)]));
    await r.muat();
    await r.ubah({ semester: '1' });
    assert.deepEqual(r.pindah.at(-1), { pathname: RUTE_RIWAYAT, search: '?semester=1' });
    assert.deepEqual(r.opsiPindah.at(-1), { replace: true });
  });

  it('parameter alamat yang tidak sah diabaikan', async () => {
    const r = daftarHidup(() => satu([butir(1)]), { search: '?waktu=kemarin&tanggal=2026-02-31&bulan=2026-13&semester=3' });
    await r.muat();
    assert.deepEqual(params(r), [{}]);
  });

  it('Kembali dari layar isian menuju daftar dengan saringan yang tadi', async () => {
    const s = serverTiruan();
    s.api.jurnal = async () => { throw galat(500); };
    globalThis.__klien = s.klien;
    const pindah = [];
    const lokasi = { search: '?jurnal=u1', state: { saring: '?waktu=today' } };
    const halaman = pasang(m.halaman.default, {}, { location: lokasi, state: { user: { userId: 7 } } });
    const elemen = cariNama(halaman.nilai(), 'SesiRiwayat');
    const r = pasang(elemen.type, elemen.props, { location: lokasi, navigate: (ke) => pindah.push(ke) });
    await r.tunggu();
    cariNama(r.nilai(), 'Kepala').props.onKembali();
    assert.deepEqual(pindah, [`${RUTE_RIWAYAT}?waktu=today`]);
  });
});

describe('bilah saringan riwayat', () => {
  const pasangBilah = (saringan = {}) => {
    const ubah = [];
    let pohon;
    const layar = renderDangkal(() => {
      pohon = m.saring.default({ saringan: { waktu: '', tanggal: '', bulan: '', semester: '', cari: '', ...saringan }, hariIni: '2026-12-17', onUbah: (x) => ubah.push(x) });
      return pohon;
    });
    const gambar = () => layar.render();
    const bidang = (id) => cariSemua(pohon, (e) => e.props?.id === id)[0];
    const tombol = (t) => cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === t)[0];
    return { ubah, gambar, bidang, tombol, pohon: () => pohon };
  };

  it('segmen waktu seperti ponsel; Semua melepas tanggal dan bulan', () => {
    const b = pasangBilah({ bulan: '2026-10' });
    assert.deepEqual(['Semua', 'Hari ini', 'Minggu ini', 'Bulan ini'].map((t) => b.tombol(t).props['aria-pressed']), [false, false, false, false]);
    b.tombol('Minggu ini').props.onClick();
    b.tombol('Semua').props.onClick();
    assert.deepEqual(b.ubah, [{ waktu: 'this_week' }, { waktu: '', tanggal: '', bulan: '' }]);
  });

  it('pilihan bulan berisi dua belas bulan terakhir beserta tahunnya, dan semester I serta II', () => {
    const b = pasangBilah();
    const opsi = (id) => cariSemua(b.bidang(id), (e) => e.props?.value !== undefined && e.props.children && e !== b.bidang(id)).map((e) => [e.props.value, teksPohon(e)]);
    const bulan = opsi('riw-bulan');
    assert.equal(bulan.length, 13);
    assert.deepEqual(bulan.slice(0, 2), [['', 'Semua bulan'], ['2026-12', 'Desember 2026']]);
    assert.deepEqual(bulan.at(-1), ['2026-01', 'Januari 2026']);
    assert.deepEqual(opsi('riw-semester'), [['', 'Semester berjalan'], ['1', 'Semester I'], ['2', 'Semester II']]);
  });

  it('pencarian, bulan, dan semester meneruskan nilai isian', () => {
    const b = pasangBilah();
    cariSemua(b.pohon(), (e) => e.type === 'input' && e.props.type === 'search')[0].props.onChange({ target: { value: 'pec' } });
    b.bidang('riw-bulan').props.onChange({ target: { value: '2026-11' } });
    b.bidang('riw-semester').props.onChange({ target: { value: '2' } });
    assert.deepEqual(b.ubah, [{ cari: 'pec' }, { bulan: '2026-11' }, { semester: '2' }]);
  });

  it('tanggal yang belum lengkap diketik tidak diteruskan; tanggal sah diteruskan; dikosongkan melepas', () => {
    const b = pasangBilah();
    const isi = (nilai) => { b.bidang('riw-tanggal').props.onChange(nilai); b.gambar(); };
    const tahunSebagian = new Date(2000, 10, 3);
    tahunSebagian.setFullYear(202);
    isi(tahunSebagian);
    isi(new Date(Number.NaN));
    assert.deepEqual(b.ubah, []);
    assert.ok(Number.isNaN(b.bidang('riw-tanggal').props.value.getTime()), 'isian sebagian tetap di layar');
    isi(new Date(2026, 10, 3));
    isi(null);
    assert.deepEqual(b.ubah, [{ tanggal: '2026-11-03' }, { tanggal: '' }]);
  });

  it('Reset saringan juga mengosongkan isian tanggal yang baru diketik sebagian', () => {
    const b = pasangBilah({ semester: '1' });
    b.bidang('riw-tanggal').props.onChange(new Date(Number.NaN));
    b.gambar();
    const sebelum = b.bidang('riw-tanggal').key;
    b.tombol('Reset saringan').props.onClick();
    b.gambar();
    assert.equal(b.bidang('riw-tanggal').props.value, null);
    // Ketikan per bagian disimpan isian MUI sendiri (nilainya tetap kosong), jadi isiannya dipasang ulang.
    assert.notEqual(b.bidang('riw-tanggal').key, sebelum);
  });

  it('Reset saringan hanya muncul bila ada saringan aktif dan tidak menghapus pencarian', () => {
    assert.equal(pasangBilah({ cari: 'x' }).tombol('Reset saringan'), undefined);
    const b = pasangBilah({ semester: '1', cari: 'x' });
    b.tombol('Reset saringan').props.onClick();
    assert.deepEqual(b.ubah, [{ waktu: '', tanggal: '', bulan: '', semester: '' }]);
  });
});

const rinci = (n, lain = {}) => ({
  ...jurnalTersimpan({ materi: `Materi ${n}` }), id: `u${n}`, tanggal: '2026-12-01', jadwal_pelajaran_id: `j${n}`,
  mapel: 'Matematika', kelas: 'X Contoh', jam_mulai: n === 1 ? '07:10:00' : '07:55:00', jam_selesai: n === 1 ? '07:55:00' : '08:40:00', ...lain,
});

describe('entri riwayat menjadi sesi', () => {
  it('jam diurutkan menurut waktu dan ditandai hanya untuk diubah', () => {
    const { tanggal, blok } = blokRiwayat([rinci(2), rinci(1)], { block_ids: ['j1', 'j2'] });
    assert.equal(tanggal, '2026-12-01');
    assert.deepEqual(blok.jadwal_ids, ['j1', 'j2']);
    assert.deepEqual([blok.id, blok.jam_mulai, blok.jam_selesai], ['j1', '07:10', '08:40']);
    assert.deepEqual(blok.jam.map((j) => [j.jam_ke, j.jurnal_id, j.bisa_diisi_absensi, j.bisa_diisi_jurnal]), [[1, 'u1', false, false], [2, 'u2', false, false]]);
    assert.equal(blok.riwayat, true);
  });

  it('jam blok tanpa jurnal ikut dari roster; susunan yang sudah berbeda dipakai dari jurnal saja', () => {
    assert.deepEqual(blokRiwayat([rinci(1)], { block_ids: ['j1', 'j2'] }).blok.jadwal_ids, ['j1', 'j2']);
    assert.deepEqual(blokRiwayat([rinci(1)], { block_ids: ['j9'] }).blok.jadwal_ids, ['j1']);
    assert.deepEqual(blokRiwayat([rinci(1)], undefined).blok.jadwal_ids, ['j1']);
  });

  it('jam di kepala layar mengikuti blok menurut daftar murid, tanpa detik, seperti baris riwayatnya', () => {
    const blok = (meta) => blokRiwayat([rinci(1)], meta).blok;
    const penuh = blok({ block_ids: ['j1', 'j2'], jam_mulai: '07:10:00', jam_selesai: '08:40:00' });
    assert.deepEqual([penuh.jam_mulai, penuh.jam_selesai], ['07:10', '08:40']);
    // Susunan yang sudah berbeda, atau daftar murid tanpa jam: jam jurnalnya sendiri.
    const lain = blok({ block_ids: ['j9'], jam_mulai: '10:00', jam_selesai: '11:00' });
    assert.deepEqual([lain.jam_mulai, lain.jam_selesai], ['07:10', '07:55']);
    const kosong = blok({ block_ids: ['j1'], jam_mulai: '-', jam_selesai: '-' });
    assert.deepEqual([kosong.jam_mulai, kosong.jam_selesai], ['07:10', '07:55']);
  });

  it('halaman isi absensi memuat rincian tiap jam dan daftar jam blok, tanpa jadwal hari ini', async () => {
    const s = serverTiruan();
    s.jurnalRinci.u1 = rinci(1);
    s.jurnalRinci.u2 = rinci(2);
    globalThis.__klien = s.klien;
    const r = pasang(m.halaman.default, {}, { location: { search: '?jurnal=u1,u2' }, state: { user: { userId: 7 } } });
    const jadwal = [];
    const asli = globalThis.__uji.useQuery;
    globalThis.__uji.useQuery = (o) => { if (String(o.queryKey[0]).includes('jadwal')) jadwal.push(o.enabled); return asli(o); };
    r.gambar();
    await r.tunggu();
    const sesi = cariNama(r.nilai(), 'SesiRiwayat');
    assert.deepEqual(sesi.props.jurnalIds, ['u1', 'u2']);
    assert.equal(jadwal.at(-1), false);
  });

  it('SesiRiwayat menyerahkan sesi bertanggal jurnal ke layar isi absensi', async () => {
    const s = serverTiruan();
    s.jurnalRinci.u1 = rinci(1);
    s.jurnalRinci.u2 = rinci(2);
    globalThis.__klien = s.klien;
    const halaman = pasang(m.halaman.default, {}, { location: { search: '?jurnal=u1,u2' }, state: { user: { userId: 7 } } });
    const elemen = cariNama(halaman.nilai(), 'SesiRiwayat');
    const r = pasang(elemen.type, elemen.props);
    await r.tunggu();
    const layar = cariNama(r.nilai(), 'LayarSesi');
    assert.equal(layar.props.tanggal, '2026-12-01');
    assert.deepEqual(layar.props.blok.jadwal_ids, ['j1', 'j2']);
    assert.equal(layar.props.kembaliKe, RUTE_RIWAYAT);
  });
});

describe('entri riwayat yang tidak bisa dibuka', () => {
  const buka = async (jurnal) => {
    const s = serverTiruan();
    s.api.jurnal = jurnal;
    globalThis.__klien = s.klien;
    const pindah = [];
    const halaman = pasang(m.halaman.default, {}, { location: { search: '?jurnal=u1' }, state: { user: { userId: 7 } } });
    const elemen = cariNama(halaman.nilai(), 'SesiRiwayat');
    const r = pasang(elemen.type, elemen.props, { navigate: (ke) => pindah.push(ke) });
    await r.tunggu();
    return { ...r, pindah };
  };

  it('jurnal yang sudah tidak ada: pesan server dan coba lagi, bukan formulir', async () => {
    const r = await buka(async () => { throw galat(404, { message: 'Jurnal tidak ditemukan' }); });
    assert.equal(cariNama(r.nilai(), 'LayarSesi'), null);
    assert.equal(cariNama(r.nilai(), 'GalatKp').props.pesan, 'Jurnal tidak ditemukan');
  });

  it('akses ditolak: keterangan tanpa akses', async () => {
    const r = await buka(async () => { throw galat(403); });
    assert.equal(cariNama(r.nilai(), 'LayarSesi'), null);
    assert.ok(cariNama(r.nilai(), 'TanpaAkses'));
  });

  it('Kembali menuju daftar riwayat', async () => {
    const r = await buka(async () => { throw galat(500); });
    cariNama(r.nilai(), 'Kepala').props.onKembali();
    assert.deepEqual(r.pindah, [RUTE_RIWAYAT]);
  });
});

describe('mengubah entri lampau di layar isi absensi', () => {
  const buka = async (s, b) => {
    const minta = [];
    const asli = s.klien.get;
    s.klien.get = (url, konfig) => { minta.push([url.replace('/api/v1/guru/', ''), konfig?.params]); return asli(url, konfig); };
    globalThis.__klien = s.klien;
    const r = pasang(m.halaman.LayarSesi, { blok: b, tanggal: '2026-12-01', userId: 7, onMuatJadwal: () => {} });
    await r.tunggu();
    const a = () => cariNama(r.nilai(), 'PanelAbsensi')?.props.a;
    const j = () => cariNama(r.nilai(), 'PanelJurnal')?.props.j;
    const tab = async (t) => {
      cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === t)[0].props.onClick();
      r.gambar();
      await r.tunggu();
    };
    const panel = () => {
      let pohon;
      renderDangkal(() => { pohon = m.absensi.default({ a: a() }); return pohon; }).bongkar();
      return pohon;
    };
    return { ...r, a, j, tab, panel, minta };
  };

  it('absensi dibaca dan disimpan untuk tanggal jurnal, tanpa tawaran isian baru', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 } } });
    const r = await buka(s, blokRiwayat([rinci(1)], { block_ids: ['j1', 'j2'] }).blok);
    assert.deepEqual(r.minta.filter(([u]) => u === 'absensi-mapel/id-list').map(([, p]) => p.tanggal), ['2026-12-01', '2026-12-01']);
    const teks = teksPohon(r.panel());
    assert.match(teks, /Jam ke 2 belum berisi absensi dan tidak dapat diisi dari riwayat\./);
    assert.doesNotMatch(teks, /Lengkapi/);
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    await r.a().simpanPerubahan();
    await r.tunggu();
    assert.deepEqual(s.tulis.map(([x]) => x), ['update']);
  });

  it('jurnal tiap jam dapat dibuka dan diubah', async () => {
    const s = serverTiruan({ isi: { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } } });
    s.jurnalRinci.u1 = rinci(1);
    s.jurnalRinci.u2 = rinci(2);
    const r = await buka(s, blokRiwayat([rinci(1), rinci(2)], { block_ids: ['j1', 'j2'] }).blok);
    await r.tab('Jurnal');
    await r.tab('Jam ke 2');
    assert.equal(r.j().awal.materi, 'Materi 2');
    r.j().ubah({ materi: 'Baru' });
    r.gambar();
    await r.j().simpan();
    await r.tunggu();
    assert.deepEqual(s.tulis.map(([x, b]) => [x, b.id, b.materi]), [['ubahJurnal', 'u2', 'Baru']]);
    assert.doesNotMatch(teksPohon(r.nilai()), /akan disimpan untuk jam/);
  });
});

describe('pintu masuk', () => {
  it('kartu jadwal Dashboard menautkan ke riwayat jurnal', () => {
    const pindah = [];
    globalThis.__uji = { navigate: (ke) => pindah.push(ke) };
    let pohon;
    renderDangkal(() => {
      pohon = m.kartu.default({ jadwal: { isPending: false, isError: false, data: { data: [], meta: {} } }, hariIni: '2026-12-16' });
      return pohon;
    });
    const aksi = cariNama(pohon, 'KartuGuru').props.ekstra;
    assert.equal(teksPohon(aksi), 'Riwayat jurnal');
    aksi.props.onClick();
    assert.deepEqual(pindah, [RUTE_RIWAYAT]);
  });

  it('rute berada di bawah pagar portal guru dan memakai kerangka desain guru', () => {
    const router = readFileSync(new URL(`${PALSU}routes/Router.jsx`, import.meta.url), 'utf8');
    const awal = router.indexOf("path: 'dashboard/guru-sekolah'");
    const blokRute = router.slice(awal, router.indexOf("path: 'dashboard/guru-lad'"));
    assert.match(blokRute, /\{ path: 'riwayat-jurnal', element: <GuruRiwayatJurnal ?\/> \}/);
    assert.equal(pakaiIsiDesainGuru(RUTE_RIWAYAT), true);
  });
});

const TERKUNCI_ABSENSI = /Absensi ini hanya dapat dilihat karena tidak berada di semester aktif yang masih terbuka\./;
const TERKUNCI_JURNAL = /Jurnal ini hanya dapat dilihat karena semesternya sudah dikunci\./;
const DI_LUAR_SEMESTER = () => galat(404, { message: 'Jadwal pelajaran tidak ditemukan pada semester aktif' });

const bukaSesi = async (s, rincian, roster = { block_ids: ['j1', 'j2'] }) => {
  rincian.forEach((x) => { s.jurnalRinci[x.id] = x; });
  globalThis.__klien = s.klien;
  const pindah = [];
  const r = pasang(
    m.halaman.LayarSesi,
    { blok: blokRiwayat(rincian, roster).blok, tanggal: '2026-12-01', userId: 7, onMuatJadwal: () => {} },
    { navigate: (ke) => pindah.push(ke) },
  );
  await r.tunggu();
  const a = () => cariNama(r.nilai(), 'PanelAbsensi')?.props.a;
  const j = () => cariNama(r.nilai(), 'PanelJurnal')?.props.j;
  const tombol = (t) => cariSemua(r.nilai(), (e) => e.type === 'button' && teksPohon(e) === t)[0];
  const tab = async (t) => { tombol(t).props.onClick(); r.gambar(); await r.tunggu(); };
  const gambarPanel = (komponen, props) => {
    let pohon;
    renderDangkal(() => { pohon = komponen(props); return pohon; }).bongkar();
    return pohon;
  };
  const panelAbsensi = () => gambarPanel(m.absensi.default, { a: a() });
  const panelJurnal = () => gambarPanel(m.jurnal.default, { j: j(), edit: true });
  const tombolDi = (pohon, t) => cariSemua(pohon, (e) => e.type === 'button' && teksPohon(e) === t)[0];
  return { ...r, pindah, a, j, tombol, tab, panelAbsensi, panelJurnal, tombolDi, dilepas: () => cariNama(r.nilai(), 'TanpaAkses') !== null };
};
const berisi = () => serverTiruan({ isi: { j1: { a: 1, b: 1 }, j2: { a: 1, b: 1 } } });

describe('hak tulis menurut semester', () => {
  it('satu jurnal saja sudah menolak absensi atau jurnal: blok ditandai; bidang tidak ada berarti boleh', () => {
    const satu = blokRiwayat([rinci(1), rinci(2, { dapat_ubah_absensi: false, dapat_ubah_jurnal: false })], undefined).blok;
    assert.deepEqual([satu.dapat_ubah_absensi, satu.dapat_ubah_jurnal], [false, false]);
    const lama = blokRiwayat([rinci(1)], undefined).blok;
    assert.deepEqual([lama.dapat_ubah_absensi, lama.dapat_ubah_jurnal], [true, true]);
  });

  it('semester nonaktif: absensi baca saja dengan alasan, jurnal yang belum terkunci tetap bisa dikoreksi', async () => {
    const s = berisi();
    const r = await bukaSesi(s, [rinci(1, { dapat_ubah_absensi: false, dapat_ubah_jurnal: true })]);
    assert.match(teksPohon(r.panelAbsensi()), TERKUNCI_ABSENSI);
    assert.equal(r.tombolDi(r.panelAbsensi(), 'Simpan perubahan'), undefined);
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    assert.equal(r.a().kotor, false);
    await r.a().simpanPerubahan();
    assert.deepEqual(s.tulis, []);
    assert.doesNotMatch(teksPohon(r.nilai()), /Isian yang tersimpan dapat diubah/);
    await r.tab('Jurnal');
    assert.doesNotMatch(teksPohon(r.panelJurnal()), TERKUNCI_JURNAL);
    r.j().ubah({ materi: 'Koreksi' });
    r.gambar();
    await r.j().simpan();
    assert.deepEqual(s.tulis.map(([x, b]) => [x, b.materi]), [['ubahJurnal', 'Koreksi']]);
  });

  it('semester terkunci: jurnal baca saja dengan alasan, tanpa tombol simpan', async () => {
    const s = berisi();
    const r = await bukaSesi(s, [rinci(1, { dapat_ubah_absensi: false, dapat_ubah_jurnal: false })]);
    await r.tab('Jurnal');
    const panel = r.panelJurnal();
    assert.match(teksPohon(panel), TERKUNCI_JURNAL);
    assert.doesNotMatch(teksPohon(panel), /tidak dapat diubah dari akun ini/);
    assert.equal(r.tombolDi(panel, 'Simpan perubahan'), undefined);
    r.j().ubah({ materi: 'Koreksi' });
    r.gambar();
    assert.equal(r.j().kotor, false);
    await r.j().simpan();
    assert.deepEqual(s.tulis, []);
  });

  it('hak tulis dicabut di tengah sesi: tidak ada PUT, draf tetap tampil, bisa dibatalkan', async () => {
    const s = berisi();
    const r = await bukaSesi(s, [rinci(1, { dapat_ubah_jurnal: true })]);
    await r.tab('Jurnal');
    r.j().ubah({ materi: 'Draf guru' });
    r.gambar();
    s.jurnalRinci.u1 = rinci(1, { dapat_ubah_jurnal: false });
    await r.j().simpan();
    await r.tunggu();
    assert.deepEqual(s.tulis, []);
    assert.equal(r.j().isi.materi, 'Draf guru');
    const panel = r.panelJurnal();
    assert.match(teksPohon(panel), TERKUNCI_JURNAL);
    assert.equal(r.j().hasil.pesan, 'Isian yang belum dikirim tidak disimpan; salin bila perlu.');
    assert.equal(r.tombolDi(panel, 'Simpan perubahan'), undefined);
    r.tombolDi(panel, 'Batalkan perubahan').props.onClick();
    r.gambar();
    assert.equal(r.j().kotor, false);
  });

  it('hak tulis yang dipulihkan admin terbaca saat entri dibuka kembali, tanpa sisa cache', async () => {
    const s = berisi();
    const terkunci = { dapat_ubah_absensi: false, dapat_ubah_jurnal: false };
    s.jurnalRinci.u1 = rinci(1, terkunci);
    globalThis.__klien = s.klien;
    let layar;
    globalThis.__uji = { location: { search: '?jurnal=u1' }, state: { user: { userId: 7 } }, useQuery: () => ({}) };
    renderDangkal(() => { layar = m.halaman.default({}); return null; }).bongkar();
    assert.equal(layar.type.name, 'SesiRiwayat');
    // Opsi kueri yang dipakai layar, dijalankan di QueryClient sungguhan: entri dan detail jurnal.
    const opsi = new Map();
    const catat = (fungsi, props) => {
      pasang(fungsi, props, { useQuery: (o) => { opsi.set(o.queryKey[0], o); return { data: undefined, error: null }; } }).bongkar();
    };
    catat(layar.type, layar.props);
    catat(m.halaman.LayarSesi, { blok: blokRiwayat([rinci(1)], undefined).blok, tanggal: '2026-12-01', userId: 7, onMuatJadwal: () => {} });
    const klien = new QueryClient();
    const jeda = () => new Promise((selesai) => { setTimeout(selesai, 1); });
    const buka = async (o) => {
      const pengamat = new QueryObserver(klien, { ...o, enabled: true });
      const lepas = pengamat.subscribe(() => {});
      while (klien.isFetching()) await jeda();
      const { data } = pengamat.getCurrentResult();
      lepas();
      await jeda();
      return data;
    };
    const entri = opsi.get('guru-riwayat-entri');
    const detail = { ...opsi.get('guru-isi-jurnal'), queryFn: () => s.api.jurnal('u1') };
    const hak = async () => {
      const { blok } = await buka(entri);
      return [blok.dapat_ubah_absensi, blok.dapat_ubah_jurnal, (await buka(detail)).dapat_ubah_jurnal];
    };
    assert.deepEqual(await hak(), [false, false, false]);
    s.jurnalRinci.u1 = rinci(1, { dapat_ubah_absensi: true, dapat_ubah_jurnal: true });
    assert.deepEqual(await hak(), [true, true, true]);
    klien.clear();
  });

  it('server tanpa penanda: penolakan semester pada absensi tidak menutup layar dan draf tetap', async () => {
    const s = berisi();
    const r = await bukaSesi(s, [rinci(1)]);
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    s.tolak['absensi-mapel/update'] = DI_LUAR_SEMESTER;
    await r.a().simpanPerubahan();
    await r.tunggu();
    assert.equal(r.dilepas(), false);
    assert.equal(r.a().kotor, true);
    assert.equal(r.a().hasil.pesan, 'Jadwal ini tidak berada di semester aktif, jadi isian tidak dapat disimpan. Isian masih ada di layar.');
  });

  it('penolakan semester pada kelas yang ternyata sudah dicabut tetap melepas data murid', async () => {
    const s = berisi();
    const r = await bukaSesi(s, [rinci(1)]);
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    s.tolak['absensi-mapel/update'] = DI_LUAR_SEMESTER;
    s.tolak['absensi-mapel/roster'] = () => galat(404, { message: 'Jadwal pelajaran tidak ditemukan' });
    await r.a().simpanPerubahan();
    await r.tunggu();
    assert.equal(r.dilepas(), true);
  });

  it('server tanpa penanda: 409 semester terkunci pada jurnal mempertahankan draf', async () => {
    const s = berisi();
    const r = await bukaSesi(s, [rinci(1)]);
    await r.tab('Jurnal');
    r.j().ubah({ materi: 'Draf guru' });
    r.gambar();
    s.tolak['jurnal-harian/u1'] = (badan) => (badan ? galat(409, { message: 'Semester ini sudah dikunci, jurnal tidak bisa diubah' }) : null);
    await r.j().simpan();
    await r.tunggu();
    assert.equal(r.dilepas(), false);
    assert.equal(r.j().isi.materi, 'Draf guru');
    assert.match(r.j().hasil.pesan, /sudah dikunci/);
  });

  it('Kembali pada layar Akses tidak tersedia berfungsi walau ada isian belum dikirim', async () => {
    const s = berisi();
    const r = await bukaSesi(s, [rinci(1)]);
    r.a().pilih(r.a().murid[0], 'S');
    r.gambar();
    s.tolak['absensi-mapel/update'] = () => galat(403);
    await r.a().simpanPerubahan();
    await r.tunggu();
    assert.equal(r.dilepas(), true);
    cariNama(r.nilai(), 'Kepala').props.onKembali();
    assert.deepEqual(r.pindah, ['/dashboard/guru-sekolah']);
  });
});

describe('pilihan TP dan kegiatan yang tidak dapat diubah', () => {
  it('teksnya benar juga bagi pembuat jurnal lama, dan judul TP tanpa isi tidak tampil', async () => {
    const r = await bukaSesi(berisi(), [rinci(1, { dapat_ubah_pilihan: false })]);
    await r.tab('Jurnal');
    const teks = teksPohon(r.panelJurnal());
    assert.match(teks, /Tujuan pembelajaran dan kegiatan jurnal ini tidak dapat diubah dari akun ini\./);
    assert.match(teks, /Materi dan catatan tetap dapat diubah; hubungi admin sekolah bila perlu\./);
    assert.doesNotMatch(teks, /pembuatnya/);
    assert.doesNotMatch(teks, /paling banyak/);
  });
});

describe('kursor, tanggal masa depan, dan pencarian', () => {
  const lanjutan = () => daftarHidup((p) => ({ meta: { has_more: !p.cursor, next_cursor: p.cursor ? null : 'k-lama' }, data: [butir(p.cursor ? 3 : 1)] }));
  const kasus = [
    ['today', '2026-12-17T16:00:00Z', '2026-12-17T18:00:00Z'],
    ['this_week', '2026-12-20T16:00:00Z', '2026-12-20T18:00:00Z'],
    ['this_month', '2026-12-31T16:00:00Z', '2026-12-31T18:00:00Z'],
  ];
  for (const [waktu, sebelum, sesudah] of kasus) {
    it(`${waktu}: kursor tidak dipakai sesudah rentangnya berganti menurut zona sekolah`, async (t) => {
      t.mock.timers.enable({ apis: ['Date'], now: Date.parse(sebelum) });
      const r = lanjutan();
      await r.muat();
      await r.ubah({ waktu });
      t.mock.timers.setTime(Date.parse(sesudah));
      await r.tombol('Muat lebih banyak')[0].props.onClick();
      r.gambar();
      await r.muat();
      assert.deepEqual(r.minta.slice(1).map(([, p]) => p), [{ highlight: waktu }, { highlight: waktu }]);
    });
  }

  it('hari berganti di dalam minggu yang sama: kursor tetap dipakai', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-16T16:00:00Z') });
    const r = lanjutan();
    await r.muat();
    await r.ubah({ waktu: 'this_week' });
    t.mock.timers.setTime(Date.parse('2026-12-16T18:00:00Z'));
    await r.tombol('Muat lebih banyak')[0].props.onClick();
    assert.deepEqual(r.minta.at(-1)[1], { highlight: 'this_week', cursor: 'k-lama' });
  });

  it('tanggal sesudah hari ini yang diketik atau datang dari alamat tidak dikirim', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-17T03:00:00Z') });
    const ubah = [];
    let pohon;
    const layar = renderDangkal(() => {
      pohon = m.saring.default({ saringan: { waktu: '', tanggal: '', bulan: '', semester: '', cari: '' }, hariIni: '2026-12-17', onUbah: (x) => ubah.push(x) });
      return pohon;
    });
    const bidang = () => cariSemua(pohon, (e) => e.props?.id === 'riw-tanggal')[0];
    bidang().props.onChange(new Date(2026, 11, 18));
    layar.render();
    assert.deepEqual(ubah, []);
    assert.equal(bidang().props.value.getDate(), 18);
    bidang().props.onChange(new Date(2026, 11, 17));
    assert.deepEqual(ubah, [{ tanggal: '2026-12-17' }]);

    const r = daftarHidup(() => ({ meta: { has_more: false }, data: [] }), { search: '?tanggal=2026-12-18' });
    await r.muat();
    assert.deepEqual(r.minta.map(([, p]) => p), [{}]);
  });

  it('membuka entri menulis kata pencarian ke alamat daftar, sehingga Back peramban membawanya kembali', async () => {
    const r = daftarHidup(() => ({ meta: { has_more: false }, data: [butir(2, { materi: 'Pecahan' })] }));
    await r.muat();
    r.alat().onUbah({ cari: 'pecahan' });
    r.gambar();
    r.tombol('Buka')[0].props.onClick();
    assert.deepEqual(r.pindah, [{ pathname: RUTE_RIWAYAT, search: '?cari=pecahan' }, '/dashboard/guru-sekolah/isi-absensi?jurnal=u2']);
    assert.deepEqual(r.opsiPindah[0], { replace: true });
  });
});
