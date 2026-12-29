// Pengembalian saldo tunai murid aktif saat kantin mati: siapa yang boleh tampil, apa yang dikirim, satu kiriman per klik,
// dan hasil yang dilaporkan persis menurut jawaban server.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  bacaDaftarTunai, cariMurid, hasilGalat, hasilTercatat, pesanGalatDaftar, periksaIsian, susunBadan, tambahHasil, totalSaldo,
} from './saldoTunai.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const ANI = Object.freeze({
  siswa_id: '6f0c2c3e-0000-4000-8000-000000000001', sekolah_id: 12, nama_sekolah: 'MTs Contoh', nis: '1001',
  nama_siswa: 'Ani', status: 'aktif', dompet_id: 1, saldo: 25000,
});
const BUDI = Object.freeze({ ...ANI, siswa_id: '6f0c2c3e-0000-4000-8000-000000000002', nis: '1002', nama_siswa: 'Budi', dompet_id: 2, saldo: 7500 });
const ALUMNI = Object.freeze({ ...ANI, siswa_id: '6f0c2c3e-0000-4000-8000-000000000003', nama_siswa: 'Cici', status: 'alumni' });
const SEKOLAH_LAIN = Object.freeze({ ...ANI, siswa_id: '6f0c2c3e-0000-4000-8000-000000000004', nama_siswa: 'Dodi', sekolah_id: 99 });
const KIRIMAN = Object.freeze({ siswaId: ANI.siswa_id, nama: 'Ani', nominal: 25000 });

const galatHttp = (status, data) => Object.assign(new Error(`status ${status}`), { response: { status, data } });
const putus = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const tercatat = (nominal = 25000) => ({ data: { pengembalian: { status: 'SELESAI', tahap_pg: 'TUNAI_SEKOLAH', nominal }, dompet: { saldo: 0 } } });

describe('daftar dari server', () => {
  it('hanya murid aktif milik sekolah yang dibuka', () => {
    assert.deepEqual(bacaDaftarTunai({ items: [ANI, ALUMNI, SEKOLAH_LAIN, BUDI] }, 12), [ANI, BUDI]);
    assert.deepEqual(bacaDaftarTunai({ items: [] }, 12), []);
  });

  it('server lama (hanya alumni atau pindah): galat, bukan "kosong"', () => {
    const ambil = () => bacaDaftarTunai({ items: [ALUMNI, { ...ALUMNI, status: 'mutasi_keluar' }] }, 12);
    assert.throws(ambil, (g) => /belum mendukung/.test(pesanGalatDaftar(g)));
  });

  it('jawaban atau saldo yang tidak terbaca: galat, bukan "kosong"', () => {
    for (const data of [undefined, null, {}, { items: null }, '<html>']) assert.throws(() => bacaDaftarTunai(data, 12), /tidak terbaca/);
    for (const saldo of [undefined, null, 0, -1, 1.5, '25000']) {
      assert.throws(() => bacaDaftarTunai({ items: [{ ...ANI, saldo }] }, 12), /tidak terbaca/, String(saldo));
    }
  });

  it('cari nama atau NISN, dan total', () => {
    assert.deepEqual(cariMurid([ANI, BUDI], ' bud '), [BUDI]);
    assert.deepEqual(cariMurid([ANI, { ...BUDI, nis: null }], '1001'), [ANI]);
    assert.equal(cariMurid([ANI, BUDI], '  ').length, 2);
    assert.equal(totalSaldo([ANI, BUDI]), 32500);
  });
});

