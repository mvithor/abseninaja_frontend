// Halaman Jadwal Orang Tua: penyusunan sepekan, dan sambungan halaman NYATA dengan jawaban server tiruan (permintaan per anak
// terpilih, data anak lain tidak ditampilkan, jumlah permintaan tidak mengikuti jumlah pelajaran).
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const TIRUAN_HTTP = `
export default { get: (url, opsi = {}) => { globalThis.__panggilan.push({ url, params: opsi.params, headers: opsi.headers }); return new Promise(() => {}); } };
export const masukMobile = async () => {}; export const keluarMobile = async () => {}; export const siapkanSesiPemantauan = async () => {};
`;

let m;
let d;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/wali/JadwalWali.jsx',
    data: 'src/apps/wali/jadwal/dataJadwal.js',
    menu: 'src/layouts/wali/useMenuWali.js',
    config: 'src/components/wali-mobile/mobileConfig.js',
  }, {
    tiruan: {
      'utils/axiosInstance$': TIRUAN_HTTP,
      'apiMobile$': TIRUAN_HTTP,
      'sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', timeZone: 'Asia/Jakarta', userId: 7 }); export const potretSesiMobile = () => null;",
    },
  });
  d = m.data;
});

const p = (id, mulai, selesai, lain = {}) => ({ id, mata_pelajaran: `Mapel ${id}`, jam_mulai: mulai, jam_selesai: selesai, kategori: 'KBM', ...lain });

