// Sambungan layar tugas: muat ulang gagal tidak membongkar formulir, tanggal draf menurut zona sekolah, kategori dan
// hapus lampiran sesudah sebagian terkirim atau sesi berganti. Semua nama karangan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x', search: '' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    {
      halaman: 'src/views/apps/guru-sekolah/TugasFormPage.jsx',
      formulir: 'src/apps/guru-sekolah/tugas/FormulirTugas.jsx',
      rincian: 'src/views/apps/guru-sekolah/TugasRincianPage.jsx',
      sesi: 'src/utils/cacheSesi.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default {};',
        'penilaian-bersama/apiPenilaian$': 'export const buatApiPenilaian = () => globalThis.__apiUji;',
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = async (o) => globalThis.__unggahUji?.(o);',
        useSchoolTimezone: 'export const useSchoolTimezone = () => "Asia/Jayapura";',
      },
    },
  );
});

const tunggu = () => new Promise((r) => { setTimeout(r, 0); });
const JADWAL = { data: { groups: [{ mapel_id: 1, label: 'Mapel', slots: [{ offering_id: 'o-1', kelas: 'IX A' }, { offering_id: 'o-2', kelas: 'IX B' }] }] } };

const pasangHalaman = ({ id = null, hasil }) => {
  const opsi = {};
  globalThis.__uji = {
    state: { user: { userId: 7 } },
    searchParams: [new URLSearchParams(id ? { id } : {}), () => {}],
    useQuery: (o) => {
      const nama = o.queryKey[0] === 'guru-tugas-jadwal' ? 'jadwal' : o.queryKey[3];
      opsi[nama] = o;
      return { isError: false, refetch: () => {}, ...hasil[nama] };
    },
  };
  const pohon = renderDangkal(m.halaman.default).render();
  return { opsi, formulir: cariNama(pohon, 'FormulirTugas'), galat: cariNama(pohon, 'GalatKp') };
};

describe('halaman formulir tugas', () => {
  it('muat ulang jadwal yang gagal tidak membongkar formulir', () => {
    const r = pasangHalaman({ hasil: { jadwal: { data: JADWAL, isError: true, error: new Error('putus') } } });
    assert.ok(r.formulir);
    assert.equal(r.galat, null);
    assert.equal(r.opsi.jadwal.refetchOnWindowFocus, false);
    assert.equal(r.opsi.jadwal.refetchOnReconnect, false);
    assert.ok(pasangHalaman({ hasil: { jadwal: { isError: true, error: new Error('putus') } } }).galat, 'gagal muat pertama tetap tampil');
  });

  it('tanggal draf lama mengikuti zona sekolah, sama dengan halaman rincian', () => {
    const due_at = '2026-12-30T16:59:59.000Z';
    const r = pasangHalaman({
      id: 't-1',
      hasil: {
        jadwal: { data: JADWAL },
        rincian: { data: { id: 't-1', status: 'DRAFT', offering_id: 'o-1', due_at } },
        prefill: { data: { offering_id: 'o-1', judul: 'Draf', due_date: '2026-12-30' } },
      },
    });
    assert.equal(r.formulir.props.awal.tenggat, '2026-12-31');
  });
});

const AWAL = {
  offeringIds: ['o-1', 'o-2'], judul: 'Latihan', instruksi: '', kategori: 'HARIAN', sifat: '', kkm: '', jenisSoal: '',
  mode: 'FILE', maksLampiran: '3', tenggat: '2026-12-30', terlambat: false, batasTerlambat: '', nilaiMaks: '',
  sasaran: 'FULL_CLASS', murid: [],
};
const KELAS = [{ offeringId: 'o-1', kelas: 'IX A', mapelId: '1', mapel: 'Mapel' }, { offeringId: 'o-2', kelas: 'IX B', mapelId: '1', mapel: 'Mapel' }];

const pasangFormulir = (props) => {
  globalThis.__uji = {
    queryClient: { invalidateQueries: () => {}, removeQueries: () => {} },
    useQuery: () => ({ data: undefined, isLoading: false, error: null }),
  };
  return renderDangkal(m.formulir.default, {
    userId: 7, hariIni: '2026-12-24', awal: AWAL, mode: 'baru', kelasList: KELAS, onSelesai: () => {}, ...props,
  });
};
const tombol = (layar, teks) => cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === teks)[0];
// Terbit pertama lewat jendela konfirmasi: tombol di kaki formulir, lalu tombol di jendela.
const terbitkan = async (layar) => {
  await tombol(layar, 'Terbitkan').props.onClick();
  await cariSemua(layar.render(), (e) => e.type === 'button' && e.props.className === 'btn-p tg-ya')[0].props.onClick();
};

