// Sambungan Beranda Orang Tua yang NYATA (halaman, hook, dan komponennya) dengan jawaban server tiruan: data per anak hanya
// ditempelkan bila server menyatakan bisa memilih anak, ringkasan server dipakai bila ada, dan jumlah permintaan tidak
// mengikuti jumlah baris.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';
import { jejakMenu } from '../../../layouts/admin-sekolah/jejakMenu.js';

const TIRUAN_HTTP = `
const jawab = (metode) => (url, opsi = {}) => {
  globalThis.__panggilan.push({ metode, url, params: opsi.params, headers: opsi.headers });
  return globalThis.__jawabHttp(url);
};
export default { get: jawab('GET'), put: jawab('PUT'), post: jawab('POST'), patch: jawab('PATCH') };
export const masukMobile = async () => {}; export const keluarMobile = async () => {}; export const siapkanSesiPemantauan = async () => {};
`;

let m;
before(async () => {
  m = await muatModulUji({
    beranda: 'src/views/apps/wali/BerandaWali.jsx',
    sumber: 'src/apps/wali/dasbor/useBeranda.js',
    lencana: 'src/layouts/wali/useMenuWali.js',
    pantau: 'src/components/wali-mobile/useMobileWali.js',
    isianAnak: 'src/components/wali-data/useAnakWali.js',
    lonceng: 'src/layouts/wali/LoncengWali.jsx',
    bawah: 'src/apps/wali/dasbor/KartuBawah.jsx',
    bilah: 'src/layouts/wali/BilahAtasWali.jsx',
    kartuAnak: 'src/apps/wali/dasbor/KartuAnak.jsx',
    penjelasan: 'src/apps/wali/dasbor/penjelasan.js',
  }, {
    tiruan: {
      'utils/axiosInstance$': TIRUAN_HTTP,
      'apiMobile$': TIRUAN_HTTP,
      'sesiMobile$': "export const useSesiMobile = () => ({ status: globalThis.__sesi ?? 'aktif', timeZone: 'Asia/Jakarta', userId: 7 }); export const potretSesiMobile = () => null;",
    },
  });
});