describe('isian dan badan permintaan', () => {
  it('bukti wajib 3 sampai 150 sesudah dipangkas; catatan paling banyak 500', () => {
    for (const bukti of ['', '   ', ' ab ', 'x'.repeat(151)]) assert.ok(periksaIsian({ bukti, catatan: '' }).bukti, `"${bukti}"`);
    for (const bukti of ['abc', '  abc  ', ` ${'x'.repeat(150)} `]) assert.deepEqual(periksaIsian({ bukti, catatan: '' }), {});
    assert.ok(periksaIsian({ bukti: 'abc', catatan: 'x'.repeat(501) }).catatan);
    assert.deepEqual(periksaIsian({ bukti: 'abc', catatan: ` ${'x'.repeat(500)} ` }), {});
  });

  it('badan tanpa nominal; catatan hanya bila diisi', () => {
    assert.deepEqual(susunBadan({ siswaId: 'a', bukti: ' KW-1 ', catatan: '  ' }), { siswa_id: 'a', bukti_penyerahan: 'KW-1' });
    assert.deepEqual(susunBadan({ siswaId: 'a', bukti: 'KW-1', catatan: ' ok ' }), { siswa_id: 'a', bukti_penyerahan: 'KW-1', catatan: 'ok' });
  });
});

describe('hasil pencatatan', () => {
  it('nominal menurut server; berbeda menjadi peringatan menetap', () => {
    assert.match(hasilTercatat(tercatat(), KIRIMAN).teks, /Rp 25\.000 untuk Ani sudah tercatat/);
    const beda = hasilTercatat(tercatat(30000), KIRIMAN);
    assert.deepEqual([beda.jenis, beda.menetap, beda.warna], ['nominal_beda', true, 'warning']);
    assert.match(beda.teks, /tercatat Rp 30\.000.*dikonfirmasi Rp 25\.000.*selisihnya Rp 5\.000/);
  });

  it('2xx tanpa nominal yang terbaca: belum pasti, bukan berhasil', () => {
    for (const badan of [undefined, '<html>', {}, { data: {} }, tercatat('25000')]) assert.equal(hasilTercatat(badan, KIRIMAN).jenis, 'belum_pasti');
  });

  it('putus, batas waktu, 408, dan 5xx: belum pasti, tanpa kata gagal dan tanpa pesan server', () => {
    const batasWaktu = Object.assign(new Error('timeout'), { code: 'ECONNABORTED' });
    for (const galat of [putus(), batasWaktu, galatHttp(408), galatHttp(500, { msg: 'Terjadi kesalahan pada server.' }), galatHttp(504)]) {
      const h = hasilGalat(galat, KIRIMAN);
      assert.deepEqual([h.jenis, h.menetap, h.tutup], ['belum_pasti', true, true]);
      assert.match(h.teks, /belum pasti.*muat ulang daftar/i);
      assert.doesNotMatch(h.teks, /gagal|belum tercatat|Terjadi kesalahan/i);
    }
  });

  it('penolakan memakai msg server, atau cadangan bila tidak ada', () => {
    for (const [status, kode, tutup] of [
      [404, 'SISWA_TIDAK_DITEMUKAN', true], [409, 'PENGEMBALIAN_SUDAH_DIAJUKAN', true], [409, 'KONFLIK_DATA', undefined],
      [409, 'IDEMPOTENCY_KONFLIK', undefined], [422, 'MURID_MASIH_AKTIF', true], [422, 'DOMPET_NONAKTIF', true],
      [422, 'PENGEMBALIAN_TIDAK_SAH', true], [422, 'PARAMETER_TIDAK_VALID', undefined], [400, undefined, undefined],
    ]) {
      const h = hasilGalat(galatHttp(status, { kode, msg: 'Kalimat server.' }), KIRIMAN);
      assert.match(h.teks, /^Ani: Kalimat server\. .*belum tercatat/, kode);
      assert.deepEqual([h.jenis, h.tutup], ['ditolak', tutup], kode);
      const cadangan = hasilGalat(galatHttp(status, { kode }), KIRIMAN).teks;
      assert.doesNotMatch(cadangan, /undefined|null|\bAnda\b|\u2014/, kode);
    }
    assert.equal(hasilGalat(galatHttp(422, { kode: 'MURID_MASIH_AKTIF' }), KIRIMAN).segarkanSaklar, true);
  });

  it('SALDO_KOSONG: kemungkinan sudah tercatat, bukan "belum tercatat", tanpa menyebut riwayat', () => {
    const { teks } = hasilGalat(galatHttp(422, { kode: 'SALDO_KOSONG', msg: 'Saldo dompet murid sudah Rp0.' }), KIRIMAN);
    assert.match(teks, /Saldo dompet murid sudah Rp0\..*kemungkinan pengembaliannya sudah tercatat/);
    assert.doesNotMatch(teks, /belum tercatat|riwayat/i);
  });

  it('peringatan murid lain tidak tergusur; belum pasti diganti hasil baru murid yang sama', () => {
    const pasti = hasilGalat(putus(), KIRIMAN);
    const budi = hasilTercatat(tercatat(7500), { siswaId: BUDI.siswa_id, nama: 'Budi', nominal: 7500 });
    const ani = hasilTercatat(tercatat(), KIRIMAN);
    assert.deepEqual(tambahHasil([pasti], budi), [pasti, budi]);
    assert.deepEqual(tambahHasil([pasti, budi], ani), [ani]);
    const beda = hasilTercatat(tercatat(1), KIRIMAN);
    assert.deepEqual(tambahHasil([beda], ani), [beda, ani]);
  });
});

