// Sambungan riwayat izin wali terhadap bentuk nyata backend (`src/wali/layanan-perizinan.js`, uji
// `portal-perizinan.test.js`): satu permintaan per anak, tampilan lama saat 404, dan alasan penolakan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

// Bentuk persis jawaban server: daftar memuat enam bidang, rincian sepuluh.
const BUTIR = { id: 'z1', jenis_izin: 'Sakit', tanggal_mulai: '2026-12-01', tanggal_selesai: '2026-12-02', status: 'Ditolak', diajukan_at: '2026-12-01T01:00:00.000Z' };
const DAFTAR = { data: [BUTIR, { ...BUTIR, id: 'z2', jenis_izin: 'Izin', status: 'Menunggu' }] };
const RINCIAN = {
  data: { ...BUTIR, siswa_id: 's1', alasan: null, catatan_admin: 'kurang bukti', ada_lampiran: false },
};
const TIDAK_ADA_404 = { status: 404, data: { msg: 'Data perizinan tidak ditemukan', kode: 'DATA_TIDAK_DITEMUKAN' } };

const TIRUAN_ROUTER = `
const u = () => globalThis.__uji;
export const useNavigate = () => (ke, opsi) => { u().navigasi.push([ke, opsi]); };
export const useParams = () => u().params || {};
export const useLocation = () => u().location;
export const useSearchParams = () => [new URLSearchParams(u().sp || ''), () => {}];
export const Link = function Link() { return null; };
`;
const TIRUAN_SESI = 'export const useSesiMobile = () => globalThis.__uji.sesi;';
const TIRUAN_API = 'export const masukMobile = () => {};';
const TIRUAN_HTTP = 'export default { get: (...a) => globalThis.__uji.get(...a) };';

let m; // layar, dengan hook data ditiru
let asli; // hook data sungguhan

before(async () => {
  asli = await muatModulUji({ hook: 'src/apps/wali/izin/useIzinServer.js', data: 'src/apps/wali/izin/dataIzin.js' }, {
    tiruan: { 'utils/axiosInstance$': TIRUAN_HTTP },
  });
  m = await muatModulUji({
    halaman: 'src/apps/wali/izin/HalamanIzin.jsx',
    riwayat: 'src/apps/wali/izin/RiwayatPengajuan.jsx',
    rincian: 'src/apps/wali/izin/RincianIzin.jsx',
    form: 'src/apps/wali/izin/FormIzin.jsx',
    izin: 'src/views/apps/wali/IzinWali.jsx',
    ajukan: 'src/views/apps/wali/AjukanIzinWali.jsx',
    detail: 'src/views/apps/wali/IzinDetailWali.jsx',
  }, {
    tiruan: {
      '^react-router-dom$': TIRUAN_ROUTER,
      '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useMediaQuery = () => Boolean(globalThis.__uji.sempit); module.exports = m;",
      'utils/axiosInstance$': TIRUAN_HTTP,
      'wali-mobile/sesiMobile$': TIRUAN_SESI,
      'wali-mobile/apiMobile$|^\\./apiMobile$': TIRUAN_API,
      'wali-mobile/useMobileWali$': `
        const u = () => globalThis.__uji;
        export const useRekapIzin = () => u().rekap;
        export const useRiwayatKehadiran = (...a) => u().hadir(...a);
        export const useRiwayatIzin = () => ({});
        export const useAnakIzin = () => ({ data: { data: u().anakIzin } });
        export const useJenisIzin = () => ({ data: { data: u().jenis } });
        export const useAjukanIzin = () => ({ mutateAsync: async (fd) => { u().terkirim.push([...fd.entries()]); if (u().galatKirim) throw u().galatKirim; return u().jawabanKirim; } });`,
      'wali/pantau/useAnakPantau$': 'export default () => globalThis.__uji.anak;',
      'wali/dasbor/useAgregat$': 'export const useRingkasanAnak = () => globalThis.__uji.gabungan || {};',
      'wali/izin/useIzinServer$|^\\./useIzinServer$': `
        export const useDaftarIzin = (...a) => globalThis.__uji.daftar(...a);
        export const useRincianIzin = (...a) => { globalThis.__uji.argumenRincian = a; return { isPending: true }; };`,
    },
  });
});

