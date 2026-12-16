// Sambungan layar Permintaan Buka Kunci Waka: daftar, dialog setujui/tolak, menu, dan rute.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunciList.jsx',
    tabel: 'src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/TabelPermintaan.jsx',
    setujui: 'src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/DialogSetujui.jsx',
    tolak: 'src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/DialogTolak.jsx',
    manual: 'src/apps/waka-kurikulum/perangkat-ajar/Detail/BukaKunciDialog.jsx',
    menu: 'src/layouts/full/vertical/sidebar/MenuItemsWakaKurikulum.jsx',
  }, {
    tiruan: {
      'useSemesterTerpilih$': 'export const useSemesterTerpilih = () => globalThis.__uji.semester;'
        + 'export const labelSemester = (s) => s?.label ?? "";',
      'useSchoolTimezone$': 'export const useSchoolTimezone = () => "Asia/Jakarta";',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a), post: (...a) => globalThis.__uji.post(...a) };',
      'pemilih/PemilihTanggal$': 'export default function PemilihTanggal() { return null; }',
      'pemilih/PemilihJam$': 'export default function PemilihJam() { return null; }',
    },
  });
});

const RUTE = '/api/v1/waka-kurikulum/perangkat-ajar/permintaan-buka-kunci';
const butir = (i) => ({
  id: `p-${i}`, status: 'MENUNGGU', alasan: `Alasan ${i}`, diminta_pada: '2026-12-15T08:00:00+07:00',
  dokumen: { id: `d-${i}`, status: 'belum_unggah', terkunci: true, tenggat: '2026-12-01T23:59:00+07:00', semester_ajaran_id: 's-1' },
  guru: { id: i, nama: `Guru ${i}` }, mapel: { id: 1, nama: 'Matematika' }, kelas: { id: 1, nama: 'VII A' },
  jenis: { kode: 'atp', label: 'ATP' },
});
const SEMESTER = {
  options: [{ id: 's-1', label: 'Ganjil', is_aktif: true }], semesterId: 's-1', isArsip: false, isLoading: false, isError: false,
  setSemesterId: () => {}, refetch: () => {},
};
const komponen = (pohon, nama) => cariSemua(pohon, (_e, n) => n === nama);
const tombol = (pohon, teks) => cariSemua(pohon, (e, n) => n === 'Button' && teksPohon(e) === teks)[0] ?? null;

const halaman = ({ data, kueri = {}, semester = {} } = {}) => {
  const kueriDibuat = [];
  const get = [];
  globalThis.__uji = {
    semester: { ...SEMESTER, ...semester },
    get: async (...a) => { get.push(a); return { data: { data: data?.list ?? [], meta: { total: data?.total ?? 0 } } }; },
    useQuery: (opsi) => {
      kueriDibuat.push(opsi);
      return { data, isLoading: false, isPending: !data, isError: false, isPlaceholderData: false, fetchStatus: 'idle', refetch: () => {}, ...kueri };
    },
    queryClient: { invalidateQueries: () => {} },
  };
  let pohon;
  const d = renderDangkal(() => { pohon = m.halaman.default(); return pohon; });
  return {
    get, kueriDibuat,
    pohon: () => pohon,
    render: () => d.render(),
    tabel: () => komponen(pohon, 'TabelPermintaan')[0]?.props,
    satu: (nama) => komponen(pohon, nama)[0]?.props,
  };
};

const tabel = (daftar, lain = {}) => {
  globalThis.__uji = {};
  let pohon;
  const panggil = { setujui: [], tolak: [] };
  renderDangkal(() => {
    pohon = m.tabel.default({
      daftar, total: daftar.length, page: 0, rowsPerPage: 25, onPageChange: () => {}, onRowsPerPageChange: () => {},
      onSetujui: (b) => panggil.setujui.push(b), onTolak: (b) => panggil.tolak.push(b), isLoading: false, timezone: 'Asia/Jakarta', ...lain,
    });
    return pohon;
  });
  return { pohon, panggil };
};

