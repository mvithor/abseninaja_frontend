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
      'wali-mobile/useMobileWali$': ['useEkskulAnak', 'useKatalogEkskul']
        .map((n) => `export const ${n} = () => globalThis.__data;`).join('\n'),
    },
  });
});

/** Subjudul kartu berjudul `judul`, dicari sampai komponen lokal yang merendernya. */
const subjudul = (Halaman, judul) => {
  let hasil;
  const telusuri = (pohon) => cariSemua(pohon, () => true).forEach((el) => {
    if (el.props.judul === judul && 'subjudul' in el.props) hasil = el.props.subjudul;
    else if (el.type?.name === 'Katalog') telusuri(renderDangkal(el.type, el.props).render());
    // Isi KeadaanPantau berupa fungsi.
    else if (el.type?.name === 'KeadaanPantau' && typeof el.props.children === 'function') telusuri(el.props.children({ data: {}, daftar_ekskul: [] }));
  });
  telusuri(renderDangkal(Halaman, {}).render());
  return hasil;
};

describe('subjudul semester', () => {
  const dengan = (semester) => { globalThis.__data = { data: semester && { semester } }; };
  const halaman = () => [subjudul(m.ekskul.default, 'Ekskul di sekolah')];

  it('tanpa tahun ajaran tidak menulis "undefined"', () => {
    dengan({ id: 1, semester: 'ganjil' });
    assert.deepEqual(halaman(), ['Semester ganjil']);
  });

  it('lengkap tetap utuh; tanpa data semester tidak ada teks', () => {
    dengan({ semester: 'genap', tahun_ajaran: '2026/2027' });
    assert.deepEqual(halaman(), ['Semester genap 2026/2027']);
    dengan({ id: 1 });
    assert.deepEqual(halaman(), [' ']);
  });
});
