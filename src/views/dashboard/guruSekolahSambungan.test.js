// Sambungan Dashboard guru: jumlah permintaan tetap, kartu presensi tersembunyi bila fitur mati, keadaan kosong dan galat
// perangkat ajar, hitungan bersama dengan halaman Perangkat Ajar, dan unsur yang belum ada di backend tidak tampil.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { hitungPerangkat } from '../../components/perangkat-ajar/hitunganPerangkat.js';

let m;
before(async () => {
  m = await muatModulUji({ halaman: 'src/views/dashboard/GuruSekolah.jsx' }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: () => Promise.resolve({ data: {} }) };',
      'useSemesterTerpilih$': 'export const useSemesterTerpilih = () => globalThis.__uji.semester;'
        + 'export const labelSemester = (s) => s?.label ?? "";',
      'usePerangkatSaya$': 'export const usePerangkatSaya = (...a) => { globalThis.__uji.panggilan.push(a); return globalThis.__uji.perangkat; };',
      'usePresensiDasbor$': 'export default function usePresensiDasbor(_z, opsi) { globalThis.__uji.presensiDipanggil += 1; globalThis.__uji.opsiPresensi = opsi; return globalThis.__uji.presensi; }',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
    },
  });
});

const SEKARANG = Date.now();
const jam = (j) => new Date(SEKARANG + j * 3600_000).toISOString();
const dok = (kode, lebih = {}) => ({
  id: `d-${kode}`, jenis: { kode, label: kode.toUpperCase() }, status: 'belum_unggah', terkunci: false, kunci_dibuka: null, draf: null,
  deadline: jam(72), ...lebih,
});
const penugasan = (id, dokumen) => ({ id, mapel: { nama: 'Informatika' }, kelas: { nama: `X RPL ${id}` }, dokumen });
const SEMESTER = {
  options: [{ id: 's-1', label: 'Ganjil 2026/2027', is_aktif: true }], semesterId: 's-1', semesterTerpilih: { id: 's-1', label: 'Ganjil 2026/2027', is_aktif: true },
  isArsip: false, isLoading: false, isError: false, error: null, refetch: () => {}, setSemesterId: () => {},
};
const PERANGKAT = (daftar, lebih = {}) => ({
  penugasanList: daftar, lampiranWord: true, finalisasi: true, isLoading: false, isError: false, refetch: () => {}, dataUpdatedAt: 1, ...lebih,
});
const GALAT = (status) => ({ penugasanList: [], isError: true, error: { response: { status, headers: {} } }, errorUpdatedAt: 1, isLoading: false, refetch: () => {}, finalisasi: false, lampiranWord: false });
const PRESENSI = (lebih = {}) => ({ fiturMati: false, hariIni: {}, riwayat: {}, data: {}, zona: 'Asia/Jakarta', ...lebih });
const AGENDA = { isPending: false, isError: false, data: [], refetch: () => {} };
const JADWAL = { isPending: false, isError: false, data: { data: [] }, refetch: () => {} };

function render({ perangkat, semester = SEMESTER, presensi = PRESENSI() }) {
  globalThis.__uji = {
    perangkat, semester, presensi, agenda: AGENDA, panggilan: [], kueri: [], presensiDipanggil: 0,
    useQuery: (o) => {
      globalThis.__uji.kueri.push(o.queryKey);
      return o.queryKey[0] === 'guru-jadwal-hari-ini' ? JADWAL : AGENDA;
    },
    state: { user: { userId: 7, name: 'Sri Wahyuni', timezone_sekolah: 'Asia/Jakarta' } }, navigate: (...a) => { globalThis.__uji.tujuan = a; },
  };
  let pohon;
  const dangkal = renderDangkal(() => { pohon = m.halaman.default(); return pohon; });
  const cari = (nama) => cariSemua(pohon, (_e, n) => n === nama)[0]?.props;
  return { pohon: () => pohon, cari, dangkal, uji: globalThis.__uji };
}

