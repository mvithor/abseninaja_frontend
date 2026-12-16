// Sambungan halaman Perangkat Ajar guru: keadaan layar (kosong 403, galat 429, arsip), catatan dan tombol Finalisasi,
// draf hanya bila kemampuan ada, dan tidak ada permintaan per baris. Komponen anak tidak dijalankan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cariSemua, muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = { location: { pathname: '/dashboard', search: '' } };
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji({ halaman: 'src/views/apps/guru-sekolah/perangkat-ajar/PerangkatAjarSaya.jsx' }, {
    tiruan: {
      'useSemesterTerpilih$': 'export const useSemesterTerpilih = () => globalThis.__uji.semester;'
        + 'export const labelSemester = (s) => s?.label ?? "";',
      'usePerangkatSaya$': 'export const usePerangkatSaya = (...a) => { globalThis.__uji.panggilan.push(a); return globalThis.__uji.perangkat; };',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
    },
  });
});

const SEKARANG = new Date();
const jam = (jamDepan) => new Date(SEKARANG.getTime() + jamDepan * 3600_000).toISOString();
const dok = (kode, lebih = {}) => ({
  id: `d-${kode}`, jenis: { kode, label: kode.toUpperCase() }, status: 'belum_unggah', terkunci: false, kunci_dibuka: null, draf: null,
  deadline: jam(72), versi_terakhir: 0, ...lebih,
});
const penugasan = (id, dokumen) => ({ id, mapel: { nama: 'Informatika' }, kelas: { nama: `X RPL ${id}` }, dokumen });
const SEMESTER = { options: [{ id: 's-1', label: 'Ganjil 2026/2027', is_aktif: true }], semesterId: 's-1', semesterTerpilih: { id: 's-1', label: 'Ganjil 2026/2027', is_aktif: true }, isArsip: false, isLoading: false, setSemesterId: () => {} };
const BERHASIL = (daftar, lebih = {}) => ({
  penugasanList: daftar, lampiranWord: true, finalisasi: true, isLoading: false, isError: false, refetch: () => {}, dataUpdatedAt: 1, ...lebih,
});