describe('halaman daftar', () => {
  it('jumlah permintaan tetap satu berapa pun jumlah baris', async () => {
    for (const n of [1, 25]) {
      const list = Array.from({ length: n }, (_, i) => butir(i + 1));
      const r = halaman({ data: { list, total: n } });
      assert.equal(r.kueriDibuat.length, 1);
      await r.kueriDibuat[0].queryFn();
      assert.deepEqual(r.get, [[RUTE, { params: { semester_ajaran_id: 's-1', page: 1, limit: 10 } }]]);
      // Tabel dengan n baris tidak membuat kueri atau permintaan tambahan.
      const t = tabel(r.tabel().daftar);
      assert.equal(cariSemua(t.pohon, (e, nama) => nama === 'Button' && teksPohon(e) === 'Setujui').length, n);
    }
  });

  it('paginasi server: pindah halaman mengubah param', async () => {
    const r = halaman({ data: { list: [butir(1)], total: 30 } });
    assert.equal(r.tabel().total, 30);
    r.tabel().onPageChange(null, 2);
    r.render();
    await r.kueriDibuat.at(-1).queryFn();
    assert.equal(r.get.at(-1)[1].params.page, 3);
  });

  it('halaman yang jadi kosong sesudah keputusan mundur ke halaman terakhir', () => {
    const data = { list: [butir(1)], total: 11 };
    const r = halaman({ data });
    r.tabel().onPageChange(null, 1);
    r.render();
    assert.equal(r.tabel().page, 1);
    data.total = 10;
    r.render();
    assert.equal(r.tabel().page, 0);
  });

  it('pencarian menyaring baris pada halaman yang dimuat tanpa permintaan baru', () => {
    const r = halaman({ data: { list: [butir(1), butir(2)], total: 2 } });
    r.satu('SearchButton').onChange({ target: { value: 'guru 2' } });
    r.render();
    assert.deepEqual(r.tabel().daftar.map((b) => b.id), ['p-2']);
    r.satu('SearchButton').onChange({ target: { value: 'tidak ada' } });
    r.render();
    assert.match(r.tabel().emptyMessage, /halaman ini/);
  });

  it('kosong: pesan tidak ada permintaan yang menunggu', () => {
    assert.match(halaman({ data: { list: [], total: 0 } }).tabel().emptyMessage, /Tidak ada permintaan buka kunci yang menunggu/);
  });

  it('memuat: tabel menerima isLoading', () => {
    assert.equal(halaman({ kueri: { isLoading: true } }).tabel().isLoading, true);
  });

  it('server tanpa K11: keadaan belum tersedia, tanpa tabel dan tanpa Coba lagi', () => {
    const error = Object.assign(new Error('404'), { response: { status: 404, data: { msg: 'Not Found' } } });
    const r = halaman({ kueri: { isError: true, error, isPending: false } });
    assert.equal(r.tabel(), undefined);
    const alert = komponen(r.pohon(), 'Alert')[0];
    assert.equal(alert.props.severity, 'info');
    assert.match(teksPohon(alert), /belum tersedia/);
    assert.doesNotMatch(teksPohon(alert), /Not Found|404/);
    assert.ok(!alert.props.action);
  });

  it('jaringan putus atau luring: galat dengan Coba lagi, bukan daftar kosong', () => {
    let diulang = 0;
    for (const kueri of [{ isError: true, error: new Error('Network Error') }, { fetchStatus: 'paused', isPending: true }]) {
      const r = halaman({ kueri: { ...kueri, refetch: () => { diulang += 1; } } });
      assert.equal(r.tabel(), undefined);
      const alert = komponen(r.pohon(), 'Alert')[0];
      assert.equal(alert.props.severity, 'error');
      alert.props.action.props.onClick();
    }
    assert.equal(diulang, 2);
  });

  it('daftar semester gagal dimuat: galat dengan Coba lagi', () => {
    let diulang = 0;
    const r = halaman({ semester: { isError: true, semesterId: null, options: [], refetch: () => { diulang += 1; } } });
    assert.equal(r.tabel(), undefined);
    komponen(r.pohon(), 'Alert')[0].props.action.props.onClick();
    assert.equal(diulang, 1);
  });

  it('semester arsip: setujui dimatikan, tolak tetap bisa', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 }, semester: { isArsip: true } });
    assert.equal(r.tabel().bisaSetujui, false);
    const t = tabel([butir(1)], { bisaSetujui: false });
    assert.equal(tombol(t.pohon, 'Setujui').props.disabled, true);
    assert.equal(Boolean(tombol(t.pohon, 'Tolak').props.disabled), false);
  });

  it('dialog terbuka untuk baris yang dipilih dan hasilnya tampil di halaman', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 } });
    r.tabel().onSetujui(butir(1));
    r.render();
    assert.equal(r.satu('DialogSetujui').target.id, 'p-1');
    r.satu('DialogSetujui').onSelesai('Permintaan disetujui');
    r.render();
    assert.equal(r.satu('DialogSetujui'), undefined);
    assert.equal(r.satu('Alerts').success, 'Permintaan disetujui');

    r.tabel().onTolak(butir(1));
    r.render();
    r.satu('DialogTolak').onDitutup('Permintaan ini sudah diputuskan');
    r.render();
    assert.equal(r.satu('DialogTolak'), undefined);
    assert.equal(r.satu('Alerts').error, 'Permintaan ini sudah diputuskan');
  });
});

