// Sambungan halaman Laporan Bulanan: kueri, pilihan bulan dan lampiran, unduhan (termasuk klik ganda), dan 403.
// QueryClient dan QueryObserver NYATA dengan klien HTTP tiruan; komponen anak tidak dijalankan.
import {
  after, before, beforeEach, describe, it, mock,
} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { hariIniDiZona } from '../../../apps/agenda-akademik/aturanAgenda.js';
import { bulanBawaan, geserBulanTeks, PESAN_BELUM_ADA_CATATAN } from '../../../apps/kepala-sekolah/aturanLaporanBulanan.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/kepala-sekolah/LaporanBulananPage.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
      tenggat: 'src/apps/kepala-sekolah/tenggat.js',
      kartu: 'src/apps/kepala-sekolah/komponen/KartuDashboard.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };',
      },
    },
  );
});
const bersihkan = () => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); m.tenggat.penyimpanTenggat.bersihkan(); };
after(bersihkan);
beforeEach(bersihkan);

const ZONA = 'Asia/Makassar';
const BULAN_LALU = bulanBawaan(hariIniDiZona(ZONA));
const BULAN_INI = geserBulanTeks(BULAN_LALU, 1);
const BULAN_DEPAN = geserBulanTeks(BULAN_LALU, 2);

const BADAN = {
  meta: { semester: { id: 's' }, peringatan: [{ kode: 'DATA_GANDA', teks: 'x' }] },
  hari: { hariWajib: 4, hariSekolahKalender: 5 },
  gerbang: { populasi: 10, kesempatan: 40, hadir: 30, persen: 75 },
  mapel: { guruTerjadwal: 3, guruTerjadwalMengisi: 2, slotTerjadwal: 60, slotTerisi: 15, persen: 25 },
  temuan: [{}, {}],
  pertanyaan: [{}],
};
const galat = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers: {} } });

function pasang({ lihat = () => ({ data: BADAN }), pdf = () => ({ data: new Blob(['%PDF']) }) } = {}) {
  const panggilan = [];
  globalThis.__klien = {
    get: async (jalur, opsi) => {
      const adalahPdf = jalur.includes('/pdf?');
      panggilan.push({
        jalur, params: opsi?.params, signal: opsi?.signal, pdf: adalahPdf,
      });
      const isi = await (adalahPdf ? pdf() : lihat(opsi?.params));
      if (isi instanceof Error) throw isi;
      return isi;
    },
  };
  const klien = new QueryClient();
  const navigasi = [];
  let pengamat = null;
  globalThis.__uji = {
    queryClient: klien,
    state: { user: { userId: 7, timezone_sekolah: ZONA } },
    navigate: (...a) => navigasi.push(a),
    useQuery: (opsiAsli) => {
      const opsi = { ...opsiAsli, gcTime: Infinity };
      if (!pengamat) {
        pengamat = new QueryObserver(klien, opsi);
        pengamat.subscribe(() => {});
      } else pengamat.setOptions(opsi);
      return pengamat.getCurrentResult();
    },
  };
  const r = renderDangkal(m.halaman.LaporanBulananPage);
  const selesai = async () => {
    for (let i = 0; i < 400 && klien.isFetching() > 0; i += 1) await new Promise((res) => { setTimeout(res, 5); });
    await new Promise((res) => { setTimeout(res, 10); });
    return r.render();
  };
  return {
    panggilan, navigasi, render: () => r.render(), selesai,
    bongkar: () => { r.bongkar(); pengamat.destroy(); klien.clear(); },
  };
}

const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const teks = (pohon, nama) => semua(pohon, nama).map(teksPohon);
const tombolUnduh = (pohon) => semua(pohon, 'Button').find((el) => /Unduh PDF|Menyiapkan PDF/.test(teksPohon(el)));
// Impor bawaan dari theme-elements tidak bernama di alat uji, jadi pemilih dicari lewat id-nya.
const pemilih = (pohon) => cariSemua(pohon, (el) => el.props?.id === 'bulan-laporan')[0];
const kartu = (pohon) => semua(pohon, 'KartuDashboard')[0];
const kotak = (pohon) => semua(pohon, 'FormControlLabel').map((el) => el.props.control);

