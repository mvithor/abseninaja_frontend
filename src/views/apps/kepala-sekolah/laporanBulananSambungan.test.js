// Sambungan halaman Laporan Bulanan: kueri daftar bulan dan laporan, pilihan bulan dan lampiran, unduhan (termasuk klik ganda), 403,
// batas laju, dan jumlah permintaan yang tetap. QueryClient dan QueryObserver NYATA dengan klien HTTP tiruan; anak tidak dijalankan.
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

let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/kepala-sekolah/LaporanBulananPage.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
      tenggat: 'src/apps/kepala-sekolah/tenggat.js',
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

const DAFTAR = {
  bulan_terawal: '2026-10',
  bulan_terbaru: '2026-12',
  tahun: [{ tahun: 2026, jumlah_bulan: 3 }],
  bulan: [
    { bulan: '2026-12', label: 'Desember 2026', sementara: true },
    { bulan: '2026-11', label: 'November 2026', sementara: false },
    { bulan: '2026-10', label: 'Oktober 2026', sementara: false },
  ],
};
const BADAN = {
  meta: {
    label: 'Desember 2026', sementara: true, sampaiTanggal: '2026-12-16', dataSedikit: false, namaBerkas: 'Laporan-Bulanan-2026-12-SMAN-1.pdf', bulanSebelumnya: '2026-11', peringatan: [],
  },
  hari: { hariWajib: 4, hariSekolahKalender: 5 },
  gerbang: {
    populasi: 10, kesempatan: 40, hadir: 30, persen: 75, selisihBulanLalu: { poin: 3, arah: 'naik' }, hadirPenuh: { jumlah: 7 }, tidakPernahMemindai: { jumlah: 1 }, jarangMemindai: { jumlah: 2 },
  },
  mapel: {
    guruTerjadwal: 3, guruTerjadwalMengisi: 2, slotTerjadwal: 60, slotTerisi: 15, persen: 25, selisihBulanLalu: { poin: -4, arah: 'turun' },
  },
  temuan: [{ kode: 'A', tingkat: 'informasi', kalimat: 'Kalimat satu.' }, { kode: 'B', tingkat: 'perhatian', kalimat: 'Kalimat dua.' }],
  pertanyaan: [{ no: 1, pertanyaan: 'Apa?', pengaruh: 'Angka' }],
  catatan: [{ kode: 'C1', kalimat: 'Catatan murid.' }],
};
const galat = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers: {} } });

function pasang({
  lihat = () => ({ data: BADAN }), daftar = () => ({ data: DAFTAR }), pdf = () => ({ data: new Blob(['%PDF']) }),
} = {}) {
  const panggilan = [];
  globalThis.__klien = {
    get: async (jalur, opsi) => {
      const jenis = jalur.includes('/pdf?') ? 'pdf' : (jalur.endsWith('/laporan-bulanan/bulan') ? 'daftar' : 'lihat');
      panggilan.push({
        jalur, params: opsi?.params, signal: opsi?.signal, jenis, pdf: jenis === 'pdf',
      });
      const isi = await { pdf, daftar, lihat }[jenis](opsi?.params);
      if (isi instanceof Error) throw isi;
      return isi;
    },
  };
  const klien = new QueryClient();
  const navigasi = [];
  const pengamat = new Map();
  globalThis.__uji = {
    queryClient: klien,
    state: { user: { userId: 7, timezone_sekolah: 'Asia/Makassar' } },
    navigate: (...a) => navigasi.push(a),
    // Satu pengamat per kueri: daftar bulan dan laporan bulan.
    useQuery: (opsiAsli) => {
      const opsi = { ...opsiAsli, gcTime: Infinity };
      const nama = opsi.queryKey[3] === 'daftar-bulan' ? 'daftar' : 'laporan';
      if (!pengamat.has(nama)) {
        const p = new QueryObserver(klien, opsi);
        p.subscribe(() => {});
        pengamat.set(nama, p);
      } else pengamat.get(nama).setOptions(opsi);
      return pengamat.get(nama).getCurrentResult();
    },
  };
  const r = renderDangkal(m.halaman.LaporanBulananPage);
  const selesai = async () => {
    for (let i = 0; i < 400 && klien.isFetching() > 0; i += 1) await new Promise((res) => { setTimeout(res, 5); });
    await new Promise((res) => { setTimeout(res, 10); });
    r.render();
    for (let i = 0; i < 400 && klien.isFetching() > 0; i += 1) await new Promise((res) => { setTimeout(res, 5); });
    await new Promise((res) => { setTimeout(res, 10); });
    return r.render();
  };
  return {
    panggilan, navigasi, render: () => r.render(), selesai,
    bongkar: () => { r.bongkar(); pengamat.forEach((p) => p.destroy()); klien.clear(); },
  };
}