describe('tabel', () => {
  it('kolom hanya dari kontrak dan isinya dari butir', () => {
    const { pohon } = tabel([butir(7)]);
    const teks = komponen(pohon, 'TableCell').map(teksPohon);
    assert.deepEqual(teks.slice(0, 8), ['Guru', 'Mapel', 'Kelas', 'Jenis', 'Tenggat', 'Alasan', 'Diminta Pada', 'Aksi']);
    for (const isi of ['Guru 7', 'Matematika', 'VII A', 'ATP', 'Alasan 7']) assert.ok(teks.includes(isi), isi);
    assert.ok(teks.some((t) => /1 Des 2026/.test(t)));
  });

  it('tombol memanggil induk dengan butirnya', () => {
    const { pohon, panggil } = tabel([butir(3)]);
    tombol(pohon, 'Setujui').props.onClick();
    tombol(pohon, 'Tolak').props.onClick();
    assert.equal(panggil.setujui[0].id, 'p-3');
    assert.equal(panggil.tolak[0].id, 'p-3');
  });
});

// `useMutation` tiruan yang menjalankan `mutationFn` dan panggilan baliknya.
const mutasiNyata = (opsi) => ({
  isPending: false,
  mutate: async (variabel) => {
    try {
      opsi.onSuccess?.(await opsi.mutationFn(variabel), variabel);
    } catch (e) {
      opsi.onError?.(e, variabel);
    } finally {
      opsi.onSettled?.();
    }
  },
});
const tunggu = () => new Promise((a) => { setTimeout(a, 0); });
const galat = (status, data = {}) => Object.assign(new Error(String(status)), { response: { status, data } });

const pasang = (modul, post = async () => ({ data: { msg: 'Berhasil' } })) => {
  const kiriman = [];
  const dimuatUlang = [];
  const selesai = [];
  const ditutup = [];
  globalThis.__uji = {
    post: (...a) => { kiriman.push(a); return post(); },
    queryClient: { invalidateQueries: (o) => dimuatUlang.push(o.queryKey[0]), setQueriesData: () => {} },
    useMutation: mutasiNyata,
  };
  let pohon;
  const d = renderDangkal(() => {
    pohon = modul.default({
      target: butir(1), timezone: 'Asia/Jakarta', onClose: () => {},
      onSelesai: (p) => selesai.push(p), onDitutup: (p) => ditutup.push(p),
    });
    return pohon;
  });
  return {
    kiriman, dimuatUlang, selesai, ditutup,
    pohon: () => pohon,
    render: () => d.render(),
    galat: () => komponen(pohon, 'Alert').filter((a) => a.props.severity === 'error').map(teksPohon),
  };
};

