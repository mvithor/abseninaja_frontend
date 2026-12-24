// Sambungan layar Permintaan Buka Kunci Waka: daftar, dialog setujui/tolak, menu, dan rute.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    halaman: 'src/views/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunciList.jsx',
    kartu: 'src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/DaftarPermintaan.jsx',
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

const halaman = ({ data, kueri = {}, semester = {}, ringkasan } = {}) => {
  const kueriDibuat = [];
  const kueriRingkasan = [];
  const get = [];
  const toast = [];
  globalThis.__uji = {
    semester: { ...SEMESTER, ...semester },
    konteks: (t) => toast.push(t),
    get: async (...a) => { get.push(a); return { data: { data: data?.list ?? [], meta: { total: data?.total ?? 0 } } }; },
    useQuery: (opsi) => {
      if (opsi.queryKey[0] === 'waka-perangkat-ringkasan') {
        kueriRingkasan.push(opsi);
        return { data: ringkasan, isLoading: false };
      }
      kueriDibuat.push(opsi);
      return { data, isLoading: false, isPending: !data, isError: false, isPlaceholderData: false, fetchStatus: 'idle', refetch: () => {}, ...kueri };
    },
    queryClient: { invalidateQueries: () => {} },
  };
  let pohon;
  const d = renderDangkal(() => { pohon = m.halaman.IsiPermintaan(); return pohon; });
  return {
    get, kueriDibuat, kueriRingkasan, toast,
    pohon: () => pohon,
    render: () => d.render(),
    daftar: () => komponen(pohon, 'DaftarPermintaan')[0]?.props,
    satu: (nama) => komponen(pohon, nama)[0]?.props,
    paginasi: () => komponen(pohon, 'TablePagination')[0]?.props,
    kosong: () => komponen(pohon, 'KeadaanKosong')[0]?.props,
    gagal: () => komponen(pohon, 'KeadaanGagal')[0]?.props,
  };
};

const kartu = (daftar, lain = {}) => {
  globalThis.__uji = {};
  let pohon;
  const panggil = { setujui: [], tolak: [] };
  renderDangkal(() => {
    pohon = m.kartu.default({
      daftar, hariIni: '2026-12-20', timezone: 'Asia/Jakarta',
      onSetujui: (b) => panggil.setujui.push(b), onTolak: (b) => panggil.tolak.push(b), ...lain,
    });
    return pohon;
  });
  return { pohon, panggil };
};
const tombolAsli = (pohon, teks) => cariSemua(pohon, (e, n) => n === 'button' && teksPohon(e) === teks);

describe('tab sudah diputuskan (server baru)', () => {
  const baru = (lain = {}) => ({ list: [butir(1)], total: 1, hitungan: { menunggu: 1, diputuskan: 4 }, keadaan: 'menunggu', ...lain });

  it('server lama: hanya tab Menunggu', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 } });
    assert.deepEqual(r.satu('Segmen').opsi.map((o) => o.nilai), ['menunggu']);
  });

  it('dua tab berhitungan; memilih "Sudah diputuskan" mengirim keadaan itu', async () => {
    const r = halaman({ data: baru() });
    assert.deepEqual(r.satu('Segmen').opsi.map((o) => [o.label, o.jumlah]), [['Menunggu', 1], ['Sudah diputuskan', 4]]);
    r.satu('Segmen').onPilih('diputuskan');
    r.render();
    await r.kueriDibuat.at(-1).queryFn();
    assert.equal(r.get.at(-1)[1].params.keadaan, 'diputuskan');
    // Jawaban lama (tab Menunggu) tidak ditampilkan sebagai keputusan.
    assert.equal(r.satu('DaftarKeputusan'), undefined);
    assert.equal(r.daftar(), undefined);
  });

  it('pencarian dikerjakan server: daftar tidak disaring lagi di layar', () => {
    const r = halaman({ data: baru() });
    r.satu('KolomCari').onUbah('zzz');
    r.render();
    assert.equal(r.daftar().daftar.length, 1);
    assert.equal(r.satu('KolomCari').petunjuk, 'Cari guru, mapel, atau kelas');
  });
});

