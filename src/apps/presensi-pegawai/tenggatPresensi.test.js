// FIT-W butir 2: tenggat 429 `Retry-After` pada bacaan presensi, dibagi lintas halaman yang berbagi jatah baca backend
// (kunci `presensi:laju:<sekolah>:<pegawai>:baca`). QueryClient dan QueryObserver nyata; hanya klien HTTP dan jam (Date) ditiru.
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';

const galat429 = (retryAfter = '30') => Object.assign(new Error('http'), {
  response: { status: 429, data: { msg: 'Terlalu banyak permintaan presensi.', kode: 'BATAS_LAJU_PRESENSI' }, headers: { 'retry-after': retryAfter } },
});
const galat500 = () => Object.assign(new Error('http'), { response: { status: 500, data: {}, headers: {} } });
const jawabanHariIni = { data: { data: { keadaan: 'BISA_MASUK', tanggal: '2026-12-12' } } };
const jawabanDaftar = { data: { data: { daftar: [] } } };
const jawabanObjek = { data: { data: { daftar: [] } } };

// Semua modul dimuat dari SATU bundel: penyimpan tenggat yang dipakai kueri dan panel adalah instans yang sama dengan uji.
let m;
let cakupanBacaAdminPengaturan; let cakupanBacaAdminJamKerja; let cakupanBacaPresensi; let jalankanBacaDenganTenggat; let penyimpanTenggatPresensi;
let opsiHariIni; let opsiJamKerja; let opsiPengaturan; let opsiRekap; let opsiRiwayatPegawai; let opsiRiwayatSaya;
before(async () => {
  m = await muatModulUji({
    tenggat: 'src/apps/presensi-pegawai/tenggatPresensi.js',
    kueri: 'src/apps/presensi-pegawai/kueriPresensi.js',
    panel: 'src/apps/presensi-pegawai/PanelKeadaan.jsx',
  });
  ({ cakupanBacaAdminPengaturan, cakupanBacaAdminJamKerja, cakupanBacaPresensi, jalankanBacaDenganTenggat, penyimpanTenggatPresensi } = m.tenggat);
  ({ opsiHariIni, opsiJamKerja, opsiPengaturan, opsiRekap, opsiRiwayatPegawai, opsiRiwayatSaya } = m.kueri);
});

let klien;
let permintaan;
let qc;
const MS = 1000;

