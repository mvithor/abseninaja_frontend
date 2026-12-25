// Sambungan halaman Kantin orang tua: kueri per anak (tanpa jawaban basi), simpan batas yang selalu memuat ulang dompet,
// keadaan kartu dompet, formulir batas, riwayat, rincian, serta menu dan rute.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    kait: 'src/apps/wali/kantin/useKantinWali.js',
    ringkasan: 'src/apps/wali/kantin/RingkasanDompet.jsx',
    batas: 'src/apps/wali/kantin/DialogBatas.jsx',
    riwayat: 'src/apps/wali/kantin/Riwayat.jsx',
    rincian: 'src/apps/wali/kantin/RincianTransaksi.jsx',
    halaman: 'src/views/apps/wali/KantinWali.jsx',
    nav: 'src/apps/wali/navWali.js',
  }, {
    tiruan: {
      'utils/axiosInstance$': `export default {
        get: async (url, opsi) => { globalThis.__uji.panggilan.push(['GET', url, opsi?.params]); return { data: { data: globalThis.__uji.jawab } }; },
        put: async (url, badan) => { globalThis.__uji.panggilan.push(['PUT', url, badan]); return { data: { data: {} } }; },
      };`,
      'wali-data/useAnakWali$': "export const KUNCI_ANAK = ['wali-anak']; export const useAnakTerpilih = () => globalThis.__uji.anak;",
    },
  });
});

const AKUN = { user: { userId: 7, role: 'wali siswa' } };

/** Menjalankan satu hook dengan useQuery tiruan; mengembalikan opsi kuerinya. */
const opsiKueri = (jalankan, jawab) => {
  let opsi;
  globalThis.__uji = { state: AKUN, panggilan: [], jawab, useQuery: (o) => { opsi = o; return {}; } };
  renderDangkal(() => { jalankan(); return null; });
  return opsi;
};

const teks = (pohon) => cariSemua(pohon, () => true)
  .flatMap(({ props }) => [props.judul, props.label, props.title, ...[props.children].flat(3)])
  .filter((t) => typeof t === 'string' || typeof t === 'number')
  .join(' ');

const tombol = (pohon, pola) => cariSemua(pohon, (el, n) => n === 'button' && pola.test(teks(el)));

describe('kueri per anak', () => {
  it('kunci memuat id anak dan akun; jawaban anak lain ditolak', async () => {
    const opsi = opsiKueri(() => m.kait.useDompetAnak('s1'), { siswa_id: 's2' });
    assert.deepEqual(opsi.queryKey, ['wali-kantin', 'dompet', 's1', 7]);
    await assert.rejects(opsi.queryFn(), /anak yang dipilih/);
    assert.deepEqual(globalThis.__uji.panggilan, [['GET', '/api/v1/wali/kantin/anak/s1/dompet', undefined]]);
  });

  it('429 tidak diulang otomatis', () => {
    const opsi = opsiKueri(() => m.kait.useDompetAnak('s1'), {});
    assert.equal(opsi.retry(0, { response: { status: 429 } }), false);
  });

  it('riwayat menunggu dompet, dan data halaman sebelumnya hanya dari anak yang sama', () => {
    const mati = opsiKueri(() => m.kait.useRiwayatKantin('s1', { page: 1, limit: 20 }, { aktif: false }), {});
    assert.equal(mati.enabled, false);
    const opsi = opsiKueri(() => m.kait.useRiwayatKantin('s1', { page: 2, limit: 20 }), {});
    assert.equal(opsi.enabled, true);
    assert.deepEqual(opsi.queryKey, ['wali-kantin', 'riwayat', 's1', { page: 2, limit: 20 }, 7]);
    const lama = { items: [] };
    assert.equal(opsi.placeholderData(lama, { queryKey: ['wali-kantin', 'riwayat', 's1', { page: 1 }, 7] }), lama);
    assert.equal(opsi.placeholderData(lama, { queryKey: ['wali-kantin', 'riwayat', 's2', { page: 1 }, 7] }), undefined);
  });

  it('rincian diminta hanya bila ada transaksi yang dipilih', () => {
    assert.equal(opsiKueri(() => m.kait.useTransaksiKantin('s1', null), {}).enabled, false);
    const opsi = opsiKueri(() => m.kait.useTransaksiKantin('s1', 9), {});
    assert.deepEqual(opsi.queryKey, ['wali-kantin', 'transaksi', 's1', 9, 7]);
  });
});

