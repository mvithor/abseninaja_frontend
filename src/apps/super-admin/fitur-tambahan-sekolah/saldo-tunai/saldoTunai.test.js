// Pengembalian saldo tunai murid aktif saat kantin mati: siapa yang boleh tampil, apa yang dikirim, satu kiriman per klik,
// dan hasil yang dilaporkan persis menurut jawaban server.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  bacaDaftarTunai, bacaSaklarKantin, cariMurid, hasilGalat, hasilPeriksa, hasilTercatat, pesanGalatDaftar, periksaIsian, susunBadan, tambahHasil, totalSaldo,
} from './saldoTunai.js';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

const ANI = Object.freeze({
  siswa_id: '6f0c2c3e-0000-4000-8000-000000000001', sekolah_id: 12, nama_sekolah: 'MTs Contoh', nis: '1001',
  nama_siswa: 'Ani', status: 'aktif', dompet_id: 1, saldo: 25000,
});
const BUDI = Object.freeze({ ...ANI, siswa_id: '6f0c2c3e-0000-4000-8000-000000000002', nis: '1002', nama_siswa: 'Budi', dompet_id: 2, saldo: 7500 });
const ALUMNI = Object.freeze({ ...ANI, siswa_id: '6f0c2c3e-0000-4000-8000-000000000003', nama_siswa: 'Cici', status: 'alumni' });
const SEKOLAH_LAIN = Object.freeze({ ...ANI, siswa_id: '6f0c2c3e-0000-4000-8000-000000000004', nama_siswa: 'Dodi', sekolah_id: 99 });
const KIRIMAN = Object.freeze({ siswaId: ANI.siswa_id, nama: 'Ani', nisn: '1001', kwitansi: 'KW-1', nominal: 25000 });

const SERAHKAN_ANI = 'Tercatat. Serahkan Rp 25.000 tunai kepada Ani.NISN: 1001. Nomor kwitansi: KW-1.';
/** Hanya hasil tercatat yang boleh menyuruh menyerahkan uang. */
const MENYURUH_SERAHKAN = /(^|\. )Serahkan/;

const galatHttp = (status, data) => Object.assign(new Error(`status ${status}`), { response: { status, data } });
const putus = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
/** Baris GET /pengembalian-saldo untuk kiriman Ani, dan bungkus jawabannya. */
const CATATAN_ANI = Object.freeze({
  siswa_id: ANI.siswa_id, sekolah_id: 12, status: 'SELESAI', tahap_pg: 'TUNAI_SEKOLAH', referensi_eksternal: 'KW-1', nominal: 25000,
  diputuskan_pada: '2026-12-29T23:05:00.000Z',
});
const riwayat = (items, total = items.length) => ({ data: { items, pagination: { page: 1, limit: 100, total } } });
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
  it('bukti wajib 3 sampai 100 sesudah dipangkas; catatan paling banyak 500', () => {
    for (const bukti of ['', '   ', ' ab ', 'x'.repeat(101)]) assert.ok(periksaIsian({ bukti, catatan: '' }).bukti, `"${bukti}"`);
    for (const bukti of ['abc', '  abc  ', ` ${'x'.repeat(100)} `]) assert.deepEqual(periksaIsian({ bukti, catatan: '' }), {});
    assert.ok(periksaIsian({ bukti: 'abc', catatan: 'x'.repeat(501) }).catatan);
    assert.deepEqual(periksaIsian({ bukti: 'abc', catatan: ` ${'x'.repeat(500)} ` }), {});
  });

  it('badan membawa saldo yang dikonfirmasi; catatan hanya bila diisi', () => {
    assert.deepEqual(susunBadan({ siswaId: 'a', sekolahId: 12, nominal: 25000, bukti: ' KW-1 ', catatan: '  ' }), {
      siswa_id: 'a', sekolah_id: 12, saldo_dikonfirmasi: 25000, bukti_penyerahan: 'KW-1',
    });
    assert.deepEqual(susunBadan({ siswaId: 'a', sekolahId: 12, nominal: 1, bukti: 'KW-1', catatan: ' ok ' }), {
      siswa_id: 'a', sekolah_id: 12, saldo_dikonfirmasi: 1, bukti_penyerahan: 'KW-1', catatan: 'ok',
    });
  });
});

