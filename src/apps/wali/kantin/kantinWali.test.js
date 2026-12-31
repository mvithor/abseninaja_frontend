// Sambungan halaman Kantin orang tua: kueri per anak (tanpa jawaban basi), simpan batas yang selalu memuat ulang dompet,
// keadaan kartu dompet, formulir batas, riwayat, rincian, serta menu dan rute.
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, namaElemen, renderDangkal } from '../../../utils/ujiKomponen.js';
import { mutasiTiruan, tunggu } from '../../admin-kantin/ujiKantin.js';

let m;
before(async () => {
  globalThis.__uji = {};
  m = await muatModulUji({
    kait: 'src/apps/wali/kantin/useKantinWali.js',
    ringkasan: 'src/apps/wali/kantin/RingkasanDompet.jsx',
    batas: 'src/apps/wali/kantin/DialogBatas.jsx',
    topup: 'src/apps/wali/kantin/DialogTopup.jsx',
    tagihan: 'src/apps/wali/kantin/DaftarTagihanTopup.jsx',
    refund: 'src/apps/wali/kantin/PengembalianSaldoWali.jsx',
    riwayat: 'src/apps/wali/kantin/Riwayat.jsx',
    rincian: 'src/apps/wali/kantin/RincianTransaksi.jsx',
    halaman: 'src/views/apps/wali/KantinWali.jsx',
    isi: 'src/apps/wali/kantin/IsiKantin.jsx',
    nav: 'src/apps/wali/navWali.js',
    menuWali: 'src/layouts/wali/useMenuWali.js',
    layoutWali: 'src/layouts/wali/LayoutWali.jsx',
    bilahWali: 'src/layouts/wali/BilahAtasWali.jsx',
    sesiLogin: 'src/apps/auth/sesiLogin.js',
    userSlice: 'src/store/apps/user/userSlice.js',
    persistensi: 'src/store/persistensi.js',
    hasilTakPasti: 'src/utils/hasilTidakPasti.js',
    kunciKirim: 'src/apps/admin-kantin/kunciKirim.js',
    pilihan: 'src/apps/wali/kantin/PilihanSudahBerhasil.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance$': `export default {
        get: async (url, opsi) => { globalThis.__uji.panggilan.push(['GET', url, opsi?.params]); return { data: { data: globalThis.__uji.jawab } }; },
        put: async (url, badan) => { globalThis.__uji.panggilan.push(['PUT', url, badan]); return { data: { data: {} } }; },
        post: async (url, badan, opsi) => { if (globalThis.__uji.kirim) return globalThis.__uji.kirim(url, badan, opsi); globalThis.__uji.opsiPost = opsi; globalThis.__uji.panggilan.push(['POST', url, badan, opsi?.headers]); return { data: { data: globalThis.__uji.jawabPost ?? {} } }; },
      };`,
      'wali-data/useAnakWali$': "export const KUNCI_ANAK = ['wali-anak']; export const kunciData = (s, u) => ['wali-data', s, u]; export const useDaftarAnak = () => ({ data: [] }); export const useAnakTerpilih = (opsi) => { globalThis.__uji.opsiAnak = opsi; return globalThis.__uji.anak; };",
      'useLogout$': 'export default () => () => {};',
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
  const buka = (limit, data = {}, tambahan = {}) => {
    const kirim = [];
    globalThis.__uji = {
      state: AKUN,
      queryClient: {},
      useMutation: () => ({ mutate: (badan, opsi) => kirim.push({ badan, opsi }), isPending: false }),
    };
    const tutup = [];
    const props = {
      siswaId: 's1', data: { ...DOMPET, ...data, dompet: { ...DOMPET.dompet, limit_harian: limit } },
      onTutup: () => tutup.push(1), onTersimpan: () => tutup.push('tersimpan'), ...tambahan,
    };
    const r = renderDangkal(m.batas.default, props);
    const pilihan = () => cariSemua(r.render(), (_el, n) => n === 'PilihanKartu')[0].props;
    const simpan = () => cariSemua(r.render(), (el, n) => n === 'form')[0].props.onSubmit({ preventDefault() {} });
    const isi = (v) => cariSemua(r.render(), (el, n) => n === 'input')[0].props.onChange({ target: { value: v } });
    // Mutasi tiruan tidak pernah selesai sendiri; dipanggil saat uji menganggap permintaan terakhir sudah dijawab.
    const selesai = () => kirim.at(-1).opsi.onSettled?.();
    return { r, props, kirim, tutup, pilihan, simpan, isi, selesai };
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
    f.selesai();
    f.pilihan().onChange('tutup');
    f.simpan();
    f.selesai();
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

  const tombolSimpan = (f) => cariSemua(f.r.render(), (el, n) => n === 'button' && el.props.type === 'submit')[0].props;
  const tombolPeriksa = (f) => tombol(f.r.render(), /^Periksa batas saat ini$/);

  it('dua kali kirim sebelum render ulang hanya satu PUT; sesudah selesai boleh lagi', () => {
    const f = buka(25000);
    const form = cariSemua(f.r.render(), (_el, n) => n === 'form')[0];
    form.props.onSubmit({ preventDefault() {} });
    form.props.onSubmit({ preventDefault() {} });
    assert.equal(f.kirim.length, 1);
    f.selesai();
    f.simpan();
    assert.equal(f.kirim.length, 2);
  });

  it('hasil belum pasti: simpan ditahan sampai batas terbaca lagi dari server', () => {
    const periksa = [];
    const f = buka(25000, {}, { onPeriksa: () => periksa.push(1), terbacaPada: 1000 });
    f.simpan();
    f.kirim[0].opsi.onError({ request: {} });
    f.selesai();

    // Muat ulang sedang berjalan.
    f.r.render({ ...f.props, memeriksa: true });
    assert.match(teks(f.r.render()), /Memeriksa batas terbaru/);
    assert.equal(tombolSimpan(f).disabled, true);
    assert.equal(tombolSimpan(f).children, 'Simpan batas');
    assert.equal(tombolPeriksa(f)[0].props.disabled, true);

    // Muat ulang gagal: periksa dari dalam dialog; Enter di kolom isian pun tidak mengirim.
    f.r.render({ ...f.props, memeriksa: false, basi: true });
    assert.equal(tombolSimpan(f).disabled, true);
    assert.equal(tombolPeriksa(f)[0].props.disabled, false);
    tombolPeriksa(f)[0].props.onClick();
    assert.deepEqual(periksa, [1]);
    f.simpan();
    assert.equal(f.kirim.length, 1);

    // Peramban luring: kueri dijeda tanpa galat dan tanpa memuat, tetapi belum ada bacaan baru.
    f.r.render({ ...f.props, basi: false, menunggu: true });
    assert.equal(tombolSimpan(f).disabled, true);
    assert.match(teks(f.r.render()), /Menunggu koneksi/);

    f.r.render({ ...f.props, menunggu: false, terbacaPada: Date.now() + 1 });
    assert.equal(tombolSimpan(f).disabled, false);
    assert.equal(tombolPeriksa(f).length, 0);
    f.simpan();
    assert.equal(f.kirim.length, 2);
  });

  it('hasil belum pasti: bacaan baru melepas tahanan walau jam perangkat mundur, dan muat ulang gagal sesudahnya tidak menahan lagi', () => {
    const f = buka(25000, {}, { onPeriksa: () => {}, terbacaPada: Date.now() + 3_600_000 });
    f.simpan();
    f.kirim[0].opsi.onError({ request: {} });
    f.selesai();
    assert.equal(tombolSimpan(f).disabled, true);

    // Bacaan baru dengan jam yang lebih kecil daripada bacaan sebelumnya.
    f.r.render({ ...f.props, terbacaPada: 1000 });
    assert.equal(tombolSimpan(f).disabled, false);

    // Muat ulang latar sesudahnya gagal: hasil tadi sudah diperiksa, jadi simpan tidak ditahan lagi.
    f.r.render({ ...f.props, terbacaPada: 1000, basi: true });
    assert.equal(tombolSimpan(f).disabled, false);
    assert.equal(tombolPeriksa(f).length, 1);
  });

  it('galat yang pasti tidak menahan simpan; data basi tetap menyediakan periksa batas', () => {
    const f = buka(25000, {}, { onPeriksa: () => {}, terbacaPada: 1000 });
    f.simpan();
    f.kirim[0].opsi.onError({ response: { status: 429, data: {} } });
    f.selesai();
    assert.equal(tombolSimpan(f).disabled, false);
    assert.equal(tombolPeriksa(f).length, 0);
    f.r.render({ ...f.props, basi: true });
    assert.equal(tombolSimpan(f).disabled, false);
    assert.equal(tombolPeriksa(f).length, 1);
  });
});

describe('simpan batas tidak menunggu muat ulang saat gagal', () => {
  const jalankan = async (err) => {
    let opsi;
    const dibatalkan = [];
    globalThis.__uji = {
      state: AKUN,
      // Muat ulang dompet yang tidak kunjung selesai (jaringan masih putus, sedang diulang).
      queryClient: { invalidateQueries: (s) => { dibatalkan.push(s.queryKey); return new Promise(() => {}); } },
      useMutation: (o) => { opsi = o; return {}; },
    };
    renderDangkal(() => { m.kait.useAturBatas('s1'); return null; });
    const konteks = await opsi.onMutate({});
    const selesai = await Promise.race([
      Promise.resolve(opsi.onError(err, {}, konteks)).then(() => true),
      new Promise((r) => { setTimeout(() => r(false), 0); }),
    ]);
    return { selesai, dibatalkan };
  };

  it('pesan dialog tidak tertahan; anak lepas tetap memuat ulang daftar anak', async () => {
    const putus = await jalankan({ request: {} });
    assert.equal(putus.selesai, true);
    assert.deepEqual(putus.dibatalkan, [['wali-kantin', 'dompet', 's1']]);
    const lepas = await jalankan({ response: { status: 404 } });
    assert.deepEqual(lepas.dibatalkan, [['wali-kantin', 'dompet', 's1'], ['wali-anak']]);
  });
});

describe('temuan uji peramban', () => {
  it('berhasil pun tidak menunggu muat ulang dompet', async () => {
    let opsi;
    globalThis.__uji = {
      state: AKUN,
      queryClient: { invalidateQueries: () => new Promise(() => {}) },
      useMutation: (o) => { opsi = o; return {}; },
    };
    renderDangkal(() => { m.kait.useAturBatas('s1'); return null; });
    const konteks = await opsi.onMutate({});
    const selesai = await Promise.race([
      Promise.resolve(opsi.onSuccess({}, {}, konteks)).then(() => true),
      new Promise((r) => { setTimeout(() => r(false), 0); }),
    ]);
    assert.equal(selesai, true);
  });

  it('dialog yang dibuka selagi dompet dimuat ulang mengikuti nilai baru, dan isian yang belum disentuh tidak dikirim dulu', () => {
    const kirim = [];
    globalThis.__uji = {
      state: AKUN,
      queryClient: {},
      useMutation: () => ({ mutate: (badan) => kirim.push(badan), isPending: false }),
    };
    const data = (limit) => ({ ...DOMPET, dompet: { ...DOMPET.dompet, limit_harian: limit } });
    const props = { siswaId: 's1', data: data(25000), onPeriksa: () => {}, onTutup: () => {}, onTersimpan: () => {}, memeriksa: true };
    const r = renderDangkal(m.batas.default, props);
    const nilai = () => cariSemua(r.render(), (_el, n) => n === 'PilihanKartu')[0].props.nilai;
    const simpan = () => cariSemua(r.render(), (_el, n) => n === 'form')[0].props.onSubmit({ preventDefault() {} });
    assert.match(teks(r.render()), /Memeriksa batas terbaru/);
    simpan();
    assert.deepEqual(kirim, []);
    r.render({ ...props, data: data(0), memeriksa: false });
    assert.equal(nilai(), 'tutup');
    simpan();
    assert.deepEqual(kirim, [{ limit_harian: 0 }]);
    // Sesudah dikirim, isian tidak lagi mengikuti server.
    r.render({ ...props, data: data(null), memeriksa: false });
    assert.equal(nilai(), 'tutup');
  });

  it('kartu tanpa dompet tidak lagi menyebut dompet dibuat sekolah saja', () => {
    const kosong = { dompet: null, pemakaian_hari_ini: 0, sisa_limit_harian: null, zona_waktu: null };
    const utama = kartu(kosong);
    assert.match(utama, /Mengatur batas harian akan membuatnya, dengan saldo masih kosong/);
    assert.doesNotMatch(utama, /oleh sekolah|Rp\s?0\b/);
    const lain = kartu({ ...kosong, is_wali_utama: false, bisa_ubah_limit: false });
    assert.match(lain, /Saldo akan tampil sesudah dompet dibuat/);
    assert.doesNotMatch(lain, /akan membuatnya|oleh sekolah/);
  });

  it('nomor halaman dibuat ringkas agar satu baris di ponsel', () => {
    globalThis.__uji = {
      state: AKUN,
      useQuery: () => ({ data: { items: [TRX], pagination: { total_halaman: 25 } }, isPending: false, isError: false }),
    };
    const r = renderDangkal(m.riwayat.default, { siswaId: 's1', zona: 'Asia/Jakarta', onPilih: () => {}, muatAnak: () => {} });
    assert.equal(cariSemua(r.render(), (_el, n) => n === 'Pagination')[0].props.siblingCount, 0);
  });

  it('tombol kaki dialog yang nonaktif digambar nonaktif, untuk semua pemakai gaya dialog wali', () => {
    const css = readFileSync(new URL('../prestasi/dialog.css', import.meta.url), 'utf8');
    for (const tombolKaki of ['btn-p', 'btn-t']) {
      assert.match(css, new RegExp(`\\.${tombolKaki}:disabled[^{]*\\{[^}]*opacity`), tombolKaki);
    }
    // Sesudah aturan :hover (kekhususan sama), supaya sorotan tidak menghidupkannya lagi.
    assert.ok(css.indexOf('.btn-p:disabled') > css.indexOf('.btn-p:hover'));
    assert.ok(css.indexOf('.btn-t:disabled') > css.indexOf('.btn-t:hover'));
  });
});

describe('isi halaman', () => {
  const buka = (data, ubah = {}) => {
    const muat = [];
    globalThis.__uji = {
      state: AKUN,
      useQuery: () => ({
        data, isPending: false, isError: false, isFetching: false, fetchStatus: 'idle', dataUpdatedAt: 1234,
        refetch: () => muat.push('dompet'), ...ubah,
      }),
    };
    const r = renderDangkal(m.isi.default, { anak: { id: 's1' }, muatAnak: () => muat.push('anak') });
    const cari = (nama) => cariSemua(r.render(), (_el, n) => n === nama)[0]?.props;
    return { muat, cari };
  };

  it('zona kosong atau null memakai Asia/Jakarta untuk riwayat dan rincian', () => {
    for (const zona of ['', null]) {
      const f = buka({ ...DOMPET, zona_waktu: zona });
      assert.equal(f.cari('Riwayat').zona, 'Asia/Jakarta');
      f.cari('Riwayat').onPilih(5);
      assert.equal(f.cari('RincianTransaksi').zona, 'Asia/Jakarta');
    }
    assert.equal(buka({ ...DOMPET, zona_waktu: 'Asia/Jayapura' }).cari('Riwayat').zona, 'Asia/Jayapura');
  });

  it('meneruskan daftar kantin dan muat anak ke riwayat', () => {
    const daftar = [{ id: 1, nama_kantin: 'A', is_aktif: true }];
    const f = buka({ ...DOMPET, daftar_kantin: daftar });
    assert.equal(f.cari('Riwayat').daftarKantin, daftar);
    f.cari('Riwayat').muatAnak();
    assert.deepEqual(f.muat, ['anak']);
  });

  it('dialog batas menerima keadaan bacaan dompet dan dapat memuat ulang', () => {
    const f = buka(DOMPET, { isFetching: true });
    f.cari('RingkasanDompet').onUbah();
    const dialog = f.cari('DialogBatas');
    assert.deepEqual([dialog.memeriksa, dialog.menunggu, dialog.terbacaPada], [true, false, 1234]);
    dialog.onPeriksa();
    assert.deepEqual(f.muat, ['dompet']);
    const jeda = buka(DOMPET, { fetchStatus: 'paused' });
    jeda.cari('RingkasanDompet').onUbah();
    assert.equal(jeda.cari('DialogBatas').menunggu, true);
  });
});

describe('daftar kantin di kartu dompet', () => {
  const AKTIF = { id: 1, nama_kantin: 'Kantin Sehat', is_aktif: true };
  const TUTUP = { id: 2, nama_kantin: 'Kantin Lama', is_aktif: false };
  const KOSONG = { dompet: null, pemakaian_hari_ini: 0, sisa_limit_harian: null, zona_waktu: null };

  it('sekolah belum memakai kantin: diberi tahu, dengan atau tanpa dompet', () => {
    const tanpaDompet = kartu({ ...KOSONG, daftar_kantin: [], bisa_ubah_limit: false });
    assert.match(tanpaDompet, /Sekolah belum memakai kantin/);
    assert.doesNotMatch(tanpaDompet, /Rp\s?0\b|wali utama/);
    assert.equal(tombolUbah({ ...KOSONG, daftar_kantin: [], bisa_ubah_limit: false }).length, 0);
    const adaDompet = kartu({ daftar_kantin: [] });
    assert.match(adaDompet, /Sekolah belum memakai kantin/);
    assert.match(adaDompet, /Rp 45\.000/);
  });

  it('semua kantin tutup dan belum punya dompet: menjelaskan mengapa batas belum dapat diatur', () => {
    const t = kartu({ ...KOSONG, daftar_kantin: [TUTUP], bisa_ubah_limit: false });
    assert.match(t, /Belum ada kantin yang buka/);
    assert.doesNotMatch(t, /belum memakai kantin/);
  });

  it('semua kantin tutup: catatan wali utama disembunyikan selama belum ada dompet', () => {
    const lain = { is_wali_utama: false, bisa_ubah_limit: false, daftar_kantin: [TUTUP] };
    assert.doesNotMatch(kartu({ ...KOSONG, ...lain }), /wali utama/);
    assert.match(kartu(lain), /wali utama/);
    assert.match(kartu({ ...KOSONG, ...lain, daftar_kantin: [AKTIF] }), /wali utama/);
  });

  it('kantin aktif, atau server lama tanpa daftar: tanpa keterangan tambahan', () => {
    for (const daftar_kantin of [[AKTIF], undefined]) {
      assert.doesNotMatch(kartu({ ...KOSONG, daftar_kantin }), /belum memakai kantin|kantin yang buka/);
      assert.equal(tombolUbah({ ...KOSONG, daftar_kantin }).length, 1);
      assert.doesNotMatch(kartu({ daftar_kantin }), /belum memakai kantin/);
    }
  });
});

describe('saringan kantin dan galat riwayat', () => {
  const DAFTAR = [{ id: 1, nama_kantin: 'Kantin Sehat', is_aktif: true }, { id: 2, nama_kantin: 'Kantin Lama', is_aktif: false }];
  const buka = (props = {}, hasil = {}) => {
    const param = [];
    const muat = [];
    globalThis.__uji = {
      state: AKUN,
      useQuery: (o) => {
        param.push(o.queryKey[3]);
        return {
          data: { items: [TRX], pagination: { page: 1, total: 45, total_halaman: 3 } },
          isPending: false, isError: false, refetch: () => muat.push('riwayat'), ...hasil,
        };
      },
    };
    const r = renderDangkal(m.riwayat.default, {
      siswaId: 's1', zona: 'Asia/Jakarta', onPilih: () => {}, muatAnak: () => muat.push('anak'), ...props,
    });
    const pilih = () => cariSemua(r.render(), (_el, n) => n === 'select');
    const galat = () => cariSemua(r.render(), (_el, n) => n === 'Galat')[0]?.props;
    return { r, param, muat, pilih, galat };
  };

  it('dua kantin atau lebih: saringan memuat yang tutup, mengirim kantin_id, dan kembali ke halaman 1', () => {
    const f = buka({ daftarKantin: DAFTAR });
    assert.equal(f.pilih().length, 1);
    assert.match(teks(f.pilih()[0]), /Semua kantin.*Kantin Sehat.*Kantin Lama \(tutup\)/);
    cariSemua(f.r.render(), (_el, n) => n === 'Pagination')[0].props.onChange(null, 2);
    f.pilih()[0].props.onChange({ target: { value: '2' } });
    f.r.render();
    assert.deepEqual(f.param.at(-1), { page: 1, limit: 20, kantin_id: 2 });
  });

  it('satu kantin, kosong, atau tanpa daftar: tidak ada saringan kantin', () => {
    for (const daftarKantin of [DAFTAR.slice(0, 1), [], undefined]) {
      assert.equal(buka({ daftarKantin }).pilih().length, 0);
    }
  });

  it('galat muat ulang latar menyebut daftar mungkin belum terbaru', () => {
    const putus = { isError: true, error: { request: {} } };
    assert.match(buka({}, putus).galat().pesan, /mungkin belum terbaru/);
    assert.doesNotMatch(buka({}, { ...putus, data: undefined }).galat().pesan, /belum terbaru/);
  });

  it('404 memuat ulang daftar anak juga; galat lain tidak', () => {
    const lepas = buka({}, { isError: true, error: { response: { status: 404, data: { msg: 'Data anak tidak ditemukan' } } } });
    lepas.galat().onAksi();
    assert.deepEqual(lepas.muat, ['anak', 'riwayat']);
    const sibuk = buka({}, { isError: true, error: { response: { status: 500 } } });
    sibuk.galat().onAksi();
    assert.deepEqual(sibuk.muat, ['riwayat']);
  });
});

describe('galat daftar anak', () => {
  it('memakai pesan halaman Kantin, bukan pesan formulir isi data anak', () => {
    const pesan = (error) => {
      globalThis.__uji = { anak: { list: [], anak: undefined, isError: true, error, refetch: () => {} } };
      return cariSemua(renderDangkal(m.halaman.default).render(), (_el, n) => n === 'Galat')[0].props.pesan;
    };
    for (const e of [{ request: {} }, { response: { status: 500 } }, { response: { status: 403, data: { msg: 'Anda tidak memiliki akses' } } }]) {
      assert.doesNotMatch(pesan(e), /isian|\bAnda\b/);
    }
    assert.match(pesan({ response: { status: 418 } }), /Data anak gagal dimuat/);
  });
});

describe('jawaban anak lain tidak diulang', () => {
  it('kueri tidak mengulang permintaan yang menjawab anak lain', async () => {
    const opsi = opsiKueri(() => m.kait.useDompetAnak('s1'), { siswa_id: 's2' });
    const err = await opsi.queryFn().catch((e) => e);
    assert.equal(opsi.retry(0, err), false);
    assert.equal(opsi.retry(0, { request: {} }), true);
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

  it('teks layar tanpa "Anda" dan tanpa em dash', () => {
    const berkas = [
      'dataKantin.js',
      'RingkasanDompet.jsx',
      'DialogBatas.jsx',
      'DialogTopup.jsx',
      'DaftarTagihanTopup.jsx',
      'PengembalianSaldoWali.jsx',
      'Riwayat.jsx',
      'RincianTransaksi.jsx',
      'IsiKantin.jsx',
      '../../../views/apps/wali/KantinWali.jsx',
    ];
    for (const nama of berkas) {
      const isi = readFileSync(new URL(nama, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
      assert.doesNotMatch(isi, /\bAnda\b|\banda\b|—/, nama);
    }
    assert.equal(namaElemen({ type: 'button' }), 'button');
  });
});

describe('top-up Payment Gateway di portal wali', () => {
  const TAGIHAN_VA = {
    id: 11,
    kode_tagihan: 'TPG-20261226-ABC123',
    referensi_unik: 'EDP-PG-20261226-XYZ',
    siswa_id: 's1',
    metode: 'VA',
    kanal: 'VA_BCA',
    nominal: 50000,
    biaya_layanan: 0,
    total_bayar: 50000,
    status: 'MENUNGGU',
    kode_bayar: '8801099887766',
    kedaluwarsa_pada: '2026-12-27T05:00:00.000Z',
  };

  it('hook buat tagihan dan sinkron mengirim POST dengan header Idempotency-Key dan memuat ulang cache terkait', async () => {
    let opsiBuat;
    let opsiSinkron;
    const dibatalkan = [];
    globalThis.__uji = {
      state: AKUN,
      panggilan: [],
      jawabPost: { tagihan: TAGIHAN_VA, idempotent_replay: false },
      queryClient: { invalidateQueries: (s) => { dibatalkan.push(s.queryKey); } },
      useMutation: (o) => {
        if (o.mutationKey[1] === 'buat-tagihan-topup') opsiBuat = o;
        if (o.mutationKey[1] === 'sinkron-tagihan-topup') opsiSinkron = o;
        return {};
      },
    };
    renderDangkal(() => {
      m.kait.useBuatTagihanTopup('s1', { onBerhasil: () => {}, onTidakBerjalan: () => {}, onGagal: () => {} });
      m.kait.useSinkronTagihanTopup('s1');
      return null;
    });

    const badan = { nominal: 50000, metode: 'VA', kanal: 'VA_BCA', idempotency_key: 'wali-pg-1' };
    const variabel = { isi: badan, sasaran: 'uji', sesiMasihSama: () => true };
    await opsiBuat.mutationFn(variabel);
    assert.equal(globalThis.__uji.opsiPost.sesiMasihSama, variabel.sesiMasihSama, 'tagihan terikat pada sesi pengirimnya');
    await opsiBuat.onSuccess({}, variabel);
    assert.deepEqual(globalThis.__uji.panggilan[0], [
      'POST',
      '/api/v1/wali/kantin/anak/s1/topup/tagihan',
      badan,
      { 'Idempotency-Key': 'wali-pg-1' },
    ]);
    assert.deepEqual(dibatalkan.slice(0, 2), [['wali-kantin', 'tagihan-topup', 's1'], ['wali-kantin', 'dompet', 's1']]);

    dibatalkan.length = 0;
    const ctxSink = await opsiSinkron.onMutate(11);
    await opsiSinkron.mutationFn(11);
    await opsiSinkron.onSuccess({}, 11, ctxSink);
    assert.deepEqual(globalThis.__uji.panggilan[1], [
      'POST',
      '/api/v1/wali/kantin/anak/s1/topup/tagihan/11/sinkron',
      {},
      undefined,
    ]);
    assert.deepEqual(dibatalkan, [
      ['wali-kantin', 'tagihan-topup', 's1'],
      ['wali-kantin', 'dompet', 's1'],
      ['wali-kantin', 'riwayat', 's1'],
    ]);
  });

  it('RingkasanDompet menampilkan tombol Isi saldo saat onTopup diberikan dan sembunyi bila dompet dibekukan', () => {
    const ada = tombol(
      renderDangkal(m.ringkasan.default, { data: DOMPET, onUbah: () => {}, onTopup: () => {} }).render(),
      /^Isi saldo$/
    );
    assert.equal(ada.length, 1);

    const beku = tombol(
      renderDangkal(m.ringkasan.default, {
        data: { ...DOMPET, dompet: { ...DOMPET.dompet, is_aktif: false } },
        onUbah: () => {},
        onTopup: () => {},
      }).render(),
      /^Isi saldo$/
    );
    assert.equal(beku.length, 0);
  });

  it('DialogTopup menampilkan pratinjau biaya layanan, membuat tagihan VA, memberi peringatan kode bayar ditahan, dan memanggil sinkron', () => {
    const kirimBuat = [];
    const kirimSinkron = [];
    const lunasDipanggil = [];
    globalThis.__uji = {
      state: AKUN,
      queryClient: { invalidateQueries: () => {} },
      useQuery: () => ({
        data: { nominal: 50000, biaya_layanan: 4000, total_bayar: 54000 },
        isFetching: false,
        isError: false,
      }),
      useMutation: (o) => {
        if (o.mutationKey[1] === 'buat-tagihan-topup') {
          return mutasiTertahan(o, kirimBuat);
        }
        return { mutate: (id, opsi) => kirimSinkron.push({ id, opsi }), isPending: false };
      },
    };
    const r = renderDangkal(m.topup.default, {
      siswaId: 's1',
      namaAnak: 'Raka',
      zona: 'Asia/Jakarta',
      isiSaldoDaring: true,
      onTutup: () => {},
      onLunas: (t) => lunasDipanggil.push(t.id),
    });

    // Sebelum tagihan dibuat, pratinjau biaya layanan dan total bayar sudah terlihat
    const teksPratinjau = teks(r.render());
    assert.match(teksPratinjau, /Biaya layanan/);
    assert.match(teksPratinjau, /Rp 4\.000/);
    assert.match(teksPratinjau, /Rp 54\.000/);

    // Pilih metode Virtual Account lalu kirim
    cariSemua(r.render(), (_el, n) => n === 'PilihanKartu')[0].props.onChange('VA');
    cariSemua(r.render(), (_el, n) => n === 'form')[0].props.onSubmit({ preventDefault() {} });
    assert.equal(kirimBuat.length, 1);
    assert.equal(kirimBuat[0].badan.metode, 'VA');
    assert.equal(kirimBuat[0].badan.kanal, 'VA_BCA');
    assert.equal(kirimBuat[0].badan.nominal, 50000);
    assert.match(kirimBuat[0].badan.idempotency_key, /^wali-pg-/);

    // Terima respons tagihan -> masuk tampilan instruksi pembayaran dengan nomor VA
    kirimBuat[0].berhasil({ tagihan: TAGIHAN_VA });
    const teksInstruksi = teks(r.render());
    assert.match(teksInstruksi, /8801099887766/);
    assert.match(teksInstruksi, /VA BCA/);

    // Klik Periksa status -> panggil sinkron dan terima status DIBAYAR
    tombol(r.render(), /Periksa status/)[0].props.onClick();
    assert.equal(kirimSinkron.length, 1);
    assert.equal(kirimSinkron[0].id, 11);
    kirimSinkron[0].opsi.onSuccess({ tagihan: { ...TAGIHAN_VA, status: 'DIBAYAR', dibayar_pada: '2026-12-26T05:10:00.000Z' } });
    assert.deepEqual(lunasDipanggil, [11]);
    assert.match(teks(r.render()), /Pembayaran diterima/);

    // Peringatan saat kode_bayar ditahan dari server
    const rDitahan = renderDangkal(m.topup.default, {
      siswaId: 's1',
      namaAnak: 'Raka',
      zona: 'Asia/Jakarta',
      tagihanAwal: { ...TAGIHAN_VA, kode_bayar: null, kode_bayar_ditahan: true },
      onTutup: () => {},
    });
    assert.match(teks(rDitahan.render()), /Kode pembayaran belum tersedia \/ sedang ditahan/);
  });

  it('DaftarTagihanTopup tetap membuka tagihan KEDALUWARSA/PERLU_REFUND walau tidak ada MENUNGGU', () => {
    globalThis.__uji = {
      state: AKUN,
      useQuery: () => ({ data: { items: [] }, isPending: false, isError: false }),
    };
    const kosong = renderDangkal(m.tagihan.default, { siswaId: 's1', onPilih: () => {} }).render();
    assert.equal(kosong, null);

    const dipilih = [];
    const tagihanPerluRefund = { ...TAGIHAN_VA, id: 22, status: 'PERLU_REFUND', biaya_layanan: 4000, total_bayar: 54000 };
    globalThis.__uji = {
      state: AKUN,
      useQuery: () => ({ data: { items: [tagihanPerluRefund] }, isPending: false, isError: false }),
    };
    const r = renderDangkal(m.tagihan.default, { siswaId: 's1', zona: 'Asia/Jakarta', onPilih: (t) => dipilih.push(t.id) });
    const baris = cariSemua(r.render(), (el, n) => n === 'button' && String(el.props.className || '').includes('kntag-row'))[0];
    assert.match(teks(baris), /VA BCA/);
    assert.match(teks(baris), /Rp 54\.000/);
    baris.props.onClick();
    assert.deepEqual(dipilih, [22]);

    // Layar 390px: rincian "saldo + biaya" tidak disembunyikan
    const css = readFileSync(new URL('./kantin.css', import.meta.url), 'utf8');
    assert.match(css, /\.bw \.row\.kntag-row \.knjml small\{display:block/);
    // Garis hanya memisahkan antarbaris, bukan memotong total dari barisnya sendiri
    assert.doesNotMatch(css.match(/\.bw \.row\.kntag-row \.knjml\{[^}]*\}/)[0], /border/);
  });

  /** Mutasi yang jawabannya diberikan uji lewat `berhasil(data)` atau `gagal(galat)`, dengan urutan panggilan TanStack. */
  const mutasiTertahan = (o, dikirim) => ({
    isPending: false,
    mutate: (variabel) => {
      const konteks = o.onMutate(variabel);
      dikirim.push({
        badan: variabel.isi,
        berhasil: (data) => { o.onSuccess({ data }, variabel, konteks); o.onSettled(); },
        gagal: (galat) => { o.onError(galat, variabel, konteks); o.onSettled(); },
      });
    },
  });

  /** Dialog isi saldo dengan kueri pratinjau dan mutasi tiruan; `diminta` mencatat nominal yang benar-benar dikueri. */
  const bukaTopup = ({ pratinjau, lanjut = false, ...prop } = {}) => {
    if (!lanjut) m.hasilTakPasti.penyimpanKunciHasilTidakPasti.bersihkan();
    const diminta = [];
    const kirimBuat = [];
    globalThis.__uji = {
      state: AKUN,
      queryClient: { invalidateQueries: () => {} },
      useQuery: (o) => {
        if (!o.enabled) return { data: undefined, isFetching: false, isError: false };
        const nominal = o.queryKey[3];
        if (diminta.at(-1) !== nominal) diminta.push(nominal);
        return pratinjau?.(nominal)
          ?? { data: { nominal, biaya_layanan: 353, total_bayar: nominal + 353 }, isFetching: false, isError: false };
      },
      useMutation: (o) => (o.mutationKey[1] === 'buat-tagihan-topup'
        ? mutasiTertahan(o, kirimBuat)
        : { mutate: () => {}, isPending: false }),
    };
    const r = renderDangkal(m.topup.default, { siswaId: 's1', isiSaldoDaring: true, onTutup: () => {}, ...prop });
    return {
      r,
      nominal: () => cariSemua(r.render(), (el, n) => n === 'input' && el.props.name === 'nominal')[0].props.value,
      diminta,
      kirimBuat,
      ketik: (nilai) => cariSemua(r.render(), (el, n) => n === 'input' && el.props.name === 'nominal')[0]
        .props.onChange({ target: { value: nilai } }),
      kirim: () => cariSemua(r.render(), (_el, n) => n === 'form')[0].props.onSubmit({ preventDefault() {} }),
      tombolBuat: () => cariSemua(r.render(), (el, n) => n === 'button' && el.props.type === 'submit')[0],
    };
  };

  it('ketikan cepat hanya menembak satu kueri pratinjau, dan ringkasan tidak pernah menampilkan angka lama', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const f = bukaTopup();
    assert.match(teks(f.r.render()), /Total bayar: Rp 50\.353/);
    assert.deepEqual(f.diminta, [50000]);

    for (const nilai of ['2000', '20000', '200000']) {
      f.ketik(nilai);
      t.mock.timers.tick(100);
      const isi = teks(f.r.render());
      assert.match(isi, /Menghitung biaya layanan/);
      assert.doesNotMatch(isi, /Total bayar|Rp 50\.353/);
      assert.equal(f.tombolBuat().props.disabled, true);
      f.kirim();
    }
    assert.deepEqual(f.diminta, [50000]);
    assert.equal(f.kirimBuat.length, 0, 'tagihan tidak boleh dibuat sebelum ringkasannya tampil');

    t.mock.timers.tick(350);
    assert.match(teks(f.r.render()), /Total bayar: Rp 200\.353/);
    assert.deepEqual(f.diminta, [50000, 200000]);
    assert.equal(f.tombolBuat().props.disabled, false);

    // Isian yang tidak sah langsung menyembunyikan ringkasan, tanpa menunggu jeda.
    f.ketik('');
    assert.doesNotMatch(teks(f.r.render()), /Ringkasan pembayaran/);
  });

  it('pratinjau yang ditolak 422 menampilkan alasannya dan menahan tombol Buat tagihan', () => {
    const f = bukaTopup({
      pratinjau: () => ({
        data: undefined,
        isFetching: false,
        isError: true,
        error: { response: { status: 422, data: { msg: 'Nominal QRIS melebihi batas maksimal Rp 10.000.000.' } } },
      }),
    });
    assert.match(teks(f.r.render()), /Nominal QRIS melebihi batas maksimal Rp 10\.000\.000/);
    assert.equal(f.tombolBuat().props.disabled, true);
    f.kirim();
    assert.equal(f.kirimBuat.length, 0);
  });

  it('tagihan ulang yang ternyata GAGAL tidak membuka instruksi bayar, dan percobaan berikutnya memakai kunci baru', () => {
    const f = bukaTopup();
    f.kirim();
    f.kirimBuat[0].gagal(PG_503);
    f.kirim();
    assert.equal(f.kirimBuat[1].badan.idempotency_key, f.kirimBuat[0].badan.idempotency_key, 'hasil belum pasti: kunci tetap');
    f.kirimBuat[1].berhasil({ tagihan: { ...TAGIHAN_VA, status: 'GAGAL', kode_bayar: null }, idempotent_replay: true });
    const isi = teks(f.r.render());
    assert.match(isi, /gagal dibuat/);
    assert.doesNotMatch(isi, /Instruksi isi saldo/);
    f.kirim();
    assert.notEqual(f.kirimBuat[2].badan.idempotency_key, f.kirimBuat[0].badan.idempotency_key);
  });

  const PG_503 = { response: { status: 503, data: { kode: 'PENYEDIA_PG_GALAT' } } };

  it('tagihan yang belum pasti memakai kunci semula sesudah nominal diubah lalu dikembalikan, juga bila isi lain ditolak', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const f = bukaTopup();
    const isi = (nilai) => { f.ketik(nilai); f.r.render(); t.mock.timers.tick(400); };
    f.kirim();
    f.kirimBuat[0].gagal(PG_503);
    isi('60000');
    assert.match(teks(f.r.render()), /Belum dapat dipastikan/, 'peringatannya tidak hilang karena isian lain');
    f.kirim();
    f.kirimBuat[1].gagal({ response: { status: 422, data: {} } });
    isi('50000');
    f.kirim();
    const kunci = f.kirimBuat.map((k) => k.badan.idempotency_key);
    assert.notEqual(kunci[1], kunci[0]);
    assert.equal(kunci[2], kunci[0]);
  });

  it('tagihan yang belum pasti atau masih berjalan bertahan saat dialog ditutup lalu dibuka lagi', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const lama = bukaTopup();
    lama.ketik('75000');
    lama.r.render();
    t.mock.timers.tick(400);
    lama.kirim();
    lama.r.bongkar();

    const baru = bukaTopup({ lanjut: true });
    assert.equal(baru.nominal(), '75000');
    baru.kirim();
    assert.equal(baru.kirimBuat.length, 0, 'kiriman pertama masih berjalan');
    assert.match(teks(baru.r.render()), /masih menunggu jawaban/);
    lama.kirimBuat[0].gagal(PG_503);
    baru.kirim();
    assert.equal(baru.kirimBuat[0].badan.idempotency_key, lama.kirimBuat[0].badan.idempotency_key);
    baru.kirimBuat[0].berhasil({ tagihan: TAGIHAN_VA, idempotent_replay: true });
    assert.match(teks(baru.r.render()), /8801099887766/);
  });

  it('tagihan yang berhasil dibuat sesudah dialog ditinggalkan: isi sama ditanyakan dulu, tagihan baru memakai kunci baru', () => {
    const lama = bukaTopup();
    lama.kirim();
    lama.r.bongkar();
    lama.kirimBuat[0].berhasil({ tagihan: TAGIHAN_VA });

    const baru = bukaTopup({ lanjut: true });
    baru.kirim();
    assert.equal(baru.kirimBuat.length, 0);
    const mutasi = () => cariSemua(baru.r.render(), (_el, n) => n === 'PilihanSudahBerhasil')[0].props.mutasi;
    assert.match(mutasi().pilihan.pesan, /sudah berhasil dibuat tadi.*TPG-20261226-ABC123/);
    const pilihan = renderDangkal(m.pilihan.default, { mutasi: mutasi() }).render();
    tombol(pilihan, /Buat tagihan baru/)[0].props.onClick();
    assert.notEqual(baru.kirimBuat[0].badan.idempotency_key, lama.kirimBuat[0].badan.idempotency_key);
    assert.equal(mutasi().pilihan, null);
    assert.equal(renderDangkal(m.pilihan.default, { mutasi: mutasi() }).render(), null);
  });

  it('tanpa ringkasan biaya tagihan baru tertahan, tetapi tagihan yang belum pasti tetap dapat dipulihkan', () => {
    for (const status of [503, 404]) {
      const f = bukaTopup({ pratinjau: () => ({ isError: true, isFetching: false, error: { response: { status } } }) });
      assert.equal(f.tombolBuat().props.disabled, true);
      f.kirim();
      assert.equal(f.kirimBuat.length, 0);
      assert.match(teks(f.r.render()), /Rincian biaya layanan belum dapat dimuat/);
      assert.doesNotMatch(teks(f.r.render()), /Total bayar/);
    }
    const lama = bukaTopup();
    lama.kirim();
    lama.kirimBuat[0].gagal({ response: { status: 504 } });
    lama.r.bongkar();
    const f = bukaTopup({ lanjut: true, pratinjau: () => ({ isError: true, isFetching: false, error: { response: { status: 503 } } }) });
    assert.equal(f.tombolBuat().props.disabled, false);
    f.kirim();
    assert.equal(f.kirimBuat[0].badan.idempotency_key, lama.kirimBuat[0].badan.idempotency_key);
  });

  it('demo wali membuka isi saldo secara bawaan; saat dimatikan tagihan lama tetap terbuka', () => {
    const halaman = (prop) => {
      globalThis.__uji = {
        state: AKUN,
        useQuery: () => ({ data: DOMPET, isPending: false, isError: false, fetchStatus: 'idle', refetch: () => {} }),
      };
      const r = renderDangkal(m.isi.default, { anak: { id: 's1' }, muatAnak: () => {}, ...prop });
      return { r, cari: (nama) => cariSemua(r.render(), (_el, n) => n === nama)[0]?.props };
    };
    const tombolIsi = (f) => tombol(renderDangkal(m.ringkasan.default, f.cari('RingkasanDompet')).render(), /^Isi saldo$/);

    const nyala = halaman({});
    assert.equal(tombolIsi(nyala).length, 1);
    nyala.cari('RingkasanDompet').onTopup();
    const dialog = nyala.cari('DialogTopup');
    assert.equal(dialog.isiSaldoDaring, true);
    assert.equal(bukaTopup(dialog).tombolBuat().props.disabled, false);

    const mati = halaman({ isiSaldoDaring: false });
    assert.equal(tombolIsi(mati).length, 0);
    mati.cari('DaftarTagihanTopup').onPilih(TAGIHAN_VA);
    assert.equal(mati.cari('DialogTopup').tagihanAwal.id, TAGIHAN_VA.id);
    assert.equal(mati.cari('DialogTopup').isiSaldoDaring, false);

    // Dialognya sendiri pun tidak membuka formulir atau memuat pratinjau selagi mati.
    const f = bukaTopup({ isiSaldoDaring: undefined });
    assert.equal(f.r.render(), null);
    assert.deepEqual(f.diminta, []);
    const lama = bukaTopup({ isiSaldoDaring: undefined, tagihanAwal: TAGIHAN_VA });
    assert.match(teks(lama.r.render()), /8801099887766/);
  });

  /** Halaman pengembalian saldo dengan jawaban server yang diatur per kiriman. */
  const bukaRefund = (jawab) => {
    const { penyimpanKunciHasilTidakPasti: penyimpan } = m.hasilTakPasti;
    penyimpan.bersihkan();
    const dikirim = [];
    globalThis.__uji = {
      state: AKUN,
      queryClient: { invalidateQueries: () => {} },
      useMutation: mutasiTiruan,
      kirim: (url, badan, opsi) => {
        assert.equal(opsi.sesiMasihSama(), true, 'pengajuan terikat pada sesi pengirimnya');
        dikirim.push(badan);
        return jawab.shift()();
      },
      useQuery: (opsi) => ({
        isPending: false,
        isError: false,
        data: opsi.queryKey[1] === 'topup-perlu-refund' ? { items: [] } : {
          nama_wali: 'Wali Utama',
          biaya_transfer: 2500,
          daftar_bank: [{ kode: 'BCA', nama: 'BCA' }, { kode: 'BNI', nama: 'BNI' }],
          items: [{
            siswa_id: 's-1', nama: 'Raka Alumni', status: 'alumni', nama_sekolah: 'SMAN 1', is_wali_utama: true, saldo: 30000, bisa_ajukan: true,
          }],
        },
      }),
    };
    const pasang = () => {
      const r = renderDangkal(m.refund.default);
      const isian = (i) => cariSemua(r.render(), (_el, n) => n === 'input')[i];
      return {
        r,
        buka: () => tombol(r.render(), /Ajukan pengembalian/)[0].props.onClick(),
        tutup: () => cariSemua(r.render(), (_el, n) => n === 'DialogWali')[0].props.onTutup(),
        dialog: () => cariSemua(r.render(), (_el, n) => n === 'DialogWali')[0],
        isi: ({ bank, nomor, nama, catatan }) => {
          if (bank) cariSemua(r.render(), (_el, n) => n === 'PilihanDaftar')[0].props.onChange(bank);
          [nomor, nama, catatan].forEach((nilai, i) => {
            if (nilai !== undefined) isian(i).props.onChange({ target: { value: nilai } });
          });
        },
        nomor: () => isian(0).props.value,
        kirim: async () => {
          cariSemua(r.render(), (_el, n) => n === 'form')[0].props.onSubmit({ preventDefault() {} });
          await tunggu();
        },
        pemberitahuan: () => cariSemua(r.render(), (_el, n) => n === 'Snackbar')[0].props.message,
      };
    };
    return { ...pasang(), pasang, dikirim, penyimpan };
  };
  const putus = () => Promise.reject({ response: { status: 504 } });
  const terjawab = (data, msg = 'Pengajuan diterima.') => () => Promise.resolve({ data: { msg, data } });

  it('PengembalianSaldoWali: peringatan, isian, dan kunci bertahan saat dialog ditutup lalu dibuka sesudah 504', async () => {
    const f = bukaRefund([putus, terjawab({ pengembalian: { status: 'MENUNGGU_SUPER_ADMIN' }, idempotent_replay: true })]);
    f.buka();
    // Tidak ada <select> mentah; memakai PilihanDaftar
    assert.equal(cariSemua(f.r.render(), (_el, n) => n === 'select').length, 0);
    f.isi({ nomor: '1234567890', catatan: 'rahasia keluarga' });
    await f.kirim();
    f.tutup();
    f.buka();
    assert.match(teks(f.r.render()), /Belum dapat dipastikan/);
    assert.equal(f.nomor(), '1234567890');
    await f.kirim();
    assert.equal(f.dikirim[1].idempotency_key, f.dikirim[0].idempotency_key);
    assert.match(f.pemberitahuan(), /sudah tercatat pada percobaan sebelumnya/);
    // Terjawab: pembukaan berikutnya bersih.
    f.buka();
    assert.doesNotMatch(teks(f.r.render()), /Belum dapat dipastikan/);
    assert.equal(f.nomor(), '');
  });

  it('PengembalianSaldoWali: isi yang berubah sesudah hasil belum pasti memakai kunci baru, isi semula memakai kunci lama', async () => {
    const f = bukaRefund([putus, putus, putus, putus, putus, putus]);
    f.buka();
    f.isi({ nomor: '1234567890' });
    await f.kirim();
    f.isi({ nomor: '9999999999' });
    await f.kirim();
    f.isi({ nomor: '1234567890', nama: 'Nama Lain' });
    await f.kirim();
    f.isi({ nama: 'Wali Utama', catatan: 'tolong cepat' });
    await f.kirim();
    f.isi({ catatan: '', bank: 'BNI' });
    await f.kirim();
    f.isi({ bank: 'BCA', nomor: '1234-567 890' });
    await f.kirim();
    const kunci = f.dikirim.map((b) => b.idempotency_key);
    assert.equal(new Set(kunci.slice(0, 5)).size, 5);
    assert.equal(kunci[5], kunci[0]);
  });

  it('PengembalianSaldoWali: penyimpan kunci tidak memuat rekening, nama, atau catatan', async () => {
    const f = bukaRefund([putus]);
    const tersimpan = [];
    const pasangAsli = f.penyimpan.pasang;
    f.penyimpan.pasang = (kunci, isi) => { tersimpan.push([kunci, isi]); pasangAsli(kunci, isi); };
    f.buka();
    f.isi({ nomor: '1234567890', nama: 'Budi Santoso', catatan: 'rahasia keluarga' });
    await f.kirim();
    f.penyimpan.pasang = pasangAsli;
    assert.ok(tersimpan.length >= 2);
    assert.doesNotMatch(JSON.stringify(tersimpan), /1234567890|Budi|rahasia/);
  });

  it('PengembalianSaldoWali: ulang yang sudah ditolak bukan keberhasilan, dan kiriman berikutnya memakai kunci baru', async () => {
    const f = bukaRefund([
      putus,
      terjawab({ pengembalian: { status: 'DITOLAK', alasan_tolak: 'Nama rekening berbeda.' }, idempotent_replay: true }, 'Pengajuan identik sudah diproses.'),
      terjawab({ pengembalian: { status: 'MENUNGGU_SUPER_ADMIN' }, idempotent_replay: false }),
    ]);
    f.buka();
    f.isi({ nomor: '1234567890' });
    await f.kirim();
    await f.kirim();
    const isi = teks(f.dialog());
    assert.match(isi, /tidak berjalan/);
    assert.match(isi, /Alasan: Nama rekening berbeda\./);
    assert.doesNotMatch(isi, /Belum dapat dipastikan/);
    assert.equal(f.pemberitahuan(), '');
    await f.kirim();
    assert.notEqual(f.dikirim[2].idempotency_key, f.dikirim[1].idempotency_key);
    assert.equal(f.pemberitahuan(), 'Pengajuan diterima.');
  });

  it('PengembalianSaldoWali: pengajuan yang masih berjalan tidak terkirim lagi sesudah halaman dibuka ulang', async () => {
    let lepaskan;
    const f = bukaRefund([
      () => new Promise((_ok, tolak) => { lepaskan = () => tolak({ response: { status: 504 } }); }),
      terjawab({ pengembalian: { status: 'MENUNGGU_SUPER_ADMIN' }, idempotent_replay: true }),
    ]);
    f.buka();
    f.isi({ nomor: '1234567890' });
    await f.kirim();
    assert.doesNotMatch(teks(f.r.render()), /Belum dapat dipastikan|masih menunggu/);
    f.r.bongkar();

    const baru = f.pasang();
    baru.buka();
    baru.isi({ nomor: '1234567890' });
    await baru.kirim();
    assert.equal(f.dikirim.length, 1);
    assert.match(teks(baru.r.render()), /masih menunggu jawaban/);
    lepaskan();
    await tunggu();
    assert.match(teks(baru.r.render()), /Belum dapat dipastikan/);
    await baru.kirim();
    assert.equal(f.dikirim[1].idempotency_key, f.dikirim[0].idempotency_key);
  });

  it('PengembalianSaldoWali: pengajuan yang berhasil sesudah halaman ditinggalkan ditanyakan dulu, isian tidak hilang', async () => {
    let lepaskan;
    const f = bukaRefund([
      () => new Promise((ok) => { lepaskan = () => ok({ data: { data: { pengembalian: { status: 'MENUNGGU_SUPER_ADMIN', kode_pengembalian: 'RFT-1' } } } }); }),
      terjawab({ pengembalian: { status: 'MENUNGGU_SUPER_ADMIN' } }),
    ]);
    f.buka();
    f.isi({ nomor: '1234567890' });
    await f.kirim();
    f.r.bongkar();
    lepaskan();
    await tunggu();

    const baru = f.pasang();
    baru.buka();
    baru.isi({ nomor: '1234567890' });
    await baru.kirim();
    assert.equal(f.dikirim.length, 1);
    const { mutasi } = cariSemua(baru.r.render(), (_el, n) => n === 'PilihanSudahBerhasil')[0].props;
    assert.match(mutasi.pilihan.pesan, /sudah berhasil dikirim tadi.*RFT-1/);
    assert.equal(baru.nomor(), '1234567890');
    mutasi.kirimBaru();
    await tunggu();
    assert.notEqual(f.dikirim[1].idempotency_key, f.dikirim[0].idempotency_key);
  });

  it('PengembalianSaldoWali: jawaban yang tiba sesudah ganti akun tidak menulis kunci atau peringatan ke sesi baru', async () => {
    let lepaskan;
    const f = bukaRefund([() => new Promise((_ok, tolak) => { lepaskan = () => tolak({ response: { status: 504 } }); })]);
    f.buka();
    f.isi({ nomor: '1234567890' });
    await f.kirim();
    f.penyimpan.bersihkan(); // sesi berganti
    lepaskan();
    await tunggu();
    assert.equal(f.penyimpan.ambil(m.kunciKirim.penandaRefundWali('s-1')), null);
    const baru = f.pasang();
    baru.buka();
    assert.doesNotMatch(teks(baru.r.render()), /Belum dapat dipastikan/);
    assert.equal(baru.nomor(), '');
  });

  it('PengembalianSaldoWali: peringatan bertahan sesudah pindah halaman; pengajuan yang ternyata aktif menuntaskannya', async () => {
    const f = bukaRefund([
      putus,
      () => Promise.reject({ response: { status: 409, data: { kode: 'PENGEMBALIAN_SUDAH_DIAJUKAN' } } }),
    ]);
    f.buka();
    f.isi({ nomor: '1234567890' });
    await f.kirim();
    const lagi = f.pasang();
    lagi.buka();
    assert.match(teks(lagi.r.render()), /Belum dapat dipastikan/);
    lagi.isi({ nomor: '5555555555' });
    await lagi.kirim();
    const isi = teks(lagi.dialog());
    assert.match(isi, /sedang diproses/);
    assert.doesNotMatch(isi, /Belum dapat dipastikan/);
  });

  it('PengembalianSaldoWali menampilkan Galat + Coba lagi saat API error, rincian PERLU_REFUND, dan hasil belum pasti', () => {
    globalThis.__uji = {
      state: AKUN,
      useQuery: () => ({ data: { items: [] }, isPending: false, isError: false }),
      useMutation: () => ({ mutate: () => {}, isPending: false }),
    };
    assert.equal(renderDangkal(m.refund.default).render(), null);

    // Galat API tidak boleh hilang / tampak kosong
    let refetchDipanggil = 0;
    globalThis.__uji = {
      state: AKUN,
      useQuery: () => ({
        data: undefined,
        isPending: false,
        isError: true,
        error: { response: { status: 500, data: { msg: 'Gangguan server pengembalian' } } },
        refetch: () => { refetchDipanggil += 1; },
      }),
      useMutation: () => ({ mutate: () => {}, isPending: false }),
    };
    const pohonGalat = renderDangkal(m.refund.default).render();
    const galatNode = cariSemua(pohonGalat, (_el, n) => n === 'Galat');
    assert.equal(galatNode.length, 2);
    galatNode[0].props.onAksi();
    galatNode[1].props.onAksi();
    assert.equal(refetchDipanggil, 2);

    // Tampilan murid lulus/pindah + dana PERLU_REFUND lengkap dengan biaya layanan & total bayar
    globalThis.__uji = {
      state: AKUN,
      useQuery: (opsi) => {
        if (opsi.queryKey?.[1] === 'topup-perlu-refund') {
          return {
            data: {
              items: [{
                id: 9,
                kode_tagihan: 'TPG-09',
                nama_siswa: 'Raka Alumni',
                nominal: 50000,
                biaya_layanan: 4000,
                total_bayar: 54000,
                status: 'PERLU_REFUND',
              }],
            },
            isPending: false,
            isError: false,
          };
        }
        return {
          data: {
            nama_wali: 'Wali Utama',
            biaya_transfer: 2500,
            daftar_bank: [{ kode: 'BCA', nama: 'BCA' }],
            items: [
              {
                siswa_id: 's-lulus',
                nama: 'Raka Alumni',
                status: 'alumni',
                nama_sekolah: 'SMAN 1',
                nis: '1001',
                is_wali_utama: true,
                saldo: 30000,
                bisa_ajukan: true,
                pengembalian_terakhir: null,
              },
            ],
          },
          isPending: false,
          isError: false,
        };
      },
      useMutation: () => ({ mutate: () => {}, isPending: false }),
    };
    const pohon = renderDangkal(m.refund.default).render();
    const teksSemua = teks(pohon);
    assert.match(teksSemua, /Raka Alumni/);
    assert.match(teksSemua, /Rp 30\.000/);
    assert.match(teksSemua, /Rp 54\.000/);
    assert.match(teksSemua, /Rp 4\.000/);
    assert.equal(tombol(pohon, /Ajukan pengembalian/).length, 1);
  });
});

const buatJwtTiruan = (payload) => {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.sig`;
};

describe('perbaikan tinjauan web (#1 mode terbatas wali alumni & #3 responsif 390px)', () => {
  it('Web #1: sesiDariResponsLogin, userSlice, dan persistensi mempertahankan aksesTerbatasRefund', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = buatJwtTiruan({
      userId: 99,
      name: 'Ibu Alumni',
      email: 'alumni@sekolah.test',
      role: 'wali siswa',
      aksesTerbatasRefund: true,
      exp,
    });
    const hasilLogin = m.sesiLogin.sesiDariResponsLogin({ accessToken: token, aksesTerbatasRefund: true }, 'dev-1');
    assert.equal(hasilLogin.user.aksesTerbatasRefund, true);

    const stateMasuk = m.userSlice.default(undefined, m.userSlice.setUser(hasilLogin.user));
    assert.equal(stateMasuk.aksesTerbatasRefund, true);

    // Transform rehidrasi membaca ulang klaim JWT tanpa menambah kunci baru ke BIDANG_USER_DISIMPAN
    assert.equal(m.persistensi.BIDANG_USER_DISIMPAN.includes('aksesTerbatasRefund'), false);
    const tersimpan = m.persistensi.transformSesi.in(stateMasuk, 'user');
    assert.equal(Object.hasOwn(tersimpan, 'aksesTerbatasRefund'), false);
    const pulih = m.persistensi.transformSesi.out(tersimpan, 'user');
    assert.equal(pulih.aksesTerbatasRefund, true);

    const stateKeluar = m.userSlice.default(stateMasuk, m.userSlice.clearUser());
    assert.equal(stateKeluar.aksesTerbatasRefund, false);
  });

  it('Web #1: useMenuWali menutup menu lain, LayoutWali mengalihkan rute non-kantin, BilahAtasWali menyembunyikan lonceng & profil', () => {
    const akunTerbatas = { user: { userId: 99, name: 'Ibu Alumni', role: 'wali siswa', aksesTerbatasRefund: true }, customizer: {} };
    globalThis.__uji = {
      state: akunTerbatas,
      location: { pathname: '/dashboard/wali', search: '' },
      useQuery: () => ({ data: undefined }),
    };

    let menu;
    let hitungan;
    renderDangkal(() => {
      menu = m.menuWali.useMenuWali();
      hitungan = m.menuWali.useHitunganWali();
      return null;
    });
    const tautanMenu = menu.filter((i) => i.href).map((i) => i.href);
    assert.deepEqual(tautanMenu, ['/dashboard/wali/kantin']);
    assert.deepEqual(hitungan, {});

    // Rute selain /dashboard/wali/kantin dialihkan lewat <Navigate replace />
    const alih = renderDangkal(m.layoutWali.default, {}).render();
    assert.equal(namaElemen(alih), 'Navigate');
    assert.equal(alih.props.to, '/dashboard/wali/kantin');
    assert.equal(alih.props.replace, true);

    // Di /dashboard/wali/kantin sendiri, layout merender KerangkaAdmin
    globalThis.__uji.location = { pathname: '/dashboard/wali/kantin', search: '' };
    const diKantin = renderDangkal(m.layoutWali.default, {}).render();
    assert.equal(namaElemen(diKantin), 'KerangkaAdmin');

    // Bilah atas menyembunyikan LoncengWali dan pilihan menu Profil
    const bilah = renderDangkal(m.bilahWali.default, { desktop: false }).render();
    assert.equal(cariSemua(bilah, (_el, n) => n === 'LoncengWali').length, 0);
    const menuProfil = cariSemua(bilah, (_el, n) => n === 'ProfileMenu')[0];
    assert.deepEqual(menuProfil.props.pilihan, []);
    const linkLogo = cariSemua(bilah, (el) => typeof el.props.to === 'string')[0];
    assert.equal(linkLogo.props.to, '/dashboard/wali/kantin');

    // KantinWali tidak memanggil GET /wali/anak dan menampilkan keterangan mode terbatas
    globalThis.__uji.anak = { list: [], anak: null, isLoading: false, isError: false, error: null, refetch: () => {} };
    const halKantin = renderDangkal(m.halaman.default).render();
    assert.deepEqual(globalThis.__uji.opsiAnak, { ambil: false });
    assert.match(teks(halKantin), /Pengembalian Saldo Kantin/);
    assert.match(teks(halKantin), /mode terbatas/i);
  });

  it('Web #3: baris pengembalian saldo memakai kelas vertikal responsif <=720px, tampilkan penutupan tunai & antrean PERLU_REFUND', () => {
    const css = readFileSync(new URL('./kantin.css', import.meta.url), 'utf8');
    assert.match(css, /@media \(max-width:720px\)[\s\S]*\.bw \.row\.knrfd-row\{flex-direction:column;align-items:stretch/);
    assert.match(css, /\.bw \.row\.knrfd-row \.knjml\.knrfd-aksi small\{display:block;white-space:normal\}/);
    assert.match(css, /\.bw \.row\.knrfd-row \.knjml\.knrfd-aksi \.btn-p\{width:100%\}/);

    globalThis.__uji = {
      state: AKUN,
      useQuery: (o) => {
        if (o.queryKey[1] === 'topup-perlu-refund') {
          return {
            data: {
              items: [
                {
                  id: 77,
                  kode_tagihan: 'TPG-REF-01',
                  nama_siswa: 'Raka Alumni',
                  nama_sekolah: 'SMAN 1',
                  metode: 'VA',
                  kanal: 'VA_BCA',
                  nominal: 50000,
                  status: 'PERLU_REFUND',
                },
              ],
            },
            isPending: false,
            isError: false,
          };
        }
        return {
          data: {
            nama_wali: 'Wali Utama',
            biaya_transfer: 2500,
            items: [
              {
                siswa_id: 's-kecil',
                nama: 'Salsa Alumni',
                status: 'alumni',
                nama_sekolah: 'SMAN 1',
                nis: '1002',
                is_wali_utama: true,
                saldo: 2000,
                bisa_ajukan: false,
                perlu_penutupan_tunai: true,
                pengembalian_terakhir: null,
              },
            ],
          },
          isPending: false,
          isError: false,
        };
      },
      useMutation: () => ({ mutate: () => {}, isPending: false }),
    };

    const pohon = renderDangkal(m.refund.default).render();
    const baris = cariSemua(pohon, (el, n) => n === 'li' && String(el.props.className || '').includes('knrfd-row'));
    assert.equal(baris.length, 2);
    const semuaTeks = teks(pohon);
    assert.match(semuaTeks, /Salsa Alumni/);
    assert.match(semuaTeks, /tunai oleh sekolah dan dicatat Super Admin/);
    assert.match(semuaTeks, /TPG-REF-01/);
    assert.match(semuaTeks, /Menunggu Pengembalian Super Admin/);
  });

  it('Wali alumni terbatas: melewati login mobile (tanpa 403) dan menutup /akun/ganti-password', () => {
    const apiMobileSrc = readFileSync(
      new URL('../../../components/wali-mobile/apiMobile.js', import.meta.url),
      'utf8',
    );
    assert.match(apiMobileSrc, /if\s*\(aksesTerbatasRefund\)\s*return\s*false/);

    const authLoginSrc = readFileSync(
      new URL('../../../views/authentication/authForms/AuthLogin.jsx', import.meta.url),
      'utf8',
    );
    assert.match(authLoginSrc, /aksesTerbatasRefund:\s*Boolean\(sesi\?\.aksesTerbatasRefund\)/);

    const gerbangSandiSrc = readFileSync(
      new URL('../../auth/GerbangGantiSandiAkun.jsx', import.meta.url),
      'utf8',
    );
    assert.match(gerbangSandiSrc, /aksesTerbatasRefund[\s\S]*\/dashboard\/wali\/kantin/);
  });
});
