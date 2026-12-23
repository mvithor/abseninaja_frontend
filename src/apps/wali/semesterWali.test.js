// Subjudul semester di Ekskul orang tua: server tidak selalu mengirim tahun ajaran. Kehadiran diuji di kehadiran/.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({
    ekskul: 'src/views/apps/wali/EkskulWali.jsx',
  }, {
    tiruan: {
      'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif' }); export const potretSesiMobile = () => null;",
      'wali-mobile/useMobileWali$': ['useNamaAnakBeranda', 'useEkskulAnak', 'useKatalogEkskul']
        .map((n) => `export const ${n} = () => globalThis.__data;`).join('\n'),
    },
  });
});

describe('subjudul semester', () => {
  // Ekskul menulis semester di bawah judul halaman, sesudah kelas anak (kosong di sini).
  const halaman = () => cariSemua(renderDangkal(m.ekskul.default, {}).render(), (el, nama) => nama === 'JudulHalaman')[0].props.sub;
  const dengan = (semester) => {
    globalThis.__data = { data: { anak: [{ siswa: { id: 'r', nama: 'R', sekolah: 'A' } }], ...(semester && { semester }) } };
  };

  it('tanpa tahun ajaran tidak menulis "undefined"', () => {
    dengan({ id: 1, semester: 'ganjil' });
    assert.equal(halaman(), 'Semester ganjil');
  });

  it('lengkap tetap utuh; tanpa data semester tidak ada teks', () => {
    dengan({ semester: 'genap', tahun_ajaran: '2026/2027' });
    assert.equal(halaman(), 'Semester genap 2026/2027');
    dengan({ id: 1 });
    assert.equal(halaman(), '');
  });
});