describe('halaman daftar', () => {
  it('jumlah permintaan tetap satu berapa pun jumlah baris', async () => {
    for (const n of [1, 25]) {
      const list = Array.from({ length: n }, (_, i) => butir(i + 1));
      const r = halaman({ data: { list, total: n } });
      assert.equal(r.kueriDibuat.length, 1);
      // Ringkasan hanya ditanyakan saat antrean kosong.
      assert.equal(r.kueriRingkasan[0].enabled, false);
      await r.kueriDibuat[0].queryFn();
      assert.deepEqual(r.get, [[RUTE, { params: { semester_ajaran_id: 's-1', page: 1, limit: 10, keadaan: 'menunggu' } }]]);
      // Daftar dengan n kartu tidak membuat kueri atau permintaan tambahan.
      const k = kartu(r.daftar().daftar);
      assert.equal(tombolAsli(k.pohon, 'Setujui').length, n);
    }
  });

  it('paginasi server: pindah halaman mengubah param', async () => {
    const r = halaman({ data: { list: [butir(1)], total: 30 } });
    assert.equal(r.paginasi().count, 30);
    r.paginasi().onPageChange(null, 2);
    r.render();
    await r.kueriDibuat.at(-1).queryFn();
    assert.equal(r.get.at(-1)[1].params.page, 3);
  });

  it('halaman yang jadi kosong sesudah keputusan mundur ke halaman terakhir', () => {
    const data = { list: [butir(1)], total: 11 };
    const r = halaman({ data });
    r.paginasi().onPageChange(null, 1);
    r.render();
    assert.equal(r.paginasi().page, 1);
    data.total = 10;
    r.render();
    assert.equal(r.paginasi().page, 0);
  });

  it('pencarian menyaring kartu pada halaman yang dimuat tanpa permintaan baru', () => {
    const r = halaman({ data: { list: [butir(1), butir(2)], total: 12 } });
    r.satu('KolomCari').onUbah('guru 2');
    r.render();
    assert.deepEqual(r.daftar().daftar.map((b) => b.id), ['p-2']);
    r.satu('KolomCari').onUbah('tidak ada');
    r.render();
    assert.match(r.kosong().teks, /halaman ini/);
  });

  it('kosong: pesan tidak ada permintaan yang menunggu', () => {
    const r = halaman({ data: { list: [], total: 0 }, ringkasan: { total_guru: 4 } });
    assert.equal(r.kosong().judul, 'Tidak ada permintaan yang menunggu');
    assert.equal(r.kueriRingkasan.at(-1).enabled, true);
  });

  it('kosong tanpa penugasan guru: kartu belum ada penugasan', () => {
    const r = halaman({ data: { list: [], total: 0 }, ringkasan: { total_guru: 0 } });
    assert.ok(r.satu('KartuTanpaPenugasan'));
    assert.equal(r.kosong(), undefined);
  });

  it('memuat: rangka, bukan daftar kosong', () => {
    const r = halaman({ kueri: { isLoading: true } });
    assert.ok(r.satu('KeadaanMuat'));
    assert.equal(r.daftar(), undefined);
    assert.equal(r.kosong(), undefined);
  });

  it('server tanpa K11: keadaan belum tersedia, tanpa daftar dan tanpa Coba lagi', () => {
    const error = Object.assign(new Error('404'), { response: { status: 404, data: { msg: 'Not Found' } } });
    const r = halaman({ kueri: { isError: true, error, isPending: false } });
    assert.equal(r.daftar(), undefined);
    assert.equal(r.gagal(), undefined);
    assert.match(r.kosong().teks, /belum tersedia/);
    assert.doesNotMatch(r.kosong().teks, /Not Found|404/);
  });

  it('jaringan putus atau luring: galat dengan Coba lagi, bukan daftar kosong', () => {
    let diulang = 0;
    for (const kueri of [{ isError: true, error: new Error('Network Error') }, { fetchStatus: 'paused', isPending: true }]) {
      const r = halaman({ kueri: { ...kueri, refetch: () => { diulang += 1; } } });
      assert.equal(r.daftar(), undefined);
      r.gagal().onUlang();
    }
    assert.equal(diulang, 2);
  });

  it('daftar semester gagal dimuat: galat dengan Coba lagi', () => {
    let diulang = 0;
    const r = halaman({ semester: { isError: true, semesterId: null, options: [], refetch: () => { diulang += 1; } } });
    assert.equal(r.daftar(), undefined);
    r.gagal().onUlang();
    assert.equal(diulang, 1);
  });

  it('daftar semester tertahan karena luring: galat dengan Coba lagi', () => {
    let diulang = 0;
    const r = halaman({ semester: { luring: true, semesterId: null, options: [], refetch: () => { diulang += 1; } } });
    assert.equal(r.daftar(), undefined);
    r.gagal().onUlang();
    assert.equal(diulang, 1);
  });

  it('semester arsip: tidak ada tombol setujui, tolak tetap bisa', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 }, semester: { isArsip: true } });
    assert.equal(r.daftar().bisaSetujui, false);
    assert.ok(r.satu('BannerArsip'));
    const k = kartu([butir(1)], { bisaSetujui: false });
    assert.equal(tombolAsli(k.pohon, 'Setujui').length, 0);
    assert.equal(Boolean(tombolAsli(k.pohon, 'Tolak')[0].props.disabled), false);
  });

  it('dialog terbuka untuk kartu yang dipilih dan hasilnya jadi pemberitahuan', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 } });
    r.daftar().onSetujui(butir(1));
    r.render();
    assert.equal(r.satu('DialogSetujui').target.id, 'p-1');
    r.satu('DialogSetujui').onSelesai('Permintaan disetujui', 'Sampai besok.');
    r.render();
    assert.equal(r.satu('DialogSetujui'), undefined);
    assert.deepEqual(r.toast, [{ judul: 'Permintaan disetujui', teks: 'Sampai besok.' }]);

    r.daftar().onTolak(butir(1));
    r.render();
    r.satu('DialogTolak').onDitutup('Permintaan ini sudah diputuskan');
    r.render();
    assert.equal(r.satu('DialogTolak'), undefined);
    assert.deepEqual([r.toast[1].jenis, r.toast[1].teks], ['galat', 'Permintaan ini sudah diputuskan']);
  });
});

