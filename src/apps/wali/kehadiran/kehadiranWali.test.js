// Halaman Kehadiran Orang Tua: pembentukan data, dan sambungan halaman NYATA dengan jawaban server tiruan (Terlambat tidak
// dihitung dua kali, data anak tidak tercampur, jumlah permintaan tidak mengikuti jumlah catatan).
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const TIRUAN_HTTP = `
export default { get: (url, opsi = {}) => { globalThis.__panggilan.push({ url, params: opsi.params, headers: opsi.headers }); return new Promise(() => {}); } };
export const masukMobile = async () => {}; export const keluarMobile = async () => {}; export const siapkanSesiPemantauan = async () => {};
`;

let m;
let d;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/wali/KehadiranWali.jsx',
    data: 'src/apps/wali/kehadiran/dataKehadiran.js',
    config: 'src/components/wali-mobile/mobileConfig.js',
    bilah: 'src/apps/wali/kehadiran/BilahAnak.jsx',
  }, {
    tiruan: {
      'utils/axiosInstance$': TIRUAN_HTTP,
      'apiMobile$': TIRUAN_HTTP,
      'sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', timeZone: 'Asia/Jakarta', userId: 7 }); export const potretSesiMobile = () => null;",
    },
  });
  d = m.data;
});

const hariIni = () => m.config.tanggalHariIni('Asia/Jakarta');
const semester = () => ({ semester: 'Ganjil', tahun_ajaran: '2026/2027', tanggal_mulai: d.tambahHari(hariIni(), -150), tanggal_selesai: d.tambahHari(hariIni(), 30) });

/** n catatan hadir mundur dari kemarin. */
const catatan = (n, status = 'Hadir') => Array.from({ length: n }, (_, i) => ({ tanggal: d.tambahHari(hariIni(), -(i + 1)), status, kategori: status, keterangan: null }));

const isiCache = ({ n = 3, anakData = 's', anakMapel = 's' } = {}) => ({
  'wali-mobile/beranda/nama-anak': { data: [{ siswa_id: 'r', nama_siswa: 'Rani Putri' }, { siswa_id: 's', nama_siswa: 'Sena Putra' }] },
  'wali-mobile/beranda/status-hari-ini': { anak: ['r', 's'].map((id) => ({ siswa_id: id, kelas: `Kelas ${id}`, tanggal: hariIni().split('-').reverse().join('/'), label: 'Belum Absen', code: null })) },
  'wali-mobile/rekap': { siswa: { id: anakData }, semester: semester(), hadir_termasuk_terlambat: true, data: { Hadir: 80, Terlambat: 10, Izin: 5, Sakit: 3, 'Tanpa Keterangan': 2, Lainnya: 0 } },
  'wali-mobile/riwayat': { siswa: { id: anakData }, semester: semester(), data: catatan(n) },
  'wali-mobile/halaman/history-mapel': {
    siswa: { id: anakMapel }, global: [],
    mapel: [{ tanggal: d.tambahHari(hariIni(), -1), items: [{ id: 1, mapel: 'Fisika Uji', status: 'Hadir', catatan: null }] }],
  },
  'wali-mobile/beranda/jadwal': { anak: [] },
});

const siapkan = (cache) => {
  const catatanKueri = [];
  globalThis.__panggilan = [];
  globalThis.__uji = {
    state: { user: { role: 'wali siswa' } },
    searchParams: [new URLSearchParams('anak=s'), () => {}],
    useQuery: (opsi) => {
      if (opsi.enabled !== false) { catatanKueri.push(opsi); opsi.queryFn({}); }
      const teks = opsi.queryKey.join('/');
      const nama = Object.keys(cache).find((k) => teks === k || teks.startsWith(`${k}/`));
      const data = nama ? cache[nama] : undefined;
      return { data, isPending: data === undefined, isError: false, refetch: () => {} };
    },
  };
  return catatanKueri;
};

/** Merender halaman beserta semua komponen lokal di bawahnya; mengembalikan seluruh teksnya. */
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

