// Sambungan halaman LAD untuk akun sekolah, guru mandiri, dan backend lama: komponen sungguhan dijalankan dengan hook
// tiruan. Yang dijaga: tombol apa yang tampil, apa yang dikatakan daftar kosong, dan kapan sinkron dipanggil.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { PESAN_KOSONG_BAWAAN } from './sinkron/sinkron.js';

const SEKOLAH = { boleh: true, izin: { buat_kelas: false, kelola_murid: false }, kemampuan: ['sinkron', 'kehadiran'] };
const MANDIRI = { boleh: true, izin: { buat_kelas: true, kelola_murid: true }, kemampuan: ['sinkron', 'kehadiran'] };
const LAMA = { boleh: true };

const kelas = (id, ubah = {}) => ({
  id, nama_kelas: `8${id}`, mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', jumlah_siswa: 0,
  ringkasan: { kartu: { jumlah_siswa: 0 }, galat: null }, ...ubah,
});

let m;
let pakaiKueri;

before(async () => {
  globalThis.window = Object.assign(new EventTarget(), { location: { pathname: '/dashboard', href: '' } });
  globalThis.document = new EventTarget(); // penahan navigasi halaman kelas
  m = await muatModulUji(
    {
      beranda: 'src/views/apps/guru-lad/LadBeranda.jsx',
      halamanKelas: 'src/views/apps/guru-lad/LadKelas.jsx',
      tabel: 'src/apps/guru-lad/beranda/KelasTable.jsx',
      dialogHapus: 'src/apps/guru-lad/beranda/HapusKelasDialog.jsx',
      siswa: 'src/apps/guru-lad/kelas/SiswaPanel.jsx',
      panel: 'src/apps/guru-lad/sinkron/PanelSinkron.jsx',
      kehadiran: 'src/apps/guru-lad/kehadiran/KehadiranPanel.jsx',
      ringkasanKelas: 'src/apps/guru-lad/ringkasan/RingkasanPanel.jsx',
      susun: 'src/apps/guru-lad/ringkasan/ringkasan.js',
    },
    {
      tiruan: {
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        '^react-router$': `export const Link = () => null; const u = () => globalThis.__uji;
          export const useNavigate = () => u().navigate ?? (() => {}); export const useParams = () => u().params ?? {};
          export const useLocation = () => u().location ?? { pathname: '/', state: null };`,
        // Token warna halaman LAD membaca palet tema; nilainya tidak diuji.
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          const palette = { mode: 'light', text: { primary: '#000', secondary: '#444' }, background: { paper: '#fff', default: '#fff' },
            primary: warna, secondary: warna, error: warna, warning: warna, info: warna, success: warna,
            grey: { 100: '#eee', 200: '#ddd', 300: '#ccc', 400: '#bbb', 500: '#aaa', 600: '#999' }, divider: '#ccc',
            action: { hover: '#eee', selected: '#ddd', disabled: '#bbb', disabledBackground: '#eee', active: '#333' } };
          export const useTheme = () => ({ palette }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
        '(^|/)axiosInstance(\\.js)?$':
          'export default { get: async () => ({}), post: async () => ({}), delete: async () => new Promise(() => {}) };',
      },
    },
  );
});

/** Kueri tiruan: `data` per nama kueri (ringkasan, cadangan, masukan, sinkron). Mencatat opsi yang dipakai. */
function pasangKueri(isi) {
  const opsi = {};
  pakaiKueri = (o) => {
    const k = o.queryKey;
    const nama = k[1] === 'sinkron' ? 'sinkron'
      : k.at(-1) === 'ringkasan' && k.length === 3 ? 'ringkasanSemua'
        : k.length === 2 ? 'daftar' : k.at(-1);
    opsi[nama] = o;
    return {
      data: undefined, error: null, isError: false, isLoading: false, isFetching: false, refetch: () => {}, ...isi[nama],
    };
  };
  return opsi;
}

function siapkan(akses, { role = 'pegawai', kueri = {}, params = {} } = {}) {
  globalThis.__akses = akses;
  const opsi = pasangKueri(kueri);
  globalThis.__uji = {
    state: { user: { userId: 7, role } },
    params,
    queryClient: { fetchQuery: async () => null, invalidateQueries: () => {}, removeQueries: () => {} },
    useQuery: (o) => pakaiKueri(o),
  };
  return opsi;
}

const beranda = (akses, opsiSiap = {}, daftar = []) => {
  const opsi = siapkan(akses, { ...opsiSiap, kueri: { ringkasanSemua: { data: { kelas: daftar } }, ...opsiSiap.kueri } });
  const r = renderDangkal(m.beranda.default);
  const pohon = r.render();
  return {
    opsi,
    pohon,
    teks: teksPohon(pohon),
    tabel: cariNama(pohon, 'KelasTable')?.props,
    punya: (nama) => cariNama(pohon, nama) !== null,
    tombol: cariNama(pohon, 'TombolSinkron')?.props.sinkron,
  };
};

describe('Beranda: akun sekolah', () => {
  it('tidak menampilkan Tambah Kelas, Impor, maupun dialognya', () => {
    const b = beranda(SEKOLAH);
    assert.doesNotMatch(b.teks, /Tambah Kelas|Impor dari Blanko/);
    assert.equal(b.punya('BuatKelasDialog'), false);
    assert.equal(b.punya('ImporBlankoDialog'), false);
  });

  it('menyalakan sinkron dan menyediakan tombolnya', () => {
    const b = beranda(SEKOLAH);
    assert.equal(b.opsi.sinkron.enabled, true);
    assert.equal(b.tombol.aktif, true);
    assert.equal(b.punya('PanelSinkron'), true);
  });

  it('menjelaskan daftar kosong menurut alasan tanpa menyebut tombol yang disembunyikan', () => {
    const b = beranda(SEKOLAH, { kueri: { sinkron: { data: { terhubung: false, alasan: 'TANPA_PENUGASAN_BERJADWAL', dilewati: false } } } });
    assert.match(b.tabel.pesanKosong, /jadwal mengajar/);
    assert.doesNotMatch(b.tabel.pesanKosong, /Tambah Kelas|Impor/);
    assert.equal(b.tabel.kelolaMurid, false);
  });

  it('daftar yang ada tidak hilang saat muat ulang gagal karena jaringan', () => {
    const galat = Object.assign(new Error('Network Error'), { isAxiosError: true });
    const b = beranda(SEKOLAH, {
      kueri: {
        ringkasanSemua: { data: { kelas: [kelas(1)] }, isError: true, error: galat },
        daftar: { isError: true, error: galat },
      },
    });
    assert.equal(b.tabel.kelas.length, 1);
  });

  it('dialog hapus diberi tahu bahwa ini akun sekolah', () => {
    const b = beranda(SEKOLAH);
    assert.equal(cariNama(b.pohon, 'HapusKelasDialog').props.akunSekolah, true);
  });

  it('tanpa izin (backend lama) bukan akun sekolah: sumber kelas tidak ditebak, kelas lepas dijaga kalimat dari sambungan', () => {
    siapkan({ boleh: true, kemampuan: ['sinkron'] }, { kueri: { ringkasanSemua: { data: { kelas: [] } } } });
    const r = renderDangkal(m.beranda.default);
    const pilih = (k) => {
      cariNama(r.render(), 'KelasTable').props.onHapus(k);
      return cariNama(r.render(), 'HapusKelasDialog').props;
    };
    assert.equal(pilih(kelas(1, { sumber: 'ABSENIN' })).akunSekolah, false);
    assert.equal(pilih(kelas(2, { sumber: 'LAD' })).akunSekolah, false);
    assert.equal(pilih(kelas(3)).akunSekolah, false);
  });

  it('dialog hapus menerima kelas utuh (termasuk sambungan.lepas_pada) dan memuat ulang daftar lewat onMuatUlang', () => {
    siapkan(SEKOLAH, { kueri: { ringkasanSemua: { data: { kelas: [] } } } });
    const r = renderDangkal(m.beranda.default);
    const lepas = kelas(4, { sumber: 'ABSENIN', sambungan: { lepas_pada: '2027-01-10T06:00:00+07:00' } });
    cariNama(r.render(), 'KelasTable').props.onHapus(lepas);
    const p = cariNama(r.render(), 'HapusKelasDialog').props;
    assert.equal(p.kelas.sambungan.lepas_pada, '2027-01-10T06:00:00+07:00');
    assert.equal(typeof p.onMuatUlang, 'function');
  });
});

describe('Beranda: guru mandiri tidak berubah', () => {
  for (const [nama, akses] of [['backend baru', MANDIRI], ['backend lama', LAMA]]) {
    it(`${nama}: tombol buat dan impor, pesan kosong lama, tanpa sinkron`, () => {
      const b = beranda(akses, { role: 'guru mandiri' });
      assert.match(b.teks, /Impor dari Blanko/);
      assert.match(b.teks, /Tambah Kelas/);
      assert.equal(b.punya('BuatKelasDialog'), true);
      assert.equal(b.punya('ImporBlankoDialog'), true);
      assert.equal(b.tabel.pesanKosong, PESAN_KOSONG_BAWAAN);
      assert.equal(b.tabel.kelolaMurid, true);
      assert.equal(b.opsi.sinkron.enabled, false);
      assert.equal(b.tombol.aktif, false);
      assert.equal(cariNama(b.pohon, 'HapusKelasDialog').props.akunSekolah, false);
    });
  }

  it('tombol dan panel sinkron tidak menggambar apa pun', () => {
    const sinkron = { aktif: false, hasil: null, galat: null, memuat: false };
    assert.equal(renderDangkal(m.panel.TombolSinkron, { sinkron }).render(), null);
    assert.equal(renderDangkal(m.panel.default, { sinkron }).render(), null);
  });
});

describe('Beranda: backend lama pada akun sekolah', () => {
  it('tampil seperti sebelumnya, tanpa sinkron', () => {
    const b = beranda(LAMA);
    assert.match(b.teks, /Tambah Kelas/);
    assert.equal(b.tabel.pesanKosong, PESAN_KOSONG_BAWAAN);
    assert.equal(b.opsi.sinkron.enabled, false);
  });
});

describe('Beranda: server mampu sinkron tetapi tidak mengirim izin', () => {
  const TANPA_IZIN = { boleh: true, kemampuan: ['sinkron'] };
  const jawab = (isi) => beranda(TANPA_IZIN, { role: 'guru mandiri', kueri: { sinkron: isi } });
  const senyap = (b) => {
    assert.equal(b.tombol.aktif, false);
    assert.equal(b.tabel.pesanKosong, PESAN_KOSONG_BAWAAN);
    assert.equal(renderDangkal(m.panel.TombolSinkron, { sinkron: b.tombol }).render(), null);
    assert.equal(renderDangkal(m.panel.default, { sinkron: b.tombol }).render(), null);
  };

  it('tetap memanggil sinkron tanpa melihat peran', () => {
    for (const role of ['pegawai', 'guru mandiri']) {
      assert.equal(beranda(TANPA_IZIN, { role }).opsi.sinkron.enabled, true, role);
    }
  });

  it('selama jawaban belum ada: tanpa tombol maupun keterangan', () => {
    senyap(jawab({ isFetching: true }));
  });

  it('jawaban SEKOLAH_MANDIRI diabaikan diam', () => {
    senyap(jawab({ data: { terhubung: false, alasan: 'SEKOLAH_MANDIRI', dilewati: false, peringatan: [] } }));
  });

  it('jawaban akun sekolah: tombol dan keterangan alasan tampil', () => {
    const b = jawab({ data: { terhubung: false, alasan: 'TANPA_SEMESTER_AKTIF', dilewati: false, peringatan: [] } });
    assert.equal(b.tombol.aktif, true);
    assert.match(b.tabel.pesanKosong, /semester aktif/);
  });

  it('sinkron yang gagal: peringatan dan tombol tampil supaya dapat dicoba lagi', () => {
    const b = jawab({ error: Object.assign(new Error('Network Error'), { isAxiosError: true }), errorUpdatedAt: 1 });
    assert.equal(b.tombol.aktif, true);
    assert.notEqual(b.tombol.galat, null);
  });
});

describe('Beranda: muat ulang daftar gagal', () => {
  const galat = Object.assign(new Error('Network Error'), { isAxiosError: true });
  const gagal = (akses, { ringkasan = {}, daftar = {}, role } = {}) => {
    let diulang = 0;
    const b = beranda(akses, {
      role,
      kueri: {
        ringkasanSemua: {
          data: { kelas: [kelas(1)] }, isError: true, error: galat, refetch: () => { diulang += 1; }, ...ringkasan,
        },
        daftar: { isError: true, error: galat, ...daftar },
      },
    });
    const alert = cariSemua(b.pohon, (_e, n) => n === 'Alert');
    return { ...b, alert, diulang: () => diulang };
  };

  it('akun yang disinkron: peringatan dengan Coba lagi di atas daftar lama', () => {
    const b = gagal(SEKOLAH);
    assert.equal(b.tabel.kelas.length, 1);
    assert.equal(b.alert.length, 1);
    assert.equal(b.alert[0].props.severity, 'warning');
    assert.match(teksPohon(b.alert[0].props.children), /Daftar kelas belum dapat dimuat ulang/);
    assert.equal(teksPohon(b.alert[0].props.action), 'Coba lagi');
    b.alert[0].props.action.props.onClick();
    assert.equal(b.diulang(), 1);
    const urutan = cariSemua(b.pohon, (_e, n) => n === 'Alert' || n === 'KelasTable');
    assert.equal(urutan[0], b.alert[0]);
  });

  it('akun yang disinkron: daftar tidak diganti pemintal selama cadangan masih dibaca', () => {
    const b = gagal(SEKOLAH, { daftar: { isError: false, error: null, isLoading: true, isFetching: true } });
    assert.equal(b.tabel.memuat, false);
    assert.equal(b.tabel.kelas.length, 1);
  });

  it('akun yang disinkron: daftar tetap tampil saat Coba lagi sedang membaca ringkasan', () => {
    const b = gagal(SEKOLAH, {
      ringkasan: { data: undefined, isError: false, error: null, isLoading: true, isFetching: true },
      daftar: { data: { kelas: [kelas(1)] }, isError: false, error: null },
    });
    assert.equal(b.tabel.memuat, false);
    assert.equal(b.tabel.kelas.length, 1);
  });

  it('tombol Coba lagi nonaktif selama membaca', () => {
    const b = gagal(SEKOLAH, { ringkasan: { isFetching: true } });
    assert.equal(b.alert[0].props.action.props.disabled, true);
  });

  it('akun yang disinkron tanpa daftar lama: galat penuh seperti akun lain', () => {
    const b = gagal(SEKOLAH, { ringkasan: { data: undefined } });
    assert.equal(b.punya('KelasTable'), false);
    assert.deepEqual(b.alert.map((a) => a.props.severity), ['error']);
  });

  it('akun tanpa sinkron tidak berubah: galat tampil dan tabel disembunyikan', () => {
    for (const akses of [LAMA, MANDIRI]) {
      const b = gagal(akses);
      assert.equal(b.punya('KelasTable'), false);
      assert.deepEqual(b.alert.map((a) => a.props.severity), ['error']);
    }
    const memuat = gagal(LAMA, { daftar: { isError: false, error: null, isLoading: true } });
    assert.equal(memuat.tabel.memuat, true);
  });
});

describe('Tabel kelas: ikon hapus', () => {
  const ikonHapus = (daftar) => {
    siapkan(SEKOLAH);
    const r = renderDangkal(m.tabel.default, { kelas: daftar, onBuka: () => {}, onHapus: () => {} });
    return cariSemua(r.render(), (_e, n) => n === 'TombolIkonHapus').map((e) => e.props.k.id);
  };

  it('tidak ada pada kelas yang identitasnya terkunci; ada pada kelas terputus dan manual', () => {
    const daftar = [
      kelas(1, { sumber: 'ABSENIN', kunci: { identitas: true } }),
      kelas(2, { sumber: 'ABSENIN', kunci: { identitas: false } }),
      kelas(3),
    ];
    assert.deepEqual([...new Set(ikonHapus(daftar))], [2, 3]);
  });
});

describe('Dialog hapus kelas', () => {
  const teksDialog = (akunSekolah) => {
    siapkan(SEKOLAH);
    const r = renderDangkal(m.dialogHapus.default, {
      kelas: { id: 1, nama_kelas: '8A', mapel: 'Fikih' }, akunSekolah, onTutup: () => {}, onSelesai: () => {}, onTidakAda: () => {},
    });
    return teksPohon(r.render());
  };

  it('judul memakai kalimat kontrak; peringatan lama "dariAbsenin" tidak ada lagi supaya tidak berulang', () => {
    assert.match(teksDialog(true), /Hapus kelas 8A \(Fikih\)\?/);
    assert.doesNotMatch(teksDialog(true), /Daftar murid dan nilai kelas ini di Analitik Pembelajaran terhapus permanen/);
    assert.doesNotMatch(teksDialog(true), /tidak bisa dibatalkan/);
  });

  it('tidak menyebut Abseninaja sebelum pratinjau tiba, juga pada guru mandiri', () => {
    assert.doesNotMatch(teksDialog(false), /Abseninaja/);
  });
});

describe('Tab Murid', () => {
  const siswa = [{ id: 1, urutan: 1, nama: 'Ahmad', nis: '1' }];
  const panel = (kelolaMurid, daftar = siswa) => {
    siapkan(SEKOLAH);
    globalThis.__uji.useMutation = () => ({ mutate: () => {}, isPending: false });
    const r = renderDangkal(m.siswa.default, {
      kelasId: '1', siswa: daftar, readOnly: false, kelolaMurid, onBerubah: () => {},
    });
    const pohon = r.render();
    return {
      teks: teksPohon(pohon),
      ada: (nama) => cariNama(pohon, nama) !== null,
      aksi: cariSemua(pohon, (e) => /^(Ubah|Hapus) /.test(e.props?.['aria-label'] ?? '')).length,
      judul: cariNama(pohon, 'JudulTab').props.keterangan,
    };
  };

  it('akun sekolah: tanpa tambah, ubah, hapus, dan dialognya; daftar tetap tampil', () => {
    const p = panel(false);
    assert.doesNotMatch(p.teks, /Tambah murid/);
    assert.equal(p.ada('KolomIsian'), false);
    assert.equal(p.ada('FormDialog'), false);
    assert.equal(p.ada('HapusDialog'), false);
    assert.equal(p.aksi, 0);
    assert.match(p.teks, /Ahmad/);
    assert.match(p.judul, /Abseninaja/);
  });

  it('guru mandiri: form, ikon aksi, dan dialog seperti sebelumnya', () => {
    const p = panel(true);
    assert.match(p.teks, /Tambah murid/);
    assert.equal(p.ada('KolomIsian'), true);
    assert.equal(p.ada('FormDialog'), true);
    assert.equal(p.ada('HapusDialog'), true);
    assert.equal(p.aksi, 2);
    assert.equal(p.judul, 'Murid di kelas ini. Nomor urut menjadi nomor absen di semua tab.');
  });
});

describe('Halaman kelas', () => {
  const halaman = (akses, kelasUbah = {}, opsiSiap = {}) => {
    const data = {
      kelas: {
        id: 1, nama_kelas: '8A', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA',
        ambang_bagian: 41, kktp: 66, ambang_pengayaan: 86, ...kelasUbah,
      },
      siswa: [], lm: [], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [], waktu_sekolah: null,
    };
    const opsi = siapkan(akses, { params: { kelasId: '1' }, kueri: { masukan: { data } }, ...opsiSiap });
    const pohon = renderDangkal(m.halamanKelas.default).render();
    return {
      opsi,
      tab: cariNama(pohon, 'Tabs').props.value,
      siswa: cariNama(pohon, 'SiswaPanel')?.props,
      tombol: cariNama(pohon, 'TombolSinkron')?.props.sinkron,
    };
  };
  const diTabSiswa = (akses, kelasUbah) => {
    // Kembali dari profil membuka tab yang dipilih.
    siapkan(akses);
    const data = {
      kelas: { id: 1, nama_kelas: '8A', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', ...kelasUbah },
      siswa: [], lm: [], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [], waktu_sekolah: null,
    };
    siapkan(akses, { params: { kelasId: '1' }, kueri: { masukan: { data } } });
    globalThis.__uji.location = { state: { tab: 'siswa' } };
    return cariNama(renderDangkal(m.halamanKelas.default).render(), 'SiswaPanel').props;
  };

  beforeEach(() => { delete globalThis.__uji; });

  it('tombol murid mengikuti izin, kunci.murid, dan jenis kelas', () => {
    assert.equal(diTabSiswa(MANDIRI, {}).kelolaMurid, true);
    assert.equal(diTabSiswa(LAMA, {}).kelolaMurid, true);
    assert.equal(diTabSiswa(SEKOLAH, {}).kelolaMurid, false);
    assert.equal(diTabSiswa(SEKOLAH, { kunci: { murid: false } }).kelolaMurid, false);
    assert.equal(diTabSiswa(LAMA, { kunci: { murid: true } }).kelolaMurid, false);
    assert.equal(diTabSiswa(MANDIRI, { jenis: 'KASUS' }).kelolaMurid, false);
  });

  it('kelas tanpa murid pada akun sekolah tidak membuka tab Murid untuk diisi', () => {
    assert.equal(halaman(MANDIRI).tab, 'siswa');
    assert.equal(halaman(SEKOLAH).tab, 'struktur');
  });

  it('keempat tab data menerima kelolaMurid menurut akun dan jenis kelas', () => {
    const PANEL = {
      ringkasan: 'RingkasanPanel', nilai: 'NilaiTpGrid', proyek: 'ProyekPanel', kehadiran: 'KehadiranPanel',
    };
    const propPanel = (tab, akses, kelasUbah = {}) => {
      const data = {
        kelas: { id: 1, nama_kelas: '8A', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', ...kelasUbah },
        siswa: [], lm: [], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [], waktu_sekolah: null,
      };
      siapkan(akses, { params: { kelasId: '1' }, kueri: { masukan: { data } } });
      globalThis.__uji.location = { state: { tab } };
      return cariNama(renderDangkal(m.halamanKelas.default).render(), PANEL[tab]).props;
    };
    for (const tab of Object.keys(PANEL)) {
      assert.equal(propPanel(tab, SEKOLAH).kelolaMurid, false, `${tab}: akun sekolah`);
      assert.equal(propPanel(tab, LAMA, { kunci: { murid: true } }).kelolaMurid, false, `${tab}: kelas terkunci`);
      assert.equal(propPanel(tab, MANDIRI).kelolaMurid, true, `${tab}: guru mandiri`);
      // Kelas contoh sudah diberi keterangan hanya baca; teks akun sekolah tidak dipakai.
      assert.equal(propPanel(tab, SEKOLAH, { jenis: 'KASUS' }).kelolaMurid, true, `${tab}: kelas contoh`);
    }
  });

  it('sinkron dipanggil saat kelas akun sekolah dibuka; tidak untuk kelas contoh maupun guru mandiri', () => {
    assert.equal(halaman(SEKOLAH).opsi.sinkron.enabled, true);
    assert.equal(halaman(SEKOLAH).tombol.aktif, true);
    assert.equal(halaman(SEKOLAH, { jenis: 'KASUS' }).opsi.sinkron.enabled, false);
    assert.equal(halaman(MANDIRI, {}, { role: 'guru mandiri' }).opsi.sinkron.enabled, false);
    assert.equal(halaman(LAMA).opsi.sinkron.enabled, false);
  });
});

describe('Panel sinkron', () => {
  const panel = (isi) => {
    siapkan(SEKOLAH);
    let diperbarui = 0;
    const sinkron = {
      aktif: true, hasil: null, galat: null, memuat: false, perbarui: () => { diperbarui += 1; }, ...isi,
    };
    const pohon = renderDangkal(m.panel.default, { sinkron }).render();
    const alert = cariSemua(pohon, (_e, n) => n === 'AlertOtomatis');
    return {
      teks: alert.map((a) => teksPohon(a.props.children)).join(' | '), alert, diperbarui: () => diperbarui,
    };
  };

  it('putaran belum selesai: menyebut kelas yang gagal dan cara melanjutkan; semua pesan menetap', () => {
    const p = panel({
      hasil: {
        selesai: false,
        gagal: [{ nama_kelas: 'VII D', mapel: 'Fikih' }],
        menunggu_konfirmasi: [{ kelas_mapel_id: 31, nama_kelas: 'VII A' }],
        peringatan: [{ pesan: 'NIS ganda dikosongkan', jumlah: 2 }],
      },
    });
    assert.match(p.teks, /VII D · Fikih/);
    assert.match(p.teks, /VII A/);
    assert.match(p.teks, /NIS ganda dikosongkan \(2\)/);
    assert.deepEqual(p.alert.map((a) => a.props.durasi), [0, 0, 0]);
    const lanjut = p.alert.find((a) => a.props.action).props.action;
    assert.equal(teksPohon(lanjut), 'Lanjutkan pembaruan');
    lanjut.props.onClick();
    assert.equal(p.diperbarui(), 1);
  });

  it('putus jaringan: peringatan yang menyebut data tetap dipakai', () => {
    const p = panel({ galat: Object.assign(new Error('Network Error'), { isAxiosError: true }) });
    assert.match(p.teks, /Tidak dapat terhubung.*Data yang tampil tetap dipakai/);
  });

  it('403 sinkron menampilkan pesan server', () => {
    const p = panel({ galat: { response: { status: 403, data: { msg: 'Akses ditolak' } } } });
    assert.match(p.teks, /Akses ditolak\./);
  });

  it('berhasil tanpa catatan: tidak ada keterangan', () => {
    assert.equal(panel({ hasil: { selesai: true, gagal: [], menunggu_konfirmasi: [], peringatan: [] } }).alert.length, 0);
  });
});

describe('Kelas yang menunggu persetujuan sambung kembali', () => {
  const hasil = {
    selesai: true, gagal: [], peringatan: [],
    menunggu_konfirmasi: [{ kelas_mapel_id: 31, nama_kelas: 'VII A' }, { kelas_mapel_id: 32, nama_kelas: 'VII B' }],
  };
  const tombol = (props) => {
    siapkan(SEKOLAH);
    const dibuka = [];
    const pohon = renderDangkal(m.panel.default, {
      sinkron: { aktif: true, hasil, galat: null, memuat: false, perbarui: () => {} },
      onBukaKelas: (id) => dibuka.push(id), ...props,
    }).render();
    const alert = cariNama(pohon, 'AlertOtomatis');
    return { dibuka, tautan: cariSemua(alert, (_e, n) => n === 'Link'), teks: teksPohon(alert.props.children) };
  };

  it('tiap nama kelas menaut ke kelasnya', () => {
    const t = tombol({});
    assert.deepEqual(t.tautan.map((x) => teksPohon(x)), ['VII A', 'VII B']);
    t.tautan[1].props.onClick();
    assert.deepEqual(t.dibuka, [32]);
  });

  it('alasan menunggu menyebut isian yang akan dihapus dan bentrok hanya bila server menyalin kehadiran', () => {
    assert.match(tombol({}).teks, /karena berbeda dengan Abseninaja atau punya isian kehadiran manual yang dapat diganti: /);
    siapkan(SEKOLAH);
    const pohon = renderDangkal(m.panel.default, {
      sinkron: { aktif: true, hasil: { ...hasil, kehadiran: { disimpan: 0 } }, galat: null, memuat: false, perbarui: () => {} },
      onBukaKelas: () => {},
    }).render();
    assert.match(
      teksPohon(cariNama(pohon, 'AlertOtomatis').props.children),
      /karena berbeda dengan Abseninaja, punya isian kehadiran manual yang akan dihapus atau dapat diganti, atau punya pertemuan yang bentrok tanggal: /,
    );
  });

  it('kelas yang sedang dibuka tidak menaut ke dirinya sendiri', () => {
    const t = tombol({ kelasKini: 31 });
    assert.deepEqual(t.tautan.map((x) => teksPohon(x)), ['VII B']);
    assert.match(t.teks, /VII A \(kelas ini\)/);
  });

  it('halaman kelas dan Beranda memberi jalan membuka kelas', () => {
    const b = beranda(SEKOLAH);
    assert.equal(typeof cariNama(b.pohon, 'PanelSinkron').props.onBukaKelas, 'function');
  });

  it('sambung kembali memuat ulang kelas, ringkasan, dan evaluasi; kelas yang hilang kembali ke daftar', () => {
    const data = {
      kelas: { id: 1, nama_kelas: '8A', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', sumber: 'ABSENIN' },
      siswa: [], lm: [], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [], waktu_sekolah: null,
    };
    siapkan(SEKOLAH, { params: { kelasId: '1' }, kueri: { masukan: { data } } });
    const qc = new QueryClient();
    const kunci = [['lad', 'kelas', '1', 'masukan'], ['lad', 'kelas', '1', 'ringkasan'], ['lad', 'kelas', '1', 'evaluasi'], ['lad', 'kelas']];
    kunci.forEach((k) => qc.setQueryData(k, {}));
    const tujuan = [];
    globalThis.__uji.queryClient = qc;
    globalThis.__uji.navigate = (ke) => tujuan.push(ke);
    const { props } = cariNama(renderDangkal(m.halamanKelas.default).render(), 'SambunganKelas');
    const basi = () => kunci.map((k) => qc.getQueryState(k).isInvalidated);
    props.onBerubah();
    assert.deepEqual(basi(), [true, true, true, true]);
    assert.deepEqual(tujuan, []);
    kunci.forEach((k) => qc.setQueryData(k, {}));
    props.onKelasHilang();
    assert.equal(qc.getQueryState(['lad', 'kelas']).isInvalidated, true);
    assert.deepEqual(tujuan, ['/dashboard/guru-lad']);
    qc.clear();
  });

  it('satu tindakan sambung kembali atau tab Kehadiran membaca masukan, ringkasan, dan evaluasi tepat sekali', async () => {
    const data = {
      kelas: { id: 1, nama_kelas: '8A', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', sumber: 'ABSENIN' },
      siswa: [], lm: [], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [], waktu_sekolah: null,
    };
    siapkan(SEKOLAH, { params: { kelasId: '1' }, kueri: { masukan: { data } } });
    const qc = new QueryClient();
    const dibaca = { masukan: 0, ringkasan: 0, evaluasi: 0 };
    const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 5); });
    const lepas = Object.keys(dibaca).map((nama) => new QueryObserver(qc, {
      queryKey: ['lad', 'kelas', '1', nama], queryFn: async () => { dibaca[nama] += 1; return {}; },
    }).subscribe(() => {}));
    await tunggu();
    globalThis.__uji.queryClient = qc;
    globalThis.__uji.location = { pathname: '/', state: { tab: 'kehadiran' } };
    const pohon = renderDangkal(m.halamanKelas.default).render();
    for (const nama of ['SambunganKelas', 'KehadiranPanel']) {
      Object.keys(dibaca).forEach((k) => { dibaca[k] = 0; });
      cariNama(pohon, nama).props.onBerubah();
      await tunggu();
      assert.deepEqual(dibaca, { masukan: 1, ringkasan: 1, evaluasi: 1 }, nama);
    }
    lepas.forEach((f) => f());
    qc.clear();
  });

  it('layar sambung kembali dipasang per kelas pada kelas dari Abseninaja saja', () => {
    const pasangan = (kelasUbah) => {
      const data = {
        kelas: { id: 1, nama_kelas: '8A', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', ...kelasUbah },
        siswa: [], lm: [], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [], waktu_sekolah: null,
      };
      siapkan(SEKOLAH, { params: { kelasId: '1' }, kueri: { masukan: { data } } });
      return cariNama(renderDangkal(m.halamanKelas.default).render(), 'SambunganKelas');
    };
    assert.equal(pasangan({ sumber: 'ABSENIN' }).key, '1');
    assert.equal(pasangan({ sumber: 'LAD' }), null);
    assert.equal(pasangan({}), null);
  });
});

describe('Keterangan kelas tanpa murid', () => {
  const ringkasan = {
    data: { struktur_kosong: false, galat: [], kartu: { jumlah_siswa: 0 } }, isLoading: false, error: null,
  };
  const alert = (kelolaMurid) => {
    siapkan(SEKOLAH);
    const pohon = renderDangkal(m.ringkasanKelas.default, {
      ringkasan, siswa: [], lm: [], nilaiTp: [], kelolaMurid, onPindah: () => {}, onBukaProfil: () => {},
    }).render();
    return pohon.props;
  };

  it('akun sekolah: tidak menyuruh mengisi murid dan tanpa tombol Isi murid', () => {
    assert.equal(alert(false).action, undefined);
    assert.match(teksPohon(alert(false).children), /admin sekolah di Abseninaja/);
    assert.match(m.susun.pesanKeadaan(m.susun.KEADAAN.TANPA_SISWA, { kelolaMurid: false }), /admin sekolah di Abseninaja/);
  });

  it('guru mandiri: teks dan tombol lama', () => {
    assert.equal(teksPohon(alert(true).action), 'Isi murid');
    assert.equal(teksPohon(alert(true).children), 'Kelas ini belum memiliki murid, jadi belum ada yang dapat diringkas.');
    assert.equal(m.susun.pesanKeadaan(m.susun.KEADAAN.TANPA_SISWA), 'Belum ada murid. Isi daftar murid dulu.');
  });
});

describe('Tab Kehadiran tanpa murid atau pertemuan', () => {
  const kosong = (kelolaMurid, siswa = []) => {
    siapkan(SEKOLAH);
    const pohon = renderDangkal(m.kehadiran.default, {
      kelasId: '1', siswa, pertemuan: [], lm: [], kehadiran: [], waktuSekolah: null, readOnly: false, kelolaMurid, onBerubah: () => {},
    }).render();
    return cariNama(pohon, 'JudulTab').props.keterangan;
  };

  it('akun sekolah: subjudul tidak menyuruh mengisi daftar murid', () => {
    for (const siswa of [[], [{ id: 1, urutan: 1, nama: 'Ahmad' }]]) {
      assert.equal(kosong(false, siswa), 'Kehadiran dapat dicatat setelah daftar murid dan pertemuan tersedia.');
    }
  });

  it('guru mandiri: subjudul lama', () => {
    assert.equal(kosong(true), 'Isi daftar murid dan pertemuan dulu untuk mencatat kehadiran.');
  });
});

describe('Beranda memakai daftar kelas yang terbaru', () => {
  const nama = (ringkasanSemua, daftar) => {
    const h = beranda(SEKOLAH, { kueri: { ringkasanSemua, daftar } });
    return cariNama(h.pohon, 'KelasTable').props.kelas.map((k) => k.nama_kelas);
  };
  const lama = { data: { kelas: [kelas(1)] }, dataUpdatedAt: 1000 };
  const baru = { data: { kelas: [kelas(1), kelas(2)] }, dataUpdatedAt: 2000 };

  it('ringkasan gagal dimuat ulang: cadangan yang lebih baru berhasil menggantikan daftar ringkasan lama', () => {
    assert.deepEqual(nama({ ...lama, isError: true }, baru), ['81', '82']);
  });

  it('cadangan yang lebih lama tidak menimpa ringkasan', () => {
    assert.deepEqual(nama({ ...lama, dataUpdatedAt: 3000, isError: true }, baru), ['81']);
  });

  it('ringkasan yang berhasil selalu dipakai', () => {
    assert.deepEqual(nama(lama, baru), ['81']);
  });

  it('tanpa ringkasan sama sekali memakai cadangan', () => {
    assert.deepEqual(nama({ data: undefined, isError: true, dataUpdatedAt: 0 }, baru), ['81', '82']);
  });
});
