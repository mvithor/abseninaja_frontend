// Sambungan halaman Laporan Kalender kepala sekolah: kueri per pilihan (tanpa N+1), lapisan dan tab yang memuat data hanya saat dibuka,
// murid per halaman, kalender belum diatur, galat, 403, dan batas laju. QueryClient dan QueryObserver NYATA dengan klien HTTP
// tiruan; anak tidak dijalankan. Halaman admin, waka, dan guru tidak disentuh (uji terakhir).
import {
  after, before, beforeEach, describe, it, mock,
} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/kepala-sekolah/LaporanKalenderPage.jsx',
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
// Gulir ke bagian rincian memanggil document; di Node cukup tiruan yang tidak menemukan elemen.
const documentAsli = globalThis.document;
before(() => { globalThis.document = { getElementById: () => null }; });
after(() => { globalThis.document = documentAsli; });
const bersihkan = () => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); m.tenggat.penyimpanTenggat.bersihkan(); };
after(bersihkan);
beforeEach(bersihkan);

const SEMESTER = {
  data: [
    { id: 'S2', label: 'Genap 2026/2027', tahun_ajaran: { nama: '2026/2027' }, is_aktif: false, tanggal_mulai: '2027-01-04', tanggal_selesai: '2027-06-19' },
    { id: 'S1', label: 'Ganjil 2026/2027', tahun_ajaran: { nama: '2026/2027' }, is_aktif: true, tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' },
  ],
};
const TINGKAT = { data: [{ id: 1, nama: 'X' }, { id: 2, nama: 'XI' }] };
const hari = (tanggal, hariKe, pekanKe, ekstra = {}) => ({
  tanggal, hari_ke: hariKe, pekan_ke: pekanKe, status: 'TATAP_MUKA', agenda: [], kehadiran: null, realisasi: null, sebagian_kelas_masuk: false, ...ekstra,
});
const HARIAN = {
  semester: { id: 'S1', semester: 'ganjil', tahun_ajaran: '2026/2027', tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19', aktif: true },
  arsip: false,
  belum_mulai: false,
  zona: 'Asia/Makassar',
  hari_ini: '2026-12-16',
  dari: '2026-07-13',
  sampai: '2026-12-19',
  peringatan: [],
  hari: [
    hari('2026-12-01', 2, 1, { kehadiran: { hari_wajib: 10, hadir: 9, persen: 90 }, realisasi: { jp_jatuh_tempo: 4, jp_terealisasi: 3, persen: 75 } }),
    hari('2026-12-02', 3, 1, { status: 'LIBUR', sebagian_kelas_masuk: true, agenda: [{ nama: 'Libur', jenis: 'LIBUR', lingkup: 'SEKOLAH' }] }),
    hari('2026-12-08', 2, 2),
  ],
  pola_hari: [],
  hari_terendah: { kehadiran: null, realisasi: null },
  agenda_mendatang: [],
};
const PEKAN = {
  peringatan: [],
  pekan: [
    { mulai: '2026-11-30', selesai: '2026-12-06', dari: '2026-11-30', sampai: '2026-12-06', bulan: '2026-12', efektif: true, nomor_pekan_efektif: 1, hari_efektif: 5, hari_kbm: 5, penggunaan: 'TATAP_MUKA', keterangan: [], status: 'LEWAT' },
    { mulai: '2026-12-07', selesai: '2026-12-13', dari: '2026-12-07', sampai: '2026-12-13', bulan: '2026-12', efektif: true, nomor_pekan_efektif: 2, hari_efektif: 6, hari_kbm: 6, penggunaan: 'TATAP_MUKA', keterangan: [], status: 'LEWAT' },
  ],
  bulan: [{ bulan: '2026-12', jumlah_pekan: 2, pekan_efektif: 2, pekan_tidak_efektif: 0, pekan_tatap_muka: 2, hari_efektif: 11 }],
  total: { pekan: 2, pekan_efektif: 2, pekan_tidak_efektif: 0, pekan_tatap_muka: 2, hari_efektif: 11 },
};
const REALISASI = {
  peringatan: [],
  total: { jp_terjadwal: 60, jp_jatuh_tempo: 40, jp_terealisasi: 30, persen_terealisasi: 75 },
  data: [{ pegawai_id: 1, nama_guru: 'Guru A', mapel_id: 1, nama_mapel: 'Matematika', kelas_id: 1, nama_kelas: 'X RPL 1', jp_terjadwal: 6, jp_jatuh_tempo: 4, jp_terealisasi: 3, persen_terealisasi: 75 }],
};
const KELAS = [
  { kelas_id: 1, nama_kelas: 'X RPL 1', tingkat: 'X', jumlah_siswa: 10, hari_wajib: 46, hadir: 40, terlambat: 2, izin: 1, sakit: 1, alpa: 4, persen_hadir: 87 },
  { kelas_id: 2, nama_kelas: 'X RPL 2', tingkat: 'X', jumlah_siswa: 12, hari_wajib: 50, hadir: 45, terlambat: 1, izin: 2, sakit: 1, alpa: 2, persen_hadir: 90 },
];
const kehadiran = (murid) => ({
  peringatan: [],
  hari_sekolah: 46,
  total: { jumlah_siswa: 22, hari_wajib: 96, hadir: 85, terlambat: 3, izin: 3, sakit: 2, alpa: 6, persen_hadir: 88.5 },
  kelas: KELAS,
  ...(murid ? { murid } : {}),
});
const halamanMurid = (halaman, jumlah) => ({
  halaman, per_halaman: 25, total_data: 40,
  data: Array.from({ length: jumlah }, (_x, i) => ({
    siswa_id: `m${halaman}-${i}`, nama: `Murid ${halaman}-${i}`, kelas_id: 1, nama_kelas: 'X RPL 1', hari_wajib: 4, hadir: 3, terlambat: 0, izin: 0, sakit: 0, alpa: 1, persen_hadir: 75,
  })),
});
const galat = (status, data, headers = {}) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });

