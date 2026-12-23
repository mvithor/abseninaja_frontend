// Layar Jadwal Konseling BK: murid dari state router, tombol Hari ini pada tanggal sekolah, galat bukan data kosong, aksi
// cepat terhadap data basi (409) dan penjaga sesi, rincian mengikuti salinan terbaru, dan sesi berjam sama berdampingan.
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { formatTanggalYMD } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

const TZ_ASLI = process.env.TZ;
after(() => { if (TZ_ASLI === undefined) delete process.env.TZ; else process.env.TZ = TZ_ASLI; });
// Jakarta 22.30 (12 Des), Makassar 23.30 (12 Des), Jayapura 00.30 (13 Des).
const SAAT = Date.UTC(2026, 11, 12, 15, 30, 0);
const ID_MURID = '3f2b1c9a-1111-4222-8333-444455556666';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/guru-bk/jadwal/JadwalKonselingPage.jsx',
    rincian: 'src/apps/guru-bk/jadwal/JadwalDetailDialog.jsx',
    kalender: 'src/apps/guru-bk/jadwal/KalenderBk.jsx',
    rel: 'src/apps/guru-bk/jadwal/RelJadwal.jsx',
    bilah: 'src/apps/guru-bk/jadwal/BilahJadwal.jsx',
    cache: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `export default {
        get: (...a) => globalThis.__klien.get(...a), patch: (...a) => globalThis.__klien.patch(...a),
      };`,
      '(^|/)useKonteksBk$': 'export const useKonteksBk = () => ({ data: { id: "bk-a", is_koordinator: false } });',
      '(^|/)useSchoolTimezone$': "export const useSchoolTimezone = () => globalThis.__uji.zona || 'Asia/Jakarta';",
    },
  });
});

const sesi = (id, kode = 'terjadwal', lain = {}) => ({
  id, tanggal: '2026-12-10', jam_mulai: '09:00', jam_selesai: '09:45', status: { kode }, siswa: [{ id: 'm', nama: 'Murid Uji' }],
  bisa_ubah: true, ...lain,
});

let dibuang;
let jalan;
let pindah;
let kueri; // { kalender, agenda } jawaban useQuery tiruan

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: SAAT });
  process.env.TZ = 'Asia/Jakarta';
  dibuang = [];
  pindah = [];
  jalan = null;
  kueri = { kalender: { data: [] }, agenda: { data: [] } };
  globalThis.__klien = { get: async () => ({ data: {} }), patch: async () => ({ data: {} }) };
  globalThis.__uji = {
    state: { user: {} },
    navigate: (...a) => pindah.push(a),
    queryClient: { invalidateQueries: ({ queryKey }) => dibuang.push(queryKey[0]) },
    useQuery: ({ queryKey }) => {
      if (queryKey[0] === 'bk-pemetaan-siswa-detail') return { data: queryKey[1] ? kueri.murid : undefined };
      if (queryKey[0] !== 'bk-jadwal') return { data: undefined };
      const agenda = queryKey[1].tanggal_mulai === queryKey[1].tanggal_selesai;
      return { isError: false, refetch() {}, ...kueri[agenda ? 'agenda' : 'kalender'] };
    },
    useMutation: (opsi) => ({
      mutate: (isi) => { jalan = new MutationObserver(new QueryClient(), opsi).mutate(isi).catch(() => {}); },
      isPending: false,
    }),
  };
});

const buka = (location) => {
  globalThis.__uji.location = location || { pathname: '/dashboard/guru-bk/jadwal', search: '', state: null };
  return renderDangkal(m.halaman.default);
};
const ambil = (h, nama) => cariNama(h.render(), nama);
const galat409 = (msg) => { throw Object.assign(new Error(msg), { response: { status: 409, data: { msg } } }); };

