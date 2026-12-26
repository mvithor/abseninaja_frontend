// Beban Mengajar portal Waka: aturan saringan dan kisi, permintaan dialog, izin menulis, dan sambungan layar.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import {
  calonPengampu, cariPengampu, saringDaftar, susunKiriman, susunKisi, teksKelas, teksMapel,
} from './aturanBeban.js';

const guru = (id, nama, rincian = [], tugas = [], jp = 4) => ({
  id, nama, jp,
  rincian: rincian.map(([mapel, kelas], i) => ({ kunci: `${i}`, mapel, kelas, jp: 2 })),
  tugas: tugas.map((label, i) => ({ kunci: `${i}`, label })),
});
const DAFTAR = [
  guru(1, 'Ani Lestari', [['Matematika', 'X RPL 1'], ['Matematika', 'X RPL 2']], ['Wali kelas X RPL 1']),
  guru(2, 'Budi  Santoso', [['IPA', 'X RPL 1'], ['IPS', 'X RPL 1']], ['Guru piket (Senin)']),
  guru(3, 'Citra', [], [], 0),
];

describe('saringan dan ringkasan', () => {
  it('nama, awalan tugas tambahan, dan mapel; urutan server dipertahankan', () => {
    const id = (s) => saringDaftar(DAFTAR, s).map((g) => g.id);
    assert.deepEqual(id({}), [1, 2, 3]);
    assert.deepEqual(id({ cari: ' budi santoso ' }), [2]);
    assert.deepEqual(id({ tugas: 'Wali kelas' }), [1]);
    assert.deepEqual(id({ mapel: 'IPS' }), [2]);
    assert.deepEqual(id({ mapel: 'IPS', tugas: 'Wali kelas' }), []);
  });

  it('satu mapel atau kelas ditulis namanya, lebih dari satu jumlahnya', () => {
    assert.deepEqual([teksMapel(DAFTAR[0]), teksKelas(DAFTAR[0])], ['Matematika', '2 kelas']);
    assert.deepEqual([teksMapel(DAFTAR[1]), teksKelas(DAFTAR[1])], ['2 mapel', 'X RPL 1']);
    assert.deepEqual([teksMapel(DAFTAR[2]), teksKelas(DAFTAR[2])], ['Tidak mengajar', '-']);
  });

  it('calon pengampu: daftar guru aktif diberi JP dan mapel dari beban, tanpa baris berarti belum mengajar', () => {
    const calon = calonPengampu([{ id: 9, nama: 'Zaki' }, { id: 2, nama: 'Budi  Santoso' }], DAFTAR);
    assert.deepEqual(calon.map((c) => [c.nama, c.mapel, c.jp]), [['Budi  Santoso', 'IPA +1', 4], ['Zaki', 'Belum mengajar', 0]]);
    assert.deepEqual(calonPengampu([{ id: 9, nama: 'Zaki' }], DAFTAR, 'bud'), []);
  });
});

const waktu = (id, hari_id, jam_mulai, jam_selesai, kategori_waktu = 'KBM') => ({ id, hari_id, jam_mulai, jam_selesai, kategori_waktu });
const BAHAN = {
  hari: [{ id: 2, nama_hari: 'Selasa' }, { id: 1, nama_hari: 'Senin' }, { id: 7, nama_hari: 'Minggu' }],
  waktu: [
    waktu(11, 1, '07:00', '07:45', 'Upacara'), waktu(12, 1, '07:45', '08:30'), waktu(13, 1, '09:15', '09:30', 'Istirahat'),
    waktu(21, 2, '07:00', '07:45'), waktu(22, 2, '07:45', '08:30'), waktu(23, 2, '09:15', '09:30', 'Istirahat'),
    waktu(71, 7, '07:00', '07:45', 'Libur'),
  ],
  kelas: [{ hari: 'Selasa', waktu: '07:00:00 - 07:45:00', mata_pelajaran: 'IPA', kelas: 'X RPL 1' }],
  guru: [{ hari: 'Senin', waktu: '07:45:00 - 08:30:00', mata_pelajaran: 'IPS', kelas: 'XI TKJ 1' }],
};