function pasang(jawaban = {}) {
  const panggilan = [];
  const asli = {
    semester: () => ({ data: SEMESTER }),
    tingkat: () => ({ data: TINGKAT }),
    harian: () => ({ data: HARIAN }),
    pekan: () => ({ data: PEKAN }),
    realisasi: () => ({ data: REALISASI }),
    kelas: () => ({ data: kehadiran() }),
    murid: (p) => ({ data: kehadiran(halamanMurid(p.halaman, p.halaman === 1 ? 25 : 15)) }),
    ...jawaban,
  };
  globalThis.__klien = {
    get: async (jalur, opsi) => {
      const p = opsi?.params ?? {};
      let jenis = jalur.split('/').at(-1);
      if (jenis === 'kalender-harian') jenis = 'harian';
      else if (jenis === 'pekan-efektif') jenis = 'pekan';
      else if (jenis === 'realisasi-mengajar') jenis = 'realisasi';
      else if (jenis === 'kehadiran-semester') jenis = p.rincian === 'murid' ? 'murid' : 'kelas';
      panggilan.push({ jalur, params: p, jenis });
      const isi = await asli[jenis](p);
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
    // Satu pengamat per jenis kueri; kunci yang berubah memperbarui opsinya.
    useQuery: (opsiAsli) => {
      const opsi = { ...opsiAsli, gcTime: Infinity };
      const k = opsi.queryKey;
      const nama = k[3] === 'kehadiran' ? `kehadiran-${k[6]}` : k[3];
      if (!pengamat.has(nama)) {
        const p = new QueryObserver(klien, opsi);
        p.subscribe(() => {});
        pengamat.set(nama, p);
      } else pengamat.get(nama).setOptions(opsi);
      return pengamat.get(nama).getCurrentResult();
    },
  };
  const r = renderDangkal(m.halaman.LaporanKalenderPage);
  const tunggu = async () => {
    for (let i = 0; i < 400 && klien.isFetching() > 0; i += 1) await new Promise((res) => { setTimeout(res, 5); });
    await new Promise((res) => { setTimeout(res, 10); });
  };
  const selesai = async () => {
    await tunggu();
    r.render();
    await tunggu();
    return r.render();
  };
  return {
    panggilan, navigasi, render: () => r.render(), selesai,
    bongkar: () => { r.bongkar(); pengamat.forEach((p) => p.destroy()); klien.clear(); },
  };
}

const satu = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama)[0];
const kontrol = (p) => satu(p, 'KontrolKalender');
const kartu = (p) => satu(p, 'KartuKalender');
const rincian = (p) => satu(p, 'RincianKalender');
const catatan = (p) => satu(p, 'CatatanKalender');
const galatKartu = (p) => satu(p, 'GalatKp');
const kali = (h, jenis) => h.panggilan.filter((p) => p.jenis === jenis).length;