const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const unduh = (pohon) => semua(pohon, 'UnduhBulanan')[0];
const ringkasanKartu = (pohon) => semua(pohon, 'KartuRingkasanBulanan')[0];
const pilihan = (pohon) => semua(pohon, 'PilihBulan')[0];
const galatKartu = (pohon) => semua(pohon, 'GalatKp')[0];
const kali = (h, jenis) => h.panggilan.filter((p) => p.jenis === jenis).length;

/** Peramban tiruan secukupnya agar pemicu unduhan berkas berjalan di Node. */
function denganPeramban(jalankan) {
  const asli = globalThis.document;
  const buat = mock.method(URL, 'createObjectURL', () => 'blob:uji');
  const cabut = mock.method(URL, 'revokeObjectURL', () => {});
  globalThis.document = { createElement: () => ({ click() {}, remove() {}, style: {} }), body: { appendChild() {} } };
  const pulihkan = () => { globalThis.document = asli; buat.mock.restore(); cabut.mock.restore(); };
  return Promise.resolve(jalankan()).finally(pulihkan);
}

describe('halaman Laporan Bulanan', () => {
  it('membuka bulan terbaru dari server: satu GET daftar bulan dan satu GET laporan, tanpa mengunduh apa pun', async () => {
    const h = pasang();
    const pohon = await h.selesai();
    assert.equal(kali(h, 'daftar'), 1);
    assert.equal(kali(h, 'lihat'), 1);
    assert.equal(h.panggilan.length, 2);
    assert.deepEqual(h.panggilan.find((p) => p.jenis === 'lihat').params, { bulan: '2026-12' });
    assert.equal(pilihan(pohon).props.bulan, '2026-12');
    assert.equal(pilihan(pohon).props.keterangan, 'Sementara · Gerbang 75%');
    assert.equal(ringkasanKartu(pohon).props.ringkasan.catatan[0].kalimat, 'Catatan murid.');
    assert.equal(unduh(pohon).props.bisaUnduh, true);
    assert.deepEqual(unduh(pohon).props.lampiran, [1, 2, 3]);
    assert.equal(unduh(pohon).props.ringkasan.namaBerkas, 'Laporan-Bulanan-2026-12-SMAN-1.pdf');
    assert.equal(h.panggilan.some((p) => p.pdf), false);
    h.bongkar();
  });

  it('memilih bulan lain mengirim satu GET laporan baru; bulan di luar daftar tidak pernah dikirim', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    pilihan(pohon).props.onPilih('2026-11');
    h.render();
    pohon = await h.selesai();
    assert.equal(pilihan(pohon).props.bulan, '2026-11');
    assert.equal(kali(h, 'lihat'), 2);
    assert.equal(kali(h, 'daftar'), 1, 'daftar bulan tidak dimuat ulang');
    pilihan(pohon).props.onPilih('2027-02');
    h.render();
    pohon = await h.selesai();
    assert.equal(pilihan(pohon).props.bulan, '2026-12', 'bulan di luar daftar jatuh ke bulan terbaru');
    h.bongkar();
  });

  it('klik ganda pada satu render hanya mengirim satu permintaan PDF, dengan lampiran dan nama berkas dari server', async () => {
    let lepas;
    const h = pasang({ pdf: () => new Promise((res) => { lepas = () => res(galat(503, new Blob([JSON.stringify({ kode: 'BUKTI_GAGAL' })]))); }) });
    let pohon = await h.selesai();
    unduh(pohon).props.onUbahLampiran(1, false);
    pohon = h.render();
    const klik = unduh(pohon).props.onUnduh;
    const pertama = klik();
    const kedua = klik();
    pohon = h.render();
    assert.equal(unduh(pohon).props.unduhan.sedang, true);
    assert.equal(kali(h, 'pdf'), 1);
    assert.match(h.panggilan.at(-1).jalur, /bulan=2026-12&lampiran=2,3$/);
    lepas();
    await Promise.all([pertama, kedua]);

    // BUKTI_GAGAL: galat dengan jenis bukti_gagal; ulang mengirim satu permintaan baru.
    pohon = h.render();
    assert.equal(unduh(pohon).props.unduhan.galat.jenis, 'bukti_gagal');
    assert.equal(unduh(pohon).props.unduhan.galat.bisaCobaLagi, true);
    const ulang = unduh(pohon).props.onUnduh();
    assert.equal(kali(h, 'pdf'), 2);
    lepas();
    await ulang;
    h.bongkar();
  });

  it('unduhan berhasil mencatat nama berkas dari server; mengganti bulan atau lampiran menghapus status lama', async () => {
    await denganPeramban(async () => {
      const h = pasang();
      let pohon = await h.selesai();
      await unduh(pohon).props.onUnduh();
      pohon = h.render();
      assert.equal(unduh(pohon).props.unduhan.nama, 'Laporan-Bulanan-2026-12-SMAN-1.pdf');
      unduh(pohon).props.onUbahLampiran(2, false);
      pohon = h.render();
      assert.equal(unduh(pohon).props.unduhan.nama, '');
      h.bongkar();
    });
  });

  it('halaman dilepas saat menunggu PDF membatalkan permintaan', async () => {
    let lepas;
    const h = pasang({ pdf: () => new Promise((res) => { lepas = () => res({ data: new Blob(['x']) }); }) });
    const pohon = await h.selesai();
    const janji = unduh(pohon).props.onUnduh();
    await new Promise((res) => { setTimeout(res, 5); });
    h.bongkar();
    assert.equal(h.panggilan.at(-1).signal.aborted, true);
    lepas();
    await janji;
  });

  it('403 mengalihkan ke halaman terlarang, dari daftar bulan, laporan, maupun PDF', async () => {
    const tolak = () => galat(403, { msg: 'Akses ditolak.', kode: 'AKSES_DITOLAK' });
    const h = pasang({ daftar: tolak });
    await h.selesai();
    assert.deepEqual(h.navigasi.at(-1), ['/forbidden', { replace: true }]);
    h.bongkar();

    bersihkan();
    const h1 = pasang({ lihat: tolak });
    await h1.selesai();
    assert.deepEqual(h1.navigasi.at(-1), ['/forbidden', { replace: true }]);
    h1.bongkar();

    bersihkan();
    const h2 = pasang({ pdf: () => galat(403, new Blob(['{"kode":"AKSES_DITOLAK"}'])) });
    const pohon = await h2.selesai();
    assert.equal(h2.navigasi.length, 0);
    await unduh(pohon).props.onUnduh();
    h2.render();
    assert.deepEqual(h2.navigasi.at(-1), ['/forbidden', { replace: true }]);
    h2.bongkar();
  });

  it('galat jaringan pada laporan: kartu galat menawarkan coba lagi, tanpa pengulangan otomatis', async () => {
    let gagal = true;
    const h = pasang({ lihat: () => (gagal ? new Error('putus') : { data: BADAN }) });
    let pohon = await h.selesai();
    assert.equal(galatKartu(pohon).props.judul, 'Laporan bulanan belum bisa dimuat');
    assert.match(galatKartu(pohon).props.pesan, /Sambungan ke data laporan terputus/);
    assert.equal(kali(h, 'lihat'), 1);
    assert.equal(unduh(pohon), undefined);
    gagal = false;
    await galatKartu(pohon).props.onUlang();
    pohon = await h.selesai();
    assert.equal(galatKartu(pohon), undefined);
    assert.ok(ringkasanKartu(pohon));
    h.bongkar();
  });

  it('galat pada daftar bulan: kartu galat; daftar kosong: keadaan kosong tanpa pemilih bulan', async () => {
    const h = pasang({ daftar: () => new Error('putus') });
    let pohon = await h.selesai();
    assert.ok(galatKartu(pohon));
    assert.equal(pilihan(pohon), undefined);
    assert.equal(kali(h, 'lihat'), 0, 'tanpa daftar tidak ada laporan yang diminta');
    h.bongkar();

    const h2 = pasang({ daftar: () => ({ data: { ...DAFTAR, bulan: [], tahun: [], bulan_terawal: null, bulan_terbaru: null } }) });
    pohon = await h2.selesai();
    assert.equal(pilihan(pohon), undefined);
    assert.equal(kali(h2, 'lihat'), 0);
    assert.match(teksPohon(pohon), /Belum ada laporan bulanan/);
    h2.bongkar();
  });

  it('tanpa semester (409): penjelasan, tanpa unduhan', async () => {
    const h = pasang({ lihat: () => galat(409, { kode: 'SEMESTER_BELUM_DIATUR' }) });
    const pohon = await h.selesai();
    assert.equal(unduh(pohon), undefined);
    assert.match(teksPohon(pohon), /Laporan bulan ini belum bisa disusun/);
    h.bongkar();
  });

  it('data sedikit tampil pada keterangan bulan dan tidak menghalangi unduhan', async () => {
    const sedikit = { ...BADAN, meta: { ...BADAN.meta, sementara: false, dataSedikit: true } };
    const h = pasang({ lihat: () => ({ data: sedikit }) });
    const pohon = await h.selesai();
    assert.equal(pilihan(pohon).props.keterangan, 'Data sedikit · Gerbang 75%');
    assert.equal(unduh(pohon).props.bisaUnduh, true);
    h.bongkar();
  });

  it('kunci lama tanpa kunci tambahan tetap tampil: tanpa catatan, selisih, dan nama berkas', async () => {
    const lama = {
      meta: { semester: { id: 's' }, peringatan: [{ kode: 'DATA_GANDA', teks: 'x' }] },
      hari: { hariWajib: 4, hariSekolahKalender: 5 },
      gerbang: { populasi: 10, kesempatan: 40, hadir: 30, persen: 75 },
      mapel: { guruTerjadwal: 3, guruTerjadwalMengisi: 2, slotTerjadwal: 60, slotTerisi: 15, persen: 25 },
      temuan: [], pertanyaan: [],
    };
    const h = pasang({ lihat: () => ({ data: lama }) });
    const pohon = await h.selesai();
    assert.equal(ringkasanKartu(pohon).props.ringkasan.selisih.gerbang, null);
    assert.equal(unduh(pohon).props.ringkasan.namaBerkas, null);
    h.bongkar();
  });
});

