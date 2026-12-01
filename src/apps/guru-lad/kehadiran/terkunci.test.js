// Tab Kehadiran kelas dari Abseninaja yang tersambung (operasional.MD 28.6 dan 28.7): mengikuti `kunci` dari server,
// hanya melihat, kaitan lingkup materi tetap dapat diubah, dan 409 TERKUNCI_ABSENIN memuat ulang data.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  m = await muatModulUji(
    {
      panel: 'src/apps/guru-lad/kehadiran/KehadiranPanel.jsx',
      form: 'src/apps/guru-lad/kehadiran/PertemuanFormDialog.jsx',
      halaman: 'src/views/apps/guru-lad/LadKelas.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `const tulis = (cara) => async (url, badan) => { globalThis.__kiriman.push([cara, url, badan]);
          if (globalThis.__galat) throw globalThis.__galat; return { data: {} }; };
          export default { get: async () => ({ data: {} }), post: tulis('post'), put: tulis('put'), patch: tulis('patch'), delete: tulis('delete') };`,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        '^react-router$': `export const useNavigate = () => () => {}; export const useParams = () => ({ kelasId: '1' });
          export const useLocation = () => ({ pathname: '/', state: { tab: 'kehadiran' } });`,
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
      },
    },
  );
});

const SISWA = [{ id: 1, urutan: 1, nama: 'Ahmad' }, { id: 2, urutan: 2, nama: 'Budi' }];
const PERTEMUAN = [
  { id: 10, nomor: 1, tanggal: '2027-01-04', lingkup_materi_id: null, sumber: 'ABSENIN' },
  { id: 11, nomor: 2, tanggal: '2027-01-11', lingkup_materi_id: 5, sumber: 'LAD' },
];
const KEHADIRAN = [
  { pertemuan_id: 10, siswa_id: 1, kode: 'H', sumber: 'ABSENIN' },
  { pertemuan_id: 11, siswa_id: 1, kode: 'S', sumber: 'MANUAL' },
  { pertemuan_id: 11, siswa_id: 2, kode: 'A', sumber: 'IMPOR' },
];
const LM = [{ id: 5, urutan: 1, nama: 'Bab 1' }];
const galatTerkunci = () => Object.assign(new Error('x'), {
  isAxiosError: true,
  response: {
    status: 409,
    headers: {},
    data: { msg: 'Data ini diambil dari Abseninaja dan tidak dapat diubah di sini', kode: 'TERKUNCI_ABSENIN', kunci: 'kehadiran' },
  },
});

function panel(ubah = {}) {
  globalThis.__kiriman = [];
  globalThis.__galat = null;
  const catatan = { berubah: 0 };
  const props = {
    kelasId: '1', siswa: SISWA, pertemuan: PERTEMUAN, lm: LM, kehadiran: KEHADIRAN, waktuSekolah: { hari_ini: '2027-01-12', zona: 'Asia/Jakarta' },
    readOnly: false, kelolaMurid: false, terkunci: true, kehadiranTersedia: true, onBerubah: () => { catatan.berubah += 1; }, ...ubah,
  };
  const r = renderDangkal(m.panel.default, props);
  const pohon = (baru) => r.render(baru ? { ...props, ...baru } : undefined);
  const semua = (nama) => cariSemua(pohon(), (_e, n) => n === nama);
  const isian = () => cariSemua(pohon(), (e) => e.type === 'input').map((e) => e.props);
  const menu = (nomor) => semua('MenuAksiKolom').map((e) => e.props).find((p) => p.judul === `Aksi pertemuan ${nomor}`);
  const tombol = () => {
    const judul = cariNama(pohon(), 'JudulTab').props;
    return [...cariSemua(pohon(), (_e, n) => n === 'Button'), ...cariSemua(judul.aksi, (_e, n) => n === 'Button')].map((b) => teksPohon(b));
  };
  return {
    catatan, props, pohon, semua, isian, menu, tombol,
    keterangan: () => cariNama(pohon(), 'JudulTab').props.keterangan,
    alert: () => cariSemua(pohon(), (_e, n) => n === 'Alert' || n === 'AlertOtomatis').map((a) => ({ ...a.props, teks: teksPohon(a.props.children) })),
  };
}

describe('Kelas tersambung', () => {
  it('tanpa tambah, urut, simpan, atau semua hadir; semua sel hanya baca', () => {
    const p = panel();
    const t = p.tombol();
    assert.equal(t.some((x) => /Tambah pertemuan|Urutkan/.test(x)), false);
    assert.equal(p.semua('BilahSimpan').length, 0);
    assert.equal(p.isian().length, 4);
    assert.equal(p.isian().every((i) => i.readOnly === true), true);
    assert.match(p.keterangan(), /dari Abseninaja.*hanya dapat dilihat/);
  });

  it('tempel dan ketikan tidak mengubah apa pun', () => {
    const p = panel();
    p.isian()[0].onPaste({ preventDefault: () => {}, clipboardData: { getData: () => 'A\tA\nA\tA' } });
    p.isian()[0].onChange({ target: { value: 'A' } });
    assert.equal(p.isian()[0].value, 'H');
  });

  it('hapus hanya pada pertemuan buatan guru; kaitan lingkup materi pada keduanya', () => {
    const p = panel();
    assert.deepEqual(p.menu(1).item.map((x) => x.teks), ['Ubah lingkup materi']);
    assert.deepEqual(p.menu(2).item.map((x) => x.teks), ['Ubah lingkup materi', 'Hapus pertemuan']);
    assert.equal(p.menu(2).label, 'Aksi pertemuan 2: ubah lingkup materi, hapus');
  });

  it('dialog ubah hanya memuat lingkup materi dan tidak mengirim tanggal', async () => {
    const p = panel();
    p.menu(1).item[0].onPilih();
    const dialog = p.semua('PertemuanFormDialog')[0].props;
    assert.equal(dialog.buka, true);
    assert.equal(dialog.hanyaLm, true);
    await dialog.onSimpan({ lingkup_materi_id: 5 });
    assert.deepEqual(globalThis.__kiriman, [['patch', '/api/v1/lad/kelas/1/pertemuan/10', { lingkup_materi_id: 5 }]]);
  });

  it('asal catatan ditandai pada sel dan pertemuan buatan guru ditandai pada kolom', () => {
    const p = panel();
    const label = p.isian().map((i) => i['aria-label']);
    assert.match(label[0], /Ahmad.*Hadir, dari Abseninaja/);
    assert.match(label[1], /Ahmad.*Sakit, isian manual/);
    assert.match(label[3], /Budi.*Alpa.*dari impor Excel/);
    assert.match(label[2], /belum dicatat$/);
    const tanda = cariSemua(p.pohon(), (e) => e.props?.className === 'asal').map((e) => teksPohon(e));
    assert.deepEqual(tanda, ['manual', 'impor']);
    const kolom = cariSemua(p.pohon(), (e) => e.props?.className === 'asal-kolom').map((e) => teksPohon(e));
    assert.deepEqual(kolom, ['buatan guru']);
  });

  it('kolom menurut tanggal, karena isian susulan untuk tanggal lama bernomor lebih besar (28.5)', () => {
    const susulan = [...PERTEMUAN, { id: 12, nomor: 3, tanggal: '2026-12-28', lingkup_materi_id: null, sumber: 'ABSENIN' }];
    const judul = (ubah) => panel({ pertemuan: susulan, ...ubah }).semua('MenuAksiKolom').map((e) => e.props.judul);
    assert.deepEqual(judul(), ['Aksi pertemuan 3', 'Aksi pertemuan 1', 'Aksi pertemuan 2']);
    assert.deepEqual(
      judul({ terkunci: false, kelolaMurid: true }),
      ['Aksi pertemuan 1', 'Aksi pertemuan 2', 'Aksi pertemuan 3'],
      'kelas yang tidak terkunci tetap menurut nomor; urutannya diatur guru',
    );
  });

  it('petunjuk menyebut isian manual yang tersisa dapat diganti Abseninaja', () => {
    const butir = cariNama(panel().pohon(), 'PetunjukTab').props.butir;
    assert.match(butir.map((b) => teksPohon(b)).join(' '), /Isian manual yang tersisa diganti sendiri begitu Abseninaja punya absensinya/);
  });

  it('tanpa kemampuan kehadiran: keterangan bahwa kehadiran dari Abseninaja belum tersedia', () => {
    for (const isi of [{}, { pertemuan: [], kehadiran: [] }]) {
      const p = panel({ kehadiranTersedia: false, ...isi });
      assert.equal(p.alert().some((a) => /Kehadiran dari Abseninaja belum tersedia/.test(a.teks)), true);
    }
    assert.equal(panel().alert().some((a) => /belum tersedia/.test(a.teks)), false);
  });

  it('belum ada pertemuan: tanpa tombol tambah dan tanpa ajakan mengisi', () => {
    const p = panel({ pertemuan: [], kehadiran: [] });
    assert.equal(p.tombol().some((x) => /Tambah pertemuan/.test(x)), false);
    const teks = p.alert().map((a) => a.teks).join(' ');
    assert.match(teks, /Belum ada kehadiran yang tersalin/);
    assert.doesNotMatch(teks, /Tambahkan pertemuan/);
    assert.match(p.keterangan(), /dari Abseninaja/);
  });

  it('409 TERKUNCI_ABSENIN saat menghapus pertemuan memuat ulang data dan galatnya diteruskan', async () => {
    const p = panel();
    p.menu(2).item[1].onPilih();
    const hapus = p.semua('HapusDialog')[0].props;
    const galat = galatTerkunci();
    globalThis.__galat = galat;
    await assert.rejects(hapus.onHapus(false), (e) => e === galat);
    assert.equal(p.catatan.berubah, 1);
  });

  it('409 TERKUNCI_ABSENIN saat mengubah lingkup materi memuat ulang data', async () => {
    const p = panel();
    p.menu(1).item[0].onPilih();
    globalThis.__galat = galatTerkunci();
    await assert.rejects(p.semua('PertemuanFormDialog')[0].props.onSimpan({ lingkup_materi_id: 5 }));
    assert.equal(p.catatan.berubah, 1);
  });

  it('data yang dimuat ulang tidak menutup dialog lingkup materi yang sedang terbuka', () => {
    const p = panel();
    p.menu(1).item[0].onPilih();
    p.pohon({ pertemuan: PERTEMUAN.map((x) => ({ ...x })), kehadiran: [] });
    const dialog = p.semua('PertemuanFormDialog')[0].props;
    assert.equal(dialog.buka, true);
    assert.equal(dialog.hanyaLm, true);
  });
});

describe('Kelas yang terkunci di tengah pengisian', () => {
  const terbuka = () => panel({ terkunci: false, kelolaMurid: true });

  it('409 TERKUNCI_ABSENIN saat menyimpan: pesan server menetap dan data dimuat ulang', async () => {
    const p = terbuka();
    p.isian()[2].onChange({ target: { value: 'H' } });
    globalThis.__galat = galatTerkunci();
    p.semua('BilahSimpan')[0].props.onSimpan();
    await new Promise((selesai) => { setTimeout(selesai, 0); });
    assert.equal(p.catatan.berubah, 1);
    const pesan = p.alert().find((a) => /Data ini diambil dari Abseninaja/.test(a.teks));
    assert.equal(pesan.durasi, 0);
    // Sesudah data dimuat ulang kelasnya terkunci: isian dibuang dengan keterangan, pesan server tetap terbaca.
    p.pohon({ terkunci: true });
    const sesudah = p.alert().find((a) => /Data ini diambil dari Abseninaja/.test(a.teks));
    assert.match(sesudah.teks, /1 isian yang belum disimpan dibuang/);
    assert.equal(p.semua('BilahSimpan').length, 0);
    assert.equal(p.isian()[2].value, '');
  });

  it('kelas yang tersambung lagi membuang isian yang belum disimpan dengan keterangan', () => {
    const p = terbuka();
    p.isian()[2].onChange({ target: { value: 'H' } });
    p.pohon({ terkunci: true });
    const pesan = p.alert().find((a) => /belum disimpan dibuang/.test(a.teks));
    assert.match(pesan.teks, /Kehadiran kelas ini sekarang mengikuti Abseninaja. 1 isian/);
    assert.equal(pesan.durasi, 0);
  });

  it('409 TERKUNCI_ABSENIN saat menambah pertemuan dan mengurutkan memuat ulang data', async () => {
    const p = panel({ terkunci: false, pertemuan: [PERTEMUAN[0], PERTEMUAN[1]] });
    globalThis.__galat = galatTerkunci();
    const aksi = (teks) => cariSemua(cariNama(p.pohon(), 'JudulTab').props.aksi, (_e, n) => n === 'Button')
      .find((b) => teks.test(teksPohon(b))).props;
    aksi(/Tambah pertemuan/).onClick();
    await assert.rejects(p.semua('PertemuanFormDialog')[0].props.onSimpan({ tanggal: '2027-01-05', lingkup_materi_id: null }));
    await aksi(/Urutkan/).onClick();
    assert.equal(p.catatan.berubah, 2);
  });
});

describe('Kelas manual, kelas terputus, dan kelas contoh tidak berubah', () => {
  it('isian, tombol, menu lengkap, tanpa tanda asal', () => {
    const p = panel({ terkunci: false, kelolaMurid: true });
    assert.equal(p.tombol().some((x) => /Tambah pertemuan/.test(x)), true);
    assert.equal(p.semua('BilahSimpan').length, 1);
    assert.equal(p.isian().every((i) => !i.readOnly), true);
    assert.deepEqual(p.menu(1).item.map((x) => x.teks), ['Semua hadir', 'Ubah pertemuan', 'Hapus pertemuan']);
    assert.equal(cariSemua(p.pohon(), (e) => ['asal', 'asal-kolom'].includes(e.props?.className)).length, 0);
    assert.doesNotMatch(p.isian()[1]['aria-label'], /isian manual/);
    p.menu(1).item[1].onPilih();
    assert.equal(p.semua('PertemuanFormDialog')[0].props.hanyaLm, false);
  });

  it('kelas contoh tetap tanpa menu', () => {
    assert.equal(panel({ terkunci: false, readOnly: true }).semua('MenuAksiKolom').length, 0);
  });
});

describe('Form pertemuan: hanya lingkup materi', () => {
  it('tanpa isian tanggal; simpan mengirim lingkup materi saja', async () => {
    const dikirim = [];
    const r = renderDangkal(m.form.default, {
      buka: true, judul: 'Ubah lingkup materi P1', hanyaLm: true, awal: { tanggal: '2027-01-11', lingkup_materi_id: null },
      hariIni: '2027-01-12', pertemuan: PERTEMUAN, lm: LM, onSimpan: async (n) => { dikirim.push(n); }, onTutup: () => {},
    });
    const isian = () => cariSemua(r.render(), (_e, n) => n === 'KolomIsian').map((e) => e.props);
    assert.deepEqual(isian().map((i) => i.id), ['pertemuan-lingkup-materi']);
    isian()[0].onChange({ target: { value: 5 } });
    await cariSemua(r.render(), (_e, n) => n === 'Button').at(-1).props.onClick();
    assert.deepEqual(dikirim, [{ lingkup_materi_id: 5 }]);
  });
});

describe('Halaman kelas meneruskan kunci dari server', () => {
  const prop = (kelasUbah, kemampuan = ['sinkron', 'kehadiran']) => {
    globalThis.__akses = { boleh: true, izin: { buat_kelas: false, kelola_murid: false }, kemampuan };
    const data = {
      kelas: { id: 1, nama_kelas: '8A', mapel: 'Fikih', semester: 'Ganjil', tahun_ajaran: '2026/2027', jenis: 'NYATA', ...kelasUbah },
      siswa: [], lm: [], nilai_tp: [], proyek: [], nilai_proyek: [], remedial: [], pertemuan: [], kehadiran: [], waktu_sekolah: null,
    };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      queryClient: { invalidateQueries: () => {} },
      useQuery: (o) => ({ data: o.queryKey.at(-1) === 'masukan' ? data : undefined, refetch: () => {} }),
    };
    return cariNama(renderDangkal(m.halaman.default).render(), 'KehadiranPanel').props;
  };

  it('mengikuti kunci.kehadiran, bukan sumber', () => {
    assert.equal(prop({ sumber: 'ABSENIN', kunci: { kehadiran: true } }).terkunci, true);
    assert.equal(prop({ sumber: 'ABSENIN', kunci: { kehadiran: false } }).terkunci, false, 'kelas terputus');
    assert.equal(prop({ sumber: 'LAD', kunci: { kehadiran: true } }).terkunci, true);
    assert.equal(prop({ sumber: 'ABSENIN' }).terkunci, false);
  });

  it('kemampuan kehadiran diambil dari ping', () => {
    assert.equal(prop({}, ['sinkron']).kehadiranTersedia, false);
    assert.equal(prop({}, ['sinkron', 'kehadiran']).kehadiranTersedia, true);
    assert.equal(prop({}, null).kehadiranTersedia, false, 'backend lama tanpa kemampuan');
  });
});