const penyimpanan = () => {
  const isi = new Map();
  return {
    getItem: (k) => isi.get(k) ?? null,
    setItem: (k, v) => isi.set(k, String(v)),
    removeItem: (k) => isi.delete(k),
    key: (i) => [...isi.keys()][i] ?? null,
    get length() { return isi.size; },
  };
};

const DUA_ANAK = { q: { isPending: false }, daftar: [{ id: 's1', nama: 'Satu' }, { id: 's2', nama: 'Dua' }], anak: { id: 's1', nama: 'Satu' }, pilih: () => {} };
const SATU_ANAK = { ...DUA_ANAK, daftar: [DUA_ANAK.daftar[0]] };
const simpanLokal = (userId, daftar) => globalThis.localStorage.setItem(`abseninaja_wali_izin_terkirim:${userId}`, JSON.stringify(daftar));

beforeEach(() => {
  globalThis.localStorage = penyimpanan();
  globalThis.__uji = {
    state: { user: { userId: 7, timezone_sekolah: 'Asia/Jakarta' } },
    sesi: { status: 'aktif', userId: 7, timeZone: 'Asia/Jakarta' },
    location: { pathname: '/dashboard/wali/izin', search: '', state: null },
    navigasi: [],
    terkirim: [],
    dibatalkan: [],
    queryClient: { invalidateQueries: (s) => globalThis.__uji.dibatalkan.push(s.queryKey) },
    rekap: { isSuccess: true, data: { data: [{ id: 's1', nama: 'Satu', kelas: { nama: 'X RPL' }, semester: { semester: 'I', tahun_ajaran: '2026/2027' }, rekap_perizinan: { sakit: 1, izin: { total: 0 } } }, { id: 's2', nama: 'Dua', semester: null }] } },
    anak: DUA_ANAK,
    daftar: () => ({ isPending: true }),
    hadir: () => ({ data: { data: [] } }),
    anakIzin: [{ id: 's1', nama: 'Satu' }, { id: 's2', nama: 'Dua' }],
    jenis: [{ id: 4, nama_status: 'Izin' }, { id: 5, nama_status: 'Sakit' }],
  };
});

const galat = (status, data) => ({ isError: true, isPending: false, data, error: { response: { status } }, refetch: () => {} });
const bernama = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const halaman = (mode) => renderDangkal(m.halaman.default, { mode });
// `ringkasan` dan panel disusun di dalam halaman, jadi pohon halaman sudah memuat komponen yang dipakainya.
const data = () => asli.data.petakanDaftarIzin(DAFTAR);
const terisi = () => ({ data: data(), refetch: () => {} });