describe('simpan batas', () => {
  const siapkan = () => {
    let opsi;
    const dibatalkan = [];
    const ditulis = [];
    globalThis.__uji = {
      state: AKUN,
      panggilan: [],
      queryClient: {
        invalidateQueries: async (s) => { dibatalkan.push(s.queryKey); },
        setQueryData: (k) => { ditulis.push(k); },
      },
      useMutation: (o) => { opsi = o; return {}; },
    };
    renderDangkal(() => { m.kait.useAturBatas('s1'); return null; });
    return { opsi, dibatalkan, ditulis };
  };

  it('berhasil: dompet dimuat ulang, jawaban PUT tidak dipakai', async () => {
    const { opsi, dibatalkan, ditulis } = siapkan();
    const konteks = await opsi.onMutate({ limit_harian: 0 });
    const hasil = await opsi.mutationFn({ limit_harian: 0 });
    await opsi.onSuccess(hasil, { limit_harian: 0 }, konteks);
    assert.deepEqual(globalThis.__uji.panggilan, [['PUT', '/api/v1/wali/kantin/anak/s1/limit', { limit_harian: 0 }]]);
    assert.deepEqual(dibatalkan, [['wali-kantin', 'dompet', 's1']]);
    assert.deepEqual(ditulis, []);
    assert.equal(opsi.retry, 0);
  });

  it('gagal atau belum pasti: dompet tetap dimuat ulang; anak lepas juga memuat ulang daftar anak', async () => {
    const putus = siapkan();
    await putus.opsi.onError({ request: {} }, {}, await putus.opsi.onMutate({}));
    assert.deepEqual(putus.dibatalkan, [['wali-kantin', 'dompet', 's1']]);
    const lepas = siapkan();
    await lepas.opsi.onError({ response: { status: 404 } }, {}, await lepas.opsi.onMutate({}));
    assert.deepEqual(lepas.dibatalkan, [['wali-kantin', 'dompet', 's1'], ['wali-anak']]);
  });
});

const DOMPET = {
  siswa_id: 's1', is_wali_utama: true, bisa_ubah_limit: true, siswa: { nis: '0012345678', nama: 'Raka', kelas: 'VII A' },
  dompet: { saldo: 45000, limit_harian: 25000, is_aktif: true }, pemakaian_hari_ini: 10000, sisa_limit_harian: 15000,
  zona_waktu: 'Asia/Jakarta',
};
const kartu = (ubah = {}) => teks(renderDangkal(m.ringkasan.default, { data: { ...DOMPET, ...ubah }, onUbah: () => {} }).render());
const tombolUbah = (ubah = {}) => tombol(renderDangkal(m.ringkasan.default, { data: { ...DOMPET, ...ubah }, onUbah: () => {} }).render(), /batas/i);

describe('kartu dompet', () => {
  it('saldo, pemakaian, sisa, dan NISN', () => {
    const t = kartu();
    assert.match(t, /Rp 45\.000/);
    assert.match(t, /Rp 10\.000/);
    assert.match(t, /Rp 15\.000/);
    assert.match(t, /NISN 0012345678/);
  });

  it('batas 0 = tidak boleh belanja; batas null = tanpa batas', () => {
    const tutup = kartu({ dompet: { ...DOMPET.dompet, limit_harian: 0 }, sisa_limit_harian: 0 });
    assert.match(tutup, /Tidak boleh belanja/);
    assert.doesNotMatch(tutup, /Tanpa batas/);
    const bebas = kartu({ dompet: { ...DOMPET.dompet, limit_harian: null }, sisa_limit_harian: null });
    assert.match(bebas, /Tanpa batas harian/);
    assert.doesNotMatch(bebas, /Tidak boleh belanja|Sisa/);
  });

  it('belum punya dompet: tidak menulis Rp 0; wali utama tetap dapat mengatur batas', () => {
    const kosong = { dompet: null, pemakaian_hari_ini: 0, sisa_limit_harian: null, zona_waktu: null };
    const t = kartu(kosong);
    assert.match(t, /Belum punya dompet kantin/);
    assert.doesNotMatch(t, /Rp\s?0\b/);
    assert.equal(tombolUbah(kosong).length, 1);
    assert.equal(tombolUbah({ ...kosong, is_wali_utama: false, bisa_ubah_limit: false }).length, 0);
  });

  it('tombol ubah batas mengikuti bisa_ubah_limit; dompet nonaktif diberi tahu', () => {
    assert.equal(tombolUbah().length, 1);
    assert.equal(tombolUbah({ is_wali_utama: false, bisa_ubah_limit: false }).length, 0);
    assert.match(kartu({ is_wali_utama: false, bisa_ubah_limit: false }), /wali utama/);
    const mati = { dompet: { ...DOMPET.dompet, is_aktif: false }, bisa_ubah_limit: false };
    assert.equal(tombolUbah(mati).length, 0);
    assert.match(kartu(mati), /dinonaktifkan sekolah/);
  });
});

