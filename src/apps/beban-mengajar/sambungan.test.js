// Sambungan data Beban Mengajar per peran: kunci kueri berikut akun dan peran, ganti akun, ganti semester, dan alamat baca
// semester. Tampilannya diuji di apps/waka-kurikulum/beban/beban.test.js (satu layar untuk Waka dan Admin Sekolah).
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    { halaman: 'src/apps/waka-kurikulum/beban/HalamanBebanWaka.jsx' },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async (url) => { globalThis.__uji.get.push(url); return { data: { data: [] } }; } };',
        'useAksesWaka\\.js$': 'export default () => ({ didukung: false, semesterSusun: false });',
        'konteksToast\\.js$': 'export const KonteksToast = {}; export const useToast = () => () => {};',
      },
    },
  );
});

/** Merender sampai isi layar. */
function layar(peran, userId = 7) {
  const opsi = [];
  globalThis.__uji = {
    state: { user: { userId } }, get: [],
    useQuery: (o) => { opsi.push(o); return { isError: false, data: undefined }; },
  };
  const luar = renderDangkal(m.halaman.default, { peran }).render();
  const r = renderDangkal(luar.type, luar.props);
  return { opsi, r, pohon: r.render(), kunciPasang: luar.key };
}

describe('sambungan per peran', () => {
  it('satu kueri isi dan satu daftar semester, keduanya berkunci akun dan peran', () => {
    const { opsi } = layar('admin-sekolah');
    assert.deepEqual(opsi.slice(0, 2).map((o) => o.queryKey), [
      ['beban-mengajar', 7, 'admin-sekolah', 'semester-mentah'],
      ['beban-mengajar', 7, 'admin-sekolah', 'data', null],
    ]);
    assert.ok(opsi.every((o) => o.retry === false && o.enabled === true));
  });

  it('daftar semester tiap peran dibaca dari rutenya sendiri', async () => {
    for (const [peran, alamat] of [
      ['admin-sekolah', '/api/v1/admin-sekolah/semester-ajaran'],
      ['waka-kurikulum', '/api/v1/waka-kurikulum/referensi/semester'],
    ]) {
      const { opsi } = layar(peran);
      await opsi[0].queryFn({});
      assert.deepEqual(globalThis.__uji.get, [alamat]);
    }
  });

  it('ganti akun memasang ulang layar dan memakai kunci lain', () => {
    const a = layar('admin-sekolah', 7);
    const b = layar('admin-sekolah', 8);
    assert.notEqual(a.kunciPasang, b.kunciPasang);
    assert.equal(b.opsi[0].queryKey[1], 8);
  });

  it('memilih semester membuat kunci baru', () => {
    const h = layar('admin-sekolah');
    cariNama(h.pohon, 'PemilihSemester').props.onChange('s2');
    h.r.render();
    assert.deepEqual(h.opsi.at(-1).queryKey, ['beban-mengajar', 7, 'admin-sekolah', 'data', 's2']);
  });
});
