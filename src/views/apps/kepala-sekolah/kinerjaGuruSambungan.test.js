// Sambungan layar Kinerja Guru (DK-B): hanya tab yang tampil memuat data, satu permintaan per tampilan, galat per tab,
// hasil tersimpan tidak tampil bersama audit gagal, tombol coba lagi terkunci oleh tenggat, kontrol rentang, dan pagar
// persona serta privasi. Memakai QueryClient dan QueryObserver NYATA dengan klien HTTP tiruan; komponen anak tidak
// dijalankan, prop yang diterimanya dibaca dan dipanggil.
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { geserHari } from '../../../apps/agenda-akademik/aturanAgenda.js';
import { ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';
import { susunPeringkat } from '../../../apps/kepala-sekolah/aturanKinerjaGuru.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/kepala-sekolah/KinerjaGuruPage.jsx',
      tabKepatuhan: 'src/views/apps/kepala-sekolah/kinerja-guru/TabKepatuhan.jsx',
      tabPeringkat: 'src/views/apps/kepala-sekolah/kinerja-guru/TabPeringkat.jsx',
      tabPerangkat: 'src/views/apps/kepala-sekolah/kinerja-guru/TabPerangkatAjar.jsx',
      tabTugas: 'src/views/apps/kepala-sekolah/kinerja-guru/TabTugasPenilaian.jsx',
      kartuTab: 'src/views/apps/kepala-sekolah/kinerja-guru/KartuTab.jsx',
      selGuru: 'src/views/apps/kepala-sekolah/kinerja-guru/SelGuru.jsx',
      galatTab: 'src/views/apps/kepala-sekolah/kinerja-guru/GalatTab.jsx',
      kontrol: 'src/views/apps/kepala-sekolah/kinerja-guru/KontrolRentang.jsx',
      kepala: 'src/views/apps/kepala-sekolah/kinerja-guru/KepalaKinerja.jsx',
      cakupan: 'src/apps/kepala-sekolah/komponen/CakupanTidakTerverifikasi.jsx',
      api: 'src/apps/kepala-sekolah/apiKinerjaGuru.js',
      kunci: 'src/utils/hasilTidakPasti.js',
      tenggat: 'src/apps/kepala-sekolah/tenggat.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: (...a) => globalThis.__klien.get(...a),
          post: (...a) => globalThis.__klien.post(...a),
        };`,
      },
    },
  );
});
after(() => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); m.tenggat.penyimpanTenggat.bersihkan(); });
beforeEach(() => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); m.tenggat.penyimpanTenggat.bersihkan(); });

const USER = 7;
const ZONA = 'Asia/Jakarta';
// "Hari ini" TETAP, bukan jam mesin: jam dibekukan (Date) pada 25 Januari 2027 pukul 12.00 WIB, sehingga halaman yang membaca jam
// dan tanggal contoh di berkas ini selalu sepakat, di mesin bertanggal apa pun.
const HARI_INI = '2027-01-25';
before(() => { mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-25T05:00:00Z') }); });
after(() => { mock.timers.reset(); });
const galatHttp = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });

function buatKlien(peta = {}) {
  const panggilan = [];
  const klien = {
    panggilan,
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, params: opsi?.params });
      const jawab = peta[jalur];
      const isi = await (typeof jawab === 'function' ? jawab(opsi?.params) : jawab);
      if (isi instanceof Error) throw isi;
      return isi ?? { data: { data: [], meta: {} } };
    },
  };
  globalThis.__klien = klien;
  return klien;
}

// Penantian berbasis sinyal: tunggu sampai tidak ada permintaan berjalan, lalu beberapa putaran event loop tetap supaya
// notifikasi TanStack (dijadwalkan lewat setTimeout 0) sampai ke pengamat. Putaran pengaman hanya mencegah gantung.
const giliran = () => new Promise((r) => { setTimeout(r, 0); });
const tunggu = async (klien) => {
  for (let i = 0; i < 10_000 && klien.isFetching() > 0; i += 1) await giliran();
  assert.equal(klien.isFetching(), 0, 'permintaan tidak kunjung selesai');
  for (let i = 0; i < 5; i += 1) await giliran();
};
// Respons yang ditahan sampai uji menyelesaikannya sendiri (bukan oleh waktu), agar status memuat dapat diperiksa tanpa lomba.
const tahan = () => {
  let selesai;
  const janji = new Promise((r) => { selesai = r; });
  return { janji, selesai };
};

// `jumlahKueri`: banyaknya useQuery dalam SATU render komponen (kepala halaman: semester dan peringkat).
function pasang(komponen, props, {
  search = '', userId = USER, user = {}, jumlahKueri = 1,
} = {}) {
  const klien = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const pengamat = [];
  const navigasi = [];
  let urut = 0;
  globalThis.__uji = {
    queryClient: klien,
    state: { user: { userId, timezone_sekolah: ZONA, ...user } },
    navigate: (...argumen) => navigasi.push(argumen),
    location: { pathname: '/dashboard/kepala-sekolah/kinerja-guru', search },
    useQuery: (opsiAsli) => {
      const opsi = { ...opsiAsli, gcTime: Infinity, retry: false };
      const n = urut % jumlahKueri;
      urut += 1;
      if (!pengamat[n]) {
        pengamat[n] = new QueryObserver(klien, opsi);
        pengamat[n].subscribe(() => {});
      } else {
        pengamat[n].setOptions(opsi);
      }
      return pengamat[n].getCurrentResult();
    },
  };
  const r = renderDangkal(komponen, props);
  return {
    klien,
    navigasi,
    render: (propsBaru) => r.render(propsBaru),
    bongkar: () => { r.bongkar(); pengamat.forEach((p) => p.destroy()); klien.clear(); },
  };
}

const jawab = (data, meta = {}) => ({
  data: { data, meta: { sumber: 'S', diperbarui_pada: '2026-12-11T12:00:00.000Z', zona: ZONA, cara_hitung: 'C', ...meta } },
});

const komponenLengkap = {
  kehadiran_mengajar: { nilai: 100, pembilang: 30, penyebut: 30 },
  ketepatan_waktu: { nilai: 90, pembilang: 27, penyebut: 30 },
  keterisian: { nilai: 100, pembilang: 60, penyebut: 60 },
  perangkat_ajar: { nilai: null, pembilang: 0, penyebut: 0 },
  tugas_penilaian: { nilai: 58.3, tugas: { nilai: 50, pembilang: 1, penyebut: 2 }, penilaian: { nilai: 66.7, pembilang: 2, penyebut: 3 } },
};
const barisPeringkat = (id, nama, peringkat = 1) => ({
  status: 'terperingkat', alasan: null, guru: { id, nama }, kepala_sekolah: false, slot_wajib: 30, slot_hadir: 30, hari_efektif: 10,
  komponen: komponenLengkap, gabungan: { nilai: 87.1, komponen_dipakai: 4 }, peringkat: { gabungan: peringkat, keterisian: peringkat },
});
const periode = { dari: '2026-12-01', sampai: '2026-12-11', kosong: false, hari_efektif_sekolah: 8, hari_libur: 2, hari_tanpa_catatan: 0 };
const metaPeringkat = (ubah = {}) => ({
  komponen: 'gabungan', halaman: 1, batas: 50, total_guru: 1, jumlah_terperingkat: 1, ambang: { slot_wajib_min: 20, hari_efektif_min: 5 }, periode, ...ubah,
});

const RENTANG = { dari: '2026-12-01', sampai: '2026-12-10' };
const propsRentang = (ubah = {}) => ({
  userId: USER, hariIni: HARI_INI, rentang: RENTANG, draf: RENTANG, onUbahDraf: () => {}, onTerapkan: () => {}, onSetelUlang: () => {}, ...ubah,
});

describe('dialog "Rentang khusus"', () => {
  it('dibuka tanpa galat: kontrol menerima properti yang dibacanya', async () => {
    buatKlien();
    const layar = pasang(m.kepala.default, propsRentang({ onRentang: () => {} }), { jumlahKueri: 2 });
    await tunggu(layar.klien);
    const kontrol = cariNama(layar.render(), 'KontrolRentang').props;
    assert.ok(kontrol.idAwalan, 'idAwalan untuk id isian');
    assert.doesNotThrow(() => pasang(m.kontrol.default, kontrol).render());
    layar.bongkar();
  });
});

describe('periode dan "Unduh" mengikuti yang tampil', () => {
  const RINGKASAN_API = '/api/v1/kepala-sekolah/ringkasan';
  const KEMARIN = geserHari(HARI_INI, -1);
  const jawabSemester = (mulai, selesai) => ({ data: { data: { semester: { tanggal_mulai: mulai, tanggal_selesai: selesai } }, meta: {} } });
  const buka = async (semester) => {
    const klien = buatKlien({ [RINGKASAN_API]: semester, '/api/v1/kepala-sekolah/guru/peringkat': jawab([], metaPeringkat()) });
    const rentangDipilih = [];
    const layar = pasang(m.kepala.default, propsRentang({ onRentang: (r) => rentangDipilih.push(r), tampil: null }), { jumlahKueri: 2 });
    await tunggu(layar.klien);
    const dropdown = () => cariNama(layar.render(), 'Dropdown').props;
    return { klien, layar, rentangDipilih, dropdown };
  };

  it('pilihan periode: Bulan berjalan, 3 bulan terakhir, Semester ini, Rentang khusus; tanpa 30 hari terakhir', async () => {
    const { layar, dropdown } = await buka(jawabSemester(geserHari(HARI_INI, -30), geserHari(HARI_INI, 30)));
    assert.deepEqual(dropdown().opsi.map((o) => o.teks), ['Bulan berjalan', '3 bulan terakhir', 'Semester ini', 'Rentang khusus...']);
    layar.bongkar();
  });

  it('memilih periode mengirim rentang yang berakhir kemarin; semester dari tanggal mulainya, dibatasi tanggal selesai', async () => {
    const mulai = geserHari(HARI_INI, -30);
    const { layar, rentangDipilih, dropdown } = await buka(jawabSemester(mulai, geserHari(HARI_INI, 30)));
    dropdown().onPilih('semester');
    dropdown().onPilih('tiga-bulan');
    dropdown().onPilih('bulan');
    assert.deepEqual(rentangDipilih[0], { dari: mulai, sampai: KEMARIN });
    assert.equal(rentangDipilih[1].sampai, KEMARIN);
    assert.ok(rentangDipilih[1].dari < KEMARIN && rentangDipilih[1].dari > geserHari(KEMARIN, -95));
    assert.deepEqual(rentangDipilih[2], { dari: `${HARI_INI.slice(0, 7)}-01`, sampai: HARI_INI.endsWith('-01') ? HARI_INI : KEMARIN });
    layar.bongkar();
  });

  it('semester sudah selesai: rentang berhenti di tanggal selesai, bukan kemarin', async () => {
    const selesai = geserHari(HARI_INI, -5);
    const { layar, rentangDipilih, dropdown } = await buka(jawabSemester(geserHari(HARI_INI, -100), selesai));
    dropdown().onPilih('semester');
    assert.equal(rentangDipilih[0].sampai, selesai);
    layar.bongkar();
  });

  it('semester belum mulai atau belum diatur: tidak ada pilihan Semester ini dan tidak ada rentang terbalik yang dikirim', async () => {
    for (const jawabanRingkasan of [jawabSemester(geserHari(HARI_INI, 5), geserHari(HARI_INI, 120)), { data: { data: { semester: { status: 'belum_diatur', nilai: null } }, meta: {} } }]) {
      const { klien, layar, rentangDipilih, dropdown } = await buka(jawabanRingkasan);
      assert.ok(!dropdown().opsi.some((o) => o.teks === 'Semester ini'));
      dropdown().onPilih('semester');
      // Memilih pilihan yang tidak ada tidak mengganti rentang sama sekali dan tidak mengirim permintaan dengan rentang terbalik.
      assert.equal(rentangDipilih.length, 0);
      const peringkat = klien.panggilan.filter((p) => p.jalur.endsWith('/guru/peringkat'));
      assert.ok(peringkat.length >= 1);
      assert.ok(peringkat.every((p) => p.params.dari <= p.params.sampai));
      layar.bongkar();
    }
  });

  it('semester lebih dari 200 hari (202 hari): tidak ada pilihan Semester ini dan memilihnya tidak mengganti rentang', async () => {
    const { layar, rentangDipilih, dropdown } = await buka(jawabSemester(geserHari(KEMARIN, -201), geserHari(HARI_INI, 60)));
    assert.deepEqual(dropdown().opsi.map((o) => o.teks), ['Bulan berjalan', '3 bulan terakhir', 'Rentang khusus...']);
    dropdown().onPilih('semester');
    assert.equal(rentangDipilih.length, 0);
    layar.bongkar();
  });

  it('semester dibaca dengan SATU GET /ringkasan, tidak bertambah menurut jumlah guru atau baris', async () => {
    const { klien, layar } = await buka(jawabSemester(geserHari(HARI_INI, -30), geserHari(HARI_INI, 30)));
    assert.equal(klien.panggilan.filter((p) => p.jalur === RINGKASAN_API).length, 1);
    layar.bongkar();
  });

  it('ganti periode mengembalikan Peringkat ke halaman 1', async () => {
    const klien = buatKlien({ '/api/v1/kepala-sekolah/guru/peringkat': jawab([], metaPeringkat({ total_guru: 120 })) });
    const props = propsRentang();
    const layar = pasang(m.tabPeringkat.default, props);
    await tunggu(layar.klien);
    const kartu = () => cariNama(layar.render(), 'KartuTab').props;
    const cache = () => layar.klien.getQueryCache().getAll()[0].state.data;
    kartu().anak(cache().data, cache().meta).props.onHalaman(2);
    layar.render();
    await tunggu(layar.klien);
    props.rentang = { dari: '2026-12-01', sampai: '2026-12-05' };
    layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.at(-1).params.halaman, 1);
    assert.equal(klien.panggilan.at(-1).params.dari, '2026-12-01');
    layar.bongkar();
  });

  it('kepala halaman meminta komponen, urutan, dan halaman yang tampil; di tab lain tombolnya menyebut peringkat', async () => {
    const klien = buatKlien({ '/api/v1/kepala-sekolah/guru/peringkat': jawab([], metaPeringkat()) });
    const layar = pasang(m.kepala.default, propsRentang({ onRentang: () => {}, tampil: { komponen: 'keterisian', urutan: 'terendah', halaman: 2 } }), { jumlahKueri: 2 });
    await tunggu(layar.klien);
    const peringkat = klien.panggilan.find((p) => p.jalur.endsWith('/guru/peringkat'));
    assert.deepEqual([peringkat.params.komponen, peringkat.params.urutan, peringkat.params.halaman], ['keterisian', 'terendah', 2]);
    const tombol = (pohon) => cariSemua(pohon, (e) => e.type === 'button' && /Unduh/.test(teksPohon(e)))[0];
    assert.match(teksPohon(tombol(layar.render())), /^Unduh$/);
    layar.bongkar();
    const lain = pasang(m.kepala.default, propsRentang({ onRentang: () => {}, tampil: null }), { jumlahKueri: 2 });
    await tunggu(lain.klien);
    assert.match(teksPohon(tombol(lain.render())), /Unduh peringkat/);
    lain.bongkar();
  });
});

describe('halaman Kinerja Guru: satu halaman, empat tab, tab dari URL', () => {
  const NAMA_TAB = ['TabKepatuhan', 'TabPeringkat', 'TabPerangkatAjar', 'TabTugasPenilaian'];

  it('hanya tab yang dipilih dirender (tab lain tidak ada, jadi tidak ada permintaan)', () => {
    const kasus = [
      ['', 'TabKepatuhan'], ['?tab=kepatuhan', 'TabKepatuhan'], ['?tab=peringkat', 'TabPeringkat'],
      ['?tab=perangkat-ajar', 'TabPerangkatAjar'], ['?tab=tugas-penilaian', 'TabTugasPenilaian'], ['?tab=sembarang', 'TabKepatuhan'],
    ];
    kasus.forEach(([search, diharapkan]) => {
      const layar = pasang(m.halaman.KinerjaGuruPage, {}, { search });
      const pohon = layar.render();
      const ada = NAMA_TAB.filter((nama) => cariNama(pohon, nama));
      assert.deepEqual(ada, [diharapkan], search);
      layar.bongkar();
    });
  });

  it('judul tab peramban "Kinerja Guru" dan judul halaman', () => {
    const layar = pasang(m.halaman.KinerjaGuruPage, {});
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'HalamanKepsek').props.judul, 'Kinerja Guru');
    layar.bongkar();
  });

  it('tab: aria-controls menunjuk panel yang ada, hanya panel aktif tampil, pilih tab mengubah parameter URL', () => {
    const layar = pasang(m.halaman.KinerjaGuruPage, {}, { search: '?tab=peringkat' });
    const pohon = layar.render();
    const tab = cariSemua(pohon, (_e, n) => n === 'Tab');
    assert.equal(tab.length, 4);
    const panel = cariSemua(pohon, (e) => e.props?.role === 'tabpanel');
    assert.equal(panel.length, 4);
    tab.forEach((t) => {
      const sasaran = panel.find((p) => p.props.id === t.props['aria-controls']);
      assert.ok(sasaran, t.props['aria-controls']);
      assert.equal(sasaran.props['aria-labelledby'], t.props.id);
    });
    assert.deepEqual(panel.filter((p) => !p.props.hidden).map((p) => p.props.id), ['panel-kinerja-peringkat']);
    assert.deepEqual(tab.map((t) => t.props.label), ['Kepatuhan harian', 'Peringkat', 'Perangkat ajar', 'Tugas dan penilaian']);

    cariNama(pohon, 'Tabs').props.onChange(null, 'tugas-penilaian');
    assert.deepEqual(layar.navigasi, [[{ pathname: '/dashboard/kepala-sekolah/kinerja-guru', search: '?tab=tugas-penilaian' }, { replace: true }]]);
    layar.navigasi.length = 0;
    cariNama(pohon, 'Tabs').props.onChange(null, 'sembarang');
    assert.equal(layar.navigasi[0][0].search, '?tab=kepatuhan');
    layar.bongkar();
  });

  it('rentang bersama: bawaan bulan berjalan; dipilih di kepala halaman dan sampai ke tab; yang tidak sah tidak diterapkan', () => {
    const layar = pasang(m.halaman.KinerjaGuruPage, {}, { search: '?tab=peringkat' });
    const tab = () => cariNama(layar.render(), 'TabPeringkat').props;
    assert.deepEqual(tab().rentang, { dari: `${HARI_INI.slice(0, 7)}-01`, sampai: HARI_INI.endsWith('-01') ? HARI_INI : geserHari(HARI_INI, -1) });
    cariNama(layar.render(), 'KepalaKinerja').props.onRentang({ dari: '2026-12-01', sampai: '2026-12-05' });
    assert.deepEqual(tab().rentang, { dari: '2026-12-01', sampai: '2026-12-05' });
    assert.match(baca('views/apps/kepala-sekolah/kinerja-guru/KepalaKinerja.jsx'), /if \(rentangBolehDikirim\(draf, hariIni\)\)/);
    layar.bongkar();
  });
});

describe('tab Peringkat', () => {
  it('satu permintaan dengan parameter daftar putih; ganti komponen, urutan, dan halaman masing-masing satu permintaan', async () => {
    const klien = buatKlien({ '/api/v1/kepala-sekolah/guru/peringkat': jawab([barisPeringkat(1, 'Aisyah Rahma')], metaPeringkat({ total_guru: 120 })) });
    const layar = pasang(m.tabPeringkat.default, propsRentang());
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    assert.deepEqual(klien.panggilan[0].params, { ...RENTANG, komponen: 'gabungan', urutan: 'terbaik', halaman: 1, batas: 50 });
    assert.equal('sekolah_id' in klien.panggilan[0].params, false);

    let pohon = layar.render();
    const isi = cariNama(pohon, 'KartuTab').props.anak(layar.klien.getQueryData(m.api.kunciPeringkat(USER, { ...RENTANG, komponen: 'gabungan', urutan: 'terbaik', halaman: 1, batas: 50 })).data,
      layar.klien.getQueryData(m.api.kunciPeringkat(USER, { ...RENTANG, komponen: 'gabungan', urutan: 'terbaik', halaman: 1, batas: 50 })).meta);
    assert.equal(isi.props.isi.jumlahHalaman, 3);
    isi.props.onHalaman(2);
    pohon = layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 2);
    assert.equal(klien.panggilan[1].params.halaman, 2);

    cariSemua(pohon, (e) => e.props?.id === 'peringkat-komponen')[0].props.onPilih('keterisian');
    pohon = layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 3);
    assert.equal(klien.panggilan[2].params.komponen, 'keterisian');
    assert.equal(klien.panggilan[2].params.halaman, 1, 'ganti komponen mengembalikan ke halaman 1');

    cariSemua(pohon, (e) => e.type === 'button' && e.props.children === 'Terendah')[0].props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 4);
    assert.equal(klien.panggilan[3].params.urutan, 'terendah');
    layar.bongkar();
  });

  it('komponen dan urutan di luar daftar putih tidak pernah dikirim', async () => {
    const klien = buatKlien({ '/api/v1/kepala-sekolah/guru/peringkat': jawab([], metaPeringkat()) });
    const layar = pasang(m.tabPeringkat.default, propsRentang());
    await tunggu(layar.klien);
    const pohon = layar.render();
    cariSemua(pohon, (e) => e.props?.id === 'peringkat-komponen')[0].props.onPilih('sekolah_id=9');
    layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1, 'nilai asing menjadi bawaan, kunci sama, tanpa permintaan baru');
    layar.bongkar();
  });

  it('kontrol terkunci selama memuat', async () => {
    const gerbang = tahan();
    buatKlien({ '/api/v1/kepala-sekolah/guru/peringkat': () => gerbang.janji.then(() => jawab([], metaPeringkat())) });
    const layar = pasang(m.tabPeringkat.default, propsRentang());
    let pohon = layar.render();
    assert.equal(cariSemua(pohon, (e) => e.props?.id === 'peringkat-komponen')[0].props.nonaktif, true);
    assert.equal(layar.klien.isFetching(), 1, 'respons masih ditahan: benar-benar memuat');
    gerbang.selesai();
    await tunggu(layar.klien);
    pohon = layar.render();
    assert.equal(cariSemua(pohon, (e) => e.props?.id === 'peringkat-komponen')[0].props.nonaktif, false);
    layar.bongkar();
  });

  it('data belum cukup (sebelum pencatatan berjalan) bukan galat: tabel tidak ada, pesan tenang, tanpa Alert galat', async () => {
    buatKlien({
      '/api/v1/kepala-sekolah/guru/peringkat': jawab([], metaPeringkat({
        total_guru: 0, jumlah_terperingkat: 0, periode: { ...periode, hari_efektif_sekolah: 0, hari_tanpa_catatan: 8 },
        cakupan_tidak_terverifikasi: { rincian: [{ alasan: 'HARI_TANPA_CATATAN', satuan: 'hari', jumlah: 8 }] },
      })),
    });
    const layar = pasang(m.tabPeringkat.default, propsRentang());
    await tunggu(layar.klien);
    const pohon = layar.render();
    const kartu = cariNama(pohon, 'KartuTab');
    assert.equal(cariNama(pohon, 'GalatTab'), null);
    const isi = kartu.props.anak(layar.klien.getQueryCache().getAll()[0].state.data.data, layar.klien.getQueryCache().getAll()[0].state.data.meta);
    assert.equal(isi.props.isi.keadaan, 'belum_ada_catatan');
    assert.equal(isi.props.isi.cakupan.length, 1);
    layar.bongkar();
  });

  it('400 RENTANG_TERLALU_LEBAR dari server tampil di dekat kontrol, bukan di kartu hasil', async () => {
    buatKlien({ '/api/v1/kepala-sekolah/guru/peringkat': galatHttp(400, { kode: 'RENTANG_TERLALU_LEBAR', msg: 'x' }) });
    const layar = pasang(m.tabPeringkat.default, propsRentang());
    await tunggu(layar.klien);
    const pohon = layar.render();
    const peringatan = cariSemua(pohon, (e, n) => n === 'Alert' && e.props.severity === 'warning');
    assert.equal(peringatan.length, 1);
    assert.match(teksPohon(peringatan[0]), /200 hari/);
    layar.bongkar();
  });

  it('403: arahkan ke halaman terlarang satu kali, tanpa pengulangan otomatis', async () => {
    const klien = buatKlien({ '/api/v1/kepala-sekolah/guru/peringkat': galatHttp(403, { kode: 'AKSES_DITOLAK' }) });
    const layar = pasang(m.tabPeringkat.default, propsRentang());
    await tunggu(layar.klien);
    layar.render();
    layar.render();
    assert.equal(klien.panggilan.length, 1);
    assert.deepEqual(layar.navigasi[0], ['/forbidden', { replace: true, state: { pesanAkses: 'Akses ditolak. Akun ini tidak terdaftar sebagai kepala sekolah aktif.' } }]);
    layar.bongkar();
  });
});

describe('KartuTab: hasil tersimpan dan galat', () => {
  const info = (err) => m.api.klasifikasiGalatKinerja(err);
  const kueri = (ubah) => ({
    data: { data: [{ guru: { id: 1, nama: 'Aisyah Rahma' } }], meta: {} },
    isError: false, error: null, isLoading: false, isFetching: false, refetch: () => {}, ...ubah,
  });
  const render = (k, anak, tambahan = {}) => {
    const layar = pasang(m.kartuTab.default, {
      judul: 'Peringkat guru', kueri: k, anak, cakupan: 'kinerja-peringkat', kontrolDiTab: true, ...tambahan,
    });
    const pohon = layar.render();
    layar.bongkar();
    return pohon;
  };

  it('tanpa galat: hasil digambar', () => {
    let dipanggil = 0;
    render(kueri(), () => { dipanggil += 1; return null; });
    assert.ok(dipanggil >= 1);
  });

  it('503 AUDIT_GAGAL: data lama TIDAK digambar, pesan baku dan tombol coba lagi tersedia', () => {
    let dipanggil = 0;
    const galat = { info: info(galatHttp(503, { kode: 'AUDIT_GAGAL' })) };
    const pohon = render(kueri({ isError: true, error: galat }), () => { dipanggil += 1; return null; });
    assert.equal(dipanggil, 0);
    const g = cariNama(pohon, 'GalatTab');
    assert.equal(g.props.info.pesan, 'Peringkat belum dapat ditampilkan, coba lagi.');
    assert.equal(typeof g.props.onUlang, 'function');
    assert.equal(cariSemua(pohon, (e) => e.props?.severity === 'warning').length, 0, 'tanpa pernyataan hasil tersimpan karena tidak ada hasil');
  });

  it('403 dan 401: data lama tidak digambar', () => {
    [403, 401].forEach((status) => {
      let dipanggil = 0;
      render(kueri({ isError: true, error: { info: info(galatHttp(status)) } }), () => { dipanggil += 1; return null; });
      assert.equal(dipanggil, 0, String(status));
    });
  });

  it('galat sementara (mis. 503 layanan): hasil tersimpan tetap tampil dengan pernyataan pembaruan gagal', () => {
    let dipanggil = 0;
    const pohon = render(kueri({ isError: true, error: { info: info(galatHttp(503, { kode: 'LAYANAN_SEMENTARA' })) } }), () => { dipanggil += 1; return null; });
    assert.ok(dipanggil >= 1);
    assert.equal(cariSemua(pohon, (e) => e.props?.severity === 'warning').length, 1);
  });

  it('galat 400 pada tab dengan kontrol tidak digambar di kartu (tab menampilkannya di dekat kontrol)', () => {
    const pohon = render(kueri({ data: undefined, isError: true, error: { info: info(galatHttp(400, { kode: 'RENTANG_TIDAK_SAH' })) } }), () => null);
    assert.equal(cariNama(pohon, 'GalatTab'), null);
  });

  it('galat 400 pada tab TANPA kontrol (Perangkat Ajar) tampil di kartu dengan pesan, tanpa tombol coba lagi', () => {
    const galat = { info: info(galatHttp(400, { kode: 'MASUKAN_TIDAK_SAH' })) };
    const pohon = render(kueri({ data: undefined, isError: true, error: galat }), () => null, { kontrolDiTab: false, cakupan: 'kinerja-perangkat-ajar' });
    const g = cariNama(pohon, 'GalatTab');
    assert.ok(g, 'kartu menampilkan galat 400');
    assert.match(g.props.info.pesan, /tidak dikenali/);
    assert.equal(g.props.info.bisaCobaLagi, false);
  });
});

describe('GalatTab: tombol coba lagi dan tenggat', () => {
  it('429: tombol coba lagi terkunci sampai tenggat endpoint habis, pesan menyebut sisa detik', () => {
    m.tenggat.penyimpanTenggat.catat('kinerja-peringkat', 90, m.kunci.penyimpanKunciHasilTidakPasti.sesi());
    const info = m.api.klasifikasiGalatKinerja(galatHttp(429, { kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '90' }));
    const layar = pasang(m.galatTab.default, { info, onUlang: () => {}, memuat: false, cakupan: 'kinerja-peringkat' });
    const pohon = layar.render();
    const tombol = cariNama(pohon, 'Button');
    assert.equal(tombol.props.disabled, true);
    assert.match(teksPohon(cariNama(pohon, 'Alert')), /Coba lagi dalam (89|90) detik/);
    layar.bongkar();

    m.tenggat.penyimpanTenggat.bersihkan();
    // Sisa nol: hitung mundur diganti pesan siap coba lagi dan tombol aktif.
    const layar2 = pasang(m.galatTab.default, { info, onUlang: () => {}, memuat: false, cakupan: 'kinerja-peringkat' });
    const pohon2 = layar2.render();
    assert.equal(cariNama(pohon2, 'Button').props.disabled, false);
    assert.equal(teksPohon(cariNama(pohon2, 'Alert')).includes('detik'), false, 'tidak lagi menghitung mundur');
    assert.match(teksPohon(cariNama(pohon2, 'Alert')), /Sudah boleh dicoba lagi\. Tekan Coba lagi\./);
    layar2.bongkar();
  });

  it('tenggat endpoint lain tidak mengunci tombol tab ini', () => {
    m.tenggat.penyimpanTenggat.catat('kinerja-peringkat', 90, m.kunci.penyimpanKunciHasilTidakPasti.sesi());
    const info = m.api.klasifikasiGalatKinerja(galatHttp(503, { kode: 'LAYANAN_SEMENTARA' }));
    const layar = pasang(m.galatTab.default, { info, onUlang: () => {}, memuat: false, cakupan: 'kinerja-perangkat-ajar' });
    assert.equal(cariNama(layar.render(), 'Button').props.disabled, false);
    layar.bongkar();
  });

  it('terkunci pula selama memuat; 403 tanpa tombol', () => {
    const info = m.api.klasifikasiGalatKinerja(galatHttp(503, { kode: 'AUDIT_GAGAL' }));
    const layar = pasang(m.galatTab.default, { info, onUlang: () => {}, memuat: true, cakupan: 'kinerja-peringkat' });
    assert.equal(cariNama(layar.render(), 'Button').props.disabled, true);
    layar.bongkar();
    const tanpa = pasang(m.galatTab.default, { info: m.api.klasifikasiGalatKinerja(galatHttp(403)), onUlang: () => {}, memuat: false, cakupan: 'kinerja-peringkat' });
    assert.equal(cariNama(tanpa.render(), 'Button'), null);
    tanpa.bongkar();
  });

  it('permintaan sungguhan sesudah 429 Peringkat tidak menyentuh server selama tenggat, tetapi Perangkat Ajar tidak ikut tertahan', async () => {
    const klien = buatKlien({
      '/api/v1/kepala-sekolah/guru/peringkat': galatHttp(429, { kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '90' }),
      '/api/v1/kepala-sekolah/perangkat-ajar/ringkasan': jawab({ ringkasan: { total: 1 } }),
    });
    const layar = pasang(m.tabPeringkat.default, propsRentang());
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    const sisa = m.tenggat.penyimpanTenggat.sisaDetik('kinerja-peringkat');
    assert.ok(sisa > 85, `sisa ${sisa}`);
    assert.equal(m.tenggat.penyimpanTenggat.sisaDetik('semua'), 0);
    await layar.klien.refetchQueries();
    assert.equal(klien.panggilan.length, 1, 'coba lagi dalam tenggat tidak mengirim apa pun');
    layar.bongkar();

    const perangkat = pasang(m.tabPerangkat.default, { userId: USER, zona: ZONA });
    await tunggu(perangkat.klien);
    assert.equal(klien.panggilan.length, 2, 'Perangkat Ajar tetap dilayani');
    perangkat.bongkar();
  });
});

describe('KontrolRentang', () => {
  const props = (ubah) => ({
    idAwalan: 'uji', draf: RENTANG, rentangTerapan: RENTANG, hariIni: HARI_INI, terkunci: false, onUbah: () => {}, onTerapkan: () => {}, onSetelUlang: () => {}, ...ubah,
  });
  const tombolTerapkan = (pohon) => cariSemua(pohon, (e, n) => n === 'Button' && teksPohon(e).includes('Terapkan rentang'))[0];
  const render = (p) => { const l = pasang(m.kontrol.default, p); const t = l.render(); l.bongkar(); return t; };

  it('rentang sah dan berubah: tombol Terapkan aktif', () => {
    assert.equal(tombolTerapkan(render(props({ draf: { dari: '2026-12-01', sampai: '2026-12-05' } }))).props.disabled, false);
  });

  it('rentang 201 hari atau lebih, terbalik, atau kosong: tombol terkunci dan pesan jelas', () => {
    [
      [{ dari: '2026-05-01', sampai: '2026-12-14' }, /200 hari/],
      [{ dari: '2026-12-10', sampai: '2026-12-01' }, /tidak boleh sesudah tanggal akhir/],
      [{ dari: '2026-12-01', sampai: null }, /Isi tanggal mulai/],
    ].forEach(([draf, pola]) => {
      const pohon = render(props({ draf }));
      assert.equal(tombolTerapkan(pohon).props.disabled, true);
      assert.match(teksPohon(cariNama(pohon, 'Alert')), pola);
    });
  });

  it('tanpa perubahan atau terkunci: tombol Terapkan terkunci; pemilih tanggal terkunci saat memuat', () => {
    assert.equal(tombolTerapkan(render(props())).props.disabled, true);
    const pohon = render(props({ draf: { dari: '2026-12-01', sampai: '2026-12-05' }, terkunci: true }));
    assert.equal(tombolTerapkan(pohon).props.disabled, true);
    cariSemua(pohon, (_e, n) => n === 'PemilihTanggal').forEach((p) => assert.equal(p.props.disabled, true));
  });
});

describe('sel guru: mapel di bawah nama', () => {
  const kecil = (mapel) => cariSemua(pasang(m.selGuru.SelGuru, { nama: 'Ani', mapel }).render(), (e) => e.type === 'small');
  it('mapel terisi tampil sebagai baris kedua; kosong berarti tidak ada baris kedua (bukan "-")', () => {
    assert.deepEqual(kecil('IPA, IPS').map(teksPohon), ['IPA, IPS']);
    assert.equal(kecil(null).length, 0);
    assert.equal(kecil(undefined).length, 0);
  });
});

describe('tab Kepatuhan, Perangkat Ajar, Tugas dan Penilaian', () => {
  it('kepatuhan: satu permintaan dengan tanggal hari ini, belum_dicatat bukan galat', async () => {
    const klien = buatKlien({
      '/api/v1/kepala-sekolah/guru/kepatuhan': jawab([], {
        tanggal: HARI_INI, status: 'belum_dicatat', cakupan_tidak_terverifikasi: { rincian: [{ alasan: 'HARI_TANPA_CATATAN', jumlah: 1 }] },
      }),
    });
    const layar = pasang(m.tabKepatuhan.default, { userId: USER, hariIni: HARI_INI });
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    assert.deepEqual(klien.panggilan[0].params, { tanggal: HARI_INI });
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'GalatTab'), null);
    const kartu = cariNama(pohon, 'KartuTab');
    const cache = layar.klien.getQueryCache().getAll()[0].state.data;
    const isi = kartu.props.anak(cache.data, cache.meta);
    assert.equal(isi.props.isi.keadaan, 'belum_dicatat');
    layar.bongkar();
  });

  it('kepatuhan: hari_berjalan (sejajar data) dipakai untuk hari ini: baris sementara bermapel, satu permintaan', async () => {
    const hb = {
      tanggal: HARI_INI, status: 'sementara', zona: ZONA, final_pada: null, jam_final: '19:00',
      data: [{ guru: { id: 1, nama: 'Ani' }, mapel: ['IPA', 'IPS'], tanggal: HARI_INI, status: 'sementara', slot_wajib: 4, slot_terisi: 3, jurnal_terisi: 1, persen: 75 }],
    };
    const klien = buatKlien({
      '/api/v1/kepala-sekolah/guru/kepatuhan': { data: { data: [], meta: { tanggal: HARI_INI, status: 'belum_dicatat' }, hari_berjalan: hb } },
    });
    const layar = pasang(m.tabKepatuhan.default, { userId: USER, hariIni: HARI_INI });
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    const kartu = cariNama(layar.render(), 'KartuTab');
    const cache = layar.klien.getQueryCache().getAll()[0].state.data;
    const isi = kartu.props.anak(cache.data, cache.meta, cache).props.isi;
    assert.equal(isi.keadaan, 'ok');
    assert.equal(isi.sementara, true);
    assert.deepEqual(isi.baris.map((b) => [b.nama, b.mapel, b.teksAbsensi, b.penanda]), [['Ani', 'IPA, IPS', '3/4', 'Belum final']]);
    layar.bongkar();
  });

  it('kepatuhan: tanggal masa depan tidak pernah dikirim', async () => {
    const klien = buatKlien();
    const layar = pasang(m.tabKepatuhan.default, { userId: USER, hariIni: HARI_INI });
    await tunggu(layar.klien);
    klien.panggilan.length = 0;
    const pohon = layar.render();
    const picker = cariNama(pohon, 'PemilihTanggal');
    picker.props.onChange(new Date(2099, 0, 1));
    layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 0);
    assert.equal(picker.props.maxDate.getDate(), Number(HARI_INI.slice(8, 10)));
    layar.bongkar();
  });

  it('perangkat ajar: satu permintaan tanpa parameter; semester belum diatur dinyatakan', async () => {
    const klien = buatKlien({ '/api/v1/kepala-sekolah/perangkat-ajar/ringkasan': jawab(null, { status: 'belum_diatur' }) });
    const layar = pasang(m.tabPerangkat.default, { userId: USER, zona: ZONA });
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    assert.equal(klien.panggilan[0].params, undefined);
    const pohon = layar.render();
    const cache = layar.klien.getQueryCache().getAll()[0].state.data;
    assert.equal(cariNama(pohon, 'GalatTab'), null);
    const isi = cariNama(pohon, 'KartuTab').props.anak(cache.data, cache.meta);
    assert.equal(isi.props.isi.keadaan, 'belum_diatur');
    layar.bongkar();
  });

  it('tugas dan penilaian: satu permintaan dengan rentang terapan', async () => {
    const klien = buatKlien({
      '/api/v1/kepala-sekolah/tugas-penilaian/ringkasan': jawab({ tugas: { pembilang: 1, penyebut: 2, persen: 50 }, penilaian: { pembilang: 2, penyebut: 3, persen: 66.7 }, per_guru: [] }, { periode: RENTANG }),
    });
    const layar = pasang(m.tabTugas.default, propsRentang());
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    assert.deepEqual(klien.panggilan[0].params, RENTANG);
    layar.bongkar();
  });

  it('tab yang tidak tampil tidak pernah dipasang: tanpa panggilan sebelum tab dipilih', async () => {
    const klien = buatKlien();
    const layar = pasang(m.halaman.KinerjaGuruPage, {}, { search: '?tab=kepatuhan' });
    layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 0, 'halaman sendiri tidak meminta apa pun; tab anak yang meminta saat dipasang');
    layar.bongkar();
  });
});

describe('400 tampil dengan pesan di keempat tab', () => {
  /** Pesan yang terlihat pengguna: Alert peringatan di tab (dekat kontrol) atau galat di kartu. */
  function pesanTerlihat(pohon) {
    const peringatan = cariSemua(pohon, (e, n) => n === 'Alert' && e.props.severity === 'warning').map(teksPohon);
    const kartu = cariNama(pohon, 'KartuTab');
    if (!kartu) return peringatan;
    const lay = pasang(m.kartuTab.default, kartu.props);
    const dalam = cariSemua(lay.render(), (_e, n) => n === 'GalatTab').map((g) => g.props.info.pesan);
    lay.bongkar();
    return [...peringatan, ...dalam];
  }

  const KASUS = [
    ['Kepatuhan', () => m.tabKepatuhan.default, () => ({ userId: USER, hariIni: HARI_INI }), '/api/v1/kepala-sekolah/guru/kepatuhan'],
    ['Peringkat', () => m.tabPeringkat.default, () => propsRentang(), '/api/v1/kepala-sekolah/guru/peringkat'],
    ['Perangkat Ajar', () => m.tabPerangkat.default, () => ({ userId: USER, zona: ZONA }), '/api/v1/kepala-sekolah/perangkat-ajar/ringkasan'],
    ['Tugas dan Penilaian', () => m.tabTugas.default, () => propsRentang(), '/api/v1/kepala-sekolah/tugas-penilaian/ringkasan'],
  ];

  KASUS.forEach(([nama, komponen, props, jalur]) => {
    ['MASUKAN_TIDAK_SAH', 'RENTANG_TERLALU_LEBAR', 'TANGGAL_MASA_DEPAN'].forEach((kode) => {
      it(`${nama}: 400 ${kode} menghasilkan pesan yang terlihat, bukan kartu kosong`, async () => {
        buatKlien({ [jalur]: galatHttp(400, { kode }) });
        const layar = pasang(komponen(), props());
        await tunggu(layar.klien);
        const pesan = pesanTerlihat(layar.render());
        assert.ok(pesan.length >= 1, `${nama}: tidak ada pesan terlihat`);
        assert.ok(pesan.every((t) => t.length > 10));
        layar.bongkar();
      });
    });
  });
});

describe('tab Kepatuhan: tanggal draf dan tombol Terapkan', () => {
  const tombolTerapkan = (pohon) => cariSemua(pohon, (e, n) => n === 'Button' && teksPohon(e).includes('Terapkan tanggal'))[0];
  const tanggalDate = (ymd) => ymdKeTanggal(ymd);

  it('mengetik tidak memicu GET; hanya Terapkan mengirim satu permintaan dengan tanggal terakhir', async () => {
    const klien = buatKlien({ '/api/v1/kepala-sekolah/guru/kepatuhan': jawab([], { status: 'ok' }) });
    const layar = pasang(m.tabKepatuhan.default, { userId: USER, hariIni: HARI_INI });
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    let pohon = layar.render();
    // Setiap bagian tanggal yang valid yang diketik menerbitkan onChange: semuanya hanya mengubah draf.
    for (const hari of [1, 2, 3, 4, 5]) {
      cariNama(pohon, 'PemilihTanggal').props.onChange(tanggalDate(geserHari(HARI_INI, -hari)));
      pohon = layar.render();
      await tunggu(layar.klien);
    }
    assert.equal(klien.panggilan.length, 1, 'mengetik tidak memicu GET');
    assert.equal(tombolTerapkan(pohon).props.disabled, false);
    tombolTerapkan(pohon).props.onClick();
    pohon = layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 2);
    assert.deepEqual(klien.panggilan[1].params, { tanggal: geserHari(HARI_INI, -5) });
    layar.bongkar();
  });

  it('tanggal tidak sah (1999-12-31) tidak pernah dikirim: tombol terkunci dan kueri tidak aktif walau dipaksa', async () => {
    const klien = buatKlien({ '/api/v1/kepala-sekolah/guru/kepatuhan': jawab([], { status: 'ok' }) });
    const layar = pasang(m.tabKepatuhan.default, { userId: USER, hariIni: HARI_INI });
    await tunggu(layar.klien);
    let pohon = layar.render();
    cariNama(pohon, 'PemilihTanggal').props.onChange(new Date(1999, 11, 31));
    pohon = layar.render();
    assert.equal(tombolTerapkan(pohon).props.disabled, true);
    assert.equal(cariNama(pohon, 'PemilihTanggal').props.error, true);
    tombolTerapkan(pohon).props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1, 'tidak ada GET untuk tanggal di luar jendela');
    layar.bongkar();
  });

  it('tanggal masa depan atau dikosongkan: tombol terkunci, tanpa GET', async () => {
    const klien = buatKlien({ '/api/v1/kepala-sekolah/guru/kepatuhan': jawab([], { status: 'ok' }) });
    const layar = pasang(m.tabKepatuhan.default, { userId: USER, hariIni: HARI_INI });
    await tunggu(layar.klien);
    let pohon = layar.render();
    cariNama(pohon, 'PemilihTanggal').props.onChange(new Date(2099, 0, 1));
    pohon = layar.render();
    assert.equal(tombolTerapkan(pohon).props.disabled, true);
    cariNama(pohon, 'PemilihTanggal').props.onChange(null);
    pohon = layar.render();
    assert.equal(tombolTerapkan(pohon).props.disabled, true);
    assert.equal(klien.panggilan.length, 1);
    layar.bongkar();
  });

  it('tombol Terapkan tidak aktif bila draf sama dengan tanggal terapan, dan terkunci saat memuat', async () => {
    const gerbang = tahan();
    buatKlien({ '/api/v1/kepala-sekolah/guru/kepatuhan': () => gerbang.janji.then(() => jawab([], { status: 'ok' })) });
    const layar = pasang(m.tabKepatuhan.default, { userId: USER, hariIni: HARI_INI });
    let pohon = layar.render();
    assert.equal(tombolTerapkan(pohon).props.disabled, true, 'memuat');
    assert.equal(layar.klien.isFetching(), 1, 'respons masih ditahan: benar-benar memuat');
    gerbang.selesai();
    await tunggu(layar.klien);
    pohon = layar.render();
    assert.equal(tombolTerapkan(pohon).props.disabled, true, 'draf sama dengan tanggal terapan');
    layar.bongkar();
  });
});

describe('tab Peringkat: halaman kosong di luar jangkauan dan fokus', () => {
  const isiHalaman = (halaman, baris = [], total = 30) => susunPeringkat({
    data: baris,
    meta: {
      halaman, batas: 50, total_guru: total, periode: { dari: '2026-12-01', sampai: '2026-12-11', kosong: false, hari_efektif_sekolah: 8 },
    },
  });
  const tombol = (pohon, teks) => cariSemua(pohon, (e, n) => n === 'Button' && teksPohon(e).trim() === teks)[0];

  it('halaman 2 kosong saat jumlah guru turun: Sebelumnya aktif, ada jalan ke halaman 1, pesan jelas', () => {
    const dipanggil = [];
    const layar = pasang(m.tabPeringkat.IsiPeringkat, { isi: isiHalaman(2), halaman: 2, memuat: false, onHalaman: (n) => dipanggil.push(n) });
    const pohon = layar.render();
    assert.equal(tombol(pohon, 'Sebelumnya').props.disabled, false);
    assert.equal(tombol(pohon, 'Berikutnya').props.disabled, true);
    tombol(pohon, 'Sebelumnya').props.onClick();
    tombol(pohon, 'Ke halaman 1').props.onClick();
    assert.deepEqual(dipanggil, [1, 1]);
    assert.match(teksPohon(cariSemua(pohon, (e, n) => n === 'Alert')[0]), /Kembali ke halaman sebelumnya/);
    layar.bongkar();
  });

  it('halaman 1 tanpa guru: tidak ada pengendali halaman', () => {
    const layar = pasang(m.tabPeringkat.IsiPeringkat, { isi: isiHalaman(1, [], 0), halaman: 1, memuat: false, onHalaman: () => {} });
    assert.equal(tombol(layar.render(), 'Sebelumnya'), undefined);
    layar.bongkar();
  });

  it('semua tab meneruskan judul hasil sebagai tujuan fokus cadangan', () => {
    const akar = fileURLToPath(new URL('.', import.meta.url));
    ['TabKepatuhan', 'TabPeringkat', 'TabTugasPenilaian'].forEach((nama) => {
      const isi = readFileSync(join(akar, 'kinerja-guru', `${nama}.jsx`), 'utf8');
      assert.match(isi, /usePulihkanFokusSesudahMemuat\(kueri\.isFetching, judulHasil\)/, nama);
      assert.match(isi, /refJudul=\{judulHasil\}/, nama);
    });
  });
});

describe('label jabatan mengikuti bentuk pendidikan sekolah (SS-W)', () => {
  const semuaTeks = (pohon) => cariSemua(pohon, (e) => ['h1', 'span'].includes(e.type)).map(teksPohon).join(' | ');

  [['MI', 'Kepala Madrasah', 'kepala madrasah'], ['MTs', 'Kepala Madrasah', 'kepala madrasah'], ['MA', 'Kepala Madrasah', 'kepala madrasah'],
    ['SD', 'Kepala Sekolah', 'kepala sekolah'], ['SMP', 'Kepala Sekolah', 'kepala sekolah'], ['SMA', 'Kepala Sekolah', 'kepala sekolah'],
    ['SMK', 'Kepala Sekolah', 'kepala sekolah'], [undefined, 'Kepala Sekolah', 'kepala sekolah'], ['XYZ', 'Kepala Sekolah', 'kepala sekolah']]
    .forEach(([bentuk, besar, kecil]) => {
      it(`halaman Kinerja Guru, bentuk ${bentuk}: ${besar}`, () => {
        const layar = pasang(m.halaman.KinerjaGuruPage, {}, { search: '?tab=peringkat', user: { bentukPendidikan: bentuk, sekolahNama: 'MIN 1 Contoh' } });
        const pohon = layar.render();
        assert.match(cariNama(pohon, 'HalamanKepsek').props.keterangan, new RegExp(`untuk ${kecil}$`));
        assert.equal(cariNama(pohon, 'TabPeringkat').props.jabatanKecil, kecil);
        assert.equal(cariNama(pohon, 'HalamanKepsek').props.judul, 'Kinerja Guru', 'judul tab peramban tetap');
        const lain = besar === 'Kepala Sekolah' ? /Madrasah|madrasah/ : /Kepala Sekolah|kepala sekolah/;
        assert.doesNotMatch(semuaTeks(pohon) + cariNama(pohon, 'HalamanKepsek').props.keterangan, lain);
        layar.bongkar();
      });
    });

  it('jabatan diteruskan ke semua tab dan memakai nama sekolah bila ada; tanpa nama sekolah tidak ada titik tengah', () => {
    const kasus = [['', 'TabKepatuhan'], ['?tab=perangkat-ajar', 'TabPerangkatAjar'], ['?tab=tugas-penilaian', 'TabTugasPenilaian']];
    kasus.forEach(([search, nama]) => {
      const layar = pasang(m.halaman.KinerjaGuruPage, {}, { search, user: { bentukPendidikan: 'MA' } });
      const pohon = layar.render();
      assert.equal(cariNama(pohon, nama).props.jabatanKecil, 'kepala madrasah', nama);
      layar.bongkar();
    });
  });

  it('peringkat: guru dikecualikan memakai kepala madrasah di sekolah madrasah, kepala sekolah di sekolah umum', async () => {
    const kepalaMengajar = { ...barisPeringkat(3, 'Pimpinan'), status: 'dikecualikan', kepala_sekolah: true, peringkat: { gabungan: null } };
    for (const [bentuk, diharapkan] of [['MTs', 'Kepala madrasah yang juga mengajar tidak diperingkat.'], ['SMA', 'Kepala sekolah yang juga mengajar tidak diperingkat.']]) {
      buatKlien({ '/api/v1/kepala-sekolah/guru/peringkat': jawab([kepalaMengajar], metaPeringkat()) });
      const layar = pasang(m.tabPeringkat.default, propsRentang({ jabatanKecil: bentuk === 'MTs' ? 'kepala madrasah' : 'kepala sekolah' }), { user: { bentukPendidikan: bentuk } });
      await tunggu(layar.klien);
      const cache = layar.klien.getQueryCache().getAll()[0].state.data;
      const isi = cariNama(layar.render(), 'KartuTab').props.anak(cache.data, cache.meta);
      assert.equal(isi.props.isi.baris[0].keterangan, diharapkan, bentuk);
      layar.bongkar();
    }
  });

  it('pesan akses ditolak (403) mengikuti label di semua tab', () => {
    const info = m.api.klasifikasiGalatKinerja(galatHttp(403, { kode: 'AKSES_DITOLAK' }));
    [['kepala madrasah', /terdaftar sebagai kepala madrasah aktif\./], ['kepala sekolah', /terdaftar sebagai kepala sekolah aktif\./], [undefined, /terdaftar sebagai kepala sekolah aktif\./]]
      .forEach(([jabatanKecil, pola]) => {
        const layar = pasang(m.galatTab.default, { info, onUlang: () => {}, memuat: false, cakupan: 'kinerja-peringkat', jabatanKecil });
        assert.match(teksPohon(cariNama(layar.render(), 'Alert')), pola);
        layar.bongkar();
      });
  });

  it('KartuTab meneruskan jabatan ke galat 403', () => {
    const galat = { info: m.api.klasifikasiGalatKinerja(galatHttp(403)) };
    const layar = pasang(m.kartuTab.default, {
      judul: 'x', kueri: { data: undefined, isError: true, error: galat, isLoading: false, isFetching: false, refetch: () => {} },
      anak: () => null, cakupan: 'kinerja-peringkat', jabatanKecil: 'kepala madrasah',
    });
    assert.equal(cariNama(layar.render(), 'GalatTab').props.jabatanKecil, 'kepala madrasah');
    layar.bongkar();
  });
});

describe('CakupanTidakTerverifikasi', () => {
  it('tanpa baris tidak menampilkan apa pun', () => {
    const l = pasang(m.cakupan.default, { baris: [] });
    assert.equal(l.render(), null);
    l.bongkar();
  });

  it('dengan baris: judul, pembungkus tunggal, dan teks tanpa nama', () => {
    const l = pasang(m.cakupan.default, { baris: [{ kunci: 'STATUS_KOSONG', teks: '2 slot dengan baris absensi pegawai tanpa status, tidak dihitung.' }] });
    const teks = teksPohon(l.render());
    assert.match(teks, /Sebagian data belum dapat diverifikasi/);
    assert.match(teks, /Bagian ini tidak ikut dihitung agar peringkat tidak salah menilai\./);
    assert.match(teks, /2 slot/);
    l.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// Pagar statis: persona, privasi, dan larangan ekspor
// ---------------------------------------------------------------------------------------------

const SRC = fileURLToPath(new URL('../../..', import.meta.url));
const baca = (jalur) => readFileSync(join(SRC, jalur), 'utf8');
function berkasDi(jalur) {
  const hasil = [];
  const telusuri = (dir) => readdirSync(dir).forEach((nama) => {
    const penuh = join(dir, nama);
    if (statSync(penuh).isDirectory()) telusuri(penuh);
    else if (/\.(js|jsx)$/.test(nama) && !/\.test\.js$/.test(nama)) hasil.push(penuh);
  });
  telusuri(join(SRC, jalur));
  return hasil;
}

const BERKAS_BARU = [
  'apps/kepala-sekolah/apiKinerjaGuru.js', 'apps/kepala-sekolah/aturanKinerjaGuru.js', 'apps/kepala-sekolah/usePulihkanFokusSesudahMemuat.js',
  'apps/kepala-sekolah/penjagaKinerjaGuru.js', 'apps/kepala-sekolah/jabatan.js', 'apps/kepala-sekolah/useBersihkanKinerjaSaatLepas.js',
  'apps/kepala-sekolah/komponen/CakupanTidakTerverifikasi.jsx', 'views/apps/kepala-sekolah/KinerjaGuruPage.jsx',
  ...berkasDi('views/apps/kepala-sekolah/kinerja-guru').map((b) => b.slice(SRC.length)),
];

describe('pagar: persona kepala sekolah saja, privasi, tanpa ekspor', () => {
  it('rute kinerja-guru hanya ada di blok dashboard/kepala-sekolah (ProtectedRoute pegawai dan portal kepala-sekolah)', () => {
    const router = baca('routes/Router.jsx');
    const baris = router.split('\n');
    const letak = baris.map((b, i) => (b.includes('kinerja-guru') || b.includes('KepsekKinerjaGuru') ? i : -1)).filter((i) => i >= 0);
    assert.ok(letak.length >= 2);
    const mulai = baris.findIndex((b) => b.includes("path: 'dashboard/kepala-sekolah'"));
    const akhir = baris.findIndex((b, i) => i > mulai && b.includes("path: 'dashboard/presensi-pegawai'"));
    assert.ok(mulai > 0 && akhir > mulai);
    letak.forEach((i) => {
      if (baris[i].includes('lazy(')) return;
      assert.ok(i > mulai && i < akhir, `baris ${i + 1} di luar blok kepala sekolah`);
    });
    assert.match(baris.slice(mulai, mulai + 3).join('\n'), /allowedRoles=\{\['pegawai'\]\} requirePortal="kepala-sekolah"/);
  });

  it('menu persona lain tidak memuat Kinerja Guru; hanya menu kepala sekolah', () => {
    const dir = join(SRC, 'layouts/full/vertical/sidebar');
    const menu = readdirSync(dir).filter((n) => /^MenuItems.*\.jsx$/.test(n));
    assert.ok(menu.includes('MenuItemsKepalaSekolah.jsx'));
    menu.forEach((n) => {
      const isi = readFileSync(join(dir, n), 'utf8');
      if (n === 'MenuItemsKepalaSekolah.jsx') assert.match(isi, /title: 'Kinerja Guru'/);
      else assert.doesNotMatch(isi, /kinerja-guru|Kinerja Guru/i, n);
    });
  });

  it('tidak ada rute atau tujuan ke kinerja-guru di luar menu dan router kepala sekolah', () => {
    const semua = berkasDi('.').filter((b) => !/\.test\./.test(b));
    semua.forEach((b) => {
      const jalur = b.slice(SRC.length);
      const isi = readFileSync(b, 'utf8');
      if (!/kinerja-guru/.test(isi)) return;
      const sah = jalur === 'routes/Router.jsx'
        || jalur === 'layouts/full/vertical/sidebar/MenuItemsKepalaSekolah.jsx'
        || jalur.startsWith('apps/kepala-sekolah/')
        || jalur.startsWith('views/apps/kepala-sekolah/');
      assert.ok(sah, `${jalur} menyebut kinerja-guru`);
    });
  });

  it('berkas baru: tanpa penyimpanan peramban, konsol, ekspor, cetak, salin, CSV, dan sekolah_id', () => {
    BERKAS_BARU.forEach((jalur) => {
      const isi = baca(jalur);
      assert.doesNotMatch(isi, /localStorage|sessionStorage|indexedDB|document\.cookie|console\./, jalur);
      // "Unduh" rancangan diminta pemilik: hanya peringkat yang tampil, lewat dua berkas ini.
      if (!/KepalaKinerja\.jsx$|aturanStrip\.js$/.test(jalur)) {
        assert.doesNotMatch(isi, /window\.print|navigator\.clipboard|text\/csv|\.csv|createObjectURL|Blob\(/i, jalur);
        assert.doesNotMatch(isi, />\s*(Ekspor|Unduh|Cetak|Salin|Download|Export|Print)/i, jalur);
      }
      // Komentar boleh menyebut sekolah_id (justru untuk menyatakan tidak pernah dikirim); kode tidak.
      const kode = isi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      assert.doesNotMatch(kode, /sekolah_id|sekolahId/, jalur);
      assert.doesNotMatch(isi, /useSearchParams|setSearchParams/, `${jalur}: URL hanya memuat tab`);
    });
  });

  it('teks jabatan hanya lewat satu konstanta (jabatan.js), tidak ditulis langsung pada teks Kinerja Guru', () => {
    const tanpaKomentar = (isi) => isi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    BERKAS_BARU.filter((j) => j !== 'apps/kepala-sekolah/jabatan.js').forEach((jalur) => {
      assert.doesNotMatch(tanpaKomentar(baca(jalur)), /kepala sekolah/i, jalur);
    });
    // Satu sumber label: utils/sekolahSesi.js (SS-W); jabatan.js tidak menulis ulang teksnya.
    const jabatan = baca('apps/kepala-sekolah/jabatan.js');
    assert.match(jabatan, /from '\.\.\/\.\.\/utils\/sekolahSesi\.js'/);
    assert.match(jabatan, /labelJabatanKepalaKecil/);
    assert.doesNotMatch(jabatan.replace(/\/\/.*$/gm, ''), /'Kepala (Sekolah|Madrasah)'|'kepala (sekolah|madrasah)'/);
  });

  it('URL hanya memuat tab: tidak ada nama atau peringkat guru di jalur navigasi', () => {
    const halaman = baca('views/apps/kepala-sekolah/KinerjaGuruPage.jsx');
    assert.equal((halaman.match(/navigate\(/g) ?? []).length, 1);
    assert.match(halaman, /navigate\(\{ pathname, search: `\?tab=\$\{tabAman\(nilai\)\}` \}, \{ replace: true \}\)/);
  });

  it('halaman akar memasang jaring pengaman pelepasan; tab tidak memasangnya (pindah tab tidak membersihkan)', () => {
    assert.match(baca('views/apps/kepala-sekolah/KinerjaGuruPage.jsx'), /useBersihkanKinerjaSaatLepas\(userId\)/);
    ['TabKepatuhan', 'TabPeringkat', 'TabPerangkatAjar', 'TabTugasPenilaian'].forEach((nama) => {
      assert.doesNotMatch(baca(`views/apps/kepala-sekolah/kinerja-guru/${nama}.jsx`), /useBersihkanKinerjaSaatLepas|bersihkanKinerjaGuru/, nama);
    });
  });

  it('tab tidak memanggil useQuery dari halaman induk (data hanya dimuat tab yang tampil)', () => {
    assert.doesNotMatch(baca('views/apps/kepala-sekolah/KinerjaGuruPage.jsx'), /useQuery|axiosInstance/);
    ['TabKepatuhan', 'TabPeringkat', 'TabPerangkatAjar', 'TabTugasPenilaian'].forEach((nama) => {
      const isi = baca(`views/apps/kepala-sekolah/kinerja-guru/${nama}.jsx`);
      assert.equal((isi.match(/useQuery\(/g) ?? []).length, 1, `${nama}: satu kueri per tab`);
    });
  });
});
