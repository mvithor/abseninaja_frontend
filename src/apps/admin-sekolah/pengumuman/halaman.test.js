// Halaman Pengumuman: permintaan per halaman yang disaring server, cache per akun, keadaan layar, dialog bersama, dan
// sambungan menu, pencarian, rute, serta tautan dari kartu dasbor.
import { readFileSync } from 'node:fs';
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { bacaHalaman, keteranganDibaca, waktuButir } from './aturan.js';
import { KUNCI_DAFTAR, KUNCI_PENGUMUMAN, PER_HALAMAN, opsiDaftar, opsiHalaman, opsiRincian } from './api.js';
import { kelompokkanMenu } from '../../../layouts/admin-sekolah/kelompokMenu.js';
import { menuDatar } from '../../../layouts/admin-sekolah/pencarian.js';
import { RUTE_PENGUMUMAN } from '../../../theme/admin/rute.js';
import { susunMenuPortal } from '../../../layouts/full/vertical/sidebar/menuSekolah.js';

const ZONA = 'Asia/Jakarta';
const SEKARANG = Date.parse('2027-01-24T03:00:00Z');
const galatHttp = (status, data) => Object.assign(new Error('x'), { response: { status, data } });
const BUTIR = {
  id: 'a1', judul: '<b>Rapor</b>', tujuan: ['wali', 'murid'], cakupan: 'semua', status: 'terkirim',
  terkirimAt: '2027-01-24T01:00:00Z', jadwalKirimAt: null, dibuatAt: '2027-01-23T01:00:00Z', penerima: 1080, dibaca: 810,
};
const BARIS = { id: 'a1', judul: 'Rapor', tujuan: ['wali'], cakupan: 'kelas', status: 'terkirim', penerima: 2, dibaca: 1 };

describe('permintaan halaman', () => {
  const akun = { userId: 'u1', sekolahId: 's1' };

  it('satu GET per halaman; status dan halaman dikirim ke server', async () => {
    const jalur = [];
    const klien = { get: async (j) => { jalur.push(j); return { data: { data: [BARIS], meta: { total: 41 } } }; } };
    const hasil = await opsiHalaman(klien, { ...akun, status: '', halaman: 3 }).queryFn();
    await opsiHalaman(klien, { ...akun, status: 'terjadwal', halaman: 1 }).queryFn();
    assert.deepEqual(jalur, [
      `/api/v1/admin-sekolah/pengumuman?halaman=3&per_halaman=${PER_HALAMAN}`,
      `/api/v1/admin-sekolah/pengumuman?halaman=1&per_halaman=${PER_HALAMAN}&status=terjadwal`,
    ]);
    assert.equal(hasil.total, 41);
    assert.equal(hasil.butir[0].judul, 'Rapor');
  });

  it('kunci memuat akun dan sekolah, berawalan sama dengan kartu supaya satu invalidasi menyegarkan keduanya', () => {
    const kunci = opsiHalaman({}, { ...akun, status: '', halaman: 1 }).queryKey;
    assert.deepEqual(kunci.slice(0, KUNCI_DAFTAR.length), [...KUNCI_DAFTAR]);
    assert.ok(kunci.includes('u1') && kunci.includes('s1'));
  });

  it('daftar terbaru dan rincian berkunci akun dan sekolah, tetap di bawah awalan yang diinvalidasi', () => {
    const lain = [{ ...akun, userId: 'u2' }, { ...akun, sekolahId: 's2' }];
    const terbaru = (a) => opsiDaftar({}, a).queryKey;
    const rinci = (a) => opsiRincian({}, { ...a, id: 7 }).queryKey;
    for (const kunciDari of [terbaru, rinci]) {
      for (const beda of lain) assert.notDeepEqual(kunciDari(akun), kunciDari(beda), JSON.stringify(beda));
    }
    assert.deepEqual(terbaru(akun).slice(0, KUNCI_DAFTAR.length), [...KUNCI_DAFTAR]);
    assert.notDeepEqual(terbaru(akun), opsiHalaman({}, { ...akun, status: '', halaman: 1 }).queryKey);
    assert.equal(rinci(akun)[0], KUNCI_PENGUMUMAN);
    assert.equal(rinci(akun).at(-1), 7);
  });

  it('data sebelumnya hanya dipertahankan untuk akun, sekolah, dan saringan yang sama', () => {
    const opsi = opsiHalaman({}, { ...akun, status: '', halaman: 2 });
    const dari = (ubah) => ({ queryKey: opsiHalaman({}, { ...akun, status: '', halaman: 1, ...ubah }).queryKey });
    assert.equal(opsi.placeholderData('lama', dari({})), 'lama');
    for (const ubah of [{ userId: 'u2' }, { sekolahId: 's2' }, { status: 'ditarik' }]) {
      assert.equal(opsi.placeholderData('lama', dari(ubah)), undefined, JSON.stringify(ubah));
    }
    assert.equal(opsi.placeholderData(undefined, undefined), undefined);
  });

  it('jawaban tanpa jumlah total ditolak', () => {
    for (const badan of [{ data: [] }, { data: [], meta: {} }, { data: [], meta: { total: null } }, { meta: { total: 1 } }]) {
      assert.throws(() => bacaHalaman(badan), /Bentuk jawaban/, JSON.stringify(badan));
    }
    assert.deepEqual(bacaHalaman({ data: [], meta: { total: 0 } }), { butir: [], total: 0 });
  });

  it('waktu dan jumlah dibaca mengikuti status', () => {
    const w = (ubah) => waktuButir({ ...BUTIR, ...ubah }, ZONA, SEKARANG);
    assert.equal(w({}), 'Dikirim 24 Jan pukul 08.00');
    const belum = { terkirimAt: null, jadwalKirimAt: '2027-01-26T00:00:00Z' };
    assert.equal(w({ ...belum, status: 'terjadwal' }), 'Jadwal 26 Jan pukul 07.00');
    assert.equal(w({ ...belum, status: 'dibatalkan' }), 'Jadwal 26 Jan pukul 07.00');
    assert.equal(w({ ...belum, status: 'mengirim' }), 'Dibuat 23 Jan pukul 08.00');
    assert.equal(w({ terkirimAt: null, dibuatAt: null }), '-');
    assert.equal(keteranganDibaca(BUTIR), '810 dari 1.080');
    assert.equal(keteranganDibaca({ ...BUTIR, status: 'terjadwal' }), 'Belum dikirim');
    assert.equal(keteranganDibaca({ ...BUTIR, status: 'dibatalkan' }), 'Tidak dikirim');
    assert.equal(keteranganDibaca({ ...BUTIR, status: 'mengirim', penerima: 0 }), '-');
  });
});

