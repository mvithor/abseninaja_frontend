// Tab Kehadiran kelas dari Abseninaja yang tersambung (operasional.MD 28.6 dan 28.7): mengikuti `kunci` dari server,
// hanya melihat, kaitan lingkup materi tetap dapat diubah, dan 409 TERKUNCI_ABSENIN memuat ulang data.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  globalThis.document = { addEventListener: () => {}, removeEventListener: () => {} }; // penahan navigasi halaman kelas
  m = await muatModulUji(
    {
      panel: 'src/apps/guru-lad/kehadiran/KehadiranPanel.jsx',
      form: 'src/apps/guru-lad/kehadiran/PertemuanFormDialog.jsx',
      dialogIsian: 'src/apps/guru-lad/kehadiran/HapusIsianDialog.jsx',
      halaman: 'src/views/apps/guru-lad/LadKelas.jsx',
      hasil: 'src/utils/hasilTidakPasti.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `const tulis = (cara) => async (url, badan) => { globalThis.__kiriman.push([cara, url, badan]);
          if (globalThis.__galat && globalThis.__kiriman.length >= (globalThis.__galatMulai ?? 1)) throw globalThis.__galat; return { data: await (globalThis.__jawabanTulis ?? {}) }; };
          export default { get: async (url) => { globalThis.__kiriman.push(['get', url]); return { data: {} }; }, post: tulis('post'), put: tulis('put'), patch: tulis('patch'), delete: tulis('delete') };`,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '(^|/)useAksesLad$': 'export default () => globalThis.__akses;',
        '^react-router$': `export const Link = () => null; export const useNavigate = () => () => {}; export const useParams = () => ({ kelasId: '1' });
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
  globalThis.__jawabanTulis = undefined;
  globalThis.__galatMulai = undefined;
  const catatan = { berubah: 0, akses: 0 };
  const props = {
    kelasId: '1', siswa: SISWA, pertemuan: PERTEMUAN, lm: LM, kehadiran: KEHADIRAN, waktuSekolah: { hari_ini: '2027-01-12', zona: 'Asia/Jakarta' },
    readOnly: false, kelolaMurid: false, terkunci: true, kehadiranTersedia: true, onBerubah: () => { catatan.berubah += 1; },
    onAksesBerubah: () => { catatan.akses += 1; }, ...ubah,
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
    catatan, props, pohon, semua, isian, menu, tombol, bongkar: r.bongkar,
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
    assert.deepEqual(p.alert().filter((a) => a.severity === 'warning'), [], 'tanpa peringatan isian dibuang');
  });

  it('meninggalkan sel berisi kata penuh tidak membuat isian', () => {
    const p = panel();
    p.isian()[0].onBlur({ target: { value: 'sakit' } });
    assert.equal(p.isian()[0].value, 'H');
    assert.deepEqual(p.alert().filter((a) => a.severity === 'warning'), []);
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

  it('simpan yang sebagian berhasil lalu ditolak terkunci memuat ulang data satu kali saja', async () => {
    const p = terbuka();
    p.isian()[2].onChange({ target: { value: 'H' } });
    p.isian()[1].onChange({ target: { value: 'H' } });
    globalThis.__galat = galatTerkunci();
    globalThis.__galatMulai = 2;
    p.semua('BilahSimpan')[0].props.onSimpan();
    await new Promise((selesai) => { setTimeout(selesai, 0); });
    assert.equal(globalThis.__kiriman.length, 2, 'satu permintaan per pertemuan yang diubah');
    assert.equal(p.catatan.berubah, 1);
    assert.equal(p.alert().some((a) => /Data ini diambil dari Abseninaja/.test(a.teks)), true);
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

describe('Dialog pertemuan dan Hapus yang bersaudara', () => {
  it('kuncinya tidak pernah kembar, sejak tampil dan sesudah keduanya dibuka', () => {
    const p = panel({ terkunci: false });
    const kunci = () => cariSemua(p.pohon(), (_e, n) => n === 'PertemuanFormDialog' || n === 'HapusDialog').map((e) => e.key);
    const beda = () => { const k = kunci(); assert.equal(k.length, 2); assert.notEqual(k[0], k[1]); };
    beda();
    p.menu(1).item.find((a) => a.kunci === 'ubah').onPilih();
    p.menu(1).item.find((a) => a.kunci === 'hapus').onPilih();
    beda();
  });
});

describe('Dialog yang terbuka saat kelas menjadi terkunci', () => {
  const lepas = () => panel({ terkunci: false, kelolaMurid: true });
  const tambah = (p) => cariSemua(cariNama(p.pohon(), 'JudulTab').props.aksi, (_e, n) => n === 'Button')
    .find((b) => /Tambah pertemuan/.test(teksPohon(b))).props.onClick();
  const form = (p) => p.semua('PertemuanFormDialog')[0].props;
  const hapus = (p) => p.semua('HapusDialog')[0].props;
  const peringatan = (p) => p.alert().filter((a) => a.severity === 'warning');

  it('Tambah pertemuan ditutup dengan keterangan yang menetap', () => {
    const p = lepas();
    tambah(p);
    assert.equal(form(p).buka, true);
    p.pohon({ terkunci: true });
    assert.equal(form(p).buka, false);
    const [pesan, ...lain] = peringatan(p);
    assert.equal(lain.length, 0);
    assert.equal(pesan.durasi, 0);
    assert.equal(pesan.teks, 'Kehadiran kelas ini sekarang mengikuti Abseninaja. Dialog Tambah pertemuan ditutup; pertemuan tidak dapat ditambah di sini.');
    assert.deepEqual(globalThis.__kiriman, []);
  });

  it('Hapus pertemuan dari Abseninaja ditutup dengan keterangan yang menetap', () => {
    const p = lepas();
    p.menu(1).item[2].onPilih();
    assert.equal(hapus(p).buka, true);
    p.pohon({ terkunci: true });
    assert.equal(hapus(p).buka, false);
    const [pesan, ...lain] = peringatan(p);
    assert.equal(lain.length, 0);
    assert.equal(pesan.durasi, 0);
    assert.match(pesan.teks, /Dialog Hapus pertemuan P1 ditutup; pertemuan dari Abseninaja tidak dapat dihapus di sini\./);
    assert.doesNotMatch(pesan.teks, /dibuang/);
  });

  it('isian yang dibuang dan dialog yang ditutup disebut dalam satu keterangan', () => {
    const p = lepas();
    p.isian()[2].onChange({ target: { value: 'H' } });
    tambah(p);
    p.pohon({ terkunci: true });
    assert.equal(peringatan(p).length, 1);
    assert.match(peringatan(p)[0].teks, /1 isian yang belum disimpan dibuang\. Dialog Tambah pertemuan ditutup/);
  });

  it('Hapus pertemuan buatan guru dan ubah pertemuan tetap terbuka tanpa peringatan', () => {
    const p = lepas();
    p.menu(2).item[2].onPilih();
    p.pohon({ terkunci: true });
    assert.equal(hapus(p).buka, true);
    assert.deepEqual(peringatan(p), []);
    const q = lepas();
    q.menu(1).item[1].onPilih();
    q.pohon({ terkunci: true });
    assert.equal(form(q).buka, true);
    assert.equal(form(q).hanyaLm, true);
    assert.deepEqual(peringatan(q), []);
  });

  it('tanpa isian dan dialog terbuka, menjadi terkunci tidak memunculkan peringatan', () => {
    const p = lepas();
    p.pohon({ terkunci: true });
    assert.deepEqual(peringatan(p), []);
  });

  it('409 dari dialog Tambah: pesan server tetap terbaca dan dialognya ditutup', async () => {
    const p = lepas();
    tambah(p);
    globalThis.__galat = galatTerkunci();
    await assert.rejects(form(p).onSimpan({ tanggal: '2027-01-05', lingkup_materi_id: null }));
    p.pohon({ terkunci: true });
    assert.equal(form(p).buka, false);
    assert.equal(peringatan(p).length, 1);
    assert.match(peringatan(p)[0].teks, /^Data ini diambil dari Abseninaja.*Dialog Tambah pertemuan ditutup/);
  });

  it('dialog Hapus berikutnya tidak membawa isian atau galat dari dialog yang ditutup paksa', () => {
    const p = lepas();
    const kunci = () => p.semua('HapusDialog')[0].key;
    p.menu(1).item[2].onPilih();
    const pertama = kunci();
    p.pohon({ terkunci: true });
    assert.equal(kunci(), pertama, 'ditutup biasa, bukan dibongkar');
    p.menu(2).item[1].onPilih();
    assert.notEqual(kunci(), pertama);
  });

  it('setiap pembukaan dialog pertemuan memakai instans baru, dari ketiga pintunya', () => {
    const p = lepas();
    const kunci = () => p.semua('PertemuanFormDialog')[0].key;
    const dipakai = [kunci()];
    tambah(p);
    dipakai.push(kunci());
    p.pohon({ terkunci: true });
    assert.equal(kunci(), dipakai.at(-1), 'ditutup biasa, bukan dibongkar');
    p.menu(1).item[0].onPilih();
    dipakai.push(kunci());
    assert.equal(new Set(dipakai).size, 3);
    const kosong = panel({ terkunci: false, pertemuan: [], kehadiran: [] });
    const awal = kosong.semua('PertemuanFormDialog')[0].key;
    kosong.semua('Button')[0].props.onClick();
    assert.notEqual(kosong.semua('PertemuanFormDialog')[0].key, awal);
  });

  it('penutupan terlambat dari dialog pertemuan lama tidak menutup yang baru dibuka', () => {
    const p = lepas();
    tambah(p);
    const lama = form(p).onTutup;
    p.pohon({ terkunci: true });
    p.menu(1).item[0].onPilih();
    lama();
    assert.equal(form(p).buka, true);
    form(p).onTutup();
    assert.equal(form(p).buka, false);
  });

  it('penutupan terlambat dari dialog lama tidak menutup dialog yang baru dibuka', () => {
    const p = lepas();
    p.menu(1).item[2].onPilih();
    const lama = hapus(p).onTutup;
    p.pohon({ terkunci: true });
    p.menu(2).item[1].onPilih();
    lama();
    assert.equal(hapus(p).buka, true);
    hapus(p).onTutup();
    assert.equal(hapus(p).buka, false);
  });
});

describe('Hapus isian guru pada kelas tersambung (K3-6)', () => {
  const tombolHapus = (p) => cariSemua(p.pohon(), (e) => e.props?.className === 'hapus-isian').map((e) => e.props);
  const dialog = (p) => cariNama(p.pohon(), 'HapusIsianDialog')?.props;
  const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 0); });
  const pesan = (p) => p.alert().filter((a) => !/Zona/.test(a.teks)).map((a) => `${a.severity}: ${a.teks}`).join(' | ');
  const galat = (status, kode, data = {}) => Object.assign(new Error('x'), {
    isAxiosError: true, response: { status, headers: {}, data: { msg: 'pesan server', ...(kode ? { kode } : {}), ...data } },
  });

  it('ditawarkan hanya pada sel MANUAL atau IMPOR, dengan nama yang menyebut sasarannya', () => {
    assert.deepEqual(tombolHapus(panel()).map((b) => b['aria-label']), [
      'Hapus isian manual: Ahmad, pertemuan 2, Senin, 11 Januari 2027',
      'Hapus isian dari impor: Budi, pertemuan 2, Senin, 11 Januari 2027',
    ]);
  });

  it('tidak ditawarkan tanpa kemampuan kehadiran, pada kelas tidak terkunci, atau kelas contoh', () => {
    for (const ubah of [{ kehadiranTersedia: false }, { terkunci: false, kelolaMurid: true }, { readOnly: true }]) {
      const p = panel(ubah);
      assert.equal(tombolHapus(p).length, 0, JSON.stringify(ubah));
      p.isian()[1].onKeyDown({ key: 'Delete', preventDefault: () => {} });
      assert.equal(dialog(p)?.sasaran ?? null, null, JSON.stringify(ubah));
    }
  });

  it('meminta konfirmasi lebih dulu; membatalkan tidak mengirim apa pun', () => {
    const p = panel();
    assert.equal(dialog(p).sasaran, null);
    tombolHapus(p)[0].onClick();
    assert.deepEqual(
      { ...dialog(p).sasaran },
      { siswaId: 1, pertemuanId: 11, nama: 'Ahmad', nomor: 2, tanggal: '2027-01-11', kode: 'S', asal: 'MANUAL' },
    );
    assert.equal(dialog(p).buka, true);
    assert.deepEqual(globalThis.__kiriman, []);
    dialog(p).onTutup();
    assert.equal(dialog(p).buka, false);
    assert.deepEqual(globalThis.__kiriman, []);
  });

  it('tombol Delete atau Backspace pada sel membuka konfirmasi; sel salinan Abseninaja tidak', () => {
    for (const key of ['Delete', 'Backspace']) {
      const p = panel();
      let dicegah = 0;
      p.isian()[0].onKeyDown({ key, preventDefault: () => { dicegah += 1; } });
      assert.equal(dialog(p).buka, false, 'sel ABSENIN');
      p.isian()[2].onKeyDown({ key, preventDefault: () => { dicegah += 1; } });
      assert.equal(dialog(p).buka, false, 'sel kosong');
      p.isian()[1].onKeyDown({ key, preventDefault: () => { dicegah += 1; } });
      assert.equal(dialog(p).buka, true);
      assert.equal(dicegah, 1);
    }
  });

  it('mengirim hanya kode null untuk sel itu, sekali, lalu memuat ulang data', async () => {
    const p = panel();
    tombolHapus(p)[0].onClick();
    globalThis.__jawabanTulis = { disimpan: 0, tidak_berubah: 0, dihapus: 1, catatan_diterima: 1 };
    const { onHapus } = dialog(p);
    await Promise.all([onHapus(), onHapus()]);
    await tunggu();
    assert.deepEqual(globalThis.__kiriman, [['put', '/api/v1/lad/kelas/1/pertemuan/11/kehadiran', { catatan: [{ siswa_id: 1, kode: null }] }]]);
    assert.equal(p.catatan.berubah, 1);
    assert.equal(dialog(p).buka, false);
    assert.match(pesan(p), /success: Isian Ahmad pada P2 dihapus\./);
  });

  it('jumlah permintaan tidak bertambah mengikuti jumlah baris: satu PUT satu sel dan satu muat ulang', async () => {
    for (const [murid, jumlahPertemuan] of [[2, 2], [100, 60]]) {
      const siswa = Array.from({ length: murid }, (_x, i) => ({ id: i + 1, urutan: i + 1, nama: `Murid ${i + 1}` }));
      const pertemuan = Array.from({ length: jumlahPertemuan }, (_x, i) => ({
        id: 100 + i, nomor: i + 1, tanggal: new Date(Date.UTC(2026, 6, 1 + i)).toISOString().slice(0, 10), lingkup_materi_id: null, sumber: 'ABSENIN',
      }));
      const kehadiran = siswa.flatMap((s) => pertemuan.map((x) => ({ pertemuan_id: x.id, siswa_id: s.id, kode: 'H', sumber: 'MANUAL' })));
      const p = panel({ siswa, pertemuan, kehadiran });
      assert.equal(tombolHapus(p).length, murid * jumlahPertemuan);
      assert.deepEqual(globalThis.__kiriman, [], 'menampilkan tab tidak mengirim apa pun');
      tombolHapus(p)[0].onClick();
      globalThis.__jawabanTulis = { dihapus: 1 };
      await dialog(p).onHapus();
      await tunggu();
      assert.deepEqual(globalThis.__kiriman, [['put', '/api/v1/lad/kelas/1/pertemuan/100/kehadiran', { catatan: [{ siswa_id: 1, kode: null }] }]]);
      assert.equal(p.catatan.berubah, 1);
    }
  });

  it('selagi dikirim dialog tidak dapat ditutup dan menyebut keadaannya', async () => {
    const p = panel();
    tombolHapus(p)[0].onClick();
    let lepas;
    globalThis.__jawabanTulis = new Promise((selesai) => { lepas = selesai; });
    const jalan = dialog(p).onHapus();
    await tunggu();
    assert.equal(dialog(p).sibuk, true);
    dialog(p).onTutup();
    p.pohon({ kehadiran: [] });
    assert.equal(dialog(p).buka, true, 'muat ulang di tengah kiriman tidak menutupnya');
    lepas({ dihapus: 1 });
    await jalan;
    assert.equal(dialog(p).buka, false);
  });

  for (const [nama, galatnya, harapan, akses] of [
    ['409 TERKUNCI_ABSENIN', galatTerkunci(), /warning: Data ini diambil dari Abseninaja dan tidak dapat diubah di sini\. Tidak ada yang terhapus\./, 0],
    ['404', galat(404, null, { msg: 'Pertemuan tidak ditemukan' }), /warning: Pertemuan tidak ditemukan\. Tidak ada yang terhapus\./, 0],
    ['422', galat(422, 'ISIAN_TIDAK_SAH', { galat: [{ kolom: 'catatan[0].siswa_id', pesan: 'murid bukan anggota kelas' }] }), /warning: .*murid bukan anggota kelas.*Tidak ada yang terhapus\./, 0],
    ['403', galat(403), /warning: pesan server\. Tidak ada yang terhapus\./, 1],
    ['429', galat(429, 'TERLALU_BANYAK_PERMINTAAN'), /warning: pesan server\. Tidak ada yang terhapus\./, 0],
    ['500', galat(500), /warning: Belum pasti apakah isian Ahmad pada P2 terhapus/, 0],
    ['putus jaringan', Object.assign(new Error('Network Error'), { isAxiosError: true }), /warning: Belum pasti apakah isian Ahmad pada P2 terhapus/, 0],
  ]) {
    it(`${nama}: pesan menetap, data dimuat ulang, tidak dikirim ulang, tanpa pesan berhasil`, async () => {
      const p = panel();
      tombolHapus(p)[0].onClick();
      globalThis.__galat = galatnya;
      await dialog(p).onHapus();
      await tunggu();
      assert.equal(globalThis.__kiriman.length, 1);
      assert.equal(p.catatan.berubah, 1);
      assert.equal(p.catatan.akses, akses);
      assert.equal(dialog(p).buka, false);
      assert.match(pesan(p), harapan);
      assert.doesNotMatch(pesan(p), /success/);
      assert.equal(p.alert().find((a) => a.severity === 'warning').durasi, 0);
    });
  }

  describe('pemulihan fokus sesudah dialog hapus isian tertutup', () => {
    // Render dangkal tidak punya DOM: wadah tabel dan wadah pesan diberi tiruan yang mencatat pemanggilan fokus.
    const denganFokus = (p) => {
      const catatan = { sel: [], pesan: 0, dipilih: 0 };
      const pohon = p.pohon();
      cariSemua(pohon, (e) => e.props?.role === 'region' && e.props?.ref).forEach((e) => {
        e.props.ref.current = { querySelector: (pilih) => { catatan.sel.push(pilih); return { focus: () => { catatan.sel.push('fokus'); }, select: () => { catatan.dipilih += 1; } }; } };
      });
      const pasangPesan = () => cariSemua(p.pohon(), (e) => e.props?.tabIndex === -1 && e.props?.ref && e.props?.role !== 'region')
        .forEach((e) => { e.props.ref.current = { focus: () => { catatan.pesan += 1; } }; });
      pasangPesan();
      return { catatan, pasangPesan };
    };
    const SEL = 'input[data-r="0"][data-c="1"]';

    it('sesudah hapus berhasil fokus kembali ke sel yang dihapus isiannya, bukan ke pesan', async () => {
      const p = panel();
      const f = denganFokus(p);
      tombolHapus(p)[0].onClick();
      globalThis.__jawabanTulis = { dihapus: 1 };
      await dialog(p).onHapus();
      await tunggu();
      f.pasangPesan();
      dialog(p).onSelesaiTutup();
      assert.deepEqual(f.catatan.sel, [SEL, 'fokus']);
      assert.equal(f.catatan.dipilih, 1);
      assert.equal(f.catatan.pesan, 0);
    });

    it('sesudah galat fokus pindah ke wadah pesan supaya peringatan terbaca, bukan ke sel', async () => {
      const p = panel();
      const f = denganFokus(p);
      tombolHapus(p)[0].onClick();
      globalThis.__galat = galatTerkunci();
      await dialog(p).onHapus();
      await tunggu();
      f.pasangPesan();
      dialog(p).onSelesaiTutup();
      assert.equal(f.catatan.pesan, 1);
      assert.deepEqual(f.catatan.sel, []);
    });

    it('sesudah batal tidak ada yang difokuskan, juga bila aksi sebelumnya berhasil (fokus kembali ke pemicunya)', async () => {
      const p = panel();
      const f = denganFokus(p);
      tombolHapus(p)[0].onClick();
      globalThis.__jawabanTulis = { dihapus: 1 };
      await dialog(p).onHapus();
      await tunggu();
      f.pasangPesan();
      dialog(p).onSelesaiTutup();
      const sebelum = [f.catatan.sel.length, f.catatan.pesan];
      tombolHapus(p)[0].onClick();
      dialog(p).onTutup();
      f.pasangPesan();
      dialog(p).onSelesaiTutup();
      assert.deepEqual([f.catatan.sel.length, f.catatan.pesan], sebelum);
    });
  });

  describe('jawaban yang terlambat sesudah sesi berganti atau halaman dilepas', () => {
    const tertunda = () => {
      const p = panel();
      tombolHapus(p)[0].onClick();
      let selesai;
      let gagal;
      globalThis.__jawabanTulis = new Promise((ya, tidak) => { selesai = ya; gagal = tidak; });
      return { p, jalan: dialog(p).onHapus(), selesai, gagal };
    };

    it('sesi berganti selagi dikirim: tanpa memuat ulang, pesan, atau pesan berhasil; dialog dan tombol dilepas', async () => {
      const { p, jalan, selesai } = tertunda();
      await tunggu();
      m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
      selesai({ dihapus: 1 });
      await jalan;
      assert.equal(p.catatan.berubah, 0);
      assert.equal(p.catatan.akses, 0);
      assert.equal(pesan(p), '');
      assert.equal(dialog(p).buka, false);
      assert.equal(dialog(p).sibuk, false);
      // Sesudahnya masih dapat dipakai: kiriman berikutnya tidak tertahan.
      tombolHapus(p)[0].onClick();
      globalThis.__jawabanTulis = { dihapus: 1 };
      await dialog(p).onHapus();
      await tunggu();
      assert.equal(p.catatan.berubah, 1);
    });

    it('sesi berganti dan jawabannya 403: akses tidak dinyatakan berubah dan pesan tidak ditulis', async () => {
      const { p, jalan, gagal } = tertunda();
      await tunggu();
      m.hasil.penyimpanKunciHasilTidakPasti.bersihkan();
      gagal(galat(403));
      await jalan;
      assert.equal(p.catatan.akses, 0);
      assert.equal(p.catatan.berubah, 0);
      assert.equal(pesan(p), '');
    });

    it('halaman dilepas selagi dikirim: tanpa memuat ulang atau menyatakan akses berubah', async () => {
      for (const kejadian of ['berhasil', 'galat 403', 'galat 500']) {
        const { p, jalan, selesai, gagal } = tertunda();
        await tunggu();
        p.bongkar();
        if (kejadian === 'berhasil') selesai({ dihapus: 1 });
        else gagal(galat(kejadian === 'galat 403' ? 403 : 500));
        await jalan;
        assert.equal(p.catatan.berubah, 0, kejadian);
        assert.equal(p.catatan.akses, 0, kejadian);
        assert.equal(pesan(p), '', kejadian);
      }
    });

    it('tanpa pergantian sesi dan masih terpasang, jawaban tetap diproses seperti biasa', async () => {
      const { p, jalan, selesai } = tertunda();
      await tunggu();
      selesai({ dihapus: 1 });
      await jalan;
      assert.equal(p.catatan.berubah, 1);
      assert.match(pesan(p), /success: Isian Ahmad pada P2 dihapus\./);
    });
  });

  it('sel yang ternyata sudah kosong disebut apa adanya; jawaban 200 yang tidak dikenal dianggap belum pasti', async () => {
    const kosong = panel();
    globalThis.__galat = null;
    tombolHapus(kosong)[0].onClick();
    globalThis.__jawabanTulis = { disimpan: 0, tidak_berubah: 0, dihapus: 0, catatan_diterima: 1 };
    await dialog(kosong).onHapus();
    await tunggu();
    assert.match(pesan(kosong), /info: Sel Ahmad pada P2 sudah kosong/);
    const aneh = panel();
    tombolHapus(aneh)[0].onClick();
    globalThis.__jawabanTulis = '<!doctype html>';
    await dialog(aneh).onHapus();
    await tunggu();
    assert.match(pesan(aneh), /warning: Belum pasti/);
    assert.equal(aneh.catatan.berubah, 1);
  });

  it('muat ulang yang menjadikan sel salinan, menghapusnya, atau melepas kelas menutup dialog dengan keterangan', () => {
    for (const [ubah, harapan] of [
      [{ kehadiran: [{ pertemuan_id: 11, siswa_id: 1, kode: 'H', sumber: 'ABSENIN' }] }, /Isian Ahmad pada P2 sekarang berasal dari Abseninaja/],
      [{ kehadiran: [] }, /Sel Ahmad pada P2 sudah kosong/],
      [{ terkunci: false }, /Keadaan kehadiran kelas ini berubah/],
    ]) {
      const p = panel();
      tombolHapus(p)[0].onClick();
      p.pohon(ubah);
      assert.equal(dialog(p).buka, false, JSON.stringify(ubah));
      assert.match(pesan(p), harapan);
      assert.deepEqual(globalThis.__kiriman, []);
    }
  });

  it('keterangan dan petunjuk menyebut penghapusan tanpa menjanjikan penghapusan otomatis', () => {
    const p = panel();
    assert.match(p.keterangan(), /isian manual atau impor yang tersimpan dapat dihapus per sel/);
    const butir = cariNama(p.pohon(), 'PetunjukTab').props.butir.map((b) => teksPohon(b)).join(' ');
    assert.match(butir, /tombol tempat sampah.*Delete/);
    assert.match(butir, /menjadi Libur tidak menghapusnya sendiri/);
    const lama = panel({ kehadiranTersedia: false });
    assert.doesNotMatch(lama.keterangan(), /dihapus/);
    assert.doesNotMatch(cariNama(lama.pohon(), 'PetunjukTab').props.butir.map((b) => teksPohon(b)).join(' '), /tempat sampah|Libur/);
    assert.doesNotMatch(panel({ kehadiran: [KEHADIRAN[0]] }).keterangan(), /dapat dihapus/);
  });
});

describe('Dialog hapus isian', () => {
  const SASARAN = { siswaId: 1, pertemuanId: 11, nama: 'Ahmad', nomor: 2, tanggal: '2027-01-11', kode: 'S', asal: 'MANUAL' };
  const pohon = (ubah = {}) => renderDangkal(m.dialogIsian.default, {
    buka: true, sasaran: SASARAN, sibuk: false, onHapus: () => {}, onTutup: () => {}, onSelesaiTutup: () => {}, ...ubah,
  }).render();

  it('menyebut murid, pertemuan, nilai, dan akibatnya; Batal difokuskan lebih dulu', () => {
    const p = pohon();
    const teks = cariSemua(p, (_e, n) => n === 'DialogContentText').map((e) => teksPohon(e)).join(' ');
    assert.match(teks, /Isian manual Ahmad pada P2, Senin, 11 Januari 2027: Sakit\./);
    assert.match(teks, /belum dicatat dan tidak dihitung rekap.*tidak dapat dibuat atau diubah lagi di sini.*punya absensi.*diisi dari sana/);
    const [batal, ya] = cariSemua(p, (_e, n) => n === 'Button').map((e) => e.props);
    assert.equal(batal.autoFocus, true);
    assert.equal(teksPohon(batal.children), 'Batal');
    assert.equal(teksPohon(ya.children), 'Hapus isian');
    assert.equal(cariNama(p, 'Dialog').props.fullWidth, true);
  });

  it('selagi dikirim tombolnya mati dan Escape tidak menutup', () => {
    const p = pohon({ sibuk: true });
    assert.equal(cariSemua(p, (_e, n) => n === 'Button').every((b) => b.props.disabled), true);
    assert.equal(cariNama(p, 'Dialog').props.onClose, undefined);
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

  it('403 saat menghapus isian membaca ulang akses', () => {
    const p = prop({ sumber: 'ABSENIN', kunci: { kehadiran: true } });
    const dibaca = [];
    globalThis.__uji.queryClient.invalidateQueries = (f) => dibaca.push(f.queryKey);
    p.onAksesBerubah();
    assert.deepEqual(dibaca, [['lad', 'akses']]);
  });

  it('kemampuan kehadiran diambil dari ping', () => {
    assert.equal(prop({}, ['sinkron']).kehadiranTersedia, false);
    assert.equal(prop({}, ['sinkron', 'kehadiran']).kehadiranTersedia, true);
    assert.equal(prop({}, null).kehadiranTersedia, false, 'backend lama tanpa kemampuan');
  });
});