describe('batas laju: hitung mundur dan tombol terkunci', () => {
  const laju = (detik) => Object.assign(galat(429, { kode: 'BATAS_LAJU_DASHBOARD' }), {
    response: { status: 429, data: { kode: 'BATAS_LAJU_DASHBOARD' }, headers: { 'retry-after': String(detik) } },
  });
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

  it('laporan 429: detik menghitung mundur, "Coba lagi" dan "Unduh PDF" terkunci sampai habis', () => denganJam(async (maju) => {
    const h = pasang({ lihat: () => laju(40) });
    let pohon = await h.selesai();
    assert.equal(galatKartu(pohon).props.pesan, 'Terlalu banyak permintaan. Coba lagi dalam 40 detik.');
    assert.equal(galatKartu(pohon).props.ulangDikunci, 40);

    maju(10);
    pohon = h.render();
    assert.equal(galatKartu(pohon).props.pesan, 'Terlalu banyak permintaan. Coba lagi dalam 30 detik.');

    maju(31);
    pohon = h.render();
    assert.equal(galatKartu(pohon).props.pesan, 'Sudah boleh dicoba lagi. Tekan Coba lagi.');
    assert.equal(galatKartu(pohon).props.ulangDikunci, 0);
    assert.equal(kali(h, 'lihat'), 1, 'selama terkunci tidak ada permintaan tambahan');
    h.bongkar();
  }));

  it('PDF 429: status unduhan membawa jenis batas_laju, sisa detik turun, dan unduhan terkunci selama tenggat', () => denganJam(async (maju) => {
    const h = pasang({
      pdf: () => Object.assign(new Error('429'), {
        response: { status: 429, data: new Blob(['{"kode":"BATAS_LAJU_DASHBOARD"}']), headers: { 'retry-after': '5' } },
      }),
    });
    let pohon = await h.selesai();
    await unduh(pohon).props.onUnduh();
    pohon = h.render();
    assert.equal(unduh(pohon).props.unduhan.galat.jenis, 'batas_laju');
    assert.equal(unduh(pohon).props.sisaTenggat, 5);
    await unduh(pohon).props.onUnduh();
    assert.equal(kali(h, 'pdf'), 1, 'selama tenggat tidak ada permintaan PDF kedua');

    maju(2);
    assert.equal(unduh(h.render()).props.sisaTenggat, 3);
    maju(4);
    assert.equal(unduh(h.render()).props.sisaTenggat, 0);
    await unduh(h.render()).props.onUnduh();
    assert.equal(kali(h, 'pdf'), 2);
    h.bongkar();
  }));

  it('tenggat endpoint lain tidak mengunci; tenggat laporan-bulanan mengunci tanpa pesan galat', () => denganJam(async (maju) => {
    const h = pasang();
    await h.selesai();
    const sesi = m.kunci.penyimpanKunciHasilTidakPasti.sesi();
    m.tenggat.penyimpanTenggat.catat('kinerja-peringkat', 90, sesi);
    m.tenggat.penyimpanTenggat.catat('semua', 90, sesi);
    assert.equal(unduh(h.render()).props.sisaTenggat, 0);

    m.tenggat.penyimpanTenggat.catat('laporan-bulanan', 20, sesi);
    assert.equal(unduh(h.render()).props.sisaTenggat, 20);
    maju(21);
    assert.equal(unduh(h.render()).props.sisaTenggat, 0);
    h.bongkar();
  }));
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
