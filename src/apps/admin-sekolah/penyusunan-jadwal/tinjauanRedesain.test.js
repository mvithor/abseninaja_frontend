// Temuan tinjauan redesain Penyusunan Jadwal (putaran 1): hak Admin melepas pengampu, sel kisi yang sasarannya tidak
// pasti, versi usang di dialog, jam bukan pelajaran, ubah kode mapel sekaligus lepas kelas, rincian bentrok, dan saringan.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';

const AP = 'src/apps/admin-sekolah';
const V = 'src/views/apps/admin-sekolah';
const BERUBAH = 'Data sudah diubah orang lain';

let m;
before(async () => {
  m = await muatModulUji({
    susun: `${AP}/penyusunan-jadwal/susun.js`,
    tulis: `${AP}/penyusunan-jadwal/tulisMapel.js`,
    lepas: `${AP}/penyusunan-jadwal/DialogLepasGuru.jsx`,
    kisi: `${AP}/penyusunan-jadwal/KisiJadwal.jsx`,
    isi: `${AP}/penyusunan-jadwal/DialogIsiJam.jsx`,
    mapel: `${AP}/penyusunan-jadwal/DialogMapel.jsx`,
    guru: `${AP}/penyusunan-jadwal/DialogGuru.jsx`,
    jam: `${AP}/penyusunan-jadwal/DialogJam.jsx`,
    daftarGuru: `${V}/guru-mapel/GuruMapelList.jsx`,
    daftarJadwal: `${V}/jadwal-mapel/JadwalMapelList.jsx`,
    daftarMapel: `${V}/mata-pelajaran/MataPelajaranList.jsx`,
    tabelJadwal: `${AP}/jadwal-mapel/List/JadwalMapelTable.jsx`,
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': `
        export default Object.fromEntries(['get', 'post', 'put', 'delete'].map((k) => [k, (...a) => globalThis.__api[k](...a)]));
      `,
    },
  });
});

const tolak = (status, data) => Object.assign(new Error(String(status)), { response: { status, data } });
const basi = () => tolak(409, { kode: 'DATA_BERUBAH', msg: 'basi' });

let panggilan;
beforeEach(() => { panggilan = []; });
const pasangApi = (jawab) => {
  globalThis.__api = Object.fromEntries(['get', 'post', 'put', 'delete'].map((metode) => [metode, async (url, badan) => {
    panggilan.push([metode, url, metode === 'post' || metode === 'put' ? badan : undefined]);
    const hasil = await jawab(metode, url, badan);
    return { data: hasil ?? { data: [] } };
  }]));
};

const tombol = (pohon, teks) => cariSemua(pohon, (el, n) => n === 'button' && teksPohon(el) === teks);
const galatDialog = (pohon) => cariNama(pohon, 'GalatDialog')?.props.pesan ?? '';

// ---------------------------------------------------------------- P1

describe('melepas pengampu yang masih punya jam di jadwal', () => {
  const baris = { id: 7, nama_guru: 'Guru Satu', nama_mapel: 'Matematika', nama_kelas: 'X A', kode_offering: 'MTK-XA' };
  const jadwal = [{ kategori: 'KBM', kelas: 'X A', kode_offering: 'MTK-XA', nama_guru: 'Guru Satu' }];
  const dialog = (ubah) => {
    const dipanggil = [];
    const pohon = renderDangkal(m.lepas.default, {
      baris, jadwal, onTutup() {}, onHapus: () => dipanggil.push('hapus'), onLihatJadwal: () => dipanggil.push('lihat'), ...ubah,
    }).render();
    return { pohon, dipanggil, teks: teksPohon(cariSemua(pohon, (_el, n) => n === 'p')) };
  };

  it('Admin tetap bisa menghapus, dengan peringatan akibatnya pada jadwal', () => {
    const { pohon, dipanggil, teks } = dialog({ waka: false });
    assert.equal(tombol(pohon, 'Hapus').length, 1);
    tombol(pohon, 'Hapus')[0].props.onClick();
    assert.deepEqual(dipanggil, ['hapus']);
    assert.match(teks, /1 jam/);
    assert.match(teks, /tanpa guru/);
    assert.equal(tombol(pohon, 'Lihat jadwal kelas').length, 1);
  });

  it('Waka diarahkan ke jadwal kelas, tanpa tombol Hapus', () => {
    const { pohon } = dialog({ waka: true });
    assert.equal(tombol(pohon, 'Hapus').length, 0);
    assert.equal(tombol(pohon, 'Lihat jadwal kelas').length, 1);
  });

  it('jadwal belum terbaca: Admin diberi tahu akibat yang mungkin', () => {
    const { pohon, teks } = dialog({ waka: false, jadwal: null });
    assert.equal(tombol(pohon, 'Hapus').length, 1);
    assert.match(teks, /belum dapat diperiksa/);
    assert.match(teks, /tanpa guru/);
  });

  for (const [peran, konteks, waka] of [['Admin', undefined, false], ['Waka', 'waka-kurikulum', true]]) {
    it(`daftar Guru Mapel meneruskan peran ${peran} ke dialog`, () => {
      globalThis.__uji = {
        konteks,
        queryClient: { invalidateQueries() {} },
        useQuery: (opsi) => ({
          data: opsi.queryKey[1]?.limit === 'all' ? { rows: [baris] } : [],
          isError: false,
          refetch() {},
        }),
        useMutation: () => ({ mutate() {}, isPending: false }),
      };
      const r = renderDangkal(m.daftarGuru.default);
      cariNama(r.render(), 'GuruMapelTable').props.handleDelete(7);
      assert.equal(cariNama(r.render(), 'DialogLepasGuru').props.waka, waka);
    });
  }
});

// ---------------------------------------------------------------- P2: kisi dua hari bernama sama

const hariGanda = () => m.susun.susunHari(
  [
    { id: 11, hari_id: 1, jam_mulai: '07:00', jam_selesai: '07:45', kategori_waktu: 'KBM' },
    { id: 91, hari_id: 9, jam_mulai: '07:00', jam_selesai: '07:45', kategori_waktu: 'KBM' },
    { id: 21, hari_id: 2, jam_mulai: '07:00', jam_selesai: '07:45', kategori_waktu: 'KBM' },
  ],
  [{ id: 1, nama_hari: 'Senin' }, { id: 9, nama_hari: 'Senin' }, { id: 2, nama_hari: 'Selasa' }],
);
const entri = (ubah) => ({
  id: 'a', kategori: 'KBM', kelas: 'X A', hari: 'Senin', waktu: '07:00:00 - 07:45:00', mata_pelajaran: 'Matematika',
  nama_guru: 'Guru Satu', kode_offering: 'MTK-XA', versi: 'v1', ...ubah,
});

describe('sel kisi yang sasarannya tidak pasti', () => {
  const pasangKisi = (jadwal, hari = hariGanda()) => {
    const dipilih = [];
    let ganda = 0;
    const pohon = renderDangkal(m.kisi.default, {
      kelas: 'X A', hari, jadwal, offering: [], guruMapel: [],
      onPilih: (h, jam, isi) => dipilih.push([h.id, jam.id, isi?.id ?? null]),
      onPilihGuru() {}, onGanda: () => { ganda += 1; },
    }).render();
    // Kisi lebar saja: satu tombol per jam KBM.
    const tabel = cariNama(pohon, 'table');
    const sel = cariSemua(tabel, (_el, n) => n === 'Sel').map((el) => renderDangkal(el.type, el.props).render());
    return { sel, dipilih, ganda: () => ganda };
  };

  for (const [nama, jadwal] of [
    ['satu entri yang harinya tidak diketahui', [entri()]],
    ['dua entri di dua hari bernama sama', [entri(), entri({ id: 'b', mata_pelajaran: 'Bahasa', nama_guru: 'Guru Dua' })]],
  ]) {
    it(`${nama}: tidak dibuka untuk diubah atau dikosongkan`, () => {
      const kisi = pasangKisi(jadwal);
      kisi.sel.forEach((el) => el.props.onClick());
      // Hanya Selasa (hari yang pasti) yang membuka dialog isi.
      assert.deepEqual(kisi.dipilih, [[2, 21, null]]);
      assert.equal(kisi.ganda(), 2);
      for (const item of jadwal) assert.match(teksPohon(kisi.sel[0]), new RegExp(item.mata_pelajaran));
      assert.match(teksPohon(kisi.sel[0]), /Daftar/);
    });
  }

  it('slot kosong di hari bernama sama tetap bisa diisi lewat id jamnya', () => {
    const kisi = pasangKisi([]);
    kisi.sel.forEach((el) => el.props.onClick());
    assert.deepEqual(kisi.dipilih, [[1, 11, null], [9, 91, null], [2, 21, null]]);
  });

  it('hari bernama unik tidak berubah', () => {
    const kisi = pasangKisi([entri({ hari: 'Selasa' })]);
    kisi.sel.forEach((el) => el.props.onClick());
    assert.deepEqual(kisi.dipilih, [[1, 11, null], [9, 91, null], [2, 21, 'a']]);
  });

  it('hitungan jam terisi tidak kehilangan entri yang berkunci sama', () => {
    const pohon = renderDangkal(m.kisi.Terisi, {
      kelas: 'X A', hari: hariGanda(), jadwal: [entri(), entri({ id: 'b' })],
    }).render();
    assert.match(teksPohon(pohon), /^2 dari 3 jam/);
  });
});

// ---------------------------------------------------------------- dialog isi jam

const HARI = {
  id: 1, nama: 'Senin',
  jam: [{ id: 11, mulai: '07.00', selesai: '07.45', jenis: 'KBM' }, { id: 12, mulai: '07.45', selesai: '08.30', jenis: 'KBM' }],
};
const OFFERING = [
  { id: 'o1', kode_offering: 'MTK-XA', nama_kelas: 'X A', kelas_id: 3, nama_mapel: 'Matematika' },
  { id: 'o2', kode_offering: 'BIN-XA', nama_kelas: 'X A', kelas_id: 3, nama_mapel: 'Bahasa' },
];
const PENGAMPU = [{ id: 7, offering_id: 'o1', nama_guru: 'Guru Satu' }, { id: 8, offering_id: 'o2', nama_guru: 'Guru Dua' }];

const pasangIsiJam = ({ isi = null, jadwalBaru = [] } = {}) => {
  let mutasi = [];
  const ditutup = [];
  globalThis.__uji = {
    queryClient: { invalidateQueries: async () => {}, fetchQuery: async () => jadwalBaru },
    useMutation: (opsi) => { mutasi.push(opsi); return { mutate() {}, isPending: false }; },
  };
  const r = renderDangkal(m.isi.default, {
    kelas: 'X A', hari: HARI, jam: HARI.jam[0], isi, jadwal: isi ? [isi] : [], offering: OFFERING, guruMapel: PENGAMPU,
    onTutup: () => ditutup.push(true),
  });
  const render = () => { mutasi = []; return r.render(); };
  render();
  return {
    render,
    simpan: () => { render(); return mutasi[0]; },
    kosongkan: () => { render(); return mutasi[1]; },
    pilih: (mapel) => cariSemua(render(), (el, n) => n === 'button' && el.props.role === 'radio')
      .find((el) => teksPohon(el).includes(mapel)).props.onClick(),
    terpilih: () => teksPohon(cariSemua(render(), (el, n) => n === 'button' && el.props['aria-checked'] === true && el.props.role === 'radio')),
  };
};

describe('dialog jam sesudah server menjawab data sudah berubah', () => {
  const lama = entri();
  const baru = entri({ versi: 'v2', kode_offering: 'BIN-XA', mata_pelajaran: 'Bahasa', nama_guru: 'Guru Dua' });

  it('memakai baris terbaru, memberi tahu, dan kiriman berikutnya membawa versi terbaru', async () => {
    pasangApi(() => undefined);
    const d = pasangIsiJam({ isi: lama, jadwalBaru: [baru] });
    assert.match(d.terpilih(), /Matematika/);
    await d.simpan().onError(basi());
    assert.match(galatDialog(d.render()), new RegExp(BERUBAH));
    assert.match(d.terpilih(), /Bahasa/);
    await d.simpan().mutationFn();
    await d.kosongkan().mutationFn();
    assert.deepEqual(panggilan.map(([metode, url]) => [metode, url]), [
      ['put', '/api/v1/admin-sekolah/jadwal-mapel/a?versi=v2'],
      ['delete', '/api/v1/admin-sekolah/jadwal-mapel/a?versi=v2'],
    ]);
  });

  it('jamnya sudah dikosongkan orang lain: dialog menjadi isian baru', async () => {
    const d = pasangIsiJam({ isi: lama, jadwalBaru: [] });
    await d.kosongkan().onError(basi());
    const pohon = d.render();
    assert.equal(cariNama(pohon, 'DialogJadwal').props.judul, 'Isi jam pelajaran');
    assert.match(galatDialog(pohon), new RegExp(BERUBAH));
    assert.equal(cariNama(pohon, 'KakiDialog').props.bisa, false);
  });
});

describe('dialog isi jam sesudah jamnya dihapus sesi lain (404)', () => {
  const lama = entri();
  const hilang = () => tolak(404, { msg: 'Jadwal tidak ditemukan' });
  const judul = (d) => cariNama(d.render(), 'DialogJadwal').props.judul;

  for (const aksi of ['simpan', 'kosongkan']) {
    it(`${aksi}: memuat data terbaru dan memberi tahu, tanpa menampilkan jam lama`, async () => {
      pasangApi(() => undefined);
      const d = pasangIsiJam({ isi: lama, jadwalBaru: [] });
      await d[aksi]().onError(hilang());
      assert.match(galatDialog(d.render()), new RegExp(BERUBAH));
      assert.equal(judul(d), 'Isi jam pelajaran');
      assert.equal(d.terpilih(), '');
    });
  }

  it('404 saat mengisi jam kosong bukan jam yang dihapus: pesan server tampil', async () => {
    pasangApi(() => undefined);
    const d = pasangIsiJam({ isi: null, jadwalBaru: [] });
    await d.simpan().onError(tolak(404, { msg: 'Semester aktif tidak ditemukan' }));
    assert.equal(galatDialog(d.render()), 'Semester aktif tidak ditemukan');
  });
});

describe('isi jam dari kisi menyertakan jam bukan pelajaran', () => {
  const TERPAKAI = [
    { id: 10, jam_mulai: '06:45', kategori_waktu: 'Upacara', terpakai: true },
    { id: 11, jam_mulai: '07:00', kategori_waktu: 'KBM', terpakai: false },
    { id: 13, jam_mulai: '09:15', kategori_waktu: 'Istirahat', terpakai: false },
  ];
  const kirim = async (tersedia) => {
    pasangApi((metode, url) => {
      if (url.includes('/hari/tersedia')) return { data: tersedia };
      if (url.includes('/terpakai')) return { data: TERPAKAI };
      return {};
    });
    const d = pasangIsiJam();
    d.pilih('Matematika');
    await d.simpan().mutationFn();
    return panggilan.find(([metode]) => metode === 'post')[2].jadwal;
  };
  const mapel = { hari_id: 1, waktu_id: 11, offering_id: 'o1', guru_id: 7 };

  it('hari yang belum punya jadwal di kelas ini: jam bukan pelajaran yang belum tersimpan ikut terkirim', async () => {
    assert.deepEqual(await kirim([{ id: 1, nama_hari: 'Senin' }]), [mapel, {
      hari_id: 1, waktu_id: 13, offering_id: null, guru_id: null,
    }]);
    assert.deepEqual(panggilan.filter(([metode]) => metode === 'get').map(([, url]) => url), [
      '/api/v1/admin-sekolah/dropdown/hari/tersedia?kelas_id=3',
      '/api/v1/admin-sekolah/jadwal-mapel/terpakai?kelas_id=3&hari_id=1&includeAll=true',
    ]);
  });

  it('hari yang sudah punya jadwal: hanya jam yang dipilih, sama seperti jalur lain', async () => {
    assert.deepEqual(await kirim([{ id: 2, nama_hari: 'Selasa' }]), [mapel]);
  });
});

// ---------------------------------------------------------------- P3: rincian bentrok

it('rincian bentrok dari server ikut ditampilkan', () => {
  const galat = tolak(400, {
    msg: 'Konflik jadwal terdeteksi.',
    detail: ['Hari Senin, 07:00-07:45: slot KBM sudah terisi untuk kelas X A.'],
  });
  assert.match(m.susun.pesanGalat(galat, 'gagal'), /sudah terisi untuk kelas X A/);
});

// ---------------------------------------------------------------- P2: ubah kode mapel sekaligus lepas kelas

/** Server tiruan: mengubah kode mapel menulis ulang kode offering, yang termasuk bidang versi. */
const serverMapel = ({ punyaRiwayat = [] } = {}) => {
  const s = {
    kode: 'MTK', nama: 'Matematika',
    kelas: [{ id: 'oa', kelas_id: 1, nama_kelas: 'X A' }, { id: 'ob', kelas_id: 2, nama_kelas: 'X B' }],
    punyaRiwayat: new Set(punyaRiwayat),
    versiMapel() { return `${this.kode}|${this.nama}`; },
    versiKelas(k) { return `${this.kode}|${k.kelas_id}`; },
    daftar() { return this.kelas.map((k) => ({ ...k, guru: [], versi: this.versiKelas(k) })); },
  };
  const versi = (url) => new URLSearchParams(url.split('?')[1]).get('versi');
  pasangApi((metode, url, badan) => {
    if (metode === 'get') {
      return {
        data: {
          id: 5, kode_mapel: s.kode, nama_mapel: s.nama, versi: s.versiMapel(),
          kelas_terdaftar: s.daftar().map(({ id, ...k }) => ({ offering_id: id, ...k })),
        },
      };
    }
    if (metode === 'put') {
      if (versi(url) !== s.versiMapel()) throw basi();
      s.kode = badan.kode_mapel;
      s.nama = badan.nama_mapel;
      return {};
    }
    const id = /offering\/([^?]+)/.exec(url)[1];
    const k = s.kelas.find((x) => x.id === id);
    if (versi(url) !== s.versiKelas(k)) throw basi();
    if (s.punyaRiwayat.has(id)) throw tolak(409, { msg: 'Kelas ini sudah punya absensi.' });
    s.kelas = s.kelas.filter((x) => x !== k);
    return {};
  });
  return s;
};

describe('ubah kode mapel sekaligus lepas kelas', () => {
  it('kelas dilepas dengan versi sesudah kode berubah', async () => {
    const s = serverMapel();
    const dilepas = [s.daftar()[1]];
    const hasil = await m.tulis.ubahMapel(
      { id: 5, versi: s.versiMapel() }, { kode: 'MAT', nama: 'Matematika', kelasIds: [1] }, dilepas,
    );
    assert.deepEqual(hasil.gagal, []);
    assert.equal(s.kode, 'MAT');
    assert.deepEqual(s.kelas.map((k) => k.id), ['oa']);
  });

  it('offering yang sudah dipindah orang lain tidak ikut dilepas diam-diam', async () => {
    const s = serverMapel();
    const dilepas = [s.daftar()[1]];
    s.kelas[1].kelas_id = 9;
    const hasil = await m.tulis.ubahMapel(
      { id: 5, versi: s.versiMapel() }, { kode: 'MAT', nama: 'Matematika', kelasIds: [1] }, dilepas,
    );
    assert.equal(hasil.basi, true);
    assert.match(hasil.gagal.join(' '), new RegExp(BERUBAH));
    assert.equal(s.kelas.length, 2);
  });

  const pasangDialog = (s) => {
    let simpan;
    const ditutup = [];
    globalThis.__uji = {
      queryClient: { invalidateQueries: async () => {} },
      useQuery: (opsi) => ({
        data: opsi.queryKey[0] === 'mapelDetail' ? s.daftar() : [{ id: 1, nama_kelas: 'X A' }, { id: 2, nama_kelas: 'X B' }],
        isError: false, refetch() {},
      }),
      useMutation: (opsi) => { simpan = opsi; return { mutate() {}, isPending: false }; },
    };
    const luar = renderDangkal(m.mapel.default, {
      mapel: { id: 5, kode_mapel: 'MTK', nama_mapel: 'Matematika', versi: s.versiMapel() }, onTutup: () => ditutup.push(true),
    });
    const elemen = luar.render();
    const dalam = renderDangkal(elemen.type, elemen.props);
    const render = () => dalam.render({ ...elemen.props, diajarkan: s.daftar() });
    const kirim = async () => {
      render();
      const opsi = simpan;
      opsi.onMutate?.();
      try {
        await opsi.onSuccess(await opsi.mutationFn());
      } catch (err) {
        await opsi.onError(err);
      }
    };
    const masukan = () => cariSemua(render(), (_el, n) => n === 'input').map((el) => el.props);
    return {
      ditutup, render, kirim,
      isiKode: (v) => masukan()[0].onChange({ target: { value: v } }),
      kode: () => masukan()[0].value,
      lepas: (kelas) => cariSemua(render(), (el, n) => n === 'button' && teksPohon(el) === kelas)[0].props.onClick(),
    };
  };

  it('penolakan satu kelas: Simpan ulang di dialog yang sama berhasil', async () => {
    const s = serverMapel({ punyaRiwayat: ['ob'] });
    const d = pasangDialog(s);
    d.isiKode('MAT');
    d.lepas('X B');
    await d.kirim();
    assert.match(galatDialog(d.render()), /sudah punya absensi/);
    d.lepas('X B');
    await d.kirim();
    assert.deepEqual(d.ditutup, [true]);
  });

  it('versi usang: dialog memuat data terbaru, memberi tahu, lalu Simpan berikutnya berhasil', async () => {
    const s = serverMapel();
    const d = pasangDialog(s);
    s.kode = 'MTW';
    d.isiKode('MAT');
    await d.kirim();
    assert.match(galatDialog(d.render()), new RegExp(BERUBAH));
    assert.equal(d.kode(), 'MTW');
    assert.equal(s.kode, 'MTW');
    d.isiKode('MAT');
    await d.kirim();
    assert.deepEqual(d.ditutup, [true]);
    assert.equal(s.kode, 'MAT');
  });
});

// ---------------------------------------------------------------- P2: pemberitahuan tetap ada sesudah dialog memuat ulang

describe('dialog guru dan jam: pemberitahuan versi usang bertahan sesudah data terbaru masuk', () => {
  const data = {
    offering: [{ id: 'o1', nama_kelas: 'X A', nama_mapel: 'Matematika', kode_offering: 'MTK-XA' }],
  };
  const useQuery = (versi) => (opsi) => {
    const [akar] = opsi.queryKey;
    let hasil = [];
    if (akar === 'guruMapelById') hasil = { pegawai: { id: 1 }, offering: { id: 'o1' }, versi: versi() };
    else if (akar === 'waktu' && opsi.queryKey.length === 2) {
      hasil = { id: 11, hari_id: 1, jam_mulai: '07:00', jam_selesai: '07:45', kategori_waktu_id: 1, versi: versi() };
    } else if (opsi.queryKey.join(' ').includes('offering')) hasil = data.offering;
    return { data: hasil, isError: false, refetch() {} };
  };

  for (const [nama, modul, props] of [['guru', () => m.guru, { id: '7' }], ['jam', () => m.jam, { id: '11' }]]) {
    it(`dialog ${nama}`, async () => {
      let versi = 'v1';
      const mutasi = [];
      globalThis.__uji = {
        queryClient: { invalidateQueries: async () => {} },
        useQuery: useQuery(() => versi),
        useMutation: (opsi) => { mutasi.push(opsi); return { mutate() {}, isPending: false }; },
      };
      const luar = renderDangkal(modul().default, { ...props, onTutup() {} });
      const awal = luar.render();
      renderDangkal(awal.type, awal.props).render();
      await mutasi[0].onError(basi());
      versi = 'v2';
      const sesudah = luar.render();
      assert.notEqual(sesudah.key, awal.key);
      assert.match(galatDialog(renderDangkal(sesudah.type, sesudah.props).render()), new RegExp(BERUBAH));
    });
  }
});

// ---------------------------------------------------------------- P2 dan P3: saringan

const KELAS = [{ id: 3, nama_kelas: 'VII A' }, { id: 8, nama_kelas: 'VIII B' }];

const pasangJadwal = (tautan) => {
  const data = {
    kelas: KELAS,
    hari: [{ id: 1, nama_hari: 'Senin' }],
    waktu: [{ id: 11, hari_id: 1, jam_mulai: '07:00', jam_selesai: '07:45', kategori_waktu: 'KBM' }],
    offering: [{ id: 'o1', nama_mapel: 'Matematika', nama_kelas: 'VII A' }],
    guru: [{ id: 4, name: 'Guru Satu' }],
  };
  let kueri = [];
  let pohon;
  const uji = {
    searchParams: [new URLSearchParams(tautan), (nilai) => { uji.searchParams[0] = new URLSearchParams(nilai); }],
    queryClient: { invalidateQueries() {}, prefetchQuery() {} },
    useQuery: (opsi) => {
      kueri.push(opsi);
      const [akar, anak] = opsi.queryKey;
      let hasil = [];
      if (akar === 'jadwal-mapel-paged' && typeof anak === 'object') hasil = { rows: data.baris ?? [], meta: { total: 0 } };
      else if (opsi.queryKey.join(' ').includes('offering')) hasil = data.offering;
      else if (opsi.queryKey.join(' ').includes('kelas')) hasil = data.kelas;
      else if (akar === 'hariOptions') hasil = data.hari;
      else if (akar === 'waktu-paged') hasil = data.waktu;
      else if (akar === 'guruOptions') hasil = data.guru;
      return { data: hasil, isError: false, refetch() {} };
    },
    useMutation: () => ({ mutate() {}, isPending: false }),
  };
  globalThis.__uji = uji;
  const r = renderDangkal(() => { kueri = []; pohon = m.daftarJadwal.default({}); return pohon; });
  const render = () => { r.render(); return pohon; };
  return {
    data, render,
    dropdown: (id) => cariSemua(render(), (el) => el.props.id === id)[0].props,
    tampilan: (nilai) => { cariNama(render(), 'Segmen').props.onPilih(nilai); render(); },
    saringan: () => { render(); return kueri.find((q) => q.queryKey[0] === 'jadwal-mapel-paged' && typeof q.queryKey[1] === 'object').queryKey[1].filters; },
  };
};

describe('saringan daftar jadwal', () => {
  it('mengikuti kelas di alamat sesudah kelas diganti di kisi', () => {
    const layar = pasangJadwal('kelas_id=8');
    layar.dropdown('kelas-jadwal').onPilih('3');
    layar.tampilan('daftar');
    assert.equal(layar.saringan().kelas_id, '3');
  });

  it('pilihan yang hilang dari opsi kembali ke Semua', () => {
    const layar = pasangJadwal('');
    layar.tampilan('daftar');
    layar.dropdown('saring-kelas-jadwal').onPilih('8');
    layar.dropdown('saring-hari-jadwal').onPilih('1');
    layar.dropdown('saring-mapel-jadwal').onPilih('o1');
    layar.dropdown('saring-guru-jadwal').onPilih('4');
    assert.deepEqual(
      (({ kelas_id, hari_id, offering_id, guru_id }) => [kelas_id, hari_id, offering_id, guru_id])(layar.saringan()),
      ['8', '1', 'o1', '4'],
    );
    Object.assign(layar.data, { kelas: [KELAS[0]], hari: [], offering: [], guru: [] });
    assert.deepEqual(
      (({ kelas_id, hari_id, offering_id, guru_id }) => [kelas_id, hari_id, offering_id, guru_id])(layar.saringan()),
      ['', '', '', ''],
    );
  });

  it('sel ganda di kisi membuka daftar untuk kelas yang sedang tampil', () => {
    const layar = pasangJadwal('');
    cariNama(layar.render(), 'KisiJadwal').props.onGanda();
    assert.equal(layar.saringan().kelas_id, '3');
  });
});

describe('jam di Daftar ditulis seperti layar lain, tanpa detik', () => {
  const BARIS = { id: '11111111-1111-4111-8111-111111111111', hari: 'Kamis', waktu: '10:15:00 - 11:35:00', kelas: 'X A', mata_pelajaran: 'Matematika', kategori: 'KBM' };

  it('konfirmasi hapus', () => {
    const layar = pasangJadwal('');
    layar.data.baris = [BARIS];
    layar.tampilan('daftar');
    cariNama(layar.render(), 'JadwalMapelTable').props.handleDelete(BARIS.id);
    const teks = teksPohon(cariSemua(layar.render(), (el, n) => n === 'p' && el.props.className === 'js-pt'));
    assert.match(teks, /Kamis 10\.15 - 11\.35, dihapus/);
  });

  it('kolom waktu di tabel', () => {
    const pohon = renderDangkal(m.tabelJadwal.default, {
      jadwalMapel: [BARIS], page: 0, rowsPerPage: 10, totalCount: 1, handleChangePage() {}, handleChangeRowsPerPage() {},
      handleEdit() {}, handleDelete() {}, isError: false,
    }).render();
    assert.match(teksPohon(pohon), /10\.15 - 11\.35/);
    assert.doesNotMatch(teksPohon(pohon), /10:15/);
  });
});

describe('daftar mata pelajaran dengan saringan kelas', () => {
  const pasang = () => {
    const keadaan = { kelas: KELAS, offering: undefined, galat: true, diulang: [] };
    globalThis.__uji = {
      queryClient: {},
      useQuery: (opsi) => {
        const kunci = opsi.queryKey.join(' ');
        const ulang = () => keadaan.diulang.push(kunci);
        if (kunci === 'mataPelajaran') {
          return { data: [{ id: 5, kode_mapel: 'MTK', nama_mapel: 'Matematika' }], isError: false, refetch: ulang };
        }
        if (kunci.includes('offering')) {
          return { data: keadaan.offering, isError: keadaan.galat, isLoading: false, refetch: ulang };
        }
        return { data: kunci.includes('kelas') ? keadaan.kelas : [], isError: false, refetch: ulang };
      },
    };
    const r = renderDangkal(m.daftarMapel.default);
    const dropdown = () => cariSemua(r.render(), (el) => el.props.id === 'saring-kelas-mapel')[0].props;
    return { keadaan, dropdown, tabel: () => cariNama(r.render(), 'MataPelajaranTable').props };
  };

  it('gagal memuat data kelas per mapel tidak ditulis sebagai hasil kosong, dan bisa dicoba lagi', () => {
    const layar = pasang();
    assert.equal(layar.tabel().isError, false);
    layar.dropdown().onPilih('3');
    assert.equal(layar.tabel().isError, true);
    layar.tabel().onUlang();
    assert.ok(layar.keadaan.diulang.some((k) => k.includes('offering')));
  });

  it('selagi data itu dimuat: keadaan memuat, bukan hasil kosong', () => {
    const layar = pasang();
    layar.keadaan.galat = false;
    layar.dropdown().onPilih('3');
    assert.equal(layar.tabel().isLoading, true);
  });

  it('kelas terpilih yang sudah hilang kembali ke Semua kelas', () => {
    const layar = pasang();
    layar.keadaan.galat = false;
    layar.keadaan.offering = [{ id: 'o1', kelas_id: 8, mata_pelajaran_id: 5 }];
    layar.dropdown().onPilih('3');
    assert.equal(layar.tabel().mapel.length, 0);
    layar.keadaan.kelas = [KELAS[1]];
    assert.equal(layar.tabel().mapel.length, 1);
    assert.equal(layar.dropdown().teks, 'Semua kelas');
  });
});

// ================================================================ temuan tinjauan calon rilis

describe('hapus jam dari Daftar: konfirmasi menunggu server dan memakai potret', () => {
  const BARIS = {
    id: '11111111-1111-4111-8111-111111111111', hari: 'Kamis', waktu: '10:15:00 - 11:35:00', kelas: 'X A',
    mata_pelajaran: 'Matematika', kategori: 'KBM', versi: 'v-potret',
  };
  const pasang = () => {
    pasangApi(() => ({ msg: 'Jadwal dihapus' }));
    const layar = pasangJadwal('');
    layar.data.baris = [BARIS];
    const disegarkan = [];
    let opsi;
    let berjalan = false;
    let kiriman;
    let lepasSegar;
    globalThis.__uji.queryClient.invalidateQueries = (s) => {
      disegarkan.push(s.queryKey[0]);
      return new Promise((selesai) => { lepasSegar = selesai; });
    };
    globalThis.__uji.useMutation = (o) => {
      opsi = o;
      return { isPending: berjalan, mutate: (v) => { berjalan = true; kiriman = v; } };
    };
    layar.tampilan('daftar');
    cariNama(layar.render(), 'JadwalMapelTable').props.handleDelete(BARIS.id);
    layar.render();
    const konfirmasi = () => cariNama(layar.render(), 'DialogJadwal');
    const kaki = () => konfirmasi().props.kaki.props;
    return {
      layar, konfirmasi, kaki, disegarkan,
      /** Menjalankan mutasi seperti TanStack: mutationFn, onSuccess (ditunggu) atau onError, lalu onSettled. */
      selesaikan: async () => {
        try {
          const hasil = await opsi.mutationFn(kiriman);
          const menunggu = opsi.onSuccess(hasil, kiriman);
          layar.render();
          assert.ok(konfirmasi(), 'konfirmasi masih terbuka selagi daftar dimuat ulang');
          lepasSegar?.();
          await menunggu;
        } catch (err) {
          if (err.code === 'ERR_ASSERTION') throw err;
          opsi.onError(err, kiriman);
        }
        opsi.onSettled?.();
        berjalan = false;
        layar.render();
      },
    };
  };

  it('tombol Hapus tidak menutup konfirmasi; selama berjalan dialog sibuk sehingga tidak ada DELETE kedua', async () => {
    const h = pasang();
    h.kaki().onSimpan();
    assert.ok(h.konfirmasi(), 'konfirmasi tetap terbuka');
    assert.equal(h.konfirmasi().props.sibuk, true);
    assert.equal(h.kaki().sibuk, true);
    await h.selesaikan();
    assert.equal(h.konfirmasi(), null);
    assert.equal(panggilan.filter(([m_]) => m_ === 'delete').length, 1);
  });

  it('versi diambil dari potret saat konfirmasi dibuka, bukan dari daftar yang sudah berubah', async () => {
    const h = pasang();
    h.layar.data.baris = [{ ...BARIS, versi: 'v-sesi-lain' }];
    h.layar.render();
    h.kaki().onSimpan();
    await h.selesaikan();
    assert.deepEqual(panggilan.map(([metode, url]) => [metode, url]), [
      ['delete', `/api/v1/admin-sekolah/jadwal-mapel/${BARIS.id}?versi=v-potret`],
    ]);
  });
});

/** Server tiruan untuk celah versi: versi offering dari kode, kelas, dan metadata, seperti aturan server. */
const serverVersi = () => {
  const s = {
    kode: 'MTK', nama: 'Matematika', gagalBaca: 0, sebelumPut: () => {},
    kelas: [
      { id: 'oa', kelas_id: 1, nama_kelas: 'X A', metadata: '' },
      { id: 'ob', kelas_id: 2, nama_kelas: 'X B', metadata: '' },
    ].map((k) => ({ ...k, kode: `MTK-${k.id}` })),
    versiMapel() { return `${this.kode}|${this.nama}`; },
    versiKelas: (k) => `${k.kode}|${k.kelas_id}|${k.metadata}`,
    daftar() {
      return this.kelas.map((k) => ({
        id: k.id, kelas_id: k.kelas_id, nama_kelas: k.nama_kelas, kode_offering: k.kode, guru: [], versi: this.versiKelas(k),
      }));
    },
  };
  const versi = (url) => new URLSearchParams(url.split('?')[1]).get('versi');
  pasangApi((metode, url, badan) => {
    if (metode === 'get') {
      if (s.gagalBaca > 0 && s.gagalBaca-- === 1) throw new Error('jaringan putus');
      return {
        data: {
          id: 5, kode_mapel: s.kode, nama_mapel: s.nama, versi: s.versiMapel(),
          kelas_terdaftar: s.daftar().map(({ id, ...k }) => ({ offering_id: id, ...k })),
        },
      };
    }
    if (metode === 'put') {
      if (versi(url) !== s.versiMapel()) throw basi();
      s.kode = badan.kode_mapel;
      s.nama = badan.nama_mapel;
      s.kelas.forEach((k) => { k.kode = `${s.kode}-${k.id}`; });
      return {};
    }
    const id = /offering\/([^?]+)/.exec(url)[1];
    const k = s.kelas.find((x) => x.id === id);
    if (versi(url) !== s.versiKelas(k)) throw basi();
    s.kelas = s.kelas.filter((x) => x !== k);
    return {};
  });
  return s;
};

describe('lepas kelas sekaligus ubah mapel: celah versi', () => {
  const ubah = (s, isi, mapel) => m.tulis.ubahMapel(
    { id: 5, versi: s.versiMapel(), ...mapel }, { kode: 'MTK', nama: 'Matematika', kelasIds: [1], ...isi }, [s.daftar()[1]],
  );

  for (const [nama, sentuh] of [
    ['metadata', (k) => { k.metadata = 'diubah sesi lain'; }],
    ['kode offering', (k) => { k.kode = 'KHUSUS-XB'; }],
  ]) {
    for (const [aksi, isi] of [['ubah nama saja', { nama: 'Matematika Wajib' }], ['ubah kode', { kode: 'MAT' }]]) {
      it(`${nama} offering diubah sesi lain, ${aksi}: tidak dihapus dengan versi segar`, async () => {
        const s = serverVersi();
        const dilepas = [s.daftar()[1]];
        sentuh(s.kelas[1]);
        const hasil = await m.tulis.ubahMapel(
          { id: 5, versi: s.versiMapel() }, { kode: 'MTK', nama: 'Matematika', kelasIds: [1], ...isi }, dilepas,
        );
        assert.equal(hasil.basi, true);
        assert.equal(hasil.terhapus, 0);
        assert.equal(s.kelas.length, 2);
      });
    }
  }

  it('ubah nama saja tanpa perubahan sesi lain tetap melepas kelas', async () => {
    const s = serverVersi();
    const hasil = await ubah(s, { nama: 'Matematika Wajib' });
    assert.deepEqual(hasil.gagal, []);
    assert.deepEqual(s.kelas.map((k) => k.id), ['oa']);
  });

  it('data tidak terbaca sebelum PUT: tidak ada yang ditulis', async () => {
    const s = serverVersi();
    s.gagalBaca = 1;
    await assert.rejects(() => ubah(s, { kode: 'MAT' }));
    assert.equal(s.kode, 'MTK');
    assert.deepEqual(panggilan.map(([metode]) => metode), ['get']);
  });

  const pasangDialog = (s) => {
    let simpan;
    let rincianGagal = false;
    const ditutup = [];
    const beku = s.daftar(); // penyegaran daftar kelas ikut gagal: dialog tetap memegang data lama
    globalThis.__uji = {
      queryClient: { invalidateQueries: async () => {} },
      useQuery: (opsi) => (opsi.queryKey[0] === 'mapelDetail'
        ? { data: beku, isError: rincianGagal, refetch() {} }
        : { data: [{ id: 1, nama_kelas: 'X A' }, { id: 2, nama_kelas: 'X B' }], isError: false, refetch() {} }),
      useMutation: (opsi) => { simpan = opsi; return { mutate() {}, isPending: false }; },
    };
    const luar = renderDangkal(m.mapel.default, {
      mapel: { id: 5, kode_mapel: 'MTK', nama_mapel: 'Matematika', versi: s.versiMapel() }, onTutup: () => ditutup.push(true),
    });
    const elemen = luar.render();
    const dalam = renderDangkal(elemen.type, elemen.props);
    const render = () => dalam.render(elemen.props);
    const kirim = async () => {
      render();
      const opsi = simpan;
      opsi.onMutate?.();
      try {
        await opsi.onSuccess(await opsi.mutationFn());
      } catch (err) {
        await opsi.onError(err);
      }
    };
    return {
      ditutup, render, kirim, luar,
      rincianGagal: () => { rincianGagal = true; },
      isiKode: (v) => cariSemua(render(), (_el, n) => n === 'input')[0].props.onChange({ target: { value: v } }),
      lepas: (kelas) => cariSemua(render(), (el, n) => n === 'button' && teksPohon(el) === kelas)[0].props.onClick(),
      tercentang: (kelas) => cariSemua(render(), (el, n) => n === 'button' && teksPohon(el) === kelas)[0].props['aria-pressed'],
    };
  };

  /** Baca sebelum PUT berhasil, baca sesudah PUT gagal. */
  const gagalSesudahPut = async (s, d) => {
    let baca = 0;
    const asli = globalThis.__api.get;
    globalThis.__api.get = async (...a) => {
      baca += 1;
      if (baca === 2) throw new Error('jaringan putus');
      return asli(...a);
    };
    d.isiKode('MAT');
    d.lepas('X B');
    await d.kirim();
    globalThis.__api.get = asli;
  };

  it('baca ulang gagal sesudah PUT: Simpan ulang berhasil, kelas tetap tidak tercentang', async () => {
    const s = serverVersi();
    const d = pasangDialog(s);
    await gagalSesudahPut(s, d);
    assert.equal(s.kode, 'MAT');
    assert.match(galatDialog(d.render()), /Coba simpan lagi/);
    await d.kirim();
    assert.doesNotMatch(galatDialog(d.render()), new RegExp(BERUBAH));
    assert.deepEqual(d.ditutup, [true]);
    assert.deepEqual(s.kelas.map((k) => k.id), ['oa']);
  });

  it('baca ulang gagal lalu mapel diubah sesi lain: Simpan ulang tetap ditolak sebagai data berubah', async () => {
    const s = serverVersi();
    const d = pasangDialog(s);
    await gagalSesudahPut(s, d);
    s.nama = 'Matematika Orang Lain';
    await d.kirim();
    assert.match(galatDialog(d.render()), new RegExp(BERUBAH));
    assert.equal(s.nama, 'Matematika Orang Lain');
    assert.equal(s.kelas.length, 2);
    assert.deepEqual(d.ditutup, []);
  });

  it('penyegaran daftar kelas gagal di belakang dialog: isian dan pesannya tidak dibuang', () => {
    const s = serverVersi();
    const d = pasangDialog(s);
    const sebelum = d.luar.render();
    d.rincianGagal();
    assert.equal(d.luar.render().type, sebelum.type);
  });
});

describe('Admin menghapus pengampu: cache jadwal ikut dibaca ulang', () => {
  it('invalidasi mencakup daftar pengampu dan jadwal', () => {
    const disegarkan = [];
    let opsi;
    globalThis.__uji = {
      queryClient: { invalidateQueries: (s) => disegarkan.push(s.queryKey[0]) },
      useQuery: () => ({ data: undefined, isError: false, refetch() {} }),
      useMutation: (o) => { opsi = o; return { mutate() {}, isPending: false }; },
    };
    renderDangkal(m.daftarGuru.default).render();
    opsi.onSuccess({ msg: 'ok' });
    assert.ok(disegarkan.includes('guru-mapel-paged'));
    assert.ok(disegarkan.includes('jadwal-mapel-paged'));
  });
});

describe('ubah mapel dari rincian simpanan yang usang: hanya pilihan pengguna yang ditulis', () => {
  const NAMA_KELAS = { 1: 'X A', 2: 'X B', 3: 'X C' };

  /** Server celah versi yang juga menambah kelas lewat PUT, seperti server sebenarnya. */
  const serverTambah = () => {
    const s = serverVersi();
    s.tambah = (kelasId) => {
      if (s.kelas.some((k) => k.kelas_id === kelasId)) return;
      s.kelas.push({
        id: `o${kelasId}`, kelas_id: kelasId, nama_kelas: NAMA_KELAS[kelasId], metadata: '', kode: `${s.kode}-o${kelasId}`,
      });
    };
    const put = globalThis.__api.put;
    globalThis.__api.put = async (url, badan) => {
      const hasil = await put(url, badan);
      badan.kelas_ids.forEach((id) => s.tambah(id));
      return hasil;
    };
    return s;
  };

  /** `tampil.diajarkan` = isi cache rincian; `segarkan()` meniru jawaban penyegaran yang tiba sesudah dialog terbuka. */
  const pasangDialog = (s) => {
    let simpan;
    const ditutup = [];
    const tampil = { diajarkan: s.daftar() };
    globalThis.__uji = {
      queryClient: { invalidateQueries: async () => {} },
      useQuery: (opsi) => ({
        data: opsi.queryKey[0] === 'mapelDetail'
          ? tampil.diajarkan : Object.entries(NAMA_KELAS).map(([id, nama_kelas]) => ({ id: Number(id), nama_kelas })),
        isError: false, refetch() {},
      }),
      useMutation: (opsi) => { simpan = opsi; return { mutate() {}, isPending: false }; },
    };
    const luar = renderDangkal(m.mapel.default, {
      mapel: { id: 5, kode_mapel: 'MTK', nama_mapel: 'Matematika', versi: s.versiMapel() }, onTutup: () => ditutup.push(true),
    });
    const elemen = luar.render();
    const dalam = renderDangkal(elemen.type, elemen.props);
    const render = () => dalam.render({ ...elemen.props, diajarkan: tampil.diajarkan });
    const tombolKelas = (teks) => cariSemua(render(), (el, n) => n === 'button' && teksPohon(el) === teks)[0];
    render();
    return {
      ditutup, render,
      segarkan: () => { tampil.diajarkan = s.daftar(); render(); },
      klik: (teks) => tombolKelas(teks).props.onClick(),
      tercentang: (teks) => tombolKelas(teks).props['aria-pressed'],
      peringatan: () => cariNama(render(), 'Info'),
      kirim: async () => {
        render();
        const opsi = simpan;
        opsi.onMutate?.();
        try {
          await opsi.onSuccess(await opsi.mutationFn());
        } catch (err) {
          await opsi.onError(err);
        }
      },
    };
  };
  const dihapus = () => panggilan.filter(([metode]) => metode === 'delete').map(([, url]) => /offering\/([^?]+)/.exec(url)[1]);
  const badanPut = () => panggilan.find(([metode]) => metode === 'put')[2];
  const kelasServer = (s) => s.kelas.map((k) => k.kelas_id).sort();

  it('kelas yang baru ditambah sesi lain tampil tercentang dan tidak ikut dilepas', async () => {
    const s = serverTambah();
    const d = pasangDialog(s);
    s.tambah(3);
    d.segarkan();
    assert.equal(d.tercentang('X C'), true);
    assert.equal(d.peringatan(), null);
    await d.kirim();
    assert.deepEqual(dihapus(), []);
    assert.deepEqual(kelasServer(s), [1, 2, 3]);
    assert.deepEqual(d.ditutup, [true]);
  });

  it('pengguna melepas satu kelas: hanya kelas itu yang dihapus, tambahan sesi lain tetap ada', async () => {
    const s = serverTambah();
    const d = pasangDialog(s);
    d.klik('X B');
    s.tambah(3);
    d.segarkan();
    await d.kirim();
    assert.deepEqual(dihapus(), ['ob']);
    assert.deepEqual(kelasServer(s), [1, 3]);
  });

  it('Batalkan semua lalu data terbaru tiba: hanya kelas yang tampil saat diklik yang dilepas', async () => {
    const s = serverTambah();
    const d = pasangDialog(s);
    d.klik('Batalkan semua');
    s.tambah(3);
    d.segarkan();
    assert.equal(d.tercentang('X C'), true);
    await d.kirim();
    assert.deepEqual(dihapus(), ['oa', 'ob']);
    assert.deepEqual(kelasServer(s), [3]);
  });

  it('centang lalu batal pada kelas yang belum diajar tidak menjadi pelepasan saat sesi lain menambahnya', async () => {
    const s = serverTambah();
    const d = pasangDialog(s);
    d.klik('X C');
    d.klik('X C');
    s.tambah(3);
    d.segarkan();
    await d.kirim();
    assert.deepEqual(dihapus(), []);
    assert.deepEqual(kelasServer(s), [1, 2, 3]);
  });

  it('mapel kelas yang dipindah sesi lain sesudah dicentang lepas tidak dihapus', async () => {
    const s = serverTambah();
    const d = pasangDialog(s);
    d.klik('X B');
    s.kelas[1].kelas_id = 3;
    s.kelas[1].nama_kelas = 'X C';
    d.segarkan();
    assert.equal(d.tercentang('X C'), true);
    await d.kirim();
    assert.deepEqual(dihapus(), []);
    assert.equal(s.kelas.length, 2);
  });

  it('PUT hanya membawa kelas yang ditambahkan pengguna', async () => {
    const s = serverTambah();
    const d = pasangDialog(s);
    d.klik('X C');
    await d.kirim();
    assert.deepEqual(badanPut().kelas_ids, [3]);
    assert.deepEqual(kelasServer(s), [1, 2, 3]);
  });

  it('kelas yang sudah dilepas sesi lain tidak ditambahkan lagi oleh Simpan dari data lama', async () => {
    const s = serverTambah();
    const d = pasangDialog(s);
    s.kelas.pop();
    await d.kirim();
    assert.deepEqual(kelasServer(s), [1]);
    assert.deepEqual(dihapus(), []);
  });

  it('kelas yang dilepas lalu dicentang lagi tidak dihapus', async () => {
    const s = serverTambah();
    const d = pasangDialog(s);
    d.klik('X B');
    assert.equal(d.tercentang('X B'), false);
    d.klik('X B');
    assert.equal(d.tercentang('X B'), true);
    await d.kirim();
    assert.deepEqual(dihapus(), []);
    assert.deepEqual(kelasServer(s), [1, 2]);
  });
});

describe('hapus pengampu: konfirmasi menunggu server dan memakai potret', () => {
  const BARIS = {
    id: 7, nama_guru: 'Guru Satu', nama_mapel: 'Matematika', nama_kelas: 'X A', kode_offering: 'MTK-XA', versi: 'v-potret',
  };

  const pasang = (jawab = () => ({ msg: 'Pengampu dihapus' })) => {
    pasangApi(jawab);
    const data = { baris: [BARIS] };
    let opsi;
    let berjalan = false;
    let kiriman;
    let lepasSegar;
    globalThis.__uji = {
      queryClient: {
        invalidateQueries: (s) => (s.queryKey[0] === 'guru-mapel-paged'
          ? new Promise((selesai) => { lepasSegar = selesai; })
          : Promise.resolve()),
      },
      useQuery: (o) => ({
        data: o.queryKey[1]?.limit === 'all' ? { rows: data.baris } : [],
        isError: false, refetch() {},
      }),
      useMutation: (o) => {
        opsi = o;
        return { isPending: berjalan, mutate: (v) => { berjalan = true; kiriman = v; } };
      },
    };
    const r = renderDangkal(m.daftarGuru.default);
    cariNama(r.render(), 'GuruMapelTable').props.handleDelete(BARIS.id);
    r.render();
    const konfirmasi = () => cariNama(r.render(), 'DialogLepasGuru');
    return {
      data, konfirmasi,
      render: () => r.render(),
      opsi: () => opsi,
      /** Menjalankan mutasi seperti TanStack: mutationFn, onMutate, onSuccess (ditunggu) atau onError, lalu onSettled. */
      selesaikan: async () => {
        opsi.onMutate?.(kiriman);
        try {
          const hasil = await opsi.mutationFn(kiriman);
          const menunggu = opsi.onSuccess(hasil, kiriman);
          r.render();
          assert.ok(konfirmasi(), 'konfirmasi masih terbuka selagi daftar dimuat ulang');
          lepasSegar?.();
          await menunggu;
        } catch (err) {
          if (err.code === 'ERR_ASSERTION') throw err;
          opsi.onError(err, kiriman);
        }
        opsi.onSettled?.();
        berjalan = false;
        r.render();
      },
    };
  };
  const hapus = () => panggilan.filter(([metode]) => metode === 'delete').map(([, url]) => url);

  it('tombol Hapus tidak menutup konfirmasi; selama berjalan dialog sibuk, satu DELETE', async () => {
    const h = pasang();
    h.konfirmasi().props.onHapus();
    assert.ok(h.konfirmasi(), 'konfirmasi tetap terbuka');
    assert.equal(h.konfirmasi().props.sibuk, true);
    await h.selesaikan();
    assert.equal(h.konfirmasi(), null);
    assert.equal(hapus().length, 1);
  });

  it('versi dan isi konfirmasi dari potret saat dibuka, bukan dari daftar yang sudah berubah', async () => {
    const h = pasang();
    h.data.baris = [{ ...BARIS, nama_guru: 'Guru Lain', versi: 'v-sesi-lain' }];
    h.render();
    assert.equal(h.konfirmasi().props.baris.nama_guru, 'Guru Satu');
    h.konfirmasi().props.onHapus();
    await h.selesaikan();
    assert.deepEqual(hapus(), ['/api/v1/admin-sekolah/guru-mapel/7?versi=v-potret']);
  });

  it('penolakan server menutup konfirmasi sesudah jawaban datang, dengan pesannya', async () => {
    const h = pasang(() => { throw basi(); });
    h.konfirmasi().props.onHapus();
    assert.ok(h.konfirmasi());
    await h.selesaikan();
    assert.equal(h.konfirmasi(), null);
    assert.match(cariNama(h.render(), 'Alerts').props.error, new RegExp(BERUBAH));
  });

  it('tanpa jaringan permintaan gagal, tidak ditunda dengan dialog terkunci', () => {
    assert.equal(pasang().opsi().networkMode, 'always');
  });

  it('dialog terkunci selama berjalan: kerangka sibuk dan semua tombol nonaktif', () => {
    const pohon = renderDangkal(m.lepas.default, {
      baris: BARIS, jadwal: [{ kategori: 'KBM', kelas: 'X A', kode_offering: 'MTK-XA', nama_guru: 'Guru Satu' }],
      sibuk: true, onTutup() {}, onHapus() {}, onLihatJadwal() {},
    }).render();
    assert.equal(cariNama(pohon, 'DialogJadwal').props.sibuk, true);
    const kaki = cariSemua(pohon, (_el, n) => n === 'button' || n === 'TombolBatal');
    assert.equal(kaki.length, 3);
    assert.ok(kaki.every((el) => el.props.disabled));
    assert.equal(tombol(pohon, 'Menyimpan...').length, 1);
  });
});
