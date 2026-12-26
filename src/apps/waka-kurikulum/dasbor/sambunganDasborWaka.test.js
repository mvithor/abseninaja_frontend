// Sambungan dasbor Waka: permintaan tetap (tidak naik mengikuti isi antrean), daftar hanya diminta untuk tab yang terbuka,
// tujuan tiap tombol, semester arsip, dan keadaan kosong atau gagal.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/apps/waka-kurikulum/dasbor/DasborWaka.jsx',
    data: 'src/apps/waka-kurikulum/dasbor/useDasborWaka.js',
    kerja: 'src/apps/waka-kurikulum/dasbor/KartuKerja.jsx',
    samping: 'src/apps/waka-kurikulum/dasbor/KartuSamping.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async (url, opsi) => { globalThis.__uji.panggil.push([url, opsi?.params]); if (globalThis.__uji.jawab) return globalThis.__uji.jawab(url, opsi?.params); return { data: { data: [], meta: { total: 0 } } }; } };',
      'useSemesterTerpilih(\\.js)?$': 'export const useSemesterTerpilih = () => globalThis.__uji.semester; export const labelSemester = (s) => s?.label ?? "";',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
      'kanalValidasi(\\.js)?$': 'export const bukaTabValidasi = (...a) => globalThis.__uji.tab.push(a); export const useDengarValidasi = () => {};',
      'Dialog(Setujui|Tolak)(\\.jsx)?$': 'export default function DialogKeputusan() { return null; }',
      'GuruBelumLengkapCard$': 'export default function GuruBelumLengkapCard() { return null; }',
    },
  });
});

const BASE = '/api/v1/waka-kurikulum/perangkat-ajar';
const AKAR = '/dashboard/waka-kurikulum';
const r = (lain = {}) => ({ total: 4, disetujui: 1, menunggu_validasi: 1, perlu_revisi: 1, belum_unggah: 1, terlambat: 1, ...lain });
const RINGKASAN = { total_guru: 2, ringkasan: r(), kelengkapan_persen: 75, per_jenis: [{ jenis: { kode: 'cp', label: 'Capaian', label_singkat: 'CP' }, ringkasan: r() }], guru_belum_lengkap: [] };

const kueri = (tab, ringkasan = r(), jawab = undefined) => {
  const daftar = [];
  globalThis.__uji = {
    jawab,
    panggil: [],
    useQuery: (o) => { daftar.push(o); return { data: o.queryKey.length === 2 ? { ringkasan } : undefined }; },
  };
  renderDangkal(() => { m.data.default({ semesterId: 's1', tab }); return null; });
  return daftar;
};
const jalan = async (daftar) => { for (const q of daftar.filter((x) => x.enabled)) await q.queryFn(); return globalThis.__uji.panggil; };

describe('permintaan dasbor', () => {
  it('tab validasi: empat permintaan tetap, tanpa permintaan per baris', async () => {
    const panggil = await jalan(kueri('M', r({ menunggu_validasi: 900 })));
    assert.deepEqual(panggil.map(([url]) => url), [
      `${BASE}/ringkasan`, `${BASE}/deadline`, `${BASE}/permintaan-buka-kunci`, `${BASE}/validasi/antrean`,
    ]);
    assert.deepEqual(panggil[3][1], { semester_ajaran_id: 's1', page: 1, limit: 20 });
  });

  it('daftar diminta hanya untuk tab yang dibuka', async () => {
    const lewat = await jalan(kueri('L'));
    assert.equal(lewat.length, 4);
    assert.deepEqual(lewat[3], [`${BASE}/lewat-tenggat`, { semester_ajaran_id: 's1', page: 1, limit: 20 }]);
    assert.equal((await jalan(kueri('K'))).length, 3);
  });

  it('lewat tenggat: `pengingat_bisa` diambil dari meta jawaban yang sama', async () => {
    const hasil = async (meta) => {
      const daftar = kueri('L', r(), () => ({ data: { data: [], meta: { total: 0, ...meta } } }));
      return daftar.filter((q) => q.enabled).at(-1).queryFn();
    };
    assert.equal((await hasil({ pengingat_bisa: false })).pengingatBisa, false);
    assert.equal('pengingatBisa' in await hasil({ pengingat_bisa: true }), false);
    assert.equal('pengingatBisa' in await hasil({}), false);
    assert.equal(globalThis.__uji.panggil.length, 1);
  });

  it('server lama: lewat tenggat dan perlu revisi jatuh ke daftar guru dengan saringannya', async () => {
    const lama = (url) => {
      if (url.endsWith('/lewat-tenggat')) throw { response: { status: 404, data: {} } };
      // Antrean lama mengabaikan `status`: butirnya yang menunggu validasi, tanpa kunci `status`.
      if (url.endsWith('/validasi/antrean')) return { data: { data: [{ dokumen_id: 'd1' }], meta: { total: 1 } } };
      return { data: { data: [], meta: { total: 0 } } };
    };
    for (const [tab, status] of [['L', 'terlambat'], ['R', 'perlu_revisi']]) {
      const panggil = await jalan(kueri(tab, r(), lama));
      assert.equal(panggil.length, 5, tab);
      assert.deepEqual(panggil[4], [`${BASE}/guru`, { semester_ajaran_id: 's1', status, page: 1, limit: 20 }]);
    }
  });

  it('server baru: perlu revisi per dokumen dari antrean, tanpa daftar guru', async () => {
    const baru = () => ({ data: { data: [{ dokumen_id: 'd1', status: 'perlu_revisi' }], meta: { total: 1 } } });
    const daftar = kueri('R', r(), baru);
    const panggil = await jalan(daftar);
    assert.deepEqual(panggil.slice(3), [[`${BASE}/validasi/antrean`, { semester_ajaran_id: 's1', status: 'perlu_revisi', page: 1, limit: 20 }]]);
  });

  it('tab berjumlah nol tidak meminta daftarnya', async () => {
    const kosong = r({ menunggu_validasi: 0, perlu_revisi: 0, terlambat: 0 });
    for (const tab of ['M', 'L', 'R']) assert.equal((await jalan(kueri(tab, kosong))).length, 3, tab);
  });

  it('kunci kueri berada di bawah kunci yang disegarkan sesudah validasi, keputusan, dan perubahan tenggat', () => {
    const awalan = kueri('L').map((q) => q.queryKey[0]);
    assert.deepEqual([...new Set(awalan)].sort(), ['waka-perangkat-ringkasan', 'waka-permintaan-buka-kunci']);
  });
});

