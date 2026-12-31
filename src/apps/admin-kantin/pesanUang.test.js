// Tinjauan P1-1: pesan berhasil lama tidak boleh tampil lagi pada galat, hasil belum pasti, atau pra-validasi gagal.
// <Alerts> dipasang ulang tiap pesan galat berganti, jadi pesan berhasil harus sudah kosong saat itu.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import {
  TIRUAN_KANTIN, ketik, mutasiTiruan, satu, semua, tombol, tunggu,
} from './ujiKantin.js';

const A = '11111111-2222-4333-8444-555555555555';
const PUTUS = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });

let m;
let jawab; // satu fungsi per permintaan tulis; bawaan: berhasil
let saldo;

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    hasil: 'src/utils/hasilTidakPasti.js',
    pos: 'src/views/apps/admin-kantin/KasirPosPage.jsx',
    dompetKasir: 'src/views/apps/admin-kantin/DompetSiswaPage.jsx',
    dompetSekolah: 'src/views/apps/admin-sekolah/kantin/DompetSekolahPage.jsx',
    trxKasir: 'src/views/apps/admin-kantin/TransaksiKantinPage.jsx',
    trxSekolah: 'src/views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx',
    keuangan: 'src/views/apps/admin-sekolah/kantin/KeuanganSekolahPage.jsx',
    peringatan: 'src/apps/admin-kantin/PeringatanTercatat.jsx',
  }, {
    tiruan: {
      ...TIRUAN_KANTIN,
      '(^|/)Alerts$': 'export default function Alerts() { return null; }',
    },
  });
});

const MENU = [{ id: 1, nama_menu: 'Nasi', harga: 15000, kategori: 'makanan', is_tersedia: true }];
const detailDompet = () => ({
  siswa: { id: A, nama: 'Ani', nis: '001', status: 'aktif' },
  dompet: { saldo, limit_harian: null, is_aktif: true, punya_pin: true, terkunci_sampai: null },
  pemakaian_hari_ini: 0,
});
const trx = { id: 5, jenis_transaksi: 'BELANJA', kode_transaksi: 'BLJ-5', nominal: 1000, dibuat_pada: new Date().toISOString() };

beforeEach(() => {
  m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
  jawab = [];
  saldo = 100000;
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { profil: { kantin: { nama_kantin: 'K', saldo_mengendap: 0 } }, unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useInfiniteQuery: () => ({ data: { pages: [{ items: MENU }] } }),
    useQuery: (opsi) => {
      const nama = String(opsi.queryKey[0]);
      if (nama === 'kantin-dompet') return { data: opsi.queryKey[3]?.siswa_id ? detailDompet() : undefined };
      if (nama === 'kantin-pencairan-ringkasan' || nama === 'admin-sekolah-kantin-pengaturan') {
        return { data: { topup_tunai_ditutup: false }, isLoading: false, isError: false };
      }
      if (nama.endsWith('kantin-siswa')) return { data: { items: [{ ...detailDompet().siswa, dompet: detailDompet().dompet }] } };
      if (nama.endsWith('transaksi-detail')) return { data: opsi.queryKey[2] ? trx : undefined };
      if (nama.endsWith('transaksi')) return { data: { items: [trx] } };
      if (nama === 'admin-sekolah-kantin-unit') return { data: { items: [{ id: 1, nama_kantin: 'K1', saldo_mengendap: 50000 }] } };
      return { data: undefined };
    },
    http: async () => {
      const giliran = jawab.shift();
      return giliran ? giliran() : { data: { msg: 'Berhasil disimpan.', data: { idempotent_replay: false } } };
    },
  };
});

const gagalPutus = () => { throw PUTUS(); };
const pesan = (r) => satu(r, 'Alerts').props;

// Tiap halaman: cara membuka aksinya lalu mengirimnya sekali.
const HALAMAN = [
  ['dompet kasir', 'dompetKasir', (r, n) => {
    tombol(r, 'Top-Up').props.onClick();
    satu(r, 'TopupDompetDialog').props.onKirim({ siswa_id: A, nominal: 1000 * n, idempotency_key: `t-${n}` });
  }],
  ['dompet admin sekolah', 'dompetSekolah', (r, n) => {
    tombol(r, 'Top-Up').props.onClick();
    satu(r, 'TopupDompetDialog').props.onKirim({ siswa_id: A, nominal: 1000 * n, idempotency_key: `t-${n}` });
  }],
  ...[['pembatalan kasir', 'trxKasir'], ['pembatalan admin sekolah', 'trxSekolah']].map(([judul, kunci]) => [judul, kunci, (r, n) => {
    tombol(r, 'Struk').props.onClick();
    satu(r, 'StrukTransaksiDialog').props.aksiTambahan.props.onClick();
    satu(r, 'ReversalDialog').props.onKirim({ alasan: 'Salah input', idempotency_key: `r-${n}` });
  }]),
  ['pencairan', 'keuangan', (r, n) => {
    satu(r, 'BuatPencairanDialog').props.onKirim({ kantinId: 1, payload: { nominal: 1000 * n, idempotency_key: `c-${n}` } });
  }],
];

