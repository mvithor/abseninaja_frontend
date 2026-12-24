// Panel "Nilai dari aplikasi": menyegarkan sekali saat dibuka, mati selama ada isian belum disimpan, dan dialog tautan
// meminta persetujuan sebelum menimpa isian guru.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../../utils/ujiKomponen.js';

let m;
let kirim = [];
let galatPut = null;
let akun = 0;

before(async () => {
  globalThis.__apiUji = async (metode, url, badan) => {
    kirim.push([metode, url, badan]);
    if (metode === 'put' && galatPut) { const g = galatPut; galatPut = null; throw g; }
    return { data: { dilewati: false, salin: { tp_disimpan: 2 } } };
  };
  m = await muatModulUji(
    {
      panel: 'src/apps/guru-lad/nilai-aplikasi/PanelNilaiAplikasi.jsx',
      dialog: 'src/apps/guru-lad/nilai-aplikasi/DialogTautan.jsx',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: (u) => globalThis.__apiUji('get', u), post: (u, b) => globalThis.__apiUji('post', u, b),
          put: (u, b) => globalThis.__apiUji('put', u, b), delete: (u) => globalThis.__apiUji('delete', u) };`,
        '(^|/)utils/unggah(\\.js)?$': 'export const kirimUnggah = () => {};',
        useSchoolTimezone: 'export const useSchoolTimezone = () => "Asia/Jakarta";',
        '^@mui/material/styles$': `const warna = { main: '#000', light: '#111', dark: '#222', contrastText: '#fff' };
          export const useTheme = () => ({ palette: { mode: 'light', text: { primary: '#000', secondary: '#444' },
            background: { paper: '#fff', default: '#fff' }, primary: warna, secondary: warna, error: warna, warning: warna,
            info: warna, success: warna, grey: {}, divider: '#ccc', action: {} } }); export const alpha = (w) => w;
          export const styled = () => () => () => null; export const ThemeProvider = () => null; export const createTheme = (t) => t;`,
      },
    },
  );
});

beforeEach(() => { kirim = []; galatPut = null; });

const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 0); });
const PENILAIAN = {
  asal: 'TUGAS_MAPEL', asal_ref: 'u-1', judul: 'Tugas 1', kategori: 'HARIAN', tanggal: '2026-12-21', jumlah_dinilai: 3,
  peran_saran: null, tautan: null,
};
const LM = [{ id: 5, urutan: 1, nama: 'Bab', tp: [{ id: 50, urutan: 1, kode: '1.1' }] }];

function pasangPanel(tambahan = {}) {
  akun += 1; // akun lain tiap uji supaya jeda penyegaran tidak terbawa
  globalThis.__uji = { state: { user: { userId: akun } } };
  let dimuat = 0;
  const r = renderDangkal(m.panel.default, {
    kelasId: '1', aplikasi: { data: { penilaian: [PENILAIAN], tautan_hilang: [] }, muatUlang: () => {} }, lm: LM, proyek: [],
    onBerubah: () => { dimuat += 1; }, onAksesBerubah: () => {}, ...tambahan,
  });
  const tombol = () => cariSemua(r.render(), (_e, n) => n === 'Button');
  return { r, tombol, dimuat: () => dimuat };
}

describe('Panel nilai dari aplikasi', () => {
  it('menyegarkan sekali saat dibuka lalu memuat ulang data kelas', async () => {
    const p = pasangPanel();
    await tunggu();
    p.r.render();
    assert.deepEqual(kirim.map(([metode, url]) => [metode, url]), [['post', '/api/v1/lad/kelas/1/nilai-aplikasi/segarkan']]);
    assert.equal(p.dimuat(), 1);
  });

  it('isian belum disimpan mematikan Perbarui dan Atur tautan', async () => {
    const p = pasangPanel({ kotor: true });
    await tunggu();
    const mati = p.tombol().filter((b) => /Perbarui|Atur tautan/.test(teksPohon(b)));
    assert.equal(mati.length, 2);
    assert.ok(mati.every((b) => b.props.disabled));
  });

  it('kelas hanya baca atau terputus tidak mengirim apa pun dan tanpa tombol tulis', async () => {
    for (const tambahan of [{ readOnly: true }, { lepas: true }]) {
      const p = pasangPanel(tambahan);
      await tunggu();
      assert.equal(p.tombol().filter((b) => /Perbarui|Atur tautan/.test(teksPohon(b))).length, 0);
    }
    assert.equal(kirim.length, 0);
  });
});

describe('Dialog atur tautan', () => {
  it('NILAI_MANUAL_ADA diminta persetujuan lalu diulang dengan konfirmasi_timpa', async () => {
    const dikirim = [];
    let ditutup = 0;
    const onSimpan = async (butir, timpa) => {
      dikirim.push([butir, timpa]);
      if (!timpa) throw Object.assign(new Error('409'), { response: { status: 409, data: { kode: 'NILAI_MANUAL_ADA', jumlah: 4 } } });
    };
    const r = renderDangkal(m.dialog.default, {
      penilaian: PENILAIAN, lm: LM, proyek: [], onTutup: () => { ditutup += 1; }, onSimpan, onLepas: async () => {},
    });
    const isian = (id) => cariSemua(r.render(), (e) => e.props.id === id)[0];
    const tombol = (teks) => cariSemua(r.render(), (_e, n) => n === 'Button').find((b) => teksPohon(b) === teks);

    assert.equal(tombol('Simpan tautan').props.disabled, true, 'tidak ada kegunaan yang dipilihkan');
    isian('tautan-pilihan').props.onChange({ target: { value: 'SATU' } });
    isian('tautan-tp').props.onChange({ target: { value: 50 } });
    await tombol('Simpan tautan').props.onClick();
    assert.equal(ditutup, 0);
    const peringatan = cariSemua(r.render(), (e, n) => n === 'Alert' && e.props.severity === 'warning');
    assert.match(teksPohon(peringatan), /^4 sel/);
    await tombol('Ganti dengan angka aplikasi').props.onClick();
    assert.equal(ditutup, 1);
    assert.deepEqual(dikirim.map(([b, t]) => [b.peran, b.tp, t]), [['SUMATIF_TP', [{ tp_id: 50 }], false], ['SUMATIF_TP', [{ tp_id: 50 }], true]]);
  });
});

describe('teks SAS', () => {
  const pasang = (pilihan) => {
    const gagal = () => Promise.reject(Object.assign(new Error('409'), {
      response: { status: 409, data: { kode: 'NILAI_MANUAL_ADA', jumlah: 3 } },
    }));
    const r = renderDangkal(m.dialog.default, {
      penilaian: PENILAIAN, lm: LM, proyek: [], onTutup: () => {}, onSimpan: gagal, onLepas: () => {},
    });
    cariSemua(r.render(), (e) => e.props.id === 'tautan-pilihan')[0].props.onChange({ target: { value: pilihan } });
    if (pilihan === 'SATU') cariSemua(r.render(), (e) => e.props.id === 'tautan-tp')[0].props.onChange({ target: { value: 50 } });
    const simpan = () => cariSemua(r.render(), (e) => e.props.onClick && teksPohon(e) === 'Simpan tautan')[0].props.onClick();
    const teks = (severity) => teksPohon(cariSemua(r.render(), (e) => e.props.severity === severity));
    return { simpan, teks };
  };

  it('peringatan timpa menyebut nilai SAS, bukan sel TP', async () => {
    const sas = pasang('SAS');
    sas.simpan();
    await tunggu();
    assert.match(sas.teks('warning'), /3 nilai SAS sudah diisi sendiri/);
    assert.doesNotMatch(sas.teks('warning'), /TP/);
    const tp = pasang('SATU');
    tp.simpan();
    await tunggu();
    assert.match(tp.teks('warning'), /3 sel pada TP yang dipilih/);
  });

  it('keterangan SAS tidak lagi menyebut rapor belum dihitung', () => {
    assert.match(pasang('SAS').teks('info'), /disalin menjadi nilai SAS/);
    const panel = teksPohon(pasangPanel({ kotor: true }).r.render());
    assert.match(panel, /PAS disalin menjadi nilai SAS/);
    assert.doesNotMatch(panel, /belum dihitung/);
  });
});