describe('data jadwal', () => {
  it('pekan berjalan; pekan depan bila semua hari belajar sudah lewat', () => {
    const rabu = d.susunPekan('2026-12-23', ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);
    assert.equal(rabu.depan, false);
    assert.deepEqual(rabu.hari.map((h) => h.iso), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
    const sabtu = d.susunPekan('2026-12-26', ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);
    assert.equal(sabtu.depan, true);
    assert.equal(sabtu.hari[0].iso, '2026-12-28');
    assert.equal(d.susunPekan('2026-12-26', ['Senin', 'Sabtu']).depan, false);
    assert.equal(d.susunPekan('2026-12-23', undefined).hari.length, 5);
    assert.equal(d.rentangTanggal('2026-12-28', '2027-01-01'), '28 Des – 1 Jan 2027');
  });

  it('hari ini: urut jam, status hanya dari absensi mapel, halangan dan jam rangkap tetap tampil', () => {
    const hasil = d.pelajaranHariIni({ jadwal: [
      p(2, '08:30', '10:00', { nama_guru: 'Guru B', block_size: 2, status_kehadiran_siswa: 'Izin', status_kehadiran_source: 'GLOBAL' }),
      p(1, '07:00', '08:30', { status_kehadiran_siswa: 'Hadir', status_kehadiran_source: 'MAPEL', blocked_by_perizinan: true }),
    ] });
    assert.deepEqual(hasil.map((x) => [x.id, x.rentang, x.status]), [[1, '07.00 – 08.30', 'Hadir'], [2, '08.30 – 10.00', null]]);
    assert.equal(hasil[0].halangan, 'Guru berhalangan hadir');
    assert.equal(hasil[1].guru, 'Guru B · 2 jam pelajaran');
  });

  it('grid: jeda yang tidak bertumpuk dibentang selebar grid; pelajaran panjang membentang baris', () => {
    const hari = [
      { pelajaran: d.pelajaranHariIni({ jadwal: [
        p(1, '07:00', '08:00'), p(2, '08:00', '09:00'), p(9, '10:00', '10:15', { kategori: 'Istirahat' }), p(3, '10:15', '11:00'),
      ] }) },
      { pelajaran: d.pelajaranHariIni({ jadwal: [p(4, '07:00', '09:00')] }) },
    ];
    const { baris, sel } = d.susunGrid(hari);
    assert.deepEqual(baris.map((b) => b.jeda !== null), [false, false, true, false]);
    assert.deepEqual(sel[0].map((s) => [s.baris, s.rentang, s.isi.length]), [[0, 1, 1], [1, 1, 1], [3, 1, 1]]);
    assert.deepEqual(sel[1].map((s) => [s.baris, s.rentang, s.isi.length]), [[0, 2, 1], [3, 1, 0]]);
  });

  it('grid: jam yang bertumpuk menjadi satu sel berisi semua pelajarannya', () => {
    const { sel } = d.susunGrid([{ pelajaran: d.pelajaranHariIni({ jadwal: [p(1, '07:00', '09:00'), p(2, '08:00', '09:00')] }) }]);
    assert.deepEqual(sel[0].map((s) => s.isi.length), [2]);
  });

  it('absensi harian pada jadwal hari ini', () => {
    const entri = (g) => ({ jadwal: [p(1, '07:00', '08:00', { absensi_global: g })] });
    assert.deepEqual(d.absensiHariIni(entri({ label: 'Masuk', jam_masuk: '06:48' })), { kode: 'hadir', teks: 'Masuk 06.48' });
    assert.deepEqual(d.absensiHariIni(entri({ label: 'Pulang', jam_masuk: '06:48', jam_pulang: '14:05' })), { kode: 'hadir', teks: 'Pulang 14.05' });
    assert.deepEqual(d.absensiHariIni(entri({ label: 'Sakit' })), { kode: 'sakit', teks: 'Sakit' });
    assert.equal(d.absensiHariIni(entri({ label: 'Belum Absen' })), null);
  });

  it('ekskul: hanya milik anak terpilih, tanggal berikutnya dihitung dari hari rutin', () => {
    const respons = { anak: [{ siswa: { id: 'r' }, terdaftar: true, ekskul: { id: 1, nama_ekskul: 'Pramuka' }, jadwal: [{ hari: 'Jumat', jam_mulai: '15:30', jam_selesai: '17:00' }], pembina: ['Kak Uji'] }] };
    const e = d.ekskulAnak(respons, 'r', '2026-12-23');
    assert.equal(e.berikutnya, '2026-12-25');
    assert.equal(e.jadwal[0].jam, '15.30 – 17.00');
    assert.equal(d.ekskulAnak(respons, 's', '2026-12-23'), null);
    assert.deepEqual(d.ekskulAnak({ anak: [{ siswa: { id: 's' }, terdaftar: false }] }, 's', '2026-12-23'), { ikut: false });
  });
});

// Hari tetap (bukan tanggal hari ini) tidak bisa dipaksakan ke halaman; jawaban tiruan menyesuaikan tanggal yang diminta.
const isiCache = ({ n = 2, pemilik = 's', tipeHari = 'Reguler' } = {}) => ({
  'wali-mobile/beranda/nama-anak': { data: [{ siswa_id: 'r', nama_siswa: 'Rani Putri' }, { siswa_id: 's', nama_siswa: 'Sena Putra' }] },
  'wali-mobile/beranda/status-hari-ini': { anak: [{ siswa_id: 's', kelas: 'Kelas 4A' }] },
  'wali-mobile/beranda/jadwal': { anak: ['r', 's'].map((id) => ({
    siswa: { id }, tipeHari, jadwal: Array.from({ length: n }, (_, i) => p(i + 1, `${String(7 + (i % 10)).padStart(2, '0')}:00`, `${String(8 + (i % 10)).padStart(2, '0')}:00`, { mata_pelajaran: `Hari ini ${id}` })),
  })) },
  'wali-mobile/halaman/hari-aktif': { data: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map((nama_hari, i) => ({ id: i, nama_hari })) },
  'wali-mobile/halaman/jadwal-tanggal': {
    siswa: { id: pemilik }, tipeHari: 'Reguler', data: [{ id: 1, nama_mapel: `Pekan ${pemilik}`, jam_mulai: '07:00', jam_selesai: '08:00' }],
  },
  'wali-mobile/halaman/ekskul': { anak: [{ siswa: { id: 's' }, terdaftar: true, ekskul: { id: 1, nama_ekskul: 'Pramuka Uji' }, jadwal: [], pembina: [] }] },
});

const siapkan = (cache, cari = 'anak=s') => {
  globalThis.__panggilan = [];
  globalThis.__uji = {
    state: { user: { role: 'wali siswa' } },
    searchParams: [new URLSearchParams(cari), () => {}],
    useQuery: (opsi) => {
      if (opsi.enabled !== false) opsi.queryFn({});
      const teks = opsi.queryKey.join('/');
      const nama = Object.keys(cache).find((k) => teks === k || teks.startsWith(`${k}/`));
      const data = nama ? cache[nama] : undefined;
      return { data, isPending: data === undefined, isError: false, refetch: () => {} };
    },
  };
};

const teksHalaman = () => {
  const teks = [];
  const telusuri = (komponen, props) => {
    const pohon = renderDangkal(komponen, props).render();
    const kumpul = (nilai) => {
      if (Array.isArray(nilai)) { nilai.forEach(kumpul); return; }
      if (typeof nilai === 'string' || typeof nilai === 'number') teks.push(String(nilai));
      else if (nilai?.$$typeof) Object.values(nilai.props).forEach(kumpul);
    };
    kumpul(pohon);
    cariSemua(pohon, (el) => typeof el.type === 'function' && !el.type.prototype?.isReactComponent)
      .forEach((el) => telusuri(el.type, el.props));
  };
  telusuri(m.halaman.default, {});
  return teks.join(' | ');
};

const perTanggal = () => globalThis.__panggilan.filter((x) => x.url.endsWith('/jadwal-lengkap/all-jadwal'));

describe('halaman jadwal', () => {
  it('menampilkan sepekan anak terpilih; hari lain diminta per tanggal dengan siswa_id dan header', () => {
    siapkan(isiCache());
    const teks = teksHalaman();
    assert.match(teks, /Hari ini s/);
    assert.match(teks, /Pekan s/);
    assert.doesNotMatch(teks, /Hari ini r/);
    const hariIni = m.config.tanggalHariIni('Asia/Jakarta');
    const tanggal = perTanggal().map((x) => x.params.date);
    assert.equal(new Set(tanggal).size, 6);
    assert.ok(!tanggal.includes(hariIni));
    assert.ok(perTanggal().every((x) => x.params.siswa_id === 's' && x.headers['X-Client-Features'] === 'wali-pilih-anak-v1'));
  });

  it('jawaban sepekan milik anak lain tidak ditampilkan', () => {
    siapkan(isiCache({ pemilik: 'r' }));
    const teks = teksHalaman();
    assert.doesNotMatch(teks, /Pekan r/);
    assert.match(teks, /Jadwal sepekan untuk Sena belum bisa ditampilkan/);
    assert.match(teks, /Hari ini s/);
  });

  it('"hari ini" mengikuti zona sekolah anak terpilih, bukan zona sekolah akun', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-23T15:30:00Z') });
    const cache = isiCache();
    cache['wali-mobile/beranda/nama-anak'].data[1].timezone_sekolah = 'Asia/Jayapura';
    const hariIni = () => {
      const [isi] = cariSemua(renderDangkal(m.halaman.default).render(), (_el, n) => n === 'Isi');
      return isi.props.hariIni;
    };
    siapkan(cache);
    assert.equal(hariIni(), '2026-12-24');
    siapkan(cache, 'anak=r');
    assert.equal(hariIni(), '2026-12-23');
  });

  it('jumlah permintaan tidak mengikuti jumlah pelajaran', () => {
    const jalankan = (n) => {
      siapkan(isiCache({ n }));
      teksHalaman();
      return globalThis.__panggilan.map((x) => `${x.url} ${x.params?.date ?? ''}`).sort();
    };
    assert.deepEqual(jalankan(40), jalankan(2));
  });

  it('tab ekskul memuat ekskul anak terpilih saja, tanpa permintaan jadwal pelajaran', () => {
    siapkan(isiCache(), 'anak=s&tab=ekskul');
    const teks = teksHalaman();
    assert.match(teks, /Jadwal ekskul/);
    assert.match(teks, /Pramuka Uji/);
    assert.equal(perTanggal().length, 0);
    const minta = globalThis.__panggilan.filter((x) => x.url.endsWith('/ekskul-anak'));
    assert.ok(minta.length > 0 && minta.every((x) => x.params.siswa_id === 's'));
  });
});

