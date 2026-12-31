// R3: sesudah hasil tidak pasti, isi yang sama dikirim ulang dengan kunci idempoten yang sama.
import test, { afterEach, before, beforeEach } from 'node:test';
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
    mandiri: 'src/views/apps/admin-kantin/PencairanKantinPage.jsx',
    aksi: 'src/apps/admin-kantin/dompet/DompetAksiDialogs.jsx',
    reversal: 'src/apps/admin-kantin/transaksi/ReversalDialog.jsx',
    cair: 'src/apps/admin-sekolah/kantin/keuangan/PencairanDialogs.jsx',
    sudahBerhasil: 'src/apps/admin-kantin/DialogSudahBerhasil.jsx',
    pilihanUang: 'src/apps/admin-kantin/DialogPilihanUang.jsx',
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

// Interceptor menempelkan token sesudah pemeriksaan ini, jadi SETIAP jalur uang wajib meneruskannya ke axios.
afterEach(() => {
  for (const { url, sesiMasihSama } of terkirim) {
    assert.equal(typeof sesiMasihSama, 'function', `${url} tidak terikat pada sesi pengirimnya`);
  }
});

const gagal = (galat) => () => { throw galat; };
const replay = () => ({ data: { msg: 'Berhasil.', data: { idempotent_replay: true, transaksi: { id: 9 } } } });
const dibatalkan = (isi) => () => ({
  data: { msg: 'Permintaan pencairan identik sudah diproses.', data: { idempotent_replay: true, pencairan: { id: 9, status: 'DIBATALKAN', alasan_tolak: null, ...isi } } },
});
const kunciKe = (i) => terkirim[i].data.idempotency_key;

// ---------------- Aturan murni ----------------

test('sasaran mengikuti isi: urutan barang diabaikan, jumlah, barang, murid, dan nominal dibedakan', () => {
  const { lingkupPencairan, sasaranBelanja, sasaranTopup, sasaranPencairan } = m.kunci;
  const dasar = sasaranBelanja({ siswa_id: A, items: [{ menu_id: 1, jumlah: 2 }, { menu_id: 2, jumlah: 1 }] });
  assert.equal(sasaranBelanja({ siswa_id: A, items: [{ menu_id: 2, jumlah: 1 }, { menu_id: 1, jumlah: 2 }] }), dasar);
  assert.notEqual(sasaranBelanja({ siswa_id: A, items: [{ menu_id: 1, jumlah: 1 }, { menu_id: 2, jumlah: 1 }] }), dasar);
  assert.notEqual(sasaranBelanja({ siswa_id: B, items: [{ menu_id: 1, jumlah: 2 }, { menu_id: 2, jumlah: 1 }] }), dasar);
  assert.notEqual(sasaranTopup({ siswa_id: A, nominal: 1000 }), sasaranTopup({ siswa_id: A, nominal: 2000 }));
  const cair = { nominal: 1000, metode_pencairan: 'MANUAL', status: 'SELESAI' };
  assert.equal(sasaranPencairan(1, { ...cair, catatan: ' ', referensi_eksternal: '' }), sasaranPencairan('1', cair));
  for (const lain of [{ nominal: 2000 }, { metode_pencairan: 'TRANSFER_BANK' }, { status: 'MENUNGGU' }]) {
    assert.notEqual(lingkupPencairan(1, { ...cair, ...lain }), lingkupPencairan(1, cair));
    assert.notEqual(sasaranPencairan(1, { ...cair, ...lain }), sasaranPencairan(1, cair));
  }
  for (const lain of [{ catatan: 'x' }, { referensi_eksternal: 'x' }, { referensi_eksternal: 'X' }]) {
    assert.equal(lingkupPencairan(1, { ...cair, ...lain }), lingkupPencairan(1, cair));
    assert.notEqual(sasaranPencairan(1, { ...cair, ...lain }), sasaranPencairan(1, cair));
  }
  assert.notEqual(sasaranPencairan(2, cair), sasaranPencairan(1, cair));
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
  // Struk lama dan pengosongan keranjang menunggu tindakan kasir.
  assert.equal(satu(r, 'StrukTransaksiDialog').props.buka, false);
  assert.ok(tombol(r, 'Bayar Sekarang (Verifikasi PIN)'), 'keranjang tidak dikosongkan');
  assert.equal(satu(r, 'DialogPilihanUang').props.buka, true);
  satu(r, 'DialogPilihanUang').props.onLain();
  assert.match(satu(r, 'StrukTransaksiDialog').props.judul, /Sudah Tercatat/);
  assert.equal(satu(r, 'StrukTransaksiDialog').props.buka, true);
  assert.equal(tombol(r, 'Bayar Sekarang (Verifikasi PIN)'), undefined);
});