let m;
before(async () => {
  m = await muatModulUji(
    {
      layar: 'src/apps/super-admin/fitur-tambahan-sekolah/saldo-tunai/PengembalianSaldoTunai.jsx',
      halaman: 'src/views/apps/super-admin/fitur-tambahan-sekolah/FiturTambahanEdit.jsx',
      sesi: 'src/utils/cacheSesi.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a), post: (...a) => globalThis.__uji.post(...a) };',
      },
    },
  );
});
const pembersih = [];
after(() => pembersih.forEach((fn) => fn()));

const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 15); });

/** Layar dengan kueri dan mutasi TanStack sungguhan; hanya klien HTTP yang ditiru. `server` dapat diganti di tengah uji. */
function pasang(props = {}, { items = [ANI, BUDI], ambil = null } = {}) {
  const qc = new QueryClient();
  const server = { items, get: ambil, post: async () => ({ data: tercatat() }) };
  const get = [];
  const post = [];
  const usang = [];
  const asli = qc.invalidateQueries.bind(qc);
  qc.invalidateQueries = (saringan) => { usang.push(saringan.queryKey[0]); return asli(saringan); };
  let kueri;
  let mutasi;
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7 }, customizer: {} },
    get: async (...a) => { get.push(a); return server.get ? server.get() : { data: { data: { biaya_transfer: 2500, items: server.items } } }; },
    post: (...a) => { post.push(a); return server.post(...a); },
    useQuery: (opsi) => {
      const lengkap = { ...opsi, retry: false };
      if (!kueri) {
        kueri = new QueryObserver(qc, lengkap);
        pembersih.push(kueri.subscribe(() => {}), () => qc.clear());
      } else kueri.setOptions(lengkap);
      return kueri.getCurrentResult();
    },
    useMutation: (opsi) => {
      mutasi ??= new MutationObserver(qc, opsi);
      mutasi.setOptions(opsi);
      return { mutate: (v) => { mutasi.mutate(v).catch(() => {}); }, isPending: mutasi.getCurrentResult().isPending };
    },
  };
  const layar = renderDangkal(m.layar.default, { sekolahId: 12, kantinMati: true, versiSaklar: 'a', ...props });
  const pohon = () => layar.render();
  const dialog = () => cariNama(pohon(), 'DialogPengembalianTunai')?.props;
  const s = {
    server, get, post, usang, pohon, dialog,
    ubahProps: (baru) => layar.render({ sekolahId: 12, kantinMati: true, versiSaklar: 'a', ...props, ...baru }),
    tabel: () => cariNama(pohon(), 'TabelSaldoTunai')?.props.murid,
    peringatan: () => cariSemua(pohon(), (el, n) => n === 'Alert' && el.props.onClose).map((el) => [el.props.severity, teksPohon(el)]),
    buka: async (murid = ANI) => {
      cariNama(pohon(), 'TabelSaldoTunai').props.onCatat(murid);
      pohon();
      await tunggu();
      return dialog();
    },
    kirim: async (isian = {}) => {
      dialog().onKirim({ bukti: 'KW-1', catatan: '', nominal: 25000, ...isian });
      await tunggu();
    },
  };
  return s;
}
const siapkan = async (...argumen) => {
  const s = pasang(...argumen);
  await tunggu();
  return s;
};