describe('menu, pencarian, dan rute', () => {
  let menuAsli;
  before(async () => {
    menuAsli = (await muatModulUji({ data: 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx' })).data.default;
  });

  it('menu "Pengumuman" di grup Harian pada data menu asli dan ditemukan pencarian menu', () => {
    const menu = susunMenuPortal('admin-sekolah', menuAsli, {});
    const harian = kelompokkanMenu(menu).find((g) => g.label === 'Harian');
    assert.ok(harian.items.map((i) => i.title).includes('Pengumuman'));
    assert.deepEqual(menuDatar(menu).filter((i) => i.judul === 'Pengumuman').map((i) => i.href), [RUTE_PENGUMUMAN]);
  });

  it('rute berada di bawah penjaga akun admin sekolah', () => {
    const sumber = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');
    const awal = sumber.indexOf("path: 'dashboard/admin-sekolah'");
    const blok = sumber.slice(awal, sumber.indexOf("path: 'identitas-sekolah'", awal));
    assert.match(blok, /allowedRoles=\{\['admin sekolah'\]\}/);
    assert.match(blok, /path: 'pengumuman'/);
  });
});

describe('layar', () => {
  let mod;
  let kueri;
  let opsi;
  let param;

  before(async () => {
    mod = await muatModulUji({
      halaman: 'src/apps/admin-sekolah/pengumuman/HalamanPengumuman.jsx',
      tabel: 'src/apps/admin-sekolah/pengumuman/TabelPengumuman.jsx',
      kartu: 'src/apps/admin-sekolah/pengumuman/KartuPengumuman.jsx',
      // Dibundel bersama, jadi generasi sesinya instans yang sama dengan yang dibaca komponen.
      sesi: 'src/utils/cacheSesi.js',
    }, {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default {};',
        'konteksToast\\.js$': 'export const KonteksToast = {}; export const useToast = () => (t) => globalThis.__toastHalaman.push(t);',
        '^react-router-dom$': `
          export const Link = function Link() { return null; };
          export const useSearchParams = () => [globalThis.__param.nilai, (fn) => { globalThis.__param.nilai = fn(globalThis.__param.nilai); }];
        `,
        '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useTheme = () => globalThis.__temaHalaman; module.exports = m;",
      },
    });
    globalThis.__temaHalaman = { admin: { kurangiGerak: false, warna: new Proxy({}, { get: (_s, n) => String(n) }) } };
  });

  beforeEach(() => {
    param = { nilai: new URLSearchParams() };
    globalThis.__param = param;
    globalThis.__toastHalaman = [];
    kueri = { isError: false, isPending: false, data: { butir: [BUTIR], total: 1 }, refetch: () => {} };
    globalThis.__uji = {
      state: { user: { userId: 'u1', sekolahId: 's1', timezone_sekolah: ZONA } },
      useQuery: (o) => { opsi = o; return kueri; },
    };
  });

  // `IsiHalaman` diambil dari anak PenyediaToast.
  const buka = () => renderDangkal(mod.halaman.default().props.children.type);
  const satu = (layar, nama) => cariNama(layar.render(), nama);
  const tombol = (layar, teks) => cariSemua(layar.render(), (el, n) => n === 'Button' && teksPohon(el) === teks)[0];

  it('?rincian= dari lonceng membuka rincian itu lalu dibuang dari alamat; isian tidak sah tidak membuka apa pun', () => {
    param.nilai = new URLSearchParams('status=terkirim&rincian=a1');
    const layar = buka();
    assert.equal(satu(layar, 'DialogRincianPengumuman').props.id, 'a1');
    assert.equal(satu(layar, 'DialogRincianPengumuman').props.open, true);
    assert.equal(param.nilai.toString(), 'status=terkirim');
    param.nilai = new URLSearchParams('rincian=../1');
    assert.equal(satu(buka(), 'DialogRincianPengumuman'), null);
    assert.equal(param.nilai.toString(), '');
  });

  it('404: "belum tersedia", buat dan saringan nonaktif', () => {
    kueri = { isError: true, isPending: false, error: galatHttp(404, { error: 'Endpoint not found' }), data: undefined };
    const layar = buka();
    assert.match(teksPohon(satu(layar, 'Keterangan')), /Data belum tersedia/);
    assert.equal(tombol(layar, 'Buat pengumuman').props.disabled, true);
    assert.equal(satu(layar, 'Kartu').props.aksi.props.children.props.nonaktif, true);
  });

  it('memuat, galat bisa dicoba ulang, dan akses dicabut menyembunyikan data lama', () => {
    kueri = { isError: false, isPending: true, data: undefined };
    assert.ok(satu(buka(), 'Skeleton'));
    let diulang = 0;
    kueri = { isError: true, isPending: false, error: galatHttp(500, {}), data: undefined, refetch: () => { diulang += 1; } };
    tombol(buka(), 'Coba lagi').props.onClick();
    assert.equal(diulang, 1);
    kueri = { isError: true, isPending: false, error: galatHttp(403, {}), data: { butir: [BUTIR], total: 1 } };
    const layar = buka();
    assert.equal(satu(layar, 'TabelPengumuman'), null);
    assert.match(teksPohon(layar.render()), /tidak berhak/);
  });

  it('gagal menyegarkan: data lama tetap tampil dan dinyatakan belum terbaru', () => {
    kueri = { isError: true, isPending: false, error: galatHttp(500, {}), data: { butir: [BUTIR], total: 1 }, refetch: () => {} };
    const layar = buka();
    assert.ok(satu(layar, 'DataUsang'));
    assert.ok(satu(layar, 'TabelPengumuman'));
  });

  it('kosong tanpa saringan, kosong karena saringan, dan halaman di luar jangkauan dibedakan', () => {
    kueri.data = { butir: [], total: 0 };
    assert.equal(satu(buka(), 'Kosong').props.judul, 'Belum ada pengumuman');
    param.nilai = new URLSearchParams('status=ditarik');
    const saring = buka();
    assert.equal(satu(saring, 'Kosong').props.judul, 'Tidak ada pengumuman ditarik');
    satu(saring, 'Kosong').props.aksi.props.onClick();
    assert.equal(param.nilai.toString(), '');
    param.nilai = new URLSearchParams('halaman=9');
    kueri.data = { butir: [], total: 25 };
    const lewat = buka();
    assert.equal(satu(lewat, 'Kosong').props.judul, 'Halaman ini kosong');
    satu(lewat, 'Kosong').props.aksi.props.onClick();
    assert.equal(param.nilai.toString(), '');
  });

  it('saringan dan halaman dari URL dikirim ke server; ganti status kembali ke halaman pertama', () => {
    param.nilai = new URLSearchParams('status=terkirim&halaman=2');
    kueri.data = { butir: [BUTIR], total: 45 };
    const layar = buka();
    assert.deepEqual(opsi.queryKey.slice(-2), ['terkirim', 2]);
    const paginasi = satu(layar, 'Pagination').props;
    assert.deepEqual([paginasi.count, paginasi.page], [3, 2]);
    assert.match(teksPohon(layar.render()), /21 sampai 21 dari 45 pengumuman/);
    paginasi.onChange(null, 3);
    assert.equal(param.nilai.get('halaman'), '3');
    satu(layar, 'Kartu').props.aksi.props.children.props.onPilih('mengirim');
    assert.equal(param.nilai.toString(), 'status=mengirim');
    param.nilai = new URLSearchParams('status=ngawur');
    buka();
    assert.equal(opsi.queryKey.at(-2), '', 'status asing tidak diteruskan ke server');
  });

  it('penyegaran berkala hanya selama ada baris mengirim', () => {
    buka();
    const selang = (butir) => opsi.refetchInterval({ state: { data: { butir } } });
    assert.equal(selang([BUTIR]), false);
    assert.equal(selang([{ ...BUTIR, status: 'mengirim' }]), 5000);
    assert.equal(opsi.refetchInterval({ state: { data: undefined } }), false);
  });

  it('penyegaran berkala berhenti pada 403 dan endpoint belum ada', () => {
    buka();
    const selang = (error) => opsi.refetchInterval({ state: { data: { butir: [{ ...BUTIR, status: 'mengirim' }] }, error } });
    assert.equal(selang(null), 5000);
    assert.equal(selang(galatHttp(403, {})), false);
    assert.equal(selang(galatHttp(404, { error: 'Endpoint not found' })), false);
    assert.equal(selang(galatHttp(500, {})), 5000);
  });

  it('memakai dialog bersama; sesudah terkirim daftar kembali ke halaman pertama tanpa saringan', () => {
    param.nilai = new URLSearchParams('status=ditarik&halaman=2');
    const layar = buka();
    tombol(layar, 'Buat pengumuman').props.onClick();
    satu(layar, 'DialogBuatPengumuman').props.onBerhasil({ judul: 'Rapor' }, { id: 'b', status: 'terkirim' });
    assert.equal(param.nilai.toString(), '');
    assert.deepEqual(globalThis.__toastHalaman, [{ judul: 'Pengumuman dikirim', teks: 'Rapor' }]);
    satu(layar, 'TabelPengumuman').props.onBuka(BUTIR);
    const rincian = satu(layar, 'DialogRincianPengumuman').props;
    assert.deepEqual([rincian.id, rincian.cakupanAwal, rincian.open], ['a1', 'semua', true]);
  });

  it('tabel dan daftar ponsel menampilkan status, waktu, tujuan, dan dibaca; isi teks polos', () => {
    const dibuka = [];
    const pohon = renderDangkal(mod.tabel.default, { butir: [{ ...BUTIR, cakupan: 'kelas' }], zona: ZONA, onBuka: (p) => dibuka.push(p.id) }).render();
    const teks = teksPohon(pohon);
    assert.match(teks, /<b>Rapor<\/b>/);
    assert.match(teks, /Wali murid dan murid, kelas tertentu/);
    assert.match(teks, /810 dari 1\.080/);
    cariSemua(pohon, (el, n) => n === 'TableRow' && el.props.onClick)[0].props.onClick();
    cariSemua(pohon, (el, n) => n === 'ButtonBase' && el.props.onClick)[0].props.onClick();
    assert.deepEqual(dibuka, ['a1', 'a1']);
  });

  it('kartu dasbor menautkan "Lihat semua" hanya bila ada pengumuman, memakai kunci percobaan yang sama', () => {
    const tautan = () => cariSemua(renderDangkal(mod.kartu.default).render(), (el, n) => n === 'Button' && el.props.to === RUTE_PENGUMUMAN);
    kueri = { isError: false, isPending: false, data: [BUTIR] };
    assert.equal(tautan().length, 1);
    kueri = { isError: false, isPending: false, data: [] };
    assert.equal(tautan().length, 0);

    const simpanan = (layar) => {
      tombol(layar, 'Buat pengumuman').props.onClick();
      return satu(layar, 'DialogBuatPengumuman').props.penyimpanKunci;
    };
    const dariKartu = simpanan(renderDangkal(mod.kartu.default));
    kueri = { isError: false, isPending: false, data: { butir: [], total: 0 } };
    assert.equal(simpanan(buka()), dariKartu);
  });

  it('kunci percobaan terpisah per akun, sekolah, dan generasi sesi', () => {
    const kunci = (userId, sekolahId) => {
      globalThis.__uji.state.user = { userId, sekolahId, timezone_sekolah: ZONA };
      const layar = renderDangkal(mod.kartu.default);
      tombol(layar, 'Buat pengumuman').props.onClick();
      return satu(layar, 'DialogBuatPengumuman').props.penyimpanKunci;
    };
    kueri = { isError: false, isPending: false, data: [] };
    const awal = kunci('u1', 's1');
    assert.equal(kunci('u1', 's1'), awal, 'kontrol positif: pemilik sama, penyimpan sama');
    const akunLain = kunci('u2', 's1');
    assert.notEqual(akunLain, awal);
    const sekolahLain = kunci('u2', 's2');
    assert.notEqual(sekolahLain, akunLain);
    mod.sesi.naikkanGenerasiSesi();
    assert.notEqual(kunci('u2', 's2'), sekolahLain);
  });
});
