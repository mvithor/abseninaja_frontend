// Pengaturan Presensi Pegawai (admin) selebar area isi: tanpa batas lebar pada keadaan memuat, galat, dan terisi. Bila area
// isinya lebar, form pengaturan dan daftar jam kerja bersebelahan.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

const DATA = { lintang: -6.2, bujur: 106.8, radius_m: 150, jam_kerja: null };

let m;
before(async () => {
  m = await muatModulUji(
    { admin: 'src/views/apps/admin-sekolah/presensi-pegawai/PengaturanPresensiPegawai.jsx' },
    { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } },
  );
});

const klien = [];
after(() => klien.forEach((qc) => qc.clear()));

const KEADAAN = {
  memuat: { isPending: true, isError: false },
  galat: { isPending: false, isError: true, error: { pesanPengguna: 'Gagal' } },
  'fitur mati': { isPending: false, isError: true, error: { fiturMati: true } },
  terisi: { isPending: false, isError: false, data: DATA },
};

const pasang = (keadaan) => {
  const qc = new QueryClient();
  klien.push(qc);
  globalThis.__uji = {
    queryClient: qc,
    state: { user: { userId: 7, fiturAktif: ['presensi_pegawai'] } },
    useQuery: () => ({ refetch: () => {}, isFetching: false, ...keadaan }),
    useMutation: () => ({ mutate: () => {}, isPending: false }),
  };
  const halaman = renderDangkal(m.admin.default, {});
  const pohon = halaman.render();
  halaman.bongkar();
  return pohon;
};

describe('lebar Pengaturan Presensi Pegawai', () => {
  for (const [nama, keadaan] of Object.entries(KEADAAN)) {
    it(`${nama}: tanpa batas lebar`, () => {
      const pohon = pasang(keadaan);
      assert.equal(cariSemua(pohon, (el, n) => n === 'Box' && el.props.sx?.containerType === 'inline-size').length, 1);
      assert.equal(cariSemua(pohon, (el) => el.props?.sx?.maxWidth !== undefined).length, 0);
    });
  }

  it('terisi: form dan daftar jam kerja satu susunan, dua kolom hanya bila area isi lebar', () => {
    const [susunan] = cariSemua(pasang(KEADAAN.terisi), (el) => el.props?.sx?.['@container (min-width: 1000px)']);
    assert.ok(cariNama(susunan, 'FormPengaturan'));
    assert.ok(cariNama(susunan, 'DaftarJamKerja'));
    assert.equal(susunan.props.sx.gridTemplateColumns, undefined);
    assert.equal(susunan.props.sx['@container (min-width: 1000px)'].gridTemplateColumns, 'repeat(2, minmax(0, 1fr))');
  });
});
