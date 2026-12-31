// Laporan Kalender portal guru (susunan sama dengan kepala sekolah): kueri hanya rute /guru, tanpa N+1, bagian kehadiran hanya untuk
// wali kelas, rentang tanggal realisasi tetap ada, dan jalur ke halaman lama bila rute belum ada atau guru tanpa jadwal mengajar.
// QueryClient dan QueryObserver NYATA dengan klien HTTP tiruan; anak tidak dijalankan. Uji terakhir menjaga layar kepala sekolah.
import {
  after, before, beforeEach, describe, it,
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
      halaman: 'src/views/apps/guru-sekolah/LaporanKalenderPage.jsx',
      kartu: 'src/apps/kepala-sekolah/laporan/kalender/KartuKalender.jsx',
      rincian: 'src/apps/kepala-sekolah/laporan/kalender/RincianKalender.jsx',
      tabel: 'src/apps/kepala-sekolah/laporan/kalender/TabelKalender.jsx',
      catatan: 'src/apps/kepala-sekolah/laporan/kalender/CatatanKalender.jsx',
      aturan: 'src/apps/kepala-sekolah/aturanLaporanKalender.js',
      kunci: 'src/utils/hasilTidakPasti.js',
      tenggat: 'src/apps/kepala-sekolah/tenggat.js',
    },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };' } },
  );
});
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
const TINGKAT = { data: [{ id: 7, nama: 'VII' }, { id: 8, nama: 'VIII' }] };
const WALI = { kelas_id: 71, nama_kelas: 'VII A', tingkat_id: 7, tingkat: 'VII' };
const hari = (tanggal, ekstra = {}) => ({
  tanggal, hari_ke: 2, pekan_ke: 1, status: 'TATAP_MUKA', agenda: [], kehadiran: null, realisasi: null, sebagian_kelas_masuk: false, ...ekstra,
});
const harian = (wali) => ({
  semester: { id: 'S1', semester: 'ganjil', tahun_ajaran: '2026/2027', tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19', aktif: true },
  arsip: false,
  belum_mulai: false,
  zona: 'Asia/Jakarta',
  hari_ini: '2026-12-16',
  kelas_wali: wali,
  dari: '2026-07-13',
  sampai: '2026-12-19',
  peringatan: [],
  hari: [hari('2026-12-01', {
    kehadiran: wali ? { hari_wajib: 32, hadir: 30, persen: 93.75 } : null,
    realisasi: { jp_jatuh_tempo: 4, jp_terealisasi: 3, persen: 75 },
  })],
  pola_hari: [],
  hari_terendah: { kehadiran: null, realisasi: null },
  agenda_mendatang: [],
});
const PEKAN = {
  peringatan: [],
  pekan: [{ mulai: '2026-11-30', selesai: '2026-12-06', dari: '2026-11-30', sampai: '2026-12-06', bulan: '2026-12', efektif: true, nomor_pekan_efektif: 1, hari_efektif: 5, penggunaan: 'TATAP_MUKA', keterangan: [], status: 'LEWAT' }],
  bulan: [{ bulan: '2026-12', jumlah_pekan: 1, pekan_efektif: 1, pekan_tidak_efektif: 0, pekan_tatap_muka: 1, hari_efektif: 5 }],
  total: { pekan: 3, pekan_efektif: 2, pekan_tidak_efektif: 1, pekan_tatap_muka: 1, hari_efektif: 10, penggunaan: { UJIAN_AKHIR: 1, KEGIATAN: 0 } },
};
const REALISASI = {
  peringatan: [],
  total: { jp_terjadwal: 60, jp_jatuh_tempo: 40, jp_terealisasi: 30, persen_terealisasi: 75 },
  data: [{ pegawai_id: 5, nama_guru: 'Guru Sendiri', mapel_id: 1, nama_mapel: 'Matematika', kelas_id: 71, nama_kelas: 'VII A', jp_terjadwal: 6, jp_jatuh_tempo: 4, jp_terealisasi: 3, persen_terealisasi: 75 }],
};
const BARIS_KELAS = { kelas_id: 71, nama_kelas: 'VII A', tingkat: 'VII', jumlah_siswa: 32, hari_wajib: 100, hadir: 90, terlambat: 2, izin: 3, sakit: 2, alpa: 3, lainnya: 1, tanpa_catatan: 1, persen_hadir: 90 };
const kehadiran = (murid) => ({
  peringatan: [],
  total: { jumlah_siswa: 32, hari_wajib: 100, hadir: 90, terlambat: 2, izin: 3, sakit: 2, alpa: 3, persen_hadir: 90 },
  hari_sekolah: 46,
  kelas: [BARIS_KELAS],
  kelas_wali: WALI,
  ...(murid ? { murid } : {}),
});
const halamanMurid = (halaman, jumlah) => ({
  halaman, per_halaman: 25, total_data: 32,
  data: Array.from({ length: jumlah }, (_x, i) => ({
    siswa_id: `m${halaman}-${i}`, nama: `Murid ${halaman}-${i}`, nama_kelas: 'VII A', hari_wajib: 4, hadir: 3, terlambat: 0, izin: 0, sakit: 0, alpa: 1, lainnya: 0, tanpa_catatan: 0, persen_hadir: 75,
  })),
});
const galat = (status, data, headers = {}) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });

