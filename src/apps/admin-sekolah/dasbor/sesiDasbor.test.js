// Sesi mengajar di dasbor memakai data halaman Sesi Mengajar (GET monitoring/sesi, satu sesi = satu blok).
// Data contoh hanya ada di berkas uji ini.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { muatModulUji, renderDangkal, cariNama, cariSemua, teksPohon } from '../../../utils/ujiKomponen.js';

const RUTE = '/dashboard/admin-sekolah/sesi';
let m;

before(async () => {
  m = await muatModulUji({
    sumber: 'src/apps/admin-sekolah/dasbor/sumber/sesi.js',
    aturan: 'src/apps/admin-sekolah/sesi/aturan.js',
    api: 'src/apps/admin-sekolah/sesi/api.js',
    cache: 'src/utils/cacheSesi.js',
    kartu: 'src/apps/admin-sekolah/dasbor/blok/SesiMengajar.jsx',
    tabel: 'src/apps/admin-sekolah/dasbor/blok/TabelSesi.jsx',
    antrean: 'src/apps/admin-sekolah/dasbor/blok/PerluDitindaklanjuti.jsx',
    ringkasan: 'src/apps/admin-sekolah/dasbor/blok/Ringkasan.jsx',
    keadaan: 'src/apps/admin-sekolah/dasbor/useKeadaan.js',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `export default {
        get: (url) => globalThis.__klien.get(url),
        post: (url, badan) => globalThis.__klien.post(url, badan),
      };`,
      'konteksToast\\.js$': 'export const useToast = () => (toast) => globalThis.__toast.push(toast);',
    },
  });
});

const mentah = (id, lebih) => ({
  sesi_id: id, jadwal_ids: [id, `${id}-2`], jam_mulai: '07:00', jam_selesai: '08:30', jam_ke_awal: 1, jam_ke_akhir: 2,
  kelas: { id: 1, nama: 'X RPL 1', jurusan: 'RPL' }, mapel: { id: 3, nama: 'Matematika' },
  guru: { pegawai_id: 9, nama: 'Sri Wahyuni, S.Pd.' }, status: 'belum_diisi', hadir: null, total: null,
  jurnal_terisi: false, wajib_isi: true, diingatkan_pada: null, bisa_diingatkan: true, boleh_lagi_pada: null, ...lebih,
});
const metaMentah = (lebih) => ({
  tanggal: '2027-01-25', hari_ini: '2027-01-25', zona: 'Asia/Jakarta', zona_label: 'WIB', jam_server: '11:30', keadaan: 'ada',
  keterangan_libur: null, sumber: 'jadwal', diperbarui_pada: '2027-01-25T04:30:00.000Z', jeda: [], ...lebih,
});
const jawaban = (baris, meta) => m.aturan.petakanDaftar({ data: baris, meta: metaMentah(meta) });
const galatHttp = (status, data = {}, headers = {}) => Object.assign(new Error(String(status)), { response: { status, data, headers } });
const susun = (baris, meta) => {
  const hasil = jawaban(baris, meta);
  return m.sumber.susunSesi(hasil.daftar, hasil.meta);
};