describe('formulir batas', () => {
  const buka = (limit, data = {}) => {
    const kirim = [];
    globalThis.__uji = {
      state: AKUN,
      queryClient: {},
      useMutation: () => ({ mutate: (badan, opsi) => kirim.push({ badan, opsi }), isPending: false }),
    };
    const tutup = [];
    const r = renderDangkal(m.batas.default, {
      siswaId: 's1', data: { ...DOMPET, ...data, dompet: { ...DOMPET.dompet, limit_harian: limit } },
      onTutup: () => tutup.push(1), onTersimpan: () => tutup.push('tersimpan'),
    });
    const pilihan = () => cariSemua(r.render(), (_el, n) => n === 'PilihanKartu')[0].props;
    const simpan = () => cariSemua(r.render(), (el, n) => n === 'form')[0].props.onSubmit({ preventDefault() {} });
    const isi = (v) => cariSemua(r.render(), (el, n) => n === 'input')[0].props.onChange({ target: { value: v } });
    return { r, kirim, tutup, pilihan, simpan, isi };
  };

  it('pilihan awal mengikuti nilai tersimpan', () => {
    assert.equal(buka(null).pilihan().nilai, 'tanpa');
    assert.equal(buka(0).pilihan().nilai, 'tutup');
    assert.equal(buka(25000).pilihan().nilai, 'nominal');
  });

  it('mengirim null, 0, atau nominal sesuai pilihan', () => {
    const f = buka(25000);
    f.pilihan().onChange('tanpa');
    f.simpan();
    f.pilihan().onChange('tutup');
    f.simpan();
    f.pilihan().onChange('nominal');
    f.isi('30.000');
    f.simpan();
    assert.deepEqual(f.kirim.map((k) => k.badan), [{ limit_harian: null }, { limit_harian: 0 }, { limit_harian: 30000 }]);
  });

  it('isian nominal kosong tidak dikirim', () => {
    const f = buka(null);
    f.pilihan().onChange('nominal');
    f.simpan();
    assert.equal(f.kirim.length, 0);
    assert.match(teks(f.r.render()), /Isi nominal/);
  });

  it('hasil belum pasti: dialog tetap terbuka dan tidak menyebut gagal atau berhasil', () => {
    const f = buka(25000);
    f.simpan();
    f.kirim[0].opsi.onError({ request: {} });
    const t = teks(f.r.render());
    assert.match(t, /Belum dapat dipastikan/);
    assert.match(t, /Batas saat ini/);
    assert.doesNotMatch(t, /gagal|berhasil/i);
    assert.deepEqual(f.tutup, []);
    f.kirim[0].opsi.onSuccess();
    assert.deepEqual(f.tutup, ['tersimpan']);
  });
});

const TRX = {
  id: 5, jenis_transaksi: 'BELANJA', tipe_mutasi: 'DEBIT', nominal: 12000, saldo_sebelum: 57000, saldo_sesudah: 45000,
  kode_transaksi: 'BLJ-1', dibuat_pada: '2026-12-24T02:15:00.000Z', kantin: { nama_kantin: 'Kantin Sehat' },
  items: [{ id: 1, nama_menu_snapshot: 'Nasi uduk', harga_satuan: 5000, jumlah: 2, subtotal: 10000 }],
};