describe('kisi jadwal', () => {
  const kisi = susunKisi(BAHAN);

  it('hanya hari yang punya jam pelajaran, urut Senin; jeda sekolah jadi satu baris', () => {
    assert.deepEqual(kisi.hari.map((h) => h.nama), ['Senin', 'Selasa']);
    assert.deepEqual(kisi.baris.map((b) => (b.jeda ? b.teks : `${b.nomor} ${b.rentang}`)),
      ['1 07.00-07.45', '2 07.45-08.30', 'Istirahat 09.15-09.30']);
  });

  it('jam bukan pelajaran, kelas terisi, dan guru di kelas lain tidak bisa dipilih', () => {
    const [satu, dua] = kisi.baris;
    assert.deepEqual(satu.sel.map((s) => [s.jenis, s.teks]), [['non', 'Upacara'], ['kelas', 'Kelas terisi']]);
    assert.deepEqual(dua.sel.map((s) => [s.jenis, s.teks ?? s.waktuId]), [['guru', 'Guru di XI TKJ 1'], ['kosong', 22]]);
  });

  it('kiriman memuat hanya sel kosong yang dipilih, dengan id pengampu', () => {
    const semua = new Set(kisi.baris.filter((b) => !b.jeda).flatMap((b) => b.sel.map((s) => s.kunci)));
    assert.deepEqual(susunKiriman(kisi, semua, { offeringId: 'o-1', guruMapelId: 'gm-9' }), {
      jadwal: [{ hari_id: 2, waktu_id: 22, offering_id: 'o-1', guru_id: 'gm-9' }],
    });
    assert.deepEqual(susunKiriman(kisi, new Set(), { offeringId: 'o-1', guruMapelId: 'gm-9' }), { jadwal: [] });
  });

  it('pengampu dicocokkan lewat id pegawai walau namanya kembar atau berbeda ejaan', () => {
    const daftar = [
      { id: 'gm-4', offering_id: 'o-3', nama_guru: 'Sri', pegawai_id: 7 }, { id: 'gm-5', offering_id: 'o-3', nama_guru: 'Sri', pegawai_id: 8 },
      { id: 'gm-6', offering_id: 'o-4', nama_guru: 'Ani', pegawai_id: null },
    ];
    assert.equal(cariPengampu(daftar, { offeringId: 'o-3', guruId: 8, nama: 'Sri' }), 'gm-5');
    assert.equal(cariPengampu(daftar, { offeringId: 'o-3', guruId: 9, nama: 'Sri' }), null);
    // Kuncinya ada tetapi kosong: tidak ditebak lewat nama.
    assert.equal(cariPengampu(daftar, { offeringId: 'o-4', guruId: 3, nama: 'Ani' }), null);
  });

  it('server tanpa pegawai_id: lewat mapel kelas dan nama; ganda atau tidak ada = tidak dipastikan', () => {
    const daftar = [
      { id: 'gm-1', offering_id: 'o-1', nama_guru: 'Ani' }, { id: 'gm-2', offering_id: 'o-1', nama_guru: 'Budi' },
      { id: 'gm-3', offering_id: 'o-2', nama_guru: 'Budi' }, { id: 'gm-4', offering_id: 'o-3', nama_guru: 'Sri' },
      { id: 'gm-5', offering_id: 'o-3', nama_guru: 'Sri' },
    ];
    assert.equal(cariPengampu(daftar, { offeringId: 'o-1', nama: 'budi' }), 'gm-2');
    assert.equal(cariPengampu(daftar, { offeringId: 'o-3', nama: 'Sri' }), null);
    assert.equal(cariPengampu(daftar, { offeringId: 'o-2', nama: 'Ani' }), null);
  });
});

