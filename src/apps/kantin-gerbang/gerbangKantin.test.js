// Menu, rute, dan portal wali menurut sakelar kantin sekolah: mati tanpa data, mati dengan data, menyala, belum diketahui.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN } from '../admin-kantin/ujiKantin.js';
import { modeKantin, sakelarKantin } from './aturanKantin.js';
import { susunMenuPortal } from '../../layouts/full/vertical/sidebar/menuSekolah.js';

const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const akun = (role, fiturAktif, tambahan = {}) => ({
  role, userId: 5, accessToken: token, sekolahNama: 'SMK Uji', fiturAktif, fiturAktifDiketahui: true, ...tambahan,
});
const MATI = akun('admin sekolah', []);
const NYALA = akun('admin sekolah', ['kantin']);
const ADMIN_KANTIN_MATI = akun('admin kantin', []);
const UNIT = { items: [{ id: 1 }], pagination: { total: 1 } };
const TANPA_UNIT = { items: [], pagination: { total: 0 } };

let m;
before(async () => {
  m = await muatModulUji({
    gerbang: 'src/apps/kantin-gerbang/GerbangKantin.jsx',
    mode: 'src/apps/kantin-gerbang/useModeKantin.js',
    menuSekolah: 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx',
    menuKantin: 'src/layouts/admin-kantin/useMenuKantin.js',
    menuWali: 'src/layouts/wali/useMenuWali.js',
    lainnya: 'src/views/apps/wali/LainnyaWali.jsx',
    penyedia: 'src/apps/kantin-gerbang/PenyediaKantinWali.jsx',
    kantinWali: 'src/views/apps/wali/KantinWali.jsx',
    saatMati: 'src/apps/kantin-gerbang/PengembalianSaatMati.jsx',
    dataRefund: 'src/apps/wali/kantin/useKantinWali.js',
  }, {
    tiruan: {
      'utils/axiosInstance$': 'export default { get: async () => ({ data: {} }) };',
      'wali-data/useAnakWali$': 'export const useAnakTerpilih = () => globalThis.__uji.anak; export const useDaftarAnak = () => ({}); export const useDataAnak = () => ({}); export const KUNCI_ANAK = []; export const kunciData = () => [];',
      'wali-mobile/sesiMobile$': 'export const useSesiMobile = () => ({ status: "aktif", userId: 9 }); export const potretSesiMobile = () => null;',
      'useLogout$': 'export default () => () => {};',
    },
  });
});

const semua = (menu) => menu.flatMap((i) => [i, ...semua(i.children ?? [])]);
const hrefKantin = (menu) => semua(menu).map((i) => i.href).filter((h) => h && /kantin/.test(h));

describe('aturan sakelar dan mode', () => {
  it('menyala, mati, dan belum diketahui', () => {
    assert.equal(sakelarKantin(NYALA), 'aktif');
    assert.equal(sakelarKantin(MATI), 'mati');
    // Sesudah muat ulang: larik tersimpan yang memuat kantin tetap dipercaya, yang tidak memuatnya belum dipercaya.
    assert.equal(sakelarKantin({ ...NYALA, fiturAktifDiketahui: false }), 'aktif');
    assert.equal(sakelarKantin({ ...MATI, fiturAktifDiketahui: false }), 'belum');
    assert.equal(sakelarKantin({ role: 'admin sekolah', fiturAktif: [] }), 'belum');
  });

  it('admin sekolah butuh bukti riwayat; admin kantin selalu punya riwayat', () => {
    assert.equal(modeKantin(MATI, false), 'mati');
    assert.equal(modeKantin(MATI, true), 'riwayat');
    assert.equal(modeKantin({ ...MATI, fiturAktifDiketahui: false }, true), 'mati');
    assert.equal(modeKantin(ADMIN_KANTIN_MATI), 'riwayat');
    assert.equal(modeKantin(akun('admin kantin', ['kantin'])), 'aktif');
  });
});