const FITUR = ['wali-pilih-anak-v1'];
const tugas = (id, n) => ({
  siswa_id: id, meta: { total: n },
  data: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i}`, judul: `Tugas ${id} ${i}`, status_pengumpulan: 'BELUM_KUMPUL', due_at: '2030-01-01T00:00:00Z' })),
});

/** Cache tiruan: kunci kuery (tanpa id akun) -> isi. */
// `agregat` null: server belum punya rute ringkasan (404).
const isiCache = ({ fitur = FITUR, anak = ['r', 's'], n = 2, gema, agregat = null } = {}) => ({
  'wali-mobile/beranda/nama-anak': { meta: { fitur }, data: anak.map((id) => ({ siswa_id: id, nama_siswa: `Anak ${id}` })) },
  'wali-mobile/beranda/izin': { data: [{ status: 'Menunggu' }] },
  'wali-anak': anak.map((id) => ({ id, nama: `Anak ${id}`, total_bagian: 4, bagian_lengkap: 1 })),
  'wali-beranda': agregat,
  ...Object.fromEntries(anak.map((id) => [`wali-mobile/beranda/tugas/${id}/${fitur.length > 0}`, tugas(gema || id, n)])),
});

const siapkan = (cache) => {
  const catatan = { kueri: [], batal: [], saringan: [], ulang: [] };
  globalThis.__sesi = undefined;
  globalThis.__panggilan = [];
  globalThis.__jawabHttp = () => new Promise(() => {});
  const cari = (kunci) => {
    const teks = kunci.join('/');
    const nama = Object.keys(cache).find((k) => teks === k || teks.startsWith(`${k}/`));
    return nama ? cache[nama] : undefined;
  };
  globalThis.__uji = {
    state: { user: { role: 'wali siswa', name: 'Ratna', userId: 7 }, customizer: {} },
    location: { pathname: '/dashboard/wali', search: '' },
    queryClient: {
      invalidateQueries: (saringan) => { catatan.batal.push(saringan.queryKey.join('/')); catatan.saringan.push(saringan); },
      removeQueries: () => {},
      setQueryData: () => {},
    },
    useQuery: (opsi) => {
      if (opsi.enabled !== false) { catatan.kueri.push(opsi); opsi.queryFn({}); }
      const data = cari(opsi.queryKey);
      return { data, isPending: data === undefined, isError: false, refetch: () => catatan.ulang.push(opsi.queryKey.join('/')) };
    },
    useInfiniteQuery: () => ({ data: { pages: [[]] }, isPending: false }),
    useMutation: (opsi) => ({ mutate: () => {}, opsi }),
  };
  return catatan;
};

/** Merender komponen beserta semua komponen lokal di bawahnya; mengembalikan seluruh teksnya. */
const teksHalaman = (Komponen = m.beranda.default, propsAwal = {}) => {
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
  telusuri(Komponen, propsAwal);
  return teks.join(' | ');
};
const panggilan = (akhiran) => globalThis.__panggilan.filter((p) => p.url.endsWith(akhiran));

describe('pilih anak', () => {
  it('server menerbitkan penanda: tugas diminta per anak dengan siswa_id dan header', () => {
    siapkan(isiCache());
    const teks = teksHalaman();
    const minta = panggilan('/tugas-mapel-anak');
    assert.deepEqual([...new Set(minta.map((p) => p.params.siswa_id))].sort(), ['r', 's']);
    assert.ok(minta.every((p) => p.headers['X-Client-Features'] === 'wali-pilih-anak-v1'));
    assert.match(teks, /2 tugas tertunda/);
    assert.match(teks, /Tugas r 0/);
    assert.match(teks, /Tugas s 0/);
  });

  it('daftar anak, status hari ini, dan jadwal diminta dengan header: tanpa itu anak di sekolah lain tidak terisi', () => {
    siapkan(isiCache());
    teksHalaman();
    for (const rute of ['/profile/nama-anak', '/insight-kehadiran-anak/status', '/jadwal-mapel-anak']) {
      const minta = panggilan(rute);
      assert.ok(minta.length > 0, rute);
      assert.ok(minta.every((p) => p.headers?.['X-Client-Features'] === 'wali-pilih-anak-v1'), rute);
    }
  });

  it('tanpa penanda dan dua anak: tidak ada permintaan tugas, tidak ada angka per anak', () => {
    siapkan(isiCache({ fitur: [] }));
    const teks = teksHalaman();
    assert.equal(panggilan('/tugas-mapel-anak').length, 0);
    assert.doesNotMatch(teks, /tugas tertunda \|/);
    assert.doesNotMatch(teks, /Tugas r 0/);
    assert.match(teks, /Lihat di halaman Tugas/);
  });

  it('tanpa penanda dan satu anak: diminta tanpa siswa_id', () => {
    siapkan(isiCache({ fitur: [], anak: ['r'] }));
    teksHalaman();
    const minta = panggilan('/tugas-mapel-anak');
    assert.ok(minta.length > 0);
    assert.ok(minta.every((p) => p.params.siswa_id === undefined));
    assert.ok(minta.every((p) => !p.headers?.['X-Client-Features']));
  });

  it('jawaban milik anak lain tidak ditempelkan', () => {
    siapkan(isiCache({ gema: 'x' }));
    const teks = teksHalaman();
    assert.doesNotMatch(teks, /Tugas x 0/);
    assert.doesNotMatch(teks, /2 tugas tertunda/);
  });
});

describe('jumlah permintaan', () => {
  const unik = () => [...new Set(globalThis.__panggilan.map((p) => `${p.url} ${p.params?.siswa_id ?? ''}`))].sort();
  it('tidak bertambah mengikuti jumlah tugas', () => {
    siapkan(isiCache({ n: 1 }));
    teksHalaman();
    const sedikit = unik();
    siapkan(isiCache({ n: 40 }));
    teksHalaman();
    assert.deepEqual(unik(), sedikit);
  });

  it('lencana menu hanya membaca cache', () => {
    const catatan = siapkan(isiCache());
    let lencana;
    renderDangkal(() => { lencana = m.lencana.useHitunganWali(); return null; });
    assert.equal(catatan.kueri.length, 0);
    assert.equal(lencana['/dashboard/wali/tugas'], 4);
    assert.equal(lencana['/dashboard/wali/data-anak'].teks, '2/8');
  });
});

describe('ringkasan server /api/v1/wali/beranda', () => {
  const agregat = { msg: 'OK', data: { anak: ['r', 's'].map((id) => ({
    siswa_id: id, wali_kelas: { nama: `Wali ${id}` },
    tugas: { tertunda: 5, jatuh_tempo_hari_ini: 0, daftar: [{ id: 1, judul: `Ringkas ${id}`, mata_pelajaran: 'IPA', due_at: '2030-01-01T00:00:00Z' }] },
    nilai_terbaru: { mata_pelajaran: 'Matematika', nilai: 90 }, izin_menunggu: 2,
    data: { status: { ekonomi: 'lengkap', geografis: 'kosong', kesehatan: 'kosong', kendaraan: 'kosong' }, bagian_lengkap: 1, total_bagian: 4 },
  })) } };

  it('bila ada: tugas, izin, dan rincian isian tidak diminta lagi; wali kelas dan nilai tampil', () => {
    siapkan(isiCache({ agregat }));
    const teks = teksHalaman();
    assert.equal(panggilan('/tugas-mapel-anak').length, 0);
    assert.equal(panggilan('/perizinan/history').length, 0);
    assert.equal(globalThis.__panggilan.filter((p) => p.url.endsWith('/data')).length, 0);
    assert.match(teks, /Wali kelas Wali r/);
    assert.match(teks, /Matematika 90/);
    assert.match(teks, /Ringkas s/);
    assert.match(teks, /\| 10 \|/);
  });

  it('404 disimpan sebagai null dan tidak dianggap basi; galat lain tetap galat', async () => {
    const catatan = siapkan(isiCache());
    renderDangkal(() => { m.sumber.useIsianBeranda(); return null; });
    const kueri = catatan.kueri.find((q) => q.queryKey[0] === 'wali-beranda');
    globalThis.__jawabHttp = () => Promise.reject(Object.assign(new Error('x'), { response: { status: 404 } }));
    assert.equal(await kueri.queryFn(), null);
    assert.equal(kueri.staleTime({ state: { data: null } }), Infinity);
    globalThis.__jawabHttp = () => Promise.reject(Object.assign(new Error('x'), { response: { status: 500 } }));
    await assert.rejects(kueri.queryFn());
  });

  it('pengajuan izin baru membuat ringkasan diambil ulang', () => {
    const catatan = siapkan(isiCache());
    let kirim;
    renderDangkal(() => { kirim = m.pantau.useAjukanIzin(); return null; });
    kirim.opsi.onSuccess();
    assert.ok(catatan.batal.includes('wali-beranda'));
    assert.ok(catatan.batal.includes('wali-mobile/beranda/izin'));
  });
});

describe('panel lonceng', () => {
  const bukaPanel = () => {
    // Tombol dan panel ada di komponen bersama Lonceng.
    const [inti] = cariSemua(renderDangkal(m.lonceng.default).render(), (el) => el.type?.name === 'Lonceng');
    const { render } = renderDangkal(inti.type, inti.props);
    cariSemua(render(), (el) => typeof el.props['aria-haspopup'] === 'string')[0].props.onClick({ currentTarget: {} });
    const [panel] = cariSemua(render(), (el) => el.type?.name === 'PanelNotif');
    const pohon = renderDangkal(panel.type, panel.props).render();
    return cariSemua(pohon, (el) => el.props.className === 'catatan').map((el) => el.props.children);
  };

  it('sesi pemantauan tidak aktif: tidak macet di "Memuat notifikasi."', () => {
    for (const [sesi, pesan] of [['kosong', /belum aktif/], ['gagal', /belum aktif/], ['menyiapkan', /Menyiapkan/]]) {
      siapkan(isiCache());
      globalThis.__sesi = sesi;
      // Seperti TanStack v5: kueri nonaktif tanpa cache tetap "pending".
      globalThis.__uji.useInfiniteQuery = () => ({ data: undefined, isPending: true });
      const teks = bukaPanel().join(' ');
      assert.match(teks, pesan, sesi);
      assert.doesNotMatch(teks, /Memuat notifikasi/, sesi);
    }
  });

  it('sesi aktif dan masih diambil: memuat', () => {
    siapkan(isiCache());
    globalThis.__uji.useInfiniteQuery = () => ({ data: undefined, isPending: true });
    assert.deepEqual(bukaPanel(), ['Memuat notifikasi.']);
  });
});

describe('tugas: coba lagi', () => {
  it('jawaban milik anak lain (HTTP 200) juga diambil ulang', () => {
    const catatan = siapkan(isiCache({ gema: 'x' }));
    const anak = ['r', 's'].map((id) => ({ id, panggil: id }));
    let sumber;
    renderDangkal(() => { sumber = m.sumber.useTugasIzin({ nama: { data: { meta: { fitur: FITUR } } }, anak }); return null; });
    assert.deepEqual(sumber.gagalTugas, ['r', 's']);
    sumber.ulangTugas();
    assert.deepEqual([...new Set(catatan.ulang)].sort(), ['r', 's'].map((id) => `wali-mobile/beranda/tugas/${id}/true/7`));
  });
});

describe('kartu isian data', () => {
  const teksData = (anak) => { siapkan({}); return teksHalaman(m.bawah.KartuData, { anak }); };

  it('hitungan yang tidak sah tidak tampil sebagai undefined, NaN, atau lengkap', () => {
    for (const rusak of [{}, { bagian_lengkap: 0, total_bagian: 0 }, { bagian_lengkap: null, total_bagian: 4 }]) {
      const teks = teksData([{ id: 'r', nama: 'Raka', ...rusak }]);
      assert.doesNotMatch(teks, /undefined|NaN|null dari|0 dari 0|Semua bagian lengkap|Data lengkap/);
      assert.match(teks, /Belum bisa dihitung/);
    }
  });

  it('dua anak berpanggilan sama memakai nama lengkap', () => {
    const teks = teksData(['Raka Pratama', 'Raka Wijaya'].map((nama) => ({ id: nama, nama, bagian_lengkap: 1, total_bagian: 4 })));
    assert.match(teks, /\| Raka Pratama \|/);
    assert.match(teks, /\| Raka Wijaya \|/);
  });
});

describe('cakupan satu sekolah dijelaskan', () => {
  const keterangan = (sekolah) => {
    const catatan = siapkan({ 'wali-mobile/beranda/nama-anak': { data: sekolah.map((id, i) => ({ siswa_id: `a${i}`, sekolah_id: id })) } });
    globalThis.__uji.state.user.sekolahNama = 'SMK Contoh';
    const pohon = renderDangkal(m.bilah.default, { desktop: false }).render();
    assert.equal(catatan.kueri.length, 0, 'hanya membaca cache');
    return cariSemua(pohon, (el) => typeof el.props.keteranganAkun === 'string')[0].props.keteranganAkun;
  };

  it('menu akun tidak menyebut satu sekolah bila anaknya di dua sekolah', () => {
    assert.equal(keterangan([1, 1]), 'Orang tua, SMK Contoh');
    assert.equal(keterangan([1, 2]), 'Orang tua');
  });

  it('popover notifikasi menyebut bahwa hanya satu sekolah yang tampil', () => {
    assert.match(m.penjelasan.PENJELASAN.notif.teks, /satu sekolah saja/);
  });
});

describe('menu samping', () => {
  it('formulir isian menyorot "Isi Data Anak"', () => {
    const butir = m.lencana.useMenuWali();
    const aktif = (jalur) => jejakMenu(butir, jalur).simpul.map((x) => x.id);
    assert.deepEqual(aktif('/dashboard/wali/isi/abc/ekonomi'), ['wali-data-anak']);
    assert.deepEqual(aktif('/dashboard/wali/data-anak'), ['wali-data-anak']);
    assert.deepEqual(aktif('/dashboard/wali/izin/ajukan'), ['wali-izin']);
    assert.deepEqual(aktif('/dashboard/wali/isian'), []);
  });

  it('Jadwal punya submenu Pelajaran dan Ekskul, tersorot menurut tab', () => {
    const butir = m.lencana.useMenuWali();
    const aktif = (pathname, search = '') => jejakMenu(butir, m.lencana.jalurMenuWali({ pathname, search })).simpul.map((x) => x.id);
    assert.deepEqual(aktif('/dashboard/wali/jadwal'), ['wali-jadwal', 'wali-jadwal-pelajaran']);
    assert.deepEqual(aktif('/dashboard/wali/jadwal', '?tab=pelajaran&anak=r'), ['wali-jadwal', 'wali-jadwal-pelajaran']);
    assert.deepEqual(aktif('/dashboard/wali/jadwal', '?anak=r&tab=ekskul'), ['wali-jadwal', 'wali-jadwal-ekskul']);
    assert.deepEqual(aktif('/dashboard/wali/ekskul', '?tab=ekskul'), ['wali-ekskul']);
    assert.equal(butir.find((b) => b.id === 'wali-guru').title, 'Guru & Staf');
  });
});

describe('ringkasan sesudah mutasi', () => {
  const mutasi = (catatan) => {
    let izin;
    let isian;
    renderDangkal(() => { izin = m.pantau.useAjukanIzin(); isian = m.isianAnak.useSimpanBagian('r', 'ekonomi'); return null; });
    return { izin, isian, saringan: () => catatan.saringan.filter((s) => s.queryKey[0] === 'wali-beranda') };
  };

  it('server tanpa ringkasan (data null) tidak ditanya lagi sesudah mengajukan izin atau menyimpan isian', async () => {
    const { izin, isian, saringan } = mutasi(siapkan(isiCache()));
    izin.opsi.onSuccess();
    isian.opsi.onSuccess({}, { bagian: 'ekonomi', nilai: {} }, await isian.opsi.onMutate());
    assert.equal(saringan().length, 2);
    for (const s of saringan()) {
      assert.equal(s.predicate?.({ state: { data: null } }), false);
      assert.equal(s.predicate({ state: { data: { data: {} } } }), true);
      assert.equal(s.predicate({ state: { data: undefined } }), true);
    }
  });

  it('simpan isian anak yang sudah dilepas (404) menyegarkan ringkasan', async () => {
    const { isian, saringan } = mutasi(siapkan(isiCache()));
    const konteks = await isian.opsi.onMutate();
    isian.opsi.onError({ response: { status: 404, data: { msg: 'Anak tidak ditemukan' } } }, {}, konteks);
    assert.equal(saringan().length, 1);
  });

  it('izin menunggu hanya dijumlah dari anak yang masih ada di daftar', () => {
    siapkan(isiCache());
    const agregat = { r: { izin: 1 }, dilepas: { izin: 3 } };
    let sumber;
    renderDangkal(() => { sumber = m.sumber.useTugasIzin({ nama: {}, anak: [{ id: 'r', panggil: 'r' }], isian: { agregat } }); return null; });
    assert.equal(sumber.izin, 1);
  });
});

describe('keadaan antara di beranda', () => {
  it('pelajaran terakhir sedang berlangsung: keterangan, bukan daftar kosong', () => {
    siapkan({});
    const kini = { mapel: 'IPA', rentang: '13.00 – 14.00', persen: 10, sisa: 'Sisa 54 menit' };
    const teks = teksHalaman(m.kartuAnak.default, { anak: { nama: 'Raka', panggil: 'Raka' }, pelajaran: { total: 3, kini, daftar: [] } });
    assert.match(teks, /Ini pelajaran terakhir hari ini\./);
  });

  it('"Jadwal lengkap" di kartu anak membuka jadwal anak itu', () => {
    siapkan({});
    const pohon = renderDangkal(m.kartuAnak.default, { anak: { id: 's2', nama: 'Raka', panggil: 'Raka' } }).render();
    const tautan = cariSemua(pohon, (el) => el.props.className === 'lnk');
    assert.equal(tautan[0].props.to, '/dashboard/wali/jadwal?anak=s2');
  });

  it('izin dan data anak yang masih diambil berbunyi "Memuat", bukan "Belum bisa dihitung"', () => {
    const cache = isiCache();
    delete cache['wali-mobile/beranda/izin'];
    delete cache['wali-anak'];
    siapkan(cache);
    const teks = teksHalaman();
    assert.match(teks, /Izin dan sakit \| – \| Memuat/);
    assert.match(teks, /Data anak \| – \| Memuat/);
    assert.doesNotMatch(teks, /Belum bisa dihitung/);
  });

  it('tanpa anak terhubung, kartu tugas tidak menyebut tugas sudah beres', () => {
    siapkan(isiCache({ anak: [] }));
    const teks = teksHalaman();
    assert.doesNotMatch(teks, /Tidak ada tugas/);
    assert.match(teks, /Belum ada anak yang terhubung dengan akun ini\./);
  });
});

it('kartu anak di ponsel: nama boleh berbaris dan lencana status turun ke baris sendiri; layar lebar tidak berubah', () => {
  const css = readFileSync(new URL('./beranda.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(max-width:520px\)\{\n\.bw \.kid-h\{flex-wrap:wrap;row-gap:8px\}\n\.bw \.kid-h \.nm\{flex-basis:calc\(100% - 56px\)\}/);
  assert.match(css, /@media \(max-width:720px\)\{[^@]*\.bw \.kid-h b\{white-space:normal;overflow-wrap:anywhere\}/);
  assert.match(css, /^\.bw \.kid-h\{display:flex;align-items:center;gap:16px\}$/m);
});