test('POS: pesanan baru yang isinya sama tetap dapat dibayar sesudah jawaban "sudah tercatat"', async () => {
  const r = pos();
  pilihMurid(r, A);
  tambahMenu(r, 0);
  jawab = [gagal(PUTUS()), replay];
  await bayar(r);
  tutupDialogPin(r);
  await bayar(r);
  satu(r, 'DialogPilihanUang').props.onAman();
  assert.equal(satu(r, 'StrukTransaksiDialog').props.buka, false);
  assert.ok(satu(r, 'PeringatanTercatat').props.pesan.includes('sudah tercatat'));
  await bayar(r);
  assert.notEqual(kunciKe(2), kunciKe(0));
  assert.equal(satu(r, 'PeringatanTercatat').props.pesan, '', 'peringatan lama tidak menemani hasil pesanan baru');
  assert.deepEqual(terkirim[2].data.items, terkirim[0].data.items);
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

test('pencairan: ulang yang barisnya sudah DIBATALKAN bukan "sudah tercatat", dan kiriman berikutnya memakai kunci baru', async () => {
  globalThis.__uji.useQuery = (opsi) => (opsi.queryKey[0] === 'admin-sekolah-kantin-unit'
    ? { data: { items: [{ id: 1, nama_kantin: 'K1', saldo_mengendap: 50000 }] } }
    : { data: undefined });
  const r = renderDangkal(m.keuangan.default, {});
  satu(r, 'TombolTambah').props.onClick();
  const dialog = renderDangkal(m.cair.BuatPencairanDialog, satu(r, 'BuatPencairanDialog').props);
  ketik(dialog, 'kantin_pencairan', '1');
  ketik(dialog, 'nominal_pencairan', '50000');
  const kirim = async () => {
    cariSemua(dialog.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
    await tunggu();
    dialog.render(satu(r, 'BuatPencairanDialog').props);
  };
  jawab = [gagal(PUTUS()), dibatalkan({ catatan: 'Salah unit.' })];
  await kirim();
  await kirim();
  assert.equal(kunciKe(1), kunciKe(0));
  const { buka, errorServer } = satu(r, 'BuatPencairanDialog').props;
  assert.equal(buka, true);
  assert.match(errorServer, /sudah dibatalkan.*Catatan: Salah unit\. Kirim lagi/);
  assert.equal(satu(r, 'PeringatanTercatat').props.pesan, '');
  assert.equal(satu(r, 'Alerts').props.success, '');
  assert.equal(satu(r, 'Alerts').props.error, '');
  assert.equal(peringatan(dialog).length, 0);
  // Dialog yang sama, isi yang sama: pencairan baru, bukan mengulang baris yang batal.
  await kirim();
  assert.notEqual(kunciKe(2), kunciKe(0));
  assert.equal(satu(r, 'Alerts').props.success, 'Berhasil.');
});

// ---------------- Tarik dana mandiri ----------------

const siapkanTarik = (ringkasan = {}) => {
  const keadaan = { saldo: 100000 };
  globalThis.__uji.outlet = { profil: { kantin: { id: 9, nama_kantin: 'K' } }, unitAktif: true };
  globalThis.__uji.useQuery = (opsi) => (opsi.queryKey[0] === 'kantin-pencairan-ringkasan'
    ? {
      isSuccess: true,
      data: { topup_tunai_ditutup: true, punya_rekening_disetujui: true, saldo_siap_cair: keadaan.saldo, minimal_tarik: 50000, ...ringkasan },
    }
    : { data: undefined });
  const pasang = () => {
    const r = renderDangkal(m.mandiri.default, {});
    const tombolTarik = () => semua(r.render(), 'Button').filter((el) => /Tarik Dana ke Rekening/.test(teksPohon(el)))[0];
    const dialog = () => semua(r.render(), 'Dialog').filter((el) => el.props.open)[0];
    return {
      r,
      tombolTarik,
      dialog,
      nominal: () => semua(dialog(), 'TextField')[0].props.value,
      kirim: async () => {
        cariSemua(dialog(), (_el, n) => n === 'form')[0].props.onSubmit({ preventDefault: () => {} });
        await tunggu();
      },
    };
  };
  return { keadaan, pasang };
};
const teksAlert = (pohon, warna) => semua(pohon, 'Alert').filter((el) => el.props.severity === warna).map(teksPohon).join(' | ');

test('tarik mandiri: 502 lalu ulang yang DIBATALKAN menampilkan alasannya, bukan "sudah tercatat", lalu memakai kunci baru', async () => {
  const f = siapkanTarik().pasang();
  f.tombolTarik().props.onClick();
  jawab = [gagal(HTTP(502, { kode: 'PENYEDIA_PG_GALAT' })), dibatalkan({ alasan_tolak: 'Rekening tujuan ditolak bank.', catatan: 'Setoran pekan ini' })];
  await f.kirim();
  assert.match(teksAlert(f.dialog(), 'warning'), /belum pasti/);
  await f.kirim();
  assert.equal(kunciKe(1), kunciKe(0));
  assert.match(teksAlert(f.dialog(), 'error'), /dibatalkan.*Alasan: Rekening tujuan ditolak bank\./);
  assert.doesNotMatch(teksAlert(f.dialog(), 'error'), /Setoran pekan ini/, 'catatan pedagang bukan alasan pembatalan');
  assert.equal(teksAlert(f.r.render(), 'warning').includes('belum pasti'), false);
  assert.equal(satu(f.r, 'PeringatanTercatat').props.pesan, '');
  assert.equal(satu(f.r, 'Alerts').props.success, '');
  await f.kirim();
  assert.notEqual(kunciKe(2), kunciKe(0));
});

test('tarik mandiri: sesudah pindah halaman dan saldo siap cair 0, peringatan dan kirim ulang dengan kunci sama tetap ada', async () => {
  const { keadaan, pasang } = siapkanTarik();
  const f = pasang();
  f.tombolTarik().props.onClick();
  jawab = [gagal(HTTP(504)), replay];
  await f.kirim();

  keadaan.saldo = 0;
  const lagi = pasang();
  assert.match(teksAlert(lagi.r.render(), 'warning'), /penarikan dana belum pasti/);
  assert.equal(lagi.tombolTarik().props.disabled, false);
  lagi.tombolTarik().props.onClick();
  assert.equal(lagi.nominal(), '100000');
  await lagi.kirim();
  assert.equal(kunciKe(1), kunciKe(0));
  assert.ok(satu(lagi.r, 'PeringatanTercatat').props.pesan.includes('sudah tercatat'));

  // Terjawab: peringatan dan jalan kirim ulangnya selesai, juga pada kunjungan berikutnya.
  const terakhir = pasang();
  assert.doesNotMatch(teksAlert(terakhir.r.render(), 'warning'), /belum pasti/);
  assert.equal(terakhir.tombolTarik().props.disabled, true);

  // Penarikan baru dari halaman yang masih memegang peringatan itu membersihkannya.
  keadaan.saldo = 100000;
  lagi.tombolTarik().props.onClick();
  await lagi.kirim();
  assert.equal(terkirim.length, 3);
  assert.equal(satu(lagi.r, 'PeringatanTercatat').props.pesan, '');
});

test('tarik mandiri: nominal lain yang terjawab tidak menghapus peringatan nominal yang masih belum pasti', async () => {
  const f = siapkanTarik().pasang();
  f.tombolTarik().props.onClick();
  jawab = [gagal(HTTP(504)), gagal(HTTP(422, { msg: 'Ditolak.' })), gagal(HTTP(401))];
  await f.kirim();
  semua(f.dialog(), 'TextField')[0].props.onChange({ target: { value: '60000' } });
  await f.kirim();
  assert.notEqual(kunciKe(1), kunciKe(0));
  assert.match(teksAlert(f.r.render(), 'warning'), /belum pasti/);
  // Jawaban yang bukan putusan (sesi habis) tidak melepas kunci lama.
  semua(f.dialog(), 'TextField')[0].props.onChange({ target: { value: '100000' } });
  await f.kirim();
  await f.kirim();
  assert.equal(kunciKe(2), kunciKe(0));
  assert.equal(kunciKe(3), kunciKe(0));
});

/** Satu pemasangan halaman pencairan sekolah dengan dialog terisi unit 1 dan Rp50.000. */
const pasangPencairan = () => {
  globalThis.__uji.useQuery = (opsi) => (opsi.queryKey[0] === 'admin-sekolah-kantin-unit'
    ? { data: { items: [{ id: 1, nama_kantin: 'K1', saldo_mengendap: 100000 }] } }
    : { data: undefined });
  const r = renderDangkal(m.keuangan.default, {});
  satu(r, 'TombolTambah').props.onClick();
  const dialog = renderDangkal(m.cair.BuatPencairanDialog, satu(r, 'BuatPencairanDialog').props);
  ketik(dialog, 'kantin_pencairan', '1');
  ketik(dialog, 'nominal_pencairan', '50000');
  return {
    r,
    dialog,
    kirim: async ({ metode = 'MANUAL', status = 'SELESAI', referensi = '' } = {}) => {
      dialog.render(satu(r, 'BuatPencairanDialog').props);
      ketik(dialog, 'metode_pencairan', metode);
      ketik(dialog, 'status_awal_pencairan', status);
      ketik(dialog, 'referensi_eksternal', referensi);
      cariSemua(dialog.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
      await tunggu();
      dialog.render(satu(r, 'BuatPencairanDialog').props);
    },
  };
};
const tercatat = (pencairan, ulang = true) => () => ({
  data: { msg: 'Berhasil.', data: { idempotent_replay: ulang, pencairan: { id: 9, status: 'SELESAI', ...pencairan } } },
});
/** Pilihan yang ditahan hook karena isi yang sama sudah berhasil; `null` bila tidak ada. */
const pilihan = (r) => satu(r, 'DialogSudahBerhasil').props.mutasi.pilihan;
/** Jawaban yang ditahan sampai `lepas` dipanggil. */
const tertunda = () => {
  let lepas;
  const janji = new Promise((ok, tolak) => { lepas = { ok, tolak }; });
  return { jawab: () => janji, lepas };
};

test('pencairan: kembali ke halaman selagi kiriman pertama berjalan tidak mengirim pencairan kedua', async () => {
  const pertama = tertunda();
  jawab = [pertama.jawab];
  const lama = pasangPencairan();
  await lama.kirim();
  assert.equal(peringatan(lama.dialog).length, 0, 'kiriman biasa tanpa peringatan');
  lama.r.bongkar();

  const baru = pasangPencairan();
  await baru.kirim();
  assert.equal(terkirim.length, 1);
  assert.ok(peringatan(baru.dialog).some((t) => t.includes('masih menunggu jawaban')));

  pertama.lepas.tolak(HTTP(504));
  await tunggu();
  assert.ok(peringatan(baru.dialog).some((t) => t.includes('belum pasti')));
  await baru.kirim();
  assert.equal(kunciKe(1), kunciKe(0));
});

test('pencairan: metode atau status awal lain yang ditolak tidak menghapus kunci semula, dan peringatannya tetap tampil', async () => {
  const f = pasangPencairan();
  jawab = [
    gagal(HTTP(504)),
    gagal(HTTP(409, { kode: 'IDEMPOTENCY_KONFLIK' })),
    gagal(HTTP(422, { kode: 'SALDO_KANTIN_TIDAK_CUKUP' })),
    replay,
  ];
  await f.kirim();
  await f.kirim({ metode: 'TRANSFER_BANK' });
  assert.ok(peringatan(f.dialog).some((t) => t.includes('belum pasti')), 'unit ini masih punya percobaan yang belum pasti');
  await f.kirim({ status: 'MENUNGGU' });
  await f.kirim();
  assert.equal(new Set([0, 1, 2].map(kunciKe)).size, 3);
  assert.equal(kunciKe(3), kunciKe(0));
  assert.ok(satu(f.r, 'PeringatanTercatat').props.pesan.includes('sudah tercatat'));
});

test('POS: pesanan yang masih berjalan tidak terbayar dua kali sesudah halaman kasir dibuka ulang', async () => {
  const pertama = tertunda();
  jawab = [pertama.jawab];
  const susun = () => {
    const r = pos();
    pilihMurid(r, A);
    tambahMenu(r, 0);
    return r;
  };
  const lama = susun();
  await bayar(lama);
  lama.bongkar();
  const baru = susun();
  await bayar(baru);
  assert.equal(terkirim.length, 1);
  assert.ok(peringatan(baru).some((t) => t.includes('masih menunggu jawaban')));

  // Berhasil tanpa sempat dibaca: kasir memilih dulu, keranjang utuh, dan tidak ada yang terkirim.
  pertama.lepas.ok({ data: { data: { transaksi: { id: 9, kode_transaksi: 'BLJ-9' }, idempotent_replay: false } } });
  await tunggu();
  tutupDialogPin(baru);
  await bayar(baru);
  assert.equal(terkirim.length, 1);
  assert.match(pilihan(baru).pesan, /sudah berhasil dibayar tadi.*BLJ-9\. Belum ada transaksi baru yang dibuat/);
  satu(baru, 'DialogSudahBerhasil').props.mutasi.tutupPilihan();
  assert.equal(pilihan(baru), null);
  assert.ok(tombol(baru, 'Bayar Sekarang (Verifikasi PIN)'));
  tutupDialogPin(baru);
  await bayar(baru);
  assert.equal(terkirim.length, 1, 'menutup pilihan bukan persetujuan');
  satu(baru, 'DialogSudahBerhasil').props.mutasi.kirimBaru();
  await tunggu();
  assert.equal(terkirim.length, 2);
  assert.notEqual(kunciKe(1), kunciKe(0));
});

const putuskan = async (f, cara) => { satu(f.r, 'DialogSudahBerhasil').props.mutasi[cara](); await tunggu(); };

/** Pencairan berhasil sesudah halamannya ditinggalkan; pilihan yang muncul lebih dulu dijawab "catat sebagai baru". */
const cairLaluTinggalkan = async (referensi, kode = 'PCR-1') => {
  const tahanan = tertunda();
  jawab.push(tahanan.jawab);
  const f = pasangPencairan();
  await f.kirim({ referensi });
  if (pilihan(f.r)) await putuskan(f, 'kirimBaru');
  f.r.bongkar();
  tahanan.lepas.ok(tercatat({ kode_pencairan: kode, referensi_eksternal: referensi || null }, false)());
  await tunggu();
};

test('pencairan yang berhasil sesudah halaman ditinggalkan: selalu ditanyakan apa pun nomor buktinya, isian tidak hilang', async () => {
  for (const [tadi, kini] of [['BUKTI-1', 'BUKTI-1'], ['BUKTI-1', 'BUKTI-2'], ['BUKTI-1', ''], ['', 'BUKTI-2'], ['', '']]) {
    m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
    terkirim = [];
    await cairLaluTinggalkan(tadi);
    const f = pasangPencairan();
    await f.kirim({ referensi: kini });
    assert.equal(terkirim.length, 1, `${tadi} lalu ${kini}`);
    assert.match(pilihan(f.r).pesan, tadi ? /PCR-1, status Selesai, nomor bukti BUKTI-1\./ : /PCR-1, status Selesai, tanpa nomor bukti\./);
    assert.equal(satu(f.r, 'BuatPencairanDialog').props.buka, true);
    assert.equal(isian(f.dialog, 'nominal_pencairan').props.value, '50000');
    await putuskan(f, 'kirimBaru');
    assert.equal(terkirim.length, 2);
    assert.equal(terkirim[1].data.referensi_eksternal, kini || undefined);
    assert.notEqual(kunciKe(1), kunciKe(0));
    assert.equal(satu(f.r, 'Alerts').props.success, 'Berhasil.');
  }
});

test('dua pencairan yang berhasil tanpa terbaca: keduanya disebut, yang kedua tidak menimpa yang pertama', async () => {
  await cairLaluTinggalkan('BUKTI-1', 'PCR-1');
  await cairLaluTinggalkan('BUKTI-2', 'PCR-2');
  assert.equal(terkirim.length, 2);
  const f = pasangPencairan();
  await f.kirim({ referensi: 'BUKTI-1' });
  assert.equal(terkirim.length, 2);
  assert.match(pilihan(f.r).pesan, /PCR-1, .*nomor bukti BUKTI-1; PCR-2, .*nomor bukti BUKTI-2\./);
});

test('pencairan belum pasti yang barisnya bernomor bukti lain: baris terkini ditampilkan dan pengguna yang memutuskan', async () => {
  // Baris server dapat berubah sesudah dicatat (settlement melengkapi bukti), dan nomor bukti peka huruf besar kecil.
  for (const [isi, baris] of [
    [{ status: 'MENUNGGU' }, { status: 'SELESAI', referensi_eksternal: 'BUKTI-1' }],
    [{ referensi: 'RefaB12' }, { referensi_eksternal: 'RefAb12' }],
    [{ referensi: 'BUKTI-2' }, { referensi_eksternal: null }],
  ]) {
    m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
    terkirim = [];
    const f = pasangPencairan();
    const balas = tercatat({ kode_pencairan: 'PCR-1', ...baris });
    jawab = [gagal(HTTP(504)), balas, balas];
    await f.kirim(isi);
    await f.kirim(isi);
    assert.equal(kunciKe(1), kunciKe(0));
    const { pesan } = pilihan(f.r);
    assert.match(pesan, /PCR-1, status Selesai, /);
    assert.ok(pesan.includes(baris.referensi_eksternal ? `nomor bukti ${baris.referensi_eksternal}.` : 'tanpa nomor bukti.'));
    assert.doesNotMatch(pesan, /belum tercatat/);
    assert.equal(satu(f.r, 'BuatPencairanDialog').props.buka, true);
    assert.equal(satu(f.r, 'BuatPencairanDialog').props.errorServer, '');
    assert.equal(satu(f.r, 'PeringatanTercatat').props.pesan, '');
    assert.equal(peringatan(f.dialog).length, 0);

    // Selama belum dipilih kunci lama bertahan, juga sesudah halaman ditinggalkan.
    f.r.bongkar();
    const lagi = pasangPencairan();
    await lagi.kirim(isi);
    assert.equal(kunciKe(2), kunciKe(0));
    assert.equal(pilihan(lagi.r).pesan, pesan, 'baris yang sama tidak disebut dua kali');

    // Menutup tidak mengirim apa pun dan bukan persetujuan.
    await putuskan(lagi, 'tutupPilihan');
    assert.equal(satu(lagi.r, 'BuatPencairanDialog').props.buka, true);
    await lagi.kirim(isi);
    assert.equal(terkirim.length, 3);
    await putuskan(lagi, 'kirimBaru');
    assert.equal(terkirim.length, 4);
    assert.notEqual(kunciKe(3), kunciKe(0));
    assert.equal(satu(lagi.r, 'BuatPencairanDialog').props.buka, false);
  }
});

test('memilih catat sebagai baru langsung dari jawaban kiriman ulang membuat kunci baru, sekali walau diklik ganda', async () => {
  const f = pasangPencairan();
  jawab = [gagal(HTTP(504)), tercatat({ kode_pencairan: 'PCR-1', referensi_eksternal: 'BUKTI-9' })];
  await f.kirim({ referensi: 'BUKTI-1' });
  await f.kirim({ referensi: 'BUKTI-1' });
  assert.deepEqual(pilihan(f.r).kirimUlang, [], 'percobaan yang barisnya sudah diketahui tidak disebut belum pasti');
  const { kirimBaru } = satu(f.r, 'DialogSudahBerhasil').props.mutasi;
  kirimBaru();
  kirimBaru();
  await tunggu();
  assert.equal(terkirim.length, 3);
  assert.notEqual(kunciKe(2), kunciKe(0));
  assert.equal(terkirim[2].data.referensi_eksternal, 'BUKTI-1');
  assert.equal(satu(f.r, 'BuatPencairanDialog').props.buka, false);
});

test('pencairan belum pasti yang dijawab dengan nomor bukti persis sama cukup disebut sudah tercatat', async () => {
  const f = pasangPencairan();
  jawab = [gagal(HTTP(504)), tercatat({ referensi_eksternal: 'BUKTI-1' })];
  await f.kirim({ referensi: 'BUKTI-1' });
  await f.kirim({ referensi: ' BUKTI-1 ' });
  assert.equal(pilihan(f.r), null);
  assert.ok(satu(f.r, 'PeringatanTercatat').props.pesan.includes('sudah tercatat'));
  assert.equal(satu(f.r, 'BuatPencairanDialog').props.buka, false);
});

test('tarik mandiri: kirim ulang tidak menyebut rekening dan biaya sekarang sebagai tujuan', async () => {
  const rekening = (nomor) => ({ rekening_aktif: { nama_bank: 'BCA', nomor_rekening: nomor, nama_pemilik: 'Ibu Sari' }, biaya_transfer: 2500 });
  const f = siapkanTarik(rekening('111111')).pasang();
  f.tombolTarik().props.onClick();
  assert.match(teksPohon(f.dialog()), /Rekening Tujuan Disetujui.*111111.*Dana diterima di rekening/);
  jawab = [gagal(HTTP(504))];
  await f.kirim();
  f.r.bongkar();

  const lagi = siapkanTarik(rekening('222222')).pasang();
  lagi.tombolTarik().props.onClick();
  const isi = teksPohon(lagi.dialog());
  assert.doesNotMatch(isi, /222222|Rekening Tujuan Disetujui|Dana diterima|Biaya transfer \(/);
  assert.match(isi, /mengikuti pengajuan semula/);
  semua(lagi.dialog(), 'TextField')[0].props.onChange({ target: { value: '60000' } });
  assert.match(teksPohon(lagi.dialog()), /Rekening Tujuan Disetujui.*222222/, 'penarikan baru memakai rekening sekarang');
});

test('tarik mandiri: tunai dibuka lagi atau rekening berubah tidak menutup kirim ulang, tetapi penarikan baru tetap tertahan', async () => {
  for (const berubah of [{ topup_tunai_ditutup: false }, { punya_rekening_disetujui: false }]) {
    m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
    terkirim = [];
    const f = siapkanTarik().pasang();
    f.tombolTarik().props.onClick();
    jawab = [gagal(HTTP(504)), replay];
    await f.kirim();
    f.r.bongkar();

    const lagi = siapkanTarik(berubah).pasang();
    assert.equal(lagi.tombolTarik().props.disabled, false);
    lagi.tombolTarik().props.onClick();
    assert.equal(lagi.nominal(), '100000');
    semua(lagi.dialog(), 'TextField')[0].props.onChange({ target: { value: '60000' } });
    await lagi.kirim();
    assert.equal(terkirim.length, 1, 'nominal lain adalah penarikan baru');
    assert.match(teksAlert(lagi.dialog(), 'error'), /Penarikan baru belum dapat diajukan/);

    semua(lagi.dialog(), 'TextField')[0].props.onChange({ target: { value: '100000' } });
    await lagi.kirim();
    assert.equal(kunciKe(1), kunciKe(0));
    assert.equal(lagi.tombolTarik().props.disabled, true, 'sesudah terjawab, syarat sekarang berlaku lagi');
  }
});

test('tarik mandiri: 503 penyedia menampilkan pesan server dan menahan kunci; 422 atas baris batal melepasnya', async () => {
  const f = siapkanTarik().pasang();
  f.tombolTarik().props.onClick();
  jawab = [
    gagal(HTTP(503, { kode: 'PENYEDIA_PG_GALAT', msg: 'Penyedia transfer sedang terganggu.' })),
    gagal(HTTP(422, { kode: 'PENYEDIA_PG_GALAT', msg: 'Rekening tujuan ditolak bank.' })),
  ];
  await f.kirim();
  assert.match(teksAlert(f.dialog(), 'error'), /Penyedia transfer sedang terganggu/);
  assert.match(teksAlert(f.dialog(), 'warning'), /belum pasti/);
  await f.kirim();
  assert.equal(kunciKe(1), kunciKe(0));
  assert.match(teksAlert(f.dialog(), 'error'), /Rekening tujuan ditolak bank/);
  assert.doesNotMatch(teksAlert(f.dialog(), 'warning'), /belum pasti/);
  await f.kirim();
  assert.notEqual(kunciKe(2), kunciKe(0));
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

test('dialog sudah berhasil: hanya tombol kirim baru yang mengirim; menutup dialog sama dengan memeriksa riwayat', () => {
  const dipanggil = [];
  const mutasi = {
    pilihan: { pesan: 'Sudah berhasil tadi.', labelBaru: 'Bayar sebagai pesanan baru', kirimUlang: [{ label: 'Kirim ulang', onPilih: () => dipanggil.push('ulang') }] },
    tutupPilihan: () => dipanggil.push('tutup'),
    kirimBaru: () => dipanggil.push('kirim'),
  };
  const { props } = satu(renderDangkal(m.sudahBerhasil.default, { mutasi }), 'DialogPilihanUang');
  const r = renderDangkal(m.pilihanUang.default, props);
  assert.match(teksPohon(r.render()), /Sudah berhasil tadi\./);
  tombol(r, 'Periksa riwayat dulu').props.onClick();
  satu(r, 'Dialog').props.onClose();
  tombol(r, 'Bayar sebagai pesanan baru').props.onClick();
  tombol(r, 'Kirim ulang').props.onClick();
  assert.deepEqual(dipanggil, ['tutup', 'tutup', 'kirim', 'ulang']);
});
