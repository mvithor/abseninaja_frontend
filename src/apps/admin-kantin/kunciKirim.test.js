// R3: sesudah hasil tidak pasti, isi yang sama dikirim ulang dengan kunci idempoten yang sama.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import {
  TIRUAN_KANTIN, isian, ketik, mutasiTiruan, satu, semua, tombol, tunggu,
} from './ujiKantin.js';

const A = '11111111-2222-4333-8444-555555555555';
const B = '22222222-2222-4333-8444-555555555555';
const PUTUS = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const HTTP = (status, data = {}) => Object.assign(new Error(String(status)), { response: { status, data } });

let m;
let terkirim;
let jawab; // satu fungsi per permintaan tulis; bawaan: berhasil

before(async () => {
  m = await muatModulUji({
    rq: '@tanstack/react-query',
    hasil: 'src/utils/hasilTidakPasti.js',
    kunci: 'src/apps/admin-kantin/kunciKirim.js',
    pos: 'src/views/apps/admin-kantin/KasirPosPage.jsx',
    dompetKasir: 'src/views/apps/admin-kantin/DompetSiswaPage.jsx',
    dompetSekolah: 'src/views/apps/admin-sekolah/kantin/DompetSekolahPage.jsx',
    trxKasir: 'src/views/apps/admin-kantin/TransaksiKantinPage.jsx',
    trxSekolah: 'src/views/apps/admin-sekolah/kantin/TransaksiSekolahPage.jsx',
    keuangan: 'src/views/apps/admin-sekolah/kantin/KeuanganSekolahPage.jsx',
    aksi: 'src/apps/admin-kantin/dompet/DompetAksiDialogs.jsx',
    reversal: 'src/apps/admin-kantin/transaksi/ReversalDialog.jsx',
    cair: 'src/apps/admin-sekolah/kantin/keuangan/PencairanDialogs.jsx',
  }, {
    tiruan: {
      ...TIRUAN_KANTIN,
      '(^|/)Alerts$': 'export default function Alerts() { return null; }',
    },
  });
});

const MENU = [
  { id: 1, nama_menu: 'Nasi', harga: 15000, kategori: 'makanan', is_tersedia: true },
  { id: 2, nama_menu: 'Teh', harga: 3000, kategori: 'minuman', is_tersedia: true },
];
let saldo;
const detailDompet = (id) => ({
  siswa: { id, nama: id === A ? 'Ani' : 'Budi', nis: '001', status: 'aktif' },
  dompet: { saldo, limit_harian: null, is_aktif: true, punya_pin: true, terkunci_sampai: null },
  pemakaian_hari_ini: 0,
});

beforeEach(() => {
  m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
  terkirim = [];
  jawab = [];
  saldo = 100000;
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    outlet: { profil: { kantin: { nama_kantin: 'K', saldo_mengendap: 0 } }, unitAktif: true },
    queryClient: new m.rq.QueryClient(),
    useMutation: mutasiTiruan,
    useInfiniteQuery: () => ({ data: { pages: [{ items: MENU }] }, hasNextPage: false }),
    useQuery: (opsi) => {
      const [nama] = opsi.queryKey;
      if (nama === 'kantin-menu') return { data: { items: MENU } };
      if (nama === 'kantin-dompet') {
        const sasaran = opsi.queryKey[3];
        return { data: sasaran?.siswa_id ? detailDompet(sasaran.siswa_id) : undefined };
      }
      return { data: undefined };
    },
    http: async (permintaan) => {
      terkirim.push(permintaan);
      const giliran = jawab.shift();
      return giliran ? giliran() : { data: { msg: 'Berhasil.', data: { idempotent_replay: false } } };
    },
  };
});

const gagal = (galat) => () => { throw galat; };
const replay = () => ({ data: { msg: 'Berhasil.', data: { idempotent_replay: true, transaksi: { id: 9 } } } });
const kunciKe = (i) => terkirim[i].data.idempotency_key;

// ---------------- Aturan murni ----------------

