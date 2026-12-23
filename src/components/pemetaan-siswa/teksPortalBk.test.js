// Teks gerbang BK dan dialog unduh profil: istilah "murid", tanpa "Anda" dan tanpa em dash.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

const uji = globalThis;
let m;
before(async () => {
  m = await muatModulUji(
    {
      gerbang: 'src/components/pemetaan-siswa/GerbangKonteksBk.jsx',
      dialog: 'src/components/pemetaan-siswa/ExportProfilBkDialog.jsx',
      ekspor: 'src/components/pemetaan-siswa/profilBkExportApi.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__uji.get(...a) };',
        '(^|/)portals/registry$': 'export const portalLainSelain = () => null;',
        '(^|/)PanggungGlass$': 'export default function PanggungGlass() { return null; }',
      },
    },
  );
});

/** Semua teks pada pohon, termasuk yang dikirim lewat prop (judul, label, children). */
const semuaTeks = (nilai) => {
  if (typeof nilai === 'string') return [nilai];
  if (Array.isArray(nilai)) return nilai.flatMap(semuaTeks);
  return nilai?.$$typeof ? Object.values(nilai.props).flatMap(semuaTeks) : [];
};
const periksa = (teks) => {
  assert.doesNotMatch(teks, /\bAnda\b|\bsiswa\b|—/i);
};

describe('teks portal BK', () => {
  const kasus = {
    'bukan anggota Tim BK': { isError: true, error: { response: { status: 403 } } },
    dinonaktifkan: { data: { aktif: false } },
  };
  for (const [nama, hasil] of Object.entries(kasus)) {
    it(`gerbang (${nama})`, () => {
      uji.__uji = {
        state: { user: { userId: 'u1' } },
        location: { pathname: '/dashboard/guru-bk' },
        queryClient: { invalidateQueries: () => {} },
        useQuery: () => ({ isLoading: false, isError: false, ...hasil }),
      };
      const teks = semuaTeks(renderDangkal(m.gerbang.default).render()).join(' ');
      assert.match(teks, /koordinator BK/);
      periksa(teks);
    });
  }

  it('dialog unduh profil', () => {
    uji.__uji = {};
    const pohon = renderDangkal(m.dialog.default, {
      siswa: { id: 's1', nama: 'Budi', kelas: { nama: 'X 1' } }, onClose: () => {},
    }).render();
    const teks = semuaTeks(pohon).join(' ');
    assert.match(teks, /Unduh profil Budi\?/);
    periksa(teks);
  });

  it('nama berkas cadangan memakai "Murid"', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const jendelaLama = globalThis.window;
    globalThis.window = { ...jendelaLama, open: () => {} };
    t.after(() => { globalThis.window = jendelaLama; });
    uji.__uji = { get: async () => ({ headers: { 'content-type': 'application/pdf' }, data: 'x' }) };
    assert.equal(await m.ekspor.exportProfilBkPdf('s1', { inline: true }), 'Profil-BK-Murid.pdf');
  });
});
