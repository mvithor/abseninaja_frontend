// Banner penyiapan sekolah berjalan: bukti "sudah berjalan", isi banner, dan tutup yang berlaku sampai daftar berubah.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { sudahBerjalan } from './aturan/keadaan.js';
import { susunPengingat } from './aturan/penyiapan.js';
import { petakanPenyiapan } from './sumber/penyiapan.js';
import { bacaSembunyi, kunciSembunyi, simpanSembunyi } from './sumber/sembunyiPengingat.js';

const badan = (selesai, lain = {}) => ({ data: { langkah: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ n, selesai: selesai.includes(n) })), ...lain } });
const siap = (selesai, lain) => petakanPenyiapan(badan(selesai, lain));

const penyimpanan = (isi = new Map()) => ({
  isi,
  getItem: (k) => (isi.has(k) ? isi.get(k) : null),
  setItem: (k, v) => { isi.set(k, v); },
  removeItem: (k) => { isi.delete(k); },
});

describe('sekolah sudah berjalan', () => {
  it('penanda server hanya bila benar-benar true', () => {
    assert.equal(siap([1], { pernah_absen: true }).pernahAbsen, true);
    for (const nilai of [false, 'true', 1, undefined]) assert.equal('pernahAbsen' in siap([1], { pernah_absen: nilai }), false, String(nilai));
  });

  it('kehadiran tercatat pada hari ini, riwayat, atau pembanding sudah cukup', () => {
    const catatan = { hadir: 1, sakit: 0, izin: 0 };
    const kosong = { hadir: 0, sakit: 0, izin: 0, tanpaKeterangan: 0 };
    // Alpa otomatis berjalan walau belum pernah ada yang memindai: bukan bukti sekolah sudah berjalan.
    const alpa = { ...kosong, tanpaKeterangan: 1080 };
    assert.equal(sudahBerjalan(siap([1]), { hariIni: alpa, seri: [alpa, alpa], pembanding: alpa }), false, 'hanya alpa');
    assert.equal(sudahBerjalan(siap([1], { pernah_absen: true }), { hariIni: alpa }), true);
    assert.equal(sudahBerjalan(siap([1]), { hariIni: kosong, seri: [kosong], pembanding: null }), false);
    assert.equal(sudahBerjalan(siap([1]), undefined), false);
    assert.equal(sudahBerjalan(siap([1]), { belumTersedia: true }), false);
    for (const ringkasan of [{ hariIni: catatan }, { hariIni: kosong, seri: [kosong, { sakit: 2 }] }, { pembanding: { izin: 1 } }]) {
      assert.equal(sudahBerjalan(siap([1]), ringkasan), true);
    }
    assert.equal(sudahBerjalan(siap([1], { pernah_absen: true }), undefined), true);
  });
});

describe('isi banner', () => {
  it('jumlah dan langkah berikutnya yang terbuka', () => {
    assert.deepEqual(susunPengingat(siap([1, 2, 3, 4, 5, 6])), {
      wajib: false, belum: [7, 8], jumlah: 2, langkah: { n: 7, judul: 'Mata pelajaran dan guru pengampu', aksi: 'Atur mata pelajaran' },
    });
    assert.equal(susunPengingat(siap([2, 3, 4, 5, 6, 7, 8])).langkah.aksi, 'Isi identitas sekolah');
  });

  it('tanpa langkah 2: hanya itu, wajib, dan 7 serta 8 tidak dihitung', () => {
    const p = susunPengingat(siap([1, 3, 4, 5, 6]));
    assert.deepEqual([p.wajib, p.jumlah, p.langkah.n, p.belum], [true, 1, 2, [2, 7, 8]]);
    assert.equal(susunPengingat(siap([]), { jamDiperingatkan: true }).langkah.n, 2);
  });

  it('langkah 3 tidak diulang bila spanduk jam sudah tampil', () => {
    const p = susunPengingat(siap([1, 2, 4, 5, 6, 7]), { jamDiperingatkan: true });
    assert.deepEqual([p.jumlah, p.langkah.n], [1, 8]);
    assert.equal(susunPengingat(siap([1, 2, 4, 5, 6, 7, 8]), { jamDiperingatkan: true }), null);
    assert.equal(susunPengingat(siap([1, 2, 4, 5, 6, 7, 8])).langkah.n, 3);
  });

  it('tanpa jawaban atau sudah lengkap: tidak ada banner', () => {
    assert.equal(susunPengingat(null), null);
    assert.equal(susunPengingat(siap([1, 2, 3, 4, 5, 6, 7, 8])), null);
  });
});

describe('tutup banner', () => {
  let m;
  let simpan;
  before(async () => {
    m = await muatModulUji({ pengingat: 'src/apps/admin-sekolah/dasbor/blok/PengingatPenyiapan.jsx' }, {
      tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' },
    });
  });
  beforeEach(() => {
    simpan = penyimpanan();
    globalThis.localStorage = simpan;
    globalThis.__uji = { state: { user: { userId: 'u1', sekolahId: 's1' } } };
  });

  const banner = (selesai) => {
    const luar = renderDangkal(m.pengingat.default, { penyiapan: siap(selesai) }).render();
    const layar = renderDangkal(luar.type, luar.props);
    return { layar, spanduk: () => cariNama(layar.render(), 'Spanduk') };
  };
  const KUNCI = 'abseninaja:pengingat-penyiapan:u1:s1';

  it('yang disimpan hanya nomor langkah, per akun dan sekolah, dan tetap tersembunyi saat dibuka lagi', () => {
    const b = banner([1, 2, 3, 4, 5, 6]);
    assert.equal(b.spanduk().props.labelTutup, 'Sembunyikan pengingat');
    b.spanduk().props.onTutup();
    assert.deepEqual([...simpan.isi], [[KUNCI, '[7,8]']]);
    assert.equal(b.spanduk(), null);
    assert.equal(banner([1, 2, 3, 4, 5, 6]).spanduk(), null);
    globalThis.__uji = { state: { user: { userId: 'u2', sekolahId: 's1' } } };
    assert.ok(banner([1, 2, 3, 4, 5, 6]).spanduk());
  });

  it('daftar berubah: tampil lagi dan tutupan lama dilupakan', () => {
    simpanSembunyi(KUNCI, [7, 8]);
    const b = banner([1, 2, 3, 4, 5, 6, 7]);
    assert.ok(b.spanduk());
    assert.equal(simpan.isi.has(KUNCI), false);
    assert.ok(banner([1, 2, 3, 4, 5, 6]).spanduk());
  });

  it('wajib (tanpa semester aktif) tidak punya tombol tutup walau daftar yang sama pernah disimpan', () => {
    simpanSembunyi(KUNCI, [2, 7, 8]);
    const spanduk = banner([1, 3, 4, 5, 6]).spanduk();
    assert.equal(spanduk.props.onTutup, undefined);
    assert.equal(spanduk.props.ke, '/dashboard/admin-sekolah/tahun-ajaran');
  });

  it('penyimpanan ditolak atau isinya rusak: tetap bisa ditutup untuk halaman ini', () => {
    simpan.setItem(KUNCI, '{"a":1}');
    assert.equal(bacaSembunyi(KUNCI), null);
    globalThis.localStorage = { getItem() { throw new Error('ditolak'); }, setItem() { throw new Error('penuh'); }, removeItem() {} };
    const b = banner([1, 2, 3, 4, 5, 6]);
    b.spanduk().props.onTutup();
    assert.equal(b.spanduk(), null);
    assert.equal(kunciSembunyi(null, 's1'), null);
  });
});