describe('formulir tugas sesudah kirim', () => {
  it('kategori terkunci begitu satu kelas tersimpan, supaya kelas yang gagal tidak terbuang', async () => {
    const api = {
      buatTugas: async (d) => {
        if (d.offering_id === 'o-2') throw Object.assign(new Error('x'), { response: { status: 429, data: {}, headers: {} } });
        return { data: { id: 't-1', status: 'DRAFT' } };
      },
    };
    const layar = pasangFormulir({ api });
    const kategori = () => cariSemua(layar.render(), (e, n) => n === 'Pilihan' && e.props.nilai === 'HARIAN')[0];
    assert.equal(kategori().props.mati, false);
    await tombol(layar, 'Simpan draf').props.onClick();
    await tunggu();
    assert.equal(kategori().props.mati, true);
  });

  it('hapus lampiran membawa penjaga sesi; jawaban sesudah sesi berganti tidak mengubah layar', async () => {
    let konfig;
    let lepas;
    const api = { hapusLampiran: (_t, _l, k) => { konfig = k; return new Promise((r) => { lepas = r; }); } };
    const layar = pasangFormulir({ api, mode: 'draf', tugas: { id: 't-1', lampiran: [{ id: 'l-1', file_name: 'soal.pdf' }] } });
    const berkas = () => cariNama(layar.render(), 'BerkasGuru').props;
    berkas().onHapus(berkas().lampiran[0]);
    const kirim = cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === 'Hapus')[0].props.onClick();
    assert.equal(konfig.sesiMasihSama(), true);
    m.sesi.naikkanGenerasiSesi();
    assert.equal(konfig.sesiMasihSama(), false);
    lepas({});
    await kirim;
    assert.equal(berkas().lampiran.length, 1);
  });
});

const bentrok = () => Object.assign(new Error('x'), {
  response: { status: 409, data: { kode: 'KUNCI_BUAT_BENTROK', msg: 'Tugas tidak bisa dibuat. Muat ulang halaman lalu coba lagi.' }, headers: {} },
});
const putus = () => new Error('putus');

describe('kunci buat bentrok', () => {
  const simpanDraf = async (layar) => { await tombol(layar, 'Simpan draf').props.onClick(); await tunggu(); };

  it('kunci baru hanya untuk kelas itu, dikirim ulang sekali, dan disimpan untuk percobaan berikutnya', async () => {
    const kirim = [];
    // o-2: bentrok, lalu jawaban kiriman ulangnya hilang, lalu berhasil. o-1: jawabannya hilang, lalu berhasil.
    const urutan = { 'o-2': [bentrok, putus, null], 'o-1': [putus, null] };
    const api = {
      buatTugas: async (d) => {
        kirim.push([d.offering_id, d.kunci_buat]);
        const galat = urutan[d.offering_id].shift();
        if (galat) throw galat();
        return { data: { id: `t-${d.offering_id}`, status: 'DRAFT' } };
      },
    };
    const layar = pasangFormulir({ api, awal: { ...AWAL, offeringIds: ['o-2', 'o-1'] } });
    await simpanDraf(layar); // o-2 bentrok lalu putus: berhenti di situ
    await simpanDraf(layar); // o-2 berhasil, o-1 putus
    await simpanDraf(layar); // o-1 berhasil
    const kunci = (off) => kirim.filter(([o]) => o === off).map(([, k]) => k);
    const [a, b, c] = kunci('o-2');
    assert.notEqual(a, b);
    assert.equal(b, c, 'kunci pengganti dipakai lagi sesudah jawaban hilang');
    assert.deepEqual(kunci('o-1'), [a, a], 'kelas lain tetap memakai kunci semula');
    assert.equal(kirim.length, 5);
  });

  it('masih bentrok sesudah sekali diulang: galat tampil, tidak diulang lagi', async () => {
    let jumlah = 0;
    const api = { buatTugas: async () => { jumlah += 1; throw bentrok(); } };
    const layar = pasangFormulir({ api, awal: { ...AWAL, offeringIds: ['o-1'] } });
    await simpanDraf(layar);
    assert.equal(jumlah, 2);
    assert.match(cariNama(layar.render(), 'HasilKirim').props.daftar[0].galat, /tidak bisa dibuat/);
  });
});

