// Riwayat jurnal mengajar di portal guru: daftar berpaginasi, buka satu entri untuk mengubah absensi (tanggal jurnal itu)
// dan jurnal memakai layar Isi absensi, serta keterangan bila server belum punya rutenya.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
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

/** `useInfiniteQuery` tiruan yang menjalankan queryFn dan getNextPageParam sungguhan. */
function daftarHidup(jawab) {
  const minta = [];
  const pindah = [];
  const keadaan = { pages: [], error: null };
  let opsi;
  globalThis.__klien = {
    get: async (url, konfig) => {
      minta.push([url, konfig.params]);
      return { data: await jawab(konfig.params) };
    },
  };
  const ambil = async (pageParam) => {
    try {
      keadaan.pages.push(await opsi.queryFn({ pageParam, signal: new AbortController().signal }));
      keadaan.error = null;
    } catch (error) {
      keadaan.error = error;
    }
  };
  const lanjut = () => (keadaan.pages.length ? opsi.getNextPageParam(keadaan.pages.at(-1)) : undefined);
  globalThis.__uji = {
    state: { user: { userId: 7 } }, navigate: (ke) => pindah.push(ke), queryClient: { setQueryData: () => {} },
    useInfiniteQuery: (o) => {
      opsi = o;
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
  return {
    minta, pindah,
    muat: async () => { await ambil(opsi.initialPageParam); layar.render(); },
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
