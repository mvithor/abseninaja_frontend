// Subjudul semester di Ekskul dan Kehadiran orang tua: server tidak selalu mengirim tahun ajaran.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    ekskul: 'src/views/apps/wali/EkskulWali.jsx',
    kehadiran: 'src/views/apps/wali/KehadiranWali.jsx',
  }, {
    tiruan: {
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif' }); export const potretSesiMobile = () => null;",
      'wali-mobile/useMobileWali$': ['useEkskulAnak', 'useKatalogEkskul', 'useHistoryMapel', 'useRekapKehadiran', 'useRiwayatKehadiran']
        .map((n) => `export const ${n} = () => globalThis.__data;`).join('\n'),
      'pantau/useAnakPantau$': "export default () => ({ q: {}, daftar: [], anak: { id: 'r' }, pilih: () => {} });",
    },
  });
});

/** Subjudul kartu berjudul `judul`, dicari sampai komponen lokal yang merendernya. */
const subjudul = (Halaman, judul) => {
  let hasil;
  const telusuri = (pohon) => cariSemua(pohon, () => true).forEach((el) => {
    if (el.props.judul === judul && 'subjudul' in el.props) hasil = el.props.subjudul;
    else if (['Rekap'].includes(el.type?.name)) telusuri(renderDangkal(el.type, el.props).render());
    // Isi KeadaanPantau berupa fungsi.
    else if (el.type?.name === 'KeadaanPantau' && typeof el.props.children === 'function') telusuri(el.props.children({ data: {}, daftar_ekskul: [] }));
  });
  telusuri(renderDangkal(Halaman, {}).render());
  return hasil;
};

describe('subjudul semester', () => {
  // Ekskul menulis semester di bawah judul halaman, sesudah kelas anak (kosong di sini).
  const subEkskul = () => cariSemua(renderDangkal(m.ekskul.default, {}).render(), (el, nama) => nama === 'JudulHalaman')[0].props.sub;
  const dengan = (semester) => {
    globalThis.__data = { data: { anak: [{ siswa: { id: 'r', nama: 'R', sekolah: 'A' } }], ...(semester && { semester }) } };
  };
  const halaman = () => [
    subEkskul(),
    subjudul(m.kehadiran.default, 'Rekap semester ini'),
  ];

  it('tanpa tahun ajaran tidak menulis "undefined"', () => {
    dengan({ id: 1, semester: 'ganjil' });
    assert.deepEqual(halaman(), ['Semester ganjil', 'Semester ganjil']);
  });

  it('lengkap tetap utuh; tanpa data semester tidak ada teks', () => {
    dengan({ semester: 'genap', tahun_ajaran: '2026/2027' });
    assert.deepEqual(halaman(), ['Semester genap 2026/2027', 'Semester genap 2026/2027']);
    dengan({ id: 1 });
    assert.deepEqual(halaman(), ['', ' ']);
  });
});