// ─── Ujian dan Piket ─────────────────────────────────────────────────────────

const FITUR = ['wali-pilih-anak-v1', 'wali-ujian-v1', 'wali-piket-v1'];
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const geser = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const hariKini = () => m.config.tanggalHariIni('Asia/Jakarta');
const namaDari = (iso) => NAMA_HARI[new Date(`${iso}T00:00:00Z`).getUTCDay()];

const ujian = (id, judul, mulai, lain = {}) => ({ id, judul, jenis: 'ASESMEN_SUMATIF', tanggal_mulai: mulai, tanggal_selesai: mulai, perkiraan: false, ...lain });

const cacheBaru = ({ fitur = FITUR, pemilik = 's', daftarUjian, hariAnak = [12], perHari } = {}) => {
  const cache = isiCache();
  cache['wali-mobile/beranda/nama-anak'].meta = { fitur };
  cache['wali-mobile/halaman/ujian'] = {
    siswa: { id: pemilik },
    semester: { id: 1, nama: 'Ganjil' },
    ujian: daftarUjian ?? [
      ujian(1, `Sumatif ${pemilik}`, geser(hariKini(), 3), { perkiraan: true }),
      ujian(2, `Lampau ${pemilik}`, geser(hariKini(), -20)),
    ],
  };
  cache['wali-mobile/halaman/piket-kelas'] = {
    siswa: { id: pemilik },
    kelas: { id: 4, nama: 'Kelas 4A' },
    hari_anak: hariAnak,
    per_hari: perHari ?? [
      { hari_id: 11, nama_hari: 'Senin', anggota: [{ nama: `Teman ${pemilik}` }] },
      { hari_id: 12, nama_hari: namaDari(geser(hariKini(), 1)), anggota: [{ nama: 'Sena Putra' }, { nama: `Kawan ${pemilik}` }] },
    ],
  };
  return cache;
};