describe('layar: kapan tampil', () => {
  it('kantin menyala: tidak ada bagian dan tidak ada GET', async () => {
    const s = await siapkan({ kantinMati: false });
    assert.equal(s.pohon(), null);
    assert.equal(s.get.length, 0);
  });

  it('kantin mati: satu GET berisi jenis dan sekolah; murid lain disaring', async () => {
    const s = await siapkan({}, { items: [ANI, ALUMNI, SEKOLAH_LAIN] });
    assert.deepEqual(s.tabel(), [ANI]);
    assert.equal(s.get.length, 1);
    assert.equal(s.get[0][0], '/api/v1/super-admin/kantin/pengembalian-saldo/tunai-kecil');
    assert.deepEqual(s.get[0][1].params, { jenis: 'aktif_kantin_mati', sekolah_id: 12 });
  });

  it('saklar dinyalakan lalu dimatikan lagi: bagian hilang, lalu daftar diambil ulang', async () => {
    const s = await siapkan();
    assert.equal(s.ubahProps({ kantinMati: false, versiSaklar: 'b' }), null);
    s.server.items = [BUDI];
    s.ubahProps({ kantinMati: true, versiSaklar: 'c' });
    assert.equal(s.tabel(), undefined, 'daftar lama tidak dipakai');
    await tunggu();
    assert.deepEqual(s.tabel(), [BUDI]);
    assert.equal(s.get.length, 2);
  });

  it('kosong dan galat dibedakan; galat punya tombol coba lagi', async () => {
    const kosong = await siapkan({}, { items: [] });
    assert.match(teksPohon(kosong.pohon()), /Tidak ada saldo murid yang perlu dikembalikan di sekolah ini\./);
    const s = await siapkan({}, { ambil: () => { throw putus(); } });
    assert.doesNotMatch(teksPohon(s.pohon()), /Tidak ada saldo/);
    const galat = cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.severity === 'error')[0];
    s.server.get = null;
    galat.props.action.props.onClick();
    await tunggu();
    assert.deepEqual(s.tabel(), [ANI, BUDI]);
  });

  it('halaman saklar: mengikuti data server, dan dipasang ulang per sekolah', () => {
    const render = (id, jawaban) => {
      globalThis.__uji = {
        queryClient: new QueryClient(), params: { id }, state: { user: {} },
        useQuery: () => ({ isLoading: false, isError: false, error: null, ...jawaban }),
        useMutation: () => ({ mutate: () => {}, isPending: false }),
      };
      return cariNama(renderDangkal(m.halaman.default, {}).render(), 'PengembalianSaldoTunai');
    };
    const kantin = (enabled) => ({ data: { data: [{ fitur_key: 'kantin', enabled, updated_at: 'x' }] } });
    const mandiri = galatHttp(409, { kode: 'SEKOLAH_MANDIRI' });
    assert.equal(render('12', kantin(false)).props.kantinMati, true);
    assert.equal(render('12', kantin(true)).props.kantinMati, false);
    assert.equal(render('12', { data: { data: [] } }).props.kantinMati, false);
    assert.equal(render('12', { data: undefined }).props.kantinMati, false);
    assert.equal(render('12', { ...kantin(false), isError: true, error: mandiri }).props.kantinMati, false);
    assert.notEqual(render('12', kantin(false)).key, render('99', kantin(false)).key);
  });
});