describe('membuka halaman', () => {
  it('mengirim tepat empat GET: semester, tingkat, kalender-harian, pekan-efektif; tanpa realisasi, kehadiran, atau rute portal lain', async () => {
    const h = pasang();
    const pohon = await h.selesai();
    assert.deepEqual(h.panggilan.map((p) => p.jenis).sort(), ['harian', 'pekan', 'semester', 'tingkat']);
    assert.ok(h.panggilan.every((p) => p.jalur.startsWith('/api/v1/kepala-sekolah/')), 'semua rute kepala sekolah');
    assert.ok(h.panggilan.every((p) => !/admin-sekolah|waka|guru/.test(p.jalur)));
    assert.deepEqual(h.panggilan.find((p) => p.jenis === 'harian').params, {}, 'semester bawaan tidak dikirim');
    assert.equal(kontrol(pohon).props.semester.id, 'S1');
    assert.equal(kontrol(pohon).props.kelompok[0].semester.length, 2);
    assert.deepEqual(kontrol(pohon).props.angka, { pekanEfektif: 2, hariEfektif: 11 });
    assert.equal(kartu(pohon).props.kolom.length, 2);
    assert.equal(kartu(pohon).props.lapisan, 'efektif');
    assert.equal(rincian(pohon).props.tab, 'bulan');
    assert.equal(catatan(pohon).props.berjalan, true);
    h.bongkar();
  });

  it('kotak libur yang sebagian kelasnya masuk ikut ke kolom pekan dengan penandanya', async () => {
    const h = pasang();
    const pohon = await h.selesai();
    const kotak = kartu(pohon).props.kolom[0].hari.find((x) => x.tanggal === '2026-12-02');
    assert.equal(kotak.status, 'LIBUR');
    assert.equal(kotak.sebagianKelasMasuk, true);
    h.bongkar();
  });
});

describe('pilihan semester dan tingkat: satu permintaan per pilihan', () => {
  it('memilih tingkat mengirim satu kalender-harian dan satu pekan-efektif baru; daftar tidak dimuat ulang', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    kontrol(pohon).props.onTingkat(1);
    h.render();
    pohon = await h.selesai();
    assert.equal(kali(h, 'harian'), 2);
    assert.equal(kali(h, 'pekan'), 2);
    assert.equal(kali(h, 'semester'), 1);
    assert.equal(kali(h, 'tingkat'), 1);
    assert.deepEqual(h.panggilan.filter((p) => p.jenis === 'harian').at(-1).params, { tingkat_id: 1 });
    assert.equal(catatan(pohon).props.namaTingkat, 'X');
    h.bongkar();
  });

  it('memilih semester bukan aktif mengirim semester_id; memilih kembali semester aktif memakai cache tanpa permintaan baru', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    kontrol(pohon).props.onSemester('S2');
    h.render();
    pohon = await h.selesai();
    assert.deepEqual(h.panggilan.filter((p) => p.jenis === 'harian').at(-1).params, { semester_id: 'S2' });
    const sebelum = h.panggilan.length;
    kontrol(pohon).props.onSemester('S1');
    h.render();
    await h.selesai();
    assert.equal(h.panggilan.length, sebelum, 'semester aktif tidak diminta ulang');
    h.bongkar();
  });
});

describe('lapisan dan tab memuat data hanya saat dibuka', () => {
  it('lapisan realisasi memuat sekali; kembali ke hari efektif dan membuka lagi memakai cache', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    kartu(pohon).props.onLapisan('meng');
    h.render();
    pohon = await h.selesai();
    assert.equal(kali(h, 'realisasi'), 1);
    assert.equal(kali(h, 'kelas'), 0);
    assert.equal(rincian(pohon).props.tab, 'meng', 'tab bawaan mengikuti lapisan');
    assert.equal(kartu(pohon).props.tile.daftar[3].nilai, '75');
    kartu(pohon).props.onLapisan('efektif');
    h.render();
    pohon = await h.selesai();
    kartu(pohon).props.onLapisan('meng');
    h.render();
    await h.selesai();
    assert.equal(kali(h, 'realisasi'), 1);
    h.bongkar();
  });

  it('lapisan kehadiran memuat rekap kelas satu kali dan memakai rekap yang sama untuk tile dan tab kelas', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    kartu(pohon).props.onLapisan('hadir');
    h.render();
    pohon = await h.selesai();
    assert.equal(kali(h, 'kelas'), 1);
    assert.equal(rincian(pohon).props.tab, 'kelas');
    assert.equal(rincian(pohon).props.kelas.baris.length, 2);
    assert.equal(kartu(pohon).props.tile.daftar[0].nilai, '22');
    assert.deepEqual(h.panggilan.find((p) => p.jenis === 'kelas').params, { rincian: 'kelas' });
    h.bongkar();
  });

  it('tanpa data kehadiran pada semester ini: kartu menandai tanpaData bukan galat', async () => {
    const h = pasang({ harian: () => ({ data: { ...HARIAN, hari: HARIAN.hari.map((x) => ({ ...x, kehadiran: null, realisasi: null })) } }) });
    let pohon = await h.selesai();
    kartu(pohon).props.onLapisan('hadir');
    h.render();
    pohon = await h.selesai();
    assert.equal(kartu(pohon).props.tanpaData, true);
    assert.equal(galatKartu(pohon), undefined);
    h.bongkar();
  });
});

