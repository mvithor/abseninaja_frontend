// R8: murid tidak aktif ditolak sebelum PIN; pembatalan kasir mengikuti batas 24 jam server.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { TIRUAN_KANTIN, mutasiTiruan, satu, semua, tombol } from './ujiKantin.js';

const ID = '11111111-2222-4333-8444-555555555555';
const JAM = 3600 * 1000;
let m;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    kantin: 'src/apps/admin-kantin/kantin.js',
    pos: 'src/views/apps/admin-kantin/KasirPosPage.jsx',
    trxKasir: 'src/views/apps/admin-kantin/TransaksiKantinPage.jsx',
    trxSekolah: 'src/views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx',
  }, { tiruan: TIRUAN_KANTIN });
});

const dompet = { saldo: 100000, limit_harian: null, is_aktif: true, punya_pin: true, terkunci_sampai: null };
const keranjang = [{ menu_id: 1, nama_menu: 'Nasi', harga: 1000, jumlah: 1 }];
const siapkan = (useQuery) => {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { profil: { kantin: {} }, unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useInfiniteQuery: () => ({
      data: { pages: [{ items: [{ id: 1, nama_menu: 'Nasi', harga: 1000, kategori: 'makanan' }] }] },
    }),
    useQuery,
  };
};

test('validasi checkout menolak murid tidak aktif sebelum PIN, juga saat kirim ulang', () => {
  const cek = (status, ubah = {}) => m.kantin.validasiCheckout({
    siswa: { id: ID, status }, dompet, keranjang, pin: '000000', ...ubah,
  });
  for (const status of ['nonaktif', 'mutasi_keluar', 'alumni']) {
    assert.match(cek(status), /tidak aktif/);
    assert.match(cek(status, { kirimUlang: true }), /tidak aktif/);
  }
  assert.equal(cek('aktif'), '');
  assert.equal(cek(undefined), '');
});

test('POS menandai murid tidak aktif dan tidak membuka dialog PIN', () => {
  for (const [status, ditolak] of [['alumni', true], ['aktif', false]]) {
    siapkan((opsi) => (opsi.queryKey[0] === 'kantin-dompet' && opsi.queryKey[3]?.siswa_id
      ? { data: { siswa: { id: ID, nama: 'Ani', status }, dompet, pemakaian_hari_ini: 0 } }
      : { data: undefined }));
    const r = renderDangkal(m.pos.default, {});
    satu(r, 'Autocomplete').props.onChange(null, { id: ID });
    semua(r.render(), 'CardActionArea')[0].props.onClick();
    const tanda = semua(r.render(), 'Chip').some((el) => el.props.label === 'Murid Tidak Aktif');
    assert.equal(tanda, ditolak);
    tombol(r, 'Bayar Sekarang (Verifikasi PIN)').props.onClick();
    assert.equal(satu(r, 'Dialog').props.open, !ditolak);
  }
});

const bukaStruk = (halaman, namaDetail, umurMs) => {
  const trx = {
    id: 5, jenis_transaksi: 'BELANJA', nominal: 1000, dibuat_pada: new Date(Date.now() - umurMs).toISOString(),
  };
  siapkan((opsi) => {
    if (opsi.queryKey[0] === namaDetail) return { data: opsi.queryKey[2] ? trx : undefined };
    if (opsi.queryKey[0].endsWith('transaksi')) return { data: { items: [trx] } };
    return { data: undefined };
  });
  const r = renderDangkal(halaman, {});
  semua(r.render(), 'Button').find((el) => [].concat(el.props.children).includes('Struk')).props.onClick();
  return satu(r, 'StrukTransaksiDialog').props.aksiTambahan;
};

test('kasir: tombol pembatalan hilang sesudah 24 jam dan diganti keterangan', () => {
  const baru = bukaStruk(m.trxKasir.default, 'kantin-transaksi-detail', 23 * JAM);
  assert.match(teksPohon(baru), /Reversal Transaksi/);
  const lama = bukaStruk(m.trxKasir.default, 'kantin-transaksi-detail', 25 * JAM);
  assert.equal(lama.props.onClick, undefined);
  assert.match(teksPohon(lama), /24 jam.*Admin Sekolah/);
});

test('admin sekolah: pembatalan tidak dibatasi 24 jam', () => {
  const lama = bukaStruk(m.trxSekolah.default, 'admin-sekolah-kantin-transaksi-detail', 200 * JAM);
  assert.equal(typeof lama.props.onClick, 'function');
});

test('batas pembatalan kasir sama dengan server: lewat saat usia >= 24 jam (selaras pencairan)', () => {
  const kini = new Date('2026-12-25T10:00:00.000Z');
  const lewat = (selisih) => m.kantin.lewatBatasBatalKasir(new Date(kini.getTime() - selisih).toISOString(), kini);
  assert.equal(lewat(24 * JAM - 1), false);
  assert.equal(lewat(24 * JAM), true);
  assert.equal(lewat(24 * JAM + 1), true);
  assert.equal(m.kantin.lewatBatasBatalKasir(null, kini), false);
});