describe('layar: mencatat pengembalian', () => {
  it('dialog memakai saldo terbaru, bukan saldo di tabel', async () => {
    const s = await siapkan();
    s.server.items = [{ ...ANI, saldo: 40000 }, BUDI];
    const d = await s.buka();
    assert.deepEqual([d.tahap, d.murid.saldo], ['siap', 40000]);
    await s.kirim({ nominal: 25000 });
    assert.equal(s.post.length, 0, 'nominal lama tidak boleh terkirim');
  });

  it('murid sudah tidak di daftar atau pemeriksaan gagal: tidak dapat dikirim', async () => {
    const s = await siapkan();
    s.server.items = [BUDI];
    const d = await s.buka();
    assert.deepEqual([d.tahap, d.murid], ['siap', null]);
    assert.ok(s.usang.includes('fitur-sekolah'));
    await s.kirim();
    const t = await siapkan();
    t.server.get = () => { throw putus(); };
    assert.equal((await t.buka()).tahap, 'gagal');
    await t.kirim();
    assert.equal(s.post.length + t.post.length, 0);
  });

  it('badan POST tepat, klik ganda satu POST, dan hasil menyebut nama serta nominal; daftar disegarkan', async () => {
    const s = await siapkan();
    const { onKirim } = await s.buka();
    onKirim({ bukti: ' KW-1 ', catatan: '', nominal: 25000 });
    onKirim({ bukti: ' KW-1 ', catatan: '', nominal: 25000 });
    s.server.items = [BUDI];
    await tunggu();
    assert.equal(s.post.length, 1);
    assert.deepEqual(s.post[0].slice(0, 2), [
      '/api/v1/super-admin/kantin/pengembalian-saldo/tunai-kecil', { siswa_id: ANI.siswa_id, bukti_penyerahan: 'KW-1' },
    ]);
    assert.deepEqual(s.peringatan(), [['success', 'Pengembalian tunai Rp 25.000 untuk Ani sudah tercatat.']]);
    assert.equal(s.dialog(), undefined);
    assert.deepEqual(s.tabel(), [BUDI]);
  });

  it('nominal jawaban berbeda: peringatan yang bertahan sesudah murid lain dicatat', async () => {
    const s = await siapkan();
    s.server.post = async () => ({ data: tercatat(30000) });
    await s.buka();
    await s.kirim();
    assert.match(s.peringatan()[0][1], /Nominal berbeda untuk Ani/);
    s.server.post = async () => ({ data: tercatat(7500) });
    await s.buka(BUDI);
    await s.kirim({ nominal: 7500 });
    assert.deepEqual(s.peringatan().map(([warna]) => warna), ['warning', 'success']);
  });

  it('hasil belum pasti: satu POST tanpa ulang otomatis, peringatan menetap, daftar disegarkan', async () => {
    const s = await siapkan();
    s.server.post = async () => { throw putus(); };
    await s.buka();
    const sebelum = s.get.length;
    await s.kirim();
    assert.equal(s.post.length, 1);
    assert.match(s.peringatan()[0][1], /belum pasti/i);
    assert.equal(s.get.length, sebelum + 1);
    // Peringatan tetap ada walau kantin dinyalakan kembali.
    s.ubahProps({ kantinMati: false });
    assert.equal(s.peringatan().length, 1);
    assert.equal(s.tabel(), undefined);
  });

  it('selagi mengirim: dialog sibuk dan tetap menampilkan murid yang dikirim', async () => {
    const s = await siapkan();
    let jawab;
    s.server.post = () => new Promise((selesai) => { jawab = selesai; });
    await s.buka();
    await s.kirim();
    s.server.items = [BUDI];
    await globalThis.__uji.queryClient.refetchQueries();
    assert.deepEqual([s.dialog().sibuk, s.dialog().murid.nama_siswa], [true, 'Ani']);
    s.ubahProps({ kantinMati: false });
    assert.equal(s.dialog().sibuk, true, 'tidak hilang sebelum ada jawaban');
    jawab({ data: tercatat() });
    await tunggu();
    assert.equal(s.dialog(), undefined);
    assert.equal(s.peringatan()[0][0], 'success');
  });

  it('konflik: dialog tetap terbuka dengan pesan dan dapat dikirim lagi; MURID_MASIH_AKTIF menyegarkan saklar', async () => {
    const s = await siapkan();
    s.server.post = async () => { throw galatHttp(409, { kode: 'KONFLIK_DATA', msg: 'Sedang diproses.' }); };
    await s.buka();
    await s.kirim();
    assert.match(s.dialog().galat, /Sedang diproses\./);
    assert.ok(!s.usang.includes('fitur-sekolah'));
    s.server.post = async () => { throw galatHttp(422, { kode: 'MURID_MASIH_AKTIF', msg: 'Kantin menyala.' }); };
    await s.kirim();
    assert.equal(s.post.length, 2);
    assert.equal(s.dialog(), undefined);
    assert.ok(s.usang.includes('fitur-sekolah'));
    assert.match(s.peringatan()[0][1], /Kantin menyala\./);
  });

  it('sesi berganti: konfirmasi tidak terkirim, dan jawaban sesi lama tidak tampil atau menyentuh cache', async () => {
    const s = await siapkan();
    await s.buka();
    m.sesi.naikkanGenerasiSesi();
    await s.kirim();
    assert.equal(s.post.length, 0);
    assert.equal(s.dialog(), undefined);
    let jawab;
    s.server.post = () => new Promise((selesai) => { jawab = selesai; });
    await s.buka();
    await s.kirim();
    assert.equal(s.post[0][2].sesiMasihSama(), true);
    m.sesi.naikkanGenerasiSesi();
    assert.equal(s.post[0][2].sesiMasihSama(), false);
    jawab({ data: tercatat() });
    await tunggu();
    assert.deepEqual([s.peringatan(), s.usang, s.dialog()], [[], [], undefined]);
  });

  it('dialog yang ditutup selagi memeriksa tidak terbuka lagi', async () => {
    const s = await siapkan();
    cariNama(s.pohon(), 'TabelSaldoTunai').props.onCatat(ANI);
    assert.equal(s.dialog().tahap, 'memeriksa');
    s.dialog().onTutup();
    await tunggu();
    assert.equal(s.dialog(), undefined);
  });
});