describe('murid per halaman, tanpa N+1', () => {
  it('Lihat murid memuat satu halaman murid untuk kelas itu; Tampilkan lagi memuat halaman berikutnya; jumlah permintaan tidak naik menurut jumlah baris', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    kartu(pohon).props.onLapisan('hadir');
    h.render();
    pohon = await h.selesai();
    rincian(pohon).props.onLihatMurid(1);
    h.render();
    pohon = await h.selesai();
    assert.equal(rincian(pohon).props.tab, 'murid');
    assert.equal(rincian(pohon).props.kelasId, 1);
    assert.equal(kali(h, 'murid'), 1);
    assert.deepEqual(h.panggilan.find((p) => p.jenis === 'murid').params, {
      rincian: 'murid', kelas_id: 1, halaman: 1, per_halaman: 25,
    });
    assert.equal(rincian(pohon).props.murid.baris.length, 25);
    assert.equal(rincian(pohon).props.murid.total, 40);
    assert.equal(rincian(pohon).props.murid.adaLagi, true);
    rincian(pohon).props.murid.onLagi();
    h.render();
    pohon = await h.selesai();
    assert.equal(kali(h, 'murid'), 2);
    assert.equal(rincian(pohon).props.murid.baris.length, 40);
    assert.equal(rincian(pohon).props.murid.adaLagi, false);
    assert.equal(h.panggilan.length, 4 + 1 + 2, 'empat awal, satu kelas, dua halaman murid');
    h.bongkar();
  });

  it('saringan tingkat lalu kelas dipilih: rincian murid hanya membawa kelas_id; rekap kelas dan "Semua kelas" tetap membawa tingkat_id', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    kontrol(pohon).props.onTingkat(1);
    h.render();
    pohon = await h.selesai();
    rincian(pohon).props.onLihatMurid(1);
    h.render();
    pohon = await h.selesai();
    assert.deepEqual(h.panggilan.filter((p) => p.jenis === 'murid').at(-1).params, {
      rincian: 'murid', kelas_id: 1, halaman: 1, per_halaman: 25,
    });
    assert.deepEqual(h.panggilan.filter((p) => p.jenis === 'kelas').at(-1).params, { tingkat_id: 1, rincian: 'kelas' });
    rincian(pohon).props.onKelas(null);
    h.render();
    await h.selesai();
    assert.deepEqual(h.panggilan.filter((p) => p.jenis === 'murid').at(-1).params, {
      tingkat_id: 1, rincian: 'murid', halaman: 1, per_halaman: 25,
    });
    assert.equal(kali(h, 'murid'), 2);
    h.bongkar();
  });

  it('mengganti kelas mengulang dari halaman 1 untuk kelas baru; kelas yang sudah dibuka tidak diminta ulang', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    rincian(pohon).props.onLihatMurid(1);
    h.render();
    pohon = await h.selesai();
    rincian(pohon).props.onKelas(2);
    h.render();
    pohon = await h.selesai();
    assert.deepEqual(h.panggilan.filter((p) => p.jenis === 'murid').map((p) => [p.params.kelas_id, p.params.halaman]), [[1, 1], [2, 1]]);
    rincian(pohon).props.onKelas(1);
    h.render();
    await h.selesai();
    assert.equal(kali(h, 'murid'), 2);
    h.bongkar();
  });
});