describe('hasil pencatatan', () => {
  it('tercatat: menyuruh menyerahkan nominal menurut server, lengkap dengan nama, NISN, dan nomor kwitansi; menetap', () => {
    const h = hasilTercatat(tercatat(), KIRIMAN);
    assert.equal(h.judul + h.teks, SERAHKAN_ANI);
    assert.deepEqual([h.jenis, h.menetap, h.warna], ['tercatat', true, 'success']);
    const beda = hasilTercatat(tercatat(30000), KIRIMAN);
    assert.deepEqual([beda.jenis, beda.menetap, beda.warna], ['tercatat', true, 'warning']);
    assert.match(beda.judul, /Serahkan Rp 30\.000 tunai/);
    assert.match(beda.teks, /berbeda dari Rp 25\.000 yang dikonfirmasi/);
  });

  it('2xx tanpa nominal yang terbaca: belum pasti, bukan berhasil', () => {
    for (const badan of [undefined, '<html>', {}, { data: {} }, tercatat('25000')]) assert.equal(hasilTercatat(badan, KIRIMAN).jenis, 'belum_pasti');
  });

  it('putus, batas waktu, 408, dan 5xx: belum pasti, tanpa kata gagal dan tanpa pesan server', () => {
    const batasWaktu = Object.assign(new Error('timeout'), { code: 'ECONNABORTED' });
    for (const galat of [putus(), batasWaktu, galatHttp(408), galatHttp(500, { msg: 'Terjadi kesalahan pada server.' }), galatHttp(504)]) {
      const h = hasilGalat(galat, KIRIMAN);
      assert.deepEqual([h.jenis, h.menetap, h.tutup], ['belum_pasti', true, true]);
      assert.equal(h.judul, 'Hasil belum pasti. Jangan serahkan uang dulu.');
      assert.match(h.teks, /nomor kwitansi KW-1.*Periksa pencatatan/);
      assert.equal(h.kiriman, KIRIMAN);
      assert.doesNotMatch(h.teks, /gagal|belum tercatat|Terjadi kesalahan/i);
      assert.doesNotMatch(`${h.judul} ${h.teks}`, MENYURUH_SERAHKAN);
    }
  });

  it('penolakan memakai msg server, atau cadangan bila tidak ada', () => {
    for (const [status, kode, tutup] of [
      [409, 'SALDO_BERUBAH', undefined], [409, 'PENGEMBALIAN_SUDAH_DIAJUKAN', true], [409, 'KONFLIK_DATA', undefined],
      [409, 'IDEMPOTENCY_KONFLIK', undefined], [422, 'MURID_MASIH_AKTIF', true], [422, 'DOMPET_NONAKTIF', true],
      [422, 'PENGEMBALIAN_TIDAK_SAH', true], [422, 'PARAMETER_TIDAK_VALID', undefined], [400, undefined, undefined],
    ]) {
      const h = hasilGalat(galatHttp(status, { kode, msg: 'Kalimat server.' }), KIRIMAN);
      assert.match(h.teks, /^Ani: Kalimat server\. .*belum tercatat\. Jangan serahkan uang\./, kode);
      assert.doesNotMatch(h.teks, MENYURUH_SERAHKAN, kode);
      assert.deepEqual([h.jenis, h.tutup], ['ditolak', tutup], kode);
      const cadangan = hasilGalat(galatHttp(status, { kode }), KIRIMAN).teks;
      assert.doesNotMatch(cadangan, /undefined|null|\bAnda\b|\u2014/, kode);
    }
    assert.equal(hasilGalat(galatHttp(422, { kode: 'MURID_MASIH_AKTIF' }), KIRIMAN).segarkanSaklar, true);
  });

  it('SALDO_KOSONG: jangan serahkan uang, kemungkinan sudah dicatat petugas lain, bukan "belum tercatat", tanpa menyebut riwayat', () => {
    const { teks } = hasilGalat(galatHttp(422, { kode: 'SALDO_KOSONG', msg: 'Saldo dompet murid sudah Rp0.' }), KIRIMAN);
    assert.match(teks, /Saldo dompet murid sudah Rp0\. Jangan serahkan uang\. .*sudah dicatat petugas lain/);
    assert.doesNotMatch(teks, /belum tercatat|riwayat/i);
  });

  it('SISWA_TIDAK_DITEMUKAN memakai kata murid, bukan kalimat server', () => {
    const h = hasilGalat(galatHttp(404, { kode: 'SISWA_TIDAK_DITEMUKAN', msg: 'Siswa tidak ditemukan.' }), KIRIMAN);
    assert.equal(h.teks, 'Ani: Murid tidak ditemukan. Pengembalian ini belum tercatat. Jangan serahkan uang.');
    assert.equal(h.tutup, true);
  });

  it('hasil tercatat tidak tergusur; belum pasti diganti hanya bila murid yang sama akhirnya tercatat', () => {
    const pasti = hasilGalat(putus(), KIRIMAN);
    const budi = hasilTercatat(tercatat(7500), { ...KIRIMAN, siswaId: BUDI.siswa_id, nama: 'Budi', nominal: 7500 });
    const ani = hasilTercatat(tercatat(), KIRIMAN);
    const kosong = hasilGalat(galatHttp(422, { kode: 'SALDO_KOSONG' }), KIRIMAN);
    assert.deepEqual(tambahHasil([pasti], budi), [budi, pasti]);
    assert.deepEqual(tambahHasil([budi, pasti], ani), [ani, budi]);
    assert.deepEqual(tambahHasil([pasti], kosong), [kosong, pasti], 'peringatan pertama tetap terbaca');
    assert.deepEqual(tambahHasil([kosong, pasti], budi), [budi, pasti]);
    assert.deepEqual(tambahHasil([ani, budi], hasilPeriksa(riwayat([CATATAN_ANI]), KIRIMAN, 12)).length, 2, 'perintah serahkan tidak ganda');
  });

  it('periksa, ketemu: serahkan nominal menurut server bila belum, jangan dua kali', () => {
    const h = hasilPeriksa(riwayat([{ ...CATATAN_ANI, nominal: 30000 }], 500), KIRIMAN, 12);
    assert.deepEqual([h.jenis, h.menetap, h.warna, h.kiriman], ['tercatat', true, 'warning', undefined]);
    assert.equal(h.judul, 'Sudah tercatat. Serahkan Rp 30.000 tunai kepada Ani bila belum diserahkan.');
    assert.match(h.teks, /NISN: 1001\. Nomor kwitansi: KW-1\. Tercatat 30 Des 2026.* WIB\. Jangan serahkan dua kali\./);
  });

  it('periksa, baris yang tidak sama persis bukan catatannya; belum tercatat hanya bila semua baris termuat', () => {
    for (const beda of [
      { siswa_id: BUDI.siswa_id }, { sekolah_id: 99 }, { tahap_pg: 'SELESAI_MANUAL' }, { status: 'GAGAL' },
      { referensi_eksternal: 'KW-10' }, { referensi_eksternal: null },
    ]) {
      const items = [{ ...CATATAN_ANI, ...beda }];
      const h = hasilPeriksa(riwayat(items), KIRIMAN, 12);
      assert.deepEqual([h.jenis, h.menetap], ['belum_tercatat', true], JSON.stringify(beda));
      assert.match(h.judul, /^Belum tercatat\. Jangan serahkan uang/);
      assert.equal(hasilPeriksa(riwayat(items, 2), KIRIMAN, 12).jenis, 'belum_pasti', 'masih ada halaman lain');
    }
    assert.equal(hasilPeriksa(riwayat([]), KIRIMAN, 12).jenis, 'belum_tercatat');
  });

  it('periksa, jawaban tidak terbaca: tetap belum pasti', () => {
    for (const badan of [undefined, '<html>', {}, { data: { items: [] } }, riwayat([{ ...CATATAN_ANI, nominal: '25000' }])]) {
      const h = hasilPeriksa(badan, KIRIMAN, 12);
      assert.equal(h.jenis, 'belum_pasti');
      assert.match(h.judul, /Jangan serahkan uang/);
    }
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
  // Simpanan kiriman hidup di luar komponen: tiap uji mulai dengan sesi baru.
  m.sesi.naikkanGenerasiSesi();
  const qc = new QueryClient();
  const server = { items, get: ambil, riwayat: null, post: async () => ({ data: tercatat() }) };
  const get = [];
  const periksa = [];
  const post = [];
  const usang = [];
  const asli = qc.invalidateQueries.bind(qc);
  qc.invalidateQueries = (saringan) => { usang.push(saringan.queryKey[0]); return asli(saringan); };
  let kueri;
  let mutasi;
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7 }, customizer: {} },
    get: async (...a) => {
      if (a[0].endsWith('/pengembalian-saldo')) { periksa.push(a); return server.riwayat(); }
      get.push(a);
      return server.get ? server.get() : { data: { data: { biaya_transfer: 2500, items: server.items } } };
    },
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
  let layar = renderDangkal(m.layar.default, { sekolahId: 12, saklar: 'mati', versiSaklar: 'a', ...props });
  const pohon = () => layar.render();
  const dialog = () => cariNama(pohon(), 'DialogPengembalianTunai')?.props;
  const s = {
    server, get, periksa, post, usang, pohon, dialog,
    tinggalkan: () => { layar.bongkar(); kueri.destroy(); kueri = undefined; mutasi = undefined; },
    bukaLagi: (baru = {}) => {
      layar = renderDangkal(m.layar.default, { sekolahId: 12, saklar: 'mati', versiSaklar: 'a', ...props, ...baru });
      return tunggu();
    },
    ubahProps: (baru) => layar.render({ sekolahId: 12, saklar: 'mati', versiSaklar: 'a', ...props, ...baru }),
    tabel: () => cariNama(pohon(), 'TabelSaldoTunai')?.props.murid,
    peringatan: () => cariSemua(pohon(), (el, n) => n === 'Alert' && el.props.onClose).map((el) => [el.props.severity, teksPohon(el)]),
    buka: async (murid = ANI) => {
      cariNama(pohon(), 'TabelSaldoTunai').props.onCatat(murid);
      pohon();
      await tunggu();
      return dialog();
    },
    setujui: () => { dialog().onSetujui(true); return dialog(); },
    kirim: async () => {
      s.setujui().onKirim({ bukti: 'KW-1', catatan: '' });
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
    const s = await siapkan({ saklar: 'menyala' });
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
    assert.equal(s.ubahProps({ saklar: 'menyala', versiSaklar: 'b' }), null);
    s.server.items = [BUDI];
    s.ubahProps({ saklar: 'mati', versiSaklar: 'c' });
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

  it('tanpa baris kantin: daftar tetap diminta, bagian tampil hanya bila ada murid aktif bersaldo', async () => {
    const ada = await siapkan({ saklar: 'tanpa_baris' });
    assert.deepEqual(ada.tabel(), [ANI, BUDI]);
    await ada.buka();
    ada.server.items = [];
    await ada.kirim();
    assert.equal(ada.post.length, 1);
    assert.equal(cariNama(ada.pohon(), 'ParentCard'), null);
    assert.equal(ada.peringatan().length, 1, 'hasil tetap tampil');
    const kosong = await siapkan({ saklar: 'tanpa_baris' }, { items: [] });
    assert.deepEqual([kosong.pohon(), kosong.get.length], [null, 1]);
    const tidakTahu = await siapkan({ saklar: null });
    assert.deepEqual([tidakTahu.pohon(), tidakTahu.get.length], [null, 0]);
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
    assert.equal(render('12', kantin(false)).props.saklar, 'mati');
    assert.equal(render('12', kantin(true)).props.saklar, 'menyala');
    assert.equal(render('12', { data: { data: [] } }).props.saklar, 'tanpa_baris');
    assert.equal(render('12', { data: undefined }).props.saklar, null);
    assert.equal(render('12', { data: undefined, isError: true, error: mandiri }).props.saklar, null);
    assert.equal(bacaSaklarKantin([], true), null);
    assert.notEqual(render('12', kantin(false)).key, render('99', kantin(false)).key);
  });
});

describe('layar: mencatat pengembalian', () => {
  it('dialog memakai saldo terbaru, bukan saldo di tabel', async () => {
    const s = await siapkan();
    s.server.items = [{ ...ANI, saldo: 40000 }, BUDI];
    const d = await s.buka();
    assert.deepEqual([d.tahap, d.murid.saldo], ['siap', 40000]);
    d.onKirim({ bukti: 'KW-1', catatan: '' });
    await tunggu();
    assert.equal(s.post.length, 0, 'belum disetujui');
    await s.kirim();
    assert.equal(s.post[0][1].saldo_dikonfirmasi, 40000);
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
    await s.buka();
    const { onKirim } = s.setujui();
    onKirim({ bukti: ' KW-1 ', catatan: '' });
    onKirim({ bukti: ' KW-1 ', catatan: '' });
    s.server.items = [BUDI];
    await tunggu();
    assert.equal(s.post.length, 1);
    assert.deepEqual(s.post[0].slice(0, 2), [
      '/api/v1/super-admin/kantin/pengembalian-saldo/tunai-kecil', 
      { siswa_id: ANI.siswa_id, sekolah_id: 12, saldo_dikonfirmasi: 25000, bukti_penyerahan: 'KW-1' },
    ]);
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
    assert.equal(s.dialog(), undefined);
    assert.deepEqual(s.tabel(), [BUDI]);
  });

  it('nominal jawaban berbeda: peringatan yang bertahan sesudah murid lain dicatat', async () => {
    const s = await siapkan();
    s.server.post = async () => ({ data: tercatat(30000) });
    await s.buka();
    await s.kirim();
    assert.match(s.peringatan()[0][1], /Serahkan Rp 30\.000 tunai kepada Ani\..*berbeda dari Rp 25\.000/);
    s.server.post = async () => ({ data: tercatat(7500) });
    await s.buka(BUDI);
    await s.kirim();
    assert.deepEqual(s.peringatan().map(([warna]) => warna), ['success', 'warning']);
  });

  it('hasil belum pasti: satu POST tanpa ulang otomatis, peringatan menetap, daftar disegarkan', async () => {
    const s = await siapkan();
    s.server.post = async () => { throw putus(); };
    await s.buka();
    const sebelum = s.get.length;
    await s.kirim();
    assert.equal(s.post.length, 1);
    assert.match(s.peringatan()[0][1], /belum pasti/i);
    assert.equal(s.periksa.length, 0, 'tidak memeriksa sendiri');
    assert.equal(s.get.length, sebelum + 1);
    // Peringatan tetap ada walau kantin dinyalakan kembali.
    s.ubahProps({ saklar: 'menyala' });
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
    s.ubahProps({ saklar: 'menyala' });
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

  it('SALDO_BERUBAH: tidak ada yang tercatat, saldo dimuat ulang, dan nominal harus dikonfirmasi lagi', async () => {
    const s = await siapkan();
    await s.buka();
    s.server.post = async () => { throw galatHttp(409, { kode: 'SALDO_BERUBAH', msg: 'Saldo murid berubah.' }); };
    s.server.items = [{ ...ANI, saldo: 20000 }, BUDI];
    const sebelum = s.get.length;
    await s.kirim();
    const d = s.dialog();
    assert.deepEqual([d.tahap, d.murid.saldo, d.disetujui, d.sibuk], ['siap', 20000, false, false]);
    assert.match(d.galat, /Saldo murid berubah\..*belum tercatat\. Jangan serahkan uang\..*konfirmasi lagi/);
    assert.equal(s.get.length, sebelum + 1);
    d.onKirim({ bukti: 'KW-1', catatan: '' });
    await tunggu();
    assert.equal(s.post.length, 1);
    s.server.post = async () => ({ data: tercatat(20000) });
    await s.kirim();
    assert.equal(s.post[1][1].saldo_dikonfirmasi, 20000);
    assert.equal(s.peringatan()[0][0], 'success');
  });

  it('SALDO_BERUBAH dengan saldo yang tetap sama pun meminta konfirmasi lagi', async () => {
    const s = await siapkan();
    await s.buka();
    s.server.post = async () => { throw galatHttp(409, { kode: 'SALDO_BERUBAH' }); };
    await s.kirim();
    assert.deepEqual([s.dialog().murid.saldo, s.dialog().disetujui], [25000, false]);
  });

  it('refetch sesudah konfirmasi: kiriman tertahan selama berjalan dan bila gagal', async () => {
    const s = await siapkan();
    await s.buka();
    const { onKirim } = s.setujui();
    let jawab;
    s.server.get = () => new Promise((_selesai, tolak) => { jawab = tolak; });
    globalThis.__uji.queryClient.refetchQueries();
    // Tombol dari render sebelum refetch dimulai pun tidak mengirim.
    onKirim({ bukti: 'KW-1', catatan: '' });
    assert.equal(s.dialog().memeriksaUlang, true);
    s.dialog().onKirim({ bukti: 'KW-1', catatan: '' });
    jawab(putus());
    await tunggu();
    assert.equal(s.dialog().tahap, 'gagal');
    s.dialog().onKirim({ bukti: 'KW-1', catatan: '' });
    onKirim({ bukti: 'KW-1', catatan: '' });
    await tunggu();
    assert.equal(s.post.length, 0);
  });

  it('refetch selesai dengan saldo baru sebelum layar digambar ulang: tombol lama tidak mengirim', async () => {
    const s = await siapkan();
    await s.buka();
    const { onKirim } = s.setujui();
    s.server.items = [{ ...ANI, saldo: 40000 }, BUDI];
    await globalThis.__uji.queryClient.refetchQueries();
    onKirim({ bukti: 'KW-1', catatan: '' });
    await tunggu();
    assert.equal(s.post.length, 0);
  });

  it('refetch sesudah konfirmasi: centang gugur bila murid hilang atau datanya berubah, dan tidak hidup lagi', async () => {
    const segarkan = async (s, items) => {
      s.server.items = items;
      await globalThis.__uji.queryClient.refetchQueries();
      return s.dialog();
    };
    for (const sementara of [[BUDI], [{ ...ANI, saldo: 1 }], [{ ...ANI, nama_siswa: 'Lain' }], [{ ...ANI, dompet_id: 9 }]]) {
      const s = await siapkan();
      await s.buka();
      assert.equal(s.setujui().disetujui, true);
      assert.equal((await segarkan(s, [ANI, BUDI])).disetujui, true, 'data sama: tetap disetujui');
      assert.equal((await segarkan(s, sementara)).disetujui, false);
      assert.equal((await segarkan(s, [ANI, BUDI])).disetujui, false);
      s.dialog().onKirim({ bukti: 'KW-1', catatan: '' });
      await tunggu();
      assert.equal(s.post.length, 0);
    }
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

describe('periksa pencatatan', () => {
  const tombol = (s) => cariSemua(s.pohon(), (el, n) => n === 'Button' && /^(Periksa pencatatan|Memeriksa\.\.\.)$/.test(teksPohon(el)))[0]?.props;
  const setelah504 = async () => {
    const s = await siapkan();
    s.server.post = async () => { throw galatHttp(504); };
    await s.buka();
    await s.kirim();
    return s;
  };

  it('klik ganda satu GET dengan parameter yang benar; ketemu: serahkan bila belum, tombol hilang', async () => {
    const s = await setelah504();
    s.server.riwayat = async () => ({ data: riwayat([CATATAN_ANI]) });
    const { onClick } = tombol(s);
    onClick();
    onClick();
    assert.equal(tombol(s).disabled, true);
    assert.deepEqual(s.peringatan(), [], 'tidak dapat ditutup selagi diperiksa');
    await tunggu();
    assert.equal(s.periksa.length, 1);
    assert.deepEqual([s.periksa[0][0], s.periksa[0][1].params], [
      '/api/v1/super-admin/kantin/pengembalian-saldo', { siswa_id: ANI.siswa_id, sekolah_id: 12, page: 1, limit: 100 },
    ]);
    assert.match(s.peringatan()[0][1], /^Sudah tercatat\. Serahkan Rp 25\.000 tunai kepada Ani bila belum diserahkan\./);
    assert.equal(tombol(s), undefined);
  });

  it('gagal: tetap belum pasti dan dapat diperiksa lagi; tidak ketemu: belum tercatat dan boleh diulang', async () => {
    const s = await setelah504();
    s.server.riwayat = async () => { throw putus(); };
    tombol(s).onClick();
    await tunggu();
    assert.match(s.peringatan()[0][1], /belum pasti\. Jangan serahkan uang dulu\.Pemeriksaan gagal\./);
    assert.equal(s.periksa.length, 1, 'tanpa ulang otomatis');
    s.server.riwayat = async () => ({ data: riwayat([]) });
    tombol(s).onClick();
    await tunggu();
    assert.match(s.peringatan()[0][1], /^Belum tercatat\. Jangan serahkan uang kepada Ani\./);
    s.server.post = async () => ({ data: tercatat() });
    await s.buka();
    await s.kirim();
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
  });

  it('SALDO_KOSONG sesudah belum pasti: peringatan dan tombol periksa tetap ada', async () => {
    const s = await setelah504();
    s.server.post = async () => { throw galatHttp(422, { kode: 'SALDO_KOSONG' }); };
    await s.buka();
    await s.kirim();
    assert.deepEqual(s.peringatan().map(([warna]) => warna), ['error', 'warning']);
    assert.ok(tombol(s));
  });

  it('halaman ditinggalkan selagi diperiksa: hasilnya tetap sampai; sesi berganti: dibuang', async () => {
    for (const ganti of [false, true]) {
      const s = await setelah504();
      let jawab;
      s.server.riwayat = () => new Promise((selesai) => { jawab = selesai; });
      tombol(s).onClick();
      s.tinggalkan();
      if (ganti) m.sesi.naikkanGenerasiSesi();
      const sebelum = s.usang.length;
      jawab({ data: riwayat([CATATAN_ANI]) });
      await tunggu();
      assert.equal(s.usang.length, sebelum + (ganti ? 0 : 1), 'sesi lama tidak menyentuh cache');
      await s.bukaLagi();
      assert.equal(s.periksa[0][1].sesiMasihSama(), !ganti);
      assert.deepEqual(s.peringatan().map(([warna]) => warna), ganti ? [] : ['success']);
    }
  });

  it('dicatat ulang selagi pemeriksaan berjalan: hanya satu perintah menyerahkan uang', async () => {
    const s = await setelah504();
    let jawab;
    s.server.riwayat = () => new Promise((selesai) => { jawab = selesai; });
    tombol(s).onClick();
    s.server.post = async () => ({ data: tercatat() });
    await s.buka();
    await s.kirim();
    jawab({ data: riwayat([CATATAN_ANI]) });
    await tunggu();
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
  });
});

describe('halaman ditinggalkan lalu dibuka lagi', () => {
  /** POST Ani tertahan, lalu halaman ditinggalkan. */
  const tertunda = async () => {
    const s = await siapkan();
    let jawaban;
    s.server.post = () => new Promise((selesai, tolak) => { jawaban = { selesai, tolak }; });
    await s.buka();
    await s.kirim();
    s.tinggalkan();
    return { ...s, jawab: async (cara, nilai) => { jawaban[cara](nilai); await tunggu(); } };
  };
  const infoBerjalan = (s) => cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.severity === 'info').map(teksPohon);

  it('POST masih tertunda: murid itu tidak dapat dikirim lagi, murid lain dapat', async () => {
    const s = await tertunda();
    await s.bukaLagi();
    assert.deepEqual(infoBerjalan(s), ['Pengembalian tunai Rp 25.000 untuk Ani sedang dicatat. Jangan serahkan uang sebelum hasilnya tampil.']);
    assert.deepEqual(cariNama(s.pohon(), 'TabelSaldoTunai').props.sedangDicatat, [ANI.siswa_id]);
    assert.equal(await s.buka(ANI), undefined);
    assert.equal((await s.buka(BUDI)).murid.nama_siswa, 'Budi');
    s.dialog().onTutup();
    await s.jawab('selesai', { data: tercatat() });
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
    assert.deepEqual(infoBerjalan(s), []);
    assert.equal(s.post.length, 1);
  });

  it('jawaban tiba selagi halaman tertutup: hasilnya menunggu di sekolah itu saja', async () => {
    for (const [cara, nilai, warna, pola] of [
      ['tolak', galatHttp(504), 'warning', /belum pasti/i],
      ['selesai', { data: tercatat(30000) }, 'warning', /Serahkan Rp 30\.000/],
      ['tolak', galatHttp(409, { kode: 'KONFLIK_DATA', msg: 'Sedang diproses.' }), 'error', /Sedang diproses\./],
      ['tolak', galatHttp(409, { kode: 'SALDO_BERUBAH', msg: 'Saldo murid berubah.' }), 'error', /Saldo murid berubah\./],
    ]) {
      const s = await tertunda();
      await s.jawab(cara, nilai);
      await s.bukaLagi({ sekolahId: 99 });
      assert.deepEqual(s.peringatan(), []);
      s.tinggalkan();
      await s.bukaLagi();
      assert.equal(s.peringatan().length, 1);
      assert.equal(s.peringatan()[0][0], warna);
      assert.match(s.peringatan()[0][1], pola);
      assert.equal((await s.buka()).tahap, 'siap', 'kiriman sudah berakhir');
      cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.onClose)[0].props.onClose();
      assert.deepEqual(s.peringatan(), []);
    }
  });

  it('pemberitahuan serahkan uang tetap ada saat halaman dibuka lagi, sampai ditutup', async () => {
    const s = await siapkan();
    await s.buka();
    await s.kirim();
    s.server.post = async () => ({ data: tercatat(7500) });
    await s.buka(BUDI);
    await s.kirim();
    s.tinggalkan();
    await s.bukaLagi({ saklar: 'menyala' });
    assert.deepEqual(s.peringatan().map(([, teks]) => teks), [
      'Tercatat. Serahkan Rp 7.500 tunai kepada Budi.NISN: 1002. Nomor kwitansi: KW-1.', SERAHKAN_ANI,
    ]);
    cariSemua(s.pohon(), (el, n) => n === 'Alert' && el.props.onClose)[0].props.onClose();
    s.tinggalkan();
    await s.bukaLagi();
    assert.deepEqual(s.peringatan(), [['success', SERAHKAN_ANI]]);
  });

  it('sesi berganti: tidak ada yang terbawa, dan jawaban lama tidak melepas kiriman sesi baru', async () => {
    const s = await tertunda();
    m.sesi.naikkanGenerasiSesi();
    await s.bukaLagi();
    assert.deepEqual([infoBerjalan(s), s.peringatan()], [[], []]);
    const jawabLama = s.jawab;
    let jawabBaru;
    s.server.post = () => new Promise((selesai) => { jawabBaru = selesai; });
    await s.buka();
    await s.kirim();
    assert.equal(s.post.length, 2);
    await jawabLama('selesai', { data: tercatat() });
    assert.deepEqual([infoBerjalan(s).length, s.peringatan()], [1, []]);
    jawabBaru({ data: tercatat() });
    await tunggu();
    assert.deepEqual([infoBerjalan(s).length, s.peringatan().length], [0, 1]);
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
    const disetujui = [];
    const dasar = {
      ...el.props, onSetujui: (ya) => disetujui.push(ya), onKirim: (isian) => terkirim.push(isian), onTutup: () => ditutup.push(1), ...props,
    };
    const d = renderDangkal(el.type, dasar);
    const ubah = (id, value) => cariSemua(d.render(), (e) => e.props.id === id)[0].props.onChange({ target: { value } });
    return {
      terkirim, ditutup, disetujui, ubah,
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
    for (const isi of ['Ani', 'NISN: 1001', 'MTs Contoh', 'Rp 25.000', 'Nomor kwitansi', 'hanya sesudah layar menyatakan tercatat', 'dibatalkan dari layar ini']) assert.ok(teks.includes(isi), isi);
    assert.doesNotMatch(teks, /\bAnda\b|\u2014/);
    assert.match(teksPohon(d.tombol()), /^Catat Rp 25\.000$/);
    const label = cariNama(d.pohon(), 'FormControlLabel').props.label;
    assert.equal(label, 'Pengembalian Rp 25.000 akan dicatat');
    assert.doesNotMatch(teks + label, /sudah diserahkan|sesudah uang/);
    assert.equal(d.tombol().props.disabled, true);
    d.ubah('bukti_penyerahan', 'KW-1');
    d.ajukan();
    assert.equal(d.terkirim.length, 0);
    d.centang().onChange({ target: { checked: true } });
    assert.deepEqual(d.disetujui, [true]);
    d.ubahProps({ disetujui: true });
    assert.deepEqual([d.centang().checked, d.tombol().props.disabled], [true, false]);
    d.ajukan();
    assert.deepEqual(d.terkirim, [{ bukti: 'KW-1', catatan: '' }]);
  });

  it('bukti tidak sah: tidak dikirim dan pesannya tampil', async () => {
    const d = await pasangDialog({ disetujui: true });
    d.ubah('bukti_penyerahan', ' ab ');
    d.ajukan();
    assert.equal(d.terkirim.length, 0);
    assert.match(teksPohon(d.pohon()), /harus 3 sampai 100 karakter/);
  });

  it('daftar sedang diperiksa ulang: isian tetap ada, tetapi tidak dapat dikirim', async () => {
    const d = await pasangDialog({ disetujui: true, memeriksaUlang: true });
    d.ubah('bukti_penyerahan', 'KW-1');
    d.ajukan();
    assert.equal(d.terkirim.length, 0);
    assert.equal(d.tombol().props.disabled, true);
    assert.match(teksPohon(d.tombol()), /Memeriksa saldo/);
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