test('sasaran mengikuti isi: urutan barang diabaikan, jumlah, barang, murid, dan nominal dibedakan', () => {
  const { sasaranBelanja, sasaranTopup, sasaranPencairan } = m.kunci;
  const dasar = sasaranBelanja({ siswa_id: A, items: [{ menu_id: 1, jumlah: 2 }, { menu_id: 2, jumlah: 1 }] });
  assert.equal(sasaranBelanja({ siswa_id: A, items: [{ menu_id: 2, jumlah: 1 }, { menu_id: 1, jumlah: 2 }] }), dasar);
  assert.notEqual(sasaranBelanja({ siswa_id: A, items: [{ menu_id: 1, jumlah: 1 }, { menu_id: 2, jumlah: 1 }] }), dasar);
  assert.notEqual(sasaranBelanja({ siswa_id: B, items: [{ menu_id: 1, jumlah: 2 }, { menu_id: 2, jumlah: 1 }] }), dasar);
  assert.notEqual(sasaranTopup({ siswa_id: A, nominal: 1000 }), sasaranTopup({ siswa_id: A, nominal: 2000 }));
  assert.notEqual(sasaranPencairan(1, 1000), sasaranPencairan(2, 1000));
});

test('jawaban pasti melepas kunci; jawaban yang tidak menyatakan nasib percobaan terdahulu mempertahankannya', () => {
  const p = m.hasil.penyimpanKunciHasilTidakPasti;
  const catat = (galat) => m.kunci.catatJawabanKirim({
    sasaran: 's', variabel: { idempotency_key: 'k-1' }, galat, pesan: 'x',
  });
  for (const galat of [PUTUS(), HTTP(500), HTTP(502), HTTP(503), HTTP(504)]) {
    p.bersihkan();
    assert.equal(catat(galat), true);
    assert.equal(m.kunci.kunciTersimpan('s'), 'k-1');
  }
  for (const galat of [HTTP(401), HTTP(429), HTTP(409, { kode: 'KONFLIK_DATA' }), HTTP(403, { kode: 'KANTIN_NONAKTIF' })]) {
    assert.equal(catat(galat), false);
    assert.equal(m.kunci.kunciTersimpan('s'), 'k-1');
  }
  for (const galat of [HTTP(422, { kode: 'SALDO_TIDAK_CUKUP' }), HTTP(403, { kode: 'PIN_SALAH' }), HTTP(400), null]) {
    catat(PUTUS());
    catat(galat);
    assert.equal(m.kunci.kunciTersimpan('s'), null);
  }
});

// ---------------- Kasir POS ----------------

const pos = () => renderDangkal(m.pos.default, {});
const pilihMurid = (r, id) => satu(r, 'Autocomplete').props.onChange(null, { id });
const tambahMenu = (r, i) => semua(r.render(), 'CardActionArea')[i].props.onClick();
const formulirPin = (r) => cariSemua(r.render(), (el) => el.props.component === 'form'
  && cariSemua(el, (anak) => anak.props.id === 'pin_checkout').length > 0)[0];
const bayar = async (r, { dobel = false } = {}) => {
  tombol(r, 'Bayar Sekarang (Verifikasi PIN)').props.onClick();
  ketik(r, 'pin_checkout', '012345');
  const formulir = formulirPin(r);
  formulir.props.onSubmit({ preventDefault: () => {} });
  if (dobel) formulir.props.onSubmit({ preventDefault: () => {} });
  await tunggu();
};
const tutupDialogPin = (r) => satu(r, 'Dialog').props.onClose();
const peringatan = (r) => semua(r.render(), 'Alert').filter((el) => el.props.severity === 'warning').map(teksPohon);

test('POS: klik ganda tetap satu permintaan', async () => {
  const r = pos();
  pilihMurid(r, A);
  tambahMenu(r, 0);
  await bayar(r, { dobel: true });
  assert.equal(terkirim.length, 1);
});