const BADAN = { tanggal_batas: '2027-01-09', jam_batas: '16:30', alasan: 'Sakit' };

describe('dialog setujui', () => {
  const bingkai = (r) => komponen(r.pohon(), 'DialogBatasBukaKunci')[0].props;
  const kirim = async (r) => { bingkai(r).onKirim(BADAN); await tunggu(); r.render(); };

  it('memakai dialog batas bersama dan POST ke rute setujui, bukan buka kunci manual', async () => {
    const r = pasang(m.setujui);
    assert.equal(bingkai(r).labelTombol, 'Setujui');
    await kirim(r);
    assert.deepEqual(r.kiriman, [[`${RUTE}/p-1/setujui`, BADAN]]);
    assert.deepEqual(r.selesai, ['Berhasil']);
    assert.ok(r.dimuatUlang.includes('waka-permintaan-buka-kunci'));
    assert.ok(r.dimuatUlang.includes('waka-perangkat-guru-detail'));
  });

  it('409: dialog ditutup dengan pesan dan daftar dimuat ulang', async () => {
    const r = pasang(m.setujui, async () => { throw galat(409, { kode: 'BUKA_KUNCI_TIDAK_BERLAKU' }); });
    await kirim(r);
    assert.match(r.ditutup[0], /tidak berlaku/);
    assert.equal(r.selesai.length, 0);
    assert.ok(r.dimuatUlang.includes('waka-permintaan-buka-kunci'));
  });

  it('422: pesan server di dalam dialog, tetap terbuka', async () => {
    const r = pasang(m.setujui, async () => { throw galat(422, { msg: 'Batas waktu buka kunci tidak valid' }); });
    await kirim(r);
    assert.equal(bingkai(r).galat, 'Batas waktu buka kunci tidak valid');
    assert.equal(r.ditutup.length, 0);
    assert.equal(r.dimuatUlang.length, 0);
  });
});

describe('isian batas bersama', () => {
  const pasangBingkai = () => {
    const kiriman = [];
    const pesan = [];
    globalThis.__uji = {};
    let pohon;
    const d = renderDangkal(() => {
      pohon = m.manual.DialogBatasBukaKunci({
        judul: 'J', labelTombol: 'Kirim', sibuk: false, galat: '',
        onKirim: (b) => kiriman.push(b), onGalat: (p) => pesan.push(p), onClose: () => {},
      });
      return pohon;
    });
    const satu = (nama) => komponen(pohon, nama)[0].props;
    return {
      kiriman, pesan, satu,
      render: () => d.render(),
      tekan: () => tombol(pohon, 'Kirim').props.onClick(),
    };
  };

  it('badan berisi tanggal, jam, dan alasan yang dipangkas', () => {
    const r = pasangBingkai();
    r.satu('PemilihTanggal').onChange(new Date(2027, 0, 9));
    cariSemua(r.satu('Dialog').children, (e) => e.props.id === 'alasan')[0].props.onChange({ target: { value: '  Sakit  ' } });
    r.render();
    r.tekan();
    assert.deepEqual(r.kiriman, [{ tanggal_batas: '2027-01-09', jam_batas: '23:59', alasan: 'Sakit' }]);
  });

  it('jam kosong: tanpa kiriman', () => {
    const r = pasangBingkai();
    r.satu('PemilihJam').onChange(null);
    r.render();
    r.tekan();
    assert.equal(r.kiriman.length, 0);
    assert.match(r.pesan.at(-1), /wajib diisi/);
  });
});