function pasang(jawaban = {}, { wali = WALI } = {}) {
  const panggilan = [];
  const asli = {
    semester: () => ({ data: SEMESTER }),
    tingkat: () => ({ data: TINGKAT }),
    harian: () => ({ data: harian(wali) }),
    pekan: () => ({ data: PEKAN }),
    realisasi: () => ({ data: REALISASI }),
    kelas: () => ({ data: kehadiran() }),
    murid: (p) => ({ data: kehadiran(halamanMurid(p.halaman, p.halaman === 1 ? 25 : 7)) }),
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
  let urutRealisasi = 0;
  globalThis.__uji = {
    queryClient: klien,
    state: { user: { userId: 7, timezone_sekolah: 'Asia/Jakarta' } },
    location: { pathname: '/dashboard/guru-sekolah/laporan-kalender', search: '' },
    navigate: (...a) => navigasi.push(a),
    useQuery: (opsiAsli) => {
      const opsi = { ...opsiAsli, gcTime: Infinity };
      const k = opsi.queryKey;
      // Realisasi punya dua pengamat di halaman: seluruh semester dan rentang tanggal (urutan hook dalam satu render).
      let nama = k[3];
      if (nama === 'kehadiran') nama = `kehadiran-${k[6]}`;
      if (nama === 'realisasi') { nama = `realisasi-${urutRealisasi % 2}`; urutRealisasi += 1; }
      if (!pengamat.has(nama)) {
        const p = new QueryObserver(klien, opsi);
        p.subscribe(() => {});
        pengamat.set(nama, p);
      } else pengamat.get(nama).setOptions(opsi);
      return pengamat.get(nama).getCurrentResult();
    },
  };
  const r = renderDangkal(m.halaman.default);
  const tunggu = async () => {
    for (let i = 0; i < 400 && klien.isFetching() > 0; i += 1) await new Promise((res) => { setTimeout(res, 5); });
    await new Promise((res) => { setTimeout(res, 10); });
  };
  const selesai = async () => {
    await tunggu();
    r.render();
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
const lama = (p) => satu(p, 'HalamanLaporanKalender');
const kali = (h, jenis) => h.panggilan.filter((p) => p.jenis === jenis).length;
const ids = (daftar) => daftar.map((x) => x.id);

/** Jalankan aksi lalu tunggu muatannya selesai. */
const aksi = async (h, fn) => { fn(); h.render(); return h.selesai(); };

describe('membuka halaman', () => {
  it('empat GET rute guru; tidak ada realisasi, kehadiran, atau rute portal lain', async () => {
    const h = pasang();
    const pohon = await h.selesai();
    assert.deepEqual(h.panggilan.map((p) => p.jenis).sort(), ['harian', 'pekan', 'semester', 'tingkat']);
    assert.ok(h.panggilan.every((p) => p.jalur.startsWith('/api/v1/guru/')), 'semua rute guru');
    assert.deepEqual(h.panggilan.find((p) => p.jenis === 'harian').params, {});
    assert.equal(kontrol(pohon).props.semester.id, 'S1');
    assert.equal(kartu(pohon).props.lapisan, 'efektif');
    assert.equal(rincian(pohon).props.tab, 'bulan');
    assert.equal(lama(pohon), undefined);
    h.bongkar();
  });

  it('wali kelas: lapisan dan tab kehadiran ada, angkanya diberi nama kelas (bukan tingkat)', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    assert.deepEqual(ids(kartu(pohon).props.pilihanLapisan), ['efektif', 'hadir', 'meng']);
    assert.match(kartu(pohon).props.pilihanLapisan[1].label, /VII A/);
    assert.deepEqual(ids(rincian(pohon).props.daftarTab), ['bulan', 'pekan', 'meng', 'kelas', 'murid']);
    assert.equal(kartu(pohon).props.sebutanMurid, 'murid VII A');
    assert.equal(rincian(pohon).props.kelasTetap, 'VII A');
    assert.equal(rincian(pohon).props.kolomLengkap, true);
    pohon = await aksi(h, () => kartu(pohon).props.onLapisan('hadir'));
    assert.equal(kali(h, 'kelas'), 1);
    assert.deepEqual(h.panggilan.find((p) => p.jenis === 'kelas').params, { rincian: 'kelas' });
    const bantu = kartu(pohon).props.tile.daftar.map((t) => t.bantu).join(' | ');
    assert.match(bantu, /VII A/);
    assert.doesNotMatch(bantu, /tingkat/);
    const baris = rincian(pohon).props.kelas.baris[0];
    assert.deepEqual([baris.lainnya, baris.tanpaCatatan], [1, 1], 'kolom lama tetap ada');
    h.bongkar();
  });

  it('bukan wali: tanpa lapisan, tab, dan permintaan kehadiran; bagian lain tetap', async () => {
    const h = pasang({}, { wali: null });
    let pohon = await h.selesai();
    assert.deepEqual(ids(kartu(pohon).props.pilihanLapisan), ['efektif', 'meng']);
    assert.deepEqual(ids(rincian(pohon).props.daftarTab), ['bulan', 'pekan', 'meng']);
    pohon = await aksi(h, () => kartu(pohon).props.onLapisan('meng'));
    assert.equal(kali(h, 'kelas') + kali(h, 'murid'), 0);
    assert.equal(kali(h, 'realisasi'), 1);
    assert.equal(catatan(pohon).props.namaData, 'realisasi');
    h.bongkar();
  });

  it('403 BUKAN_WALI_KELAS dari kehadiran-semester menyembunyikan kehadiran tanpa galat', async () => {
    const h = pasang({ kelas: () => galat(403, { kode: 'BUKAN_WALI_KELAS' }) });
    let pohon = await h.selesai();
    pohon = await aksi(h, () => kartu(pohon).props.onLapisan('hadir'));
    assert.deepEqual(ids(kartu(pohon).props.pilihanLapisan), ['efektif', 'meng']);
    assert.equal(kartu(pohon).props.lapisan, 'efektif');
    assert.equal(rincian(pohon).props.tab, 'bulan');
    assert.deepEqual(ids(rincian(pohon).props.daftarTab), ['bulan', 'pekan', 'meng']);
    assert.equal(satu(pohon, 'GalatKp'), undefined);
    assert.equal(kali(h, 'kelas'), 1);
    assert.equal(h.navigasi.length, 0, 'guru tidak dialihkan');
    h.bongkar();
  });
});

describe('isi bagian guru', () => {
  it('realisasi hanya baris miliknya, tanpa kolom nama guru, dengan judul yang tidak menyesatkan', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    assert.equal(rincian(pohon).props.daftarTab.find((t) => t.id === 'meng').label, 'Realisasi mengajar saya');
    pohon = await aksi(h, () => rincian(pohon).props.onTab('meng'));
    assert.equal(rincian(pohon).props.tanpaNamaGuru, true);
    assert.equal(rincian(pohon).props.guru.baris.length, 1);
    assert.equal(kali(h, 'realisasi'), 1);
    h.bongkar();
  });

  it('rentang tanggal realisasi dari halaman lama tetap ada: satu permintaan per rentang', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    pohon = await aksi(h, () => rincian(pohon).props.onTab('meng'));
    const saring = () => rincian(pohon).props.atasGuru;
    assert.ok(saring(), 'isian rentang dipasang di tab realisasi');
    pohon = await aksi(h, () => saring().props.onUbah({ dari: '2026-12-01', sampai: '2026-12-05' }));
    assert.deepEqual(h.panggilan.filter((p) => p.jenis === 'realisasi').at(-1).params, { dari: '2026-12-01', sampai: '2026-12-05' });
    assert.equal(kali(h, 'realisasi'), 2);
    assert.equal(saring().props.total.jp_terjadwal, 60);
    pohon = await aksi(h, () => saring().props.onUbah({ dari: '', sampai: '' }));
    assert.equal(saring().props.total, null);
    assert.equal(kali(h, 'realisasi'), 2);
    h.bongkar();
  });

  it('cari pada realisasi saya tidak mencocokkan nama guru yang kolomnya disembunyikan', async () => {
    const baris = (mapelId, mapel, kelas) => ({
      ...REALISASI.data[0], nama_guru: 'Budi Santoso', mapel_id: mapelId, nama_mapel: mapel, nama_kelas: kelas,
    });
    const h = pasang({ realisasi: () => ({ data: { ...REALISASI, data: [baris(1, 'Matematika', 'VII A'), baris(2, 'IPA', 'VII B')] } }) });
    let pohon = await h.selesai();
    pohon = await aksi(h, () => rincian(pohon).props.onTab('meng'));
    // Panel pencarian anak komponen rincian: dijalankan sendiri dengan props dari halaman.
    const isiRincian = renderDangkal(rincian(pohon).type, rincian(pohon).props).render();
    const elemen = satu(isiRincian, 'PanelGuru');
    const panel = renderDangkal(elemen.type, elemen.props);
    const cari = (q) => {
      satu(panel.render(), 'KotakCari').props.onUbah(q);
      return (satu(panel.render(), 'TabelGuru')?.props.baris ?? []).map((b) => b.mapel);
    };
    assert.deepEqual(cari('bud'), []);
    assert.deepEqual(cari('ipa'), ['IPA']);
    assert.deepEqual(cari('vii a'), ['Matematika']);
    h.bongkar();
  });

  it('memilih ulang semester yang sedang terbuka tidak membuang rentang yang tampil di isian', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    pohon = await aksi(h, () => rincian(pohon).props.onTab('meng'));
    const saring = () => rincian(pohon).props.atasGuru;
    const RENTANG = { dari: '2026-12-01', sampai: '2026-12-05' };
    pohon = await aksi(h, () => saring().props.onUbah(RENTANG));
    const kunciIsian = saring().key;
    pohon = await aksi(h, () => kontrol(pohon).props.onSemester('S1'));
    // Isian hanya kosong bila dipasang ulang; kunci sama berarti rentang yang diterapkan harus tetap.
    assert.equal(saring().key, kunciIsian);
    assert.deepEqual(saring().props.rentang, RENTANG);
    assert.equal(saring().props.total.jp_terjadwal, 60);
    // Pindah ke semester lain tetap mengosongkannya.
    pohon = await aksi(h, () => kontrol(pohon).props.onSemester('S2'));
    pohon = await aksi(h, () => kontrol(pohon).props.onSemester('S1'));
    assert.deepEqual(saring().props.rentang, { dari: '', sampai: '' });
    h.bongkar();
  });

  it('murid per halaman; halaman pertama tidak hilang dan tidak diminta ulang saat memuat lanjutan', async () => {
    const h = pasang();
    let pohon = await h.selesai();
    pohon = await aksi(h, () => rincian(pohon).props.onLihatMurid(71));
    assert.equal(rincian(pohon).props.tab, 'murid');
    assert.equal(rincian(pohon).props.murid.baris.length, 25);
    assert.equal(rincian(pohon).props.murid.total, 32);
    assert.deepEqual(h.panggilan.find((p) => p.jenis === 'murid').params, { rincian: 'murid', halaman: 1, per_halaman: 25 });
    pohon = await aksi(h, () => rincian(pohon).props.murid.onLagi());
    assert.equal(rincian(pohon).props.murid.baris.length, 32);
    assert.equal(rincian(pohon).props.murid.adaLagi, false);
    assert.equal(kali(h, 'murid'), 2);
    h.bongkar();
  });

  it('daftar pekan menyebut pemakaian pekan seperti halaman lama', async () => {
    const h = pasang();
    const pohon = await h.selesai();
    assert.equal(rincian(pohon).props.catatanPekan, 'Dipakai untuk: Ujian akhir 1 pekan.');
    h.bongkar();
  });

  it('tingkat di luar kelas wali: kalender kehadiran menjelaskan, rekap kelas tetap tampil', async () => {
    const tanpa = { ...harian(WALI), hari: [hari('2026-12-01')] };
    const h = pasang({ harian: (p) => ({ data: p.tingkat_id === 8 ? tanpa : harian(WALI) }) });
    let pohon = await h.selesai();
    pohon = await aksi(h, () => kontrol(pohon).props.onTingkat(8));
    pohon = await aksi(h, () => kartu(pohon).props.onLapisan('hadir'));
    assert.equal(kartu(pohon).props.tanpaData, true);
    assert.match(teksPohon(kartu(pohon).props.kosong) + JSON.stringify(kartu(pohon).props.kosong.props), /VII A/);
    assert.equal(rincian(pohon).props.kelas.tanpaData, false);
    assert.equal(rincian(pohon).props.kelas.baris.length, 1);
    assert.equal(h.panggilan.filter((p) => p.jenis === 'kelas').every((p) => !('tingkat_id' in p.params)), true);
    h.bongkar();
  });
});