describe('keadaan khusus', () => {
  it('kalender belum diatur (409 atau hari kosong): keadaan kosong, pemilih tingkat disembunyikan, tombol semester tetap', async () => {
    for (const harian of [() => galat(409, { kode: 'SEMESTER_BELUM_DIATUR' }), () => ({ data: { ...HARIAN, hari: [] } })]) {
      bersihkan();
      const h = pasang({ harian, pekan: () => ({ data: { ...PEKAN, pekan: [], bulan: [] } }) });
      const pohon = await h.selesai();
      assert.equal(kartu(pohon), undefined);
      assert.equal(kontrol(pohon).props.tanpaTingkat, true);
      assert.equal(galatKartu(pohon), undefined);
      h.bongkar();
    }
  });

  it('galat jaringan: kartu galat dengan coba lagi, tanpa pengulangan otomatis; coba lagi mengirim satu permintaan per sumber', async () => {
    let gagal = true;
    const h = pasang({ harian: () => (gagal ? new Error('putus') : { data: HARIAN }) });
    let pohon = await h.selesai();
    assert.equal(galatKartu(pohon).props.judul, 'Laporan kalender belum bisa dimuat');
    assert.match(galatKartu(pohon).props.pesan, /Sambungan ke data kalender terputus/);
    assert.equal(kali(h, 'harian'), 1);
    gagal = false;
    galatKartu(pohon).props.onUlang();
    h.render();
    pohon = await h.selesai();
    assert.equal(kali(h, 'harian'), 2);
    assert.ok(kartu(pohon));
    h.bongkar();
  });

  it('403 mengarahkan ke /forbidden', async () => {
    const h = pasang({ harian: () => galat(403, { kode: 'AKSES_DITOLAK' }) });
    await h.selesai();
    assert.deepEqual(h.navigasi.at(-1), ['/forbidden', { replace: true }]);
    h.bongkar();
  });

  it('429: pesan menghitung mundur dan permintaan lain ikut ditahan tanpa menyentuh server', async () => {
    let kini = Date.now();
    const jam = mock.method(Date, 'now', () => kini);
    try {
      const h = pasang({ harian: () => galat(429, { kode: 'BATAS_LAJU_DASHBOARD' }, { 'retry-after': '40' }) });
      let pohon = await h.selesai();
      assert.equal(galatKartu(pohon).props.pesan, 'Terlalu banyak permintaan. Coba lagi dalam 40 detik.');
      assert.equal(galatKartu(pohon).props.ulangDikunci, 40);
      kini += 41_000;
      pohon = h.render();
      assert.equal(galatKartu(pohon).props.pesan, 'Sudah boleh dicoba lagi. Tekan Coba lagi.');
      h.bongkar();
    } finally {
      jam.mock.restore();
    }
  });
});

describe('halaman kepala sekolah berdiri sendiri', () => {
  const baca = (jalur) => readFileSync(fileURLToPath(new URL(`../../../${jalur}`, import.meta.url)), 'utf8');

  it('halaman tidak lagi memakai pembungkus bersama dan tidak memanggil rute portal lain', () => {
    const isi = baca('views/apps/kepala-sekolah/LaporanKalenderPage.jsx');
    assert.doesNotMatch(isi, /HalamanLaporanKalender/);
    assert.doesNotMatch(isi, /admin-sekolah|waka-kurikulum|\/guru\//);
  });

  it('halaman admin tetap membungkus HalamanLaporanKalender, waka memakai sumber data perannya sendiri, dan komponen kepala sekolah tidak mengimpor modul bersama yang mengubahnya', () => {
    // Portal guru memakai susunan baru sendiri (laporanKalenderGuru.test.js), dengan halaman lama sebagai cadangan.
    const peran = { 'admin-sekolah': 'admin-sekolah' };
    Object.entries(peran).forEach(([folder, nilai]) => {
      const isi = baca(`views/apps/${folder}/LaporanKalenderPage.jsx`);
      assert.match(isi, /import HalamanLaporanKalender from 'src\/apps\/agenda-akademik\/HalamanLaporanKalender'/, folder);
      assert.ok(isi.includes(`<HalamanLaporanKalender peran="${nilai}" />`), folder);
    });
    // Portal Waka berdesain baru: halaman sendiri dengan fungsi ambil bersama yang sama untuk perannya.
    const waka = baca('views/apps/waka-kurikulum/LaporanKalenderPage.jsx');
    assert.match(waka, /const PERAN = 'waka-kurikulum';/);
    assert.match(waka, /from 'src\/apps\/agenda-akademik\/apiLaporanKalender'/);
    assert.match(waka, /useArahkanBilaTerlarang\(/);
    assert.doesNotMatch(waka, /HalamanLaporanKalender/);
    // Modul bersama hanya dibaca: kepala sekolah mengimpor fungsi ambil dan aturan murni, tidak menimpa apa pun di sana.
    const api = baca('apps/kepala-sekolah/apiLaporanKalender.js');
    assert.match(api, /from '\.\.\/agenda-akademik\/apiLaporanKalender\.js'/);
    assert.doesNotMatch(api, /agenda-akademik\/HalamanLaporanKalender/);
  });
});