describe('menu samping dan pencarian (sumber butirnya sama)', () => {
  const menu = (kantin) => susunMenuPortal('admin-sekolah', m.menuSekolah.default, { fiturAktif: kantin === 'aktif' ? ['kantin'] : [], kantin });
  const A = '/dashboard/admin-sekolah';

  it('mati tanpa data: tidak satu pun butir kantin; mati dengan data: admin kantin, transaksi, pencairan; menyala: kelimanya', () => {
    assert.deepEqual(hrefKantin(menu('mati')), []);
    assert.deepEqual(hrefKantin(menu('riwayat')).toSorted(), [`${A}/admin-kantin`, `${A}/kantin/pencairan`, `${A}/kantin/transaksi`]);
    assert.deepEqual(hrefKantin(menu('aktif')).toSorted(), [
      `${A}/admin-kantin`, `${A}/kantin`, `${A}/kantin/dompet`, `${A}/kantin/pencairan`, `${A}/kantin/transaksi`,
    ]);
  });

  it('daftar unit hanya diminta admin sekolah saat sakelar mati, dengan kunci halaman Unit Kantin', () => {
    for (const [user, diminta] of [[MATI, true], [NYALA, false], [ADMIN_KANTIN_MATI, false], [{ ...MATI, fiturAktifDiketahui: false }, false]]) {
      let opsi;
      globalThis.__uji = { state: { user }, useQuery: (o) => { opsi = o; return {}; } };
      renderDangkal(() => { m.mode.default(); return null; });
      assert.equal(opsi.enabled, diminta, `${user.role} ${user.fiturAktif}`);
      assert.deepEqual(opsi.queryKey, ['admin-sekolah-kantin-unit', 5, 'semua-tautan']);
      // Gerbang riwayat menunggu pengambilan ini: diulang paling banyak sekali.
      assert.deepEqual([opsi.retry, opsi.retryDelay], [1, 1000]);
    }
  });

  it('portal admin kantin saat mati: Dashboard, riwayat, dan pencairan', () => {
    globalThis.__uji = { state: { user: ADMIN_KANTIN_MATI }, useQuery: () => ({}) };
    let butir;
    renderDangkal(() => { butir = m.menuKantin.default(); return null; });
    assert.deepEqual(butir.filter((i) => i.href).map((i) => i.id), ['kantin-dashboard', 'kantin-transaksi', 'kantin-pencairan']);
  });
});