describe('halaman riwayat', () => {
  it('404 pada rute server memakai tampilan lama, tanpa kalender; pemilih anak tetap ada', () => {
    globalThis.__uji.daftar = () => galat(404);
    const pohon = halaman().render();
    assert.equal(bernama(pohon, 'Terkirim').length, 1);
    assert.equal(bernama(pohon, 'Riwayat').length, 1);
    assert.equal(bernama(pohon, 'KalenderIzin').length + bernama(pohon, 'KartuPengajuan').length + bernama(pohon, 'FormIzin').length, 0);
    assert.equal(bernama(pohon, 'PilihAnak').length, 1);
  });

  it('galat lain memberi tahu dan menampilkan tampilan lama; 403 membuang data lama', () => {
    globalThis.__uji.daftar = () => galat(500);
    let pohon = halaman().render();
    assert.match(teksPohon(pohon), /gagal dimuat/);
    assert.equal(bernama(pohon, 'Riwayat').length, 1);
    globalThis.__uji.daftar = () => galat(403, data());
    pohon = halaman().render();
    assert.equal(bernama(pohon, 'KartuPengajuan').length + bernama(pohon, 'KalenderIzin').length, 0);
  });

  it('hanya anak terpilih yang diminta, dan daftar dikunci per akun', () => {
    const diminta = [];
    globalThis.__uji.daftar = (id) => { diminta.push(id); return terisi(); };
    const [kartu] = bernama(halaman().render(), 'KartuPengajuan');
    assert.deepEqual([...new Set(diminta)], ['s1']);
    globalThis.__uji.sesi = { ...globalThis.__uji.sesi, userId: 8 };
    assert.notEqual(bernama(halaman().render(), 'KartuPengajuan')[0].key, kartu.key);
  });

  it('tanpa hak mengajukan: tidak ada daftar yang diminta, kalender, atau tombol', () => {
    const diminta = [];
    globalThis.__uji.rekap = { isSuccess: false };
    globalThis.__uji.daftar = (id) => { diminta.push(id); return {}; };
    const pohon = halaman().render();
    assert.deepEqual([...new Set(diminta)], [undefined]);
    assert.equal(bernama(pohon, 'KalenderIzin').length, 0);
    assert.equal(bernama(pohon, 'JudulHalaman')[0].props.aksi, null);
  });

  it('anak yang bukan perwalian utama tidak ditawari formulir', () => {
    globalThis.__uji.rekap.data.data.pop();
    globalThis.__uji.anak = { ...DUA_ANAK, anak: DUA_ANAK.daftar[1] };
    globalThis.__uji.daftar = () => ({ data: [] });
    const pohon = halaman().render();
    assert.equal(bernama(pohon, 'FormIzin').length, 0);
    assert.equal(bernama(pohon, 'Pesan')[0].props.judul, 'Hanya wali utama yang bisa mengajukan');
  });

  it('kehadiran anak sebelumnya (data pengganti) tidak dipakai untuk anak terpilih', () => {
    const tanggal = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
    const tk = { data: { siswa: { id: 's1' }, data: [{ tanggal, status: 'Tanpa Keterangan' }] } };
    globalThis.__uji.daftar = () => ({ data: [] });
    globalThis.__uji.hadir = () => ({ ...tk, isPlaceholderData: true });
    assert.deepEqual(bernama(halaman().render(), 'KalenderIzin')[0].props.tk, []);
    globalThis.__uji.hadir = () => tk;
    const pohon = halaman().render();
    assert.deepEqual(bernama(pohon, 'KalenderIzin')[0].props.tk, [tanggal]);
    assert.match(teksPohon(pohon), /belum ada keterangan/);
  });

  it('riwayat yang tidak menggemakan anak terpilih tidak dipakai, juga tanggal semesternya', () => {
    const tanggal = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
    globalThis.__uji.daftar = () => ({ data: [] });
    globalThis.__uji.hadir = () => ({ data: { siswa: { id: 's2' }, semester: { tanggal_mulai: '2020-01-06', tanggal_selesai: '2020-06-20' }, data: [{ tanggal, status: 'Tanpa Keterangan' }] } });
    const [kalender] = bernama(halaman().render(), 'KalenderIzin');
    assert.deepEqual(kalender.props.tk, []);
    assert.equal(kalender.props.batas, null);
  });

  it('batas kalender mengikuti semester, diperlebar sampai bulan ini dan bulan pengajuan; tanpa tanggal tidak ada batas', () => {
    const bulanIni = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()).slice(0, 7);
    globalThis.__uji.daftar = () => ({ data: [] });
    const jawab = (semester) => { globalThis.__uji.hadir = () => ({ data: { siswa: { id: 's1' }, semester, data: [] } }); return bernama(halaman().render(), 'KalenderIzin')[0].props.batas; };
    assert.deepEqual(jawab({ tanggal_mulai: '2020-07-13', tanggal_selesai: '2099-12-19' }), { awal: '2020-07', akhir: '2099-12' });
    assert.deepEqual(jawab({ tanggal_mulai: '2020-01-06', tanggal_selesai: '2020-06-20' }), { awal: '2020-01', akhir: bulanIni });
    assert.equal(jawab({ semester: 'Ganjil', tanggal_mulai: null, tanggal_selesai: null }), null);
    assert.equal(jawab(undefined), null);
  });

  it('tab anak menulis "n menunggu" dari ringkasan server; tanpa ringkasan tetap nama kelas', () => {
    const sub = () => bernama(halaman().render(), 'PilihAnak')[0].props.daftar.map((a) => a.sub);
    assert.deepEqual(sub(), ['X RPL', undefined]);
    globalThis.__uji.gabungan = { s1: { izin: 4 }, s2: { izin: 2 } };
    assert.deepEqual(sub(), ['4 menunggu', '2 menunggu']);
    // Anak terpilih memakai daftar yang sedang tampil.
    globalThis.__uji.daftar = terisi;
    const menunggu = data().filter((z) => z.status === 'Menunggu').length;
    assert.deepEqual(sub(), [`${menunggu} menunggu`, '2 menunggu']);
    // Ringkasan yang tidak memuat semua anak tidak dipakai setengah-setengah.
    globalThis.__uji.gabungan = { s1: { izin: 4 } };
    assert.deepEqual(sub(), ['X RPL', undefined]);
  });

  it('kalender, bulan yang diminta, dan formulir memakai zona sekolah anak', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-23T15:30:00Z') });
    globalThis.__uji.anak = { ...DUA_ANAK, anak: { ...DUA_ANAK.daftar[0], zona: 'Asia/Jayapura' } };
    const bulan = [];
    globalThis.__uji.daftar = () => ({ data: [] });
    globalThis.__uji.hadir = (id, p) => { bulan.push(p); return { data: { siswa: { id: 's1' }, data: [] } }; };
    const pohon = halaman().render();
    const [kalender] = bernama(pohon, 'KalenderIzin');
    assert.equal(kalender.props.hariIni, '2026-12-24');
    assert.equal(kalender.props.terpilih, '2026-12-24');
    assert.deepEqual(bulan[0], { month: 12, year: 2026 });
    assert.equal(bernama(pohon, 'FormIzin')[0].props.timeZone, 'Asia/Jayapura');
  });

  it('jam "diajukan" pada daftar dan panel tanggal memakai zona sekolah anak', () => {
    globalThis.__uji.anak = { ...DUA_ANAK, anak: { ...DUA_ANAK.daftar[0], zona: 'Asia/Jayapura' } };
    globalThis.__uji.location = { pathname: '/dashboard/wali/izin', search: '', state: { tanggal: '2026-12-01' } };
    globalThis.__uji.daftar = terisi;
    const pohon = halaman().render();
    assert.equal(bernama(pohon, 'KartuPengajuan')[0].props.timeZone, 'Asia/Jayapura');
    assert.equal(bernama(pohon, 'DaftarIzin')[0].props.timeZone, 'Asia/Jayapura');
  });

  it('berganti anak lewat tab: tanggal pilihan kembali ke hari ini anak itu', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-23T03:00:00Z') });
    globalThis.__uji.daftar = () => ({ data: [] });
    const layar = halaman();
    const terpilih = () => bernama(layar.render(), 'KalenderIzin')[0].props.terpilih;
    bernama(layar.render(), 'KalenderIzin')[0].props.onPilih('2026-07-15');
    assert.equal(terpilih(), '2026-07-15');
    bernama(layar.render(), 'PilihAnak')[0].props.onPilih('s2');
    assert.equal(terpilih(), '2026-12-23');
  });

  it('membuang pesan sesudah kirim tanpa membuang ?anak=', () => {
    globalThis.__uji.location = { pathname: '/dashboard/wali/izin', search: '?anak=s2', state: { pesan: 'terkirim' } };
    halaman();
    assert.deepEqual(globalThis.__uji.navigasi[0], [{ pathname: '/dashboard/wali/izin', search: '?anak=s2' }, { replace: true, state: null }]);
  });

  it('tiga rute memakai halaman yang sama', () => {
    assert.equal(renderDangkal(m.izin.default, {}).render().props.mode, undefined);
    assert.equal(renderDangkal(m.ajukan.default, {}).render().props.mode, 'ajukan');
    assert.equal(renderDangkal(m.detail.default, {}).render().props.mode, 'rincian');
  });
});