describe('Dashboard guru: keadaan layar', () => {
  it('data ada: kartu perangkat ajar memakai hitungan bersama (sama dengan halaman Perangkat Ajar)', () => {
    const daftar = [penugasan(1, [dok('cp', { status: 'disetujui' }), dok('tp', { terkunci: true })]), penugasan(2, [dok('cp', { status: 'menunggu_validasi' }), dok('tp')])];
    const r = render({ perangkat: PERANGKAT(daftar) });
    const kartu = r.cari('KartuPerangkatSaya');
    assert.deepEqual(kartu.hitungan.jumlah, hitungPerangkat(daftar, new Date()).jumlah);
    assert.equal(kartu.hitungan.jumlah.belum_unggah, 2);
    assert.ok(r.cari('KartuTenggat'));
    assert.ok(r.cari('KartuPersetujuan'));
    assert.ok(r.cari('KartuTindak'));
    assert.ok(r.cari('KartuPresensiDasbor'));
    assert.ok(r.cari('KartuAgendaDasbor'));
    assert.deepEqual(r.uji.opsiPresensi, { sebagaiKartu: true });
  });

  it('jadwal hari ini berada di kolom yang sama, di atas agenda, juga saat presensi mati', () => {
    for (const presensi of [PRESENSI(), PRESENSI({ fiturMati: true })]) {
      const r = render({ perangkat: PERANGKAT([]), presensi });
      const kolom = cariSemua(r.pohon(), (e) => typeof e.props?.className === 'string' && e.props.className.startsWith('gr-col'))
        .find((e) => cariSemua(e, (_x, n) => n === 'KartuAgendaDasbor').length);
      const isi = cariSemua(kolom, (_e, n) => n === 'KartuJadwalDasbor' || n === 'KartuAgendaDasbor').map((e) => e.type.name);
      assert.deepEqual(isi, ['KartuJadwalDasbor', 'KartuAgendaDasbor']);
      assert.equal(r.cari('KartuJadwalDasbor').jadwal, JADWAL);
    }
  });

  it('403 tanpa penugasan: keadaan kosong, tanpa kartu angka; presensi dan agenda tetap ada', () => {
    const r = render({ perangkat: GALAT(403) });
    assert.equal(r.cari('Kosong').judul, 'Belum ada perangkat ajar');
    assert.equal(r.cari('KartuPerangkatSaya'), undefined);
    assert.ok(r.cari('KartuPresensiDasbor'));
    assert.ok(r.cari('KartuAgendaDasbor'));
  });

  it('429: galat dengan tombol coba lagi dan hitung mundur', () => {
    const p = GALAT(429); p.error.response.headers = { 'retry-after': '7' };
    const r = render({ perangkat: p });
    assert.match(r.cari('GalatKp').pesan, /7 detik/);
    assert.equal(r.cari('GalatKp').ulangDikunci, 7);
    r.dangkal.bongkar();
  });

  it('503: galat layanan sibuk', () => {
    const r = render({ perangkat: GALAT(503) });
    assert.match(r.cari('GalatKp').judul, /belum bisa dimuat/);
    r.dangkal.bongkar();
  });

  it('tanpa penugasan: keadaan kosong', () => {
    const r = render({ perangkat: PERANGKAT([]) });
    assert.equal(r.cari('Kosong').judul, 'Belum ada penugasan mengajar');
  });

  it('libur semester (daftar semester kosong): keadaan kosong, tanpa permintaan perangkat ajar lanjutan yang bergantung baris', () => {
    const r = render({ perangkat: PERANGKAT([]), semester: { ...SEMESTER, options: [], semesterId: null, semesterTerpilih: undefined } });
    assert.equal(r.cari('Kosong').judul, 'Belum ada semester aktif');
  });

  it('fitur presensi mati: kartu presensi disembunyikan sepenuhnya, agenda tetap', () => {
    const r = render({ perangkat: PERANGKAT([penugasan(1, [dok('cp')])]), presensi: PRESENSI({ fiturMati: true }) });
    assert.equal(r.cari('KartuPresensiDasbor'), undefined);
    assert.ok(r.cari('KartuAgendaDasbor'));
  });
});