describe('gerbang rute', () => {
  const Halaman = () => null;
  const buka = (jenis, user, unit = { data: undefined, fetchStatus: 'idle' }, konteks = { status: 'pending', fetchStatus: 'idle' }) => {
    globalThis.__uji = {
      state: { user },
      useQuery: (o) => (o.queryKey[0] === 'konteks' ? konteks : unit),
    };
    const pohon = renderDangkal(m.gerbang.default, { jenis, children: { type: Halaman, props: {} } }).render();
    return {
      terpasang: pohon?.type === Halaman,
      memuat: pohon?.type?.name === 'Memuat',
      teks: teksPohon(pohon),
      tautan: cariSemua(pohon, (el) => typeof el.props.to === 'string').map((el) => el.props.to),
    };
  };

  it('menyala: halaman dipasang', () => {
    assert.ok(buka('jual', NYALA).terpasang);
    assert.ok(buka('riwayat', NYALA).terpasang);
  });

  it('mati tanpa data: keterangan saja, tanpa halaman dan tanpa tautan', () => {
    for (const jenis of ['jual', 'riwayat']) {
      const hasil = buka(jenis, MATI, { data: TANPA_UNIT });
      assert.equal(hasil.terpasang, false, jenis);
      assert.match(hasil.teks, /Kantin belum diaktifkan untuk sekolah ini/);
      assert.deepEqual(hasil.tautan, []);
    }
  });

  it('mati dengan data: riwayat dibuka, penjualan ditutup dengan jalan ke riwayat', () => {
    assert.ok(buka('riwayat', MATI, { data: UNIT }).terpasang);
    const jual = buka('jual', MATI, { data: UNIT });
    assert.equal(jual.terpasang, false);
    assert.deepEqual(jual.tautan, ['/dashboard/admin-sekolah/kantin/transaksi', '/dashboard/admin-sekolah/kantin/pencairan']);
  });

  it('riwayat saat daftar unit memuat ditahan; galat tidak mengunci', () => {
    assert.ok(buka('riwayat', MATI, { data: undefined, fetchStatus: 'fetching' }).memuat);
    assert.ok(buka('riwayat', MATI, { data: undefined, fetchStatus: 'idle' }).terpasang);
    assert.ok(buka('riwayat', MATI, { data: undefined, isFetched: true, fetchStatus: 'fetching' }).terpasang);
  });

  it('admin kantin saat mati: riwayat dibuka, kasir ditutup', () => {
    assert.ok(buka('riwayat', ADMIN_KANTIN_MATI).terpasang);
    const kasir = buka('jual', ADMIN_KANTIN_MATI);
    assert.equal(kasir.terpasang, false);
    assert.deepEqual(kasir.tautan, ['/dashboard/admin-kantin/transaksi', '/dashboard/admin-kantin/pencairan']);
  });

  it('sesudah muat ulang: menunggu konteks pertama; konteks gagal memasang halaman', () => {
    const basi = { ...MATI, fiturAktifDiketahui: false };
    assert.ok(buka('jual', basi, undefined, { status: 'pending', isFetched: false, fetchStatus: 'fetching' }).memuat);
    assert.ok(buka('jual', basi, { data: undefined }, { status: 'error', isFetched: true, fetchStatus: 'idle' }).terpasang);
  });

  it('semua rute kantin terbungkus', () => {
    const router = readFileSync(new URL('../../routes/Router.jsx', import.meta.url), 'utf8');
    for (const elemen of [
      'AdminKantinAdd', 'UnitKantinSekolahPage', 'DompetSekolahPage', 'DashboardAdminKantin',
      'KasirPosPage', 'MenuKantinPage', 'DompetSiswaPage',
    ]) {
      assert.match(router, new RegExp(`<GerbangKantin jenis="jual"><${elemen} ?/></GerbangKantin>`), elemen);
    }
    for (const elemen of ['AdminKantinList', 'AdminKantinEdit', 'TransaksiSekolahPage', 'KeuanganSekolahPage']) {
      assert.match(router, new RegExp(`<GerbangKantin jenis="riwayat"><${elemen}/></GerbangKantin>`), elemen);
    }
  });
});