describe('baris pengajuan', () => {
  const daftarBaris = (daftar, lain = {}) => renderDangkal(m.riwayat.DaftarIzin, { daftar, siswaId: 's1', onSembunyikan: () => {}, ...lain }).render();
  const teksBaris = (pohon) => bernama(pohon, 'IsiBaris').map((el) => teksPohon(el.type(el.props)));

  it('baris server menautkan ke rincian anak lalu pengajuan; alasan penolakan hanya pada yang ditolak', () => {
    const pohon = daftarBaris(data());
    assert.deepEqual(cariSemua(pohon, (el) => el.props.to).map((el) => el.props.to), ['/dashboard/wali/izin/s1/z1', '/dashboard/wali/izin/s1/z2']);
    const [ditolak, menunggu] = teksBaris(pohon);
    assert.match(ditolak, /Lihat alasan penolakan/);
    assert.doesNotMatch(menunggu, /Lihat alasan penolakan/);
  });

  it('kategori_izin tampil bila server mengirimnya', () => {
    const [dengan, tanpa] = teksBaris(daftarBaris(asli.data.petakanDaftarIzin({ data: [{ ...BUTIR, id: 'k1', kategori_izin: 'Dispensasi' }, BUTIR] })));
    assert.match(dengan, /Dispensasi/);
    assert.doesNotMatch(tanpa, /Dispensasi|undefined/);
  });

  it('tombol sembunyikan hanya pada catatan perangkat, dan menghapusnya dari halaman', () => {
    simpanLokal(7, [{ id: 'z9', siswa_id: 's1', jenis: 'Izin', tanggal_mulai: '2026-12-20', tanggal_selesai: '2026-12-20', dikirim_pada: '2026-12-21T00:00:00Z' }]);
    globalThis.__uji.daftar = terisi;
    const layar = halaman();
    const kartu = () => bernama(layar.render(), 'KartuPengajuan')[0].props;
    assert.equal(kartu().daftar.length, 3);
    const baris = daftarBaris(kartu().daftar);
    assert.equal(cariSemua(baris, (el) => el.props['aria-label'] === 'Sembunyikan pengajuan').length, 1);
    assert.equal(cariSemua(baris, (el) => el.props.to).length, 2, 'catatan perangkat tidak bisa diketuk');
    kartu().onSembunyikan('z9');
    assert.equal(kartu().daftar.length, 2);
    assert.equal(globalThis.localStorage.getItem('abseninaja_wali_izin_terkirim:7'), '[]');
  });

  it('daftar bulan bisa dibuka menjadi seluruh semester', () => {
    const layar = renderDangkal(m.riwayat.KartuPengajuan, { daftar: data(), bulan: '2026-11', siswaId: 's1', onSembunyikan: () => {} });
    assert.equal(bernama(layar.render(), 'DaftarIzin').length, 0);
    cariSemua(layar.render(), (el) => el.props.className === 'lnk')[0].props.onClick();
    assert.equal(bernama(layar.render(), 'DaftarIzin')[0].props.daftar.length, 2);
  });
});