const minta = (ekor) => globalThis.__panggilan.filter((x) => x.url.endsWith(ekor));
const rutebaru = () => [...minta('/ujian'), ...minta('/piket-kelas')];
const anakMenu = () => {
  let menu;
  renderDangkal(() => { menu = m.menu.useMenuWali(); return null; });
  return menu.find((x) => x.id === 'wali-jadwal').children.map((x) => x.title);
};

describe('data ujian dan piket', () => {
  it('ujian dibagi akan datang dan sudah lewat, urut; jawaban anak lain atau tanpa gema ditolak', async () => {
    const u = await muatModulUji({ u: 'src/apps/wali/jadwal/dataUjianPiket.js' });
    const d2 = u.u;
    const jawab = { siswa: { id: 's' }, ujian: [
      ujian(3, 'C', '2027-01-20'), ujian(1, 'A', '2026-12-21', { tanggal_selesai: '2026-12-25' }),
      ujian(2, 'B', '2026-11-02'), ujian(4, 'D', '2026-12-01'), ujian(5, 'Rusak', null),
    ] };
    const hasil = d2.ujianAnak(jawab, 's', '2026-12-23');
    assert.deepEqual(hasil.akan.map((x) => x.judul), ['A', 'C']);
    assert.deepEqual(hasil.lalu.map((x) => x.judul), ['D', 'B']);
    assert.equal(hasil.akan[0].rentang, '21 – 25 Des 2026');
    assert.equal(d2.ujianAnak(jawab, 'r', '2026-12-23'), null);
    assert.equal(d2.ujianAnak({ ujian: [] }, 's', '2026-12-23'), null);
    assert.equal(d2.hitungLagi('2026-12-21', '2026-12-23'), 'Hari ini');
    assert.equal(d2.hitungLagi('2026-12-24', '2026-12-23'), 'Besok');
    assert.equal(d2.hitungLagi('2026-12-28', '2026-12-23'), '5 hari lagi');
    assert.deepEqual(d2.batasBulan([...hasil.akan, ...hasil.lalu], '2026-12-23'), { awal: { year: 2026, month: 11 }, akhir: { year: 2027, month: 1 } });
    // Ujian Jumat sampai Senin: akhir pekan di tengahnya tidak ditandai; ujian khusus hari Sabtu tetap ditandai.
    const tanda = (daftar) => d2.kalenderUjian({ year: 2026, month: 12 }, daftar).sel.filter((s) => s.ujian).map((s) => s.tanggal);
    assert.deepEqual(tanda([{ judul: 'X', mulai: '2026-12-18', selesai: '2026-12-21' }]), [18, 21]);
    assert.deepEqual(tanda([{ judul: 'Y', mulai: '2026-12-19', selesai: '2026-12-19' }]), [19]);
    // Sekolah enam hari: rentang yang berakhir atau bermula di hari Sabtu menandai Sabtu itu, Ahad tidak.
    assert.deepEqual(tanda([{ judul: 'Z', mulai: '2026-12-14', selesai: '2026-12-19' }]), [14, 15, 16, 17, 18, 19]);
    assert.deepEqual(tanda([{ judul: 'W', mulai: '2026-12-19', selesai: '2026-12-21' }]), [19, 21]);
  });

  it('piket: giliran berikutnya dari hari anak; anak tanpa hari piket; gema siswa wajib cocok', async () => {
    const u = await muatModulUji({ u: 'src/apps/wali/jadwal/dataUjianPiket.js' });
    const jawab = {
      siswa: { id: 's' }, kelas: null, hari_anak: [7, 9],
      per_hari: [
        { hari_id: 7, nama_hari: 'Senin', anggota: [{ nama: 'A' }] },
        { hari_id: 9, nama_hari: "Jum'at", anggota: [{ nama: 'B' }, { nama: ' ' }] },
      ],
    };
    const hasil = u.u.piketAnak(jawab, 's', '2026-12-23');
    assert.deepEqual(hasil.berikutnya, { nama: 'Jumat', tanggal: '2026-12-25', anggota: ['B'] });
    assert.equal(hasil.kelas, null);
    assert.equal(hasil.takLengkap, false);
    assert.equal(u.u.piketAnak({ ...jawab, hari_anak: [] }, 's', '2026-12-23').terdaftar, false);
    assert.equal(u.u.piketAnak({ ...jawab, hari_anak: [7, 99] }, 's', '2026-12-23').takLengkap, true);
    assert.equal(u.u.piketAnak(jawab, 'r', '2026-12-23'), null);
    assert.equal(u.u.piketAnak({ ...jawab, siswa: undefined }, 's', '2026-12-23'), null);
  });
});