describe('hapus draf yang sudah berisi nilai', () => {
  it('alasan server ditampilkan, rincian dimuat ulang, hapus tidak diulang', async () => {
    const PESAN = 'Draf ini sudah berisi nilai atau catatan, jadi tidak bisa dihapus.';
    let hapus = 0;
    let muatUlang = 0;
    globalThis.__apiUji = {
      hapusTugas: async () => {
        hapus += 1;
        throw Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'TUGAS_SUDAH_DINILAI', msg: PESAN }, headers: {} } });
      },
    };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      searchParams: [new URLSearchParams({ id: 't-1' }), () => {}],
      queryClient: { invalidateQueries: () => {}, removeQueries: () => {} },
      useQuery: (o) => (o.queryKey[0] === 'guru-tugas-rincian'
        ? { data: { id: 't-1', status: 'DRAFT', judul: 'Draf', lampiran: [] }, isError: false, refetch: async () => { muatUlang += 1; } }
        : { data: undefined, isError: false, refetch: () => {} }),
    };
    const layar = renderDangkal(m.rincian.default);
    cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === 'Hapus draf')[0].props.onClick();
    await cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === 'Hapus')[0].props.onClick();
    await tunggu();
    assert.equal(cariSemua(layar.render(), (e) => e.props.role === 'alert')[0].props.children, PESAN);
    assert.deepEqual([hapus, muatUlang], [1, 1]);
  });
});

describe('hapus draf berhasil', () => {
  it('rincian yang masih diamati tidak dibuang (memicu GET 404); cache-nya lepas sendiri bersama halaman', async () => {
    const dibuang = [];
    const pindah = [];
    const opsi = {};
    globalThis.__apiUji = { hapusTugas: async () => ({}) };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      searchParams: [new URLSearchParams({ id: 't-1' }), () => {}],
      navigate: (ke) => pindah.push(ke),
      queryClient: { invalidateQueries: () => {}, removeQueries: (f) => dibuang.push(f.queryKey[0]) },
      useQuery: (o) => {
        opsi[o.queryKey[0]] = o;
        return o.queryKey[0] === 'guru-tugas-rincian'
          ? { data: { id: 't-1', status: 'DRAFT', judul: 'Draf', lampiran: [] }, isError: false, refetch: () => {} }
          : { data: undefined, isError: false, refetch: () => {} };
      },
    };
    const layar = renderDangkal(m.rincian.default);
    cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === 'Hapus draf')[0].props.onClick();
    await cariSemua(layar.render(), (e) => e.type === 'button' && e.props.children === 'Hapus')[0].props.onClick();
    assert.equal(pindah.length, 1);
    assert.deepEqual(dibuang, []);
    assert.equal(opsi['guru-tugas-rincian'].gcTime, 0);
  });
});

describe('kirim ulang draf', () => {
  it('bidang yang sudah ditulis lalu dikembalikan ke nilai awal ikut ditulis lagi', async () => {
    const badan = [];
    let terbit = 0;
    const api = {
      rincianTugas: async () => ({ status: 'DRAFT', lampiran: [] }),
      ubahTugas: async (_id, d) => { badan.push(d); },
      terbitkanTugas: async () => { terbit += 1; if (terbit === 1) throw new Error('putus'); },
    };
    const layar = pasangFormulir({ api, mode: 'draf', awal: { ...AWAL, offeringIds: ['o-1'] }, tugas: { id: 't-1', lampiran: [] } });
    const judul = (teks) => cariSemua(layar.render(), (e) => e.type === 'input' && e.props.maxLength === 255)[0]
      .props.onChange({ target: { value: teks } });
    judul('Latihan dua');
    await terbitkan(layar);
    await tunggu();
    judul('Latihan');
    await tombol(layar, 'Coba terbitkan lagi').props.onClick();
    await tunggu();
    assert.deepEqual(badan.map((b) => b.judul), ['Latihan dua', 'Latihan']);
  });
});