const halaman = ({ arsip = false, ringkasan = {}, semester = {} } = {}) => {
  const catatan = { navigasi: [], tab: [] };
  globalThis.__uji = {
    state: { user: { name: 'Anwar Fauzi' } },
    navigate: (ke) => catatan.navigasi.push(ke),
    tab: catatan.tab,
    queryClient: {},
    konteks: () => {},
    semester: { options: [{ id: 's1' }], semesterId: 's1', semesterTerpilih: { id: 's1', label: 'Ganjil 2026/2027' }, isArsip: arsip, setSemesterId: () => {}, isLoading: false, ...semester },
    useQuery: (o) => (o.queryKey.length === 2 && o.queryKey[0] === 'waka-perangkat-ringkasan'
      ? { data: RINGKASAN, dataUpdatedAt: Date.now(), ...ringkasan }
      : { data: undefined }),
  };
  let pohon;
  const d = renderDangkal(() => { pohon = m.halaman.default(); return pohon; });
  return { catatan, d, ambil: () => pohon, render: () => { d.render(); return pohon; } };
};

describe('halaman', () => {
  it('sapaan memakai nama akun, tanpa banner arsip pada semester aktif', () => {
    const p = halaman().ambil();
    assert.match(cariNama(p, 'KepalaHalaman').props.judul, /^Selamat (pagi|siang|sore|malam), Anwar Fauzi$/);
    assert.equal(cariNama(p, 'BannerArsip'), null);
  });

  it('tiap tautan membuka halaman tujuan dengan semester dan saringannya', () => {
    const h = halaman();
    const p = h.ambil();
    const progres = cariNama(p, 'KartuProgres').props;
    progres.onBukaStatus('belum_unggah');
    progres.onBukaJenis('cp');
    cariNama(p, 'KartuTenggat').props.onSemua();
    cariNama(p, 'KartuKerja').props.onBukaKunci();
    cariNama(p, 'KartuKerja').props.onGuru(7);
    cariNama(p, 'KartuKerja').props.onGuru('../x');
    cariNama(p, 'GuruBelumLengkapCard').props.onLihatSemua();
    assert.deepEqual(h.catatan.navigasi, [
      `${AKAR}/perangkat-ajar?semester=s1&status=belum_unggah`,
      `${AKAR}/perangkat-ajar?semester=s1&jenis=cp`,
      `${AKAR}/deadline?semester=s1`,
      `${AKAR}/perangkat-ajar/permintaan-buka-kunci?semester=s1`,
      `${AKAR}/perangkat-ajar/guru/7?semester=s1`,
      `${AKAR}/perangkat-ajar?semester=s1&status=belum_unggah`,
    ]);
  });

  it('periksa membuka tab validasi; pada semester arsip membuka detail guru dan banner tampil', () => {
    const butir = { dokumen_id: 'd1', guru: { id: 3 } };
    const aktif = halaman();
    cariNama(aktif.ambil(), 'KartuKerja').props.onPeriksa(butir);
    assert.deepEqual(aktif.catatan.tab, [[3, 'd1', 's1']]);
    assert.deepEqual(aktif.catatan.navigasi, []);

    const arsip = halaman({ arsip: true });
    cariNama(arsip.ambil(), 'KartuKerja').props.onPeriksa(butir);
    assert.deepEqual(arsip.catatan.tab, []);
    assert.deepEqual(arsip.catatan.navigasi, [`${AKAR}/perangkat-ajar/guru/3?semester=s1`]);
    cariNama(arsip.ambil(), 'BannerArsip').props.onBukaArsip();
    assert.equal(arsip.catatan.navigasi.at(-1), `${AKAR}/arsip`);
  });

  it('setujui dan tolak membuka dialog yang sama dengan halaman Permintaan Buka Kunci', () => {
    for (const mode of ['onSetujui', 'onTolak']) {
      const h = halaman();
      assert.equal(cariNama(h.ambil(), 'DialogKeputusan'), null);
      cariNama(h.ambil(), 'KartuKerja').props[mode]({ id: 'p1' });
      const dialog = cariNama(h.render(), 'DialogKeputusan');
      assert.equal(dialog.props.target.id, 'p1');
      dialog.props.onSelesai('Selesai');
      assert.equal(cariNama(h.render(), 'DialogKeputusan'), null);
    }
  });

  it('belum ada penugasan, belum ada semester, dan gagal memuat', () => {
    const tanpa = halaman({ ringkasan: { data: { total_guru: 0, ringkasan: r({ total: 0 }), per_jenis: [] } } }).ambil();
    assert.ok(cariNama(tanpa, 'KartuTanpaPenugasan'));
    assert.equal(cariNama(tanpa, 'KartuKerja'), null);

    const semester = halaman({ semester: { semesterId: null, semesterTerpilih: null }, ringkasan: { data: undefined } }).ambil();
    assert.equal(cariNama(semester, 'KeadaanKosong').props.judul, 'Belum ada semester ajaran');

    let diulang = 0;
    const gagal = halaman({
      ringkasan: { data: undefined, isError: true, error: { response: { data: { msg: 'Semester ajaran tidak valid' } } }, refetch: () => { diulang += 1; } },
    }).ambil();
    const kartu = cariNama(gagal, 'KeadaanGagal');
    assert.equal(kartu.props.pesan, 'Semester ajaran tidak valid');
    kartu.props.onUlang();
    assert.equal(diulang, 1);
  });
});

