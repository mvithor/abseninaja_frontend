// Halaman Nilai: kelas yang tampil tidak berganti saat daftar dimuat ulang, dan penahan isian dilepas bersama tabelnya.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

let m;
before(async () => {
  globalThis.window = Object.assign(new EventTarget(), {
    location: { href: 'http://web.tiruan/x', origin: 'http://web.tiruan', pathname: '/x' },
    history: { length: 3, state: null, pushState: () => {}, back: () => {}, go: () => {} },
  });
  globalThis.document = new EventTarget();
  m = await muatModulUji(
    { halaman: 'src/views/apps/guru-sekolah/NilaiPage.jsx', kelas: 'src/apps/guru-sekolah/nilai/KelasNilai.jsx' },
    {
      tiruan: {
        'utils/axiosInstance$': 'export default {};',
        'arsip/useUnduhArsip$': 'export default () => ({ dikunci: false, berjalan: null, galat: null, unduh: () => {} });',
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
      },
    },
  );
});

const kelas = (id) => ({ offering_id: id, label: id, mapel: {}, kelas: {} });

describe('halaman Nilai', () => {
  it('tanpa ?offering=, urutan daftar yang berubah tidak memasang ulang tabel', () => {
    let daftar = [kelas('o1'), kelas('o2')];
    globalThis.__uji = { useQuery: () => ({ data: { data: daftar } }) };
    const layar = renderDangkal(m.halaman.default);
    const kunci = () => cariNama(layar.render(), 'KelasNilai').key;
    assert.equal(kunci(), 'o1|TUGAS_HARIAN');
    daftar = [kelas('o0'), kelas('o1'), kelas('o2')];
    assert.equal(kunci(), 'o1|TUGAS_HARIAN');
  });

  it('penahan isian dilepas saat tabel dilepas', () => {
    globalThis.__uji = { useQuery: () => ({ isError: false, data: undefined, dataUpdatedAt: 0, refetch: () => {} }) };
    const pergiRef = { current: null };
    const layar = renderDangkal(m.kelas.default, { api: {}, userId: 1, offeringId: 'o1', kategori: 'PRAKTIK', pergiRef });
    assert.equal(typeof pergiRef.current, 'function');
    layar.bongkar();
    assert.equal(pergiRef.current, null);
  });
});