describe('formulir pengajuan', () => {
  const formulir = (props = {}) => {
    const terkirim = [];
    const layar = renderDangkal(m.form.Formulir, { anak: globalThis.__uji.anakIzin, jenis: globalThis.__uji.jenis, userId: 7, onTerkirim: (h) => terkirim.push(h), ...props });
    const pilihan = (judul) => bernama(layar.render(), 'Pilihan').find((e) => e.props.judul === judul)?.props;
    const kirim = () => cariSemua(layar.render(), (e) => typeof e.props.onSubmit === 'function')[0].props.onSubmit({ preventDefault: () => {} });
    const isian = (tipe) => cariSemua(layar.render(), (e) => e.type === 'input' && e.props.type === tipe);
    const ketik = (nilai) => cariSemua(layar.render(), (e) => e.type === 'textarea')[0].props.onChange({ target: { value: nilai } });
    return { layar, terkirim, pilihan, kirim, isian, ketik };
  };

  it('tidak mengirim sebelum anak dan jenis dipilih', async () => {
    const f = formulir();
    await f.kirim();
    assert.equal(globalThis.__uji.terkirim.length, 0);
    assert.equal(f.pilihan('Untuk anak').galat, 'Pilih anak.');
    assert.equal(f.pilihan('Jenis').galat, 'Pilih jenis: Izin atau Sakit.');
  });

  it('bidang yang dikirim tidak berubah: keperluan hanya untuk Izin, alasan dipangkas', async () => {
    globalThis.__uji.jawabanKirim = { msg: 'ok', data: { id: 'z7' } };
    const f = formulir({ tanggalAwal: '2026-12-08' });
    f.pilihan('Untuk anak').onUbah('s2');
    f.pilihan('Jenis').onUbah(4);
    f.pilihan('Keperluan').onUbah('Dispensasi');
    f.ketik('  Lomba  ');
    await f.kirim();
    assert.deepEqual(globalThis.__uji.terkirim[0], [
      ['siswa_id', 's2'], ['tanggal_mulai', '2026-12-08'], ['tanggal_selesai', '2026-12-08'], ['status_kehadiran_id', '4'],
      ['kategori_izin', 'Dispensasi'], ['alasan', 'Lomba'],
    ]);
    assert.deepEqual(f.terkirim[0], { pesan: 'ok', siswaId: 's2', tanggal: '2026-12-08', id: 'z7' });
    f.pilihan('Jenis').onUbah(5);
    f.ketik('   ');
    await f.kirim();
    assert.deepEqual(globalThis.__uji.terkirim[1].map(([k]) => k), ['siswa_id', 'tanggal_mulai', 'tanggal_selesai', 'status_kehadiran_id']);
  });

  it('dikirim dua kali sebelum jawaban datang hanya membuat satu pengajuan; sesudahnya bisa mengirim lagi', async () => {
    globalThis.__uji.jawabanKirim = { msg: 'ok', data: { id: 'z8' } };
    const f = formulir({ siswaAwal: 's1' });
    f.pilihan('Jenis').onUbah(5);
    await Promise.all([f.kirim(), f.kirim()]);
    assert.equal(globalThis.__uji.terkirim.length, 1);
    await f.kirim();
    assert.equal(globalThis.__uji.terkirim.length, 2);
  });

  it('lampiran terpilih ikut sebagai bidang lampiran; input berkas dikosongkan kembali', async () => {
    const f = formulir({ siswaAwal: 's1' });
    f.pilihan('Jenis').onUbah(5);
    const sasaran = { files: [new File(['x'], 'surat.pdf', { type: 'application/pdf' })], value: 'C:/surat.pdf' };
    f.isian('file')[0].props.onChange({ target: sasaran });
    assert.equal(sasaran.value, '');
    await f.kirim();
    const [nama, berkas] = globalThis.__uji.terkirim[0].at(-1);
    assert.deepEqual([nama, berkas.name], ['lampiran', 'surat.pdf']);
  });

  it('tanggal selesai tidak boleh sebelum mulai; tanggal mulai mendorong tanggal selesai', async () => {
    const f = formulir({ tanggalAwal: '2026-12-08', siswaAwal: 's1' });
    f.pilihan('Jenis').onUbah(5);
    // Isian tanggal memakai kalender bersama: nilai dan pilihannya string 'YYYY-MM-DD'.
    const tanggal = () => bernama(f.layar.render(), 'TombolTanggal');
    const [mulai, selesai] = tanggal();
    assert.equal(tanggal().length, 2);
    assert.equal(selesai.props.min, '2026-12-08');
    selesai.props.onChange('2026-12-07');
    await f.kirim();
    assert.equal(globalThis.__uji.terkirim.length, 0);
    mulai.props.onChange('2026-12-10');
    assert.equal(tanggal()[1].props.nilai, '2026-12-10');
  });

  it('galat server tampil dan isian tetap ada', async () => {
    globalThis.__uji.galatKirim = { response: { status: 400, data: { errors: ['salah satu', 'salah dua'] } } };
    const f = formulir({ siswaAwal: 's1' });
    f.pilihan('Jenis').onUbah(5);
    f.ketik('demam');
    await f.kirim();
    const teks = teksPohon(f.layar.render());
    assert.match(teks, /belum terkirim[\s\S]*salah satu[\s\S]*salah dua/);
    assert.equal(cariSemua(f.layar.render(), (e) => e.type === 'textarea')[0].props.value, 'demam');
    assert.equal(f.terkirim.length, 0);
  });

  it('isian anak sebelumnya tidak terbawa bila anak di halaman berganti', () => {
    const f = formulir({ siswaAwal: 's1' });
    f.ketik('untuk anak pertama');
    f.layar.render({ anak: globalThis.__uji.anakIzin, jenis: globalThis.__uji.jenis, siswaAwal: 's2', onTerkirim: () => {} });
    assert.equal(f.pilihan('Untuk anak').nilai, 's2');
    assert.equal(cariSemua(f.layar.render(), (e) => e.type === 'textarea')[0].props.value, '');
  });

  it('peringatan bentrok hanya untuk anak yang daftarnya ada di halaman', () => {
    const pengajuan = { siswaId: 's1', daftar: [{ id: 'z', jenis: 'Sakit', mulai: '2026-12-08', selesai: '2026-12-08', status: 'Menunggu' }] };
    const f = formulir({ siswaAwal: 's1', tanggalAwal: '2026-12-08', pengajuan });
    assert.match(teksPohon(f.layar.render()), /Sudah ada pengajuan sakit/);
    f.pilihan('Untuk anak').onUbah('s2');
    assert.doesNotMatch(teksPohon(f.layar.render()), /Sudah ada pengajuan/);
  });
});