describe('dialog tolak', () => {
  // Dicari lewat id: tiruan untuk impor bawaan (CustomOutlinedInput) tidak membawa nama komponen.
  const isian = (r) => cariSemua(r.pohon(), (e) => e.props.id === 'catatan')[0];
  const isi = (r, nilai) => { isian(r).props.onChange({ target: { value: nilai } }); r.render(); };
  const kirim = async (r) => { komponen(r.pohon(), 'DialogKonfirmasi')[0].props.onKonfirmasi(); await tunggu(); r.render(); };

  it('POST ke rute tolak dengan catatan dipangkas, paling banyak 1000 karakter', async () => {
    const r = pasang(m.tolak);
    assert.equal(isian(r).props.inputProps.maxLength, 1000);
    isi(r, '  Belum bisa  ');
    await kirim(r);
    assert.deepEqual(r.kiriman, [[`${RUTE}/p-1/tolak`, { catatan: 'Belum bisa' }]]);
    assert.deepEqual(r.selesai, ['Berhasil']);
    assert.ok(r.dimuatUlang.includes('waka-permintaan-buka-kunci'));
  });

  it('tanpa catatan: badan kosong', async () => {
    const r = pasang(m.tolak);
    await kirim(r);
    assert.deepEqual(r.kiriman, [[`${RUTE}/p-1/tolak`, {}]]);
  });

  it('429 tetap di dialog; 409 ditutup sistem menutup dialog', async () => {
    const r = pasang(m.tolak, async () => { throw galat(429); });
    await kirim(r);
    assert.match(r.galat()[0], /Terlalu banyak/);
    assert.equal(r.ditutup.length, 0);

    const s = pasang(m.tolak, async () => { throw galat(409, { kode: 'PERMINTAAN_DITUTUP_SISTEM', ditutup_sistem: 'PENGAMPU_BERUBAH' }); });
    await kirim(s);
    assert.match(s.ditutup[0], /pengampu/);
  });
});

const pasangManual = (post = async () => ({ data: { msg: 'ok' } })) => {
  const kiriman = [];
  const dimuatUlang = [];
  globalThis.__uji = {
    post: (...a) => { kiriman.push(a); return post(); },
    queryClient: { invalidateQueries: (o) => dimuatUlang.push(o.queryKey[0]), setQueriesData: () => {} },
    useMutation: mutasiNyata,
  };
  let pohon;
  renderDangkal(() => {
    pohon = m.manual.default({
      target: { guru: { nama: 'G' }, penugasan: { mapel: { nama: 'M' } }, dokumen: { id: 'd-9', jenis: { label: 'CP' } } },
      timezone: 'Asia/Jakarta', onClose: () => {}, onSuccess: () => {},
    });
    return pohon;
  });
  return { kiriman, dimuatUlang, pohon: () => pohon };
};

describe('buka kunci manual sesudah dialog batas dibagi', () => {
  it('tetap POST ke rute dokumen', async () => {
    const { kiriman, pohon } = pasangManual();
    komponen(pohon(), 'DialogBatasBukaKunci')[0].props.onKirim(BADAN);
    await tunggu();
    assert.deepEqual(kiriman, [['/api/v1/waka-kurikulum/perangkat-ajar/dokumen/d-9/buka-kunci', BADAN]]);
  });
});

