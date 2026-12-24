// Sel terkunci pada tabel Nilai TP dan Proyek: tidak bisa diketik, dilewati saat tempel, tidak pernah terkirim, dan
// penolakan 409 hanya membuang isian sel terkunci.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
const terkirim = [];
let tolak = null;

before(async () => {
  globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
  globalThis.__putUji = async (url, badan) => {
    terkirim.push(badan);
    if (tolak) { const galat = tolak; tolak = null; throw galat; }
    return { data: { disimpan: badan.sel.length, tidak_berubah: 0, dikosongkan: 0 } };
  };
  m = await muatModulUji(
    {
      nilai: 'src/apps/guru-lad/nilai/NilaiTpGrid.jsx',
      proyek: 'src/apps/guru-lad/proyek/ProyekPanel.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { put: (u, b) => globalThis.__putUji(u, b) };',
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

beforeEach(() => { terkirim.length = 0; tolak = null; });

const SISWA = [1, 2, 3].map((id) => ({ id, urutan: id, nama: `Murid ${id}` }));
const KELAS = { id: 1, ambang_bagian: 60, kktp: 75, ambang_pengayaan: 90 };
const LM = [{ id: 5, urutan: 1, nama: 'Bab', tp: [{ id: 50, urutan: 1, kode: '1.1' }] }];

// Murid 1 terkunci pada kolom pertama di kedua tabel.
const TABEL = [
  ['Nilai TP', 'tp_id', 50, (tambahan) => ['nilai', {
    kelasId: '1', kelas: KELAS, siswa: SISWA, lm: LM, nilaiTp: [{ siswa_id: 1, tp_id: 50, nilai: 90 }], onTersimpan: () => {}, ...tambahan,
  }]],
  ['Proyek', 'proyek_id', 9, (tambahan) => ['proyek', {
    kelasId: '1', siswa: SISWA, proyek: [{ id: 9, urutan: 1, nama: 'P', jenis: 'KELOMPOK' }],
    nilaiProyek: [{ siswa_id: 1, proyek_id: 9, nilai: 90 }], onBerubah: () => {}, ...tambahan,
  }]],
];

function pasang(buat, tambahan) {
  globalThis.__uji = { state: { user: {} }, queryClient: { invalidateQueries: () => {} } };
  const [nama, props] = buat(tambahan);
  const r = renderDangkal(m[nama].default, props);
  const input = () => cariSemua(r.render(), (e) => e.type === 'input');
  const ketik = (baris, teks) => input()[baris].props.onChange({ target: { value: teks } });
  const tempel = (baris, teks) => {
    let dicegah = false;
    input()[baris].props.onPaste({ preventDefault: () => { dicegah = true; }, clipboardData: { getData: () => teks } });
    return dicegah;
  };
  const simpan = async () => {
    await cariNama(r.render(), 'BilahSimpan').props.onSimpan();
    await new Promise((selesai) => { setTimeout(selesai, 0); });
  };
  const pesan = () => cariNama(r.render(), 'AlertOtomatis')?.props.children ?? '';
  const nilai = () => input().map((e) => e.props.value);
  return {
    input, ketik, tempel, simpan, pesan, nilai, render: r.render,
  };
}

for (const [judul, kolom, id, buat] of TABEL) {
  describe(`Sel terkunci, tabel ${judul}`, () => {
    const terkunci = new Set([`1:${id}`]);

    it('hanya selnya yang hanya baca, dan disebut dari aplikasi', () => {
      const p = pasang(buat, { terkunci });
      assert.deepEqual(p.input().map((e) => Boolean(e.props.readOnly)), [true, false, false]);
      assert.match(p.input()[0].props['aria-label'], /dari aplikasi, terkunci/);
      assert.doesNotMatch(p.input()[1].props['aria-label'], /aplikasi/);
      const td = cariSemua(p.render(), (e) => e.type === 'td' && String(e.props.className).includes('terkunci'));
      assert.equal(td.length, 1);
      assert.match(td[0].props.title, /Dari aplikasi/);
    });

    it('tempel melewati sel terkunci dan melaporkan jumlahnya', () => {
      const p = pasang(buat, { terkunci });
      assert.equal(p.tempel(0, '10\n20\n30'), true);
      assert.deepEqual(p.nilai(), ['90', '20', '30']);
      assert.equal(p.pesan(), '2 sel ditempel. 1 sel dari aplikasi dilewati. Periksa lalu klik Simpan.');
    });

    it('simpan tidak memuat sel terkunci', async () => {
      const p = pasang(buat, { terkunci });
      p.tempel(0, '10\n20\n30');
      await p.simpan();
      assert.deepEqual(terkirim.map((b) => b.sel), [[{ siswa_id: 2, [kolom]: id, nilai: 20 }, { siswa_id: 3, [kolom]: id, nilai: 30 }]]);
    });

    it('selama kunci masih diperiksa tidak ada yang dikirim', async () => {
      const p = pasang(buat, { memeriksaKunci: true });
      p.ketik(1, '20');
      await p.simpan();
      assert.equal(terkirim.length, 0);
      assert.deepEqual(p.nilai(), ['90', '20', '']);
    });

    it('409 TERKUNCI_ABSENIN membuang hanya isian sel terkunci lalu memuat ulang', async () => {
      let dimuat = 0;
      const muat = () => { dimuat += 1; };
      const p = pasang(buat, { onTersimpan: muat, onBerubah: muat });
      p.ketik(1, '20');
      p.ketik(2, '30');
      tolak = Object.assign(new Error('409'), {
        response: { status: 409, data: { kode: 'TERKUNCI_ABSENIN', kunci: 'nilai', galat: [{ kolom: 'sel[0]', indeks: 0 }] } },
      });
      await p.simpan();
      assert.equal(dimuat, 1);
      assert.deepEqual(p.nilai(), ['90', '', '30']);
      assert.equal(Boolean(p.input()[1].props.readOnly), true, 'sel yang ditolak langsung terkunci');
      assert.match(p.pesan(), /1 sel berasal dari aplikasi/);
      await p.simpan();
      assert.deepEqual(terkirim.at(-1).sel, [{ siswa_id: 3, [kolom]: id, nilai: 30 }]);
    });
  });
}

describe('Penolakan 409 tanpa sisa isian', () => {
  it('tidak menyuruh menyimpan lagi', async () => {
    const p = pasang(TABEL[0][3], {});
    p.ketik(1, '20');
    tolak = Object.assign(new Error('409'), {
      response: { status: 409, data: { kode: 'TERKUNCI_ABSENIN', galat: [{ kolom: 'sel[0]', indeks: 0 }] } },
      potonganGagal: [{ siswa_id: 2, tp_id: 50 }],
    });
    await p.simpan();
    assert.match(p.pesan(), /tidak dipakai\.$/);
  });
});

describe('Tabel Nilai TP memberi tahu panel soal isian belum disimpan', () => {
  it('jumlah isian diteruskan ke atas', () => {
    const jumlah = [];
    const p = pasang(TABEL[0][3], { onKotor: (n) => jumlah.push(n) });
    p.ketik(1, '20');
    p.input();
    assert.equal(jumlah.at(-1), 1);
  });
});