describe('murid dari state router', () => {
  it('membuka form jadwal baru untuk murid itu lalu membuang state', () => {
    kueri.murid = { id: ID_MURID, nama: 'Ani', kelas: { nama: 'X-1' } };
    const h = buka({ pathname: '/dashboard/guru-bk/jadwal', search: '', state: { muridTerpilih: { id: ID_MURID } } });
    assert.deepEqual(ambil(h, 'JadwalFormDialog')?.props.awal, { siswa: [{ id: ID_MURID, nama: 'Ani', kelas: { nama: 'X-1' } }] });
    assert.deepEqual(pindah, [['/dashboard/guru-bk/jadwal', { replace: true, state: null }]]);
  });

  it('nama dari state tidak dipakai sebelum server menjawab; id tidak sah atau tanpa state: layar biasa', () => {
    const tunggu = buka({ pathname: '/j', search: '', state: { muridTerpilih: { id: ID_MURID, nama: 'Ani', kelas: 'X-1' } } });
    assert.deepEqual(ambil(tunggu, 'JadwalFormDialog').props.awal.siswa, []);
    assert.equal(ambil(buka({ pathname: '/j', search: '', state: { muridTerpilih: { id: 'x' } } }), 'JadwalFormDialog'), null);
    pindah = [];
    assert.equal(ambil(buka(), 'JadwalFormDialog'), null);
    assert.deepEqual(pindah, []);
  });
});

describe('tombol Hari ini', () => {
  for (const [peramban, sekolah, harap] of [['Asia/Makassar', 'Asia/Jayapura', '2026-12-13'], ['Asia/Jayapura', 'Asia/Jakarta', '2026-12-12']]) {
    it(`peramban ${peramban}, sekolah ${sekolah}: ${harap}`, () => {
      process.env.TZ = peramban;
      globalThis.__uji.zona = sekolah;
      const h = buka();
      ambil(h, 'BilahJadwal').props.onGeser(1);
      ambil(h, 'BilahJadwal').props.onHariIni('hari');
      assert.equal(formatTanggalYMD(ambil(h, 'KalenderBk').props.tanggal), harap);
    });
  }
});

describe('galat dan memuat bukan data kosong', () => {
  it('gagal dimuat: tanpa kalender kosong, tanpa angka nol, ada coba lagi di kalender dan agenda', () => {
    let diulang = 0;
    kueri = { kalender: { data: undefined, isError: true, refetch: () => { diulang += 1; } }, agenda: { data: undefined, isError: true } };
    const h = buka();
    assert.equal(ambil(h, 'KalenderBk'), null);
    assert.equal(ambil(h, 'BilahJadwal').props.hitungStatus, null);
    assert.equal(ambil(h, 'RelJadwal').props.galat, true);
    const panel = ambil(h, 'KeadaanKosongBk');
    assert.equal(panel.props.judul, 'Jadwal gagal dimuat');
    panel.props.onAksi();
    assert.equal(diulang, 1);
  });

  it('memuat: kerangka, bukan kalender kosong; berhasil: kalender dan angka', () => {
    kueri = { kalender: { data: undefined }, agenda: { data: undefined } };
    const h = buka();
    assert.equal(ambil(h, 'KalenderBk'), null);
    assert.ok(ambil(h, 'Skeleton'));
    assert.equal(ambil(h, 'RelJadwal').props.memuat, true);
    kueri = { kalender: { data: [] }, agenda: { data: [] } };
    assert.ok(ambil(h, 'KalenderBk'));
    assert.deepEqual(ambil(h, 'BilahJadwal').props.hitungStatus, {});
    assert.equal(ambil(h, 'RelJadwal').props.memuat, false);
  });

  it('rel agenda yang gagal tidak menyebut "0 sesi"; bilah tanpa hitungan tidak menyebut angka', () => {
    const rel = renderDangkal(m.rel.default, { agendaHariIni: [], hariIni: '2026-12-12', galat: true, onMuatUlang() {} }).render();
    const teksRel = cariSemua(rel, () => true).map(teksPohon).join('|');
    assert.match(teksRel, /Agenda hari ini gagal dimuat/);
    assert.doesNotMatch(teksRel, /0 sesi|Tidak ada sesi berikutnya/);
    const bilah = renderDangkal(m.bilah.default, {
      lingkup: 'saya', hitungStatus: null, onStatus() {}, tanggal: new Date(2026, 11, 12), tampilan: 'minggu', onGeser() {}, onHariIni() {},
    }).render();
    const label = cariSemua(bilah, (el) => el.props['aria-pressed'] !== undefined).map((el) => el.props['aria-label']);
    assert.ok(label.length > 0);
    label.forEach((teks) => assert.doesNotMatch(teks, /sesi/));
  });
});