describe('portal orang tua', () => {
  const WALI = { role: 'wali siswa', userId: 9 };
  const anak = (id, kantinAktif) => ({ id, nama: id, kelas: null, kantinAktif });
  const URL_KANTIN = '/dashboard/wali/kantin';

  let permintaanRefund;
  const tautan = (namaAnak, refund = undefined) => {
    permintaanRefund = [];
    globalThis.__uji = {
      state: { user: WALI },
      useQuery: (o) => {
        if (o.queryKey.includes('nama-anak')) return { data: namaAnak };
        if (!o.queryKey.includes('refund-anak')) return {};
        permintaanRefund.push(o);
        return { data: refund };
      },
    };
    let butir;
    renderDangkal(() => { butir = m.menuWali.useMenuWali(); return null; });
    // Halaman Lainnya menerima nilai dari penyedia yang dipasang tata letak wali.
    globalThis.__uji.konteks = renderDangkal(m.penyedia.default, { children: null }).render().props.value;
    const lainnya = renderDangkal(m.lainnya.default).render();
    return {
      menu: butir.some((i) => i.href === URL_KANTIN),
      lainnya: cariSemua(lainnya, (el) => el.props.to === URL_KANTIN).length > 0,
    };
  };

  it('menu dan halaman Lainnya memuat Kantin hanya bila ada anak berkantin', () => {
    assert.deepEqual(tautan(undefined), { menu: false, lainnya: false });
    assert.deepEqual(tautan({ data: [{ kantinAktif: false }] }), { menu: false, lainnya: false });
    assert.deepEqual(tautan({ data: [{ kantinAktif: false }, { kantinAktif: true }] }), { menu: true, lainnya: true });
  });

  const SALDO = { siswa_id: 1, saldo: 25000, pengembalian_terakhir: null };
  const RIWAYAT = { siswa_id: 2, saldo: 0, pengembalian_terakhir: { status: 'SELESAI' } };
  const NOL = { siswa_id: 3, saldo: 0, pengembalian_terakhir: null };
  // [keadaan daftar pengembalian, isinya, Kantin tampil]
  const KEADAAN = [
    ['bersaldo', [NOL, SALDO], true],
    ['bersaldo nol dengan riwayat pengembalian', [RIWAYAT], true],
    ['hanya bersaldo nol tanpa riwayat', [NOL], false],
    ['kosong', [], false],
  ];

  it('semua anak mati: Kantin di menu dan Lainnya hanya bila ada saldo atau riwayat pengembalian', () => {
    const mati = { data: [{ kantinAktif: false }, { kantinAktif: false }] };
    for (const [keadaan, items, tampil] of KEADAAN) {
      assert.deepEqual(tautan(mati, { items }), { menu: tampil, lainnya: tampil }, keadaan);
      assert.ok(permintaanRefund.length > 0 && permintaanRefund.every((o) => o.enabled), keadaan);
    }
  });

  const panel = (refund, tagihan = { data: { items: [] } }) => {
    globalThis.__uji = { state: { user: WALI }, useQuery: (o) => (o.queryKey.includes('refund-anak') ? refund : tagihan) };
    return renderDangkal(m.saatMati.default).render() !== null;
  };

  it('halaman saat mati: panel pengembalian hanya dipasang bila ada yang perlu ditampilkan', () => {
    for (const [keadaan, items, tampil] of KEADAAN) assert.equal(panel({ data: { items } }), tampil, keadaan);
    assert.equal(panel({ data: undefined, isFetched: false }), false, 'memuat');
    assert.equal(panel({ data: undefined, isFetched: true, isError: true }), true, 'galat');
    assert.equal(panel({ data: undefined, isFetched: true, isError: false }), true, 'diulang sesudah galat');
    assert.equal(panel({ data: { items: [NOL] } }, { data: { items: [{ id: 1 }] } }), true, 'dana top-up perlu dikembalikan');
  });

  it('daftar pengembalian tidak diminta bila ada anak berkantin, jawaban belum tiba, atau bidangnya tidak dikirim', () => {
    for (const namaAnak of [undefined, { data: [{ kantinAktif: false }, { kantinAktif: true }] }, { data: [{}] }]) {
      tautan(namaAnak);
      assert.ok(permintaanRefund.every((o) => o.enabled === false), JSON.stringify(namaAnak));
    }
  });

  it('memakai kunci cache daftar pengembalian halaman Kantin', () => {
    tautan({ data: [{ kantinAktif: false }] });
    const [menu] = permintaanRefund;
    renderDangkal(() => { m.dataRefund.useAnakLayakRefund(); return null; });
    assert.deepEqual(menu.queryKey, permintaanRefund.at(-1).queryKey);
  });

  const halaman = (list, pilih = 0) => {
    globalThis.__uji = {
      state: { user: WALI },
      anak: { list, anak: list[pilih], anakId: list[pilih]?.id, setAnakId: () => {}, refetch: () => {} },
    };
    const pohon = renderDangkal(m.kantinWali.default).render();
    const ada = (nama) => cariSemua(pohon, (_el, n) => n === nama).length > 0;
    return {
      isi: ada('IsiKantin'), pilihan: ada('BilahPilihAnak'), refund: ada('PengembalianSaldoWali'),
      disaring: ada('PengembalianSaatMati'), teks: teksPohon(pohon),
    };
  };

  it('semua anak mati: keterangan tanpa isi dompet, pengembalian saldo tetap ada', () => {
    const hasil = halaman([anak('a', false)]);
    assert.deepEqual([hasil.isi, hasil.pilihan, hasil.refund, hasil.disaring], [false, false, false, true]);
    assert.match(hasil.teks, /Kantin belum diaktifkan untuk sekolah ini/);
  });

  it('anak beda sekolah: yang mati tanpa isi dompet, yang menyala seperti biasa', () => {
    const list = [anak('a', false), anak('b', true)];
    assert.equal(halaman(list, 0).isi, false);
    assert.match(halaman(list, 0).teks, /belum diaktifkan untuk sekolah anak ini/);
    assert.equal(halaman(list, 0).pilihan, true);
    assert.equal(halaman(list, 1).isi, true);
  });

  it('panel pengembalian: tidak disaring bila ada anak berkantin, ditahan selagi daftar anak dimuat', () => {
    const campuran = halaman([anak('a', false), anak('b', true)]);
    assert.deepEqual([campuran.refund, campuran.disaring], [true, false]);
    assert.equal(halaman([]).disaring, true, 'tanpa anak berjalan');
    const dengan = (keadaan) => {
      globalThis.__uji = { state: { user: WALI }, anak: { list: [], anak: null, setAnakId: () => {}, refetch: () => {}, ...keadaan } };
      const pohon = renderDangkal(m.kantinWali.default).render();
      return ['PengembalianSaldoWali', 'PengembalianSaatMati'].map((nama) => cariSemua(pohon, (_el, n) => n === nama).length);
    };
    assert.deepEqual(dengan({ isLoading: true }), [0, 0]);
    assert.deepEqual(dengan({ isError: true, error: {} }), [1, 0]);
  });

  it('server tanpa bidang kantinAktif tidak menutup halaman', () => {
    assert.equal(halaman([anak('a', undefined)]).isi, true);
  });
});