describe('semester terkunci saat formulir terbuka', () => {
  it('409 SEMESTER_TERKUNCI: pesan server tampil, tidak dikirim ulang', async () => {
    const PESAN = 'Semester sudah dikunci, tugas tidak bisa diubah.';
    let jumlah = 0;
    const api = {
      buatTugas: async () => {
        jumlah += 1;
        throw Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'SEMESTER_TERKUNCI', msg: PESAN }, headers: {} } });
      },
    };
    const layar = pasangFormulir({ api, awal: { ...AWAL, offeringIds: ['o-1'] } });
    await tombol(layar, 'Simpan draf').props.onClick();
    await tunggu();
    assert.equal(cariNama(layar.render(), 'HasilKirim').props.daftar[0].galat, PESAN);
    assert.equal(jumlah, 1);
  });
});

describe('lampiran draf di luar berkas yang dipilih', () => {
  it('tampil di hasil kirim dan dapat dihapus dari draf kelas itu', async () => {
    const tersimpan = [];
    const dihapus = [];
    let terbit = 0;
    const api = {
      buatTugas: async () => ({ data: { id: 't-9', status: 'DRAFT' } }),
      rincianTugas: async () => ({ status: 'DRAFT', lampiran: [...tersimpan] }),
      ubahTugas: async () => {},
      terbitkanTugas: async () => { terbit += 1; if (terbit === 1) throw new Error('putus'); },
      hapusLampiran: async (tugasId, lampiranId) => { dihapus.push([tugasId, lampiranId]); },
    };
    const layar = pasangFormulir({ api, awal: { ...AWAL, offeringIds: ['o-1'] } });
    const cari = (cocok) => cariSemua(layar.render(), cocok);
    const hasil = () => cariNama(layar.render(), 'HasilKirim').props;
    const berkas = { name: 'soal.png', size: 100, type: 'image/png', lastModified: 1 };
    cari((e) => e.type === 'input' && e.props.type === 'file')[0].props.onChange({ target: { files: [berkas], value: '' } });
    // Unggahan sampai, penerbitan gagal; lalu guru membatalkan berkasnya.
    const unggahSampai = () => tersimpan.push({ id: 'l-9', file_name: 'soal.png', file_size: 5 });
    globalThis.__unggahUji = unggahSampai;
    await terbitkan(layar);
    await tunggu();
    cari((e) => e.type === 'button' && e.props.children === 'Batal' && e.props.className === 'bt tolak')[0].props.onClick();
    await tombol(layar, 'Coba terbitkan lagi').props.onClick();
    await tunggu();
    assert.equal(terbit, 1);
    const [k] = hasil().daftar;
    assert.deepEqual(k.tertinggal.map((l) => l.id), ['l-9']);
    hasil().onHapus(k, { id: 'l-9', nama: 'soal.png' });
    const konfirmasi = cari((e) => e.type === 'button' && e.props.children === 'Hapus' && e.props.className === 'btn-p')[0];
    await konfirmasi.props.onClick();
    await tunggu();
    assert.deepEqual(dihapus, [['t-9', 'l-9']]);
    assert.deepEqual(hasil().daftar[0].tertinggal, []);
  });
});