describe('urutan dan hitungan sesi dasbor', () => {
  it('yang perlu perhatian di atas; guru nonaktif dan berhalangan paling akhir; lewat menurut jam server', () => {
    const terurut = susun([
      mentah('halangan', { status: 'guru_berhalangan', jam_mulai: '06:00', jam_selesai: '06:45' }),
      mentah('isi', { status: 'sudah_diisi' }),
      mentah('nanti', { status: 'belum_mulai', jam_mulai: '13:00', jam_selesai: '14:00' }),
      mentah('kini', { status: 'berlangsung', jam_mulai: '10:15', jam_selesai: '11:45' }),
      mentah('lewat2', { jam_mulai: '08:30', jam_selesai: '10:00' }),
      mentah('lewat1'),
      mentah('nonaktif', { status: 'guru_nonaktif' }),
    ]);
    assert.deepEqual(terurut.map((s) => s.sesiId), ['lewat1', 'lewat2', 'kini', 'nanti', 'isi', 'halangan', 'nonaktif']);
    assert.deepEqual(terurut.map((s) => s.lewatMenit), [180, 90, null, null, null, null, null]);
    assert.equal(terurut[0].kunci, 's:lewat1');
  });

  it('hanya "belum diisi" yang wajib yang perlu diingatkan; berhalangan tidak dihitung belum diisi', () => {
    const terurut = susun([
      mentah('a'),
      mentah('b', { status: 'guru_berhalangan', bisa_diingatkan: false }),
      mentah('c', { wajib_isi: false }),
      mentah('d', { status: 'berlangsung' }),
    ]);
    assert.deepEqual(terurut.filter(m.sumber.perluDiingatkan).map((s) => s.sesiId), ['a']);
  });

  it('delapan baris dan catatannya', () => {
    const terurut = susun(Array.from({ length: 12 }, (_v, i) => mentah(`s${i}`)));
    assert.equal(m.sumber.pilihSesi(terurut).length, 8);
    assert.equal(m.sumber.catatanSesi(8, 120), 'Menampilkan 8 dari 120 sesi. Yang belum diisi dan sedang berlangsung ada di atas.');
    assert.equal(m.sumber.catatanSesi(3, 3), 'Menampilkan 3 sesi.');
    assert.equal(m.sumber.rentangJam(terurut[0]), '07:00 sampai 08:30');
  });

  it('hasil kueri: 404 rute menjadi "belum tersedia", 403 membuang data lama, gangguan lain mempertahankannya', () => {
    const data = jawaban([mentah('a')]);
    const bentuk = (error, isi = data) => m.sumber.bentukKueriSesi({ data: isi, error, refetch() {} });
    assert.equal(bentuk(null).data.tanggal, '2027-01-25');
    assert.equal(m.sumber.sesiSegar(bentuk(null).data, '2027-01-25'), true);
    assert.equal(m.sumber.sesiSegar(bentuk(null).data, '2027-01-26'), false);
    const belum = bentuk(galatHttp(404, { error: 'Endpoint not found' }), undefined);
    assert.deepEqual([belum.data.belumTersedia, belum.error, m.sumber.sesiSegar(belum.data, '2027-01-25')], [true, null, false]);
    assert.equal(bentuk(galatHttp(403)).data, undefined);
    assert.equal(bentuk(galatHttp(500)).data.daftar.length, 1);
    assert.equal(bentuk(galatHttp(500)).error.response.status, 500);
  });
});

/** Konteks hook untuk render dangkal; `daftar` = data kueri sesi hari ini. */
const konteks = (daftar, lain) => {
  const kunci = [];
  globalThis.__toast = [];
  globalThis.__uji = {
    state: { user: { userId: 'u1', sekolahId: 's1', role: 'admin sekolah', timezone_sekolah: 'Asia/Jakarta' } },
    queryClient: new QueryClient(),
    useQuery: (opsi) => {
      kunci.push(opsi.queryKey);
      if (opsi.queryKey[0] === 'sesi-mengajar') return { data: daftar, error: null, refetch() {} };
      return { data: opsi.queryKey[0].startsWith('perizinan') ? [] : undefined, error: null, refetch() {} };
    },
    useMutation: () => ({ mutate() {}, isPending: false }),
    ...lain,
  };
  return kunci;
};
const pasang = (komponen, props) => {
  const r = renderDangkal(komponen, props);
  const pohon = r.render();
  r.bongkar();
  return pohon;
};
const hariSekolah = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const hariIni = (baris, lebih) => jawaban(baris, { tanggal: hariSekolah(), hari_ini: hariSekolah(), ...lebih });

describe('satu permintaan untuk semua blok', () => {
  it('kartu, antrean, dan keadaan memakai kunci kueri halaman Sesi', () => {
    const kunci = konteks(hariIni([mentah('a')]));
    pasang(m.kartu.default, {});
    pasang(m.antrean.default, {});
    pasang(() => { m.keadaan.default(); return null; }, {});
    const halaman = m.api.opsiDaftarSesi({}, { userId: 'u1', sekolahId: 's1', tanggal: null, hariSekolah: hariSekolah() }).queryKey;
    const milikSesi = kunci.filter((k) => k[0] === 'sesi-mengajar');
    assert.ok(milikSesi.length >= 3);
    for (const k of milikSesi) assert.deepEqual(k, halaman);
    assert.equal(kunci.some((k) => k[0] === 'dasbor' && k[1] === 'sesi'), false);
  });
});

/** Fungsi `children` milik IsiKueri dijalankan dengan datanya. */
const isiKartu = (pohon) => {
  const isi = cariNama(pohon, 'IsiKueri').props;
  return isi.children(isi.kueri.data);
};