describe('kartu Perlu ditindak', () => {
  const kerja = (lain = {}) => {
    globalThis.__uji = {};
    let pohon;
    renderDangkal(() => {
      pohon = m.kerja.default({
        tab: 'M', onTab: () => {}, ringkasan: r({ menunggu_validasi: 7 }), daftar: [], antrean: {}, kunci: { data: { total: 3, list: [] } },
        guruLewat: {}, guruRevisi: {}, onPeriksa: () => {}, onSetujui: () => {}, onTolak: () => {}, onGuru: () => {},
        onBukaStatus: () => {}, onBukaKunci: () => {}, ...lain,
      });
      return pohon;
    });
    return pohon;
  };

  it('judul tanpa kata ganti dan jumlah keputusan = validasi ditambah buka kunci', () => {
    const k = cariNama(kerja(), 'Kartu').props;
    assert.equal(k.judul, 'Perlu ditindak');
    assert.equal(k.sub, '10 menunggu keputusan');
    assert.doesNotMatch(k.info.teks, /kamu|Anda|—/);
  });

  it('antrean buka kunci yang belum diketahui tidak disebut nol', () => {
    const p = kerja({ ringkasan: r({ menunggu_validasi: 0 }), kunci: {} });
    assert.equal(cariNama(p, 'Kartu').props.sub, undefined);
    const tab = cariSemua(p, (e) => e.type === 'button' && e.props.role === 'tab');
    assert.deepEqual(tab.map(teksPohon), ['Menunggu validasi0', 'Buka kunci-', 'Lewat tenggat1', 'Perlu revisi1']);
  });

  it('panah kiri dan kanan berpindah tab dan berputar', () => {
    const pindah = [];
    const tab = cariSemua(kerja({ onTab: (k) => pindah.push(k) }), (e) => e.type === 'button' && e.props.role === 'tab');
    tab[0].props.onKeyDown({ key: 'ArrowLeft', preventDefault: () => {} });
    tab[0].props.onKeyDown({ key: 'ArrowRight', preventDefault: () => {} });
    assert.deepEqual(pindah, ['R', 'K']);
  });
});