describe('dialog pengajuan dan panel tanggal', () => {
  it('rute ajukan membuka dialog; sesudah terkirim membuka anak itu', () => {
    globalThis.__uji.sp = 'anak=s2';
    const pohon = halaman('ajukan').render();
    assert.equal(bernama(pohon, 'DialogIzin').length, 1);
    const form = bernama(pohon, 'FormIzin').find((e) => e.props.dialog);
    assert.equal(form.props.siswaAwal, 's2');
    form.props.onTerkirim({ pesan: 'ok', siswaId: 's2', tanggal: '2026-12-08', id: 'z7' });
    assert.deepEqual(globalThis.__uji.navigasi[0], ['/dashboard/wali/izin?anak=s2', { replace: true, state: { pesan: 'ok', tanggal: '2026-12-08', baru: 'z7' } }]);
  });

  it('terkirim dari panel: daftar izin diminta ulang dan anak yang diajukan dibuka', () => {
    const dipilih = [];
    globalThis.__uji.anak = { ...DUA_ANAK, pilih: (id) => dipilih.push(id) };
    globalThis.__uji.daftar = () => ({ data: [] });
    const layar = halaman();
    bernama(layar.render(), 'FormIzin')[0].props.onTerkirim({ pesan: 'ok', siswaId: 's2', tanggal: '2026-12-08' });
    assert.deepEqual(globalThis.__uji.dibatalkan, [['wali-izin', 7]]);
    assert.deepEqual(dipilih, ['s2']);
    assert.equal(bernama(layar.render(), 'KalenderIzin')[0].props.terpilih, '2026-12-08');
  });
});

