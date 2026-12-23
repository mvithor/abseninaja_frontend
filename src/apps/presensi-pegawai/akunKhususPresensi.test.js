// Akun yang hanya mengisi presensi: tampilan kerangka guru dengan menu Presensi dan Unduh, tanpa satu pun panggilan di luar
// /api/v1/presensi-pegawai, dan halaman Unduh. Seluruh pohon kerangka dan halaman dijalankan (bukan dangkal) dengan hook
// tiruan yang menjalankan setiap kueri aktif, jadi panggilan dari anak sedalam apa pun tercatat.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const PRESENSI = '/dashboard/presensi-pegawai';
const UNDUH = `${PRESENSI}/unduh`;
const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const token = (klaim = {}) => `x.${b64({ exp: 4_000_000_000, sekolah_id: 's-1', ...klaim })}.y`;
const akun = (kode = ['presensi_pegawai'], lain = {}) => ({
  role: 'pegawai', isLoggedIn: true, accessToken: token({ aksesPresensiWeb: 'SAJA' }), userId: 7, sekolahId: 's-1',
  name: 'Sari Anggraini', sekolahNama: 'SMK Contoh', daftarPersona: kode.map((k) => ({ kode: k })),
  fiturAktif: ['presensi_pegawai'], fiturAktifDiketahui: true, ...lain,
});
const HARI = {
  tanggal: '2026-12-16', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:20:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [],
};
const DAFTAR = Array.from({ length: 16 }, (_, i) => ({
  tanggal: `2026-12-${String(i + 1).padStart(2, '0')}`, status: 'HADIR', masuk_at: '2026-12-01T00:00:00Z', pulang_at: null,
}));
const kosong = (nama) => `export default function ${nama}() { return null; }`;