describe('jalur ke halaman lama dan galat', () => {
  it('server tanpa rute kalender-harian (404 tanpa kode): halaman guru yang lama', async () => {
    const h = pasang({ harian: () => galat(404, { error: 'Endpoint not found' }) });
    const pohon = await h.selesai();
    assert.equal(lama(pohon).props.peran, 'guru');
    assert.equal(kartu(pohon), undefined);
    assert.equal(kali(h, 'harian'), 1, 'tidak diulang terus');
    h.bongkar();
  });

  it('404 DATA_TIDAK_DITEMUKAN bukan jalur halaman lama', async () => {
    const h = pasang({ harian: () => galat(404, { kode: 'DATA_TIDAK_DITEMUKAN' }) });
    const pohon = await h.selesai();
    assert.equal(lama(pohon), undefined);
    assert.ok(satu(pohon, 'GalatKp'));
    h.bongkar();
  });

  it('403 (wali kelas tanpa jadwal mengajar): halaman lama, yang masih membuka kehadiran kelasnya; tidak dialihkan', async () => {
    const tolak = () => galat(403, { kode: 'AKSES_DITOLAK' });
    const h = pasang({ harian: tolak, pekan: tolak, semester: tolak, tingkat: tolak });
    const pohon = await h.selesai();
    assert.equal(lama(pohon).props.peran, 'guru');
    assert.equal(h.navigasi.length, 0);
    h.bongkar();
  });

  it('503 menampilkan kartu galat dengan coba lagi; 429 menghitung mundur', async () => {
    const h = pasang({ harian: () => galat(503, { kode: 'LAYANAN_SEMENTARA' }) });
    let pohon = await h.selesai();
    assert.ok(satu(pohon, 'GalatKp').props.onUlang);
    h.bongkar();
    bersihkan();
    const b = pasang({ harian: () => galat(429, { kode: 'TERLALU_BANYAK_PERMINTAAN' }, { 'retry-after': '40' }) });
    pohon = await b.selesai();
    assert.match(satu(pohon, 'GalatKp').props.pesan, /Coba lagi dalam/);
    b.bongkar();
  });

  it('daftar semester gagal sementara: keterangan dan coba lagi, kalender tetap tampil', async () => {
    const h = pasang({ semester: () => galat(503, { kode: 'LAYANAN_SEMENTARA' }) });
    const pohon = await h.selesai();
    assert.ok(kartu(pohon));
    assert.match(teksPohon(pohon), /Daftar semester belum dapat dimuat/);
    h.bongkar();
  });
});

