// Temuan tinjauan K1: libur per kelas, "belum ada yang tercatat" (bukan 0%), persen dan jendela dari server, batang dan
// cincin bernilai nol.
import { before, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { keteranganJumlah, susunDaftarPerhatian, susunPerKelas, susunTren } from '../aturanKepalaSekolah.js';
import { csvPerKelas, csvRingkasan, muridHariIni, susunBatang } from './aturanRingkasan.js';
import { garisMurid, jumlahHari, susunKelas } from './aturanK1.js';

let m;
before(async () => {
  m = await muatModulUji({
    kelas: 'src/apps/kepala-sekolah/ringkasan/KartuKelas.jsx',
    harian: 'src/apps/kepala-sekolah/kehadiran/RingkasanMurid.jsx',
    sebaran: 'src/views/apps/kepala-sekolah/kinerja-guru/SebaranNilai.jsx',
  });
});

const bentang = (n) => {
  if (Array.isArray(n)) return n.map(bentang);
  if (!n?.$$typeof) return n;
  if (typeof n.type === 'function' && !['Kartu', 'Link', 'Ikon'].includes(namaElemen(n))) return bentang(renderDangkal(n.type, n.props).render());
  return { ...n, props: Object.fromEntries(Object.entries(n.props).map(([k, v]) => [k, bentang(v)])) };
};
const gambar = (komponen, props) => {
  globalThis.__uji = { navigate: () => {}, state: { user: {} } };
  return bentang(renderDangkal(komponen, props).render());
};
const teks = (pohon) => cariSemua(pohon, (el) => typeof el.type === 'string').map((el) => teksPohon(el)).join(' | ');

const kelas = (id, ubah = {}) => ({
  kelas_id: id, kelas: `X ${id}`, tingkat_id: 1, tingkat: 'X', libur: false, murid_wajib: 30, hadir: 27, terlambat: 1,
  sakit: 1, izin: 1, tanpa_keterangan: 1, belum_tercatat: 0, ...ubah,
});
const LIBUR = { libur: true, murid_wajib: null, hadir: null, terlambat: null, sakit: null, izin: null, tanpa_keterangan: null, belum_tercatat: null };
// Contoh nyata 15 Des pukul 03.00.
const BELUM_ADA = { murid_wajib: 6, hadir: 0, terlambat: 0, sakit: 0, izin: 0, tanpa_keterangan: 0, belum_tercatat: 6, persen: 0 };
const perKelas = (data, sifat = 'MASUK_KBM') => susunPerKelas({ data, meta: { sifat_hari: sifat } });

describe('1. libur per kelas', () => {
  it('kelas libur di hari masuk ditandai libur, tidak dihitung "tanpa data"', () => {
    const k = susunKelas(perKelas([kelas(1), kelas(2, LIBUR)]).baris);
    assert.deepEqual(k.semua.map((b) => b.libur), [false, true]);
    assert.deepEqual([k.donat.tanpa, k.donat.libur], [0, 1]);
    const j = jumlahHari(k.semua);
    assert.deepEqual([j.wajib, j.tanpa, j.libur], [30, 0, 1]);
  });
  it('kelas yang masuk di hari libur sekolah tetap ada; hari penuh libur hanya bila tidak satu pun masuk', () => {
    const campur = perKelas([kelas(1), kelas(2, LIBUR)], 'LIBUR');
    assert.deepEqual([campur.libur, campur.baris.length], [false, 2]);
    assert.deepEqual([perKelas([kelas(2, LIBUR)], 'LIBUR').libur, perKelas([kelas(1, { libur: undefined })], 'LIBUR').libur], [true, true]);
  });
  it('kartu, baris harian, dan CSV menyebut "Libur"', () => {
    const k = susunKelas(perKelas([kelas(1), kelas(2, LIBUR)]).baris);
    const pohon = gambar(m.kelas.default, { kelas: k, libur: false });
    assert.match(teks(pohon), /1 kelas libur/);
    assert.match(teks(gambar(m.harian.default, { jumlah: jumlahHari(k.semua), urut: 'persen', onUrut: () => {} })), /1 kelas libur/);
    assert.match(csvPerKelas({ tanggal: '2026-12-15', baris: k.semua }), /"X 2".*"Libur"/);
    assert.match(csvRingkasan({ kelas: k.semua }), /"X 2".*"Libur"/);
  });
  it('semua kelas libur di hari masuk bukan "semua 90% ke atas" dan bukan "belum ada data"', () => {
    const t = teks(gambar(m.kelas.default, { kelas: susunKelas(perKelas([kelas(1, LIBUR)]).baris), libur: false }));
    assert.match(t, /Semua kelas libur/);
    assert.doesNotMatch(t, /Semua kelas 90% ke atas|Belum ada data/);
  });
});

describe('5. belum ada satu pun murid tercatat: belum ada data, bukan 0%', () => {
  it('per kelas: persen kosong, tidak masuk rendah, dipantau, atau rata-rata tingkat; jumlah server tetap', () => {
    const data = perKelas([kelas(1, BELUM_ADA), kelas(2, BELUM_ADA)]);
    assert.equal(data.tanpaData, true);
    const k = susunKelas(data.baris);
    assert.deepEqual(k.semua.map((b) => [b.persen, b.zona, b.hadir, b.wajib]), [[null, '', 0, 6], [null, '', 0, 6]]);
    assert.deepEqual([k.pantau.length, k.donat.rendah, k.donat.tanpa, k.tingkat.length], [0, 0, 2, 0]);
    const j = jumlahHari(k.semua);
    assert.deepEqual([j.persen, j.hadir, j.wajib, j.belum], [null, 0, 12, 12]);
  });
  it('kartu murid hari ini: persen kosong, jumlah tetap', () => {
    const murid = muridHariIni({ hadir_termasuk_terlambat: 0, murid_wajib: 6, belum_tercatat: 6, terlambat: 0 }, { sifat: 'MASUK_KBM' });
    assert.deepEqual([murid.persen, murid.hadir, murid.wajib], [null, 0, 6]);
  });
  it('titik tren yang belum ada catatannya: tanpa data, di luar garis dan rata-rata', () => {
    const titik = susunTren([
      { tanggal: '2026-12-14', sifat_hari: 'MASUK_KBM', hadir: 5, sakit: 0, izin: 0, tanpa_keterangan: 1, murid_wajib: 6, belum_tercatat: 0 },
      { tanggal: '2026-12-15', sifat_hari: 'MASUK_KBM', hadir: 0, sakit: 0, izin: 0, tanpa_keterangan: 0, murid_wajib: 6, belum_tercatat: 6 },
    ]);
    assert.deepEqual(titik.titik.map((t) => t.tanpaData), [false, true]);
    assert.equal(susunBatang(titik).batang[1].absen, null);
    assert.equal(garisMurid(titik.titik, '2026-12-16', null).sebelum, '2026-12-14');
  });
  it('cincin "Murid hadir" tanpa persen tidak menggambar titik', () => {
    const j = jumlahHari(susunKelas(perKelas([kelas(1, BELUM_ADA)]).baris).semua);
    assert.equal(cariSemua(gambar(m.harian.default, { jumlah: j, urut: 'persen', onUrut: () => {} }), (el) => el.type === 'circle').length, 1);
  });
});

describe('3. persen dan jendela hari dari server', () => {
  it('persen server dipakai bila ada', () => {
    assert.equal(susunKelas(perKelas([kelas(1, { persen: 88.25 })]).baris).semua[0].persen, 88.3);
    assert.equal(susunKelas(perKelas([kelas(1)]).baris).semua[0].persen, 90);
  });
  it('jendela_hari_sekolah dari meta, bawaan 5', () => {
    assert.equal(keteranganJumlah('beruntun', { jumlah: 2 }, 6), '2 kali dalam 6 hari sekolah');
    const daftar = (meta) => susunDaftarPerhatian({ data: [{ siswa_id: 1, jumlah: 2 }], meta: { jenis: 'beruntun', ...meta } }).baris[0].keteranganJumlah;
    assert.equal(daftar({ jendela_hari_sekolah: 7 }), '2 kali dalam 7 hari sekolah');
    assert.equal(daftar({}), '2 kali dalam 5 hari sekolah');
  });
});

describe('4 dan 6. bernilai nol tidak digambar', () => {
  const pita = (n) => ['a', 'b', 'c', 'd'].map((kunci) => ({ kunci, label: kunci, ket: '', nada: 'hadir', jumlah: n }));
  it('semua pita 0: tanpa batang sebaran', () => {
    const batang = (n) => cariSemua(gambar(m.sebaran.default, { gabungan: { rata: null, pita: pita(n) } }), (el) => el.props?.className === 'kg-seg');
    assert.equal(batang(0).length, 0);
    assert.equal(batang(1).length, 1);
  });
  it('cincin tingkat bernilai 0 tidak menggambar garis kemajuan', () => {
    const k = susunKelas(perKelas([kelas(1, { hadir: 0, tanpa_keterangan: 28, persen: 0 })]).baris);
    const pohon = gambar(m.kelas.default, { kelas: k, libur: false });
    const cincin = cariSemua(pohon, (el) => el.props?.className === 'kx-rg')[0];
    assert.equal(cariSemua(cincin, (el) => el.type === 'circle').length, 1);
  });
});

describe('2. "Perlu perhatian" hanya untuk kelas di bawah ambang', () => {
  it('semua kelas 90% ke atas: tidak ada yang dipantau, dan Ringkasan mengirim kelas yang dipantau saja', () => {
    assert.equal(susunKelas(perKelas([kelas(1), kelas(2, { hadir: 30 })]).baris).pantau[0], undefined);
    assert.match(readFileSync(new URL('../../../views/dashboard/KepalaSekolah.jsx', import.meta.url), 'utf8'), /kelas=\{kelas\?\.pantau\[0\] \?\? null\}/);
  });
});
