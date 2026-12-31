import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji({ r: 'src/apps/kepala-sekolah/pegawai/PerluPerhatianPegawai.jsx' }, { tiruan: { '(^|/)axiosInstance(\\.js)?$': 'export default {};' } });
});

describe('temuan tinjauan', () => {
  it('baris "Perlu perhatian" membuka riwayat pegawai itu', () => {
    globalThis.__uji = { useQuery: () => ({ isError: false, data: undefined }) };
    const dibuka = [];
    const pegawai = { pegawai_id: 1, nama: 'Ani', status: 'BELUM_PRESENSI' };
    const pohon = renderDangkal(m.r.default, { userId: 7, daftar: [pegawai], onBuka: (b) => dibuka.push(b) }).render();
    cariSemua(pohon, (el) => el.type === 'button')[0].props.onClick({ currentTarget: null });
    assert.deepEqual(dibuka, [pegawai]);
  });
  it('ikon keempat tab Kinerja Guru berbeda', () => {
    const isi = readFileSync(new URL('../../views/apps/kepala-sekolah/KinerjaGuruPage.jsx', import.meta.url), 'utf8');
    const ikon = [...isi.match(/const IKON_TAB = Object\.freeze\(\{(.*)\}\);/)[1].matchAll(/: '([a-z]+)'/g)].map((c) => c[1]);
    assert.equal(new Set(ikon).size, 4);
  });
});