describe('halaman Laporan Bulanan', () => {
  it('membuka bulan lalu dengan satu GET ringkasan, angka tampil, tanpa mengunduh apa pun', async () => {
    const h = pasang();
    const pohon = await h.selesai();
    assert.equal(h.panggilan.length, 1);
    assert.deepEqual(h.panggilan[0].params, { bulan: BULAN_LALU });
    assert.equal(pemilih(pohon).props.value, BULAN_LALU);
    assert.ok(teks(pohon, 'Typography').includes('75 persen'));
    assert.ok(teks(pohon, 'Typography').includes('2 dari 3'));
    assert.ok(teks(pohon, 'Alert').some((t) => t.startsWith('Ada catatan kehadiran ganda')));
    assert.equal(teks(pohon, 'Alert').some((t) => t.startsWith('Data belum lengkap')), false);
    assert.equal(tombolUnduh(pohon).props.disabled, false);
    assert.deepEqual(kotak(pohon).map((k) => k.props.checked), [true, true, true]);
    h.bongkar();
  });

  it('bulan berjalan diberi peringatan; bulan depan diberi peringatan, tidak dikirim, dan tidak bisa diunduh', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    pemilih(pohon).props.onChange({ target: { value: BULAN_INI } });
    h.render();
    pohon = await h.selesai();
    assert.ok(teks(pohon, 'Alert').some((t) => t.includes('masih berjalan')));
    assert.equal(h.panggilan.length, 2);

    pemilih(pohon).props.onChange({ target: { value: BULAN_DEPAN } });
    h.render();
    pohon = await h.selesai();
    assert.ok(teks(pohon, 'Alert').some((t) => t.includes('belum berjalan')));
    assert.equal(h.panggilan.length, 2, 'bulan depan tidak pernah dikirim');
    assert.equal(kartu(pohon), undefined);
    assert.equal(tombolUnduh(pohon).props.disabled, true);
    await tombolUnduh(pohon).props.onClick();
    assert.equal(h.panggilan.length, 2);
    h.bongkar();
  });

  it('klik ganda pada satu render hanya mengirim satu permintaan PDF, dengan lampiran yang dipilih', async () => {
    let lepas;
    const h = pasang({ pdf: () => new Promise((res) => { lepas = () => res(galat(503, new Blob([JSON.stringify({ kode: 'BUKTI_GAGAL' })]))); }) });
    let pohon = await h.selesai();
    kotak(pohon)[0].props.onChange({ target: { checked: false } });
    pohon = h.render();
    const klik = tombolUnduh(pohon).props.onClick;
    const pertama = klik();
    const kedua = klik();
    pohon = h.render();
    assert.equal(teksPohon(tombolUnduh(pohon)), 'Menyiapkan PDF...');
    assert.equal(tombolUnduh(pohon).props.disabled, true);
    assert.equal(pemilih(pohon).props.disabled, true);
    assert.equal(h.panggilan.filter((p) => p.pdf).length, 1);
    assert.match(h.panggilan.at(-1).jalur, new RegExp(`bulan=${BULAN_LALU}&lampiran=2,3$`));
    lepas();
    await Promise.all([pertama, kedua]);

    // BUKTI_GAGAL: pesan dengan tombol ulang; ulang mengirim satu permintaan baru.
    pohon = h.render();
    const peringatan = semua(pohon, 'Alert').find((el) => el.props.severity === 'error');
    assert.equal(teksPohon(peringatan), 'Laporan belum dapat diterbitkan. Coba lagi.');
    assert.equal(teksPohon(peringatan.props.action), 'Coba lagi');
    const ulang = peringatan.props.action.props.onClick();
    assert.equal(h.panggilan.filter((p) => p.pdf).length, 2);
    lepas();
    await ulang;
    h.bongkar();
  });

  it('halaman dilepas saat menunggu PDF membatalkan permintaan', async () => {
    let lepas;
    const h = pasang({ pdf: () => new Promise((res) => { lepas = () => res({ data: new Blob(['x']) }); }) });
    const pohon = await h.selesai();
    const janji = tombolUnduh(pohon).props.onClick();
    await new Promise((res) => { setTimeout(res, 5); });
    h.bongkar();
    assert.equal(h.panggilan.at(-1).signal.aborted, true);
    lepas();
    await janji;
  });

  it('403 mengalihkan ke halaman terlarang, dari ringkasan maupun dari PDF', async () => {
    const tolak = () => galat(403, { msg: 'Akses ditolak.', kode: 'AKSES_DITOLAK' });
    const h = pasang({ lihat: tolak });
    await h.selesai();
    assert.deepEqual(h.navigasi.at(-1), ['/forbidden', { replace: true }]);
    h.bongkar();

    bersihkan();
    const h2 = pasang({ pdf: () => galat(403, new Blob(['{"kode":"AKSES_DITOLAK"}'])) });
    const pohon = await h2.selesai();
    assert.equal(h2.navigasi.length, 0);
    await tombolUnduh(pohon).props.onClick();
    h2.render();
    assert.deepEqual(h2.navigasi.at(-1), ['/forbidden', { replace: true }]);
    h2.bongkar();
  });

  it('galat jaringan: kartu menawarkan coba lagi; tanpa semester: penjelasan dan unduhan dimatikan', async () => {
    let gagal = true;
    const h = pasang({ lihat: () => (gagal ? new Error('putus') : { data: BADAN }) });
    let pohon = await h.selesai();
    assert.match(kartu(pohon).props.galat, /Gagal terhubung ke server/);
    assert.equal(h.panggilan.length, 1, 'tanpa pengulangan otomatis');
    gagal = false;
    await kartu(pohon).props.onUlang();
    pohon = await h.selesai();
    assert.equal(kartu(pohon).props.galat, '');
    h.bongkar();

    const h2 = pasang({ lihat: () => galat(409, { kode: 'SEMESTER_BELUM_DIATUR' }) });
    pohon = await h2.selesai();
    assert.equal(kartu(pohon), undefined);
    assert.ok(teks(pohon, 'Alert').some((t) => t.startsWith('Belum ada semester')));
    assert.equal(tombolUnduh(pohon).props.disabled, true);
    h2.bongkar();
  });

  it('memuat lalu kosong: rangka selagi menunggu, pesan kosong bila tanpa catatan', async () => {
    const kosong = {
      ...BADAN,
      gerbang: { populasi: 0, kesempatan: 0, hadir: 0, persen: null },
      mapel: { ...BADAN.mapel, slotTerisi: 0 },
    };
    const h = pasang({ lihat: () => ({ data: kosong }) });
    assert.equal(kartu(h.render()).props.memuat, true);
    const pohon = await h.selesai();
    assert.equal(kartu(pohon).props.memuat, false);
    assert.ok(teks(pohon, 'Alert').includes(PESAN_BELUM_ADA_CATATAN));
    h.bongkar();
  });
});