test('POS: hasil tidak pasti diberi tahu, kunci sama walau dialog ditutup dan pindah murid lalu kembali', async () => {
  const r = pos();
  pilihMurid(r, A);
  tambahMenu(r, 0);
  jawab = [gagal(PUTUS()), gagal(HTTP(504)), gagal(HTTP(500))];
  await bayar(r);
  assert.ok(peringatan(r).some((t) => t.includes('belum pasti') && t.includes('Riwayat Transaksi')));
  assert.ok(satu(r, 'Alerts').props.error.includes('belum pasti'));

  tutupDialogPin(r);
  await bayar(r);
  assert.equal(kunciKe(1), kunciKe(0));

  tutupDialogPin(r);
  pilihMurid(r, B);
  assert.equal(peringatan(r).length, 0);
  pilihMurid(r, A);
  assert.ok(peringatan(r).length > 0);
  await bayar(r);
  assert.equal(kunciKe(2), kunciKe(0));
});

test('POS: isi keranjang atau murid berubah memakai kunci baru, kembali ke isi semula memakai kunci lama', async () => {
  const r = pos();
  pilihMurid(r, A);
  tambahMenu(r, 0);
  jawab = [gagal(PUTUS()), gagal(PUTUS()), gagal(PUTUS())];
  await bayar(r);
  tutupDialogPin(r);
  tambahMenu(r, 1);
  await bayar(r);
  assert.notEqual(kunciKe(1), kunciKe(0));
  tutupDialogPin(r);
  pilihMurid(r, B);
  await bayar(r);
  assert.notEqual(kunciKe(2), kunciKe(1));
  tutupDialogPin(r);
  pilihMurid(r, A);
  await bayar(r);
  assert.equal(kunciKe(3), kunciKe(1));
});

test('POS: saldo yang sudah terpotong tidak menghalangi kirim ulang, dan jawaban ulang disebut sudah tercatat', async () => {
  saldo = 15000;
  const r = pos();
  pilihMurid(r, A);
  tambahMenu(r, 0);
  jawab = [gagal(PUTUS()), replay];
  await bayar(r);
  saldo = 0; // percobaan pertama ternyata tersimpan
  tutupDialogPin(r);
  await bayar(r);
  assert.equal(terkirim.length, 2);
  assert.equal(kunciKe(1), kunciKe(0));
  assert.ok(satu(r, 'PeringatanTercatat').props.pesan.includes('sudah tercatat'));
  assert.equal(satu(r, 'Alerts').props.success, '');
  assert.match(satu(r, 'StrukTransaksiDialog').props.judul, /Sudah Tercatat/);
});

test('POS: berhasil atau ditolak melepas kunci sehingga kiriman berikutnya memakai kunci baru', async () => {
  const r = pos();
  pilihMurid(r, A);
  jawab = [gagal(PUTUS()), gagal(HTTP(422, { msg: 'Saldo dompet siswa tidak mencukupi.' })), gagal(PUTUS())];
  tambahMenu(r, 0);
  await bayar(r);
  tutupDialogPin(r);
  await bayar(r); // ditolak pasti
  tutupDialogPin(r);
  await bayar(r);
  assert.equal(kunciKe(1), kunciKe(0));
  assert.notEqual(kunciKe(2), kunciKe(0));
  tutupDialogPin(r);
  await bayar(r); // berhasil
  assert.equal(kunciKe(3), kunciKe(2));
  tambahMenu(r, 0);
  await bayar(r);
  assert.notEqual(kunciKe(4), kunciKe(2));
});

test('POS: hanya PIN salah atau terkunci yang mengosongkan PIN dan memutar kunci, bukan semua 403', async () => {
  const r = pos();
  pilihMurid(r, A);
  tambahMenu(r, 0);
  const kirimLagi = async () => {
    formulirPin(r).props.onSubmit({ preventDefault: () => {} });
    await tunggu();
  };
  const isiPin = () => isian(r, 'pin_checkout').props.value;
  jawab = [
    gagal(HTTP(403, { kode: 'KANTIN_NONAKTIF' })),
    gagal(HTTP(403, { kode: 'DOMPET_NONAKTIF' })),
    gagal(HTTP(403, { kode: 'PIN_SALAH' })),
    gagal(HTTP(423, { kode: 'PIN_TERKUNCI' })),
  ];
  await bayar(r);
  assert.equal(isiPin(), '012345');
  await kirimLagi(); // dompet nonaktif
  assert.equal(isiPin(), '012345');
  assert.equal(kunciKe(1), kunciKe(0));
  await kirimLagi(); // PIN salah
  assert.equal(kunciKe(2), kunciKe(0));
  assert.equal(isiPin(), '');
  ketik(r, 'pin_checkout', '012345');
  await kirimLagi(); // PIN terkunci
  assert.notEqual(kunciKe(3), kunciKe(2));
  assert.equal(isiPin(), '');
});