describe('dialog konfirmasi', () => {
  /** Dialog sungguhan dari elemen yang dirender layar. */
  const pasangDialog = async (props = {}) => {
    const s = await siapkan();
    await s.buka();
    const el = cariNama(s.pohon(), 'DialogPengembalianTunai');
    const terkirim = [];
    const ditutup = [];
    const dasar = { ...el.props, onKirim: (isian) => terkirim.push(isian), onTutup: () => ditutup.push(1), ...props };
    const d = renderDangkal(el.type, dasar);
    const ubah = (id, value) => cariSemua(d.render(), (e) => e.props.id === id)[0].props.onChange({ target: { value } });
    return {
      terkirim, ditutup, ubah,
      ubahProps: (baru) => d.render({ ...dasar, ...baru }),
      pohon: () => d.render(),
      centang: () => cariNama(d.render(), 'FormControlLabel').props.control.props,
      tombol: () => cariSemua(d.render(), (e, n) => n === 'Button' && e.props.type === 'submit')[0],
      ajukan: () => cariSemua(d.render(), (e) => e.props.component === 'form')[0].props.onSubmit({ preventDefault() {} }),
    };
  };

  it('memuat nama, NISN, sekolah, nominal; tombol menyebut nominal dan mati sebelum dicentang', async () => {
    const d = await pasangDialog();
    const teks = teksPohon(d.pohon());
    for (const isi of ['Ani', 'NISN: 1001', 'MTs Contoh', 'Rp 25.000', 'dibatalkan dari layar ini']) assert.ok(teks.includes(isi), isi);
    assert.doesNotMatch(teks, /\bAnda\b|\u2014/);
    assert.match(teksPohon(d.tombol()), /Catat pengembalian Rp 25\.000/);
    assert.equal(d.tombol().props.disabled, true);
    d.ubah('bukti_penyerahan', 'KW-1');
    d.ajukan();
    assert.equal(d.terkirim.length, 0);
    d.centang().onChange({ target: { checked: true } });
    d.ajukan();
    assert.deepEqual(d.terkirim, [{ bukti: 'KW-1', catatan: '', nominal: 25000 }]);
  });

  it('bukti tidak sah: tidak dikirim dan pesannya tampil', async () => {
    const d = await pasangDialog();
    d.centang().onChange({ target: { checked: true } });
    d.ubah('bukti_penyerahan', ' ab ');
    d.ajukan();
    assert.equal(d.terkirim.length, 0);
    assert.match(teksPohon(d.pohon()), /harus 3 sampai 150 karakter/);
  });

  it('saldo berubah sesudah dicentang: centang gugur', async () => {
    const d = await pasangDialog();
    d.centang().onChange({ target: { checked: true } });
    assert.equal(d.centang().checked, true);
    d.ubahProps({ murid: { ...ANI, saldo: 40000 } });
    assert.equal(d.centang().checked, false);
    assert.equal(d.tombol().props.disabled, true);
  });

  it('selagi mengirim: Escape, klik latar, dan Batal tidak menutup dialog', async () => {
    const d = await pasangDialog({ sibuk: true });
    cariNama(d.pohon(), 'Dialog').props.onClose();
    assert.equal(d.ditutup.length, 0);
    assert.equal(d.tombol().props.disabled, true);
    d.ubahProps({ sibuk: false });
    cariNama(d.pohon(), 'Dialog').props.onClose();
    assert.equal(d.ditutup.length, 1);
  });

  it('murid tidak ada lagi di daftar: tanpa formulir dan tanpa tombol catat', async () => {
    const d = await pasangDialog({ murid: null });
    assert.equal(d.tombol(), undefined);
    assert.match(teksPohon(d.pohon()), /tidak ada lagi di daftar/);
  });
});

