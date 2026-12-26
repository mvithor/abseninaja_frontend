// Layar Jadwal Konseling BK: murid dari state router, pintasan Hari ini pada tanggal sekolah, galat bukan data kosong, aksi
// cepat terhadap data basi (409) dan penjaga sesi, rincian mengikuti salinan terbaru, akses pemilik, dan sesi berjam sama
// berdampingan.
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

const TZ_ASLI = process.env.TZ;
after(() => { if (TZ_ASLI === undefined) delete process.env.TZ; else process.env.TZ = TZ_ASLI; });
// Sabtu 12 Des 2026. Jakarta 22.30 (12 Des), Makassar 23.30 (12 Des), Jayapura 00.30 (13 Des).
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
      '(^|/)useKonteksBk$': 'export const useKonteksBk = () => ({ data: globalThis.__uji.konteksBk || { id: "bk-a", is_koordinator: false } });',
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
let diminta; // parameter kueri jadwal yang aktif
let kueri; // jawaban useQuery tiruan menurut peran kueri

const peranKueri = (p) => {
  if (p.status) return 'perlu';
  if (p.lingkup === 'semua') return 'semua';
  return p.tanggal_mulai === p.tanggal_selesai ? 'agenda' : 'kalender';
};

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: SAAT });
  process.env.TZ = 'Asia/Jakarta';
  dibuang = [];
  pindah = [];
  diminta = [];
  jalan = null;
  kueri = { kalender: { data: [] }, agenda: { data: [] }, perlu: { data: [] }, semua: { data: undefined } };
  globalThis.__klien = { get: async () => ({ data: {} }), patch: async () => ({ data: {} }) };
  globalThis.__uji = {
    state: { user: {} },
    navigate: (...a) => pindah.push(a),
    queryClient: { invalidateQueries: ({ queryKey }) => dibuang.push(queryKey[0]) },
    useQuery: ({ queryKey, enabled }) => {
      if (queryKey[0] === 'bk-pemetaan-siswa-detail') return { data: queryKey[1] ? kueri.murid : undefined };
      // Rincian jadwal: server yang sama menjawab GET /jadwal/:id.
      if (queryKey[0] === 'bk-jadwal-detail') {
        const semua = [kueri.kalender, kueri.agenda, kueri.perlu].flatMap((k) => k?.data || []);
        return { data: semua.find((j) => j.id === queryKey[1]), refetch() {} };
      }
      if (queryKey[0] !== 'bk-jadwal') return { data: undefined };
      if (enabled === false) return { data: undefined };
      diminta.push(queryKey[1]);
      return { isError: false, refetch() {}, ...kueri[peranKueri(queryKey[1])] };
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
// Teks termasuk yang dikirim lewat prop `pesan` dan `keterangan` ke komponen lokal.
const teksDalam = (pohon) => cariSemua(pohon, () => true)
  .map((el) => `${teksPohon(el)} ${el.props.pesan || ''} ${teksPohon(el.props.keterangan)}`).join('|');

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

describe('pintasan Hari ini', () => {
  for (const [peramban, sekolah, harap] of [['Asia/Makassar', 'Asia/Jayapura', '2026-12-13'], ['Asia/Jayapura', 'Asia/Jakarta', '2026-12-12']]) {
    it(`peramban ${peramban}, sekolah ${sekolah}: ${harap}`, () => {
      process.env.TZ = peramban;
      globalThis.__uji.zona = sekolah;
      const h = buka();
      const bilah = renderDangkal(m.bilah.default, ambil(h, 'BilahJadwal').props).render();
      const pemilih = cariNama(bilah, 'PemilihRentangBk');
      assert.equal(pemilih.props.hariIni, harap);
      const pintasan = pemilih.props.pintasan.find((p) => p.label === 'Hari ini');
      pemilih.props.onPilih(pintasan.dari, pintasan.sampai, pintasan.kunci);
      const { dari, sampai, tampilan } = ambil(h, 'BilahJadwal').props;
      assert.deepEqual([dari, sampai, tampilan], [harap, harap, 'hari']);
    });
  }
});

describe('galat dan memuat bukan data kosong', () => {
  it('gagal dimuat: tanpa kalender kosong, tanpa angka nol, ada coba lagi di kalender dan agenda', () => {
    let diulang = 0;
    kueri = {
      kalender: { data: undefined, isError: true, refetch: () => { diulang += 1; } },
      agenda: { data: undefined, isError: true },
      perlu: { data: undefined, isError: true },
    };
    const h = buka();
    assert.equal(ambil(h, 'KalenderBk'), null);
    assert.equal(ambil(h, 'KosongJadwal'), null);
    assert.equal(ambil(h, 'Skeleton'), null);
    assert.equal(ambil(h, 'BilahJadwal').props.hitungStatus, null);
    assert.equal(ambil(h, 'RelJadwal').props.galat, true);
    assert.equal(ambil(h, 'RelJadwal').props.galatPerlu, true);
    assert.equal(ambil(h, 'RelJadwal').props.perluHasil, null);
    const panel = ambil(h, 'BilahGalatBk');
    assert.equal(panel.props.judul, 'Jadwal belum bisa dimuat');
    panel.props.onCobaLagi();
    assert.equal(diulang, 1);
  });

  it('memuat: kerangka, bukan kalender atau kartu kosong; berhasil: kartu kosong atau kalender dan angka', () => {
    kueri = { kalender: { data: undefined }, agenda: { data: undefined }, perlu: { data: undefined } };
    const h = buka();
    assert.equal(ambil(h, 'KalenderBk'), null);
    assert.equal(ambil(h, 'KosongJadwal'), null);
    assert.ok(ambil(h, 'Skeleton'));
    assert.equal(ambil(h, 'RelJadwal').props.memuat, true);
    kueri = { kalender: { data: [] }, agenda: { data: [] }, perlu: { data: [] } };
    assert.equal(ambil(h, 'KosongJadwal').props.judul, 'Belum ada jadwal konseling');
    assert.deepEqual(ambil(h, 'BilahJadwal').props.hitungStatus, {});
    assert.equal(ambil(h, 'RelJadwal').props.memuat, false);
    kueri.kalender = { data: [sesi('j1')] };
    assert.ok(ambil(h, 'KalenderBk'));
    assert.equal(ambil(h, 'KosongJadwal'), null);
    assert.deepEqual(ambil(h, 'BilahJadwal').props.hitungStatus, { terjadwal: 1 });
  });

  it('salinan rentang sebelumnya yang tidak beririsan tidak disebut kosong', () => {
    kueri.kalender = { data: [sesi('j0', 'terjadwal', { tanggal: '2026-11-02' })], isPlaceholderData: true };
    const h = buka();
    assert.equal(ambil(h, 'KosongJadwal'), null);
    assert.ok(ambil(h, 'Skeleton'));
  });

  it('rel agenda yang gagal tidak menyebut "0 sesi"; bilah tanpa hitungan tidak menyebut angka', () => {
    const rel = renderDangkal(m.rel.default, { agendaHariIni: [], hariIni: '2026-12-12', galat: true, onMuatUlang() {} }).render();
    const teksRel = teksDalam(rel);
    assert.match(teksRel, /Agenda hari ini gagal dimuat/);
    assert.doesNotMatch(teksRel, /0 sesi|Tidak ada sesi berikutnya|Semua jadwal sudah diberi hasil/);
    const bilah = renderDangkal(m.bilah.default, {
      lingkup: 'saya', hitungStatus: null, onStatus() {}, dari: '2026-12-07', sampai: '2026-12-13', hariIni: '2026-12-12',
      tampilan: 'minggu', onRentang() {}, onTampilan() {}, onLingkup() {},
    }).render();
    const label = cariSemua(bilah, (el) => el.props['aria-pressed'] !== undefined).map((el) => el.props['aria-label']);
    assert.ok(label.length > 0);
    label.forEach((teks) => assert.doesNotMatch(teks, /sesi/));
  });
});

describe('jumlah permintaan dan lingkup', () => {
  it('jadwal tidak diminta per baris: tiga kueri, apa pun jumlah sesinya', () => {
    kueri.kalender = { data: Array.from({ length: 40 }, (_, i) => sesi(`j${i}`)) };
    kueri.perlu = { data: kueri.kalender.data };
    buka().render();
    assert.deepEqual([...new Set(diminta.map(peranKueri))].sort(), ['agenda', 'kalender', 'perlu']);
    assert.equal(new Set(diminta.map((p) => JSON.stringify(p))).size, 3);
    diminta.forEach((p) => assert.equal(p.lingkup, 'saya', 'bukan koordinator: hanya jadwal sendiri'));
  });

  it('koordinator tanpa jadwal sendiri: satu kueri tambahan lalu menawarkan Semua BK', () => {
    globalThis.__uji.konteksBk = { id: 'bk-a', is_koordinator: true };
    kueri.semua = { data: [sesi('x', 'terjadwal', { bisa_ubah: false })] };
    const h = buka();
    const kartu = ambil(h, 'KosongJadwal');
    assert.equal(kartu.props.judul, 'Belum ada jadwal sendiri pada rentang ini');
    assert.match(kartu.props.deskripsi, /Guru BK lain punya 1 jadwal/);
    kartu.props.aksi.find((a) => a.label === 'Lihat Semua BK').onClick();
    assert.equal(ambil(h, 'BilahJadwal').props.lingkup, 'semua');
  });
});

describe('aksi status pada data basi', () => {
  it('Tidak hadir ditolak 409: pesan server tampil dan jadwal dimuat ulang', async () => {
    globalThis.__klien.patch = async () => galat409('Jadwal sudah selesai');
    const h = buka();
    ambil(h, 'RelJadwal').props.onHasil(sesi('j1'), 'tidak_hadir');
    await jalan;
    const { jenis, teks } = ambil(h, 'KabarToast').props.kabar;
    assert.deepEqual([jenis, teks], ['galat', 'Jadwal sudah selesai']);
    assert.deepEqual(dibuang, ['bk-jadwal']);
  });

  it('hasil cepat mengirim satu PATCH status lalu memberi kabar', async () => {
    const kiriman = [];
    globalThis.__klien.patch = async (...a) => { kiriman.push(a); return { data: {} }; };
    const h = buka();
    ambil(h, 'RelJadwal').props.onHasil(sesi('j1'), 'selesai');
    await jalan;
    assert.equal(kiriman.length, 1);
    assert.match(kiriman[0][0], /\/jadwal\/j1$/);
    assert.deepEqual(kiriman[0][1], { status: 'selesai' });
    assert.equal(ambil(h, 'KabarToast').props.kabar.judul, 'Ditandai selesai');
    assert.deepEqual(dibuang, ['bk-jadwal', 'bk-jadwal-detail']);
  });

  it('jawaban Tidak hadir sesudah sesi berganti tidak menulis apa pun', async () => {
    globalThis.__klien.patch = async () => { m.cache.naikkanGenerasiSesi(); return { data: { msg: 'ok' } }; };
    const h = buka();
    ambil(h, 'RelJadwal').props.onHasil(sesi('j1'), 'tidak_hadir');
    await jalan;
    assert.equal(ambil(h, 'KabarToast').props.kabar, null);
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
});

const pasangRincian = (jadwal, efek = []) => renderDangkal(m.rincian.default, {
  jadwal, onClose: () => efek.push('tutup'), onUbah() {}, onPesan: () => efek.push('pesan'), onLihatCatatan() {},
});
const tombol = (d, teks) => cariSemua(d.render(), (el) => el.props.onClick && teksPohon(el) === teks)[0] ?? null;

describe('dialog rincian', () => {
  it('aksi menutup dialog dan memberi kabar; sesudah sesi berganti tidak menulis apa pun', async () => {
    const efek = [];
    tombol(pasangRincian(sesi('j1'), efek), 'Tidak hadir').props.onClick();
    await jalan;
    assert.deepEqual(efek, ['pesan', 'tutup']);
    efek.length = 0;
    dibuang = [];
    jalan = null;
    globalThis.__klien.patch = async () => { m.cache.naikkanGenerasiSesi(); return { data: { msg: 'ok' } }; };
    tombol(pasangRincian(sesi('j1'), efek), 'Tidak hadir').props.onClick();
    assert.ok(jalan, 'mutasi benar-benar berjalan');
    await jalan;
    assert.deepEqual(efek, []);
    assert.deepEqual(dibuang, []);
  });

  it('jadwal milik guru BK lain: tanpa satu pun aksi ubah', () => {
    const d = pasangRincian(sesi('j1', 'terjadwal', { bisa_ubah: false, bk: { nama: 'Guru Lain' } }));
    for (const teks of ['Tandai selesai', 'Tidak hadir', 'Ubah jadwal', 'Batalkan jadwal', 'Catat hasil', 'Kembalikan ke Terjadwal']) {
      assert.equal(tombol(d, teks), null, teks);
    }
    assert.match(cariSemua(d.render(), () => true).map(teksPohon).join('|'), /Hanya pemilik yang dapat mengubahnya/);
  });

  it('jadwal yang jurnalnya sudah ada tidak bisa dikembalikan atau dicatat ulang', () => {
    const d = pasangRincian(sesi('j1', 'selesai', { jurnal_id: 'jr1' }));
    assert.equal(tombol(d, 'Kembalikan ke Terjadwal'), null);
    assert.equal(tombol(d, 'Catat hasil'), null);
    assert.ok(tombol(d, 'Lihat catatan'));
    assert.ok(tombol(pasangRincian(sesi('j1', 'dibatalkan')), 'Kembalikan ke Terjadwal'));
  });

  it('sesi selesai yang catatannya sudah dihapus bisa dicatat ulang', () => {
    pindah = [];
    tombol(pasangRincian(sesi('j1', 'selesai', { jurnal_id: null })), 'Catat hasil').props.onClick();
    assert.deepEqual(pindah, [['/dashboard/guru-bk/jurnal/tambah?jadwal=j1']]);
    for (const kode of ['tidak_hadir', 'dibatalkan']) {
      assert.equal(tombol(pasangRincian(sesi('j1', kode, { jurnal_id: null })), 'Catat hasil'), null, kode);
    }
  });
});

describe('kalender: sesi bertumpang tindih', () => {
  const kotak = (jadwalList) => {
    const pohon = renderDangkal(m.kalender.default, {
      jadwalList, tampilan: 'hari', dari: '2026-12-10', sampai: '2026-12-10', hariIni: '2026-12-01', onPilihSesi() {}, onPilihSlot() {}, onPilihHari() {},
    }).render();
    return cariSemua(pohon, (el) => / sampai /.test(el.props['aria-label'] || '')).map((el) => el.props.sx);
  };

  it('dua sesi berjam sama tidak saling menutup', () => {
    const [a, b] = kotak([sesi('j1'), sesi('j2')]);
    assert.equal(a.width, 'calc(50% - 4px)');
    assert.equal(b.width, 'calc(50% - 4px)');
    assert.deepEqual([a.left, b.left], ['calc(0% + 2px)', 'calc(50% + 2px)']);
  });

  it('sesi tunggal selebar kolom', () => {
    const [a] = kotak([sesi('j1')]);
    assert.deepEqual([a.left, a.width], ['calc(0% + 2px)', 'calc(100% - 4px)']);
  });
});