describe('kartu "Sesi mengajar hari ini"', () => {
  it('"Lihat semua sesi" menuju halaman Sesi, tanpa dialog', () => {
    konteks(hariIni([mentah('a')]));
    const pohon = pasang(m.kartu.default, {});
    const aksi = cariNama(pohon, 'Kartu').props.aksi;
    assert.equal(aksi.props.to, RUTE);
    assert.equal(teksPohon(aksi), 'Lihat semua sesi');
    assert.equal(aksi.props['aria-haspopup'], undefined);
    assert.equal(cariSemua(pohon, (_el, n) => n === 'DialogDasbor').length, 0);
    assert.equal(cariNama(isiKartu(pohon), 'TabelSesi').props.baris[0].sesiId, 'a');
  });

  it('keadaan selain "ada" memakai blok kosong yang sesuai', () => {
    const kosong = (keadaan) => {
      konteks(hariIni([], { keadaan }));
      const data = hariIni([], { keadaan });
      const isi = cariNama(isiKartu(pasang(m.kartu.default, {})), 'SesiKosong');
      return pasang(isi.type, { ...isi.props, meta: data.meta }).props;
    };
    assert.match(kosong('libur').keterangan, /^Hari libur\./);
    assert.equal(kosong('belum_ada_jadwal').judul, 'Belum ada jadwal pelajaran');
    assert.equal(kosong('belum_ada_jadwal').aksi, undefined);
    assert.equal(kosong('tanpa_sesi').judul, 'Tidak ada sesi hari ini');
    assert.equal(kosong('tanpa_sesi').aksi.props.children, 'Lihat jadwal pelajaran');
  });

  it('rute belum terpasang (404): kartu menyatakan datanya belum tersedia, tanpa galat dan tanpa baris', () => {
    konteks(undefined, {
      useQuery: (opsi) => (opsi.queryKey[0] === 'sesi-mengajar'
        ? { data: undefined, error: galatHttp(404, { error: 'Endpoint not found' }), refetch() {} }
        : { data: undefined, error: null, refetch() {} }),
    });
    const { kueri } = cariNama(pasang(m.kartu.default, {}), 'IsiKueri').props;
    assert.deepEqual([kueri.data.belumTersedia, kueri.error], [true, null]);
  });

  it('belum ada jadwal: tidak ada tombol "Lihat semua sesi"', () => {
    konteks(hariIni([], { keadaan: 'belum_ada_jadwal' }));
    assert.equal(cariNama(pasang(m.kartu.default, {}), 'Kartu').props.aksi, null);
  });
});

describe('tabel sesi', () => {
  const label = (status, alasan) => teksPohon(pasang(m.tabel.StatusSesi, { status, alasan }));

  it('label status, termasuk guru berhalangan', () => {
    assert.deepEqual(
      ['belum_diisi', 'berlangsung', 'belum_mulai', 'sudah_diisi', 'guru_nonaktif', 'guru_berhalangan'].map((s) => label(s)),
      ['Belum diisi', 'Berlangsung', 'Belum mulai', 'Sudah diisi', 'Guru nonaktif', 'Guru izin atau sakit'],
    );
    assert.equal(label('guru_berhalangan', 'sakit'), 'Guru sakit');
  });

  it('status dan aksesibilitas menyebut pengganti dan jam yang belum berpengganti', () => {
    konteks();
    const penggantian = { lengkap: false, pengganti: [{ pegawai_id: 41, nama: 'Budi' }, { pegawai_id: 42, nama: 'Sari' }] };
    const baris = susun([mentah('ganti', { penggantian, menunggu_pengganti: true, bisa_diingatkan: false })]);
    const pohon = pasang(m.tabel.default, { baris, label: 'Sesi' });
    assert.equal(cariSemua(pohon, (el) => el.props['aria-label'] === 'Belum diisi (pengganti: Budi, Sari), Sebagian jam belum berpengganti, Matematika X RPL 1').length, 1);
    assert.match(teksPohon(pasang(m.tabel.StatusSesi, { status: baris[0].status, penggantian: baris[0].penggantian })), /Belum diisi \(pengganti: Budi, Sari\)Sebagian jam belum berpengganti/);
  });

  it('hanya baris belum diisi yang bisa diklik; guru kosong tampil "-"', () => {
    konteks();
    const baris = susun([mentah('a'), mentah('b', { status: 'guru_berhalangan', guru: null, kelas: { id: 2, nama: 'XI AKL' } })]);
    const pohon = pasang(m.tabel.default, { baris, label: 'Sesi' });
    assert.equal(cariSemua(pohon, (el, n) => n === 'TableRow' && el.props.onClick).length, 1);
    assert.equal(cariSemua(pohon, (el) => el.props['aria-label'] === 'Belum diisi, Matematika X RPL 1').length, 1);
    assert.equal(cariSemua(pohon, (el, n) => n === 'TableCell' && el.props.children === '-').length, 1);
  });

  it('blok sebagian digantikan yang sudah diisi tetapi masih bisa diingatkan juga bisa diklik', () => {
    konteks();
    const penggantian = { lengkap: false, pengganti: [{ pegawai_id: 41, nama: 'Budi' }] };
    const baris = susun([
      mentah('a', { status: 'sudah_diisi', penggantian }),
      mentah('b', { status: 'sudah_diisi', penggantian, bisa_diingatkan: false, kelas: { id: 2, nama: 'XI AKL' } }),
      mentah('c', { status: 'sudah_diisi', kelas: { id: 3, nama: 'XII MM' } }),
    ]);
    const pohon = pasang(m.tabel.default, { baris, label: 'Sesi' });
    assert.equal(cariSemua(pohon, (el, n) => n === 'TableRow' && el.props.onClick).length, 1);
    assert.equal(cariSemua(pohon, (el) => el.props['aria-label'] === 'Sudah diisi, Sebagian jam belum berpengganti, Matematika X RPL 1').length, 1);
  });
});

