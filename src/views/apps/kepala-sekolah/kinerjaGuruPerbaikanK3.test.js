// Perbaikan tinjauan K3 pada Kinerja Guru: kartu tanpa kueri aktif memberi pesan (bukan kosong), batas tanggal kontrol rentang
// pada tanggal 1, dan permintaan peringkat tidak terbuang saat periode berganti atau tab dibuka lagi. Data contoh hanya di berkas ini.
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';
import { tanggalKeYMD } from '../../../components/forms/pemilih/formatPemilih.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/kepala-sekolah/KinerjaGuruPage.jsx',
      kepala: 'src/views/apps/kepala-sekolah/kinerja-guru/KepalaKinerja.jsx',
      tabPeringkat: 'src/views/apps/kepala-sekolah/kinerja-guru/TabPeringkat.jsx',
      tabTugas: 'src/views/apps/kepala-sekolah/kinerja-guru/TabTugasPenilaian.jsx',
      kartuTab: 'src/views/apps/kepala-sekolah/kinerja-guru/KartuTab.jsx',
      kontrol: 'src/views/apps/kepala-sekolah/kinerja-guru/KontrolRentang.jsx',
      tenggat: 'src/apps/kepala-sekolah/tenggat.js',
      kunci: 'src/utils/hasilTidakPasti.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a) };',
      },
    },
  );
});
before(() => { mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-25T05:00:00Z') }); });
after(() => { mock.timers.reset(); });
const bersih = () => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); m.tenggat.penyimpanTenggat.bersihkan(); };
after(bersih);
beforeEach(bersih);

const USER = 7;
const ZONA = 'Asia/Jakarta';
const HARI_INI = '2027-01-25';

function buatKlien() {
  const panggilan = [];
  globalThis.__klien = {
    panggilan,
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, params: opsi?.params });
      return { data: { data: [], meta: { periode: { kosong: true } } } };
    },
  };
  return globalThis.__klien;
}

/** Satu komponen dengan QueryClient sungguhan; `jumlahKueri` = banyaknya useQuery dalam satu render komponen itu. */
function pasang(komponen, props, { jumlahKueri = 1, search = '' } = {}) {
  const klien = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const pengamat = [];
  let urut = 0;
  const uji = {
    queryClient: klien,
    state: { user: { userId: USER, timezone_sekolah: ZONA } },
    navigate: () => {},
    location: { pathname: '/dashboard/kepala-sekolah/kinerja-guru', search },
    useQuery: (opsiAsli) => {
      const opsi = { ...opsiAsli, gcTime: Infinity, retry: false };
      const n = urut % jumlahKueri;
      urut += 1;
      if (!pengamat[n]) { pengamat[n] = new QueryObserver(klien, opsi); pengamat[n].subscribe(() => {}); } else pengamat[n].setOptions(opsi);
      return pengamat[n].getCurrentResult();
    },
  };
  globalThis.__uji = uji;
  const r = renderDangkal(komponen, props);
  // Beberapa komponen hidup berdampingan: tiap render memulihkan `__uji` miliknya sendiri.
  return { klien, uji, render: (p) => { globalThis.__uji = uji; urut = 0; return r.render(p); }, bongkar: () => { r.bongkar(); pengamat.forEach((p) => p.destroy()); klien.clear(); } };
}
describe('kartu tanpa kueri aktif tidak pernah kosong', () => {
  const nonaktif = { isLoading: false, isError: false, isFetching: false, data: undefined, fetchStatus: 'idle', refetch: () => {} };

  it('KartuTab dengan kueri nonaktif dan pesan: pesan tampil di kartu', () => {
    const layar = renderDangkal(m.kartuTab.default, { judul: 'Peringkat guru', kueri: nonaktif, anak: () => null, cakupan: 'c', pesanTidakAktif: 'Rentang paling lama 200 hari.' });
    assert.match(teksPohon(layar.render()), /Rentang paling lama 200 hari\./);
    layar.bongkar();
  });

  it('KartuTab: kueri yang memuat atau sudah berisi tidak menampilkan pesan itu', () => {
    const memuat = renderDangkal(m.kartuTab.default, { judul: 'x', kueri: { ...nonaktif, isLoading: true, fetchStatus: 'fetching' }, anak: () => null, cakupan: 'c', pesanTidakAktif: 'PESAN' });
    assert.doesNotMatch(teksPohon(memuat.render()), /PESAN/);
    const isi = renderDangkal(m.kartuTab.default, { judul: 'x', kueri: { ...nonaktif, data: { data: [], meta: {} } }, anak: () => 'HASIL', cakupan: 'c', pesanTidakAktif: 'PESAN' });
    assert.doesNotMatch(teksPohon(isi.render()), /PESAN/);
    memuat.bongkar(); isi.bongkar();
  });

  for (const [nama, kunciModul] of [['Peringkat', 'tabPeringkat'], ['Tugas dan Penilaian', 'tabTugas']]) {
    it(`${nama}: rentang 202 hari menyerahkan pesan rentang ke kartu (kueri nonaktif)`, () => {
      buatKlien();
      const rentang = { dari: '2026-07-01', sampai: '2027-01-18' };
      const layar = pasang(m[kunciModul].default, { userId: USER, hariIni: HARI_INI, rentang, jabatanKecil: 'kepala sekolah' });
      const kartu = cariNama(layar.render(), 'KartuTab');
      assert.equal(kartu.props.pesanTidakAktif, 'Rentang paling lama 200 hari.');
      assert.equal(globalThis.__klien.panggilan.length, 0);
      layar.bongkar();
    });
    it(`${nama}: rentang sah tidak membawa pesan`, () => {
      buatKlien();
      const layar = pasang(m[kunciModul].default, { userId: USER, hariIni: HARI_INI, rentang: { dari: '2027-01-01', sampai: '2027-01-24' }, jabatanKecil: 'kepala sekolah' });
      assert.equal(cariNama(layar.render(), 'KartuTab').props.pesanTidakAktif, null);
      layar.bongkar();
    });
  }
});