describe('kartu', () => {
  it('isinya dari butir: guru, mapel, kelas, jenis, tenggat, alasan, dan waktu diminta', () => {
    const { pohon } = kartu([butir(7)]);
    const teks = cariSemua(pohon, () => true).map(teksPohon);
    for (const isi of ['Guru 7', 'Matematika · VII A', 'Tenggat 1 Des 2026, 23.59 · lewat 19 hari', 'Diminta 15 Des, 08.00']) {
      assert.ok(teks.includes(isi), isi);
    }
    assert.equal(komponen(pohon, 'BlokJenis')[0].props.judul, 'ATP');
    assert.equal(komponen(pohon, 'AlasanGuru')[0].props.alasan, 'Alasan 7');
    assert.equal(komponen(pohon, 'UmurPermintaan')[0].props.umur.hari, 5);
  });

  it('tombol memanggil induk dengan butirnya', () => {
    const { pohon, panggil } = kartu([butir(3)]);
    tombolAsli(pohon, 'Setujui')[0].props.onClick();
    tombolAsli(pohon, 'Tolak')[0].props.onClick();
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
      onSelesai: (...a) => selesai.push(a), onDitutup: (p) => ditutup.push(p),
    });
    return pohon;
  });
  return {
    kiriman, dimuatUlang, selesai, ditutup,
    pohon: () => pohon,
    render: () => d.render(),
    galat: () => komponen(pohon, 'GalatDialog').map((g) => g.props.pesan).filter(Boolean),
  };
};

const BADAN = { tanggal_batas: '2099-01-09', jam_batas: '16:30', alasan: 'Sakit' };
const satuElemen = (r, id) => cariSemua(r.pohon(), (e) => e.props.id === id)[0];
const isiBatas = (r, { tanggal = new Date(2099, 0, 9), jam = new Date(2000, 0, 1, 16, 30), catatan = '  Sakit  ' } = {}) => {
  komponen(r.pohon(), 'PemilihTanggal')[0].props.onChange(tanggal);
  komponen(r.pohon(), 'PemilihJam')[0].props.onChange(jam);
  satuElemen(r, 'bk-cat').props.onChange({ target: { value: catatan } });
  r.render();
};
const kirimSetuju = (r) => satuElemen(r, 'bk-setuju').props.onSubmit({ preventDefault: () => {} });