let m;
before(async () => {
  m = await muatModulUji(
    {
      api: 'src/apps/waka-kurikulum/beban/apiBeban.js',
      halaman: 'src/apps/waka-kurikulum/beban/HalamanBebanWaka.jsx',
      kartu: 'src/apps/waka-kurikulum/tampilan/KartuAngka.jsx',
      belum: 'src/apps/waka-kurikulum/beban/BelumBeres.jsx',
      tabel: 'src/apps/waka-kurikulum/beban/TabelGuru.jsx',
      pengampu: 'src/apps/waka-kurikulum/beban/DialogPengampu.jsx',
      jadwal: 'src/apps/waka-kurikulum/beban/DialogJadwal.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: { data: [] } }), post: (...a) => { globalThis.__uji.post.push(a); return {}; } };',
        'useAksesWaka\\.js$': 'export default () => globalThis.__uji.akses;',
        'konteksToast\\.js$': 'export const KonteksToast = {}; export const useToast = () => (isi) => globalThis.__uji.toast.push(isi);',
      },
    },
  );
});

const klien = (jawab = () => []) => {
  const panggilan = [];
  return {
    panggilan,
    get: async (url, opsi) => { panggilan.push([url, opsi.params]); return { data: { data: jawab(url, opsi.params) } }; },
    post: async (url, isi, opsi) => { panggilan.push([url, isi, opsi?.params]); },
  };
};
const AKAR_API = '/api/v1/admin-sekolah';

describe('permintaan dialog', () => {
  it('kisi: enam bacaan tetap; semester berikutnya dibawa kecuali untuk jam dan hari', async () => {
    for (const [semesterSusun, sem] of [['', {}], ['s-depan', { semester_id: 's-depan' }]]) {
      const k = klien();
      await m.api.ambilBahanKisi(k, { semesterSusun, kelasId: 5, guruId: 12 });
      assert.deepEqual(k.panggilan, [
        [`${AKAR_API}/dropdown/hari/tersedia`, { kelas_id: 5, ...sem }],
        [`${AKAR_API}/dropdown/guru-mapel`, sem],
        [`${AKAR_API}/dropdown/waktu`, {}],
        [`${AKAR_API}/dropdown/hari`, {}],
        [`${AKAR_API}/jadwal-mapel`, { kelas_id: 5, limit: 'all', ...sem }],
        [`${AKAR_API}/jadwal-mapel`, { guru_id: 12, limit: 'all', ...sem }],
      ]);
    }
  });

  it('jam terpakai dibaca satu kali per hari yang belum punya jadwal di kelas ini', async () => {
    const k = klien((url, params) => {
      if (url.endsWith('/hari/tersedia')) return [{ id: 1, nama_hari: 'Senin' }, { id: 2, nama_hari: 'Selasa' }];
      if (url.endsWith('/terpakai')) return [{ id: 100 + params.hari_id, terpakai: true }, { id: 200, terpakai: false }];
      return [];
    });
    const bahan = await m.api.ambilBahanKisi(k, { semesterSusun: 's-depan', kelasId: 5, guruId: 12 });
    assert.deepEqual(k.panggilan.filter(([u]) => u.endsWith('/terpakai')).map(([, p]) => p), [
      { kelas_id: 5, hari_id: 1, includeAll: true, semester_id: 's-depan' },
      { kelas_id: 5, hari_id: 2, includeAll: true, semester_id: 's-depan' },
    ]);
    assert.deepEqual([...bahan.terpakai].map(([h, set]) => [h, [...set]]), [['1', ['101']], ['2', ['102']]]);
  });

  it('tulisan memakai rute admin yang dibuka untuk Waka', async () => {
    const k = klien();
    await m.api.simpanPengampu(k, { pegawaiId: 12, offeringId: 'o-1', semesterSusun: '' });
    await m.api.simpanJadwal(k, { kiriman: { jadwal: [] }, semesterSusun: 's-depan' });
    assert.deepEqual(k.panggilan, [
      [`${AKAR_API}/guru-mapel`, { pegawai_id: 12, offering_id: 'o-1' }, undefined],
      [`${AKAR_API}/jadwal-mapel`, { jadwal: [] }, { semester_id: 's-depan' }],
    ]);
  });

  it('alasan penolakan server ditampilkan; tanpa jawaban atau 5xx = belum pasti', () => {
    const galat = (status, data) => ({ response: { status, data } });
    assert.equal(m.api.pesanGalatTulis(galat(409, { msg: 'Guru nonaktif.' })), 'Guru nonaktif.');
    assert.equal(m.api.pesanGalatTulis(galat(400, { errors: ['Kelas sudah terisi.'] })), 'Kelas sudah terisi.');
    assert.equal(m.api.pesanGalatTulis(galat(400, { msg: 'Jadwal bentrok', detail: ['Guru terisi.'] })), 'Jadwal bentrok. Guru terisi.');
    assert.equal(m.api.pesanGalatTulis(galat(400, {})), m.api.PESAN_GAGAL_SIMPAN);
    assert.equal(m.api.pesanGalatTulis({ message: 'Network Error' }), m.api.PESAN_BELUM_PASTI);
    assert.equal(m.api.pesanGalatTulis(galat(500, {})), m.api.PESAN_BELUM_PASTI);
  });
});