/** Popover baris pertama, dengan `useMutation` yang diteruskan ke TanStack sungguhan. */
function popover(sesi, post) {
  const klien = new QueryClient();
  const kirim = [];
  let pengamat;
  konteks(undefined, {
    queryClient: klien,
    useMutation: (opsi) => {
      pengamat ??= new MutationObserver(klien, opsi);
      pengamat.setOptions(opsi);
      return { isPending: false, mutate: (isi) => { pengamat.mutate(isi).catch(() => {}); } };
    },
  });
  globalThis.__klien = { post: async (url, badan) => { kirim.push([url, badan]); return post(); } };
  const induk = renderDangkal(m.tabel.default, { baris: [sesi], label: 'Sesi' });
  cariSemua(induk.render(), (el, n) => n === 'TableRow' && el.props.onClick)[0].props.onClick({ currentTarget: 'pemicu' });
  const jenis = cariNama(induk.render(), 'IsiPopover');
  let ditutup = 0;
  const layar = renderDangkal(jenis.type, { ...jenis.props, onTutup: () => { ditutup += 1; } });
  const tombol = (teks) => cariSemua(layar.render(), (el, n) => n === 'Button' && teksPohon(el) === teks)[0];
  return { layar, tombol, kirim, ditutup: () => ditutup };
}
const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 20); });