// Dua pemanggilan sinkron sebelum render berikutnya (klik ganda atau Enter dua kali).
describe('klik ganda', () => {
  const tertunda = () => {
    let gagalkan;
    return { janji: () => new Promise((_ok, gagal) => { gagalkan = gagal; }), gagal: (e) => gagalkan(e) };
  };
  const ujiDobel = async (kiriman, tekan, server) => {
    tekan();
    tekan();
    await tunggu();
    assert.equal(kiriman.length, 1);
    server.gagal(galat(429));
    await tunggu();
    // Sesudah jawaban datang, boleh mengirim lagi.
    tekan();
    await tunggu();
    assert.equal(kiriman.length, 2);
  };

  it('setujui hanya satu POST', async () => {
    const server = tertunda();
    const r = pasang(m.setujui, server.janji);
    const { onKirim } = komponen(r.pohon(), 'DialogBatasBukaKunci')[0].props;
    await ujiDobel(r.kiriman, () => onKirim(BADAN), server);
  });

  it('tolak hanya satu POST', async () => {
    const server = tertunda();
    const r = pasang(m.tolak, server.janji);
    const { onKonfirmasi } = komponen(r.pohon(), 'DialogKonfirmasi')[0].props;
    await ujiDobel(r.kiriman, () => onKonfirmasi(), server);
  });

  it('buka kunci manual hanya satu POST', async () => {
    const server = tertunda();
    const r = pasangManual(server.janji);
    const { onKirim } = komponen(r.pohon(), 'DialogBatasBukaKunci')[0].props;
    await ujiDobel(r.kiriman, () => onKirim(BADAN), server);
  });
});

describe('buka kunci manual memuat ulang antrean', () => {
  const kirim = async (post) => {
    const r = pasangManual(post);
    komponen(r.pohon(), 'DialogBatasBukaKunci')[0].props.onKirim(BADAN);
    await tunggu();
    return r.dimuatUlang;
  };

  it('sesudah berhasil', async () => {
    assert.ok((await kirim(async () => ({ data: { msg: 'ok' } }))).includes('waka-permintaan-buka-kunci'));
  });

  it('pada 409, bukan pada galat lain', async () => {
    assert.ok((await kirim(async () => { throw galat(409, { kode: 'PENUGASAN_BERPINDAH' }); })).includes('waka-permintaan-buka-kunci'));
    assert.deepEqual(await kirim(async () => { throw galat(422); }), []);
  });
});

describe('pesan halaman dan luring', () => {
  it('sukses menghapus galat lama, galat menghapus sukses lama', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 } });
    r.tabel().onSetujui(butir(1));
    r.render();
    const { onSelesai, onDitutup } = r.satu('DialogSetujui');
    onSelesai('Disetujui');
    onDitutup('Sudah diputuskan');
    r.render();
    assert.deepEqual([r.satu('Alerts').error, r.satu('Alerts').success], ['Sudah diputuskan', '']);
    onSelesai('Disetujui');
    r.render();
    assert.deepEqual([r.satu('Alerts').error, r.satu('Alerts').success], ['', 'Disetujui']);
  });

  it('luring saat ganti semester atau halaman: keadaan luring, bukan data lama', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 }, kueri: { fetchStatus: 'paused', isPlaceholderData: true } });
    assert.equal(r.tabel(), undefined);
    assert.match(teksPohon(komponen(r.pohon(), 'Alert')[0]), /Sambungan terputus/);
  });

  it('luring saat memuat ulang latar halaman yang sama: data tetap tampil', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 }, kueri: { fetchStatus: 'paused', isPlaceholderData: false } });
    assert.equal(r.tabel().daftar.length, 1);
  });
});

describe('menu dan rute', () => {
  it('satu butir "Permintaan Buka Kunci" di kelompok Perangkat Ajar', () => {
    const kelompok = m.menu.default.find((x) => x.title === 'Perangkat Ajar');
    const cocok = kelompok.children.filter((x) => x.title === 'Permintaan Buka Kunci');
    assert.equal(cocok.length, 1);
    assert.equal(cocok[0].href, '/dashboard/waka-kurikulum/perangkat-ajar/permintaan-buka-kunci');
  });

  it('rute terdaftar di bawah portal waka-kurikulum', () => {
    const router = readFileSync(new URL('../../../../routes/Router.jsx', import.meta.url), 'utf8');
    const awal = router.indexOf("path: 'dashboard/waka-kurikulum'");
    const blok = router.slice(awal, router.indexOf("path: 'dashboard/guru-bk'", awal));
    assert.match(blok, /path: 'perangkat-ajar\/permintaan-buka-kunci', element: <PermintaanBukaKunciList\s*\/>/);
  });
});