describe('alamat "Beri keterangan"', () => {
  const dialog = (sp, state = { keterangan: true }) => {
    globalThis.__uji.sp = sp;
    globalThis.__uji.location = { pathname: '/dashboard/wali/izin/ajukan', search: `?${sp}`, state };
    const pohon = halaman('ajukan').render();
    return { dialog: bernama(pohon, 'DialogIzin')[0].props, form: bernama(pohon, 'FormIzin').find((e) => e.props.dialog).props };
  };

  it('anak dan tanggal dari alamat terisi di formulir', () => {
    const { dialog: d, form } = dialog('anak=s2&tanggal=2026-12-08');
    assert.equal(form.siswaAwal, 's2');
    assert.equal(form.tanggalAwal, '2026-12-08');
    assert.equal(d.judul, 'Beri keterangan');
    assert.match(d.ket, /^Untuk .*8 Des 2026\./);
  });

  it('tanggal yang tidak sah diabaikan', () => {
    ['2026-02-30', '2026-13-01', 'besok', '2026-12-8', ''].forEach((t) => {
      const { dialog: d, form } = dialog(`anak=s2&tanggal=${t}`);
      assert.equal(form.tanggalAwal, undefined, t);
      assert.doesNotMatch(d.ket, /Untuk /, t);
    });
  });
});

describe('hook data izin', () => {
  const opsiDari = (hook, ...argumen) => {
    let opsi;
    globalThis.__uji.useQuery = (o) => { opsi = o; return {}; };
    hook(...argumen);
    return opsi;
  };

  it('rute, pemetaan jawaban nyata, dan kunci per akun', async () => {
    const diminta = [];
    globalThis.__uji.get = async (url) => { diminta.push(url); return { data: url.endsWith('/perizinan') ? DAFTAR : RINCIAN }; };
    const daftar = opsiDari(asli.hook.useDaftarIzin, 's1');
    const hasil = await daftar.queryFn({});
    const rincian = opsiDari(asli.hook.useRincianIzin, 's1', 'z1');
    const satu = await rincian.queryFn({});
    assert.deepEqual(diminta, ['/api/v1/wali/anak/s1/perizinan', '/api/v1/wali/anak/s1/perizinan/z1']);
    assert.deepEqual([hasil[0].mulai, hasil[0].selesai, hasil[0].diajukanAt], ['2026-12-01', '2026-12-02', BUTIR.diajukan_at]);
    assert.deepEqual([satu.catatanAdmin, satu.alasan, satu.adaLampiran], ['kurang bukti', '', false]);
    assert.deepEqual(daftar.queryKey, ['wali-izin', 7, 's1', 'daftar']);
    assert.deepEqual(rincian.queryKey, ['wali-izin', 7, 's1', 'rincian', 'z1']);
    assert.equal(daftar.retry(0, { response: TIDAK_ADA_404 }), false);
    assert.equal(daftar.refetchOnMount, 'always');
  });

  it('tidak meminta apa pun tanpa akun, anak, atau pengajuan', () => {
    assert.equal(opsiDari(asli.hook.useDaftarIzin, undefined).enabled, false);
    assert.equal(opsiDari(asli.hook.useRincianIzin, 's1', undefined).enabled, false);
    assert.equal(opsiDari(asli.hook.useRincianIzin, undefined, 'z1').enabled, false);
    globalThis.__uji.state = { user: {} };
    assert.equal(opsiDari(asli.hook.useDaftarIzin, 's1').enabled, false);
    assert.equal(opsiDari(asli.hook.useRincianIzin, 's1', 'z1').enabled, false);
  });
});