describe('layar kepala sekolah tidak berubah', () => {
  const tanpaOpsi = (nama, props) => renderDangkal(m[nama].default, props).render();
  const f = () => {};

  it('tanpa opsi baru, komponen memakai judul, tab, lapisan, dan kolom lama', () => {
    const kosongSumber = {
      memuat: false, galat: '', tanpaData: false, baris: [],
    };
    const r = tanpaOpsi('rincian', {
      tab: 'bulan', onTab: f, bulan: [], pekan: [], guru: kosongSumber, kelas: kosongSumber, murid: kosongSumber, kelasId: null, onKelas: f, onLihatMurid: f,
    });
    assert.deepEqual(cariSemua(r, (el) => el.props?.role === 'tab').map(teksPohon), m.aturan.RINCIAN.map((x) => x.label));
    const k = tanpaOpsi('kartu', {
      semester: {}, kalender: {}, kolom: [], lapisan: 'efektif', tampilan: 'kal', terpilih: '', tile: { daftar: [] }, pola: {}, tanpaData: false, onLapisan: f, onTampilan: f, onPilihHari: f,
    });
    assert.equal(cariSemua(k, (_el, n) => n === 'Kelompok')[1].props.pilihan, m.aturan.LAPISAN);
    const guru = renderDangkal(m.tabel.TabelGuru, { baris: [] }).render();
    assert.match(teksPohon(guru), /^Rincian per guru, mata pelajaran, dan kelasGuruMata pelajaranKelas/);
    const kelas = renderDangkal(m.tabel.TabelKelas, { baris: [], onLihat: f }).render();
    assert.doesNotMatch(teksPohon(kelas), /Tanpa catatan/);
    assert.match(teksPohon(tanpaOpsi('catatan', { namaTingkat: null, berjalan: true, hariIni: '2026-12-16', peringatan: [] })), /Data realisasi dan kehadiran dihitung sampai/);
  });

  it('pencarian realisasi kepala sekolah tetap mencocokkan nama guru', () => {
    const baris = [{ guru: 'Budi Santoso', mapel: 'Matematika', kelas: 'VII A', persen: 90 }];
    assert.equal(m.aturan.saringBarisGuru(baris, { q: 'bud', rendah: false }).length, 1);
    assert.equal(m.aturan.saringBarisGuru(baris, { q: 'bud', rendah: false, tanpaGuru: true }).length, 0);
  });

  it('halaman kepala sekolah tidak memberi opsi guru dan tidak memanggil rute lain', () => {
    const isi = readFileSync(fileURLToPath(new URL('../kepala-sekolah/LaporanKalenderPage.jsx', import.meta.url)), 'utf8');
    assert.doesNotMatch(isi, /pilihanLapisan|daftarTab|tanpaNamaGuru|kelasTetap|kolomLengkap|sebutanMurid|atasGuru|\/guru\//);
  });

  it('halaman guru tidak memanggil rute kepala sekolah', () => {
    const isi = readFileSync(fileURLToPath(new URL('../../../apps/guru-sekolah/laporan/apiLaporanGuru.js', import.meta.url)), 'utf8');
    assert.doesNotMatch(isi, /api\/v1\/kepala-sekolah/);
  });
});