describe('daftar admin kantin milik admin sekolah', () => {
  let daftar;
  before(async () => {
    daftar = await muatModulUji({ halaman: 'src/views/apps/admin-sekolah/admin-kantin/AdminKantinList.jsx' }, {
      tiruan: {
        ...TIRUAN_KANTIN,
        '^react-router-dom$': 'export const useLocation = () => ({}); export const useNavigate = () => () => {};',
      },
    });
  });

  const buka = (user, konteks = { status: 'success', isFetched: true, fetchStatus: 'idle' }) => {
    globalThis.__uji = {
      state: { user }, queryClient: {}, useMutation: () => ({ isPending: false }),
      useQuery: (o) => (o.queryKey[0] === 'konteks' ? konteks : { data: [] }),
    };
    const pohon = renderDangkal(daftar.halaman.default, {}).render();
    const ada = (nama) => cariSemua(pohon, (_el, n) => n === nama);
    const [tabel] = ada('AdminKantinTable');
    assert.ok(tabel.props.handleEdit && tabel.props.handleStatus, 'ubah dan nonaktifkan tetap ada');
    return ada('AddButton').length > 0;
  };

  it('sakelar mati: tanpa tombol Tambah; menyala: tombol Tambah ada', () => {
    assert.equal(buka(MATI), false);
    assert.equal(buka(NYALA), true);
  });

  it('sakelar belum diketahui: tombol ditahan sampai konteks menjawab; konteks gagal atau server lama menampilkannya', () => {
    // Juga sesi tanpa data sekolah, yang tidak ditahan gerbang rute.
    for (const user of [{ ...MATI, fiturAktifDiketahui: false }, { ...MATI, fiturAktifDiketahui: false, sekolahNama: null }]) {
      assert.equal(buka(user, { status: 'pending', isFetched: false, fetchStatus: 'fetching' }), false, 'memuat');
      assert.equal(buka(user, { status: 'success', isFetched: true, data: { fiturAktif: [] } }), false, 'konteks mati');
      assert.equal(buka(user, { status: 'error', isFetched: true, fetchStatus: 'idle' }), true, 'galat');
      assert.equal(buka(user, { status: 'success', isFetched: true, data: {} }), true, 'server lama');
    }
  });
});