describe('lampiran yang ditambah dari tempat lain sebelum terbit', () => {
  it('pesan menyebut lampiran berubah; tidak terbit sampai ditekan lagi', async () => {
    const terbit = [];
    const api = {
      rincianTugas: async () => ({ status: 'DRAFT', lampiran: [{ id: 'l-1', file_name: 'soal.png' }, { id: 'l-2', file_name: 'kunci.pdf' }] }),
      ubahTugas: async () => {},
      terbitkanTugas: async (_id, badan) => { terbit.push(badan); },
    };
    const layar = pasangFormulir({
      api, mode: 'draf', awal: { ...AWAL, offeringIds: ['o-1'] }, tugas: { id: 't-1', lampiran: [{ id: 'l-1', file_name: 'soal.png' }] },
    });
    await terbitkan(layar);
    await tunggu();
    assert.deepEqual(terbit, []);
    const [k] = cariNama(layar.render(), 'HasilKirim').props.daftar;
    assert.match(k.galat, /^Lampiran tugas ini berubah di tempat lain\. Periksa lampiran di draf: kunci\.pdf\./);
    await tombol(layar, 'Coba terbitkan lagi').props.onClick();
    await tunggu();
    assert.deepEqual(terbit, [{ lampiran_ids: ['l-1', 'l-2'] }]);
  });

  it('unggahan tab ini sendiri yang berkasnya lalu dibatalkan tidak disebut berubah', async () => {
    const tersimpan = [];
    let terbit = 0;
    const api = {
      buatTugas: async () => ({ data: { id: 't-9', status: 'DRAFT' } }),
      rincianTugas: async () => ({ status: 'DRAFT', lampiran: [...tersimpan] }),
      ubahTugas: async () => {},
      terbitkanTugas: async () => { terbit += 1; if (terbit === 1) throw new Error('putus'); },
    };
    const layar = pasangFormulir({ api, awal: { ...AWAL, offeringIds: ['o-1'] } });
    const cari = (cocok) => cariSemua(layar.render(), cocok);
    globalThis.__unggahUji = () => { tersimpan.push({ id: 'l-9', file_name: 'soal.png' }); return { data: { data: [{ id: 'l-9' }] } }; };
    const berkas = { name: 'soal.png', size: 100, type: 'image/png', lastModified: 1 };
    cari((e) => e.type === 'input' && e.props.type === 'file')[0].props.onChange({ target: { files: [berkas], value: '' } });
    await terbitkan(layar);
    await tunggu();
    cari((e) => e.type === 'button' && e.props.children === 'Batal' && e.props.className === 'bt tolak')[0].props.onClick();
    await tombol(layar, 'Coba terbitkan lagi').props.onClick();
    await tunggu();
    assert.equal(terbit, 1);
    assert.match(cariNama(layar.render(), 'HasilKirim').props.daftar[0].galat, /^Draf masih memuat lampiran di luar berkas yang dipilih: soal\.png\./);
  });
});

describe('berkas yang sama dipilih lagi', () => {
  it('tidak menjadi baris kedua dan tidak terbit ganda; pesan memberi cara menggantinya', async () => {
    let terbit = 0;
    const diunggah = [];
    const api = {
      buatTugas: async () => ({ data: { id: 't-9', status: 'DRAFT' } }),
      rincianTugas: async () => ({ status: 'DRAFT', lampiran: [{ id: 'l-1', file_name: 'soal.png' }] }),
      ubahTugas: async () => {},
      terbitkanTugas: async () => { terbit += 1; if (terbit === 1) throw new Error('putus'); },
    };
    const layar = pasangFormulir({ api, awal: { ...AWAL, offeringIds: ['o-1'] } });
    const cari = (cocok) => cariSemua(layar.render(), cocok);
    const pilih = (b) => cari((e) => e.type === 'input' && e.props.type === 'file')[0].props.onChange({ target: { files: [b], value: '' } });
    const baris = () => cari((e) => e.type === 'button' && e.props.children === 'Batal' && e.props.className === 'bt tolak').length;
    const keterangan = () => cari((e) => e.type === 'small').map((e) => e.props.children);
    const berkas = () => ({ name: 'soal.png', size: 100, type: 'image/png', lastModified: 1 });
    globalThis.__unggahUji = ({ data }) => { diunggah.push(data); return { data: { data: [{ id: 'l-1' }] } }; };

    pilih(berkas());
    pilih(berkas());
    assert.equal(baris(), 1);
    assert.ok(keterangan().some((t) => String(t).endsWith('belum diunggah')));
    await terbitkan(layar);
    await tunggu();
    assert.ok(keterangan().some((t) => String(t).endsWith('sudah dikirim')));
    pilih(berkas());
    assert.equal(baris(), 1);
    const catatan = cari((e) => e.type === 'p' && e.props.role === 'status').map((e) => e.props.children);
    assert.match(String(catatan), /soal\.png sudah ada di daftar pilihan.*tekan Batal/);
    await tombol(layar, 'Coba terbitkan lagi').props.onClick();
    await tunggu();
    assert.deepEqual([diunggah.length, terbit], [1, 2]);
  });
});