describe('batas laju: hitung mundur dan tombol terkunci', () => {
  const laju = (detik) => Object.assign(galat(429, { kode: 'BATAS_LAJU_DASHBOARD' }), {
    response: { status: 429, data: { kode: 'BATAS_LAJU_DASHBOARD' }, headers: { 'retry-after': String(detik) } },
  });
  const peringatanUnduh = (pohon) => semua(pohon, 'Alert').find((el) => el.props.severity === 'error');
  /** Jam tiruan: tenggat dibaca dari Date.now, jadi memajukannya sama dengan menunggu. */
  async function denganJam(jalankan) {
    let kini = Date.now();
    const jam = mock.method(Date, 'now', () => kini);
    try {
      await jalankan((detik) => { kini += detik * 1000; });
    } finally {
      jam.mock.restore();
    }
  }

  it('ringkasan 429: detik menghitung mundur, "Coba lagi" dan "Unduh PDF" terkunci sampai habis', () => denganJam(async (maju) => {
    const h = pasang({ lihat: () => laju(40) });
    let pohon = await h.selesai();
    assert.equal(kartu(pohon).props.galat, 'Terlalu banyak permintaan. Coba lagi dalam 40 detik.');
    assert.equal(kartu(pohon).props.ulangTerkunci, true);
    assert.equal(tombolUnduh(pohon).props.disabled, true);
    assert.equal(teks(pohon, 'Alert').some((t) => t.includes('Terlalu banyak')), false, 'tidak ada keterangan ganda');
    await tombolUnduh(pohon).props.onClick();

    maju(10);
    pohon = h.render();
    assert.equal(kartu(pohon).props.galat, 'Terlalu banyak permintaan. Coba lagi dalam 30 detik.');

    maju(31);
    pohon = h.render();
    assert.equal(kartu(pohon).props.galat, 'Sudah boleh dicoba lagi. Tekan Coba lagi.');
    assert.equal(kartu(pohon).props.ulangTerkunci, false);
    assert.equal(tombolUnduh(pohon).props.disabled, false);
    assert.equal(h.panggilan.length, 1, 'selama terkunci tidak ada permintaan tambahan');
    h.bongkar();
  }));

  it('PDF 429: pesan unduhan menghitung mundur dan kedua tombolnya terkunci', () => denganJam(async (maju) => {
    const h = pasang({
      pdf: () => Object.assign(new Error('429'), {
        response: { status: 429, data: new Blob(['{"kode":"BATAS_LAJU_DASHBOARD"}']), headers: { 'retry-after': '5' } },
      }),
    });
    let pohon = await h.selesai();
    await tombolUnduh(pohon).props.onClick();
    pohon = h.render();
    assert.equal(teksPohon(peringatanUnduh(pohon)), 'Terlalu banyak permintaan. Coba lagi dalam 5 detik.');
    assert.equal(peringatanUnduh(pohon).props.action.props.disabled, true);
    assert.equal(tombolUnduh(pohon).props.disabled, true);

    maju(2);
    pohon = h.render();
    assert.equal(teksPohon(peringatanUnduh(pohon)), 'Terlalu banyak permintaan. Coba lagi dalam 3 detik.');

    maju(4);
    pohon = h.render();
    assert.equal(teksPohon(peringatanUnduh(pohon)), 'Sudah boleh dicoba lagi. Tekan Coba lagi.');
    assert.equal(peringatanUnduh(pohon).props.action.props.disabled, false);
    assert.equal(tombolUnduh(pohon).props.disabled, false);
    h.bongkar();
  }));

  it('tenggat tanpa pesan galat yang tampil tetap dijelaskan; tenggat endpoint lain tidak mengunci', () => denganJam(async (maju) => {
    const h = pasang();
    await h.selesai();
    const sesi = m.kunci.penyimpanKunciHasilTidakPasti.sesi();
    m.tenggat.penyimpanTenggat.catat('kinerja-peringkat', 90, sesi);
    m.tenggat.penyimpanTenggat.catat('semua', 90, sesi);
    assert.equal(tombolUnduh(h.render()).props.disabled, false);

    m.tenggat.penyimpanTenggat.catat('laporan-bulanan', 20, sesi);
    let pohon = h.render();
    assert.equal(tombolUnduh(pohon).props.disabled, true);
    assert.ok(teks(pohon, 'Alert').includes('Terlalu banyak permintaan. Coba lagi dalam 20 detik.'));
    maju(21);
    pohon = h.render();
    assert.equal(tombolUnduh(pohon).props.disabled, false);
    assert.equal(teks(pohon, 'Alert').some((t) => t.includes('Terlalu banyak')), false);
    h.bongkar();
  }));

  it('kartu meneruskan kunci ke tombol "Coba lagi"', () => {
    globalThis.__uji = {};
    const galatDi = (props) => semua(renderDangkal(m.kartu.default, { judul: 'J', galat: 'g', onUlang: () => {}, ...props }).render(), 'GalatKartu')[0];
    assert.equal(galatDi({ ulangTerkunci: true }).props.terkunci, true);
    assert.equal(galatDi({}).props.terkunci, false);
    const tombol = (terkunci) => renderDangkal(m.kartu.GalatKartu, { pesan: 'g', onUlang: () => {}, terkunci }).render().props.action.props;
    assert.equal(tombol(true).disabled, true);
    assert.equal(tombol(false).disabled, false);
  });
});