describe('Dashboard guru: jumlah permintaan tetap', () => {
  it('satu pemanggilan sumber perangkat ajar, satu presensi, satu agenda, satu jadwal, berapa pun jumlah baris', () => {
    const kecil = render({ perangkat: PERANGKAT([penugasan(1, [dok('cp')])]) });
    const besar = render({ perangkat: PERANGKAT(Array.from({ length: 12 }, (_, i) => penugasan(i + 1, ['cp', 'tp', 'atp', 'kktp', 'promes', 'prota', 'silabus', 'modul'].map((k) => dok(k))))) });
    assert.equal(kecil.uji.panggilan.length, 1);
    assert.equal(besar.uji.panggilan.length, 1);
    assert.equal(kecil.uji.presensiDipanggil, besar.uji.presensiDipanggil);
    assert.equal(kecil.uji.kueri.length, besar.uji.kueri.length);
    assert.equal(besar.uji.kueri.length, 2);
  });

  it('unggah dari daftar tindakan membuka dialog dengan draf sesuai kemampuan server', () => {
    const p = penugasan(1, [dok('cp')]);
    const r = render({ perangkat: PERANGKAT([p]) });
    r.cari('KartuTindak').onUnggah(p, p.dokumen[0]);
    r.dangkal.render();
    assert.equal(r.cari('UnggahPerangkatAjarDialog').draf, true);
    const r2 = render({ perangkat: PERANGKAT([p], { finalisasi: false }) });
    r2.cari('KartuTindak').onUnggah(p, p.dokumen[0]);
    r2.dangkal.render();
    assert.equal(r2.cari('UnggahPerangkatAjarDialog').draf, false);
  });
});

describe('Dashboard guru: yang belum ada di backend tidak tampil', () => {
  const AKAR = fileURLToPath(new URL('../../', import.meta.url));
  const berkas = [
    'views/dashboard/GuruSekolah.jsx',
    'apps/guru-sekolah/dasbor/KartuPerangkatDasbor.jsx',
    'apps/guru-sekolah/dasbor/KartuPresensiDasbor.jsx',
    'apps/guru-sekolah/dasbor/KartuAgendaDasbor.jsx',
    'apps/guru-sekolah/dasbor/KartuJadwalDasbor.jsx',
    'apps/guru-sekolah/dasbor/jadwalDasbor.js',
    'apps/guru-sekolah/dasbor/presensiDasbor.js',
    'apps/guru-sekolah/dasbor/ringkasDasbor.js',
    'apps/guru-sekolah/dasbor/agendaDasbor.js',
  ];
  const tanpaKomentar = (b) => readFileSync(`${AKAR}${b}`, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

  it('tanpa Scan QR atau jendela jam tetap', () => {
    berkas.forEach((b) => assert.doesNotMatch(tanpaKomentar(b), /Scan QR|05\.30|23\.59/i, b));
  });

  it('teks tampil tanpa kata Anda dan tanpa em dash', () => {
    berkas.forEach((b) => assert.doesNotMatch(tanpaKomentar(b), /\bAnda\b|—/, b));
  });

  it('kartu angka tidak meminta data sendiri (tanpa permintaan per baris)', () => {
    ['KartuPerangkatDasbor', 'KartuAgendaDasbor', 'KartuJadwalDasbor'].forEach((n) => {
      assert.doesNotMatch(readFileSync(`${AKAR}apps/guru-sekolah/dasbor/${n}.jsx`, 'utf8'), /useQuery|axios|useMutation/, n);
    });
  });
});