for (const [judul, halaman, kirim] of HALAMAN) {
  test(`${judul}: hasil belum pasti sesudah berhasil tidak menampilkan lagi pesan berhasil`, async () => {
    const r = renderDangkal(m[halaman].default, {});
    kirim(r, 1);
    await tunggu();
    assert.equal(pesan(r).success, 'Berhasil disimpan.');
    jawab = [gagalPutus];
    kirim(r, 2);
    await tunggu();
    assert.match(pesan(r).error, /belum pasti/);
    assert.equal(pesan(r).success, '');
  });
}

// ---------------- P2-1: jawaban "sudah tercatat" ----------------

const ulang = () => ({ data: { msg: 'Berhasil.', data: { idempotent_replay: true, transaksi: { id: 9 } } } });
const peringatanTercatat = (r) => satu(r, 'PeringatanTercatat').props;
const periksaPeringatan = (r) => {
  assert.equal(pesan(r).success, '', 'bukan pesan hijau yang hilang sendiri');
  assert.match(peringatanTercatat(r).pesan, /sudah tercatat/);
  assert.match(peringatanTercatat(r).pesan, /tidak (bertambah|terpotong|berkurang)/);
};

for (const [judul, halaman, kirim] of HALAMAN) {
  test(`${judul}: peringatan sudah tercatat menetap sampai ditutup atau kiriman baru diajukan`, async () => {
    const r = renderDangkal(m[halaman].default, {});
    assert.equal(peringatanTercatat(r).pesan, '');
    jawab = [ulang];
    kirim(r, 1);
    await tunggu();
    periksaPeringatan(r);
    peringatanTercatat(r).onTutup();
    assert.equal(peringatanTercatat(r).pesan, '');

    jawab = [ulang];
    kirim(r, 2);
    await tunggu();
    periksaPeringatan(r);
    kirim(r, 3);
    assert.equal(peringatanTercatat(r).pesan, '', 'dibersihkan begitu kiriman baru diajukan');
    await tunggu();
    assert.equal(pesan(r).success, 'Berhasil disimpan.');
    assert.equal(peringatanTercatat(r).pesan, '', 'tidak bertumpuk dengan pesan berhasil kiriman baru');
  });
}

test('peringatan tercatat: kuning, bertombol tutup, tanpa batas waktu; tanpa pesan tidak tampil', () => {
  let ditutup = 0;
  const onTutup = () => { ditutup += 1; };
  const [alert] = semua(renderDangkal(m.peringatan.default, { pesan: 'Sudah tercatat.', onTutup }).render(), 'Alert');
  assert.equal(alert.props.severity, 'warning');
  assert.equal(alert.props.closeText, 'Tutup');
  alert.props.onClose();
  assert.equal(ditutup, 1);
  assert.equal(semua(renderDangkal(m.peringatan.default, { pesan: '', onTutup }).render(), 'Alert').length, 0);
});

// ---------------- Kasir POS ----------------

const pilihMurid = (r) => satu(r, 'Autocomplete').props.onChange(null, { id: A });
const tambahMenu = (r) => semua(r.render(), 'CardActionArea')[0].props.onClick();
const bayar = async (r) => {
  tombol(r, 'Bayar Sekarang (Verifikasi PIN)').props.onClick();
  ketik(r, 'pin_checkout', '012345');
  cariSemua(r.render(), (el) => el.props.component === 'form'
    && cariSemua(el, (anak) => anak.props.id === 'pin_checkout').length > 0)[0]
    .props.onSubmit({ preventDefault: () => {} });
  await tunggu();
};
const sesudahBerhasil = async () => {
  const r = renderDangkal(m.pos.default, {});
  pilihMurid(r);
  tambahMenu(r);
  await bayar(r);
  assert.equal(pesan(r).success, 'Berhasil disimpan.');
  return r;
};

test('POS: murid berikutnya dan pembayaran yang belum pasti tidak menampilkan lagi pesan berhasil', async () => {
  const r = await sesudahBerhasil();
  pilihMurid(r);
  assert.equal(pesan(r).success, '');
  tambahMenu(r);
  jawab = [gagalPutus];
  await bayar(r);
  assert.match(pesan(r).error, /belum pasti/);
  assert.equal(pesan(r).success, '');
});

test('POS: pra-validasi yang gagal tidak menampilkan lagi pesan berhasil', async () => {
  const r = await sesudahBerhasil();
  saldo = 1000;
  tambahMenu(r);
  tombol(r, 'Bayar Sekarang (Verifikasi PIN)').props.onClick();
  assert.match(pesan(r).error, /tidak mencukupi/);
  assert.equal(pesan(r).success, '');
});