function render({ perangkat, semester = SEMESTER }) {
  globalThis.__uji = {
    perangkat, semester, panggilan: [], queryClient: {}, useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
  let pohon;
  const dangkal = renderDangkal(() => { pohon = m.halaman.default(); return pohon; });
  const cari = (nama) => cariSemua(pohon, (_e, n) => n === nama)[0]?.props;
  return { pohon: () => pohon, cari, dangkal, panggilan: globalThis.__uji.panggilan };
}
const galat = (status, headers = {}) => ({ isError: true, error: { response: { status, headers } }, errorUpdatedAt: 1, penugasanList: [], lampiranWord: false, finalisasi: false, isLoading: false, refetch: () => {} });

describe('PerangkatAjarSaya: keadaan layar', () => {
  it('data ada: matriks, penyaring, dan catatan; satu pemanggilan sumber data', () => {
    const r = render({ perangkat: BERHASIL([penugasan(1, [dok('cp'), dok('tp')]), penugasan(2, [dok('cp'), dok('tp')])]) });
    assert.equal(r.cari('MatriksPerangkat').matriks.kolom.length, 2);
    assert.equal(r.cari('MatriksPerangkat').matriks.baris.length, 2);
    assert.equal(r.cari('ToolbarPerangkat').jumlah.semua, 4);
    assert.deepEqual(r.panggilan.map((a) => a[0]), ['s-1']);
  });

  it('jumlah panggilan sumber data tidak naik mengikuti jumlah baris', () => {
    const kecil = render({ perangkat: BERHASIL([penugasan(1, [dok('cp')])]) });
    const besar = render({ perangkat: BERHASIL(Array.from({ length: 6 }, (_, i) => penugasan(i + 1, ['cp', 'tp', 'atp', 'kktp', 'promes', 'prota', 'silabus', 'modul'].map((k) => dok(k))))) });
    assert.equal(kecil.panggilan.length, besar.panggilan.length);
  });

  it('403: keadaan kosong penugasan, tanpa tombol coba lagi', () => {
    const r = render({ perangkat: galat(403) });
    assert.equal(r.cari('Kosong').judul, 'Belum ada perangkat ajar');
    assert.match(r.cari('Kosong').teks, /penugasan/);
    assert.equal(r.cari('GalatKp'), undefined);
    assert.equal(r.cari('MatriksPerangkat'), undefined);
  });

  it('429: galat dengan tombol coba lagi dan jeda dari Retry-After', () => {
    const r = render({ perangkat: galat(429, { 'retry-after': '8' }) });
    const g = r.cari('GalatKp');
    assert.match(g.pesan, /8 detik/);
    assert.equal(typeof g.onUlang, 'function');
    assert.equal(g.ulangDikunci, 8);
    r.dangkal.bongkar();
  });

  it('daftar kosong: keadaan kosong, bukan matriks', () => {
    const r = render({ perangkat: BERHASIL([]) });
    assert.equal(r.cari('MatriksPerangkat'), undefined);
    assert.equal(r.cari('Kosong').judul, 'Belum ada penugasan mengajar');
  });

  it('penyaring tanpa hasil: keadaan kosong dengan atur ulang', () => {
    const r = render({ perangkat: BERHASIL([penugasan(1, [dok('cp')])]) });
    r.cari('ToolbarPerangkat').onUbahQ('zzzz');
    r.dangkal.render();
    assert.equal(r.cari('MatriksPerangkat'), undefined);
    assert.equal(r.cari('Kosong').judul, 'Tidak ada perangkat ajar yang cocok');
  });
});

describe('PerangkatAjarSaya: draf dan Finalisasi', () => {
  const dengan = (draf) => [penugasan(1, [dok('cp', { draf: draf ? { versi: 1 } : null }), dok('tp')])];

  it('catatan Finalisasi hanya bila kemampuan ada, draf ada, dan semester aktif', () => {
    const ada = render({ perangkat: BERHASIL(dengan(true)) }).cari('CatatanPerangkat');
    assert.equal(ada.bisaFinalisasi, true);
    assert.equal(ada.draf, 1);
    assert.equal(render({ perangkat: BERHASIL(dengan(true), { finalisasi: false }) }).cari('CatatanPerangkat').bisaFinalisasi, false);
    const arsip = render({
      perangkat: BERHASIL(dengan(true)),
      semester: { ...SEMESTER, isArsip: true, semesterTerpilih: { id: 's-1', label: 'Genap 2025/2026', is_aktif: false } },
    }).cari('CatatanPerangkat');
    assert.equal(arsip.bisaFinalisasi, false);
    assert.equal(arsip.arsip, true);
  });

  it('dialog unggah menyimpan draf hanya bila server menyatakan kemampuan finalisasi', () => {
    const buka = (finalisasi) => {
      const r = render({ perangkat: BERHASIL(dengan(false), { finalisasi }) });
      r.cari('MatriksPerangkat').onBuka(penugasan(1, []), dok('tp'));
      r.cari('LembarRincian').onUnggah(penugasan(1, []), dok('tp'));
      r.dangkal.render();
      return r.cari('UnggahPerangkatAjarDialog').draf;
    };
    assert.equal(buka(true), true);
    assert.equal(buka(false), false);
  });

  it('membuka sel membuka lembar rincian untuk dokumen itu', () => {
    const p = penugasan(1, [dok('cp')]);
    const r = render({ perangkat: BERHASIL([p]) });
    assert.equal(r.cari('LembarRincian').buka, false);
    r.cari('MatriksPerangkat').onBuka(p, p.dokumen[0]);
    r.dangkal.render();
    assert.equal(r.cari('LembarRincian').buka, true);
    assert.equal(r.cari('LembarRincian').dokumen.id, 'd-cp');
  });
});

describe('PerangkatAjarSaya: yang belum ada di backend tidak ditampilkan', () => {
  const AKAR = fileURLToPath(new URL('../../../../', import.meta.url));
  const berkas = [
    'views/apps/guru-sekolah/perangkat-ajar/PerangkatAjarSaya.jsx',
    'apps/guru-sekolah/perangkat-ajar/CatatanPerangkat.jsx',
    'apps/guru-sekolah/perangkat-ajar/LembarRincian.jsx',
    'apps/guru-sekolah/perangkat-ajar/MatriksPerangkat.jsx',
    'apps/guru-sekolah/perangkat-ajar/DialogMintaBukaKunci.jsx',
  ];

  it('tidak ada tombol Unduh semua', () => {
    berkas.forEach((b) => {
      const isi = readFileSync(`${AKAR}${b}`, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
      assert.doesNotMatch(isi, /Unduh semua/i, b);
    });
  });

  it('komponen daftar dan matriks tidak meminta data sendiri (tanpa permintaan per baris)', () => {
    ['CatatanPerangkat', 'MatriksPerangkat', 'ToolbarPerangkat'].forEach((n) => {
      const isi = readFileSync(`${AKAR}apps/guru-sekolah/perangkat-ajar/${n}.jsx`, 'utf8');
      assert.doesNotMatch(isi, /useQuery|axios|useMutation/, n);
    });
  });

  it('teks tampil tanpa kata Anda dan tanpa em dash', () => {
    [...berkas, 'apps/guru-sekolah/perangkat-ajar/DialogFinalisasi.jsx'].forEach((b) => {
      const isi = readFileSync(`${AKAR}${b}`, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
      assert.doesNotMatch(isi, /\bAnda\b|—/, b);
    });
  });
});