const DATA = {
  semester: { id: 's-ini', label: 'Ganjil 2026/2027', tidakAktif: false },
  ringkasan: { jumlahGuru: 3, totalJp: 8, guruTanpaJam: 1, tanpaPengampu: 1, tanpaJadwal: 0 },
  guru: DAFTAR, tanpaPengampu: [{ kunci: '0', mapel: 'PJOK', kelas: 'X RPL 1', offeringId: 'o-9', kelasId: 5 }], tanpaJadwal: [],
};
const SEMESTER = [
  { id: 's-ini', is_aktif: true, tanggal_mulai: '2026-07-13' }, { id: 's-depan', is_aktif: false, tanggal_mulai: '2027-01-05' },
  { id: 's-lalu', is_aktif: false, tanggal_mulai: '2026-01-05' },
];

/** Merender layar; `data` = jawaban kueri beban. */
function layar({ data = { data: DATA }, akses = { didukung: true, semesterSusun: true }, peran } = {}) {
  const opsi = [];
  globalThis.__uji = {
    state: { user: { userId: 7 } }, akses, toast: [], post: [],
    useQuery: (o) => {
      opsi.push(o);
      return o.queryKey[3] === 'data' ? { isError: false, data: undefined, ...data } : { data: SEMESTER };
    },
  };
  const r = renderDangkal(m.halaman.LayarBebanWaka, { userId: 7, peran });
  return { opsi, r, pohon: r.render() };
}
const boleh = (opsi) => {
  const isi = cariNama(layar(opsi).pohon, 'IsiBeban');
  return isi && [isi.props.boleh, isi.props.semesterSusun];
};
const semesterData = (id, tidakAktif) => ({ data: { ...DATA, semester: { id, label: 'x', tidakAktif } } });