describe('luring, pemberitahuan, dan server tanpa rute buka kunci', () => {
  it('daftar semester tertahan karena luring: Coba lagi, bukan "belum ada semester"', () => {
    let diulang = 0;
    const p = halaman({
      semester: { semesterId: null, semesterTerpilih: null, luring: true, refetch: () => { diulang += 1; } }, ringkasan: { data: undefined },
    }).ambil();
    assert.equal(cariNama(p, 'KeadaanKosong'), null);
    cariNama(p, 'KeadaanGagal').props.onUlang();
    assert.equal(diulang, 1);
  });

  it('pemberitahuan keputusan buka kunci membawa rinciannya', () => {
    const h = halaman();
    const toast = [];
    globalThis.__uji.konteks = (t) => toast.push(t);
    h.render();
    cariNama(h.ambil(), 'KartuKerja').props.onSetujui({ id: 'p1' });
    cariNama(h.render(), 'DialogKeputusan').props.onSelesai('Permintaan disetujui', 'Guru 1 bisa mengunggah sampai 9 Jan 2099.');
    assert.deepEqual(toast, [{ judul: 'Permintaan disetujui', teks: 'Guru 1 bisa mengunggah sampai 9 Jan 2099.' }]);
  });

  it('tab buka kunci pada server tanpa rutenya: keterangan, tanpa Coba lagi', () => {
    globalThis.__uji = {};
    let pohon;
    const error = Object.assign(new Error('404'), { response: { status: 404, data: { msg: 'Not Found' } } });
    renderDangkal(() => {
      pohon = m.kerja.default({
        tab: 'K', onTab: () => {}, ringkasan: r(), daftar: [], antrean: {}, kunci: { error, isError: true, refetch: () => {} },
        guruLewat: {}, guruRevisi: {}, onPeriksa: () => {}, onSetujui: () => {}, onTolak: () => {}, onGuru: () => {},
        onBukaStatus: () => {}, onBukaKunci: () => {},
      });
      return pohon;
    });
    const tab = cariNama(pohon, 'BukaKunci');
    const panel = tab.type(tab.props);
    const isi = panel.type(panel.props);
    assert.equal(isi.type.name, 'KeadaanKosong');
    assert.equal(isi.props.judul, 'Belum tersedia');
    assert.match(isi.props.teks, /belum tersedia/);
  });
});

describe('kartu kelengkapan', () => {
  it('angka dari server dan tiap angka membuka daftar guru', () => {
    globalThis.__uji = {};
    const buka = [];
    let pohon;
    renderDangkal(() => { pohon = m.samping.KartuKelengkapan({ data: RINGKASAN, onBukaStatus: (s) => buka.push(s) }); return pohon; });
    cariSemua(pohon, (e) => e.type === 'button').forEach((b) => b.props.onClick());
    assert.deepEqual(buka, ['', 'disetujui', '']);
  });
});

describe('tombol Ingatkan pada daftar lewat tenggat', () => {
  const baris = (lain = {}) => ({ guru: { id: 7, nama: 'Sri' }, belum_unggah: 2, dokumen: [], diingatkan_pada: null, ...lain });
  const gambar = (data) => {
    globalThis.__uji = {};
    const pohon = renderDangkal(() => m.kerja.default({
      tab: 'L', onTab: () => {}, ringkasan: r(), daftar: [], antrean: {}, kunci: { data: { total: 0, list: [] } },
      guruLewat: { data }, guruRevisi: {}, onPeriksa: () => {}, onSetujui: () => {}, onTolak: () => {}, onGuru: () => {},
      onBukaStatus: () => {}, onBukaKunci: () => {}, pengingat: { sudahGuru: () => false, sedang: '', kirim: () => {} },
    })).render();
    const panel = cariNama(pohon, 'LewatTenggat');
    const isi = renderDangkal(panel.type, panel.props).render();
    return renderDangkal(isi.type, isi.props).render();
  };
  const tombol = (lain, b = baris()) => cariSemua(gambar({ rute: 'lewat', baris: [b], total: 1, ...lain }), (e) => e.type?.name === 'TombolIngatkan');

  it('true dan tanpa kunci: ditawarkan; false: diganti Rincian dan ajakan pengingat hilang', () => {
    assert.equal(tombol({ pengingatBisa: true }).length, 1);
    assert.equal(tombol({}).length, 1);
    assert.equal(tombol({ pengingatBisa: false }).length, 0);
    const mati = gambar({ rute: 'lewat', baris: [baris()], total: 1, pengingatBisa: false });
    assert.match(teksPohon(mati), /Rincian/);
    assert.doesNotMatch(teksPohon(mati), /cukup satu pengingat/);
  });

  it('false: guru yang sudah diingatkan hari ini tetap bertanda', () => {
    const [t] = tombol({ pengingatBisa: false }, baris({ diingatkan_pada: '2026-12-24T01:00:00Z' }));
    assert.equal(t.props.terkirim, true);
  });
});