describe('KontrolRentang pada tanggal 1', () => {
  it('batas tanggal sama dengan aturan rentang: hari ini sah, jadi isian bawaan tidak merah', () => {
    const hariIni = '2027-02-01';
    const draf = { dari: hariIni, sampai: hariIni };
    const layar = renderDangkal(m.kontrol.default, { idAwalan: 'k', draf, rentangTerapan: draf, hariIni, onUbah: () => {}, onTerapkan: () => {}, onSetelUlang: () => {} });
    const pohon = layar.render();
    const pemilih = cariSemua(pohon, (el, n) => n === 'PemilihTanggal');
    assert.equal(pemilih.length, 2);
    for (const p of pemilih) assert.equal(tanggalKeYMD(p.props.maxDate), hariIni);
    assert.equal(cariSemua(pohon, (el, n) => n === 'Alert').length, 0);
    layar.bongkar();
  });
});

const giliran = () => new Promise((r) => { setTimeout(r, 0); });
const tunggu = async (klien) => {
  for (let i = 0; i < 10_000 && klien.isFetching() > 0; i += 1) await giliran();
  for (let i = 0; i < 5; i += 1) await giliran();
};

describe('permintaan peringkat tidak terbuang (halaman penuh)', () => {
  const peringkat = (klien) => klien.panggilan.filter((p) => p.jalur.endsWith('/guru/peringkat'));

  /** Merender halaman, lalu kepala dan tab Peringkat dengan properti yang DIBERIKAN halaman pada render itu. */
  function sesi() {
    const klien = buatKlien();
    const halaman = pasang(m.halaman.KinerjaGuruPage, {}, { search: '?tab=peringkat' });
    const propsDari = (nama) => { const el = cariNama(halaman.render(), nama); if (!el) throw new Error(`tidak ada ${nama}; ada: ${cariSemua(halaman.render(), () => true).map((e) => e.type?.name || e.type).join(',')}`); return el.props; };
    const kepala = pasang(m.kepala.default, propsDari('KepalaKinerja'), { jumlahKueri: 2 });
    const tab = pasang(m.tabPeringkat.default, propsDari('TabPeringkat'), { jumlahKueri: 1 });
    const selaraskan = async () => {
      kepala.render(propsDari('KepalaKinerja'));
      tab.render(propsDari('TabPeringkat'));
      await tunggu(kepala.klien); await tunggu(tab.klien);
    };
    return { klien, halaman, kepala, tab, propsDari, selaraskan, bongkar: () => { halaman.bongkar(); kepala.bongkar(); tab.bongkar(); } };
  }

  it('ganti periode dari halaman 2: tidak ada permintaan dengan halaman 2 pada rentang baru', async () => {
    const s = sesi();
    await s.selaraskan();
    // Pengguna membuka halaman 2 di tab; kepala halaman mengikuti lewat onTampil.
    s.propsDari('TabPeringkat').onTampil({ komponen: 'gabungan', urutan: 'terbaik', halaman: 2 });
    await s.selaraskan();
    const sebelum = peringkat(s.klien).length;
    // Pengguna memilih "3 bulan terakhir" di dropdown kepala halaman.
    const dd = cariNama(s.kepala.render(), 'Dropdown').props;
    dd.onPilih('tiga-bulan');
    await s.selaraskan();
    const baru = peringkat(s.klien).slice(sebelum);
    assert.ok(baru.length >= 1, 'periode baru memuat');
    assert.ok(baru.every((p) => p.params.halaman === 1), `halaman usang terkirim: ${JSON.stringify(baru.map((p) => p.params))}`);
    s.bongkar();
  });

  it('keluar dari tab Peringkat lalu kembali: kepala tidak mengirim ulang parameter lama', async () => {
    const s = sesi();
    await s.selaraskan();
    s.propsDari('TabPeringkat').onTampil({ komponen: 'gabungan', urutan: 'terburuk', halaman: 3 });
    await s.selaraskan();
    // Pindah tab (kepala menerima tampil null), lalu kembali ke Peringkat.
    const dariSearch = (search) => { s.halaman.uji.location = { pathname: '/x', search }; };
    dariSearch('?tab=kepatuhan');
    assert.equal(s.propsDari('KepalaKinerja').tampil, null);
    dariSearch('?tab=peringkat');
    const tampil = s.propsDari('KepalaKinerja').tampil;
    assert.deepEqual(tampil, { komponen: 'gabungan', urutan: 'terbaik', halaman: 1 });
    s.bongkar();
  });
});