let m;
const jendelaAsli = globalThis.window;
const dokumenAsli = globalThis.document;
before(async () => {
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  globalThis.document = { addEventListener() {}, removeEventListener() {}, activeElement: null };
  m = await muatModulUji({
    tata: 'src/layouts/full/FullLayout.jsx',
    presensi: 'src/views/apps/presensi-pegawai/PresensiGuru.jsx',
    unduh: 'src/views/apps/presensi-pegawai/UnduhPresensi.jsx',
    pilih: 'src/views/apps/presensi-pegawai/PilihPresensi.jsx',
    gerbang: 'src/apps/presensi-pegawai/GerbangFiturPresensi.jsx',
    sesi: 'src/utils/cacheSesi.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `const catat = (metode) => async (url) => { globalThis.__uji.panggilan.push(url); return { data: { data: {} } }; };
        export default { get: catat('get'), post: catat('post'), put: catat('put'), patch: catat('patch'), delete: catat('delete') };`,
      'hooks/useLogout$': 'export default () => () => {};',
      'susunTemaAdmin\\.js$': 'export const susunTemaAdmin = (luar) => ({ ...luar, admin: { warna: { latarHalaman: "kertas" } } });',
      'theme/susunTema\\.js$': 'export const susunTema = () => ({ palette: { background: {} } });',
      '^react-helmet$': 'export function Helmet() { return null; }',
      'PenyediaPemilih$': kosong('PenyediaPemilih'),
      'vertical/sidebar/Sidebar$': kosong('SidebarLama'),
      'vertical/header/Header$': kosong('HeaderLama'),
      'horizontal/header/Header$': kosong('HeaderMendatar'),
      'customizer/Customizer$': kosong('Customizer'),
      'navbar/Navbar$': kosong('Navbar'),
      '^src/utils/pustakaPdf$': `import * as asli from 'src/utils/pustakaPdf.js';
        export const galatMuatPdf = asli.galatMuatPdf;
        export const galatBuatPdf = asli.galatBuatPdf;
        export const muatPustakaPdf = () => globalThis.__uji.muat();`,
      'utils/unduhBerkas$': 'export const picuUnduhBlob = (blob, nama) => { globalThis.__uji.berkas.push({ blob, nama }); };',
    },
  });
});
after(() => { globalThis.window = jendelaAsli; globalThis.document = dokumenAsli; });

/** Lingkungan satu layar: setiap kueri aktif dijalankan, jadi alamatnya tercatat di `panggilan`. */
const siapkan = ({ user = akun(), pathname = PRESENSI, riwayat, muat } = {}) => {
  const u = {
    panggilan: [], kueri: [], berkas: [],
    state: { user, customizer: { activeMode: 'light', isLayout: 'boxed' } },
    location: { pathname },
    dispatch: () => {},
    queryClient: { getQueryCache: () => ({ getAll: () => [], findAll: () => [] }), getQueryState: () => undefined },
    muat,
    useQuery: (opsi) => {
      u.kueri.push(opsi);
      if (opsi.enabled !== false) Promise.resolve(opsi.queryFn?.()).catch(() => {});
      const [akar, , jenis] = opsi.queryKey;
      let data;
      if (akar === 'presensi-pegawai' && jenis === 'hari-ini') data = HARI;
      if (akar === 'presensi-pegawai' && jenis === 'riwayat') {
        return { refetch() {}, isPending: false, isError: false, data: { zona: 'Asia/Jakarta', daftar: DAFTAR }, ...riwayat };
      }
      return { refetch() {}, isPending: false, isError: false, data };
    },
    useMutation: () => ({ mutate() {}, isPending: false }),
    useInfiniteQuery: () => ({ data: undefined }),
  };
  globalThis.__uji = u;
  return u;
};

/** Menjalankan seluruh pohon: setiap komponen buatan sendiri dirender, anak dan prop-nya ditelusuri. */
const bentang = (akar) => {
  const elemen = [];
  const telusuri = (nilai, dalam) => {
    if (Array.isArray(nilai)) { nilai.forEach((n) => telusuri(n, dalam)); return; }
    if (!nilai?.$$typeof || dalam > 60) return;
    elemen.push(nilai);
    let tipe = nilai.type;
    while (tipe && typeof tipe === 'object' && tipe.type) tipe = tipe.type;
    const tiruan = typeof tipe === 'function' && globalThis.__ujiKomponen?.get(tipe.name) === tipe;
    let komponen = null;
    if (tipe?.render) komponen = (props) => tipe.render(props, { current: null });
    else if (typeof tipe === 'function' && !tiruan && !tipe.prototype?.isReactComponent) komponen = tipe;
    if (komponen) {
      const layar = renderDangkal(komponen, nilai.props);
      telusuri(layar.render(), dalam + 1);
      // Pewaktu milik efek (jam berjalan, jeda tombol) dibersihkan supaya proses uji selesai.
      layar.bongkar();
    }
    Object.values(nilai.props ?? {}).forEach((n) => telusuri(n, dalam + 1));
  };
  telusuri(akar, 0);
  return elemen;
};
const elemenDari = (komponen, props = {}) => ({ $$typeof: Symbol.for('react.transitional.element'), type: komponen, props });
const tunggu = async () => { for (let i = 0; i < 5; i += 1) await giliranBerikut(); };
const luarPresensi = (panggilan) => panggilan.filter((url) => !url.startsWith('/api/v1/presensi-pegawai/'));
// Alamat di dalam aplikasi saja (huruf Google Fonts milik kerangka guru bukan halaman).
const tautan = (elemen) => elemen.flatMap((el) => [el.props?.to, el.props?.href]).filter((t) => typeof t === 'string' && t.startsWith('/'));
const namaDari = (el) => {
  let t = el.type;
  while (t && typeof t === 'object') t = t.type ?? t.render;
  return typeof t === 'string' ? t : t?.name ?? '';
};

describe('kerangka akun khusus presensi', () => {
  it('memakai kerangkanya sendiri di portalnya, menu hanya Presensi dan Unduh, tanpa kata Guru', async () => {
    for (const jalur of [PRESENSI, `${PRESENSI}/riwayat`, UNDUH]) {
      const u = siapkan({ pathname: jalur });
      const elemen = bentang(elemenDari(m.tata.default));
      await tunggu();
      const nama = elemen.map(namaDari);
      assert.ok(nama.includes('KerangkaPresensi'), jalur);
      assert.ok(!nama.includes('KerangkaGuru'), jalur);
      for (const lama of ['SidebarLama', 'HeaderLama', 'LoncengNotifikasi']) assert.ok(!nama.includes(lama), `${lama} ${jalur}`);
      const menu = elemen.find((el) => el.props?.menuItems).props.menuItems;
      assert.deepEqual(menu.filter((i) => i.href).map((i) => [i.title, i.href]), [['Presensi', PRESENSI], ['Unduh', UNDUH]]);
      assert.deepEqual(luarPresensi(u.panggilan), [], jalur);
      // Perender uji memanggil tiap komponen dua kali, jadi yang dibandingkan alamat unik (TanStack menyatukan kunci sama).
      assert.deepEqual([...new Set(u.panggilan)], ['/api/v1/presensi-pegawai/konteks'], jalur);
      for (const t of tautan(elemen)) assert.ok(t === PRESENSI || t.startsWith(`${PRESENSI}/`), `${jalur} tautan ${t}`);
      assert.doesNotMatch(elemen.map((el) => teksPohon(el)).join(' '), /Guru|Ganti Password/i, jalur);
    }
  });

  it('kontrol positif: pohon penuh akun guru memanggil rute di luar presensi', async () => {
    const guru = akun(['guru_mapel', 'presensi_pegawai'], { accessToken: token() });
    const u = siapkan({ user: guru, pathname: '/dashboard/guru-sekolah' });
    bentang(elemenDari(m.tata.default));
    await tunggu();
    assert.ok(luarPresensi(u.panggilan).length >= 2, u.panggilan.join());
  });

  it('akun lain tidak berubah: tetap di kerangka semula', () => {
    for (const kode of [['guru_bk', 'presensi_pegawai'], ['waka_kurikulum', 'presensi_pegawai'], ['guru_lad', 'presensi_pegawai']]) {
      siapkan({ user: akun(kode) });
      assert.equal(cariNama(renderDangkal(m.tata.default).render(), 'KerangkaPresensi'), null, kode.join());
    }
    for (const jalur of ['/akun/ganti-password', '/dashboard/guru-sekolah']) {
      siapkan({ pathname: jalur });
      assert.equal(cariNama(renderDangkal(m.tata.default).render(), 'KerangkaPresensi'), null, jalur);
    }
  });

  it('halaman Presensi, Unduh, dan panel sakelar mati hanya memanggil rute presensi', async () => {
    for (const [nama, komponen] of [['presensi', m.presensi.default], ['unduh', m.unduh.default]]) {
      const u = siapkan({ pathname: PRESENSI });
      const elemen = bentang(elemenDari(komponen));
      await tunggu();
      assert.deepEqual(luarPresensi(u.panggilan), [], nama);
      assert.ok(tautan(elemen).every((t) => t.startsWith(PRESENSI)), nama);
    }
    const mati = siapkan({ user: akun(undefined, { fiturAktif: [] }) });
    const panel = bentang(elemenDari(m.gerbang.default, { portalAsal: 'presensi-pegawai' }));
    await tunggu();
    assert.deepEqual(mati.panggilan, []);
    assert.match(panel.map((el) => teksPohon(el)).join(' '), /belum diaktifkan/);
  });

  it('jumlah permintaan: Presensi dua (hari ini dan satu bulan), Unduh satu (satu bulan)', async () => {
    const alamat = async (komponen) => {
      const u = siapkan();
      bentang(elemenDari(komponen));
      await tunggu();
      return [...new Set(u.panggilan)].sort();
    };
    assert.deepEqual(await alamat(m.presensi.default), ['/api/v1/presensi-pegawai/hari-ini', '/api/v1/presensi-pegawai/riwayat']);
    assert.deepEqual(await alamat(m.unduh.default), ['/api/v1/presensi-pegawai/riwayat']);
  });
});

describe('rute Unduh', () => {
  it('terpasang di bawah pagar yang sama dengan rute presensi lain', () => {
    const router = readFileSync('src/routes/Router.jsx', 'utf8');
    const awal = router.indexOf('requirePortal="presensi-pegawai"');
    const blok = router.slice(awal, router.indexOf(']', awal));
    assert.match(blok, /path: 'riwayat'[\s\S]*path: 'unduh', element: <KhususPresensi><UnduhPresensi \/><\/KhususPresensi>/);
  });

  it('akun khusus presensi melihat halamannya; akun lain dialihkan ke Presensi', () => {
    siapkan();
    assert.equal(renderDangkal(m.pilih.KhususPresensi, { children: 'unduh' }).render(), 'unduh');
    for (const kode of [['guru_mapel', 'presensi_pegawai'], ['guru_bk', 'presensi_pegawai'], ['kepala_sekolah', 'presensi_pegawai']]) {
      siapkan({ user: akun(kode) });
      const hasil = renderDangkal(m.pilih.KhususPresensi, { children: 'unduh' }).render();
      assert.equal(namaDari(hasil), 'Navigate', kode.join());
      assert.deepEqual([hasil.props.to, hasil.props.replace], [PRESENSI, true]);
    }
  });
});

describe('halaman Unduh', () => {
  const halaman = (opsi) => {
    const u = siapkan({ pathname: UNDUH, ...opsi });
    const layar = renderDangkal(m.unduh.default);
    const pohon = () => layar.render();
    return { u, pohon };
  };
  const isiUnduh = (opsi) => {
    const s = halaman(opsi);
    const el = cariNama(s.pohon(), 'IsiUnduh');
    const layar = renderDangkal(el.type, el.props);
    const tombol = (teks) => cariSemua(layar.render(), (e) => e.type === 'button' && teksPohon(e) === teks)[0];
    return { ...s, isi: () => layar.render(), tombol };
  };

  it('satu bacaan riwayat per bulan dengan kunci yang sama dengan halaman Presensi; tidak boleh bulan depan', () => {
    const s = halaman();
    const pemilih = () => cariNama(s.pohon(), 'PemilihBulanPs').props;
    const aktif = () => {
      s.u.kueri.length = 0;
      s.pohon();
      return s.u.kueri.filter((o) => o.enabled !== false).map((o) => JSON.stringify(o.queryKey));
    };
    const bulanIni = pemilih().bulanMaks;
    assert.equal(pemilih().bulan, bulanIni);
    assert.deepEqual(aktif(), [`["presensi-pegawai",7,"riwayat","${bulanIni}"]`]);
    pemilih().onUbah('2026-11');
    assert.deepEqual(aktif(), ['["presensi-pegawai",7,"riwayat","2026-11"]']);
  });

  it('menekan tombol tidak meminta ulang: CSV dan PDF dibuat dari data yang ada', async () => {
    const doc = { output: () => new Blob(['pdf']) };
    let dipakai = 0;
    const s = isiUnduh({
      muat: async () => {
        dipakai += 1;
        class JsPdf { constructor() { Object.assign(this, doc, { internal: { pageSize: { getWidth: () => 210 } }, lastAutoTable: { finalY: 100 } }); } setFontSize() {} text() {} splitTextToSize(t) { return [t]; } }
        return { jsPDF: JsPdf, autoTable: () => {} };
      },
    });
    const sebelum = s.u.panggilan.length;
    await s.tombol('Unduh CSV').props.onClick();
    await s.tombol('Unduh PDF').props.onClick();
    await tunggu();
    assert.equal(s.u.panggilan.length, sebelum);
    assert.equal(dipakai, 1);
    assert.deepEqual(s.u.berkas.map((b) => b.nama.replace(/\d{4}-\d{2}/, 'B')), ['presensi-sari-anggraini-B.csv', 'presensi-sari-anggraini-B.pdf']);
  });

  it('sesi berganti selagi pustaka dimuat: tidak ada berkas dan tidak ada pesan', async () => {
    let lepas;
    const s = isiUnduh({ muat: () => new Promise((r) => { lepas = r; }) });
    const jalan = s.tombol('Unduh PDF').props.onClick();
    assert.ok(s.tombol('Menyiapkan PDF...'));
    m.sesi.naikkanGenerasiSesi();
    lepas({ jsPDF: class { constructor() { throw new Error('tidak boleh dibuat'); } }, autoTable: () => {} });
    await jalan;
    assert.deepEqual(s.u.berkas, []);
    assert.equal(cariSemua(s.isi(), (e) => e.props.role === 'alert').length, 0);
  });

  it('pustaka PDF gagal dimuat: galat tampil dan tombol dapat dicoba lagi', async () => {
    const s = isiUnduh({ muat: async () => { throw new Error('jaringan'); } });
    await s.tombol('Unduh PDF').props.onClick();
    const [galat] = cariSemua(s.isi(), (e) => e.props.role === 'alert');
    assert.match(teksPohon(galat), /Pustaka PDF gagal dimuat/);
    assert.equal(s.tombol('Unduh PDF').props.disabled, false);
    assert.deepEqual(s.u.berkas, []);
  });

  it('bulan tanpa catatan: kedua tombol nonaktif disertai penjelasan', () => {
    const s = isiUnduh({ riwayat: { data: { zona: 'Asia/Jakarta', daftar: [], presensi_mulai: null } } });
    assert.equal(s.tombol('Unduh PDF').props.disabled, true);
    assert.equal(s.tombol('Unduh CSV').props.disabled, true);
    const teks = teksPohon(s.isi());
    assert.match(teks, /Belum ada catatan presensi pada bulan ini\. Tombol unduh aktif bila sudah ada catatan/);
    assert.match(teks, /Belum ada presensi pegawai yang tercatat di sekolah ini/);
  });

  it('bulan tanpa baris sesudah presensi dicatat: cacah tanda hubung, bukan "0 dari 0" dan nol', () => {
    const s = isiUnduh({ riwayat: { data: { zona: 'Asia/Jakarta', daftar: [], presensi_mulai: '2026-10-01' } } });
    const pohon = s.isi();
    assert.doesNotMatch(teksPohon(pohon), /hari sekolah hadir/);
    assert.deepEqual(cariSemua(pohon, (e) => e.type === 'b').map((e) => teksPohon(e)), ['-', '-', '-', '-', '-']);
    assert.match(teksPohon(pohon), /Belum ada catatan presensi pada bulan ini/);
  });

  it('memuat, luring, dan galat (termasuk 429 dan sakelar mati) memakai keadaan halaman Presensi', () => {
    const lihat = (riwayat) => halaman({ riwayat }).pohon();
    assert.equal(cariSemua(lihat({ isPending: true, data: undefined }), (e) => e.props.className === 'sk').length, 1);
    assert.ok(cariNama(lihat({ isPending: true, fetchStatus: 'paused', data: undefined }), 'LuringPresensi'));
    const error = { status: 429, cakupanTenggat: 'x' };
    const galat = cariNama(lihat({ isError: true, error, data: undefined }), 'GalatPresensi');
    assert.equal(galat.props.galat, error);
    assert.equal(cariNama(lihat({ isError: true, error, data: undefined }), 'IsiUnduh'), null);
  });
});