describe('layar sempit', () => {
  it('layar sempit sejak awal memakai tautan, tanpa memasang formulir panel', () => {
    globalThis.__uji.daftar = () => ({ data: [] });
    globalThis.__uji.sempit = true;
    const pohon = halaman().render();
    assert.equal(bernama(pohon, 'FormIzin').length, 0);
    assert.equal(cariSemua(pohon, (el) => el.props.className === 'btn-p izfull').length, 1);
  });

  it('jendela yang menyempit hanya menyembunyikan formulir yang sedang diisi, tidak membuangnya', () => {
    globalThis.__uji.daftar = () => ({ data: [] });
    const layar = halaman();
    const kunci = bernama(layar.render(), 'FormIzin')[0].key;
    globalThis.__uji.sempit = true;
    const pohon = layar.render();
    assert.equal(bernama(pohon, 'FormIzin')[0].key, kunci);
    assert.equal(cariSemua(pohon, (el) => el.type === 'div' && el.props.hidden === true).length, 1);
  });
});

describe('rincian pengajuan', () => {
  const data = () => asli.data.petakanRincianIzin(RINCIAN);
  const teks = (query) => {
    const el = renderDangkal(m.rincian.IsiRincianIzin, { query }).render();
    const isi = cariSemua(el, (_e, n) => n === 'Butir').map((b) => teksPohon(b.type(b.props)));
    return `${teksPohon(el)}|${isi.join('|')}`;
  };
  const berisi = (tambah) => ({ isPending: false, data: { ...data(), ...tambah } });

  it('alasan sekolah tampil hanya bila ditolak', () => {
    assert.match(teks(berisi({})), /Alasan sekolah menolak[\s\S]*kurang bukti/);
    assert.match(teks(berisi({ catatanAdmin: '' })), /tidak menuliskan alasan/);
    assert.doesNotMatch(teks(berisi({ status: 'Disetujui' })), /kurang bukti/);
  });

  it('kategori_izin tampil sebagai keperluan hanya bila dikirim', () => {
    assert.match(teks(berisi({ kategori: 'Urusan Keluarga' })), /KeperluanUrusan Keluarga/);
    assert.doesNotMatch(teks(berisi({})), /Keperluan/);
  });

  it('403 dan 404 menyembunyikan data lama; 500 tanpa data menawarkan coba lagi', () => {
    for (const status of [403, 404]) {
      const hasil = teks(galat(status, data()));
      assert.match(hasil, /tidak tersedia/, String(status));
      assert.doesNotMatch(hasil, /kurang bukti/, String(status));
    }
    const gagal = renderDangkal(m.rincian.IsiRincianIzin, { query: galat(500) }).render();
    assert.equal(teksPohon(cariSemua(gagal, (e) => e.type === 'button')[0]), 'Coba lagi');
  });

  it('dialog memakai anak lalu pengajuan dari URL, dan menutup ke anak itu', () => {
    globalThis.__uji.params = { siswaId: 's2', izinId: 'z1' };
    const [dialog] = bernama(halaman('rincian').render(), 'DialogRincian');
    renderDangkal(dialog.type, dialog.props);
    assert.deepEqual(globalThis.__uji.argumenRincian, ['s2', 'z1']);
    dialog.props.onTutup('2026-12-01');
    assert.deepEqual(globalThis.__uji.navigasi[0], ['/dashboard/wali/izin?anak=s2', { replace: true, state: { tanggal: '2026-12-01' } }]);
  });
});