describe('data kehadiran', () => {
  it('server baru: Hadir sudah memuat Terlambat, tidak dijumlahkan dua kali', () => {
    const r = d.ringkasRekap({ hadir_termasuk_terlambat: true, data: { Hadir: 80, Terlambat: 10, Izin: 5, Sakit: 3, 'Tanpa Keterangan': 2, Lainnya: 0 } });
    assert.equal(r.hadir, 70);
    assert.equal(r.telat, 10);
    assert.equal(r.total, 90);
    assert.equal(r.persen, 89);
  });

  it('server lama: Hadir dan Terlambat terpisah', () => {
    const r = d.ringkasRekap({ data: { Hadir: 70, Terlambat: 10, Izin: 5, Sakit: 3, 'Tanpa Keterangan': 2 } });
    assert.equal(r.hadir, 70);
    assert.equal(r.total, 90);
    assert.equal(d.ringkasRekap({ data: {} }).persen, null);
  });

  it('semester tanpa tahun ajaran tidak menulis "undefined"; tanpa semester tidak ada teks', () => {
    assert.equal(d.teksSemester({ semester: 'Ganjil' }), 'Semester ganjil');
    assert.equal(d.teksSemester({ semester: 'genap', tahun_ajaran: '2026/2027' }), 'Semester genap 2026/2027');
    assert.equal(d.teksSemester({ id: 1 }), null);
    assert.equal(d.teksSemester(undefined), null);
  });

  it('riwayat: kategori dipakai, jam hanya untuk Terlambat, catatan hanya untuk Izin dan Sakit', () => {
    const peta = d.petaRiwayat([
      { tanggal: '2026-12-01', status: 'Telat Banget', kategori: 'Terlambat', keterangan: '07:12:00' },
      { tanggal: '2026-12-02', status: 'Sakit', keterangan: 'Demam' },
      { tanggal: '2026-12-03', status: 'Dispensasi', kategori: 'Lainnya', keterangan: null },
    ]);
    assert.deepEqual(peta.get('2026-12-01'), { kode: 'telat', label: 'Terlambat', jam: '07.12', catatan: null });
    assert.equal(peta.get('2026-12-02').catatan, 'Demam');
    assert.equal(peta.get('2026-12-03').label, 'Dispensasi');
  });

  it('perlu perhatian: tanpa keterangan, hari tersering terlambat, dan deret hadir', () => {
    const peta = d.petaRiwayat([
      { tanggal: '2026-12-07', status: 'Terlambat' }, { tanggal: '2026-12-14', status: 'Terlambat' },
      { tanggal: '2026-12-15', status: 'Tanpa Keterangan' }, { tanggal: '2026-12-16', status: 'Hadir' }, { tanggal: '2026-12-17', status: 'Hadir' },
    ]);
    const butir = d.perhatian(peta, (x) => x);
    assert.deepEqual(butir.map((b) => b.id), ['tk', 'telat', 'beruntun']);
    assert.equal(butir[0].hari, '2026-12-15');
    assert.equal(butir[1].rinci, 'Paling sering hari Senin (2 kali)');
    assert.equal(butir[2].judul, '2 hari hadir tepat waktu berturut-turut');
    assert.deepEqual(d.perhatian(new Map(), (x) => x), []);
  });

  it('perlu perhatian: hari libur tidak memutus deret hadir; hanya izin, sakit, dan tanpa keterangan disebut tidak masuk', () => {
    const peta = d.petaRiwayat([{ tanggal: '2026-12-21', status: 'Terlambat' }, { tanggal: '2026-12-22', status: 'Hadir' }]);
    peta.set('2026-12-23', { kode: 'libur', label: 'Libur' });
    assert.equal(d.perhatian(peta, (x) => x, '2026-12-23').at(-1).judul, '1 hari hadir tepat waktu berturut-turut');
    const akhir = (status) => d.perhatian(
      d.petaRiwayat([{ tanggal: '2026-12-21', status: 'Terlambat' }, { tanggal: '2026-12-22', status: 'Hadir' }, { tanggal: '2026-12-23', status }]),
      (x) => x, '2026-12-23',
    ).at(-1).judul;
    assert.equal(akhir('Sakit'), 'Hari ini tidak masuk');
    assert.equal(akhir('Terlambat'), 'Hari ini terlambat');
    assert.equal(akhir('Dispensasi'), 'Catatan terakhir: Dispensasi');
  });

  it('kalender: Senin kolom pertama; hari bercatatan, akhir pekan, dan hari depan dibedakan', () => {
    const k = d.susunKalender({ year: 2026, month: 12 }, d.petaRiwayat([{ tanggal: '2026-12-01', status: 'Izin' }]), '2026-12-10');
    assert.equal(k.geser, 1);
    assert.equal(k.sel.length, 31);
    assert.equal(k.sel[0].jenis, 'izin');
    assert.equal(k.sel[1].jenis, 'kosong');
    assert.equal(k.sel[4].jenis, 'akhirpekan');
    assert.equal(k.sel[10].jenis, 'depan');
  });

  it('ringkasan mata pelajaran diurutkan dari yang paling rendah', () => {
    const hasil = d.ringkasMapel({ mapel: [
      { items: [{ mapel: 'IPA', status: 'Hadir' }, { mapel: 'IPS', status: 'Sakit' }] },
      { items: [{ mapel: 'IPA', status: 'Terlambat' }, { mapel: 'IPS', status: 'Hadir' }] },
    ] });
    assert.deepEqual(hasil.map((r) => [r.mapel, r.hadir, r.total, r.persen]), [['IPS', 1, 2, 50], ['IPA', 2, 2, 100]]);
  });
});