describe('menu dan rute', () => {
  const sumber = (jalur) => readFileSync(fileURLToPath(new URL(`../../../${jalur}`, import.meta.url)), 'utf8');

  it('rute berada di dalam blok berpagar portal kepala-sekolah', () => {
    const router = sumber('routes/Router.jsx');
    const mulai = router.indexOf("path: 'dashboard/kepala-sekolah'");
    const blok = router.slice(mulai, router.indexOf("path: 'dashboard/presensi-pegawai'", mulai));
    assert.ok(blok.includes('requirePortal="kepala-sekolah"'));
    assert.ok(blok.includes("{ path: 'laporan-bulanan', element: <KepsekLaporanBulanan /> }"));
    assert.equal(router.split("'laporan-bulanan'").length, 2, 'tidak ada rute lain ke halaman ini');
  });

  it('halaman tidak memakai penyimpanan peramban dan hanya menu kepala sekolah yang menautkannya', () => {
    ['views/apps/kepala-sekolah/LaporanBulananPage.jsx', 'apps/kepala-sekolah/apiLaporanBulanan.js'].forEach((jalur) => {
      assert.doesNotMatch(sumber(jalur), /localStorage|sessionStorage|indexedDB|caches\./);
    });
    assert.ok(sumber('layouts/full/vertical/sidebar/MenuItemsKepalaSekolah.jsx').includes('/dashboard/kepala-sekolah/laporan-bulanan'));
  });
});
