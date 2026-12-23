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