describe('dialog setujui', () => {
  const kirim = async (r) => { isiBatas(r); kirimSetuju(r); await tunggu(); r.render(); };

  it('POST tanggal, jam, dan catatan yang dipangkas ke rute setujui, bukan buka kunci manual', async () => {
    const r = pasang(m.setujui);
    await kirim(r);
    assert.deepEqual(r.kiriman, [[`${RUTE}/p-1/setujui`, BADAN]]);
    // Argumen pertama teks: dasbor Waka memakainya sebagai judul pemberitahuan.
    assert.deepEqual(r.selesai, [['Permintaan disetujui', 'Guru 1 bisa mengunggah sampai 9 Jan 2099.']]);
    assert.ok(r.dimuatUlang.includes('waka-permintaan-buka-kunci'));
    assert.ok(r.dimuatUlang.includes('waka-perangkat-guru-detail'));
  });

  it('jam kosong atau tanggal sebelum hari ini: tanpa kiriman, tombol mati', async () => {
    for (const isian of [{ jam: null }, { tanggal: new Date(2000, 0, 1) }]) {
      const r = pasang(m.setujui);
      isiBatas(r, isian);
      kirimSetuju(r);
      await tunggu();
      assert.equal(r.kiriman.length, 0);
      assert.equal(cariSemua(r.pohon(), (e) => e.props.type === 'submit')[0].props.disabled, true);
    }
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
    assert.deepEqual(r.galat(), ['Batas waktu buka kunci tidak valid']);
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

const kirimTolak = (r) => cariSemua(r.pohon(), (e, n) => n === 'button' && teksPohon(e) === 'Tolak permintaan')[0].props.onClick();

describe('dialog tolak', () => {
  const isian = (r) => satuElemen(r, 'catatan');
  const isi = (r, nilai) => { isian(r).props.onChange({ target: { value: nilai } }); r.render(); };
  const kirim = async (r) => { kirimTolak(r); await tunggu(); r.render(); };

  it('POST ke rute tolak dengan catatan dipangkas, paling banyak 1000 karakter', async () => {
    const r = pasang(m.tolak);
    assert.equal(isian(r).props.maxLength, 1000);
    isi(r, '  Belum bisa  ');
    await kirim(r);
    assert.deepEqual(r.kiriman, [[`${RUTE}/p-1/tolak`, { catatan: 'Belum bisa' }]]);
    assert.deepEqual(r.selesai, [['Permintaan ditolak', 'Guru diberi tahu.']]);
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

  it('luring tidak menunda kiriman', () => {
    pasangManual();
    let opsi;
    globalThis.__uji.useMutation = (o) => { opsi = o; return { isPending: false, mutate: () => {} }; };
    renderDangkal(() => m.manual.default({
      target: { guru: { nama: 'G' }, penugasan: {}, dokumen: { id: 'd-9', jenis: {} } },
      timezone: 'Asia/Jakarta', onClose: () => {}, onSuccess: () => {},
    }));
    assert.equal(opsi.networkMode, 'always');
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
    await ujiDobel(r.kiriman, () => kirimSetuju(r), server);
  });

  it('tolak hanya satu POST', async () => {
    const server = tertunda();
    const r = pasang(m.tolak, server.janji);
    await ujiDobel(r.kiriman, () => kirimTolak(r), server);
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

describe('halaman saat luring', () => {
  it('luring saat ganti semester atau halaman: keadaan luring, bukan data lama', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 }, kueri: { fetchStatus: 'paused', isPlaceholderData: true } });
    assert.equal(r.daftar(), undefined);
    assert.match(r.gagal().pesan, /Sambungan terputus/);
  });

  it('luring saat memuat ulang latar halaman yang sama: data tetap tampil', () => {
    const r = halaman({ data: { list: [butir(1)], total: 1 }, kueri: { fetchStatus: 'paused', isPlaceholderData: false } });
    assert.equal(r.daftar().daftar.length, 1);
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