beforeEach(() => {
  mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  penyimpanTenggatPresensi.bersihkan();
  permintaan = [];
  klien = {
    perilaku: () => jawabanHariIni,
    get: async (url, opsi) => {
      permintaan.push({ url, params: opsi?.params });
      const nilai = klien.perilaku(url, opsi);
      if (nilai instanceof Error) throw nilai;
      return nilai;
    },
  };
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => { mock.timers.reset(); qc.clear(); });
after(() => penyimpanTenggatPresensi.bersihkan());

const ambil = (opsi) => qc.fetchQuery({ ...opsi, staleTime: 0, retry: false }).then(() => null, (galat) => galat);

describe('tenggat bacaan presensi lintas halaman yang berbagi jatah', () => {
  it('429 di Hari Ini menahan Riwayat saya, Rekap kepala, dan Riwayat pegawai tanpa permintaan baru; tenggat habis membuka lagi', async () => {
    klien.perilaku = () => galat429('30');
    const galatAwal = await ambil(opsiHariIni(klien, 7));
    assert.equal(galatAwal.status, 429);
    assert.equal(galatAwal.jedaMs, 30 * MS);
    assert.equal(galatAwal.cakupanTenggat, cakupanBacaPresensi(7));
    assert.equal(permintaan.length, 1);

    // Halaman lain yang berbagi jatah: kueri berjalan, tetapi TIDAK ada GET.
    klien.perilaku = () => jawabanDaftar;
    const g1 = await ambil(opsiRiwayatSaya(klien, 7, '2026-12'));
    const g2 = await ambil(opsiRekap(klien, 7, '2026-12-12'));
    const g3 = await ambil(opsiRiwayatPegawai(klien, 7, { pegawaiId: 3, dari: '2026-12-01', sampai: '2026-12-12' }));
    for (const g of [g1, g2, g3]) {
      assert.equal(g.status, 429);
      assert.equal(g.cakupanTenggat, cakupanBacaPresensi(7));
      assert.ok(g.jedaMs > 0 && g.jedaMs <= 30 * MS);
    }
    assert.equal(permintaan.length, 1, 'tidak ada GET baru selama tenggat');

    // Hitung mundur berjalan terus: 10 detik kemudian sisa 20 detik, masih tertahan.
    mock.timers.tick(10 * MS);
    assert.equal(penyimpanTenggatPresensi.sisaDetik(cakupanBacaPresensi(7)), 20);
    assert.equal((await ambil(opsiHariIni(klien, 7))).status, 429);
    assert.equal(permintaan.length, 1);

    // Tenggat habis: bacaan berikutnya dikirim dan berhasil.
    mock.timers.tick(20 * MS + 1);
    klien.perilaku = () => jawabanHariIni;
    assert.equal(await ambil(opsiHariIni(klien, 7)), null);
    assert.equal(permintaan.length, 2);
  });

  it('cakupan per akun: akun lain pada peramban yang sama dan pengaturan admin tidak ikut tertahan', async () => {
    klien.perilaku = () => galat429('30');
    await ambil(opsiHariIni(klien, 7));
    klien.perilaku = (url) => (/hari-ini|riwayat|rekap/.test(url) ? jawabanHariIni : jawabanObjek);
    const tidak429 = (g) => assert.notEqual(g?.status, 429);
    tidak429(await ambil(opsiHariIni(klien, 8))); // akun lain tidak mewarisi tenggat
    tidak429(await ambil(opsiPengaturan(klien, 7))); // pengaturan admin punya cakupan sendiri
    tidak429(await ambil(opsiJamKerja(klien, 7)));
    assert.equal(permintaan.length, 4, 'tiga bacaan baru benar-benar dikirim');
    // Sebaliknya: 429 pada pengaturan admin tidak menahan bacaan presensi pegawai yang sama akunnya.
    klien.perilaku = () => galat429('12');
    await ambil(opsiPengaturan(klien, 9));
    assert.equal(penyimpanTenggatPresensi.sisaDetik(cakupanBacaAdminPengaturan(9)), 12);
    assert.equal(penyimpanTenggatPresensi.sisaDetik(cakupanBacaAdminJamKerja(9)), 0, 'jam kerja admin tidak ikut tertahan oleh pengaturan');
    assert.equal(penyimpanTenggatPresensi.sisaDetik(cakupanBacaPresensi(9)), 0);
  });

  it('galat non-429 tidak memasang tenggat; 429 tanpa header memakai jeda bawaan; tenggat lebih jauh menang', async () => {
    klien.perilaku = () => galat500();
    const g = await ambil(opsiHariIni(klien, 7));
    assert.equal(g.status, 500);
    assert.equal(g.cakupanTenggat, undefined);
    assert.equal(penyimpanTenggatPresensi.sisaDetik(cakupanBacaPresensi(7)), 0);

    klien.perilaku = () => galat429('');
    await ambil(opsiHariIni(klien, 7));
    assert.equal(penyimpanTenggatPresensi.sisaDetik(cakupanBacaPresensi(7)), 10, 'jeda bawaan aturanPresensi');

    // Tenggat baru yang lebih pendek tidak memendekkan tenggat yang masih berlaku.
    penyimpanTenggatPresensi.bersihkan();
    await jalankanBacaDenganTenggat(cakupanBacaPresensi(5), async () => { throw Object.assign(new Error('x'), { status: 429, jedaMs: 40 * MS }); }).catch(() => {});
    await jalankanBacaDenganTenggat(cakupanBacaPresensi(5), async () => { throw new Error('tidak dijalankan'); }).catch(() => {});
    assert.equal(penyimpanTenggatPresensi.sisaDetik(cakupanBacaPresensi(5)), 40);
  });

  it('tanpa pemasangan ulang otomatis: 429 tidak diulang oleh retry kueri', async () => {
    const klienKueri = new QueryClient();
    klien.perilaku = () => galat429('30');
    const opsi = opsiHariIni(klien, 7);
    const pengamat = new QueryObserver(klienKueri, { ...opsi, retryDelay: 1 });
    const hasil = await new Promise((selesai) => {
      const berhenti = pengamat.subscribe((r) => { if (r.isError) { berhenti(); selesai(r); } });
    });
    assert.equal(hasil.error.status, 429);
    assert.equal(permintaan.length, 1);
    klienKueri.clear();
  });
});

describe('PanelGalat: tombol ulang terkunci hingga tenggat habis dengan hitung mundur', () => {
  const tombol = (pohon) => cariSemua(pohon, (_el, n) => n === 'Button')[0];
  const pasang = (galat) => {
    const diulang = [];
    const layar = renderDangkal(m.panel.PanelGalat, { galat, judulFiturMati: 'x', onUlang: () => diulang.push(1) });
    return { layar, diulang };
  };

  it('selama tenggat: tombol disabled dan menampilkan sisa detik; habis: aktif dan "Coba lagi"', async () => {
    klien.perilaku = () => galat429('30');
    const galat = await ambil(opsiHariIni(klien, 7));
    const { layar } = pasang(galat);
    try {
      let btn = tombol(layar.render());
      assert.equal(btn.props.disabled, true);
      assert.match(teksPohon(btn), /Coba lagi dalam 30 detik/);
      mock.timers.tick(12 * MS);
      btn = tombol(layar.render());
      assert.equal(btn.props.disabled, true);
      assert.match(teksPohon(btn), /Coba lagi dalam 18 detik/);
      mock.timers.tick(18 * MS);
      btn = tombol(layar.render());
      assert.equal(Boolean(btn.props.disabled), false);
      assert.equal(teksPohon(btn).trim(), 'Coba lagi');
    } finally { layar.bongkar(); }
  });

  it('galat tanpa cakupan tenggat (bukan 429) tetap memakai tombol biasa; mengulang menonaktifkan seperti semula', () => {
    const { layar } = pasang({ pesanPengguna: 'Gagal', status: 500 });
    try {
      const btn = tombol(layar.render());
      assert.equal(Boolean(btn.props.disabled), false);
      assert.equal(teksPohon(btn).trim(), 'Coba lagi');
    } finally { layar.bongkar(); }
  });

  it('tenggat dari cakupan lain tidak mengunci panel akun ini', async () => {
    klien.perilaku = () => galat429('30');
    await ambil(opsiHariIni(klien, 8));
    const { layar } = pasang({ pesanPengguna: 'Terlalu sering', status: 429, cakupanTenggat: cakupanBacaPresensi(7) });
    try {
      assert.equal(Boolean(tombol(layar.render()).props.disabled), false);
    } finally { layar.bongkar(); }
  });
});