describe('layar', () => {
  it('satu kueri isi dan satu daftar semester, keduanya berkunci akun', () => {
    const { opsi } = layar();
    assert.deepEqual(opsi.slice(0, 2).map((o) => o.queryKey), [
      ['beban-mengajar', 7, 'waka-kurikulum', 'semester-mentah'],
      ['beban-mengajar', 7, 'waka-kurikulum', 'data', null],
    ]);
  });

  it('menulis hanya bila server mendukung, pada semester aktif atau semester berikutnya', () => {
    assert.deepEqual(boleh(), [true, '']);
    assert.deepEqual(boleh({ akses: { didukung: false, semesterSusun: false } }), [false, '']);
    assert.deepEqual(boleh({ data: semesterData('s-depan', true) }), [true, 's-depan']);
    assert.deepEqual(boleh({ data: semesterData('s-depan', true), akses: { didukung: true, semesterSusun: false } }), [false, '']);
    assert.deepEqual(boleh({ data: semesterData('s-lalu', true) }), [false, '']);
  });

  it('semester tidak aktif diberi keterangan; memuat, gagal, dan rute belum ada tanpa angka', () => {
    assert.match(teksPohon(layar({ data: semesterData('s-lalu', true) }).pohon), /tanpa riwayat perubahan/);
    assert.equal(cariNama(layar({ data: {} }).pohon, 'IsiBeban'), null);
    assert.ok(cariNama(layar({ data: {} }).pohon, 'KeadaanMuat'));
    const galat = (jenis, bisaCobaLagi) => ({ isError: true, error: { info: { jenis, pesan: `pesan ${jenis}`, bisaCobaLagi } }, refetch: () => 'ulang' });
    assert.equal(cariNama(layar({ data: galat('gagal', true) }).pohon, 'KeadaanGagal').props.onUlang(), 'ulang');
    assert.equal(cariNama(layar({ data: galat('akses_ditolak', false) }).pohon, 'KeadaanGagal').props.onUlang, undefined);
    const belum = layar({ data: galat('belum_tersedia', false) }).pohon;
    assert.equal(cariNama(belum, 'KeadaanKosong').props.judul, 'pesan belum_tersedia');
    assert.equal(cariNama(belum, 'PemilihSemester'), null);
    assert.ok(cariNama(layar({ data: { data: { ...DATA, semester: null } } }).pohon, 'SemesterKosong'));
  });

  it('kartu: hanya angka lebih dari nol yang bisa diketuk', () => {
    const isi = (angka) => renderDangkal(m.kartu.default, { label: 'Tanpa jadwal', angka, keterangan: 'k', onLihat: () => {} }).render();
    assert.equal(isi(2).type, 'button');
    assert.equal(isi(0).type, 'div');
    assert.equal(isi(null).type, 'div');
    assert.match(teksPohon(isi(null)), /-/);
  });

  it('tombol atur membuka dialog; akun baca saja tidak mendapat tombol', () => {
    globalThis.__uji = { toast: [] };
    const r = renderDangkal(m.halaman.IsiBeban, { data: DATA, userId: 7, boleh: true, semesterSusun: '' });
    let pohon = r.render();
    assert.equal(cariNama(pohon, 'DialogPengampu'), null);
    cariNama(pohon, 'BelumBeres').props.onPengampu(DATA.tanpaPengampu[0]);
    pohon = r.render();
    cariNama(pohon, 'DialogPengampu').props.onBerhasil('Rina');
    pohon = r.render();
    assert.equal(cariNama(pohon, 'DialogPengampu'), null);
    assert.deepEqual(globalThis.__uji.toast, [{ judul: 'Pengampu disimpan', teks: 'Rina mengampu PJOK X RPL 1. Jadwalnya belum diatur.' }]);
    const baca = renderDangkal(m.halaman.IsiBeban, { data: DATA, userId: 7, boleh: false, semesterSusun: '' }).render();
    assert.equal(cariNama(baca, 'BelumBeres').props.onPengampu, undefined);
    assert.equal(cariNama(baca, 'BelumBeres').props.onJadwal, undefined);
  });

  it('belum beres: tombol hanya untuk butir yang idnya lengkap', () => {
    const jadwal = { kunci: 'a', mapel: 'IPA', kelas: 'X', guru: 'Ani', offeringId: 'o', kelasId: 1, guruId: null };
    const pohon = renderDangkal(m.belum.default, {
      tanpaPengampu: DATA.tanpaPengampu, tanpaJadwal: [jadwal], onPengampu: () => {}, onJadwal: () => {},
    }).render();
    const aksi = cariSemua(pohon, (_el, n) => n === 'Bagian').map((b) => b.props.butir.map((x) => x.aksi?.label ?? null));
    assert.deepEqual(aksi, [['Atur pengampu'], [null]]);
  });
});