// ---------------- Isi saldo tunai (kasir dan admin sekolah) ----------------

for (const [judul, halaman, namaSiswa] of [
  ['kasir', () => m.dompetKasir.default, 'kantin-siswa'],
  ['admin sekolah', () => m.dompetSekolah.default, 'admin-sekolah-kantin-siswa'],
]) {
  test(`isi saldo ${judul}: kunci bertahan untuk murid dan nominal yang sama sesudah dialog dibuka ulang`, async () => {
    const murid = [A, B].map((id) => ({ id, nama: id, status: 'aktif', dompet: detailDompet(id).dompet }));
    globalThis.__uji.useQuery = (opsi) => {
      if (opsi.queryKey[0] === namaSiswa) {
        return { data: { items: murid, pagination: { total: 2 } }, isLoading: false, isError: false };
      }
      if (opsi.queryKey[0] === 'kantin-pencairan-ringkasan' || opsi.queryKey[0] === 'admin-sekolah-kantin-pengaturan') {
        return { data: { topup_tunai_ditutup: false }, isLoading: false, isError: false };
      }
      return { data: undefined, isLoading: false, isError: false };
    };
    const r = renderDangkal(halaman(), {});
    const isiSaldo = async (baris, nominal) => {
      semua(r.render(), 'Button').filter((el) => [].concat(el.props.children).includes('Top-Up'))[baris].props.onClick();
      const prop = satu(r, 'TopupDompetDialog').props;
      const dialog = renderDangkal(m.aksi.TopupDompetDialog, prop);
      ketik(dialog, 'nominal_topup', String(nominal));
      cariSemua(dialog.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
      await tunggu();
      const sesudah = satu(r, 'TopupDompetDialog').props;
      dialog.render(sesudah);
      return { dialog, sesudah };
    };
    jawab = [gagal(PUTUS()), gagal(PUTUS()), gagal(PUTUS()), replay];

    const pertama = await isiSaldo(0, 50000);
    assert.ok(peringatan(pertama.dialog).some((t) => t.includes('belum pasti')));
    pertama.sesudah.onTutup();
    await isiSaldo(1, 50000); // murid lain
    await isiSaldo(0, 20000); // nominal lain
    assert.notEqual(kunciKe(1), kunciKe(0));
    assert.notEqual(kunciKe(2), kunciKe(0));
    await isiSaldo(0, 50000);
    assert.equal(kunciKe(3), kunciKe(0));
    assert.ok(satu(r, 'PeringatanTercatat').props.pesan.includes('sudah tercatat'));
    assert.equal(satu(r, 'Alerts').props.success, '');
    await isiSaldo(0, 50000); // sesudah jawaban pasti: setoran baru
    assert.notEqual(kunciKe(4), kunciKe(0));
  });
}

// ---------------- Pembatalan (kasir dan admin sekolah) ----------------

for (const [judul, halaman, namaDetail] of [
  ['kasir', () => m.trxKasir.default, 'kantin-transaksi-detail'],
  ['admin sekolah', () => m.trxSekolah.default, 'admin-sekolah-kantin-transaksi-detail'],
]) {
  test(`pembatalan ${judul}: kunci transaksi yang sama bertahan walau dialog ditutup dan alasan diganti`, async () => {
    const trx = (id) => ({
      id, jenis_transaksi: 'BELANJA', kode_transaksi: `BLJ-${id}`, nominal: 1000, dibuat_pada: new Date().toISOString(),
    });
    globalThis.__uji.useQuery = (opsi) => {
      if (opsi.queryKey[0] === namaDetail) return { data: opsi.queryKey[2] ? trx(opsi.queryKey[2]) : undefined };
      if (opsi.queryKey[0].endsWith('transaksi')) return { data: { items: [trx(5), trx(6)] } };
      return { data: undefined };
    };
    const r = renderDangkal(halaman(), {});
    const batalkan = async (baris, alasan) => {
      semua(r.render(), 'Button').filter((el) => [].concat(el.props.children).includes('Struk'))[baris].props.onClick();
      satu(r, 'StrukTransaksiDialog').props.aksiTambahan.props.onClick();
      const dialog = renderDangkal(m.reversal.default, satu(r, 'ReversalDialog').props);
      ketik(dialog, 'alasan_reversal', alasan);
      cariSemua(dialog.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
      await tunggu();
      dialog.render(satu(r, 'ReversalDialog').props);
      return dialog;
    };
    jawab = [gagal(PUTUS()), gagal(HTTP(503)), gagal(PUTUS())];
    const pertama = await batalkan(0, 'Salah input');
    assert.ok(peringatan(pertama).some((t) => t.includes('belum pasti')));
    satu(r, 'ReversalDialog').props.onTutup();
    await batalkan(1, 'Salah input');
    assert.notEqual(kunciKe(1), kunciKe(0));
    await batalkan(0, 'Alasan yang lain');
    assert.equal(kunciKe(2), kunciKe(0));
  });
}

// ---------------- Pencairan ----------------

test('pencairan: kunci bertahan untuk unit dan nominal sama, baru bila berubah, dan saldo berkurang tidak menghalangi', async () => {
  let mengendap = 50000;
  globalThis.__uji.useQuery = (opsi) => (opsi.queryKey[0] === 'admin-sekolah-kantin-unit'
    ? { data: { items: [1, 2].map((id) => ({ id, nama_kantin: `K${id}`, saldo_mengendap: mengendap })) } }
    : { data: undefined });
  const r = renderDangkal(m.keuangan.default, {});
  const cairkan = async (dialog, unit, nominal) => {
    ketik(dialog, 'kantin_pencairan', String(unit));
    ketik(dialog, 'nominal_pencairan', String(nominal));
    cariSemua(dialog.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
    await tunggu();
    dialog.render(satu(r, 'BuatPencairanDialog').props);
  };
  const baru = () => {
    satu(r, 'TombolTambah').props.onClick();
    return renderDangkal(m.cair.BuatPencairanDialog, satu(r, 'BuatPencairanDialog').props);
  };
  jawab = [gagal(PUTUS()), gagal(PUTUS()), gagal(PUTUS()), replay];

  const dialog = baru();
  await cairkan(dialog, 1, 50000);
  assert.ok(peringatan(dialog).some((t) => t.includes('belum pasti')));
  await cairkan(dialog, 1, 40000); // dialog sama, nominal berubah
  await cairkan(dialog, 2, 40000); // unit berubah
  assert.notEqual(kunciKe(1), kunciKe(0));
  assert.notEqual(kunciKe(2), kunciKe(1));

  satu(r, 'BuatPencairanDialog').props.onTutup();
  mengendap = 0; // percobaan pertama ternyata tersimpan
  await cairkan(baru(), 1, 50000);
  assert.equal(terkirim.length, 4);
  assert.equal(kunciKe(3), kunciKe(0));
  assert.ok(satu(r, 'PeringatanTercatat').props.pesan.includes('sudah tercatat'));
  assert.equal(satu(r, 'Alerts').props.success, '');
});

test('pencairan: klik ganda tetap satu permintaan', async () => {
  globalThis.__uji.useQuery = (opsi) => (opsi.queryKey[0] === 'admin-sekolah-kantin-unit'
    ? { data: { items: [{ id: 1, nama_kantin: 'K1', saldo_mengendap: 50000 }] } }
    : { data: undefined });
  const r = renderDangkal(m.keuangan.default, {});
  const prop = satu(r, 'BuatPencairanDialog').props;
  const arg = { kantinId: 1, payload: { nominal: 1000, idempotency_key: 'k' } };
  prop.onKirim(arg);
  prop.onKirim(arg);
  await tunggu();
  assert.equal(terkirim.length, 1);
});
