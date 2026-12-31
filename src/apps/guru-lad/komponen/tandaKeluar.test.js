// Murid yang sudah keluar (`keluar_pada`, operasional.MD 28.6) diberi tanda tertulis di tab Murid dan tabel isian;
// datanya tetap tampil.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  m = await muatModulUji(
    {
      tanda: 'src/apps/guru-lad/komponen/TandaKeluar.jsx',
      murid: 'src/apps/guru-lad/kelas/SiswaPanel.jsx',
      nilai: 'src/apps/guru-lad/nilai/NilaiTpGrid.jsx',
      proyek: 'src/apps/guru-lad/proyek/ProyekPanel.jsx',
      kehadiran: 'src/apps/guru-lad/kehadiran/KehadiranPanel.jsx',
      remedial: 'src/apps/guru-lad/remedial/RemedialPanel.jsx',
      dialogRemedial: 'src/apps/guru-lad/remedial/RemedialDialog.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default {};',
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
      },
    },
  );
});

const SISWA = [
  { id: 1, urutan: 1, nama: 'Ahmad', nis: '1', keluar_pada: null },
  { id: 2, urutan: 2, nama: 'Budi', nis: '2', keluar_pada: '2027-01-08' },
];
const LM = [{ id: 5, urutan: 1, nama: 'Bab 1', tp: [{ id: 50, urutan: 1, kode: '1.1', rumusan: 'x' }] }];
const KELAS = { id: 1, ambang_bagian: 60, kktp: 75, ambang_pengayaan: 90 };

const pasang = (komponen, props) => {
  globalThis.__uji = {
    state: { user: {} },
    queryClient: { invalidateQueries: () => {} },
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
  return renderDangkal(komponen.default, props).render();
};
const tanggalTanda = (pohon) => cariSemua(pohon, (_e, n) => n === 'TandaKeluar').map((e) => e.props.tanggal ?? null);

describe('Tanda murid keluar', () => {
  it('menulis tanggal keluar; tanpa tanggal tidak menampilkan apa pun', () => {
    const tampil = m.tanda.default({ tanggal: '2027-01-08' });
    assert.equal(teksPohon(tampil), 'Keluar 8 Jan 2027');
    assert.equal(m.tanda.default({ tanggal: null }), null);
    assert.equal(m.tanda.default({}), null, 'backend lama');
  });

  const kasus = {
    'tab Murid': () => pasang(m.murid, { kelasId: '1', siswa: SISWA, kelolaMurid: false, onBerubah: () => {} }),
    'tabel Nilai TP': () => pasang(m.nilai, { kelasId: '1', kelas: KELAS, siswa: SISWA, lm: LM, nilaiTp: [{ siswa_id: 2, tp_id: 50, nilai: 80 }], onTersimpan: () => {} }),
    'tabel Proyek': () => pasang(m.proyek, {
      kelasId: '1', siswa: SISWA, proyek: [{ id: 9, urutan: 1, nama: 'P', jenis: 'INDIVIDU' }], nilaiProyek: [{ siswa_id: 2, proyek_id: 9, nilai: 80 }], onBerubah: () => {},
    }),
    'tabel Kehadiran': () => pasang(m.kehadiran, {
      kelasId: '1', siswa: SISWA, pertemuan: [{ id: 10, nomor: 1, tanggal: '2027-01-04' }], lm: LM, kehadiran: [{ siswa_id: 2, pertemuan_id: 10, kode: 'H' }], terkunci: true, onBerubah: () => {},
    }),
  };

  Object.entries(kasus).forEach(([nama, buat]) => {
    it(`${nama}: kedua murid tampil, tanda membawa tanggal keluar masing-masing`, () => {
      const pohon = buat();
      assert.deepEqual(tanggalTanda(pohon), [null, '2027-01-08']);
    });
  });

  it('data murid yang keluar tetap tampil', () => {
    const isian = cariSemua(kasus['tabel Nilai TP'](), (e) => e.type === 'input').map((e) => e.props.value);
    assert.equal(isian[1], '80');
  });

  it('daftar remedial menandai catatan milik murid yang keluar', () => {
    const pohon = pasang(m.remedial, {
      kelas: KELAS, siswa: SISWA, lm: LM, onBuka: () => {},
      remedial: [{ id: 1, siswa_id: 2, tp_id: 50, nilai: 80, tanggal: '2027-01-05', urutan: 1, catatan: null }],
    });
    assert.deepEqual(tanggalTanda(pohon), ['2027-01-08', '2027-01-08'], 'tabel dan kartu ponsel');
  });

  it('pilihan murid pada dialog remedial menyebut yang sudah keluar', () => {
    const pohon = pasang(m.dialogRemedial, {
      buka: true, kelasId: '1', kelas: KELAS, siswa: SISWA, lm: LM, nilaiTp: [], remedial: [], onBerubah: () => {}, onTutup: () => {},
    });
    const pilihan = cariSemua(pohon, (_e, n) => n === 'MenuItem').map((e) => teksPohon(e));
    assert.ok(pilihan.includes('1. Ahmad'));
    assert.ok(pilihan.includes('2. Budi (keluar 8 Jan 2027)'));
  });
});