describe('aksi status pada data basi', () => {
  it('Tidak hadir ditolak 409: pesan server tampil dan jadwal dimuat ulang', async () => {
    globalThis.__klien.patch = async () => galat409('Jadwal sudah selesai');
    const h = buka();
    ambil(h, 'RelJadwal').props.onTidakHadir(sesi('j1'));
    await jalan;
    assert.equal(ambil(h, 'Alerts').props.error, 'Jadwal sudah selesai');
    assert.deepEqual(dibuang, ['bk-jadwal']);
  });

  it('jawaban Tidak hadir sesudah sesi berganti tidak menulis apa pun', async () => {
    globalThis.__klien.patch = async () => { m.cache.naikkanGenerasiSesi(); return { data: { msg: 'ok' } }; };
    const h = buka();
    ambil(h, 'RelJadwal').props.onTidakHadir(sesi('j1'));
    await jalan;
    assert.ok(!ambil(h, 'Alerts').props.success);
    assert.deepEqual(dibuang, []);
  });

  it('rincian terbuka mengikuti salinan terbaru sesudah dimuat ulang', () => {
    kueri.agenda = { data: [sesi('j1')] };
    const h = buka();
    ambil(h, 'RelJadwal').props.onPilihSesi(kueri.agenda.data[0]);
    assert.equal(ambil(h, 'JadwalDetailDialog').props.jadwal.status.kode, 'terjadwal');
    kueri.agenda = { data: [sesi('j1', 'selesai')] };
    assert.equal(ambil(h, 'JadwalDetailDialog').props.jadwal.status.kode, 'selesai');
  });

  it('dialog rincian: aksi sesudah sesi berganti tidak menutup atau menulis pesan', async () => {
    globalThis.__klien.patch = async () => { m.cache.naikkanGenerasiSesi(); return { data: { msg: 'ok' } }; };
    const efek = [];
    const d = renderDangkal(m.rincian.default, {
      jadwal: sesi('j1'), onClose: () => efek.push('tutup'), onUbah() {}, onPesan: () => efek.push('pesan'), onLihatCatatan() {},
    });
    const tombol = cariSemua(d.render(), (el) => el.props.color === 'error' && el.props.onClick)[0];
    tombol.props.onClick();
    await jalan;
    assert.deepEqual(efek, []);
    assert.deepEqual(dibuang, []);
  });
});

describe('kalender: sesi bertumpang tindih', () => {
  const kotak = (jadwalList) => {
    const pohon = renderDangkal(m.kalender.default, {
      jadwalList, tampilan: 'hari', tanggal: new Date(2026, 11, 10, 12), hariIni: '2026-12-01', onPilihSesi() {}, onPilihSlot() {}, onPilihHari() {},
    }).render();
    return cariSemua(pohon, (el) => String(el.props['aria-label'] || '').endsWith('Buka rincian')).map((el) => el.props.sx);
  };

  it('dua sesi berjam sama tidak saling menutup', () => {
    const [a, b] = kotak([sesi('j1'), sesi('j2')]);
    assert.equal(a.width, 'calc(50% - 4px)');
    assert.equal(b.width, 'calc(50% - 4px)');
    assert.deepEqual([a.left, b.left], ['calc(0% + 2px)', 'calc(50% + 2px)']);
  });

  it('sesi tunggal tetap selebar kolom seperti semula', () => {
    const [a] = kotak([sesi('j1')]);
    assert.deepEqual([a.left, a.right, a.width], [4, 4, undefined]);
  });
});