describe('layar Admin Sekolah', () => {
  const admin = (isi = {}) => ({ peran: 'admin-sekolah', akses: { didukung: false, semesterSusun: false }, ...isi });

  it('menulis pada semester aktif tanpa waka-akses-v1; semester lain hanya dibaca', () => {
    assert.deepEqual(boleh(admin()), [true, '']);
    assert.deepEqual(boleh(admin({ data: semesterData('s-depan', true), akses: { didukung: true, semesterSusun: true } })), [false, '']);
    assert.deepEqual(boleh(admin({ data: semesterData('s-lalu', true) })), [false, '']);
  });

  it('tautan ke Guru mata pelajaran dan Jadwal pelajaran hanya untuk admin, juga saat memuat atau gagal', () => {
    const ke = (opsi) => cariSemua(layar(opsi).pohon, (el) => typeof el.props?.to === 'string').map((el) => el.props.to);
    const tautan = ['/dashboard/admin-sekolah/guru-mapel', '/dashboard/admin-sekolah/jadwal-mapel'];
    assert.deepEqual(ke(admin()), tautan);
    assert.deepEqual(ke(admin({ data: {} })), tautan);
    assert.deepEqual(ke(), []);
  });

  it('judul menurut menu admin; tanpa semester aktif diarahkan ke pengaturan semester', () => {
    assert.equal(cariNama(layar(admin()).pohon, 'KepalaHalaman').props.judul, 'Beban mengajar');
    const kosong = layar(admin({ data: { data: { ...DATA, semester: null } } })).pohon;
    assert.equal(cariNama(kosong, 'SemesterKosong').props.peran, 'admin');
    assert.equal(cariNama(layar(admin()).pohon, 'IsiBeban').props.admin, true);
  });
});

describe('tabel guru', () => {
  it('membuka baris dan menyaring tidak membuat kueri; saringan kosong bisa diatur ulang', () => {
    globalThis.__uji = { useQuery: () => { throw new Error('tidak boleh ada kueri'); } };
    const r = renderDangkal(m.tabel.default, { guru: DAFTAR });
    const baris = () => cariSemua(r.render(), (_el, n) => n === 'BarisGuru');
    assert.equal(baris().length, 3);
    baris()[0].props.onBuka();
    assert.equal(baris()[0].props.buka, true);
    cariNama(r.render(), 'KolomCari').props.onUbah('zzz');
    assert.equal(baris().length, 0);
    cariSemua(r.render(), (el) => el.type === 'button' && el.props.children === 'Atur ulang saringan')[0].props.onClick();
    assert.equal(baris().length, 3);
  });
});