describe('popover pengingat', () => {
  const satu = (lebih) => susun([mentah('sesi-1', lebih)])[0];

  it('rincian menyebut jam yang belum berpengganti', () => {
    const p = popover(satu({ penggantian: { lengkap: false, pengganti: [{ pegawai_id: 41, nama: 'Budi' }] } }), () => ({}));
    assert.match(teksPohon(p.layar.render()), /Sebagian jam belum berpengganti/);
    assert.doesNotMatch(teksPohon(popover(satu(), () => ({})).layar.render()), /Sebagian jam belum berpengganti/);
  });

  it('mengirim sesi_id lalu memberi tahu dan menutup', async () => {
    m.cache.naikkanGenerasiSesi();
    const p = popover(satu(), () => ({ data: { data: { diantrekan: true, dikirim_pada: '2027-01-25T04:30:00Z', boleh_lagi_pada: '2027-01-25T05:00:00Z' } } }));
    p.tombol('Ingatkan guru').props.onClick();
    await tunggu();
    assert.deepEqual(p.kirim, [['/api/v1/admin-sekolah/monitoring/sesi/ingatkan', { jadwal_id: 'sesi-1' }]]);
    assert.deepEqual(globalThis.__toast.map((t) => [t.judul, t.teks]), [
      ['Pengingat diantrekan', 'Untuk Sri Wahyuni. Bisa diingatkan lagi 12.00 WIB.'],
    ]);
    assert.equal(p.ditutup(), 1);
  });

  it('blok sebagian digantikan yang sudah diisi: "Ingatkan guru" mengikuti server dan terkirim', async () => {
    m.cache.naikkanGenerasiSesi();
    const penggantian = { lengkap: false, pengganti: [{ pegawai_id: 41, nama: 'Budi' }] };
    const p = popover(satu({ status: 'sudah_diisi', penggantian }), () => ({ data: { data: { diantrekan: true, dikirim_pada: '2027-01-25T04:30:00Z', boleh_lagi_pada: '2027-01-25T05:00:00Z' } } }));
    p.tombol('Ingatkan guru').props.onClick();
    await tunggu();
    assert.deepEqual(p.kirim, [['/api/v1/admin-sekolah/monitoring/sesi/ingatkan', { jadwal_id: 'sesi-1' }]]);
    assert.equal(p.ditutup(), 1);
  });

  it('rute belum terpasang: pesan jujur di popover, tanpa toast sukses', async () => {
    m.cache.naikkanGenerasiSesi();
    const p = popover(satu(), () => { throw galatHttp(404, { error: 'Endpoint not found' }); });
    p.tombol('Ingatkan guru').props.onClick();
    await tunggu();
    assert.match(teksPohon(cariNama(p.layar.render(), 'Galat')), /Fitur pengingat belum tersedia\./);
    assert.equal(globalThis.__toast.length, 0);
  });

  it('429: tombol mati sepanjang Retry-After penuh, bukan 30 detik', async () => {
    m.cache.naikkanGenerasiSesi();
    const p = popover(satu(), () => { throw galatHttp(429, { kode: 'TERLALU_SERING' }, { 'retry-after': '1800' }); });
    p.tombol('Ingatkan guru').props.onClick();
    await tunggu();
    assert.equal(p.tombol('Ingatkan guru').props.disabled, true);
    const teks = teksPohon(p.layar.render());
    const lagi = m.aturan.jamBerzona('Asia/Jakarta', Date.now() + 1800_000);
    assert.ok(teks.includes(`Bisa diingatkan lagi ${lagi}.`), teks);
    // Popover ditutup lalu dibuka lagi: jedanya tetap berlaku.
    assert.equal(popover(satu(), () => ({})).tombol('Ingatkan guru').props.disabled, true);
  });

  it('server tidak membolehkan: tanpa tombol Ingatkan; "Lihat sesi" membuka rincian sesinya', () => {
    m.cache.naikkanGenerasiSesi();
    const p = popover(satu({ bisa_diingatkan: false }), () => ({}));
    assert.equal(p.tombol('Ingatkan guru'), undefined);
    assert.equal(p.tombol('Lihat sesi').props.to, `${RUTE}?sesi=sesi-1`);
  });

  it('masih dalam jeda server: tombol mati dengan jam boleh lagi', () => {
    m.cache.naikkanGenerasiSesi();
    const nanti = new Date(Date.now() + 600_000).toISOString();
    const p = popover(satu({ bisa_diingatkan: false, boleh_lagi_pada: nanti, diingatkan_pada: new Date().toISOString() }), () => ({}));
    assert.equal(p.tombol('Sudah diingatkan').props.disabled, true);
    assert.equal(p.tombol('Pengingat terkirim'), undefined, 'server hanya memastikan diantrekan');
  });
});

describe('tautan sesi di blok lain', () => {
  it('"Perlu ditindaklanjuti": "Lihat sesi" membuka rincian sesinya di halaman Sesi; berhalangan tidak ikut', () => {
    konteks(hariIni([mentah('a'), mentah('b', { status: 'guru_berhalangan' })]));
    const pohon = pasang(m.antrean.default, {});
    assert.equal(cariSemua(pohon, (el, n) => n === 'Tab' && el.props.label === 'Sesi belum diisi 1').length, 1);
    const baris = cariSemua(pohon, (_el, n) => n === 'BarisSesi');
    assert.equal(baris.length, 1);
    // Hanya id sesi di URL, tanpa nama.
    assert.equal(cariNama(pasang(baris[0].type, baris[0].props), 'Button').props.to, `${RUTE}?sesi=a`);
  });

  it('antrean menyebut pengganti dengan label sesi', () => {
    const penggantian = { lengkap: true, pengganti: [{ pegawai_id: 41, nama: 'Budi' }] };
    konteks(hariIni([mentah('a', { penggantian })]));
    const baris = cariNama(pasang(m.antrean.default, {}), 'BarisSesi');
    assert.match(cariNama(pasang(baris.type, baris.props), 'Baris').props.keterangan, /Belum diisi \(pengganti: Budi\)/);
  });

  it('ringkasan: sel "Sesi belum diisi" menuju halaman Sesi', () => {
    konteks();
    const jenis = m.ringkasan.Sel;
    const sel = { kunci: 'sesiBelumDiisi', label: 'Sesi belum diisi', nilai: '3', satuan: 'sesi', seri: [], selisih: { arah: null, teks: '' } };
    const pohon = pasang(jenis, { sel, indeks: 3 });
    assert.equal(pohon.props.to, RUTE);
    assert.equal(pohon.props['aria-haspopup'], undefined);
  });
});
