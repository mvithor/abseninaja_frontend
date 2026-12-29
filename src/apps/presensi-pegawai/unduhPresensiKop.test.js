// Unduh presensi dengan kop: satu permintaan per berkas, dan gagal mengambil kop tidak menggagalkan unduhan.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ hook: 'src/apps/presensi-pegawai/unduhPresensiPdf.js' }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.ambil(...a) };',
      '^src/utils/pustakaPdf$': `
        export const galatMuatPdf = () => ({});
        export const galatBuatPdf = () => ({});
        export const muatPustakaPdf = async () => globalThis.__uji.pustaka;`,
      '^src/utils/unduhBerkas$': 'export const picuUnduhBlob = (blob, nama) => globalThis.__uji.unduhan.push(nama);',
    },
  });
});

const ISI = { judul: 'Presensi', kop: [], catatan: [], baris: [], rekap: [] };

describe('unduh presensi dan kop surat', () => {
  for (const status of [404, 403, 500]) {
    it(`kop dijawab ${status}: berkas tetap diunduh tanpa gambar kop dan tanpa galat`, async () => {
      const diminta = [];
      const gambar = [];
      class Doc {
        internal = { pageSize: { getWidth: () => 210 } };
        lastAutoTable = { finalY: 40 };
        setFontSize() {}
        text() {}
        splitTextToSize(t) { return [t]; }
        addImage(...a) { gambar.push(a); }
        output() { return 'blob'; }
      }
      globalThis.__uji = {
        unduhan: [],
        pustaka: { jsPDF: Doc, autoTable: () => {} },
        ambil: async (url) => { diminta.push(url); throw Object.assign(new Error('x'), { response: { status } }); },
      };
      let api;
      const Pemakai = () => { api = m.hook.default(); return null; };
      const h = renderDangkal(Pemakai);
      assert.equal(await api.unduh(() => ISI, 'presensi.pdf'), true);
      h.render();
      assert.equal(api.galat, null);
      assert.deepEqual(globalThis.__uji.unduhan, ['presensi.pdf']);
      assert.deepEqual(gambar, []);
      assert.deepEqual(diminta, ['/api/v1/presensi-pegawai/kop-sekolah']);
    });
  }
});