describe('halaman kehadiran', () => {
  it('"Beri keterangan" membawa anak terpilih dan tanggalnya ke formulir izin', () => {
    const cache = isiCache();
    cache['wali-mobile/beranda/status-hari-ini'].anak[1].code = 'TK';
    siapkan(cache);
    const tautan = [];
    const telusuri = (komponen, props) => {
      cariSemua(renderDangkal(komponen, props).render(), () => true).forEach((el) => {
        if (String(el.props.to).includes('/izin/ajukan') && el.props.children === 'Beri keterangan') tautan.push(el.props);
        if (typeof el.type === 'function' && !el.type.prototype?.isReactComponent) telusuri(el.type, el.props);
      });
    };
    telusuri(m.halaman.default, {});
    assert.ok(tautan.length >= 1, 'tautan tampil');
    tautan.forEach((t) => {
      assert.equal(t.to, `/dashboard/wali/izin/ajukan?anak=s&tanggal=${hariIni()}`);
      assert.deepEqual(t.state, { keterangan: true });
    });
  });

  it('"Ajukan izin" di kepala halaman membawa anak yang sedang dilihat', () => {
    siapkan(isiCache());
    const tombol = () => cariSemua(renderDangkal(m.halaman.default).render(), (el) => el.props.className === 'btn pri')[0].props.to;
    assert.equal(tombol(), '/dashboard/wali/izin/ajukan?anak=s');
    globalThis.__uji.searchParams = [new URLSearchParams(), () => {}];
    assert.equal(tombol(), '/dashboard/wali/izin/ajukan');
  });

  it('status hari ini dan "Beri keterangan" mengikuti zona sekolah anak', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-23T15:30:00Z') });
    const cache = isiCache();
    cache['wali-mobile/beranda/nama-anak'].data[1].timezone_sekolah = 'Asia/Jayapura';
    Object.assign(cache['wali-mobile/beranda/status-hari-ini'].anak[1], { code: 'TK', tanggal: '24/12/2026' });
    siapkan(cache);
    assert.match(teksHalaman(), /Sena belum masuk hari ini/);
  });

  it('menampilkan rekap anak terpilih tanpa menghitung Terlambat dua kali', () => {
    siapkan(isiCache());
    const teks = teksHalaman();
    assert.match(teks, /89%/);
    assert.match(teks, /kehadiran dari 90 hari sekolah/);
    assert.match(teks, /Fisika Uji/);
  });

  it('jawaban milik anak lain tidak ditampilkan', () => {
    siapkan(isiCache({ anakData: 'r', anakMapel: 'r' }));
    const teks = teksHalaman();
    assert.doesNotMatch(teks, /kehadiran dari 90 hari sekolah/);
    assert.doesNotMatch(teks, /Fisika Uji/);
    assert.match(teks, /Rincian per mata pelajaran untuk Sena belum bisa ditampilkan/);
  });

  it('jawaban akhir tanpa anak yang diminta menjadi galat dengan coba lagi, bukan muat terus', () => {
    const cache = isiCache();
    cache['wali-mobile/rekap'] = { anak: [], message: 'Tidak ada data anak yang dapat ditampilkan.' };
    cache['wali-mobile/riwayat'] = { require_selection: true, anak: [] };
    siapkan(cache);
    const kueri = new Map();
    const telusuri = (komponen, props) => {
      cariSemua(renderDangkal(komponen, props).render(), (el) => typeof el.type === 'function' && !el.type.prototype?.isReactComponent)
        .forEach((el) => {
          if (el.type.name === 'KartuRekap' || el.type.name === 'KartuKalender') kueri.set(el.type.name, el.props.query);
          telusuri(el.type, el.props);
        });
    };
    telusuri(m.halaman.default, {});
    assert.equal(kueri.size, 2);
    kueri.forEach((q) => {
      assert.equal(q.isPending, false);
      assert.equal(q.isError, true);
      assert.match(q.error.response.data.msg, /belum bisa ditampilkan/);
      assert.equal(typeof q.refetch, 'function');
    });
  });

  it('permintaan membawa anak terpilih, riwayat sekali untuk satu semester, dan jumlahnya tidak mengikuti jumlah catatan', () => {
    const jalankan = (n) => {
      siapkan(isiCache({ n }));
      teksHalaman();
      return [...new Set(globalThis.__panggilan.map((p) => `${p.url} ${p.params?.siswa_id ?? ''} ${p.params?.month ?? ''}`))].sort();
    };
    const sedikit = jalankan(3);
    assert.deepEqual(jalankan(120), sedikit);
    const riwayat = globalThis.__panggilan.filter((p) => p.url.endsWith('/riwayat'));
    assert.ok(riwayat.every((p) => p.params.siswa_id === 's' && p.params.month === undefined));
    const semuaAnak = globalThis.__panggilan.filter((p) => p.url.includes('/insight-kehadiran-anak') && p.params?.siswa_id);
    assert.ok(semuaAnak.length >= 2);
    assert.ok(semuaAnak.every((p) => p.headers?.['X-Client-Features'] === 'wali-pilih-anak-v1'), 'siswa_id selalu disertai header');
    const mapel = globalThis.__panggilan.filter((p) => p.url.endsWith('/kehadiran-dan-mapel'));
    assert.ok(mapel.length > 0);
    assert.ok(mapel.every((p) => p.params.siswa_id === 's' && p.headers['X-Client-Features'] === 'wali-pilih-anak-v1'));
    assert.equal(sedikit.length, 6);
  });
});

describe('tampilan ponsel dan kalender', () => {
  const css = () => readFileSync(new URL('./kehadiran.css', import.meta.url), 'utf8');
  const anak = (id) => ({ id, nama: `Anak ${id}`, panggil: id, kelas: 'VII A' });

  it('pemilih anak selebar layar di ponsel, juga di Jadwal; anak tunggal tidak dipaksa selebar layar', () => {
    const bungkus = (daftar) => cariSemua(renderDangkal(m.bilah.default, { daftar, anak: daftar[0], pilih: () => {} }).render(), (_e, n) => n === 'div')
      .map((e) => e.props.className);
    assert.ok(bungkus([anak('r'), anak('s')]).includes('pilih'));
    assert.ok(!bungkus([anak('r')]).includes('pilih'));
    assert.match(css(), /@media \(max-width:599px\)\{\.bw \.kbar>\.pilih\{flex:1 0 100%\}\}/);
  });

  it('titik hari ini berlaku untuk sel tombol dan sel biasa (Kalender Ujian)', () => {
    assert.match(css(), /^\.bw \.cl\.today \.n::after\{/m);
    assert.doesNotMatch(css(), /button\.cl\.today/);
  });
});