describe('keterangan berkas pada kirim ke beberapa kelas', () => {
  const pasang = (api, awal) => {
    const layar = pasangFormulir({ api, ...(awal ? { awal } : {}) });
    const cari = (cocok) => cariSemua(layar.render(), cocok);
    const berkas = { name: 'soal.png', size: 100, type: 'image/png', lastModified: 1 };
    cari((e) => e.type === 'input' && e.props.type === 'file')[0].props.onChange({ target: { files: [berkas], value: '' } });
    const keterangan = () => String(cari((e) => e.type === 'small' && String(e.props.children).startsWith('100'))[0].props.children);
    const tekan = async (teks) => { await tombol(layar, teks).props.onClick(); await tunggu(); };
    return { layar, cari, keterangan, tekan };
  };

  it('menyebut berapa kelas yang sudah menerima, bukan "belum diunggah"', async () => {
    const api = {
      buatTugas: async (d) => {
        if (d.offering_id === 'o-2') throw Object.assign(new Error('x'), { response: { status: 429, data: {}, headers: {} } });
        return { data: { id: 't-1', status: 'DRAFT' } };
      },
      terbitkanTugas: async () => {},
      pilihanTp: async () => ({}),
    };
    globalThis.__unggahUji = () => ({ data: { data: [{ id: 'l-1' }] } });
    const p = pasang(api);
    assert.match(p.keterangan(), /belum diunggah$/);
    await p.tekan('Simpan draf');
    assert.match(p.keterangan(), /, sudah diterima 1 dari 2 kelas$/);
  });

  it('jawaban unggahan hilang: perlu diperiksa; sesudah lampirannya dihapus tidak lagi disebut terkirim', async () => {
    const tersimpan = [];
    const api = {
      buatTugas: async () => ({ data: { id: 't-9', status: 'DRAFT' } }),
      rincianTugas: async () => ({ status: 'DRAFT', lampiran: [...tersimpan] }),
      ubahTugas: async () => {},
      terbitkanTugas: async () => {},
      hapusLampiran: async () => {},
    };
    globalThis.__unggahUji = () => {
      tersimpan.push({ id: 'l-9', file_name: 'soal.png', file_size: 5 });
      throw new Error('putus');
    };
    const p = pasang(api, { ...AWAL, offeringIds: ['o-1'] });
    await terbitkan(p.layar);
    await tunggu();
    assert.match(p.keterangan(), /, belum pasti sampai, diperiksa saat dikirim lagi$/);
    await p.tekan('Coba terbitkan lagi');
    assert.match(p.keterangan(), /, belum pasti sampai, periksa lampiran di draf$/);
    const hasil = cariNama(p.layar.render(), 'HasilKirim').props;
    hasil.onHapus(hasil.daftar[0], { id: 'l-9', nama: 'soal.png' });
    await p.cari((e) => e.type === 'button' && e.props.children === 'Hapus' && e.props.className === 'btn-p')[0].props.onClick();
    await tunggu();
    assert.match(p.keterangan(), /, lampirannya sudah dihapus, batalkan lalu pilih lagi untuk mengirim ulang$/);
  });
});

describe('lampiran draf berubah di tempat lain', () => {
  it('daftar di formulir diperbarui, tidak diulang sendiri, dan tekan lagi mengirim yang tampil', async () => {
    const dikirim = [];
    const api = {
      rincianTugas: async () => ({ status: 'DRAFT', lampiran: [{ id: 'l-1', file_name: 'soal.pdf' }] }),
      ubahTugas: async () => {},
      terbitkanTugas: async (_id, d) => {
        dikirim.push([...d.lampiran_ids].sort());
        if (d.lampiran_ids.length !== 1) {
          throw Object.assign(new Error('x'), { response: { status: 409, data: { kode: 'LAMPIRAN_BERUBAH' }, headers: {} } });
        }
      },
    };
    const lampiran = [{ id: 'l-1', file_name: 'soal.pdf' }, { id: 'l-2', file_name: 'lama.pdf' }];
    const layar = pasangFormulir({ api, mode: 'draf', awal: { ...AWAL, offeringIds: ['o-1'] }, tugas: { id: 't-1', lampiran } });
    const daftar = () => cariNama(layar.render(), 'BerkasGuru').props.lampiran.map((l) => l.id);
    await terbitkan(layar);
    await tunggu();
    assert.deepEqual([dikirim, daftar()], [[['l-1', 'l-2']], ['l-1']]);
    assert.match(cariNama(layar.render(), 'HasilKirim').props.daftar[0].galat, /berubah di tempat lain/);
    await tombol(layar, 'Coba terbitkan lagi').props.onClick();
    await tunggu();
    assert.deepEqual(dikirim, [['l-1', 'l-2'], ['l-1']]);
  });
});