describe('tabel', () => {
  it('20 baris per halaman, pencarian kembali ke halaman pertama, halaman yang hilang mundur', async () => {
    const banyak = Array.from({ length: 45 }, (_, i) => ({ ...ANI, siswa_id: `m-${i}`, nis: String(i), nama_siswa: `Murid ${i}` }));
    const s = await siapkan({}, { items: banyak });
    const el = cariNama(s.pohon(), 'TabelSaldoTunai');
    const t = renderDangkal(el.type, el.props);
    const baris = () => cariSemua(t.render(), (e, n) => n === 'TableRow' && e.key?.startsWith('m-')).length;
    const halaman = () => cariNama(t.render(), 'TablePagination').props;
    assert.match(teksPohon(t.render()), /Jumlah murid: 45\. Total saldo: Rp 1\.125\.000/);
    assert.equal(baris(), 20);
    halaman().onPageChange(null, 2);
    assert.deepEqual([baris(), halaman().page], [5, 2]);
    t.render({ ...el.props, murid: banyak.slice(0, 40) });
    assert.deepEqual([baris(), halaman().page], [20, 1]);
    cariNama(t.render(), 'TextField').props.onChange({ target: { value: 'murid 7' } });
    assert.deepEqual([baris(), halaman().page, halaman().count], [1, 0, 1]);
  });
});