describe('tab ujian dan piket', () => {
  it('server tanpa penanda: hanya dua tab, submenu dua butir, dan tidak ada permintaan ke rute baru', () => {
    for (const cari of ['anak=s', 'anak=s&tab=ujian', 'anak=s&tab=piket']) {
      siapkan(cacheBaru({ fitur: ['wali-pilih-anak-v1'] }), cari);
      const teks = teksHalaman();
      assert.match(teks, /Jadwal pelajaran/, cari);
      assert.doesNotMatch(teks, /Jadwal ujian|Jadwal piket|Sumatif s|Giliran per hari/, cari);
      assert.deepEqual(rutebaru(), [], cari);
      assert.deepEqual(anakMenu(), ['Pelajaran', 'Ekskul'], cari);
    }
  });

  it('menu samping meminta daftar anak sendiri (kunci bersama halaman), supaya submenu muncul di halaman mana pun', () => {
    siapkan(cacheBaru());
    anakMenu();
    assert.deepEqual(globalThis.__panggilan.map((x) => x.url.split('/wali-siswa')[1]), ['/profile/nama-anak']);
    assert.equal(globalThis.__panggilan[0].headers['X-Client-Features'], 'wali-pilih-anak-v1');
  });

  it('tiap penanda hanya membuka tab dan butir submenunya sendiri', () => {
    siapkan(cacheBaru({ fitur: ['wali-pilih-anak-v1', 'wali-ujian-v1'] }), 'anak=s&tab=piket');
    teksHalaman();
    assert.deepEqual(anakMenu(), ['Pelajaran', 'Ekskul', 'Ujian']);
    assert.deepEqual(rutebaru(), []);
    siapkan(cacheBaru(), 'anak=s');
    assert.deepEqual(anakMenu(), ['Pelajaran', 'Ekskul', 'Ujian', 'Piket']);
  });

  it('tab ujian: satu permintaan beranak terpilih dengan header; akan datang, lewat, dan tautan nilai', () => {
    siapkan(cacheBaru(), 'anak=s&tab=ujian');
    const teks = teksHalaman();
    assert.match(teks, /Jadwal ujian/);
    assert.match(teks, /Sumatif s/);
    assert.match(teks, /3 hari lagi/);
    assert.match(teks, /Jadwal per mata pelajaran menyusul/);
    assert.match(teks, /Tanggal perkiraan/);
    assert.match(teks, /Sudah lewat \(1\)/);
    assert.doesNotMatch(teks, /Ingatkan saya/);
    assert.equal(new Set(minta('/ujian').map((x) => x.params.siswa_id)).size, 1);
    assert.ok(minta('/ujian').every((x) => x.params.siswa_id === 's' && x.headers['X-Client-Features'] === 'wali-pilih-anak-v1'));
    assert.equal(minta('/piket-kelas').length + perTanggal().length, 0);
  });

  it('tab piket: giliran, petugas, dan header; tidak membaca hari aktif', () => {
    siapkan(cacheBaru(), 'anak=s&tab=piket');
    const teks = teksHalaman();
    assert.match(teks, /Giliran per hari/);
    assert.match(teks, /Besok/);
    assert.match(teks, /Kawan s/);
    assert.match(teks, /Giliran Sena/);
    assert.ok(minta('/piket-kelas').length > 0);
    assert.ok(minta('/piket-kelas').every((x) => x.params.siswa_id === 's' && x.headers['X-Client-Features'] === 'wali-pilih-anak-v1'));
    assert.equal(minta('/jadwal-lengkap/hari-aktif').length + minta('/ujian').length, 0);
  });

  it('jawaban milik anak lain tidak ditampilkan', () => {
    siapkan(cacheBaru({ pemilik: 'r' }), 'anak=s&tab=ujian');
    const teksUjian = teksHalaman();
    assert.doesNotMatch(teksUjian, /Sumatif r|Lampau r/);
    assert.match(teksUjian, /Ujian belum bisa ditampilkan/);
    siapkan(cacheBaru({ pemilik: 'r' }), 'anak=s&tab=piket');
    const teksPiket = teksHalaman();
    assert.doesNotMatch(teksPiket, /Teman r|Kawan r/);
    assert.match(teksPiket, /Piket belum bisa ditampilkan/);
  });

  it('keadaan kosong', () => {
    siapkan(cacheBaru({ daftarUjian: [] }), 'anak=s&tab=ujian');
    assert.match(teksHalaman(), /Belum ada jadwal ujian/);
    siapkan(cacheBaru({ hariAnak: [], perHari: [] }), 'anak=s&tab=piket');
    assert.match(teksHalaman(), /Sena belum punya giliran piket/);
  });

  it('galat semester diteruskan apa adanya; hanya galat milik anak yang diganti', async () => {
    const x = await muatModulUji({ k: 'src/apps/wali/jadwal/KeadaanAnak.jsx' });
    const hasil = (status, msg) => {
      const query = { isError: true, error: { response: { status, data: { msg } } }, refetch: () => {} };
      return renderDangkal(x.k.default, { query, panggil: 'Sena', children: () => null }).render();
    };
    const diteruskan = (status, msg) => hasil(status, msg).props.query?.error.response.data.msg;
    assert.equal(diteruskan(400, 'Semester aktif belum diatur.'), 'Semester aktif belum diatur.');
    assert.equal(diteruskan(400, 'siswa_id tidak valid'), 'Permintaan belum bisa diproses. Silakan coba lagi.');
    assert.equal(diteruskan(404, 'Semester tidak ditemukan.'), 'Semester tidak ditemukan.');
    assert.equal(diteruskan(404, undefined), undefined);
    assert.ok(hasil(404, undefined).props.query);
    assert.match(hasil(404, 'Data anak tidak ditemukan.').props.judul, /Data Sena tidak ditemukan/);
    assert.match(hasil(409, 'Murid tidak aktif.').props.judul, /Sena sudah tidak aktif/);
  });

  it('anak tanpa kelas: tab ujian tetap tampil (agenda semua tingkat); tab lain menunggu penetapan kelas', () => {
    const tanpaKelas = () => {
      const cache = cacheBaru();
      cache['wali-mobile/beranda/status-hari-ini'] = { anak: [{ siswa_id: 's', kelas: null }] };
      return cache;
    };
    siapkan(tanpaKelas(), 'anak=s&tab=ujian');
    const ujianTeks = teksHalaman();
    assert.match(ujianTeks, /Sumatif s/);
    assert.doesNotMatch(ujianTeks, /belum dimasukkan ke kelas/);
    for (const cari of ['anak=s', 'anak=s&tab=ekskul', 'anak=s&tab=piket']) {
      siapkan(tanpaKelas(), cari);
      const teks = teksHalaman();
      assert.match(teks, /belum dimasukkan ke kelas/, cari);
      // ujian tidak ikut disebut menunggu kelas
      assert.match(teks, /Jadwal pelajaran, ekskul, dan piket muncul setelah/, cari);
      assert.deepEqual(rutebaru(), [], cari);
    }
  });

  it('belum ada anak terpilih: tidak ada permintaan ujian atau piket', () => {
    for (const tab of ['ujian', 'piket']) {
      const cache = cacheBaru();
      delete cache['wali-mobile/beranda/nama-anak'];
      siapkan(cache, `tab=${tab}`);
      teksHalaman();
      assert.deepEqual(rutebaru(), [], tab);
    }
  });

  it('galat 400, 404, 409, 429: pesan sendiri; hanya yang bisa berubah diberi coba lagi', () => {
    const jalankan = (tab, kunci, status) => {
      siapkan(cacheBaru(), `anak=s&tab=${tab}`);
      const biasa = globalThis.__uji.useQuery;
      let ulang = 0;
      globalThis.__uji.useQuery = (opsi) => (opsi.queryKey.join('/').includes(kunci)
        ? { data: undefined, isPending: false, isError: true, error: { response: { status, data: { msg: status === 404 ? 'Data anak tidak ditemukan.' : 'siswa_id dari server' } } }, refetch: () => { ulang += 1; } }
        : biasa(opsi));
      const galat = [];
      const teks = [];
      const telusuri = (komponen, props) => {
        const pohon = renderDangkal(komponen, props).render();
        const kumpul = (nilai) => {
          if (Array.isArray(nilai)) nilai.forEach(kumpul);
          else if (typeof nilai === 'string') teks.push(nilai);
          else if (nilai?.$$typeof) Object.values(nilai.props).forEach(kumpul);
        };
        kumpul(pohon);
        cariSemua(pohon, (el) => el.props.query?.isError && el.type.name === 'KeadaanPantau').forEach((el) => galat.push(el.props.query));
        cariSemua(pohon, (el) => typeof el.type === 'function' && !el.type.prototype?.isReactComponent)
          .forEach((el) => telusuri(el.type, el.props));
      };
      telusuri(m.halaman.default, {});
      galat[0]?.refetch();
      return { teks: teks.join(' | '), pesan: galat[0]?.error.response.data.msg, ulang };
    };
    for (const [tab, kunci] of [['ujian', 'halaman/ujian'], ['piket', 'halaman/piket-kelas']]) {
      assert.deepEqual([jalankan(tab, kunci, 400).pesan, jalankan(tab, kunci, 429).pesan], [
        'Permintaan belum bisa diproses. Silakan coba lagi.', 'Terlalu sering dimuat. Tunggu sebentar, lalu coba lagi.',
      ], tab);
      assert.equal(jalankan(tab, kunci, 429).ulang, 1, tab);
      assert.equal(jalankan(tab, kunci, 500).ulang, 1, tab);
      const bukan = jalankan(tab, kunci, 404);
      assert.match(bukan.teks, /Data Sena tidak ditemukan/);
      assert.equal(bukan.pesan, undefined, 'tanpa coba lagi');
      assert.match(jalankan(tab, kunci, 409).teks, /Sena sudah tidak aktif/);
    }
  });
});