describe('dialog', () => {
  const kueri = (data) => ({ toast: [], post: [], queryClient: { invalidateQueries: () => {} }, useQuery: () => ({ data }) });

  it('pengampu: tombol simpan aktif sesudah guru dipilih, lalu mengirim id pegawai dan mapel kelas', async () => {
    let opsiMutasi;
    globalThis.__uji = {
      ...kueri([{ id: 2, nama: 'Budi  Santoso' }]),
      useMutation: (o) => { opsiMutasi = o; return { isPending: false, mutate: () => o.mutationFn() }; },
    };
    const r = renderDangkal(m.pengampu.default, {
      target: DATA.tanpaPengampu[0], guru: DAFTAR, userId: 7, semesterSusun: '', onTutup: () => {}, onBerhasil: () => {},
    });
    const kaki = () => cariNama(r.render(), 'KakiDialog').props;
    assert.equal(kaki().boleh, false);
    cariSemua(r.render(), (el) => el.props.role === 'radio')[0].props.onClick();
    assert.equal(kaki().boleh, true);
    kaki().onSimpan();
    assert.deepEqual(globalThis.__uji.post, [[`${AKAR_API}/guru-mapel`, { pegawai_id: 2, offering_id: 'o-9' }, undefined]]);
    assert.equal(opsiMutasi.retry, 0);
    assert.equal(opsiMutasi.networkMode, 'always');
  });

  it('jadwal: jam bukan pelajaran pada hari yang belum punya jadwal ikut dikirim tanpa dihitung JP', async () => {
    let berhasil;
    let selesai;
    globalThis.__uji = {
      ...kueri({
        ...BAHAN,
        pengampu: [{ id: 'gm-9', offering_id: 'o', nama_guru: 'Ani' }],
        // Hanya Senin yang belum punya jadwal di kelas ini; istirahat Senin belum tersimpan, upacaranya sudah.
        tersedia: [{ id: 1, nama_hari: 'Senin' }],
        terpakai: new Map([['1', new Set(['11'])]]),
      }),
      useMutation: (o) => ({
        isPending: false,
        mutate: () => {
          selesai = (async () => {
            const konteks = await o.onMutate();
            await o.mutationFn();
            o.onSuccess(undefined, undefined, konteks);
          })();
        },
      }),
    };
    const r = renderDangkal(m.jadwal.default, {
      target: { mapel: 'IPA', kelas: 'X', guru: 'Ani', offeringId: 'o', kelasId: 1, guruId: 3 },
      jpGuru: 4, userId: 7, semesterSusun: '', onTutup: () => {}, onBerhasil: (n) => { berhasil = n; },
    });
    const kosong = cariNama(r.render(), 'Kisi').props.kisi.baris.flatMap((b) => b.sel ?? []).find((s) => s.jenis === 'kosong');
    cariNama(r.render(), 'Kisi').props.onBalik(kosong.kunci);
    const kaki = cariSemua(r.render(), (el) => el.props.kaki !== undefined)[0].props.kaki.props;
    assert.equal(kaki.keterangan, '1 JP dipilih');
    kaki.onSimpan();
    await selesai;
    assert.deepEqual(globalThis.__uji.post, [[`${AKAR_API}/jadwal-mapel`, {
      jadwal: [
        { hari_id: 2, waktu_id: 22, offering_id: 'o', guru_id: 'gm-9' },
        { hari_id: 1, waktu_id: 13, offering_id: null, guru_id: null },
      ],
    }, undefined]]);
    assert.equal(berhasil, 1);
  });

  it('jadwal: pengampu yang tidak bisa dipastikan tidak menawarkan jam', () => {
    globalThis.__uji = { ...kueri({ ...BAHAN, pengampu: [] }), useMutation: () => ({ isPending: false }) };
    const pohon = renderDangkal(m.jadwal.default, {
      target: { mapel: 'IPA', kelas: 'X', guru: 'Ani', offeringId: 'o', kelasId: 1, guruId: 3 },
      jpGuru: 4, userId: 7, semesterSusun: '', onTutup: () => {}, onBerhasil: () => {},
    }).render();
    assert.equal(cariNama(pohon, 'Kisi'), null);
    assert.equal(cariNama(pohon, 'Galat').props.pesan, m.jadwal.PESAN_PENGAMPU_TIDAK_PASTI);
  });
});

describe('sambungan', () => {
  it('rute Waka dan Admin Sekolah memakai tampilan yang sama', () => {
    const baca = (p) => readFileSync(new URL(`../../../${p}`, import.meta.url), 'utf8');
    assert.match(baca('views/apps/waka-kurikulum/BebanMengajarPage.jsx'), /<HalamanBebanWaka \/>/);
    assert.match(baca('views/apps/admin-sekolah/BebanMengajarPage.jsx'), /<HalamanBebanWaka peran="admin-sekolah" \/>/);
  });
});