describe('riwayat', () => {
  const buka = (data) => {
    const param = [];
    const dipilih = [];
    globalThis.__uji = {
      state: AKUN,
      panggilan: [],
      useQuery: (o) => { param.push(o.queryKey[3]); return { data, isPending: false, isError: false }; },
    };
    const r = renderDangkal(m.riwayat.default, { siswaId: 's1', zona: 'Asia/Jayapura', onPilih: (id) => dipilih.push(id) });
    return { r, param, dipilih };
  };
  const DATA = { items: [TRX], pagination: { page: 1, total: 45, total_halaman: 3 } };

  it('baris menuju rincian; waktu memakai zona sekolah', () => {
    const f = buka(DATA);
    const baris = cariSemua(f.r.render(), (el, n) => n === 'button' && el.props.className === 'row')[0];
    assert.match(teks(baris), /Belanja di Kantin Sehat/);
    assert.match(teks(baris), /-Rp 12\.000/);
    assert.match(teks(baris), /11\.15/);
    assert.match(teks(baris), /2 barang/);
    baris.props.onClick();
    assert.deepEqual(f.dipilih, [5]);
  });

  it('ganti jenis atau tanggal kembali ke halaman 1; tanggal mengikuti zona sekolah', () => {
    const f = buka(DATA);
    cariSemua(f.r.render(), (_el, n) => n === 'Pagination')[0].props.onChange(null, 3);
    f.r.render();
    assert.deepEqual(f.param.at(-1), { page: 3, limit: 20 });
    tombol(f.r.render(), /^Isi saldo$/)[0].props.onClick();
    f.r.render();
    assert.deepEqual(f.param.at(-1), { page: 1, limit: 20, jenis_transaksi: 'TOPUP' });
    const dari = cariSemua(f.r.render(), (el, n) => n === 'input' && el.props.name === 'dari')[0];
    dari.props.onChange({ target: { name: 'dari', value: '2026-12-01' } });
    f.r.render();
    assert.equal(f.param.at(-1).dari_tanggal, '2026-11-30T15:00:00.000Z');
  });

  it('kosong dibedakan antara tanpa transaksi dan saringan tanpa hasil', () => {
    const f = buka({ items: [], pagination: { page: 1, total: 0, total_halaman: 1 } });
    assert.match(teks(f.r.render()), /Belum ada transaksi/);
    tombol(f.r.render(), /^Pembatalan$/)[0].props.onClick();
    assert.match(teks(f.r.render()), /Tidak ada transaksi yang cocok/);
  });
});

describe('rincian transaksi', () => {
  const buka = (data) => {
    globalThis.__uji = { state: AKUN, panggilan: [], useQuery: () => ({ data, isPending: false, isError: false }) };
    return teks(renderDangkal(m.rincian.default, { siswaId: 's1', id: 5, zona: 'Asia/Jakarta', onTutup: () => {} }).render());
  };

  it('barang, kantin, saldo sebelum dan sesudah', () => {
    const t = buka(TRX);
    assert.match(t, /Nasi uduk/);
    assert.match(t, /Kantin Sehat/);
    assert.match(t, /Rp 57\.000/);
    assert.match(t, /Rp 45\.000/);
    assert.doesNotMatch(t, /dibatalkan/);
  });

  it('belanja yang dibatalkan diberi tanda', () => {
    assert.match(buka({ ...TRX, reversal: { id: 6, kode_transaksi: 'BTL-1', dibuat_pada: '2026-12-24T03:00:00.000Z' } }), /sudah dibatalkan/);
  });
});

describe('halaman, menu, dan rute', () => {
  it('isi halaman dipasang ulang per anak (kunci = id anak)', () => {
    const daftar = [{ id: 's1', nama: 'Raka', kelas: null }, { id: 's2', nama: 'Salsa', kelas: null }];
    const gambar = (i) => {
      globalThis.__uji = { anak: { list: daftar, anak: daftar[i], anakId: daftar[i].id, setAnakId: () => {} } };
      return cariSemua(renderDangkal(m.halaman.default).render(), (_el, n) => n === 'IsiKantin')[0];
    };
    assert.equal(gambar(0).key, 's1');
    assert.equal(gambar(1).key, 's2');
    assert.equal(gambar(1).props.anak.id, 's2');
  });

  it('menu Kantin aktif di alamatnya dan rutenya terpasang', () => {
    const menu = m.nav.MENU_WALI.find((x) => x.kode === 'kantin');
    assert.equal(menu.path, '/dashboard/wali/kantin');
    assert.equal(m.nav.menuAktif('/dashboard/wali/kantin'), 'kantin');
    const router = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');
    assert.match(router, /\{ path: 'kantin', element: <KantinWali \/> \}/);
  });

  it('teks layar tanpa "Anda", tanpa em dash, dan tanpa isi saldo dari web', () => {
    const berkas = ['dataKantin.js', 'RingkasanDompet.jsx', 'DialogBatas.jsx', 'Riwayat.jsx', 'RincianTransaksi.jsx', 'IsiKantin.jsx', '../../../views/apps/wali/KantinWali.jsx'];
    for (const nama of berkas) {
      const isi = readFileSync(new URL(nama, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
      assert.doesNotMatch(isi, /\bAnda\b|\banda\b|—/, nama);
      assert.doesNotMatch(isi, /topup\b.*(onClick|to=)|Isi saldo sekarang/i, nama);
    }
    assert.equal(namaElemen({ type: 'button' }), 'button');
  });
});
